// Builds assets/level/{geo.bin,level.json,proc.bin,proc.json} and build/scene.bin (input of the light baker).
import fs from 'fs';
import { MATS } from './mats.mjs';
import { PM, PROC } from './proc.mjs';
import { mannequin } from './mann.mjs';
const t0 = Date.now();
const ROOT = new URL('../../', import.meta.url).pathname,
  OUT = ROOT + 'assets/level/',
  BLD = ROOT + 'build/';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(BLD, { recursive: true });
for (const [k, s, p] of [
  ['mann_a', 'z_suit', 'a'],
  ['mann_b', 'z_f5', 'b'],
  ['mann_c', 'z_tee', 'c'],
]) {
  const m = new PM();
  m.g = mannequin(s, p);
  PROC[k] = m;
}
const { L } = await import('./mall.mjs');
L.finish();
for (const g of L.preGround) {
  const r = L.roomAt((g.x0 + g.x1) / 2, g.y + 0.2, (g.z0 + g.z1) / 2);
  L.ground.push({ ...g, room: r.i });
  L.addCol((g.x0 + g.x1) / 2, (g.z0 + g.z1) / 2, (g.x1 - g.x0) / 2, (g.z1 - g.z0) / 2, 0, g.y - 0.2, g.y, 'floor', { slab: 1 });
}
const sc = L.pack();
console.log('lightmap scale', sc, 'used', L.lmUsed?.toFixed(2), 'charts', L.charts.length);
// ── writer
class Bin {
  constructor() {
    this.c = [];
    this.o = 0;
  }
  push(ta) {
    const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength),
      o = this.o;
    this.c.push(b);
    this.o += b.length;
    const p = (4 - (this.o % 4)) % 4;
    if (p) {
      this.c.push(Buffer.alloc(p));
      this.o += p;
    }
    return o;
  }
  save(f) {
    fs.writeFileSync(f, Buffer.concat(this.c));
    return this.o;
  }
}
// ── procedural props
{
  const bin = new Bin(),
    man = {};
  for (const [k, m] of Object.entries(PROC)) {
    const s = [];
    for (const [mat, g] of Object.entries(m.g)) {
      const nv = g.p.length / 3;
      let u0 = [1e9, 1e9],
        u1 = [-1e9, -1e9];
      for (let i = 0; i < g.u.length; i++) {
        u0[i % 2] = Math.min(u0[i % 2], g.u[i]);
        u1[i % 2] = Math.max(u1[i % 2], g.u[i]);
      }
      const us = [Math.max(u1[0] - u0[0], 1e-5), Math.max(u1[1] - u0[1], 1e-5)];
      const n = new Int8Array(nv * 4),
        u = new Uint16Array(nv * 2);
      for (let i = 0; i < nv; i++) {
        for (let q = 0; q < 3; q++) n[i * 4 + q] = Math.round(g.n[i * 3 + q] * 127);
        for (let q = 0; q < 2; q++) u[i * 2 + q] = Math.round(((g.u[i * 2 + q] - u0[q]) / us[q]) * 65535);
      }
      const i0 = bin.push(new Uint16Array(g.i));
      s.push({
        m: 'L:' + mat,
        nv,
        p: bin.push(new Float32Array(g.p)),
        n: bin.push(n),
        u: bin.push(u),
        i0,
        c0: g.i.length,
        i1: i0,
        c1: g.i.length,
        ub: [...u0, ...us].map(x => +x.toFixed(5)),
      });
    }
    man[k] = { s, b: m.bounds() };
  }
  console.log('proc', Object.keys(man).length, bin.save(OUT + 'proc.bin') / 1e6, 'MB');
  fs.writeFileSync(OUT + 'proc.json', JSON.stringify(man));
}
// ── architecture: one vertex buffer, chunks by room + material (split into 12 m cells)
const bin = new Bin();
const chunks = [];
const VP = [],
  VN = [],
  VU = [],
  VL = [],
  IX = [];

