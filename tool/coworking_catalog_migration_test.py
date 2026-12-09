"""Verify the actual D1 migration with SQLite before production deployment."""
import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MIG = ROOT / "migrations"
APPROVED = json.loads((ROOT / "docs/menu.json").read_text(encoding="utf-8"))["groups"][0]
SQL = (MIG / "0023_coworking_catalog_v7.sql").read_text(encoding="utf-8")
def database():
    db = sqlite3.connect(":memory:")
    db.execute("PRAGMA foreign_keys=ON")
    for name in ("0009_pricing_promotions", "0010_menu_orders", "0011_menu_group_translations",
                 "0012_menu_cart", "0016_menu_drafts", "0017_menu_item_translations", "0018_menu_item_options"):
        db.executescript((MIG / (name + ".sql")).read_text(encoding="utf-8"))
    return db

db = database()
db.executescript(SQL)
assert db.execute("SELECT COUNT(*) FROM menu_catalogs").fetchone() == (0,)
assert db.execute("SELECT day_pass_vnd,month_pass_vnd FROM pricing_settings").fetchone() == (150000,2500000)
db.close()
db = database()
options = '[{"id":"size","values":[{"id":"large","priceDeltaVnd":18000}]}]'
coffee = {"id":"special-coffee","name":"Existing coffee","priceVnd":62000,"options":json.loads(options),"enabled":True}
old = {"version":42,"groups":[
    {"id":"coffee","name":"Coffee","items":[coffee]},
    {"id":"coworking","name":"Coworking","items":[{"id":"coworking-day","name":"Old day","priceVnd":200000}]},
    {"id":"membership","name":"Membership","items":[{"id":"coworking-month","name":"Old monthly","priceVnd":2200000}]},
    {"id":"storage-locker","name":"Locker","items":[{"id":"storage-locker-month","name":"Locker","priceVnd":1000000}]}
]}
db.execute("INSERT INTO menu_catalogs(id,version,source_json,active,created_at,created_by_email) VALUES(1,42,?,1,1,'old@invalid.example')",(json.dumps(old),))
for order, group in enumerate(old["groups"]):
    for item in group["items"]:
        db.execute("""INSERT INTO menu_items(catalog_id,group_key,group_name,group_order,item_key,name,price_vnd,item_order,enabled,options_json)
                   VALUES(1,?,?,?,?,?,?,0,1,?)""",(group["id"],group["name"],order,item["id"],item["name"],item["priceVnd"],options if item["id"]==coffee["id"] else None))
db.execute("INSERT INTO menu_group_translations VALUES(1,'coffee','Coffee','Кофе','Cà phê')")
db.execute("INSERT INTO menu_item_translations VALUES(1,'special-coffee','Coffee','Кофе','Cà phê','Existing description',NULL,NULL)")
day_id=db.execute("SELECT id FROM menu_items WHERE item_key='coworking-day'").fetchone()[0]
db.execute("""INSERT INTO menu_orders(public_token_hash,order_code,catalog_id,item_id,item_key,item_name,amount_vnd,payment_message,status,created_at,expires_at)
          VALUES('old-token','HISTORY',1,?,'coworking-day','Old day',200000,'EVIL HISTORY','paid',1,0)""",(day_id,))
draft=json.loads(json.dumps(old))
draft["groups"][0]["items"][0]["priceVnd"]=69000
db.execute("INSERT INTO menu_drafts VALUES(1,?,1,1,'editor@invalid.example')",(json.dumps(draft),))
db.commit()
db.executescript(SQL)
active_id, version, source = db.execute("SELECT id,version,source_json FROM menu_catalogs WHERE active=1").fetchone()
assert active_id != 1 and version == 43
assert json.loads(source)["groups"][0] == APPROVED
assert json.loads(source)["groups"][1]["items"] == [coffee]
assert db.execute("SELECT item_key,price_vnd FROM menu_items WHERE catalog_id=? AND group_key='coworking' ORDER BY item_order",(active_id,)).fetchall() == [(i["id"],i["priceVnd"]) for i in APPROVED["items"] if not i.get("inquiryOnly")]
assert db.execute("SELECT price_vnd,options_json FROM menu_items WHERE catalog_id=? AND item_key='special-coffee'",(active_id,)).fetchone() == (62000,options)
assert db.execute("SELECT name_ru FROM menu_item_translations WHERE catalog_id=? AND item_key='special-coffee'",(active_id,)).fetchone() == ("Кофе",)
assert db.execute("SELECT catalog_id,item_id,amount_vnd,status FROM menu_orders").fetchone() == (1,day_id,200000,"paid")
assert db.execute("SELECT price_vnd FROM menu_items WHERE id=?",(day_id,)).fetchone() == (200000,)
assert db.execute("SELECT source_json FROM menu_catalogs WHERE id=1").fetchone()[0] == json.dumps(old)
draft_source,base = db.execute("SELECT source_json,base_catalog_id FROM menu_drafts").fetchone()
assert json.loads(draft_source)["groups"][0] == APPROVED and base == active_id
assert json.loads(draft_source)["groups"][1]["items"][0]["priceVnd"] == 69000
assert db.execute("SELECT day_pass_vnd,month_pass_vnd FROM pricing_settings").fetchone() == (150000,2500000)
assert not db.execute("PRAGMA foreign_key_check").fetchall()
db.executescript(SQL)
assert db.execute("SELECT COUNT(*) FROM menu_catalogs").fetchone() == (2,)
assert db.execute("SELECT id FROM menu_catalogs WHERE active=1").fetchone() == (active_id,)
print("Coworking migration: empty database, legacy catalog, draft, prices, translations, historical orders, foreign keys and replay passed.")
