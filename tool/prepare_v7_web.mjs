import { readFile, writeFile } from 'node:fs/promises';
const root = 'build/debug_web';
let html = await readFile(`${root}/index.html`, 'utf8');
// Keep Google Identity Services and the original live-status bootstrap, but remove all production SEO metadata and the light boot screen.
html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
  .replace(/<link[^>]*rel="(?:canonical|alternate)"[^>]*>/gi, '')
  .replace(/<meta\s+name="robots"[^>]*>/i, '<meta name="robots" content="noindex,nofollow,noarchive">')
  .replace(/<meta\s+name="theme-color"[^>]*>/i, '<meta name="theme-color" content="#F0EEE9">')
  .replace(/<\/head>/, '<style>html,body,#evil-space-boot{background:#F0EEE9!important;color:#2B2C30!important}#evil-space-boot *{color:#2B2C30!important}</style></head>')
  .replace(/<script src="flutter_bootstrap.js" async><\/script>/, '<script src="v7_haptic.js"></script><script src="flutter_bootstrap.js" async></script>');
if (!html.includes('noindex,nofollow,noarchive') || !html.includes('google_sign_in.js') || !html.includes('v7_haptic.js')) throw new Error('Staging shell contract failed');
// Use a build-specific bootstrap URL; staging has no long-lived app shell cache.
const buildId = process.env.GITHUB_SHA?.slice(0,12) ?? Date.now().toString(36);
html = html.replace('src="flutter_bootstrap.js"', `src="flutter_bootstrap.js?v=${buildId}"`)
  .replace('</head>', `<meta name="evil-v12-build" content="${buildId}"></head>`);
await writeFile(`${root}/index.html`, html);
await writeFile(`${root}/robots.txt`, 'User-agent: *\nDisallow: /\n');
// Disable the staging service worker; keep application login cookies and local storage intact.
const bootstrapPath = `${root}/flutter_bootstrap.js`;
let bootstrap = await readFile(bootstrapPath, 'utf8');
bootstrap = bootstrap.replace(/serviceWorkerSettings:\s*\{[^{}]*\}\s*,?/g, '');
bootstrap = `if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(rs=>Promise.all(rs.map(r=>r.unregister()))).catch(()=>{});\n` + bootstrap;
await writeFile(bootstrapPath, bootstrap);
await writeFile(`${root}/_headers`, '/*\n  Cache-Control: no-store, max-age=0\n  X-Robots-Tag: noindex, nofollow, noarchive\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n');