for (const g of Object.values(L.geo)) {
  const cells = new Map();
  for (let t = 0; t < g.i.length; t += 3) {
    const c =
      Math.floor((g.p[g.i[t] * 3] + g.p[g.i[t + 1] * 3] + g.p[g.i[t + 2] * 3]) / 3 / 14) +
      '_' +
      Math.floor((g.p[g.i[t] * 3 + 2] + g.p[g.i[t + 1] * 3 + 2] + g.p[g.i[t + 2] * 3 + 2]) / 3 / 14);
    (cells.get(c) || cells.set(c, []).get(c)).push(g.i[t], g.i[t + 1], g.i[t + 2]);
  }
  for (const tri of cells.values()) {
    const map = new Map(),
      i0 = IX.length,
      mn = [1e9, 1e9, 1e9],
      mx = [-1e9, -1e9, -1e9];
    for (const i of tri) {
      if (!map.has(i)) {
        map.set(i, VP.length / 3);
        for (let q = 0; q < 3; q++) {
          const v = g.p[i * 3 + q];
          VP.push(v);
          mn[q] = Math.min(mn[q], v);
          mx[q] = Math.max(mx[q], v);
          VN.push(Math.round(g.n[i * 3 + q] * 127));
        }
        VN.push(g.room);
        VU.push(g.u[i * 2], g.u[i * 2 + 1]);
        const [ch, a, b] = g.l.slice(i * 3, i * 3 + 3);
        if (ch) {
          const [u, v] = L.luv(ch, a, b);
          VL.push(Math.round(u * 65535), Math.round(v * 65535));
        } else VL.push(65535, 65535);
      }
      IX.push(map.get(i));
    }
    chunks.push({ r: g.room, m: g.mat, i: i0, n: IX.length - i0, b: [...mn, ...mx].map(v => +v.toFixed(2)) });
  }
}
const nv = VP.length / 3;
const geo = {
  nv,
  ni: IX.length,
  p: bin.push(new Float32Array(VP)),
  n: bin.push(new Int8Array(VN)),
  u: bin.push(new Float32Array(VU)),
  l: bin.push(new Uint16Array(VL)),
  i: bin.push(new Uint32Array(IX)),
};
// ── products
const shapes = [...new Set(L.prods.map(p => p[0]))];
const PR = new Float32Array(L.prods.length * 8),
  PI2 = new Uint8Array(L.prods.length * 8);
const prodOrder = L.prods
  .map((p, i) => [p, L.roomAt(p[1], p[2] + 0.1, p[3]).i, i])
  .sort(
    (a, b) =>
      shapes.indexOf(a[0][0]) - shapes.indexOf(b[0][0]) ||
      a[1] - b[1] ||
      Math.floor(a[0][1] / 7) - Math.floor(b[0][1] / 7) ||
      Math.floor(a[0][3] / 7) - Math.floor(b[0][3] / 7),
  );
const clusters = [];
let last = null;
prodOrder.forEach(([p, r], i) => {
  PR.set([p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8]], i * 8);
  PI2.set([Math.min(255, p[9] * 70), Math.min(255, p[10] * 70), Math.min(255, p[11] * 70), r, 0, 0, 0, 0].map(Math.round), i * 8);
  const key = shapes.indexOf(p[0]) + '|' + r + '|' + Math.floor(p[1] / 7) + '|' + Math.floor(p[3] / 7);
  if (key !== last) {
    clusters.push({ s: shapes.indexOf(p[0]), r, a: i, n: 0, b: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] });
    last = key;
  }
  const c = clusters[clusters.length - 1];
  c.n++;
  for (let q = 0; q < 3; q++) {
    c.b[q] = Math.min(c.b[q], +(p[1 + q] - 0.4).toFixed(2));
    c.b[q + 3] = Math.max(c.b[q + 3], +(p[1 + q] + 0.4).toFixed(2));
  }
});
geo.prod = bin.push(PR);
geo.prodc = bin.push(PI2);
geo.np = L.prods.length;
// ── nav graph
const CS = 0.4,
  X0 = -34.4,
  Z0 = -31.2,
  NX = Math.ceil(69 / CS),
  NZ = Math.ceil(60 / CS);
const cells = new Map();
const blockers = L.col.filter(c => !c.slab && !c.soft && !c.glassDoor);
const BG = new Map(),
  bk = (x, z) => Math.floor(x / 2) + ',' + Math.floor(z / 2);
