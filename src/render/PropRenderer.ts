import * as THREE from 'three';
import { PropSystem, PROP_TYPES, PS, type Prop } from '../sim/PropSystem';
import { propGeometry, foliageGeometry, leafTexture } from './PropMeshes';
import { U, patch, type LampGrid, type StaticLight } from './shared';
import { CityPlan, XS, ZS, signalOffset } from '../world/CityPlan';
import { Geo, LAY } from './meshkit';
import { hash2 } from '../core/math';

interface Batch { type: string; mesh: THREE.InstancedMesh; inst: THREE.InstancedBufferAttribute; ids: number[]; r: number; leaf: THREE.InstancedMesh | null; leafCol: THREE.InstancedBufferAttribute | null; sway: boolean }
const LAMPISH: Record<string, [number, number, number, number]> = { lamp: [2.4, 8.2, 0, 52], parkLamp: [0, 3.4, 1, 26], lotLamp: [0, 8.9, 2, 58] }; // forward, height, colour, power
const LEAF = [0x9a4a1a, 0xb8741e, 0x7a3a1c, 0xa88a2a, 0x5f6a2c, 0x74742e, 0x8a5a24, 0xc08a2c];

/** Draws every prop from the simulation's records with one instanced batch per type. */
export class PropRenderer {
  private batches: Batch[] = []; private map = new Map<string, Batch>(); private lx = 1e9; private lz = 1e9; private ver = -1; private debris: THREE.InstancedMesh; private dInst: THREE.InstancedBufferAttribute;
  private lights = new Map<number, StaticLight>(); private glass: THREE.InstancedMesh; wires: THREE.LineSegments; private wirePole = new Map<number, number[]>(); private rGlass = 130;
  range = 1;
  /** replay supplies its own debris */
  debrisSrc: { mesh: unknown; pos: THREE.Vector3; ppos: THREE.Vector3; quat: THREE.Quaternion; pquat: THREE.Quaternion; scale: THREE.Vector3 }[] | null = null;
  constructor(private ps: PropSystem, plan: CityPlan, mat: THREE.Material, glassMat: THREE.Material, scene: THREE.Object3D) {
    const by = new Map<string, number[]>(); ps.props.forEach((p, i) => { const l = by.get(p.type); if (l) l.push(i); else by.set(p.type, [i]); });
    const leafMat = patch(new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, metalness: 0 }), {
      key: 'leaf', vertPars: 'attribute vec3 aLeaf; varying vec3 vLeaf; uniform float uTime, uRain;', vertMain: 'vLeaf=aLeaf; { vec3 w0=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float k=(position.y+2.)*.02*(1.+uRain*1.8); transformed.x+=sin(uTime*1.7+w0.x+position.y*.8)*k; transformed.z+=cos(uTime*1.3+w0.z+position.x*.9)*k*.8; }',
      fragPars: 'varying vec3 vLeaf;', rough: 'diffuseColor.rgb*=vLeaf*1.5; roughnessFactor=mix(.85,.45,uWet);',
      emissive: '{ vec3 Vl=normalize(cameraPosition-vWPos); totalEmissiveRadiance=diffuseColor.rgb*uSunCol*(pow(max(dot(-Vl,uSunDir),0.),3.)*.05+.012); }' });
    // uTime/uRain are declared once in GLSL_COMMON for the fragment stage only
    for (const [type, ids] of by) this.make(type, ids, mat, leafMat, scene);
    for (const t of ['roadblock', 'jersey', 'cone', 'crate', 'barrel', 'drum', 'barricade']) if (!this.map.has(t)) this.make(t, [], mat, leafMat, scene);
    for (const m of this.batches) if (m.type === 'signal') for (const i of m.ids) { const p = ps.props[i]; let a = 0, b = 0; XS.forEach((x, k) => { if (Math.abs(x - p.x) < Math.abs(XS[a] - p.x)) a = k; }); ZS.forEach((z, k) => { if (Math.abs(z - p.z) < Math.abs(ZS[b] - p.z)) b = k; }); this.phase.set(i, signalOffset(a, b)); }
    const pane = new THREE.PlaneGeometry(2.2, 2.7); this.glass = new THREE.InstancedMesh(pane, glassMat, 900); this.glass.frustumCulled = false; this.glass.renderOrder = 3; this.glass.count = 0; scene.add(this.glass);
    const g = new Geo(); g.use({ l: LAY.wood, r: 1, c: 0xa89478 }); g.box(-0.5, 0.5, -0.5, 0.5, -0.5, 0.5, 63); const dg = g.build(); this.dInst = new THREE.InstancedBufferAttribute(new Float32Array(120 * 4).fill(1), 4); dg.setAttribute('aInst', this.dInst); this.debris = new THREE.InstancedMesh(dg, mat, 120); this.debris.frustumCulled = false; this.debris.castShadow = true; this.debris.receiveShadow = true; scene.add(this.debris);
    this.wires = this.buildWires(by.get('utility') ?? []); scene.add(this.wires);
  }
  private phase = new Map<number, number>();
  private make(type: string, ids: number[], mat: THREE.Material, leafMat: THREE.Material, scene: THREE.Object3D) {
    const g = propGeometry(type); if (!g) return; const d = PROP_TYPES[type], far = !!d.far, r = far ? 330 : d.hy > 0.7 ? 150 : 105, cap = Math.min(Math.max(ids.length + 60, 60), far ? 900 : 700);
    const inst = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); inst.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aInst', inst);
    const mesh = new THREE.InstancedMesh(g, mat, cap); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = d.hy > 0.2; mesh.receiveShadow = true; mesh.count = 0; mesh.name = 'prop:' + type; scene.add(mesh);
    let leaf: THREE.InstancedMesh | null = null, leafCol: THREE.InstancedBufferAttribute | null = null;
    if (type === 'tree' || type === 'treeSmall') { const lg = foliageGeometry(type === 'tree'); leafCol = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); lg.setAttribute('aLeaf', leafCol); leaf = new THREE.InstancedMesh(lg, leafMat, cap); leaf.frustumCulled = false; leaf.castShadow = true; leaf.receiveShadow = true; leaf.count = 0; scene.add(leaf); }
    const b: Batch = { type, mesh, inst, ids, r, leaf, leafCol, sway: false }; this.batches.push(b); this.map.set(type, b);
  }
  staticLights(): StaticLight[] {
    const out: StaticLight[] = [];
    this.ps.props.forEach((p, i) => { const L = LAMPISH[p.type]; if (!L) { if (p.type === 'busShelter') { const l = { x: p.x, y: p.y + 2.2, z: p.z, type: 6, power: 6 }; this.lights.set(i, l); out.push(l); } return; } const l = { x: p.x + Math.sin(p.yaw) * L[0], y: p.y + L[1], z: p.z + Math.cos(p.yaw) * L[0], type: p.type === 'lamp' ? (hash2(Math.floor(p.x / 250), Math.floor(p.z / 250)) > 0.62 ? 1 : 0) : L[2], power: L[3] }; this.lights.set(i, l); out.push(l); });
    return out;
  }
  onBreak(i: number, grid: LampGrid) { const l = this.lights.get(i); if (l) grid.kill(l); const w = this.wirePole.get(i); if (w) { const a = this.wires.geometry.getAttribute('position') as THREE.BufferAttribute; for (const k of w) for (let q = 0; q < SEG * 2; q++) a.setXYZ(k + q, 0, -50, 0); a.needsUpdate = true; } }
  restore(grid: LampGrid) { for (const [, l] of this.lights) grid.relight(l); const a = this.wires.geometry.getAttribute('position') as THREE.BufferAttribute; (a.array as Float32Array).set(this.wireRest); a.needsUpdate = true; }
  private wireRest = new Float32Array(0);
  private buildWires(ids: number[]) {
    const P: number[] = [], pr = this.ps.props;
    for (let k = 1; k < ids.length; k++) { const a = pr[ids[k - 1]], b = pr[ids[k]], d = Math.hypot(a.x - b.x, a.z - b.z); if (d > 42 || Math.abs(a.yaw - b.yaw) > 0.1 || (Math.abs(a.x - b.x) > 0.5 && Math.abs(a.z - b.z) > 0.5)) continue;
      const cx = Math.sin(a.yaw), cz = Math.cos(a.yaw); for (const [y, o] of [[9.18, -1.05], [9.18, -0.45], [9.18, 0.45], [9.18, 1.05], [8.28, -1.05], [8.28, 1.05], [7.0, 0.12], [6.6, 0.12]]) { const st = P.length / 3; for (const i of [ids[k - 1], ids[k]]) { const l = this.wirePole.get(i); if (l) l.push(st); else this.wirePole.set(i, [st]); } const sag = d * (0.022 + Math.abs(o) * 0.004 + (9 - y) * 0.004); for (let s = 0; s < SEG; s++) for (const t of [s / SEG, (s + 1) / SEG]) P.push(a.x + cx * o + (b.x - a.x) * t, a.y + y + (b.y - a.y) * t - sag * 4 * t * (1 - t), a.z + cz * o + (b.z - a.z) * t); } }
    const g = new THREE.BufferGeometry(); this.wireRest = new Float32Array(P); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); const m = new THREE.LineBasicMaterial({ color: 0x0c0d0e, transparent: true, opacity: 0.85 });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, { uFogCol: U.uFogCol, uFogD: U.uFogD }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vD;').replace('#include <project_vertex>', '#include <project_vertex>\nvD=length(mvPosition.xyz);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vD; uniform vec3 uFogCol; uniform float uFogD;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a*=smoothstep(170.,30.,vD); gl_FragColor.rgb=mix(gl_FragColor.rgb,uFogCol,1.-exp(-vD*uFogD));'); };
    const l = new THREE.LineSegments(g, m); l.frustumCulled = false; return l;
  }
  update(x: number, z: number, alpha: number) {
    const ps = this.ps, moved = Math.hypot(x - this.lx, z - this.lz) > 7, ver = ps.version !== this.ver;
    if (moved || ver) { this.lx = x; this.lz = z; if (ver) for (const b of this.batches) b.ids.length = 0; if (ver) ps.props.forEach((p, i) => this.map.get(p.type)?.ids.push(i)); this.ver = ps.version; for (const b of this.batches) this.fill(b, x, z, alpha); this.fillGlass(x, z); ps.moved.clear(); }
    else if (ps.moved.size) { if (ps.moved.has('storeGlass')) this.fillGlass(x, z); for (const t of ps.moved) { const b = this.map.get(t); if (b) this.fill(b, x, z, alpha); } ps.moved.clear(); }
    let n = 0; for (const d of this.debrisSrc ?? ps.debris) if (!d.mesh && n < 120) { V.lerpVectors(d.ppos, d.pos, alpha); Q.slerpQuaternions(d.pquat, d.quat, alpha); M.compose(V, Q, d.scale); M.toArray(this.debris.instanceMatrix.array, n * 16); n++; } this.debris.count = n; if (n) this.debris.instanceMatrix.needsUpdate = true;
  }
  private fill(b: Batch, x: number, z: number, alpha: number) {
    const A = b.mesh.instanceMatrix.array as Float32Array, I = b.inst.array as Float32Array, cap = A.length / 16, r2 = (b.r * this.range) ** 2; let n = 0;
    for (const i of b.ids) {
      const p: Prop = this.ps.props[i]; if (p.state === PS.Gone) continue; const dx = p.pos.x - x, dz = p.pos.z - z; if (dx * dx + dz * dz > r2) continue; if (n >= cap) break;
      if (p.state === PS.Intact && p.anchored) M.compose(p.pos, p.quat, ONE); else { V.lerpVectors(p.ppos, p.pos, alpha); Q.slerpQuaternions(p.pquat, p.quat, alpha); M.compose(V, Q, ONE); }
      if (b.type === 'tree' || b.type === 'treeSmall') { const s = 0.85 + p.v * 0.35; M.scale(V.set(s, s, s)); }
      M.toArray(A, n * 16); I[n * 4] = p.v; I[n * 4 + 1] = p.type === 'signal' ? 0.5 : hash2(p.x, p.z); I[n * 4 + 2] = this.phase.get(i) ?? 0; I[n * 4 + 3] = p.state === PS.Intact ? 1 : p.type === 'trailer' ? 0.2 : 0;
      if (b.leaf) { M.toArray(b.leaf.instanceMatrix.array, n * 16); C.set(LEAF[Math.floor(hash2(p.z, p.x) * LEAF.length)]); b.leafCol!.setXYZ(n, C.r, C.g, C.b); }
      n++;
    }
    b.mesh.count = n; b.mesh.visible = n > 0; b.mesh.instanceMatrix.needsUpdate = true; b.inst.needsUpdate = true; if (b.leaf) { b.leaf.count = n; b.leaf.visible = n > 0; b.leaf.instanceMatrix.needsUpdate = true; b.leafCol!.needsUpdate = true; }
  }
  private fillGlass(x: number, z: number) {
    const b = this.ps, A = this.glass.instanceMatrix.array as Float32Array; let n = 0; if (!this.glassIds) this.glassIds = b.props.map((p, i) => (p.type === 'storeGlass' ? i : -1)).filter(i => i >= 0);
    for (const i of this.glassIds) { const p = b.props[i]; if (p.state === PS.Gone || n >= 900) continue; const dx = p.pos.x - x, dz = p.pos.z - z; if (dx * dx + dz * dz > this.rGlass ** 2) continue; M.compose(p.pos, p.quat, V.set(p.v || 1, 1, 1)); M.toArray(A, n * 16); n++; } this.glass.count = n; this.glass.instanceMatrix.needsUpdate = true;
  }
  private glassIds: number[] | null = null;
}
const SEG = 7, M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), C = new THREE.Color(), ONE = new THREE.Vector3(1, 1, 1);
