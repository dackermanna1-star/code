/**
 * All foliage of this world shares one leaf atlas, so it can be merged per ground cell instead of instanced per species:
 * a mixed forest cell costs one draw call for leaves and one for wood at each level of detail. Each vertex keeps the position
 * of its plant's root, which drives the same wind as the rest of the engine.
 */
import * as THREE from 'three';
import type { Stage } from '../../core/Stage.ts';
import type { Placement, Species } from '../../kit/Plants.ts';
import { G as U, bindGlobals } from '../../render/shaderlib.ts';
import { WIND } from '../../render/wind.ts';

interface Entry { sp: Species; p: Placement }
interface Layer { /** ground cell size */ cell: number; /** upper distance for each level, measured to the cell edge; 0 = level not used */ dist: [number, number, number]; shadow: [boolean, boolean, boolean]; occ?: boolean; mirror?: boolean; leafOnly?: boolean }
/** core = forest inside the walk, far = trees beyond it, cover = knee-high plants shown only near the visitor */
export const LAYERS: Record<string, Layer> = {
  core: { cell: 30, dist: [9, 46, 1e9], shadow: [true, true, false], occ: true, mirror: true },
  far: { cell: 130, dist: [0, 0, 1e9], shadow: [false, false, false], mirror: true, leafOnly: true },
  farWood: { cell: 200, dist: [0, 0, 1e9], shadow: [false, false, false], mirror: true },
  cover: { cell: 16, dist: [6, 32, 0], shadow: [true, false, false] },
};

function leafMaterial(map: THREE.Texture, msaa: boolean) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.78, metalness: 0, alphaToCoverage: msaa }); m.defines = { ...m.defines, TT_TRANSLUCENT: '0.95', TT_EVI: 'vLf.y' };
  const vtx = (s: any) => { s.uniforms.uTime = U.uTime; s.uniforms.uWind = U.uWind; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aLeaf; attribute vec3 aRoot; uniform float uTime; uniform vec4 uWind; varying vec2 vLf;\n${WIND}`).replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      transformed += ttWind( transformed, aLeaf.x * min( 1.0, 0.3 + aLeaf.x * 0.5 ) * 1.1, aRoot ); vLf = vec2( aLeaf.y * 2.0, floor( aLeaf.z * 255.0 + 0.5 ) );`); };
  m.onBeforeCompile = (s: any) => { bindGlobals(s, m); vtx(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLf;').replace('#include <map_fragment>', /* glsl */ `vec4 tx = texture2D( map, vMapUv ); float ttLod = max( 0.0, log2( max( length( dFdx( vMapUv ) ), length( dFdy( vMapUv ) ) ) * float( textureSize( map, 0 ).x ) ) ); tx.a = min( 1.0, tx.a * ( 1.0 + ttLod * 0.17 ) ); vec3 lc = tx.rgb * vLf.x * 0.5; lc = max( vec3( 0.0 ), mix( vec3( dot( lc, vec3( 0.3, 0.6, 0.1 ) ) ), lc, 1.22 ) ); diffuseColor *= vec4( lc, tx.a );`).replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'); };
  m.customProgramCacheKey = () => 'joggins-leaf'; const d = new THREE.MeshDepthMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide }); d.onBeforeCompile = vtx; d.customProgramCacheKey = () => 'joggins-leafdepth'; return { m, d };
}

