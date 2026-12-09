// Browser smoke test against the actual deployed Flutter + artwork integration.
// No order/payment or account mutations are performed.
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const target=process.env.LIVING_TEST_URL||'https://test.evils.space/';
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
   const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'no-preference'});
   await page.goto(target,{waitUntil:'domcontentloaded'});
   const iframe=page.locator('iframe[title="Evil Space coworking and café"]');
   await iframe.waitFor({state:'visible',timeout:45000});
   const frame=page.frameLocator('iframe[title="Evil Space coworking and café"]');
   for(const id of ['chair','cup']){
     const art=await sculpture(frame,id);
     await art.scrollIntoViewIfNeeded();
     const before=await bitmap(art);assert.ok(before.lit>10,id+' must not be blank');
     const box=await art.boundingBox();assert.ok(box);
     await page.mouse.move(box.x+box.width*.76,box.y+box.height*.46);
     const after=await changed(art,before);
     console.log(id+' hover: '+before.renderer+', changed pixels; '+after.draws+' draws');
     await page.mouse.down();
     await page.mouse.move(box.x+box.width*.38,box.y+box.height*.57,{steps:10});
     await changed(art,after);await page.mouse.up();await page.mouse.move(5,5);
     await page.waitForTimeout(1200);
     const idle=await bitmap(art);await page.waitForTimeout(350);
     assert.equal((await bitmap(art)).draws,idle.draws,id+' should not redraw at idle');
   }
   await page.emulateMedia({reducedMotion:'reduce'});
   const chair=await sculpture(frame,'chair');
   const old=await bitmap(chair);
   await chair.focus();await chair.press('ArrowRight');
   await changed(chair,old);
   console.log('Reduced motion: explicit keyboard rotation works');
   await page.close();
   const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'no-preference'});
   await mobile.goto(target,{waitUntil:'domcontentloaded'});
   const mob=mobile.frameLocator('iframe[title="Evil Space coworking and café"]');
   const cup=await sculpture(mob,'chair');
   const before=await bitmap(cup);const bounds=await cup.boundingBox();assert.ok(bounds);
   await mobile.touchscreen.tap(bounds.x+bounds.width*.6,bounds.y+bounds.height*.5);
   await changed(cup,before);console.log('Mobile touch: visible particle response');
   await mobile.close();
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
