import { revenueVisit } from './income.js';
import {
  serviceDateKey,
  serviceDayForOffset,
  serviceDayFromDateKey,
} from './booking_rules.js';

const DAY_SECONDS = 86400;
const NHA_TRANG_SQL_OFFSET = '+7 hours';
const MAX_TRANSACTIONS = 1000;

export async function getIncomeReport(env, requestedDate, requestedDays = 7) {
  const now = Math.floor(Date.now() / 1000);
  const todayStart = serviceDayForOffset(0, now);
  const dateKey = requestedDate || serviceDateKey(todayStart);
  const selectedDay = serviceDayFromDateKey(dateKey);
  if (selectedDay == null) return {status: 'invalid_date'};

  const days = Number(requestedDays) === 30 ? 30 : 7;
  const start = selectedDay - (days - 1) * DAY_SECONDS;
  const end = selectedDay + DAY_SECONDS;
  const dayEnd = selectedDay + DAY_SECONDS;

  const [summary, transactions, trend, drinks] = await Promise.all([
    env.evil_space.prepare(`
      WITH sales AS (
        SELECT amount, COALESCE(payment_method, 'unknown') AS payment_method
        FROM visits
        WHERE ${revenueVisit}
          AND created_at >= ? AND created_at < ?
        UNION ALL
        SELECT amount_vnd AS amount, COALESCE(payment_method, 'unknown') AS payment_method
        FROM menu_orders
        WHERE status = 'paid' AND deleted_at IS NULL
          AND COALESCE(paid_at, created_at) >= ? AND COALESCE(paid_at, created_at) < ?
      )
      SELECT
        COUNT(*) AS transaction_count,
        COALESCE(SUM(amount), 0) AS total,
        COALESCE(SUM(CASE WHEN payment_method = 'cash' THEN amount ELSE 0 END), 0) AS cash,
        COALESCE(SUM(CASE WHEN payment_method = 'qr' THEN amount ELSE 0 END), 0) AS qr,
        COALESCE(SUM(CASE WHEN payment_method NOT IN ('cash', 'qr') THEN amount ELSE 0 END), 0) AS unknown
      FROM sales
    `).bind(selectedDay, dayEnd, selectedDay, dayEnd).first(),
    env.evil_space.prepare(`
      SELECT *
      FROM (
        SELECT
          'visit' AS transaction_type,
          id,
          CASE kind WHEN 'day' THEN 'Day pass' ELSE 'Month pass' END AS title,
          kind AS category,
          amount AS amount_vnd,
          created_at AS occurred_at,
          COALESCE(payment_method, 'unknown') AS payment_method,
          created_by_email AS employee_email,
          NULL AS payment_reference,
          NULL AS order_code,
          name AS customer_name,
          0 AS promo_discount_vnd,
          '[]' AS items_json
        FROM visits
        WHERE ${revenueVisit}
          AND created_at >= ? AND created_at < ?

        UNION ALL

        SELECT
          'menu_order' AS transaction_type,
          o.id,
          o.item_name AS title,
          'menu' AS category,
          o.amount_vnd,
          COALESCE(o.paid_at, o.created_at) AS occurred_at,
          COALESCE(o.payment_method, 'unknown') AS payment_method,
          o.paid_by_email AS employee_email,
          o.payment_message AS payment_reference,
          o.order_code,
          c.name AS customer_name,
          COALESCE(o.promo_discount_vnd, 0) AS promo_discount_vnd,
          COALESCE((
            SELECT json_group_array(json_object(
              'item_name', oi.item_name,
              'quantity', oi.quantity,
              'unit_price_vnd', oi.unit_price_vnd,
              'line_total_vnd', oi.line_total_vnd,
              'selection_summary', oi.selection_summary
            ))
            FROM menu_order_items oi
            WHERE oi.order_id = o.id
          ), '[]') AS items_json
        FROM menu_orders o
        LEFT JOIN customers c ON c.id = o.customer_id
        WHERE o.status = 'paid' AND o.deleted_at IS NULL
          AND COALESCE(o.paid_at, o.created_at) >= ?
          AND COALESCE(o.paid_at, o.created_at) < ?
      )
      ORDER BY occurred_at DESC, id DESC
      LIMIT ${MAX_TRANSACTIONS}
    `).bind(selectedDay, dayEnd, selectedDay, dayEnd).all(),
    env.evil_space.prepare(`
      WITH sales AS (
        SELECT
          date(created_at, 'unixepoch', '${NHA_TRANG_SQL_OFFSET}') AS day_key,
          amount,
          COALESCE(payment_method, 'unknown') AS payment_method
        FROM visits
        WHERE ${revenueVisit}
          AND created_at >= ? AND created_at < ?
        UNION ALL
        SELECT
          date(COALESCE(paid_at, created_at), 'unixepoch', '${NHA_TRANG_SQL_OFFSET}') AS day_key,
          amount_vnd AS amount,
          COALESCE(payment_method, 'unknown') AS payment_method
        FROM menu_orders
        WHERE status = 'paid' AND deleted_at IS NULL
          AND COALESCE(paid_at, created_at) >= ? AND COALESCE(paid_at, created_at) < ?
      )
      SELECT
        day_key,
        COALESCE(SUM(amount), 0) AS revenue,
        COUNT(*) AS transaction_count,
        COALESCE(SUM(CASE WHEN payment_method = 'cash' THEN amount ELSE 0 END), 0) AS cash,
        COALESCE(SUM(CASE WHEN payment_method = 'qr' THEN amount ELSE 0 END), 0) AS qr
      FROM sales
      GROUP BY day_key
      ORDER BY day_key ASC
    `).bind(start, end, start, end).all(),
    // Only fetch the item breakdown for the selected day. A mixed order
    // contributes once, on the same local day as its confirmed payment.
    env.evil_space.prepare(`
      WITH recorded AS (
        SELECT recorded_at AS occurred_at, recorded_by, quantity, menu_value_vnd, items_json
        FROM free_drink_batches
        WHERE menu_order_id IS NULL AND recorded_at >= ? AND recorded_at < ?
        UNION ALL
        SELECT COALESCE(o.paid_at, o.created_at), f.recorded_by, f.quantity, f.menu_value_vnd, f.items_json
        FROM free_drink_batches f JOIN menu_orders o ON o.id = f.menu_order_id
        WHERE o.status = 'paid' AND o.deleted_at IS NULL
          AND COALESCE(o.paid_at, o.created_at) >= ? AND COALESCE(o.paid_at, o.created_at) < ?
      )
      SELECT occurred_at, recorded_by, quantity, menu_value_vnd,
        CASE WHEN occurred_at >= ? THEN items_json END AS items_json
      FROM recorded ORDER BY occurred_at DESC
    `).bind(start, end, start, end, selectedDay).all(),
  ]);

  const freeDrinks = [];
  let periodCount = 0, periodValue = 0, dayCount = 0, dayValue = 0;
  for (const batch of drinks.results ?? []) {
    periodCount += Number(batch.quantity);
    periodValue += Number(batch.menu_value_vnd);
    if (batch.occurred_at < selectedDay) continue;
    dayCount += Number(batch.quantity);
    dayValue += Number(batch.menu_value_vnd);
    for (const item of parseItems(batch.items_json)) {
      freeDrinks.push({
        item_name: item.item_name, selection_summary: item.selection_summary,
        quantity: item.quantity, menu_value_vnd: item.quantity * item.unit_price_vnd,
        recorded_by: batch.recorded_by, occurred_at: batch.occurred_at,
      });
    }
  }

  const transactionsList = (transactions.results ?? []).map((row) => ({
    id: Number(row.id),
    transaction_type: String(row.transaction_type),
    title: String(row.title ?? ''),
    category: String(row.category ?? ''),
    amount_vnd: Number(row.amount_vnd ?? 0),
    occurred_at: Number(row.occurred_at ?? 0),
    payment_method: normalizePaymentMethod(row.payment_method),
    employee_email: row.employee_email == null ? null : String(row.employee_email),
    payment_reference: row.payment_reference == null ? null : String(row.payment_reference),
    order_code: row.order_code == null ? null : String(row.order_code),
    customer_name: row.customer_name == null ? null : String(row.customer_name),
    promo_discount_vnd: Number(row.promo_discount_vnd ?? 0),
    items: parseItems(row.items_json),
  }));

  const trendMap = new Map((trend.results ?? []).map((row) => [
    String(row.day_key),
    {
      revenue: Number(row.revenue ?? 0),
      transaction_count: Number(row.transaction_count ?? 0),
      cash: Number(row.cash ?? 0),
      qr: Number(row.qr ?? 0),
    },
  ]));

  const trendPoints = Array.from({length: days}, (_, index) => {
    const key = serviceDateKey(start + index * DAY_SECONDS);
    const value = trendMap.get(key) ?? {
      revenue: 0, transaction_count: 0, cash: 0, qr: 0,
    };
    return {date: key, ...value};
  });

  return {
    status: 'ok',
    date: dateKey,
    days,
    total: Number(summary?.total ?? 0),
    transaction_count: Number(summary?.transaction_count ?? 0),
    cash: Number(summary?.cash ?? 0),
    qr: Number(summary?.qr ?? 0),
    unknown: Number(summary?.unknown ?? 0),
    transactions_truncated: Number(summary?.transaction_count ?? 0) > MAX_TRANSACTIONS,
    free_drink_count: dayCount,
    free_drink_value_vnd: dayValue,
    period_free_drink_count: periodCount,
    period_free_drink_value_vnd: periodValue,
    free_drinks: freeDrinks,
    transactions: transactionsList,
    trend: trendPoints,
  };
}

