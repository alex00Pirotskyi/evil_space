// Staff previously had just a name field for walk-ins. Only surface recognizable
// contact fragments. Never turn a guess into a sign-in, a link or a notification.
function fragments(text) {
  const items = new Map();
  for (const m of text.matchAll(
    /(?:^|[^\p{L}\d_.])(?:@|(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/)([a-z][a-z0-9_]{3,31})\b/giu,
  )) {
    if (!['joinchat', 'share', 'addstickers', 'proxy'].includes(m[1].toLowerCase()))
      items.set('@' + m[1], 'telegram');
  }
  for (const m of text.matchAll(/(?:^|[^\p{L}\d@])(\+?\d(?:[ \t().-]*\d){6,14})(?!\d)/gu)) {
    const value = m[1],
      digits = value.replace(/\D/g, '');
    if (/^\d{1,4}[.-]\d{1,2}[.-]\d{2,4}$/.test(value)) continue;
    if (!/^[+0]/.test(value) && (digits.length < 9 || /(?:[ .]\d{3}){2,}$/.test(value))) continue;
    items.set(value, 'phone');
  }
  return items;
}

export const isLegacyRef = (key) => typeof key === 'string' && /^(visit|membership)-[1-9]\d*$/.test(key);

export async function legacyContacts(d, only = null) {
  const rows = await d.rows(
    `WITH fields(cid,origin,at,body) AS (
    SELECT id,'profile text',created_at,name||char(10)||coalesce(notes,'') FROM customers
    UNION ALL SELECT coalesce(c.id,-b.id),'booking name',b.created_at,b.name
      FROM booking_requests b LEFT JOIN customers c ON c.id=b.customer_id
    UNION ALL SELECT c.id,'previous name',h.at,h.value FROM contact_history h JOIN customers c ON c.id=h.customer_id WHERE h.kind='name'
    UNION ALL SELECT coalesce(c.id,'visit-'||v.id),'visit',v.created_at,v.name
      FROM visits v LEFT JOIN customers c ON c.id=v.customer_id
    UNION ALL SELECT coalesce(c.id,'membership-'||m.id),'membership',m.created_at,m.name
      FROM memberships m LEFT JOIN customers c ON c.id=m.customer_id
  ) SELECT DISTINCT coalesce(l.target,f.cid) client,f.origin,f.at,f.body
    FROM fields f LEFT JOIN client_links l ON f.cid=l.source
    WHERE (instr(body,'@') OR lower(body) LIKE '%t.me/%' OR lower(body) LIKE '%telegram.me/%' OR body GLOB '*[0-9]*')
    ${only === null ? '' : ' AND coalesce(l.target,f.cid)=?'}`,
    ...(only === null ? [] : [only]),
  );
  const result = new Map();
  for (const { client, origin, at, body } of rows) {
    for (const [value, kind] of fragments(body)) {
      const key = client + '|' + kind + '|' + value;
      if (!result.has(key)) result.set(key, { client, kind, value, origin, at, possible: true, verified: 0 });
    }
  }
  return [...result.values()];
}

export function legacyProfile({ client, at }) {
  return { id: client, created_at: at, name: '', readOnly: true };
}
