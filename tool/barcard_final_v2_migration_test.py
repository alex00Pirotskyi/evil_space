import json, runpy
from pathlib import Path
root=Path(__file__).resolve().parents[1]
# Reuse the historical migration fixture to exercise a real v6.7 -> final v2 upgrade.
prior=runpy.run_path(str(root/'tool/barcard_catalog_migration_test.py'))
db=prior['db']
old_catalog=prior['active']
old_item, old_price=db.execute("SELECT id,price_vnd FROM menu_items WHERE catalog_id=? AND item_key='halva-latte'",(old_catalog,)).fetchone()
assert old_price==150000
db.execute("INSERT INTO menu_orders(public_token_hash,order_code,catalog_id,item_id,item_key,item_name,amount_vnd,payment_message,status,created_at,expires_at) VALUES('v67-hash','V67',?,?,'halva-latte','Halva Latte',150000,'EVIL V67','paid',1,0)",(old_catalog,old_item))
db.commit()
sql=(root/'migrations/0025_barcard_final_v2.sql').read_text()
db.executescript(sql)
active,version,source=db.execute('SELECT id,version,source_json FROM menu_catalogs WHERE active=1').fetchone()
assert active!=old_catalog and version==44
groups=json.loads(source)['groups']
approved=json.loads((root/'docs/menu.json').read_text())
# Compare the historical v2 catalog independently of the later copy-only revision.
historical_halva=next(i for g in groups for i in g['items'] if i['id']=='halva-latte')
approved_halva=next(i for g in approved['groups'] for i in g['items'] if i['id']=='halva-latte')
approved_halva['description']=historical_halva['description']
assert groups==approved['groups']
assert groups[0]['id']=='coworking'
retained={'coworking','drinks','snacks'}
expected=json.loads("{\"espresso\":{\"single\":45000},\"americano\":{\"m\":45000,\"l\":55000},\"cappuccino\":{\"m\":55000,\"l\":70000},\"latte\":{\"m\":55000,\"l\":70000},\"vanilla-raf\":{\"m\":90000,\"l\":110000},\"peanut-raf\":{\"m\":95000,\"l\":115000},\"raspberry-raf\":{\"m\":95000,\"l\":115000},\"salted-caramel-raf\":{\"m\":95000,\"l\":115000},\"raspberry-cappuccino\":{\"m\":65000,\"l\":80000},\"raspberry-latte\":{\"m\":65000,\"l\":80000},\"cheese-latte\":{\"l\":100000},\"espresso-tonic\":{\"m\":70000,\"l\":85000},\"bumble-orange\":{\"m\":80000,\"l\":95000},\"bumble-pomegranate\":{\"m\":80000,\"l\":95000},\"banana-iced-latte\":{\"l\":90000},\"halva-latte\":{\"l\":100000},\"pumpkin-latte\":{\"m\":80000,\"l\":95000},\"matcha-classic\":{\"m\":65000,\"l\":80000},\"matcha-raspberry\":{\"m\":75000,\"l\":90000},\"matcha-strawberry\":{\"m\":75000,\"l\":90000},\"black-tea-mint\":{\"single\":60000},\"black-tea\":{\"single\":55000},\"earl-grey\":{\"single\":60000},\"milk-oolong\":{\"single\":75000},\"herbal-tea\":{\"single\":60000},\"hibiscus-tea\":{\"single\":60000},\"jasmine-green-tea\":{\"single\":65000},\"shu-puer\":{\"single\":80000},\"sheng-puer\":{\"single\":85000},\"pomegranate-iced-tea\":{\"m\":65000,\"l\":80000},\"peach-iced-tea\":{\"m\":60000,\"l\":75000},\"pomegranate-lemonade\":{\"m\":70000,\"l\":85000},\"pineapple-basil\":{\"m\":75000,\"l\":90000},\"strawberry-lime\":{\"m\":65000,\"l\":80000},\"virgin-mojito\":{\"m\":65000,\"l\":80000},\"raspberry-mojito\":{\"m\":75000,\"l\":90000},\"strawberry-mojito\":{\"m\":75000,\"l\":90000},\"strawberry-banana-smoothie\":{\"m\":65000,\"l\":80000},\"carrot-cream\":{\"m\":70000,\"l\":85000},\"orange-juice\":{\"m\":60000,\"l\":75000},\"pineapple-juice\":{\"m\":65000,\"l\":80000}}")
actual={}
for g in groups:
    if g['id'] in retained: continue
    for i in g['items']:
        row=db.execute('SELECT price_vnd,options_json,group_key,enabled FROM menu_items WHERE catalog_id=? AND item_key=?',(active,i['id'])).fetchone()
        assert row and row[2:]==(g['id'],1)
        opts=json.loads(row[1] or '[]')
        assert len(opts)<=1
        size=next((o for o in opts if o['id']=='size'),None)
        if size:
            assert all(v['id'] in ('m','l') for v in size['values'])
        actual[i['id']]={v['id']:row[0]+v['priceDeltaVnd'] for v in size['values']} if size else {'single':row[0]}
        assert db.execute('SELECT name_en,name_ru,name_vi FROM menu_item_translations WHERE catalog_id=? AND item_key=?',(active,i['id'])).fetchone()==tuple(i['name'][l] for l in ('en','ru','vi'))
assert actual==expected and len(actual)==41 and sum(map(len,actual.values()))==69
assert db.execute("SELECT count(*) FROM menu_items WHERE catalog_id=? AND item_key IN ('cocoa','sea-buckthorn-orange-rosemary')",(active,)).fetchone()[0]==0
assert db.execute("SELECT catalog_id,item_id,amount_vnd FROM menu_orders WHERE order_code='V67'").fetchone()==(old_catalog,old_item,150000)
assert db.execute("SELECT price_vnd FROM menu_items WHERE id=?",(old_item,)).fetchone()==(150000,)
assert db.execute("SELECT count(*) FROM menu_items WHERE catalog_id=? AND item_key='coworking-private-office'",(active,)).fetchone()[0]==0
draft,base=db.execute('SELECT source_json,base_catalog_id FROM menu_drafts WHERE id=1').fetchone()
assert base==active and json.loads(draft)['groups']==groups
db.executescript(sql)
assert db.execute('SELECT id FROM menu_catalogs WHERE active=1').fetchone()[0]==active
assert db.execute('SELECT count(*) FROM menu_catalogs').fetchone()[0]==3
print('Verified v6.7 -> final v2 upgrade: 41 drinks, 69 prices, M/L sizes, retained groups, historical orders and idempotency.')
