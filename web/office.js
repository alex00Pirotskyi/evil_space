'use strict';
import { mountManager } from './office_manager.js';
import { inventoryPage } from './office_inventory.js';
const app = document.querySelector('#app');
let ru = localStorage.getItem('evil_office_lang') !== 'en',
  me,
  view,
  rev = 0,
  lockTimer,
  toastTimer,
  seq = 0,
  activeTab = '',
  q = '',
  filter = 'all',
  offset = 0,
  focusId = null,
  from = '',
  to = '',
  stockDate = '';
const actions = new Map();
const tr = (a, b) => (ru ? a : b);
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x],
  );
const vn = (n) => (n == null ? '—' : Math.round(n).toLocaleString('ru-RU').replaceAll('\u00a0', ' '));
const cash = (n) => (n == null ? '—' : vn(n) + ' ₫');
const day = 86400;
const iso = (t) => new Date((t + 25200) * 1000).toISOString().slice(0, 10);
const dt = (t) => (!t ? '—' : iso(t).slice(2).split('-').reverse().join('.'));
const time = (t) => (!t ? '—' : dt(t) + ' · ' + new Date((t + 25200) * 1000).toISOString().slice(11, 16));
const count = (n) => (n == null ? '—' : Number(n.toFixed(2)));
const fmt = (t) => (t === true ? '✓' : t === false ? '—' : esc(t));
const list = (arr, fn, empty = tr('Нет записей', 'No entries')) =>
  arr.length ? arr.map(fn).join('') : `<div class="no">${esc(empty)}</div>`;
const top = (title, extra = '') =>
  `<div class="head"><h1>${esc(title)}</h1><div class="actions">${extra}</div></div>`;
const sub = (t) => `<h3>${esc(t)}</h3>`;
const hint = (t) => `<p class="hint">${esc(t)}</p>`;
const row = (a, b = '') => `<div class="row"><div>${a}</div><div class="right">${b}</div></div>`;
const info = (a, b = '') => `<strong>${esc(a)}</strong><small>${esc(b)}</small>`;
const stats = (values) =>
  `<div class="stats">${values.map(([label, v]) => `<div class="stat"><small>${esc(label)}</small><strong>${esc(v)}</strong></div>`).join('')}</div>`;
const block = (title, body, open = false) =>
  `<details ${open ? 'open' : ''}><summary>${esc(title)}</summary>${body}</details>`;
const logo = '<a class="logo" href="/"><img src="/office-logo.svg" alt="Evil Coworking"></a>';
const href = (url, label, cls = 'btn') => `<a class="${cls}" href="${esc(url)}">${esc(label)}</a>`;
function bind(fn) {
  const key = String(++seq);
  actions.set(key, fn);
  return key;
}
const button = (label, fn, cls = '', extra = '') =>
  `<button type="button" data-action="${bind(fn)}" class="${cls}" ${extra}>${esc(label)}</button>`;
const link = (label, fn) => button(label, fn, 'plain');
const tabs = (labels, current, fn) =>
  `<div class="tabs">${Object.entries(labels)
    .map(([k, t]) => button(t, () => fn(k), k === current ? 'on' : ''))
    .join('')}</div>`;
const field = (k, label, value = '', type = 'text', attrs = '') =>
  `<label>${esc(label)}<input type="${type}" name="${k}" value="${esc(value)}" ${attrs}></label>`;
const num = (k, l, v = '', min = 0, step = 1) =>
  field(k, l, v, 'number', `min="${min}" step="${step}" inputmode="decimal"`);
const check = (k, l, v) =>
  `<label class="check"><input type="checkbox" name="${k}" ${v ? 'checked' : ''}>${esc(l)}</label>`;
const select = (k, l, items, val) =>
  `<label>${esc(l)}<select name="${k}">${items.map(([v, text]) => `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
const group = (s) => `<div class="fields">${s}</div>`;
const form = (fields, fn, submit = tr('Сохранить', 'Save'), more = '') =>
  `<form class="stack" data-handler="${bind(fn)}" data-nonce="${crypto.randomUUID()}">${fields}<div class="actions"><button class="primary" type="submit">${esc(submit)}</button>${more}</div></form>`;
