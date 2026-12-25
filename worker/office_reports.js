import {
  check,
  id,
  number,
  str,
  oneOf,
  day,
  date,
  sqlDay,
  DAY,
  monthEnd,
  calendarMonth,
  weekDay,
  range,
  config,
  result,
} from './office_common.js';
import { costs, units, benefit } from './office_inventory.js';

const included = new Set([
  'espresso:std',
  'americano:m',
  'americano:l',
  'cappuccino:m',
  'cappuccino:l',
  'latte:m',
  'virgin-mojito:m',
  'virgin-mojito:l',
  'espresso-tonic:m',
  'espresso-tonic:l',
  'orange-juice:m',
  'bumble-orange:m',
  'pomegranate-iced-tea:m',
  'peach-iced-tea:m',
  'matcha-classic:m',
]);
const total = (a, fn) => a.reduce((n, v) => n + fn(v), 0);
const add = (obj, k, n) => {
  obj[k] = (obj[k] || 0) + n;
};
const prorate = (amount, a, b, start, end) => {
  const units = (t) => Math.floor(amount * Math.max(0, Math.min(1, (t - a) / (b - a))));
  return units(end) - units(start);
};
export async function finance(d, start, end) {
  const settings = await config(d);
  const [sales, refunds, served, stock, waste, expenses, terms, shifts, exceptions] = await Promise.all([
    d.rows(
      `SELECT a.*,coalesce(g.client,a.client) guest,
      (SELECT group_concat(item_name||' × '||quantity,' · ') FROM menu_order_items WHERE 'o'||order_id=a.source) items,
      (SELECT coalesce(sum(amount),0) FROM office_refunds f WHERE f.source=a.source) refunded
      FROM office_sales a LEFT JOIN office_sale_links g ON a.source=g.source WHERE a.at>=? AND a.at<? ORDER BY a.at DESC`,
      start,
      end,
    ),
    d.rows('SELECT * FROM office_refunds WHERE at>=? AND at<? ORDER BY at DESC', start, end),
    units(d, start, end),
    costs(d, end, settings),
    d.rows('SELECT * FROM stock_waste WHERE void_at IS NULL AND day>=? AND day<?', start, end),
    d.rows(
      'SELECT * FROM office_expenses WHERE void_at IS NULL AND day>=? AND day<?',
      calendarMonth(start),
      end,
    ),
    d.rows(
      `SELECT m.starts_at,m.expires_at,m.cancelled_at,m.plan,a.at,a.amount,m.amount_paid
      FROM memberships m LEFT JOIN menu_order_items i ON i.id=m.order_item JOIN office_sales a ON a.member=m.id OR a.source='o'||i.order_id
      WHERE (a.at>=? AND a.at<?) OR (a.at<? AND (m.expires_at>? OR m.cancelled_at>=?))`,
      start,
      end,
      end,
      start,
      start,
    ),
    d.rows('SELECT * FROM office_shifts WHERE day>=? AND day<?', start, end),
    d.rows(
      "SELECT state,delivery,(image IS NULL AND NOT EXISTS(SELECT 1 FROM manager_bills b WHERE 'ai:'||b.id=stock_receipts.id AND b.attachment IS NOT NULL)) missing,origin,campaign FROM stock_receipts WHERE void_at IS NULL AND state!='rejected' AND day>=? AND day<?",
      start,
      end,
    ),
  ]);
  const methods = { cash: 0, qr: 0, unknown: 0 },
    trend = {},
    category = {},
    reasons = {},
    products = {};
  const warnings = new Set();
  for (let t = start; t < end; t += DAY) trend[date(t)] = 0;
  for (const r of [...sales, ...refunds.map((r) => ({ ...r, amount: -r.amount }))]) {
    add(methods, r.method, r.amount);
    add(trend, date(r.at), r.amount);
  }
  const cash = methods.cash + methods.qr + methods.unknown;
  let earned = cash,
    deferred = 0,
    inputs = 0,
    free = 0,
    waived = 0,
    freeCost = 0,
    unknown = 0,
    estimated = 0,
    spoil = 0,
    topUp = 0;
  for (const m of terms) {
    const amount = m.amount_paid ?? m.amount;
    if (m.expires_at <= m.starts_at) {
      warnings.add('cancelled');
      continue;
    }
    const cancelled = m.cancelled_at && m.cancelled_at < end;
    const recognized = (t) => prorate(amount, m.starts_at, m.expires_at, m.starts_at, t);
    // The offset is already in cash. On cancellation release only the balance
    // that has not been recognized, preserving previous reporting periods.
    earned +=
      (cancelled ? amount : recognized(end)) -
      (m.cancelled_at && m.cancelled_at < start ? amount : recognized(start)) -
      (m.at >= start && m.at < end ? amount : 0);
    if (!cancelled) deferred += amount - recognized(end);
    if (cancelled && m.cancelled_at >= start) warnings.add('cancelled');
  }
  const missing = new Set();
  for (const u of served) {
    const k = u.product + ':' + u.variant;
    const recipe = stock.recipe(k, u.at);
    const cost = recipe.cost === null ? null : Math.round(recipe.cost * u.qty);
    u.cost = cost;
    if (cost == null) {
      unknown += u.qty;
      missing.add(k);
    } else if (recipe.estimated) estimated += u.qty;
    inputs += cost || 0;
    const product = (products[k] ??= { label: u.label, qty: 0, free: 0, cost: 0, list: 0, missing: 0 });
    product.qty += u.qty;
    product.cost += cost || 0;
    product.list += u.free ? 0 : u.price * u.qty;
    if (cost === null) product.missing += u.qty;
    if (u.free) {
      product.free += u.qty;
      free += u.qty;
      waived += u.qty * u.price;
      freeCost += cost || 0;
      const reason = (reasons[u.reason] ??= { qty: 0, cost: 0 });
      reason.qty += u.qty;
      reason.cost += cost || 0;
      if (
        ['member', 'visit'].includes(u.reason) &&
        !included.has(k) &&
        ![
          'milk-oolong',
          'black-tea',
          'black-tea-mint',
          'earl-grey',
          'herbal-tea',
          'hibiscus-tea',
          'jasmine-green-tea',
          'shu-puer',
          'sheng-puer',
        ].includes(u.product)
      )
        topUp += Math.max(0, u.price - (settings.base ?? 55000)) * u.qty;
    }
  }
  const buys = stock.buys.filter((r) => r.day >= start && r.state !== 'rejected');
  for (const r of buys) add(category, r.category, r.amount);
  const delivery = total(exceptions, (r) => r.delivery);
  add(category, 'delivery', delivery);
  const purchases = total(buys, (r) => r.amount) + delivery;
  const consumables =
    total(
      buys.filter(
        (r) => !['bar', 'packaging', 'resale', 'dessert', 'lunch', 'equipment'].includes(r.category),
      ),
      (r) => r.amount,
    ) + delivery;
  for (const w of waste) {
    const unit = stock.unitPrice(w.item, w.at);
    if (!unit.price) warnings.add('waste');
    spoil += Math.round((unit.price || 0) * w.qty * w.pack);
  }
  let fixed = 0,
    other = 0,
    paid = 0;
  for (const e of expenses) {
    if (e.kind === 'fixed')
      fixed += prorate(e.amount, calendarMonth(e.day), monthEnd(calendarMonth(e.day)), start, end);
    else if (e.day >= start) other += e.amount;
    if (e.day >= start && e.paid && !e.manager_bill) paid += e.amount;
  }
  // Manager receipts may be paid on a different date, or paid personally.
  // Reverse the implicit purchase outflow and take the actual settlement once.
  const settlement = await d.get(`SELECT
      coalesce(sum(CASE WHEN received>=? AND received<? THEN stock_total ELSE 0 END),0) included,
      coalesce(sum(CASE WHEN paid>=? AND paid<? THEN total ELSE 0 END),0) paid
    FROM manager_bills WHERE void_at IS NULL AND ((received>=? AND received<?) OR (paid>=? AND paid<?))`,
    start,end,start,end,start,end,start,end);
  const checklist = await d.rows(`SELECT c.month,c.name FROM manager_costs c
    LEFT JOIN office_expenses e ON e.id=c.expense AND e.void_at IS NULL
    WHERE c.month>=? AND c.month<? AND (c.expense IS NULL OR e.id IS NOT NULL)`, calendarMonth(start),end);
  const missingFixed = [];
  for (let m = calendarMonth(start); m < end; m = monthEnd(m)) {
    for (const name of ['rent','wages','electricity','internet']) {
      if (!checklist.some(c=>c.month===m && c.name===name)) missingFixed.push(date(m).slice(0,7)+' '+name);
    }
    if (missingFixed.length) warnings.add('fixed');
  }
  if (unknown) warnings.add('recipes');
  if (estimated) warnings.add('estimated');
  if (exceptions.some((e) => e.state !== 'approved')) warnings.add('reviews');
  if (refunds.length) warnings.add('refunds');
  if (methods.unknown) warnings.add('method');
  const unpaidTerms = await d.get(
    `SELECT count(*) n FROM menu_order_items i JOIN menu_orders o ON o.id=i.order_id
    WHERE o.status='paid' AND o.deleted_at IS NULL AND i.item_key IN ('coworking-month','coworking-month-drink')
      AND i.quantity>(SELECT count(*) FROM memberships m WHERE m.order_item=i.id) AND coalesce(o.paid_at,o.created_at)<?`,
    end,
  );
  if (unpaidTerms.n) warnings.add('unassigned');
  const margin = earned - inputs - spoil - consumables - other;
  const last = end - DAY,
    monday = last - ((weekDay(last) + 6) % 7) * DAY,
    month = calendarMonth(last);
  const budgets = [];
  const since = Math.min(month, monday);
  const charges = [
    ...stock.buys.filter((r) => r.state !== 'rejected' && r.day >= since),
    ...(await d.rows(
      "SELECT day,delivery amount,'delivery' category FROM stock_receipts WHERE void_at IS NULL AND state!='rejected' AND day>=? AND day<? AND delivery>0",
      since,
      end,
    )),
  ];
  function budget(label, limit, from, group) {
    if (!limit) return;
    const spent = total(
      charges.filter((r) => r.day >= from && (!group || r.category === group)),
      (r) => r.amount,
    );
    budgets.push({ label, from, limit, spent, excess: Math.max(0, spent - limit) });
  }
  budget('week', settings.weekly, monday);
  budget('month', settings.monthly, month);
  for (const [k, v] of Object.entries(settings.categoryLimits || {})) budget(k, v, month, k);
  const incomplete = unknown > 0 || warnings.has('waste') || unpaidTerms.n > 0;
  return {
    start,
    end,
    sales,
    refunds,
    methods,
    trend,
    category,
    cash,
    earned,
    deferred,
    incomplete,
    budgets,
    inputs,
    spoil,
    purchases,
    paid,
    fixed,
    other,
    consumables,
    cashChange: cash - purchases - paid + settlement.included - settlement.paid,
    managerPaid: settlement.paid,
    missingFixed,
    purchaseResult: cash - purchases + (category.equipment || 0) - other - fixed,
    profit: incomplete ? null : margin - fixed,
    breakEven: !incomplete && earned > 0 && margin > 0 ? Math.ceil((fixed * earned) / margin) : null,
    free,
    waived,
    freeCost,
    unknown,
    estimated,
    missing: [...missing],
    topUp,
    reasons,
    products,
    warnings: [...warnings],
    expenses,
    shifts,
    unassigned: unpaidTerms.n,
    missingReceipts: exceptions.filter((e) => e.missing && e.origin !== 'import').length,
    gifts: served.filter((u) => u.free),
    settings,
  };
}

