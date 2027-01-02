/** Time rotunda: octagon with seven doorways, dome, and a floor dial that shows Earth's whole history to scale. */
import type { Ctx, V3 } from './ctx.ts';
import { title, write } from './ctx.ts';
import { ROT, DOORS } from './plan.ts';
import { coffer } from './hall.ts';
import { ERA } from './eras.ts';
import { ERAS } from '../data/geotime.ts';
import { CONTENT, SHORT } from '../data/worlds.ts';
import coast from '../data/coastlines.json';

const T = Math.tan(Math.PI / 8), side = (a: number) => a * T; // half side length of an octagon with apothem a
export interface Portal { id: string; ry: number }
const MOULD: [number, number][] = [[0, 0], [0.08, 0], [0.08, 0.16], [0.22, 0.3], [0.5, 0.4], [0.5, 0.58], [0.6, 0.62], [0.6, 0.74], [0, 0.82]];

export function buildRotunda(c: Ctx) {
  const b = c.b, A = ROT.a, am = A + 0.5; const oct = (a: number): [number, number][] => Array.from({ length: 8 }, (_, i) => { const t = (i * 45 + 22.5) * Math.PI / 180; return [Math.sin(t) * a / Math.cos(Math.PI / 8), ROT.z + Math.cos(t) * a / Math.cos(Math.PI / 8)]; });
  for (let k = 0; k < 8; k++) { const deg = k * 45; b.at({ z: ROT.z, ry: deg * Math.PI / 180 }, () => {
    const w = side(am); if (k === 0) { b.with({ s: 'stone' }, () => { b.wall([-w, am], [w, am], { h: 6, t: 1, openings: [{ at: w, w: 7, h: 5.4 }] }); b.wall([-w, am], [w, am], { h: 6.5, t: 1, y: 6, openings: [{ at: w, w: 6, h: 2.5, sill: 0.5, arch: true }] }); }); }
    else b.with({ s: 'stone' }, () => { b.wall([-w, am], [w, am], { h: 6.4, t: 1, openings: [{ at: w, w: 4.8, h: 3.3, arch: true }] }); b.wall([-w, am], [w, am], { h: 6.1, t: 1, y: 6.4 }); b.with({ s: 'smooth', bevel: 0.01 }, () => { for (const q of [-1, 1]) { b.box(0.34, 3.3, 0.16, { x: q * 2.57, z: A - 0.07 }); b.box(0.46, 0.22, 0.24, { x: q * 2.57, y: 3.3, z: A - 0.09 }); b.box(0.46, 0.4, 0.24, { x: q * 2.57, z: A - 0.09 }); } const n = 20, P = (r: number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * Math.PI; return [Math.cos(t) * r, 3.52 + Math.sin(t) * r]; }); b.prism([...P(2.74), ...P(2.4).reverse()], 0.16, { z: A - 0.15 }); b.box(0.5, 0.75, 0.3, { y: 5.72, z: A - 0.12, taper: 1.2 }); }); });
    b.with({ s: 'smooth', bevel: 0.01 }, () => { b.at({ x: side(A) - 0.0, z: A, ry: 22.5 * Math.PI / 180 }, () => { b.box(0.95, 0.5, 0.62, { z: -0.18 }); b.at({ z: -0.24 }, () => b.lathe([[0.36, 0.5], [0.4, 0.52], [0.4, 0.62], [0.33, 0.7], [0.31, 6.2], [0.3, 11.2], [0.34, 11.3], [0.4, 11.5], [0.42, 11.62], [0.42, 11.8]], 20, { collide: false })); }); });
    b.with({ s: 'smooth', bevel: 0, collide: false }, () => b.quad([side(A), ROT.h - 0.1, A], [-side(A), ROT.h - 0.1, A], [-side(A), ROT.h + 0.43, A], [side(A), ROT.h + 0.43, A]));
    // dome: three coffers wide, six rows
    const rows = 6, a = (t: number) => A * Math.cos(t * 1.36), y = (t: number) => ROT.h + 0.42 + (ROT.top - ROT.h) * Math.sin(t * 1.36) / Math.sin(1.36); const cols = 3; b.with({ s: 'smooth', bevel: 0 }, () => { for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const t0 = j / rows, t1 = (j + 1) / rows; const P = (t: number, u: number, o: number): V3 => { const ap = a(t) + o; return [side(ap) * (-1 + 2 * u), y(t) + o * 0.6, ap]; }; const q = (o: number): V3[] => [P(t0, i / cols, o), P(t0, (i + 1) / cols, o), P(t1, (i + 1) / cols, o), P(t1, i / cols, o)]; coffer(c, q(0), q(0.34), 0.14, true); } });
  }); }
  const ring = oct(A); b.with({ s: 'smooth' }, () => { c.mould(ring, 11.75, MOULD, true); c.mould(ring, 6.3, [[0, 0], [0.05, 0], [0.05, 0.12], [0.14, 0.2], [0.14, 0.34], [0, 0.4]], true); });
  // oculus
  const R0 = A * Math.cos(1.36), yt = ROT.top + 0.42; b.with({ s: 'bronzeD', collide: false, shadow: false }, () => { const p = oct(R0); for (let i = 0; i < 8; i++) { const q = p[i], r = p[(i + 1) % 8]; b.beam([q[0], yt, q[1]], [r[0], yt, r[1]], 0.2, 0.34, { rnd: false }); b.beam([q[0], yt + 0.06, q[1]], [0, yt + 0.5, ROT.z], 0.06, 0.1, { rnd: false }); } });
  // floor: dark outer ring, pale dial
  const fl = (r0: number, r1: number, s: string) => b.at({ z: ROT.z }, () => b.with({ s, bevel: 0 }, () => b.lathe([[r1, 0], [r0, 0]], 64, { collide: false }))); b.with({ s: 'flagD', bevel: 0 }, () => { const p = oct(A), q = Array.from({ length: 8 }, (_, i) => { const t = (i * 45 + 22.5) * Math.PI / 180; return [Math.sin(t) * 9.2, ROT.z + Math.cos(t) * 9.2] as [number, number]; }); void q; for (let i = 0; i < 8; i++) { const a0 = p[i], a1 = p[(i + 1) % 8]; const n = 8; const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; for (let k = 0; k <= n; k++) { const t = ((i * 45 + 22.5) + 45 * k / n) * Math.PI / 180; const e = [a0[0] + (a1[0] - a0[0]) * k / n, a0[1] + (a1[1] - a0[1]) * k / n], f = [Math.sin(t) * 9.2, ROT.z + Math.cos(t) * 9.2]; P.push(e[0], 0, e[1], f[0], 0, f[1]); N.push(0, 1, 0, 0, 1, 0); U.push(e[0], e[1], f[0], f[1]); if (k) { const m = k * 2; I.push(m - 2, m, m + 1, m - 2, m + 1, m - 1); } } b.raw(P, N, U, I, { collide: false }); } });
  fl(6.1, 9.2, 'dial'); fl(5.5, 6.1, 'flagD'); fl(0, 5.5, 'dial'); b.with({ collide: true }, () => b.collider([-16, 0, -56, 16, 0, -56, 16, 0, -25, -16, 0, -25], [0, 2, 1, 0, 3, 2])); b.with({ s: 'flagD', bevel: 0 }, () => b.quad([-3.5, 0, -24], [3.5, 0, -24], [3.5, 0, -26], [-3.5, 0, -26])); b.with({ s: 'paint', tint: '#cfc7b6' }, () => 0);
  b.at({ z: ROT.z }, () => b.with({ s: 'brass', shadow: false, collide: false, bevel: 0 }, () => { for (const r of [9.2, 6.1, 5.5]) b.lathe([[r + 0.025, 0.0015], [r - 0.025, 0.0015]], 96); }));
  c.sign({ at: [0, 0.004, ROT.z], ry: 0, rx: -Math.PI / 2, w: 18.2, h: 18.2, px: 112, paint: dial });
  // central table
  b.at({ z: ROT.z }, () => { b.with({ s: 'flagD', bevel: 0.02 }, () => b.lathe([[0.95, 0], [0.95, 0.08], [0.62, 0.14], [0.55, 0.3], [0.55, 0.74], [0.68, 0.82], [1.25, 0.86]], 40)); b.with({ s: 'bronzeD' }, () => b.lathe([[1.25, 0.86], [1.3, 0.87], [1.3, 0.94], [1.27, 0.955], [1.2, 0.955]], 48, { collide: false })); b.with({ s: 'blackm' }, () => b.lathe([[1.21, 0.95], [0, 0.95]], 48, { collide: false })); });
  c.sign({ at: [0, 0.956, ROT.z], ry: 0, rx: -Math.PI / 2, w: 2.3, h: 2.3, px: 420, glow: true, paint: table });
  // doorways
  for (const [id, deg] of DOORS) b.at({ z: ROT.z, ry: deg * Math.PI / 180 }, () => b.at({ z: A + 1, ry: Math.PI }, () => niche(c, id)));
  for (const [x, z] of [[-3.5, -4.5], [3.5, -4.5]] as const) void [x, z];
  // soft light washing the walls from the cornice
  for (let k = 0; k < 8; k++) b.at({ z: ROT.z, ry: k * Math.PI / 4 }, () => c.area([0, 12.66, A - 0.5], [0, 1, 0.15], 8.5, 0.12, 20, '#ffdcae'));
}

