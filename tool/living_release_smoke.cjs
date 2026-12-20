// Run the same browser test against the built production artifacts BEFORE
// any remote D1 migrations or Worker deployment. No remote API writes.
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const {spawn}=require('node:child_process');
const root=path.resolve('build/web');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.wasm':'application/wasm','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ttf':'font/ttf'};
const server=http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  res.setHeader('Cross-Origin-Opener-Policy','same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy','credentialless');
  res.setHeader('Cache-Control','no-store');
  if(u.pathname==='/admin')u.pathname='/office.html';
  if(u.pathname==='/api/admin/session'&&req.method==='GET'){
    res.writeHead(200,{'Content-Type':'application/json'});
    res.end('{"ok":true,"authenticated":false}');
    return;
  }
  if(u.pathname.startsWith('/api/')){res.writeHead(503,{'Content-Type':'application/json'});res.end('{"ok":false}');return;}
  let rel=u.pathname==='/'||/^\/(?:book|menu|qr)\/?$/.test(u.pathname)?'index.html':u.pathname==='/living-home'?'living-home.html':u.pathname.slice(1);
  const file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)){res.writeHead(404);res.end();return;}
  try{const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(data);}catch(_){res.writeHead(404);res.end();}
});
server.listen(0,'127.0.0.1',()=>{
  const child=spawn(process.execPath,['tool/living_home_browser_test.cjs'],{stdio:'inherit',env:{...process.env,LIVING_TEST_URL:'http://127.0.0.1:'+server.address().port+'/'}});
  child.on('error',e=>{console.error(e);server.close();process.exitCode=1;});
  child.on('exit',code=>{server.close();process.exitCode=code??1;});
});
