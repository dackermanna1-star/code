/**
 * Baked lighting. scripts/bake-museum.mjs exports the building from the running page, path-traces it offline and writes
 *   public/museum/light.bin   lightmap coordinates, per-vertex light, light volume
 *   public/museum/light.ktx2  the lightmap
 * All values are outgoing radiance of a white matt surface (irradiance / π), stored as square roots.
 */
import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { bindGlobals } from '../render/shaderlib.ts';
import type { MaterialSet } from '../render/MaterialSet.ts';
import type { Stage } from '../core/Stage.ts';

const blank3 = new THREE.Data3DTexture(new Uint8Array([90, 90, 90, 255]), 1, 1, 1); blank3.needsUpdate = true;
const blank2 = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255]), 1, 1); blank2.needsUpdate = true;
export const L = {
  uLm: { value: blank2 as THREE.Texture }, uLmK: { value: 1 },
  /** slabs along y: mean, then x, y, z gradient */
  uVol: { value: blank3 as THREE.Data3DTexture }, uVolMin: { value: new THREE.Vector3() }, uVolInv: { value: new THREE.Vector3(1, 1, 1) }, uVolN: { value: new THREE.Vector4(1, 1, 1, 0) }, uVolK: { value: 1 },
  /** mean light where the current reflection probe was taken */
  uProbeE: { value: 1 },
  tMir: { value: null as THREE.Texture }, uMir: { value: new THREE.Matrix4() }, uMirOn: { value: 0 },
};
const FRAG = /* glsl */ `
uniform sampler2D uLm; uniform float uLmK; uniform highp sampler3D uVol; uniform vec3 uVolMin, uVolInv; uniform vec4 uVolN; uniform float uVolK, uProbeE; uniform sampler2D tMir; uniform mat4 uMir; uniform float uMirOn;
#ifdef TT_LM
varying vec2 vLm;
#endif
#ifdef TT_VC
varying vec3 vLit;
#endif
vec4 ttSlab( vec3 q, float s ) { float y = clamp( q.y, 0.5 / uVolN.y, 1.0 - 0.5 / uVolN.y ); return texture( uVol, vec3( q.x, ( y + s ) * 0.25, q.z ) ); }
vec3 ttE; float ttLoc;
void ttBaked( vec3 p, vec3 gn, vec3 n, vec3 r, float rough, inout vec3 irr, inout vec3 rad ) {
  vec3 q = ( p + gn * 0.35 - uVolMin ) * uVolInv; vec3 a = ttSlab( q, 0.0 ).rgb; a = a * a * uVolK; mat3 g = mat3( ttSlab( q, 1.0 ).rgb * 2.0 - 1.0, ttSlab( q, 2.0 ).rgb * 2.0 - 1.0, ttSlab( q, 3.0 ).rgb * 2.0 - 1.0 );
  vec3 dir = ( g[ 0 ] * n.x + g[ 1 ] * n.y + g[ 2 ] * n.z ); vec3 E = a * max( 1.0 + dir, 0.06 );
  #ifdef TT_LM
    vec3 lm = texture2D( uLm, vLm ).rgb; lm = lm * lm * uLmK; vec3 g0 = g[ 0 ] * gn.x + g[ 1 ] * gn.y + g[ 2 ] * gn.z; E = lm * clamp( ( 1.0 + dir ) / max( 1.0 + g0, 0.15 ), 0.45, 1.9 );
  #endif
  #ifdef TT_VC
    vec3 g0 = g[ 0 ] * gn.x + g[ 1 ] * gn.y + g[ 2 ] * gn.z; E = vLit * vLit * clamp( ( 1.0 + dir ) / max( 1.0 + g0, 0.15 ), 0.45, 1.9 );
  #endif
  ttE = E; irr = E * PI;
  float l = dot( a, vec3( 0.3, 0.6, 0.1 ) ); vec3 tint = a / max( l, 1e-4 ); vec3 rd = g[ 0 ] * r.x + g[ 1 ] * r.y + g[ 2 ] * r.z; vec3 soft = a * max( 1.0 + rd * 1.6, 0.0 ); float occ = smoothstep( 0.0, 0.5, dot( E, vec3( 0.34 ) ) / max( l, 1e-4 ) );
  rad = mix( rad * clamp( l / uProbeE, 0.0, 2.5 ) * mix( vec3( 1.0 ), tint, 0.4 ), soft, smoothstep( 0.25, 0.75, rough ) ) * mix( 1.0, occ, 0.7 );
  if ( uMirOn > 0.5 && abs( p.y ) < 0.03 && gn.y > 0.9 ) { vec4 m = uMir * vec4( p + vec3( n.x - gn.x, 0.0, n.z - gn.z ) * 0.5, 1.0 ); vec2 uv = m.xy / m.w * 0.5 + 0.5; float lod = clamp( rough * 7.5, 0.0, 5.5 ); rad = mix( textureLod( tMir, clamp( uv, 0.003, 0.997 ), lod ).rgb, rad, smoothstep( 0.45, 0.7, rough ) ); }
}
`;
function patch(s: any, kind: 'lm' | 'vc' | 'vol') {
  Object.assign(s.uniforms, L); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${kind === 'lm' ? 'attribute vec2 aLm; varying vec2 vLm;' : kind === 'vc' ? 'attribute vec3 aLit; varying vec3 vLit;' : ''}`).replace('#include <fog_vertex>', `#include <fog_vertex>\n${kind === 'lm' ? 'vLm = aLm;' : kind === 'vc' ? 'vLit = aLit;' : ''}`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n#define TT_BAKED\n#define TT_NO_WET\n${kind === 'lm' ? '#define TT_LM' : kind === 'vc' ? '#define TT_VC' : ''}`).replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>\n${FRAG}`);
}
/** the shared building material, reading the lightmap or per-vertex light */
export function uberBaked(m: MaterialSet, kind: 'lm' | 'vc' | 'vol') { const t = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }); t.onBeforeCompile = (s: any) => { bindGlobals(s, t); m.patch(s); patch(s, kind); }; t.customProgramCacheKey = () => 'tt-uber-' + kind; t.userData.uber = true; return t; }
/** any standard material: objects, signs, glass */
export function bake(t: THREE.MeshStandardMaterial, kind: 'vc' | 'vol') { t.onBeforeCompile = (s: any) => { bindGlobals(s, t); patch(s, kind); }; t.customProgramCacheKey = () => 'tt-baked-' + kind; t.needsUpdate = true; return t; }

