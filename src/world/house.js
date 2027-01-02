// PPNA round house as a signed-distance field. Local frame: origin at outside ground level, door towards +x.
import { rng, TAU, clamp, mix, smooth, smin, smax, noise3, fbm2 } from './util.js';
// [roof, radius along the door axis, sideways stretch]. Sizes follow the spread reported for PPNA sites (c. 3.5 m huts to 5.5 x 4.5 m ovals).
// Flat mud roofs on rafters are the only kind found collapsed in place (WF16, O45); low domes follow Kenyon's leaning walls; one brush roof.
const PLAN = [['dome', 2.35, 1], ['flat', 2.2, 1.2], ['dome', 1.78, 1.05], ['flat', 2.5, 1.06], ['dome', 2.48, 1.04], ['flat', 1.72, 1.1], ['thatch', 1.8, 1], ['dome', 2.12, 1.2], ['flat', 2.1, 1.05], ['dome', 2.0, 1.02], ['flat', 2.35, 1.14], ['flat', 1.95, 1.15], ['ruin', 2.35, 1.06], ['build', 2.25, 1.1]];
export const ARCHETYPES = PLAN.map(([roof, R0, kz], id) => {
  const R = rng(300 + id), ruin = roof === 'ruin' || roof === 'build';
  const a = { id, roof, seed: id * 17.3 + 3, R: R0, kz, k2: kz - 1, t: R.range(.36, .44), H: roof === 'thatch' ? R.range(1.5, 1.65) : R.range(1.62, 1.86), d: R.range(.46, .64), rise: R0 * R.range(.44, .52), dw: R.range(.74, .84), L: R.range(.7, .95), cheek: R.range(.16, .34), lintel: R.range(1.38, 1.47) };
  a.hole = [R.range(-.3, .3), R.range(-.3, .3), R.range(.16, .21)];
  a.hearth = [R.range(-.35, .2), R.range(-.5, .5), R.range(.34, .42)];
  a.bench = R() < .75 && !ruin && R0 > 1.9 ? { a: Math.PI + R.range(-.9, .9), w: R.range(.55, .85), h: R.range(.2, .3), d: R.range(.5, .68) } : null;
  a.bin = R() < .75 && !ruin ? { a: R.sign() * R.range(1.25, 1.8), r: R.range(.3, .38), h: R.range(.5, .72) } : null;
  if (a.bin && a.bench && Math.abs(((a.bin.a - a.bench.a + Math.PI * 3) % TAU) - Math.PI) < a.bench.w + .45) a.bench = null;
  a.win = []; if (!ruin && id % 3 !== 2) { a.win.push({ a: R.sign() * R.range(.7, 1.15), y: 1.08, r: R.range(.15, .2) }); if (R() < .4) { R.sign(); a.win.push({ a: -Math.sign(a.win[0].a) * R.range(1.45, 2.1), y: 1.14, r: .12 }); } }
  a.niche = R() < .5 && !ruin ? { a: R.range(2.2, 3.4), y: .35 } : null;
  a.nSteps = Math.round((a.d + .02) / .19); a.x1 = a.R + a.L;                                       // steps run from outside the wall to just inside
  a.x0 = a.R - .62; a.top = (roof === 'thatch' ? 3.5 : a.H + a.rise) + .2; return a;
});
/** radius of the wall's centre line in direction th: R towards the door, R*kz to the sides */
export const rOval = (a, th) => { const s = Math.sin(th); return a.R * (1 + a.k2 * s * s); };
export const rMid = (a, th) => rOval(a, th) + .05 * noise3(Math.cos(th) * 1.4, Math.sin(th) * 1.4, a.seed);
/** walking surface of the entrance: y at local x along the stepped passage */
export const stepY = (a, x) => { const f = clamp((a.x1 - .12 - x) / (a.x1 - .12 - a.x0)); return -a.d * Math.min(1, Math.ceil(f * a.nSteps - .02) / a.nSteps); };
function topH(a, th) {
  if (a.roof === 'ruin') return .15 + 1.25 * smooth(-.35, .9, noise3(Math.cos(th) * 1.3, Math.sin(th) * 1.3, a.seed + 9)) + .1 * noise3(th * 5, 1, a.seed);
  if (a.roof === 'build') return .78 + .125 * Math.round(2.4 * noise3(Math.cos(th) * 1.1, Math.sin(th) * 1.1, a.seed + 2));
  return a.H + .035 * noise3(Math.cos(th) * 2.2, Math.sin(th) * 2.2, a.seed + 4);
}
/** lvl 0 full detail; 1 thickens the roof shells so a 20 cm grid can hold them; 2 is solid with a recessed doorway */
export function houseSDF(a, x, y, z, lvl = 0) {
  const coarse = lvl > 1, thick = lvl ? .17 : .07;
  const rr = Math.hypot(x, z), th = Math.atan2(z, x), lean = .055 * Math.max(y, 0), Rm = rMid(a, th) - lean;
  const Ht = topH(a, th), t2 = a.t * .5 * (1.1 - .1 * clamp(y / a.H)) + .07 * Math.exp(-Math.max(y, 0) / .14) * (rr > Rm ? 1 : 0);
  let w = Math.max(coarse && a.roof !== 'ruin' && a.roof !== 'build' ? rr - Rm - t2 : Math.abs(rr - Rm) - t2, smax(y - Ht, -(y + a.d + .35), .02)); w = smax(w, y - Ht, .1);
  // roof shells
  if (a.roof === 'dome') {
    const yc = a.H - .1, A = Rm + .05, B = a.rise, u = rr / A, v = (y - yc) / B, q = Math.sqrt(u * u + v * v) + 1e-6, g = Math.sqrt(u * u / (A * A) + v * v / (B * B)) + 1e-6, d = (q - 1) * q / g;
    let s = Math.max(d - .085, coarse ? -9 : -d - .085 - thick, yc - y); w = smin(w, s, .16);
    const er = rr - Rm - .2, ey = y - a.H + .03; w = smin(w, Math.hypot(er, ey * .8) - .075, .12);
    const hx = x - a.hole[0], hz = z - a.hole[1]; w = smax(w, -Math.max(Math.hypot(hx, hz) - a.hole[2] - thick * .3, yc + B * (coarse ? .8 : .5) - y), .07);
  } else if (a.roof === 'flat') {
    const k = rr / (Rm + .3), crown = .1 * (1 - k * k); let s = Math.max(rr - Rm - .3 - .05 * noise3(th * 2.2, 3, a.seed), y - a.H - .225 - crown, a.H - .025 + crown - y - (coarse ? 9 : thick)); s = smax(s, rr - Rm - .3, .09);
    const hx = x - a.hole[0] * 2.2, hz = z - a.hole[1] * 2.2; const cb = Math.hypot(hx, hz); w = smin(w, s, .09); w = smin(w, Math.max(Math.abs(cb - a.hole[2] - .1) - .07, Math.abs(y - a.H - .24) - .09), .07); w = smax(w, -Math.max(cb - a.hole[2] - .03, a.H - .3 - y), .04);
  }
  if (a.roof === 'ruin') {                                                                             // collapsed wall and roof melt into a mound of mud
    const ro = rOval(a, th), m = .55 * smooth(-.4, .7, noise3(x * .9, 7, z * .9 + a.seed)) * (1 - smooth(ro * .55, ro * 1.45, rr)) + .28 * smooth(-.2, .8, noise3(x * 1.3, 2, z * 1.3)) * (1 - smooth(ro, ro + 1, rr)); w = smin(w, smax((y + a.d * smooth(ro + .9, ro - .5, rr) - m) * .75, rr - ro - .5, .1), .2);
  }
  // floor
  const fl = Math.max(rr - Rm, Math.abs(y + a.d + .14 - .012 * noise3(x * 1.7, 0, z * 1.7)) - .14); let f = fl;
  const hd = Math.hypot(x - a.hearth[0], z - a.hearth[1]); f = smax(f, -(Math.hypot(hd * .55, y + a.d - .1) - .2), .05);
  w = smin(w, f, .1);
  const inside = rr < Rm;
  if (inside && !coarse) {
    if (a.bench) { const da = Math.abs(((th - a.bench.a + Math.PI * 3) % TAU) - Math.PI) * rr - a.bench.w * (a.R - .4); w = smin(w, Math.max(da, rOval(a, th) - .2 - a.bench.d - rr, y + a.d - a.bench.h), .08); }
    if (a.bin) { const q = rOval(a, a.bin.a) - .62, br = Math.hypot(x - Math.cos(a.bin.a) * q, z - Math.sin(a.bin.a) * q), top = -a.d + a.bin.h; w = smin(w, Math.max(Math.abs(br - a.bin.r) - .045, y - top, -a.d - .1 - y), .05); }
    if (a.niche) { const q = rOval(a, a.niche.a) - .2, nx = x - Math.cos(a.niche.a) * q, nz = z - Math.sin(a.niche.a) * q; w = smax(w, -(Math.hypot(nx, (y - a.niche.y) * 1.15, nz) - .19), .04); }
  }
  // entrance: solid cheeks and threshold, then the stepped cut
  const dz = z + .02 * noise3(x * 2, y * 2, a.seed);
  if (x > 0) {
    const cheekTop = mix(Math.min(a.cheek + .5, a.H), a.cheek, smooth(a.R + .1, a.x1 - .1, x)) + .03 * noise3(x * 3, 1, z * 3);
    const cw = a.dw * .5 + .2, blk = Math.max(Math.abs(dz) - cw, a.x0 - .02 - x, x - a.x1, -(y + a.d + .35)); w = smin(w, smax(blk, y - Math.max(cheekTop, -.0), .07), .09);
    const sy = stepY(a, x), half = a.dw * .5 - .045 * smooth(.9, a.lintel, y), cut = Math.max(Math.abs(dz) - half, sy - y, (coarse ? a.R - .55 : a.x0 - .95) - x, x - a.x1 - 1);
    const lint = a.roof === 'ruin' || a.roof === 'build' ? 9 : a.lintel, ax = Math.abs(dz) - half + .16, ay = y - lint + .16, arch = Math.hypot(Math.max(ax, 0), Math.max(ay, 0)) + Math.min(Math.max(ax, ay), 0) - .16;
    w = smax(w, -Math.max(cut, Math.min(arch, 2)), .035);
    if (x < a.R) { const st = Math.max(Math.abs(dz) - a.dw * .5 - .03, x - a.R, a.x0 - x, y - sy, -a.d - .2 - y); w = Math.min(w, st); }
  }
  for (const q of a.win) { const px = Math.cos(q.a), pz = Math.sin(q.a), along = x * px + z * pz, side = -x * pz + z * px; if (along > 0) w = smax(w, -Math.max(Math.hypot(side, (y - q.y) * .86) - q.r, rOval(a, q.a) - (coarse ? .4 : .8) - along), .05); }
  if (!coarse) w -= .016 * noise3(x * 1.5, y * 1.5, z * 1.5 + a.seed) + .010 * noise3(x * 4.3, y * 4.3, z * 4.3) + .004 * noise3(x * 11, y * 11, z * 11);
  return w;
}
/** per-vertex surface roles: interior, pale wash round openings, floor, soot */
export function houseMat(a, x, y, z, ny) {
  const rr = Math.hypot(x, z), th = Math.atan2(z, x), Rm = rMid(a, th) - .055 * Math.max(y, 0);
  const roofIn = a.roof === 'dome' ? Math.sqrt((rr / (Rm + .05)) ** 2 + ((y - a.H + .1) / a.rise) ** 2) < 1 || y < a.H - .1 : y < a.H + .1;
  const inside = rr < Rm && roofIn && a.roof !== 'ruin' ? 1 : 0; let trim = 0;
  if (x > 0 && a.roof !== 'ruin' && a.roof !== 'build') { const o = Math.max(Math.abs(z) - a.dw * .5, y - a.lintel); if (o > -.05 && x > Rm - .02 && x < Rm + .45 && y > .05) trim = (1 - smooth(.07, .14, o + .035 * noise3(y * 5, z * 5, a.seed))); }
  for (const q of a.win) { const px = Math.cos(q.a), pz = Math.sin(q.a); if (x * px + z * pz > 0) { const o = Math.hypot(-x * pz + z * px, (y - q.y) * .86) - q.r; if (rr > Rm - .1) trim = Math.max(trim, 1 - smooth(.07, .13, o + .03 * noise3(y * 6, x * 6, a.seed))); } }
  const floor = ny > .6 && y < .3 && (rr < Rm || (x > 0 && Math.abs(z) < a.dw * .55)) ? 1 : 0;
  const hd = Math.hypot(x - a.hearth[0], z - a.hearth[1]); let soot = inside * Math.max((1 - smooth(a.hearth[2] * .55, a.hearth[2] * 1.5, hd)) * (floor ? 1 : .2), smooth(1.1, 2.6, y + a.d) * .75, .8 * (1 - smooth(.15, .6, Math.hypot(x - a.hole[0], z - a.hole[1]))) * (y > 1 ? 1 : 0));
  return [inside, trim * (a.id % 4 === 3 ? .25 : 1), floor, clamp(soot)];
}
export const houseBounds = a => ({ min: [-a.R - .62, -a.d - .38, -a.R * a.kz - .62], max: [a.x1 + .2, (a.roof === 'dome' ? a.H + a.rise + .12 : a.roof === 'flat' ? a.H + .42 : a.roof === 'thatch' ? a.H + .1 : 1.7), a.R * a.kz + .62] });
/** is local (x,z) a place where the outdoor terrain must be cut away? */
export const houseFootprint = (a, x, z) => { const rr = Math.hypot(x, z); return rr < rOval(a, Math.atan2(z, x)) - .02 || (x > 0 && x < a.x1 - .1 && Math.abs(z) < a.dw * .5 + .1); };
/** outer radius of a house (wall plus eaves) as seen from direction th in its own frame */
export const rOut = (a, th) => rOval(a, th) + a.t * .5 + .12;

