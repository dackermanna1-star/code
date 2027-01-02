/**
 * Bark of the coal-forest trees. No photo scan shows lycopsid leaf cushions, so the patterns are generated at true size from
 * published measurements (dossier §3.2) into one small texture array: R = tone, G/B = surface normal, A = leaf-scar mask.
 * All trunks, logs, roots and stems of the world are merged per cell with two levels of detail and share one material.
 */
import * as THREE from 'three';
import type { Stage } from '../../core/Stage.ts';
import { bindGlobals } from '../../render/shaderlib.ts';
import { clamp, rng, smoothstep } from '../../kit/noise.ts';

export const BARK = { lepido: 0, phloios: 1, sigil: 2, syringo: 3, para: 4, fissure: 5, dead: 6, char: 7, calam: 8, stig: 9 } as const;
export type BarkId = keyof typeof BARK;
const S = 512, N = 10; /** one tile is 25 cm */ export const TILE = 0.25;
/** furrow, surface, leaf scar. Colours are conjecture (grade D), after living clubmosses. */
const PAL: [string, string, string][] = [['#2a241b', '#84795a', '#a3936c'], ['#231d15', '#776b4f', '#9c8c67'], ['#2b251c', '#7f775b', '#9a8d6a'], ['#3a3226', '#857a62', '#5a4f3d'], ['#2c261c', '#7c7355', '#9a8c68'], ['#1f1a14', '#6d6350', '#7d725c'], ['#4a4438', '#968c78', '#968c78'], ['#060505', '#25221f', '#4b4844'], ['#4e5430', '#8c9a5c', '#c3c795'], ['#2b2219', '#6f5d45', '#94805f']];

