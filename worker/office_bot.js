import { dbFor, date, DAY, result, config, weekDay, calendarMonth, sqlDay } from './office_common.js';
import { openShopping } from './office_shopping.js';
import { inventory, menuVariants, stock } from './office_inventory.js';
import { finance } from './office_reports.js';

const catalogButton = (text, key) => ({ text, callback_data: 'stock:' + key });
const open = (text, tab = 'inventory') => ({ text, url: 'https://evils.space/admin#' + tab });
const keyboard = {
  inline_keyboard: [
    [catalogButton('Закупка', 'receive'), catalogButton('Остатки', 'counts')],
    [catalogButton('Списание', 'waste'), catalogButton('Что купить', 'plan')],
    [catalogButton('Бесплатный напиток', 'gift'), catalogButton('Мои записи', 'mine')],
    [open('Склад в админке')],
  ],
};
const money = (n) => Math.round(n).toLocaleString('ru-RU') + ' ₫';
async function attachment(env, api, photos) {
  const photo = [...photos]
    .reverse()
    .find((p) => p.file_size <= 330000 && Math.max(p.height, p.width) <= 1600);
  if (!photo) return '';
  const file = await api(env, 'getFile', { file_id: photo.file_id });
  const path = file.result?.file_path;
  if (!/^photos\/[a-zA-Z0-9_\/.-]+\.jpg$/.test(path || '')) return '';
  const resp = await fetch('https://api.telegram.org/file/bot' + env.TELEGRAM_BOT_TOKEN + '/' + path);
  if (!resp.ok) return '';
  const bytes = new Uint8Array(await resp.arrayBuffer());
  if (bytes.length > 330000 || bytes[0] !== 255 || bytes[1] !== 216) return '';
  let binary = '';
  for (let n = 0; n < bytes.length; n += 8192) binary += String.fromCharCode(...bytes.subarray(n, n + 8192));
  return 'data:image/jpeg;base64,' + btoa(binary);
}
async function shopping(d, when = d.today) {
  const open = await openShopping(d);
  if (open.length) return ['Список покупок', ...open.map((i) => '• ' + i.name + ' × ' + i.qty)].join('\n');
  // Keep existing automatic proposals available until staff adopt the shared list.
  if (await d.get('SELECT id FROM stock_shopping LIMIT 1')) return 'Список покупок пуст';
  const data = await stock(d, when);
  const approved = data.plan?.approved;
  const orders = approved
    ? data.plan.list
    : data.items.filter((i) => i.buy > 0).map((i) => ({ item: i.id, qty: i.buy }));
  const lines = orders.map((l) => ({ ...l, i: data.items.find((i) => i.id === l.item) })).filter((l) => l.i);
  const bySupplier = new Map();
  for (const l of lines) {
    const supplier = l.i.supplier || 'Прочее';
    if (!bySupplier.has(supplier)) bySupplier.set(supplier, []);
    bySupplier
      .get(supplier)
      .push('• ' + l.i.name + ' × ' + l.qty + (l.i.arrived ? '  (получено ' + l.i.arrived + ')' : ''));
  }
  return (
    (approved ? 'План утверждён' : 'Черновик · не утверждён') +
    ' · ' +
    date(data.when) +
    '\n' +
    ([...bySupplier].map(([k, v]) => k + '\n' + v.join('\n')).join('\n\n') || 'Нет позиций')
  );
}

