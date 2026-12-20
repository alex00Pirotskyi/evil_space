import { isLegacyRef, legacyContacts, legacyProfile } from './office_legacy.js';
import { contactCoverage } from './office_coverage.js';
import { check, id, number, str, oneOf, day, date, sqlDay, DAY, monthEnd, result } from './office_common.js';
import { benefit } from './office_inventory.js';
import { resolvePricing } from './pricing.js';

const key = (x) => number(x, -1e10);
const norm = (v) =>
  String(v ?? '')
    .trim()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll('đ', 'd')
    .replace(/^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/([^/?#]+).*$/, '$1')
    .replace(/^@/, '')
    .trim();
const phone = (v) =>
  v
    .replace(/\D/g, '')
    .replace(/^00/, '')
    .replace(/^0(?=\d{8,10}$)/, '84');
async function directory(d, b) {
  const raw = str(b.q, 200),
    term = norm(raw),
    digits = /^[+\d\s().-]+$/.test(raw) ? phone(raw) : '',
    filter = b.filter || 'all';
  const cursor = number(b.offset || 0),
    size = b.export ? 500 : 50;
  if (b.export) d.need('owner');
  // Pull observations separately so an unassigned phone or previous username
  // remains visible even when the client has several other contact channels.
  const [rows, contacts, separate, possible] = await Promise.all([
    d.rows(
      `WITH terms AS (SELECT client,max(expires_at) until FROM office_members
      WHERE starts_at<=? AND expires_at>? AND cancelled_at IS NULL GROUP BY client),
      visits AS (SELECT client,max(at) last,count(DISTINCT day) times FROM office_attendance GROUP BY client)
      SELECT p.*,t.until,v.last,v.times FROM office_profiles p LEFT JOIN terms t ON t.client=p.id
      LEFT JOIN visits v ON v.client=p.id WHERE NOT EXISTS(SELECT 1 FROM client_links WHERE source=p.id)
      ORDER BY p.created_at DESC,p.id DESC`,
      d.at,
      d.at,
    ),
    d.rows('SELECT DISTINCT client,kind,value FROM office_contacts'),
    d.rows('SELECT first_id,second_id FROM office_distinct_clients'),
    legacyContacts(d),
  ]);
  const legacy = new Map(
    possible.filter((c) => isLegacyRef(c.client)).map((c) => [c.client, legacyProfile(c)]),
  );
  rows.push(...legacy.values());
  const byId = new Map(rows.map((p) => [p.id, Object.assign(p, { channels: [], duplicates: new Set() })]));
  const seen = new Map(),
    resolved = new Set(separate.map((r) => r.first_id + ':' + r.second_id));
  const distinct = (a, b) => resolved.has(Math.min(a, b) + ':' + Math.max(a, b));
  for (const c of [...contacts, ...possible]) {
    const p = byId.get(c.client);
    if (!p) continue;
    if (c.possible && p.channels.some((r) => r.kind === c.kind && norm(r.value) === norm(c.value))) continue;
    p.channels.push(c);
    if (c.possible) {
      p.possible ||= c.value;
      continue;
    }
    if (c.kind === 'telegram_id' && !p.telegramId) p.telegramId = c.value;
    if (c.kind === 'telegram' && !p.telegram) p.telegram = c.value;
    if (c.kind === 'phone' && !p.phone) p.phone = c.value;
    if (!['phone', 'telegram', 'telegram_id', 'email'].includes(c.kind)) continue;
    const value = c.kind === 'phone' ? phone(c.value) : norm(c.value);
    if (!value || (c.kind === 'phone' && value.length < 7)) continue;
    const k = c.kind + ':' + value;
    const others = seen.get(k) || new Set();
    for (const other of others)
      if (other !== c.client && !distinct(c.client, other)) {
        if (p.duplicates.size < 25) p.duplicates.add(other);
        if (byId.get(other).duplicates.size < 25) byId.get(other).duplicates.add(c.client);
      }
    if (others.size < 50) others.add(c.client);
    seen.set(k, others);
  }
  const found = rows.filter((p) => {
    if (filter === 'archive' ? !p.archived_at : p.archived_at && !(term && filter === 'all')) return false;
    if (
      (filter === 'active' && !p.until) ||
      (filter === 'review' && p.id > 0 && !p.duplicates.size && !p.possible) ||
      (filter === 'missing' && (p.phone || p.telegram || p.telegramId || p.contact_other)) ||
      (filter === 'new' && p.created_at < d.today - 6 * DAY) ||
      (filter === 'returning' && !(p.times > 1))
    )
      return false;
    if (!term) return true;
    const match = p.channels.find(
      (c) =>
        norm(c.value).includes(term) ||
        (digits.length >= 3 &&
          ['phone', 'other', 'telegram', 'name'].includes(c.kind) &&
          phone(c.value).includes(digits)),
    );
    if (match) {
      p.match = match.value;
      p.possibleMatch = !!match.possible;
    }
    return !!match || String(p.id) === term.replace(/^#/, '') || norm(p.name).includes(term);
  });
  if (term) found.sort((a, b) => Number(!!a.archived_at) - Number(!!b.archived_at));
  if (b.export) await d.audit('export.clients', cursor, { rows: found.length }).run();
  return {
    total: found.length,
    offset: cursor,
    observations: contacts.length,
    rows: found.slice(cursor, cursor + size).map(({ duplicates, channels, ...p }) => ({
      ...p,
      duplicates: [...duplicates],
      ...(b.export
        ? {
            contacts: channels
              .filter((c) => !c.possible)
              .map((c) => c.value)
              .join(' / '),
            possibleContacts: channels
              .filter((c) => c.possible)
              .map((c) => c.value)
              .join(' / '),
          }
        : {}),
    })),
  };
}

async function profile(d, b) {
  if (isLegacyRef(b.id)) {
    const contacts = await legacyContacts(d, b.id);
    check(contacts.length, 'Record not found', 404);
    return {
      p: legacyProfile(contacts[0]),
      contacts,
      bookings: [],
      passes: [],
      visits: [],
      sales: [],
      links: [],
      devices: [],
      gifts: [],
      eligible: null,
    };
  }
  const client = key(b.id);
  const p = await d.get('SELECT * FROM office_profiles WHERE id=?', client);
  check(p, 'Client not found', 404);
  if (client > 0)
    Object.assign(
      p,
      await d.get('SELECT notes,referral,feedback,office_revision FROM customers WHERE id=?', client),
    );
  const sourceIds = '(SELECT source FROM client_links WHERE target=? UNION SELECT ?)';
  const refs = [client, client];
  const [contacts, bookings, passes, visits, sales, links, devices, gifts, possible] = await Promise.all([
    d.rows('SELECT * FROM office_contacts WHERE client=? ORDER BY verified DESC,at DESC', client),
    d.rows(
      `SELECT b.id,b.name,b.status,b.service_day,b.contact_type,b.contact_value,b.created_at FROM booking_requests b
      LEFT JOIN customers c ON c.id=b.customer_id WHERE coalesce(c.id,-b.id) IN ${sourceIds} ORDER BY b.created_at DESC`,
      ...refs,
    ),
    d.rows(
      'SELECT id,plan,starts_at,expires_at,cancelled_at FROM office_members WHERE client=? ORDER BY expires_at DESC',
      client,
    ),
    d.rows('SELECT DISTINCT day FROM office_attendance WHERE client=? ORDER BY day DESC', client),
    d.rows(
      `SELECT a.source,a.at,a.title,a.amount,a.method,
       (SELECT coalesce(sum(amount),0) FROM office_refunds r WHERE r.source=a.source) refunded,
       (SELECT group_concat(item_name||' × '||quantity,' · ') FROM menu_order_items WHERE 'o'||order_id=a.source) items
       FROM office_sales a LEFT JOIN office_sale_links g ON g.source=a.source
       WHERE coalesce(g.client,a.client) IN ${sourceIds}
       OR EXISTS(SELECT 1 FROM desk_allocations a2 JOIN menu_order_items i ON i.id=a2.item WHERE 'o'||i.order_id=a.source AND a2.client IN ${sourceIds})
       OR EXISTS(SELECT 1 FROM memberships m JOIN menu_order_items i ON i.id=m.order_item WHERE 'o'||i.order_id=a.source AND m.customer_id IN ${sourceIds})
       ORDER BY a.at DESC`,
      ...refs,
      ...refs,
      ...refs,
    ),
    d.rows('SELECT source,target FROM client_links WHERE source=? OR target=?', ...refs),
    d.owner
      ? d.rows(
          `SELECT info_json,first_seen_at first,last_seen_at last,'account' origin FROM customer_devices
      WHERE customer_id IN ${sourceIds} UNION ALL SELECT info_json,t.at,t.at,'booking #'||b.id FROM booking_devices t
      JOIN booking_requests b ON b.id=t.booking_id LEFT JOIN customers c ON c.id=b.customer_id
      WHERE coalesce(c.id,-b.id) IN ${sourceIds} ORDER BY last DESC`,
          ...refs,
          ...refs,
        )
      : [],
    d.rows(
      `SELECT u.at,u.label,u.qty,coalesce(t.reason,g.reason,'unclassified') reason FROM office_units u LEFT JOIN office_gifts g ON u.line='g'||g.id
      LEFT JOIN gift_tags t ON t.line=u.line WHERE u.free=1 AND coalesce(t.client,u.client) IN ${sourceIds} ORDER BY u.at DESC`,
      ...refs,
    ),
    legacyContacts(d, client),
  ]);
  contacts.push(
    ...possible.filter((c) => !contacts.some((r) => r.kind === c.kind && norm(r.value) === norm(c.value))),
  );
  const groups = new Map();
  for (const r of devices) {
    const { deviceId, referrer, ...data } = result(r.info_json);
    const k = deviceId || r.origin;
    const prior = groups.get(k);
    if (prior) {
      prior.first = Math.min(prior.first, r.first);
      prior.sources.push(r.origin);
      continue;
    }
    groups.set(k, { first: r.first, last: r.last, sources: [r.origin], ...data });
  }
  const eligible =
    client > 0 &&
    visits.some((v) => v.day === d.today) &&
    !gifts.some((g) => day(g.at) === d.today && ['member', 'visit'].includes(g.reason))
      ? await benefit(d, client)
      : null;
  return {
    p,
    contacts,
    bookings,
    visits,
    passes,
    sales,
    links,
    devices: [...groups.values()],
    gifts,
    eligible,
  };
}

async function edit(d, b) {
  const client = b.id ? id(b.id) : null;
  const current = client ? await d.get('SELECT * FROM customers WHERE id=?', client) : {};
  check(current, 'Missing profile', 404);
  const name =
    str(b.name, 100) ||
    str(b.telegram, 100) ||
    str(b.phone, 100) ||
    str(b.email, 100) ||
    str(b.contactOther, 100);
  check(name, 'Add a name or a contact');
  const values = [
    name,
    str(b.phone ?? current.phone, 160),
    str(b.telegram ?? current.telegram, 160),
    str(b.email ?? current.email, 160),
    str(b.contactOther ?? current.contact_other, 160),
    str(b.notes ?? current.notes, 600),
    str(b.referral ?? current.referral),
    str(b.feedback ?? current.feedback, 300),
  ];
  if (client) {
    const rev = number(b.revision ?? current.office_revision);
    await d.commit(
      [
        d.guard('EXISTS(SELECT 1 FROM customers WHERE id=? AND office_revision=?)', client, rev),
        d.s(
          `UPDATE customers SET name=?,phone=?,telegram=?,email=?,contact_other=?,notes=?,referral=?,feedback=?,updated_at=? WHERE id=?`,
          ...values,
          d.at,
          client,
        ),
      ],
      'client.edit',
      client,
      { before: current, after: values },
    );
    return { id: client };
  }
  const res = await d.commit(
    [
      d.s(
        `INSERT INTO customers(name,phone,telegram,email,contact_other,notes,referral,feedback,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?)`,
        ...values,
        d.at,
        d.at,
      ),
    ],
    'client.add',
    'new',
    { name: values[0] },
  );
  return { id: res[0].meta.last_row_id };
}

async function link(d, b) {
  d.need('owner');
  const source = key(b.source),
    target = id(b.target);
  if (b.undo) {
    await d.commit(
      [d.s('DELETE FROM client_links WHERE source=? AND target=?', source, target)],
      'client.unlink',
      source,
      { target },
    );
    return {};
  }
  check(source !== target);
  const ordered = [Math.min(source, target), Math.max(source, target)];
  if (b.distinct) {
    await d.commit(
      [d.s('INSERT OR IGNORE INTO office_distinct_clients VALUES(?,?,?,?)', ...ordered, d.actor, d.at)],
      'client.distinct',
      source,
      { target },
    );
    return {};
  }
  const accounts = await d.rows(
    `WITH ids AS (SELECT source AS id FROM client_links WHERE target=? UNION SELECT ? UNION SELECT ?),
    identities AS (SELECT provider,provider_subject AS subject FROM customer_identities WHERE customer_id IN (SELECT id FROM ids)
      UNION ALL SELECT 'telegram',CAST(telegram_user_id AS TEXT) FROM customer_telegram_links WHERE customer_id IN (SELECT id FROM ids))
    SELECT provider,count(DISTINCT subject) n FROM identities GROUP BY provider HAVING n>1`,
    target,
    source,
    target,
  );
  check(!accounts.length, 'Conflicting sign-ins. Keep profiles separate.', 409);
  const conflict = await d.get(
    `SELECT 1 FROM office_members a JOIN office_members b
    ON a.starts_at<b.expires_at AND b.starts_at<a.expires_at
    WHERE a.client=? AND b.client=? AND a.cancelled_at IS NULL AND b.cancelled_at IS NULL`,
    source,
    target,
  );
  check(!conflict, 'Overlapping memberships', 409);
  await d.commit(
    [
      d.guard(
        `EXISTS(SELECT 1 FROM office_profiles WHERE id=?) AND EXISTS(SELECT 1 FROM customers WHERE id=? AND archived_at IS NULL)
    AND NOT EXISTS(SELECT 1 FROM client_links WHERE source IN (?,?) OR target=?)`,
        source,
        target,
        source,
        target,
        source,
      ),
      d.s('DELETE FROM office_distinct_clients WHERE first_id=? AND second_id=?', ...ordered),
      d.s('INSERT INTO client_links VALUES(?,?,?,?)', source, target, d.actor, d.at),
    ],
    'client.link',
    source,
    { target },
  );
  return {};
}

async function passList(d) {
  const [rows, paid, pricing, menu] = await Promise.all([
    d.rows(
      `SELECT m.id,m.client,coalesce(c.name,m.name) name,c.phone,c.telegram,m.plan,m.starts_at,m.expires_at,m.cancelled_at,
       (SELECT max(day) FROM office_attendance a WHERE a.client=m.client) last,
       (SELECT count(*) FROM gift_tags t WHERE t.client=m.client AND t.day=? AND reason='member') used
       FROM office_members m LEFT JOIN customers c ON c.id=m.client ORDER BY m.expires_at ASC`,
      d.today,
    ),
    d.rows(`SELECT i.id,i.item_key,i.item_name,i.quantity,o.order_code,o.customer_id,o.paid_at,
       (SELECT group_concat(order_unit) FROM memberships WHERE order_item=i.id) assigned,
       (SELECT group_concat(unit) FROM desk_allocations WHERE item=i.id) issued
       FROM menu_order_items i JOIN menu_orders o ON o.id=i.order_id
       WHERE o.status='paid' AND o.deleted_at IS NULL AND i.item_key IN ('coworking-month','coworking-month-drink','coworking-day','coworking-four-hours')
       AND NOT EXISTS(SELECT 1 FROM office_refunds WHERE source='o'||o.id) ORDER BY o.paid_at DESC`),
    resolvePricing(d.env, d.today, d.at),
    d.rows(
      `SELECT item_key,price_vnd FROM menu_items WHERE catalog_id IN (SELECT id FROM menu_catalogs WHERE active=1) AND enabled=1 AND item_key LIKE 'coworking-%'`,
    ),
  ]);
  const prices = Object.fromEntries(menu.map((i) => [i.item_key, i.price_vnd]));
  prices['coworking-day'] = pricing.dayPassVnd;
  prices['coworking-month'] = pricing.monthPassVnd;
  const open = paid.flatMap((r) => {
    const used = (r.assigned || r.issued || '').split(',').map(Number);
    return Array.from({ length: r.quantity }, (_, i) => ({ ...r, unit: i + 1 })).filter(
      (i) => !used.includes(i.unit),
    );
  });
  return { rows, open, prices, now: d.at, today: d.today };
}

async function issue(d, b) {
  const client = id(b.client),
    nonce = str(b.nonce, 100, true);
  const c = await d.get(
    `SELECT id,name FROM customers WHERE id=? AND archived_at IS NULL
    AND NOT EXISTS(SELECT 1 FROM client_links WHERE source=customers.id)`,
    client,
  );
  check(c, 'Select an active profile');
  const plan = oneOf(b.plan, [
    'checkin',
    'coworking-day',
    'coworking-four-hours',
    'coworking-month',
    'coworking-month-drink',
  ]);
  const monthly = plan.includes('month'),
    method = b.item ? 'paid' : plan === 'checkin' ? null : oneOf(b.method, ['cash', 'qr']);
  const ops = [];
  let price = 0,
    unit = null;
  if (b.item) {
    const line = await d.get(
      `SELECT i.*,o.original_amount_vnd,o.amount_vnd FROM menu_order_items i JOIN menu_orders o ON o.id=i.order_id
      WHERE i.id=? AND o.status='paid' AND o.deleted_at IS NULL AND NOT EXISTS(SELECT 1 FROM office_refunds WHERE source='o'||o.id)`,
      id(b.item),
    );
    check(line && line.item_key === plan, 'Payment missing or reversed');
    unit = number(b.unit, 1, line.quantity);
    price = Math.round(
      (line.unit_price_vnd * line.amount_vnd) / (line.original_amount_vnd || line.amount_vnd),
    );
    ops.push(
      d.guard(
        `EXISTS(SELECT 1 FROM menu_orders WHERE id=? AND deleted_at IS NULL AND status='paid' AND NOT EXISTS(SELECT 1 FROM office_refunds WHERE source='o'||menu_orders.id))`,
        line.order_id,
      ),
    );
  } else if (method) {
    const menu = await d.get(
      'SELECT price_vnd FROM menu_items WHERE catalog_id IN (SELECT id FROM menu_catalogs WHERE active=1) AND enabled=1 AND item_key=?',
      plan,
    );
    const rates = await resolvePricing(d.env, d.today, d.at);
    price =
      plan === 'coworking-day'
        ? rates.dayPassVnd
        : plan === 'coworking-month'
          ? rates.monthPassVnd
          : menu?.price_vnd;
    check(price > 0 && price === Number(b.price), 'Price changed. Review the pass.', 409);
  }
  const info = { plan, client, item: b.item || null, unit, method, price, start: b.start || null };
  if (monthly) {
    const prior = await d.get(
      'SELECT max(expires_at) until FROM office_members WHERE client=? AND cancelled_at IS NULL',
      client,
    );
    const start = Math.max(prior.until || 0, b.start ? sqlDay(b.start) : d.today, d.today);
    const end = monthEnd(start);
    ops.push(
      d.guard(
        'NOT EXISTS(SELECT 1 FROM office_members WHERE client=? AND cancelled_at IS NULL AND expires_at>?)',
        client,
        start,
      ),
      d.s(
        `INSERT INTO memberships(name,customer_id,starts_at,expires_at,created_at,plan,order_item,order_unit,amount_paid,sale_key)
        VALUES(?,?,?,?,?,?,?,?,?,?)`,
        c.name,
        client,
        start,
        end,
        d.at,
        plan,
        b.item ? +b.item : null,
        unit,
        price,
        nonce,
      ),
    );
    if (!b.item)
      ops.push(
        d.s(
          `INSERT INTO visits(name,kind,membership_id,customer_id,amount,payment_method,created_at,created_by_email,office_sale_only)
       SELECT name,'month',id,customer_id,?,?,?, ?,1 FROM memberships WHERE sale_key=?`,
          price,
          method,
          d.at,
          d.actor,
          nonce,
        ),
      );
    await d.commit(ops, 'pass.issue', client, info, nonce);
    const existing = await d.get('SELECT starts_at,expires_at FROM memberships WHERE sale_key=?', nonce);
    return { start: existing.starts_at, end: existing.expires_at };
  }
  const member = plan === 'checkin' ? id(b.member) : null;
  if (member)
    ops.push(
      d.guard(
        'EXISTS(SELECT 1 FROM office_members WHERE id=? AND client=? AND cancelled_at IS NULL AND starts_at<=? AND expires_at>?)',
        member,
        client,
        d.at,
        d.at,
      ),
    );
  if (b.item)
    ops.push(
      d.s('INSERT INTO desk_allocations VALUES(?,?,?,?,?,?)', +b.item, unit, client, d.today, d.actor, d.at),
    );
  const presence = `SELECT 1 FROM visits v LEFT JOIN client_links l ON l.source=v.customer_id
      WHERE coalesce(l.target,v.customer_id)=? AND v.office_sale_only=0 AND v.created_at>=? AND v.created_at<? AND v.deleted_at IS NULL`;
  const args = [client, d.today, d.today + DAY];
  ops.push(
    d.guard(
      `NOT EXISTS(SELECT 1 FROM office_attendance WHERE client=? AND day=?) AND
    (EXISTS(${presence}) OR (SELECT count(*) FROM visits WHERE office_sale_only=0 AND created_at>=? AND created_at<? AND deleted_at IS NULL)
      < (SELECT total_desks FROM site_state WHERE id=1))`,
      client,
      d.today,
      ...args,
      d.today,
      d.today + DAY,
    ),
    d.s('INSERT INTO attendance VALUES(?,?,?,?,?)', client, d.today, d.at, d.actor, member),
    d.s(
      `INSERT INTO visits(name,kind,membership_id,customer_id,amount,created_at,created_by_email)
       SELECT ?,?,?,?,0,?,? WHERE NOT EXISTS(${presence})`,
      c.name,
      member ? 'month' : 'day',
      member,
      client,
      d.at,
      d.actor,
      ...args,
    ),
  );
  if (!member && !b.item)
    ops.push(
      d.s(
        `INSERT INTO visits(name,kind,customer_id,amount,payment_method,created_at,created_by_email,office_sale_only,office_plan)
    VALUES(?,'day',?,?,?,?,?,1,?)`,
        c.name,
        client,
        price,
        method,
        d.at,
        d.actor,
        plan,
      ),
    );
  await d.commit(ops, 'desk.enter', client, { ...info, member }, nonce);
  return {};
}

export async function people(d, action, b) {
  if (
    ![
      'today',
      'clients',
      'client',
      'client-save',
      'link',
      'archive',
      'passes',
      'pass',
      'cancel-term',
      'sale-link',
      'coverage',
    ].includes(action)
  )
    return;
  d.need('desk');
  switch (action) {
    case 'coverage': {
      d.need('owner');
      return contactCoverage(d);
    }
    case 'clients':
      return directory(d, b);
    case 'client':
      return profile(d, b);
    case 'client-save':
      return edit(d, b);
    case 'link':
      return link(d, b);
    case 'archive':
      d.need('owner');
      await d.commit(
        [d.s('UPDATE customers SET archived_at=? WHERE id=?', b.archived ? d.at : null, id(b.id))],
        'client.archive',
        b.id,
        { archived: !!b.archived },
      );
      return {};
    case 'passes':
      return passList(d);
    case 'pass':
      return issue(d, b);
    case 'cancel-term':
      d.need('owner');
      await d.commit(
        [d.s('UPDATE memberships SET cancelled_at=? WHERE id=? AND cancelled_at IS NULL', d.at, id(b.id))],
        'pass.cancel',
        b.id,
      );
      return {};
    case 'sale-link':
      await d.commit(
        [
          d.guard('EXISTS(SELECT 1 FROM office_sales WHERE source=? AND client IS NULL)', str(b.source)),
          d.s('INSERT INTO office_sale_links VALUES(?,?)', str(b.source), id(b.client)),
        ],
        'sale.link',
        b.source,
        { client: b.client },
      );
      return {};
    case 'today': {
      const [bookings, arrivals, pending, space] = await Promise.all([
        d.rows(
          `SELECT b.id,b.name,b.service_day,b.status,b.contact_value,coalesce(l.target,c.id,-b.id) client FROM booking_requests b
         LEFT JOIN customers c ON c.id=b.customer_id LEFT JOIN client_links l ON l.source=coalesce(c.id,-b.id)
         WHERE b.service_day BETWEEN ? AND ? AND b.status IN ('accepted','new') ORDER BY b.service_day,b.created_at`,
          d.today,
          d.today + DAY,
        ),
        d.rows(
          'SELECT a.client,c.name,max(a.at) at FROM office_attendance a LEFT JOIN customers c ON c.id=a.client WHERE a.day=? GROUP BY a.client',
          d.today,
        ),
        d.rows(
          "SELECT id,order_code,item_name,amount_vnd,checkout_revision FROM menu_orders WHERE status='pending' AND deleted_at IS NULL AND expires_at>unixepoch() ORDER BY created_at DESC LIMIT 80",
        ),
        d.get(
          'SELECT total_desks total,(SELECT count(*) FROM visits WHERE office_sale_only=0 AND deleted_at IS NULL AND created_at>=? AND created_at<?) occupied FROM site_state WHERE id=1',
          d.today,
          d.today + DAY,
        ),
      ]);
      return { bookings, arrivals, pending, space, today: d.today };
    }
  }
}
