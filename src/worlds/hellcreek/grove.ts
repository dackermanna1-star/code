/**
 * Forest renderer. A wood of ten kinds of plant in culling cells would cost hundreds of draw calls; here every kind is two
 * instanced draws (wood, leaves) whose instance lists follow the visitor, and everything farther than ~45 m is merged, all
 * species together, into one mesh per region. Leaves share one atlas and one material.
 *   near  < r0   full plant        mid  < r1   simplified plant        beyond   merged stand-ins, or for ground cover a few cards up to `max`
 * Lists hold only what lies roughly ahead; shadows come from a separate list of simplified plants all round (layer 1, which
 * only the near shadow camera sees) and, for the distant shadow map, from the merged stand-ins (layer 2).
 */
import * as THREE from 'three';
import type { Stage } from '../../core/Stage.ts';
import type { PlantLod } from '../../kit/Plants.ts';
import { bindGlobals, G } from '../../render/shaderlib.ts';
import { WIND } from '../../render/wind.ts';
import type { Evidence } from '../../data/types.ts';

export interface KindOpts { /** near / mid switch distance */ r0?: number; r1?: number; /** ground cover: gone beyond this */ max?: number; shadow?: boolean; ev?: Evidence; /** blocks sky light in the ambient bake */ occlude?: boolean }
export interface Put { x: number; y: number; z: number; ry: number; s: number; sy: number; c: [number, number, number]; /** ground slope, for things that lie flat */ gx: number; gz: number }
interface Kind { lods: PlantLod[]; o: KindOpts; at: Put[]; far: boolean }
interface Draw { m: THREE.InstancedMesh; k: Kind; lo: number; hi: number; all: boolean; tint: THREE.InstancedBufferAttribute | null }

const LEAF_V = (inst: boolean) => /* glsl */ `#include <common>
attribute vec4 aLeaf; uniform float uTime; uniform vec4 uWind; uniform vec2 uCut; varying float vTn; varying float vEv; varying vec3 vTint;
${inst ? 'attribute vec4 aTint;' : 'attribute vec3 aRoot; attribute vec4 aTint;'}
${WIND}`;
const LEAF_B = (inst: boolean, collapse: boolean) => /* glsl */ `#include <begin_vertex>
vEv = floor( aLeaf.z * 255.0 + 0.5 ); vTn = aLeaf.y * 2.0; vTint = aTint.rgb * 2.0;
${inst ? `vec3 hcR = instanceMatrix[ 3 ].xyz; mat3 hcI = mat3( instanceMatrix ); ${collapse ? 'float hcM = aTint.w * 255.0; if ( hcM > 0.5 ) transformed *= 1.0 - smoothstep( hcM * 0.7, hcM, distance( hcR.xz, cameraPosition.xz ) );' : ''}
vec3 hcW = ttWind( hcR + hcI * transformed, aLeaf.x * min( 1.0, 0.25 + position.y * 0.12 + aLeaf.x * 0.5 ) * 1.25, hcR ); transformed += transpose( hcI ) * hcW / max( dot( hcI[ 1 ], hcI[ 1 ] ), 1e-4 );`
  : `${collapse ? 'if ( distance( aRoot.xz, cameraPosition.xz ) < uCut.x ) transformed = vec3( aRoot.x, -50.0, aRoot.z ); else' : ''} transformed += ttWind( transformed, aLeaf.x * 0.8, aRoot );`}`;

