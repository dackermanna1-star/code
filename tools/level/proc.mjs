// Procedural fixtures that are instanced through the level. Every mesh is built from sub-meshes keyed by level material ("L:name").
import fs from 'fs';
import { MATS } from './mats.mjs';
const V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => {
    const l = Math.hypot(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
};
export const atlas = JSON.parse(fs.readFileSync(new URL('../../assets/atlas/atlas.json', import.meta.url)));
export const signUV = n => atlas.signs[n];
export const labelUV = t => [(t % 8) / 8 + 0.001, Math.floor(t / 8) / 8 + 0.001, 0.123, 0.123];
export class PM {
  // procedural mesh
  constructor() {
    this.g = {};
  }
  sub(m) {
    return (this.g[m] ||= { p: [], n: [], u: [], i: [] });
  }
  tri(m, a, b, c, na, nb, nc, ua, ub, uc) {
    const g = this.sub(m),
      k = g.p.length / 3;
    const n = na || V.norm(V.cross(V.sub(b, a), V.sub(c, a)));
    g.p.push(...a, ...b, ...c);
    g.n.push(...n, ...(nb || n), ...(nc || n));
    g.u.push(...ua, ...ub, ...uc);
    g.i.push(k, k + 1, k + 2);
  }
  // quad from corner o along u,v; normal = u x v. uv in metres / tile size, or an atlas rect.
  quad(m, o, u, v, rect, uo = [0, 0]) {
    const g = this.sub(m),
      k = g.p.length / 3,
      n = V.norm(V.cross(u, v)),
      s = 1 / (MATS[m]?.s || 1),
      w = Math.hypot(...u) * s,
      h = Math.hypot(...v) * s;
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      g.p.push(o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b);
      g.n.push(...n);
      if (rect) g.u.push(rect[0] + rect[2] * a, rect[1] + rect[3] * (1 - b));
      else g.u.push(uo[0] + a * w, uo[1] + b * h);
    }
    g.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // box centred on x,z with base at y; faces: string of faces to skip
  box(m, x, y, z, sx, sy, sz, skip = '', yaw = 0, pitch = 0) {
    const X = sx / 2,
      Z = sz / 2,
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch);
    const R = v => {
      const y1 = v[1] * cp - v[2] * sp,
        z1 = v[1] * sp + v[2] * cp;
      return [v[0] * c + z1 * s, y1, -v[0] * s + z1 * c];
    };
    const P = v => {
      const r = R(v);
      return [r[0] + x, r[1] + y + (pitch ? 0 : 0), r[2] + z];
    };
    const q = (o, u, v) => this.quad(m, P(o), R(u), R(v), null, [x * 0.37, y * 0.61]);
    if (!skip.includes('f')) q([-X, 0, Z], [sx, 0, 0], [0, sy, 0]);
    if (!skip.includes('k')) q([X, 0, -Z], [-sx, 0, 0], [0, sy, 0]);
    if (!skip.includes('r')) q([X, 0, Z], [0, 0, -sz], [0, sy, 0]);
    if (!skip.includes('l')) q([-X, 0, -Z], [0, 0, sz], [0, sy, 0]);
    if (!skip.includes('t')) q([-X, sy, Z], [sx, 0, 0], [0, 0, -sz]);
    if (!skip.includes('b')) q([-X, 0, -Z], [sx, 0, 0], [0, 0, sz]);
    return this;
  }
  // surface of revolution / swept tube along y: prof [[r,y],...]
  lathe(m, x, z, prof, n = 12, cap = 3) {
    const s = 1 / (MATS[m]?.s || 1);
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, y0] = prof[j],
        [r1, y1] = prof[j + 1],
        dy = y1 - y0,
        dr = r0 - r1,
        l = Math.hypot(dy, dr) || 1,
        ny = dr / l,
        nr = dy / l;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2,
          b = ((i + 1) / n) * Math.PI * 2,
          ca = Math.cos(a),
          sa = Math.sin(a),
          cb = Math.cos(b),
          sb = Math.sin(b);
        const A = [x + ca * r0, y0, z - sa * r0],
          B = [x + cb * r0, y0, z - sb * r0],
          C = [x + cb * r1, y1, z - sb * r1],
          D = [x + ca * r1, y1, z - sa * r1];
        const na = [ca * nr, ny, -sa * nr],
          nb = [cb * nr, ny, -sb * nr];
        const ua = [(i / n) * 6.28 * r0 * s, y0 * s],
          ub = [((i + 1) / n) * 6.28 * r0 * s, y0 * s],
          uc = [((i + 1) / n) * 6.28 * r0 * s, y1 * s],
          ud = [(i / n) * 6.28 * r0 * s, y1 * s];
        if (r0 > 1e-4) this.tri(m, A, B, C, na, nb, nb, ua, ub, uc);
        if (r1 > 1e-4) this.tri(m, A, C, D, na, nb, na, ua, uc, ud);
      }
    }
    const e = prof[prof.length - 1],
      f = prof[0];
    for (let i = 1; i < n - 1; i++) {
      const P = (k, r, y) => [x + Math.cos((k / n) * 6.2832) * r, y, z - Math.sin((k / n) * 6.2832) * r];
      if (cap & 1 && e[0] > 1e-4) this.tri(m, P(0, ...e), P(i, ...e), P(i + 1, ...e), 0, 0, 0, [0, 0], [1, 0], [1, 1]);
      if (cap & 2 && f[0] > 1e-4) this.tri(m, P(0, ...f), P(i + 1, ...f), P(i, ...f), 0, 0, 0, [0, 0], [1, 0], [1, 1]);
    }
    return this;
  }
  cyl(m, x, y, z, r, h, n = 10, cap = 3) {
    return this.lathe(
      m,
      x,
      z,
      [
        [r, y],
        [r, y + h],
      ],
      n,
      cap,
    );
  }
  // round bar between two points
  bar(m, a, b, r, n = 6) {
    const d = V.norm(V.sub(b, a)),
      up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0],
      u = V.norm(V.cross(up, d)),
      v = V.cross(d, u),
      P = (o, t) => o.map((q, k) => q + (u[k] * Math.cos(t) + v[k] * Math.sin(t)) * r),
      N = t => u.map((q, k) => q * Math.cos(t) + v[k] * Math.sin(t));
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * 6.2832,
        t1 = ((i + 1) / n) * 6.2832;
      this.tri(m, P(a, t0), P(a, t1), P(b, t1), N(t0), N(t1), N(t1), [0, 0], [0.1, 0], [0.1, 1]);
      this.tri(m, P(a, t0), P(b, t1), P(b, t0), N(t0), N(t1), N(t0), [0, 0], [0.1, 1], [0, 1]);
    }
    return this;
  }
  // extrude a 2D profile (z,y) across x
  extrude(m, prof, x0, x1, sideM = m) {
    const n = prof.length;
    for (let i = 0; i < n; i++) {
      const [z0, y0] = prof[i],
        [z1, y1] = prof[(i + 1) % n];
      this.quad(m, [x1, y0, z0], [x0 - x1, 0, 0], [0, y1 - y0, z1 - z0]);
    }
    const c = prof.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]);
    for (let i = 0; i < n; i++) {
      const p = prof[i],
        q = prof[(i + 1) % n];
      this.tri(sideM, [x0, c[1], c[0]], [x0, p[1], p[0]], [x0, q[1], q[0]], 0, 0, 0, c, p, q);
      this.tri(sideM, [x1, c[1], c[0]], [x1, q[1], q[0]], [x1, p[1], p[0]], 0, 0, 0, c, q, p);
    }
    return this;
  }
  bounds() {
    const a = [1e9, 1e9, 1e9],
      b = [-1e9, -1e9, -1e9];
    for (const g of Object.values(this.g))
      for (let i = 0; i < g.p.length; i++) {
        a[i % 3] = Math.min(a[i % 3], g.p[i]);
        b[i % 3] = Math.max(b[i % 3], g.p[i]);
      }
    return [...a, ...b].map(x => +x.toFixed(3));
  }
}
const P = {};
const def = (n, f) => {
  const m = new PM();
  f(m);
  P[n] = m;
};
const lv = [0.12, 0.52, 0.9, 1.28];
export const SHELF_Y = lv.map(y => y + 0.035);
def('gondola', m => {
  m.box('white_metal', 0, 0.1, 0, 1.2, 1.55, 0.035, 'b');
  m.box('steel_dark', 0, 0, 0, 1.2, 0.1, 0.86, 'b');
  for (const [i, y] of lv.entries())
    for (const s of [1, -1]) {
      const d = i ? 0.34 : 0.42;
      m.box('white_metal', 0, y, s * (d / 2 + 0.017), 1.2, 0.03, d, '');
      m.box('plastic_yellow', 0, y - 0.012, s * (d + 0.02), 1.2, 0.045, 0.008, 'kb');
    }
  for (const x of [-0.59, 0.59]) m.box('steel_dark', x, 0, 0, 0.035, 1.7, 0.06, 'b');
});
def('wallshelf', m => {
  m.box('white_metal', 0, 0.1, -0.02, 1.2, 1.95, 0.03, 'b');
  m.box('steel_dark', 0, 0, 0.2, 1.2, 0.1, 0.42, 'b');
  for (const [i, y] of [...lv, 1.66].entries()) {
    const d = i ? 0.34 : 0.42;
    m.box('white_metal', 0, y, d / 2, 1.2, 0.03, d, '');
    m.box('plastic_yellow', 0, y - 0.012, d + 0.003, 1.2, 0.045, 0.008, 'kb');
  }
});
def('bookshelf', m => {
  m.box('kwood', 0, 0, 0, 1.2, 2.2, 0.03, 'b');
  for (const s of [1, -1]) {
    for (let i = 0; i < 5; i++) m.box('kwood', 0, 0.08 + i * 0.42, s * 0.15, 1.16, 0.03, 0.28, '');
  }
  for (const x of [-0.59, 0.59]) m.box('kwood', x, 0, 0, 0.035, 2.2, 0.6, 'b');
  m.box('rose', 0, 2.2, 0, 1.24, 0.06, 0.64, '');
});
export const BOOK_Y = [0, 1, 2, 3, 4].map(i => 0.11 + i * 0.42);
def('rail', m => {
  for (const x of [-0.72, 0.72]) {
    m.bar('chrome', [x, 0.02, 0], [x, 1.45, 0], 0.016);
    m.box('steel_dark', x, 0, 0, 0.05, 0.03, 0.5);
  }
  m.bar('chrome', [-0.78, 1.45, 0], [0.78, 1.45, 0], 0.016);
  m.bar('chrome', [-0.72, 0.25, 0], [0.72, 0.25, 0], 0.01);
});
def('dtable', m => {
  m.box('kwood', 0, 0.74, 0, 1.6, 0.05, 0.9);
  for (const x of [-0.72, 0.72]) for (const z of [-0.38, 0.38]) m.box('steel_dark', x, 0, z, 0.045, 0.74, 0.045, 'tb');
  m.box('kwood', 0, 0.22, 0, 1.45, 0.03, 0.8);
});
def('counter', m => {
  m.box('panel', 0, 0, 0, 2, 0.95, 0.6, 'tb');
  m.box('laminate_dark', 0, 0.95, 0.02, 2.08, 0.045, 0.74);
  m.box('steel_dark', 0, 0, 0.29, 2, 0.09, 0.04, 'kb');
});
def('counter_w', m => {
  m.box('laminate', 0, 0, 0, 2, 1.0, 0.55, 'tb');
  m.box('laminate_teal', 0, 0.34, 0.278, 2, 0.22, 0.012, 'k');
  m.box('laminate', 0, 1.0, 0.02, 2.04, 0.04, 0.68);
});
def('counter_m', m => {
  m.box('steel', 0, 0, 0, 2, 0.9, 0.7, 'tb');
  m.box('steel', 0, 0.9, 0, 2.04, 0.04, 0.78);
});
def('checkout', m => {
  m.box('laminate_red', 0, 0, 0, 0.8, 0.86, 2.6, 'tb');
  m.box('laminate', 0, 0.86, 0, 0.86, 0.04, 2.66);
  m.box('rubber', 0, 0.9, 0.5, 0.5, 0.012, 1.5, 'b');
  m.box('steel', 0, 0.9, -0.55, 0.52, 0.01, 0.5, 'b');
  m.box('steel_dark', -0.36, 0.9, -1.05, 0.1, 0.75, 0.1, 'b');
});
def('glasscase', m => {
  m.box('laminate_dark', 0, 0, 0, 1.6, 0.42, 0.55, 'b');
  for (const x of [-0.785, 0.785]) for (const z of [-0.26, 0.26]) m.box('alu', x, 0.42, z, 0.025, 0.56, 0.025, 'tb');
  m.box('alu', 0, 0.97, 0.262, 1.6, 0.025, 0.025);
  m.box('alu', 0, 0.97, -0.262, 1.6, 0.025, 0.025);
  m.box('laminate_dark', 0, 0.69, 0, 1.55, 0.012, 0.48);
});
def('glasscase_g', m => {
  m.quad('glass_dark', [-0.78, 0.42, 0.268], [1.56, 0, 0], [0, 0.55, 0]);
  m.quad('glass_dark', [-0.78, 0.985, 0.268], [1.56, 0, 0], [0, 0, -0.536]);
});
def('bench', m => {
  for (let i = 0; i < 5; i++) m.box('kwood', 0, 0.42, -0.19 + i * 0.095, 1.8, 0.035, 0.08);
  for (let i = 0; i < 3; i++) m.box('kwood', 0, 0.56 + i * 0.11, -0.26 - i * 0.02, 1.8, 0.085, 0.03);
  for (const x of [-0.7, 0.7]) {
    m.box('steel_dark', x, 0, 0, 0.06, 0.42, 0.42, 'b');
    m.box('steel_dark', x, 0.42, -0.25, 0.05, 0.45, 0.035);
  }
});
def('booth', m => {
  m.box('laminate_dark', 0, 0, 0, 1.5, 0.36, 0.5, 'b');
  m.box('leather', 0, 0.36, 0.02, 1.5, 0.11, 0.54);
  m.box('leather', 0, 0.47, -0.22, 1.5, 0.55, 0.12);
  m.box('kwood', 0, 1.02, -0.22, 1.54, 0.05, 0.16);
});
def('arcade', m => {
  const b = [
    [-0.38, 0],
    [0.36, 0],
    [0.36, 0.82],
    [0.5, 0.92],
    [0.5, 0.98],
    [0.2, 1.06],
    [0.08, 1.52],
    [0.3, 1.6],
    [0.3, 1.84],
    [-0.38, 1.84],
  ];
  m.extrude('laminate_dark', b.reverse(), -0.33, 0.33, 'plastic_black');
  m.quad('crt', [-0.27, 1.07, 0.215], [0.54, 0, 0], [0, 0.43, -0.112], signUV('arcade'));
  m.quad('sign', [-0.31, 1.61, 0.305], [0.62, 0, 0], [0, 0.21, 0], [0.5859, 0.8, 0.125, 0.045]);
  m.quad('sign', [-0.334, 0.3, -0.34], [0, 0, 0.62], [0, 0.92, 0], signUV('arcade'));
  m.quad('sign', [0.334, 0.3, 0.28], [0, 0, -0.62], [0, 0.92, 0], signUV('arcade'));
  for (let i = 0; i < 5; i++) m.cyl(['plastic_red', 'plastic_yellow', 'plastic_white'][i % 3], -0.16 + i * 0.08, 0.985, 0.38, 0.014, 0.02, 8, 1);
  m.cyl('plastic_black', -0.22, 0.985, 0.39, 0.008, 0.07, 6, 1);
  m.lathe(
    'plastic_red',
    -0.22,
    0.39,
    [
      [0, 1.05],
      [0.02, 1.065],
      [0, 1.085],
    ],
    8,
    0,
  );
  m.box('steel_dark', 0, 0.32, 0.362, 0.26, 0.34, 0.012, 'k');
});
def('vending', m => {
  m.box('plastic_black', 0, 0, 0, 0.98, 1.88, 0.82, 'b');
  m.quad('signw', [-0.48, 0.12, 0.412], [0.96, 0, 0], [0, 1.74, 0], signUV('vend'));
  m.box('steel_dark', 0.36, 0.95, 0.415, 0.16, 0.32, 0.02, 'k');
  m.box('rubber', -0.1, 0.18, 0.415, 0.6, 0.16, 0.02, 'k');
});
def('kiosk', m => {
  m.box('steel_dark', 0, 0, 0, 1.0, 0.22, 0.34, 'b');
  m.box('alu', 0, 0.22, 0, 0.96, 2.0, 0.2, '');
  m.quad('signw', [-0.42, 0.62, 0.102], [0.84, 0, 0], [0, 1.5, 0], signUV('directory'));
  m.quad('signw', [0.42, 0.62, -0.102], [-0.84, 0, 0], [0, 1.5, 0], signUV('directory'));
  m.box('laminate_dark', 0, 2.22, 0, 1.06, 0.16, 0.28);
});
def('cot', m => {
  m.box('fabric_green', 0, 0.42, 0, 0.72, 0.035, 1.95);
  for (const x of [-0.36, 0.36]) m.bar('alu', [x, 0.44, -1], [x, 0.44, 1], 0.018);
  for (const z of [-0.8, 0, 0.8]) {
    m.bar('alu', [-0.36, 0.42, z], [0.3, 0, z], 0.012);
    m.bar('alu', [0.36, 0.42, z], [-0.3, 0, z], 0.012);
  }
  m.box('fabric_white', 0, 0.455, -0.76, 0.46, 0.09, 0.3);
});
def('shelter_lamp', m => {
  m.box('plastic_black', 0, 0, 0, 0.34, 0.14, 0.1);
  for (const x of [-0.1, 0.1])
    m.lathe(
      'emlamp',
      x,
      0.055,
      [
        [0, 0.03],
        [0.05, 0.05],
        [0.05, 0.1],
        [0, 0.12],
      ],
      10,
      0,
    );
});
def('exitsign', m => {
  m.box('alu', 0, 0, 0, 0.52, 0.26, 0.05);
  m.quad('exit', [-0.24, 0.015, 0.027], [0.48, 0, 0], [0, 0.23, 0], signUV('exit'));
  m.quad('exit', [0.24, 0.015, -0.027], [-0.48, 0, 0], [0, 0.23, 0], signUV('exit'));
});
def('troffer', m => {
  m.quad('troffer', [-0.58, -0.012, -0.28], [1.16, 0, 0], [0, 0, 0.56]);
  m.box('white_metal', 0, -0.02, 0.295, 1.22, 0.03, 0.03, 't');
  m.box('white_metal', 0, -0.02, -0.295, 1.22, 0.03, 0.03, 't');
  m.box('white_metal', 0.595, -0.02, 0, 0.03, 0.03, 0.6, 't');
  m.box('white_metal', -0.595, -0.02, 0, 0.03, 0.03, 0.6, 't');
});
def('downlight', m => {
  m.lathe(
    'alu',
    0,
    0,
    [
      [0.1, -0.02],
      [0.11, 0],
    ],
    12,
    0,
  );
  m.quad('lamp_warm', [-0.06, -0.006, -0.06], [0.12, 0, 0], [0, 0, 0.12]);
});
def('wreath', m => {
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283,
      r = 0.36;
    m.quad(
      'fir',
      [Math.cos(a) * r - 0.17, Math.sin(a) * r - 0.17, 0.03 + 0.02 * (i % 2)],
      [0.34 * Math.cos(a + 1.57) + 0.0, 0.34 * Math.sin(a + 1.57), 0],
      [-0.34 * Math.cos(a), -0.34 * Math.sin(a), 0],
      [0, 0, 1, 1],
    );
    if (i % 3 == 0)
      m.lathe(
        'plastic_red',
        Math.cos(a) * r,
        0.09,
        [
          [0, Math.sin(a) * r - 0.035],
          [0.035, Math.sin(a) * r],
          [0, Math.sin(a) * r + 0.035],
        ],
        8,
        0,
      );
  }
  m.box('fabric_red', 0, -0.52, 0.08, 0.26, 0.16, 0.05);
});
def('firtree', m => {
  let seed = 7;
  const R = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  m.lathe(
    'bark',
    0,
    0,
    [
      [0.11, 0.45],
      [0.02, 6.9],
    ],
    8,
    0,
  );
  m.lathe(
    'plastic_red',
    0,
    0,
    [
      [0.42, 0],
      [0.55, 0.55],
    ],
    14,
    3,
  );
  const H = 7;
  for (let l = 0; l < 26; l++) {
    const t = l / 26,
      y = 0.85 + t * (H - 1.1),
      len = 2.15 * (1 - t) * (0.85 + 0.3 * R()) + 0.22,
      n = Math.max(5, Math.round(15 * (1 - t * 0.75)));
    for (let k = 0; k < n; k++) {
      const a = ((k + R() * 0.6 + l * 0.37) / n) * 6.283,
        c = Math.cos(a),
        s = Math.sin(a),
        dr = -0.22 - 0.18 * R(),
        L = len * (0.8 + 0.35 * R()),
        w = 0.34 + L * 0.24;
      for (const tl of [-0.35, 0.35]) {
        const ux = [-s * w, tl * w, c * w];
        m.quad('fir', [c * 0.05 - ux[0] / 2, y - ux[1] / 2, s * 0.05 - ux[2] / 2], ux, [c * L, dr * L, s * L], [0, 0, 1, 1]);
      }
      if (R() < 0.42 && t < 0.93) {
        const q = L * (0.55 + 0.4 * R()),
          r = 0.045 + 0.035 * R(),
          mm = ['plastic_red', 'gold', 'chrome', 'plastic_red'][Math.floor(R() * 4)],
          yy = y + dr * q - 0.1;
        m.lathe(
          mm,
          c * q,
          s * q,
          [
            [0, yy - r],
            [r * 0.75, yy - r * 0.66],
            [r, yy],
            [r * 0.75, yy + r * 0.66],
            [0, yy + r],
          ],
          8,
          0,
        );
      }
      if (R() < 0.85) {
        const q = L * (0.7 + 0.3 * R());
        m.box('xmas', c * q, y + dr * q + 0.02, s * q, 0.022, 0.03, 0.022, '');
      }
    }
  }
  const st = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.283 + Math.PI / 2,
      r = i % 2 ? 0.09 : 0.22;
    st.push([Math.cos(a) * r, 7 + Math.sin(a) * r]);
  }
  for (let i = 0; i < 10; i++) {
    const p = st[i],
      q = st[(i + 1) % 10];
    m.tri('gold', [0, 7, 0.05], [p[0], p[1], 0], [q[0], q[1], 0], 0, 0, 0, [0, 0], [1, 0], [1, 1]);
    m.tri('gold', [0, 7, -0.05], [q[0], q[1], 0], [p[0], p[1], 0], 0, 0, 0, [0, 0], [1, 0], [1, 1]);
  }
});
def('garment', m => {
  // hanging shirt seen edge-on along the rail (x = thickness)
  const w = 0.225,
    t = 0.055;
  const pr = [
    [0.0, -0.04],
    [0.1, -0.06],
    [w, -0.11],
    [w + 0.045, -0.55],
    [w - 0.03, -0.56],
    [w - 0.015, -0.24],
    [w - 0.03, -0.72],
    [0, -0.73],
  ];
  for (const s of [1, -1]) {
    for (let i = 0; i < pr.length - 1; i++) {
      const a = pr[i],
        b = pr[i + 1],
        mid = [0.05, -0.42];
      const f = (p, x) => [x, p[1], s * p[0]];
      const e = p => t * (0.25 + 0.75 * Math.max(0, 1 - p[0] / w));
      if (s > 0) {
        m.tri('fabric', f(mid, t), f(b, e(b)), f(a, e(a)), 0, 0, 0, mid, b, a);
        m.tri('fabric', f(mid, -t), f(a, -e(a)), f(b, -e(b)), 0, 0, 0, mid, a, b);
      } else {
        m.tri('fabric', f(mid, t), f(a, e(a)), f(b, e(b)), 0, 0, 0, mid, a, b);
        m.tri('fabric', f(mid, -t), f(b, -e(b)), f(a, -e(a)), 0, 0, 0, mid, b, a);
      }
    }
  }
  m.bar('chrome', [0, -0.05, 0], [0, 0.02, 0], 0.004, 4);
});
def('folded', m => {
  m.box('fabric', 0, 0, 0, 0.3, 0.045, 0.24, 'b');
});
def('can', m => {
  m.cyl('label', 0, 0, 0, 0.5, 1, 10, 0);
  for (const q of ['label']) {
    const g = m.g[q];
    for (let i = 0; i < g.u.length; i += 2) {
      g.u[i] = 0;
    }
    let k = 0;
    for (let i = 0; i < 10; i++)
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ]) {
        g.u[k++] = (((i + a) / 10) * 2) % 1.0001;
        g.u[k++] = 1 - b;
      }
  }
  m.cyl('alu', 0, 0.985, 0, 0.47, 0.02, 10, 1);
});
def('boxp', m => {
  const q = (o, u, v) => m.quad('label', o, u, v, [0, 0, 1, 1]);
  q([-0.5, 0, 0.5], [1, 0, 0], [0, 1, 0]);
  q([0.5, 0, -0.5], [-1, 0, 0], [0, 1, 0]);
  q([0.5, 0, 0.5], [0, 0, -1], [0, 1, 0]);
  q([-0.5, 0, -0.5], [0, 0, 1], [0, 1, 0]);
  m.quad('label', [-0.5, 1, 0.5], [1, 0, 0], [0, 0, -1], [0.05, 0.02, 0.9, 0.1]);
});
def('bottle', m => {
  m.lathe(
    'label',
    0,
    0,
    [
      [0.46, 0],
      [0.5, 0.05],
      [0.5, 0.62],
      [0.42, 0.72],
      [0.17, 0.86],
      [0.17, 0.93],
    ],
    10,
    0,
  );
  const g = m.g.label;
  for (let i = 0; i < g.p.length / 3; i++) {
    const y = g.p[i * 3 + 1],
      a = Math.atan2(-g.p[i * 3 + 2], g.p[i * 3]);
    g.u[i * 2] = ((a / 6.2832 + 1) * 2) % 1;
    g.u[i * 2 + 1] = y > 0.6 ? 0.97 : 1 - (y / 0.62) * 0.95;
  }
  m.cyl('plastic_white', 0, 0.92, 0, 0.19, 0.08, 8, 1);
});
def('plank', m => {
  m.box('ply', 0, 0, 0, 1.8, 0.18, 0.035);
});
def('cage', m => {
  for (const x of [-0.95, 0.95]) for (const z of [-0.7, 0.7]) m.box('alu', x, 0, z, 0.05, 3.6, 0.05, 'b');
});
def('stall', m => {
  m.box('laminate', 0, 0.15, 0, 0.025, 1.85, 1.5);
  m.box('alu', 0, 0, 0.7, 0.04, 0.15, 0.04);
  m.box('alu', 0, 0, -0.6, 0.04, 0.15, 0.04);
});
def('stalldoor', m => {
  m.box('laminate', 0.31, 0.2, 0, 0.62, 1.75, 0.025);
  m.box('chrome', 0.56, 1.0, 0.02, 0.03, 0.08, 0.02);
});
def('toilet', m => {
  m.lathe(
    'plastic_white',
    0,
    0.12,
    [
      [0.1, 0],
      [0.12, 0.25],
      [0.2, 0.38],
      [0.21, 0.42],
      [0.15, 0.42],
      [0.12, 0.34],
    ],
    14,
    2,
  );
  m.box('plastic_white', 0, 0.4, -0.18, 0.4, 0.34, 0.16);
});
def('sink', m => {
  m.box('laminate', 0, 0.78, 0, 1.0, 0.05, 0.55);
  m.box('plastic_white', 0, 0.7, 0.02, 0.46, 0.1, 0.36);
  m.bar('chrome', [0, 0.83, -0.18], [0, 0.98, -0.18], 0.014);
  m.bar('chrome', [0, 0.98, -0.18], [0, 0.96, -0.04], 0.012);
});
def('mirror', m => {
  m.quad('chrome', [-0.48, 0, 0.01], [0.96, 0, 0], [0, 0.9, 0]);
  m.box('alu', 0, -0.02, 0, 1.0, 0.94, 0.012);
});
def('locker', m => {
  for (let i = 0; i < 3; i++) {
    m.box('bluemetal', -0.32 + i * 0.32, 0, 0, 0.315, 1.85, 0.45, 'b');
    m.box('steel_dark', -0.22 + i * 0.32, 0.95, 0.228, 0.02, 0.12, 0.012, 'k');
    for (let k = 0; k < 4; k++) m.box('steel_dark', -0.32 + i * 0.32, 1.55 + k * 0.04, 0.226, 0.16, 0.012, 0.004, 'k');
  }
});
def('fridge', m => {
  m.box('steel_dark', 0, 0, 0, 1.5, 0.16, 0.8, 'b');
  m.box('laminate_dark', 0, 0.16, -0.36, 1.5, 1.9, 0.06);
  for (const x of [-0.735, 0.735]) m.box('laminate_dark', x, 0.16, 0, 0.03, 1.9, 0.75);
  m.box('laminate_dark', 0, 2.06, 0, 1.5, 0.14, 0.8);
  for (let i = 0; i < 4; i++) m.box('white_metal', 0, 0.3 + i * 0.44, -0.02, 1.44, 0.02, 0.62);
  m.quad('troffer', [-0.7, 2.05, 0.3], [1.4, 0, 0], [0, 0, -0.05]);
});
export const FRIDGE_Y = [0.32, 0.76, 1.2, 1.64];
def('pallet', m => {
  for (let i = 0; i < 6; i++) m.box('ply', -0.5 + i * 0.2, 0.11, 0, 0.14, 0.02, 1.0);
  for (const z of [-0.45, 0, 0.45]) m.box('ply', 0, 0.01, z, 1.14, 0.1, 0.09);
});
def('fusebox', m => {
  m.box('steel', 0, 0, 0, 0.6, 0.85, 0.16);
  m.box('steel_dark', 0, 0.08, 0.082, 0.5, 0.69, 0.01, 'k');
  for (let i = 0; i < 3; i++) m.box('plastic_black', -0.15 + i * 0.15, 0.45, 0.09, 0.07, 0.2, 0.03, 'k');
  for (let i = 0; i < 4; i++) m.box('plastic_white', -0.17 + i * 0.115, 0.18, 0.09, 0.05, 0.1, 0.02, 'k');
});
def('rebar', m => {
  m.box('debris', 0, 0, 0, 0.6, 0.16, 0.4, 'b', 0.3);
  m.box('debris', 0.35, 0, 0.2, 0.3, 0.1, 0.22, 'b', 1.2);
  m.box('debris', -0.3, 0, 0.24, 0.22, 0.08, 0.25, 'b', 0.8);
  m.bar('rust', [-0.2, 0.1, 0], [0.7, 0.32, 0.1], 0.008, 5);
});
def('ceiltile', m => {
  m.box('ceil_a', 0, 0, 0, 0.6, 0.018, 0.6, '');
});
def('fencepost', m => {
  m.cyl('plastic_red', 0, 0, 0, 0.03, 0.8, 8);
  m.lathe(
    'plastic_white',
    0,
    0,
    [
      [0.031, 0.2],
      [0.031, 0.3],
    ],
    8,
    0,
  );
  m.lathe(
    'plastic_white',
    0,
    0,
    [
      [0.031, 0.5],
      [0.031, 0.6],
    ],
    8,
    0,
  );
  m.lathe(
    'gold',
    0,
    0,
    [
      [0, 0.79],
      [0.045, 0.83],
      [0, 0.88],
    ],
    8,
    0,
  );
});
def('radio', m => {
  m.box('plastic_black', 0, 0, 0, 0.42, 0.18, 0.3);
  m.box('steel_dark', 0, 0.02, 0.152, 0.38, 0.14, 0.01, 'k');
  m.quad('crt_on', [-0.16, 0.08, 0.16], [0.14, 0, 0], [0, 0.06, 0], [0.01, 0.83, 0.1, 0.02]);
  for (let i = 0; i < 3; i++) m.box('alu', 0.04 + i * 0.05, 0.08, 0.158, 0.025, 0.025, 0.02, 'k');
  m.bar('steel_dark', [0.18, 0.18, -0.1], [0.22, 0.75, -0.12], 0.004, 5);
});
def('monitor', m => {
  m.box('plastic_black', 0, 0.12, 0, 0.5, 0.32, 0.05);
  m.quad('crt', [-0.23, 0.14, 0.027], [0.46, 0, 0], [0, 0.28, 0], signUV('crt'));
  m.box('plastic_black', 0, 0, 0, 0.22, 0.015, 0.18);
  m.box('plastic_black', 0, 0, -0.03, 0.05, 0.14, 0.03);
});
export const PROC = P;
