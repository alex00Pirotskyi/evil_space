import { stockLabel, stockIcon } from './office_products.js';

const drawings = {
  milk: 'M10 16l6-8V4h16v4l6 8v27H10z M16 8h16M10 16h28M26 16l6-8M26 16v27M18 23c-2 3-4 5-4 7a4 4 0 008 0c0-2-2-4-4-7zM31 33h3M31 37h3',
  cream: 'M7 14h34v6H7zM10 20l3 21h22l3-21M14 8c4 0 8-2 9-5 6 9 11 4 13 11M12 26h24M13 35h22',
  juice:
    'M16 4h16v6H16zM17 10v4l-6 6v22h26V20l-6-6v-4M11 23h26M11 38h26M20 29a4.5 4.5 0 108 0l1-2-4 1-2-2-1 2-3-1z',
  orange:
    'M24 13a15 15 0 100 30 15 15 0 100-30zM24 13C21 5 30 3 37 5c-3 6-7 8-13 8zM24 13l-6-8M15 28a10 10 0 016-9M30 33h.1M34 29h.1',
  pineapple:
    'M12 26c0-7 5-11 12-11s12 4 12 11v7c0 7-5 11-12 11s-12-4-12-11zM19 15l-7-9c4 0 7 1 9 4l3-8 3 8c2-3 5-4 9-4l-7 9M14 20l19 20M22 16l14 15M12 30l13 14M34 20L15 40M26 16L12 31M36 30L23 44',
  lime: 'M6 24a18 18 0 1136 0 18 18 0 11-36 0M11 24a13 13 0 1126 0 13 13 0 11-26 0M24 11v26M11 24h26M15 15l18 18M15 33l18-18',
  banana: 'M33 5h5l-1 8c9 20-9 33-30 26l-3-4 3-3c15 1 25-5 26-19zM33 12l4 1M8 36c19 3 30-10 27-21',
  leaf: 'M24 43V23C13 26 5 17 6 7c10-1 19 4 18 16 0-12 8-20 19-19 1 12-7 20-19 19M24 34C18 35 9 33 6 25c10-3 16 3 18 9 3-8 11-13 18-9-3 8-11 11-18 9M13 13l11 10 12-12',
  herb: 'M13 43c8-13 18-22 24-36M19 34C3 28 6 12 18 8c8-3 19-2 22-4 3 18-3 36-21 30zM19 34l-2-15M25 25l10-4',
  ice: 'M7 15l18-9 16 8v20l-18 9-16-8zM7 15l16 8 18-9M23 23v20M12 23v8l5 2M28 26l7-4M18 15l7-4',
  beans:
    'M8 28C-2 19 13-1 23 6c13 9-5 32-15 22zM9 27C8 18 23 17 22 6M19 40c-9-10 13-26 21-16 8 9-12 26-21 16zM19 40c1-11 20-6 21-16',
  jar: 'M10 6h28v7H10zM13 13v4l-4 4v18q0 4 4 4h22q4 0 4-4V21l-4-4v-4M9 23h30M9 37h30M24 27a3 3 0 100 6 3 3 0 100-6',
  honey: 'M10 6h28v7H10zM13 13v4l-4 4v18q0 4 4 4h22q4 0 4-4V21l-4-4v-4M24 21l8 5v8l-8 5-8-5v-8z',
  coconut: 'M5 25c3 24 35 24 38 0M5 25a19 7 0 1038 0 19 7 0 10-38 0M14 25q10-6 20 0M25 25l5-18 9-3M14 34l4 4',
  cup: 'M8 10h32v5H8zM11 10l2-6h22l2 6M11 15l4 28h18l4-28M12 22h24l-2 14H14zM22 32c-4-3 0-8 4-6 4 3 0 8-4 6z',
  bottle: 'M18 5h12v6H18zM20 11v6q0 3-5 6l-3 2v18h24V25l-3-2q-5-3-5-6v-6M12 28h24M12 38h24M19 33h10',
  can: 'M14 5h20M15 5v4l-3 4v26l3 4h18l3-4V13l-3-4V5M12 14h24M12 37h24M18 23l11-4-10 12 11-4',
};
const icon = (i) =>
  !stockIcon(i.name)
    ? ''
    : `<svg class="inv-icon" aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${drawings[stockIcon(i.name)]}"/></svg>`;

