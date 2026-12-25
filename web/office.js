'use strict';
import { mountManager } from './office_manager.js?v=chat6';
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
    throw Object.assign(Error(data.error || String(res.status)), { status: res.status, code: data.code });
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
// Links contain a suggested login only. No password or grant travels in
// the URL. Keep the suggestion through sign-in, then consume it once.
let inviteFor,loginFor='';
function readLink(){
  const parts = new URLSearchParams(location.hash.slice(1));
  if(!parts.has('invite')&&!parts.has('login'))return false;
  const invite=parts.has('invite');
  const value=parts.get(invite?'invite':'login').trim().toLowerCase();
  const login=/^[a-z0-9][a-z0-9._-]{0,63}$/.test(value)?value:'';
  inviteFor=invite?login:undefined;
  loginFor=invite?'':login;
  history.replaceState(null,'',location.pathname+location.search);
  return true;
}
readLink();
window.addEventListener('hashchange',()=>{if(readLink())start();});
function auth(mode = 'login', username = loginFor) {
  const rev = reset();
  const change = mode === 'password/change', join = mode === 'register';
  document.documentElement.lang = tr('ru','en');
  const heading = change ? tr('Новый пароль','New password') :
    join ? tr('Запросить доступ','Request access') : tr('Вход','Sign in');
  app.innerHTML = `<main class="auth"><form method="post">
    <div class="brand"><span class="mark"></span>Evil Space<button type="button" id="lang">${tr('EN','RU')}</button></div>
    <h1>${heading}</h1>
    ${change?`<input type="hidden" name="login" autocomplete="username" value="${esc(username)}">
      <p class="hint">${esc(username)} · ${tr('Придумай свой пароль вместо временного.','Choose your own password to replace the temporary one.')}</p>`:
      `${!join&&inviteFor!==undefined?`<p class="hint">${tr('Войди в свой аккаунт, чтобы пригласить админа.','Sign in to your own account to invite an admin.')}</p>`:''}
       <label>${join?'Email':tr('Логин','Login')}<input type="${join?'email':'text'}" value="${esc(join?'':username)}"
      name="${join?'email':'login'}" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required></label>`}
    <div><label for="pass">${change?tr('Твой новый пароль','Your new password'):loginFor&&!join?tr('Временный пароль','Temporary password'):tr('Пароль','Password')}</label>
      <div class="auth-pass"><input id="pass" type="password" name="password" maxlength="200" required
        autocomplete="${change||join?'new':'current'}-password">
        <button type="button" id="reveal" aria-pressed="false">${tr('Показать','Show')}</button></div></div>
    <button type="submit" class="accept">${change?tr('Сохранить','Save'):heading}</button>
    ${change?'':`<button type="button" id="switch">${join?tr('Войти','Sign in'):tr('Запросить доступ','Request access')}</button>`}
  </form></main>`;
  app.querySelector('#lang').onclick = () => {
    ru = !ru;
    localStorage.setItem('evil_office_lang',tr('ru','en'));
    auth(mode,app.querySelector('[name=login]')?.value);
  };
  const pass=app.querySelector('#pass');
  app.querySelector('#reveal').onclick=ev=>{
    const reveal=pass.type==='password';
    pass.type=reveal?'text':'password';
    ev.currentTarget.setAttribute('aria-pressed',String(reveal));
    ev.currentTarget.textContent=reveal?tr('Скрыть','Hide'):tr('Показать','Show');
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
      loginFor='';
      if (r.mustChangePassword) return auth('password/change',r.login);
      sessions?.postMessage('login');
      await start(false,change?r.login:'');
    } catch(e) {
      if (rev !== revision) return;
      if(change && (e.status===401||e.status===409)){
        auth('login',username);
        return toast(tr('Войди снова с последним паролем.','Sign in again using the latest password.'));
      }
      const message=e.status===401?tr('Неверный логин или пароль. Проверь последнее приглашение.','Incorrect login or password. Check your latest invitation.'):
        e.status===410?tr('Срок приглашения истёк. Попроси владельца выдать новое.','Invitation expired. Ask the owner for a new one.'):
        e.status===429?tr('Повтори через минуту.','Try again in a minute.'):
        change&&e.status===400?tr('Новый пароль должен отличаться от временного.','Choose a different password from the temporary one.'):e.message;
      toast(message);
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
async function start(personal=false,joined=''){
  const rev = reset();
  const active = () => rev === revision;
  document.documentElement.lang = tr('ru','en');
  app.innerHTML = '<main class="loading" role="status">Evil Space</main>';
  try {
    const session = await api('session',null,true);
    if (!active()) return;
    if (!session.authenticated) return auth();
    if (session.mustChangePassword) return auth('password/change',session.login);
    // The selected conversation has its own endpoints and still needs server authorization.
    const chatApi=(action,body,raw)=>api(personal && action.startsWith('manager')
      ?action.replace(/^manager/,'manager-personal'):action,body,raw);
    const [account, state] = await Promise.all([api('session'),chatApi('manager')]);
    if (!active()) return;
    me = account;
    if (me.owner) lockTimer = setTimeout(lock,Math.max(0,me.until-me.now)*1000);
    const invite=inviteFor;
    inviteFor=undefined;
    if(loginFor && loginFor!==me.email) toast(tr('Сначала выйди из другого аккаунта.','Sign out of the other account first.'));
    if(loginFor===me.email)loginFor='';
    mountManager(app,state,{tr,esc,me,api:chatApi,jpeg,cash,time,active,logout,lock,start,invite,joined:joined===me.email});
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
