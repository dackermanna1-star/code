/**
 * Eight-layer ground. The kit's terrain blends four surfaces; a flood plain needs leaf litter, humus, conifer needles, wet mud,
 * cracked mud, dry sand, rippled sand and bare bank side by side, so this file carries its own mesh and blend shader
 * (same look, same texture arrays and lighting chunks as src/kit/Terrain.ts). Tiles are finer where people look closely.
 */
import * as THREE from 'three';
import type { Stage } from '../../core/Stage.ts';
import { bindGlobals } from '../../render/shaderlib.ts';
import { farHeight, height, LAYERS, paint } from './site.ts';

function material(s: Stage, names: readonly string[], key: string) {
  const mats = s.mats, L = names.map(n => mats.index(n)); const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); m.userData.evidence = 'B';
  m.onBeforeCompile = (q: any) => {
    bindGlobals(q, m); Object.assign(q.uniforms, mats.uniforms, { uL: { value: L }, uLT: { value: L.map(i => mats.baseTintSafe(i)) } });
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aS0, aS1, aT; varying vec4 vS0, vS1, vT; varying vec3 vGN;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vS0 = aS0; vS1 = aS1; vT = vec4( aT.rgb * 2.0, aT.a ); vGN = normal;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      varying vec4 vS0, vS1, vT; varying vec3 vGN; uniform highp sampler2DArray uTexA; uniform highp sampler2DArray uTexN; uniform vec4 uP0[ 32 ]; uniform vec4 uP1[ 32 ]; uniform float uL[ 8 ]; uniform vec3 uLT[ 8 ]; vec4 hcCol; vec2 hcNrm;
      void hcLayer( int i, vec2 xz, float far, out vec4 a, out vec2 n ) { int l = int( uL[ i ] + 0.5 ); float k = uP0[ l ].x, t = uP1[ l ].z; vec2 uv = xz * k, uf = mat2( 0.8, 0.6, -0.6, 0.8 ) * xz * k * 0.31; vec4 c0 = vec4( 0.0 ); vec2 n0 = vec2( 0.0 );
        if ( far < 0.99 ) { c0 = texture( uTexA, vec3( uv, t ) ); n0 = texture( uTexN, vec3( uv, t ) ).ra * 2.0 - 1.0; } if ( far > 0.01 ) { c0 = mix( c0, texture( uTexA, vec3( uf, t ) ), far ); n0 = mix( n0, ( texture( uTexN, vec3( uf, t ) ).ra * 2.0 - 1.0 ) * 0.8, far ); }
        a = vec4( c0.rgb * uLT[ i ], clamp( c0.a * uP0[ l ].y, 0.04, 1.0 ) ); n = n0 * uP0[ l ].z; }`)
      .replace('#include <color_fragment>', /* glsl */ `
      float hcD = length( vViewPosition ), hcF = 0.2 + 0.8 * smoothstep( 8.0, 50.0, hcD ); vec2 wn = vec2( texture2D( uNoise, vWPos.xz * 0.037 ).r, texture2D( uNoise, vWPos.xz * 0.0093 + 0.3 ).r ) - 0.5;
      float sp[ 8 ]; for ( int i = 0; i < 4; i ++ ) { sp[ i ] = vS0[ i ]; sp[ i + 4 ] = vS1[ i ]; } vec4 ca[ 8 ]; vec2 na[ 8 ]; float hw[ 8 ]; float best = 0.0, tw = 0.0; vec4 col = vec4( 0.0 ); vec2 nn = vec2( 0.0 );
      for ( int i = 0; i < 8; i ++ ) { hw[ i ] = 0.0; if ( sp[ i ] > 0.03 ) { vec2 q = vWPos.xz; if ( i == 7 ) { vec3 an = abs( normalize( vGN ) ); q = an.y > 0.8 ? vWPos.xz : ( an.x > an.z ? vWPos.zy : vWPos.xy ); } hcLayer( i, q, hcF, ca[ i ], na[ i ] ); float lum = dot( ca[ i ].rgb / max( uLT[ i ], vec3( 0.05 ) ), vec3( 0.4 ) ); hw[ i ] = sp[ i ] * ( 0.55 + lum * 1.5 + ( texture2D( uNoise, vWPos.xz * 0.31 + float( i ) * 0.23 ).b - 0.5 ) * 1.2 ); best = max( best, hw[ i ] ); } }
      for ( int i = 0; i < 8; i ++ ) { float w = max( hw[ i ] - best + 0.14, 0.0 ); if ( w > 0.0 ) { col += ca[ i ] * w; nn += na[ i ] * w; tw += w; } }
      col /= tw; nn /= tw; float wt = clamp( vT.a + ( wn.x + texture2D( uNoise, vWPos.xz * 0.23 ).b - 0.5 ) * 0.35 * step( 0.02, vT.a ), 0.0, 1.0 ); hcNrm = nn * ( 1.0 - wt * 0.45 ); hcCol = vec4( col.rgb * ( 1.0 - 0.45 * wt ), mix( col.a, 0.3, wt * 0.85 ) ); diffuseColor.rgb = hcCol.rgb * vT.rgb * ( 1.0 + wn.x * 0.4 + wn.y * 0.45 );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = hcCol.a;')
      .replace('#include <normal_fragment_maps>', /* glsl */ `{ vec3 gn = normalize( vGN ); vec3 t = normalize( vec3( 1.0, 0.0, 0.0 ) - gn * gn.x ), b = cross( t, gn ); vec3 w = normalize( gn + t * hcNrm.x + b * hcNrm.y ); normal = normalize( ( viewMatrix * vec4( w, 0.0 ) ).xyz ); }`);
  };
  m.customProgramCacheKey = () => 'hc-ground-' + key; return m;
}

