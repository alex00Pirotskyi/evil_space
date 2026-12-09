import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const version = readFileSync('tool/wrangler_version.txt', 'utf8').trim();
if (!/^4\.\d+\.\d+$/.test(version)) throw new Error('Invalid pinned Wrangler version');
const wrangler = (args, { capture = false, input } = {}) => {
  const cli = process.env.WRANGLER_CLI_PATH;
  const result = spawnSync(cli ? process.execPath : 'npx',
    cli ? [cli, ...args] : ['--yes', `wrangler@${version}`, ...args], {
    encoding: 'utf8', input, stdio: [input === undefined ? 'inherit' : 'pipe', capture ? 'pipe' : 'inherit', 'inherit'],
    shell: !cli && process.platform === 'win32',
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Wrangler ${args[0]} ${args[1] ?? ''} failed (${result.status})`);
  return result.stdout;
};
const dbName = 'evil-space-test-v7';
const prodId = 'ba5e5254-e34a-4bca-9127-1872faa0d001';
function database() {
  const result = JSON.parse(wrangler(['d1', 'list', '--json'], { capture: true }));
  if (!Array.isArray(result)) throw new Error('Unexpected D1 list response');
  return result.find(row => row.name === dbName);
}
let db = database();
if (!db) { wrangler(['d1', 'create', dbName]); db = database(); }
const id = db?.uuid ?? db?.database_id;
if (db?.name !== dbName || !/^[a-f0-9-]{36}$/i.test(id ?? '') || id === prodId) throw new Error('Refusing to bind anything but the isolated staging D1');
const config = 'wrangler.v7.generated.toml';
const template = readFileSync('wrangler.v7.toml', 'utf8');
if (!template.includes('__STAGING_DB_ID__') || !template.includes('name = "evil-space-test"') || !template.includes('pattern = "test.evils.space"')) throw new Error('Unsafe staging config');
writeFileSync(config, template.replace('__STAGING_DB_ID__', id));
const scratch = mkdtempSync(join(tmpdir(), 'evil-v7-'));
try {
  wrangler(['d1', 'migrations', 'apply', dbName, '--remote', '--config', config]);
  const sql = join(scratch, 'seed.sql');
  const { seedSql } = await import('./staging_seed.mjs');
  writeFileSync(sql, seedSql(JSON.parse(readFileSync('docs/menu.json', 'utf8'))));
  wrangler(['d1', 'execute', dbName, '--remote', '--config', config, '--file', sql]);
  wrangler(['deploy', '--dry-run', '--config', config]);
  // Only explicitly staged provider settings may be bound to this Worker.
  const names = ['WIFI_SSID', 'WIFI_PASSWORD', 'GOOGLE_CLIENT_ID', 'SMS_WEBHOOK_URL', 'SMS_WEBHOOK_TOKEN',
    'TELEGRAM_BOT_TOKEN', 'TELEGRAM_BOT_USERNAME', 'TELEGRAM_WEBHOOK_SECRET', 'VIETQR_ACCOUNT_NUMBER',
    'VIETQR_BANK_BIN', 'SUPER_ADMIN_PASSWORD', 'CASSO_WEBHOOK_SECRET', 'VCB_DEVICE_HMAC_SECRET'];
  const secrets = Object.fromEntries(names.filter(n => process.env[`STAGING_${n}`]).map(n => [n, process.env[`STAGING_${n}`]]));
  if (secrets.TELEGRAM_BOT_USERNAME?.toLowerCase() === 'coworkingeviladminbot') throw new Error('Never use the production Telegram bot in staging');
  if (secrets.TELEGRAM_BOT_TOKEN && (!secrets.TELEGRAM_BOT_USERNAME || !secrets.TELEGRAM_WEBHOOK_SECRET)) throw new Error('Configure a dedicated staging bot, username and webhook secret together');
  wrangler(['deploy', '--config', config]);
  if (Object.keys(secrets).length) wrangler(['secret', 'bulk', '--config', config], { input: JSON.stringify(secrets) });
  console.log('Staging Worker deployed; production Worker and D1 untouched.');
} finally {
  rmSync(config, { force: true });
  rmSync(scratch, { recursive: true, force: true });
}
