/**
 * One material for a whole world.
 * All surface textures of a world live in two compressed texture arrays (albedo+roughness, normal). Each vertex carries
 * the layer it uses, so thousands of walls, roofs, pots and planks in any mix of materials merge into one draw call per chunk.
 */
import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { bindGlobals } from './shaderlib.ts';
import { WIND } from './wind.ts';

export interface SurfaceDef {
  /** texture id from scripts/textures.json; omit for a plain, untextured surface */
  tex?: string;
  /** real-world size of one tile in metres (default: scan size) */
  tile?: number;
  /** colour multiplied onto the scan (sRGB hex). With `recolor` the scan is first normalised to neutral brightness */
  tint?: string;
  /** replace the scan's average colour by `tint` and keep only its variation: use this for paint, plaster, dyed cloth */
  recolor?: boolean;
  rough?: number; metal?: number; normal?: number;
  /** large-scale tonal variation 0–1 (default .35) */
  macro?: number;
  /** dirt / splash darkening near the base of walls 0–1 (default .4) */
  dirt?: number;
  /** emissive strength multiplier (uses the tint) */
  glow?: number;
  /** texture axis the wood grain / straw runs along; boxes, beams and tubes then align it with their length (known for the standard woods) */
  grain?: 'u' | 'v';
}
const GRAIN: Record<string, 'u' | 'v'> = { wood_old: 'u', planks: 'v', oak_dark: 'v', oak_light: 'u', bark: 'v', straw: 'v', timber: 'v', floorboards: 'u' };
/** worlds keep to 32; the museum quotes the materials of all of them and uses the larger table */
export const MAX_LAYERS = 64;

let ktx: KTX2Loader; let manifest: Record<string, { tile: number; avg: [number, number, number]; size: number; src: string; authors: string }>;
export async function getTextureManifest() { return manifest ??= await (await fetch('tex/manifest.json')).json(); }
export function getKTX2(r: THREE.WebGLRenderer) { return ktx ??= new KTX2Loader().setTranscoderPath('basis/').setWorkerLimit(3).detectSupport(r); }

export class MaterialSet {
  readonly names: string[] = []; readonly defs: SurfaceDef[] = [];
  private tint: THREE.Color[] = [];
  material: THREE.MeshStandardMaterial; materialDS: THREE.MeshStandardMaterial;
  private uA = { value: null as THREE.Texture }; private uN = { value: null as THREE.Texture };
  /** length of the surface table in the shader */
  size = 32;
  private p0 = { value: [] as THREE.Vector4[] };
  private p1 = { value: [] as THREE.Vector4[] };
  bytes = 0;

  constructor(defs: Record<string, SurfaceDef>) {
    for (const [k, v] of Object.entries(defs)) { this.names.push(k); this.defs.push(v); }
    if (this.names.length > MAX_LAYERS) throw new Error('at most ' + MAX_LAYERS + ' surfaces per world'); this.size = this.names.length > 32 ? MAX_LAYERS : 32; for (let i = 0; i < this.size; i++) { this.p0.value.push(new THREE.Vector4(0.5, 1, 1, 0)); this.p1.value.push(new THREE.Vector4(0.35, 0.4, 0, 0)); }
    this.material = this.make(THREE.FrontSide); this.materialDS = this.make(THREE.DoubleSide);
  }
  index(name: string) { const i = this.names.indexOf(name); if (i < 0) throw new Error(`unknown surface "${name}" (have: ${this.names.join(', ')})`); return i; }
  grain(i: number) { const d = this.defs[i]; return d.grain ?? GRAIN[d.tex]; }
  private white = new THREE.Color(1, 1, 1);
  baseTintSafe(i: number) { return this.tint[i] ?? this.white; }

