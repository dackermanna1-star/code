// The peel: reality splits into segments like citrus skin and curls back around a walk-through hole.
import { T, V3, M4, Q4, INK2, GLOW } from './gl.js';
import { proto } from './kit.js';
export const RX = 1.05, RY = 1.4; const NP = 11, NS = 9, NW = 4; const R180 = new M4().makeRotationY(Math.PI);
export const holeGeo = new T.CircleGeometry(1, 48); { const p = holeGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setXY(i, p.getX(i) * RX, p.getY(i) * RY); }
const deep = new T.CylinderGeometry(1, 1, 0.7, 40, 1, false).rotateX(Math.PI / 2).translate(0, 0, -0.35); deep.scale(RX, RY, 1);

class Rind {
  constructor() {
    const nv = NP * (NS + 1) * (NW + 1) * 2, g = this.g = new T.BufferGeometry(); this.p = new Float32Array(nv * 3); this.n = new Float32Array(nv * 3); g.setAttribute('position', new T.BufferAttribute(this.p, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', new T.BufferAttribute(this.n, 3).setUsage(T.DynamicDrawUsage));
    const c = new Uint8Array(nv * 4), m = new Uint8Array(nv * 4), ix = []; let v = 0; const half = nv / 2;
    for (let s = 0; s < 2; s++) for (let i = 0; i < NP; i++) for (let j = 0; j <= NS; j++) for (let w = 0; w <= NW; w++, v++) { const col = s ? [255, 122 - j * 3, 24] : [250, 226 - j * 7, 178 - j * 9]; c.set([...col, 0], v * 4); m.set([20 + i * 7 + s * 90, s ? 16 + 32 * 5 : 9 + 32 * 5, s ? 10 : j === 0 ? 120 : 26 - j * 2, s ? 150 : 0], v * 4); if (j < NS && w < NW) { const a = v, b = v + 1, d = v + NW + 1, e = d + 1; s ? ix.push(a, b, d, b, e, d) : ix.push(a, d, b, b, d, e); } }
    g.setAttribute('aCol', new T.BufferAttribute(c, 4, true)); g.setAttribute('aMat', new T.BufferAttribute(m, 4)); g.setAttribute('aAnim', new T.BufferAttribute(new Float32Array(nv * 4), 4)); g.setIndex(ix); this.half = half;
    this.mesh = new T.Mesh(g, INK2); this.mesh.frustumCulled = false; this.set(0, 0, 0);
  }
  set(open, grow, t) { // grow: disc of skin swelling into place, open: segments curling back
    let v = 0; const { p, half } = this; for (let i = 0; i < NP; i++) { const a0 = (i / NP) * 6.28318, da = 6.28318 / NP, jit = Math.sin(i * 12.9) * 0.5 + 0.5, op = Math.min(1, Math.max(0, open * 1.35 - jit * 0.35)); const e = op * op * (3 - 2 * op); let r = 1, z = 0; const len = 0.62 + jit * 0.34; const wob = Math.sin(t * 2.1 + i * 1.9) * 0.05 * e;
      for (let j = 0; j <= NS; j++) { const s = j / NS; if (j) { const th = e * (1.75 + s * (3.1 + jit)) + wob * s * 3; const ds = ((1 - e) + e * len) / NS; r += -Math.cos(th) * ds; z += Math.sin(th) * ds * 1.15; } const ww = (1 - s) ** 0.8 * (1 - e) + e * Math.sqrt(Math.max(0, 1 - s * s * 0.97)) * (1 - s * 0.35); for (let w = 0; w <= NW; w++, v++) { const u = w / NW - 0.5, a = a0 + da * 0.5 + u * da * (0.985 - 0.05 * e) * (j === 0 ? 1 : ww + (1 - e) * s); const bul = (1 - 4 * u * u) * 0.05 * e; const R = Math.max(0, r) * grow, zz = (z + bul + (1 - e) * 0.10 * (1 - r * r) * grow) * grow; const x = Math.cos(a) * R * RX, y = Math.sin(a) * R * RY; p[v * 3] = x; p[v * 3 + 1] = y; p[v * 3 + 2] = zz; } } }
    // skin side sits a hair behind the pith side
    p.copyWithin(half * 3, 0, half * 3); this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals(); const n = this.g.attributes.normal.array; for (let i = half; i < half * 2; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] += n[i * 3 + k] * 0.022;
  }
}
const ringGeo = proto((k) => { const pts = []; for (let i = 0; i < 64; i++) { const a = (i / 64) * 6.28318; pts.push([Math.cos(a) * RX, Math.sin(a) * RY, 0]); } k.tube(pts, 0.03, 0xffb04a, { closed: true, sg: 96, em: 0.75 }); });
const auraGeo = proto((k) => { k.sph(0, 0, 0.05, 1.5, 0xff8a3c, { em: 0.12, pat: 1, sz: 0.25, sy: 1.25 }); });
const backGeo = proto((k) => { k.sph(0, 0, -0.1, 1, 0xff7a18, { sx: RX * 1.0, sy: RY * 1.0, sz: 0.05, pat: 'polka', ps: 4, gl: 0.4 }); });

export class End { // one side of a portal pair
  constructor(dim, m) { this.dim = dim; this.m = m.clone(); this.inv = m.clone().invert(); this.grp = new T.Group(); this.grp.matrixAutoUpdate = false; this.grp.matrix.copy(m); this.rind = new Rind(); this.ring = new T.Mesh(ringGeo, INK2); this.aura = new T.Mesh(auraGeo, GLOW); this.aura.renderOrder = 7; this.back = new T.Mesh(backGeo, INK2); this.grp.add(this.rind.mesh, this.ring, this.aura); this.ring.userData.noShadow = 1; dim.scene.add(this.grp); this.c = new V3().setFromMatrixPosition(m); this.nrm = new V3(0, 0, 1).transformDirection(m); }
  update(open, grow, t) { this.rind.set(open, grow, t); this.ring.visible = open > 0.05; this.ring.scale.setScalar(Math.max(0.001, grow * (1 + Math.sin(t * 9) * 0.004))); this.aura.scale.setScalar(Math.max(0.001, open * (1 + Math.sin(t * 3) * 0.04))); this.grp.updateMatrixWorld(true); }
  remove() { this.dim.scene.remove(this.grp); this.rind.g.dispose(); }
}
export class Portal {
  constructor(A, mA) { this.a = new End(A, mA); this.b = null; this.t = 0; this.grow = 0; this.open = 0; this.closing = false; this.dead = false; this.T = new M4(); }
  link(dim, m) { this.b = new End(dim, m); this.b.update(1, 1, 0); }
  end(dim) { return this.a.dim === dim ? this.a : this.b && this.b.dim === dim ? this.b : null; } other(e) { return e === this.a ? this.b : this.a; }
  xf(e, out) { const o = this.other(e); return out.multiplyMatrices(o.m, R180).multiply(e.inv); } // maps world of e -> world of other
  update(dt) { this.t += dt; if (this.closing) { this.open -= dt * 2.6; if (this.open <= 0) { this.open = 0; this.grow -= dt * 5; } if (this.grow <= 0) this.dead = true; } else { this.grow = Math.min(1, this.grow + dt * 3.4); if (this.b && this.b.dim.ready && this.grow >= 1) this.open = Math.min(1, this.open + dt * 1.5); } const g = Math.max(0, this.grow), gr = g < 1 && !this.closing ? g * (1 + 0.35 * Math.sin(g * Math.PI)) : g; this.a.update(Math.max(0, this.open), gr, this.t); if (this.b) this.b.update(Math.max(0, this.open), gr, this.t + 3); }
  // data the pipeline needs to draw the far side
  view(dim, cam) { const e = this.end(dim); if (!e || !this.b || this.open < 0.02) return null; const o = this.other(e), cp = new V3().setFromMatrixPosition(cam.matrixWorld), l = cp.clone().applyMatrix4(e.inv); if (l.z < -0.02) return null; const vm = this.xf(e, new M4()).multiply(cam.matrixWorld); const n = o.nrm.clone(); const clip = new T.Plane().setFromNormalAndCoplanarPoint(n, o.c.clone().addScaledVector(n, -0.01)); const near = l.z < 0.5 && Math.hypot(l.x / RX, l.y / RY) < 1; const m = e.m.clone(); const sc = Math.min(1, this.open * 1.4); if (sc < 1) m.scale(new V3(sc, sc, 1)); return { dim: o.dim, geo: near ? deep : holeGeo, matrix: m, vm, clip, open: this.open, near, at: o.c.clone().addScaledVector(n, 9), memb: Math.min(1, Math.max(0, (cp.distanceTo(e.c) - 3.2) / 7)) * 0.42 + (1 - this.open), hide: o.grp }; }
  crossed(dim, a, b) { const e = this.end(dim); if (!e || !this.b || this.open < 0.55) return null; const p = a.clone().applyMatrix4(e.inv), q = b.clone().applyMatrix4(e.inv); if (p.z > 0 && q.z <= 0 && p.z < 2) { const t = p.z / (p.z - q.z), x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t; if (Math.hypot(x / (RX * 0.98), y / (RY * 1.02)) < 1) return e; } return null; }
  remove() { this.a.remove(); if (this.b) this.b.remove(); }
}
