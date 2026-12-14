import test from 'node:test';
import assert from 'node:assert/strict';

import {
  resolveMenuSelection,
  selectionSignature,
  validateMenuOptions,
} from './menu_options.js';

const coffeeOptions = [
  {
    id: 'size',
    type: 'single',
    name: { en: 'Size', ru: 'Размер', vi: 'Kích cỡ' },
    required: true,
    default: 'small',
    values: [
      {
        id: 'small',
        name: { en: '0.2 L', ru: '0.2 л', vi: '0.2 L' },
        priceDeltaVnd: 0,
      },
      {
        id: 'large',
        name: { en: '0.3 L', ru: '0.3 л', vi: '0.3 L' },
        priceDeltaVnd: 15000,
      },
    ],
  },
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
    id: 'sugar',
    type: 'dots',
    name: { en: 'Sugar', ru: 'Сахар', vi: 'Đường' },
    min: 0,
    max: 3,
    default: 0,
    pricePerStepVnd: 0,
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
      {
        id: 'syrup',
        name: { en: 'Syrup', ru: 'Сироп', vi: 'Siro' },
        priceDeltaVnd: 10000,
      },
    ],
  },
];

test('validates reusable coffee settings', () => {
  const checked = validateMenuOptions(coffeeOptions);
  assert.equal(checked.error, undefined);
  assert.equal(checked.options.length, 4);
});

test('server calculates configured coffee price from trusted rules', () => {
  const resolved = resolveMenuSelection({
    itemName: 'Americano',
    basePriceVnd: 45000,
    options: coffeeOptions,
    selection: {
      size: 'large',
      strength: 2,
      sugar: 1,
      extras: ['milk'],
    },
  });
  assert.equal(resolved.error, undefined);
  assert.equal(resolved.unitPriceVnd, 85000);
  assert.deepEqual(resolved.selection, {
    size: 'large',
    strength: 2,
    sugar: 1,
    extras: ['milk'],
  });
  assert.match(resolved.displayName, /Americano/);
  assert.match(resolved.displayName, /0\.3 L/);
  assert.match(resolved.displayName, /Milk/);
});

test('required selectors fail closed', () => {
  const energy = [
    {
      id: 'brand',
      type: 'single',
      name: { en: 'Brand', ru: 'Бренд', vi: 'Loại' },
      required: true,
      values: [
        {
          id: 'monster',
          name: { en: 'Monster', ru: 'Monster', vi: 'Monster' },
          priceDeltaVnd: 0,
        },
      ],
    },
  ];
  const missing = resolveMenuSelection({
    itemName: 'Energy Drink',
    basePriceVnd: 45000,
    options: energy,
    selection: {},
  });
  assert.match(missing.error, /Choose/i);
});

test('selection signature separates differently configured copies', () => {
  assert.notEqual(
    selectionSignature('americano', { strength: 1 }),
    selectionSignature('americano', { strength: 2 }),
  );
  assert.equal(
    selectionSignature('americano', { size: 'large', strength: 2 }),
    selectionSignature('americano', { strength: 2, size: 'large' }),
  );
});


test('simple ordering preserves real two-size prices and removes every extra', async () => {
  const { orderingMenuOptions, resolveMenuSelection } = await import('./menu_options.js');
  const { readFileSync } = await import('node:fs');
  const menu = JSON.parse(readFileSync(new URL('../docs/menu.json', import.meta.url), 'utf8'));
  const cappuccino = menu.groups.flatMap(group=>group.items).find(item=>item.id==='cappuccino');
  // Production's checked-in historical catalog may not contain sizes yet.
  // Use a valid, explicitly configured two-size fixture instead of appending
  // duplicate option IDs to whatever options that catalog currently contains.
  const size = cappuccino.options?.find(o=>o.id==='size') ?? coffeeOptions[0];
  const old = [size,
    {id:'strength',type:'dots',name:'Shots',min:1,max:3,default:1,pricePerStepVnd:15000},
    {id:'extras',type:'multiple',name:'Extras',values:[{id:'syrup',name:'Syrup',priceDeltaVnd:10000}]}];
  assert.equal(validateMenuOptions(old).error, undefined);
  const env = { EVIL_SPACE_SIMPLE_MENU: '1' };
  const simple = orderingMenuOptions(env, JSON.stringify(old), 'cappuccino');
  assert.deepEqual(simple.map(o=>o.id), ['size']);
  for (const value of simple[0].values) {
    const result = resolveMenuSelection({itemName:'Cappuccino',basePriceVnd:cappuccino.priceVnd,
      options:simple,selection:{size:value.id,strength:3,extras:['syrup']}});
    assert.equal(result.unitPriceVnd,cappuccino.priceVnd+value.priceDeltaVnd);
    assert.deepEqual(result.selection,{size:value.id});
  }
  assert.equal(orderingMenuOptions({},old,'cappuccino').length,3);
  // Legacy catalogs without a configured size must not gain invented prices.
  assert.deepEqual(orderingMenuOptions(env, old.filter(o=>o.id!=='size'), 'cappuccino'), []);
  // The final bar card uses a single fixed-price espresso, not Flat White.
  const espresso = menu.groups.flatMap(g=>g.items).find(i=>i.id==='espresso');
  assert.ok(espresso);
  assert.equal(espresso.priceVnd,45000);
  assert.deepEqual(orderingMenuOptions(env,espresso.options,espresso.id),[]);
  const energy = menu.groups.flatMap(g=>g.items).find(i=>i.id==='energy-drink');
  const options = orderingMenuOptions(env,energy.options,energy.id);
  const red = resolveMenuSelection({itemName:'Energy Drink',basePriceVnd:energy.priceVnd,
    options,selection:{brand:'red-bull'}});
  assert.equal(red.unitPriceVnd,50000);
  assert.deepEqual(red.selection,{brand:'red-bull'});
});
