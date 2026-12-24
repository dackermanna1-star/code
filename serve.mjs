// Tiny static server: `node serve.mjs [port]`, then open the printed address.
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('.', import.meta.url)),
  port = +(process.argv[2] || 8080),
  types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webp': 'image/webp',
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.bin': 'application/octet-stream',
  };
createServer((q, r) => {
  let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  if (p === '/') p = '/index.html';
  const f = join(root, p);
  let s;
  try {
    s = statSync(f);
    if (!s.isFile()) throw 0;
  } catch {
    r.writeHead(404);
    return r.end('Not found');
  }
  r.writeHead(200, {
    'Content-Type': types[extname(f)] || 'application/octet-stream',
    'Content-Length': s.size,
    'Cache-Control': 'no-cache',
  });
  createReadStream(f).pipe(r);
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
