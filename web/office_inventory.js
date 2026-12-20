// Exact catalogue names keep renamed and newly added products under staff control.
const products = new Map([
  ['Молоко Далат', ['Dalat milk', 'milk']],
  ['Сливки Браво', ['Bravo cream', 'cream']],
  ['Гранатовый сок', ['Pomegranate juice', 'juice']],
  ['Апельсин', ['Orange', 'orange']],
  ['Ананас', ['Pineapple', 'pineapple']],
  ['Лайм', ['Lime', 'lime']],
  ['Банан', ['Banana', 'banana']],
  ['Мята', ['Mint', 'leaf']],
  ['Базилик', ['Basil', 'herb']],
  ['Лёд Moonmilk', ['Moonmilk ice', 'ice']],
  ['Кофе в зёрнах', ['Coffee beans', 'beans']],
  ['Малиновый джем', ['Raspberry jam', 'jar']],
  ['Клубничный джем', ['Strawberry jam', 'jar']],
  ['Персиковый джем', ['Peach jam', 'jar']],
  ['Арахисовая паста', ['Peanut butter', 'jar']],
  ['Тхина', ['Tahini', 'jar']],
  ['Крем-чиз', ['Cream cheese', 'cream']],
  ['Мёд', ['Honey', 'honey']],
  ['Кокосовое молоко', ['Coconut milk', 'coconut']],
  ['Стаканчик', ['Cups', 'cup']],
  ['Сироп Monin', ['Monin syrup', 'bottle']],
  ['Тоник Schweppes', ['Schweppes tonic', 'can']],
]);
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
  !products.has(i.name)
    ? ''
    : `<svg class="inv-icon" aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${drawings[products.get(i.name)[1]]}"/></svg>`;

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
  currentTab,
  go,
  isOpen,
  generation,
}) {
  const label = (i) => tr(i.name, products.get(i.name)?.[0] || i.name);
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
  const listing = () => currentTab('inventory', 'stock') === 'list';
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
        : Math.max(listing() ? 0 : -item.onHand, Math.min(9999, round(delta + by)));
    if (next === delta) return;
    toast('');
    if (next === 0) changes.delete(item.id);
    else
      changes.set(item.id, {
        item: item.id,
        before: item.onHand,
        request: item.request,
        change: next,
        name: label(item),
        price: '',
      });
    newKey();
    paint();
  }
  function card(i) {
    const name = esc(label(i));
    const qty = (changes.get(i.id)?.change || 0) + (listing() ? 0 : i.onHand);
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
    if (!changes.size) return tr('Создать список покупок', 'Create shopping list');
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
      const value = round((listing() ? 0 : i.onHand) + delta);
      tile.classList.toggle('selected', !!delta);
      tile.querySelector('.inv-delta').textContent =
        delta && !listing() ? (delta > 0 ? '+' : '−') + Math.abs(delta) : '';
      tile.querySelector('output').textContent = String(value);
      tile.querySelector('[data-step="-1"]').disabled = value <= 0;
      tile.querySelector('[data-step="1"]').disabled = delta >= 9999;
    }
    el.querySelector('.inv-reset').hidden = !changes.size;
    el.querySelector('.inv-apply').textContent = dockText();
    el.querySelector('.inv-dock').hidden = listing() && !changes.size;
    const generateButton = el.querySelector('.inv-empty .primary');
    if (generateButton) generateButton.hidden = !!changes.size;
  }

  document.addEventListener('click', (ev) => {
    const btn = ev.target.closest('.inv [data-step]');
    if (!btn || !root()) return;
    step(data.byId.get(+btn.closest('.inv-card').dataset.id), +btn.dataset.step);
  });
  document.addEventListener('input', (ev) => {
    if (ev.target.id !== 'inv-search') return;
    const term = text(ev.target.value.trim());
    let any = false;
    for (const card of document.querySelectorAll('.inv-card')) {
      card.hidden = !card.dataset.search.includes(term);
      if (!card.hidden) any = true;
    }
    document.querySelector('#inv-none').hidden = any;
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
            dialog.close();
            await go('inventory', 'stock');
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

  async function generate() {
    if (busy) return;
    const version = generation();
    busy = true;
    try {
      await api('inventory-list', { nonce: crypto.randomUUID() });
      if (generation() === version && root()) await go('inventory', 'list');
    } finally {
      busy = false;
    }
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
      clear();
      dialog.close();
      toast(
        pending
          ? tr('Сохранено · на проверке у владельца', 'Saved · awaiting owner review')
          : tr('Остатки обновлены', 'Inventory updated'),
      );
      await go('inventory', 'stock');
    } catch (err) {
      if (generation() !== version || !root()) return;
      if (err.status === 409) {
        clear();
        dialog.close();
        await go('inventory', 'stock');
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
    return [...changes.values()].map(({ item, before, change, request, price }) => ({
      item,
      before,
      change,
      request,
      ...(change > 0 ? { amount: amount(price) } : {}),
    }));
  }
  function apply() {
    if (busy) return;
    if (!changes.size) return generate();
    const added = bought();
    if (!added.length) return save(lines());
    const used = [...changes.values()].filter((c) => c.change < 0);
    const fields = added
      .map(
        (c, index) => `<label class="inv-price-row">
      <span>${esc(c.name)} <b>× ${c.change}</b></span>
      <input name="p${c.item}" type="text" inputmode="numeric" enterkeyhint="${index + 1 < added.length ? 'next' : 'done'}" autocomplete="off" placeholder="0 ₫" maxlength="14" required value="${esc(c.price)}">
    </label>`,
      )
      .join('');
    const also = used.length
      ? hint(tr('Расход · ', 'Used · ') + used.map((c) => c.name + ' × ' + Math.abs(c.change)).join(', '))
      : '';
    let confirm = false;
    const submit = async (v, el) => {
      for (const c of added) {
        c.price = v['p' + c.item];
        if (!amount(c.price)) {
          el.querySelector('.inv-error').textContent = tr(
            'Введите сумму в донгах для каждого товара.',
            'Enter a total in VND for every item.',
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
      tr('Стоимость покупки', 'Purchase prices'),
      form(
        hint(
          tr('Введите общую сумму за каждый товар в донгах.', 'Enter the total paid for each row in VND.'),
        ) + `<div class="inv-prices">${fields}</div>${also}${errorField}`,
        submit,
        tr('Сохранить', 'Save'),
        cancel(),
      ),
    );
    const el = dialog.querySelector('form');
    el.onkeydown = (ev) => {
      if (ev.key !== 'Enter' || ev.isComposing || ev.target.tagName !== 'INPUT') return;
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
        total += amount(c.price);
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
      const next = await api('shopping');
      if (version === generation() && idle() && snapshot !== JSON.stringify(next))
        await go('inventory', listing() ? 'list' : 'stock');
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
      clear();
      created = null;
    }
    const response = await api('shopping');
    if (version !== generation()) return '';
    snapshot = JSON.stringify(response);
    const pending = new Map(response.open.map((r) => [r.item, r.id]));
    const items = response.items.map((i) => ({ ...i, request: pending.get(i.id) || null }));
    data = { byId: new Map(items.map((i) => [i.id, i])) };
    if (
      [...changes.values()].some((c) => {
        const i = data.byId.get(c.item);
        return !i || i.onHand !== c.before || i.request !== c.request;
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
    const list = listing();
    const rows = list ? response.open.map((r) => data.byId.get(r.item)).filter(Boolean) : items;
    const title = top(
      tr('Склад', 'Inventory'),
      button(tr('+ Новый товар', '+ New item'), addItem, 'inv-new'),
    );
    const tab = (k, name, on) =>
      button(name, () => go('inventory', k), on ? 'on' : '', on ? 'aria-current="page"' : '');
    const switcher = `<div class="inv-switch">
      ${tab('stock', tr('В наличии', 'On hand'), !list)}
      ${tab('list', tr('Список покупок', 'Shopping list') + (pending.size ? ' · ' + pending.size : ''), list)}
    </div>`;
    const search = rows.length
      ? `<input id="inv-search" type="search" autocomplete="off" placeholder="${tr('Поиск', 'Find an item')}" aria-label="${tr('Найти товар', 'Find an item')}">`
      : '';
    const guide = list
      ? tr('Нажмите + для каждого купленного товара.', 'Tap + for each item you bought.')
      : tr('Плюс для покупки, минус для расхода.', 'Tap + to buy or − to use.');
    const needList = items.some((i) => i.onHand === 0);
    const empty = !items.length
      ? tr('Добавьте первый товар', 'Add your first item')
      : needList
        ? tr('Список пуст', 'Your list is empty')
        : tr('Всё в наличии', 'Everything is in stock');
    const generateButton = () =>
      button(tr('Создать список покупок', 'Create shopping list'), generate, 'primary');
    const grid = rows.length
      ? `${hint(guide)}<div class="inv-grid">${rows.map(card).join('')}</div>
       <p id="inv-none" class="hint" hidden>${tr('Не найдено', 'No matches')}</p>`
      : `<div class="inv-empty">${hint(empty)}${list && needList ? generateButton() : ''}</div>`;
    const done =
      list && response.bought.length
        ? `<h3>${tr('Куплено сегодня', 'Bought today')}</h3>${response.bought.map((i) => `<div class="inv-done"><span>✓ &nbsp;${esc(label(i))} × ${i.qty}</span><small>${i.amount ? cash(i.amount) : ''}${i.state === 'pending' ? ' · ' + tr('На проверке', 'In review') : ''}</small></div>`).join('')}`
        : '';
    const dock = `<div class="inv-dock" ${list && !changes.size ? 'hidden' : ''}>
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
      ${grid}${done}${dock}<dialog aria-labelledby="inv-dialog-title"></dialog></div>`;
  };
}
