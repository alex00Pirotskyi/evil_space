// The native homepage and Flutter share the same origin and session.
(() => {
  'use strict';
  const initialTake=window.evilV12TakeIntent;
  let route=location.pathname.replace(/\/+$/,'')||'/', ready=false, loaded=false,
    pending='', modal=false, frame=null, timeout=0, openForm=route==='/book';
  const languageKey='evil_space_language_v1';
  const titles={en:'Choose your language',ru:'Выберите язык',vi:'Chọn ngôn ngữ'};
  const valid=code=>Object.hasOwn(titles,code);
  function savedLanguage(){
    try{
      const code=localStorage.getItem(languageKey);
      if(valid(code))return code;
    }catch(_){}
    return '';
  }
  let language=savedLanguage();
  const picker=document.getElementById('first-language');
  const boot=document.getElementById('evil-space-boot');
  const url=new URL(location.href);
  const requested=url.searchParams.get('lang');
  let choosing=!language&&['/','/book','/menu','/qr'].includes(route);
  function remember(code){
    language=code;
    document.documentElement.lang=code;
    try{localStorage.setItem(languageKey,code);}catch(_){}
  }
  if(choosing){
    // Language hints translate the question, but only a tap saves the answer.
    const locale=navigator.language.split('-')[0];
    const hint=valid(requested)?requested:valid(locale)?locale:'en';
    picker.lang=hint;
    const heading=picker.querySelector('h1');
    heading.textContent=titles[hint];
    const logo=boot.querySelector('.v12-boot-logo svg').cloneNode(true);
    heading.before(logo);
    boot.inert=true;
    picker.hidden=false;
    heading.focus({preventScroll:true});
    // Don't let the Flutter startup code persist a URL hint before the choice.
    if(url.searchParams.has('lang')){
      url.searchParams.delete('lang');
      history.replaceState(history.state,'',url);
    }
  }else{
    if(valid(requested))remember(requested);
    picker.remove();
  }
  // A bookmark should land directly on the inline form, without a second page.
  if(openForm){
    history.replaceState(history.state,'','/'+location.search+location.hash);
    route='/';
  }

  // The form can appear before the Flutter runtime finishes loading.
  // Wait for the existing desk client only when a request needs it.
  const desk=new Promise(resolve=>{window.evilInstallDeskApi=resolve;});
  window.evilDeskRequest=async(action,date='',phone='')=>{
    let timer;
    try{
      const api=await Promise.race([desk,new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('Booking unavailable')),12000);
      })]);
      return JSON.parse(await api(action,date,phone));
    }finally{clearTimeout(timer);}
  };

  const getLang=()=>savedLanguage()||language||'en';
  const state=(extra={})=>{if(frame&&loaded)frame.contentWindow.postMessage({type:'evil-living-state',lang:getLang(),visible:frame.style.display!=='none',...extra},location.origin)};
  const sync=()=>{
    if(route==='/'&&!frame){
      frame=document.createElement('iframe');frame.title='Evil Space coworking and café';frame.src='/living-home';
      frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;background:#000;z-index:2147483647;pointer-events:auto;display:none';
      frame.setAttribute('aria-hidden','true');
      // The incoming homepage paints underneath the fading language screen.
      document.body.insertBefore(frame,choosing?picker:null);
    }
    const show=route==='/'&&loaded&&!modal&&!choosing;
    document.body.classList.toggle('evil-home-visible',show||choosing);
    if(!frame)return;
    frame.style.display=show?'block':'none';
    frame.inert=!show;
    frame.setAttribute('aria-hidden',String(!show));
    if(show){state({openForm});openForm=false;}
  };
  window.evilV12TakeIntent=()=>{
    const value=pending||(typeof initialTake==='function'?initialTake():'');
    pending='';
    const [lang,action]=value.split('|');
    if(action==='book'){
      openForm=true;sync();
      return lang+'|';
    }
    if(action==='account'||action==='wifi'){
      modal=true;clearTimeout(timeout);sync();
    }
    return value;
  };
  function dispatch(){
    if(!ready||!pending)return;
    window.dispatchEvent(new Event('evil-v12-boot-intent'));
  }
  picker.addEventListener('click',event=>{
    const button=event.target.closest('button[lang]');
    if(!choosing||!button||!valid(button.lang))return;
    choosing=false;
    remember(button.lang);
    pending=language+'|';
    boot.inert=false;
    picker.inert=true;
    picker.classList.add('leaving');
    dispatch();
    sync();
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)picker.remove();
    else setTimeout(()=>picker.remove(),200);
  });
  window.evilV7SetRoute=path=>{
    route=path;modal=false;clearTimeout(timeout);sync();
  };
  window.evilV7ModalClosed=()=>{modal=false;clearTimeout(timeout);sync();};
  window.addEventListener('evil-v12-first-frame',()=>{ready=true;dispatch();sync();},{once:true});
  window.addEventListener('message',event=>{
    if(!frame||event.source!==frame.contentWindow||event.origin!==location.origin)return;
    const data=event.data;if(!data||data.type!=='evil-living-action'||!['en','ru','vi'].includes(data.lang))return;
    const action=data.action;
    if(action==='ready'){loaded=true;sync();return;}
    if(choosing||route!=='/'||modal||!['menu','account','wifi','language'].includes(action))return;
    if(action==='language')remember(data.lang);
    pending=data.lang+'|'+(action==='language'?'':action);
    if(action==='menu'){
      clearTimeout(timeout);timeout=setTimeout(()=>{pending='';sync();state({failed:true});},25000);
    }
    dispatch();
  });
  sync();
})();
