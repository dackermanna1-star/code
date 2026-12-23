// Small things that fly, bounce and stay: brass, shells, chunks of wall, splinters, shards, magazines.
import * as THREE from 'three';
import { surface } from '../render/surface.js';
import { assets } from '../core/assets.js';
import { V } from '../render/pass.js';
import { LAYER } from '../physics/jolt.js';
import { rng, rand, TAU } from '../core/math.js';

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1);
const col = (g, f) => { const P = g.attributes.position, C = new Float32Array(P.count * 4); for (let i = 0; i < P.count; i++) { const c = f(P.getX(i), P.getY(i), P.getZ(i), i); C.set([c[0], c[1], c[2], c[3] ?? 1], i * 4); } g.setAttribute('color', new THREE.BufferAttribute(C, 4)); return g; };
const flat = (g) => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; };
const lathe = (pts, seg = 10) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg);
// irregular convex slab: outline in xy, thickness in z
function slab(R, r, t, n = 6, jag = 0.35) { const s = new THREE.Shape(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R.range(-0.25, 0.25), k = r * (1 - jag * R()); i ? s.lineTo(Math.cos(a) * k, Math.sin(a) * k) : s.moveTo(Math.cos(a) * k, Math.sin(a) * k); } const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2); return g; }
const rock = (R, r) => { const g = new THREE.IcosahedronGeometry(r, 1), P = g.attributes.position, m = new Map(); for (let i = 0; i < P.count; i++) { const k = `${P.getX(i).toFixed(5)},${P.getY(i).toFixed(5)},${P.getZ(i).toFixed(5)}`; let f = m.get(k); if (!f) { f = 0.6 + 0.6 * R(); m.set(k, f); } P.setXYZ(i, P.getX(i) * f, P.getY(i) * f * 0.72, P.getZ(i) * f); } return g; };

