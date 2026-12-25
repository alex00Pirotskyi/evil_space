// Use the same pinned Wrangler CLI as the full D1 integration test. No provider
// calls, production bindings, real keys or changes to the deployed entry point.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const compatibilityDate = readFileSync('wrangler.toml','utf8').match(/^compatibility_date\s*=\s*"([^"]+)"/m)[1];
const helper = readFileSync('worker/office_transport.js','utf8');
const cwd = mkdtempSync(join(tmpdir(),'transport-'));
let worker;
try {
  writeFileSync(join(cwd,'wrangler.jsonc'),JSON.stringify({
    name:'manager-transport',main:'test.js',compatibility_date:compatibilityDate,
  }));
  writeFileSync(join(cwd,'test.js'),helper+`
    export default {
      async fetch() {
        const url='https://manager.invalid/v1/responses';
        let legacy='supported';
        try { new Request(url,{redirect:'error'}); }
        catch(e) { legacy=e.name; }
        const chat=providerRequest(url,24500,{method:'POST',body:'Hey'});
        const photo=providerRequest('https://telegram.invalid/photo',6000);
        return Response.json({legacy,chat:chat.redirect,photo:photo.redirect,
          aborted:chat.signal.aborted,method:chat.method,body:await chat.text()});
      }
    };
  `);
  worker=spawn(process.execPath,[process.env.WRANGLER_CLI_PATH,'dev','--local',
    '--ip','127.0.0.1','--port','8796','--log-level','warn'],{
    cwd,detached:process.platform!=='win32',stdio:['ignore','inherit','inherit'],
    env:{...process.env,CI:'true',WRANGLER_SEND_METRICS:'false'},
  });
  let res;
  for(let i=0;i<100 && worker.exitCode===null;i++){
    try { res=await fetch('http://127.0.0.1:8796',{signal:AbortSignal.timeout(2000)}); break; }
    catch { await delay(300); }
  }
  assert.equal(res?.status,200,'Worker request check failed');
  const {legacy,...result}=await res.json();
  assert.deepEqual(result,{chat:'manual',photo:'manual',aborted:false,method:'POST',body:'Hey'});
  console.log('Worker transport passed on %s. Previous redirect mode: %s.',compatibilityDate,legacy);
} finally {
  if(worker?.pid && worker.exitCode===null){
    if(process.platform==='win32')worker.kill();
    else { try { process.kill(-worker.pid,'SIGKILL'); } catch {} }
  }
  rmSync(cwd,{recursive:true,force:true});
}
