// No production credentials, API calls or public business data.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {chromium}=require('playwright-core');
(async()=>{
  const {fixture}=await import('./office_fixture.mjs');
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',
    headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  try{
    for(const [width,height,lang] of [[1366,860,'en'],[390,844,'ru'],[320,680,'en']]){
      const {env,request}=fixture();
      env.OPENAI_API_KEY='test-only';
      const page=await browser.newPage({viewport:{width,height},locale:lang});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(6500);
      await page.addInitScript(lang=>localStorage.setItem('evil_office_lang',lang),lang);
      globalThis.fetch=async(url,{body})=>{
        assert.equal(url,'https://api.openai.com/v1/responses');
        const r=JSON.parse(body);
        const text=r.text.format.name==='receipt'?{kind:'other',clear:false,issues:['unclear']}:
          {reply:'Example <b>response</b>',proposal:{kind:'remember',name:'Style',scope:'me',value:'Short'},queries:[],sourceTurn:0};
        return Response.json({status:'completed',usage:{input_tokens:100,output_tokens:10},
          output:[{content:[{type:'output_text',text:JSON.stringify(text)}]}]});
      };
      await page.route('**/*',async route=>{
        const req=route.request(),url=new URL(req.url());
        if(url.hostname!=='manager.test')return route.abort();
        const path=url.pathname;
        if(path.startsWith('/api/')){
          const r=await request(path,req.postDataJSON());
          return route.fulfill({body:await r.text(),contentType:'application/json',status:r.status});
        }
        const asset=path==='/admin'?'office.html':path.slice(1);
        if(!/^office[\w.-]+$/.test(asset))return route.abort();
        return route.fulfill({body:readFileSync('web/'+asset),
          contentType:{css:'text/css',html:'text/html',js:'text/javascript',svg:'image/svg+xml'}[asset.split('.').pop()]});
      });
      await page.goto('https://manager.test/admin');
      await page.locator('.mgr-compose textarea').waitFor();
      assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
      await page.locator('.mgr-compose textarea').fill('remember my preference');
      await page.click('[data-do=send]');
      await page.click('.mgr-thread [data-do=approve]');
      await page.locator('.mgr-thread .mgr-card').filter({hasText:'saved'}).waitFor();
      assert.equal(await page.locator('.mgr-text b').count(),0);
      await page.click('[data-do=memory]');
      await page.locator('dialog .mgr-card').filter({hasText:'Short'}).waitFor();
      await page.click('[data-do=dismiss]');
      await page.locator('[data-source=file]').setInputFiles({name:'receipt.png',mimeType:'image/png',
        buffer:await page.screenshot()});
      await page.locator('.mgr-attachment img').waitFor();
      await page.click('[data-do=remove]');
      await page.click('[data-do=go][data-v=reports]');
      await page.locator('.hero').waitFor();
      assert.deepEqual(errors,[]);
      console.log('Chat, memory, receipt attachment and financial report OK',width,lang);
      await page.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
