// Bundles the game, its workers, the WASM physics engine and all baked assets into one HTML file.
//   node build.mjs            -> dist/index.html
//   node build.mjs --serve    -> rebuild on change + http://localhost:5173
import { build, context } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';

const serve = process.argv.includes('--serve'), minify = !process.argv.includes('--no-minify');
// `import src from 'worker:./x.js'` gives the bundled worker source as a string.
const workers = {
  name: 'workers',
  setup(b) {
    b.onResolve({ filter: /^worker:/ }, a => ({ path: new URL(a.path.slice(7), 'file://' + a.resolveDir + '/').pathname, namespace: 'worker' }));
    b.onLoad({ filter: /.*/, namespace: 'worker' }, async a => {
      const r = await build({ entryPoints: [a.path], bundle: true, write: false, minify, format: 'iife', target: 'es2022', metafile: true });
      return { contents: r.outputFiles[0].text, loader: 'text', watchFiles: Object.keys(r.metafile.inputs) };
    });
  },
};
const html = {
  name: 'html',
  setup(b) {
    b.onEnd(r => {
      if (r.errors.length) return;
      const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
      mkdirSync('dist', { recursive: true });
      const page = readFileSync('src/index.html', 'utf8').split('/*BUNDLE*/').join('\0').replace('\0', () => js);
      writeFileSync('dist/index.html', page);
      console.log(`dist/index.html ${(page.length / 1048576).toFixed(2)} MB`);
    });
  },
};
const opts = {
  entryPoints: ['src/main.js'], bundle: true, write: false, minify, format: 'iife', target: 'es2022',
  loader: { '.webp': 'dataurl', '.glsl': 'text', '.mp3': 'base64' }, plugins: [workers, html], logLevel: 'warning',
  define: { 'import.meta.url': '""' },
};
if (serve) {
  const c = await context(opts); await c.watch();
  createServer((q, s) => { s.setHeader('content-type', 'text/html; charset=utf-8'); s.end(readFileSync('dist/index.html')); }).listen(5173, () => console.log('http://localhost:5173'));
} else await build(opts);