interface Head { version: number; lm: { n: number; v: [number, number]; i: [number, number]; uv: [number, number] }[]; lmK: number; vc: Record<string, { n: number; at: number; k: number }>; vol: { min: number[]; n: number[]; cell: number; at: number; k: number; data: [number, number] } }
export class BakedLight {
  head: Head = null; private buf: ArrayBuffer = null; ok = false; private base = 0;
  async load(r: THREE.WebGLRenderer) {
    try {
      const f = await fetch('museum/light.bin'); if (!f.ok || !(f.headers.get('content-type') ?? '').match(/octet|bin|^$/)) return false; this.buf = await f.arrayBuffer(); const n = new DataView(this.buf).getUint32(0, true); this.head = JSON.parse(new TextDecoder().decode(new Uint8Array(this.buf, 4, n))); this.base = 4 + n; const k = new KTX2Loader().setTranscoderPath('basis/').detectSupport(r); const t = await k.loadAsync('museum/light.ktx2'); k.dispose(); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.mipmaps.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; L.uLm.value = t; L.uLmK.value = this.head.lmK;
      const v = this.head.vol, [x, y, z] = v.n; const d = new THREE.Data3DTexture(new Uint8Array(this.buf, this.base + v.data[0], v.data[1]), x, y * 4, z); d.format = THREE.RGBAFormat; d.minFilter = d.magFilter = THREE.LinearFilter; d.unpackAlignment = 1; d.needsUpdate = true; L.uVol.value = d; L.uVolMin.value.fromArray(v.min); L.uVolInv.value.set(1 / (x * v.cell), 1 / (y * v.cell), 1 / (z * v.cell)); L.uVolN.value.set(x, y, z, 0); L.uVolK.value = v.k; return this.ok = true;
    } catch (e) { console.warn('museum light not available', e); return false; }
  }
  /** give a building chunk its lightmap coordinates */
  chunk(g: THREE.BufferGeometry, i: number) { const h = this.ok && this.head.lm[i]; if (!h || h.n !== g.getAttribute('position').count) return false; const map = new Uint32Array(this.buf, this.base + h.v[0], h.v[1]), idx = new Uint32Array(this.buf, this.base + h.i[0], h.i[1]), uv = new Uint16Array(this.buf, this.base + h.uv[0], h.uv[1]); for (const k of Object.keys(g.attributes)) { const a = g.getAttribute(k) as THREE.BufferAttribute, s = a.itemSize, o = new (a.array.constructor as any)(map.length * s); for (let j = 0; j < map.length; j++) for (let q = 0; q < s; q++) o[j * s + q] = a.array[map[j] * s + q]; g.setAttribute(k, new THREE.BufferAttribute(o, s, a.normalized)); } g.setAttribute('aLm', new THREE.BufferAttribute(uv, 2, true)); g.setIndex(new THREE.BufferAttribute(map.length < 65536 ? new Uint16Array(idx) : idx, 1)); return true; }
  /** per-vertex light of a mesh, by name */
  verts(g: THREE.BufferGeometry, name: string) { const h = this.ok && this.head.vc[name]; if (!h || h.n !== g.getAttribute('position').count) return false; const src = new Uint8Array(this.buf, this.base + h.at, h.n * 3), o = new Float32Array(h.n * 3), k = Math.sqrt(h.k) / 255; for (let i = 0; i < o.length; i++) o[i] = src[i] * k; g.setAttribute('aLit', new THREE.BufferAttribute(o, 3)); return true; }
  mean(p: THREE.Vector3) { if (!this.ok) return 1; const v = this.head.vol, [x, y, z] = v.n; const c = (a: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor(a))); const i = c((p.x - v.min[0]) / v.cell, x), j = c((p.y - v.min[1]) / v.cell, y), k = c((p.z - v.min[2]) / v.cell, z); const o = this.base + v.data[0] + ((k * y * 4 + j) * x + i) * 4, d = new Uint8Array(this.buf, o, 3); const q = (n: number) => (d[n] / 255) ** 2 * v.k; return Math.max(0.002, q(0) * 0.3 + q(1) * 0.6 + q(2) * 0.1); }
  dispose() { if (L.uLm.value !== blank2) L.uLm.value.dispose(); if (L.uVol.value !== blank3) L.uVol.value.dispose(); L.uLm.value = blank2; L.uVol.value = blank3; L.tMir.value = null; L.uMirOn.value = 0; this.buf = null; this.ok = false; }
}

