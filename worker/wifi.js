// Credentials are Worker secrets, never bundled or stored in the browser.
const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store',
  'CDN-Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Cookie' };
const respond = (body, status) => new Response(JSON.stringify(body), { status, headers });
const escape = value => value.replace(/[\\;,:"]/g, '\\$&');
export function wifiResponse(customer, env) {
  if (!customer) return respond({ ok: false, error: 'Sign in required.' }, 401);
  const ssid = typeof env.WIFI_SSID === 'string' ? env.WIFI_SSID.trim() : '';
  const password = typeof env.WIFI_PASSWORD === 'string' ? env.WIFI_PASSWORD : '';
  if (!ssid || !password) return respond({ ok: false, error: 'Wi-Fi is not configured.' }, 503);
  return respond({ ok: true, ssid, password, qrPayload: `WIFI:T:WPA;S:${escape(ssid)};P:${escape(password)};;` }, 200);
}
