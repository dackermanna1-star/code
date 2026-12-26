// The Cistern, what it is built of: rows of columns under vaults, and the masonry she walks on. All of it stands still and is drawn from a few shapes.
import { lerp, sat, smooth, clamp, rng, TAU } from '../math.js';
import { fbm, boulder } from '../nature.js';
export const BAY = 6.2, ZR = 6.2, Z0 = -4.6, ZF = 5.2, SPRING = 4.3, RISE = 2.75, DEEP = -11;
export const colX = i => 6.1 + i * BAY, rowZ = j => j < 0 ? ZF : Z0 - j * ZR; // columns stand at colX(i), rowZ(j); row -1 is in front of her, across the nave
// what each height of the water has left on the stone, from below: slime, lime, damp brick, lime, dry brick
const BANDS = [[-12, -6.32, ['brickOld', { c: [.030, .036, .030], r: .42 }], 1], [-6.32, -6.14, ['brickOld', { c: [.115, .125, .105], r: .7 }], .8], [-6.14, -3.10, ['brickOld', { c: [.052, .060, .048], r: .50 }], .9], [-3.10, -2.90, ['brickOld', { c: [.175, .185, .165], r: .8 }], .4], [-2.90, -.70, ['brickOld', { c: [.092, .088, .076], r: .75 }], .35], [-.70, -.52, ['brickOld', { c: [.200, .205, .185], r: .85 }], .1], [-.52, 40, ['brickOld', { c: [.128, .112, .098], r: .88 }], 0]];
// runs fn(y0, y1) for every band between a and b, in its own colour
export function bands(k, a, b, fn, dark = 1) { const w = k.wet; for (const [y0, y1, m, wt] of BANDS) { const lo = Math.max(a, y0), hi = Math.min(b, y1); if (hi - lo < .01) continue; k.wet = wt; k.mat(m[0], { ...m[1], c: m[1].c.map(v => v * dark) }); fn(lo, hi); } k.wet = w; }
export function column(k, x, z, y0, lod = 0, o = {}) {
  const sg = [18, 10, 7][lod], r = o.r || .58, dk = o.dark ?? 1; bands(k, y0, SPRING - .55, (a, b) => k.lathe([x, a, z], [x, b, z], [[0, r], [1, r]], sg), dk);
  const st = { c: [.150 * dk, .146 * dk, .132 * dk] }; k.mat('cast', st);
  if (lod < 2) { bands(k, y0, y0 + .55, (a, b) => k.bx(x - .86, x + .86, a, b, z - .86, z + .86, { bev: lod ? 0 : .05 }), dk * 1.1); k.mat('cast', { c: [.085 * dk, .090 * dk, .080 * dk], r: .6 }); k.lathe([x, y0 + .55, z], [x, y0 + .95, z], [[0, .84], [.2, .88], [.5, .80], [.6, .70], [1, r + .01]], sg); }
  k.mat('cast', st); k.lathe([x, SPRING - .75, z], [x, SPRING - .12, z], lod === 2 ? [[0, r], [1, .98]] : [[0, r], [.02, r + .07], [.12, r + .07], [.14, r + .01], [.30, r + .03], [.62, .80], [.86, 1.0], [1, 1.02]], sg); k.bx(x - 1.05, x + 1.05, SPRING - .12, SPRING + .16, z - 1.05, z + 1.05, { bev: lod ? 0 : .03, skip: lod ? '+y' : '' });
}
// one bay of vault between four columns: two barrels crossing. x0, z0 is its low corner
const vh = (u, v) => { const e = q => Math.sqrt(Math.max(0, 1 - Math.pow(clamp(Math.abs(q) * 1.13, 0, 1), 2))); return Math.max(e(u), e(v)); };
export function vault(k, x0, z0, lod = 0, o = {}) { const ZD = o.d || ZR, RI = o.rise || RISE;
  const n = [10, 6, 4][lod], y = SPRING + .1, dk = o.dark ?? 1; k.mat('brickOld', { c: [.098 * dk, .082 * dk, .070 * dk], r: .92 });
  const hole = o.hole; const quadAt = (i, j) => { const p = [i / n * 2 - 1, j / n * 2 - 1]; return [x0 + (p[0] + 1) / 2 * BAY, y + vh(p[0], o.half ? (p[1] - 1) / 2 : p[1]) * RI, z0 + (p[1] + 1) / 2 * ZD]; }; // half: over the nave it goes up from the columns and does not come down again
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = quadAt(i, j), b = quadAt(i + 1, j), c = quadAt(i + 1, j + 1), d = quadAt(i, j + 1); if (hole && Math.hypot((a[0] + c[0]) / 2 - hole[0], (a[2] + c[2]) / 2 - hole[1]) < hole[2]) continue; const s = k.m.s; k.poly([a, b, c, d], [[a[0] * s, a[2] * s + a[1] * s], [b[0] * s, b[2] * s + b[1] * s], [c[0] * s, c[2] * s + c[1] * s], [d[0] * s, d[2] * s + d[1] * s]]); }
}
// a round arch rib from column to column: along x at depth z, or along z at x
export function rib(k, x, z, along, lod = 0, o = {}) {
  const n = [12, 8, 5][lod], w = o.w || .62, t = .34, y = SPRING + .1, L = o.L || (along === 'x' ? BAY : ZR), RI = o.rise || RISE, dk = o.dark ?? 1; k.mat('cast', { c: [.140 * dk, .134 * dk, .120 * dk], r: .88 });
  const P = i => { const a = Math.PI * (1 - i / n), R = L / 2 - .42; return [L / 2 + Math.cos(a) * R, y + Math.sin(a) * (RI - .16)]; }; const at = (p, q) => along === 'x' ? [x + p[0], p[1], z + q] : [x + q, p[1], z + p[0]];
  for (let i = 0; i < (o.half ? n / 2 : n); i++) { const a = P(i), b = P(i + 1), na = v => { const dx = v[0] - L / 2, dy = v[1] - y, l = Math.hypot(dx, dy) || 1; return [v[0] + dx / l * t, v[1] + dy / l * t]; }, A = na(a), B = na(b); const m = [L / 2 - (a[0] + b[0]) / 2, y - (a[1] + b[1]) / 2]; const nn = along === 'x' ? [m[0], m[1], 0] : [0, m[1], m[0]], l = Math.hypot(...nn) || 1; k.face([at(a, -w / 2), at(b, -w / 2), at(b, w / 2), at(a, w / 2)], nn.map(q => q / l)); for (const s of [-1, 1]) k.face([at(a, s * w / 2), at(b, s * w / 2), at(B, s * w / 2), at(A, s * w / 2)], along === 'x' ? [0, 0, s] : [s, 0, 0]); }
}
// masonry with coping: a block from x0 to x1 whose top is walked on
export function quay(k, x0, x1, top, z0, z1, yb = -12, o = {}) {
  bands(k, yb, top - .22, (a, b) => k.bx(x0, x1, a, b, z0, z1, { bev: 0, skip: '+y-y' })); k.mat('cast', { c: o.c || [.120, .122, .112], r: .74 }); const R = rng(Math.round(x0 * 31 + top * 7) + 3), n = Math.max(1, Math.round((x1 - x0) / 1.15)), W = (x1 - x0) / n, m = Math.max(1, Math.round((z1 - z0) / 1.3)), D = (z1 - z0 + .16) / m;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const e = i === 0 ? .07 : 0, f = i === n - 1 ? .07 : 0, t = R.r(.82, 1.12), dy = (j === 0 || j === m - 1) ? R.r(-.02, .012) : R.r(-.012, 0); k.mat('cast', { c: (o.c || [.120, .122, .112]).map(q => q * t), r: .74 }); k.bx(x0 + i * W - e + .008, x0 + (i + 1) * W + f - .008, top - .24, top + dy * (Math.abs(z0 - .08 + (j + .5) * D) < 1 ? 0 : 1), z0 - .08 + j * D + .008, z0 - .08 + (j + 1) * D - .008, { bev: .022, skip: '-y' }); }
}
// steps from (x0, y0) to (x1, y1), stone, worn in the middle
export function steps(k, x0, y0, x1, y1, z0, z1, n, yb = -12, o = {}) {
  const dx = (x1 - x0) / n, dy = (y1 - y0) / n, up = dy > 0, R = rng(Math.round(x0 * 17) + 5); for (let i = 0; i < n; i++) { const xa = x0 + dx * i, y = y0 + dy * (up ? i + 1 : i), t = R.r(.84, 1.1), wet = y < -3 ? .9 : y < -.6 ? .4 : 0; bands(k, Math.max(yb, y - .9), y - .10, (a, b) => k.bx(xa + (up ? .03 : 0), xa + dx - (up ? 0 : .03), a, b, z0 + .04, z1 - .04, { bev: 0, skip: (up ? '+x' : '-x') + '+y-y' })); const w0 = k.wet; k.wet = Math.max(w0, wet); const g = lerp(.55, 1, smooth(-6, -.4, y)); k.mat('cast', { c: [.125 * t * g, .126 * t * g, .114 * t * g], r: .72 }); const ov = .03, nz = Math.round((z1 - z0) / 1.6); for (let j = 0; j < nz; j++) { const za = lerp(z0, z1, j / nz), zb = lerp(z0, z1, (j + 1) / nz); k.bx(xa - (up ? ov : 0), xa + dx + (up ? 0 : ov), y - .11, y, za + .006, zb - .006, { bev: .018, skip: '-y' }); } k.wet = w0; }
}
export function hall(L, o) {
  const k = L.k, far = fn => { const s = k.stream; k.stream = 'a'; fn(); k.stream = s; };
  const inMoon = (x, z) => Math.hypot(x - o.moon[0], z - o.moon[1]) < 5; // no column stands under the opening
  const I0 = 0, I1 = 35, J1 = 11;
  for (let j = -1; j <= J1; j++) { const lod = j < 0 ? 1 : j < 2 ? 0 : j < 5 ? 1 : 2, z = rowZ(j), dk = j < 0 ? .5 : 1; const put = () => { for (let i = I0; i < I1; i++) { const x = colX(i); if (x < 8.6 || x > 216) continue; if (j < 0 && !o.front.includes(i)) continue; if (o.skip(i, j)) continue; column(k, x, z, o.foot(x, z), lod, { dark: dk }); } }; j > 2 ? far(put) : put(); }
  for (let j = -1; j < J1; j++) { const lod = j < 1 ? 0 : j < 4 ? 1 : 2, z = rowZ(j + 1), nave = j < 0, q = nave ? { d: ZF - Z0, rise: 3.9, L: (ZF - Z0) * 2, half: 1 } : {}, put = () => { for (let i = -1; i < I1; i++) { const x = colX(i); if (x > 212 || nave && o.open(i)) continue; const mx = x + BAY / 2, mz = z + ZR / 2, H = o.holes.find(h => Math.hypot(h[0] - mx, h[1] - mz) < BAY * .8); vault(k, x, z, H || nave ? 0 : lod, { hole: H, d: q.d, rise: q.rise, half: q.half }); if (j < 6) { if (!(nave && o.open(i - 1))) rib(k, x, z, 'z', lod, q); rib(k, x, z, 'x', lod); } } }; j > 2 ? far(put) : put(); }
}