async function campaigns(d) {
  const [list, grants, people, sales, spend] = await Promise.all([
    d.rows('SELECT * FROM office_campaigns ORDER BY id DESC'),
    d.rows(
      `SELECT t.campaign,t.client,u.at,u.qty,u.product,u.variant FROM gift_tags t JOIN office_units u ON t.line=u.line WHERE t.campaign IS NOT NULL`,
    ),
    d.rows('SELECT client,day FROM office_attendance'),
    d.rows('SELECT client,at,amount,member FROM office_sales WHERE client IS NOT NULL'),
    d.rows(`SELECT r.campaign,sum(l.amount) total FROM stock_receipts r JOIN stock_lines l ON l.receipt=r.id
      WHERE r.void_at IS NULL AND r.state!='rejected' AND r.campaign IS NOT NULL GROUP BY r.campaign`),
  ]);
  const prices = await costs(d, d.at + 1, await config(d));
  const counted = new Set();
  for (const p of list) {
    const units = grants.filter((g) => g.campaign === p.id);
    const ids = new Set(units.map((r) => r.client).filter(Boolean));
    p.units = total(units, (r) => r.qty);
    p.guests = ids.size;
    p.newGuests = 0;
    p.conversions = 0;
    p.revenue = 0;
    p.spend = spend.find((r) => r.campaign === p.id)?.total || 0;
    p.missing = 0;
    p.cost = total(units, (r) => {
      const cost = prices.recipe(r.product + ':' + r.variant, r.at).cost;
      if (cost == null) p.missing++;
      return Math.round((cost || 0) * r.qty);
    });
    p.d14 = 0;
    p.d28 = 0;
    p.r14 = 0;
    p.r28 = 0;
    for (const client of ids) {
      const first = Math.min(...units.filter((g) => g.client === client).map((r) => r.at));
      const days = people.filter((r) => r.client === client).map((r) => r.day);
      if (!days.some((t) => t < day(first))) p.newGuests++;
      for (const n of [14, 28])
        if (d.at >= first + n * DAY) {
          p['d' + n]++;
          if (days.some((t) => t > day(first) && t <= day(first) + n * DAY)) p['r' + n]++;
        }
      const linked = sales.filter(
        (s) => s.client === client && s.at >= first && s.at < first + 28 * DAY && !counted.has(s),
      );
      for (const s of linked) counted.add(s);
      p.revenue += total(linked, (r) => r.amount);
      if (linked.some((s) => s.member)) p.conversions++;
    }
  }
  return { list };
}

