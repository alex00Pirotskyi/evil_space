import { check, date, day, DAY, monthEnd, number, range, str } from './office_common.js';
import { soldItems } from './office_ai_sales.js';
import { finance } from './office_reports.js';
import { costs, units, menuVariants } from './office_inventory.js';
import { config } from './office_common.js';
import { stockTelegram } from './office_stock_telegram.js';
import { people } from './office_people.js';
import { allowance, choice, obj, string, integer } from './office_ai_api.js';

export const metrics = [
  'finance','sales','sales_to_now','product','orders','unpaid','expenses','purchases','balances','stock','usage','waste',
  'people','visits','bookings','passes','drinks','retention','staff','tasks','drawer','buyers','events',
  'watches','snapshots','budget','memory','bills','pending','recipes','campaigns','activity',
];
export const querySchema = obj({metric:choice(...metrics),from:string,to:string,search:string,
  group:choice('none','day','hour','method','staff','vendor','item','kind','month'),offset:integer});
const limit=36;
const pick=(a,keys)=>Object.fromEntries(keys.map(k=>[k,a[k]]));
export function money(v) { return v==null?'—':Number(v).toLocaleString('en-US')+' ₫'; }
export async function drawer(d,t) {
  d.need('desk');
  const [shift,flow,expenses,unclassified]=await Promise.all([
    d.get('SELECT * FROM manager_closings WHERE day=?',t),
    d.get(`SELECT (SELECT coalesce(sum(amount),0) FROM office_sales WHERE method='cash' AND at>=? AND at<?)
      - (SELECT coalesce(sum(amount),0) FROM office_refunds WHERE method='cash' AND at>=? AND at<?) cash`,t,t+DAY,t,t+DAY),
    d.get(`SELECT coalesce(sum(total),0) till FROM manager_bills WHERE paid=? AND void_at IS NULL
      AND coalesce(reimbursement,tender)='cash'`,t),
    d.get(`SELECT (SELECT count(*) FROM office_expenses WHERE day=? AND paid=1 AND void_at IS NULL AND manager_bill IS NULL)
      + (SELECT count(*) FROM stock_receipts WHERE day=? AND origin!='manager' AND state!='rejected' AND void_at IS NULL) n`,t,t)
  ]);
  return {shift,netCashSales:flow.cash,tillPurchases:expenses.till,manualPaymentsToCheck:unclassified.n,
    expectedBeforeRemovals:shift?shift.opening+flow.cash-expenses.till:null};
}

export function financeSummary(f) {
  return {currency:'VND',netCollected:f.cash,earned:f.earned,operatingProfitEstimate:f.profit,
    marginPercent:f.earned>0&&f.profit!=null?Math.round(10000*f.profit/f.earned)/100:null,
    provisional:f.warnings.length>0, ...pick(f,['methods','cashChange','inputs','spoil','consumables',
      'other','fixed','deferred','purchases','category','free','freeCost','unknown','unassigned',
      'missingFixed','warnings','missing','missingReceipts','budgets','incomplete']),
    transactions:f.sales.length,refunds:f.refunds.reduce((n,r)=>n+r.amount,0)};
}