function niche(c: Ctx, id: string) {
  const b = c.b, w = CONTENT[id]; // local frame: +z towards the visitor, z = 0 at the back of the stone arch
  b.with({ s: 'paint', tint: '#2b2926', bevel: 0 }, () => { b.quad([-2.5, 0, 0], [-2.5, 0, -3.7], [-2.5, 6, -3.7], [-2.5, 6, 0]); b.quad([2.5, 0, -3.7], [2.5, 0, 0], [2.5, 6, 0], [2.5, 6, -3.7]); b.quad([-2.5, 6, 0], [-2.5, 6, -3.7], [2.5, 6, -3.7], [2.5, 6, 0]); b.quad([-2.5, 0, -3.7], [2.5, 0, -3.7], [2.5, 6, -3.7], [-2.5, 6, -3.7]); });
  for (const q of [-1, 1]) b.blocker(0.1, 6, 3.8, { x: q * 2.5, z: -1.85 }); b.blocker(5, 6, 0.1, { z: -3.75 });
  ERA[id](c);
  // threshold, name over the arch, plaque beside it
  b.with({ s: 'brass', shadow: false, bevel: 0, collide: false }, () => b.quad([-2.4, 0.003, 1.06], [2.4, 0.003, 1.06], [2.4, 0.003, 1.0], [-2.4, 0.003, 1.0]));
  c.sign({ at: [0, 7.45, 1.02], ry: 0, w: 8.6, h: 1.5, px: 110, paint: (g, W, H) => { const t = w.title.replace(/,.*/, ''); g.font = `400 ${H * 0.5}px Marcellus`; const k = Math.min(1, W * 0.98 / g.measureText(t).width); title(g, t, 0, H * 0.25 * (1 - k), W, H * 0.5 * k, '#5a4630', 'center'); write(g, SHORT[id], 0, H * 0.62, W, H * 0.27, { align: 'center', color: '#5a4630', weight: 500 }); } });
  c.sign({ at: [3.25, 1.5, 1.045], ry: 0, w: 0.72, h: 0.95, px: 640, paint: (g, W, H) => { g.fillStyle = '#2c2a27'; g.fillRect(0, 0, W, H); const m = W * 0.09; let y = title(g, w.title, m, m, W - 2 * m, 40, '#f1e7d2'); y = write(g, w.dateLabel + '. ' + w.place, m, y + 12, W - 2 * m, 23, { color: '#d6c8ab' }); write(g, w.tagline, m, y + 16, W - 2 * m, 27, { color: '#f1e7d2' }); } });
  b.with({ s: 'bronze', shadow: false, collide: false, bevel: 0.006 }, () => b.box(0.76, 0.99, 0.03, { x: 3.25, y: 1.005, z: 1.02 }));
  const s = c.s, p = b.world(3.25, 1.5, 1.05), q = b.world(0, 1.7, -2.4), e = b.world(0, 0, -2.5); s.interact.push({ id: 'plaque:' + id, pos: p, r: 0.5, label: w.title, verb: 'Read about', kind: 'use', reach: 3, act: () => s.onEvent('atlas', 'time:' + id) }, { id: 'door:' + id, pos: q, r: 1.5, label: `${w.title.replace(/,.*/, '')}, ${SHORT[id]}`, verb: 'Travel to', kind: 'travel', reach: 4.4, act: () => s.onEvent('travel', id) });
  let armed = false; s.onUpdate.push(() => { const pl = s.player; if (!pl) return; const d = Math.hypot(pl.x - e.x, pl.z - e.z); if (d > 3) armed = true; else if (armed && d < 0.75 && pl.y < 2) { armed = false; s.onEvent('travel', id); } });
  c.spot([-1.6, 5.4, 2.6], [-1.2, 2.6, -0.3], 2.6, { deg: 62 }); c.spot([1.6, 5.4, 2.6], [1.2, 2.6, -0.3], 2.6, { deg: 62 }); c.spot([3.25, 4.6, 3.2], [3.25, 1.5, 1], 1.6, { deg: 24 });
}

