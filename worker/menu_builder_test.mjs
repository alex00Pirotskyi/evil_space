import assert from 'node:assert/strict';
import test from 'node:test';

import { validateDraftMenu } from './menu_builder.js';

const valid = {
  version: 4,
  groups: [
    {
      id: 'coworking',
      name: { en: 'Coworking', ru: 'Коворкинг', vi: 'Coworking' },
      items: [
        {
          id: 'coworking-day',
          name: {
            en: 'Coworking Day',
            ru: 'День в коворкинге',
            vi: 'Vé ngày coworking',
          },
          priceVnd: 200000,
          description: {
            en: 'Full day access',
            ru: 'Доступ на весь день',
            vi: 'Sử dụng cả ngày',
          },
          enabled: true,
        },
      ],
    },
  ],
};

test('menu builder accepts localized groups and stable ids', () => {
  const result = validateDraftMenu(valid);
  assert.equal(result.error, undefined);
  assert.equal(result.menu.version, 4);
  assert.equal(result.menu.groups[0].id, 'coworking');
  assert.deepEqual(result.menu.groups[0].name, {
    en: 'Coworking',
    ru: 'Коворкинг',
    vi: 'Coworking',
  });
  assert.deepEqual(result.menu.groups[0].items[0].name, {
    en: 'Coworking Day',
    ru: 'День в коворкинге',
    vi: 'Vé ngày coworking',
  });
  assert.deepEqual(result.menu.groups[0].items[0].description, {
    en: 'Full day access',
    ru: 'Доступ на весь день',
    vi: 'Sử dụng cả ngày',
  });
  assert.equal(result.menu.groups[0].items[0].priceVnd, 200000);
});

test('draft may temporarily contain an empty group but publish validation may not', () => {
  const draft = {
    version: 1,
    groups: [
      {
        id: 'drinks',
        name: { en: 'Drinks', ru: 'Напитки', vi: 'Đồ uống' },
        items: [],
      },
    ],
  };
  assert.equal(validateDraftMenu(draft, { allowEmptyGroups: true }).error, undefined);
  assert.match(validateDraftMenu(draft).error, /at least one item/i);
});

test('menu builder rejects duplicate stable item ids', () => {
  const menu = structuredClone(valid);
  menu.groups.push({
    id: 'drinks',
    name: { en: 'Drinks', ru: 'Напитки', vi: 'Đồ uống' },
    items: [{
      id: 'coworking-day',
      name: { en: 'Cola', ru: 'Кола', vi: 'Cola' },
      priceVnd: 25000,
    }],
  });
  assert.match(validateDraftMenu(menu).error, /duplicate item/i);
});

test('menu builder rejects incomplete translations and invalid prices', () => {
  const missing = structuredClone(valid);
  missing.groups[0].name.vi = '';
  assert.match(validateDraftMenu(missing).error, /localized name|English, Russian and Vietnamese/i);

  const itemTranslation = structuredClone(valid);
  itemTranslation.groups[0].items[0].name.vi = '';
  assert.match(validateDraftMenu(itemTranslation).error, /duplicate item|localized name/i);

  const price = structuredClone(valid);
  price.groups[0].items[0].priceVnd = -1;
  assert.match(validateDraftMenu(price).error, /Invalid price/i);
});


test('menu builder preserves configurable item options', () => {
  const menu = structuredClone(valid);
  menu.groups[0].items[0].options = [
    {
      id: 'strength',
      type: 'dots',
      name: { en: 'Strength', ru: 'Крепость', vi: 'Độ đậm' },
      min: 1,
      max: 3,
      default: 1,
      pricePerStepVnd: 20000,
    },
    {
      id: 'extras',
      type: 'multiple',
      name: { en: 'Extras', ru: 'Добавки', vi: 'Thêm' },
      values: [
        {
          id: 'milk',
          name: { en: 'Milk', ru: 'Молоко', vi: 'Sữa' },
          priceDeltaVnd: 5000,
        },
      ],
    },
  ];
  const result = validateDraftMenu(menu);
  assert.equal(result.error, undefined);
  assert.equal(result.menu.groups[0].items[0].options.length, 2);
  assert.equal(result.menu.groups[0].items[0].options[0].pricePerStepVnd, 20000);
});

test('menu builder rejects invalid option ranges', () => {
  const menu = structuredClone(valid);
  menu.groups[0].items[0].options = [
    {
      id: 'strength',
      type: 'dots',
      name: { en: 'Strength', ru: 'Крепость', vi: 'Độ đậm' },
      min: 3,
      max: 1,
      default: 1,
      pricePerStepVnd: 20000,
    },
  ];
  assert.match(validateDraftMenu(menu).error, /Invalid options|dots range/i);
});

test('only private office can be saved without a price, and never as a free item',()=>{
  const draft=structuredClone(valid);
  const item={id:'coworking-private-office',name:{en:'Private office',ru:'Отдельный офис',vi:'Văn phòng riêng'},priceVnd:null,inquiryOnly:true};
  draft.groups[0].items.push(item);
  const checked=validateDraftMenu(draft);
  assert.equal(checked.error,undefined);
  assert.equal(checked.menu.groups[0].items.at(-1).priceVnd,null);
  assert.equal(checked.menu.groups[0].items.at(-1).inquiryOnly,true);
  item.priceVnd=0;
  assert.match(validateDraftMenu(draft).error,/Invalid price/i);
  item.priceVnd=null;item.id='coffee';
  assert.match(validateDraftMenu(draft).error,/Invalid price/i);
});