for (const c of blockers) {
  const ex = Math.abs(Math.cos(c.yaw)) * c.hx + Math.abs(Math.sin(c.yaw)) * c.hz + 0.7,
    ez = Math.abs(Math.sin(c.yaw)) * c.hx + Math.abs(Math.cos(c.yaw)) * c.hz + 0.7;
  for (let x = Math.floor((c.x - ex) / 2); x <= Math.floor((c.x + ex) / 2); x++)
    for (let z = Math.floor((c.z - ez) / 2); z <= Math.floor((c.z + ez) / 2); z++) {
      const k = x + ',' + z;
      (BG.get(k) || BG.set(k, []).get(k)).push(c);
    }
}
const blocked = (x, z, y, r) => {
  for (const c of BG.get(bk(x, z)) || []) {
    if (c.y1 <= y + 0.42 || c.y0 >= y + 1.72) continue;
    const dx = x - c.x,
      dz = z - c.z,
      co = Math.cos(c.yaw),
      s = Math.sin(c.yaw),
      lx = dx * co - dz * s,
      lz = dx * s + dz * co;
    const ox = Math.max(0, Math.abs(lx) - c.hx),
      oz = Math.max(0, Math.abs(lz) - c.hz);
    if (ox * ox + oz * oz < r * r) return true;
  }
  return false;
};
const add = (ix, iz, y, room, f) => {
  const k = ix + ',' + iz,
    l = cells.get(k) || cells.set(k, []).get(k);
  if (l.some(n => Math.abs(n.y - y) < 0.3)) return;
  l.push({ ix, iz, y, room, f });
};
for (const r of L.ramps)
  for (let ix = 0; ix < NX; ix++)
    for (let iz = 0; iz < NZ; iz++) {
      const x = X0 + (ix + 0.5) * CS,
        z = Z0 + (iz + 0.5) * CS;
      if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue;
      const t = r.axis === 'x' ? (x - r.x0) / (r.x1 - r.x0) : (z - r.z0) / (r.z1 - r.z0);
      const y = r.ya + (r.yb - r.ya) * t;
      if (!blocked(x, z, y, 0.2)) add(ix, iz, y, L.roomAt(x, y + 0.3, z).i, 1);
    }
for (const g of L.ground)
  for (let ix = 0; ix < NX; ix++) {
    const x = X0 + (ix + 0.5) * CS;
    if (x < g.x0 || x > g.x1) continue;
    for (let iz = 0; iz < NZ; iz++) {
      const z = Z0 + (iz + 0.5) * CS;
      if (z < g.z0 || z > g.z1) continue;
      if (!blocked(x, z, g.y, 0.25)) add(ix, iz, g.y, g.room, blocked(x, z, g.y, 0.5) ? 2 : 0);
    }
  }
let nodes = [...cells.values()].flat();
nodes.forEach((n, i) => (n.i = i));
const nb = n => {
  const o = [];
  for (let dx = -1; dx < 2; dx++)
    for (let dz = -1; dz < 2; dz++) {
      if (!dx && !dz) continue;
      for (const m of cells.get(n.ix + dx + ',' + (n.iz + dz)) || []) if (Math.abs(m.y - n.y) < 0.42) o.push(m);
    }
  return o;
};
const comp = new Int32Array(nodes.length).fill(-1);
const sizes = [];
for (const n of nodes) {
  if (comp[n.i] >= 0) continue;
  const c = sizes.length,
    st = [n];
  comp[n.i] = c;
  let k = 0;
  while (st.length) {
    const m = st.pop();
    k++;
    for (const q of nb(m))
      if (comp[q.i] < 0) {
        comp[q.i] = c;
        st.push(q);
      }
  }
  sizes.push([k, n]);
}
const main = sizes.map((s, i) => [s[0], i]).sort((a, b) => b[0] - a[0]);
console.log(
  'nav nodes',
  nodes.length,
  'components',
  main
    .slice(0, 8)
    .map(([k, i]) => k + '@' + L.rooms[sizes[i][1].room].id)
    .join(' '),
);
const cov = {};
for (const n of nodes) {
  const id = L.rooms[n.room].id;
  cov[id] ||= [0, 0];
  cov[id][comp[n.i] === main[0][1] ? 0 : 1]++;
}
console.log(
  'per room reachable/unreachable',
  Object.entries(cov)
    .map(([k, v]) => k + ':' + v.join('/'))
    .join(' '),
);
const keep = nodes.filter(n => comp[n.i] === main[0][1] || L.rooms[n.room].id === 'DEN');
const NA = new Int16Array(keep.length * 4);
keep.forEach((n, i) => NA.set([n.ix, n.iz, Math.round(n.y * 100), n.room | (n.f << 8)], i * 4));
geo.nav = bin.push(NA);
geo.nn = keep.length;
console.log(
  'geo.bin',
  (bin.save(OUT + 'geo.bin') / 1e6).toFixed(2),
  'MB verts',
  nv,
  'tris',
  IX.length / 3,
  'chunks',
  chunks.length,
  'props',
  L.props.length,
  'products',
  L.prods.length,
  'glass',
  L.glass.length,
  'colliders',
  L.col.length,
  'lights',
  L.lights.length,
  'containers',
  L.containers.length,
);
const f3 = o => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v)));
const cinfo = JSON.parse(fs.readFileSync(ROOT + 'tools/assets/info_p.json'));
const mats = {};
for (const [k, m] of Object.entries(MATS))
  mats[k] = { t: m.t, s: m.s, c: m.c, r: m.r ?? 1, m: m.m, e: m.e, ec: m.ec, cut: m.cut, ssr: m.ssr, step: m.step, wind: m.wind };
