// The production job has public logs. Never echo Wrangler output, query rows,
// amounts, account IDs or errors. Only the owner API provides private totals.
import { spawnSync } from 'node:child_process';
import { contactCheckSql } from '../worker/office_coverage.js';

const cli = process.env.WRANGLER_CLI_PATH;
const mode = process.argv[2];
if (!cli || !['--remote', '--local'].includes(mode)) {
  throw new Error('Set WRANGLER_CLI_PATH and use --local or --remote');
}
const check = spawnSync(
  process.execPath,
  [cli, 'd1', 'execute', 'evil-space', mode, '--json', '--command', contactCheckSql],
  { encoding: 'utf8', timeout: 90000, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } },
);
function readCounts() {
  if (check.status !== 0) return;
  try {
    const response = JSON.parse(check.stdout);
    if (response.length !== 1 || !response[0].success) return;
    const rows = response[0].results;
    if (
      Array.isArray(rows) &&
      rows.length &&
      rows.every(
        (r) =>
          typeof r.category === 'string' &&
          Number.isSafeInteger(r.expected) &&
          r.expected > 0 &&
          Number.isSafeInteger(r.matched) &&
          r.matched >= 0 &&
          r.matched <= r.expected,
      )
    )
      return rows;
  } catch {
    /* Never log the CLI response, including parser errors. */
  }
}
const rows = readCounts();
if (!rows) {
  console.error('Contact verification could not read a nonempty directory.');
  process.exitCode = 1;
} else if (rows.some((r) => r.expected !== r.matched)) {
  console.error('Contact verification found unmatched values. See the private owner report.');
  process.exitCode = 1;
} else {
  console.log('Contact verification passed. Zero unmatched saved booking phones or Telegram contacts.');
  console.log(
    'Contact verification passed. Zero unmatched profile, linked Telegram, account or historical values.',
  );
}
