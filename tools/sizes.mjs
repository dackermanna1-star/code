// Writes assets/sizes.json so the loading bar can show real progress. Run after changing any asset.
import fs from 'fs'; import path from 'path'; const root = new URL('../assets/', import.meta.url).pathname, out = {};
const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f), s = fs.statSync(p); if (s.isDirectory()) walk(p); else if (/\.(webp|jpg|txt|json|mp3)$/.test(f) && f !== 'sizes.json') out[path.relative(root, p)] = s.size; } }; walk(root);
fs.writeFileSync(root + 'sizes.json', JSON.stringify(out, null, 1)); console.log(Object.keys(out).length, 'files', (Object.values(out).reduce((a, b) => a + b, 0) / 1e6).toFixed(1), 'MB');