/* ------------------------------------------------------------------ export for the offline bake */
export interface BakeMesh { kind: 'lm' | 'vc' | 'solid'; name: string; mesh: THREE.Mesh; albedo?: THREE.Color }
export function exportScene(s: Stage, list: BakeMesh[], extra: object, avg: (layer: number) => [number, number, number], glow: (layer: number) => boolean) {
  const parts: ArrayBuffer[] = [], dir: object[] = []; let at = 0; const put = (a: ArrayBufferView) => { const b = a.buffer.slice(a.byteOffset, a.byteOffset + a.byteLength) as ArrayBuffer; parts.push(b); const o = at; at += b.byteLength; const pad = (4 - at % 4) % 4; if (pad) { parts.push(new ArrayBuffer(pad)); at += pad; } return o; }; const v = new THREE.Vector3(), nm = new THREE.Matrix3(); s.scene.updateMatrixWorld(true);
  for (const b of list) { const g = b.mesh.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal'), m = b.mesh.matrixWorld; nm.getNormalMatrix(m); const P = new Float32Array(p.count * 3), N = new Float32Array(p.count * 3), C = new Uint8Array(p.count * 4); const col = g.getAttribute('color'), lay = g.getAttribute('aLayer'); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P, i * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(N, i * 3); let r = 0.5, gg = 0.5, bb = 0.5; if (lay && col) { const l = lay.getX(i), a = avg(l), e = glow(l); r = e ? 0.8 : col.getX(i) ** 2 * 4 * a[0]; gg = e ? 0.8 : col.getY(i) ** 2 * 4 * a[1]; bb = e ? 0.8 : col.getZ(i) ** 2 * 4 * a[2]; } else if (b.albedo) { r = b.albedo.r; gg = b.albedo.g; bb = b.albedo.b; } C.set([r, gg, bb].map(x => Math.min(255, Math.round(Math.sqrt(Math.min(1, x)) * 255))), i * 4); C[i * 4 + 3] = 255; } const I = new Uint32Array(g.index ? g.index.array : Array.from({ length: p.count }, (_, i) => i)); dir.push({ kind: b.kind, name: b.name, n: p.count, m: I.length, pos: put(P), nor: put(N), col: put(C), idx: put(I) }); }
  const head = new TextEncoder().encode(JSON.stringify({ meshes: dir, ...extra })); const pad = (4 - head.length % 4) % 4; const h2 = new Uint8Array(head.length + pad).fill(32); h2.set(head); return new Blob([new Uint32Array([h2.length]), h2, ...parts]);
}
