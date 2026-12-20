import { serviceDateKey, serviceDayFromDateKey, nhaTrangDayBounds } from './booking_rules.js';

export const DAY = 86400;
export const now = () => Math.floor(Date.now() / 1000);
export const day = (at = now()) => nhaTrangDayBounds(at).start;
export const date = serviceDateKey;
export const sqlDay = (v) => (v ? (serviceDayFromDateKey(v) ?? fail('Invalid date')) : day());
export function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}
export function check(condition, message = 'Invalid input', status = 400) {
  if (!condition) fail(message, status);
}
export function str(x, n = 120, required = false) {
  const v = typeof x === 'string' ? x.trim() : '';
  check(v.length <= n && (!required || v.length), 'Check text fields');
  return v;
}
export function number(v, min = 0, max = 1e10, integer = true) {
  const x = Number(v);
  check(
    v !== '' &&
      v != null &&
      Number.isFinite(x) &&
      x >= min &&
      x <= max &&
      (!integer || Number.isSafeInteger(x)),
    'Check amount or quantity',
  );
  return x;
}
export const id = (v) => number(v, 1);
export const qty = (v, min = 0.001) => number(v, min, 1e8, false);
export function oneOf(v, values) {
  check(values.includes(v), 'Unknown option');
  return v;
}
export const json = (obj, status = 200) =>
  Response.json(obj, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
export function result(raw, def = {}) {
  try {
    return JSON.parse(raw) ?? def;
  } catch {
    return def;
  }
}
export function dbFor(env, session) {
  const db = env.evil_space;
  const s = (q, ...args) => db.prepare(q).bind(...args);
  const get = (q, ...args) => s(q, ...args).first();
  const rows = async (q, ...args) => (await s(q, ...args).all()).results;
  const actor = session.email,
    at = now(),
    owner = session.owner_until > at;
  const roles = (session.office_roles || '').split(',');
  const need = (role) =>
    check(
      owner || (role !== 'owner' && roles.includes(role)),
      'Super password or assigned role required',
      403,
    );
  const audit = (action, key, data = {}) =>
    s(
      'INSERT INTO office_audit(actor,action,entity,detail,at) VALUES(?,?,?,?,?)',
      actor,
      action,
      String(key),
      JSON.stringify(data),
      at,
    );
  const guard = (where, ...args) => s(`INSERT INTO office_guard(ok) SELECT 0 WHERE NOT (${where})`, ...args);
  async function commit(actions, action, key, info = {}, nonce) {
    const statements = [...actions, audit(action, key, info)];
    if (nonce) {
      const fingerprint = JSON.stringify([action, key, info]);
      statements.unshift(
        s('INSERT INTO office_actions VALUES(?,?,?,?)', actor, str(nonce, 100, true), fingerprint, at),
      );
      try {
        return await db.batch(statements);
      } catch (err) {
        const prior = await get('SELECT payload FROM office_actions WHERE actor=? AND nonce=?', actor, nonce);
        if (!prior) throw err;
        check(prior.payload === fingerprint, 'Request already used', 409);
        return [];
      }
    }
    return db.batch(statements);
  }
  return {
    env,
    s,
    get,
    rows,
    commit,
    audit,
    guard,
    actor,
    at,
    today: day(at),
    owner,
    need,
    roles,
    admin: session.id,
  };
}
export const config = async (d) =>
  Object.fromEntries((await d.rows('SELECT * FROM office_config')).map((r) => [r.key, result(r.value)]));
export function monthEnd(start) {
  const t = new Date((start + 25200) * 1000),
    original = t.getUTCDate();
  t.setUTCDate(1);
  t.setUTCMonth(t.getUTCMonth() + 2);
  t.setUTCDate(0);
  t.setUTCDate(Math.min(original, t.getUTCDate()));
  return t.getTime() / 1000 - 25200;
}
export function range(b, max = 366) {
  const start = sqlDay(b.start),
    end = sqlDay(b.end || b.start) + DAY;
  check(end > start && end - start <= max * DAY, 'Check date range');
  return [start, end];
}
export function weekDay(t) {
  return new Date((t + 25200) * 1000).getUTCDay();
}
export function calendarMonth(t) {
  return sqlDay(date(t).slice(0, 7) + '-01');
}
export function safeParseKey(v) {
  const val = str(v, 120, true);
  check(/^[a-z0-9_-]+:[a-z0-9_-]+$/.test(val), 'Invalid product');
  return val;
}
