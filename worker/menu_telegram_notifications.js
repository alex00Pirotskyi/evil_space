export async function notifyAdminsCartOrder(env, order, telegramApi = telegramRequest) {
  if (!env.TELEGRAM_BOT_TOKEN) return;

  const links = await env.evil_space
    .prepare(`
      SELECT atl.telegram_chat_id, atl.language
      FROM admin_telegram_links atl
      JOIN admins a ON a.id = atl.admin_id
      WHERE a.status = 'approved' AND a.must_change_password=0
        AND atl.telegram_chat_id=atl.telegram_user_id AND instr(','||a.office_roles||',',',desk,')>0
        AND atl.notifications_enabled = 1
        AND atl.purchase_notifications = 1
    `)
    .all();

  const createdAt = nowSeconds();
  await Promise.all(
    (links.results ?? []).map(async (link) => {
      const language = normalizeLanguage(link.language);
      const copy = cartOrderCopy(language, order);
      try {
        const sent = await telegramApi(env, 'sendMessage', {
          chat_id: link.telegram_chat_id,
          text: copy.text,
          parse_mode: 'HTML',
          reply_markup: {
            inline_keyboard: [[{
              text: copy.button,
              callback_data: `mp:${order.id}:${order.revision}`,
            }]],
          },
        });
        const messageId = Number(sent?.result?.message_id ?? 0);
        if (Number.isSafeInteger(messageId) && messageId > 0) {
          await env.evil_space
            .prepare(`
              INSERT OR IGNORE INTO telegram_menu_order_messages
                (order_id, telegram_chat_id, telegram_message_id, language, created_at)
              VALUES (?, ?, ?, ?, ?)
            `)
            .bind(
              Number(order.id),
              String(link.telegram_chat_id),
              messageId,
              language,
              createdAt,
            )
            .run();
        }
      } catch (error) {
        console.error('Telegram cart notification failed', safeError(error));
      }
    }),
  );
}

export async function notifyAdminsMenuOrder(env, order, telegramApi = telegramRequest) {
  if (!env.TELEGRAM_BOT_TOKEN) return;

  const links = await env.evil_space
    .prepare(`
      SELECT atl.telegram_chat_id, atl.language
      FROM admin_telegram_links atl
      JOIN admins a ON a.id = atl.admin_id
      WHERE a.status = 'approved' AND a.must_change_password=0
        AND atl.telegram_chat_id=atl.telegram_user_id AND instr(','||a.office_roles||',',',desk,')>0
        AND atl.notifications_enabled = 1
        AND atl.purchase_notifications = 1
    `)
    .all();

  const createdAt = nowSeconds();
  await Promise.all(
    (links.results ?? []).map(async (link) => {
      const language = normalizeLanguage(link.language);
      const copy = menuOrderCopy(language, order);
      try {
        const sent = await telegramApi(env, 'sendMessage', {
          chat_id: link.telegram_chat_id,
          text: copy.text,
          parse_mode: 'HTML',
          reply_markup: {
            inline_keyboard: [[{
              text: copy.button,
              callback_data: `mp:${order.id}`,
            }]],
          },
        });
        const messageId = Number(sent?.result?.message_id ?? 0);
        if (Number.isSafeInteger(messageId) && messageId > 0) {
          await env.evil_space
            .prepare(`
              INSERT OR IGNORE INTO telegram_menu_order_messages
                (order_id, telegram_chat_id, telegram_message_id, language, created_at)
              VALUES (?, ?, ?, ?, ?)
            `)
            .bind(
              Number(order.id),
              String(link.telegram_chat_id),
              messageId,
              language,
              createdAt,
            )
            .run();
        }
      } catch (error) {
        console.error('Telegram menu order notification failed', safeError(error));
      }
    }),
  );
}

