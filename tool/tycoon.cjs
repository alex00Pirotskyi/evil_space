// Node-only preview. Keep all business pages, credentials and APIs off this server.
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { extname, resolve, sep } = require('node:path');

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.mjs': 'text/javascript',
  '.woff': 'font/woff',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
};
function preview(webRoot = resolve(__dirname, '../web')) {
  const root = resolve(webRoot, 'play');
  return createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (path === '/' || path === '/play') return res.writeHead(302, { Location: '/play/' }).end();
      const file = resolve(root, path.slice('/play/'.length) || 'index.html');
      if (
        path.startsWith('/play/') &&
        file.startsWith(root + sep) &&
        Object.hasOwn(mime, extname(file))
      ) {
        const body = await readFile(file);
        res.writeHead(200, {
          'Content-Type': mime[extname(file)],
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Content-Length': body.length,
        });
        return res.end(body);
      }
    } catch {
      // Invalid paths and missing assets always return 404.
    }
    res.writeHead(404).end('Not found');
  });
}
module.exports = { preview };
if (require.main === module) {
  const port = Number(process.argv[2] || 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('Choose a port from 1 to 65535.');
  const server = preview();
  server.on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? 'Port in use. Try node tool/tycoon.cjs 8081' : e.message);
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () =>
    console.log('Coworking Tycoon is running at http://127.0.0.1:' + port + '/play/'),
  );
}