  async load(r: THREE.WebGLRenderer, maxSize: number, anisotropy: number, onProgress?: (f: number) => void) {
    const man = await getTextureManifest(); const loader = getKTX2(r);
    const ids: string[] = []; const layer = (id: string) => { let i = ids.indexOf(id); if (i < 0) { ids.push(id); i = ids.length - 1; } return i; };
    this.defs.forEach((d, i) => {
      const m = d.tex ? man[d.tex] : null; if (d.tex && !m) throw new Error(`texture "${d.tex}" is not built – add it to scripts/textures.json and run npm run assets:textures`);
      const t = new THREE.Color(d.tint ?? '#ffffff'); // linear
      if (m && d.recolor) { t.r /= Math.max(m.avg[0], 0.02); t.g /= Math.max(m.avg[1], 0.02); t.b /= Math.max(m.avg[2], 0.02); }
      this.tint[i] = t;
      const L = m ? layer(d.tex) : -1;
      this.p0.value[i].set(1 / (d.tile ?? m?.tile ?? 2), d.rough ?? (m ? 1 : 0.7), m ? d.normal ?? 1 : 0, d.metal ?? 0);
      this.p1.value[i].set(d.macro ?? 0.35, d.dirt ?? 0.4, L, d.glow ?? 0);
    });
    let done = 0; const total = ids.length * 2 || 1; const tick = <T,>(x: T) => { onProgress?.(++done / total); return x; };
    const all = await Promise.all(ids.flatMap(id => ['_c', '_n'].map(s => loader.loadAsync(`tex/${id}${s}.ktx2`).then(tick)))) as unknown as THREE.CompressedTexture[];
    const build = (list: THREE.CompressedTexture[], srgb: boolean) => {
      if (!list.length) return null;
      const first = list[0]; let skip = 0; while (first.mipmaps[skip].width > maxSize && skip < first.mipmaps.length - 1) skip++;
      const W = first.mipmaps[skip].width, H = first.mipmaps[skip].height; const levels = first.mipmaps.length - skip;
      const mips = Array.from({ length: levels }, (_, l) => {
        const parts = list.map(t => { let s = 0; while (t.mipmaps[s].width > W) s++; return t.mipmaps[s + l].data as unknown as Uint8Array; }); const n = parts[0].byteLength;
        const data = new Uint8Array(n * parts.length); parts.forEach((p, i) => data.set(new Uint8Array(p.buffer, p.byteOffset, p.byteLength), i * n)); this.bytes += data.byteLength;
        return { data, width: Math.max(1, W >> l), height: Math.max(1, H >> l) };
      });
      const t = (first as any).isCompressedTexture && first.format !== (THREE.RGBAFormat as any)
        ? new THREE.CompressedArrayTexture(mips as any, W, H, list.length, first.format, first.type)
        : Object.assign(new THREE.DataArrayTexture(mips[0].data, W, H, list.length), { format: THREE.RGBAFormat, generateMipmaps: true });
      if (!(t as any).isCompressedTexture) { t.mipmaps = []; t.generateMipmaps = true; }
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t as THREE.Texture;
    };
    this.uA.value = build(all.filter((_, i) => i % 2 === 0), true); this.uN.value = build(all.filter((_, i) => i % 2 === 1), false);
    all.forEach(t => t.dispose());
    if (!this.uA.value) { const d = new THREE.DataArrayTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, 1); d.needsUpdate = true; this.uA.value = d; const n = new THREE.DataArrayTexture(new Uint8Array([128, 128, 128, 128]), 1, 1, 1); n.needsUpdate = true; this.uN.value = n; }
  }

  private make(side: THREE.Side) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side, roughness: 1, metalness: 0 });
    m.onBeforeCompile = (s: any) => { bindGlobals(s, m); this.patch(s); };
    m.customProgramCacheKey = () => 'tt-uber' + this.size; m.userData.uber = true; return m;
  }

  /** Extra GLSL for lightmapped geometry is added by the museum. */
  patch(s: any) {
    s.uniforms.uTexA = this.uA; s.uniforms.uTexN = this.uN; s.uniforms.uP0 = this.p0; s.uniforms.uP1 = this.p1;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 aLayer; attribute vec2 aUv; flat varying vec4 vLayer; varying vec2 vTUv; varying float vH; uniform float uTime; uniform vec4 uWind;\n${WIND}`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vLayer = aLayer; vTUv = aUv; vH = color.a * 8.0;
        #ifdef USE_INSTANCING
        if ( aLayer.w > 0.5 ) { vec3 ttRoot = ( modelMatrix * instanceMatrix[ 3 ] ).xyz; mat3 ttI = mat3( instanceMatrix ); vec3 ttW = ttWind( ttRoot + ttI * transformed, aLayer.w / 255.0, ttRoot ); transformed += transpose( ttI ) * ttW / max( dot( ttI[ 1 ], ttI[ 1 ] ), 1e-4 ); vH = 9.0; }
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n#define TT_EVI ( vLayer.y )\nflat varying vec4 vLayer; varying vec2 vTUv; varying float vH; uniform highp sampler2DArray uTexA; uniform highp sampler2DArray uTexN; uniform vec4 uP0[ ${this.size} ]; uniform vec4 uP1[ ${this.size} ];
        mat3 ttTBN( vec3 eye, vec3 n, vec2 uv ) { vec3 q0 = dFdx( eye ), q1 = dFdy( eye ); vec2 s0 = dFdx( uv ), s1 = dFdy( uv ); vec3 a = cross( q1, n ), b = cross( n, q0 ); vec3 T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max( dot( T, T ), dot( B, B ) ); float k = d == 0.0 ? 0.0 : inversesqrt( d ); return mat3( T * k, B * k, n ); }`)
      .replace('#include <color_fragment>', /* glsl */ `
        int ttL = int( vLayer.x + 0.5 ); vec4 ttA = uP0[ ttL ], ttB = uP1[ ttL ]; vec2 ttUv = vTUv * ttA.x; float ttRough = ttA.y;
        vec3 ttMac = vec3( texture2D( uNoise, vWPos.xz * 0.043 + vWPos.y * 0.031 ).r, texture2D( uNoise, vWPos.zx * 0.011 + vWPos.y * 0.017 + 0.37 ).r, texture2D( uNoise, vTUv * 0.19 ).b );
        if ( ttB.z > -0.5 ) { vec4 tx = texture( uTexA, vec3( ttUv, ttB.z ) ); diffuseColor.rgb *= tx.rgb; ttRough *= tx.a; }
        diffuseColor.rgb *= vColor.rgb * vColor.rgb * 4.0;
        float ttV = ( ttMac.x - 0.5 ) * 1.1 + ( ttMac.y - 0.5 ) * 1.2 + ( ttMac.z - 0.5 ) * 0.5; diffuseColor.rgb *= 1.0 + ttV * ttB.x;
        ttRough = clamp( ttRough * ( 1.0 - ttV * 0.15 * ttB.x ) + vLayer.z * 0.00392 - 0.5, 0.03, 1.0 );
        float ttDr = ttB.y * smoothstep( 0.75, 0.0, vH + ( ttMac.x - 0.5 ) * 0.9 + ( ttMac.z - 0.5 ) * 0.5 ); diffuseColor.rgb = mix( diffuseColor.rgb, uDirt * ( 0.5 + dot( diffuseColor.rgb, vec3( 0.4 ) ) ), ttDr * 0.6 );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ttRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = ttA.w;')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        if ( ttA.z > 0.0 && ttB.z > -0.5 ) { vec2 nx = ( texture( uTexN, vec3( ttUv, ttB.z ) ).ra * 2.0 - 1.0 ) * ttA.z; vec3 tn = vec3( nx, sqrt( max( 0.04, 1.0 - dot( nx, nx ) ) ) ); normal = normalize( ttTBN( - vViewPosition, normal, ttUv ) * tn ); }`)
      .replace('#include <emissivemap_fragment>', 'if ( ttB.w > 0.0 ) totalEmissiveRadiance += vColor.rgb * vColor.rgb * 4.0 * ttB.w;');
  }
  /** Use this for your own material (e.g. terrain) that needs the same arrays. */
  get uniforms() { return { uTexA: this.uA, uTexN: this.uN, uP0: this.p0, uP1: this.p1 }; }
  setAnisotropy(n: number) { for (const t of [this.uA.value, this.uN.value]) if (t) { t.anisotropy = n; t.needsUpdate = true; } }
  dispose() { this.uA.value?.dispose(); this.uN.value?.dispose(); this.material.dispose(); this.materialDS.dispose(); }
}