export async function syncTelegramMenuOrderPaid(
  env,
  order,
  currentMessage = null,
  telegramApi = telegramRequest,
) {
  if (!env.TELEGRAM_BOT_TOKEN) return;

  let storedMessages = [];
  try {
    const result = await env.evil_space
      .prepare(`
        SELECT telegram_chat_id, telegram_message_id, language, updated_at
        FROM telegram_menu_order_messages
        WHERE order_id = ?
      `)
      .bind(Number(order.id))
      .all();
    storedMessages = result.results ?? [];
  } catch (error) {
    console.error('Could not load Telegram order messages', safeError(error));
  }

  const messages = new Map();
  for (const row of storedMessages) {
    if (row.updated_at != null) continue;
    const chatId = String(row.telegram_chat_id);
    const messageId = Number(row.telegram_message_id);
    if (!chatId || !Number.isSafeInteger(messageId) || messageId <= 0) continue;
    messages.set(`${chatId}:${messageId}`, {
      chatId,
      messageId,
      language: normalizeLanguage(row.language),
      stored: true,
    });
  }

  if (currentMessage) {
    const chatId = String(currentMessage.chatId ?? '');
    const messageId = Number(currentMessage.messageId ?? 0);
    const key = `${chatId}:${messageId}`;
    const existing = storedMessages.find((row) =>
      String(row.telegram_chat_id) === chatId &&
      Number(row.telegram_message_id) === messageId
    );
    if (
      chatId &&
      Number.isSafeInteger(messageId) &&
      messageId > 0 &&
      (existing == null || existing.updated_at == null)
    ) {
      messages.set(key, {
        chatId,
        messageId,
        language: normalizeLanguage(existing?.language ?? currentMessage.language),
        stored: existing != null,
      });
    }
  }

  if (messages.size === 0 && storedMessages.length === 0) {
    const links = await env.evil_space
      .prepare(`
        SELECT atl.telegram_chat_id, atl.language
        FROM admin_telegram_links atl
        JOIN admins a ON a.id = atl.admin_id
        WHERE a.status = 'approved' AND a.must_change_password=0
        AND atl.telegram_chat_id=atl.telegram_user_id AND instr(','||a.office_roles||',',',desk,')>0
          AND atl.notifications_enabled = 1
          AND atl.purchase_notifications = 1
      `)
      .all();

    await Promise.all(
      (links.results ?? []).map(async (link) => {
        const language = normalizeLanguage(link.language);
        try {
          const sent = await telegramApi(env, 'sendMessage', {
            chat_id: link.telegram_chat_id,
            text: paidOrderCopy(language, order),
            parse_mode: 'HTML',
          });
          const messageId = Number(sent?.result?.message_id ?? 0);
          if (Number.isSafeInteger(messageId) && messageId > 0) {
            const now = nowSeconds();
            await env.evil_space
              .prepare(`
                INSERT OR IGNORE INTO telegram_menu_order_messages
                  (order_id, telegram_chat_id, telegram_message_id, language, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
              `)
              .bind(
                Number(order.id),
                String(link.telegram_chat_id),
                messageId,
                language,
                now,
                now,
              )
              .run();
          }
        } catch (error) {
          console.error('Telegram paid-order fallback notification failed', safeError(error));
        }
      }),
    );
    return;
  }

  await Promise.all(
    [...messages.values()].map(async (message) => {
      try {
        await telegramApi(env, 'editMessageText', {
          chat_id: message.chatId,
          message_id: message.messageId,
          text: paidOrderCopy(message.language, order),
          parse_mode: 'HTML',
          reply_markup: { inline_keyboard: [] },
        });
        if (message.stored) {
          await env.evil_space
            .prepare(`
              UPDATE telegram_menu_order_messages
              SET updated_at = ?
              WHERE order_id = ? AND telegram_chat_id = ? AND telegram_message_id = ?
            `)
            .bind(
              nowSeconds(),
              Number(order.id),
              message.chatId,
              message.messageId,
            )
            .run();
        }
      } catch (error) {
        console.error('Telegram menu payment status update failed', safeError(error));
      }
    }),
  );
}