/** One turn = 4,540 million years, clockwise from the entrance. */
function dial(g: CanvasRenderingContext2D, W: number) {
  const k = W / 18.2, C = W / 2; const at = (ma: number) => (1 - ma / 4540) * Math.PI * 2; const pt = (t: number, r: number): [number, number] => [C - Math.sin(t) * r * k, C + Math.cos(t) * r * k]; const ink = '#4a3b2a'; g.lineCap = 'butt';
  for (const e of ERAS) { const a = at(e.from), b = at(e.to); g.beginPath(); const N = 90; for (let i = 0; i <= N; i++) g.lineTo(...pt(a + (b - a) * i / N, 8.98)); g.strokeStyle = e.color; g.globalAlpha = 0.72; g.lineWidth = 0.26 * k; g.stroke(); g.globalAlpha = 1; g.strokeStyle = ink; g.lineWidth = 0.03 * k; g.beginPath(); g.moveTo(...pt(a, 9.14)); g.lineTo(...pt(a, 6.2)); g.stroke(); }
  const curved = (t: string, mid: number, r: number, size: number, font = 'Marcellus', max = 9) => { g.font = `${font === 'Marcellus' ? 400 : 500} ${size * k}px "${font}"`; g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; const tw = g.measureText(t).width / k / r; if (tw > max) return; const low = Math.cos(mid) > 0; let a = mid - tw / 2 * (low ? -1 : 1); for (const ch of t) { const w = g.measureText(ch).width / k / r; a += w / 2 * (low ? -1 : 1); const [x, y] = pt(a, r); g.save(); g.translate(x, y); g.rotate(low ? a * 1 : a + Math.PI); g.fillText(ch, 0, 0); g.restore(); a += w / 2 * (low ? -1 : 1); } };
  for (const e of ERAS) curved(e.name, (at(e.from) + at(e.to)) / 2, 8.45, e.from - e.to > 400 ? 0.46 : 0.2, 'Marcellus', (at(e.to) - at(e.from)) * 1.02);
  for (let m = 4500; m > 0; m -= 100) { const big = m % 500 === 0; g.strokeStyle = ink; g.lineWidth = (big ? 0.03 : 0.016) * k; g.beginPath(); g.moveTo(...pt(at(m), 8.84)); g.lineTo(...pt(at(m), big ? 8.68 : 8.76)); g.stroke(); if (big) curved(`${(m / 1000).toLocaleString('en-GB')} billion years ago`.replace(' billion years ago', m === 4500 || m === 2000 || m === 3000 ? ' billion years ago' : ''), at(m) + (m === 4500 ? 0.12 : 0), 7.95, 0.19, 'Alegreya Sans'); }
  const ev: [number, string, number][] = [[4540, 'Earth forms', 0.1], [3480, 'Oldest well-dated stromatolites', 0], [2400, 'Oxygen builds up in the air', 0], [1050, 'Oldest widely accepted red algae', 0], [575, 'First large soft-bodied life', -0.13], [318, 'The coal forest', 0], [66, 'Hell Creek', 0]];
  ev.forEach(([m, t, o], i) => { const a = at(m), r = i > 3 ? 7.35 - (i - 4) * 0.34 : 7.3; g.strokeStyle = ink; g.lineWidth = 0.02 * k; g.beginPath(); g.moveTo(...pt(a, 8.68)); g.lineTo(...pt(a, r + 0.16)); g.stroke(); g.beginPath(); g.arc(...pt(a, r + 0.16), 0.045 * k, 0, 7); g.fillStyle = ink; g.fill(); if (i > 3) { const wd = t.length * 0.1 / r / 2; curved(t, a - wd - 0.03, r + 0.12, 0.21, 'Alegreya Sans'); } else curved(t, a + o, r - 0.06, 0.24, 'Alegreya Sans'); });
  // the message in the middle
  const cx = C - 4 * k; title(g, 'All of Earth’s history in one turn', cx, C - 4.1 * k, 8 * k, 0.5 * k, ink, 'center'); write(g, 'Walk clockwise from the entrance. At this scale the last 10,000 years, the whole age of farming and cities, are about a tenth of a millimetre wide.', cx + k, C + 2.6 * k, 6 * k, 0.26 * k, { align: 'center', color: ink });
}
function table(g: CanvasRenderingContext2D, W: number, H: number) {
  g.save(); g.beginPath(); g.arc(W / 2, H / 2, W / 2 * 0.99, 0, 7); g.clip(); g.fillStyle = '#0d1a20'; g.fillRect(0, 0, W, H); const k = W * 0.94 / 1000; g.translate(W * 0.03, H / 2 - 243 * k); g.scale(k, k); g.fillStyle = '#4f7f86'; g.fill(new Path2D((coast as Record<string, string>).now)); g.restore(); title(g, 'Seven places', 0, H * 0.1, W, 52, '#e8f2f0', 'center'); write(g, 'Open the atlas', 0, H * 0.83, W, 38, { align: 'center', color: '#bcd6d6' });
}
