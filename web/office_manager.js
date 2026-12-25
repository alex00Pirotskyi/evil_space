// The page owns no credentials or persistent client-side history. Rebuild from the
// authenticated account on navigation, login, language changes and Telegram updates.
const paths={
  logout:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
  camera:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  send:'M12 20V4m-7 7 7-7 7 7',
  close:'M6 6l12 12M18 6 6 18',
  attach:'M18 12 10 20a5 5 0 0 1-7-7L14 2a4 4 0 0 1 6 6L9 19a2.5 2.5 0 0 1-4-4L15 5',
  star:'M12 1C11 9 9 11 1 12c8 1 10 3 11 11 1-8 3-10 11-11C15 11 13 9 12 1Z',
};
const icon=k=>`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`;

export function mountManager(root,state,{tr,esc,me,api,jpeg,cash,time,active,logout,lock,start,invite,joined}){
  const personal=state.personal===true;
  let photo='',busy=false,request='',polling=false,version=0;
  const btn=(cmd,title,symbol='',value='',cls='')=>`<button type="button" class="${cls}" data-do="${cmd}" data-v="${esc(value)}" aria-label="${esc(title)}" title="${esc(title)}">${symbol?icon(symbol):''}${cls==='icon'?'':esc(title)}</button>`;
  root.innerHTML=`<main class="mgr${personal?' private':''}">
    <header>
      <h1 class="brand"><span class="mark"></span>${personal?tr('Личный чат','Personal'):'Evil Space'} <span>${personal?'/work':'Manager'}</span></h1>
      ${me.owner?btn('lock',tr('Заблокировать','Lock')):''}
      ${btn('logout',tr('Выйти','Sign out'),'logout','','icon')}
    </header>
    <div class="mgr-thread" role="log" aria-live="polite"></div>
    <div class="mgr-bottom">
      <div class="mgr-status" role="status"></div>
      <div class="mgr-compose">
        <div class="mgr-attachment" hidden></div>
        ${btn('file',tr('Прикрепить фото','Attach photo'),'attach','','icon')}
        <textarea rows="1" maxlength="4000" aria-label="${tr('Сообщение','Message')}" placeholder="${personal?tr('Личное сообщение…','Personal message…'):tr('Сообщение или фото чека…','Message or receipt photo…')}"></textarea>
        ${btn('send',tr('Отправить','Send'),'send','','icon')}
        <input hidden type="file" accept="image/*" data-source="file">
      </div>
    </div>
    <dialog aria-label="Manager"><div class="mgr-dtop"><strong></strong>${btn('dismiss',tr('Закрыть','Close'),'close','','icon')}</div><div class="mgr-detail"></div></dialog>
  </main>`;
  const $=s=>root.querySelector(s), thread=$('.mgr-thread'), input=$('textarea'), dialog=$('dialog'),status=$('.mgr-status');
  const localTime=t=>esc(time(t));
  function modal(name,html){
    $('.mgr-dtop strong').textContent=name;
    $('.mgr-detail').innerHTML=html;
    if(!dialog.open)dialog.showModal();
  }
  const info=t=>`<p class="hint">${esc(t)}</p>`;
  const buttons=a=>a.ownerOnly&&!me.owner?info(tr('Требуется проверка владельца','Waiting for owner review'))+btn('owner',tr('Войти как владелец','Unlock as owner'))+btn('cancel',tr('Отменить','Cancel'),'',a.id):
    `<div class="mgr-actions">${btn('approve',tr('Подтвердить','Confirm'),'',a.id,'accept')}${btn('cancel',tr('Отменить','Cancel'),'',a.id)}</div>`;
  const record=(a,own=true)=>`<section class="mgr-card">
    <div class="mgr-label">#${a.id} · ${esc(a.kind)} · ${esc(a.state)}</div>
    <div class="mgr-text">${esc(a.summary)}</div>
    ${a.photo?btn('photo',tr('Показать фото','View photo'),'camera',a.turn):''}
    ${a.state==='pending'?buttons(a):''}
    ${own&&a.state==='saved'&&a.kind==='purchase'?btn('correct',tr('Исправить','Correct entry'),'',a.id):''}</section>`;
  function totals(r){
    const f=r.data;
    if(r.metric!=='finance'||!f)return '';
    const fields=[[tr('Получено','Net collected'),f.netCollected],[tr('Движение денег','Cash movement'),f.cashChange],
      [tr('Выручка','Earned revenue'),f.earned],[tr('Себестоимость','Serving costs'),-f.inputs],
      [tr('Списания','Waste'),-f.spoil],[tr('Другие расходы','Other costs'),-f.consumables-f.other],
      [tr('Постоянные','Fixed costs'),-f.fixed],[tr('Оценка прибыли','Estimated profit'),f.operatingProfitEstimate]];
    return `<section class="mgr-card mgr-facts">
      <small>${esc(r.from)}${r.to!==r.from?' → '+esc(r.to):''} · Nha Trang</small>
      ${fields.map(([k,n])=>`<div><span>${esc(k)}</span><b>${cash(n)}</b></div>`).join('')}
      ${f.missingFixed?.length?info(tr('Проверить','Check')+' · '+f.missingFixed.join(', ')):''}
      ${f.missing?.length?info(tr('Нет рецептов','Missing costs')+' · '+f.missing.join(', ')):''}
      </section>`;
  }
  function chart(r){
    if(!Array.isArray(r.data)||r.data.length<2||r.data.length>16)return '';
    const n=['netVnd','vnd','checkIns','contributionEstimate','total'].find(k=>r.data.every(item=>typeof item[k]==='number'));
    if(!n)return '';
    const peak=Math.max(1,...r.data.map(item=>Math.abs(item[n])));
    return `<section class="mgr-card"><div class="mgr-label">${esc(r.metric)} · ${esc(n)}</div>${r.data.map(item=>
      `<div class="mgr-bar"><span>${esc(item.bucket??item.key??item.name??item.vendor??(Number.isFinite(item.day)?new Date((item.day+25200)*1000).toISOString().slice(0,10):item.id))}</span>
       <i style="width:${Math.abs(item[n])*100/peak}%"></i><b>${esc(item[n].toLocaleString())}</b></div>`).join('')}</section>`;
  }
  const evidence=r=>`<details class="mgr-evidence"><summary>${esc(r.metric)} ${esc(r.from||'')} ${r.to&&r.to!==r.from?' – '+esc(r.to):''}</summary>
    <pre>${esc(JSON.stringify(r.data??r.error,null,2))}</pre></details>`;
  function linkedAnswer(t){
    const sources=(t.evidence||[]).flatMap(r=>r.sources||[]);
    return esc(t.answer).replace(/\[(\d+)\]/g,(tag,n)=>{
      const source=sources[n-1];
      if(source?.feed)return `<span class="mgr-label">${tag} ${esc(source.title)}</span>`;
      if(!source||!/^https?:\/\//i.test(source.url))return tag;
      return `<a class="mgr-source" href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${tag} ${esc(source.title)}</a>`;
    });
  }
  function message(t){
    if(t.channel==='reminder')return `<article><div class="mgr-label">${icon('star')} ${tr('Напоминание','Reminder')} · ${localTime(t.at)}</div><div class="mgr-text">${esc(t.answer)}</div></article>`;
    const pending=t.state==='running'||t.state==='queued';
    const a=t.action?record({id:t.action,kind:t.kind,summary:t.summary,state:t.decision,ownerOnly:t.owner_only}):'';
    const inviteButton=t.invite===undefined?'':`<div class="mgr-actions">${btn('invite',tr('Пригласить админа','Invite admin')+(t.invite?' · '+t.invite:''),'',t.invite,'accept')}</div>`;
    const files=t.photo?btn('photo',tr('Показать фото','View photo'),'camera',t.id):'';
    return `<article><div class="mgr-user"><div class="mgr-text">${esc(t.prompt)}</div>${files}</div>
      <div class="mgr-meta">${t.channel==='telegram'?'Telegram':'Admin'} · ${localTime(t.at)}</div>
      <div class="mgr-label">${icon('star')} ${personal?tr('Личный помощник','Personal assistant'):'Evil Manager'}</div>
      <div class="mgr-text ${t.state==='error'?'mgr-error':''}">${pending?tr('Обрабатываю…','Working…'):linkedAnswer(t)}</div>
      ${inviteButton}${a}${t.auto_candidate&&t.decision==='pending'?info(tr('Проверки пройдены. Требуется подтверждение.','Auto-save checks passed. Confirmation required during pilot.')):''}${(t.evidence||[]).map(r=>totals(r)+chart(r)).join('')}${t.evidence?.length?`<details class="mgr-evidence"><summary>${tr('Источники','Sources')} · ${t.evidence.length}</summary>${t.evidence.map(evidence).join('')}</details>`:''}</article>`;
  }

  const offline=()=>state.budget.mode==='off';
  const waiting=()=>state.turns.some(t=>['queued','running'].includes(t.state));
  const offlineText=()=>tr('Чат временно недоступен. Проверяю подключение…','Chat unavailable. Checking the connection…');
  function controls(){
    input.readOnly=busy;
    $('[data-do=send]').disabled=busy||(!photo&&!input.value.trim())||waiting()||
      (offline()&&!input.value.trim().startsWith('/'));
    $('[data-do=file]').disabled=busy||offline();
    root.querySelectorAll('[data-do=approve],[data-do=cancel]').forEach(el=>{
      el.disabled=busy||(el.dataset.do==='approve'&&(offline()||state.budget.mode==='read'));
    });
  }
  function draw(next,force=false){
    if(!active())return;
    const before=thread.scrollTop;
    const bottom=thread.scrollHeight-before-thread.clientHeight<88;
    state=next;
    const turns=new Set(state.turns.map(t=>t.action));
    const reviews=state.approvals.filter(a=>!turns.has(a.id)).map(a=>record({...a,state:'pending',ownerOnly:true},false));
    const notices=state.notices.map(n=>{
      let summary=n.result;
      try{summary=JSON.parse(n.result).text||summary;}catch{}
      return {at:n.at,html:`<article><div class="mgr-label">${icon('star')} Evil Manager · ${localTime(n.at)}</div>
        <div class="mgr-text">${esc(summary)}</div></article>`};
    });
    const content=[...state.turns.map(t=>({at:t.at,html:message(t)})),...notices].sort((a,b)=>a.at-b.at);
    const empty=!content.length&&!reviews.length;
    $('.mgr').classList.toggle('empty',empty);
    thread.innerHTML=empty?`<div class="mgr-empty">
      <span class="mark"></span><h2>${personal?tr('Чем могу помочь?','How can I help?'):tr('Что делаем сегодня?','What’s on your mind?')}</h2>
      ${personal?info(tr('Отдельная история · /work для возврата','Separate history · /work to return')):''}</div>`:
      content.map(x=>x.html).join('')+reviews.join('');
    status.textContent=offline()?offlineText():'';
    controls();
    thread.scrollTop=bottom||force?thread.scrollHeight:before;
  }
  const attachment=$('.mgr-attachment');
  function setPhoto(value){
    photo=value;
    attachment.hidden=!photo;
    attachment.innerHTML=photo?`<img alt="" src="${esc(photo)}">${btn('remove',tr('Убрать','Remove'),'close','','icon')}`:'';
    request='';
    controls();
  }
  async function load(file){
    if(!file||busy||offline())return;
    busy=true;controls();
    try{const image=await jpeg(file);if(active())setPhoto(image);}
    catch(e){status.textContent=e.message;}
    finally{busy=false;controls();}
  }
  const picker=$('[data-source=file]');
  picker.onchange=()=>{load(picker.files[0]);picker.value='';};
  input.oninput=()=>{
    request='';input.style.height='auto';input.style.height=Math.min(input.scrollHeight,140)+'px';controls();
  };
  input.onpaste=event=>{const f=event.clipboardData?.files[0];if(f){event.preventDefault();load(f);}};
  input.onkeydown=event=>{
    if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing&&matchMedia('(pointer:fine)').matches){
      event.preventDefault();if(!$('[data-do=send]').disabled)click('send');
    }
  };
  dialog.onclose=()=>$('.mgr-detail').replaceChildren();
  function ownerPrompt(openPrivate=false){
    if(me.owner)return start(openPrivate);
    modal(tr('Доступ владельца','Owner access'),`<form method="dialog">
      <label>${tr('Пароль владельца','Owner password')}<input autocomplete="off" type="password" required></label>
      <p role="alert"></p><button class="accept">${tr('Открыть','Unlock')}</button></form>`);
    const form=dialog.querySelector('form');
    form.onsubmit=async ev=>{
      ev.preventDefault();
      const field=form.querySelector('input'),password=field.value;
      field.value='';ev.submitter.disabled=true;
      try{
        await api('unlock',{password});
        if(active())await start(openPrivate);
      }catch(e){form.querySelector('p').textContent=e.message;}
      finally{ev.submitter.disabled=false;}
    };
    form.querySelector('input').focus();
  }
  function inviteForm(suggested){
    const login=/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(suggested)?suggested.toLowerCase():'';
    const create=tr('Создать приглашение','Create invitation');
    modal(tr('Новый администратор','Invite admin'),`<form method="dialog" class="invite" autocomplete="off">
      ${info(tr('Доступ к кассе, складу и отчётам. Временный пароль действует 24 часа.','Includes desk, stock and reports. The temporary password expires in 24 hours.'))}
      <label>${tr('Логин сотрудника','Staff login')}<input name="staff" value="${esc(login)}" required maxlength="64" pattern="[A-Za-z0-9][A-Za-z0-9._\\-]{0,63}" title="${tr('Латинские буквы, цифры, точка, дефис и подчёркивание','Letters, digits, dots, hyphens and underscores')}"
        placeholder="barista" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off"></label>
      <label>${tr('Пароль владельца','Owner password')}<input name="owner" type="password" required autocomplete="off"></label>
      <p role="alert"></p><button type="submit" class="accept">${create}</button>
    </form>`);
    const form=$('.invite'),staff=form.elements.staff,owner=form.elements.owner,submit=form.querySelector('[type=submit]');
    const warning=form.querySelector('[role=alert]'),dismiss=dialog.querySelector('[data-do=dismiss]');
    let replace='';
    staff.oninput=()=>{replace='';submit.textContent=create;warning.textContent='';};
    staff.onchange=()=>{staff.value=staff.value.trim().toLowerCase();};
    form.onsubmit=async e=>{
      e.preventDefault();
      if(submit.disabled)return;
      const login=staff.value.trim().toLowerCase();
      submit.disabled=staff.readOnly=owner.readOnly=dismiss.disabled=true;
      dialog.oncancel=ev=>ev.preventDefault();
      warning.textContent='';
      try{
        const result=await api('invite',{login,superPassword:owner.value,replacePending:!!login&&replace===login});
        owner.value='';
        if(active()&&form.isConnected)showInvitation(result);
      }catch(err){
        if(err.code==='pending_invite'){
          replace=login;
          warning.textContent=tr('Первый вход ещё не завершён. Выдать новый пароль? Старый сразу перестанет работать.',
            'First sign-in is unfinished. Replace the temporary password? The old one will stop working.');
          submit.textContent=tr('Заменить приглашение','Replace invitation');
        }else{
          owner.value='';
          warning.textContent=err.code==='active'?tr('Этот администратор уже активен. Пароль не изменён.','Already active. The password was left unchanged.'):
            err.status===403?tr('Проверь пароль владельца.','Check the owner password.'):
            err.status===401?tr('Войди заново и повтори /invite.','Sign in again and retry /invite.'):
            err.status===503?tr('Проверь настройку SUPER_ADMIN_PASSWORD в Cloudflare.','Check SUPER_ADMIN_PASSWORD in Cloudflare.'):
            err.status===429?tr('Повтори через минуту.','Try again in a minute.'):
            tr('Не удалось подтвердить создание. Повтори запрос с тем же логином.','Could not verify creation. Retry with the same login.');
        }
      }finally{
        submit.disabled=staff.readOnly=owner.readOnly=dismiss.disabled=false;
        dialog.oncancel=null;
      }
    };
    (login?owner:staff).focus();
  }

  function showInvitation({login,temporaryPassword,expiresAt}){
    const url='https://evils.space/admin#login='+encodeURIComponent(login);
    const note=tr('Войди, задай свой пароль и нажми «Подключить Telegram» → Start.',
      'Sign in, choose your own password, then tap Link Telegram → Start.');
    const expiry=tr('Действует до ','Valid until ')+time(expiresAt)+' · Nha Trang';
    const text=['Evil Space · '+tr('Вход для администратора','Admin sign-in'),url,'',
      tr('Логин','Login')+' · '+login,tr('Временный пароль','Temporary password')+' · '+temporaryPassword,expiry,'',note].join('\n');
    modal(tr('Приглашение готово','Invitation ready'),`<div class="invite-ready">
      ${info(tr('Отправь только сотруднику. После закрытия пароль не показывается.','Send only to the new admin. The password is shown just once.'))}
      <textarea readonly rows="10" aria-label="${tr('Приглашение','Invitation')}">${esc(text)}</textarea>
      <div class="mgr-actions"><button class="accept" id="copy-invite">${tr('Скопировать','Copy invitation')}</button>
      ${navigator.share?`<button id="share-invite">${tr('Поделиться','Share')}</button>`:''}</div>
      <p class="hint" role="status"></p></div>`);
    const message=$('.invite-ready [role=status]');
    $('#copy-invite').onclick=async()=>{
      try{await navigator.clipboard.writeText(text);message.textContent=tr('Скопировано','Copied');}
      catch{
        const area=$('.invite-ready textarea');
        if(!area)return;
        area.focus();area.select();area.setSelectionRange(0,text.length);
        message.textContent=tr('Выбери «Скопировать» на устройстве.','Select Copy on your device.');
      }
    };
    if($('#share-invite'))$('#share-invite').onclick=async()=>{
      try{await navigator.share({text});}
      catch(e){if(e.name!=='AbortError')message.textContent=tr('Скопируй приглашение вручную.','Copy the invitation manually.');}
    };
    $('#copy-invite').focus();
  }

  async function linkTelegram(first=false){
    const title=first?tr('Пароль сохранён','Password saved'):'Telegram';
    const later=first?btn('dismiss',tr('Позже','Later')):'';
    modal(title,info(tr('Готовлю личную ссылку…','Preparing your private link…'))+later);
    const pending=$('.mgr-detail').firstElementChild;
    try{
      const r=await api('telegram/link',{language:tr('ru','en')},true);
      if(!active()||!dialog.open||!pending.isConnected)return;
      if(!/^https:\/\/t\.me\/\w+\?start=a_[\w-]+$/.test(r.url))throw Error();
      modal(title,`<div class="invite-ready">
        ${info(tr('Открой бота со своего аккаунта Telegram и нажми Start. Ник вводить не нужно.',
          'Open the bot with your own Telegram account and tap Start. No username needed.'))}
        <a rel="noopener noreferrer" target="_blank" class="accept" href="${esc(r.url)}">${tr('Подключить Telegram','Link Telegram')}</a>
        ${info(tr('Личная ссылка до ','Private link valid until ')+time(r.expiresAt)+' · Nha Trang')}
        ${info(personal?tr('После привязки отправь /telegram ещё раз.','After linking, send /telegram here again.'):
          tr('Для новой ссылки отправь /telegram в этот чат.','Send /telegram in this chat for a fresh link.'))}${later}</div>`);
      $('.mgr-detail a').onclick=()=>dialog.close();
    }catch{
      if(active()&&dialog.open&&pending.isConnected)modal(title,
        info(tr('Не удалось создать ссылку. Попробуй /telegram в этом чате.','Could not create a link. Try /telegram in this chat.'))+later);
    }
  }

  // Account controls stay local. Never forward credentials or pairing links to the model.
  async function account(text){
    const cmd=text.split(/\s/)[0].toLowerCase();
    if(cmd==='/invite'){
      input.value='';input.oninput();
      if(photo)throw Error(tr('Отправь /invite без фото.','Send /invite without an image.'));
      inviteForm(text.slice(cmd.length).trim());
      return true;
    }
    if(!['/owner','/lock','/logout','/telegram','/clear','/personal','/work'].includes(cmd))return false;
    input.value='';input.oninput();
    if(text!==cmd||photo)throw Error(tr('Отправьте команду отдельно, без пароля.','Use the command alone, without a password.'));
    if(cmd==='/owner'&&!personal)await ownerPrompt();
    if(cmd==='/personal'&&!personal)await ownerPrompt(true);
    if(cmd==='/work'&&personal)await lock();
    if(cmd==='/logout')await logout();
    if(cmd==='/lock')await lock();
    if(cmd==='/telegram'&&personal&&state.link){
      const {uid,linked,name,allowed}=state.link;
      const title=allowed?tr('Отключить личный чат Telegram','Disconnect personal Telegram access'):
        tr('Разрешить доступ к личному чату в Telegram','Allow access to personal chat on Telegram');
      if(confirm(title+' · '+(name?'@'+name+' · ':'')+uid+'?')){
        draw(await api('manager-telegram',{uid,linked,enable:!allowed}));
        status.textContent=allowed?tr('Личный чат Telegram отключён.','Personal Telegram access removed.'):
          tr('Отправьте /personal в Telegram.','Send /personal on Telegram.');
      }
      return true;
    }
    if(cmd==='/telegram')await linkTelegram();
    if(cmd==='/clear'&&confirm(tr('Очистить переписку? Память и операции сохранятся.','Clear messages? Saved memories and business records will remain.'))){
      draw(await api('manager-clear',{confirm:true}),true);
    }
    return true;
  }
  async function click(cmd,v){
    if(cmd==='dismiss')return dialog.close();
    if(busy)return;
    if(cmd==='file')return picker.click();
    if(cmd==='remove')return setPhoto('');
    if(cmd==='owner')return ownerPrompt();
    if(cmd==='invite')return inviteForm(v);
    if(cmd==='correct'){
      input.value=tr('Исправить покупку #','Correct purchase #')+v+' — ';
      input.oninput();input.focus();return;
    }
    busy=true;version++;controls();
    status.textContent='';
    try {
      if(cmd==='logout')return await logout();
      if(cmd==='lock')return await lock();
      if(cmd==='photo'){
        const r=await api('manager-photo',{turn:+v});
        if(active())modal(tr('Фото','Attachment'),`<img alt="Receipt" src="${esc(r.image)}">`);
        return;
      }
      const text=input.value.trim();
      if(cmd==='send'&&text.startsWith('/')&&await account(text))return;
      if(cmd==='send'&&(offline()||!text&&!photo||waiting()))return;
      status.textContent=tr('Обрабатываю…','Working…');
      if(cmd==='send'){
        request||=crypto.randomUUID();
        // A local preview, never a persisted turn. Preserve the draft and its
        // request id on failure so a retry cannot duplicate a business action.
        const draft=input.value,requestId=request;
        status.textContent='';
        input.value='';input.style.height='auto';
        attachment.hidden=true;
        $('.mgr').classList.remove('empty');
        thread.querySelector('.mgr-empty')?.remove();
        thread.insertAdjacentHTML('beforeend',`<article class="mgr-sending">
          <div class="mgr-user"><div class="mgr-text">${esc(text)}${photo?icon('attach'):''}</div></div>
          <div class="mgr-label">${icon('star')} ${personal?tr('Личный помощник','Personal assistant'):'Evil Manager'}
            <span aria-label="${tr('Печатает','Typing')}" class="mgr-dots"><i></i><i></i><i></i></span>
          </div></article>`);
        thread.scrollTop=thread.scrollHeight;
        try{
          const updated=await api('manager-message',{text,request,image:photo,language:tr('ru','en')});
          if(!active())return;
          input.oninput();setPhoto('');
          draw(updated,true);
          const completed=updated.turns.find(t=>t.request===requestId&&t.channel==='web');
          if(completed?.invite!==undefined)inviteForm(completed.invite);
        }catch(e){
          if(active()){
            input.value=draft;input.style.height=Math.min(input.scrollHeight,140)+'px';
            attachment.hidden=!photo;
            draw(state,true);
          }
          throw e;
        }
      }else if(cmd==='approve'||cmd==='cancel'){
        const updated=await api('manager-decision',{id:+v,accept:cmd==='approve'});
        draw(updated);
      }
    }catch(e){if(active()&&personal&&e.status===403)return lock();if(active())status.textContent=e.message;}
    finally{busy=false;if(active()){controls();if(offline())status.textContent=offlineText();}}
  }
  root.querySelector('.mgr').onclick=ev=>{
    const el=ev.target.closest('[data-do]');
    if(el&&!el.disabled)click(el.dataset.do,el.dataset.v);
  };
  draw(state,true);
  if(invite!==undefined)inviteForm(invite);
  else if(joined)linkTelegram(true);
  const refresh=async()=>{
    if(!active())return;
    if(!busy&&!polling&&!document.hidden&&!dialog.open){
      polling=true;
      const captured=version;
      try{
        const next=await api('manager');
        if(!busy&&active()&&version===captured){
          if(JSON.stringify(next)!==JSON.stringify(state))draw(next);
          else if(status.dataset.network)status.textContent=offline()?offlineText():'';
          delete status.dataset.network;
        }
      }catch(e){
        if(active()&&personal&&e.status===403)return lock();
        if(active()&&!busy&&version===captured){status.dataset.network='1';status.textContent=e.message;}
      }finally{polling=false;}
    }
    if(active())setTimeout(refresh,waiting()?2500:offline()?5000:18000);
  };
  setTimeout(refresh,offline()?4000:9000);
}