const ih = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** tileable value noise, p × q cells per tile, −1…1 */
function pn(u: number, v: number, p: number, q: number, s: number) { const x = u * p, y = v * q, i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const m = (k: number, n: number) => ((k % n) + n) % n; const A = ih(m(i, p), m(j, q), s), B = ih(m(i + 1, p), m(j, q), s), C = ih(m(i, p), m(j + 1, q), s), D = ih(m(i + 1, p), m(j + 1, q), s); return (A + (B - A) * a + (C - A) * b + (A - B - C + D) * a * b) * 2 - 1; }
const mod = (a: number, n: number) => ((a % n) + n) % n;
/** which rhombic cell of a staggered lattice, and where inside it (−.5…+.5) */
function rhomb(a: number, b: number, nx: number, ny: number, o: number[]) { let i = Math.round(a), j = Math.round(b), dx = a - i, dy = b - j, k = 0; if (Math.abs(dx) + Math.abs(dy) > 0.5) { i = Math.floor(a); j = Math.floor(b); dx = a - i - 0.5; dy = b - j - 0.5; k = 1; } o[0] = dx; o[1] = dy; o[2] = Math.abs(dx) + Math.abs(dy); o[3] = ih(mod(i, nx), mod(j, ny), 11 + k); }
const q = [0, 0, 0, 0]; const lerp1 = (a: number, b: number, t: number) => a + (b - a) * t;
/** height 0–1, tone 0–1, scar 0–1; second entry = relief in millimetres */
const LAYERS: [(u: number, v: number, o: number[]) => void, number][] = [
  // Lepidodendron: upright pointed cushions 12.5 × 31 mm with the scar in the upper third and a keel below it
  [(u, v, o) => { rhomb(u * 20 + 0.13 * Math.sin(v * 16 * Math.PI), v * 8, 20, 8, q); const [dx, dy, e, id] = q; let h = smoothstep(0.5, 0.37, e) * (0.72 + 0.28 * (1 - 2 * e)); const ke = Math.exp(-((dx / 0.045) ** 2)) * smoothstep(0.1, 0, dy) * smoothstep(-0.44, -0.3, dy); h += ke * 0.13; if (dy < 0.06) h += 0.05 * Math.sin(dy * 95) * Math.exp(-((dx / 0.13) ** 2)) * smoothstep(0.45, 0.3, e); const s = Math.abs(dx) / 0.19 + Math.abs(dy - 0.17) / 0.085; const sc = smoothstep(1.05, 0.85, s); h += sc * 0.16 - 0.12 * smoothstep(0.25, 0, Math.abs(s - 1.2)); const dot = Math.exp(-((dx / 0.02) ** 2) - ((dy - 0.16) / 0.012) ** 2); h -= dot * 0.2; o[0] = h; o[1] = 0.12 + 0.72 * smoothstep(0.5, 0.36, e) + (id - 0.5) * 0.24 + ke * 0.1 - dot * 0.3; o[2] = sc; }, 2.6],
  // Lepidophloios: shingles wider than high, overlapping downward, scar near the lower edge
  [(u, v, o) => { rhomb(u * 9 + 0.05 * Math.sin(v * 24 * Math.PI), v * 11, 9, 11, q); const [dx, dy, e, id] = q; let h = 0.12 + 0.88 * smoothstep(0.5, -0.42, dy + 0.35 * dx * dx); h *= dy < 0 ? smoothstep(0.5, 0.455, e) : 1; const s = Math.abs(dx) / 0.16 + Math.abs(dy + 0.24) / 0.075; const sc = smoothstep(1.05, 0.85, s); h += sc * 0.07 - 0.1 * smoothstep(0.3, 0, Math.abs(s - 1.25)); const d3 = [-0.06, 0, 0.06].reduce((a, c) => a + Math.exp(-(((dx - c) / 0.014) ** 2) - ((dy + 0.24) / 0.018) ** 2), 0); o[0] = h - d3 * 0.1; o[1] = 0.1 + 0.72 * Math.pow(h, 0.8) + (id - 0.5) * 0.25 + 0.06 * pn(u, v, 90, 40, 5) - d3 * 0.3; o[2] = sc; }, 3.4],
  // Sigillaria scutellata: ribs 12.5 mm, shield-shaped scars every 18 mm, neighbouring ribs half a step apart
  [(u, v, o) => { const w = 0.07 * Math.sin(v * 28 * Math.PI); const a0 = u * 20, i0 = Math.floor(a0); const a = a0 + (i0 % 2 ? w : -w) * Math.sin((a0 - i0) * Math.PI); const i = Math.floor(a), dx = a - i - 0.5, b = v * 14 + (i & 1) * 0.5, j = Math.round(b), dy = b - j; const rib = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(dx) * 2, 2.6)), 0.6); const nt = 0.07 * Math.exp(-((dx / 0.07) ** 2)); const s = Math.pow(Math.abs(dx) / (dy > 0 ? 0.3 : 0.35), 2.2) + Math.pow(Math.abs(dy + 0.02) / (dy > 0 ? 0.25 - nt : 0.27), 2.2); const sc = smoothstep(1.1, 0.85, s); let h = rib * 0.8 + sc * 0.12 - 0.12 * smoothstep(0.35, 0, Math.abs(s - 1.35)) * rib; const d3 = Math.exp(-((dx / 0.035) ** 2) - ((dy - 0.05) / 0.03) ** 2) + [-1, 1].reduce((p, c) => p + Math.exp(-(((dx - c * 0.12) / 0.03) ** 2) - ((dy - 0.04) / 0.06) ** 2), 0); h += 0.05 * Math.sin(dy * 50) * smoothstep(0.2, 0.34, Math.abs(dy)) * rib; const id = ih(i % 20, mod(j, 14), 3); o[0] = h - d3 * 0.14; o[1] = 0.06 + 0.78 * smoothstep(0, 0.75, rib) + (id - 0.5) * 0.18 - d3 * 0.3; o[2] = sc; }, 4.2],
  // Sigillaria where the outer bark has gone ("Syringodendron"): smooth ribs with paired ovals
  [(u, v, o) => { const a = u * 20 + 0.1 * pn(u, v, 10, 4, 9), i = Math.floor(a), dx = a - i - 0.5, b = v * 14 + (i & 1) * 0.5, dy = b - Math.round(b); const rib = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(dx) * 2, 3)), 0.55); const ov = [-1, 1].reduce((p, c) => p + smoothstep(1.2, 0.7, ((dx - c * 0.12) / 0.075) ** 2 + (dy / 0.2) ** 2), 0); const f = pn(u, v, 120, 6, 4); o[0] = rib * 0.8 - ov * 0.16 + f * 0.05; o[1] = 0.15 + 0.65 * rib + f * 0.12 + 0.15 * pn(u, v, 20, 3, 6); o[2] = ov; }, 3.2],
  // Paralycopodites: small cushions 5.7 × 8 mm
  [(u, v, o) => { rhomb(u * 44 + 0.1 * Math.sin(v * 30 * Math.PI), v * 30, 44, 30, q); const [dx, dy, e, id] = q; const s = Math.abs(dx) / 0.2 + Math.abs(dy - 0.12) / 0.13; const sc = smoothstep(1.1, 0.8, s); o[0] = smoothstep(0.5, 0.3, e) * 0.8 + sc * 0.2; o[1] = 0.15 + 0.65 * smoothstep(0.5, 0.32, e) + (id - 0.5) * 0.24 + 0.1 * pn(u, v, 9, 5, 2); o[2] = sc; }, 1.5],
  // old base: cushions torn apart by interlacing vertical fissures
  [(u, v, o) => { const w = 1.4 * pn(u, v, 5, 3, 21) + 0.5 * pn(u, v, 11, 7, 22); const x = u * 12 + w; const f = Math.abs(mod(x, 1) - 0.5) * 2; const id = Math.floor(x); const gap = smoothstep(0.96, 0.6 + 0.2 * pn(u, v, 7, 9, 23), f); const br = smoothstep(0.02, 0.1, Math.abs(mod(v * 3 + ih(mod(id, 12), 1, 5), 1) - 0.5)); rhomb(u * 20, v * 5, 20, 5, q); const cu = smoothstep(0.5, 0.3, q[2]); const h = gap * (0.55 + 0.45 * br) * (0.8 + 0.2 * cu); o[0] = h + 0.06 * pn(u, v, 70, 20, 8); o[1] = 0.06 + 0.75 * h + 0.16 * pn(u, v, 12, 6, 24) + 0.08 * pn(u, v, 90, 30, 25); o[2] = cu * 0.3 * gap; }, 7],
  // dead and weathered: fibrous, grey, long splits
  [(u, v, o) => { const f = 0.5 * pn(u, v, 128, 5, 31) + 0.35 * pn(u, v, 54, 3, 32) + 0.25 * pn(u, v, 20, 2, 33); const x = u * 7 + 0.9 * pn(u, v, 6, 2, 34); const sp = smoothstep(0.0, 0.09, Math.abs(mod(x, 1) - 0.5) + 0.05 * (pn(u, v, 5, 4, 36) + 0.4)); o[0] = (0.6 + f * 0.35) * sp; o[1] = (0.55 + f * 0.4 + 0.22 * pn(u, v, 6, 4, 35)) * (0.25 + 0.75 * sp); o[2] = 0; }, 2.4],
  // charcoal: cubical checks a few millimetres to 2 cm across, deepest cracks along the grain
  [(u, v, o) => { const x = u * 15 + 0.9 * pn(u, v, 7, 5, 41) + 0.3 * pn(u, v, 20, 16, 47), i = Math.floor(x); const fx = Math.abs(x - i - 0.5) * 2; const y = v * 11 + 0.8 * ih(mod(i, 15), 3, 42) + 0.5 * pn(u, v, 9, 9, 43) + 0.25 * pn(u, v, 24, 20, 48), j = Math.floor(y); const fy = Math.abs(y - j - 0.5) * 2; const id = ih(mod(i, 15), mod(j, 11), 44), w = 0.5 + 0.5 * ih(mod(i, 15), 7, 49); const h = smoothstep(1, 0.8, fx) * lerp1(1, smoothstep(1, 0.86, fy), w); o[0] = h * (0.82 + 0.18 * id) + 0.07 * pn(u, v, 90, 14, 45); o[1] = h * (0.3 + 0.3 * id) + 0.2 * pn(u, v, 110, 12, 46) + 0.16 * pn(u, v, 6, 5, 50); o[2] = h * smoothstep(0.86, 1, id) * 0.5; }, 2.6],
  // Calamites, living surface: smooth and green with faint ribs; a pale ring and a slight pinch at every joint
  [(u, v, o) => { const b = v * 2, j = Math.floor(b + 0.5), d = b - j; const r = 0.5 + 0.5 * Math.cos((u * 48 + (j & 1) * 0.5) * Math.PI * 2); const jn = Math.exp(-((d / 0.028) ** 2)), ab = Math.exp(-(((d - 0.05) / 0.03) ** 2)); o[0] = 0.55 + 0.1 * r + ab * 0.28 - jn * 0.3; o[1] = 0.5 + 0.12 * r + 0.25 * pn(u, v, 10, 6, 51) - jn * 0.5 - 0.25 * smoothstep(0, -0.45, d) * 0.5; o[2] = ab * 0.8; }, 1.7],
  // Stigmaria: round rootlet scars in a regular lattice on wrinkled bark
  [(u, v, o) => { rhomb(u * 16, v * 9, 16, 9, q); const rr = Math.hypot(q[0] * 15.6, q[1] * 27.8); const rim = Math.exp(-(((rr - 2.9) / 0.7) ** 2)), pit = smoothstep(2.4, 1.6, rr), bud = Math.exp(-((rr / 0.55) ** 2)); const w = 0.5 * pn(u, v, 60, 9, 61) + 0.4 * pn(u, v, 26, 5, 62); o[0] = 0.5 + 0.18 * w + rim * 0.4 - pit * 0.25 + bud * 0.3; o[1] = 0.5 + 0.25 * w + rim * 0.2 - pit * 0.35 + 0.15 * pn(u, v, 8, 5, 63); o[2] = smoothstep(3.1, 2.4, rr) * 0.6; }, 2.2],
];