export async function stockChat(env, admin, message, command, send, telegram) {
  const allowed = admin.office_roles.split(',').includes('stock');
  const chat = message.chat.id;
  if (!allowed || Number(chat) !== Number(admin.telegram_user_id)) return false;
  const d = dbFor(env, admin);
  const existing = await d.get('SELECT data FROM stock_drafts WHERE admin=? AND at>?', admin.id, d.at - 1800);
  const pending = result(existing?.data);
  const clear = () => d.s('DELETE FROM stock_drafts WHERE admin=?', admin.id).run();
  const draft = (obj) =>
    d.s('INSERT OR REPLACE INTO stock_drafts VALUES(?,?,?)', admin.id, JSON.stringify(obj), d.at).run();
  const say = async (msg, keys = keyboard) => {
    await send(env, chat, msg.slice(0, 3900), keys);
    return true;
  };
  if (command && command.name !== 'stock') {
    if (existing) await clear();
    return false;
  }
  if (!command && !existing) return false;
  try {
    if (command) {
      const action = command.args.trim() || 'menu';
      if (action.startsWith('confirm-')) {
        if (!pending.save || action !== 'confirm-' + pending.body.nonce)
          return say('Эта запись уже закрыта.');
        await inventory(d, pending.save, { ...pending.body, confirm: true });
        await clear();
        return say('Сохранено');
      }
      await clear();
      if (action === 'menu') return say('Склад · выберите действие');
      if (action === 'plan') return say(await shopping(d));
      if (action === 'mine') {
        const history = await d.rows(
          `SELECT action,entity,at FROM office_audit WHERE actor=? AND at>=? AND
          (action LIKE 'stock.%' OR action='gift.manual') ORDER BY id DESC LIMIT 40`,
          d.actor,
          d.at - 7 * DAY,
        );
        return say(
          history.map((r) => date(r.at) + ' · ' + r.action + ' · ' + r.entity).join('\n') || 'Нет записей',
        );
      }
      const items = await d.rows(
        'SELECT id,name,pack,unit,nightly FROM stock_items WHERE active=1 ORDER BY id',
      );
      const nonce = crypto.randomUUID();
      const index = items.map((i) => i.id + ' ' + i.name + ' (' + i.pack + ' ' + i.unit + ')').join('\n');
      if (action === 'counts') {
        const current = items.filter((i) => i.nightly);
        await draft({ action, nonce, items: current.map((i) => i.id) });
        return say(
          current.map((i, n) => n + 1 + '. ' + i.name).join('\n') +
            '\n\nОстатки по порядку через пробел. Для пропуска введите –. Например, 3 2 0,5 – 8 3 4 1 2 1.',
        );
      }
      if (action === 'gift') {
        const choices = (await menuVariants(d)).filter((v) => v.drink);
        await draft({ action, nonce, items: choices.map((v) => v.product) });
        return say(
          'Резервный ввод. Отправьте номер напитка. Если уже внесли в кассу, повторять не нужно.\n' +
            choices.map((v, i) => i + 1 + ' ' + v.label).join('\n'),
        );
      }
      if (action === 'waste' || action === 'receive') {
        await draft({ action, nonce });
        return say(
          (action === 'waste'
            ? 'Номер, количество упаковок, причина. Например, 1 0,5 пролито.'
            : 'По строке на товар. Номер, количество упаковок, сумма в VND. Например, 1 4 180000. Следом отправьте фото.') +
            '\n\n' +
            index,
        );
      }
      return say('Откройте действие заново');
    }
    const raw = String(message.text || '').trim();
    const words = raw.replaceAll(',', '.').split(/\s+/);
    let action = pending.action,
      body = { nonce: pending.nonce, bot: true };
    if (action === 'counts') {
      if (words.length !== pending.items.length)
        return say('Введите ' + pending.items.length + ' значений по порядку, пропуски обозначьте знаком –');
      body.lines = words
        .map((qty, n) => ({ item: pending.items[n], qty }))
        .filter((l) => !['-', '–', '—'].includes(l.qty));
    } else if (action === 'receive') {
      const lines = raw.split(/\n/).map((line) => {
        const [item, qty, ...amount] = line.trim().replace(',', '.').split(/\s+/);
        return { item, qty, amount: amount.join('') };
      });
      if (lines.some((l) => !(+l.item > 0 && +l.qty > 0 && +l.amount > 0)))
        return say('Пример строки · 1 4 180000');
      await draft({ ...pending, action: 'photo', lines });
      return say(
        'Строк · ' +
          lines.length +
          '  /  ' +
          money(lines.reduce((a, r) => a + Number(r.amount), 0)) +
          '\nОтправьте фото чека или укажите причину его отсутствия.',
      );
    } else if (action === 'photo') {
      action = 'receive';
      body = {
        ...body,
        lines: pending.lines,
        supplier: 'Telegram',
        note: raw || message.caption || '',
        image: message.photo ? await attachment(env, telegram, message.photo) : '',
      };
      if (message.photo && !body.image)
        return say('Не удалось принять фото. Повторите или загрузите в админке.');
    } else if (action === 'waste') {
      body = { ...body, item: words[0], qty: words[1], reason: words.slice(2).join(' ') };
    } else if (action === 'gift') {
      action = 'manual-gift';
      body.product = pending.items[Number(words[0]) - 1];
    } else return say('Выберите действие');
    const summary =
      action === 'counts'
        ? 'Остатки · ' + raw
        : action === 'receive'
          ? 'Закупка · ' + money(body.lines.reduce((a, r) => a + Number(r.amount), 0))
          : action === 'waste'
            ? 'Списание · ' + raw
            : 'Бесплатно · ' + body.product;
    if (action === 'receive' || action === 'counts' || action === 'manual-gift' || action === 'waste') {
      const preview = ['receive', 'counts'].includes(action)
        ? await inventory(d, action, { ...body, preview: true })
        : {};
      await draft({ save: action, body });
      return say([summary, ...(preview.warnings || []), 'Проверьте данные перед сохранением.'].join('\n'), {
        inline_keyboard: [
          [catalogButton('Сохранить', 'confirm-' + body.nonce), catalogButton('Отмена', 'menu')],
        ],
      });
    }
  } catch (e) {
    return say(e.status ? e.message : 'Проверьте запись в админке.');
  }
  return true;
}

