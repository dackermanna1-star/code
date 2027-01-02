/** Water surface: sky / planar reflection, sun glitter, depth-tinted body colour, flow, shoreline foam. */
import * as THREE from 'three';
import { G, TT_PARS } from './shaderlib.ts';
import type { Mirror } from './Mirror.ts';

export interface WaterDef { /** surface height */ y: number; /** rectangle or outline in x,z */ rect?: [number, number, number, number]; outline?: [number, number][]; /** grid step for depth sampling */ step?: number; bed: (x: number, z: number) => number; /** colour of deep water and how fast it gets opaque (1/m) */ color: string; clarity?: number; flow?: [number, number]; wave?: number; scale?: number; /** reflected colour where sky is hidden by trees or walls */ shade?: string; foam?: number; evidence?: string }

const V = /* glsl */ `attribute float aDepth; varying vec3 vWPos; varying float vD; void main(){ vec4 w = modelMatrix * vec4( position, 1.0 ); vWPos = w.xyz; vD = aDepth; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F = /* glsl */ `
${TT_PARS}
varying float vD; uniform vec3 uColor, uShade; uniform vec4 uW; uniform vec2 uFlow; uniform sampler2D tMir; uniform mat4 uMir; uniform float uMirOn, uFoam;
vec2 nrm( vec2 p ) { float e = 1.0 / 512.0; float a = texture2D( uNoise, p ).b, b = texture2D( uNoise, p + vec2( e, 0.0 ) ).b, c = texture2D( uNoise, p + vec2( 0.0, e ) ).b; return vec2( a - b, a - c ); }
void main() {
  vec3 v = cameraPosition - vWPos; float d = length( v ); v /= d; vec2 p = vWPos.xz * uW.y; float t = uTime;
  vec2 fl = uFlow * t * uW.y; vec2 g = nrm( p - fl + t * vec2( 0.004, 0.003 ) ) + nrm( p * 1.7 - fl * 1.5 + vec2( 0.3, -0.005 * t ) ) * 0.8; if ( d < 60.0 ) g += nrm( p * 5.3 - fl * 3.0 - t * 0.011 ) * 0.5 * ( 1.0 - d / 60.0 );
  float amp = uW.x * ( 0.6 + uWind.z * 0.8 ) * ( 1.0 + uWx.x * 1.2 ); vec3 n = normalize( vec3( g.x * amp, 1.0, g.y * amp ) ); if ( n.y < 0.2 ) n = vec3( 0.0, 1.0, 0.0 );
  vec3 r = reflect( - v, n ); r.y = abs( r.y ); float ndv = max( dot( n, v ), 0.0 ); float fr = 0.02 + 0.98 * pow( 1.0 - ndv, 5.0 );
  vec3 am = ttAmbient( vWPos + vec3( 0.0, 0.3, 0.0 ), vec3( 0.0, 1.0, 0.0 ), normalize( r + vec3( 0.0, 0.15, 0.0 ) ) ); vec3 zen = ttSky( vec3( 0.0, 1.0, 0.0 ) );
  vec3 sky = mix( ttSky( normalize( r + vec3( 0.0, 0.03, 0.0 ) ) ), vec3( dot( zen, vec3( 0.33 ) ) ) * 2.2, smoothstep( 0.5, 0.95, uWx.w ) * 0.6 );
  vec3 refl = mix( uShade * ( zen * 1.4 + uSunCol * 0.03 ), sky, smoothstep( 0.1, 0.75, am.y ) );
  if ( uMirOn > 0.5 ) { vec4 q = uMir * vec4( vWPos.xyz, 1.0 ); vec2 uv = q.xy / q.w * 0.5 + 0.5; uv += n.xz * 0.09 / ( 1.0 + d * 0.03 ); vec3 m = texture2D( tMir, clamp( uv, 0.002, 0.998 ) ).rgb; refl = mix( refl, m, 0.94 ); }
  vec3 h = normalize( v + uSunDir ); float sp = pow( max( dot( n, h ), 0.0 ), 420.0 ) * 9.0 + pow( max( dot( n, h ), 0.0 ), 60.0 ) * 0.12; refl += uSunCol * sp * smoothstep( 0.3, 0.8, am.x ) * ttCloudShadow( vWPos );
  float dep = max( vD, 0.0 ) / max( ndv, 0.35 ); float body = 1.0 - exp( - dep * uW.z ); vec3 scat = uColor * ( zen * 1.1 * am.x + uSunCol * max( uSunDir.y, 0.0 ) * 0.16 * am.x );
  float foam = uFoam * smoothstep( 0.16, 0.0, vD ) * smoothstep( 0.45, 0.62, texture2D( uNoise, p * 2.2 - fl * 0.6 ).g + 0.14 * sin( t * 0.9 + vWPos.x * 0.4 ) );
  vec3 col = mix( scat * body, refl, fr ); float a = clamp( body + fr * ( 1.0 - body ), 0.0, 1.0 ); col = col / max( a, 0.02 ); col = mix( col, ( zen + uSunCol * 0.12 ) * 0.8, foam * 0.6 ); a = max( a, foam * 0.6 ); a *= smoothstep( 0.0, 0.035, vD );
  gl_FragColor = vec4( ttFog( ttLens( col, uEvi ), vWPos ), a );
}`;
export class Water {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial; mirror: Mirror = null;
  constructor(public def: WaterDef) {
    const st = def.step ?? 2; const o = def.outline; const R = def.rect ?? [Math.min(...o.map(p => p[0])), Math.min(...o.map(p => p[1])), Math.max(...o.map(p => p[0])), Math.max(...o.map(p => p[1]))]; const nx = Math.max(1, Math.min(300, Math.round((R[2] - R[0]) / st))), nz = Math.max(1, Math.min(300, Math.round((R[3] - R[1]) / st)));
    const P: number[] = [], D: number[] = [], I: number[] = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = R[0] + (R[2] - R[0]) * i / nx, z = R[1] + (R[3] - R[1]) * j / nz; P.push(x, def.y, z); D.push(def.y - def.bed(x, z)); if (i && j) { const k = j * (nx + 1) + i; const q = [k - nx - 2, k - nx - 1, k - 1, k]; if (Math.max(...q.map(a => D[a])) > -0.02) I.push(q[0], q[2], q[1], q[1], q[2], q[3]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(D, 1)); g.setIndex(I); g.computeBoundingSphere();
    this.mat = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F.replace('uniform vec3 uColor', 'uniform vec4 uWind; uniform vec3 uColor'), transparent: true, depthWrite: false, toneMapped: false, uniforms: { ...G, uEvi: { value: 'ABCD'.indexOf(def.evidence ?? 'C') + 1 }, uColor: { value: new THREE.Color(def.color) }, uShade: { value: new THREE.Color(def.shade ?? '#2c3a20') }, uW: { value: new THREE.Vector4(def.wave ?? 1.1, def.scale ?? 0.02, 1 / (def.clarity ?? 1.2), 0) }, uFlow: { value: new THREE.Vector2(...(def.flow ?? [0, 0])) }, tMir: { value: null }, uMir: { value: new THREE.Matrix4() }, uMirOn: { value: 0 }, uFoam: { value: def.foam ?? 0.35 } } });
    this.mat.onBeforeCompile = () => {}; this.mesh = new THREE.Mesh(g, this.mat); this.mesh.renderOrder = 60; this.mesh.matrixAutoUpdate = false; this.mesh.name = 'water';
  }
  useMirror(m: Mirror | null) { this.mirror = m; this.mat.uniforms.uMirOn.value = m ? 1 : 0; this.mat.uniforms.tMir.value = m?.target.texture ?? null; if (m) this.mat.uniforms.uMir.value = m.matrix; }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); this.mirror?.dispose(); }
}
