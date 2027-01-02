// Furniture and plant. Sparse, plain, slightly wrong in proportion.
import { clamp } from '../core/math.js';

const at = (x, z, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return (dx, dz) => [x + c * dx + s * dz, z - s * dx + c * dz]; };

export function chair(b, x, z, yaw, o = {}) {
  const P = at(x, z, yaw), m = o.mat || 'dull', seat = o.seat || 'paintgrn', y = o.y || 0, h = o.h || .47;
  const r = (dx, dy, dz, hx, hy, hz, mt, e) => { const [px, pz] = P(dx, dz); b.rbox(1, yaw, px, y + dy, pz, hx, hy, hz, mt, Object.assign({ col: 0 }, e)); };
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) r(i * .19, j > 0 ? h * .98 : h / 2, j * .19, .012, j > 0 ? h * .98 : h / 2, .012, m);
  r(0, h, 0, .215, .014, .215, seat); r(0, h + .36, .195, .205, .11, .012, seat);
  r(0, h / 2, 0, .2, h / 2, .2, m, { vis: 0, occ: 0, col: 1 });
}

export function cart(b, x, z, yaw) {
  const P = at(x, z, yaw), r = (dx, dy, dz, hx, hy, hz, mt, e) => { const [px, pz] = P(dx, dz); b.rbox(1, yaw, px, dy, pz, hx, hy, hz, mt, Object.assign({ col: 0 }, e)); };
  r(0, .22, 0, .42, .02, .28, 'dull'); r(0, .82, 0, .42, .02, .28, 'dull');
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { r(i * .4, .5, j * .26, .014, .42, .014, 'steel'); r(i * .36, .05, j * .22, .05, .05, .02, 'black'); }
  r(.12, .95, .02, .18, .11, .14, 'paintgry'); r(-.2, .30, 0, .14, .06, .2, 'black');
  r(0, .45, 0, .42, .45, .28, 'dull', { vis: 0, occ: 0, col: 1 });
}

export function crate(b, x, z, yaw, s = .5, mat = 'paintgrn') {
  b.rbox(1, yaw, x, s * .5, z, s * .75, s * .5, s * .5, mat); b.rbox(1, yaw, x, s * .97, z, s * .76, .02, s * .51, 'dull', { col: 0, occ: 0 });
}

export function bucket(b, x, z) { b.pipe([x, 0, z], [x, .3, z], .14, 'paintgry', { seg: 12, caps: 1, occ: 0 }); }

export function ladder(b, side, a, y0, y1) {
  for (const d of [-.22, .22]) b.pipe(b.at(side, a + d, y0, b.T[side] + .12), b.at(side, a + d, y1, b.T[side] + .12), .018, 'steel', { seg: 6 });
  for (let y = y0 + .3; y < y1; y += .3) b.pipe(b.at(side, a - .22, y, b.T[side] + .12), b.at(side, a + .22, y, b.T[side] + .12), .012, 'steel', { seg: 5 });
}

// A run of pipe along a wall with flanges and brackets
export function run(b, p, q, r, mat, o = {}) {
  b.pipe(p, q, r, mat, o);
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d), w = d.map(v => v / L), n = Math.floor(L / (o.every || 3.6));
  b.det(() => { for (let i = 0; i <= n; i++) { const t = clamp((i + .5) * L / (n + 1), .1, L - .1), c = p.map((v, k) => v + w[k] * t); b.pipe(c.map((v, k) => v - w[k] * .03), c.map((v, k) => v + w[k] * .03), r * 1.35, 'dull', { seg: o.seg || 10, caps: 1, occ: 0 }); } });
}

export function duct(b, x0, y0, z0, x1, y1, z1, axis = 2) {
  b.box(x0, y0, z0, x1, y1, z1, 'steel', { col: y0 < 2.2 ? 1 : 0 });
  const L = axis === 2 ? z1 - z0 : x1 - x0, n = Math.max(1, Math.round(Math.abs(L) / 1.2)), e = .03;
  b.det(() => { for (let i = 0; i <= n; i++) { const t = i / n; if (axis === 2) { const z = z0 + L * t; b.box(x0 - e, y0 - e, z - .015, x1 + e, y1 + e, z + .015, 'dull', { col: 0, occ: 0 }); } else { const x = x0 + L * t; b.box(x - .015, y0 - e, z0 - e, x + .015, y1 + e, z1 + e, 'dull', { col: 0, occ: 0 }); } } });
}

