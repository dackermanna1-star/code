// Bundles src/ and assets/ into one self-contained HTML file.
//   node tools/build.mjs [--out dist/la-suburb.html] [--entry src/app/main.js] [--dev] [--assets regex]
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]?.startsWith('--') || process.argv[i + 1] == null ? true : process.argv[i + 1]; };
const out = path.resolve(ROOT, arg('out', 'dist/la-suburb.html')), entry = arg('entry', 'src/app/main.js'), dev = !!arg('dev', false), pick = arg('assets', null);

const glslMin = { name: 'glsl', setup(b) { b.onLoad({ filter: /\.glsl$/ }, (a) => { let s = fs.readFileSync(a.path, 'utf8'); if (!dev) s = s.split('\n').map((l) => (/^\s*#/.test(l) ? l.trim() : l.replace(/\/\/.*$/, '').replace(/\s+/g, ' ').replace(/ ?([{}();,=<>+*/?:&|!-]) ?/g, '$1').trim())).filter(Boolean).join('\n'); return { contents: s, loader: 'text' }; }); } };
const js = await build({ entryPoints: [path.join(ROOT, entry)], bundle: true, write: false, format: 'iife', target: 'es2022', minify: !dev, legalComments: 'none', plugins: [glslMin], define: { DEV: String(dev) }, loader: { '.html': 'text', '.css': 'text', '.svg': 'text' } });
const code = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);
const files = walk(path.join(ROOT, 'assets')).map((f) => [path.relative(path.join(ROOT, 'assets'), f).replace(/\\/g, '/'), f]).filter(([n]) => !/\.(md|txt|json5)$/.test(n) && (!pick || new RegExp(pick).test(n))).sort((a, b) => (a[0] < b[0] ? -1 : 1));
let raw = 0; const tags = files.map(([n, f]) => { const b = fs.readFileSync(f); raw += b.length; return `<script type="text/plain" data-a="${n}">${b.toString('base64')}</script>`; });

const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8'), tpl = rd('src/app/index.html').replace('/*CSS*/', () => rd('src/app/style.css')).replace('<!--UI-->', () => rd('src/app/ui.html')).replace(/%B64:([^%]+)%/g, (_, f) => fs.readFileSync(path.join(ROOT, f)).toString('base64'));
const html = tpl.replace('<!--ASSETS-->', () => tags.join('\n')).replace('<!--APP-->', () => `<script>${code}</script>`);
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, html);
console.log(`${path.relative(ROOT, out)}  ${(html.length / 1048576).toFixed(2)} MB  (code ${(code.length / 1024).toFixed(0)} KB, ${files.length} assets ${(raw / 1048576).toFixed(2)} MB raw)`);
