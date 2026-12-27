// node pipeline/art/make.mjs   paints the street artwork sheets -> web/data/art/{0,1,2}.webp + art.json
// Fonts (all SIL Open Font Licence, from Fontsource) are read from data/raw/fonts; see README "Street detail".
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright'), here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../..'), F = path.join(root, 'data/raw/fonts'), out = path.join(root, 'web/data/art'), tmp = path.join(root, 'data/work/art'); fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(tmp, { recursive: true });
const NAME = { modak: 'Modak', 'rubik-bubbles': 'Rubik Bubbles', chango: 'Chango', 'titan-one': 'Titan One', 'bowlby-one': 'Bowlby One', bungee: 'Bungee', anton: 'Anton', montserrat: 'Montserrat', 'permanent-marker': 'Permanent Marker', pacifico: 'Pacifico', 'kaushan-script': 'Kaushan Script' };
const css = Object.entries(NAME).map(([f, n]) => `@font-face{font-family:"${n}";src:url(data:font/woff2;base64,${fs.readFileSync(path.join(F, f + '.woff2')).toString('base64')})}`).join('');
const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.setContent(`<style>${css}</style>`); await p.addScriptTag({ content: fs.readFileSync(path.join(here, 'draw.js'), 'utf8') });
const { cells, out: S } = await p.evaluate(() => window.build()); await b.close(); S.forEach((s, i) => fs.writeFileSync(path.join(tmp, i + '.rgba'), Buffer.from(s, 'base64')));
fs.writeFileSync(path.join(out, 'art.json'), JSON.stringify({ size: 2048, cells: cells.map(c => [c[0], ...c.slice(1)]) }));
execFileSync(path.join(root, '.venv/bin/python'), ['-c', `
from PIL import Image
for i in (0,1,2): im=Image.frombytes('RGBA',(2048,2048),open(r'${tmp}/%d.rgba'%i,'rb').read()); im.save(r'${out}/%d.webp'%i,quality=88,method=5,exact=True); im.save(r'${tmp}/%d.png'%i)`]);
console.log(cells.length, 'cells', fs.readdirSync(out).map(f => f + ' ' + (fs.statSync(path.join(out, f)).size >> 10) + ' KB').join(', '));
