// Bundles the game into one self-contained page: dist/index.html
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
const opts = { bundle: true, format: 'iife', target: 'es2022', legalComments: 'none', logLevel: 'warning', loader: { '.css': 'text' } };
// `worker:<file>` imports hand back a worker's bundled source as a string.
const worker = { name: 'worker', setup(b) {
  b.onResolve({ filter: /^worker:/ }, a => ({ path: a.path.slice(7), namespace: 'worker' }));
  b.onLoad({ filter: /.*/, namespace: 'worker' }, async a => ({ contents: (await esbuild.build({ ...opts, entryPoints: [a.path], write: false, minify: true })).outputFiles[0].text, loader: 'text' }));
} };
export async function page(entry, html, minify = true) {
  const r = await esbuild.build({ ...opts, plugins: [worker], entryPoints: [entry], write: false, minify }); const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  return html.replace('/*APP*/', () => js);
}
async function game(minify) { return page('src/main.ts', readFileSync('src/ui/index.html', 'utf8').replace('/*CSS*/', () => readFileSync('src/ui/style.css', 'utf8')), minify); }
mkdirSync('dist', { recursive: true });
if (process.argv[2] === '--lab') writeFileSync('dist/lab.html', await page('src/lab.ts', '<!DOCTYPE html><html><body><script>/*APP*/</script></body></html>', false));
else if (process.argv[2] === '--serve') createServer(async (q, s) => { try { s.setHeader('content-type', 'text/html'); s.end(await game(false)); } catch (e) { s.statusCode = 500; s.end(String(e)); } }).listen(5173, () => console.log('http://localhost:5173'));
else { const h = await game(true); writeFileSync('dist/index.html', h); console.log(`dist/index.html ${(h.length / 1024).toFixed(0)} KB`); }
