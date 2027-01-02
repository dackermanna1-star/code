/**
 * Render stills from a world for review (software GL is fine):
 *   node scripts/shot.mjs <world> <outDir> [name=x,y,z,yawDeg,pitchDeg[,hour[,weather]]] …   [--w 1280 --h 720 --q medium --port 5173 --lens]
 * y is eye height above the ground when prefixed with "+": name=10,+1.66,-4,90,0
 */
import { createRequire } from 'node:module'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const a = process.argv.slice(2); const opt = (k, d) => { const i = a.indexOf('--' + k); if (i < 0) return d; const v = a[i + 1]; a.splice(i, v === undefined || v.startsWith('--') ? 1 : 2); return v ?? true; };
const W = +opt('w', 1280), H = +opt('h', 720), Q = opt('q', 'medium'), port = opt('port', 5173); const lens = a.includes('--lens'); if (lens) a.splice(a.indexOf('--lens'), 1); const [world, out, ...shots] = a; fs.mkdirSync(out, { recursive: true });
// at most two renders at a time on this machine, whoever starts them
const slots = [0, 1].map(i => `/tmp/ttm-shot-${i}`); let mine = null; const alive = f => { try { process.kill(+fs.readFileSync(f, 'utf8'), 0); return true; } catch { return false; } };
for (let t = 0; !mine; t++) { for (const f of slots) { try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); mine = f; break; } catch { if (!alive(f)) { try { fs.unlinkSync(f); } catch { /* raced */ } } } } if (!mine) { if (!t) console.log('waiting for a free render slot…'); await new Promise(r => setTimeout(r, 700 + Math.random() * 600)); } }
process.on('exit', () => { try { fs.unlinkSync(mine); } catch { /* gone */ } });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: W, height: H } }); const errs = []; p.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|swiftshader/i.test(m.text()))) errs.push(m.text().slice(0, 1500)); }); p.on('pageerror', e => errs.push(String(e.stack).slice(0, 1500)));
await p.addInitScript(([q]) => { localStorage.setItem('ttm.settings.v1', JSON.stringify(Object.assign({ preset: q, megapixels: 9, dynamicRes: false }, q === 'low' ? { shadows: 1, ao: 0, msaa: 0, vegetation: 0.4 } : {}))); }, [Q]);
const t0 = Date.now(); await p.goto(`http://localhost:${port}/?world=${world}&shot=1`); await p.waitForFunction(() => window.app?.ready || window.app?.err, null, { timeout: 240000 }).catch(e => errs.push('timeout ' + e)); const err = await p.evaluate(() => window.app?.err); if (err) errs.push(err); console.log('loaded in', ((Date.now() - t0) / 1000).toFixed(1) + 's');
if (!err) for (const s of shots.length ? shots : ['spawn']) {
  const [name, v] = s.split('='); const f = v?.split(',') ?? []; const st = await p.evaluate(async ([f, lens]) => { const e = window.app.e; if (f.length) { const x = +f[0], z = +f[2]; let y = f[1].startsWith('+') ? e.stage.phys.ground(x, 500, z, 1000) + +f[1] : +f[1]; if (f[5]) { e.hour = +f[5]; } if (f[6]) e.weather.set(f[6], true); e.player.enabled = false; e.player.pos.set(x, y - e.player.eye, z); e.player.smoothY = e.player.pos.y; e.player.eyeY = e.player.eye; e.player.yaw = +f[3] * Math.PI / 180; e.player.pitch = (+f[4] || 0) * Math.PI / 180; } e.player.grounded = true; e.weather.auto = false; e.lensOn = lens; e.lens = lens ? 1 : 0; e.sun.invalidate(); for (let i = 0; i < 4; i++) { e.post.snapExposure = true; e.frame(0.016); await new Promise(r => setTimeout(r, 20)); } return { ...e.stats, mem: e.memory(), pos: e.player.pos.toArray().map(v => +v.toFixed(2)) }; }, [f, lens]);
  await p.screenshot({ path: `${out}/${name}.png` }); console.log(name, JSON.stringify(st));
}
if (errs.length) console.log('ERRORS\n' + [...new Set(errs)].slice(0, 12).join('\n---\n')); await b.close();
