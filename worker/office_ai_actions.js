import { check, date, DAY, calendarMonth, monthEnd, id, number, oneOf, sqlDay, str, result, now } from './office_common.js';
import { obj, choice, integer, real, string, flag, mode, verify } from './office_ai_api.js';
import { billSchema, inspectBill, safeAuto, postBill, adjustBill } from './office_ai_bills.js';
import { inventory, menuVariants } from './office_inventory.js';
import { people } from './office_people.js';
import { stockTelegram } from './office_stock_telegram.js';
import { syncConfirmedMenuPayment } from './menu.js';
import { managerBooking } from './telegram.js';
import { drawer, money, querySchema } from './office_ai_metrics.js';

const payment=choice('cash','qr'), scope=choice('me','business');
const types={
  new_guest:{name:string,phone:string,telegram:string,email:string},
  new_stock:{name:string},
  record_payment:{order:integer,method:payment,revision:integer,amount:integer},
  none:{}, purchase:{bill:billSchema}, void_bill:{bill:integer,reason:string}, reimburse:{bill:integer,method:payment},
  remember:{scope,name:string,value:string},forget:{memory:integer},
  assign:{title:string,staff:integer,due:string},resolve:{task:integer,resolution:string},
  log:{venue:string,topic:string,subject:string,detail:string,value:real,unit:string,day:string,start:string,end:string},
  watch:{title:string,query:querySchema,days:integer,cadence:choice('daily','weekly','monthly'),time:string,
    field:string,condition:choice('always','above','below','nonempty'),threshold:real,telegram:flag},
  unwatch:{watch:integer},open_shift:{opening:integer},close_shift:{counted:integer,removed:integer,extraCashCosts:integer},
  count:{item:integer,qty:real},use:{item:integer,qty:real},waste:{item:integer,qty:real,reason:string},
  share_shortages:{recipient:string},
  pass:{client:integer,plan:choice('checkin','coworking-day','coworking-four-hours','coworking-month','coworking-month-drink'),
    member:integer,method:choice('cash','qr','paid','member'),item:integer,unit:integer},
  benefit:{client:integer,product:string},checkout:{client:integer},
  booking:{booking:integer,decision:choice('accept','decline','cancel')},
  fixed_cost:{day:string,name:choice('rent','wages','electricity','internet','other'),title:string,amount:integer,paid:flag,notApplicable:flag,existingExpense:integer}
};
export const proposalSchema={anyOf:Object.entries(types).map(([kind,fields])=>obj({kind:choice(kind),...fields}))};
const desk=['new_guest','record_payment','pass','booking','benefit','checkout','open_shift','close_shift'];
const stock=['new_stock','count','use','waste','share_shortages','purchase','void_bill'];
const owner=['reimburse','fixed_cost'];

function authorize(d,kind) {
  check(Object.hasOwn(types,kind)&&kind!=='none');
  if(desk.includes(kind)) d.need('desk');
  if(stock.includes(kind)) d.need('stock');
}
function dueDate(text){
  check(/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(text),'Use a local deadline YYYY-MM-DD HH:mm');
  const t=Date.parse(text.replace(' ','T')+':00+07:00')/1000;
  check(Number.isFinite(t)&&date(t)===text.slice(0,10)&&text.slice(11,13)<'24','Invalid local time');
  return t;
}
const nonempty=(v,n=150)=>str(v,n,true);