export class Grove {
  private kinds: Kind[] = []; private mat: THREE.MeshStandardMaterial; private matFar: THREE.MeshStandardMaterial; private depth: THREE.MeshDepthMaterial; private depthFar: THREE.MeshDepthMaterial; private group = new THREE.Group(); private last = new THREE.Vector3(1e9, 0, 0); private lastYaw = 9; private mm = new THREE.Matrix4(); tris = 0;
  /** distance at which the merged stand-ins take over */
  readonly cut = 44; private buf: Draw[] = []; /** everything that follows the visitor; the river mirror leaves it out */ readonly follow = new THREE.Group(); private scale = 1;
  constructor(private s: Stage, private map: THREE.Texture) {
    const mk = (inst: boolean) => {
      const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.78, metalness: 0, alphaToCoverage: s.plants.msaa }); m.defines = { ...m.defines, TT_TRANSLUCENT: '1.15', TT_EVI: '( vEv )' }; m.userData.uCut = { value: new THREE.Vector2(inst ? 1e6 : this.cut, 1e7) };
      m.onBeforeCompile = (q: any) => { bindGlobals(q, m); q.uniforms.uTime = G.uTime; q.uniforms.uWind = G.uWind; q.uniforms.uCut = m.userData.uCut; q.vertexShader = q.vertexShader.replace('#include <common>', LEAF_V(inst)).replace('#include <begin_vertex>', LEAF_B(inst, true));
        q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTn; varying float vEv; varying vec3 vTint;').replace('#include <map_fragment>', `vec4 tx = texture2D( map, vMapUv ); float hcL = max( 0.0, log2( max( length( dFdx( vMapUv ) ), length( dFdy( vMapUv ) ) ) * 2048.0 ) ); tx.a = min( 1.0, tx.a * ( 1.0 + hcL * ${inst ? '0.26' : '0.34'} ) ); diffuseColor *= vec4( tx.rgb * vTn * vTint * 0.74, tx.a );`).replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularF90 = 0.18; material.specularColor *= 0.55; material.specularColorBlended *= 0.55;'); };
      m.customProgramCacheKey = () => 'hc-leaf' + inst; return m;
    };
    this.mat = mk(true); this.matFar = mk(false);
    const dp = (inst: boolean) => { const d = new THREE.MeshDepthMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide }); const uC = { value: new THREE.Vector2(1e6, 1e7) }; d.userData.uCut = uC; d.onBeforeCompile = (q: any) => { q.uniforms.uTime = G.uTime; q.uniforms.uWind = G.uWind; q.uniforms.uCut = uC; q.vertexShader = q.vertexShader.replace('#include <common>', LEAF_V(inst)).replace('#include <begin_vertex>', LEAF_B(inst, false)); }; d.customProgramCacheKey = () => 'hc-leafd' + inst; return d; };
    this.depth = dp(true); this.depthFar = dp(false); s.add(this.group, () => { this.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); (m as any).isInstancedMesh && (m as any).dispose(); }); for (const m of [this.mat, this.matFar, this.depth, this.depthFar]) m.dispose(); map.dispose(); });
  }
  kind(lods: PlantLod[], o: KindOpts = {}) { const k: Kind = { lods, o: { r0: 22, r1: this.cut, shadow: true, ev: 'C', ...o }, at: [], far: !o.max }; const e = 'ABCD'.indexOf(k.o.ev) + 1; for (const l of lods) if (l.leaf) { const a = l.leaf.getAttribute('aLeaf') as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) (a.array as Uint8Array)[i * 4 + 2] = e; } this.kinds.push(k); return k; }
  put(k: Kind, x: number, y: number, z: number, o: { ry?: number; s?: number; sy?: number; c?: [number, number, number]; gx?: number; gz?: number } = {}) { k.at.push({ x, y, z, ry: o.ry ?? 0, s: o.s ?? 1, sy: o.sy ?? 1, c: o.c ?? [1, 1, 1], gx: o.gx ?? 0, gz: o.gz ?? 0 }); }
  private matrix(p: Put, m: THREE.Matrix4) { const c = Math.cos(p.ry) * p.s, n = Math.sin(p.ry) * p.s; return m.set(c, 0, n, p.x, 0, p.s * p.sy, 0, p.y, -n, 0, c, p.z, 0, 0, 0, 1); }

  finish() {
    const s = this.s; this.scale = Math.min(1, 0.55 + s.plants.density * 0.65); const regions = new Map<string, { k: Kind; p: Put }[]>();
    for (const k of this.kinds) {
      if (!k.at.length) continue; if (k.o.max) k.at = k.at.filter((_, i) => (i * 0.61803) % 1 < s.plants.density * 1.4);
      const max = k.o.max ? k.o.max * this.scale : 0, r1 = Math.min(k.o.r1, max || this.cut); const steps: [number, number, number][] = [[0, -1, k.o.r0], [1, k.o.r0, r1]]; if (max > r1) steps.push([2, r1, max]);
      const add = (geo: THREE.BufferGeometry, leaf: boolean, lo: number, hi: number, shadow: boolean) => {
        if (!geo) return; const cap = k.at.length; const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(geo.attributes)) g.setAttribute(n, a); g.setIndex(geo.index); g.boundingSphere = geo.boundingSphere; let tint: THREE.InstancedBufferAttribute = null; if (leaf) { tint = new THREE.InstancedBufferAttribute(new Uint8Array(cap * 4), 4, true); tint.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aTint', tint); }
        const m = new THREE.InstancedMesh(g, leaf ? this.mat : s.mats.material, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = !shadow; m.castShadow = shadow; if (shadow) m.layers.set(1); if (leaf) m.customDepthMaterial = this.depth; this.follow.add(m); this.buf.push({ m, k, lo, hi, all: shadow, tint });
      };
      for (const [l, lo, hi] of steps) { add(k.lods[l].wood, false, lo, hi, false); add(k.lods[l].leaf, true, lo, hi, false); }
      if (k.o.shadow) { const reach = k.o.max ? 10 : k.o.r0 < 20 ? 20 : 38; add(k.lods[1].wood, false, -1, reach, true); add(k.lods[1].leaf, true, -1, reach, true); }
      if (k.far) for (const p of k.at) { const key = Math.floor(p.x / 96) + ',' + Math.floor((p.z + 40) / 96); (regions.get(key) ?? regions.set(key, []).get(key)).push({ k, p }); }
      // what blocks the sky for the ambient bake: half of the coarse leaf cards, plus trunks
      if (k.o.occlude !== false && k.far) for (const [geo, half] of [[k.lods[2].leaf, true], [k.lods[1].wood, false]] as const) { const near = k.at.filter(p => p.x > -130 && p.x < 180 && p.z > -118 && p.z < 126); if (!geo || !near.length) continue; let g: THREE.BufferGeometry = geo; if (half) { g = new THREE.BufferGeometry(); g.setAttribute('position', geo.getAttribute('position')); const ix = geo.index.array, keep: number[] = []; for (let c = 0; c < ix.length; c += 6) if ((c / 6) % 5 < 2) keep.push(...Array.from(ix.slice(c, c + 6))); g.setIndex(keep); } const oc = new THREE.InstancedMesh(g, s.mats.material, near.length); near.forEach((p, i) => oc.setMatrixAt(i, this.matrix(p, this.mm))); oc.frustumCulled = false; s.occ.add(oc); }
    }
    this.group.add(this.follow); for (const list of regions.values()) this.region(list);
    const cull = s.cull.bind(s); s.cull = cam => { cull(cam); this.update(cam); }; // once per frame, before the shadow maps
  }
  private region(list: { k: Kind; p: Put }[]) {
    let V = 0, I = 0; for (const { k } of list) { const g = k.lods[2].leaf; if (!g) continue; V += g.getAttribute('position').count; I += g.index.count; } if (!V) return; const P = new Float32Array(V * 3), N = new Int8Array(V * 4), U = new Uint16Array(V * 2), L = new Uint8Array(V * 4), T = new Uint8Array(V * 4), R = new Float32Array(V * 3), X = V < 65536 ? new Uint16Array(I) : new Uint32Array(I); let v = 0, n = 0;
    for (const { k, p } of list) { const g = k.lods[2].leaf; if (!g) continue; const a = g.getAttribute('position').array, b = g.getAttribute('normal').array, u = g.getAttribute('uv').array, l = g.getAttribute('aLeaf').array, ix = g.index.array, c = Math.cos(p.ry), q = Math.sin(p.ry), m = a.length / 3; for (let i = 0; i < ix.length; i++) X[n++] = ix[i] + v; for (let i = 0; i < m; i++, v++) { const x = a[i * 3] * p.s, y = a[i * 3 + 1] * p.s * p.sy, z = a[i * 3 + 2] * p.s; P[v * 3] = p.x + x * c + z * q; P[v * 3 + 1] = p.y + y; P[v * 3 + 2] = p.z - x * q + z * c; const nx = b[i * 4], nz = b[i * 4 + 2]; N[v * 4] = nx * c + nz * q; N[v * 4 + 1] = b[i * 4 + 1]; N[v * 4 + 2] = -nx * q + nz * c; U[v * 2] = u[i * 2] * 65535; U[v * 2 + 1] = u[i * 2 + 1] * 65535; for (let j = 0; j < 4; j++) L[v * 4 + j] = l[i * 4 + j]; for (let j = 0; j < 3; j++) T[v * 4 + j] = Math.min(255, p.c[j] * 127); R[v * 3] = p.x; R[v * 3 + 1] = p.y; R[v * 3 + 2] = p.z; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); g.setAttribute('aLeaf', new THREE.BufferAttribute(L, 4, true)); g.setAttribute('aTint', new THREE.BufferAttribute(T, 4, true)); g.setAttribute('aRoot', new THREE.BufferAttribute(R, 3)); g.setIndex(new THREE.BufferAttribute(X, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); this.tris += I / 3;
    const m = new THREE.Mesh(g, this.matFar); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'far wood'; this.group.add(m);
    // the distant shadow map is redrawn only now and then, so it always gets the whole stand in coarse form (layer 2)
    if (Math.hypot(g.boundingSphere.center.x - 15, g.boundingSphere.center.z + 30) < 250) { const sh = new THREE.Mesh(g, this.matFar); sh.customDepthMaterial = this.depthFar; sh.castShadow = true; sh.layers.set(2); sh.matrixAutoUpdate = false; this.group.add(sh); }
  }
  private f = new THREE.Vector3(0, 0, -1);
  private update(cam: THREE.Camera) {
    const c = cam.position; this.f.set(0, 0, -1).applyQuaternion(cam.quaternion); const yaw = Math.atan2(this.f.x, this.f.z); let dy = Math.abs(yaw - this.lastYaw); if (dy > Math.PI) dy = 2 * Math.PI - dy; if (Math.hypot(c.x - this.last.x, c.z - this.last.z) < 0.8 && dy < 0.12) return; this.last.copy(c); this.lastYaw = yaw;
    const fx = this.f.x, fz = this.f.z, fl = Math.hypot(fx, fz) || 1; const flat = fl > 0.5; // steep looks down: no direction test
    for (const { m, k, lo, hi, all, tint } of this.buf) {
      const arr = m.instanceMatrix.array as Float32Array, ta = tint?.array as Uint8Array, mx = k.o.max ? Math.min(255, k.o.max * this.scale) : 0, rim = k.o.max ? 2.5 : 9; let n = 0;
      for (const p of k.at) { const dx = p.x - c.x, dz = p.z - c.z; if (dx > hi || dx < -hi || dz > hi || dz < -hi) continue; const d = Math.sqrt(dx * dx + dz * dz); if (d <= lo || d > hi) continue; if (!all && flat && d > 4 && (dx * fx + dz * fz) / fl < d * 0.42 - rim) continue;
        const q = Math.cos(p.ry) * p.s, r = Math.sin(p.ry) * p.s, o = n * 16; arr[o] = q; arr[o + 1] = p.gx * q - p.gz * r; arr[o + 2] = -r; arr[o + 3] = 0; arr[o + 4] = 0; arr[o + 5] = p.s * p.sy; arr[o + 6] = 0; arr[o + 7] = 0; arr[o + 8] = r; arr[o + 9] = p.gx * r + p.gz * q; arr[o + 10] = q; arr[o + 11] = 0; arr[o + 12] = p.x; arr[o + 13] = p.y; arr[o + 14] = p.z; arr[o + 15] = 1; if (ta) { ta[n * 4] = p.c[0] * 127; ta[n * 4 + 1] = p.c[1] * 127; ta[n * 4 + 2] = p.c[2] * 127; ta[n * 4 + 3] = mx; } n++; }
      m.count = n; m.visible = n > 0; if (!n) continue; const im = m.instanceMatrix; im.clearUpdateRanges(); im.addUpdateRange(0, n * 16); im.needsUpdate = true; if (tint) { tint.clearUpdateRanges(); tint.addUpdateRange(0, n * 4); tint.needsUpdate = true; }
    }
  }
}
