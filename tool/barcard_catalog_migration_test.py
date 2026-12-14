import json, sqlite3
from pathlib import Path
root=Path(__file__).resolve().parents[1]
db=sqlite3.connect(':memory:')
db.execute('PRAGMA foreign_keys=ON')
for name in ('0010_menu_orders','0011_menu_group_translations','0012_menu_cart','0016_menu_drafts','0017_menu_item_translations','0018_menu_item_options'):
    db.executescript((root/'migrations'/f'{name}.sql').read_text())
approved=json.loads((root/'docs/menu.json').read_text())
retained={'coworking','drinks','snacks'}
expected=json.loads("{\"espresso\":{\"single\":45000},\"americano\":{\"s\":45000,\"m\":55000},\"cappuccino\":{\"s\":55000,\"m\":70000},\"latte\":{\"m\":60000,\"l\":75000},\"vanilla-raf\":{\"m\":90000,\"l\":110000},\"peanut-raf\":{\"m\":95000,\"l\":115000},\"raspberry-raf\":{\"m\":95000,\"l\":115000},\"salted-caramel-raf\":{\"m\":95000,\"l\":115000},\"raspberry-cappuccino\":{\"s\":65000,\"m\":80000},\"raspberry-latte\":{\"m\":75000,\"l\":90000},\"cheese-latte\":{\"m\":80000,\"l\":95000},\"espresso-tonic\":{\"m\":70000,\"l\":85000},\"bumble-orange\":{\"m\":80000,\"l\":95000},\"bumble-pomegranate\":{\"m\":80000,\"l\":95000},\"banana-iced-latte\":{\"m\":90000},\"halva-latte\":{\"m\":150000},\"pumpkin-latte\":{\"m\":80000,\"l\":95000},\"matcha-classic\":{\"m\":70000,\"l\":85000},\"matcha-raspberry\":{\"s\":75000,\"m\":85000},\"cocoa\":{\"s\":55000,\"m\":65000},\"black-tea-mint\":{\"single\":60000},\"black-tea\":{\"single\":55000},\"earl-grey\":{\"single\":60000},\"milk-oolong\":{\"single\":75000},\"herbal-tea\":{\"single\":60000},\"jasmine-green-tea\":{\"single\":65000},\"sea-buckthorn-orange-rosemary\":{\"single\":80000},\"shu-puer\":{\"single\":80000},\"sheng-puer\":{\"single\":85000},\"pomegranate-iced-tea\":{\"s\":65000,\"m\":80000},\"peach-iced-tea\":{\"s\":60000,\"m\":75000},\"pomegranate-lemonade\":{\"m\":70000,\"l\":85000},\"pineapple-basil\":{\"m\":65000,\"l\":80000},\"strawberry-lime\":{\"m\":65000,\"l\":80000},\"virgin-mojito\":{\"m\":65000,\"l\":80000},\"strawberry-banana-smoothie\":{\"m\":65000,\"l\":80000},\"carrot-cream\":{\"s\":70000,\"m\":85000},\"orange-juice\":{\"s\":60000,\"m\":75000},\"pineapple-juice\":{\"s\":65000,\"m\":80000}}")
keep=[g for g in approved['groups'] if g['id'] in retained]
legacy={'id':'classic-coffee','name':'Old Coffee','items':[{'id':'flat-white','name':'Flat White','priceVnd':70000,'enabled':True}]}
old={'version':42,'groups':[keep[0],legacy,*keep[1:]]}
db.execute("INSERT INTO menu_catalogs VALUES(1,42,?,1,1,'admin@example.invalid')",(json.dumps(old),))
for gi,g in enumerate(old['groups']):
    for ii,i in enumerate(g['items']):
        if i.get('inquiryOnly'): continue
        name=lambda v:v['en'] if isinstance(v,dict) else v
        db.execute('INSERT INTO menu_items(catalog_id,group_key,group_name,group_order,item_key,name,price_vnd,description,item_order,enabled,options_json) VALUES(1,?,?,?,?,?,?,?,?,?,?)',(g['id'],name(g['name']),gi,i['id'],name(i['name']),i['priceVnd'],name(i.get('description')),ii,int(i.get('enabled',True)),json.dumps(i.get('options')) if i.get('options') else None))
        if isinstance(i['name'],dict):
            d=i.get('description') or {}
            db.execute('INSERT INTO menu_item_translations VALUES(1,?,?,?,?,?,?,?)',(i['id'],i['name']['en'],i['name']['ru'],i['name']['vi'],d.get('en'),d.get('ru'),d.get('vi')))
    if isinstance(g['name'],dict):
        db.execute('INSERT INTO menu_group_translations VALUES(1,?,?,?,?)',(g['id'],g['name']['en'],g['name']['ru'],g['name']['vi']))
old_item=db.execute("SELECT id FROM menu_items WHERE item_key='flat-white'").fetchone()[0]
db.execute("INSERT INTO menu_orders(public_token_hash,order_code,catalog_id,item_id,item_key,item_name,amount_vnd,payment_message,status,created_at,expires_at) VALUES('hash','ABC',1,?,'flat-white','Flat White',70000,'EVIL ABC','paid',1,0)",(old_item,))
db.execute("INSERT INTO menu_drafts VALUES(1,?,1,1,'editor@example.invalid')",(json.dumps(old),))
db.commit()
migration=(root/'migrations/0024_barcard_v6_7.sql').read_text()
db.executescript(migration)
active,version,source=db.execute('SELECT id,version,source_json FROM menu_catalogs WHERE active=1').fetchone()
assert active!=1 and version==43
groups=json.loads(source)['groups']
assert groups[0]['id']=='coworking'
assert [g for g in groups if g['id'] in retained]==keep
prepared=[(g,i) for g in groups if g['id'] not in retained for i in g['items']]
assert len(prepared)==39
actual={}
for g,i in prepared:
    row=db.execute('SELECT price_vnd,options_json,group_key,enabled FROM menu_items WHERE catalog_id=? AND item_key=?',(active,i['id'])).fetchone()
    assert row and row[2:]==(g['id'],1)
    size=next((o for o in json.loads(row[1] or '[]') if o['id']=='size'),None)
    actual[i['id']]={v['id']:row[0]+v['priceDeltaVnd'] for v in size['values']} if size else {'single':row[0]}
    assert db.execute('SELECT name_en,name_ru,name_vi FROM menu_item_translations WHERE catalog_id=? AND item_key=?',(active,i['id'])).fetchone()==tuple(i['name'][l] for l in ('en','ru','vi'))
assert actual==expected
assert sum(map(len,actual.values()))==66
assert db.execute("SELECT count(*) FROM menu_items WHERE catalog_id=? AND item_key='flat-white'",(active,)).fetchone()[0]==0
assert db.execute("SELECT catalog_id,item_id,amount_vnd FROM menu_orders WHERE order_code='ABC'").fetchone()==(1,old_item,70000)
assert db.execute("SELECT count(*) FROM menu_items WHERE catalog_id=? AND item_key='coworking-private-office'",(active,)).fetchone()[0]==0
draft,base=db.execute('SELECT source_json,base_catalog_id FROM menu_drafts WHERE id=1').fetchone()
assert base==active and json.loads(draft)['groups']==groups
db.executescript(migration)
assert db.execute('SELECT id FROM menu_catalogs WHERE active=1').fetchone()[0]==active
assert db.execute('SELECT count(*) FROM menu_catalogs').fetchone()[0]==2
print('Verified 39 drinks, 66 prices, translations, retained groups, historical orders and idempotency.')
