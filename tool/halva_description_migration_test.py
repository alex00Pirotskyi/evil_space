import json, runpy
from pathlib import Path
root=Path(__file__).resolve().parents[1]
prior=runpy.run_path(str(root/'tool/barcard_final_v2_migration_test.py'))
db=prior['db']
old=prior['active']
old_row=db.execute("SELECT id,price_vnd,options_json FROM menu_items WHERE catalog_id=? AND item_key='halva-latte'",(old,)).fetchone()
db.execute("INSERT INTO menu_orders(public_token_hash,order_code,catalog_id,item_id,item_key,item_name,amount_vnd,payment_message,status,created_at,expires_at) VALUES('halva-v2-hash','HV2',?,?,'halva-latte','Halva Latte',100000,'EVIL HV2','paid',1,0)",(old,old_row[0]))
# Include an unrelated unsaved draft edit; the new migration must retain it.
draft=json.loads(db.execute('SELECT source_json FROM menu_drafts WHERE id=1').fetchone()[0])
draft['groups'][0]['items'][0]['description']={'en':'Draft edit','ru':'Черновик','vi':'Bản nháp'}
db.execute('UPDATE menu_drafts SET source_json=? WHERE id=1',(json.dumps(draft),))
db.commit()
migration=(root/'migrations/0026_halva_description.sql').read_text()
db.executescript(migration)
active,version,source=db.execute('SELECT id,version,source_json FROM menu_catalogs WHERE active=1').fetchone()
assert active!=old and version==45
approved=json.loads((root/'docs/menu.json').read_text())
groups=json.loads(source)['groups']
assert groups==approved['groups']
item=next(i for g in groups for i in g['items'] if i['id']=='halva-latte')
expected=json.loads("{\"en\":\"Latte with natural halva at the bottom and natural halva crumbles on top. Contains sesame and milk.\",\"ru\":\"Латте с натуральной халвой на дне и крошкой натуральной халвы сверху. Содержит кунжут и молоко.\",\"vi\":\"Latte với halva tự nhiên ở đáy ly và vụn halva tự nhiên rắc bên trên. Có chứa mè và sữa.\"}")
assert item['description']==expected and item['priceVnd']==100000
assert db.execute("SELECT price_vnd,options_json,description FROM menu_items WHERE catalog_id=? AND item_key='halva-latte'",(active,)).fetchone()==(old_row[1],old_row[2],expected['en'])
assert db.execute("SELECT description_en,description_ru,description_vi FROM menu_item_translations WHERE catalog_id=? AND item_key='halva-latte'",(active,)).fetchone()==tuple(expected[l] for l in ('en','ru','vi'))
assert db.execute("SELECT catalog_id,item_id,amount_vnd FROM menu_orders WHERE order_code='HV2'").fetchone()==(old,old_row[0],100000)
assert db.execute('SELECT COUNT(*) FROM menu_items WHERE catalog_id=?',(active,)).fetchone()==db.execute('SELECT COUNT(*) FROM menu_items WHERE catalog_id=?',(old,)).fetchone()
new_draft,base=db.execute('SELECT source_json,base_catalog_id FROM menu_drafts WHERE id=1').fetchone()
draft['version']=version
next(i for g in draft['groups'] for i in g['items'] if i['id']=='halva-latte')['description']=expected
assert base==active and json.loads(new_draft)==draft
db.executescript(migration)
assert db.execute('SELECT id FROM menu_catalogs WHERE active=1').fetchone()[0]==active
assert db.execute('SELECT COUNT(*) FROM menu_catalogs').fetchone()[0]==4
print('Verified localized Halva Latte copy, allergen note, unchanged prices, old orders and draft edits.')
