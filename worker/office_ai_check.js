import { date } from './office_common.js';
import { salesHint, answerSales } from './office_ai_sales.js';

// Synthetic read only. This has no access to the manager, chat or action handlers.
// Exercise a mixed sale and the ambiguous follow-up to an aggregate-only reply.
export async function checkSalesConversation(d) {
  const today=date(d.today);
  const first='Че сегодня мы продали?';
  const report={metric:'sales',group:'item',from:today,to:today,offset:0,zone:'Asia/Ho_Chi_Minh',asOf:d.at,
    periodTotals:{payments:2,netVnd:300000,collectedVnd:300000,averagePaid:150000,refundVnd:0,cashNetVnd:150000,qrNetVnd:150000},
    data:[{product:'latte',label:'Latte',variant:'M',qty:2,unitVnd:75000,paidVnd:150000},
      {product:'coworking-day',label:'coworking-day',qty:1,unitVnd:150000,paidVnd:150000}]};
  const previous={message:first,answer:'Сегодня две продажи на 300 000 ₫.',day:today,minutesAgo:1,
    reports:[{metric:'sales',from:today,to:today}]};
  for(const [employeeMessage,recent] of [[first,[]],['А что именно?',[previous]]]){
    const ctx={today,localTime:'15:09',language:'ru',facts:[],recent,employeeMessage};
    if(salesHint(ctx)?.from!==today)return 'missing sales context';
    const text=await answerSales(d,0,ctx,report);
    const items=/латте|latte/iu.test(text) && /дневн|день|дня|коворкинг|дей[ -]?пас|day[ -]?pass|пропуск|абонемент/iu.test(text);
    if(!items||!/[а-яё]/iu.test(text)||/\bnet\b|уточни|narrow the question/iu.test(text)){
      return recent.length?'follow-up missed items':'first reply missed items';
    }
  }
  return 'passed';
}
