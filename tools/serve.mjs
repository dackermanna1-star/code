// Tiny static server: npm start, then open the address it prints.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), port = +(process.env.PORT || 8080);
const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' };
http.createServer((q, s) => {
  let p; try { p = path.normalize(path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname))); } catch { s.writeHead(400).end(); return; } if (p !== root && !p.startsWith(root + path.sep)) { s.writeHead(403).end(); return; } if (p === root || p.endsWith(path.sep)) p = path.join(root, 'index.html'); if (path.relative(root, p).split(path.sep).some(x => x.startsWith('.') && x.length)) { s.writeHead(404).end(); return; }
  fs.readFile(p, (e, b) => { if (e) s.writeHead(404).end('Not found'); else s.writeHead(200, { 'content-type': type[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(b); });
}).listen(port, '127.0.0.1', () => console.log(`Sign-Off is on at http://localhost:${port}`));
