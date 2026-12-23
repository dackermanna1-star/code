// Packs dist/ into one HTML file that runs from a double-click: release/bastion.html
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname,
  out = new URL('../release/', import.meta.url).pathname;
const files = [],
  walk = (d) => {
    for (const f of readdirSync(d)) statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : files.push(join(d, f));
  };
walk(dist);
const name = (f) => relative(dist, f),
  // A classic worker has no import.meta.
  source = (f) =>
    /worker-.*\.js$/.test(f)
      ? Buffer.from(readFileSync(f, 'utf8').replaceAll('import.meta.url', 'self.location.href'))
      : readFileSync(f),
  b64 = (f) => source(f).toString('base64');
let html = readFileSync(join(dist, 'index.html'), 'utf8');
const js = files.find((f) => /assets\/index-.*\.js$/.test(f)),
  css = files.find((f) => /assets\/index-.*\.css$/.test(f));
const style = readFileSync(css, 'utf8').replace(
  /url\(\.\.\/(assets\/fonts\/[^)]+)\)/g,
  (_, f) => `url(data:font/woff2;base64,${b64(join(dist, f))})`,
);
const packed = files.filter((f) => f !== js && f !== css && !/index\.html$|\.woff2$/.test(f));
const data = packed.map((f) => `<script type="text/plain" data-file="${name(f)}">${b64(f)}</script>`).join('\n');
// Answers the game's own requests from the packed data. Pages opened from disk may not start
// module workers, so the bundled workers, which import nothing, run as classic ones.
const shim = `{
  const nodes = new Map([...document.querySelectorAll('script[data-file]')].map((n) => [n.dataset.file, n]));
  const find = (u) => { const s = String(u.url ?? u), i = s.lastIndexOf('assets/'), k = i < 0 ? 'assets/' + s.split('/').pop() : s.slice(i); return nodes.get(k); };
  const bytes = (n) => { const s = atob(n.textContent), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
  const TYPES = { webp: 'image/webp', jpg: 'image/jpeg', js: 'text/javascript' }, kind = (n) => TYPES[n.dataset.file.split('.').pop()] ?? 'application/octet-stream';
  const net = window.fetch.bind(window);
  window.fetch = async (u, o) => { const n = find(u); return n ? new Response(bytes(n), { headers: { 'content-type': kind(n) } }) : net(u, o); };
  const W = window.Worker, urls = new Map();
  window.Worker = function (u, o) { const n = find(u); if (!n) return new W(u, o); if (!urls.has(n)) urls.set(n, URL.createObjectURL(new Blob(['"use strict";', bytes(n)], { type: 'text/javascript' }))); return new W(urls.get(n)); };
}`;
const code = readFileSync(js, 'utf8')
  .replace(/<\/(script)/gi, '<\\/$1')
  .replace(/<!--/g, '<\\!--');
html = html
  .replace(/\s*<script type="module"[^>]*><\/script>/, '')
  .replace(/\s*<link rel="stylesheet"[^>]*>/, () => `\n<style>${style}</style>`)
  .replace('</body>', () => `${data}\n<script>${shim}</script>\n<script type="module">${code}</script>\n</body>`);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'bastion.html'), html);
console.log(`release/bastion.html ${(html.length / 1e6).toFixed(1)} MB, ${packed.length} files packed`);