export class Foliage {
  private bins = new Map<string, { layer: Layer; list: Entry[] }>(); tris = [0, 0, 0]; readonly covers: THREE.Object3D[] = [];
  constructor(private s: Stage, private map: THREE.Texture) {}
  add(layer: keyof typeof LAYERS, sp: Species, p: Placement) { const L = LAYERS[layer], k = `${layer}|${Math.floor(p.x / L.cell)},${Math.floor(p.z / L.cell)}`; let b = this.bins.get(k); if (!b) this.bins.set(k, b = { layer: L, list: [] }); b.list.push({ sp, p }); }
  private merge(list: Entry[], l: number, part: 'leaf' | 'wood') {
    let nv = 0, ni = 0; for (const e of list) { const g = e.sp.lods[l][part]; if (g) { nv += g.getAttribute('position').count; ni += g.index.count; } } if (!ni) return null; const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), I = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni); const leaf = part === 'leaf'; const UV = leaf ? new Uint16Array(nv * 2) : null, L = leaf ? new Uint8Array(nv * 4) : null, Rt = leaf ? new Float32Array(nv * 3) : null; const AU = leaf ? null : new Float32Array(nv * 2), C = leaf ? null : new Uint8Array(nv * 4), A = leaf ? null : new Uint8Array(nv * 4); let v0 = 0, i0 = 0;
    for (const { sp, p } of list) {
      const g = sp.lods[l][part]; if (!g) continue; const q = g.getAttribute('position').array, m = g.getAttribute('normal').array, n = q.length / 3, s = p.s ?? 1, sy = s * (p.sy ?? 1), c = Math.cos(p.ry ?? 0), d = Math.sin(p.ry ?? 0); const ev = 'ABCD'.indexOf(sp.evidence ?? 'C') + 1, tn = p.tint ?? 0.9 + 0.2 * Math.abs(Math.sin(p.x * 12.9 + p.z * 78.2)); const uv = leaf ? g.getAttribute('uv').array : g.getAttribute('aUv').array, al = (leaf ? g.getAttribute('aLeaf') : g.getAttribute('aLayer')).array, col = leaf ? null : g.getAttribute('color').array;
      for (let i = 0; i < n; i++) { const x = q[i * 3] * s, y = q[i * 3 + 1] * sy, z = q[i * 3 + 2] * s, j = v0 + i; P[j * 3] = p.x + x * c + z * d; P[j * 3 + 1] = p.y + y; P[j * 3 + 2] = p.z - x * d + z * c; const a = m[i * 4], b = m[i * 4 + 2]; N[j * 4] = a * c + b * d; N[j * 4 + 1] = m[i * 4 + 1]; N[j * 4 + 2] = -a * d + b * c; if (leaf) { UV[j * 2] = uv[i * 2] * 65535; UV[j * 2 + 1] = uv[i * 2 + 1] * 65535; L[j * 4] = al[i * 4]; L[j * 4 + 1] = Math.min(255, al[i * 4 + 1] * tn); L[j * 4 + 2] = ev; Rt[j * 3] = p.x; Rt[j * 3 + 1] = p.y; Rt[j * 3 + 2] = p.z; } else { AU[j * 2] = uv[i * 2]; AU[j * 2 + 1] = uv[i * 2 + 1]; for (let k = 0; k < 4; k++) { C[j * 4 + k] = col[i * 4 + k]; A[j * 4 + k] = al[i * 4 + k]; } A[j * 4 + 1] = ev; A[j * 4 + 3] = 0; } }
      const ix = g.index.array; for (let i = 0; i < ix.length; i++) I[i0 + i] = ix[i] + v0; v0 += n; i0 += ix.length;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); if (leaf) { g.setAttribute('uv', new THREE.BufferAttribute(UV, 2, true)); g.setAttribute('aLeaf', new THREE.BufferAttribute(L, 4, true)); g.setAttribute('aRoot', new THREE.BufferAttribute(Rt, 3)); } else { g.setAttribute('aUv', new THREE.BufferAttribute(AU, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aLayer', new THREE.BufferAttribute(A, 4, false)); } g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); g.boundingSphere.radius += 0.5; this.tris[l] += ni / 3; return g;
  }
  finish() {
    const s = this.s, { m, d } = leafMaterial(this.map, s.plants.msaa), root = new THREE.Group(); root.name = 'foliage'; const cells: { c: THREE.Vector3; h: number; o: (THREE.Group | null)[]; dist: number[]; cover: boolean }[] = [];
    for (const [key, { layer: L, list }] of this.bins) {
      const o: (THREE.Group | null)[] = [null, null, null]; const c = new THREE.Vector3(); for (const e of list) c.add(new THREE.Vector3(e.p.x, 0, e.p.z)); c.multiplyScalar(1 / list.length);
      for (let l = 0; l < 3; l++) { if (!L.dist[l]) continue; const g = new THREE.Group(); for (const part of ['leaf', 'wood'] as const) { if (part === 'wood' && L.leafOnly) continue; const geo = this.merge(list, l, part); if (!geo) continue; const mesh = new THREE.Mesh(geo, part === 'leaf' ? m : s.mats.material); mesh.castShadow = L.shadow[l]; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.name = key + part + l; if (part === 'leaf') mesh.customDepthMaterial = d; if (L.shadow[l]) mesh.layers.enable(2); g.add(mesh); if (L.occ && (part === 'wood' ? l === 1 : l === 2)) { let og = geo; if (part === 'leaf') { og = new THREE.BufferGeometry(); og.setAttribute('position', geo.getAttribute('position')); const ix = geo.index.array, keep: number[] = []; for (let i = 0; i < ix.length; i += 6) if ((i / 6) % 3 === 0) keep.push(...Array.from(ix.slice(i, i + 6))); og.setIndex(keep); } const oc = new THREE.Mesh(og); oc.frustumCulled = false; s.occ.add(oc); } } g.visible = false; root.add(g); o[l] = g; if (!L.mirror) this.covers.push(g); }
      cells.push({ c, h: L.cell * 0.55, o, dist: L.dist, cover: !L.dist[2] });
    }
    this.bins.clear(); s.add(root, () => { root.traverse(o => (o as THREE.Mesh).geometry?.dispose()); m.dispose(); d.dispose(); this.map.dispose(); });
    return (p: THREE.Vector3) => { const k = s.plants.distScale; for (const q of cells) { const r = Math.max(0, Math.hypot(p.x - q.c.x, p.z - q.c.z) - q.h); const l = q.o.findIndex((g, i) => g && r < q.dist[i] * (i < 2 ? k : 1)); for (let i = 0; i < 3; i++) if (q.o[i]) q.o[i].visible = i === l; } };
  }
}
