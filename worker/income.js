// Keep historic staff-marked sales and walk-ins. Old bookings created a
// priced visit before money changed hands, sometimes with only a reverse link.
export const revenueVisit = `amount > 0 AND deleted_at IS NULL AND (
  payment_method IN ('cash', 'qr') OR (
    booking_request_id IS NULL AND NOT EXISTS (
      SELECT 1 FROM booking_requests b WHERE b.accepted_visit_id = visits.id
    )
  )
)`;

export async function incomeTotals(env, { start, end, sevenDaysStart, thirtyDaysStart }) {
  const row = await env.evil_space
    .prepare(`
      SELECT
        COALESCE((SELECT SUM(amount) FROM visits
          WHERE created_at >= ? AND created_at < ? AND ${revenueVisit}), 0)
        + COALESCE((SELECT SUM(amount_vnd) FROM menu_orders
          WHERE status = 'paid' AND COALESCE(paid_at, created_at) >= ?
            AND COALESCE(paid_at, created_at) < ? AND deleted_at IS NULL), 0) AS today,
        COALESCE((SELECT SUM(amount) FROM visits
          WHERE created_at >= ? AND created_at < ? AND ${revenueVisit}), 0)
        + COALESCE((SELECT SUM(amount_vnd) FROM menu_orders
          WHERE status = 'paid' AND COALESCE(paid_at, created_at) >= ?
            AND COALESCE(paid_at, created_at) < ? AND deleted_at IS NULL), 0) AS seven,
        COALESCE((SELECT SUM(amount) FROM visits
          WHERE created_at >= ? AND created_at < ? AND ${revenueVisit}), 0)
        + COALESCE((SELECT SUM(amount_vnd) FROM menu_orders
          WHERE status = 'paid' AND COALESCE(paid_at, created_at) >= ?
            AND COALESCE(paid_at, created_at) < ? AND deleted_at IS NULL), 0) AS thirty,
        COALESCE((SELECT SUM(amount) FROM visits WHERE ${revenueVisit}), 0)
        + COALESCE((SELECT SUM(amount_vnd) FROM menu_orders
          WHERE status = 'paid' AND deleted_at IS NULL), 0) AS total
    `)
    .bind(start, end, start, end, sevenDaysStart, end, sevenDaysStart, end,
      thirtyDaysStart, end, thirtyDaysStart, end)
    .first();

  return {
    today: Number(row?.today ?? 0),
    seven: Number(row?.seven ?? 0),
    thirty: Number(row?.thirty ?? 0),
    all: Number(row?.total ?? 0),
  };
}

export async function incomeBetween(env, start, end) {
  const row = await env.evil_space
    .prepare(`
      SELECT
        COALESCE((SELECT SUM(amount) FROM visits
          WHERE created_at >= ? AND created_at < ? AND ${revenueVisit}), 0)
        + COALESCE((SELECT SUM(amount_vnd) FROM menu_orders
          WHERE status = 'paid' AND COALESCE(paid_at, created_at) >= ?
            AND COALESCE(paid_at, created_at) < ? AND deleted_at IS NULL), 0) AS total
    `)
    .bind(start, end, start, end)
    .first();
  return Number(row?.total ?? 0);
}
