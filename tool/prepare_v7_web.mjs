import { cp, mkdir, readFile, readdir, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { nativeBootShell } from './v12_boot.mjs';

const root = 'build/debug_web';
let html = await readFile(join(root,'index.html'), 'utf8');
const buildId = process.env.GITHUB_SHA?.slice(0,12) ?? Date.now().toString(36);

async function filesUnder(directory, prefix='') {
  const result=[];
  for(const entry of await readdir(directory,{withFileTypes:true})){
    const relative=prefix+entry.name;
    if(entry.isDirectory()) result.push(...await filesUnder(join(directory,entry.name),relative+'/'));
    else if(entry.isFile()) result.push(relative);
  }
  return result.sort();
}
async function digestFiles(directory,names) {
  const hash=createHash('sha256');
  for(const name of names){hash.update(name+'\0');hash.update(await readFile(join(directory,name)));}
  return hash.digest('hex').slice(0,20);
}
const entrypoints=(await readdir(root)).filter(name=>name.startsWith('main.dart.')&&name.endsWith('.js')).sort();
if(!entrypoints.includes('main.dart.js'))throw new Error('Missing compiled Flutter entrypoint');
const appHash=await digestFiles(root,entrypoints);
const appDir=join(root,'v12-static','app',appHash);
await mkdir(appDir,{recursive:true});
for(const name of entrypoints)await cp(join(root,name),join(appDir,name));

const engineRoot=join(root,'canvaskit');
const engineFiles=await filesUnder(engineRoot);
if(!engineFiles.some(name=>name.endsWith('.wasm')))throw new Error('Missing self-hosted CanvasKit');
const engineHash=await digestFiles(engineRoot,engineFiles);
const engineDir=join(root,'v12-static','engine',engineHash);
await mkdir(engineDir,{recursive:true});
await cp(engineRoot,engineDir,{recursive:true});
const config={
  entrypointBaseUrl:'/v12-static/app/'+appHash+'/',
  canvasKitBaseUrl:'/v12-static/engine/'+engineHash+'/',
};

const logoSource=await readFile('lib/brand_logo.dart','utf8');
const logo=[...logoSource.matchAll(/path\.(moveTo|lineTo|close)\(([^)]*)\);/g)]
  .map(([,kind,args])=>kind==='close'?'Z':(kind==='moveTo'?'M':'L')+
    args.split(',').map(value=>String(Number(value.trim()))).join(' ')).join(' ');
if(!logo.startsWith('M')||logo.includes('NaN')||logo.length<500)throw new Error('Logo geometry unavailable');

html=html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g,'')
  .replace(/<link[^>]*rel="(?:canonical|alternate)"[^>]*>/gi,'')
  .replace(/<meta\s+name="robots"[^>]*>/i,'<meta name="robots" content="noindex,nofollow,noarchive">')
  .replace(/<meta\s+name="theme-color"[^>]*>/i,'<meta name="theme-color" content="#000000">')
  .replace(/<meta\s+name="color-scheme"[^>]*>/i,'<meta name="color-scheme" content="dark">')
  .replace(/<div id="evil-space-boot"[\s\S]*?(?=\s*<noscript>)/,()=>nativeBootShell(logo))
  .replace('</head>','<meta name="evil-v12-build" content="'+buildId+'"><meta name="evil-v12-app" content="'+appHash+'"><meta name="evil-v12-engine" content="'+engineHash+'">'+
    '<link rel="preload" as="script" href="'+config.entrypointBaseUrl+'main.dart.js">'+
    '<style>html,body{background:#000000!important;color:#F2F2F2!important}</style></head>');
if(!html.includes('evil-native-shell-ready')||!html.includes('noindex,nofollow,noarchive'))throw new Error('V12 native first paint contract failed');

const bootstrapPath=join(root,'flutter_bootstrap.js');
let bootstrap=await readFile(bootstrapPath,'utf8');
bootstrap=bootstrap.replace(/serviceWorkerSettings:\s*\{[^{}]*\}\s*,?/g,'');
// The homepage doesn't need live availability. The normal production
// bootstrap is untouched; remove only the staging status prefetch.
const prefetchStart=bootstrap.indexOf('try {\n  sessionStorage.removeItem(bootstrapStatusKey);');
const loaderStart=bootstrap.indexOf('_flutter.loader.load({\n  onEntrypointLoaded:',prefetchStart);
if(prefetchStart<0||loaderStart<0)throw new Error('Unexpected bootstrap layout');
bootstrap=bootstrap.slice(0,prefetchStart)+
  'const evilV12Config = '+JSON.stringify(config)+';\n'+
  bootstrap.slice(loaderStart).replace('_flutter.loader.load({\n  onEntrypointLoaded:',
    '_flutter.loader.load({\n  config: evilV12Config,\n  onEntrypointLoaded:');
bootstrap=bootstrap.replace('const appRunner = await engineInitializer.initializeEngine();',
  'const appRunner = await engineInitializer.initializeEngine(evilV12Config);');
const oldReveal=/\n      if \(bootElement\) \{\n        requestAnimationFrame\(\(\) => \{\n          requestAnimationFrame\(\(\) => bootElement\.remove\(\)\);\n        \}\);\n      \}/;
if(!oldReveal.test(bootstrap))throw new Error('Unexpected boot reveal code');
bootstrap=bootstrap.replace(oldReveal,'\n      // The Dart first-frame event dismisses the native shell.');
bootstrap=bootstrap.replace("if (bootCopy) bootCopy.textContent = 'RELOAD TO TRY AGAIN';",
  "if (bootCopy) { bootCopy.hidden = false; bootCopy.textContent = 'Reload to try again'; }");
bootstrap="if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(rs=>Promise.all(rs.map(r=>r.unregister()))).catch(()=>{});\n"+bootstrap;
await writeFile(bootstrapPath,bootstrap);
const haptic=await readFile(join(root,'v7_haptic.js'),'utf8');
const livingHome=await readFile('tool/living_home.html','utf8');
if(!livingHome.includes('@@LOGO@@'))throw new Error('Living home logo placeholder missing');
await writeFile(join(root,'living-home.html'),livingHome.replace('@@LOGO@@',logo));
const livingBridge=await readFile('tool/living_bridge.js','utf8');
const inline=code=>code.replace(/<\/script/gi,'<\\/script');
const external='<script src="flutter_bootstrap.js" async></script>';
if(!html.includes(external))throw new Error('Unexpected external bootstrap tag');
html=html.replace(external,()=>'<script>'+inline(haptic)+'</script>\n<script>'+inline(livingBridge)+'</script>\n<!-- flutter_bootstrap.js inlined: no extra request -->\n<script>'+inline(bootstrap)+'</script>');
await writeFile(join(root,'index.html'),html);
await writeFile(join(root,'robots.txt'),'User-agent: *\nDisallow: /\n');
await writeFile(join(root,'_headers'),'/*\n  Cache-Control: no-store, max-age=0\n  X-Robots-Tag: noindex, nofollow, noarchive\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n');
console.log('V12 native shell: '+Buffer.byteLength(nativeBootShell(logo))+' bytes (uncompressed)');
for(const name of entrypoints)console.log(name+': '+(await stat(join(root,name))).size+' bytes');
console.log('Immutable app: '+appHash+'; immutable renderer: '+engineHash);
