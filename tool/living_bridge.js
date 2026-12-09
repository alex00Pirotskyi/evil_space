// Staging-only native artwork layer. Flutter stays mounted underneath it,
// retaining its live cart, booking, account and Wi-Fi state.
(() => {
  'use strict';
  const initialTake=window.evilV12TakeIntent;
  let route=location.pathname.replace(/\/+$/,'')||'/', ready=false, loaded=false,
    pending='', modal=false, frame=null, opening=false, timeout=0;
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
    const show=route==='/'&&loaded&&!modal&&!opening;
    frame.style.display=show?'block':'none';frame.setAttribute('aria-hidden',String(!show));
    if(show)state();
  };
  window.evilV12TakeIntent=()=>{
    if(pending){const value=pending;pending='';return value;}
    return typeof initialTake==='function'?initialTake():'';
  };
  function dispatch(){
    if(!ready||!pending)return;
    const action=pending.split('|')[1];
    if(action==='account'||action==='wifi'){modal=true;opening=false;clearTimeout(timeout);sync();}
    window.dispatchEvent(new Event('evil-v12-boot-intent'));
  }
  window.evilV7SetRoute=path=>{
    route=path;opening=false;modal=false;clearTimeout(timeout);sync();
  };
  window.evilV7ModalClosed=()=>{modal=false;opening=false;clearTimeout(timeout);sync();};
  window.addEventListener('evil-v12-first-frame',()=>{ready=true;dispatch();sync();},{once:true});
  window.addEventListener('message',event=>{
    if(!frame||event.source!==frame.contentWindow||event.origin!==location.origin)return;
    const data=event.data;if(!data||data.type!=='evil-living-action'||!['en','ru','vi'].includes(data.lang))return;
    const action=data.action;
    if(action==='ready'){loaded=true;sync();return;}
    if(route!=='/'||modal||opening||!['book','menu','account','wifi','language'].includes(action))return;
    try{localStorage.setItem('evil_space_language_v1',data.lang)}catch(_){}
    pending=data.lang+'|'+(action==='language'?'':action);
    if(action==='book'||action==='menu'){
      // Keep the artwork visible until Flutter commits the new route.
      clearTimeout(timeout);timeout=setTimeout(()=>{opening=false;pending='';sync();state({failed:true});},25000);
    }
    dispatch();
  });
  sync();
})();
