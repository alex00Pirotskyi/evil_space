import { check, date, now, oneOf, str } from './office_common.js';
import { providerRequest } from './office_transport.js';

// Prices in billionths of a US dollar per token. Pin the SKU to its price table.
// Reserve the entire supported context and maximum output BEFORE any network I/O.
// Unknown outcomes retain their reservation. Never silently retry a charged call.
export const MODEL = 'gpt-5.4-mini-2026-03-17';
export const LIMIT = 100_000_000_000;
const INPUT = 750, CACHED = 75, OUTPUT = 4500, CONTEXT = 400000;
const SEARCH = 10_000_000; // $10 per 1,000 hosted searches, in addition to model tokens.
// Dashboard pastes can include spaces in the binding name. An explicit binding
// (even blank) always wins. Only read a unique, case-sensitive match.
function openAIKey(env) {
  const key = 'OPENAI_API_KEY';
  const read = name => typeof env[name] === 'string' ? env[name].trim() : '';
  if (Object.hasOwn(env, key)) return read(key);
  const matches = Object.keys(env).filter(name => name.trim() === key);
  if (matches.length !== 1) return '';
  const value = read(matches[0]);
  return value.startsWith('sk-') ? value : '';
}

export const mode = (env,admin) => env.MANAGER_MODE === 'off' || !openAIKey(env) ||
  (admin!=null && env.MANAGER_PILOT?.trim() && !env.MANAGER_PILOT.split(',').map(v=>v.trim()).includes(String(admin)))
  ? 'off' : (['read','review','auto'].includes(env.MANAGER_MODE) ? env.MANAGER_MODE : 'review');

export async function allowance(d) {
  const month = date(d.at).slice(0,7);
  const usage = await d.get('SELECT nanos,calls,held FROM manager_budget WHERE month=?',month) ||
    {nanos:0,calls:0,held:0};
  const alert = usage.nanos >= 0.9*LIMIT ? 90 : usage.nanos >= 0.75*LIMIT ? 75 : 0;
  return { month, ...usage, limit: LIMIT, alert, mode: mode(d.env,d.admin) };
}

export const obj = properties => ({type:'object', properties, additionalProperties:false, required:Object.keys(properties)});
export const arr = items => ({type:'array',items});
export const choice = (...values) => ({type:'string',enum:values});
export const string = {type:'string'}, integer = {type:'integer'}, real = {type:'number'}, flag = {type:'boolean'};
export async function digest(s) {
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
  return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
}

// Keep real conversational roles separate from the structured business context.
// Never carry history into receipt extraction, verification or public search.
function conversation(data,photo) {
  const input=[];
  let context=data;
  const current=data.employeeMessage??data.message;
  if(data.recent?.length && typeof current==='string'){
    const {employeeMessage,message,recent,...rest}=data;
    const metadata=[];
    for(const {message,question,answer,...details} of recent){
      const prior=message??question;
      if(prior)input.push({role:'user',content:prior});
      if(answer)input.push({role:'assistant',content:answer});
      metadata.push(details);
    }
    context={...rest,recent:metadata};
  }
  const content=[{type:'input_text',text:JSON.stringify(context)}];
  if(photo)content.push({type:'input_image',image_url:photo,detail:'high'});
  if(context!==data)content.push({type:'input_text',text:current||'[photo]'});
  input.push({role:'user',content});
  return input;
}

// All response formats share the same credential, budget, metering and timeout safeguards.
async function requestModel(d,turn,purpose,instructions,input,format,photo=false) {
  check(mode(d.env,d.admin) !== 'off','Manager offline. Please try again later.',503);
  const at = now(), month=date(at).slice(0,7), key=crypto.randomUUID();
  const research=purpose==='public_search';
  const max = research ? 1800 : photo ? 5200 : 3000;
  const reserved = CONTEXT * INPUT + max * OUTPUT + (research ? SEARCH : 0);
  const body=JSON.stringify({
    model:MODEL,store:false,service_tier:'default',max_output_tokens:max,reasoning:{effort:research?'low':'none'},
    instructions,input,
    ...(research ? {
      tools:[{type:'web_search',external_web_access:true,search_context_size:'low'}],
      max_tool_calls:1,tool_choice:'required',include:['web_search_call.action.sources'],
    } : format),
  });
  // Validate the request locally before reserving any of the monthly budget.
  let request;
  try {
    request=providerRequest('https://api.openai.com/v1/responses',24500,{
      method:'POST',headers:{Authorization:'Bearer '+openAIKey(d.env),'Content-Type':'application/json'},body,
    });
  } catch {
    check(false,'Could not prepare the OpenAI request. Nothing was sent.',503);
  }
  const claim=await d.s(`INSERT INTO manager_usage(id,turn,admin,month,at,purpose,model,nanos,status)
    SELECT ?,?,?,?,?,?,?,?,'reserved'
    WHERE coalesce((SELECT nanos FROM manager_budget WHERE month=?),0) + ? <= ?
    AND (SELECT count(*) FROM manager_usage WHERE admin=? AND at>?) < 30`,
    key,turn,d.admin,month,at,purpose,MODEL,reserved,month,reserved,LIMIT,d.admin,at-60).run();
  check(claim.meta.changes,'Monthly AI budget or request limit reached.',429);
  let response, packet, failure;
  const started=Date.now();
  try {
    response=await fetch(request);
    if(response.status>=300 && response.status<400) failure='redirect blocked';
    else packet=await response.json();
  } catch (error) {
    // Do not log the exception, URL or body. A dispatched request may be billable.
    failure=request.signal.aborted || error?.name==='TimeoutError' ? 'timeout' :
      error?.name==='SyntaxError' ? 'invalid response' : 'network';
  }
  const usage=packet?.usage;
  const measured=Number.isSafeInteger(usage?.input_tokens)&&usage.input_tokens>0&&
    Number.isSafeInteger(usage?.output_tokens)&&usage.output_tokens>=0;
  const rejected=[400,401,403,404,422,429].includes(response?.status)&&!!packet?.error;
  const cached=usage?.input_tokens_details?.cached_tokens;
  const cacheHits=measured&&Number.isSafeInteger(cached)&&cached>=0&&cached<=usage.input_tokens?cached:0;
  const searches=research&&Array.isArray(packet?.output)
    ?packet.output.filter(x=>x.type==='web_search_call'):[];
  const cost=measured ? (usage.input_tokens-cacheHits)*INPUT + cacheHits*CACHED + usage.output_tokens*OUTPUT
    + SEARCH*searches.length
    : rejected ? 0 : reserved;
  await d.s(`UPDATE manager_usage SET nanos=?,input=?,output=?,cached=?,elapsed=?,status=? WHERE id=?`,
    cost,measured?usage.input_tokens:null,measured?usage.output_tokens:null,
    cacheHits,Date.now()-started,
    measured?'metered':rejected?'rejected':'unknown',key).run();
  const reason=failure || (!response?.ok ? 'HTTP '+response?.status : !measured ? 'missing usage' : 'incomplete');
  check(response?.ok && packet?.status==='completed' && measured,
    'OpenAI unavailable ('+reason+'). Check Manager history before retrying.',503);
  return {output:packet.output||[],searches};
}