// Free-standing granary after Dhra' (Kuijt & Finlayson 2009): round mud-walled store c. 3 m across, floor raised on notched stones, flat mud roof, a hatch instead of a door.
export const GRANARY = { R: 1.36, H: 1.5, t: .26, hatch: [.98, .27, .25] };
export function granarySDF(x, y, z, lvl = 0) {
  const g = GRANARY, rr = Math.hypot(x, z), th = Math.atan2(z, x), R = g.R + .05 * noise3(Math.cos(th) * 1.5, 3, Math.sin(th) * 1.5) - .05 * Math.max(y, 0) + .06 * Math.exp(-Math.max(y, 0) / .16);
  let d = smax(rr - R - g.t * .5, Math.max(y - g.H, -y - .5), .1);
  const top = g.H + .16 + .09 * (1 - (rr / 1.6) ** 2); d = smin(d, smax(Math.max(rr - R - g.t * .5 - .13 - .04 * noise3(th * 2.1, 5, 1), g.H - .02 - y), y - top, .09), .09);
  const [hy, hw, hh] = g.hatch; if (x > 0) { const q = Math.max(Math.abs(z) - hw, Math.abs(y - hy) - hh), sill = Math.max(Math.abs(z) - hw - .12, Math.abs(y - hy + hh + .05) - .05, rr - R - g.t * .5 - .1, -x); d = smin(d, sill, .05); d = smax(d, -Math.max(q, .9 - x), .05); }
  if (!lvl) d -= .014 * noise3(x * 1.7, y * 1.7, z * 1.7) + .010 * noise3(x * 4.3, y * 4.3, z * 4.3) + .004 * noise3(x * 11, y * 11, z * 11); return d;
}
