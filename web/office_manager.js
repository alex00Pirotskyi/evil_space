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

export function mountManager(root,state,{tr,esc,me,api,jpeg,cash,time,active,logout,lock,start}){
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
    const files=t.photo?btn('photo',tr('Показать фото','View photo'),'camera',t.id):'';
    return `<article><div class="mgr-user"><div class="mgr-text">${esc(t.prompt)}</div>${files}</div>
      <div class="mgr-meta">${t.channel==='telegram'?'Telegram':'Admin'} · ${localTime(t.at)}</div>
      <div class="mgr-label">${icon('star')} ${personal?tr('Личный помощник','Personal assistant'):'Evil Manager'}</div>
      <div class="mgr-text ${t.state==='error'?'mgr-error':''}">${pending?tr('Обрабатываю…','Working…'):linkedAnswer(t)}</div>
      ${a}${t.auto_candidate&&t.decision==='pending'?info(tr('Проверки пройдены. Требуется подтверждение.','Auto-save checks passed. Confirmation required during pilot.')):''}${(t.evidence||[]).map(r=>totals(r)+chart(r)).join('')}${t.evidence?.length?`<details class="mgr-evidence"><summary>${tr('Источники','Sources')} · ${t.evidence.length}</summary>${t.evidence.map(evidence).join('')}</details>`:''}</article>`;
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
  // Account controls stay local. Never forward credentials or pairing links to the model.
  async function account(text){
    const cmd=text.split(/\s/)[0].toLowerCase();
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
    if(cmd==='/telegram'){
      const r=await api('telegram/link',{language:tr('ru','en')},true);
      if(active()&&/^https:\/\/t\.me\/\w+\?start=a_[\w-]+$/.test(r.url)){
        modal('Telegram',`<a rel="noopener noreferrer" target="_blank" class="accept" href="${esc(r.url)}">${tr('Подключить Telegram','Link Telegram')}</a>
          ${info(tr('Личная ссылка до ','Private link valid until ')+localTime(r.expiresAt))}${personal?info(tr('После привязки отправьте /telegram ещё раз.','After linking, send /telegram here again.')):''}`);
      }
    }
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
        const draft=input.value;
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