// noise: containers on props sit in front of them
fs.writeFileSync(
  OUT + 'level.json',
  JSON.stringify(
    f3({
      cuts: Object.keys(cinfo).filter(k => cinfo[k].cut),
      geo,
      lm: 2048,
      chunks,
      mats,
      shapes,
      clusters,
      rooms: L.rooms.map(r => ({
        id: r.id,
        name: r.name,
        x0: r.x0,
        x1: r.x1,
        y0: r.y0,
        y1: r.y1,
        z0: r.z0,
        z1: r.z1,
        floor: r.floor,
        step: MATS[r.floor]?.step || 'tile',
        verb: r.verb,
        level: r.level,
      })),
      nav: { cs: CS, x0: X0, z0: Z0, nx: NX, nz: NZ },
      props: L.props,
      col: L.col,
      ramps: L.ramps,
      ground: L.ground,
      glass: L.glass,
      doors: L.doors,
      containers: L.containers,
      decals: L.decals,
      notes: L.notes,
      corpses: L.corpses,
      dyn: L.dyn,
      pois: L.pois,
    }),
  ),
);
// ── baker scene: world triangles with lightmap uv + albedo
const T = [];

const tri = (a, b, c, ua, ub, uc, al, room, flag) => T.push([...a, ...b, ...c, ...ua, ...ub, ...uc, ...al, room, flag]);
const V3 = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]];
const lu = i => (VL[i * 2] === 65535 && VL[i * 2 + 1] === 65535 ? [-1, -1] : [VL[i * 2] / 65535, VL[i * 2 + 1] / 65535]);
for (const c of chunks) {
  const m = MATS[c.m],
    al = (m.a || (m.t?.startsWith('@') ? [0.3, 0.3, 0.3] : m.c)).map(v => Math.min(0.85, v));
  for (let t = c.i; t < c.i + c.n; t += 3) {
    const [a, b, d] = [IX[t], IX[t + 1], IX[t + 2]];
    tri(V3(VP, a), V3(VP, b), V3(VP, d), lu(a), lu(b), lu(d), al, c.r, m.cut ? 1 : 0);
  }
}
const pj = JSON.parse(fs.readFileSync(ROOT + 'assets/props/props.json')),
  pb = fs.readFileSync(ROOT + 'assets/props/props.bin'),
  qj = JSON.parse(fs.readFileSync(OUT + 'proc.json')),
  qb = fs.readFileSync(OUT + 'proc.bin'),
  info = JSON.parse(fs.readFileSync(ROOT + 'tools/assets/info_p.json'));
const rq = (q, v) => {
  const [x, y, z, w] = q,
    tx = 2 * (y * v[2] - z * v[1]),
    ty = 2 * (z * v[0] - x * v[2]),
    tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
};
let pt = 0,
  R = 12345;
