// renders a top-down map of a block of sectors: node tests/map.mjs out.ppm [seed]
import fs from 'fs';
import { layout, setSeed, rasterWall, sectorRect, T } from '../src/gen/layout.js';
import { META } from '../src/props/meta.js';
setSeed(+(process.argv[3] || 1990));
const n = 1, S = []; let t0 = performance.now();
for (let k = -n; k <= n; k++) for (let i = -n; i <= n; i++) S.push(layout(i, k));
console.log('layout ms/sector', ((performance.now() - t0) / S.length).toFixed(1));
const x0 = Math.min(...S.map(s => s.x0)), x1 = Math.max(...S.map(s => s.x1)), z0 = Math.min(...S.map(s => s.z0)), z1 = Math.max(...S.map(s => s.z1));
const q = 9, W = (x1 - x0) * q, H = (z1 - z0) * q, im = new Uint8Array(W * H * 3);
const px = (x, z, c) => { x = x | 0; z = z | 0; if (x < 0 || z < 0 || x >= W || z >= H) return; const o = (z * W + x) * 3; im[o] = c[0]; im[o + 1] = c[1]; im[o + 2] = c[2]; };
const rect = (x, z, hx, hz, r, c) => { const cs = Math.cos(r), sn = Math.sin(r), e = Math.hypot(hx, hz); for (let b = -e; b <= e; b += 0.5) for (let a = -e; a <= e; a += 0.5) if (Math.abs(a * cs - b * sn) <= hx && Math.abs(a * sn + b * cs) <= hz) px(x + a, z + b, c); };
for (const s of S) for (const a of s.areas) for (let z = (a.z0 - z0) * q; z < (a.z1 - z0) * q; z++) for (let x = (a.x0 - x0) * q; x < (a.x1 - x0) * q; x++) { const v = 90 + a.H * 24 - a.decay * 60; px(x, z, [v, v * 0.95, v * (0.6 - a.damp * 0.3)]); }
for (const s of S) { for (const l of s.lights) rect((l.x / T - x0) * q, (l.z / T - z0) * q, l.rot || l.kind === 1 ? q / 2 : q, l.rot ? q : q / 2, 0, l.st === 1 ? [255, 255, 235] : l.st === 2 ? [255, 120, 255] : [60, 55, 50]); for (let t = 0; t < s.tiles.length; t++) if (s.tiles[t] === 1) rect((s.x0 - x0 + t % s.W + 0.5) * q, (s.z0 - z0 + ((t / s.W) | 0) + 0.5) * q, q / 2, q / 2, 0, [20, 20, 20]); }
for (const s of S) for (const w of s.walls) { const L = Math.hypot(w.bx - w.ax, w.bz - w.az), r = Math.atan2(-(w.bz - w.az), w.bx - w.ax); rect(((w.ax + w.bx) / 2 / T - x0) * q, ((w.az + w.bz) / 2 / T - z0) * q, L / T * q / 2, w.th / T * q / 2, r, w.arch ? [0, 130, 160] : w.y0 > 0.3 ? [200, 120, 40] : w.y1 < 2 ? [60, 130, 60] : [30, 20, 10]); }
let cnt = {}; for (const s of S) for (const p of s.props) { cnt[p.t] = (cnt[p.t] || 0) + 1; const m = META[p.t]; if (!m) { console.log('no meta', p.t); continue; } rect((p.x / T - x0) * q, (p.z / T - z0) * q, m[0] * (p.sx || 1) / T * q / 2, Math.max(1, m[2] / T * q / 2), p.r, p.m ? [220, 40, 40] : [60, 80, 200]); }
fs.writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), Buffer.from(im.buffer)]));
console.log(W, H, 'walls', S.map(s => s.walls.length).join(), 'lights', S.map(s => s.lights.length).join(), 'props', S.map(s => s.props.length).join());
console.log(S.map(s => s.areas.map(a => a.zone).join('+')).join(' | ')); console.log(JSON.stringify(cnt));