export async function updateIncomeTransactionPaymentMethod(
  env,
  {transactionType, id, paymentMethod, actorEmail},
) {
  const table = transactionTable(transactionType);
  if (!table || !['cash', 'qr'].includes(paymentMethod)) return {status: 'invalid'};
  const current = await transactionForUpdate(env, table, id);
  if (!current) return {status: 'missing'};
  if (current.deleted_at != null) return {status: 'already_deleted'};
  if (current.is_income === 0 || (transactionType === 'menu_order' && current.status !== 'paid')) {
    return {status: 'not_income'};
  }
  const oldMethod = normalizePaymentMethod(current.payment_method);
  if (oldMethod === paymentMethod) return {status: 'unchanged'};

  const now = Math.floor(Date.now() / 1000);
  const result = await env.evil_space.prepare(`
    UPDATE ${table}
    SET payment_method = ?,
        payment_method_updated_at = ?,
        payment_method_updated_by_email = ?
    WHERE id = ? AND deleted_at IS NULL
    ${transactionType === 'menu_order' ? "AND status = 'paid'" : ''}
  `).bind(paymentMethod, now, actorEmail, id).run();
  if (Number(result.meta?.changes ?? 0) !== 1) return {status: 'changed'};

  await env.evil_space.prepare(`
    INSERT INTO income_transaction_audit
      (transaction_type, transaction_id, action, old_payment_method,
       new_payment_method, details_json, actor_email, created_at)
    VALUES (?, ?, 'payment_method_changed', ?, ?, ?, ?, ?)
  `).bind(
    transactionType,
    id,
    oldMethod,
    paymentMethod,
    JSON.stringify({id, title: current.item_name ?? current.name ?? '', amountVnd: Number(current.amount_vnd ?? current.amount ?? 0)}),
    actorEmail,
    now,
  ).run();

  return {status: 'updated'};
}

