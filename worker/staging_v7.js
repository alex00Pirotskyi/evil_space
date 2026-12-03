import app from './app.js';
import { securityGate } from './security.js';


// Only content-addressed public artifacts are cached without revalidation.
// Shells, authentication, Wi-Fi and every API stay private and uncached.
export function stagingAssetCachePolicy(pathname,method,status) {
  if(!['GET','HEAD'].includes(method)||![200,206,304].includes(status)||
     pathname.startsWith('/api/'))return 'no-store, max-age=0';
  if(/^\/v12-static\/(?:app|engine)\/[0-9a-f]{20}\/[^/]/.test(pathname))
    return 'public, max-age=31536000, immutable';
  if(/^\/(?:assets\/|canvaskit\/|icons\/)/.test(pathname)||
     /\.(?:js|mjs|wasm|ttf|otf|woff2|png|svg|webp|bin)$/i.test(pathname))
    return 'public, max-age=0, must-revalidate';
  return 'no-store, max-age=0';
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname !== 'test.evils.space' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
      return new Response('Staging host only', { status: 421 });
    }
    let response;
    if (url.pathname.startsWith('/api/')) {
      response = await securityGate(request, env) || await app.fetch(request, env, ctx);
    } else if (['GET', 'HEAD'].includes(request.method)) {
      const shell = /^(?:\/(?:book|menu|qr|admin(?:\/menu)?)\/?|\/)$/.test(url.pathname);
      const assetUrl = shell ? new URL('/', request.url) : url;
      const assetRequest = request.method === 'HEAD'
        ? new Request(assetUrl, { method: 'GET', headers: request.headers })
        : new Request(assetUrl, request);
      response = await env.ASSETS.fetch(assetRequest);
    } else {
      response = new Response('Method not allowed', { status: 405 });
    }
    const headers = new Headers(response.headers);
    headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    const cache = stagingAssetCachePolicy(url.pathname, request.method, response.status);
    headers.set('Cache-Control', cache);
    headers.set('CDN-Cache-Control', cache.includes('immutable') ? cache : 'no-store');
    return new Response(request.method === 'HEAD' ? null : response.body,
      { status: response.status, statusText: response.statusText, headers });
  },
};
