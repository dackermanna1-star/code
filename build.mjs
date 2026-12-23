// Bundles everything (engine, physics wasm, worker, art) into one self-contained dist/index.html
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import http from 'node:http';
const worker = {
  name: 'worker',
  setup(b) {
    b.onLoad({ filter: /\.worker\.js$/ }, async (a) => {
      const r = await esbuild.build({ entryPoints: [a.path], bundle: true, minify: true, write: false, format: 'iife' });
      return { contents: `export default ${JSON.stringify(r.outputFiles[0].text)}`, loader: 'js' };
    });
  },
};
async function build() {
  const r = await esbuild.build({
    entryPoints: ['src/main.js'],
    bundle: true,
    minify: !process.env.DEV,
    write: false,
    format: 'esm',
    target: 'es2022',
    loader: { '.webp': 'dataurl' },
    plugins: [worker],
    legalComments: 'none',
    logLevel: 'error',
  });
  const css = fs.readFileSync('src/style.css', 'utf8');
  const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  const html = fs
    .readFileSync('src/index.html', 'utf8')
    .replace('/*CSS*/', () => css)
    .replace('/*JS*/', () => js);
  fs.mkdirSync('dist', { recursive: true });
  fs.writeFileSync('dist/index.html', html);
  return html.length;
}
console.log('dist/index.html', ((await build()) / 1e6).toFixed(2), 'MB');
if (process.argv.includes('--serve'))
  http
    .createServer(async (q, s) => {
      try {
        if (q.url.split('?')[0] === '/') await build();
        s.writeHead(200, { 'content-type': 'text/html' });
        s.end(fs.readFileSync('dist/index.html'));
      } catch (e) {
        s.writeHead(500);
        s.end(String(e));
      }
    })
    .listen(5173, () => console.log('http://localhost:5173'));
