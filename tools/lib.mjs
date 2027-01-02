// Shared helpers for the command-line tools: a static server and a browser.
import http from 'node:http'; import { promises as fs } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
export async function serve(root = ROOT) {
  const s = http.createServer(async (q, r) => { try { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const b = await fs.readFile(path.join(root, p)); r.writeHead(200, { 'Content-Type': T[path.extname(p)] || 'application/octet-stream' }).end(b); } catch { r.writeHead(404).end(); } });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); return { url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() };
}
export async function chromium() { const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch { pw = req('/opt/node22/lib/node_modules/playwright'); } return pw.chromium.launch(); }
