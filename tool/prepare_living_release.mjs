// Production adaptation of the verified V7 native home.
// Preserve canonical/alternate links, JSON-LD, robots, sitemap, and existing
// Wasm-first Flutter bootstrap/headers. Never import staging Worker settings.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { nativeBootShell } from './v12_boot.mjs';
const root=process.argv[2]||'build/web';
let html=await readFile(join(root,'index.html'),'utf8');
const source=await readFile('lib/brand_logo.dart','utf8');
const logo=[...source.matchAll(/path\.(moveTo|lineTo|close)\(([^)]*)\);/g)]
  .map(([,kind,args])=>kind==='close'?'Z':(kind==='moveTo'?'M':'L')+
    args.split(',').map(value=>String(Number(value.trim()))).join(' ')).join(' ');
if(!logo.startsWith('M')||logo.includes('NaN')||logo.length<500)throw Error('Logo geometry unavailable');
const living=await readFile('tool/living_home.html','utf8');
if(!living.includes('@@LOGO@@'))throw Error('Missing logo placeholder');
await writeFile(join(root,'living-home.html'),living.replace('@@LOGO@@',logo));
const bridge=await readFile('tool/living_bridge.js','utf8');
const haptic=await readFile('web/v7_haptic.js','utf8');
const inline=code=>code.replace(/<\/script/gi,'<\\/script');
const boot=/<div id="evil-space-boot"[\s\S]*?(?=\s*<noscript>)/;
if(!boot.test(html)||!html.includes('<script src="flutter_bootstrap.js" async></script>'))throw Error('Unexpected production HTML');
html=html.replace(boot,()=>nativeBootShell(logo))
  .replace(/<meta\s+name="theme-color"[^>]*>/i,'<meta name="theme-color" content="#000000">')
  .replace(/<meta\s+name="color-scheme"[^>]*>/i,'<meta name="color-scheme" content="dark">')
  .replace('</head>','<meta name="evil-v12-build" content="'+(process.env.GITHUB_SHA?.slice(0,12)||'local')+'"><style>html,body{background:#000!important;color:#F2F2F2!important}</style></head>')
  .replace('<script src="flutter_bootstrap.js" async></script>',()=>'<script>'+inline(haptic)+'</script>\n<script>'+inline(bridge)+'</script>\n<script src="flutter_bootstrap.js" async></script>');
if(!html.includes('href="https://evils.space/"')||!html.includes('name="robots" content="index,follow"')||!html.includes('openingHoursSpecification')||!html.includes('evil-native-shell-ready'))throw Error('Production SEO or native boot contract lost');
await writeFile(join(root,'index.html'),html);
console.log('Production living home prepared; SEO metadata and original Flutter bootstrap retained.');
