import { authenticatedAdmin, timingSafeEqual } from './index.js';
import { DAY, check, dbFor, json, now } from './office_common.js';
import { inviteLogin } from './office_invite.js';

// Stay compatible with the ordinary admin login and session readers. Only
// accounts with an outstanding invitation enter the setup flow below.
const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const random = size => crypto.getRandomValues(new Uint8Array(size));
const urlToken = bytes => encode(bytes).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const utf8 = new TextEncoder();

async function passwordDigest(password,salt) {
  const key=await crypto.subtle.importKey('raw',utf8.encode(password),'PBKDF2',false,['deriveBits']);
  return encode(await crypto.subtle.deriveBits({
    name:'PBKDF2',hash:'SHA-256',iterations:50000,
    salt:Uint8Array.from(atob(salt),ch=>ch.charCodeAt(0)),
  },key,256));
}

// Never invoked by a model or a Telegram callback. Every issuance requires
// a fresh owner password, including when the site is already unlocked.
export async function issueInvitation(d,session,b) {
  check(d.env.SUPER_ADMIN_PASSWORD,'Owner password is not configured.',503);
  check(timingSafeEqual(b.superPassword,d.env.SUPER_ADMIN_PASSWORD),'Wrong owner password.',403);
  const login=inviteLogin(b.login);
  check(login,'Enter a valid staff login.');
  const existing=await d.get('SELECT id,status,must_change_password,password_hash FROM admins WHERE email=?',login);
  if(existing){
    if(existing.status!=='approved'||!existing.must_change_password)
      return json({ok:false,code:'active',error:'Login already in use.'},409);
    if(b.replacePending!==true)
      return json({ok:false,code:'pending_invite',error:'Invitation not yet claimed.'},409);
  }else check(!b.replacePending,'Invitation changed. Check the login.',409);

  const temporaryPassword=urlToken(random(12)),salt=encode(random(16));
  const hash=await passwordDigest(temporaryPassword,salt);
  const expiresAt=now()+DAY;
  const ops=[d.guard(`EXISTS(SELECT 1 FROM admin_sessions s JOIN admins a ON s.admin_id=a.id
    WHERE s.id=? AND a.id=? AND s.expires_at>unixepoch() AND a.status='approved' AND a.must_change_password=0)`,
    session.session_id,d.admin)];
  if(existing){
    ops.push(
      d.guard(`EXISTS(SELECT 1 FROM admins WHERE id=? AND email=? AND password_hash=?
        AND status='approved' AND must_change_password=1)`,existing.id,login,existing.password_hash),
      d.s(`UPDATE admins SET password_hash=?,password_salt=?,created_by_email=?,temporary_expires_at=?
        WHERE id=?`,hash,salt,d.actor,expiresAt,existing.id),
      d.s('DELETE FROM admin_sessions WHERE admin_id=?',existing.id),
      d.s('DELETE FROM admin_telegram_link_tokens WHERE admin_id=?',existing.id)
    );
  }else{
    ops.push(d.s(`INSERT INTO admins(email,password_hash,password_salt,status,created_at,approved_at,
      must_change_password,created_by_email,temporary_expires_at)
      VALUES(?,?,?,'approved',?,?,1,?,?)`,login,hash,salt,d.at,d.at,d.actor,expiresAt));
  }
  await d.commit(ops,existing?'admin.reinvite':'admin.invite',login,{expiresAt});
  return json({ok:true,login,temporaryPassword,expiresAt,mustChangePassword:true},201);
}

async function setupSession(d,row,activation) {
  const token=urlToken(random(32));
  const hash=urlToken(await crypto.subtle.digest('SHA-256',utf8.encode(token)));
  const at=now(),expires=activation?at+14*DAY:row.temporary_expires_at;
  check(row.temporary_expires_at>at,'Invitation expired. Ask the owner for a new invitation.',410);
  // Re-check the exact password version and setup session at commit time.
  // The old setup session can never become an ordinary session.
  const ops=[d.guard(`EXISTS(SELECT 1 FROM admins WHERE id=? AND status='approved'
    AND must_change_password=1 AND password_hash=? AND temporary_expires_at>unixepoch())`,
    row.id,row.password_hash)];
  if(activation){
    ops.push(
      d.guard('EXISTS(SELECT 1 FROM admin_sessions WHERE id=? AND admin_id=? AND expires_at>unixepoch())',
        activation.session,row.id),
      d.s(`UPDATE admins SET password_hash=?,password_salt=?,must_change_password=0,
        temporary_expires_at=NULL WHERE id=?`,activation.hash,activation.salt,row.id),
      d.s('DELETE FROM admin_sessions WHERE admin_id=?',row.id)
    );
  }else ops.push(d.s('DELETE FROM admin_sessions WHERE admin_id=? AND expires_at<=?',row.id,at));
  ops.push(d.s('INSERT INTO admin_sessions(admin_id,token_hash,created_at,expires_at) VALUES(?,?,?,?)',
    row.id,hash,at,expires));
  if(activation)await d.commit(ops,'admin.activate',row.id);
  else await d.env.evil_space.batch(ops);
  const response=json({ok:true,authenticated:true,login:row.email,email:row.email,mustChangePassword:!activation});
  response.headers.set('Set-Cookie',`__Host-evil_admin_session=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${expires-at}`);
  return response;
}

export async function invitationAccess(request,env,path,b,next) {
  const session=path==='password/change'?await authenticatedAdmin(request,env):null;
  if(path==='password/change')check(session,'Sign in required.',401);
  const login=inviteLogin(session?.email??b.login??b.email);
  if(!login)return next();
  const d=dbFor(env,session||{email:login});
  const row=await d.get(`SELECT id,email,password_hash,password_salt,temporary_expires_at
    FROM admins WHERE email=? AND status='approved' AND must_change_password=1
    AND temporary_expires_at IS NOT NULL`,login);
  if(!row)return next();
  const password=b.password;
  check(typeof password==='string'&&password.length>0&&password.length<=200,
    session?'Enter a new password.':'Invalid login or password.',session?400:401);
  const matches=timingSafeEqual(await passwordDigest(password,row.password_salt),row.password_hash);
  if(!session){
    check(matches,'Invalid login or password.',401);
    return setupSession(d,row);
  }
  check(!matches,'Choose a different password from the temporary one.');
  const salt=encode(random(16)),hash=await passwordDigest(password,salt);
  return setupSession(d,row,{salt,hash,session:session.session_id});
}
