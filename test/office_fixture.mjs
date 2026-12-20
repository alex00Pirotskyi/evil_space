import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import app from '../worker/secure_entry.js';

export function fixture() {
  const db = new DatabaseSync(':memory:');
  for (const f of fs
    .readdirSync('migrations')
    .filter((f) => f.endsWith('.sql'))
    .sort())
    db.exec(fs.readFileSync('migrations/' + f, 'utf8'));
  const env = {
    SUPER_ADMIN_PASSWORD: randomBytes(20).toString('hex'),
    EVIL_SPACE_DISABLE_STATUS_CACHE: '1',
    evil_space: {
      prepare(sql) {
        const q = db.prepare(sql);
        let args = [];
        return {
          bind(...v) {
            args = v;
            return this;
          },
          async first() {
            return q.get(...args) ?? null;
          },
          async all() {
            return { results: q.all(...args) };
          },
          async run() {
            const r = q.run(...args);
            return { meta: { ...r, last_row_id: r.lastInsertRowid } };
          },
        };
      },
      async batch(ops) {
        db.exec('BEGIN');
        try {
          const r = [];
          for (const s of ops) r.push(await s.run());
          db.exec('COMMIT');
          return r;
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }
      },
    },
  };
  const token = randomBytes(32).toString('hex'),
    hash = createHash('sha256').update(token).digest('base64url');
  const cookie = '__Host-evil_admin_session=' + token;
  db.exec(
    "INSERT INTO admins(email,password_hash,password_salt,status,created_at) VALUES('test','unused','unused','approved',1)",
  );
  db.prepare(
    'INSERT INTO admin_sessions(admin_id,token_hash,created_at,expires_at) VALUES(1,?,1,4100000000)',
  ).run(hash);
  const menu = JSON.parse(fs.readFileSync('docs/menu.json', 'utf8'));
  db.prepare(
    "INSERT INTO menu_catalogs(version,source_json,active,created_at,created_by_email) VALUES(1,?,1,1,'test')",
  ).run(JSON.stringify(menu));
  const line = db.prepare(
    `INSERT INTO menu_items(catalog_id,group_key,group_name,group_order,item_key,name,price_vnd,item_order,options_json) VALUES(1,?,?,?,?,?,?,?,?)`,
  );
  menu.groups.forEach((g, j) =>
    g.items.forEach((i, k) => {
      if (i.priceVnd)
        line.run(g.id, g.name.en, j, i.id, i.name.en, i.priceVnd, k, JSON.stringify(i.options || []));
    }),
  );
  const ctx = {
    waitUntil(p) {
      p.catch(() => {});
    },
  };
  async function request(action, body = {}, headers = {}) {
    const path = action.startsWith('/') ? action : '/api/admin/office/' + action;
    return app.fetch(
      new Request('https://test.local' + path, {
        method: body === null ? 'GET' : 'POST',
        headers: {
          Origin: 'https://test.local',
          Cookie: cookie,
          'Content-Type': 'application/json',
          ...headers,
        },
        body: body === null ? undefined : JSON.stringify(body),
      }),
      env,
      ctx,
    );
  }
  async function call(action, body = {}) {
    const r = await request(action, body),
      data = await r.json();
    if (!r.ok) throw Error(action + ' ' + r.status + ' ' + data.error);
    return data;
  }
  const unlock = () => call('unlock', { password: env.SUPER_ADMIN_PASSWORD });
  return { db, env, ctx, request, call, unlock, cookie };
}
