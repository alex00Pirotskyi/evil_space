// Browser smoke test against the actual deployed Flutter + artwork integration.
// No order/payment or account mutations are performed.
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const target=process.env.LIVING_TEST_URL||'https://test.evils.space/';
const languageKey='evil_space_language_v1';
const savedLanguage=page=>page.evaluate(key=>localStorage.getItem(key),languageKey);
async function chooseLanguage(page,code){
  const picker=page.locator('#first-language');
  await picker.waitFor({state:'visible'});
  assert.deepEqual(await picker.locator('button').allTextContents(),['English','Русский','Tiếng Việt']);
  assert.equal(await savedLanguage(page),null,'Startup must not save a default');
  const option=picker.locator('button[lang="'+code+'"]');
  if(await page.evaluate(()=>navigator.maxTouchPoints>0))await option.tap();
  else await option.click();
  await picker.waitFor({state:'detached'});
  assert.equal(await savedLanguage(page),code);
}
async function sculpture(frame,id){
  const locator=frame.locator('#'+id);
  await locator.waitFor({state:'visible',timeout:30000});
  await locator.evaluate(el=>new Promise((resolve,reject)=>{
    const deadline=performance.now()+15000;
    function check(){if(Number(el.dataset.drawCount)>0)resolve();
      else if(performance.now()>deadline)reject(Error('Sculpture never rendered: '+el.id));
      else requestAnimationFrame(check);}
    check();
  }));
  return locator;
}
async function bitmap(locator){
  return locator.evaluate(el=>{
    const c=document.createElement('canvas');c.width=96;c.height=96;
    const ctx=c.getContext('2d');ctx.drawImage(el,0,0,96,96);
    const data=ctx.getImageData(0,0,96,96).data;let sum=2166136261,lit=0;
    for(let i=0;i<data.length;i+=4){sum=Math.imul(sum^data[i],16777619);if(data[i]>30)lit++;}
    return {hash:sum>>>0,lit,draws:Number(el.dataset.drawCount),renderer:el.dataset.renderer};
  });
}
async function changed(locator,initial){
  const limit=Date.now()+4000;
  while(Date.now()<limit){
    const current=await bitmap(locator);
    if(current.draws>initial.draws&&current.hash!==initial.hash)return current;
    await new Promise(r=>setTimeout(r,70));
  }
  throw Error('Pointer/keyboard input did not alter the rendered '+await locator.getAttribute('id'));
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 try{
   const admin=await browser.newPage({viewport:{width:390,height:844}});
   await admin.goto(new URL('/admin#inventory',target).href,{waitUntil:'domcontentloaded'});
   await admin.locator('#app input[autocomplete="username"]').waitFor({state:'visible'});
   assert.ok(await admin.locator('#app input[autocomplete="current-password"]').isVisible());
   await admin.close();
   console.log('Admin sign-in renders with the inventory and product modules loaded');
   const page=await browser.newPage({viewport:{width:1440,height:960},locale:'en-US',reducedMotion:'no-preference'});
   await page.goto(target,{waitUntil:'domcontentloaded'});
   const iframe=page.locator('iframe[title="Evil Space coworking and café"]');
   const frame=page.frameLocator('iframe[title="Evil Space coworking and café"]');
   await page.waitForFunction(()=>performance.getEntriesByName('evil-first-frame').length>0);
   assert.equal(await iframe.isVisible(),false);
   await chooseLanguage(page,'ru');
   await frame.locator('[data-lang="ru"][aria-pressed=true]').waitFor({state:'visible'});
   await page.reload({waitUntil:'domcontentloaded'});
   await iframe.waitFor({state:'visible',timeout:45000});
   assert.equal(await page.locator('#first-language').count(),0);
   await frame.locator('[data-lang="ru"][aria-pressed=true]').waitFor({state:'visible'});
   await frame.locator('[data-lang="en"]').click();
   await page.waitForFunction(key=>localStorage.getItem(key)==='en',languageKey);
   console.log('First visit asks for language, remembers the selection and allows changes');
   for(const id of ['chair','cup']){
     const art=await sculpture(frame,id);
     await art.evaluate(el=>el.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
     await page.waitForTimeout(100);
     const before=await bitmap(art);assert.ok(before.lit>10,id+' must not be blank');
     const box=await art.boundingBox();assert.ok(box);
     await page.mouse.move(box.x+box.width*.53,box.y+box.height*.49);
     const after=await changed(art,before);
     console.log(id+' hover: '+before.renderer+', changed pixels; '+after.draws+' draws');
     const initialYaw=Number(await art.getAttribute('data-yaw'));
     const releaseCount=Number(await art.getAttribute('data-release-count')||0);
     await page.mouse.down();
     await page.mouse.move(box.x+box.width*.61,box.y+box.height*.53,{steps:3});
     await page.mouse.move(box.x+box.width*.70,box.y+box.height*.57,{steps:3});
     // A real final flick and release, with no DOM read or screenshot between them.
     await page.mouse.move(box.x+box.width*.79,box.y+box.height*.57);
     await page.mouse.up();
     await page.mouse.move(5,5);
     const release=await art.evaluate(el=>({
       count:Number(el.dataset.releaseCount),
       yaw:Number(el.dataset.releaseYaw),
       age:Number(el.dataset.releaseAge),
       speed:Number(el.dataset.releaseSpeed),
     }));
     assert.equal(release.count,releaseCount+1,id+' must receive pointerup');
     assert.ok(Math.abs(release.yaw-initialYaw)>.15,id+' must rotate during drag');
     // Read the true release angle, not a potentially stale rendered frame.
     // Wait until the animation settles rather than requiring a specific frame time.
     await art.evaluate(el=>new Promise((resolve,reject)=>{
       const deadline=performance.now()+9000;let prior=el.dataset.drawCount,stableSince=performance.now();
       function check(){
         const now=performance.now();
         if(el.dataset.drawCount!==prior){prior=el.dataset.drawCount;stableSince=now;}
         if(now-stableSince>400&&el.dataset.spinning==='false')resolve();
         else if(now>deadline)reject(Error('Inertia did not settle: '+el.id));
         else requestAnimationFrame(check);
       }check();
     }));
     const settledYaw=Number(await art.getAttribute('data-yaw'));
     const coast=settledYaw-release.yaw;
     console.log(id+' release: '+release.age.toFixed(1)+' ms, speed '+release.speed.toFixed(3)+', coast '+coast.toFixed(3)+' radians');
     assert.ok(coast>.04,id+' must coast after release: '+JSON.stringify({...release,settledYaw,coast}));
     assert.ok(Math.abs(settledYaw-initialYaw)>.15,id+' must retain its new view');
     const idle=await bitmap(art);
     assert.notEqual(idle.hash,after.hash,id+' final rendered orientation must visibly change');
     await page.waitForTimeout(350);
     assert.equal((await bitmap(art)).draws,idle.draws,id+' should not redraw at idle');
     await art.evaluate(el=>el.focus());await art.press('r');
     await art.evaluate(el=>new Promise((resolve,reject)=>{
       const initial=el.id==='chair'?-.67:-.25,deadline=performance.now()+4000;
       function check(){if(Math.abs(Number(el.dataset.yaw)-initial)<.001)resolve();
         else if(performance.now()>deadline)reject(Error('Reset failed: '+el.id));
         else requestAnimationFrame(check);}check();
     }));
   }
   await page.emulateMedia({reducedMotion:'reduce'});
   const chair=await sculpture(frame,'chair');
   const old=await bitmap(chair);
   await chair.evaluate(el=>el.focus());await chair.press('ArrowRight');
   await changed(chair,old);
   console.log('Reduced motion: explicit keyboard rotation works');
   // Reserve must replace only the rates. Do not submit a real booking.
   const homeUrl=page.url();
   await frame.locator('#show-rates').click();
   const reserve=frame.locator('.work-panel.is-booking:not(.is-morphing) .reserve');
   await reserve.waitFor({state:'visible'});
   const layout=()=>frame.locator('#work-panel').evaluate(()=>
     ['.book-top','#work-panel','.panel+.panel','#coffee-title','.amenities'].map(selector=>{
       const el=document.querySelector(selector);
       return [el.offsetLeft,el.offsetTop,el.offsetWidth,el.offsetHeight];
     })
   );
   const initialLayout=await layout();
   await reserve.click();
   const form=frame.locator('#desk-form');
   await form.waitFor({state:'visible'});
   await frame.locator('#rate-details').waitFor({state:'hidden'});
   assert.equal(await iframe.getAttribute('aria-hidden'),'false');
   assert.equal(await form.getAttribute('aria-hidden'),'false');
   assert.equal(await form.locator('.desk-day').count(),2);
   assert.equal(await frame.locator('dialog,[role=dialog]').count(),0);
   assert.deepEqual(await layout(),initialLayout);
   assert.equal(page.url(),homeUrl);
   await frame.locator('#back-home').click();
   await form.waitFor({state:'hidden'});
   await reserve.waitFor({state:'visible'});
   assert.deepEqual(await layout(),initialLayout);
   assert.equal(page.url(),homeUrl);
   console.log('Reserve replaces rates inline and Back restores the same layout without navigation');
   await page.close();
   const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'no-preference'});
   // Reproduce a visitor opening Reserve while the app is still downloading.
   // The background Flutter view must not interrupt typing on its first frame.
   let startFlutter;
   const readyForBoot=new Promise(resolve=>{startFlutter=resolve;});
   await mobile.route('**/flutter_bootstrap.js*',async route=>{
     await readyForBoot;
     await route.continue();
   });
   await mobile.goto(target,{waitUntil:'domcontentloaded'});
   const mob=mobile.frameLocator('iframe[title="Evil Space coworking and café"]');
   await chooseLanguage(mobile,'vi');
   await mob.locator('[data-lang="vi"][aria-pressed=true]').waitFor({state:'visible'});
   const cup=await sculpture(mob,'chair');
   await cup.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   const before=await bitmap(cup);const bounds=await cup.boundingBox();assert.ok(bounds);
   await mobile.touchscreen.tap(bounds.x+bounds.width*.6,bounds.y+bounds.height*.5);
   await changed(cup,before);console.log('Mobile touch: visible particle response');
   const mobileUrl=mobile.url();
   await mob.locator('#show-rates').tap();
   const mobileReserve=mob.locator('.work-panel.is-booking:not(.is-morphing) .reserve');
   await mobileReserve.tap();
   await mob.locator('#desk-form').waitFor({state:'visible'});
   await mob.locator('#rate-details').waitFor({state:'hidden'});
   const phone=mob.locator('#desk-phone');
   const focused=await phone.isVisible()?phone:mob.locator('#desk-title');
   await focused.focus();
   startFlutter();
   await mobile.waitForFunction(()=>performance.getEntriesByName('evil-first-frame').length>0);
   assert.equal(await savedLanguage(mobile),'vi');
   assert.equal(await mob.locator('#desk-title').textContent(),'Đặt chỗ');
   assert.ok(await focused.evaluate(el=>el===document.activeElement&&document.hasFocus()),
     'Flutter startup must preserve reservation focus');
   await mobile.keyboard.press('Escape');
   await mob.locator('#desk-form').waitFor({state:'hidden'});
   await mobileReserve.waitFor({state:'visible'});
   assert.equal(mobile.url(),mobileUrl);
   console.log('Mobile Reserve stays on the homepage and Escape restores rates');
   await mobile.close();
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