export function inventoryPage({
  api,
  tr,
  esc,
  button,
  actor,
  form,
  top,
  hint,
  cash,
  toast,
  go,
  isOpen,
  generation,
}) {
  const label = (i) => tr(i.name, stockLabel(i.name, 'en'));
  const changes = new Map();
  let data,
    snapshot = '',
    owner,
    nonce,
    busy = false,
    refreshing = false,
    created;
  const root = () => (isOpen() ? document.querySelector('.inv') : null);
  const text = (s) => s.toLocaleLowerCase().replaceAll('ё', 'е');
  let missingOnly = false;
  const missing = (items) => items.filter((i) => i.onHand === 0);
  const inStock = () => tr('Всё в наличии', 'Everything is in stock');
  const round = (n) => Number(n.toFixed(3));
  const bought = () => [...changes.values()].filter((c) => c.change > 0);
  const newKey = () => {
    nonce = crypto.randomUUID();
  };
  function clear() {
    changes.clear();
    newKey();
  }
  function amount(value) {
    const s = value.trim();
    if (!/^(?:\d{1,10}|\d{1,3}(?:[.,\s]\d{3}){1,3})$/.test(s)) return 0;
    const n = Number(s.replace(/\D/g, ''));
    return n > 0 && n < 1e10 ? n : 0;
  }
  function step(item, by) {
    if (busy) return;
    const row = changes.get(item.id);
    const delta = row?.change || 0;
    // Minus undoes an addition first. Plus restores a partial pack before
    // starting a purchase. Only a positive net change needs a price.
    const next =
      by === 1 && delta < 0
        ? Math.min(0, round(delta + 1))
        : Math.max(-item.onHand, Math.min(9999, round(delta + by)));
    if (next === delta) return;
    toast('');
    if (next === 0) changes.delete(item.id);
    else
      changes.set(item.id, {
        item: item.id,
        before: item.onHand,
        change: next,
        name: label(item),
        price: row?.each && next > 0 ? row.price : '',
        each: next > 1 && !!row?.each,
      });
    newKey();
    paint();
  }
  function card(i) {
    const name = esc(label(i));
    const qty = (changes.get(i.id)?.change || 0) + i.onHand;
    return `<article class="inv-card" data-id="${i.id}" data-search="${esc(text(i.name + ' ' + label(i)))}">
      <div class="inv-product">${icon(i)}<strong>${name}</strong></div>
      <span class="inv-delta"></span>
      <div class="inv-step">
        <button type="button" data-step="-1" aria-label="${tr('Убавить', 'Decrease')} ${name}">−</button>
        <output aria-label="${name}">${round(qty)}</output>
        <button type="button" data-step="1" aria-label="${tr('Добавить', 'Increase')} ${name}">+</button>
      </div>
    </article>`;
  }
  function dockText() {
    if (!changes.size) return tr('Отправить список в Telegram', 'Send missing items to Telegram');
    const n = bought().length;
    if (!n) return tr('Сохранить', 'Save') + ' · ' + changes.size;
    return tr('Добавить', 'Add') + ' · ' + n;
  }
  function paint() {
    const el = root();
    if (!el) return;
    for (const tile of el.querySelectorAll('.inv-card')) {
      const i = data.byId.get(+tile.dataset.id);
      const delta = changes.get(i.id)?.change || 0;
      const value = round(i.onHand + delta);
      tile.classList.toggle('selected', !!delta);
      tile.querySelector('.inv-delta').textContent = delta ? (delta > 0 ? '+' : '−') + Math.abs(delta) : '';
      tile.querySelector('output').textContent = String(value);
      tile.querySelector('[data-step="-1"]').disabled = value <= 0;
      tile.querySelector('[data-step="1"]').disabled = delta >= 9999;
    }
    el.querySelector('.inv-reset').hidden = !changes.size;
    el.querySelector('.inv-apply').textContent = dockText();
    el.querySelector('.inv-dock').hidden = !changes.size && !data.missingCount;
    el.querySelector('.inv-apply').classList.toggle('inv-share', !changes.size);
    filterCards();
  }

  // Filter by saved balances so a tap on + never makes the current row disappear.
  function filterCards() {
    const el = root();
    if (!el) return;
    const term = text(el.querySelector('#inv-search')?.value.trim() || '');
    let any = false;
    for (const card of el.querySelectorAll('.inv-card')) {
      const item = data.byId.get(+card.dataset.id);
      card.hidden = (missingOnly && item.onHand !== 0) || !card.dataset.search.includes(term);
      if (!card.hidden) any = true;
    }
    const empty = el.querySelector('#inv-none');
    empty.hidden = any;
    empty.textContent = !data.byId.size
      ? tr('Добавьте первый товар', 'Add your first item')
      : missingOnly && !data.missingCount
        ? inStock()
        : tr('Не найдено', 'No matches');
    el.querySelector('.inv-guide').hidden = !any;
    for (const [index, btn] of el.querySelectorAll('.inv-switch button').entries()) {
      const active = missingOnly === (index === 1);
      btn.classList.toggle('on', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }
  function filter(missing) {
    missingOnly = missing;
    const search = root().querySelector('#inv-search');
    if (search) search.value = '';
    filterCards();
  }

  document.addEventListener('click', (ev) => {
    const btn = ev.target.closest('.inv [data-step]');
    if (!btn || !root()) return;
    step(data.byId.get(+btn.closest('.inv-card').dataset.id), +btn.dataset.step);
  });
  document.addEventListener('input', (ev) => {
    if (ev.target.id === 'inv-search') filterCards();
  });
  function popup(title, body) {
    const el = root().querySelector('dialog');
    el.innerHTML = `<h2 id="inv-dialog-title">${esc(title)}</h2>${body}`;
    el.oncancel = (ev) => {
      if (busy) ev.preventDefault();
    };
    el.showModal();
    el.querySelector('input')?.focus();
    return el;
  }
  const cancel = () =>
    button(tr('Отмена', 'Cancel'), () => root()?.querySelector('dialog')?.close(), 'plain');
  const errorField = '<div class="inv-error" role="alert"></div>';
  function addItem() {
    if (busy) return;
    const dialog = popup(
      tr('Новый товар', 'New item'),
      form(
        `<label>${tr('Название', 'Name')}<input name="name" maxlength="110" autocomplete="off" required></label>${errorField}`,
        async (v, el) => {
          const name = v.name.trim().replace(/\s+/g, ' ');
          if (busy || !name) return;
          if ([...data.byId.values()].some((i) => text(label(i)) === text(name))) {
            el.querySelector('.inv-error').textContent = tr(
              'Такой товар уже есть',
              'This item already exists',
            );
            el.elements.name.focus();
            return;
          }
          const version = generation();
          busy = true;
          el.inert = true;
          try {
            await api('inventory-new', { name, nonce: v.nonce });
            if (generation() !== version || !root()) return;
            created = name;
            missingOnly = false;
            dialog.close();
            await go('inventory');
          } catch (err) {
            el.querySelector('.inv-error').textContent =
              err.status === 409 ? tr('Такой товар уже есть', 'This item already exists') : err.message;
          } finally {
            busy = false;
            el.inert = false;
          }
        },
        tr('Добавить', 'Add item'),
        cancel(),
      ),
    );
  }

  async function shareMissing() {
    if (busy || changes.size) return;
    const version = generation();
    busy = true;
    try {
      const { recipients, state } = await api('inventory-recipients');
      if (version !== generation() || !root()) return;

      const rows = recipients
        .map((r) => {
          const who = r.name + (r.self ? tr(' (вы)', ' (you)') : '');
          const send = button(
            tr('Отправить', 'Send'),
            () => sendMissing(r),
            'primary',
            `aria-label="${esc(tr('Отправить · ', 'Send to ') + who)}"`,
          );
          return `<div class="inv-recipient"><div><strong>${esc(who)}</strong>
          ${r.handle ? `<small>${esc(r.handle)}</small>` : ''}</div>${send}</div>`;
        })
        .join('');
      const empty =
        state === 'unavailable'
          ? tr('Бот Telegram не подключён.', 'The Telegram bot is unavailable.')
          : tr(
              'Нет получателей. Сотруднику с доступом к складу или закупкам нужно подключить Telegram и включить «Покупки» в разделе «Ещё».',
              'No recipients yet. Staff with inventory or buyer access can link Telegram and enable Purchases under More.',
            );
      const dialog = popup(
        tr('Кому отправить?', 'Send via Telegram'),
        `<div class="inv-recipients">${rows || hint(empty)}</div>
         <div class="inv-feedback" role="status"></div>
         ${button(tr('Закрыть', 'Close'), () => dialog.close(), 'plain inv-close', 'autofocus')}`,
      );
      dialog.scrollTop = 0;
    } finally {
      busy = false;
    }
  }

  async function sendMissing(recipient) {
    if (busy || changes.size) return;
    const dialog = root()?.querySelector('dialog[open]');
    if (!dialog) return;
    const version = generation();
    const status = dialog.querySelector('.inv-feedback');
    const name = recipient.handle || recipient.name;
    busy = true;
    dialog.inert = true;
    status.textContent = tr('Отправка…', 'Sending…');
    status.scrollIntoView({ block: 'nearest' });
    let state;
    try {
      ({ state } = await api('inventory-send', { recipient: recipient.key, nonce: crypto.randomUUID() }));
    } catch (error) {
      state = error.status === 409 ? 'changed' : error.status === 403 ? 'unavailable' : 'uncertain';
    } finally {
      busy = false;
      dialog.inert = false;
    }
    if (version !== generation() || !dialog.isConnected) return;
    if (state === 'sent' || state === 'empty') {
      dialog.close();
      toast(state === 'sent' ? tr('Отправлено · ', 'Sent to ') + name : inStock());
      await go('inventory');
      return;
    }
    // Do not retry an unconfirmed delivery. Only the person using the desk can send again.
    dialog.querySelector('.inv-recipients').hidden = true;
    status.textContent =
      {
        changed: tr('Получатель изменился. Откройте список заново.', 'Recipient changed. Reopen the list.'),
        failed:
          tr(
            'Не отправлено. Проверьте подключение к боту · ',
            'Telegram declined the message. Check the bot connection for ',
          ) + name,
        unavailable: tr('Бот Telegram недоступен.', 'Telegram is unavailable.'),
      }[state] ||
      tr(
        `Нет подтверждения. Уточните у ${name} перед повторной отправкой.`,
        `Delivery unconfirmed. Check with ${name} before sending again.`,
      );
    dialog.querySelector('.inv-close').focus();
  }
  async function save(lines, confirm = false) {
    if (busy) return;
    const version = generation();
    const el = root();
    const dialog = el.querySelector('dialog');
    const frozen = dialog.open ? dialog : el;
    busy = true;
    frozen.inert = true;
    try {
      const result = await api('inventory-save', { lines, nonce, confirm });
      if (generation() !== version || !root()) return;
      if (result.warnings?.length) return result.warnings;
      const pending = result.state === 'pending';
      missingOnly = false;
      clear();
      dialog.close();
      toast(
        pending
          ? tr('Сохранено · на проверке у владельца', 'Saved · awaiting owner review')
          : tr('Остатки обновлены', 'Inventory updated'),
      );
      await go('inventory');
    } catch (err) {
      if (generation() !== version || !root()) return;
      if (err.status === 409) {
        clear();
        dialog.close();
        await go('inventory');
        toast(
          tr(
            'Остатки изменились. Проверьте количество и повторите.',
            'Stock changed. Check the new counts and try again.',
          ),
        );
      } else if (dialog.open) {
        const message = dialog.querySelector('.inv-error');
        message.textContent = err.message;
        message.scrollIntoView({ block: 'center' });
      } else throw err;
    } finally {
      busy = false;
      frozen.inert = false;
    }
  }
  function lines() {
    return [...changes.values()].map(({ item, before, change, price, each }) => ({
      item,
      before,
      change,
      ...(change > 0 ? { [each ? 'unitPrice' : 'amount']: amount(price) } : {}),
    }));
  }
  function lineTotal(c) {
    const total = amount(c.price) * (c.each ? c.change : 1);
    return total < 1e10 ? total : 0;
  }
  function priceField(c, index, count) {
    const choice = (each, title) =>
      `<label><input type="radio" name="basis${c.item}" value="${each ? 'each' : 'total'}" ${c.each === each ? 'checked' : ''}><span>${title}</span></label>`;
    const modes =
      c.change === 1
        ? ''
        : `<div class="inv-pricing">
        <div class="inv-basis" role="group" aria-label="${esc(c.name)}">
          ${choice(false, tr('За все', 'Total'))}${choice(true, tr('За штуку', 'Each'))}
        </div>
        <output id="sum${c.item}"></output>
      </div>`;
    return `<div class="inv-price-row">
      <label class="inv-amount">
        <span>${esc(c.name)} <b>× ${c.change}</b></span>
        <input name="p${c.item}" type="text" inputmode="numeric" enterkeyhint="${index + 1 < count ? 'next' : 'done'}" autocomplete="off" placeholder="0 ₫" maxlength="14" required value="${esc(c.price)}">
      </label>${modes}
    </div>`;
  }
  function apply() {
    if (busy) return;
    if (!changes.size) return shareMissing();
    const added = bought();
    if (!added.length) return save(lines());
    const used = [...changes.values()].filter((c) => c.change < 0);
    const fields = added.map((c, index) => priceField(c, index, added.length)).join('');
    const also = used.length
      ? hint(tr('Расход · ', 'Used · ') + used.map((c) => c.name + ' × ' + Math.abs(c.change)).join(', '))
      : '';
    let confirm = false;
    const submit = async (v, el) => {
      for (const c of added) {
        c.price = v['p' + c.item];
        c.each = v['basis' + c.item] === 'each';
        if (!lineTotal(c)) {
          el.querySelector('.inv-error').textContent = tr(
            'Введите цену в донгах для каждого товара.',
            'Enter a price in VND for every item.',
          );
          el.elements['p' + c.item].focus();
          return;
        }
      }
      const warnings = await save(lines(), confirm);
      if (warnings) {
        confirm = true;
        const warning = warnings
          .map((w) => {
            const [kind, ...rest] = w.split(' · ');
            const reason =
              kind === 'Цена +30%'
                ? tr('Цена выросла на 30% или больше', 'Price up 30% or more')
                : kind === 'Повтор'
                  ? tr('Возможный повтор', 'Possible duplicate')
                  : kind;
            return rest.length ? reason + ' · ' + label({ name: rest.join(' · ') }) : reason;
          })
          .join('\n');
        const message = el.querySelector('.inv-error');
        message.textContent = warning;
        message.scrollIntoView({ block: 'center' });
        el.querySelector('button.primary').textContent = tr('Подтвердить', 'Confirm');
      }
    };
    const dialog = popup(
      tr('Цены в донгах', 'Prices in VND'),
      form(
        `<div class="inv-prices">${fields}</div>${also}${errorField}`,
        submit,
        tr('Сохранить', 'Save'),
        cancel(),
      ),
    );
    const el = dialog.querySelector('form');
    el.onkeydown = (ev) => {
      if (ev.key !== 'Enter' || ev.isComposing || ev.target.type !== 'text') return;
      const next = ev.target.closest('.inv-price-row').nextElementSibling;
      if (!next) return;
      ev.preventDefault();
      next.querySelector('input').focus();
    };
    el.oninput = () => {
      confirm = false;
      el.querySelector('.inv-error').textContent = '';
      let total = 0;
      for (const c of added) {
        c.price = el.elements['p' + c.item].value;
        c.each = el.elements['basis' + c.item]?.value === 'each';
        const sum = lineTotal(c);
        const preview = el.querySelector('#sum' + c.item);
        if (preview) preview.textContent = c.each && sum ? '= ' + cash(sum) : '';
        total += sum;
      }
      el.querySelector('button.primary').textContent =
        tr('Сохранить', 'Save') + (total ? ' · ' + cash(total) : '');
    };
    el.oninput();
  }

  const idle = () =>
    root() &&
    !document.hidden &&
    !busy &&
    !changes.size &&
    !root().querySelector('dialog[open]') &&
    !root().querySelector('#inv-search')?.value;
  async function refresh() {
    if (refreshing || !idle()) return;
    refreshing = true;
    const version = generation();
    try {
      const next = await api('inventory-items');
      if (version === generation() && idle() && snapshot !== JSON.stringify(next)) await go('inventory');
    } catch {
      /* Keep the last saved view until the next refresh. */
    } finally {
      refreshing = false;
    }
  }
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('focus', refresh);
  setInterval(refresh, 30000);
  return async function inventory() {
    const version = generation();
    if (owner !== actor()) {
      owner = actor();
      missingOnly = false;
      clear();
      created = null;
    }
    const response = await api('inventory-items');
    if (version !== generation()) return '';
    snapshot = JSON.stringify(response);
    const { items } = response;
    data = { byId: new Map(items.map((i) => [i.id, i])), missingCount: missing(items).length };
    if (
      [...changes.values()].some((c) => {
        const i = data.byId.get(c.item);
        return !i || i.onHand !== c.before;
      })
    ) {
      clear();
      toast(
        tr(
          'Остатки обновлены другим сотрудником. Проверьте количество.',
          'Stock changed on another device. Check the new counts.',
        ),
      );
    }
    for (const c of changes.values()) c.name = label(data.byId.get(c.item));
    const title = top(
      tr('Склад', 'Inventory'),
      button(tr('+ Новый товар', '+ New item'), addItem, 'inv-new'),
    );
    const switcher = `<div class="inv-switch">
      ${button(tr('Все', 'All'), () => filter(false))}
      ${button(tr('Нет в наличии', 'Out of stock') + ' · ' + data.missingCount, () => filter(true))}
    </div>`;
    const search = items.length
      ? `<input id="inv-search" type="search" autocomplete="off" placeholder="${tr('Поиск', 'Find an item')}" aria-label="${tr('Найти товар', 'Find an item')}">`
      : '';
    const grid = `<p class="hint inv-guide">${tr('Плюс для покупки, минус для расхода.', 'Tap + to buy or − to use.')}</p>
       <div class="inv-grid">${items.map(card).join('')}</div>
       <p id="inv-none" class="hint" hidden></p>`;
    const dock = `<div class="inv-dock">
      ${button(
        tr('Сбросить', 'Reset'),
        () => {
          clear();
          paint();
        },
        'plain inv-reset',
        changes.size ? '' : 'hidden',
      )}
      ${button(dockText(), apply, 'primary inv-apply')}
    </div>`;
    requestAnimationFrame(() => {
      if (generation() !== version || !root()) return;
      paint();
      if (created) {
        const i = items.find((i) => i.name === created);
        const card = root().querySelector(`.inv-card[data-id="${i?.id}"]`);
        if (card) {
          card.classList.add('fresh');
          card.scrollIntoView({ block: 'center' });
        }
        created = null;
      }
    });
    return `<div class="inv">${title}<div class="inv-bar">${switcher}${search}</div>
      ${grid}${dock}<dialog aria-labelledby="inv-dialog-title"></dialog></div>`;
  };
}
