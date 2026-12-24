// Marker ink. A line is a dense run of nib prints laid on the real surface, so it follows curves, turns cleanly and stays sharp from any distance.
import * as THREE from 'three';
import { INK } from './shaders.js';
const V3 = THREE.Vector3;
class Sheet {   // growing instance buffer that lives on one owner (the room, or one moving part)
  constructor(ink, on, cap) { this.n = 0; this.cap = cap; this.total = 0; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); for (const q of [this.a, this.b, this.c]) q.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', this.a); g.setAttribute('iN', this.b); g.setAttribute('iC', this.c); g.instanceCount = 0;
    const m = ink.material(on); this.o = new THREE.Mesh(g, m); this.o.frustumCulled = false; this.o.matrixAutoUpdate = false; this.o.renderOrder = 4; (on ? on.node : ink.w.scene).add(this.o); if (on) this.o.updateMatrixWorld(true); }
  put(p, n, r, tx, ty, tz, tone, wet) { const i = this.n; this.a.array.set([p[0], p[1], p[2], r], i * 4); this.b.array.set([n[0], n[1], n[2], tone], i * 4); this.c.array.set([tx, ty, tz, wet], i * 4); for (const q of [this.a, this.b, this.c]) { q.addUpdateRange(i * 4, 4); q.needsUpdate = true; } this.n = (i + 1) % this.cap; this.total++; this.g.instanceCount = Math.min(this.cap, this.total); }
}
export class Ink {
  constructor(world, solid, snd) { this.w = world; this.s = solid; this.snd = snd; this.sheets = new Map(); this.last = null; this.runs = []; this.nib = .0027; this.t = 0; }
  material(on) { const G = this.w.G; return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: INK.v, fragmentShader: INK.f, uniforms: { uFl: G.uFl, uTime: G.uTime, uExp: G.uExp, uRes: G.uRes, tVol: G.tVol, uVLo: G.uVLo, uVHi: G.uVHi, uVG: G.uVG, tD0: G.tD0, uDark: G.uDark, uLin: this.w.lin }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -6 }); }
  sheet(on) { let s = this.sheets.get(on); if (!s) this.sheets.set(on, s = new Sheet(this, on, on ? 6000 : 60000)); return s; }
  // tone 0 = black ink; anything else is a grey level (ash)
  stamp(h, r, dir, tone = 0, wet = 1) { let p = h.p, n = h.n, d = dir || [1, 0, 0]; if (h.on) { const I = this.s.I.copy(h.on.node.matrixWorld).invert(), a = new V3(...p).applyMatrix4(I), b = new V3(...n).transformDirection(I), c = new V3(...d).transformDirection(I); p = a.toArray(); n = b.toArray(); d = c.toArray(); } this.sheet(h.on).put([p[0] + n[0] * .00022, p[1] + n[1] * .00022, p[2] + n[2] * .00022], n, r, d[0], d[1], d[2], tone, wet); }
  // pen at a surface point; eye = where the hand comes from, so in-between prints are cast from there too
  touch(h, eye, dt) {
    const L = this.last, r0 = this.nib; let sp = 0; if (L && L.on === h.on) {
      const a = L.p, b = h.p, d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); sp = d / Math.max(dt, .004); if (d < .00035) { L.rest += dt; if (L.rest > .10 && L.bleed < 1.42) { L.bleed += dt * .35; this.stamp(h, r0 * L.bleed, L.d); } if (L.rest > .9 && Math.abs(h.n[2]) < .5 && !L.ran) { L.ran = 1; this.runs.push({ h, l: 0, m: .02 + Math.random() * .07, r: r0 * .34, v: .03 }); } return sp; }
      L.rest = 0; L.bleed = 1; const q = [(b[0] - a[0]) / d, (b[1] - a[1]) / d, (b[2] - a[2]) / d]; const w = L.w += ((sp < .15 ? 1.08 : sp > 1.1 ? .84 : 1.08 - .24 * (sp - .15) / .95) - L.w) * .3;
      if (d < .20) { // Catmull-Rom through the last three samples keeps quick loops round
        const P = L.pp || a, st = Math.max(.0006, r0 * .30), n = Math.min(420, Math.ceil(d / st)); for (let i = 1; i <= n; i++) { const t = i / n, u = [0, 1, 2].map(k => { const m0 = (b[k] - P[k]) * .5 * (L.pp ? 1 : 0) + (L.pp ? 0 : b[k] - a[k]), m1 = b[k] - a[k], t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * m1; }); const o = this.o ||= new V3(), v = this.v ||= new V3(); o.set(...u).sub(eye); const len = o.length(); v.copy(o).divideScalar(len); o.copy(eye).addScaledVector(v, Math.max(0, len - .05)); const g = this.s.ray(o, v, .075); if (g && g.on === h.on && Math.abs(g.t - Math.min(len, .05)) < .02) this.stamp(g, r0 * w, q, 0, 1 - Math.min(.75, Math.max(0, sp - .5) * .7)); } }
      L.pp = a; L.p = b; L.d = q; L.h = h; if (Math.random() < .5) this.snd?.squeak?.(b, sp); return sp;
    }
    this.last = { p: h.p, on: h.on, w: 1, rest: 0, bleed: 1, d: [1, 0, 0] }; this.stamp(h, r0); this.snd?.nib?.(h.p); return 0;
  }
  lift() { this.last = null; }
  update(dt) { this.t += dt; this.runs = this.runs.filter(q => { const st = Math.min(.004, q.v * dt); q.l += st; if (q.l > q.m) return false; const n = q.h.n, g = new V3(0, 0, -1); const N = new V3(...n); g.addScaledVector(N, -g.dot(N)).normalize(); g.x += Math.sin(q.l * 310) * .10; const o = new V3(...q.h.p).addScaledVector(g, st).addScaledVector(N, .01), h = this.s.ray(o, N.clone().negate(), .02); if (!h || h.on !== q.h.on) return false; q.h = h; q.v *= Math.exp(-dt * .35); this.stamp(h, q.r * (1 - .35 * q.l / q.m), [g.x, g.y, g.z]); return true; }); }
}
