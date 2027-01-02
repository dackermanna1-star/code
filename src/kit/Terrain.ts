/** Height-field terrain in concentric resolution rings, painted with up to four surfaces from the world's material set. */
import * as THREE from 'three';
import type { MaterialSet } from '../render/MaterialSet.ts';
import { bindGlobals } from '../render/shaderlib.ts';
import type { Evidence } from '../data/types.ts';

export interface TerrainDef {
  /** terrain height in metres at world x,z. Must be pure and fast. */
  height: (x: number, z: number) => number;
  /** surface names; the 4th is projected on steep faces without stretching (use it for cliffs/banks) */
  layers: [string, string?, string?, string?];
  /** relative weights for the layers (need not sum to 1). slope = 0 flat … 1 vertical */
  paint: (x: number, z: number, y: number, slope: number) => [number, number?, number?, number?];
  /** optional colour multiplier (linear rgb) – moisture, field strips, scorched ground */
  tint?: (x: number, z: number, y: number, slope: number) => [number, number, number];
  /** centre of the detailed area */
  center?: [number, number];
  /** half-extent and grid step of each ring; default [[96,1],[288,4],[1200,20],[4000,100]] */
  rings?: [number, number][];
  evidence?: Evidence;
}

export class Terrain {
  readonly group = new THREE.Group(); readonly material: THREE.MeshStandardMaterial; readonly def: TerrainDef; tris = 0;
  constructor(def: TerrainDef, mats: MaterialSet) {
    this.def = def; const rings = def.rings ?? [[96, 1], [288, 4], [1200, 20], [4000, 100]]; const [cx, cz] = def.center ?? [0, 0];
    const L = [0, 1, 2, 3].map(i => mats.index(def.layers[i] ?? def.layers[0]));
    const m = this.material = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); m.userData.evidence = def.evidence ?? 'C';
    m.onBeforeCompile = (s: any) => {
      bindGlobals(s, m); Object.assign(s.uniforms, mats.uniforms, { uL: { value: new THREE.Vector4(...L) }, uLT: { value: L.map(i => mats.baseTintSafe(i)) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSplat; attribute vec3 aTint; varying vec4 vSplat; varying vec3 vTint; varying vec3 vGN;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSplat = aSplat; vTint = aTint * 2.0; vGN = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
        varying vec4 vSplat; varying vec3 vTint; varying vec3 vGN; uniform highp sampler2DArray uTexA; uniform highp sampler2DArray uTexN; uniform vec4 uP0[ 32 ]; uniform vec4 uP1[ 32 ]; uniform vec4 uL; uniform vec3 uLT[ 4 ];
        void ttLayer( int i, vec2 xz, float far, out vec4 a, out vec2 n ) {
          int l = int( uL[ i ] + 0.5 ); float k = uP0[ l ].x, t = uP1[ l ].z; vec2 uv = xz * k; vec2 uf = mat2( 0.8, 0.6, -0.6, 0.8 ) * xz * k * 0.27;
          if ( t < -0.5 ) { a = vec4( uLT[ i ], uP0[ l ].y ); n = vec2( 0.0 ); return; }
          vec4 c0 = vec4( 0.0 ); vec2 n0 = vec2( 0.0 );
          if ( far < 0.99 ) { c0 = texture( uTexA, vec3( uv, t ) ); n0 = texture( uTexN, vec3( uv, t ) ).ra * 2.0 - 1.0; }
          if ( far > 0.01 ) { c0 = mix( c0, texture( uTexA, vec3( uf, t ) ), far ); n0 = mix( n0, ( texture( uTexN, vec3( uf, t ) ).ra * 2.0 - 1.0 ) * 0.8, far ); }
          a = vec4( c0.rgb * uLT[ i ], clamp( c0.a * uP0[ l ].y, 0.04, 1.0 ) ); n = n0 * uP0[ l ].z;
        }
        vec4 ttCol; vec2 ttNrm; float ttCliff;`)
        .replace('#include <color_fragment>', /* glsl */ `
        float ttD = length( vViewPosition ); float ttF = 0.25 + 0.75 * smoothstep( 7.0, 45.0, ttD ); vec2 wn = vec2( texture2D( uNoise, vWPos.xz * 0.037 ).r, texture2D( uNoise, vWPos.xz * 0.0093 + 0.3 ).r ) - 0.5;
        vec4 sp = vSplat; vec4 col = vec4( 0.0 ); vec2 nn = vec2( 0.0 ); float tw = 0.0; float best = 0.0; vec4 ca[ 4 ]; vec2 na[ 4 ]; float hw[ 4 ];
        for ( int i = 0; i < 4; i ++ ) { hw[ i ] = 0.0; if ( sp[ i ] > 0.015 ) { vec2 q = vWPos.xz; if ( i == 3 ) { vec3 an = abs( normalize( vGN ) ); q = an.y > 0.72 ? vWPos.xz : ( an.x > an.z ? vWPos.zy : vWPos.xy ); } ttLayer( i, q, ttF, ca[ i ], na[ i ] ); float lum = dot( ca[ i ].rgb / max( uLT[ i ], vec3( 0.05 ) ), vec3( 0.4 ) ); hw[ i ] = sp[ i ] * ( 0.55 + lum * 1.6 + ( texture2D( uNoise, vWPos.xz * 0.31 + float( i ) * 0.23 ).b - 0.5 ) * 1.1 ); best = max( best, hw[ i ] ); } }
        for ( int i = 0; i < 4; i ++ ) { float w = max( hw[ i ] - best + 0.16, 0.0 ); if ( w > 0.0 ) { col += ca[ i ] * w; nn += na[ i ] * w; tw += w; } }
        col /= tw; nn /= tw; ttCol = col; ttNrm = nn; diffuseColor.rgb = col.rgb * vTint * ( 1.0 + wn.x * 0.45 + wn.y * 0.6 );`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ttCol.a;')
        .replace('#include <normal_fragment_maps>', /* glsl */ `{ vec3 gn = normalize( vGN ); vec3 t = normalize( vec3( 1.0, 0.0, 0.0 ) - gn * gn.x ), b = cross( t, gn ); vec3 w = normalize( gn + t * ttNrm.x - b * -ttNrm.y * -1.0 ); normal = normalize( ( viewMatrix * vec4( w, 0.0 ) ).xyz ); }`);
    };
    m.customProgramCacheKey = () => 'tt-terrain';
    let inner = 0; const P = def.paint, H = def.height;
    rings.forEach(([R, step], ri) => {
      const tiles = ri === 0 ? Math.max(1, Math.ceil(R / 48)) * 2 : 4; const T = 2 * R / tiles; const n = Math.round(T / step);
      for (let ty = 0; ty < tiles; ty++) for (let tx = 0; tx < tiles; tx++) {
        const x0 = -R + tx * T, z0 = -R + ty * T; if (ri > 0 && x0 >= -inner - 1e-3 && x0 + T <= inner + 1e-3 && z0 >= -inner - 1e-3 && z0 + T <= inner + 1e-3) continue;
        const w = n + 3, N = w * w; const pos = new Float32Array(N * 3), nor = new Int8Array(N * 4), spl = new Uint8Array(N * 4), tin = new Uint8Array(N * 4); const idx: number[] = []; const e = step * 0.5; const ov = ri > 0 ? step * 0.0 : 0;
        for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
          const ci = Math.min(Math.max(i - 1, 0), n), cj = Math.min(Math.max(j - 1, 0), n); const sk = i === 0 || j === 0 || i === w - 1 || j === w - 1; const x = cx + x0 + ci * step + ov, z = cz + z0 + cj * step; let y = H(x, z); const gx = (H(x + e, z) - H(x - e, z)) / (2 * e), gz = (H(x, z + e) - H(x, z - e)) / (2 * e); const l = Math.hypot(gx, gz, 1); const k = j * w + i; const slope = 1 - 1 / l; const p = P(x, z, y, slope); const sum = (p[0] ?? 0) + (p[1] ?? 0) + (p[2] ?? 0) + (p[3] ?? 0) || 1;
          pos[k * 3] = x; pos[k * 3 + 1] = sk ? y - step * 1.2 - 0.3 : y - (ri > 0 && Math.abs(x - cx) < inner && Math.abs(z - cz) < inner ? step * 0.6 + 1 : 0); pos[k * 3 + 2] = z; nor[k * 4] = -gx / l * 127; nor[k * 4 + 1] = 127 / l; nor[k * 4 + 2] = -gz / l * 127; for (let q = 0; q < 4; q++) spl[k * 4 + q] = Math.round((p[q] ?? 0) / sum * 255); const t = def.tint ? def.tint(x, z, y, slope) : [1, 1, 1]; for (let q = 0; q < 3; q++) tin[k * 4 + q] = Math.min(255, t[q] * 127.5);
        }
        for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; if (ri > 0) { const mx = Math.abs(pos[(a) * 3] - cx), mz = Math.abs(pos[a * 3 + 2] - cz), mx2 = Math.abs(pos[(a + w + 1) * 3] - cx), mz2 = Math.abs(pos[(a + w + 1) * 3 + 2] - cz); if (Math.max(mx, mx2) < inner - step * 0.5 && Math.max(mz, mz2) < inner - step * 0.5) continue; } idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
        if (!idx.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aSplat', new THREE.BufferAttribute(spl, 4, true)); g.setAttribute('aTint', new THREE.BufferAttribute(tin, 4, true)); g.setIndex(new THREE.BufferAttribute(N < 65536 ? new Uint16Array(idx) : new Uint32Array(idx), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
        const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.castShadow = ri < 2; mesh.matrixAutoUpdate = false; mesh.name = 'terrain ' + ri; if (ri < 2) mesh.layers.enable(2); mesh.userData.ring = ri; this.group.add(mesh); this.tris += idx.length / 3;
      }
      inner = R;
    });
  }
  height(x: number, z: number) { return this.def.height(x, z); }
  dispose() { this.group.traverse(o => (o as THREE.Mesh).geometry?.dispose()); this.material.dispose(); }
}
