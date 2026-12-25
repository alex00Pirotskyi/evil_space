// One consistent snapshot. Sum payments BEFORE joining their lines. The stock
// report deliberately excludes desks and rentals, so it cannot answer this.
// Do not attribute order-level discounts or partial refunds to guessed items.
export async function soldItems(d,start,end,cutoff,like,limit,offset) {
  const rows=await d.rows(`WITH payments AS (
    SELECT source,at,title,amount,member,method,
      (SELECT coalesce(sum(r.amount),0) FROM office_refunds r
        WHERE r.source=s.source AND r.at<? AND (r.at+25200)%86400<?) returned
    FROM office_sales s WHERE s.at>=? AND s.at<? AND (s.at+25200)%86400<? AND s.amount>0
  ), movements AS (
    SELECT amount,method FROM payments
    UNION ALL SELECT -amount,method FROM office_refunds WHERE at>=? AND at<? AND (at+25200)%86400<?
  ), totals AS (
    SELECT count(*) FILTER(WHERE amount>0) payments,coalesce(sum(amount),0) netVnd,
      coalesce(sum(amount) FILTER(WHERE amount>0),0) collectedVnd,
      round(avg(amount) FILTER(WHERE amount>0)) averagePaid,
      coalesce(-sum(amount) FILTER(WHERE amount<0),0) refundVnd,
      coalesce(sum(amount) FILTER(WHERE method='cash'),0) cashNetVnd,
      coalesce(sum(amount) FILTER(WHERE method='qr'),0) qrNetVnd
    FROM movements
  ), lines AS (
    SELECT p.source,p.amount,p.returned,
      coalesce(i.item_key,o.item_key,v.office_plan,nullif(m.plan,'legacy'),'coworking-'||p.title) product,
      CASE WHEN v.id IS NOT NULL THEN coalesce(v.office_plan,nullif(m.plan,'legacy'),'coworking-'||p.title)
           ELSE coalesce(i.item_name,p.title) END label,
      coalesce(i.selection_summary,'') variant,coalesce(i.quantity,1) units,
      CASE WHEN i.id IS NULL THEN p.amount
           WHEN coalesce(o.original_amount_vnd,o.amount_vnd)=p.amount THEN i.unit_price_vnd END unitVnd
    FROM payments p
      LEFT JOIN visits v ON substr(p.source,1,1)='v' AND v.id=cast(substr(p.source,2) AS INTEGER)
      LEFT JOIN memberships m ON m.id=p.member
      LEFT JOIN menu_orders o ON substr(p.source,1,1)='o' AND o.id=cast(substr(p.source,2) AS INTEGER)
      LEFT JOIN menu_order_items i ON i.order_id=o.id
  ), items AS (
    SELECT product,label,variant,
      sum(CASE WHEN returned<amount THEN units ELSE 0 END) qty,
      sum(CASE WHEN returned>=amount THEN units ELSE 0 END) fullyRefundedQty,
      max(returned>0 AND returned<amount) partialRefund,
      CASE WHEN count(unitVnd)=count(*) AND min(unitVnd)=max(unitVnd) AND max(returned)=0
        THEN min(unitVnd) END unitVnd,
      CASE WHEN count(unitVnd)=count(*) AND max(returned)=0
        THEN sum(units*unitVnd) END paidVnd
    FROM lines WHERE lower(product||' '||label||' '||variant) LIKE ?
    GROUP BY product,label,variant
    ORDER BY qty DESC,product,label,variant LIMIT ? OFFSET ?
  )
  SELECT * FROM totals LEFT JOIN items ON 1 ORDER BY qty DESC,product,label,variant`,
    end,cutoff,start,end,cutoff,start,end,cutoff,like,limit+1,offset);
  const {payments,netVnd,collectedVnd,averagePaid,refundVnd,cashNetVnd,qrNetVnd}=rows[0];
  return {
    periodTotals:{payments,netVnd,collectedVnd,averagePaid,refundVnd,cashNetVnd,qrNetVnd},
    data:rows.filter(r=>r.product!=null).map(({product,label,variant,qty,unitVnd,paidVnd,fullyRefundedQty,partialRefund})=>({
      product,label,qty,...(variant&&{variant}),unitVnd,paidVnd,
      ...(fullyRefundedQty&&{fullyRefundedQty}),...(partialRefund&&{partialRefund:true}),
    })),
  };
}
