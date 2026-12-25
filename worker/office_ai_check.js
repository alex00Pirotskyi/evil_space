import { date } from './office_common.js';
import { dialogue, toolResult } from './office_ai_dialogue.js';
import { supported } from './office_ai_grounding.js';

// Use the production dialogue and tool protocol but never execute a tool here.
// Only synthetic inputs and a synthetic tool result. No staff reads or deliveries.
export async function checkSalesConversation(d) {
  const today=date(d.today);
  const base={today,localTime:'16:26',language:'ru',facts:[],recent:[]};
  const first='Че сегодня мы продали?';
  const report={metric:'sales',group:'item',from:today,to:today,offset:0,zone:'Asia/Ho_Chi_Minh',asOf:d.at,
    periodTotals:{payments:2,netVnd:300000,collectedVnd:300000,averagePaid:150000,refundVnd:0,cashNetVnd:150000,qrNetVnd:150000},
    data:[{product:'latte',label:'Latte',variant:'M',qty:2,unitVnd:75000,paidVnd:150000},
      {product:'coworking-day',label:'coworking-day',qty:1,unitVnd:150000,paidVnd:150000}]};
  const previous={message:first,answer:'Сегодня две продажи на 300 000 ₫.',day:today,minutesAgo:1,
    reports:[{metric:'sales',from:today,to:today}]};
  // Run all independent scenarios even if one fails. Store only fixed
  // diagnostics, never generated text or model-provided arguments.
  const failures=[];
  for(const [employeeMessage,recent] of [[first,[]],['А что именно?',[previous]]]){
    const stage=recent.length?'follow-up':'first';
    const ctx={...base,employeeMessage,recent};
    const request=await dialogue(d,0,ctx);
    const q=request.queries?.[0];
    const problem=!request.call?'no lookup':request.queries.length!==1?'extra queries':
      q.metric!=='sales'?'wrong metric':q.group!=='item'?'wrong grouping':
      (q.from&&q.from!==today)||(q.to&&q.to!==today)?'wrong period':
      q.search||q.offset?'filtered report':'';
    if(problem){failures.push(stage+' '+problem);continue;}
    const answer=await dialogue(d,0,ctx,toolResult(request.call,[report]),[report]);
    const text=answer.reply;
    const items=/латте|latte/iu.test(text) && /дневн|день|дня|коворкинг|дей[ -]?пас|day[ -]?pass|пропуск|абонемент/iu.test(text);
    if(!items||!/[а-яё]/iu.test(text)||/\bnet\b|уточни|narrow the question/iu.test(text)||!supported(text,[report],employeeMessage)){
      failures.push(stage+' missed items');
    }
  }

  const recent=[previous];
  for(const [index,employeeMessage] of ['Dude','How are u?','Hey','Write a toast to friendship in exactly one sentence.'].entries()){
    if(index===2)previous.minutesAgo=53;
    const answer=await dialogue(d,0,{...base,employeeMessage,recent});
    if(answer.call||answer.proposal?.kind!=='none'){failures.push('unexpected tool on topic change '+index);continue;}
    if(!answer.reply||!/[a-z]/i.test(answer.reply)||/[а-яё₫]|\b(sales?|revenue|VND|latte|refunds?|orders?|cashier|receipts?|day pass)\b/i.test(answer.reply))
      {failures.push('unexpected reply on topic change '+index);continue;}
    recent.push({message:employeeMessage,answer:answer.reply,day:today,minutesAgo:1,reports:[]});
  }
  return failures.join(', ')||'passed';
}