const groups={
  day:"date(at,'unixepoch','+7 hours')", hour:"strftime('%H',at,'unixepoch','+7 hours')",
  month:"strftime('%Y-%m',at,'unixepoch','+7 hours')",method:'method',staff:'actor',
  vendor:'supplier',item:'item',kind:'kind',none:"'total'"
};
function groupBy(k,extra) {
  check(['none','day','hour','month',...extra].includes(k),'Unsupported grouping. Use none, day, hour, month or '+extra.join(', '));
  return groups[k];
}
async function products(d,start,end,term,offset) {
  const [served,stock,orders]=await Promise.all([units(d,start,end),costs(d,end,await config(d)),
    d.rows(`SELECT 'o'||o.id source,o.amount_vnd paid,o.original_amount_vnd gross,
      (SELECT coalesce(sum(amount),0) FROM office_refunds WHERE source='o'||o.id) refunded
      FROM menu_orders o WHERE status='paid' AND deleted_at IS NULL AND coalesce(paid_at,created_at)>=?
      AND coalesce(paid_at,created_at)<?`,start,end)]);
  const sales=new Map(orders.map(r=>[r.source,r])), table=new Map();
  for(const row of served) {
    const key=row.product+':'+row.variant;
    if(!(key+' '+row.label).toLowerCase().includes(term)) continue;
    const recipe=stock.recipe(key,row.at);
    if(!table.has(key)) table.set(key,{key,name:row.label,sold:0,free:0,allocatedVnd:0,cost:0,
      costEstimated:false,missing:0,refundAmbiguous:false,parts:{}});
    const v=table.get(key);
    if(row.free) v.free+=row.qty;
    else {
      const sale=sales.get(row.source);
      v.sold+=row.qty;
      if(sale?.refunded||!sale?.gross) v.refundAmbiguous=true;
      v.allocatedVnd+=Math.round(row.price*row.qty*(sale?.gross?sale.paid/sale.gross:1));
    }
    if(recipe.cost==null) v.missing+=row.qty;
    else v.cost+=Math.round(recipe.cost*row.qty);
    v.costEstimated ||= recipe.estimated;
    for(const p of recipe.parts) {
      const k='i'+p.item, part=v.parts[k]??={name:p.name,used:0,cost:0};
      part.used+=p.qty*row.qty;
      part.cost+=p.cost*row.qty;
    }
  }
  return [...table.values()].slice(offset,offset+limit+1).map(v=>({...v,
    contributionEstimate:v.missing||v.refundAmbiguous?null:v.allocatedVnd-v.cost}));
}