function makeArray() {
  const data = new Uint8Array(S * S * 4 * N), o = [0, 0, 0], h = new Float32Array(S * S), mm = TILE * 1000 / S;
  LAYERS.forEach(([f, relief], l) => { const b = l * S * S * 4; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { f(x / S, y / S, o); const k = y * S + x; h[k] = o[0]; data[b + k * 4] = clamp(o[1]) * 255; data[b + k * 4 + 3] = clamp(o[2]) * 255; } const g = relief / (2 * mm); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = y * S + x; const gx = (h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S]) * g, gy = (h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x]) * g; const w = 1 / Math.hypot(gx, gy, 1); data[b + k * 4 + 1] = 127.5 - gx * w * 127; data[b + k * 4 + 2] = 127.5 - gy * w * 127; } });
  const t = new THREE.DataArrayTexture(data, S, S, N); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

function makeMaterial(tex: THREE.Texture, ev: string, side: THREE.Side = THREE.FrontSide) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side }); m.userData.evidence = ev;
  const pal = PAL.flatMap(p => p.map(c => { const k = new THREE.Color(c); return new THREE.Vector3(k.r, k.g, k.b); }));
  m.onBeforeCompile = (s: any) => {
    bindGlobals(s, m); s.uniforms.uBk = { value: tex }; s.uniforms.uPal = { value: pal };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aBu; attribute vec4 aB; flat varying vec2 vLay; varying vec2 vAge; varying vec2 vBu;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vLay = floor( aB.xy * 255.0 + 0.5 ); vAge = aB.zw; vBu = aBu;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      flat varying vec2 vLay; varying vec2 vAge; varying vec2 vBu; uniform highp sampler2DArray uBk; uniform vec3 uPal[ ${N * 3} ]; vec2 bkN; float bkR;
      mat3 bkTBN( vec3 eye, vec3 n, vec2 uv ) { vec3 q0 = dFdx( eye ), q1 = dFdy( eye ); vec2 s0 = dFdx( uv ), s1 = dFdy( uv ); vec3 a = cross( q1, n ), b = cross( n, q0 ); vec3 T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max( dot( T, T ), dot( B, B ) ); float k = d == 0.0 ? 0.0 : inversesqrt( d ); return mat3( T * k, B * k, n ); }
      vec3 bkCol( vec4 t, float l ) { int i = int( l + 0.5 ) * 3; vec3 c = mix( uPal[ i ], uPal[ i + 1 ], t.r ); return mix( c, uPal[ i + 2 ] * ( 0.35 + 0.75 * t.r ), t.a * 0.75 ); }`)
      .replace('#include <color_fragment>', /* glsl */ `
      vec4 tA = texture( uBk, vec3( vBu, vLay.x ) ), tB = texture( uBk, vec3( vBu * ( vLay.y > 4.5 && vLay.y < 6.5 ? 0.5 : 1.0 ), vLay.y ) );
      float n1 = texture2D( uNoise, vBu * vec2( 0.13, 0.024 ) + vLay.x * 0.137 + vWPos.xz * 0.007 ).r, n2 = texture2D( uNoise, vBu * vec2( 0.23, 0.031 ) + 0.31 ).r, n3 = texture2D( uNoise, vBu * 0.37 ).b;
      float mB = smoothstep( 0.4, 0.62, vAge.x * 1.16 - 0.08 + ( n1 - 0.5 ) * 1.5 * ( 1.0 - abs( vAge.x * 2.0 - 1.0 ) * 0.6 ) );
      vec3 bc = mix( bkCol( tA, vLay.x ), bkCol( tB, vLay.y ), mB ); bkN = mix( tA.gb, tB.gb, mB ) * 2.0 - 1.0;
      bc *= vColor.rgb * 1.4 * ( 1.0 + ( n2 - 0.5 ) * 0.95 + ( n1 - 0.5 ) * 0.9 ); bc = mix( bc, vec3( dot( bc, vec3( 0.33 ) ) ) * vec3( 1.02, 1.0, 0.96 ), 0.3 + 0.35 * smoothstep( 0.4, 0.65, n3 ) );
      float al = vAge.y * smoothstep( 0.44, 0.66, n1 * 0.6 + n2 * 0.25 + n3 * 0.15 + vAge.y * 0.12 ); bc = mix( bc, vec3( 0.055, 0.072, 0.022 ) * ( 0.4 + tA.r ), al * 0.6 );
      float wl = smoothstep( 0.62, 0.02, vWPos.y + ( n2 - 0.5 ) * 0.5 ) * step( -0.5, vWPos.y ); bc *= 1.0 - 0.5 * wl; bkR = mix( 0.93, 0.72, mix( tA.r, tB.r, mB ) ) - 0.3 * wl - 0.1 * al - ( vLay.y > 6.5 && vLay.y < 7.5 ? 0.16 * mB : 0.0 ) - ( vLay.x > 7.5 && vLay.x < 8.5 ? 0.24 : 0.0 );
      diffuseColor.rgb = bc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( bkR, 0.2, 1.0 );')
      .replace('#include <normal_fragment_maps>', 'normal = normalize( bkTBN( - vViewPosition, normal, vBu ) * vec3( bkN, sqrt( max( 0.05, 1.0 - dot( bkN, bkN ) ) ) ) );');
  };
  m.customProgramCacheKey = () => 'joggins-bark'; return m;
}

