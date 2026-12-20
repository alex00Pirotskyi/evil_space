// Rebuild the expected observations from the source tables, independently of
// office_contacts. Match the original record AND the final directory profile.
// Only aggregates leave D1. Keep each compound SELECT within D1's term limit.
export const contactCheckSql = `
WITH
bookings(category,cid,kind,value,origin) AS (
  SELECT 'booking_'||b.contact_type,
    CASE WHEN EXISTS (SELECT 1 FROM customers c WHERE c.id=b.customer_id) THEN b.customer_id ELSE -b.id END,
    b.contact_type,b.contact_value,'booking #'||b.id FROM booking_requests b
),
profiles(category,cid,kind,value,origin) AS (
  SELECT 'profile_phone',id,'phone',phone,'profile' FROM customers
  UNION ALL SELECT 'profile_telegram',id,'telegram',telegram,'profile' FROM customers
  UNION ALL SELECT 'profile_other',id,'other',contact_other,'profile' FROM customers
  UNION ALL SELECT 'profile_email',id,'email',email,'profile' FROM customers
),
accounts(category,cid,kind,value,origin) AS (
  SELECT 'telegram',customer_id,'telegram',telegram_username,'telegram' FROM customer_telegram_links
  UNION ALL SELECT 'telegram',customer_id,'telegram_id',CAST(telegram_user_id AS TEXT),'telegram' FROM customer_telegram_links
  UNION ALL SELECT 'identity',customer_id,provider,display_value,'account' FROM customer_identities
  UNION ALL SELECT 'identity',customer_id,CASE provider WHEN 'telegram' THEN 'telegram_id' ELSE provider END,
    provider_subject,'account' FROM customer_identities WHERE provider IN ('phone','telegram')
),
expected AS (
  SELECT * FROM bookings UNION ALL SELECT * FROM profiles UNION ALL SELECT * FROM accounts
  UNION ALL SELECT 'previous',customer_id,kind,value,'previous' FROM contact_history
),
actual AS MATERIALIZED (
  SELECT DISTINCT cid,client,kind,value,origin FROM office_contacts
),
directory AS (
  SELECT p.id,p.archived_at FROM office_profiles p
  WHERE NOT EXISTS (SELECT 1 FROM client_links l WHERE l.source=p.id)
)
SELECT e.category,count(*) AS expected,
  sum(CASE WHEN a.client IS NOT NULL AND d.id IS NOT NULL THEN 1 ELSE 0 END) AS matched,
  sum(CASE WHEN a.client IS NOT NULL AND d.archived_at IS NOT NULL THEN 1 ELSE 0 END) AS archived,
  sum(CASE WHEN a.client IS NOT NULL AND d.id<0 THEN 1 ELSE 0 END) AS unassigned
FROM expected e
LEFT JOIN client_links l ON l.source=e.cid
LEFT JOIN directory d ON d.id=coalesce(l.target,e.cid)
LEFT JOIN actual a ON a.cid=e.cid AND a.client=d.id AND a.kind=e.kind
  AND a.value=e.value AND a.origin=e.origin
WHERE length(trim(e.value))>0
GROUP BY e.category ORDER BY e.category`;

export async function contactCoverage(d) {
  const [checks, counts] = await Promise.all([
    d.rows(contactCheckSql),
    d.get(`SELECT
      (SELECT count(*) FROM customers) clients,
      (SELECT count(*) FROM booking_requests WHERE length(trim(contact_value))>0) bookings,
      (SELECT count(*) FROM office_contacts WHERE origin LIKE 'booking #%') retained,
      (SELECT count(*) FROM office_profiles p WHERE p.id<0 AND NOT EXISTS(SELECT 1 FROM client_links l WHERE l.source=p.id)) unresolved,
      (SELECT count(*) FROM customer_telegram_links) telegram,
      (SELECT count(*) FROM customer_identities) identities,
      (SELECT count(*) FROM contact_history) former,
      (SELECT count(*) FROM client_links) linked,
      (SELECT count(*) FROM memberships WHERE customer_id IS NULL) orphanTerms,
      (SELECT count(*) FROM office_sales a LEFT JOIN office_sale_links g ON g.source=a.source WHERE a.client IS NULL AND g.client IS NULL) anonymousSales,
      (SELECT count(*) FROM customer_devices) accountDevices,
      (SELECT count(*) FROM booking_devices) bookingDevices`),
  ]);
  return { counts, checks, missing: checks.reduce((n, r) => n + r.expected - r.matched, 0) };
}
