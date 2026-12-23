// Bundles src/ with esbuild. --dev writes dist/dev/game.js (assets are fetched); otherwise packs
// everything into one HTML file that opens by double click. --private adds assets/private (recordings that
// may be used in the game but not passed on as files) and writes to dist/private, which stays out of the repository.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dev = process.argv.includes('--dev'), priv = process.argv.includes('--private');
const t0 = Date.now();
const wasm64 = { // the Jolt binary travels inside the bundle
  name: 'wasm64', setup(b) {
    b.onResolve({ filter: /^wasm64:/ }, (a) => ({ path: path.join(root, 'node_modules', a.path.slice(7)), namespace: 'wasm64' }));
    b.onLoad({ filter: /.*/, namespace: 'wasm64' }, (a) => ({ contents: `export default ${JSON.stringify(fs.readFileSync(a.path).toString('base64'))}`, loader: 'js' }));
  },
};
const res = await esbuild.build({
  entryPoints: [path.join(root, 'src/main.js')], bundle: true, format: 'iife', target: ['chrome110', 'safari16'], write: false,
  minify: !dev, sourcemap: false, legalComments: 'none', logLevel: 'warning', loader: { '.css': 'text', '.html': 'text', '.txt': 'text', '.md': 'text' },
  define: { __DEV__: String(dev), 'process.env.NODE_ENV': '"production"' }, external: ['node:*', 'fs', 'path', 'module', 'url', 'worker_threads'], plugins: [wasm64],
  minifySyntax: true, minifyWhitespace: !dev, minifyIdentifiers: !dev,
});
const js = res.outputFiles[0].text;
const shell = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
if (dev) {
  fs.mkdirSync(path.join(root, 'dist/dev'), { recursive: true });
  fs.writeFileSync(path.join(root, 'dist/dev/game.js'), js);
  fs.writeFileSync(path.join(root, 'dist/dev/index.html'), shell.replace('<!--GAME-->', '<script src="game.js"></script>'));
  console.log(`dev build ${(js.length / 1024 / 1024).toFixed(2)} MB in ${Date.now() - t0} ms`);
} else {
  const out = path.join(root, priv ? 'dist/private' : 'dist', 'the-backrooms-2.html'); fs.mkdirSync(path.dirname(out), { recursive: true });
  const fd = fs.openSync(out, 'w'); const [head, tail] = shell.split('<!--GAME-->');
  fs.writeSync(fd, head); fs.writeSync(fd, '<script>window.__BR2={};</script>\n');
  let raw = 0, n = 0;
  const walk = (dir, pre) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'private' || priv) walk(p, pre + e.name + '/'); continue; }
      if (e.name.startsWith('.')) continue;
      const b = fs.readFileSync(p); raw += b.length; n++;
      fs.writeSync(fd, `<script>__BR2[${JSON.stringify(pre + e.name)}]="${b.toString('base64')}"</script>\n`);
    }
  };
  walk(path.join(root, 'assets'), '');
  fs.writeSync(fd, '<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script>'); fs.writeSync(fd, tail); fs.closeSync(fd);
  console.log(`${out}: ${(fs.statSync(out).size / 1024 / 1024).toFixed(1)} MB (${n} assets, ${(raw / 1024 / 1024).toFixed(1)} MB raw, code ${(js.length / 1024 / 1024).toFixed(2)} MB) in ${Date.now() - t0} ms`);
}
