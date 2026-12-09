import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const origin=process.argv[2];
if(!['https://evils.space','https://test.evils.space'].includes(origin))throw Error('Specify the production or staging origin');
const approved=JSON.parse(readFileSync(new URL('../docs/menu.json',import.meta.url),'utf8')).groups[0];
const expected=approved.items.map(i=>[i.id,i.priceVnd]);
let last;
for(let attempt=0;attempt<8;attempt++){
  try{
    const get=async path=>{
      const response=await fetch(origin+path+'?verify-coworking='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(15000)});
      assert.ok(response.ok,path+' returned '+response.status);
      return response.json();
    };
    const [menu,status]=await Promise.all([get('/api/public/menu'),get('/api/public/status')]);
    assert.equal(menu.ok,true);assert.equal(status.ok,true);
    const group=menu.menu.groups[0];
    assert.equal(group.id,'coworking');
    assert.deepEqual(group.items.map(i=>[i.id,i.priceVnd]),expected);
    assert.equal(group.items.at(-1).inquiryOnly,true);
    assert.equal(status.status.baseDayPassPrice,150000);
    assert.equal(status.status.baseMonthPassPrice,2500000);
    console.log('Live coworking catalog verified: '+origin,JSON.stringify(expected));
    last=null;break;
  }catch(error){last=error;console.error('Live catalog attempt '+(attempt+1)+': '+error.message);if(attempt<7)await new Promise(r=>setTimeout(r,5000));}
}
if(last)throw last;