function cartOrderCopy(language, order) {
  const lines = order.lines
    .map((line) => `${line.quantity} × ${escapeHtml(line.itemName)} — ${formatVnd(line.lineTotalVnd)}`)
    .join('\n');
  const code = escapeHtml(order.orderCode);
  const reference = escapeHtml(order.paymentMessage);
  const total = formatVnd(order.amountVnd);
  const promo = order.promoDiscountVnd > 0
    ? `\n${escapeHtml(order.promoName ?? 'Promo')}: -${formatVnd(order.promoDiscountVnd)}\nOriginal: ${formatVnd(order.originalAmountVnd)}`
    : '';
  if (language === 'ru') {
    return {
      text: `🛒 <b>${order.updated ? 'ЗАКАЗ ОБНОВЛЁН' : 'НОВЫЙ ЗАКАЗ'}</b>\n\nЗаказ: <b>${code}</b>\n${lines}${promo}\n\n<b>ИТОГО: ${total}</b>\nПеревод: <code>${reference}</code>\n\nПроверьте оплату в банке.`,
      button: '✅ ЗАКАЗ ОПЛАЧЕН',
    };
  }
  if (language === 'vi') {
    return {
      text: `🛒 <b>${order.updated ? 'ĐƠN HÀNG ĐÃ CẬP NHẬT' : 'ĐƠN HÀNG MỚI'}</b>\n\nĐơn: <b>${code}</b>\n${lines}${promo}\n\n<b>TỔNG: ${total}</b>\nNội dung CK: <code>${reference}</code>\n\nHãy kiểm tra thanh toán trong ngân hàng.`,
      button: '✅ ĐÃ THANH TOÁN',
    };
  }
  return {
    text: `🛒 <b>${order.updated ? 'ORDER UPDATED' : 'NEW ORDER'}</b>\n\nOrder: <b>${code}</b>\n${lines}${promo}\n\n<b>TOTAL: ${total}</b>\nTransfer reference: <code>${reference}</code>\n\nCheck the bank payment, then confirm below.`,
    button: '✅ ORDER PAID',
  };
}

function menuOrderCopy(language, order) {
  const amount = formatVnd(order.amountVnd);
  const safeItem = escapeHtml(order.itemName);
  const safeCode = escapeHtml(order.orderCode);
  const safeMessage = escapeHtml(order.paymentMessage);
  if (language === 'ru') {
    return {
      text: `🥤 <b>НОВЫЙ ЗАКАЗ МЕНЮ</b>\n\nЗаказ: <b>${safeCode}</b>\n${safeItem}\n${amount}\n\nПеревод: <code>${safeMessage}</code>\n\nПроверьте оплату в банке.`,
      button: '✅ ТОВАР ОПЛАЧЕН',
    };
  }
  if (language === 'vi') {
    return {
      text: `🥤 <b>ĐƠN MENU MỚI</b>\n\nĐơn: <b>${safeCode}</b>\n${safeItem}\n${amount}\n\nNội dung CK: <code>${safeMessage}</code>\n\nHãy kiểm tra thanh toán trong ngân hàng.`,
      button: '✅ ĐÃ THANH TOÁN',
    };
  }
  return {
    text: `🥤 <b>NEW MENU ORDER</b>\n\nOrder: <b>${safeCode}</b>\n${safeItem}\n${amount}\n\nTransfer reference: <code>${safeMessage}</code>\n\nCheck the bank payment, then confirm below.`,
    button: '✅ ITEM PAID',
  };
}

function paidOrderCopy(language, order) {
  const code = escapeHtml(order.orderCode);
  const item = escapeHtml(order.itemName);
  const amount = formatVnd(order.amountVnd);
  const reference = escapeHtml(order.paymentMessage);
  const confirmedBy = escapeHtml(order.paidByEmail ?? 'admin');

  if (language === 'ru') {
    return `✅ <b>ОПЛАТА ПОДТВЕРЖДЕНА</b>\n\nЗаказ: <b>${code}</b>\n${item}\n<b>${amount}</b>\n\nПеревод: <code>${reference}</code>\nПодтвердил: ${confirmedBy}`;
  }
  if (language === 'vi') {
    return `✅ <b>ĐÃ XÁC NHẬN THANH TOÁN</b>\n\nĐơn: <b>${code}</b>\n${item}\n<b>${amount}</b>\n\nNội dung CK: <code>${reference}</code>\nNgười xác nhận: ${confirmedBy}`;
  }
  return `✅ <b>PAYMENT CONFIRMED</b>\n\nOrder: <b>${code}</b>\n${item}\n<b>${amount}</b>\n\nTransfer reference: <code>${reference}</code>\nConfirmed by: ${confirmedBy}`;
}

async function telegramRequest(env, method, payload) {
  const response = await fetch(
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    },
  );
  const data = await response.json().catch(() => null);
  if (!response.ok || data?.ok !== true) {
    throw new Error(`Telegram ${method} failed (${response.status}).`);
  }
  return data;
}

function normalizeLanguage(value) {
  const language = String(value ?? '').toLowerCase();
  return language === 'ru' || language === 'vi' ? language : 'en';
}

function formatVnd(value) {
  return `${Number(value).toLocaleString('en-US')} VND`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

function safeError(error) {
  return error instanceof Error ? error.message : String(error);
}