// No model-provided identifiers or SQL reach D1. Contact details and device diagnostics stay local.
export async function query(d,q) {
  const [start,end]=range({start:q.from||date(d.today),end:q.to||q.from||date(d.today)},366);
  const offset=number(q.offset??0,0,10000), term=str(q.search,120).toLowerCase(), like='%'+term+'%';
  const rows=(sql,...args)=>d.rows(sql+' LIMIT ? OFFSET ?',...args,limit+1,offset);
  const page=a=>a.slice(offset,offset+limit+1);
  const group=q.group||'none';
  const info={metric:q.metric,group,offset,from:date(start),to:date(end-DAY),asOf:d.at,zone:'Asia/Ho_Chi_Minh'};
  let data;
  switch(q.metric){
    case 'finance': {
      const f=await finance(d,start,end);
      data=financeSummary(f);
      break;
    }
    case 'sales':
    case 'sales_to_now': {
      const cutoff=q.metric==='sales_to_now'?d.at-d.today+1:DAY;
      if(cutoff!==DAY) info.localCutoff=new Date((d.at+25200)*1000).toISOString().slice(11,19);
      if(group==='item'){
        const report=await soldItems(d,start,end,cutoff,like,limit,offset);
        data=report.data;
        info.periodTotals=report.periodTotals;
        if(term)info.filter=term;
        break;
      }
      data=await rows(`WITH movement AS (
        SELECT at,method,actor,amount,'payment' kind FROM office_sales
        UNION ALL SELECT at,method,actor,-amount,'refund' FROM office_refunds)
        SELECT ${groupBy(group,['method','staff','kind'])} bucket,sum(amount) netVnd,
        count(*) FILTER (WHERE kind='payment') sales,count(*) FILTER (WHERE kind='refund') refunds,
        round(avg(amount) FILTER (WHERE kind='payment')) averagePaid
        FROM movement WHERE at>=? AND at<? AND (at+25200)%86400<? AND lower(coalesce(actor,'')||' '||coalesce(method,'')) LIKE ?
        GROUP BY 1 ORDER BY 1 DESC`,start,end,cutoff,like);
      break;
    }
    case 'unpaid':
      d.need('desk');
      data=await rows(`SELECT id,order_code,item_name,amount_vnd,checkout_revision,expires_at FROM menu_orders
        WHERE status='pending' AND deleted_at IS NULL AND expires_at>unixepoch()
        AND lower(order_code||' '||item_name) LIKE ? ORDER BY created_at DESC,id DESC`,like);break;
    case 'orders':
      data=await rows(`SELECT source,at,title,amount,method,actor,
        (SELECT group_concat(item_name||' × '||quantity,' · ') FROM menu_order_items
          WHERE substr(s.source,1,1)='o' AND order_id=cast(substr(s.source,2) AS INTEGER)) items FROM office_sales s
        WHERE at>=? AND at<? AND lower(title||' '||source) LIKE ? ORDER BY at DESC,source`,start,end,like);
      break;
    case 'product': data=await products(d,start,end,term,offset);break;
    case 'expenses':
      data=await rows(`SELECT id,day,title,amount,kind,paid,manager_bill,actor FROM office_expenses
        WHERE void_at IS NULL AND day>=? AND day<? AND lower(title) LIKE ? ORDER BY day DESC,id DESC`,start,end,like);
      break;
    case 'bills':
      data=await rows(`SELECT b.id,b.vendor,b.invoice,b.total,b.bought,b.received,b.paid,b.tender,b.reimbursement,a.email payer,
        b.void_at,b.attachment IS NOT NULL photo FROM manager_bills b LEFT JOIN admins a ON a.id=b.admin
        WHERE b.bought>=? AND b.bought<? AND lower(b.vendor||' '||b.id) LIKE ? ORDER BY b.id DESC`,start,end,like);
      break;
    case 'balances':
      data=await rows(`SELECT b.id,a.email owedTo,b.bought,b.vendor,b.total FROM manager_bills b
        LEFT JOIN admins a ON a.id=b.admin WHERE b.void_at IS NULL AND b.tender='personal' AND b.paid IS NULL ORDER BY b.id`);
      break;
    case 'purchases': {
      const source=`SELECT r.id ref,r.day at,r.actor,r.state,r.supplier,i.name item,l.qty,l.pack,i.unit,l.amount,l.category kind
        FROM stock_lines l JOIN stock_items i ON l.item=i.id JOIN stock_receipts r ON r.id=l.receipt
        WHERE r.day>=? AND r.day<? AND r.void_at IS NULL AND r.state!='rejected' AND lower(r.supplier||' '||i.name||' '||l.category) LIKE ?`;
      data=await rows(group==='none'?source+' ORDER BY r.day DESC,l.id DESC':
        `SELECT ${groupBy(group,['staff','vendor','item','kind'])} bucket,item,unit,sum(qty*pack) baseUnits,
        sum(amount) vnd,round(sum(amount)*1.0/sum(qty*pack),4) perUnit FROM (${source}) GROUP BY 1,2,3 ORDER BY 1 DESC`,start,end,like);
      break;
    }
    case 'stock':
      d.need('stock');
      data=await rows(`SELECT i.id,i.name,i.unit,i.pack,i.supplier,i.minimum,i.target,h.on_hand packs,
        (SELECT max(day) FROM stock_counts c WHERE c.item=i.id AND void_at IS NULL) lastCount,
        max(0,i.target-h.on_hand-coalesce((SELECT sum(qty) FROM office_incoming n WHERE n.item=i.id AND closed_at IS NULL),0)) shortage
        FROM stock_items i JOIN stock_on_hand h ON i.id=h.item WHERE i.active=1 AND lower(i.name||' '||i.supplier) LIKE ?
        ORDER BY packs,i.id`,like);break;
    case 'recipes': {
      const stock=await costs(d,end,await config(d));
      data=page((await menuVariants(d)).filter(v=>(v.product+' '+v.label).toLowerCase().includes(term))
        .map(v=>({...v,...stock.recipe(v.product,end-1)})));break;
    }
    case 'usage':
    case 'waste': {
      const waste=q.metric==='waste';
      data=await rows(`SELECT i.name,i.unit,m.day,m.qty,m.pack,m.actor${waste?',m.reason':''} FROM
        ${waste?'stock_waste':'stock_used'} m JOIN stock_items i ON i.id=m.item
        WHERE m.day>=? AND m.day<? AND lower(i.name) LIKE ? ${waste?'AND m.void_at IS NULL':''} ORDER BY m.id DESC`,start,end,like);break;
    }
    case 'people':
      d.need('desk');
      check(term,'Supply a guest name or ID');
      data=await rows(`SELECT id,name FROM customers WHERE archived_at IS NULL AND
        (lower(name) LIKE ? OR id=? OR (?!='' AND (phone=? OR lower(telegram)=? OR lower(email)=?))) ORDER BY id DESC`,like,term,term,term,term,term);break;
    case 'passes': {
      const p=await people(d,'passes',{});
      data={prices:p.prices,passes:page(p.rows.filter(v=>(v.name+' '+v.client).toLowerCase().includes(term))
        .map(v=>pick(v,['id','name','client','plan','starts_at','expires_at','cancelled_at','used']))),
        unassigned:p.open.slice(0,20).map(v=>pick(v,['id','item_key','unit','customer_id','order_code']))};break;
    }
    case 'drinks':
      d.need('desk');data=page((await menuVariants(d)).filter(v=>v.drink&&(v.label+' '+v.product).toLowerCase().includes(term)));break;
    case 'bookings':
      d.need('desk');data=await rows(`SELECT id,service_day,status,name,customer_id FROM booking_requests
        WHERE service_day BETWEEN ? AND ? AND lower(coalesce(name,'')||' '||id) LIKE ? ORDER BY id DESC`,start,end-1,like);break;
    case 'visits':
      data=await rows(`WITH visits AS (SELECT a.day,a.client,min(a.at) arrival,x.at exitAt FROM office_attendance a
        LEFT JOIN manager_departures x ON a.client=x.client AND a.day=x.day WHERE a.day>=? AND a.day<?
        GROUP BY a.day,a.client)
        SELECT day,count(*) checkIns,count(exitAt) exits,round(sum(exitAt-arrival)/3600.0,2) verifiedDeskHours
        FROM visits GROUP BY day ORDER BY day DESC`,start,end);
      if(start<=d.today&&end>d.today) info.capacity=await d.get(`SELECT total_desks,
        (SELECT count(*) FROM visits WHERE office_sale_only=0 AND deleted_at IS NULL AND created_at>=? AND created_at<?) reservedOrVisited
        FROM site_state WHERE id=1`,d.today,d.today+DAY);
      break;
    case 'retention':
      data=await d.get(`WITH cohort AS (SELECT client,min(day) first FROM office_attendance WHERE client IS NOT NULL GROUP BY client)
        SELECT count(*) newClients, count(*) FILTER(WHERE first+14*86400<=?) mature14,
        count(*) FILTER(WHERE first+14*86400<=? AND EXISTS(SELECT 1 FROM office_attendance a WHERE a.client=c.client AND a.day>first AND a.day<=first+14*86400)) returning14,
        count(*) FILTER(WHERE first+28*86400<=?) mature28,
        count(*) FILTER(WHERE first+28*86400<=? AND EXISTS(SELECT 1 FROM office_attendance a WHERE a.client=c.client AND a.day>first AND a.day<=first+28*86400)) returning28
        FROM cohort c WHERE first>=? AND first<?`,d.today,d.today,d.today,d.today,start,end);break;
    case 'staff': data=await rows("SELECT id,email FROM admins WHERE status='approved' AND must_change_password=0 ORDER BY id");break;
    case 'buyers': data=(await stockTelegram(d,'inventory-recipients',{})).recipients;break;
    case 'drawer': data=await drawer(d,start);break;
    case 'tasks': data=await rows(`SELECT * FROM manager_tasks WHERE (closed IS NULL OR (closed>=? AND closed<?))
      AND lower(title) LIKE ? ORDER BY closed IS NULL DESC,due,id`,start,end,like);break;
    case 'events': {
      const params=[d.env.MANAGER_VENUE||'nha-trang',start,end,like];
      const source=`SELECT id,day,coalesce(started,day) at,kind,subject,detail,value,unit,actor,revision,started,ended FROM manager_events
        WHERE venue=? AND day>=? AND day<? AND lower(kind||' '||subject||' '||detail) LIKE ?`;
      data=await rows(group==='none'?source+' ORDER BY id DESC':
        `SELECT ${groupBy(group,['kind','staff'])} bucket,kind,unit,count(*) entries,sum(value) total,avg(value) mean
        FROM (${source}) GROUP BY 1,2,3 ORDER BY 1 DESC`,...params);break;
    }
    case 'watches': data=await rows('SELECT id,title,spec FROM manager_watches WHERE admin=? AND stopped IS NULL ORDER BY id DESC',d.admin);break;
    case 'snapshots': data=await rows('SELECT id,day,watch,state,substr(result,1,900) report FROM manager_snapshots WHERE admin=? ORDER BY id DESC',d.admin);break;
    case 'budget': data={...await allowance(d),byChannel:await d.rows(`SELECT t.channel,count(DISTINCT t.id) turns,
      count(DISTINCT CASE WHEN t.state='done' THEN t.id END) completed,count(*) calls,
      sum(u.nanos)/1e9 usd,sum(u.nanos)/1e9/nullif(count(DISTINCT CASE WHEN t.state='done' THEN t.id END),0) usdPerCompleted
      FROM manager_usage u JOIN manager_turns t ON u.turn=t.id WHERE u.month=? GROUP BY t.channel`,date(d.today).slice(0,7)),byPurpose:await d.rows(`SELECT purpose,model,count(*) calls,sum(nanos)/1e9 usd,
      sum(input) inputTokens,sum(output) outputTokens,avg(elapsed) avgMs FROM manager_usage WHERE month=? GROUP BY purpose,model`,date(d.today).slice(0,7))};break;
    case 'activity':
      data=await d.rows(`SELECT t.channel,t.language,count(*) turns,count(DISTINCT t.admin) employees,
        count(*) FILTER (WHERE t.attachment IS NOT NULL) images,
        count(*) FILTER (WHERE t.state='error') errors,
        count(*) FILTER (WHERE a.kind='purchase') proposed,
        count(*) FILTER (WHERE a.auto_candidate=1) candidates,
        count(*) FILTER (WHERE a.auto_candidate=1 AND a.state='cancelled') cancelledCandidates,
        count(*) FILTER (WHERE a.kind='purchase' AND a.state='saved') posted,
        count(*) FILTER (WHERE b.void_at IS NOT NULL) reversed,
        count(*) FILTER (WHERE a.owner_only=1 AND a.state='pending') awaitingOwner,
        round(avg(t.finished-t.at),1) meanSeconds
        FROM manager_turns t LEFT JOIN manager_actions a ON a.turn=t.id LEFT JOIN manager_bills b ON b.id=a.id
        WHERE t.at>=? AND t.at<? GROUP BY t.channel,t.language`,start,end);
      break;
    case 'memory': data=await rows('SELECT id,scope,name,value,at FROM manager_memory WHERE scope IN (0,?) AND retired IS NULL AND lower(name) LIKE ? ORDER BY id DESC',d.admin,like);break;
    case 'pending': data=await rows("SELECT id,kind,summary,state FROM manager_actions WHERE admin=? AND state IN ('pending','clarify') AND expires>? ORDER BY id DESC",d.admin,d.at);break;
    case 'campaigns': data=await rows(`SELECT c.id,c.title,c.start,c.end,c.budget,count(t.line) gifts,count(DISTINCT t.client) guests
      FROM office_campaigns c LEFT JOIN gift_tags t ON t.campaign=c.id WHERE c.start<? AND c.end>? GROUP BY c.id`,end,start);break;
    default: check(false,'Unknown measure');
  }
  if(Array.isArray(data)&&data.length>limit){info.next=offset+limit;data=data.slice(0,limit);}
  return {...info,data};
}