class Buf { P: number[] = []; N: number[] = []; U: number[] = []; B: number[] = []; C: number[] = []; I: number[] = [] }
export type V3 = [number, number, number];
export interface TubeOpts {
  a: BarkId; b?: BarkId; /** 0–1 share of pattern b along the tube (0 = base) */ age?: (t: number, y: number, ang: number) => number; /** green algal film */ algae?: number | ((t: number) => number);
  tint?: (t: number) => [number, number, number]; seg?: number; /** pattern size relative to life size */ scale?: number; /** extra radius as a function of angle, distance along (m) */ shape?: (ang: number, s: number) => number;
  /** jagged open top with a hollow this deep (m) */ open?: number; rind?: number; cap?: boolean; capStart?: boolean; /** skip quads (holes) */ hole?: (ang: number, s: number) => boolean; ev?: 'A' | 'B' | 'C' | 'D'; lod?: 0 | 1 | 2; inside?: boolean; jag?: number; seed?: number;
}
/** Collects tubes per cell and level of detail. lod 0 = near only, 1 = far only, 2 = always drawn. */
export class BarkKit {
  private cells = new Map<string, Buf>(); tris = 0; readonly tex = makeArray(); private mats = new Map<string, THREE.MeshStandardMaterial>(); readonly items: { c: THREE.Vector3; r: number; near: THREE.Mesh[]; far: THREE.Mesh[] }[] = [];
  constructor(private s: Stage, private cell = 30, private nearDist = 16) {}
  private buf(x: number, z: number, lod: number, ev: string, cell = this.cell) { const k = `${Math.floor(x / cell)},${Math.floor(z / cell)},${cell}|${lod}|${ev}`; let b = this.cells.get(k); if (!b) this.cells.set(k, b = new Buf()); return b; }
  /** Round tube through points with radii; returns nothing, geometry lands in the cell of its first point. */
  tube(pts: V3[], rad: number[], o: TubeOpts, cell?: number) {
    const b = this.buf(pts[0][0], pts[0][2], o.lod ?? 2, o.ev ?? 'B', cell), seg = o.seg ?? 12, n = pts.length; const V = pts.map(p => new THREE.Vector3(...p)); const rr = rng((o.seed ?? 1) * 97 + 3); const rRef = rad.reduce((m, v) => Math.max(m, v), 0) * 0.9; const rep = Math.max(2, Math.round(Math.PI * rRef * 2 / TILE / (o.scale ?? 1) / 2) * 2), vs = 1 / (Math.PI * 2 * rRef / rep);
    const T = V.map((_, i) => V[Math.min(i + 1, n - 1)].clone().sub(V[Math.max(i - 1, 0)]).normalize()); let fx = Math.abs(T[0].y) > 0.6 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const la = BARK[o.a], lb = BARK[o.b ?? o.a]; const jag = Array.from({ length: seg }, () => (rr() - 0.5) * (o.jag ?? 0.35) * (1 + rr()));
    const base = b.P.length / 3, w = seg + 1; let s = 0, total = 0; for (let i = 1; i < n; i++) total += V[i].distanceTo(V[i - 1]); const grid: THREE.Vector3[][] = [];
    const put = (p: THREE.Vector3, nn: THREE.Vector3, u: number, v: number, t: number, y: number, ang: number, shade = 1, age?: number) => { b.P.push(p.x, p.y, p.z); b.N.push(nn.x * 127, nn.y * 127, nn.z * 127, 0); b.U.push(u, v); const ag = age ?? (o.age ? clamp(o.age(t, y, ang)) : 0); const al = typeof o.algae === 'function' ? o.algae(t) : o.algae ?? 0; b.B.push(la, lb, Math.round(ag * 255), Math.round(clamp(al) * 255)); const c = o.tint?.(t) ?? [1, 1, 1]; for (let k = 0; k < 3; k++) b.C.push(Math.min(255, Math.round(c[k] * shade * 127.5))); b.C.push(255); };
    const S0: number[] = []; for (let i = 0; i < n; i++) { if (i) s += V[i].distanceTo(V[i - 1]); S0.push(s); fx = fx.clone().addScaledVector(T[i], -fx.dot(T[i])).normalize(); const fy = new THREE.Vector3().crossVectors(T[i], fx); const row: THREE.Vector3[] = []; for (let k = 0; k <= seg; k++) { const a = (k % seg) / seg * Math.PI * 2; const R = rad[i] * (1 + (o.shape?.(a, s) ?? 0)); const p = V[i].clone().addScaledVector(fx, Math.cos(a) * R).addScaledVector(fy, Math.sin(a) * R); if (o.open !== undefined && i === n - 1) p.addScaledVector(T[i], jag[k % seg]); row.push(p); } grid.push(row); }
    for (let i = 0; i < n; i++) for (let k = 0; k <= seg; k++) { const a = (k % seg) / seg * Math.PI * 2; const du = grid[i][(k + 1) % seg].clone().sub(grid[i][(k + seg - 1) % seg]), dv = grid[Math.min(i + 1, n - 1)][k].clone().sub(grid[Math.max(i - 1, 0)][k]); const nn = du.cross(dv).normalize(); if (o.inside) nn.negate(); put(grid[i][k], nn, k / seg * rep * (o.inside ? -1 : 1), S0[i] * vs, S0[i] / (total || 1), grid[i][k].y, a); }
    const quad = (A: number, B: number, C: number, D: number) => { if (o.inside) b.I.push(A, C, B, A, D, C); else b.I.push(A, B, C, A, C, D); this.tris += 2; };
    for (let i = 0; i + 1 < n; i++) for (let k = 0; k < seg; k++) { if (o.hole?.((k + 0.5) / seg * Math.PI * 2, (S0[i] + S0[i + 1]) / 2)) continue; const A = base + i * w + k; quad(A, A + 1, A + w + 1, A + w); }
    if (o.open !== undefined) { // torn rim, hollow inside, rot at the bottom
      const t = T[n - 1], c0 = V[n - 1]; const ri = Math.max(0.25, 1 - (o.rind ?? 0.045) / rad[n - 1]); const at = (k: number, f: number, down: number) => grid[n - 1][k].clone().sub(c0).multiplyScalar(f).add(c0).addScaledVector(t, -down); const b1 = b.P.length / 3; for (let k = 0; k <= seg; k++) { const q0 = at(k, 1, 0), q1 = at(k, ri, 0.015), q2 = at(k, ri * 0.97, o.open); const inn = c0.clone().sub(grid[n - 1][k]).addScaledVector(t, t.dot(grid[n - 1][k].clone().sub(c0))).normalize(); put(q0, t, k / seg * rep, 0, 1, 0, 0, 1.25, 1); put(q1, t, k / seg * rep, 0.15, 1, 0, 0, 0.9, 1); put(q1, inn, k / seg * rep, 0, 1, 0, 0, 0.6, 1); put(q2, inn, k / seg * rep, o.open * vs, 1, 0, 0, 0.16, 1); } for (let k = 0; k < seg; k++) { const A = b1 + k * 4, B = A + 4; b.I.push(A, B, B + 1, A, B + 1, A + 1, A + 2, B + 2, B + 3, A + 2, B + 3, A + 3); this.tris += 4; }
      const cc = b.P.length / 3; put(c0.clone().addScaledVector(t, -o.open), t, 0, 0, 1, 0, 0, 0.12, 1); for (let k = 0; k < seg; k++) b.I.push(cc, b1 + k * 4 + 3, b1 + k * 4 + 7);
    }
    for (const e of [o.capStart ? 0 : -1, o.cap ? n - 1 : -1]) if (e >= 0) { const t = e ? T[e] : T[0].clone().negate(); const c = b.P.length / 3; put(V[e], t, 0, 0, e ? 1 : 0, V[e].y, 0, 0.7, 1); for (let k = 0; k <= seg; k++) put(grid[e][k], t, Math.cos(k / seg * 6.283) * rad[e] / TILE, Math.sin(k / seg * 6.283) * rad[e] / TILE, e ? 1 : 0, V[e].y, 0, 0.9, 1); for (let k = 1; k <= seg; k++) { e ? b.I.push(c, c + k, c + k + 1) : b.I.push(c, c + k + 1, c + k); this.tris++; } }
  }
  /** Free geometry in the bark material (bark sheets, scars). uv in tiles. */
  raw(P: number[], Nn: number[], U: number[], I: number[], a: BarkId, o: { tint?: [number, number, number]; lod?: 0 | 1 | 2; ev?: string; algae?: number } = {}) { const b = this.buf(P[0], P[2], o.lod ?? 0, o.ev ?? 'B'), k = b.P.length / 3; for (const v of P) b.P.push(v); for (let i = 0; i < Nn.length; i += 3) b.N.push(Nn[i] * 127, Nn[i + 1] * 127, Nn[i + 2] * 127, 0); b.U.push(...U); const c = o.tint ?? [1, 1, 1]; for (let i = 0; i < P.length / 3; i++) { b.B.push(BARK[a], BARK[a], 0, (o.algae ?? 0) * 255); b.C.push(c[0] * 127, c[1] * 127, c[2] * 127, 255); } for (const i of I) b.I.push(i + k); this.tris += I.length / 3; }
  /** Smooth sheet from rows of points, facing `out`. Pattern b replaces a where age → 1; shade darkens (insides). */
  sheet(rows: V3[][], a: BarkId, o: { uv: (i: number, j: number, p: V3) => [number, number]; out: (p: V3) => V3; b?: BarkId; age?: (p: V3) => number; shade?: (p: V3) => number; tint?: [number, number, number]; lod?: 0 | 1 | 2; ev?: string; algae?: number; closed?: boolean }) {
    const b = this.buf(rows[0][0][0], rows[0][0][2], o.lod ?? 0, o.ev ?? 'B'), n = rows.length, m = rows[0].length, k = b.P.length / 3; const A = new THREE.Vector3(), B = new THREE.Vector3(); let sum = 0; const nr: V3[] = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = rows[i][j], l = rows[i][o.closed && j === 0 ? m - 2 : Math.max(0, j - 1)], r = rows[i][o.closed && j === m - 1 ? 1 : Math.min(m - 1, j + 1)], d = rows[Math.max(0, i - 1)][j], u = rows[Math.min(n - 1, i + 1)][j]; A.set(r[0] - l[0], r[1] - l[1], r[2] - l[2]); B.set(u[0] - d[0], u[1] - d[1], u[2] - d[2]); A.cross(B).normalize(); const q = o.out(p); sum += A.x * q[0] + A.y * q[1] + A.z * q[2]; nr.push(A.toArray() as V3); }
    const sg = sum < 0 ? -1 : 1, t = o.tint ?? [1, 1, 1]; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = rows[i][j], q = nr[i * m + j], e = o.shade?.(p) ?? 1; b.P.push(...p); b.N.push(q[0] * sg * 127, q[1] * sg * 127, q[2] * sg * 127, 0); b.U.push(...o.uv(i, j, p)); b.B.push(BARK[a], BARK[o.b ?? a], clamp(o.age?.(p) ?? 0) * 255, (o.algae ?? 0) * 255); b.C.push(Math.min(255, t[0] * e * 127), Math.min(255, t[1] * e * 127), Math.min(255, t[2] * e * 127), 255); if (i && j) { const c = k + i * m + j, x = [c - m - 1, c - m, c, c - m - 1, c, c - 1]; if (sg < 0) x.reverse(); b.I.push(...x); this.tris += 2; } }
  }
  finish() {
    const s = this.s, group = new THREE.Group(); group.name = 'bark'; const by = new Map<string, (typeof this.items)[0]>();
    for (const [key, b] of this.cells) { const [ck, lod, ev] = key.split('|'); let m = this.mats.get(ev); if (!m) this.mats.set(ev, m = makeMaterial(this.tex, ev)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(b.N), 4, true)); g.setAttribute('aBu', new THREE.BufferAttribute(new Float32Array(b.U), 2)); g.setAttribute('aB', new THREE.BufferAttribute(new Uint8Array(b.B), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(b.C), 4, true)); g.setIndex(b.P.length / 3 < 65536 ? new THREE.BufferAttribute(new Uint16Array(b.I), 1) : new THREE.BufferAttribute(new Uint32Array(b.I), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
      const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.layers.enable(2); mesh.name = 'bark ' + key; group.add(mesh); let it = by.get(ck); if (!it) { by.set(ck, it = { c: new THREE.Vector3(), r: 0, near: [], far: [] }); this.items.push(it); } if (lod === '0') it.near.push(mesh); else if (lod === '1') it.far.push(mesh); if (lod !== '2' && g.boundingSphere.radius > it.r) { it.r = g.boundingSphere.radius; const bb = g.boundingBox; it.c.set((bb.min.x + bb.max.x) / 2, 0, (bb.min.z + bb.max.z) / 2); }
      if (lod !== '0' && Number(ck.split(',')[2]) < 60) { const oc = new THREE.Mesh(g); oc.frustumCulled = false; s.occ.add(oc); } }
    this.cells.clear(); s.add(group, () => { group.traverse(o => (o as THREE.Mesh).geometry?.dispose()); this.mats.forEach(m => m.dispose()); this.tex.dispose(); });
    const upd = () => { const p = s.renderer && cam; if (!p) return; for (const it of this.items) { const d = Math.hypot(p.x - it.c.x, p.z - it.c.z) - this.cell * 0.55; const near = d < this.nearDist; for (const m of it.near) m.visible = near; if (it.near.length) for (const m of it.far) m.visible = !near; } };
    let cam: THREE.Vector3 = null; return (p: THREE.Vector3) => { cam = p; upd(); };
  }
}
