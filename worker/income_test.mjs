import assert from 'node:assert/strict';
import test from 'node:test';

import { incomeBetween, incomeTotals } from './income.js';

function fakeDb(row) {
  let query = '';
  let values = [];
  return {
    env: {
      evil_space: {
        prepare(sql) {
          query = sql;
          return {
            bind(...args) {
              values = args;
              return { first: async () => row };
            },
          };
        },
      },
    },
    inspect: () => ({query, values}),
  };
}

test('income totals combine visits with paid menu orders and exclude deleted records', async () => {
  const db = fakeDb({today: 110000, seven: 220000, thirty: 330000, total: 440000});
  const totals = await incomeTotals(db.env, {
    start: 100, end: 200, sevenDaysStart: 50, thirtyDaysStart: 10,
  });
  assert.deepEqual(totals, {
    today: 110000, seven: 220000, thirty: 330000, all: 440000,
  });
  const {query, values} = db.inspect();
  assert.match(query, /FROM visits/);
  assert.match(query, /FROM menu_orders/);
  assert.match(query, /status = 'paid'/);
  assert.match(query, /COALESCE\(paid_at, created_at\)/);
  assert.match(query, /deleted_at IS NULL/);
  assert.match(query, /booking_request_id IS NULL/);
  assert.match(query, /accepted_visit_id = visits.id/);
  assert.match(query, /SUM\(amount_vnd\)/);
  assert.deepEqual(values, [100, 200, 100, 200, 50, 200, 50, 200, 10, 200, 10, 200]);
});

test('daily income uses the requested local-day window for visits and paid menu orders', async () => {
  const db = fakeDb({total: 95000});
  const total = await incomeBetween(db.env, 100, 200);
  assert.equal(total, 95000);
  const {query, values} = db.inspect();
  assert.match(query, /status = 'paid'/);
  assert.match(query, /COALESCE\(paid_at, created_at\)/);
  assert.match(query, /COALESCE\(paid_at, created_at\) >= \?/);
  assert.match(query, /COALESCE\(paid_at, created_at\) < \?/);
  assert.match(query, /deleted_at IS NULL/);
  assert.deepEqual(values, [100, 200, 100, 200]);
});

test('income totals safely default missing aggregate values to zero', async () => {
  const db = fakeDb(null);
  const totals = await incomeTotals(db.env, {
    start: 100, end: 200, sevenDaysStart: 50, thirtyDaysStart: 10,
  });
  assert.deepEqual(totals, {today: 0, seven: 0, thirty: 0, all: 0});
});