export async function reports(d, action, b) {
  const { at, actor, s, commit } = d;
  if (action === 'gift-tag') {
    d.need('owner');
    const line = str(b.line, 100, true),
      reason = oneOf(b.reason, ['visit', 'member', 'promo', 'staff', 'treat', 'unclassified']);
    const u = await d.get('SELECT * FROM office_units WHERE line=? AND free=1', line);
    check(u, 'Missing free drink');
    const client = b.client ? id(b.client) : null,
      campaign = reason === 'promo' ? id(b.campaign) : null,
      t = day(u.at);
    if (client) check(await d.get('SELECT 1 FROM customers WHERE id=?', client), 'Unknown client');
    if (campaign)
      check(
        await d.get('SELECT 1 FROM office_campaigns WHERE id=? AND start<=? AND end>?', campaign, u.at, u.at),
        'Campaign inactive',
      );
    if (['member', 'visit'].includes(reason)) {
      check(client && u.qty === 1, 'Select a guest and one drink');
      check((await benefit(d, client, t, u.at)) === reason, 'No applicable benefit');
    }
    await commit(
      [
        s(
          `INSERT INTO gift_tags VALUES(?,?,?,?,?,?,?) ON CONFLICT(line) DO UPDATE SET
      reason=excluded.reason,client=excluded.client,campaign=excluded.campaign,day=excluded.day,actor=excluded.actor,at=excluded.at`,
          line,
          reason,
          client,
          campaign,
          t,
          actor,
          at,
        ),
      ],
      'gift.tag',
      line,
      { reason, client, campaign },
    );
    return {};
  }
  if (action==='staff-finance') {
    const [start,end]=range(b);
    const f=await finance(d,start,end);
    const {settings,...financial}=f;
    return {...financial,previous:(await d.get(`SELECT
      (SELECT coalesce(sum(amount),0) FROM office_sales WHERE at>=? AND at<?)-
      (SELECT coalesce(sum(amount),0) FROM office_refunds WHERE at>=? AND at<?) n`,
      2*start-end,start,2*start-end,start)).n};
  }
  d.need('owner');
  switch (action) {
    case 'finance': {
      const [start, end] = range(b);
      const data = await finance(d, start, end);
      if (b.export) await d.audit('export.finance', date(start), { end }).run();
      const previous = await d.get(
        'SELECT coalesce(sum(amount),0) total FROM office_sales WHERE at>=? AND at<?',
        2 * start - end,
        start,
      );
      const offsets = await d.get(
        'SELECT coalesce(sum(amount),0) total FROM office_refunds WHERE at>=? AND at<?',
        2 * start - end,
        start,
      );
      return { ...data, previous: previous.total - offsets.total };
    }
    case 'expense': {
      const t = sqlDay(b.day),
        title = str(b.title, 140, true),
        amount = id(b.amount),
        kind = oneOf(b.kind, ['fixed', 'other']);
      await commit(
        [
          s(
            'INSERT INTO office_expenses(day,at,actor,title,amount,kind,paid) VALUES(?,?,?,?,?,?,?)',
            t,
            at,
            actor,
            title,
            amount,
            kind,
            +!!b.paid,
          ),
        ],
        'expense',
        title,
        { t, amount, kind, paid: !!b.paid },
        str(b.nonce, 100, true),
      );
      return {};
    }
    case 'void-expense':
      await commit(
        [s('UPDATE office_expenses SET void_at=? WHERE id=?', at, id(b.id))],
        'expense.void',
        b.id,
      );
      return {};
    case 'refund': {
      const source = str(b.source, 64, true),
        amount = id(b.amount),
        reason = str(b.reason, 200, true);
      const r = await d.get('SELECT * FROM office_sales WHERE source=?', source);
      check(r, 'Sale missing');
      await commit(
        [
          d.guard(
            'EXISTS(SELECT 1 FROM office_sales WHERE source=? AND amount>=?+(SELECT coalesce(sum(amount),0) FROM office_refunds WHERE source=?))',
            source,
            amount,
            source,
          ),
          s(
            'INSERT INTO office_refunds(source,amount,reason,actor,at,method) VALUES(?,?,?,?,?,?)',
            source,
            amount,
            reason,
            actor,
            at,
            r.method,
          ),
          s(
            `UPDATE memberships SET cancelled_at=? WHERE (id=? OR order_item IN (SELECT id FROM menu_order_items WHERE 'o'||order_id=?))
          AND ?=(SELECT sum(amount) FROM office_refunds WHERE source=?)`,
            at,
            r.member,
            source,
            r.amount,
            source,
          ),
        ],
        'refund',
        source,
        { amount, reason },
        str(b.nonce, 100, true),
      );
      return {};
    }
    case 'shift': {
      const t = sqlDay(b.day),
        fields = ['opening', 'closing', 'removed', 'expenses'].map((k) => number(b[k] || 0));
      await commit(
        [s('INSERT OR REPLACE INTO office_shifts VALUES(?,?,?,?,?,?,?)', t, ...fields, actor, at)],
        'shift',
        t,
        { fields },
      );
      return {};
    }
    case 'campaigns':
      return campaigns(d);
    case 'campaign': {
      const [start, end] = range(b, 1095);
      const title = str(b.title, 100, true),
        budget = number(b.budget || 0);
      await commit(
        [
          s(
            'INSERT INTO office_campaigns(title,start,end,budget,terms) VALUES(?,?,?,?,?)',
            title,
            start,
            end,
            budget,
            str(b.terms, 400),
          ),
        ],
        'campaign',
        title,
        { start, end, budget },
      );
      return {};
    }
    case 'configure': {
      const fields = {
        weekly: number(b.weekly || 0),
        monthly: number(b.monthly || 0),
        threshold: number(b.threshold),
        base: id(b.base),
        average: !!b.average,
        notifications: !!b.notifications,
        categoryLimits: {},
      };
      for (const [k, v] of Object.entries(b.categoryLimits || {}))
        if (/^[a-z]{2,12}$/.test(k)) fields.categoryLimits[k] = number(v || 0);
      for (const k of ['morning', 'reminder', 'evening', 'reportTime']) {
        check(/^([01]\d|2[0-3]):[0-5]\d$/.test(b[k]), 'Invalid time');
        fields[k] = b[k];
      }
      await commit(
        Object.entries(fields).map(([k, v]) =>
          s('INSERT OR REPLACE INTO office_config VALUES(?,?)', k, JSON.stringify(v)),
        ),
        'settings',
        'office',
        fields,
      );
      return {};
    }
    case 'notices':
      return {
        rows: await d.rows('SELECT * FROM office_notices ORDER BY id DESC LIMIT 100'),
        jobs: await d.rows("SELECT * FROM office_jobs WHERE state!='sent' ORDER BY at DESC LIMIT 30"),
      };
  }
}
