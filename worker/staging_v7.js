import app from './app.js';
import { securityGate } from './security.js';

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
      response = await env.ASSETS.fetch(shell ? new Request(new URL('/', request.url), request) : request);
    } else {
      response = new Response('Method not allowed', { status: 405 });
    }
    const headers = new Headers(response.headers);
    headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    // Staging is always fresh: never mix JS/Wasm chunks or images from two deploys.
    headers.set('Cache-Control', 'no-store, max-age=0');
    headers.set('CDN-Cache-Control', 'no-store');
    return new Response(request.method === 'HEAD' ? null : response.body,
      { status: response.status, statusText: response.statusText, headers });
  },
};
