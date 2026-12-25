'use strict';
import { mountManager } from './office_manager.js?v=chat5';
const app = document.querySelector('#app');
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x],
  );
const vn = (n) => (n == null ? '—' : Math.round(n).toLocaleString('ru-RU').replaceAll('\u00a0', ' '));
const cash = (n) => (n == null ? '—' : vn(n) + ' ₫');
function toast(msg) {
  const el = document.querySelector('#notice');
  el.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.textContent = ''), 5000);
}
async function api(action, body = {}, raw = false) {
  const res = await fetch('/api/admin/' + (raw ? '' : 'office/') + action, {
    method: body === null ? 'GET' : 'POST',
    cache: 'no-store',
    credentials: 'same-origin',
    ...(body === null ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const data = await res.json();
  if (res.status === 401 && me && !raw) auth();
  if (!res.ok || !data.ok)
    throw Object.assign(Error(data.error || String(res.status)), { status: res.status });
  return data;
}

async function jpeg(file) {
  if (!file?.size) return '';
  if (file.size > 20000000) throw Error(tr('Файл до 20 МБ', '20 MB maximum'));
  const img = await createImageBitmap(file);
  const c = document.createElement('canvas');
  for (const edge of [1600, 1280, 960, 760]) {
    const scale = Math.min(1, edge / Math.max(img.width, img.height));
    c.width = img.width * scale;
    c.height = img.height * scale;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const val = c.toDataURL('image/jpeg', 0.75);
    if (val.length <= 460000) {
      img.close();
      return val;
    }
  }
  img.close();
  throw Error(tr('Уменьшите фото', 'Reduce photo size'));
}

let ru = localStorage.getItem('evil_office_lang') !== 'en';
let me, lockTimer, toastTimer, revision = 0;
const tr = (a,b) => ru ? a : b;
const time = t => new Date(t*1000).toLocaleString(tr('ru-RU','en-GB'), {
  timeZone: 'Asia/Ho_Chi_Minh', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
});
const sessions = 'BroadcastChannel' in window ? new BroadcastChannel('evil-office-session') : null;
if (sessions) sessions.onmessage = ({data}) => {
  if (data === 'logout') auth();
  if (data === 'locked' && me?.owner) start();
  if (data === 'login') start();
};
function reset(){
  clearTimeout(lockTimer);
  me = null;
  app.replaceChildren();
  document.querySelector('#notice').textContent = '';
  return ++revision;
}
function auth(mode = 'login') {
  const rev = reset();
  const change = mode === 'password/change', join = mode === 'register';
  document.documentElement.lang = tr('ru','en');
  const heading = change ? tr('Новый пароль','New password') :
    join ? tr('Запросить доступ','Request access') : tr('Вход','Sign in');
  app.innerHTML = `<main class="auth"><form method="post">
    <div class="brand"><span class="mark"></span>Evil Space<button type="button" id="lang">${tr('EN','RU')}</button></div>
    <h1>${heading}</h1>
    ${change?'':`<label>${join?'Email':tr('Логин','Login')}<input type="${join?'email':'text'}"
      name="${join?'email':'login'}" autocomplete="username" autocapitalize="none" required></label>`}
    <label>${tr('Пароль','Password')}<input type="password" name="password" required
      autocomplete="${change||join?'new':'current'}-password"></label>
    <button type="submit" class="accept">${change?tr('Сохранить','Save'):heading}</button>
    ${change?'':`<button type="button" id="switch">${join?tr('Войти','Sign in'):tr('Запросить доступ','Request access')}</button>`}
  </form></main>`;
  app.querySelector('#lang').onclick = () => {
    ru = !ru;
    localStorage.setItem('evil_office_lang',tr('ru','en'));
    auth(mode);
  };
  if (!change) app.querySelector('#switch').onclick = () => auth(join?'login':'register');
  app.querySelector('form').onsubmit = async ev => {
    ev.preventDefault();
    const form = ev.currentTarget, submit = form.querySelector('[type=submit]');
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      const r = await api(mode,Object.fromEntries(new FormData(form)),true);
      if (rev !== revision) return;
      if (join) {
        auth();
        return toast(tr('Запрос отправлен владельцу.','Request sent for approval.'));
      }
      if (r.mustChangePassword) return auth('password/change');
      sessions?.postMessage('login');
      await start();
    } catch(e) {
      if (rev === revision) toast(e.message);
    } finally { submit.disabled = false; }
  };
}
async function logout() {
  await api('logout',{},true);
  sessions?.postMessage('logout');
  auth();
}
async function lock() {
  reset();
  try { await api('lock'); }
  catch { return auth(); }
  sessions?.postMessage('locked');
  await start();
}
async function start(personal=false){
  const rev = reset();
  const active = () => rev === revision;
  document.documentElement.lang = tr('ru','en');
  app.innerHTML = '<main class="loading" role="status">Evil Space</main>';
  try {
    const session = await api('session',null,true);
    if (!active()) return;
    if (!session.authenticated || session.mustChangePassword) return auth(session.mustChangePassword?'password/change':'login');
    // The selected conversation has its own endpoints and still needs server authorization.
    const chatApi=(action,body,raw)=>api(personal && action.startsWith('manager')
      ?action.replace(/^manager/,'manager-personal'):action,body,raw);
    const [account, state] = await Promise.all([api('session'),chatApi('manager')]);
    if (!active()) return;
    me = account;
    if (me.owner) lockTimer = setTimeout(lock,Math.max(0,me.until-me.now)*1000);
    mountManager(app,state,{tr,esc,me,api:chatApi,jpeg,cash,time,active,logout,lock,start});
  } catch(e) {
    if (!active()) return;
    if (e.status === 401) return auth();
    if (personal && e.status === 403) return lock();
    app.innerHTML = `<main class="loading"><p>${tr('Не удалось загрузить чат.','Could not load chat.')}</p>
      <button class="accept">${tr('Повторить','Retry')}</button></main>`;
    app.querySelector('button').onclick = () => start(personal);
  }
}
window.addEventListener('pageshow',ev => { if(ev.persisted) start(); });
start();
