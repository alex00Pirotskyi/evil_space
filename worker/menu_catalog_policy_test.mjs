import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {curateLegacyMenuGroups, discontinuedMenuItem,
  canonicalMenuGroupForItem, mergeInquiryItems, validInquiryItem} from './menu_catalog_policy.js';

test('legacy published catalog merges Monthly into Coworking without losing original records', () => {
  const legacy=[
    {id:'coworking', name:'Coworking', items:[{id:'coworking-day',priceVnd:200000}]},
    {id:'membership', name:'Monthly', items:[{id:'coworking-month',priceVnd:2500000}]},
    {id:'storage-locker',name:'Storage Locker',items:[{id:'storage-locker-month',priceVnd:1000000}]},
    {id:'drinks',name:'Drinks',items:[{id:'cola',priceVnd:25000}]},
  ];
  const before=JSON.stringify(legacy);
  const curated=curateLegacyMenuGroups(legacy);
  assert.equal(JSON.stringify(legacy),before,'do not mutate stored historical catalog');
  assert.deepEqual(curated.map(g=>g.id),['coworking','drinks']);
  assert.deepEqual(curated[0].items.map(i=>i.id),['coworking-day','coworking-month']);
  assert.equal(curated[0].items[1].priceVnd,2500000);
  assert.deepEqual(curateLegacyMenuGroups(curated),curated,'idempotent during re-publish');
  assert.equal(discontinuedMenuItem('storage-locker-month'),true);
  assert.equal(discontinuedMenuItem('coworking-month'),false);
  assert.equal(canonicalMenuGroupForItem('coworking-month','membership'),'coworking');
});

test('ordinary empty editor draft groups survive curation',()=>{
  const groups=[{id:'new-section',name:'Untitled',items:[]}];
  assert.deepEqual(curateLegacyMenuGroups(groups),groups);
});

test('existing published catalog without separate Monthly still renders once',()=>{
  const groups=[
    {id:'coworking',items:[{id:'coworking-day'},{id:'coworking-month'}]},
    {id:'snacks',items:[{id:'chocolate'}]},
  ];
  assert.deepEqual(curateLegacyMenuGroups(groups),groups);
});

test('new bundled cafe menu has monthly pass under coworking and no locker category', async()=>{
  const json=JSON.parse(await readFile(new URL('../docs/menu.json',import.meta.url),'utf8'));
  assert.ok(json.version>=7);
  assert.equal(json.groups[0].id,'coworking');
  const group=json.groups.find(g=>g.id==='coworking');
  assert.deepEqual(group.items.map(x=>x.id),['coworking-four-hours','coworking-day','coworking-month','coworking-month-drink','monitor-rental','coworking-private-room','coworking-private-office']);
  assert.deepEqual(group.items.map(x=>x.priceVnd),[100000,150000,2500000,3000000,50000,100000,null]);
  assert.equal(group.items[2].priceVnd,2500000);
  assert.ok(validInquiryItem(group.items.at(-1),'coworking'));
  assert.ok(!json.groups.some(g=>g.id==='membership'||g.id==='storage-locker'));
  assert.ok(!JSON.stringify(json).toLowerCase().includes('locker'));
});

test('coworking first and contact-only office survives published source without an orderable row',()=>{
  const office={id:'coworking-private-office',name:'Private office',priceVnd:null,inquiryOnly:true,enabled:true};
  const groups=[{id:'coffee',items:[{id:'coffee'}]},{id:'coworking',items:[{id:'coworking-day'}]}];
  const source={groups:[{id:'coworking',name:'Coworking',items:[office]}]};
  const merged=mergeInquiryItems(groups,JSON.stringify(source));
  assert.equal(merged[0].id,'coworking');
  assert.equal(merged[0].items.at(-1).priceVnd,null);
  assert.equal(merged[0].items.at(-1).inquiryOnly,true);
  assert.equal(mergeInquiryItems(groups,JSON.stringify({groups:[{id:'coworking',items:[{...office,enabled:false}]}]}))[0].items.length,1);
  assert.equal(validInquiryItem({...office,priceVnd:0},'coworking'),false);
  assert.equal(validInquiryItem(office,'coffee'),false);
});
