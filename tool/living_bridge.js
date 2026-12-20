// The native homepage and Flutter share the same origin and session.
(() => {
  'use strict';
  const initialTake=window.evilV12TakeIntent;
  let route=location.pathname.replace(/\/+$/,'')||'/', ready=false, loaded=false,
    pending='', modal=false, frame=null, timeout=0, openForm=route==='/book';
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

  const getLang=()=>{try{return localStorage.getItem('evil_space_language_v1')||'en'}catch(_){return 'en'}};
  const state=(extra={})=>{if(frame&&loaded)frame.contentWindow.postMessage({type:'evil-living-state',lang:getLang(),visible:frame.style.display!=='none',...extra},location.origin)};
  const sync=()=>{
    if(route==='/'&&!frame){
      frame=document.createElement('iframe');frame.title='Evil Space coworking and café';frame.src='/living-home';
      frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;background:#000;z-index:2147483647;pointer-events:auto;display:none';
      frame.setAttribute('aria-hidden','true');
      document.body.append(frame);
    }
    if(!frame)return;
    const show=route==='/'&&loaded&&!modal;
    document.body.classList.toggle('evil-home-visible',show);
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
    if(route!=='/'||modal||!['menu','account','wifi','language'].includes(action))return;
    try{localStorage.setItem('evil_space_language_v1',data.lang)}catch(_){}
    pending=data.lang+'|'+(action==='language'?'':action);
    if(action==='menu'){
      clearTimeout(timeout);timeout=setTimeout(()=>{pending='';sync();state({failed:true});},25000);
    }
    dispatch();
  });
  sync();
})();