async function prepare(d,p,asset) {
  authorize(d,p.kind);
  let summary='',ownerOnly=owner.includes(p.kind),review=null;
  if(p.kind==='new_guest'){
    p.name=nonempty(p.name,100);
    const contacts=['phone','telegram','email'].map(k=>{
      p[k]=str(p[k],160);
      return p[k]?k+' '+p[k]:'';
    }).filter(Boolean);
    check(!await d.get(`SELECT 1 FROM customers WHERE archived_at IS NULL AND
      (name=? COLLATE NOCASE OR (phone=? AND phone!='') OR (telegram=? COLLATE NOCASE AND telegram!='')
        OR (email=? COLLATE NOCASE AND email!='')) LIMIT 1`,p.name,p.phone,p.telegram,p.email),
      'A guest with this name or contact already exists. Check the profile or clarify the name.',409);
    summary=['New guest · '+p.name,...contacts].join('\n');
  } else if(p.kind==='new_stock'){
    p.name=nonempty(p.name,110).replace(/\s+/g,' ');
    check(!await d.get('SELECT id FROM stock_items WHERE name=? COLLATE NOCASE',p.name),'Item already exists.',409);
    summary='New stock item · '+p.name+' · 0 pcs';
  } else if(p.kind==='record_payment'){
    const order=await d.get(`SELECT order_code,item_name,amount_vnd,checkout_revision FROM menu_orders
      WHERE id=? AND deleted_at IS NULL AND status='pending' AND expires_at>unixepoch()`,id(p.order));
    check(order&&order.amount_vnd===id(p.amount)&&order.checkout_revision===number(p.revision),
      'Order has changed or expired. Check unpaid orders again.',409);
    summary='Confirm payment · #'+order.order_code+' · '+order.item_name+' · '+money(p.amount)+' · '+
      oneOf(p.method,['cash','qr'])+' · sync Telegram';
  } else if(p.kind==='purchase'){
    review=await inspectBill(d,p.bill,asset);
    summary=review.summary;ownerOnly=review.owner;
  } else if(['reimburse','void_bill'].includes(p.kind)) {
    const bill=await d.get('SELECT * FROM manager_bills WHERE id=? AND void_at IS NULL',id(p.bill));
    check(bill,'Bill not found');
    if(p.kind==='void_bill'){
      check(bill.admin===d.admin||d.owner,'Select your own bill.',403);
      ownerOnly=bill.admin!==d.admin||bill.at<d.at-DAY||!!bill.reimbursement||
        !!(await d.get('SELECT 1 FROM manager_closings WHERE closed IS NOT NULL AND day IN (?,?,?)',bill.bought,bill.received,bill.paid));
    } else check(bill.tender==='personal'&&!bill.paid,'There is no open reimbursement.');
    summary='#'+p.bill+' · '+bill.vendor+' · '+money(bill.total)+' · '+(p.reason||p.method+' already returned');
  } else if(p.kind==='remember'||p.kind==='forget'){
    const target=p.kind==='forget'
      ? await d.get('SELECT * FROM manager_memory WHERE id=? AND scope IN (?,0) AND retired IS NULL',id(p.memory),d.admin)
      : await d.get('SELECT * FROM manager_memory WHERE scope=? AND name=? AND retired IS NULL',
        p.scope==='business'?0:d.admin,nonempty(p.name,80));
    if(p.kind==='forget') check(target,'Memory not found.');
    p.previous=target?.id||0;
    p.scopeId=target?.scope??(p.scope==='business'?0:d.admin);
    ownerOnly=!p.scopeId;
    summary=(ownerOnly?'Business':'Personal')+' · '+(target?.name||p.name)+'\n'+
      (target?target.value+' → ':'')+(p.kind==='forget'?'Forget':nonempty(p.value,500));
  } else if(p.kind==='assign'){
    const user=await d.get("SELECT email FROM admins WHERE id=? AND status='approved' AND must_change_password=0",id(p.staff));
    check(user,'Choose an active employee.');
    p.deadline=dueDate(p.due);
    summary=user.email+' · '+p.due+'\n'+nonempty(p.title,240);
  } else if(p.kind==='resolve'){
    const task=await d.get('SELECT * FROM manager_tasks WHERE id=? AND closed IS NULL',id(p.task));
    check(task&&(task.assigned===d.admin||task.actor===d.admin||d.owner),'Choose an open task assigned to you.');
    summary='#'+p.task+' '+task.title+' → '+nonempty(p.resolution,240);
  } else if(p.kind==='log'){
    p.venue=d.env.MANAGER_VENUE||'nha-trang';
    check(sqlDay(p.day)<=d.today&&Number.isFinite(p.value),'Check event date and value');
    p.started=null;p.ended=null;
    if(p.start||p.end){
      p.started=dueDate(p.start);p.ended=dueDate(p.end);
      check(p.started<p.ended && p.ended<=d.at && date(p.started)===p.day,'Check the start and end of this event.');
      p.unit='min';p.value=(p.ended-p.started)/60;
    }
    summary=p.venue+' · '+(p.started?p.start+' → '+p.end:p.day)+' · '+nonempty(p.topic,80)+'\n'+nonempty(p.subject)+' · '+p.value+' '+str(p.unit,40)+'\n'+str(p.detail,400);
  } else if(p.kind==='watch'){
    number(p.days,1,90);
    check(/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time),'Use HH:mm');
    check(['finance','stock','visits','sales','events','usage','waste','tasks','product','balances','purchases','retention','budget'].includes(p.query.metric),'This report is available interactively only.');
    if(p.query.metric==='stock') d.need('stock');
    if(['above','below'].includes(p.condition)) check(/^[a-zA-Z][a-zA-Z0-9]{0,50}$/.test(p.field),'Choose a numeric metric field.');
    p.pair=null;
    if(p.telegram){
      const link=await d.get(`SELECT linked_at,telegram_user_id uid FROM admin_telegram_links WHERE admin_id=?
        AND telegram_user_id=telegram_chat_id AND notifications_enabled=1`,d.admin);
      check(link,'Link your private Telegram and enable notifications first.');
      p.pair=link.uid+':'+link.linked_at;
    }
    summary=nonempty(p.title)+' · '+p.cadence+' '+p.time+' · '+p.days+'d · '+p.query.metric+
      ' '+p.query.group+' '+p.query.search+' · '+p.condition+(['above','below'].includes(p.condition)?' '+p.field+' '+p.threshold:'')+(p.telegram?' · Telegram':' · web');
  } else if(p.kind==='unwatch'){
    const watch=await d.get('SELECT title FROM manager_watches WHERE id=? AND admin=? AND stopped IS NULL',id(p.watch),d.admin);
    check(watch,'Report not found.');summary=watch.title;
  } else if(p.kind==='open_shift'){
    summary=date(d.today)+' · '+money(number(p.opening));
  } else if(p.kind==='close_shift'){
    const f=await drawer(d,d.today);
    check(f.shift&&!f.shift.closed,'Open a shift first.');
    p.expected=f.expectedBeforeRemovals-number(p.removed)-number(p.extraCashCosts);
    p.difference=number(p.counted)-p.expected;
    summary=`${date(d.today)} · expected ${money(p.expected)} · counted ${money(p.counted)} · difference ${money(p.difference)}
Till purchases ${money(f.tillPurchases)} · withdrawals ${money(p.removed)} · extra cash costs ${money(p.extraCashCosts)}
Manual payments to verify: ${f.manualPaymentsToCheck}. Do not include QR or recorded till purchases in extra costs.`;
  } else if(['count','use','waste'].includes(p.kind)){
    const item=await d.get('SELECT name,on_hand FROM stock_items JOIN stock_on_hand ON item=id WHERE active=1 AND id=?',id(p.item));
    check(item,'Unknown stock item.');p.before=item.on_hand;
    number(p.qty,p.kind==='count'?0:0.001,1e8,false);
    if(p.kind!=='count') check(p.before>=p.qty,'Check the remaining stock.');
    if(p.kind==='waste') nonempty(p.reason,240);
    summary=item.name+' · '+p.before+' → '+(p.kind==='count'?p.qty:p.before-p.qty)+' packs '+(p.reason||'');
  } else if(p.kind==='share_shortages'){
    const recipient=(await stockTelegram(d,'inventory-recipients',{})).recipients.find(r=>r.key===p.recipient);
    check(recipient,'Select a linked buyer.');
    const items=(await inventory(d,'inventory-items',{})).items.filter(i=>i.onHand===0);
    check(items.length,'No zero balances');
    summary='Telegram → '+recipient.name+'\n'+items.map(i=>i.name).join(', ');
  } else if(p.kind==='booking'){
    const book=await d.get('SELECT name,status,service_day FROM booking_requests WHERE id=?',id(p.booking));
    check(book&&(book.status==='new'||(book.status==='accepted'&&p.decision==='cancel')),'Booking has changed.');
    summary='#'+p.booking+' '+book.name+' · '+date(book.service_day)+' · '+book.status+' → '+p.decision+' · notify guest';
  } else {
    if(p.kind==='fixed_cost'){
      const month=calendarMonth(sqlDay(nonempty(p.day,10)));
      check(month<=d.today && (p.notApplicable ? !p.amount&&!p.paid : id(p.amount)),'Check the month or total.');
      const current=await d.get(`SELECT c.expense,e.void_at FROM manager_costs c LEFT JOIN office_expenses e ON e.id=c.expense
        WHERE c.name=? AND c.month=?`,p.name,month);
      check(!current||current.void_at!=null||(!current.expense&&!p.notApplicable),'Already classified. Check the existing monthly expense.');
      if(p.existingExpense){
        const existing=await d.get(`SELECT * FROM office_expenses WHERE id=? AND kind='fixed' AND void_at IS NULL`,id(p.existingExpense));
        check(!p.notApplicable && existing && calendarMonth(existing.day)===month && existing.amount===p.amount &&
          existing.title===p.title && existing.paid===+p.paid,'Match the existing fixed expense and amount.');
      }else if(!p.notApplicable){
        check(!await d.get(`SELECT 1 FROM office_expenses WHERE kind='fixed' AND amount=? AND void_at IS NULL
          AND day>=? AND day<? AND id NOT IN (SELECT expense FROM manager_costs WHERE expense IS NOT NULL)`,
          p.amount,month,monthEnd(month)),'Check the matching fixed expense. Link the existing ID instead of recording it twice.');
      }
      summary=(p.existingExpense?'Link expense #'+p.existingExpense+' · ':'')+date(month)+' · '+p.name+' · '+nonempty(p.title,120)+' · '+(p.notApplicable?'N/A':money(p.amount)+(p.paid?' paid':' unpaid'));
    } else {
      const c=await d.get('SELECT name FROM customers WHERE id=? AND archived_at IS NULL',id(p.client));
      check(c,'Select an active client.');
      summary=c.name+' #'+p.client;
      if(p.kind==='pass'){
        const options=await people(d,'passes',{});
        if(p.plan==='checkin'){
          check(p.method==='member'&&p.member&&!p.item,'Select an active membership.');
          check(options.rows.some(m=>m.id===p.member&&m.client===p.client&&!m.cancelled_at&&m.starts_at<=d.at&&m.expires_at>d.at),'Membership unavailable.');
          summary+=' · check in #'+p.member;
        } else if(p.method==='paid'){
          check(options.open.some(m=>m.id===p.item&&m.unit===p.unit&&m.item_key===p.plan&&(!m.customer_id||m.customer_id===p.client)),'Choose an unassigned paid unit');
          summary+=' · '+p.plan+' · prepaid #'+p.item+' / '+p.unit;
        } else {
          check(!p.item&&['qr','cash'].includes(p.method),'Choose payment method');
          check(!options.open.some(m=>m.customer_id===p.client&&m.item_key===p.plan),'Assign the existing paid unit first.');
          p.price=id(options.prices[p.plan]);summary+=' · '+p.plan+' · received '+money(p.price)+' via '+p.method;
        }
      } else if(p.kind==='benefit'){
        check((await menuVariants(d)).some(v=>v.drink&&v.product===p.product),'Choose a menu drink.');
        summary+=' · included '+p.product;
      } else summary+=' · check out today';
    }
  }
  return {summary,ownerOnly,review};
}

