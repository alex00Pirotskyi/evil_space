// A chat can only suggest a login. Only the authenticated web form can
// issue an invitation, after checking the owner password.
export function inviteLogin(value) {
  const login=typeof value==='string'?value.trim().toLowerCase():'';
  // Never use a Telegram handle as proof of identity or put an email in a link.
  return /^[a-z0-9][a-z0-9._-]{0,63}$/.test(login)?login:'';
}

// Suppress labelled credentials before persistence and when reading older
// turns. An invitation never needs a password in the message.
export function redactPasswords(text) {
  return text?.replace(/(^|[^\p{L}\p{N}])((?:super|temp(?:orary)?|owner)?password|pwd|пароль|mật khẩu)(?:\s*[:=·]\s*|\s+(?:(?:именно|is)\s+)?(?=\S*\d))[^\r\n]+/giu,
    '$1$2 [•••]');
}

export function invitation(login,lang) {
  const name=inviteLogin(login);
  const [title,reply]=lang==='ru'?
    ['Пригласить админа','Подтверди доступ на сайте паролем владельца. Там появится приглашение с временным паролем. Telegram сотрудник подключит сам при первом входе.']:
    lang==='vi'?
    ['Mời quản trị viên','Xác nhận bằng mật khẩu chủ sở hữu trên trang web để nhận lời mời có mật khẩu tạm thời. Nhân viên tự liên kết Telegram khi đăng nhập lần đầu.']:
    ['Invite admin','Confirm with the owner password on the site to get a shareable invitation with a temporary password. The new admin can link Telegram at first sign-in.'];
  return {title:name?title+' · '+name:title,reply,url:'https://evils.space/admin#invite='+name};
}
