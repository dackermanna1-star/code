// Tiny static file server for local play: npm start
import http from 'http';
import fs from 'fs';
import path from 'path';
const root = path.resolve(process.argv[2] || new URL('..', import.meta.url).pathname),
  port = +process.env.PORT || 8080;
const T = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.css': 'text/css',
};
http
  .createServer((q, s) => {
    let p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!p.startsWith(root)) {
      s.writeHead(403);
      return s.end();
    }
    if (p.endsWith('/')) p += 'index.html';
    if (!path.extname(p)) p += '/index.html';
    fs.stat(p, (e, st) => {
      if (e || !st.isFile()) {
        s.writeHead(404);
        return s.end('not found');
      }
      s.writeHead(200, { 'content-type': T[path.extname(p)] || 'application/octet-stream', 'content-length': st.size, 'cache-control': 'no-cache' });
      fs.createReadStream(p).pipe(s);
    });
  })
  .listen(port, () => console.log(`Mall of the Dead: http://localhost:${port}/`));
