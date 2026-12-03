import { readFile, writeFile } from 'node:fs/promises';
const root = 'build/debug_web';
let html = await readFile(`${root}/index.html`, 'utf8');
// Keep Google Identity Services and the original live-status bootstrap, but remove all production SEO metadata and the light boot screen.
html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
  .replace(/<link[^>]*rel="(?:canonical|alternate)"[^>]*>/gi, '')
  .replace(/<meta\s+name="robots"[^>]*>/i, '<meta name="robots" content="noindex,nofollow,noarchive">')
  .replace(/<meta\s+name="theme-color"[^>]*>/i, '<meta name="theme-color" content="#181818">')
  .replace(/<\/head>/, '<style>html,body,#evil-space-boot{background:#181818!important;color:#eeeae0!important}#evil-space-boot *{color:#eeeae0!important}</style></head>')
  .replace(/<script src="flutter_bootstrap.js" async><\/script>/, '<script src="v7_haptic.js"></script><script src="flutter_bootstrap.js" async></script>');
if (!html.includes('noindex,nofollow,noarchive') || !html.includes('google_sign_in.js') || !html.includes('v7_haptic.js')) throw new Error('Staging shell contract failed');
await writeFile(`${root}/index.html`, html);
await writeFile(`${root}/robots.txt`, 'User-agent: *\nDisallow: /\n');
// Keep the existing bootstrap, Google GIS and web asset handling. All staging responses carry noindex in the Worker.