// Persist the report first. Chat notifications are opt-in pointers to the
// password-protected report. No financial totals or contact data leave D1.
async function deliver(d, key, title, body, role, settings) {
  const job = await d
    .s('INSERT OR IGNORE INTO office_notices(at,title,body,job) VALUES(?,?,?,?)', d.at, title, body, key)
    .run();
  if (!settings.notifications || !d.env.TELEGRAM_BOT_TOKEN) return;
  const recipients = await d.rows(
    `SELECT l.telegram_chat_id chat,a.id FROM admin_telegram_links l JOIN admins a ON l.admin_id=a.id
   WHERE a.status='approved' AND a.must_change_password=0 AND l.notifications_enabled=1 AND l.telegram_chat_id=l.telegram_user_id
   AND instr(','||a.office_roles||',',?)>0`,
    ',' + role + ',',
  );
  for (const r of recipients) {
    const id = key + ':' + r.id;
    const res = await d
      .s(
        `INSERT INTO office_jobs VALUES(?,'sending',1,?) ON CONFLICT(job) DO UPDATE SET state='sending',at=excluded.at,tries=tries+1
      WHERE state='retry' AND tries<4 AND at+60*(1<<tries)<=excluded.at`,
        id,
        d.at,
      )
      .run();
    if (!res.meta.changes) continue;
    let state = 'uncertain';
    try {
      const text = role === 'reports' ? title + ' · откройте таблицы владельца.' : body.slice(0, 3800);
      const response = await fetch(
        'https://api.telegram.org/bot' + d.env.TELEGRAM_BOT_TOKEN + '/sendMessage',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: r.chat,
            text,
            reply_markup: {
              inline_keyboard: [
                [open('Открыть', role === 'reports' ? 'sheet' : role === 'buyer' ? 'inventory' : 'stock')],
              ],
            },
          }),
        },
      );
      state = response.ok ? 'sent' : 'retry';
    } catch {}
    await d.s('UPDATE office_jobs SET state=? WHERE job=?', state, id).run();
  }
}

