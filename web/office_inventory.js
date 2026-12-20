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
  box: 'M6 14l18-9 18 9v20l-18 9-18-9zM6 14l18 9 18-9M24 23v20M15 10l18 9v8',
};
const icon = (i) =>
  `<svg class="inv-icon" aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${drawings[products.get(i.name)?.[1]] || drawings.box}"/></svg>`;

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
  const picks = new Map();
  let batch,
    refreshing = false;
  const changed = () => {
    batch = crypto.randomUUID();
  };
  let draftOwner;
  const active = () => isOpen() && document.querySelector('.inv');
  const text = (s) => s.toLocaleLowerCase().replaceAll('ё', 'е');
  function pickCard(i, onList) {
    const qty = picks.get(i.id) || 0;
    const name = esc(label(i));
    const attrs = `data-item="${i.id}" data-search="${esc(text(i.name + ' ' + label(i)))}"`;
    if (onList)
      return `<div class="inv-card listed" ${attrs}>${icon(i)}<span>${name}</span><small>${tr('В списке', 'On list')}</small></div>`;
    return `<div class="inv-card" ${attrs}>
      <button type="button" aria-pressed="${!!qty}" class="inv-tile" data-pick="toggle">
        ${icon(i)}<span>${name}</span>
      </button>
      <div class="inv-step" ${qty ? '' : 'hidden'}>
        <button type="button" data-pick="less" aria-label="${tr('Меньше', 'Less')} ${name}">−</button>
        <output>${qty}</output>
        <button type="button" data-pick="more" aria-label="${tr('Больше', 'More')} ${name}">+</button>
      </div>
    </div>`;
  }
  function getLabel() {
    return tr('Составить список', 'Get shopping list') + (picks.size ? ' · ' + picks.size : '');
  }
  function picker(data) {
    const open = new Set(data.open.map((r) => r.item));
    const available = data.items.filter((i) => !open.has(i.id));
    const waiting = data.items.filter((i) => open.has(i.id));
    const publish = async () => {
      if (!picks.size) return;
      const lines = Array.from(picks, ([item, qty]) => ({ item, qty }));
      const version = generation(),
        nonce = batch;
      const grid = document.querySelector('.inv-grid');
      grid.inert = true;
      try {
        await api('shopping-add', { lines, nonce });
        if (nonce === batch) picks.clear();
        if (isOpen() && generation() === version) await go('inventory', 'list');
      } finally {
        grid.inert = false;
      }
    };
    const message = available.length
      ? tr('Нажмите на то, что нужно купить.', 'Tap what you need to buy.')
      : tr('Всё уже в списке.', 'Everything is on the list.');
    return `<div class="inv-guide">${hint(message)}
      <input id="inv-search" type="search" autocomplete="off" placeholder="${tr('Поиск', 'Find an item')}" aria-label="${tr('Найти товар', 'Find an item')}"></div>
      <div class="inv-grid">${available.map((i) => pickCard(i, false)).join('')}${waiting.map((i) => pickCard(i, true)).join('')}</div>
      <p class="hint" id="inv-none" hidden>${tr('Не найдено', 'No matches')}</p>
      <div class="inv-dock">${button(getLabel(), publish, 'primary inv-publish', picks.size ? '' : 'disabled')}</div>`;
  }
  document.addEventListener('input', (ev) => {
    if (ev.target.id !== 'inv-search') return;
    const value = text(ev.target.value.trim());
    let count = 0;
    for (const tile of document.querySelectorAll('.inv-card')) {
      tile.hidden = !tile.dataset.search.includes(value);
      if (!tile.hidden) count++;
    }
    document.querySelector('#inv-none').hidden = !!count;
  });
  document.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-pick]');
    if (!btn) return;
    const card = btn.closest('.inv-card'),
      key = Number(card.dataset.item);
    const qty = picks.get(key) || 0;
    const next =
      btn.dataset.pick === 'toggle'
        ? qty
          ? 0
          : 1
        : Math.min(9999, qty + (btn.dataset.pick === 'more' ? 1 : -1));
    if (next) picks.set(key, next);
    else picks.delete(key);
    changed();
    card.querySelector('.inv-tile').setAttribute('aria-pressed', String(!!next));
    card.querySelector('.inv-step').hidden = !next;
    card.querySelector('output').textContent = String(next);
    const publish = document.querySelector('.inv-publish');
    publish.disabled = !picks.size;
    publish.textContent = getLabel();
  });

  function parsePrice(input) {
    const s = input.trim();
    if (!/^(?:\d{1,10}|\d{1,3}(?:[.,\s]\d{3}){1,3})$/.test(s)) return 0;
    const n = Number(s.replace(/\D/g, ''));
    return n > 0 && n < 1e10 ? n : 0;
  }
  async function update(action, body) {
    const version = generation();
    try {
      const result = await api(action, body);
      if (generation() === version && isOpen() && !result.warnings?.length) {
        if (result.state === 'pending')
          toast(tr('Куплено · на проверке у владельца', 'Bought · awaiting owner review'));
        await go('inventory', 'list');
      }
      return result;
    } catch (error) {
      if (error.status !== 409) throw error;
      if (isOpen() && generation() === version) await go('inventory', 'list');
      toast(tr('Список изменился. Проверьте его ещё раз.', 'The list changed. Please check it again.'));
      return {};
    }
  }
  function startPrice(row) {
    const target = document.querySelector(`.inv-line[data-id="${row.id}"]`);
    if (!target) return;
    const slot = target.querySelector('.inv-input');
    const resetButton = (row) => {
      const btn = row.querySelector('.inv-plus');
      btn.setAttribute('aria-expanded', 'false');
      btn.textContent = '+';
      btn.setAttribute('aria-label', btn.dataset.priceLabel);
    };
    const close = () => {
      slot.replaceChildren();
      resetButton(target);
    };
    if (slot.childElementCount) {
      close();
      return;
    }
    const other = document.querySelector('.inv-input form');
    if (other) {
      if (other.elements.amount.value) {
        other.elements.amount.focus();
        toast(tr('Сначала сохраните цену или нажмите «Отмена».', 'Save this price or tap Cancel first.'));
        return;
      }
      resetButton(other.closest('.inv-line'));
      other.remove();
    }
    let confirmed = '';
    const buyText = tr('Куплено', 'Bought');
    const submit = async (v, el) => {
      const amount = parsePrice(v.amount);
      if (!amount) {
        toast(tr('Введите сумму в донгах, например 45000.', 'Enter the total in đồng, for example 45000.'));
        el.elements.amount.focus();
        return;
      }
      const key = v.qty + '-' + amount;
      el.inert = true;
      try {
        const result = await update('shopping-buy', {
          id: row.id,
          qty: Number(v.qty),
          amount,
          nonce: v.nonce,
          confirm: confirmed === key,
        });
        if (result.warnings?.length) {
          confirmed = key;
          const duplicate = result.warnings.some((w) => w.startsWith('Повтор'));
          const warning = duplicate
            ? tr(
                'Такую покупку недавно записали. Это ещё одна?',
                'A similar purchase was just saved. Is this another one?',
              )
            : tr(
                'Цена выше обычной на 30% или больше. Всё верно?',
                'Price is at least 30% higher than usual. Is it correct?',
              );
          el.querySelector('.inv-warning').textContent = warning;
          el.querySelector('button.primary').textContent =
            tr('Подтвердить', 'Confirm') + ' · ' + cash(amount);
        }
      } finally {
        el.inert = false;
      }
    };
    const fields = `<div class="inv-cost">
      <label>${tr('Сумма за всё, ₫', 'Total price, ₫')}<input name="amount" type="text" required inputmode="numeric" autocomplete="off" placeholder="0" maxlength="14"></label>
      <label>${tr('Кол-во', 'Qty')}<input type="number" inputmode="numeric" min="1" max="9999" required name="qty" value="${row.qty}"></label>
      </div><span class="inv-warning" role="status"></span>`;
    slot.innerHTML = form(fields, submit, buyText, button(tr('Отмена', 'Cancel'), close, 'plain'));
    const toggle = target.querySelector('.inv-plus');
    toggle.dataset.priceLabel = toggle.getAttribute('aria-label');
    toggle.setAttribute('aria-label', tr('Закрыть', 'Close'));
    toggle.textContent = '×';
    toggle.setAttribute('aria-expanded', 'true');
    const el = slot.querySelector('form');
    el.oninput = () => {
      confirmed = '';
      el.querySelector('.inv-warning').textContent = '';
      const amount = parsePrice(el.elements.amount.value);
      el.querySelector('button.primary').textContent = buyText + (amount ? ' · ' + cash(amount) : '');
    };
    el.elements.amount.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'nearest' });
  }
  function itemText(i) {
    return `${icon(i)}<span class="inv-name">${esc(label(i))}<small>× ${i.qty}</small></span>`;
  }
  function shoppingList(data, edit) {
    const remaining = data.open.length;
    const line = (i) => {
      const control = edit
        ? button(
            tr('Убрать', 'Remove'),
            () => update('shopping-remove', { id: i.id, nonce: crypto.randomUUID() }),
            'plain',
          )
        : button(
            '+',
            () => startPrice(i),
            'primary inv-plus',
            `aria-expanded="false" aria-label="${tr('Ввести цену', 'Enter price for')} ${esc(label(i))}"`,
          );
      return `<div class="inv-line" data-id="${i.id}"><div class="inv-row">${itemText(i)}${control}</div><div class="inv-input"></div></div>`;
    };
    const done = (i) =>
      `<div class="inv-row done">${itemText(i)}<small>${i.amount ? cash(i.amount) : ''}${i.state === 'pending' ? '<br>' + tr('На проверке', 'In review') : ''}</small><span class="inv-check">✓</span></div>`;
    const openList = remaining
      ? `<div class="bar inv-guide">${hint(edit ? tr('Уберите лишнее из списка.', 'Remove items you no longer need.') : tr('Нажмите + и введите цену.', 'Tap + to enter the price.'))}
      ${button(edit ? tr('Готово', 'Done') : tr('Изменить', 'Edit list'), () => go('inventory', edit ? 'list' : 'edit'), 'plain')}</div>
      ${data.open.map(line).join('')}`
      : `<div class="inv-empty">${hint(data.bought.length ? tr('Всё куплено ✓', 'All bought ✓') : tr('Список пуст', 'Your list is empty'))}
        ${button(tr('Выбрать товары', 'Pick items'), () => go('inventory', 'pick'), 'primary')}</div>`;
    return `<div class="inv-list">${openList}${data.bought.length ? `<h3>${tr('Куплено сегодня', 'Bought today')}</h3>${data.bought.map(done).join('')}` : ''}</div>`;
  }

  // Refresh another shift's changes without interrupting typing or selection.
  let snapshot = '';
  const canRefresh = () =>
    active() &&
    !document.hidden &&
    !picks.size &&
    !document.querySelector('.inv form,.inv button:disabled:not(.inv-publish)') &&
    !document.querySelector('#inv-search')?.value &&
    currentTab('inventory', '') !== 'edit';
  async function refresh() {
    if (refreshing || !canRefresh()) return;
    refreshing = true;
    const version = generation();
    try {
      const next = await api('shopping');
      if (version === generation() && canRefresh() && snapshot !== JSON.stringify(next))
        await go('inventory');
    } catch {
      /* Leave the current list in place on a transient network failure. */
    } finally {
      refreshing = false;
    }
  }
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('focus', refresh);
  setInterval(refresh, 30000);
  return async function inventory() {
    if (draftOwner !== actor()) {
      draftOwner = actor();
      picks.clear();
      changed();
    }
    const version = generation();
    const data = await api('shopping');
    if (version !== generation()) return '';
    snapshot = JSON.stringify(data);
    const valid = new Set(data.items.map((i) => i.id));
    for (const line of data.open) valid.delete(line.item);
    for (const id of picks.keys())
      if (!valid.has(id)) {
        picks.delete(id);
        changed();
      }
    const tab = currentTab('inventory', data.open.length && !picks.size ? 'list' : 'pick');
    const picking = tab === 'pick';
    const tabButton = (k, name, on) =>
      button(name, () => go('inventory', k), on ? 'on' : '', on ? 'aria-current="page"' : '');
    const switcher = `<div class="inv-switch">${tabButton('pick', tr('Выбрать товары', 'Pick items'), picking)}
         ${tabButton('list', tr('Список покупок', 'Shopping list') + (data.open.length ? ' · ' + data.open.length : ''), !picking)}</div>`;
    return `<div class="inv">${top(tr('Склад', 'Inventory'), switcher)}${picking ? picker(data) : shoppingList(data, tab === 'edit')}</div>`;
  };
}
