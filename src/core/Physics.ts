/** Static collision mesh (BVH) + height field + movable boxes, and the walking capsule. */
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

export interface MovingBox { box: THREE.Box3; inv: THREE.Matrix4; mat: THREE.Matrix4; on: boolean }
export class Physics {
  bvh: MeshBVH = null; height: (x: number, z: number) => number = null; boxes: MovingBox[] = []; surfaceAt: (x: number, y: number, z: number) => string = null;
  private ray = new THREE.Ray(); private seg = new THREE.Line3(); private tb = new THREE.Box3(); private a = new THREE.Vector3(); private b = new THREE.Vector3();
  setStatic(position: Float32Array, index: Uint32Array) { if (!index.length) { this.bvh = null; return; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setIndex(new THREE.BufferAttribute(index, 1)); this.bvh = new MeshBVH(g, { maxLeafSize: 8 } as any); }
  /** distance along the ray to the first static hit, or Infinity */
  cast(o: THREE.Vector3, d: THREE.Vector3, max = 1000): number { this.ray.origin.copy(o); this.ray.direction.copy(d); let best = Infinity; if (this.bvh) { const h = this.bvh.raycastFirst(this.ray, THREE.DoubleSide, 0, max); if (h) best = h.distance; } for (const m of this.boxes) if (m.on) { const r = this.ray.clone().applyMatrix4(m.inv); const p = r.intersectBox(m.box, this.a); if (p) best = Math.min(best, p.distanceTo(r.origin)); } return best <= max ? best : Infinity; }
  /** Highest walkable ground below (x, y, z). */
  ground(x: number, y: number, z: number, down = 3): number { let g = this.height ? this.height(x, z) : -Infinity; if (g > y + 0.02) g = y; this.b.set(x, y, z); const d = this.cast(this.b, DOWN, down); if (d < Infinity) g = Math.max(g, y - d); return g; }
  /** Push a vertical capsule (centre line y0..y1, radius r) out of everything. Returns true if it touched something. */
  resolve(p: THREE.Vector3, y0: number, y1: number, r: number): boolean {
    let hit = false; const seg = this.seg, tb = this.tb; seg.start.set(p.x, p.y + y0, p.z); seg.end.set(p.x, p.y + y1, p.z);
    for (let it = 0; it < 3; it++) { let moved = false; tb.makeEmpty(); tb.expandByPoint(seg.start); tb.expandByPoint(seg.end); tb.min.addScalar(-r); tb.max.addScalar(r);
      this.bvh?.shapecast({ intersectsBounds: (b: THREE.Box3) => b.intersectsBox(tb), intersectsTriangle: (t: any) => { const d = t.closestPointToSegment(seg, this.a, this.b); if (d < r) { const dx = this.b.x - this.a.x, dz = this.b.z - this.a.z; let l = Math.hypot(dx, dz); let nx = dx, nz = dz; if (l < 1e-5) { t.getNormal(this.b); nx = this.b.x; nz = this.b.z; l = Math.hypot(nx, nz); if (l < 1e-3) return false; } const pen = (r - d) / 1; seg.start.x += nx / l * pen; seg.end.x = seg.start.x; seg.start.z += nz / l * pen; seg.end.z = seg.start.z; moved = hit = true; } return false; } });
      for (const m of this.boxes) if (m.on) { const l = this.a.set(seg.start.x, (seg.start.y + seg.end.y) / 2, seg.start.z).applyMatrix4(m.inv); const B = m.box; if (l.y < B.min.y - 0.9 || l.y > B.max.y + 0.9) continue; const cx = Math.min(Math.max(l.x, B.min.x), B.max.x), cz = Math.min(Math.max(l.z, B.min.z), B.max.z); let dx = l.x - cx, dz = l.z - cz; let d = Math.hypot(dx, dz); if (d >= r) continue; if (d < 1e-5) { const ex = Math.min(l.x - B.min.x, B.max.x - l.x), ez = Math.min(l.z - B.min.z, B.max.z - l.z); if (ex < ez) { dx = l.x - B.min.x < B.max.x - l.x ? -1 : 1; dz = 0; d = -ex; } else { dz = l.z - B.min.z < B.max.z - l.z ? -1 : 1; dx = 0; d = -ez; } this.b.set(dx * (r - d), 0, dz * (r - d)); } else this.b.set(dx / d * (r - d), 0, dz / d * (r - d)); this.b.transformDirection(m.mat).multiplyScalar(d < 0 ? r - d : r - d); seg.start.x += this.b.x; seg.end.x = seg.start.x; seg.start.z += this.b.z; seg.end.z = seg.start.z; moved = hit = true; }
      if (!moved) break; }
    p.x = seg.start.x; p.z = seg.start.z; return hit;
  }
}
const DOWN = new THREE.Vector3(0, -1, 0);
