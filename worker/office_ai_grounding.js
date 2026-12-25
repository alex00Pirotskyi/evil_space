// Only quote amounts present in current, permission-filtered evidence. The model
// may choose its explanation and order, but must not silently invent VND totals.
// This checks currency literals, not interpretation, causation or plain text.
const literal=/(?:^|[^\d])([−+-]?(?:\d{1,3}(?:[,. \u00a0\u202f]\d{3})+|\d+))\s*(?:₫|đ(?!\p{L})|vnd|đồng|донг(?:ов|а)?)/giu;
function amounts(value){
  return [...String(value).matchAll(literal)].map(m=>Number(m[1].replace(/[,. \u00a0\u202f]/g,'').replace('−','-')));
}
function collect(value,out) {
  if(typeof value==='number')out.add(value);
  else if(value&&typeof value==='object')for(const v of Object.values(value)) collect(v,out);
}
export function supported(text,evidence,question) {
  const allowed=new Set(amounts(question));
  for(const r of evidence)if(!r.error){
    collect(r.data,allowed);
    if(r.metric==='sales'||r.metric==='sales_to_now')collect(r.periodTotals,allowed);
    if(r.metric==='web'&&r.sources?.length&&evidence.every(x=>x.metric==='web')){
      for(const n of amounts(r.data?.summary))allowed.add(n);
    }
  }
  return amounts(text).every(n=>allowed.has(n));
}
