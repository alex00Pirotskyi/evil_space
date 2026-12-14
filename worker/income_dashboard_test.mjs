import assert from 'node:assert/strict';
import test from 'node:test';

import {
  deleteIncomeTransaction,
  getIncomeReport,
  updateIncomeTransactionPaymentMethod,
} from './income_dashboard.js';

test('income report returns a selected Nha Trang date, payment totals, item details and a complete trend', async () => {
  const calls = [];
  const env = {
    evil_space: {
      prepare(sql) {
        calls.push(sql);
        return {
          bind() {
            return {
              async first() {
                return {
                  transaction_count: 2,
                  total: 90000,
                  cash: 30000,
                  qr: 60000,
                  unknown: 0,
                };
              },
              async all() {
                if (sql.includes('SELECT *')) {
                  return {results: [
                    {
                      transaction_type: 'menu_order',
                      id: 7,
                      title: '2 × Latte',
                      category: 'menu',
                      amount_vnd: 60000,
                      occurred_at: 1797250000,
                      payment_method: 'qr',
                      employee_email: 'staff@example.com',
                      payment_reference: 'EVIL ABC234',
                      order_code: 'ABC234',
                      customer_name: 'Test Customer',
                      promo_discount_vnd: 0,
                      items_json: JSON.stringify([{
                        item_name: 'Latte', quantity: 2, unit_price_vnd: 30000,
                        line_total_vnd: 60000, selection_summary: 'Large',
                      }]),
                    },
                    {
                      transaction_type: 'visit',
                      id: 8,
                      title: 'Day pass',
                      category: 'day',
                      amount_vnd: 30000,
                      occurred_at: 1797240000,
                      payment_method: 'cash',
                      employee_email: 'owner@example.com',
                      payment_reference: null,
                      order_code: null,
                      customer_name: 'Walk-in',
                      promo_discount_vnd: 0,
                      items_json: '[]',
                    },
                  ]};
                }
                return {results: []};
              },
              async run() {
                return {meta: {changes: 1}};
              },
            };
          },
        };
      },
    },
  };

  const report = await getIncomeReport(env, '2026-12-14', 7);
  assert.equal(report.status, 'ok');
  assert.equal(report.date, '2026-12-14');
  assert.equal(report.days, 7);
  assert.equal(report.total, 90000);
  assert.equal(report.transaction_count, 2);
  assert.equal(report.cash, 30000);
  assert.equal(report.qr, 60000);
  assert.equal(report.transactions.length, 2);
  assert.equal(report.transactions[0].items[0].selection_summary, 'Large');
  assert.equal(report.transactions[0].payment_reference, 'EVIL ABC234');
  assert.equal(report.trend.length, 7);
  assert.ok(calls.every((sql) => sql.includes('deleted_at IS NULL')));
});

test('invalid date keys are rejected before querying D1', async () => {
  let queried = false;
  const env = {evil_space: {prepare() { queried = true; throw new Error('should not query'); }}};
  const report = await getIncomeReport(env, '2026-02-31', 7);
  assert.deepEqual(report, {status: 'invalid_date'});
  assert.equal(queried, false);
});

test('payment method updates are audited and reject invalid transaction types', async () => {
  const statements = [];
  const env = {
    evil_space: {
      prepare(sql) {
        statements.push(sql);
        return {
          bind() {
            return {
              async first() {
                return {id: 12, name: 'Guest', amount: 200000, payment_method: 'unknown', deleted_at: null};
              },
              async run() { return {meta: {changes: 1}}; },
            };
          },
        };
      },
    },
  };
  const updated = await updateIncomeTransactionPaymentMethod(env, {
    transactionType: 'visit', id: 12, paymentMethod: 'cash', actorEmail: 'owner@example.com',
  });
  assert.deepEqual(updated, {status: 'updated'});
  assert.ok(statements.some((sql) => sql.includes('UPDATE visits')));
  assert.ok(statements.some((sql) => sql.includes('income_transaction_audit')));
  const invalid = await updateIncomeTransactionPaymentMethod(env, {
    transactionType: 'admins', id: 12, paymentMethod: 'cash', actorEmail: 'owner@example.com',
  });
  assert.deepEqual(invalid, {status: 'invalid'});
});

test('individual deletion soft-deletes the record and writes an audit entry', async () => {
  const statements = [];
  const env = {
    evil_space: {
      prepare(sql) {
        statements.push(sql);
        return {
          bind() {
            return {
              async first() {
                return {
                  id: 13, name: 'Guest', kind: 'day', amount: 200000,
                  created_at: 100, payment_method: 'cash', deleted_at: null,
                };
              },
              async all() { return {results: []}; },
              async run() { return {meta: {changes: 1}}; },
            };
          },
        };
      },
    },
  };
  const deleted = await deleteIncomeTransaction(env, {
    transactionType: 'visit', id: 13, actorEmail: 'owner@example.com',
  });
  assert.deepEqual(deleted, {status: 'deleted'});
  assert.ok(statements.some((sql) => sql.includes('UPDATE visits') && sql.includes('deleted_at')));
  assert.ok(statements.some((sql) => sql.includes('income_transaction_audit')));
});
