// Which rooms can be seen at all? A few rays per room per frame against the solid walls and floors. Doors count as open and glass as clear,
// so the answer errs toward drawing. Points that were visible last time are asked first, which keeps slivers steady while you stand still.
import * as THREE from 'three';
const V3 = THREE.Vector3;
export class Occlusion {
  constructor(col) {
    const S = new Set(), B = []; for (const l of col.g.values()) for (const b of l) S.add(b); for (const b of S) { if (b.glass || b.dyn || b.ghost) continue; const a = Math.abs(b.c) > .999, r = Math.abs(b.s) > .999; if (!a && !r) continue; const hx = a ? b.hx : b.hz, hz = a ? b.hz : b.hx, h = b.y1 - b.y0; if (b.x < -37 || b.x > 39 || Math.abs(b.z) > 14 || b.y1 > 9) continue; const wall = h > 2.2 && Math.max(hx, hz) > .4, slab = Math.min(hx, hz) > 1.9 && b.y0 > -1; if (wall || slab) B.push(b.x - hx, b.y0, b.z - hz, b.x + hx, b.y1, b.z + hz); }
    this.b = new Float32Array(B); this.n = B.length / 6; this.z = new Map(); this.o = new V3(); this.q = new V3(); this.last = new V3(1e5, 0, 0);
  }
  blocked(o, q) {
    const B = this.b, dx = q.x - o.x, dy = q.y - o.y, dz = q.z - o.z, ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9); for (let i = 0, k = 0; i < this.n; i++, k += 6) {
      let a = (B[k] - o.x) * ix, b = (B[k + 3] - o.x) * ix, t0 = a < b ? a : b, t1 = a < b ? b : a; a = (B[k + 1] - o.y) * iy; b = (B[k + 4] - o.y) * iy; t0 = Math.max(t0, a < b ? a : b); t1 = Math.min(t1, a < b ? b : a); if (t0 > t1) continue; a = (B[k + 2] - o.z) * iz; b = (B[k + 5] - o.z) * iz; t0 = Math.max(t0, a < b ? a : b); t1 = Math.min(t1, a < b ? b : a); if (t0 <= t1 && t1 > 1e-4 && t0 < .999) return true;
    } return false;
  }
  frame(p, all) { this.all = all || this.last.distanceToSquared(p) > 4; this.v = this.v || new V3(); if (!this.all) this.v.lerp(this.o.copy(p).sub(this.last).multiplyScalar(12), .2); else this.v.set(0, 0, 0); this.last.copy(p); this.p = p; }
  see(id, box) {
    const p = this.p; let s = this.z.get(id); if (!s) this.z.set(id, s = { miss: 0, hit: [] }); if (box.distanceToPoint(p) < .4) { s.miss = 0; return true; } if (this.all) { s.miss = 240; s.hit.length = 0; }
    const o = this.o, q = this.q; for (let i = s.hit.length - 1; i >= 0; i--) if (this.blocked(p, s.hit[i])) s.hit.splice(i, 1); if (s.hit.length) s.miss = 0;
    const N = this.all ? 260 : 6; for (let i = 0; i < N; i++) { const lead = i % 3; o.set(p.x + this.v.x * lead * .5 + (Math.random() - .5) * .35 * (lead ? 1 : 0), p.y + (lead ? (Math.random() - .5) * .3 : 0), p.z + this.v.z * lead * .5 + (Math.random() - .5) * .35 * (lead ? 1 : 0)); q.set(box.min.x + (box.max.x - box.min.x) * Math.random(), box.min.y + (box.max.y - box.min.y) * Math.random(), box.min.z + (box.max.z - box.min.z) * Math.random()); if (!this.blocked(o, q)) { s.miss = 0; if (s.hit.length < 8) s.hit.push(q.clone()); else if (i === 0) s.hit[Math.random() * 8 | 0].copy(q); if (this.all && s.hit.length > 7) break; } else s.miss++; }
    return s.miss < 240;
  }
}