export async function deleteIncomeTransaction(env, {transactionType, id, actorEmail}) {
  const table = transactionTable(transactionType);
  if (!table) return {status: 'invalid'};
  const current = await transactionForUpdate(env, table, id);
  if (!current) return {status: 'missing'};
  if (current.deleted_at != null) return {status: 'already_deleted'};
  if (current.is_income === 0 || (transactionType === 'menu_order' && current.status !== 'paid')) {
    return {status: 'not_income'};
  }
  const amount = Number(current.amount_vnd ?? current.amount ?? 0);
  if (amount <= 0) return {status: 'not_income'};

  let details = {...current};
  if (transactionType === 'menu_order') {
    const items = await env.evil_space.prepare(`
      SELECT item_name, quantity, unit_price_vnd, line_total_vnd, selection_summary
      FROM menu_order_items
      WHERE order_id = ?
      ORDER BY id ASC
    `).bind(id).all();
    details = {...details, items: items.results ?? []};
  }

  const now = Math.floor(Date.now() / 1000);
  const result = await env.evil_space.prepare(`
    UPDATE ${table}
    SET deleted_at = ?, deleted_by_email = ?
    WHERE id = ? AND deleted_at IS NULL
    ${transactionType === 'menu_order' ? "AND status = 'paid'" : ''}
  `).bind(now, actorEmail, id).run();
  if (Number(result.meta?.changes ?? 0) !== 1) return {status: 'changed'};

  await env.evil_space.prepare(`
    INSERT INTO income_transaction_audit
      (transaction_type, transaction_id, action, old_payment_method,
       new_payment_method, details_json, actor_email, created_at)
    VALUES (?, ?, 'deleted', ?, NULL, ?, ?, ?)
  `).bind(
    transactionType,
    id,
    normalizePaymentMethod(current.payment_method),
    JSON.stringify(details),
    actorEmail,
    now,
  ).run();

  return {status: 'deleted'};
}

async function transactionForUpdate(env, table, id) {
  const fields = table === 'visits'
    ? `id, name, kind, amount, created_at, payment_method, deleted_at, CASE WHEN ${revenueVisit} THEN 1 ELSE 0 END AS is_income`
    : 'id, order_code, item_name, amount_vnd, status, created_at, paid_at, payment_method, payment_message, deleted_at';
  return env.evil_space.prepare(`
    SELECT ${fields} FROM ${table} WHERE id = ? LIMIT 1
  `).bind(id).first();
}

function transactionTable(type) {
  if (type === 'visit') return 'visits';
  if (type === 'menu_order') return 'menu_orders';
  return null;
}

function normalizePaymentMethod(value) {
  return value === 'cash' || value === 'qr' ? value : 'unknown';
}

function parseItems(value) {
  try {
    const items = JSON.parse(String(value ?? '[]'));
    if (!Array.isArray(items)) return [];
    return items.map((item) => ({
      item_name: String(item.item_name ?? ''),
      quantity: Number(item.quantity ?? 0),
      unit_price_vnd: Number(item.unit_price_vnd ?? 0),
      line_total_vnd: Number(item.line_total_vnd ?? 0),
      selection_summary: item.selection_summary == null ? null : String(item.selection_summary),
    }));
  } catch {
    return [];
  }
}
