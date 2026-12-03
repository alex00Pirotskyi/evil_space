import test from 'node:test';
import assert from 'node:assert/strict';
import { wifiResponse } from './wifi.js';
test('guest receives no network or password even when configured', async () => {
  const response = wifiResponse(null, { WIFI_SSID: 'test-network', WIFI_PASSWORD: 'test;secret' });
  assert.equal(response.status, 401);
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  assert.doesNotMatch(await response.text(), /test-network|test;secret/);
});
test('authenticated user receives escaped, non-cacheable Wi-Fi QR data', async () => {
  const response = wifiResponse({ id: 1 }, { WIFI_SSID: 'test:network', WIFI_PASSWORD: 'test;secret' });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('CDN-Cache-Control'), 'no-store');
  assert.equal((await response.json()).qrPayload, 'WIFI:T:WPA;S:test\\:network;P:test\\;secret;;');
});
test('missing secret fails closed for authenticated users', async () => {
  assert.equal(wifiResponse({ id: 1 }, { WIFI_SSID: 'test-network' }).status, 503);
});