/** fine patches over a lowered base: [x0, z0, width, depth, step] */
const PATCH: [number, number, number, number, number][] = [[-29.6, -76.4, 10.4, 5.4, 0.065], [28.4, -80, 25.6, 11.6, 0.115], [101, -34, 9.6, 22, 0.17], [19.1, -54.9, 1.8, 1.8, 0.06], [10.6, -62.4, 6.8, 4.8, 0.1]];
const sunk = (x: number, z: number) => PATCH.some(p => x > p[0] + 0.5 && x < p[0] + p[2] - 0.5 && z > p[1] + 0.5 && z < p[1] + p[3] - 0.5) ? 0.22 : 0;

export function buildGround(s: Stage) {
  const near = material(s, LAYERS, 'n'), far = material(s, [...LAYERS.slice(0, 7), 'canopy'], 'f'), north = material(s, ['litter', 'humus', 'canopy', 'mud', 'cracked', 'sand', 'ripple', 'bank'], 'o'); const group = new THREE.Group(); let tris = 0;
  const tile = (x0: number, z0: number, w: number, d: number, step: number, H: (x: number, z: number) => number, mat: THREE.Material, o: { skirt?: number; /** index of the layer that paints the closed canopy */ canopy?: number; hole?: [number, number, number, number]; lift?: number } = {}) => {
    const nx = Math.round(w / step), nz = Math.round(d / step), W = nx + 3, D = nz + 3, N = W * D; const sx = w / nx, sz = d / nz; const h = new Float32Array(N); for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) h[j * W + i] = H(x0 + (i - 1) * sx, z0 + (j - 1) * sz);
    const pos = new Float32Array(N * 3), nor = new Int8Array(N * 4), a = new Uint8Array(N * 4), b = new Uint8Array(N * 4), t = new Uint8Array(N * 4); const idx: number[] = []; let steep = false;
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      const ci = Math.min(Math.max(i, 1), nx + 1), cj = Math.min(Math.max(j, 1), nz + 1), k = j * W + i, q = cj * W + ci; const x = x0 + (ci - 1) * sx, z = z0 + (cj - 1) * sz; const gx = (h[q + 1] - h[q - 1]) / (2 * sx), gz = (h[q + W] - h[q - W]) / (2 * sz), l = Math.hypot(gx, gz, 1), sl = 1 - 1 / l; if (sl > 0.2) steep = true; const sk = i !== ci || j !== cj;
      pos.set([x, h[q] - (sk ? o.skirt ?? step + 0.2 : 0) - (o.lift === undefined ? sunk(x, z) : -o.lift), z], k * 3); nor.set([-gx / l * 127, 127 / l, -gz / l * 127, 0], k * 4); const p = paint(x, z, h[q], o.canopy === 7 ? 0 : sl); let W8 = p.w; if (o.canopy) { const c = Math.min(1, Math.max(0, (h[q] - height(x, z)) / 5)); W8 = p.w.map((v, n) => n === o.canopy ? c * 3 : v * (1 - c)); if (c > 0) { const g = 0.82 + 0.36 * Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453 % 1); p.t = [g, g, g]; p.wet = 0; } }
      const sum = W8.reduce((u, v) => u + v, 0) || 1; for (let c = 0; c < 4; c++) { a[k * 4 + c] = Math.round(W8[c] / sum * 255); b[k * 4 + c] = Math.round(W8[c + 4] / sum * 255); } for (let c = 0; c < 3; c++) t[k * 4 + c] = Math.min(255, p.t[c] * 127.5); t[k * 4 + 3] = p.wet * 255;
    }
    for (let j = 0; j < D - 1; j++) for (let i = 0; i < W - 1; i++) { if (o.hole) { const x = x0 + (i - 0.5) * sx, z = z0 + (j - 0.5) * sz; if (x > o.hole[0] && x < o.hole[2] && z > o.hole[1] && z < o.hole[3]) continue; } const k = j * W + i; idx.push(k, k + W, k + 1, k + 1, k + W, k + W + 1); }
    if (!idx.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aS0', new THREE.BufferAttribute(a, 4, true)); g.setAttribute('aS1', new THREE.BufferAttribute(b, 4, true)); g.setAttribute('aT', new THREE.BufferAttribute(t, 4, true)); g.setIndex(new THREE.BufferAttribute(N < 65536 ? new Uint16Array(idx) : new Uint32Array(idx), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = steep && o.canopy !== 7; m.matrixAutoUpdate = false; if (steep) m.layers.enable(2); m.name = 'ground'; group.add(m); tris += idx.length / 3; if (o.canopy !== 7) s.occ.add(new THREE.Mesh(g)); return m;
  };
  // [x, z, width, depth, step]: finest on bar, swale and breach, where people walk and look down
  const N: [number, number, number, number, number][] = [[-100, -96, 82, 66, 0.66], [-18, -96, 82, 66, 0.66], [64, -66, 64, 66, 0.64], [-100, -30, 82, 71, 1], [-18, -30, 82, 71, 1], [64, 0, 92, 41, 1], [128, -66, 28, 66, 1], [-100, 41, 128, 71, 1], [28, 41, 128, 71, 1], [64, -96, 92, 30, 1.2]];
  for (const t of N) tile(...t, height, near); for (const p of PATCH) tile(p[0], p[1], p[2], p[3], p[4], height, near, { lift: 0.004, skirt: 0.3 });
  tile(-100, -192, 128, 96, 1.2, farHeight, north, { canopy: 2 }); tile(28, -192, 128, 96, 1.2, farHeight, north, { canopy: 2 });
  const M: [number, number, number, number, number][] = [[-192, -192, 92, 192, 2.5], [-192, 0, 92, 192, 2.5], [156, -192, 36, 192, 2.5], [156, 0, 36, 192, 2.5], [-100, 112, 256, 80, 2.5]]; for (const t of M) tile(...t, farHeight, far, { canopy: 7, skirt: 2 });
  const ring = (R: number, r: number, step: number, n: number) => { const S = 2 * R / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) tile(-R + i * S, -R + j * S, S, S, step, farHeight, far, { canopy: 7, skirt: step, hole: [-r, -r, r, r] }); };
  ring(480, 192, 8, 3); ring(1440, 480, 30, 2); ring(4320, 1440, 120, 1);
  s.add(group, () => { group.children.forEach(c => (c as THREE.Mesh).geometry.dispose()); near.dispose(); far.dispose(); north.dispose(); }); return { group, tris };
}
