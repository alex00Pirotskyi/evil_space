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
      const {env,request,db}=fixture();
      const checked=[];
      let releaseResponse;
      const holdResponse=new Promise(resolve=>{releaseResponse=resolve;});
      env.OPENAI_API_KEY='test-only';
      const page=await browser.newPage({viewport:{width,height},locale:lang});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(6500);
      await page.addInitScript(lang=>localStorage.setItem('evil_office_lang',lang),lang);
      globalThis.fetch=async request=>{
        assert.equal(request.url,'https://api.openai.com/v1/responses');
        assert.equal(request.redirect,'manual');
        const r=await request.json();
        await holdResponse;
        if(r.tools?.[0]?.type==='function')return Response.json({status:'completed',usage:{input_tokens:130,output_tokens:90},
          output:[{type:'function_call',name:'prepare_change',call_id:'browser',
            arguments:JSON.stringify({reply:'Example <b>response</b>',proposal:{kind:'remember',name:'Style',scope:'me',value:'Short'},sourceTurn:0})}]});
        if(r.tools)return Response.json({status:'completed',usage:{input_tokens:990,output_tokens:90},
          output:[{type:'web_search_call',status:'completed'}, {content:[{type:'output_text',text:'Forecast',annotations:[
            {type:'url_citation',url:'https://example.com/weather'}]}]}]});
        const text=r.text.format.name==='personal'?{reply:'',action:'nha_trang_weather',search:''}:
          r.text.format.name==='personal_answer'?{reply:'Personal forecast [1]'}:
          r.text.format.name==='receipt'?{kind:'other',clear:false,issues:['unclear']}:
          {reply:'Example <b>response</b>',proposal:{kind:'remember',name:'Style',scope:'me',value:'Short'},queries:[],sourceTurn:0};
        return Response.json({status:'completed',usage:{input_tokens:100,output_tokens:10},
          output:[{content:[{type:'output_text',text:JSON.stringify(text)}]}]});
      };
      await page.route('**/*',async route=>{
        const req=route.request(),url=new URL(req.url());
        if(url.hostname!=='manager.test')return route.abort();
        const path=url.pathname;
        if(path.startsWith('/api/')){
          checked.push(path);
          const r=await request(path,req.postDataJSON());
          return route.fulfill({body:await r.text(),contentType:'application/json',status:r.status});
        }
        const asset=path==='/admin'?'office.html':path.slice(1);
        if(!/^office[\w.-]+$/.test(asset))return route.abort();
        return route.fulfill({body:readFileSync('web/'+asset),
          contentType:{css:'text/css',html:'text/html',js:'text/javascript',svg:'image/svg+xml'}[asset.split('.').pop()]});
      });
      await page.goto('https://manager.test/admin?classic=1#inventory');
      await page.locator('.mgr-compose textarea').waitFor();
      assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
      assert.equal(await page.locator('nav,aside,[data-do=go],.mgr-side,.mgr-quick,.mgr-tools').count(),0);
      assert.deepEqual([...checked].sort(),['/api/admin/office/manager','/api/admin/office/session','/api/admin/session']);
      const send=async text=>{
        await page.locator('.mgr-compose textarea').fill(text);
        await page.click('[data-do=send]');
      };
      await page.locator('.mgr-compose textarea').fill('remember my preference');
      await page.click('[data-do=send]');
      await page.locator('.mgr-sending .mgr-dots').waitFor();
      assert.match(await page.locator('.mgr-sending .mgr-user').innerText(),/remember my preference/);
      assert.equal(await page.locator('textarea').inputValue(),'');
      assert.equal(await page.locator('[data-do=send]').isDisabled(),true);
      releaseResponse();
      await page.click('.mgr-thread [data-do=approve]');
      assert.equal(await page.locator('.mgr-sending').count(),0);
      await page.locator('.mgr-thread .mgr-card').filter({hasText:'saved'}).waitFor();
      assert.equal(await page.locator('.mgr-text b').count(),0);
      assert.equal(db.prepare('SELECT value FROM manager_memory').get().value,'Short');
      await page.reload();
      await page.locator('.mgr-thread .mgr-card').filter({hasText:'saved'}).waitFor();
      await page.locator('[data-source=file]').setInputFiles({name:'receipt.png',mimeType:'image/png',
        buffer:await page.screenshot()});
      await page.locator('.mgr-attachment img').waitFor();
      await page.click('[data-do=remove]');
      await send('/telegram');
      await page.locator('dialog a[href^="https://t.me/"]').waitFor();
      await page.click('[data-do=dismiss]');
      await send('/owner');
      await page.locator('dialog input[type=password]').fill(env.SUPER_ADMIN_PASSWORD);
      await page.click('dialog .accept');
      await page.click('[data-do=lock]');
      await page.locator('[data-do=lock]').waitFor({state:'detached'});
      assert.equal(db.prepare('SELECT count(*) n FROM manager_turns').get().n,1);
      assert.equal(checked.filter(x=>x.endsWith('manager-message')).length,1);
      await send('/personal');
      await page.locator('dialog input[type=password]').fill(env.SUPER_ADMIN_PASSWORD);
      await page.click('dialog .accept');
      await page.locator('.mgr.private .mgr-empty').waitFor();
      assert.equal(await page.locator('.mgr-thread article').count(),0);
      await send('What is the weather today?');
      await page.locator('.mgr-thread a.mgr-source[href="https://example.com/weather"]').waitFor();
      assert.equal(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth),true);
      assert.equal(db.prepare('SELECT count(*) n FROM personal_turns').get().n,1);
      await send('/work');
      await page.locator('.mgr-thread .mgr-card').filter({hasText:'saved'}).waitFor();
      assert.doesNotMatch(await page.locator('body').innerText(),/Personal forecast/);
      assert.equal(checked.filter(x=>x.endsWith('manager-message')).length,1);
      delete env.OPENAI_API_KEY;
      await page.reload();
      await page.locator('.mgr-status').filter({hasText:/недоступен|unavailable/}).waitFor();
      assert.doesNotMatch(await page.locator('body').innerText(),/Инструменты|manual tools|Reports|Склад/);
      await page.locator('textarea').fill('Draft');
      assert.equal(await page.locator('[data-do=send]').isDisabled(),true);
      env.OPENAI_API_KEY='test-only';
      if(width===390){
        await page.locator('[data-do=send]:enabled').waitFor();
        assert.equal(await page.locator('textarea').inputValue(),'Draft');
        assert.equal(await page.locator('.mgr-status').innerText(),'');
      }
      await page.click('[data-do=logout]');
      await page.locator('input[autocomplete=username]').waitFor();
      assert.deepEqual(errors,[]);
      console.log('Chat-only admin, private mode, web citations, approvals and offline recovery OK',width,lang);
      await page.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