export async function runOffice(env, clock) {
  const d = dbFor(env, { email: 'scheduler', office_roles: '', owner_until: Number.MAX_SAFE_INTEGER });
  if (clock) {
    d.at = clock;
    d.today = sqlDay(date(clock));
  }
  const t = d.today,
    k = date(t),
    weekday = weekDay(t),
    hhmm = new Date((d.at + 25200) * 1000).toISOString().slice(11, 16);
  const settings = await config(d);
  if (hhmm < '00:10') {
    await d.s('DELETE FROM desk_handoffs WHERE expires<?', d.at).run();
    await d.s('DELETE FROM stock_drafts WHERE at<?', d.at - 1800).run();
  }
  const task = async (name, after, fn) => {
    if (hhmm < after) return;
    const key = name + ':' + k;
    const existing = await d.get('SELECT title,body FROM office_notices WHERE job=?', key);
    if (existing) {
      if (
        settings.notifications &&
        (await d.get("SELECT 1 FROM office_jobs WHERE job LIKE ? AND state='retry' AND tries<4", key + ':%'))
      )
        await deliver(
          d,
          key,
          existing.title,
          existing.body,
          name === 'buy' ? 'buyer' : name === 'close' ? 'stock' : 'reports',
          settings,
        );
      return;
    }
    const r = await fn();
    if (r) await deliver(d, key, ...r, settings);
  };
  async function summary(title, start, end) {
    const f = await finance(d, start, end);
    const items = [
      date(start) + ' — ' + date(end - 1),
      'Получено ' + money(f.cash),
      'Закупки ' + money(f.purchases),
      'Бесплатно ' + f.free + ' · ' + money(f.freeCost),
      'Списано ' + money(f.spoil),
      'Постоянные ' + money(f.fixed),
      'По закупкам ' + money(f.purchaseResult),
      'Прибыль · оценка ' + (f.incomplete ? '—' : money(f.profit)),
      ...f.budgets
        .filter((b) => b.excess > 0)
        .map((b) => 'Превышен лимит · ' + b.label + ' +' + money(b.excess)),
      'Без чеков ' + f.missingReceipts,
      'Требуют проверки ' + (f.warnings.join(', ') || '—'),
    ];
    return [title, items.join('\n'), 'reports'];
  }
  if (weekday === 1)
    await task('weekly', settings.reportTime || '09:00', () => summary('Неделя', t - 7 * DAY, t));
  if (k.endsWith('-01'))
    await task('monthly', settings.reportTime || '09:00', () => summary('Месяц', calendarMonth(t - 1), t));
  if (weekday === 0 || weekday === 6) return;
  await task('buy', settings.morning || '08:00', async () => ['Что купить', await shopping(d), 'buyer']);
  await task('close', settings.reminder || '22:45', async () => {
    const row = await d.get(
      'SELECT count(*) n FROM stock_items i WHERE active=1 AND nightly=1 AND NOT EXISTS(SELECT 1 FROM stock_counts c WHERE c.day=? AND c.item=i.id AND void_at IS NULL)',
      t,
    );
    return row.n ? ['Остатки', 'Осталось пересчитать · ' + row.n, 'stock'] : null;
  });
  await task('daily', settings.evening || '23:00', async () => {
    const report = await summary('Итоги дня', t, t + DAY);
    const next = weekday === 5 ? t + 3 * DAY : t + DAY;
    report[1] += '\n\n' + (await shopping(d, next));
    return report;
  });
  if (hhmm >= '13:00' && hhmm < '23:00')
    await task('quiet', '13:00', async () => {
      const row = await d.get('SELECT max(at) t FROM office_sales WHERE at>=?', t);
      return !row.t || row.t < d.at - 10800
        ? ['Проверить кассу', 'Нет оплат за три часа. Проверьте кассу и подтверждения.', 'reports']
        : null;
    });
}
