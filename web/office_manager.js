// The page owns no credentials or persistent client-side history. Rebuild from the
// authenticated account on navigation, login, language changes and Telegram updates.
const paths={
  camera:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  send:'M12 20V4m-7 7 7-7 7 7',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  ledger:'M4 19V5m0 14h16M8 15v-4m5 4V6m5 9V9',
  close:'M6 6l12 12M18 6 6 18',
  attach:'M18 12 10 20a5 5 0 0 1-7-7L14 2a4 4 0 0 1 6 6L9 19a2.5 2.5 0 0 1-4-4L15 5',
  memory:'M6 4h12v17l-6-4-6 4Z',
  star:'M12 1C11 9 9 11 1 12c8 1 10 3 11 11 1-8 3-10 11-11C15 11 13 9 12 1Z',
};
const icon=k=>`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`;
const cost=n=>'$'+(n/1e9).toFixed(2);

export function mountManager(root,state,{tr,esc,me,api,jpeg,go,report,cash,toast,time,active}){
  let photo='',busy=false,request='',polling=false;
  const can=r=>me.roles.includes(r)||me.owner;
  const btn=(cmd,title,symbol='',value='',cls='')=>`<button type="button" class="${cls}" data-do="${cmd}" data-v="${esc(value)}" aria-label="${esc(title)}" title="${esc(title)}">${symbol?icon(symbol):''}${cls==='icon'?'':esc(title)}</button>`;
  root.innerHTML=`<section class="mgr">
    <div class="mgr-head">
      <h1>Evil <span>Manager</span></h1>
      <div class="mgr-tools">
        ${btn('go',tr('Финансы','Reports'),'ledger','reports')}
        ${btn('memory',tr('Память','Memory'),'memory')}
        ${btn('activity',tr('Смена','Shift'),'clock','','compact')}
      </div>
    </div>
    <div class="mgr-body">
      <div class="mgr-main">
        <div class="mgr-thread" role="log" aria-live="polite"></div>
        <div class="mgr-bottom">
          <div class="mgr-status" role="status"></div>
          <div class="mgr-compose">
            <div class="mgr-attachment" hidden></div>
            <textarea rows="1" maxlength="4000" aria-label="${tr('Сообщение','Message')}" placeholder="${tr('Спросите или добавьте чек…','Ask a question or attach a receipt…')}"></textarea>
            <div class="mgr-buttons">
              ${btn('camera',tr('Камера','Camera'),'camera','','icon')}
              ${btn('file',tr('Выбрать фото','Attach photo'),'attach','','icon')}
              <span class="mgr-mode"></span>
              ${btn('send',tr('Отправить','Send'),'send','','icon')}
            </div>
            <input hidden type="file" accept="image/*" capture="environment" data-source="camera">
            <input hidden type="file" accept="image/*" data-source="file">
          </div>
          <div class="mgr-quick">
            ${can('desk')?btn('go',tr('Касса','Till'),'','till')+btn('go',tr('Клиенты','Guests'),'','clients'):''}
            ${can('stock')?btn('go',tr('Склад ±','Stock ±'),'','inventory'):''}
            ${btn('briefs',tr('Сводки','Briefings'))}
          </div>
        </div>
      </div>
      <div class="mgr-side"></div>
    </div>
    <dialog aria-label="Manager"><div class="mgr-dtop"><strong></strong>${btn('dismiss',tr('Закрыть','Close'),'close','','icon')}</div><div class="mgr-detail"></div></dialog>
  </section>`;
  const $=s=>root.querySelector(s), thread=$('.mgr-thread'), input=$('textarea'), dialog=$('dialog'),status=$('.mgr-status');
  const localTime=t=>esc(time(t));
  function modal(name,html){
    $('.mgr-dtop strong').textContent=name;
    $('.mgr-detail').innerHTML=html;
    if(!dialog.open)dialog.showModal();
  }
  const info=t=>`<p class="hint">${esc(t)}</p>`;
  const empty=()=>info(tr('Записей пока нет','No records yet'));
  const buttons=a=>a.ownerOnly&&!me.owner?info(tr('Требуется проверка владельца','Waiting for owner review'))+btn('cancel',tr('Отменить','Cancel'),'',a.id):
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
      ${btn('report',tr('Детали','See breakdown'),'ledger',r.from+'|'+r.to)}</section>`;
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
  function message(t){
    const pending=t.state==='running'||t.state==='queued';
    const a=t.action?record({id:t.action,kind:t.kind,summary:t.summary,state:t.decision,ownerOnly:t.owner_only}):'';
    const files=t.photo?btn('photo',tr('Показать фото','View photo'),'camera',t.id):'';
    return `<article><div class="mgr-user"><div class="mgr-text">${esc(t.prompt)}</div>${files}</div>
      <div class="mgr-meta">${t.channel==='telegram'?'Telegram':'Admin'} · ${localTime(t.at)}</div>
      <div class="mgr-label">${icon('star')} Evil Manager</div>
      <div class="mgr-text ${t.state==='error'?'mgr-error':''}">${pending?tr('Обрабатываю…','Working…'):esc(t.answer)}</div>
      ${a}${t.auto_candidate&&t.decision==='pending'?info(tr('Проверки пройдены. Требуется подтверждение.','Auto-save checks passed. Confirmation required during pilot.')):''}${(t.evidence||[]).map(r=>totals(r)+chart(r)).join('')}${t.evidence?.length?`<details class="mgr-evidence"><summary>${tr('Источники','Sources')} · ${t.evidence.length}</summary>${t.evidence.map(evidence).join('')}</details>`:''}</article>`;
  }
  function side(){
    const s=state.overview,b=state.budget;
    const metric=(label,n,key)=>`<button type="button" data-do="go" data-v="${key}"><span>${label}</span><b>${esc(n)}</b></button>`;
    return `<h3>${tr('Сегодня','Today')} · Nha Trang</h3>
     <section class="mgr-metrics">
     ${metric(tr('Получено','Net collected'),cash(s.net),'reports')}
     ${can('desk')?metric(tr('Пришли','Checked in'),s.arrivals,'today')+metric(tr('Ждут оплаты','Awaiting payment'),s.pending,'today'):''}
     ${can('stock')?metric(tr('На нуле','Zero stock'),s.missing,'inventory'):''}</section>
     ${state.approvals.length?`<h3>${tr('На проверку','Review')}</h3>`+state.approvals.map(a=>record({...a,state:'pending',ownerOnly:true},false)).join(''):''}
     <h3>${tr('Мои задачи','My tasks')} · ${state.tasks.length}</h3>
     ${state.tasks.map(t=>`<button type="button" class="mgr-task" data-do="task" data-v="${t.id}">${esc(t.title)}<small>#${t.id} · ${localTime(t.due)}</small></button>`).join('')||info(tr('Нет открытых задач','No open tasks'))}
     <div class="mgr-cost"><h3>OpenAI · ${b.month}</h3><strong>${cost(b.nanos)} / $100</strong>
      ${b.alert?'<span class="mgr-error">'+tr('Использовано не менее ','At least ')+b.alert+'% '+tr('бюджета','of budget used')+'</span>':''}
      <progress max="${b.limit}" value="${b.nanos}"></progress>
      <small>${b.calls} ${tr('запросов','calls')}${b.held?' · '+cost(b.held)+' '+tr('в резерве','reserved'):''}</small></div>`;
  }
  function draw(s,force=false){
    if(!active())return;
    const atBottom=thread.scrollHeight-thread.scrollTop-thread.clientHeight<80;
    const before=thread.scrollTop;
    state=s;
    const off=s.budget.mode==='off';
    const label={auto:tr('Автосохранение чеков','Receipt auto-save'),review:tr('С проверкой','Review mode'),read:tr('Только чтение','Read only'),off:tr('Не подключён','Offline')};
    $('.mgr-mode').textContent=label[s.budget.mode];
    $('.mgr-side').innerHTML=side();
    input.disabled=off;
    thread.innerHTML=s.turns.length?s.turns.map(message).join(''):`<div class="mgr-empty"><div class="mgr-sigil">${icon('star')}</div>
     <h2>${tr('Что на повестке?','What’s on your mind?')}</h2>
     <p>${tr('Обсудите смену, проверьте прибыль или пришлите фото покупки.','Review your shift, explore profit or send a purchase photo.')}</p>
     <small>Admin &nbsp; · &nbsp; Telegram</small></div>`;
    if(off)status.textContent=tr('Чат недоступен. Инструменты доступны ниже.','Chat is offline. Manual tools are available below.');
    if(!busy) setBusy(false);
    if(atBottom||force)thread.scrollTop=thread.scrollHeight;
    else thread.scrollTop=before;
  }
  function setBusy(v){
    busy=v;
    for(const el of root.querySelectorAll('[data-do="send"],[data-do="approve"],[data-do="cancel"],[data-do="camera"],[data-do="file"]')){
      el.disabled=v||state.budget.mode==='off';
    }
    input.readOnly=v;
  }
  function photoView(){
    const attached=$('.mgr-attachment');
    attached.hidden=!photo;
    attached.innerHTML=photo?`<img alt="" src="${esc(photo)}">${btn('remove',tr('Убрать','Remove'),'close','','icon')}`:'';
    request='';
  }
  async function load(file){
    if(!file||busy||input.disabled)return;
    setBusy(true);
    try{photo=await jpeg(file);photoView();}catch(e){toast(e.message);}finally{setBusy(false);}
  }
  root.querySelectorAll('[data-source]').forEach(el=>el.onchange=()=>{load(el.files[0]);el.value='';});
  input.oninput=()=>{request='';input.style.height='auto';input.style.height=Math.min(input.scrollHeight,140)+'px';};
  input.onpaste=event=>{const f=event.clipboardData?.files[0];if(f){event.preventDefault();load(f);}};
  input.onkeydown=event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing&&matchMedia('(pointer:fine)').matches){event.preventDefault();click('send');}};
  async function click(cmd,v){
    if(cmd==='report'){report(...v.split('|'));return;}
    if(cmd==='go'){dialog.close();go(v);return;}
    if(cmd==='dismiss')return dialog.close();
    if(cmd==='activity')return modal(tr('Смена','Shift'),side());
    if(cmd==='memory')return modal(tr('Память','Memory'),
      (state.memory.map(m=>`<section class="mgr-card"><small>${m.scope?tr('Личное','Personal'):tr('Бизнес','Business')}</small><p><b>${esc(m.name)}</b></p><p>${esc(m.value)}</p>
      ${m.scope||me.owner?btn('forget',tr('Забыть','Forget'),'',m.id):''}</section>`).join('')||empty())+
      info(tr('История общая с вашим Telegram. Очистка не удалит операции и сохранённые факты.','History is shared with your linked Telegram. Clearing chat keeps business records and saved memories.'))+btn('clear',tr('Очистить чат','Clear chat')));
    if(cmd==='briefs')return modal(tr('Сводки','Briefings'),state.notices.map(n=>{
      let summary=n.result;
      try{summary=JSON.parse(n.result).text||summary;}catch{}
      return `<div class="mgr-card"><small>${localTime(n.at)}</small><div class="mgr-text">${esc(summary)}</div></div>`;
    }).join('')||empty());
    if(busy)return;
    if(cmd==='file'||cmd==='camera')return $('[data-source="'+cmd+'"]').click();
    if(cmd==='remove'){photo='';photoView();return;}
    if(cmd==='correct'||cmd==='task'){
      dialog.close();
      input.value=(cmd==='task'?tr('Задача #','Task #'):tr('Исправить покупку #','Correct purchase #'))+v+' — ';
      input.oninput();input.focus();return;
    }
    if(cmd==='send'&&(!photo&&!input.value.trim()||input.disabled))return;
    if(['forget','clear'].includes(cmd)&&!confirm(tr('Подтвердить действие?','Confirm this action?')))return;
    setBusy(true);
    try {
      if(cmd==='photo'){
        const r=await api('manager-photo',{turn:+v});
        if(active()) modal(tr('Фото','Attachment'),`<img alt="Receipt" src="${esc(r.image)}">`);
        return;
      }
      status.textContent=tr('Обрабатываю…','Working…');
      if(cmd==='send'){
        request||=crypto.randomUUID();
        const updated=await api('manager-message',{text:input.value.trim(),request,image:photo,language:tr('ru','en')});
        if(!active())return;
        input.value='';input.oninput();photo='';photoView();
        draw(updated,true);
      }else{
        const updated=cmd==='clear'?await api('manager-clear',{confirm:true}):
          cmd==='forget'?await api('manager-forget',{id:+v}):
          await api('manager-decision',{id:+v,accept:cmd==='approve'});
        if(!active())return;
        dialog.close();draw(updated);
        if(updated.change)toast('#'+updated.change.id+' · '+updated.change.state);
      }
      status.textContent='';
    }catch(e){status.textContent=e.message;toast(e.message);}
    finally{setBusy(false);}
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
      try{
        const next=await api('manager');
        if(!busy&&active()&&JSON.stringify(next)!==JSON.stringify(state))draw(next);
      }catch(e){if(active())status.textContent=e.message;}
      finally{polling=false;}
    }
    if(active()) setTimeout(refresh,state.turns.some(t=>['queued','running'].includes(t.state))?2500:18000);
  };
  setTimeout(refresh,9000);
}
