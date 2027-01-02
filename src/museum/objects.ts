/** The collection on show: models and pictures load when the visitor comes near and are released again far away. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Placed } from './ctx.ts';
import { bake, type BakedLight } from './light.ts';
const loader = new GLTFLoader(), pics = new THREE.TextureLoader();
interface Slot { p: Placed; pos: THREE.Vector3; root: THREE.Group; state: 'off' | 'busy' | 'on'; meshes: THREE.Mesh[] }
export class Objects {
  readonly group = new THREE.Group(); lit: BakedLight = null; private slots: Slot[]; private dead = false; private last: THREE.Vector3 = null;
  constructor(list: Placed[]) { this.slots = list.map((p): Slot => ({ p, pos: new THREE.Vector3(...p.at), root: null, state: 'off', meshes: [] })); }
  /** load within `near` metres on the same floor, drop beyond `far` (0 = keep) */
  async need(at: THREE.Vector3, near: number, far: number) { if (this.last && this.last.distanceTo(at) < 1 && far) return; this.last = at.clone(); const q = this.slots.map(s => ({ s, d: Math.hypot(s.pos.x - at.x, s.pos.z - at.z) + Math.abs(Math.round((s.pos.y - at.y - 1) / 6)) * 14 - (s.p.a.size > 3 ? 14 : 0) })).sort((a, b) => a.d - b.d); if (far) for (const { s, d } of q) if (s.state === 'on' && d > near * 1.7) this.drop(s); const want = q.filter(x => x.d < near && x.s.state === 'off').map(x => x.s); for (let i = 0; i < want.length; i += 3) await Promise.all(want.slice(i, i + 3).map(s => this.load(s))); }
  async all() { for (const s of this.slots) if (s.state === 'off') await this.load(s); }
  private async load(s: Slot) {
    s.state = 'busy'; const a = s.p.a; try { const root = new THREE.Group(); root.position.copy(s.pos); root.rotation.y = s.p.ry; const S = a.shownSize ?? a.size;
      if (a.image) { const t = await pics.loadAsync(a.image); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const k = a.aspect ?? 1, w = k >= 1 ? S : S * k, h = k >= 1 ? S / k : S; const nx = Math.max(2, Math.round(w / 0.3)), ny = Math.max(2, Math.round(h / 0.3)); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, nx, ny), new THREE.MeshStandardMaterial({ map: t, roughness: 0.82 })); if (!s.p.wall) { m.rotation.x = -Math.PI / 2; } root.add(m); s.meshes = [m]; }
      else { const g = await loader.loadAsync(a.model); const o = g.scene; if (a.rotation) o.rotation.set(...a.rotation.map(v => v * Math.PI / 180) as [number, number, number]); const hold = new THREE.Group(); hold.add(o); hold.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(hold), z = b.getSize(new THREE.Vector3()); const k = S / Math.max(z.x, z.y, z.z); hold.scale.setScalar(k); const c = b.getCenter(new THREE.Vector3()); hold.position.set(-c.x * k, -b.min.y * k, s.p.wall ? -b.min.z * k : -c.z * k); root.add(hold); s.meshes = []; o.traverse(q => { if ((q as THREE.Mesh).isMesh) s.meshes.push(q as THREE.Mesh); }); }
      if (this.dead) { this.free(s); return; } s.meshes.forEach((m, i) => { const mt = m.material as THREE.MeshStandardMaterial; for (const t of [mt.map, mt.normalMap, mt.roughnessMap]) if (t) t.anisotropy = 4; mt.side = THREE.FrontSide; bake(mt, this.lit?.verts(m.geometry, `${a.id}#${i}`) ? 'vc' : 'vol'); m.name = `${a.id}#${i}`; }); root.updateMatrixWorld(true); s.root = root; this.group.add(root); s.state = 'on';
    } catch (e) { console.warn('could not load', a.id, e); s.state = 'busy'; }
  }
  private free(s: Slot) { for (const m of s.meshes) { m.geometry.dispose(); const t = m.material as THREE.MeshStandardMaterial; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'] as const) t[k]?.dispose(); t.dispose(); } s.meshes = []; }
  private drop(s: Slot) { s.root?.removeFromParent(); this.free(s); s.root = null; s.state = 'off'; }
  meshes() { return this.slots.flatMap(s => s.meshes.map((mesh, i) => ({ mesh, name: `${s.p.a.id}#${i}`, albedo: new THREE.Color(0.3, 0.26, 0.2) }))); }
  dispose() { this.dead = true; for (const s of this.slots) if (s.state === 'on') this.drop(s); }
}