const table = (headers, rows) =>
  `<div class="grid"><table class="table"><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
function toast(msg) {
  const el = document.querySelector('#notice');
  el.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.textContent = ''), 5000);
}
async function api(action, body = {}, raw = false) {
  const res = await fetch('/api/admin/' + (raw ? '' : 'office/') + action, {
    method: body === null ? 'GET' : 'POST',
    cache: 'no-store',
    credentials: 'same-origin',
    ...(body === null ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const data = await res.json();
  if (res.status === 401 && me) {
    me = null;
    auth();
  }
  if (res.status === 403 && me?.owner && action !== 'unlock') {
    me.owner = false;
    go('sheet');
  }
  if (!res.ok || !data.ok)
    throw Object.assign(Error(data.error || String(res.status)), { status: res.status });
  return data;
}
const legacy = (action, b) => api(action, b, true);
async function run(fn, el) {
  if (!fn || el?.disabled) return;
  if (el) el.disabled = true;
  try {
    await fn();
  } catch (e) {
    toast(e.message);
  } finally {
    if (el) el.disabled = false;
  }
}
app.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (el) run(actions.get(el.dataset.action), el);
});
app.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const el = ev.target;
  const v = Object.fromEntries(new FormData(el));
  v.nonce = el.dataset.nonce;
  run(() => actions.get(el.dataset.handler)(v, el), ev.submitter || el.querySelector('[type=submit]'));
});
const lang = () =>
  link(ru ? 'EN' : 'RU', () => {
    ru = !ru;
    localStorage.setItem('evil_office_lang', ru ? 'ru' : 'en');
    document.documentElement.lang = ru ? 'ru' : 'en';
    return start();
  });
const sessionEvents = 'BroadcastChannel' in window ? new BroadcastChannel('evil-office-session') : null;
if (sessionEvents)
  sessionEvents.onmessage = ({ data }) => {
    if (data === 'logout' || data === 'locked') {
      clearTimeout(lockTimer);
      rev++;
      actions.clear();
      app.replaceChildren();
      if (data === 'logout') {
        me = null;
        auth();
      } else if (me) {
        me.owner = false;
        go('sheet');
      }
    }
  };
const logout = async () => {
  await legacy('logout', {});
  sessionEvents?.postMessage('logout');
  location.replace('/admin');
};
function auth(change = false) {
  actions.clear();
  rev++;
  clearTimeout(lockTimer);
  app.innerHTML = `<div class="sign">${logo}<div class="bar"><span class="eyebrow">EVIL.SPACE  /  ADMIN</span>${lang()}</div>${top(change ? tr('Новый пароль', 'New password') : tr('Вход', 'Sign in'))}
  ${form(
    (change ? '' : field('login', tr('Логин', 'Login'), '', 'text', 'autocomplete="username" required')) +
      field(
        'password',
        tr('Пароль', 'Password'),
        '',
        'password',
        `autocomplete="${change ? 'new' : 'current'}-password" required`,
      ),
    async (v) => {
      const r = await legacy(change ? 'password/change' : 'login', v);
      if (r.mustChangePassword) return auth(true);
      await start();
    },
    change ? tr('Сохранить', 'Save') : tr('Войти   →', 'Sign in   →'),
  )}<br>${href('/admin?classic=1', tr('Регистрация', 'Registration'), 'plain')}</div>`;
}
const deskAccess = () => me.owner || me.roles.includes('desk');
const stockAccess = () => me.owner || me.roles.includes('stock');
function navItems() {
  return {
    manager: tr('Чат', 'Chat'),
    ...(deskAccess() ? { today: tr('Сегодня', 'Today') } : {}),
    ...(stockAccess() ? { inventory: tr('Склад', 'Inventory') } : {}),
    ...(deskAccess()
      ? {
          clients: tr('Клиенты', 'Clients'),
          passes: tr('Абонементы', 'Passes'),
        }
      : {}),
    more: tr('Ещё', 'More'),
  };
}
function shell() {
  const items = navItems();
  const active = Object.hasOwn(items, view) ? view : 'more';
  return `<div class="frame"><aside>${logo}<nav>${Object.entries(items)
    .map(([k, label]) =>
      button(label, () => go(k), k === active ? 'on' : '', k === active ? 'aria-current="page"' : ''),
    )
    .join('')}</nav>
  <div class="account"><small>${esc(me.email)}</small>${link(tr('Выйти', 'Sign out'), logout)}</div></aside>
  <main><header><span class="eyebrow">Nha Trang &nbsp; / &nbsp; ${dt(me.today)}</span><div class="actions">${lang()}${me.owner ? link(tr('Закрыть доступ', 'Lock'), lock) : ''}</div></header>
  <section id="pane" aria-live="polite"></section></main></div>`;
}
async function lock() {
  if (!me) return;
  rev++;
  actions.clear();
  sessionEvents?.postMessage('locked');
  me.owner = false;
  app.innerHTML = '';
  clearTimeout(lockTimer);
  try {
    await api('lock');
  } finally {
    await go('sheet');
  }
}
async function start() {
  const login = await legacy('session', null);
  if (!login.authenticated || login.mustChangePassword) return auth(login.mustChangePassword);
  me = await api('session');
  clearTimeout(lockTimer);
  if (me.owner) {
    me.lockAt = Date.now() + Math.max(0, me.until - me.now) * 1000;
    lockTimer = setTimeout(() => run(lock), me.lockAt - Date.now());
  }
  from ||= iso(me.today);
  to ||= iso(me.today);
  stockDate ||= from;
  await render();
}
const currentTab = (k, defaultTab) => (activeTab.startsWith(k + '/') ? activeTab.split('/')[1] : defaultTab);
function go(k, tab = '') {
  activeTab = tab ? k + '/' + tab : '';
  if (k === 'clients') {
    focusId = null;
    offset = 0;
  }
  if (location.hash === '#' + k) return render();
  location.hash = k;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && me?.owner && Date.now() >= me.lockAt) run(lock);
});
window.onhashchange = () => {
  if (me) render();
};
window.addEventListener('pageshow', (ev) => {
  if (ev.persisted) location.reload();
});
function show(s) {
  document.querySelector('#pane').innerHTML = s;
}
async function render() {
  const version = ++rev;
  actions.clear();
  const tabs = navItems(),
    requested = location.hash.slice(1);
  const advanced =
    requested === 'reports' || requested === 'sheet' ||
    (requested === 'till' && deskAccess()) ||
    (requested === 'stock' && stockAccess());
  view =
    Object.hasOwn(tabs, requested) || advanced
      ? requested
      : 'manager';
  app.innerHTML = shell();
  show(hint(tr('Загрузка…', 'Loading…')));
  try {
    if (view === 'manager') {
      const state = await api('manager');
      if (version === rev) mountManager(document.querySelector('#pane'), state,
        { me, tr, esc, api, jpeg, go, cash, toast, time, report:(a,b)=>{from=a;to=b;go('reports');}, active: () => version === rev });
      return;
    }
    const html = await { reports, today, inventory, clients, passes, till, stock, sheet, more }[view]();
    if (version === rev) {
      show((advanced ? link(tr('← Ещё', '← More'), () => go('more')) : '') + html);
      window.scrollTo(0, 0);
    }
  } catch (e) {
    if (version === rev) show(hint(e.message) + button(tr('Повторить', 'Retry'), render));
  }
}
function back() {
  return link(tr('←  Назад', '←  Back'), render);
}
function panel(title, content) {
  rev++;
  show(`<div class="flow">${back()}${top(title)}${content}</div>`);
  window.scrollTo(0, 0);
}
function confirmAction(title, details, fn) {
  panel(title, hint(details) + button(tr('Подтвердить', 'Confirm'), fn, 'primary'));
}
async function save(action, v, callback = render) {
  const result = await api(action, v);
  if (result.warnings?.length) {
    confirmAction(tr('Проверить запись', 'Review entry'), result.warnings.join(' · '), () =>
      save(action, { ...v, confirm: true }, callback),
    );
    return;
  }
  toast(result.state === 'pending' ? tr('На согласовании', 'Pending approval') : tr('Сохранено', 'Saved'));
  await callback(result);
}
function unlock() {
  return `<div class="flow">${top(tr('Доступ владельца', 'Owner access'))}${hint(tr('Введите суперпароль. Доступ откроется на 15 минут.', 'Enter the super password for 15 minutes of access.'))}
  <div class="rule">${form(
    field('password', tr('Суперпароль', 'Super password'), '', 'password', 'autocomplete="off" required'),
    async (v, el) => {
      el.reset();
      await api('unlock', { password: v.password });
      await start();
    },
    tr('Открыть   →', 'Unlock   →'),
  )}</div></div>`;
}
function csv(name, rows) {
  if (!rows.length) return toast(tr('Нет строк', 'No rows'));
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const quote = (v) => {
    let t = typeof v === 'object' && v ? JSON.stringify(v) : String(v ?? '');
    if (typeof v === 'string' && /^\s*[=+\-@]/.test(t)) t = "'" + t;
    return '"' + t.replaceAll('"', '""') + '"';
  };
  const text = [columns, ...rows.map((r) => columns.map((k) => r[k]))]
    .map((r) => r.map(quote).join(','))
    .join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }));
  a.download = 'evil-' + name + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
const openGuest = (id) => {
  focusId = id;
  if (view === 'clients') return render();
  q = '';
  filter = 'all';
  offset = 0;
  activeTab = '';
  location.hash = 'clients';
};
const customerButton = (id, label) => (id ? link(label, () => openGuest(id)) : esc(label));
function upcoming(t) {
  return list(
    t.bookings.filter((b) => !t.arrivals.some((a) => a.client === b.client && b.service_day === t.today)),
    (b) =>
      row(
        customerButton(b.client, b.name || b.contact_value) + hint(b.contact_value),
        esc(dt(b.service_day)) +
          ' ' +
          link(tr('Отменить', 'Cancel'), () =>
            confirmAction(tr('Отменить бронь', 'Cancel booking'), b.name || b.contact_value, async () => {
              await legacy('booking/cancel', { id: b.id });
              await render();
            }),
          ),
      ),
  );
}
const paid = (p, method) =>
  confirmAction(cash(p.amount_vnd) + ' · ' + method.toUpperCase(), p.item_name, async () => {
    await legacy('menu/order/paid', { id: p.id, method, revision: p.checkout_revision });
    await render();
  });
function pending(t) {
  return list(t.pending, (p) =>
    row(
      info(p.item_name, p.order_code + ' · ' + cash(p.amount_vnd)),
      group(button('QR', () => paid(p, 'qr')) + button(tr('Наличные', 'Cash'), () => paid(p, 'cash'))),
    ),
  );
}
async function today() {
  const t = await api('today');
  return (
    top(
      tr('Сегодня', 'Today'),
      href('/menu', tr('Меню', 'Menu')) + button(tr('+ Клиент', '+ Client'), () => clientForm(), 'primary'),
    ) +
    stats([
      [tr('Места заняты', 'Desks held'), t.space.occupied + ' / ' + t.space.total],
      [tr('Пришли', 'Checked in'), t.arrivals.length],
      [tr('Ждут оплаты', 'Pending bills'), t.pending.length],
    ]) +
    '<div class="guest-search">' +
    form(
      field(
        'query',
        tr('Найти гостя', 'Find a guest'),
        '',
        'search',
        `placeholder="${tr('Имя, телефон или @ник', 'Name, phone or @handle')}"`,
      ),
      (v) => {
        q = v.query;
        filter = 'all';
        go('clients');
      },
      tr('Найти', 'Search'),
    ) +
    '</div>' +
    (t.pending.length ? sub(tr('Ждут оплаты', 'Pending payments')) + pending(t) : '') +
    `<div class="split"><div>${sub(tr('Брони', 'Reservations'))}${upcoming(t)}</div><div class="detail">${sub(tr('В пространстве', 'Checked in'))}${list(t.arrivals, (a) => row(customerButton(a.client, a.name || 'Guest'), time(a.at).slice(-5)))}</div></div>`
  );
}
async function till() {
  const t = await api('today');
  return (
    top(tr('Касса', 'Till'), href('/menu', tr('Открыть меню', 'Open menu'), 'btn primary')) +
    sub(tr('Открытые заказы', 'Open orders')) +
    pending(t) +
    (me.owner ? button(tr('История платежей', 'Payment history'), () => go('sheet', 'sales')) : '')
  );
}

function clientForm(p = {}) {
  panel(
    p.id ? tr('Изменить профиль', 'Edit profile') : tr('Добавить клиента', 'Add client'),
    form(
      field('name', tr('Имя', 'Name'), p.name, 'text', 'maxlength="100"') +
        group(
          field('phone', tr('Телефон', 'Phone'), p.phone, 'tel') + field('telegram', 'Telegram', p.telegram),
        ) +
        block(
          tr('Ещё контакты и заметки', 'Other contacts and notes'),
          field('email', 'Email', p.email) +
            field('contactOther', tr('Другой контакт', 'Other contact'), p.contact_other) +
            field('notes', tr('Заметки', 'Notes'), p.notes) +
            field('referral', tr('Откуда узнали', 'Referral'), p.referral) +
            field('feedback', tr('Отзыв', 'Feedback'), p.feedback),
        ),
      async (v) => {
        if (!p.id && !v.checked) {
          for (const value of [v.phone, v.telegram].filter(Boolean)) {
            const match = await api('clients', { q: value });
            if (match.rows.length) {
              return panel(
                tr('Похожий клиент', 'Possible match'),
                list(match.rows, (r) => row(customerButton(r.id, r.name), esc(r.phone || r.telegram))) +
                  button(tr('Это другой человек', 'Keep separate'), () =>
                    save('client-save', v, (r) => openGuest(r.id)),
                  ),
              );
            }
          }
        }
        await save('client-save', { ...v, id: p.id, revision: p.office_revision }, (r) => openGuest(r.id));
      },
    ),
  );
}
function devicePanel(ds) {
  return block(
    tr('Устройства', 'Devices') + ' · ' + ds.length,
    list(
      ds,
      (d) => {
        const display = d.screenWidth && d.screenHeight ? d.screenWidth + ' × ' + d.screenHeight : '—';
        const pixel =
          d.pixelRatio && d.screenWidth
            ? Math.round(d.screenWidth * d.pixelRatio) + ' × ' + Math.round(d.screenHeight * d.pixelRatio)
            : '';
        const values = [
          [tr('Источник', 'Source'), [...new Set(d.sources)].join(', ')],
          [tr('Впервые', 'First seen'), time(d.first)],
          [tr('Последний раз', 'Last seen'), time(d.last)],
          [tr('Экран · CSS px', 'Screen · CSS px'), display],
          [tr('Расчётные пиксели', 'Estimated pixels'), pixel],
          [
            tr('Окно', 'Viewport'),
            d.viewportWidth && d.viewportHeight ? d.viewportWidth + ' × ' + d.viewportHeight : null,
          ],
          ['DPR', d.pixelRatio],
          [tr('Ориентация', 'Orientation'), d.orientation],
          [tr('Тип', 'Type'), d.deviceType],
          [tr('Система', 'OS'), d.os],
          [tr('Платформа', 'Platform'), d.platform],
          [tr('Браузер', 'Browser'), d.browser],
          [tr('Режим', 'Mode'), d.mode],
          [tr('Поставщик браузера', 'Browser vendor'), d.vendor],
          [tr('Язык', 'Language'), d.language],
          [tr('Часовой пояс', 'Time zone'), d.timezone],
          ['UTC ± min', d.timezoneOffsetMinutes],
          ['CPU · threads', d.hardwareConcurrency],
          ['RAM ≈ GB', d.memoryGB],
          [tr('Касания', 'Touch points'), d.touchPoints],
          [tr('Сеть', 'Network'), d.network],
          [tr('Тема', 'Theme'), d.colorScheme],
          [tr('Глубина цвета', 'Color depth'), d.colorDepth],
        ];
        return block(
          [d.os || d.platform, d.browser, display].filter(Boolean).join(' · '),
          values
            .filter(([, v]) => v != null && v !== '')
            .map(([k, v]) => row(esc(k), esc(v)))
            .join('') + hint(d.userAgent || ''),
          true,
        );
      },
      tr('Для этого гостя нет данных браузера.', 'No browser details recorded for this guest.'),
    ),
  );
}
async function mergePreview(source, target) {
  const [a, b] = await Promise.all([api('client', { id: source }), api('client', { id: target })]);
  const summary = (r) =>
    row(
      info(r.p.name, '#' + r.p.id + ' · ' + [r.p.phone, r.p.telegram].filter(Boolean).join(' · ')),
      dt(r.p.created_at),
    ) +
    hint(
      r.bookings.length +
        tr(' броней', ' bookings') +
        ' · ' +
        r.passes.length +
        tr(' абонементов', ' passes') +
        ' · ' +
        r.sales.length +
        tr(' платежей', ' payments'),
    );
  panel(
    tr('Связать профили', 'Link profiles'),
    summary(a) +
      sub(tr('Основной профиль', 'Keep as primary')) +
      summary(b) +
      hint(
        tr(
          'История будет общей. Вход и платежи останутся без изменений.',
          'History will be shown together. Logins and payments stay separate.',
        ),
      ) +
      group(
        button(
          tr('Связать', 'Link'),
          () => save('link', { source, target }, () => openGuest(target)),
          'primary',
        ) +
          button(tr('Разные люди', 'Keep separate'), () => save('link', { source, target, distinct: true })),
      ),
  );
}
const guestName = (p) => p.name || (p.readOnly ? tr('Старая запись', 'Legacy entry') : tr('Гость', 'Guest'));
function contactRow(c) {
  const handle =
    c.kind === 'telegram' &&
    c.value
      .trim()
      .match(/^(?:(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/|@)?([a-z]\w{3,31})(?:[/?#].*)?$/i);
  const phone = c.kind === 'phone' && /^\+?[\d(). -]+$/.test(c.value);
  const contact = c.possible
    ? esc(c.value)
    : phone
      ? href('tel:' + c.value.replace(/[^\d+]/g, ''), c.value, 'plain')
      : handle
        ? href('https://t.me/' + handle[1], '@' + handle[1], 'plain')
        : esc(c.value);
  const label = c.possible
    ? tr('Проверить', 'Check first')
    : c.origin === 'previous'
      ? tr('Ранее', 'Previous')
      : c.origin.startsWith('booking #')
        ? tr('Из брони', 'Booking')
        : { phone: tr('Телефон', 'Phone'), telegram: 'Telegram', telegram_id: 'Telegram ID', email: 'Email' }[
            c.kind
          ] || tr('Контакт', 'Contact');
  return row(contact + (c.verified ? ' ✓' : ''), `<small>${esc(label)}</small>`);
}
async function profile(id, duplicates = []) {
  const data = await api('client', { id }),
    p = data.p;
  const active = data.passes.find((m) => !m.cancelled_at && m.starts_at <= me.now && m.expires_at > me.now);
  const arrived = data.visits.some((r) => r.day === me.today);
  const contacts = [
    ...new Map([...data.contacts].reverse().map((c) => [c.kind + ' ' + c.value, c])).values(),
  ].reverse();
  const channels = contacts.filter((c) =>
    ['phone', 'telegram', 'telegram_id', 'email', 'other'].includes(c.kind),
  );
  return (
    `<div class="bar"><h2>${esc(guestName(p))}</h2>${p.id > 0 ? link(tr('Изменить', 'Edit'), () => clientForm(p)) : ''}</div>` +
    (p.archived_at ? hint(tr('В архиве', 'Archived')) : '') +
    (p.readOnly
      ? hint(
          tr(
            'Контакт из старой записи без привязки к клиенту.',
            'Contact from an old record with no client attached.',
          ),
        )
      : '') +
    list(channels, contactRow, tr('Контакты не указаны', 'No contact details')) +
    (channels.some((c) => c.possible)
      ? hint(
          tr(
            'Контакт найден в тексте. Сверьте его с гостем.',
            'Found in a name or note. Check with the guest.',
          ),
        )
      : '') +
    (p.notes ? hint(p.notes) : '') +
    (active
      ? `<div class="highlight">${info(planLabel(active.plan), tr('По ', 'Through ') + dt(active.expires_at - 1))}</div>`
      : '') +
    (p.id > 0 && !p.archived_at
      ? group(
          (active
            ? arrived
              ? hint(tr('Сегодня уже отмечен', 'Already checked in'))
              : button(tr('Отметить визит', 'Check in'), () => checkIn(p.id, active.id), 'primary')
            : '') +
            button(
              active ? tr('Продлить', 'Renew') : tr('Оформить пропуск', 'Sell pass'),
              () => passForm(p, active),
              active ? '' : 'primary',
            ),
        )
      : '') +
    (data.eligible
      ? button(tr('Выдать включённый напиток', 'Issue included drink'), () => includedDrink(p.id), 'primary')
      : '') +
    block(
      tr('История', 'History'),
      (data.bookings.length
        ? sub(tr('Брони', 'Bookings')) +
          list(data.bookings, (r) => row(info(dt(r.service_day), r.contact_value), esc(r.status)))
        : '') +
        (data.visits.length
          ? sub(tr('Посещения', 'Visits')) + data.visits.map((v) => dt(v.day)).join(' · ')
          : '') +
        (data.passes.length
          ? sub(tr('Абонементы', 'Passes')) +
            list(data.passes, (m) =>
              row(
                info(planLabel(m.plan), dt(m.starts_at) + ' – ' + dt(m.expires_at - 1)),
                m.cancelled_at ? tr('Отменён', 'Cancelled') : '',
              ),
            )
          : '') +
        (data.sales.length
          ? sub(tr('Покупки', 'Purchases')) +
            list(data.sales, (r) =>
              row(info(r.items || r.title, time(r.at) + ' · ' + r.method), cash(r.amount - r.refunded)),
            )
          : '') +
        (data.gifts.length
          ? sub(tr('Бесплатные напитки', 'Free drinks')) +
            list(data.gifts, (g) => row(info(g.label + ' × ' + g.qty, dt(g.at)), esc(g.reason)))
          : '') || hint(tr('Пока нет записей', 'No history yet')),
    ) +
    (me.owner
      ? block(
          tr('Данные клиента', 'Client details'),
          hint('ID ' + p.id) +
            block(
              tr('Все источники', 'All contact sources') + ' · ' + data.contacts.length,
              list(data.contacts, (c) => row(info(c.value, c.kind + ' · ' + dt(c.at)), esc(c.origin))),
            ) +
            (p.readOnly
              ? ''
              : devicePanel(data.devices) +
                block(
                  tr('Связать или разделить', 'Link or separate'),
                  data.links
                    .map((l) =>
                      row(
                        '#' + l.source + ' → #' + l.target,
                        link(tr('Разделить', 'Undo link'), () => save('link', { ...l, undo: true })),
                      ),
                    )
                    .join('') +
                    duplicates
                      .filter((n) => n > 0)
                      .map((n) =>
                        button(tr('Сравнить с #', 'Compare with #') + n, () => mergePreview(p.id, n)),
                      )
                      .join('') +
                    form(
                      num('target', tr('ID основного клиента', 'Primary client ID'), '', 1),
                      (v) => mergePreview(p.id, +v.target),
                      tr('Сравнить', 'Compare'),
                    ),
                ) +
                (p.id > 0
                  ? link(p.archived_at ? tr('Восстановить', 'Restore') : tr('В архив', 'Archive'), () =>
                      confirmAction(tr('Изменить статус', 'Change status'), p.name, () =>
                        save('archive', { id: p.id, archived: !p.archived_at }, () => go('clients')),
                      ),
                    )
                  : '')),
        )
      : '')
  );
}
async function exportClients() {
  const rows = [];
  do {
    const batch = await api('clients', { q, filter, offset: rows.length, export: true });
    rows.push(...batch.rows);
    if (rows.length >= batch.total || !batch.rows.length) break;
  } while (true);
  csv('clients', rows);
}
function clientRow(p, selected) {
  const visible = [...new Set([p.match, p.phone, p.telegram].filter(Boolean))].join(' · ');
  const details =
    visible ||
    p.contact_other ||
    p.possible ||
    (p.telegramId ? 'Telegram ' + p.telegramId : p.email || tr('Нет контакта', 'No contact'));
  let status = '›';
  if (p.archived_at) status = tr('Архив', 'Archived');
  else if (p.possibleMatch || p.readOnly || (!visible && p.possible)) status = tr('Проверить', 'Check first');
  else if (p.id < 0) status = tr('Бронь', 'Booking');
  else if (filter === 'review' && p.duplicates.length) status = tr('Дубль?', 'Duplicate?');
  else if (p.until) status = tr('По ', 'Until ') + dt(p.until - 1);
  else if (p.last) status = dt(p.last);
  return `<button class="row pick ${p.id === selected ? 'on' : ''}" data-action="${bind(() => openGuest(p.id))}"><span>${info(guestName(p), details)}</span><span class="right"><small>${esc(status)}</small></span></button>`;
}
async function clients() {
  const result = await api('clients', { q, filter, offset });
  const mobile = matchMedia('(max-width:700px)').matches;
  const id = focusId || (!mobile && result.rows[0]?.id);
  const labels = {
    all: tr('Все', 'All'),
    active: tr('Активные', 'Active'),
    review: tr('Проверить', 'Review'),
    missing: tr('Без контакта', 'Missing contact'),
    returning: tr('Постоянные', 'Returning'),
    new: tr('Новые', 'New'),
    archive: tr('Архив', 'Archive'),
  };
  const detail = id ? await profile(id, result.rows.find((p) => p.id === id)?.duplicates) : '';
  return (
    top(
      tr('Клиенты', 'Clients'),
      button(tr('+ Добавить', '+ Add'), () => clientForm(), 'primary'),
    ) +
    `<div class="lookup-bar"><input type="search" maxlength="200" id="lookup" autocomplete="off" aria-label="${tr('Поиск', 'Search')}" placeholder="${tr('Имя, телефон или @ник', 'Name, phone or @handle')}" value="${esc(q)}">
    <select id="client-filter" aria-label="${tr('Фильтр', 'Filter')}">${Object.entries(labels)
      .map(([k, v]) => `<option value="${k}" ${filter === k ? 'selected' : ''}>${esc(v)}</option>`)
      .join('')}</select></div>` +
    `<div class="split ${focusId ? 'focus' : ''}"><div class="side"><div class="bar"><span class="count">${tr('Найдено', 'Results')} · ${result.total}</span>${group(
      (offset
        ? link('←', () => {
            offset -= 50;
            focusId = null;
            return render();
          })
        : '') +
        (result.total > offset + 50
          ? link('→', () => {
              offset += 50;
              focusId = null;
              return render();
            })
          : ''),
    )}</div>
    <div class="list">${list(result.rows, (p) => clientRow(p, id))}</div></div>
    <div class="detail client"><div class="mobile">${link(tr('← К списку', '← Results'), () => {
      focusId = null;
      return render();
    })}</div>${detail}</div></div>`
  );
}
let searchTimer;
app.addEventListener('change', (ev) => {
  if (ev.target.id !== 'client-filter') return;
  clearTimeout(searchTimer);
  q = document.querySelector('#lookup').value;
  filter = ev.target.value;
  go('clients');
});
window.addEventListener('resize', () => {
  if (
    !me ||
    view !== 'clients' ||
    focusId ||
    innerWidth < 701 ||
    document.querySelector('.detail.client')?.querySelector('h2')
  )
    return;
  if (document.querySelector('.list')) render();
});
app.addEventListener('input', (ev) => {
  if (ev.target.id !== 'lookup') return;
  const text = ev.target.value,
    pos = ev.target.selectionStart;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(async () => {
    if (view !== 'clients' || !me || !document.querySelector('#lookup')) return;
    q = text;
    focusId = null;
    offset = 0;
    const generation = ++rev;
    try {
      const html = await clients();
      if (
        generation !== rev ||
        view !== 'clients' ||
        !document.querySelector('#lookup') ||
        document.querySelector('#lookup').value !== text
      )
        return;
      show(html);
      const el = document.querySelector('#lookup');
      el.focus({ preventScroll: true });
      el.setSelectionRange(pos, pos);
    } catch (e) {
      toast(e.message);
    }
  }, 260);
});
const planLabel = (k) =>
  ({
    'coworking-month': tr('Месяц', 'Monthly'),
    'coworking-month-drink': tr('Месяц + напиток', 'Monthly + drink'),
    'coworking-day': tr('День', 'Day'),
    'coworking-four-hours': tr('4 часа', '4 hours'),
    legacy: tr('Месяц · архивный тариф', 'Monthly · legacy'),
  })[k] || k;
async function includedDrink(client) {
  const { variants } = await api('benefit-menu', { client });
  const title = tr('Включённый напиток', 'Included drink');
  panel(
    title,
    form(
      select(
        'product',
        title,
        variants.map((v) => [v.product, v.label]),
      ) +
        hint(
          tr(
            'Один напиток за визит. Повторно в корзину не добавляйте.',
            'One per day. Skip the cart for this drink.',
          ),
        ),
      (v) => save('benefit', { ...v, client }),
      tr('Выдать · 0 ₫', 'Issue · 0 ₫'),
    ),
  );
}
function checkIn(client, member) {
  return save('pass', { client, member, plan: 'checkin', nonce: crypto.randomUUID() });
}
async function passForm(p, active, paid) {
  const data = await api('passes');
  const menu = paid
    ? [paid.item_key]
    : [
        'coworking-month',
        'coworking-month-drink',
        ...(!active ? ['coworking-day', 'coworking-four-hours'] : []),
      ].filter((k) => data.prices[k]);
  const fields =
    select(
      'plan',
      tr('Тариф', 'Plan'),
      menu.map((k) => [k, planLabel(k) + (paid ? '' : ' · ' + cash(data.prices[k]))]),
      active?.plan,
    ) +
    (paid
      ? num('client', tr('ID клиента', 'Client ID'), paid.customer_id || '', 1)
      : select('method', tr('Оплата', 'Payment'), [
          ['cash', tr('Наличные', 'Cash')],
          ['qr', 'QR'],
        ])) +
    field(
      'start',
      tr('Начало месяца', 'Monthly start'),
      iso(Math.max(active?.expires_at || 0, data.today)),
      'date',
      `min="${iso(data.today)}"`,
    ) +
    hint(
      paid
        ? tr('Уже оплачено. Повторного списания не будет.', 'Paid already. No second charge.')
        : tr(
            'Дневной пропуск отмечает визит сейчас. Месяц можно продлить заранее.',
            'Day passes check in now. Renewals start after the current month.',
          ),
    );
  panel(
    paid ? paid.order_code : p.name,
    form(
      fields,
      (v) =>
        save('pass', {
          ...v,
          item: paid?.id,
          unit: paid?.unit,
          client: paid ? v.client : p.id,
          price: data.prices[v.plan],
        }),
      paid ? tr('Назначить', 'Assign') : tr('Подтвердить оплату', 'Confirm payment'),
    ),
  );
}
async function passes() {
  const data = await api('passes'),
    { rows, open, now, today } = data;
  const status = (m) =>
    m.cancelled_at ? 'cancel' : m.starts_at > now ? 'future' : m.expires_at <= now ? 'expired' : 'active';
  const active = rows.filter((r) => status(r) === 'active'),
    soon = active.filter((m) => m.expires_at <= now + 7 * day);
  const selected = currentTab('passes', 'active');
  const shown = selected === 'soon' ? soon : rows.filter((m) => status(m) === selected);
  const labels = {
    active: tr('Активны', 'Active'),
    soon: tr('Истекают', 'Expiring'),
    future: tr('Будущие', 'Upcoming'),
    expired: tr('Истекли', 'Expired'),
    cancel: tr('Отменены', 'Cancelled'),
  };
  return (
    top(
      tr('Абонементы', 'Passes'),
      button(tr('Оформить', 'Sell a pass'), () => go('clients'), 'primary'),
    ) +
    stats([
      [labels.active, new Set(active.map((m) => m.client || 'm' + m.id)).size],
      [tr('До 7 дней', 'Within 7 days'), soon.length],
      [tr('Пришли', 'Checked in'), active.filter((m) => m.last === today).length],
    ]) +
    (open.length
      ? block(
          tr('Оплачено · назначить гостя', 'Paid · assign guest') + ' · ' + open.length,
          list(open, (r) =>
            row(
              info(r.item_name, r.order_code + ' · ' + dt(r.paid_at)),
              button(tr('Назначить', 'Assign'), () => passForm(null, null, r)),
            ),
          ),
        )
      : '') +
    tabs(
      Object.fromEntries(
        Object.entries(labels).filter(
          ([k]) =>
            k === selected ||
            k === 'active' ||
            (k === 'soon' ? soon.length : rows.some((r) => status(r) === k)),
        ),
      ),
      selected,
      (k) => go('passes', k),
    ) +
    list(shown, (m) =>
      row(
        customerButton(m.client, m.name) +
          hint(
            [
              planLabel(m.plan),
              m.telegram || m.phone,
              dt(m.starts_at) + ' – ' + dt(m.expires_at - 1),
              status(m) === 'active' ? Math.ceil((m.expires_at - today) / day) + tr(' дн.', ' days') : '',
              m.used ? tr('Напиток выдан', 'Drink used') : '',
            ]
              .filter(Boolean)
              .join(' · '),
          ),
        group(
          (m.client && status(m) === 'active'
            ? m.last === today
              ? hint(tr('Отмечен', 'Checked in'))
              : button(tr('Визит', 'Check in'), () => checkIn(m.client, m.id), 'primary')
            : '') +
            (m.client &&
            status(m) === 'active' &&
            m.last === today &&
            m.plan === 'coworking-month-drink' &&
            !m.used
              ? button(tr('Напиток', 'Drink'), () => includedDrink(m.client))
              : '') +
            (m.client
              ? button(tr('Продлить', 'Renew'), () => passForm({ id: m.client, name: m.name }, m))
              : '') +
            (me.owner && !m.cancelled_at
              ? link(tr('Отменить', 'Cancel'), () =>
                  confirmAction(tr('Отменить абонемент', 'Cancel pass'), m.name, () =>
                    save('cancel-term', { id: m.id }),
                  ),
                )
              : ''),
        ),
      ),
    )
  );
}

const catNames = () => ({
  bar: tr('Продукты бара', 'Ingredients'),
  resale: tr('На продажу', 'Resale'),
  dessert: tr('Десерты', 'Desserts'),
  lunch: tr('Обеды', 'Lunch'),
  packaging: tr('Расходники', 'Packaging'),
  cleaning: tr('Уборка', 'Cleaning'),
  equipment: tr('Оборудование', 'Equipment'),
  repairs: tr('Ремонт', 'Repairs'),
  bills: tr('Счета', 'Bills'),
  ads: tr('Реклама', 'Advertising'),
  delivery: tr('Доставка', 'Delivery'),
  other: tr('Прочее', 'Other'),
});
const itemChoices = (data) =>
  data.items.filter((i) => i.active).map((i) => [i.id, i.name + ' · ' + i.pack + ' ' + i.unit]);
const dayInput = () => field('day', tr('Дата', 'Date'), iso(me.today), 'date', `max="${iso(me.today)}"`);
function stockItem(i = {}) {
  panel(
    i.name || tr('Новая позиция', 'New item'),
    form(
      field('name', tr('Название', 'Name'), i.name, 'text', 'required') +
        group(
          select('category', tr('Категория', 'Category'), Object.entries(catNames()), i.category) +
            field('supplier', tr('Поставщик', 'Supplier'), i.supplier),
        ) +
        group(
          num('pack', tr('Объём упаковки', 'Pack size'), i.pack || 1, 0.001, 0.001) +
            select(
              'unit',
              tr('Единица', 'Unit'),
              ['ml', 'g', 'pcs', 'leaf'].map((k) => [k, k]),
              i.unit,
            ) +
            num('price', tr('Оценка за уп.', 'Est. pack price'), i.price),
        ) +
        group(
          num('minimum', tr('Минимум', 'Minimum'), i.minimum || 0, 0, 0.01) +
            num('target', tr('Цель', 'Target'), i.target || 0, 0, 0.01),
        ) +
        field(
          'schedule',
          tr(
            'Дни · 1,4 = пн, чт · m5,20 = числа месяца · daily',
            'Days · 1,4 = Mon, Thu · m5,20 = calendar days · daily',
          ),
          i.schedule,
        ) +
        group(
          check('nightly', tr('Вечерний пересчёт', 'Evening counts'), i.nightly) +
            check('off', tr('Скрыть', 'Inactive'), i.active === 0),
        ),
      (v) => save('item', { ...v, id: i.id }),
    ),
  );
}
async function jpeg(file) {
  if (!file?.size) return '';
  if (file.size > 20000000) throw Error(tr('Файл до 20 МБ', '20 MB maximum'));
  const img = await createImageBitmap(file);
  const c = document.createElement('canvas');
  for (const edge of [1600, 1280, 960, 760]) {
    const scale = Math.min(1, edge / Math.max(img.width, img.height));
    c.width = img.width * scale;
    c.height = img.height * scale;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const val = c.toDataURL('image/jpeg', 0.75);
    if (val.length <= 460000) {
      img.close();
      return val;
    }
  }
  img.close();
  throw Error(tr('Уменьшите фото', 'Reduce photo size'));
}
function lineForm(data, parts = false, initial = {}) {
  return `<div class="formline">${
    select('item', tr('Позиция', 'Item'), itemChoices(data), initial.item) +
    num('qty', parts ? tr('мл, г, шт.', 'ml, g, pcs') : tr('Уп.', 'Packs'), initial.qty || '', 0.001, 0.001) +
    (parts ? '' : num('amount', tr('Сумма', 'Total'), initial.amount || '', 1)) +
    '<button type="button" aria-label="Remove" data-remove>×</button>'
  }</div>`;
}
function multiLine(data, initial, parts = false) {
  return (
    `<div class="stack" id="lines">${(initial?.length ? initial : [{}]).map((l) => lineForm(data, parts, l)).join('')}</div>` +
    button(tr('+ Строка', '+ Add line'), () =>
      document.querySelector('#lines').insertAdjacentHTML('beforeend', lineForm(data, parts)),
    )
  );
}
app.addEventListener('click', (e) => {
  if (e.target.hasAttribute('data-remove')) e.target.closest('.formline').remove();
});
function readLines(el) {
  return [...el.querySelectorAll('.formline')].map((node) =>
    Object.fromEntries([...node.querySelectorAll('[name]')].map((i) => [i.name, i.value])),
  );
}
function purchase(data, initial = {}, request) {
  panel(
    tr('Закупка', 'New purchase'),
    form(
      group(
        dayInput() +
          field(
            'supplier',
            tr('Поставщик', 'Supplier'),
            data.items.find((i) => i.id === initial.item)?.supplier || '',
            'text',
            'required',
          ),
      ) +
        multiLine(data, [initial]) +
        group(
          num('delivery', tr('Доставка', 'Delivery'), 0) + num('campaign', tr('Акция · ID', 'Campaign ID')),
        ) +
        field('photo', tr('Фото чека', 'Receipt'), '', 'file', 'accept="image/*"') +
        field('note', tr('Комментарий или причина отсутствия чека', 'Note or reason for missing receipt')),
      async (v, el) => {
        const image = await jpeg(v.photo);
        delete v.photo;
        await save('receive', { ...v, request, lines: readLines(el), image });
      },
    ),
  );
}
function countStock(data) {
  const valid = data.items.filter((i) => i.active);
  const countInputs = (ls) =>
    ls
      .map((i) =>
        num(
          'i' + i.id,
          i.name + ' · ' + (i.lastQty ?? '—') + ' + ' + count(i.arrived),
          i.last === data.when ? i.lastQty : '',
          0,
          0.001,
        ),
      )
      .join('');
  panel(
    tr('Остатки', 'Closing counts'),
    form(
      dayInput() +
        hint(tr('Количество в упаковках. Пустое поле пропускается.', 'Use packs. Leave blank to skip.')) +
        `<div class="pair">${countInputs(valid.filter((i) => i.nightly))}</div>` +
        block(
          tr('Другие позиции', 'Other items'),
          `<div class="pair">${countInputs(valid.filter((i) => !i.nightly))}</div>`,
        ),
      (v) =>
        save('counts', {
          day: v.day,
          lines: Object.entries(v)
            .filter(([k, n]) => /^i\d+$/.test(k) && n !== '')
            .map(([k, qty]) => ({ item: k.slice(1), qty })),
        }),
    ),
  );
}
function wasteForm(data) {
  panel(
    tr('Списать', 'Record waste'),
    form(
      dayInput() +
        select('item', tr('Позиция', 'Item'), itemChoices(data)) +
        num('qty', tr('Упаковки', 'Packs'), '', 0.001, 0.001) +
        field('reason', tr('Причина', 'Reason'), '', 'text', 'required'),
      (v) => save('waste', v),
    ),
  );
}
function editRecipe(data, v) {
  panel(
    v.label,
    form(
      hint(
        tr(
          'Количество на одну порцию в базовых единицах. Новая версия действует с момента сохранения.',
          'Base units per serving. Applies to future sales.',
        ),
      ) + multiLine(data, v.parts, true),
      (values, el) => save('recipe', { product: v.product, parts: readLines(el) }),
    ),
  );
}
function voidStock(r, table) {
  if (!me.owner && r.at < me.now - day) return '';
  return link(tr('Отменить', 'Void'), () =>
    panel(
      tr('Отмена записи', 'Void entry'),
      form(field('reason', tr('Причина', 'Reason'), '', 'text', 'required'), (v) =>
        save('void-stock', { ...v, id: r.id, table }),
      ),
    ),
  );
}
function receipts(data) {
  const name = (id) => data.items.find((i) => i.id === id)?.name;
  return (
    list(data.receipts, (r) =>
      block(
        dt(r.day) +
          ' · ' +
          (['shopping', 'inventory'].includes(r.origin) ? name(r.lines[0]?.item) : r.supplier) +
          '   ' +
          cash(r.lines.reduce((a, l) => a + l.amount, r.delivery)) +
          '   ' +
          r.state,
        hint(r.actor + ' · ' + (r.note || '') + ' ' + (r.reason || '')) +
          r.lines.map((l) => row(esc(name(l.item)) + ' × ' + l.qty, cash(l.amount))).join('') +
          group(
            (r.photo
              ? button(tr('Чек', 'Receipt'), async () => {
                  const { image } = await api('receipt', { id: r.id });
                  panel(r.supplier, `<img class="receipt" alt="Receipt" src="${esc(image)}">`);
                })
              : hint(tr('Нет чека', 'No receipt'))) +
              (me.owner && r.state === 'pending'
                ? button(
                    tr('Одобрить', 'Approve'),
                    () => save('approve', { id: r.id, state: 'approved' }),
                    'primary',
                  ) +
                  button(tr('Отклонить', 'Reject'), () =>
                    panel(
                      tr('Причина', 'Reason'),
                      form(field('note', tr('Комментарий', 'Comment'), '', 'text', 'required'), (v) =>
                        save('approve', { ...v, id: r.id, state: 'rejected' }),
                      ),
                    ),
                  )
                : '') +
              voidStock(r, 'stock_receipts'),
          ),
      ),
    ) +
    sub(tr('Списания', 'Waste')) +
    list(data.waste, (r) =>
      row(info(name(r.item) + ' × ' + r.qty, dt(r.day) + ' · ' + r.reason), voidStock(r, 'stock_waste')),
    ) +
    sub(tr('Пересчёты', 'Counts')) +
    list(data.counts, (r) => row(info(name(r.item) + ' × ' + r.qty, dt(r.day)), voidStock(r, 'stock_counts')))
  );
}
function plan(data) {
  const approved = data.plan?.approved;
  const initial =
    data.plan?.list || data.items.filter((i) => i.buy > 0).map((i) => ({ item: i.id, qty: i.buy }));
  const details = initial
    .map((l) => ({ ...l, i: data.items.find((i) => i.id === l.item) }))
    .filter((r) => r.i)
    .sort((a, b) => a.i.supplier.localeCompare(b.i.supplier));
  const budget =
    details.reduce((s, l) => s + (l.i.price || 0) * l.qty, 0) +
    (details.some((l) => l.i.supplier.includes('Grab')) ? 20000 : 0);
  return (
    group(
      field('date', tr('День заказа', 'Order day'), stockDate, 'date', 'id="orderDate"') +
        button(tr('Показать', 'Show'), () => {
          stockDate = document.querySelector('#orderDate').value;
          return render();
        }),
    ) +
    sub(
      (approved ? tr('Утверждено', 'Approved') : tr('Черновик', 'Draft')) +
        (me.owner ? ' · ≈ ' + cash(budget) : ''),
    ) +
    list(details, (l) =>
      row(
        info(l.i.name + ' × ' + l.qty, l.i.supplier + (l.i.arrived ? ' · +' + count(l.i.arrived) : '')),
        button(tr('Куплено', 'Bought'), () => purchase(data, l)),
      ),
    ) +
    (me.owner
      ? block(
          tr('Изменить план', 'Edit plan'),
          form(
            multiLine(data, initial, true) + check('approved', tr('Утвердить', 'Approve'), true),
            (v, el) => save('plan', { ...v, day: stockDate, list: readLines(el) }),
          ),
        )
      : '') +
    sub(tr('В пути', 'Incoming')) +
    form(
      group(
        select('item', tr('Позиция', 'Item'), itemChoices(data)) + num('qty', tr('Упаковки', 'Packs'), 1, 1),
      ),
      (v) => save('incoming', v),
      tr('Добавить', 'Add'),
    ) +
    data.orders
      .map((r) =>
        row(
          esc(data.items.find((i) => i.id === r.item)?.name) + ' × ' + r.qty,
          link(tr('Закрыть', 'Close'), () => save('incoming', { id: r.id })),
        ),
      )
      .join('') +
    sub(tr('Заявки', 'Requests')) +
    list(data.requests, (r) =>
      row(
        esc(r.title),
        link(tr('Куплено', 'Bought'), () => purchase(data, {}, r.id)),
      ),
    )
  );
}
const inventory = inventoryPage({
  api,
  tr,
  esc,
  button,
  actor: () => me?.email,
  form,
  top,
  hint,
  cash,
  toast,
  go,
  isOpen: () => me && view === 'inventory',
  generation: () => rev,
});
let receiptPage = 0;
async function stock() {
  const tab = currentTab('stock', 'items');
  if (tab !== 'receipts') receiptPage = 0;
  const data = await api('stock', { day: tab === 'plan' ? stockDate : iso(me.today), page: receiptPage });
  const labels = {
    items: tr('Остатки', 'Stock'),
    receipts: tr('Журнал', 'Records'),
    plan: tr('План закупок', 'Purchase plan'),
  };
  if (me.owner) labels.recipes = tr('Техкарты', 'Recipes');
  const heading =
    top(
      tr('Учёт', 'Stock records'),
      button(tr('Пересчёт', 'Count'), () => countStock(data)) +
        button(tr('Списать', 'Waste'), () => wasteForm(data)) +
        button(tr('+ Закупка', '+ Purchase'), () => purchase(data), 'primary'),
    ) +
    stats([
      [tr('Пора купить', 'Low stock'), data.items.filter((r) => r.low).length],
      [
        tr('Не пересчитано', 'Counts due'),
        data.items.filter((i) => i.active && i.nightly && i.last !== me.today).length,
      ],
      [tr('На согласовании', 'Pending'), data.receipts.filter((r) => r.state === 'pending').length],
    ]) +
    tabs(labels, tab, (k) => go('stock', k));
  if (tab === 'receipts')
    return (
      heading +
      (me.owner ? button(tr('Импорт закупок', 'Import purchases'), () => importPurchases(data)) : '') +
      receipts(data) +
      group(
        (receiptPage > 0
          ? button('←', () => {
              receiptPage--;
              return render();
            })
          : '') +
          (data.nextPage
            ? button('→', () => {
                receiptPage++;
                return render();
              })
            : ''),
      )
    );
  if (tab === 'plan') return heading + plan(data);
  if (tab === 'recipes' && me.owner)
    return (
      heading +
      hint(
        tr(
          'Нажмите на напиток для ввода рецепта. Знак ≈ означает оценочную цену.',
          'Select a variant to edit its recipe. ≈ indicates estimated cost.',
        ),
      ) +
      table(
        [tr('Позиция', 'Product'), tr('Цена', 'Price'), tr('Себестоимость', 'Cost'), '%'],
        data.variants.map((v) => [
          link(v.label, () => editRecipe(data, v)),
          cash(v.price),
          (v.estimated ? '≈ ' : '') + cash(v.cost),
          v.cost === null
            ? '—'
            : Math.round((v.cost / v.price) * 100) + '%' + (v.cost > v.price * 0.3 ? ' ↑' : ''),
        ]),
      )
    );
  return (
    heading +
    link(tr('Бесплатный напиток · без кассы', 'Free drink outside the till'), () =>
      panel(
        tr('Бесплатный напиток', 'Free drink'),
        form(
          hint(
            tr(
              'Только для напитков, которые ещё не внесены через корзину или абонемент.',
              'Only for drinks that have not been recorded through the cart or membership.',
            ),
          ) +
            select(
              'product',
              tr('Напиток', 'Drink'),
              data.variants.filter((v) => v.drink).map((v) => [v.product, v.label]),
            ) +
            num('qty', tr('Количество', 'Quantity'), 1, 1),
          (v) => save('manual-gift', v),
          tr('Выдать · 0 ₫', 'Issue · 0 ₫'),
        ),
      ),
    ) +
    (me.owner
      ? group(
          link(tr('+ Позиция', '+ Item'), () => stockItem()) + link('CSV ↓', () => csv('stock', data.items)),
        )
      : '') +
    table(
      [
        tr('Позиция', 'Item'),
        tr('Поставщик', 'Supplier'),
        tr('Учёт', 'Counted'),
        tr('Осталось, уп.', 'Packs'),
        tr('Купить', 'Buy'),
        ...(me.owner ? [tr('Цена', 'Price'), tr('Расхождение', 'Variance')] : []),
      ],
      data.items.map((i) => [
        me.owner ? link(i.name, () => stockItem(i)) : esc(i.name),
        esc(i.supplier),
        dt(i.last),
        (i.remaining === null && i.arrived
          ? tr('Приход +', 'Received +') + count(i.arrived)
          : count(i.remaining)) + (i.low ? ' ↓' : ''),
        i.buy || '—',
        ...(me.owner
          ? [
              (i.estimated ? '≈ ' : '') + cash(i.price),
              i.variance ? (i.variance.alert ? '! ' : '') + count(i.variance.gap) + ' ' + i.unit : '—',
            ]
          : []),
      ]),
    ) +
    hint(
      tr(
        'Остаток учитывает закупки, расход и списания после последнего пересчёта. До первого пересчёта начальный остаток равен нулю.',
        'Stock starts at zero or the latest count, plus purchases and less usage and waste.',
      ),
    )
  );
}

function dates() {
  const set = (a, b = me.today) => {
    from = iso(a);
    to = iso(b);
    return render();
  };
  return group(
    link(tr('Сегодня', 'Today'), () => set(me.today)) +
      link(tr('Вчера', 'Yesterday'), () => set(me.today - day, me.today - day)) +
      link(tr('7 дней', '7 days'), () => set(me.today - 6 * day)) +
      link(tr('Месяц', 'Month'), () => {
        from = iso(me.today).slice(0, 8) + '01';
        to = iso(me.today);
        return render();
      }) +
      field('from', tr('От', 'From'), from, 'date', 'id="from"') +
      field('to', tr('До', 'To'), to, 'date', 'id="to"') +
      button(tr('Показать', 'Show'), () => {
        from = document.querySelector('#from').value;
        to = document.querySelector('#to').value;
        return render();
      }),
  );
}
const warning = (k) =>
  ({
    fixed: tr('Нет постоянных расходов', 'Missing monthly costs'),
    recipes: tr('Не все рецепты и цены заполнены', 'Incomplete recipe coverage'),
    method: tr('Неизвестный способ оплаты', 'Unknown tender'),
    estimated: tr('Есть оценочные цены', 'Estimated prices'),
    reviews: tr('Проверьте закупки', 'Purchases need review'),
    unassigned: tr('Не назначены абонементы', 'Unassigned passes'),
    refunds: tr('Проверить возвраты', 'Review refunds'),
    cancelled: tr('Есть отменённые абонементы', 'Review cancelled terms'),
    waste: tr('Нет цены списания', 'Missing waste cost'),
  })[k] || k;
function profit(f) {
  const daily = Object.entries(f.trend),
    max = Math.max(1, ...Object.values(f.trend));
  return (
    `<div class="rule"><small>${tr('Операционная прибыль · оценка', 'Operating profit · estimate')}</small><div class="hero">${f.incomplete ? '—' : cash(f.profit)}</div></div>` +
    (f.warnings.length
      ? `<div class="highlight">${f.warnings.map(warning).map(esc).join(' · ')+(f.missingFixed?.length?hint(f.missingFixed.join(', ')):'')}${f.unknown ? hint(f.unknown + tr(' порций без себестоимости', ' servings with unknown costs')) : ''}</div>`
      : '') +
    stats([
      [tr('Получено', 'Collected'), cash(f.cash)],
      [tr('Закупки', 'Purchases'), cash(f.purchases)],
      [tr('Движение денег', 'Cash movement'), cash(f.cashChange)],
    ]) +
    `<div class="split"><div>${sub(tr('Расчёт прибыли', 'Operating estimate'))}${[
      [tr('Выручка за период', 'Earned revenue'), f.earned],
      [tr('Себестоимость', 'Known serving costs'), -f.inputs],
      [tr('Списания', 'Waste'), -f.spoil],
      [tr('Прочие расходы', 'Other costs'), -f.consumables - f.other],
      [tr('Постоянные', 'Fixed allocation'), -f.fixed],
      [tr('Точка безубыточности', 'Break-even'), f.unknown ? null : f.breakEven],
    ]
      .map(([l, v]) => row(esc(l), cash(v)))
      .join(
        '',
      )}${hint(tr('Доход от абонемента распределён по сроку. Себестоимость включает бесплатные напитки.', 'Membership revenue is spread over the term. Served costs include free drinks.'))}</div>
    <div class="detail">${sub(tr('Деньги · после возвратов', 'Net collections'))}
    ${row(tr('Наличные', 'Cash'), cash(f.methods.cash)) + row('QR', cash(f.methods.qr)) + row(tr('Неизвестно', 'Unknown'), cash(f.methods.unknown))}
    ${row(tr('Будущие дни абонементов', 'Deferred pass revenue'), cash(f.deferred))}
    ${row(tr('Прошлый период', 'Prior period'), cash(f.previous))}
    ${daily.length > 1 ? `<div class="chart">${daily.map(([k, n]) => `<span title="${k} · ${cash(n)}" style="height:${Math.max(2, (n / max) * 100)}%"></span>`).join('')}</div><div class="bar">${hint(from)}${hint(to)}</div>` : ''}
    ${row(tr('Результат по закупкам', 'Purchase-based estimate'), cash(f.purchaseResult))}</div></div>` +
    (f.budgets.length
      ? block(
          tr('Лимиты на конец периода', 'Budgets at period end'),
          f.budgets
            .map((b) =>
              row(
                info(
                  { month: tr('Месяц', 'Month'), week: tr('Неделя', 'Week') }[b.label] || catNames()[b.label],
                  dt(b.from) + ' – ' + dt(f.end - 1),
                ),
                info(
                  cash(b.spent) + ' / ' + cash(b.limit),
                  b.excess ? tr('Превышен на ', 'Over by ') + cash(b.excess) : '',
                ),
              ),
            )
            .join(''),
          f.budgets.some((b) => b.excess),
        )
      : '') +
    block(
      tr('Закупки по категориям', 'Purchases by category'),
      Object.entries(f.category)
        .map(([k, v]) => row(esc(catNames()[k]), cash(v)))
        .join(''),
    ) +
    block(
      tr('Себестоимость по меню', 'Cost per product'),
      table(
        [
          tr('Вариант', 'Variant'),
          tr('Выдано', 'Served'),
          tr('Бесплатно', 'Free'),
          tr('Стоимость', 'Known cost'),
        ],
        Object.entries(f.products).map(([k, r]) => [esc(k), r.qty, r.free, r.missing ? '—' : cash(r.cost)]),
      ),
    ) +
    (f.missing.length
      ? block(
          tr('Нет себестоимости', 'Missing costs'),
          hint(f.missing.join(' · ')) +
            button(tr('Открыть рецепты', 'Recipes'), () => go('stock', 'recipes')),
        )
      : '')
  );
}
function saleDetail(r) {
  const fields = {
    transactionType: r.source.startsWith('o') ? 'menu_order' : 'visit',
    id: +r.source.slice(1),
  };
  panel(
    r.title,
    info(r.items || r.title, time(r.at) + ' · ' + r.actor) +
      row(esc(r.method), cash(r.amount)) +
      (!r.guest
        ? block(
            tr('Привязать клиента', 'Assign client'),
            form(num('client', 'Client ID', '', 1), (v) => save('sale-link', { ...v, source: r.source })),
          )
        : '') +
      (r.refunded
        ? row(tr('Возвращено', 'Refunded'), cash(r.refunded))
        : block(
            tr('Исправить способ оплаты', 'Correct method'),
            form(
              select(
                'paymentMethod',
                tr('Оплата', 'Payment'),
                [
                  ['cash', tr('Наличные', 'Cash')],
                  ['qr', 'QR'],
                ],
                r.method,
              ),
              async (v) => {
                await legacy('income/payment-method', { ...v, ...fields });
                await render();
              },
            ),
          )) +
      (r.refunded < r.amount
        ? block(
            tr('Записать возврат', 'Record refund'),
            form(
              hint(
                tr(
                  'Только для уже выданного возврата. Перевод денег выполняется отдельно.',
                  'Record a completed refund here. Funds are returned separately.',
                ),
              ) +
                num('amount', 'VND', r.amount - r.refunded, 1) +
                field('reason', tr('Причина', 'Reason'), '', 'text', 'required'),
              (v) => save('refund', { ...v, source: r.source }),
            ),
          )
        : '') +
      (!r.refunded
        ? link(tr('Удалить ошибочную запись', 'Void incorrect transaction'), () =>
            confirmAction(
              tr('Удалить из истории', 'Void entry'),
              r.source + ' · ' + cash(r.amount),
              async () => {
                await legacy('income/delete', fields);
                await render();
              },
            ),
          )
        : ''),
  );
}
function transactions(f) {
  return (
    stats([
      [tr('Платежи', 'Payments'), f.sales.length],
      [tr('После возвратов', 'Net'), cash(f.cash)],
    ]) +
    table(
      [
        tr('Дата', 'Date'),
        tr('Покупка', 'Purchase'),
        tr('Клиент', 'Client'),
        tr('Кассир', 'Staff'),
        tr('Оплата', 'Payment'),
        'VND',
      ],
      f.sales.map((r) => [
        time(r.at),
        link(r.items || r.title, () => saleDetail(r)),
        customerButton(r.guest, r.guest ? '#' + r.guest : '—'),
        esc(r.actor),
        esc(r.method),
        vn(r.amount),
      ]),
    ) +
    sub(tr('Возвраты', 'Refunds')) +
    list(f.refunds, (r) => row(info(r.reason, r.source + ' · ' + time(r.at)), cash(-r.amount))) +
    (from === to
      ? block(
          tr('Сверка кассы', 'Reconcile drawer'),
          f.shifts
            .map((r) =>
              row(
                tr('Разница', 'Difference'),
                cash(r.closing - (r.opening + f.methods.cash - r.removed - r.expenses)),
              ),
            )
            .join('') +
            form(
              group(num('opening', tr('На начало', 'Opening')) + num('closing', tr('На конец', 'Closing'))) +
                group(
                  num('removed', tr('Изъято', 'Removed')) +
                    num('expenses', tr('Расходы наличными', 'Cash expenses')),
                ),
              (v) => save('shift', { ...v, day: from }),
            ),
        )
      : '')
  );
}
function expenseList(f) {
  return (
    button(
      tr('+ Расход', '+ Expense'),
      () =>
        panel(
          tr('Расходы', 'Expenses'),
          form(
            select('kind', tr('Тип', 'Type'), [
              ['fixed', tr('За месяц', 'Monthly fixed')],
              ['other', tr('Разовый', 'One-off')],
            ]) +
              field('day', tr('Дата', 'Date'), to, 'date') +
              field('title', tr('Статья', 'Description'), '', 'text', 'required') +
              num('amount', 'VND', '', 1) +
              check('paid', tr('Уже оплачено', 'Already paid'), true),
            (v) => save('expense', v),
          ),
        ),
      'primary',
    ) +
    list(f.expenses, (r) =>
      row(
        info(r.title, dt(r.day) + ' · ' + r.kind + (r.paid ? ' · ✓' : '')),
        cash(r.amount) +
          ' ' +
          link('×', () =>
            confirmAction(tr('Снять расход', 'Void expense'), r.title, () =>
              save('void-expense', { id: r.id }),
            ),
          ),
      ),
    )
  );
}
function giftTable(f) {
  const reasons = {
    unclassified: tr('Без категории', 'Unclassified'),
    member: tr('Абонемент', 'Membership'),
    visit: tr('Посещение', 'Visit'),
    staff: tr('Персонал', 'Staff'),
    treat: tr('Угощение', 'Treat'),
    promo: tr('Акция', 'Promotion'),
  };
  return (
    stats([
      [tr('Бесплатно', 'Free'), f.free],
      [tr('По меню', 'Menu value'), cash(f.waived)],
      [tr('Известная стоимость', 'Known cost'), cash(f.freeCost)],
      [tr('Возможные доплаты', 'Potential top-ups'), cash(f.topUp)],
    ]) +
    Object.entries(f.reasons)
      .map(([k, r]) => row(esc(reasons[k]) + ' · ' + r.qty, cash(r.cost)))
      .join('') +
    sub(tr('Выдано', 'Issued')) +
    list(f.gifts, (r) =>
      row(
        info(r.label + ' × ' + r.qty, time(r.at) + ' · ' + r.actor),
        link(reasons[r.reason] || r.reason, () =>
          panel(
            r.label,
            form(
              select('reason', tr('Категория', 'Reason'), Object.entries(reasons), r.reason) +
                num('client', tr('Клиент · ID', 'Client ID'), r.guest) +
                num('campaign', tr('Акция · ID', 'Campaign ID'), r.campaign),
              (v) => save('gift-tag', { ...v, line: r.line }),
            ),
          ),
        ),
      ),
    )
  );
}
async function promos() {
  const data = await api('campaigns');
  return (
    button(
      tr('+ Акция', '+ Campaign'),
      () =>
        panel(
          tr('Новая акция', 'New campaign'),
          form(
            field('title', tr('Название', 'Title')) +
              group(
                field('start', tr('От', 'From'), from, 'date') + field('end', tr('До', 'To'), to, 'date'),
              ) +
              num('budget', tr('Бюджет', 'Budget')) +
              field('terms', tr('Условия', 'Terms')),
            (v) => save('campaign', v),
          ),
        ),
      'primary',
    ) +
    list(data.list, (p) =>
      block(
        '#' + p.id + ' · ' + p.title,
        hint(dt(p.start) + ' – ' + dt(p.end - 1) + ' · ' + p.terms) +
          [
            [tr('Выдано', 'Drinks'), p.units],
            [tr('Гости', 'Guests'), p.guests],
            [tr('Новые', 'New guests'), p.newGuests],
            ['14 ' + tr('дней', 'days'), p.r14 + ' / ' + p.d14],
            ['28 ' + tr('дней', 'days'), p.r28 + ' / ' + p.d28],
            [tr('Абонементы', 'Subscribers'), p.conversions],
            [tr('Доход', 'Receipts'), cash(p.revenue)],
            [tr('Закупки', 'Purchases'), cash(p.spend)],
            [tr('Себестоимость', 'Cost'), p.missing ? '—' : cash(p.cost)],
            [tr('Бюджет', 'Budget'), cash(p.budget)],
          ]
            .map(([k, v]) => row(esc(k), esc(v)))
            .join(''),
      ),
    )
  );
}
async function reports() {
  const f = await api('staff-finance', { start: from, end: to });
  const rows = (items, get) => table([tr('Дата', 'Date'), tr('Запись', 'Record'), 'VND'], items.map(get));
  return top(tr('Финансы','Financial reports')) + dates() + profit(f) +
    block(tr('Оплаты','Sales'),rows(f.sales, r=>[time(r.at),esc(r.items||r.title)+' · '+esc(r.method),cash(r.amount)]))+
    block(tr('Возвраты','Refunds'),rows(f.refunds,r=>[time(r.at),esc(r.reason),cash(-r.amount)]))+
    block(tr('Расходы','Expenses'),rows(f.expenses.filter(r=>r.day>=f.start),r=>[dt(r.day),esc(r.title),cash(r.amount)]));
}

async function sheet() {
  if (!me.owner) return unlock();
  const tab = currentTab('sheet', 'profit');
  const labels = {
    profit: tr('Прибыль', 'Profit'),
    sales: tr('Платежи', 'Sales'),
    gifts: tr('Бесплатно', 'Free drinks'),
    expenses: tr('Расходы', 'Expenses'),
    contacts: tr('Контакты', 'Contacts'),
    campaigns: tr('Акции', 'Campaigns'),
    reports: tr('Отчёты', 'Reports'),
    audit: tr('Журнал', 'Audit'),
  };
  const heading = top(tr('Владелец', 'Owner')) + tabs(labels, tab, (k) => go('sheet', k));
  if (tab === 'contacts') {
    const { counts: c, checks, missing } = await api('coverage');
    const labels = {
      booking_phone: tr('Телефоны из броней', 'Booking phones'),
      booking_telegram: tr('Telegram из броней', 'Booking Telegram'),
      profile_phone: tr('Телефоны в карточках', 'Profile phones'),
      profile_telegram: tr('Telegram в карточках', 'Profile Telegram'),
      profile_other: tr('Другие контакты', 'Other contacts'),
      profile_email: 'Email',
      telegram: tr('Привязки Telegram', 'Telegram links'),
      identity: tr('Данные для входа', 'Account contacts'),
      previous: tr('Прежние значения', 'Previous values'),
    };
    const total = checks.reduce((sum, r) => sum + r.expected, 0);
    const archived = checks.reduce((sum, r) => sum + r.archived, 0);
    return (
      heading +
      `<div class="highlight">${info(!total ? tr('Нет сохранённых контактов', 'No saved contacts') : missing ? tr('Не найдено', 'Missing') + ' · ' + missing : tr('Все сохранённые контакты найдены', 'All saved contacts found'), tr('Проверено значений', 'Values checked') + ' · ' + total)}</div>` +
      hint(
        tr(
          'Считаются все записи, включая повторные брони и архив. Подсказки из текста проверяйте отдельно.',
          'Each saved value counts, including repeat bookings and archived profiles. Check suggestions from free text separately.',
        ),
      ) +
      list(checks, (r) => row(esc(labels[r.category] || r.category), r.matched + ' / ' + r.expected)) +
      block(
        tr('Дополнительно', 'More details'),
        [
          [tr('Профили', 'Profiles'), c.clients],
          [tr('Значения в архиве', 'Values in archive'), archived],
          [tr('Брони без клиента', 'Bookings without a client'), c.unresolved],
          [tr('Связанные профили', 'Linked profiles'), c.linked],
          [tr('Абонементы без привязки', 'Unlinked passes'), c.orphanTerms],
          [tr('Анонимные платежи', 'Anonymous sales'), c.anonymousSales],
          [tr('Устройства в аккаунтах', 'Account devices'), c.accountDevices],
          [tr('Брони с данными устройств', 'Bookings with device data'), c.bookingDevices],
        ]
          .map(([k, v]) => row(esc(k), v))
          .join(''),
      ) +
      group(
        button(tr('К клиентам', 'Open Clients'), () => go('clients')) +
          link(
            q || filter !== 'all'
              ? tr('Результаты поиска CSV ↓', 'Filtered clients CSV ↓')
              : tr('Клиенты CSV ↓', 'Clients CSV ↓'),
            exportClients,
          ),
      )
    );
  }
  if (tab === 'campaigns') return heading + (await promos());
  if (tab === 'reports' || tab === 'audit') {
    const r = await api(tab === 'audit' ? 'audit' : 'notices');
    return (
      heading +
      (r.jobs?.length ? hint(r.jobs.length + tr(' задач в очереди', ' queued jobs')) : '') +
      list(r.rows, (i) =>
        block(
          time(i.at) + ' · ' + (i.action || i.title),
          info(i.actor || '', i.entity || '') + hint(i.body || i.detail),
        ),
      )
    );
  }
  const f = await api('finance', { start: from, end: to });
  return (
    heading +
    dates() +
    group(
      link('CSV ↓', async () => {
        const data = await api('finance', { start: from, end: to, export: true });
        csv(
          tab,
          tab === 'sales'
            ? [...data.sales, ...data.refunds.map((r) => ({ ...r, amount: -r.amount }))]
            : tab === 'gifts'
              ? data.gifts
              : tab === 'expenses'
                ? data.expenses
                : [Object.fromEntries(Object.entries(data).filter(([, v]) => typeof v === 'number'))],
        );
      }),
    ) +
    { sales: transactions, gifts: giftTable, expenses: expenseList, profit }[tab](f)
  );
}
async function more() {
  const item = (name, action) => button(name, action, 'row more-link');
  const head =
    top(tr('Ещё', 'More'), button(tr('Выйти', 'Sign out'), logout)) +
    '<div class="tools">' +
    (deskAccess() ? item(tr('Касса', 'Till'), () => go('till')) : '') +
    (stockAccess() ? item(tr('Учёт и закупки', 'Stock records and tools'), () => go('stock')) : '') +
    href(
      '/admin?classic=1',
      tr('Меню, промокоды, Telegram', 'Menu editor, promos, Telegram'),
      'row more-link',
    ) +
    item(tr('Финансовый отчёт','Financial reports'),()=>go('reports')) +
    sub(tr('Владелец', 'Owner')) +
    item(tr('Прибыль и отчёты', 'Profit and reports'), () => go('sheet')) +
    item(tr('Проверка контактов', 'Contact check'), () => go('sheet', 'contacts')) +
    '</div>';
  if (!me.owner)
    return (
      head +
      hint(tr('Для раздела владельца нужен суперпароль.', 'Owner tools require the super password.')) +
      hint(me.email)
    );
  const { settings: s, staff } = await api('settings');
  return (
    head +
    block(
      tr('Сотрудники и доступ', 'Staff and access'),
      list(staff, (r) =>
        block(
          '#' + r.id + ' · ' + r.email + '  ·  ' + (r.telegram_username || ''),
          form(
            ['desk', 'stock', 'buyer', 'reports']
              .map((key, j) =>
                check(
                  key,
                  [
                    tr('Ресепшен и касса', 'Reception and till'),
                    tr('Склад', 'Inventory'),
                    tr('Список закупок в Telegram', 'Shopping reminders'),
                    tr('Уведомления владельца в Telegram', 'Owner notifications'),
                  ][j],
                  r.office_roles.split(',').includes(key),
                ),
              )
              .join(''),
            (v) =>
              save('roles', { id: r.id, roles: ['desk', 'stock', 'buyer', 'reports'].filter((k) => v[k]) }),
          ),
        ),
      ) +
        block(
          tr('Создать аккаунт', 'Create account'),
          form(
            field('login', tr('Логин', 'Login')) +
              field(
                'temporaryPassword',
                tr('Временный пароль', 'Temporary password'),
                '',
                'password',
                'required',
              ) +
              field('superPassword', tr('Суперпароль', 'Super password'), '', 'password', 'required'),
            async (v) => {
              await legacy('admins/preset', v);
              await render();
            },
          ),
        ),
    ) +
    block(
      tr('Правила и бюджет', 'Rules and budgets'),
      form(
        group(
          num('weekly', tr('Неделя', 'Week'), s.weekly) + num('monthly', tr('Месяц', 'Month'), s.monthly),
        ) +
          group(
            num('threshold', tr('Согласование свыше', 'Approval over'), s.threshold ?? 200000) +
              num('base', tr('База для расчёта доплат', 'Top-up simulation base'), s.base || 55000),
          ) +
          block(
            tr('Месячные лимиты', 'Monthly limits'),
            group(
              Object.entries(catNames())
                .map(([k, v]) => num('cat_' + k, v, s.categoryLimits?.[k]))
                .join(''),
            ),
          ) +
          check(
            'average',
            tr('Средняя закупочная цена за 30 дней', 'Weighted cost over 30 days'),
            s.average,
          ) +
          check(
            'notifications',
            tr('Включить уведомления в Telegram', 'Enable Telegram notices'),
            s.notifications,
          ) +
          group(
            field('morning', tr('Список', 'Shopping'), s.morning || '08:00', 'time') +
              field('reminder', tr('Напоминание', 'Reminder'), s.reminder || '22:45', 'time') +
              field('evening', tr('Закрытие', 'Closing'), s.evening || '23:00', 'time') +
              field('reportTime', tr('Обзоры', 'Summaries'), s.reportTime || '09:00', 'time'),
          ),
        (v) =>
          save('configure', {
            ...v,
            categoryLimits: Object.fromEntries(Object.keys(catNames()).map((k) => [k, v['cat_' + k]])),
          }),
      ),
    ) +
    hint(me.email)
  );
}
document.documentElement.lang = ru ? 'ru' : 'en';
run(start);

function importPurchases(data) {
  const title = tr('Импорт закупок', 'Import purchases');
  panel(
    title,
    hint(
      tr(
        'Скопируйте строки из таблицы без заголовков. Разделитель — табуляция. Используйте постоянный код строки. Повторы пропускаются, изменённые строки блокируются.',
        'Paste tab-separated rows without headers. Keep a permanent source ID for each line. Exact repeats are skipped. Edited rows block the import.',
      ),
    ) +
      block(
        tr('Коды и упаковки', 'Item IDs and packs'),
        data.items.map((i) => row('#' + i.id + ' · ' + esc(i.name), esc(i.pack + ' ' + i.unit))).join(''),
      ) +
      form(
        `<label>${esc(tr('Код · Дата (ГГГГ-ММ-ДД) · Товар (ID) · Упаковки · Сумма ₫ · Поставщик · Размер упаковки · Примечание', 'Ref · Date (YYYY-MM-DD) · Item ID · Packs · Total ₫ · Supplier · Pack size · Note'))}
      <textarea name="rows" rows="10" spellcheck="false" required></textarea></label>`,
        async (v) => {
          const rows = v.rows
            .trim()
            .split(/\r?\n/)
            .map((line, i) => {
              const values = line.split('\t').map((x) => x.trim());
              if (values.length < 6 || values.length > 8)
                throw Error(tr('Проверьте строку ', 'Check row ') + (i + 1));
              const [ref, day, item, qty, amount, supplier, pack, note] = values;
              return {
                ref,
                day,
                item,
                qty: qty.replace(',', '.'),
                amount: amount.replace(/\s/g, ''),
                supplier,
                pack: pack?.replace(',', '.'),
                note,
              };
            });
          if (new Set(rows.map((r) => r.ref)).size !== rows.length)
            throw Error(tr('Повтор кода', 'Repeated source ID'));
          const batches = async (action) => {
            const all = [];
            for (let n = 0; n < rows.length; n += 15)
              all.push(...(await api(action, { rows: rows.slice(n, n + 15) })).rows);
            return all;
          };
          const preview = await batches('import-preview'),
            fresh = preview.filter((r) => !r.existing);
          panel(
            title,
            stats([
              [tr('Новые', 'New'), fresh.length],
              [tr('Повторы', 'Existing'), preview.length - fresh.length],
              [tr('Сумма', 'Total'), cash(fresh.reduce((n, r) => n + r.amount, 0))],
            ]) +
              (fresh.length
                ? button(
                    tr('Подтвердить импорт', 'Confirm import'),
                    async () => {
                      await batches('import-receipts');
                      await render();
                    },
                    'primary',
                  )
                : '') +
              preview.map((r) => row(info(r.name, r.ref), r.existing ? '—' : cash(r.amount))).join(''),
          );
        },
        tr('Проверить', 'Preview'),
      ),
  );
}