export async function stage(d,turn,p,asset,scan,reply,source=0) {
  check(mode(d.env,d.admin)!=='read'&&mode(d.env,d.admin)!=='off','Manager writes are paused.',403);
  const {summary,ownerOnly,review}=await prepare(d,p,asset);
  const candidate=p.kind==='purchase'&&source===turn.id&&safeAuto(scan,p.bill,review);
  const auto=mode(d.env,d.admin)==='auto'&&candidate;
  await verify(d);
  const r=await d.s(`INSERT INTO manager_actions(turn,admin,at,expires,kind,payload,summary,state,owner_only,attachment,reference,auto_candidate)
    SELECT ?,?,?,?,?,?,?,'pending',?,?,?,? WHERE EXISTS (SELECT 1 FROM manager_turns WHERE id=? AND state='running')`,
    turn.id,d.admin,d.at,d.at+(ownerOnly?DAY:1800),p.kind,JSON.stringify(p),summary,+ownerOnly,asset,source||null,+candidate,turn.id).run();
  check(r.meta.changes,'Request expired.',409);
  const key=r.meta.last_row_id;
  if(auto) return decide(d,key,true,true);
  return {id:key,state:'pending',summary,kind:p.kind,ownerOnly,reply};
}

export async function decide(d,key,accept,auto=false) {
  await verify(d);
  const a=await d.get('SELECT * FROM manager_actions WHERE id=?',id(key));
  check(a&&(a.admin===d.admin||(a.owner_only&&d.owner)),'Request not found.',404);
  const display=state=>({id:a.id,kind:a.kind,state,summary:a.summary,ownerOnly:!!a.owner_only});
  if(a.state!=='pending') return {...display(a.state),reply:a.result};
  if(!accept) {
    const declined=await d.s("UPDATE manager_actions SET state='cancelled',finished=? WHERE id=? AND state='pending'",d.at,a.id).run();
    check(declined.meta.changes,'Already handled',409);return display('cancelled');
  }
  check(mode(d.env,d.admin)==='auto'||mode(d.env,d.admin)==='review','Manager writes are paused.',403);
  if(a.owner_only)d.need('owner');
  check(a.expires>now(),'Preview expired. Ask again.',409);
  const p=JSON.parse(a.payload);
  const prepared=await prepare(d,p,a.attachment);
  check(prepared.summary===a.summary&&(!prepared.ownerOnly||d.owner),'Details changed. Ask for a new preview.',409);
  const nonce='manager:'+a.id;
  const {s,guard,at}=d;
  const done=(state='saved')=>[
    guard("EXISTS(SELECT 1 FROM manager_actions WHERE id=? AND state='pending' AND expires>unixepoch())",a.id),
    s('UPDATE manager_actions SET state=?,finished=?,result=? WHERE id=?',state,at,auto?'automatic':'confirmed',a.id),
  ];
  // Wrap pre-existing domain writes in the very same conditional D1 batch.
  const wrapped={...d,commit:(ops,name,k,details)=>d.commit([...done(),...ops],name,k,{...details,manager:a.id},nonce)};
  const ops=[];
  await verify(d);
  switch(p.kind){
    case 'purchase': ops.push(...await postBill(d,a,p.bill));break;
    case 'void_bill':
    case 'reimburse': ops.push(...await adjustBill(d,p));break;
    case 'remember':
    case 'forget':
      if(p.previous) ops.push(s('UPDATE manager_memory SET retired=? WHERE id=? AND retired IS NULL',at,p.previous));
      if(p.kind==='remember') ops.push(s('INSERT INTO manager_memory(scope,name,value,author,action,at) VALUES(?,?,?,?,?,?)',
        p.scopeId,p.name.trim(),p.value.trim(),d.admin,a.id,at));
      break;
    case 'assign':ops.push(s('INSERT INTO manager_tasks(title,assigned,due,actor,at) VALUES(?,?,?,?,?)',p.title,p.staff,p.deadline,d.admin,at));break;
    case 'resolve':ops.push(guard('EXISTS(SELECT 1 FROM manager_tasks WHERE id=? AND closed IS NULL)',p.task),
      s('UPDATE manager_tasks SET closed=?,resolved_by=?,resolution=? WHERE id=?',at,d.admin,p.resolution,p.task));break;
    case 'log':ops.push(s(`INSERT INTO manager_events(venue,kind,subject,detail,value,unit,day,at,actor,action,started,ended,revision)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,(SELECT max(id) FROM manager_memory WHERE scope=0 AND name=? AND retired IS NULL))`,
      p.venue,p.topic,p.subject,p.detail,p.value,p.unit,sqlDay(p.day),at,d.admin,a.id,p.started,p.ended,p.topic));break;
    case 'watch':ops.push(s('INSERT INTO manager_watches(admin,title,spec,at,pair) VALUES(?,?,?,?,?)',d.admin,p.title,JSON.stringify(p),at,p.pair));break;
    case 'unwatch':ops.push(s('UPDATE manager_watches SET stopped=? WHERE id=? AND admin=?',at,p.watch,d.admin));break;
    case 'open_shift':ops.push(s('INSERT INTO manager_closings(day,opening,actor,at) VALUES(?,?,?,?)',d.today,p.opening,d.admin,at));break;
    case 'close_shift':{
      const f=await drawer(d,d.today);
      check(f.expectedBeforeRemovals-p.removed-p.extraCashCosts===p.expected,'Drawer changed.',409);
      ops.push(guard('EXISTS(SELECT 1 FROM manager_closings WHERE day=? AND closed IS NULL)',d.today),
        s('UPDATE manager_closings SET closed=?,expected=?,counted=?,removed=?,expenses=?,difference=? WHERE day=?',
          at,p.expected,p.counted,p.removed,p.extraCashCosts,p.difference,d.today),
        s('INSERT INTO office_shifts VALUES(?,?,?,?,?,?,?)',d.today,f.shift.opening,p.counted,p.removed,p.extraCashCosts+f.tillPurchases,d.actor,at),
        s("INSERT INTO manager_snapshots(admin,day,at,result,state) VALUES(?,?,?,?,'close')",d.admin,d.today,at,JSON.stringify({drawer:f,close:p})));
      if(p.difference) ops.push(s('INSERT INTO manager_tasks(title,assigned,due,actor,at) VALUES(?,?,?,?,?)',
        'Recount '+date(d.today)+' · '+money(p.difference),d.admin,at+900,d.admin,at));
      break;
    }
    case 'fixed_cost': {
      const month=calendarMonth(sqlDay(p.day));
      ops.push(s(`DELETE FROM manager_costs WHERE month=? AND name=? AND
        (expense IS NULL OR EXISTS(SELECT 1 FROM office_expenses WHERE id=expense AND void_at IS NOT NULL))`,month,p.name));
      if(p.existingExpense) ops.push(guard("EXISTS(SELECT 1 FROM office_expenses WHERE id=? AND void_at IS NULL AND kind='fixed' AND amount=?)",p.existingExpense,p.amount));
      if(!p.notApplicable&&!p.existingExpense) ops.push(s(`INSERT INTO office_expenses(day,at,actor,title,amount,kind,paid)
        VALUES(?,?,?,?,?,'fixed',?)`,sqlDay(p.day),at,d.actor,p.title,p.amount,+p.paid));
      ops.push(s(`INSERT INTO manager_costs(month,name,expense,actor,at) VALUES(?,?,${p.notApplicable||p.existingExpense?'?':'last_insert_rowid()'},?,?)`,
        month,p.name,...(p.notApplicable||p.existingExpense?[p.existingExpense||null]:[]),d.admin,at));break;
    }
    case 'checkout':
      ops.push(guard('EXISTS(SELECT 1 FROM office_attendance WHERE day=? AND client=? AND at<=?)',d.today,p.client,at),
        s('INSERT INTO manager_departures VALUES(?,?,?,?)',d.today,p.client,at,d.admin));break;
    case 'new_guest':{
      const insert={...wrapped,commit:(ops,name,k,details)=>wrapped.commit([
        guard(`NOT EXISTS(SELECT 1 FROM customers WHERE archived_at IS NULL AND
          (name=? COLLATE NOCASE OR (phone=? AND phone!='') OR (telegram=? COLLATE NOCASE AND telegram!='')
            OR (email=? COLLATE NOCASE AND email!='')))`,p.name,p.phone,p.telegram,p.email),...ops],name,k,details)};
      await people(insert,'client-save',{name:p.name,phone:p.phone,email:p.email,telegram:p.telegram});
      return display('saved');
    }
    case 'new_stock':await inventory(wrapped,'inventory-new',{name:p.name,nonce});return display('saved');
    case 'record_payment':{
      const fresh=`id=? AND status='pending' AND deleted_at IS NULL AND expires_at>unixepoch()
        AND checkout_revision=? AND amount_vnd=?`;
      const args=[p.order,p.revision,p.amount];
      const saved=await wrapped.commit([guard('EXISTS(SELECT 1 FROM menu_orders WHERE '+fresh+')',...args),
        s(`UPDATE menu_orders SET status='paid',paid_at=?,paid_by_email=?,payment_method=?,
          paid_by_telegram_user_id=? WHERE ${fresh}`,at,d.actor,p.method,d.session.telegram_user_id??null,...args),
        guard('changes()=1')],'manager.record_payment',p.order,{method:p.method});
      if(saved.length){
        try { await syncConfirmedMenuPayment(d.env,p.order); }
        catch { console.warn('Order payment recorded, sync needs review',p.order); }
      }
      return display('saved');
    }
    case 'pass':await people(wrapped,'pass',{...p,nonce});return display('saved');
    case 'benefit':await inventory(wrapped,'benefit',{...p,nonce});return display('saved');
    case 'use':await inventory(wrapped,'inventory-save',{lines:[{item:p.item,before:p.before,change:-p.qty}],nonce});return display('saved');
    case 'count':await inventory(wrapped,'counts',{lines:[{item:p.item,qty:p.qty}],nonce,confirm:true});return display('saved');
    case 'waste':await inventory(wrapped,'waste',{...p,nonce});return display('saved');
    case 'booking':
    case 'share_shortages':{
      // A notification can have an unknown outcome. Never emit it twice on a retry.
      const lock=await d.commit(done('sending'),'manager.send',a.id,{kind:a.kind});
      check(lock.length,'Already handled',409);
      let state='uncertain';
      try {
        if(p.kind==='booking') state=await managerBooking(d,p);
        else state=(await stockTelegram(d,'inventory-send',{recipient:p.recipient,nonce})).state;
      } finally {
        await s('UPDATE manager_actions SET state=? WHERE id=?',state,a.id).run();
      }
      return display(state);
    }
    default:check(false,'Unsupported action');
  }
  await wrapped.commit(ops,'manager.'+p.kind,a.id,{requester:a.admin,auto});
  return display('saved');
}