// kinds: cap instances, half extents for the collider, mass, feel, colour function
const casing = (r, l, neck = 0) => { const n = neck ? [[r * 0.98, l * 0.70], [r * 0.62, l * 0.80], [r * 0.62, l], [r * 0.52, l], [r * 0.52, l * 0.82]] : [[r, l], [r * 0.86, l], [r * 0.86, l * 0.2]]; return lathe([[0, 0], [r, 0], [r, l * 0.05], [r * 0.82, l * 0.07], [r * 0.82, l * 0.11], [r, l * 0.13], ...n], 10).translate(0, -l / 2, 0); };
const brass = (x, y, z) => (Math.hypot(x, z) < 0.003 && y > 0 ? [0.05, 0.04, 0.03, 0.4] : [0.78, 0.52, 0.20, 1]);
const KINDS = {
  brass9: { cap: 48, geo: () => col(casing(0.0052, 0.0195), brass), h: [0.0052, 0.0098, 0.0052], cyl: 1, m: 0.02, feel: 'shell', look: 'brass', snd: 'brass' },
  brass5: { cap: 56, geo: () => col(casing(0.0054, 0.042, 1), brass), h: [0.0054, 0.021, 0.0054], cyl: 1, m: 0.03, feel: 'shell', look: 'brass', snd: 'brass' },
  brass7: { cap: 16, geo: () => col(casing(0.0068, 0.060, 1), brass), h: [0.0068, 0.030, 0.0068], cyl: 1, m: 0.05, feel: 'shell', look: 'brass', snd: 'brassbig' },
  shell12: { cap: 28, geo: () => col(lathe([[0, 0], [0.0118, 0], [0.0118, 0.0018], [0.0106, 0.0024], [0.0106, 0.012], [0.0102, 0.0125], [0.0102, 0.058], [0.0092, 0.0585], [0.0092, 0.02]], 12).translate(0, -0.029, 0), (x, y) => (y < -0.0165 ? [0.74, 0.50, 0.20, 1] : [0.42, 0.025, 0.02, 0])), h: [0.0112, 0.029, 0.0112], cyl: 1, m: 0.05, feel: 'plastic', look: 'brass', snd: 'shell' },
};
const chunk = (n, cap, seed, mk, h, m, feel, look, snd, max = 0) => { KINDS[n] = { cap, geo: () => mk(rng(seed)), h, m, feel, look, snd, max }; };
for (let i = 0; i < 4; i++) { const r = [0.022, 0.036, 0.055, 0.085][i]; chunk('gyp' + i, [40, 40, 34, 26][i], 11 + i, (R) => col(flat(slab(R, r, 0.013, 6 + (i > 1 ? 2 : 0), 0.4)), (x, y, z) => (z > 0.0055 ? [1, 1, 1, 0] : z < -0.0055 ? [0.62, 0.54, 0.43, 1] : [0.86, 0.84, 0.80, 1])), [r * 0.72, r * 0.72, 0.0065], r * r * 10, 'card', 'gyp', 'gypsum'); }
for (let i = 0; i < 2; i++) { const l = [0.035, 0.075][i]; chunk('wood' + i, 40, 31 + i, (R) => { const g = new THREE.BoxGeometry(0.007 + i * 0.006, l * 2, 0.004 + i * 0.004, 1, 2, 1), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const e = Math.abs(P.getY(k)) > l * 0.9 ? 0.15 + R() * 0.5 : 1; P.setX(k, P.getX(k) * e + (R() - 0.5) * 0.003); P.setZ(k, P.getZ(k) * e); } return col(flat(g), () => [0.62, 0.42, 0.24, 1]); }, [0.006 + i * 0.004, l * 0.9, 0.004 + i * 0.002], 0.03 + i * 0.08, 'wood', 'wood', 'splinter'); }
for (let i = 0; i < 3; i++) { const r = [0.012, 0.026, 0.05][i]; chunk('glass' + i, 40, 51 + i, (R) => col(flat(slab(R, r, 0.004, 4, 0.6)), () => [0.62, 0.74, 0.70, 0]), [r * 0.6, r * 0.6, 0.003], r * 1.2, 'glass', 'glass', 'glass'); }
for (let i = 0; i < 2; i++) { const r = [0.014, 0.034][i]; chunk('conc' + i, 40, 71 + i, (R) => col(flat(rock(R, r)), () => [0.62, 0.60, 0.57, 1]), [r * 0.8, r * 0.6, r * 0.8], r * r * r * 9000, 'concrete', 'gyp', 'stone'); }
chunk('plas0', 40, 91, (R) => col(flat(slab(R, 0.022, 0.003, 4, 0.6)), () => [0.05, 0.05, 0.055, 0]), [0.014, 0.014, 0.002], 0.02, 'plastic', 'plas', 'plastic');
chunk('met0', 30, 95, (R) => { const g = slab(R, 0.026, 0.0015, 5, 0.5); return col(flat(g), () => [0.42, 0.41, 0.40, 1]); }, [0.016, 0.016, 0.0015], 0.06, 'metal', 'metal', 'metalbit');
chunk('tile0', 16, 97, (R) => col(flat(slab(R, 0.30, 0.017, 7, 0.3)), (x, y, z) => (z < -0.008 ? [0.80, 0.78, 0.72, 1] : [0.70, 0.66, 0.58, 1])), [0.2, 0.2, 0.0085], 0.9, 'card', 'gyp', 'tile');
chunk('tile1', 30, 98, (R) => col(flat(slab(R, 0.12, 0.016, 6, 0.4)), (x, y, z) => (z < -0.0075 ? [0.80, 0.78, 0.72, 1] : [0.70, 0.66, 0.58, 1])), [0.08, 0.08, 0.008], 0.2, 'card', 'gyp', 'tile');
chunk('mag', 10, 99, () => { const g = new THREE.BoxGeometry(0.023, 0.17, 0.058, 1, 4, 1), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const y = P.getY(k); P.setZ(k, P.getZ(k) + (y / 0.17) * (y / 0.17) * 0.07); } return col(flat(g), () => [0.05, 0.05, 0.052, 0]); }, [0.0115, 0.085, 0.03], 0.25, 'plastic', 'plas', 'mag');
chunk('mag9', 8, 99, () => col(flat(new THREE.BoxGeometry(0.021, 0.125, 0.034)), () => [0.05, 0.05, 0.052, 1]), [0.0105, 0.062, 0.017], 0.14, 'metal', 'plas', 'mag');
chunk('frag', 6, 100, () => { const b = lathe([[0, -0.034], [0.012, -0.033], [0.023, -0.026], [0.031, -0.012], [0.0325, 0.004], [0.028, 0.019], [0.018, 0.029], [0.0115, 0.032], [0.0115, 0.043], [0.008, 0.045], [0, 0.045]], 20); const l = new THREE.BoxGeometry(0.008, 0.052, 0.003).translate(0.026, 0.012, 0); l.rotateZ(0.12); const l2 = new THREE.BoxGeometry(0.022, 0.004, 0.008).translate(0.011, 0.043, 0); const out = [b, l, l2].map((g) => { const n = g.index ? g.toNonIndexed() : g; return n; }); const N = out.reduce((s, g) => s + g.attributes.position.count, 0), P = new Float32Array(N * 3), Q = new Float32Array(N * 3), U = new Float32Array(N * 2); let o = 0; for (const g of out) { P.set(g.attributes.position.array, o * 3); Q.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); return col(g, (x, y) => (y > 0.031 || x > 0.0245 && y > -0.02 ? [0.30, 0.29, 0.27, 1] : [0.075, 0.085, 0.045, 0])); }, [0.03, 0.036, 0.03], 0.4, 'metal', 'frag', 'frag');

