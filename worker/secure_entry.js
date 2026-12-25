import { runManagerCheck } from './office_ai.js';
import { runManager } from './office_ai_telegram.js';
import { runOffice } from './office_bot.js';
import app from './app.js';
import { securityGate } from './security.js';
import { seoResponse } from './seo_pages.js';

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runManagerCheck(env));
    ctx.waitUntil(runManager(env, Math.floor(event.scheduledTime / 1000)));
    ctx.waitUntil(runOffice(env, Math.floor(event.scheduledTime / 1000)));
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (
      /^\/admin\/?$/.test(url.pathname) &&
      ['GET', 'HEAD'].includes(request.method) &&
      env.ASSETS
    ) {
      const asset = await env.ASSETS.fetch(new Request(new URL('/office', url), request));
      if (asset.ok) {
        const headers = new Headers(asset.headers);
        headers.set('X-Robots-Tag', 'noindex, follow');
        headers.set('Cache-Control', 'private, no-store');
        headers.set(
          'Content-Security-Policy',
          "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
        );
        return new Response(asset.body, { headers });
      }
    }
    const page = await seoResponse(request, env);
    if (page) return page;
    const blocked = await securityGate(request, env);
    if (blocked) return blocked;
    return app.fetch(request, env, ctx);
  },
};