const rnd = () => (R = (R * 48271) % 2147483647) / 2147483647;
const mesh = (def, buf, xf, room, al0) => {
  for (const s of def.s) {
    const P = new Float32Array(buf.buffer, buf.byteOffset + s.p, s.nv * 3),
      I = new Uint16Array(buf.buffer, buf.byteOffset + s.i1, s.c1);
    let al,
      cut = 0;
    if (s.m.startsWith('L:')) {
      const m = MATS[s.m.slice(2)];
      al = m.a || (m.t?.startsWith('@') ? [0.3, 0.3, 0.3] : m.c);
      cut = m.cut;
    } else {
      al = info[s.m]?.albedo || [0.3, 0.3, 0.3];
      cut = info[s.m]?.cut;
    }
    al = (al0 ? al.map((v, i) => v * al0[i]) : al).map(v => Math.min(0.85, v));
    const W = [];
    for (let i = 0; i < s.nv; i++) W.push(xf([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]));
    for (let t = 0; t < I.length; t += 3) {
      if (cut && rnd() < 0.45) continue;
      tri(W[I[t]], W[I[t + 1]], W[I[t + 2]], [-1, -1], [-1, -1], [-1, -1], al, room, 2);
      pt++;
    }
  }
};
for (const p of L.props) {
  if (p.n === 'glasscase_g') continue;
  const d = pj[p.n] ? [pj[p.n], pb] : [qj[p.n], qb];
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  mesh(
    d[0],
    d[1],
    v => {
      let q = v.map(x => x * p.s);
      q = p.q ? rq(p.q, q) : [q[0] * c + q[2] * s, q[1], -q[0] * s + q[2] * c];
      return [q[0] + p.x, q[1] + p.y, q[2] + p.z];
    },
    p.r,
    p.tint,
  );
}
const LAB = [0.34, 0.3, 0.26];
for (const [p, r] of prodOrder) {
  const [sh, x, y, z, yaw, sx, sy, sz] = p,
    c = Math.cos(yaw),
    s = Math.sin(yaw);

  const box =
    sh === 'garment'
      ? [
          [-0.04, -0.73, -0.23],
          [0.04, -0.06, 0.23],
        ]
      : sh === 'folded'
        ? [
            [-0.15, 0, -0.12],
            [0.15, 0.045, 0.12],
          ]
        : [
            [-0.5, 0, -0.5],
            [0.5, 1, 0.5],
          ];
  const [a, b] = box,
    C = [];
  for (let i = 0; i < 8; i++) {
    const v = [(i & 1 ? b : a)[0] * sx, (i & 2 ? b : a)[1] * sy, (i & 4 ? b : a)[2] * sz];
    C.push([v[0] * c + v[2] * s + x, v[1] + y, -v[0] * s + v[2] * c + z]);
  }
  const al = sh === 'garment' || sh === 'folded' ? [p[9] * 0.25, p[10] * 0.25, p[11] * 0.25].map(v => Math.min(0.7, v)) : LAB;
  for (const [i, j, k, l] of [
    [4, 5, 7, 6],
    [1, 0, 2, 3],
    [5, 1, 3, 7],
    [0, 4, 6, 2],
    [6, 7, 3, 2],
  ]) {
    tri(C[i], C[j], C[k], [-1, -1], [-1, -1], [-1, -1], al, r, 2);
    tri(C[i], C[k], C[l], [-1, -1], [-1, -1], [-1, -1], al, r, 2);
  }
}
const F = new Float32Array(T.length * 20);
T.forEach((t, i) => F.set(t, i * 20));
const hdr = new Int32Array([0x4d4f5444, T.length, L.lights.length, L.rooms.length, 2048]);
const LF = new Float32Array(L.lights.length * 16);
L.lights.forEach((l, i) => LF.set([l.g, ...l.p, ...l.n, ...l.u, ...l.v, ...l.c], i * 16));
const RF = new Float32Array(L.rooms.length * 6);
L.rooms.forEach((r, i) => RF.set([r.x0, r.y0, r.z0, r.x1, r.y1, r.z1], i * 6));
fs.writeFileSync(BLD + 'scene.bin', Buffer.concat([hdr, LF, RF, F].map(a => Buffer.from(a.buffer))));
console.log('scene tris', T.length, 'prop tris', pt, ((Date.now() - t0) / 1000).toFixed(1) + 's');
fs.writeFileSync(
  BLD + 'debug.json',
  JSON.stringify({
    nodes: keep.map(n => [n.ix, n.iz, n.y, n.f]),
    col: L.col.filter(c => !c.slab),
    CS,
    X0,
    Z0,
    NX,
    NZ,
    rooms: L.rooms,
    cont: L.containers,
    pois: L.pois,
    corp: L.corpses,
    notes: L.notes,
  }),
);
