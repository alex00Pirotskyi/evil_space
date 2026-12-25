import { authenticatedAdmin, timingSafeEqual } from './index.js';
import { sanitizeDeviceProfile } from './customer_account.js';
import { dbFor, check, fail, json, str, id, oneOf, config, now } from './office_common.js';
import { people } from './office_people.js';
import { inventory } from './office_inventory.js';
import { invitationAccess, issueInvitation } from './office_onboarding.js';
import { manager } from './office_ai.js';
import { reports } from './office_reports.js';

async function body(request, path) {
  const max = ['login','password/change','invite'].includes(path) ? 16384 :
    ['manager-message','manager-personal-message'].includes(path) ? 940000 : path === 'receive' ? 490000 : 65536;
  check(Number(request.headers.get('content-length') || 0) <= max, 'Upload too large', 413);
  const text = await request.text();
  check(text.length <= max, 'Upload too large', 413);
  let b;
  try {
    b = JSON.parse(text);
  } catch {
    fail('Invalid JSON');
  }
  check(b && typeof b === 'object' && !Array.isArray(b));
  return b;
}

// Apply the same permissions to the old Flutter screens and their snapshots.
const publicPaths = ['session', 'register', 'login', 'logout', 'password/change', 'review', 'decision'];
export async function officeDispatch(request, env, next) {
  try {
    const url = new URL(request.url),
      path = url.pathname.slice('/api/admin/'.length);
    const origin = request.headers.get('origin');
    if (request.method === 'POST')
      check(
        (!origin || origin === url.origin) && request.headers.get('sec-fetch-site') !== 'cross-site',
        'Invalid origin',
        403,
      );
    if (url.pathname === '/api/public/desk-device') {
      check(request.method === 'POST' && origin === url.origin, 'Invalid request', 403);
      const b = await body(request),
        info = sanitizeDeviceProfile(b.device);
      check(/^[a-f0-9]{32}$/.test(b.ticket) && info);
      await env.evil_space
        .prepare('INSERT OR IGNORE INTO desk_handoffs VALUES(?,?,?)')
        .bind(b.ticket, JSON.stringify(info), now() + 900)
        .run();
      return json({ ok: true });
    }
    if (request.method==='POST' && (path==='login'||path==='password/change')) {
      return await invitationAccess(request, env, path, await body(request.clone(),path), next);
    }
    if (publicPaths.includes(path)) return await next();
    const session = await authenticatedAdmin(request, env);
    check(session, 'Sign in required.', 401);
    const d = dbFor(env, session);
    if (path.startsWith('office/') || ['customers/update', 'customers/delete'].includes(path)) {
      check(request.method === 'POST', 'POST required', 405);
      const action = path.slice(7),
        b = await body(request, action);
      if (path === 'customers/delete') {
        d.need('owner');
        return json({ ok: true, ...(await people(d, 'archive', { ...b, archived: true })) });
      }
      if (path === 'customers/update') {
        d.need('desk');
        return json({ ok: true, ...(await people(d, 'client-save', { ...b, id: id(b.id) })) });
      }
      if (action === 'invite') return await issueInvitation(d, session, b);
      if (action === 'manager' || action.startsWith('manager-')) {
        return json({ok:true,...await manager({...d,session},action,b)});
      }
      if (action === 'unlock' || action === 'lock') {
        if (action === 'unlock') {
          check(env.SUPER_ADMIN_PASSWORD, 'Set SUPER_ADMIN_PASSWORD on the Worker.', 503);
          check(timingSafeEqual(b.password, env.SUPER_ADMIN_PASSWORD), 'Wrong super password.', 403);
        }
        const until = action === 'unlock' ? d.at + 900 : 0;
        await d.commit(
          [d.s('UPDATE admin_sessions SET owner_until=? WHERE id=?', until, session.session_id)],
          action,
          session.id,
        );
        return json({ ok: true, until });
      }
      if (action === 'session')
        return json({
          ok: true,
          email: d.actor,
          roles: d.roles,
          until: session.owner_until,
          owner: d.owner,
          today: d.today,
          now: d.at,
        });
      if (action === 'settings') {
        d.need('owner');
        const staff =
          await d.rows(`SELECT a.id,a.email,a.status,a.office_roles,l.telegram_username FROM admins a
          LEFT JOIN admin_telegram_links l ON l.admin_id=a.id WHERE a.status='approved' ORDER BY a.email`);
        return json({ ok: true, settings: await config(d), staff });
      }
      if (action === 'roles') {
        d.need('owner');
        check(Array.isArray(b.roles), 'Select roles');
        const roles = Array.from(
          new Set(b.roles.map((r) => oneOf(r, ['desk', 'stock', 'reports', 'buyer']))),
        ).join(',');
        await d.commit(
          [
            d.s("UPDATE admins SET office_roles=? WHERE id=? AND status='approved'", roles, id(b.id)),
            d.s(
              'UPDATE admin_sessions SET owner_until=0 WHERE admin_id=? AND id!=?',
              id(b.id),
              session.session_id,
            ),
          ],
          'staff.roles',
          b.id,
          { roles },
        );
        return json({ ok: true });
      }
      if (action === 'audit') {
        d.need('owner');
        return json({
          ok: true,
          rows: await d.rows(
            'SELECT * FROM office_audit WHERE id<? ORDER BY id DESC LIMIT 100',
            id(b.before || 1e10),
          ),
        });
      }
      const data =
        (await people(d, action, b)) ?? (await inventory(d, action, b)) ?? (await reports(d, action, b, env));
      check(data, 'Unknown request', 404);
      return json({ ok: true, ...data });
    }
    if (!d.owner) {
      if (/^(income|customers|admins$|promos|pricing|promotions|menu\/(draft|publish|upload))/.test(path))
        fail('Unlock owner access first.', 403);
      if (
        ![
          'admins/preset',
          'delete',
          'telegram',
          'telegram/link',
          'telegram/disconnect',
          'telegram/preferences',
        ].includes(path)
      )
        d.need('desk');
    }
    const response = await next();
    if (!response.ok || d.owner || !response.headers.get('content-type')?.includes('json')) return response;
    const p = await response.json();
    if (p.snapshot) {
      for (const field of ['income', 'menu_sales', 'customers', 'purchase_history']) delete p.snapshot[field];
      if (p.snapshot.orders) p.snapshot.orders = p.snapshot.orders.filter((o) => o.status === 'pending');
      if (p.snapshot.today_visits)
        p.snapshot.today_visits = p.snapshot.today_visits.map((v) => ({ ...v, amount: 0 }));
    }
    return json(p, response.status);
  } catch (err) {
    if (err.status) return json({ ok: false, error: err.message }, err.status);
    if (/constraint|unique|office_guard/i.test(err.message))
      return json({ ok: false, error: 'Already recorded or changed. Refresh and check.' }, 409);
    console.error('Office request failed', new URL(request.url).pathname, err.message?.split(':')[0]);
    return json({ ok: false, error: 'Operation failed. Check before retrying.' }, 500);
  }
}
