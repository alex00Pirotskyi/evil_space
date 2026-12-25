// Execute the actual request builder in the version of workerd used by Wrangler.
// No credentials or network access are needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { Miniflare } = createRequire(process.env.WRANGLER_CLI_PATH)('miniflare');
const compatibilityDate = readFileSync('wrangler.toml','utf8').match(/^compatibility_date\s*=\s*"([^"]+)"/m)[1];
const helper = readFileSync('worker/office_transport.js','utf8');
const worker = new Miniflare({workers:[{
  name:'manager-transport', compatibilityDate, modules:true,
  script:helper+`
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
  `,
}]});
try {
  const res=await worker.dispatchFetch('https://manager.invalid/');
  assert.equal(res.status,200);
  const {legacy,...result}=await res.json();
  assert.deepEqual(result,{chat:'manual',photo:'manual',aborted:false,method:'POST',body:'Hey'});
  console.log('Worker transport passed on %s. Previous redirect mode: %s.',compatibilityDate,legacy);
} finally {
  await worker.dispose();
}
