import assert from 'node:assert/strict';
import test from 'node:test';

import {
  notifyAdminsCartOrder,
  syncTelegramMenuOrderPaid,
} from './menu_telegram_notifications.js';

test('cart notification is stored and website payment confirmation edits it to paid', async () => {
  const rows = [];
  const sent = [];
  const edited = [];
  const env = {
    TELEGRAM_BOT_TOKEN: 'test-token',
    evil_space: {
      prepare(sql) {
        return {
          async all() {
            if (sql.includes('FROM admin_telegram_links')) {
              return {results: [
                {telegram_chat_id: 'chat-1', language: 'ru'},
                {telegram_chat_id: 'chat-2', language: 'en'},
              ]};
            }
            if (sql.includes('FROM telegram_menu_order_messages')) {
              return {results: rows.filter(row => row.order_id === 7)};
            }
            throw new Error('Unexpected all query: ' + sql);
          },
          bind(...values) {
            return {
              async all() {
                if (sql.includes('FROM telegram_menu_order_messages')) {
                  return {results: rows.filter(row => row.order_id === 7)};
                }
                throw new Error('Unexpected bound all query: ' + sql);
              },
              async run() {
                if (sql.includes('INSERT OR IGNORE INTO telegram_menu_order_messages')) {
                  const [orderId, chatId, messageId, language, createdAt] = values;
                  if (!rows.some(row => row.order_id === orderId &&
                    row.telegram_chat_id === chatId && row.telegram_message_id === messageId)) {
                    rows.push({order_id: orderId, telegram_chat_id: chatId,
                      telegram_message_id: messageId, language, created_at: createdAt,
                      updated_at: null});
                  }
                } else if (sql.includes('UPDATE telegram_menu_order_messages')) {
                  const [updatedAt, orderId, chatId, messageId] = values;
                  const row = rows.find(row => row.order_id === orderId &&
                    row.telegram_chat_id === chatId && row.telegram_message_id === messageId);
                  if (row) row.updated_at = updatedAt;
                } else {
                  throw new Error('Unexpected run query: ' + sql);
                }
              },
            };
          },
        };
      },
    },
  };
  const telegramApi = async (_env, method, payload) => {
    if (method === 'sendMessage') {
      sent.push(payload);
      return {result: {message_id: sent.length + 100}};
    }
    if (method === 'editMessageText') {
      edited.push(payload);
      return {result: {message_id: payload.message_id}};
    }
    throw new Error('Unexpected Telegram method: ' + method);
  };

  const order = {
    id: 7, orderCode: 'ABC234', paymentMessage: 'EVIL ABC234',
    amountVnd: 60000, originalAmountVnd: 60000, promoDiscountVnd: 0,
    lines: [{quantity: 2, itemName: 'Cola', lineTotalVnd: 60000}],
    revision: 0, updated: false,
  };
  await notifyAdminsCartOrder(env, order, telegramApi);
  assert.equal(sent.length, 2);
  assert.equal(rows.length, 2);
  assert.ok(sent.every(message => message.reply_markup.inline_keyboard.length === 1));

  await syncTelegramMenuOrderPaid(env, {
    ...order,
    itemName: '2 × Cola',
    paidByEmail: 'staff@evils.space',
  }, null, telegramApi);

  assert.equal(edited.length, 2);
  assert.ok(edited.every(message => message.text.includes('PAYMENT CONFIRMED') ||
    message.text.includes('ОПЛАТА ПОДТВЕРЖДЕНА')));
  assert.ok(edited.every(message => message.reply_markup.inline_keyboard.length === 0));
  assert.ok(rows.every(row => row.updated_at != null));

  await syncTelegramMenuOrderPaid(env, {
    ...order, itemName: '2 × Cola', paidByEmail: 'staff@evils.space',
  }, null, telegramApi);
  assert.equal(edited.length, 2, 'already updated Telegram messages are not edited again');
});


test('legacy paid order without tracked Telegram messages sends one paid notice per admin', async () => {
  const rows = [];
  const sent = [];
  const env = {
    TELEGRAM_BOT_TOKEN: 'test-token',
    evil_space: {
      prepare(sql) {
        return {
          async all() {
            if (sql.includes('FROM admin_telegram_links')) {
              return {results: [
                {telegram_chat_id: 'chat-1', language: 'ru'},
                {telegram_chat_id: 'chat-2', language: 'en'},
              ]};
            }
            if (sql.includes('FROM telegram_menu_order_messages')) {
              return {results: rows.filter(row => row.order_id === 8)};
            }
            throw new Error('Unexpected all query: ' + sql);
          },
          bind(...values) {
            return {
              async all() {
                if (sql.includes('FROM telegram_menu_order_messages')) {
                  return {results: rows.filter(row => row.order_id === 8)};
                }
                throw new Error('Unexpected bound all query: ' + sql);
              },
              async run() {
                if (!sql.includes('INSERT OR IGNORE INTO telegram_menu_order_messages')) {
                  throw new Error('Unexpected run query: ' + sql);
                }
                const [orderId, chatId, messageId, language, createdAt, updatedAt] = values;
                rows.push({order_id: orderId, telegram_chat_id: chatId,
                  telegram_message_id: messageId, language, created_at: createdAt,
                  updated_at: updatedAt});
              },
            };
          },
        };
      },
    },
  };
  const telegramApi = async (_env, method, payload) => {
    assert.equal(method, 'sendMessage');
    sent.push(payload);
    return {result: {message_id: sent.length + 200}};
  };
  const order = {
    id: 8, orderCode: 'LEGACY8', itemName: 'Latte',
    amountVnd: 55000, paymentMessage: 'EVIL LEGACY8',
    paidByEmail: 'staff@evils.space',
  };

  await syncTelegramMenuOrderPaid(env, order, null, telegramApi);
  assert.equal(sent.length, 2);
  assert.ok(sent.every(message => message.text.includes('PAYMENT CONFIRMED') ||
    message.text.includes('ОПЛАТА ПОДТВЕРЖДЕНА')));
  assert.ok(sent.every(message => message.reply_markup == null));
  assert.equal(rows.length, 2);
  assert.ok(rows.every(row => row.updated_at != null));

  await syncTelegramMenuOrderPaid(env, order, null, telegramApi);
  assert.equal(sent.length, 2, 'legacy paid fallback is sent only once');
});