const LOOKS = {
  brass: { tex: 'steel', rough: [0.4, 0.14], tint: [1.5, 1.5, 1.5], flat: 0.25 }, gyp: { tex: 'gypsum', rough: [0.1, 0.88], tint: [1.25, 1.25, 1.25], flat: 0.5 }, wood: { tex: 'planks', rough: [0.3, 0.6], tint: [3.4, 3.7, 3.8], flat: 0.4 }, glass: { tex: null, rough: [0, 0.07], tint: [0.4, 0.45, 0.42], flat: 0 }, plas: { tex: 'paint_metal', rough: [0.5, 0.3], tint: [2, 2, 2], flat: 0.2 }, metal: { tex: 'steel', rough: [0.5, 0.2], tint: [1.4, 1.4, 1.4], flat: 0.3 }, frag: { tex: 'paint_metal', rough: [0.4, 0.36], tint: [2, 2, 2], flat: 0.35 },
};
const TOTAL = 210;

export class Debris {
  constructor(G) { this.g = G; this.pools = {}; this.all = new Set(); this.mats = {}; this.dirty = new Set(); }
  mat(look) {
    if (this.mats[look]) return this.mats[look]; const L = LOOKS[look], wall = look === 'gyp'; const m = surface({ name: 'debris-' + look, defines: { INST_PREV: 1, VCOLOR: 1 }, rough: L.rough, tint: L.tint, flat: L.flat, avg: [0.45, 0.45, 0.45], bump: 0.6, uniforms: { uWallTint: V(new THREE.Vector3(0.6, 0.55, 0.35)) }, code: { fdecl: 'uniform vec3 uWallTint;', fuv: 'uv = (abs(vL.x) + abs(vL.y) > abs(vL.z) ? vL.xy : vL.xz) * 6.0 + vL.zz * 5.0;', fsurf: wall ? 'if (vCol.a < 0.5) alb = uWallTint * (0.8 + 0.4 * a.r); else alb = vCol.rgb * mix(0.75, 1.1, a.r);' : 'alb *= vCol.rgb; metal = vCol.a;' } });
    if (L.tex) assets.material(L.tex).then(({ a, n }) => { m.uniforms.uMap.value = a; m.uniforms.uNra.value = n; }); return (this.mats[look] = m);
  }
  pool(k) {
    let p = this.pools[k]; if (p) return p; const d = KINDS[k], g = d.geo(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.setAttribute('iPrev', new THREE.InstancedBufferAttribute(new Float32Array(d.cap * 16), 16)); const m = new THREE.InstancedMesh(g, this.mat(d.look), d.cap); m.count = 0; m.frustumCulled = false; m.matrixAutoUpdate = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.g.R.scene.add(m); p = { k, d, m, items: new Array(d.cap).fill(null), next: 0 }; this.pools[k] = p; return p;
  }
  warm() { for (const k in KINDS) this.pool(k); }
  shape(k) { const d = KINDS[k], P = this.g.world.phys; return P.shape('debris:' + k, () => (d.cyl ? new P.J.CylinderShape(d.h[1], d.h[0], Math.min(0.002, d.h[0] * 0.3)) : P.boxShape(...d.h))); }
  // o: {v:[x,y,z], w:[x,y,z], q, life, tag}
  add(k, x, y, z, o = {}) {
    const P = this.g.world.phys, p = this.pool(k), i = p.next; p.next = (p.next + 1) % p.d.cap; if (p.items[i]) this.drop(p.items[i]); if (this.all.size > TOTAL) this.drop(this.all.values().next().value); if (o.q) _q.set(...o.q); else _q.setFromEuler(_e.set(rand(0, 6.28), rand(0, 6.28), rand(0, 6.28)));
    const c = { p, i, x, y, z, px: x, py: y, pz: z, qx: _q.x, qy: _q.y, qz: _q.z, qw: _q.w, pqx: _q.x, pqy: _q.y, pqz: _q.z, pqw: _q.w, rest: false, settle: 2, snd: p.d.snd, debris: k, hits: 0, tag: o.tag, surf: p.d.feel }; c.body = P.body(this.shape(k), { layer: LAYER.DEBRIS, mass: Math.max(0.02, p.d.m), feel: p.d.feel, x, y, z, q: [_q.x, _q.y, _q.z, _q.w], obj: c, damp: o.damp ?? 0.15, adamp: 0.35, fast: !!o.fast }); if (!c.body) return null; const v = o.v || [0, 0, 0], w = o.w || [rand(-9, 9), rand(-9, 9), rand(-9, 9)]; P.setVel(c.body, v[0], v[1], v[2], w[0], w[1], w[2]);
    p.items[i] = c; this.all.add(c); p.m.count = Math.max(p.m.count, i + 1); _m.compose(_p.set(x, y, z), _q, _s); p.m.setMatrixAt(i, _m); _m.toArray(p.m.geometry.attributes.iPrev.array, i * 16); p.m.instanceMatrix.needsUpdate = p.m.geometry.attributes.iPrev.needsUpdate = true; return c;
  }
  drop(c) { if (!c || c.p.items[c.i] !== c) return; c.p.items[c.i] = null; this.all.delete(c); this.g.world.phys.remove(c.body); c.gone = true; _m.makeScale(0, 0, 0); c.p.m.setMatrixAt(c.i, _m); c.p.m.instanceMatrix.needsUpdate = true; }
  step() { const P = this.g.world.phys; for (const c of this.all) { if (c.rest) { if (P.awake(c.body)) c.rest = false; else continue; } c.px = c.x; c.py = c.y; c.pz = c.z; c.pqx = c.qx; c.pqy = c.qy; c.pqz = c.qz; c.pqw = c.qw; P.read(c.body, c); if (!P.awake(c.body)) { c.rest = true; c.settle = 2; c.px = c.x; c.py = c.y; c.pz = c.z; } if (c.y < -4) this.drop(c); } }
  frame(a) {
    for (const p of this.dirty) { p.m.geometry.attributes.iPrev.array.set(p.m.instanceMatrix.array); p.m.geometry.attributes.iPrev.needsUpdate = true; } this.dirty.clear();
    for (const c of this.all) { if (c.rest && c.settle-- <= 0) continue; const k = c.rest ? 1 : a; _p.set(c.px + (c.x - c.px) * k, c.py + (c.y - c.py) * k, c.pz + (c.z - c.pz) * k); _q.set(c.pqx, c.pqy, c.pqz, c.pqw).slerp(_q2.set(c.qx, c.qy, c.qz, c.qw), k); _m.compose(_p, _q, _s); c.p.m.setMatrixAt(c.i, _m); this.dirty.add(c.p); } for (const p of this.dirty) p.m.instanceMatrix.needsUpdate = true;
  }
  clear() { for (const c of [...this.all]) this.drop(c); for (const p of Object.values(this.pools)) { p.m.count = 0; p.next = 0; } }
  setWall(rgb) { this.mat('gyp').uniforms.uWallTint.value.set(...rgb); }
}
const _e = new THREE.Euler();