// louvred grille on a wall; breathes
export function vent(b, side, a, y, w = .9, h = .6) {
  const t = b.T[side]; if (!b.free(side, a - w / 2, a + w / 2, y, y + h)) return;
  b.bx(side, a - w / 2, a + w / 2, y, y + h, t, t + .01, 'black', { col: 0, occ: 0 });
  b.det(() => { const n = Math.round(h / .06); for (let i = 0; i < n; i++) b.bx(side, a - w / 2, a + w / 2, y + i * h / n + .01, y + i * h / n + .03, t + .01, t + .035, 'dull', { col: 0, occ: 0 }); });
  const f = .03; b.bx(side, a - w / 2 - f, a + w / 2 + f, y - f, y, t, t + .045, 'dull', { col: 0, occ: 0 }); b.bx(side, a - w / 2 - f, a + w / 2 + f, y + h, y + h + f, t, t + .045, 'dull', { col: 0, occ: 0 });
  b.bx(side, a - w / 2 - f, a - w / 2, y, y + h, t, t + .045, 'dull', { col: 0, occ: 0 }); b.bx(side, a + w / 2, a + w / 2 + f, y, y + h, t, t + .045, 'dull', { col: 0, occ: 0 });
  b.sound('vent', b.at(side, a, y, t + .1), .5);
}

export function cabinets(b, side, a0, n, o = {}) {
  const t = b.T[side], w = o.w || .8, h = o.h || 2.1, d = o.d || .6, m = o.mat || 'paintgrn';
  b.bx(side, a0, a0 + n * w, 0, .08, t, t + d - .04, 'black');
  for (let i = 0; i < n; i++) {
    const a = a0 + i * w; b.bx(side, a + .004, a + w - .004, .08, h, t, t + d, m);
    b.det(() => {
      b.bx(side, a + w - .12, a + w - .09, 1.0, 1.25, t + d, t + d + .03, 'steel', { col: 0, occ: 0 });
      b.bx(side, a + .12, a + .42, 1.55, 1.75, t + d, t + d + .012, 'black', { col: 0, occ: 0 });
      for (let k = 0; k < 4; k++) b.bx(side, a + .1, a + w - .1, .25 + k * .05, .27 + k * .05, t + d, t + d + .008, 'black', { col: 0, occ: 0 });
    });
  }
}

// heavy isolator: throws power to the sector
export function lever(b, side, a, y, id) {
  const t = b.T[side];
  b.bx(side, a - .3, a + .3, y - .45, y + .55, t, t + .12, 'paintgry'); b.bx(side, a - .035, a + .035, y - .25, y + .32, t + .12, t + .128, 'black', { col: 0, occ: 0 });
  const piv = b.at(side, a, y, t + .13);
  b.part('lever', () => { b.bx(side, a - .02, a + .02, y, y + .34, t + .13, t + .17, 'steel', { col: 0, occ: 0 }); b.bx(side, a - .1, a + .1, y + .30, y + .345, t + .12, t + .18, 'paintyel', { col: 0, occ: 0 }); }, { type: 'lever', pivot: piv, side });
  const p = b.at(side, a - .3, y - .45, t), q = b.at(side, a + .3, y + .55, t + .35);
  b.inter.push({ type: 'lever', a: p.map((v, i) => Math.min(v, q[i])), b: p.map((v, i) => Math.max(v, q[i])), p: piv });
}

// wall switch for the room's second circuit
export function wallswitch(b, side, a, y = 1.3) {
  const t = b.T[side]; if (!b.free(side, a - .1, a + .1, y - .1, y + .1)) return false;
  b.bx(side, a - .05, a + .05, y - .07, y + .07, t, t + .018, 'steel', { col: 0, occ: 0 }); b.bx(side, a - .016, a + .016, y - .03, y + .03, t + .018, t + .03, 'black', { col: 0, occ: 0 });
  const p = b.at(side, a - .12, y - .14, t), q = b.at(side, a + .12, y + .14, t + .1);
  b.inter.push({ type: 'switch', a: p.map((v, i) => Math.min(v, q[i])), b: p.map((v, i) => Math.max(v, q[i])), p: b.at(side, a, y, t) }); return true;
}

// Extract fan set in a square opening; turns slowly.
export function fan(b, side, a, y, r, t0) {
  const c = b.at(side, a, y, t0), ax = side & 1 ? [1, 0, 0] : [0, 0, 1], name = 'fan' + Object.keys(b.parts).length;
  b.part(name, () => {
    for (let k = 0; k < 5; k++) { const an = k / 5 * Math.PI * 2, u = Math.cos(an), v = Math.sin(an), m = r * .5; if (side & 1) b.rbox(2, an, c[0], c[1] + u * m, c[2] + v * m, .012, r * .46, .13, 'dull', { col: 0, occ: 0 }); else b.rbox(3, an, c[0] + u * m, c[1] + v * m, c[2], r * .46, .13, .012, 'dull', { col: 0, occ: 0 }); }
    b.pipe(c.map((v, i) => v - ax[i] * .08), c.map((v, i) => v + ax[i] * .08), .12, 'black', { caps: 1, occ: 0 });
  }, { type: 'fan', pivot: c, axis: ax, speed: 1.1 + b.rng.f() });
  b.sound('motor', c, .6);
}