export async function chatCompletion(d,turn,instructions,input,tools) {
  const format=tools.length?{tools,tool_choice:'auto',parallel_tool_calls:false}:{};
  const {output}=await requestModel(d,turn,'dialogue',instructions,input,format);
  return output;
}

export async function infer(d, turn, purpose, instructions, data, schema, photo = null) {
  const format={text:{format:{type:'json_schema',name:purpose,strict:true,schema}}};
  const {output,searches}=await requestModel(d,turn,purpose,instructions,conversation(data,photo),format,!!photo);
  const message=output.flatMap(item=>item.content||[]).find(i=>i.type==='output_text');
  if(purpose==='public_search'){
    check(searches.some(s=>s.status==='completed')&&message?.text,'No live results. Please try again.',503);
    return {...message,consulted:searches.filter(s=>s.status==='completed').flatMap(s=>s.action?.sources||[])};
  }
  const text=message?.text;
  try { return JSON.parse(text); }
  catch { check(false,'Could not interpret the response. Please clarify.',422); }
}

export function validateImage(value) {
  if(!value) return null;
  const content=str(value,900000,true);
  check(/^data:image\/(jpeg|png);base64,[a-zA-Z0-9+/]+=*$/.test(content),'Use JPEG or PNG');
  const bytes=atob(content.split(',')[1]);
  check(bytes.length>8 && (content.startsWith('data:image/jpeg;') ? bytes.startsWith('\xff\xd8\xff') :
    bytes.startsWith('\x89PNG\r\n\x1a\n')),'Invalid receipt image');
  return content;
}

export async function attachment(d, value) {
  const content=validateImage(value);
  if(!content)return null;
  const hash=await digest(content);
  if(!await d.get('SELECT 1 FROM manager_files WHERE hash=?',hash)){
    const bucket=d.env.MANAGER_RECEIPTS, key=bucket?'private/manager/'+hash:null;
    if(bucket) await bucket.put(key,content);
    await d.s('INSERT OR IGNORE INTO manager_files VALUES(?,?,?,?)',hash,key?null:content,key,d.at).run();
  }
  return hash;
}
export async function loadImage(d,hash) {
  if(!hash) return null;
  const row=await d.get('SELECT * FROM manager_files WHERE hash=?',hash);
  const value=row?.data || (row?.object_key && await (await d.env.MANAGER_RECEIPTS?.get(row.object_key))?.text());
  check(value && await digest(value)===hash,'Upload this receipt again.',409);
  return value;
}

// Bind every queued operation to the approved account, not a username or a model-supplied ID.
export async function verify(d) {
  const session=d.session;
  const row=await d.get(`SELECT a.email,a.status,a.must_change_password,a.office_roles,
    l.telegram_user_id uid,l.telegram_chat_id chat,l.linked_at,s.owner_until,s.expires_at
    FROM admins a LEFT JOIN admin_telegram_links l ON a.id=l.admin_id
    LEFT JOIN admin_sessions s ON s.admin_id=a.id AND s.id=? WHERE a.id=?`,
    session.session_id??-1,d.admin);
  check(row?.status==='approved'&&!row.must_change_password&&row.email===d.actor&&
    row.office_roles===session.office_roles,'Account changed. Sign in again.',403);
  if(session.session_id) check(row.expires_at>now()&&(!d.owner||row.owner_until>now()),'Session expired.',403);
  else check(row.uid && row.chat===row.uid && row.uid===session.telegram_user_id &&
    row.linked_at===session.linked_at,'Telegram account disconnected.',403);
}
export const language = v => oneOf(v || 'en',['en','ru','vi']);
