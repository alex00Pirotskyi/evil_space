import { invitation, redactPasswords } from './office_invite.js';
import { latestPersonal, privateAccess, privateNotes, personalDecision, personalMessage, personalMaintenance } from './office_ai_personal.js';
import { telegramCitations } from './office_ai_research.js';
import { context, enqueue, runTurn, actionText, evidenceText } from './office_ai.js';
import { check, now, result, DAY, date, weekDay, dbFor } from './office_common.js';
import { decide } from './office_ai_actions.js';
import { providerRequest } from './office_transport.js';
import { telegramRequest } from './telegram_request.js';
import { verify, mode, allowance } from './office_ai_api.js';
import { query } from './office_ai_metrics.js';

function labels(lang) {
  if(lang==='ru')return ['Подтвердить','Отменить','Открыть','Напишите вопрос или пришлите фото чека.','Сейчас чат недоступен. Повторите позже.'];
  if(lang==='vi')return ['Xác nhận','Hủy','Mở','Gửi câu hỏi hoặc ảnh hóa đơn.','Trò chuyện tạm dừng. Hãy thử lại sau.'];
  return ['Confirm','Cancel','Open','Send a message or a receipt photo.','Chat is offline. Try again later.'];
}
async function getPhoto(env,message) {
  const image=message.document||[...(message.photo||[])].reverse().find(p=>p.file_size<=660000);
  check(image&&(!message.document||['image/jpeg','image/png'].includes(image.mime_type))&&image.file_size<=660000,
    'Send a smaller JPEG or PNG as a photo.');
  const r=await telegramRequest(env,'getFile',{file_id:image.file_id});
  const path=r.result?.file_path;
  check(/^(photos|documents)\/[A-Za-z0-9_-]+\.(jpe?g|png)$/i.test(path),'Invalid Telegram image');
  const file=await fetch(providerRequest('https://api.telegram.org/file/bot'+env.TELEGRAM_BOT_TOKEN+'/'+path,6000));
  check(file.ok,'Could not read image');
  const bytes=new Uint8Array(await file.arrayBuffer());
  check(bytes.length<=660000,'Send a smaller image.');
  let binary='';
  for(let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return 'data:image/'+(bytes[0]===137?'png':'jpeg')+';base64,'+btoa(binary);
}
function typing(d,ctx) {
  // Cosmetic only. A slow or rejected Telegram action cannot delay or fail the answer.
  if(ctx?.waitUntil)ctx.waitUntil(telegramRequest(d.env,'sendChatAction',{
    chat_id:d.session.telegram_user_id,action:'typing',
  }).catch(()=>{}));
}
async function send(d,text,a=null,personal=false,invite) {
  const [yes,no,open]=labels(d.session.language);
  const chat=d.session.telegram_user_id;
  const keyboard=[];
  if(invite!==undefined){
    const {title,url}=invitation(invite,d.session.language);
    keyboard.push([{text:title,url}]);
  }
  const prefix=personal?'pv:':'ai:';
  if(a?.state==='pending'){
    const row=[{text:no,callback_data:prefix+'n:'+a.id}];
    if(!a.ownerOnly) row.unshift({text:yes,callback_data:prefix+'y:'+a.id});
    keyboard.push(row);
    if(a.ownerOnly&&!personal)keyboard.push([{text:open+' /admin',url:'https://evils.space/admin'}]);
  }
  const parts=Array.from(text.trim()||'—');
  for(let i=0;i<parts.length;i+=1900){
    if(personal)await privateAccess(d);
    else await verify(d);
    const outcome=await telegramRequest(d.env,'sendMessage',{chat_id:chat,text:parts.slice(i,i+1900).join(''),
      link_preview_options:{is_disabled:true},...(keyboard.length&&i+1900>=parts.length?{reply_markup:{inline_keyboard:keyboard}}:{})});
    check(outcome.result?.chat?.id===chat&&outcome.result?.message_id,'Delivery uncertain.',502);
  }
}

async function deliverTurn(d,id) {
  const t=await d.get("SELECT * FROM manager_turns WHERE id=? AND admin=? AND state IN ('done','error') AND delivery IS NULL",id,d.admin);
  if(!t||t.pair!==d.session.telegram_user_id+':'+d.session.linked_at)return;
  const a=await d.get('SELECT id,summary,state,kind,owner_only ownerOnly,auto_candidate FROM manager_actions WHERE turn=?',id);
  const claim=await d.s("UPDATE manager_turns SET delivery='sending' WHERE id=? AND delivery IS NULL",id).run();
  if(!claim.meta.changes)return;
  let delivery='uncertain';
  try {
    const b=await allowance(d);
    const warning=b.alert?'OpenAI · $'+(b.nanos/1e9).toFixed(2)+' / $100 · '+b.month:'';
    const rows=result(t.evidence,[]);
    await send(d,[telegramCitations(t.answer||'',rows),actionText(a),a?.auto_candidate&&a.state==='pending'?'Auto-save checks passed. Confirm during pilot.':'',warning].filter(Boolean).join('\n\n'),a,false,rows.find(r=>r.metric==='admin_invite')?.login);
    delivery='sent';
  } catch(e) {
    if(e.rejected) delivery='rejected';
  } finally {await d.s('UPDATE manager_turns SET delivery=? WHERE id=?',delivery,id).run();}
}

async function process(d,t) {
  if(t.pair!==d.session.telegram_user_id+':'+d.session.linked_at) return;
  await runTurn(d,t);
  await deliverTurn(d,t.id);
  const next=await d.get("SELECT * FROM manager_turns WHERE admin=? AND state='queued' ORDER BY id LIMIT 1",d.admin);
  if(next?.id>t.id&&next.pair===t.pair){
    await runTurn(d,next);
    await deliverTurn(d,next.id);
  }
}
export async function telegramManager(env,admin,m,command,ctx) {
  if(m.chat.type!=='private'||m.from.is_bot||m.chat.id!==admin.telegram_chat_id||admin.telegram_user_id!==m.from.id)return;
  const d=context(env,admin);
  const text=command?command.args:m.text||m.caption||'';
  const label=labels(admin.language);
  try {
    if(command?.name==='invite'){
      const {reply}=invitation(text,admin.language);
      return await send(d,reply,null,false,text);
    }
    if(command?.name==='history'){
      const reference=text.trim().replace(/^#/,'');
      check(!reference||/^\d{1,12}$/.test(reference),'Use /history or /history #123');
      const last=await d.get(`SELECT t.id,t.prompt,t.answer,t.evidence,a.id action,a.state,a.summary,a.kind,a.owner_only
        FROM manager_turns t LEFT JOIN manager_actions a ON a.turn=t.id WHERE t.admin=? AND t.state IN ('done','error')
        AND (?='' OR a.id=?) ORDER BY t.id DESC LIMIT 1`,d.admin,reference,reference);
      if(!last)return send(d,label[3]);
      const a=last.action?{...last,id:last.action,ownerOnly:last.owner_only}:null;
      const rows=result(last.evidence,[]);
      return send(d,[redactPasswords(last.prompt),telegramCitations(redactPasswords(last.answer)||'',rows),evidenceText(rows),actionText(a)].filter(Boolean).join('\n\n'),
        a,false,rows.find(r=>r.metric==='admin_invite')?.login);
    }
    if(command?.name==='memory'){
      const rows=await d.rows("SELECT name,value FROM manager_memory WHERE scope IN (0,?) AND retired IS NULL ORDER BY id DESC LIMIT 15",d.admin);
      return send(d,rows.map(v=>v.name+' · '+v.value).join('\n') || '—');
    }
    if(mode(env,d.admin)==='off')return await send(d,label[4]);
    if(!text&&!m.photo&&!m.document)return await send(d,label[3]);
    check(Number.isSafeInteger(m.message_id),'Missing Telegram reference');
    const request=m.chat.id+':'+m.message_id;
    const prior=await d.get("SELECT * FROM manager_turns WHERE admin=? AND channel='telegram' AND request=?",admin.id,request);
    if(!prior)typing(d,ctx);
    const t=prior||await enqueue(d,{text,request,language:admin.language,
      image:m.photo||m.document?await getPhoto(env,m):null},'telegram');
    // Persist the original message before acknowledging the webhook. The cron also
    // drains queued work after a worker restart and never replays committed actions.
    const work=process(d,t).catch(()=>console.warn('Manager worker interrupted',t.id));
    if(ctx?.waitUntil)ctx.waitUntil(work);
    else await work;
  } catch(e) {await send(d,e.status===400||e.status===429?e.message:label[4]);}
}
export async function telegramDecision(env,admin,data) {
  const match=/^ai:([yn]):(\d+)$/.exec(data);
  if(!match)return;
  const d=context(env,admin);
  try {
    const a=await decide(d,Number(match[2]),match[1]==='y');
    await send(d,actionText(a));
  } catch(e) {await send(d,e.status?e.message:'Check the latest activity in /admin.');}
}

const user=async (base,admin)=>base.get(`SELECT a.id,a.email,a.office_roles,l.telegram_chat_id,l.telegram_user_id,
  l.linked_at,l.notifications_enabled,l.language FROM admins a LEFT JOIN admin_telegram_links l ON l.admin_id=a.id
  WHERE a.id=? AND a.status='approved' AND a.must_change_password=0`,admin);
async function watch(base,w) {
  const p=JSON.parse(w.spec),t=base.today;
  const hhmm=new Date((base.at+25200)*1000).toISOString().slice(11,16);
  if(hhmm<p.time || (p.cadence==='weekly'&&weekDay(t)!==1) || (p.cadence==='monthly'&&!date(t).endsWith('-01')))return;
  const employee=await user(base,w.admin);
  if(!employee||mode(base.env,w.admin)==='off')return;
  const d=context(base.env,employee);
  d.at=base.at;d.today=t;
  const q={...p.query,from:date(t-(p.days-1)*DAY),to:date(t),offset:0};
  const r=await query(d,q);
  const values=Array.isArray(r.data)?r.data:[r.data];
  const matched=p.condition==='always'||(p.condition==='nonempty'&&values.length>0)||
    values.some(v=>typeof v?.[p.field]==='number'&&(p.condition==='above'?v[p.field]>p.threshold:
      p.condition==='below'&&v[p.field]<p.threshold));
  const text=w.title+'\n'+(evidenceText([r])||q.from+' – '+q.to+'\n'+
    values.slice(0,10).map(v=>Object.entries(v||{}).filter(([,x])=>x!=null&&typeof x!=='object')
      .map(([k,x])=>k+' '+x).join(' · ')).join('\n').slice(0,3000));
  const saved=await d.s(`INSERT OR IGNORE INTO manager_snapshots(watch,admin,day,at,result,state)
    SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM manager_watches WHERE id=? AND stopped IS NULL)`,
    w.id,d.admin,t,d.at,JSON.stringify({text,report:r}).slice(0,90000),matched?'ready':'quiet',w.id).run();
  await d.s('UPDATE manager_watches SET last_run=? WHERE id=?',t,w.id).run();
  if(saved.meta.changes&&matched&&w.pair&&employee.notifications_enabled&&
     w.pair===employee.telegram_user_id+':'+employee.linked_at){
    let state='uncertain';
    try {await send(d,text);state='sent';}
    finally {await d.s('UPDATE manager_snapshots SET state=? WHERE watch=? AND day=?',state,w.id,t).run();}
  }
}

export async function runManager(env,clock) {
  const base=dbFor(env,{email:'scheduler'});
  if(clock){base.at=clock;base.today=Math.floor((clock+25200)/DAY)*DAY-25200;}
  const t=base.at;
  await base.s("UPDATE manager_actions SET state='expired' WHERE state='pending' AND expires<=?",t).run();
  await base.s(`UPDATE manager_turns SET state='error',answer='Interrupted. Check recent activity before retrying.',finished=?
    WHERE (state='running' AND started<?) OR (state='queued' AND (channel='web' OR at<?) AND at<?)`,
    t,t-180,t-1800,t-180).run();
  if((t+25200)%DAY<300){
    await base.s("UPDATE manager_turns SET prompt='',answer='',evidence=NULL,state='cleared' WHERE at<? AND state!='cleared'",t-30*DAY).run();
    const expired=await base.rows(`SELECT hash,object_key FROM manager_files f WHERE created<?
      AND NOT EXISTS (SELECT 1 FROM manager_bills b WHERE b.attachment=f.hash)
      AND NOT EXISTS (SELECT 1 FROM manager_turns t WHERE t.attachment=f.hash AND t.at>=?) LIMIT 30`,t-30*DAY,t-30*DAY);
    for(const f of expired){
      if(f.object_key) await env.MANAGER_RECEIPTS.delete(f.object_key);
      await base.s('DELETE FROM manager_files WHERE hash=?',f.hash).run();
    }
  }
  await personalMaintenance(base,async(n,active)=>{
    const employee=await user(base,n.admin);
    if(!employee?.notifications_enabled||employee.telegram_user_id!==n.uid||employee.linked_at!==n.linked)return;
    const d=context(env,employee);
    if(active)await send(d,'🔒 Personal · ⏰\n'+n.body,null,true);
    else await send(d,'🔒 Personal · ⏰\n/personal → /history');
  });
  if(mode(env)==='off')return;
  const pending=await base.rows(`SELECT * FROM manager_turns WHERE channel='telegram' AND
    (state='queued' OR (state IN ('done','error') AND delivery IS NULL AND at>?)) ORDER BY id LIMIT 4`,t-1800);
  for(const turn of pending) {
    const employee=await user(base,turn.admin);
    if(!employee||turn.pair!==employee.telegram_user_id+':'+employee.linked_at) {
      await base.s("UPDATE manager_turns SET state='error',delivery='disconnected' WHERE id=?",turn.id).run();
      continue;
    }
    await process(context(env,employee),turn).catch(()=>console.warn('Manager job deferred',turn.id));
  }
  for(const w of await base.rows(`SELECT * FROM manager_watches WHERE stopped IS NULL AND (last_run IS NULL OR last_run<?)
    AND json_extract(spec,'$.time')<=? AND (json_extract(spec,'$.cadence')='daily'
      OR (json_extract(spec,'$.cadence')='weekly' AND ?=1) OR (json_extract(spec,'$.cadence')='monthly' AND ?='01'))
      ORDER BY last_run,id LIMIT 3`,base.today,new Date((t+25200)*1000).toISOString().slice(11,16),weekDay(base.today),date(base.today).slice(-2))){
    try{await watch(base,w);}
    catch{await base.s('UPDATE manager_watches SET last_run=? WHERE id=?',base.today,w.id).run();console.warn('Manager report failed',w.id);}
  }
}

async function privateReply(d,t){
  if(!t||t.state==='running')return;
  const action=t.decision?{id:t.id,state:t.decision}:null;
  const message=['🔒 Personal',telegramCitations(t.answer||'',t.evidence),t.summary,t.decision].filter(Boolean);
  await send(d,message.join('\n\n'),action,true);
}

// Resolve mode before the existing order and stock handlers. Only a fresh owner
// authorization via the web can bind a private Telegram identity. Never accept a
// password or a username in a chat message as authority.
export async function personalTelegram(env,admin,m,command,ctx){
  if(m.chat.type!=='private'||m.from.is_bot||m.chat.id!==admin.telegram_chat_id||admin.telegram_user_id!==m.from.id)return false;
  const d=context(env,admin),name=command?.name;
  const access=await d.get('SELECT * FROM personal_links WHERE admin=? AND uid=? AND linked=?',d.admin,m.from.id,admin.linked_at);
  const ru=admin.language==='ru',vi=admin.language==='vi';
  const label=(a,b,c)=>ru?a:vi?c:b;
  if(name==='personal'||name==='work'){
    if(!access){
      if(name==='personal')await send(d,label(
        'Сначала откройте /admin и отправьте /personal, затем /telegram. Пароль вводите только на сайте.',
        'In /admin send /personal then /telegram to authorize this account. Enter passwords only on the website.',
        'Trong /admin, gửi /personal rồi /telegram. Chỉ nhập mật khẩu trên trang web.'));
      else await send(d,'Evil Space · Work');
      return true;
    }
    check(Number.isSafeInteger(m.message_id),'Invalid message.');
    const active=name==='personal';
    const changed=await d.s(`UPDATE personal_links SET active=?,last_command=?
      WHERE admin=? AND uid=? AND linked=? AND last_command<?`,+active,m.message_id,d.admin,access.uid,access.linked,m.message_id).run();
    if(changed.meta.changes){
      await send(d,active?label('🔒 Личный чат · /work — обратно в Evil Space',
        '🔒 Personal chat · /work to return to Evil Space','🔒 Cá nhân · /work để trở về Evil Space'):
        'Evil Space · Work · /personal',null,active);
    }
    return true;
  }
  if(!access)return false;
  // A late webhook from the previous mode must never land in the new history.
  if(!Number.isSafeInteger(m.message_id)||m.message_id<=access.last_command)return true;
  if(!access.active)return false;
  try{
    if(name==='history'){
      const last=await latestPersonal(d);
      if(last)await privateReply(d,last);
      else await send(d,'🔒 Personal · —',null,true);
      return true;
    }
    if(name==='memory'){
      const notes=await privateNotes(d);
      await send(d,'🔒 Personal\n'+(notes.map(n=>'#'+n.id+' '+(n.due?n.due+' · ':'')+n.body).join('\n')||'—'),null,true);
      return true;
    }
    if(command){
      await send(d,'🔒 Personal · /history · /memory · /work',null,true);
      return true;
    }
    await privateAccess(d);
    typing(d,ctx);
    const image=m.photo||m.document?await getPhoto(env,m):null;
    const work=async()=>{
      const t=await personalMessage(d,{text:m.text||m.caption||'',image,language:admin.language,
        request:access.uid+':'+access.linked+':'+m.message_id});
      if(t.state==='running')return;
      const claim=await d.s(`UPDATE personal_turns SET delivery='sending'
        WHERE admin=? AND id=? AND delivery IS NULL`,d.admin,t.id).run();
      if(!claim.meta.changes)return;
      await privateReply(d,t);
      await d.s("UPDATE personal_turns SET delivery='sent' WHERE admin=? AND id=?",d.admin,t.id).run();
    };
    const task=work().catch(async e=>{
      await send(d,'🔒 '+(e.status?e.message:'Check /history before retrying.'),null,true).catch(()=>{});
    });
    if(ctx?.waitUntil)ctx.waitUntil(task);
    else await task;
  }catch(e){await send(d,'🔒 '+(e.status?e.message:'Check /history.'),null,true).catch(()=>{});}
  return true;
}

export async function privateCallback(env,admin,data){
  const match=/^pv:([yn]):(\d+)$/.exec(data);
  if(!match)return;
  const d=context(env,admin);
  try{
    const state=await personalDecision(d,Number(match[2]),match[1]==='y');
    await send(d,'🔒 Personal · #'+match[2]+' · '+state,null,true);
  }catch(e){await send(d,'🔒 '+(e.status?e.message:'Check /history.'),null,true).catch(()=>{});}
}
