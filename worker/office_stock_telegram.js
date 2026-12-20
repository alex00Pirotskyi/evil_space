import { check, str } from './office_common.js';
import { inventoryItems, missingItems } from './office_shopping.js';
import { telegramRequest } from './telegram_request.js';
import { stockLabel } from '../web/office_products.js';

const recipientsSql = `SELECT a.id,a.email,l.telegram_username handle,l.telegram_chat_id chat,
  l.linked_at,l.language,instr(','||a.office_roles||',',',stock,')>0 AS stock
  FROM admins a JOIN admin_telegram_links l ON l.admin_id=a.id
  WHERE a.status='approved' AND a.must_change_password=0
    AND l.telegram_chat_id=l.telegram_user_id AND l.telegram_chat_id>0
    AND l.notifications_enabled=1 AND l.purchase_notifications=1
    AND (instr(','||a.office_roles||',',',stock,')>0 OR instr(','||a.office_roles||',',',buyer,')>0)`;

// Bind a picker option to this sender and this exact private pairing. A newly
// linked account must never inherit a selection made for the previous chat.
async function recipientKey(sender, row) {
  const key = JSON.stringify([sender, row.id, row.email, row.handle, row.linked_at, row.chat]);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

function messages(items, language) {
  const title = language === 'ru' ? 'Нет в наличии' : language === 'vi' ? 'Hết hàng' : 'Out of stock';
  const heading = 'Evil Space · ' + title;
  const parts = [heading];
  for (const i of items) {
    const line = '\n• ' + stockLabel(i.name, language).replace(/\s+/g, ' ').trim();
    if (parts.at(-1).length + line.length > 3900) parts.push(heading);
    parts[parts.length - 1] += line;
  }
  return parts;
}

async function send(d, recipient, items) {
  const { chat, language, stock } = recipient;
  const open = language === 'ru' ? 'Открыть склад' : language === 'vi' ? 'Mở kho' : 'Open inventory';
  const parts = messages(items, language);
  let delivered = 0;
  try {
    for (const text of parts) {
      const reply = await telegramRequest(d.env, 'sendMessage', {
        chat_id: chat,
        text,
        link_preview_options: { is_disabled: true },
        ...(stock && delivered === parts.length - 1
          ? {
              reply_markup: {
                inline_keyboard: [[{ text: open, url: 'https://evils.space/admin#inventory' }]],
              },
            }
          : {}),
      });
      if (reply.result?.chat?.id !== chat || !reply.result.message_id) return 'uncertain';
      delivered++;
    }
    return 'sent';
  } catch (error) {
    // A timeout or partial delivery must not trigger a second automatic message.
    return error.rejected && !delivered ? 'failed' : 'uncertain';
  }
}

export async function stockTelegram(d, action, b) {
  d.need('stock');
  const configured = !!d.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!configured) return { state: 'unavailable', recipients: [] };
  const admins = await d.rows(recipientsSql + ' ORDER BY a.email COLLATE NOCASE,a.id');
  const nameFor = (r) => r.email.split('@')[0];
  const choices = await Promise.all(
    admins.map(async (r) => ({
      key: await recipientKey(d.admin, r),
      name: admins.some((a) => a.id !== r.id && nameFor(a) === nameFor(r))
        ? nameFor(r) + ' #' + r.id
        : nameFor(r),
      handle: r.handle,
      self: r.id === d.admin,
    })),
  );
  if (action === 'inventory-recipients') return { recipients: choices };

  check(
    Object.keys(b).every((k) => k === 'recipient' || k === 'nonce'),
    'Choose an admin',
  );
  const key = str(b.recipient, 64, true),
    nonce = str(b.nonce, 64, true);
  const target = admins[choices.findIndex((r) => r.key === key)];
  check(target, 'This Telegram connection has changed.', 409);
  const items = missingItems(await inventoryItems(d));
  if (!items.length) return { state: 'empty' };

  // Claim before contacting the bot. Replays, including two simultaneous taps,
  // can only read the job status. Scheduled notification settings stay intact.
  const job = `inventory-send:${d.admin}:${nonce}`;
  const claimed = await d.commit(
    [
      d.guard(
        `EXISTS(${recipientsSql} AND a.id=? AND l.telegram_chat_id=? AND l.linked_at=? AND l.telegram_username=? AND a.email=?)`,
        target.id,
        target.chat,
        target.linked_at,
        target.handle,
        target.email,
      ),
      d.s("INSERT INTO office_jobs(job,state,tries,at) VALUES(?,'sending',1,?)", job, d.at),
    ],
    'inventory.send',
    target.id,
    { key },
    nonce,
  );
  if (!claimed.length) {
    const prior = await d.get('SELECT state FROM office_jobs WHERE job=?', job);
    return { state: prior?.state || 'uncertain' };
  }
  const state = await send(d, target, items);
  await d.commit(
    [d.s('UPDATE office_jobs SET state=? WHERE job=?', state, job)],
    'inventory.delivery',
    target.id,
    { state, count: items.length },
  );
  return { state };
}
