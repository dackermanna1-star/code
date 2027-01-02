/** HDR frame: MSAA scene → half-res ambient occlusion → bloom → eye adaptation → filmic grade. All passes are single triangles. */
import * as THREE from 'three';
import { draw, pass } from './fullscreen.ts';
import { G } from './shaderlib.ts';

export interface Grade { exposure: number; contrast: number; saturation: number; temperature: number; tint: number; lift: [number, number, number]; gain: [number, number, number]; vignette: number; bloom: number; /** eye adaptation limits (EV) */ minEV: number; maxEV: number; shafts: number }
export const DEFAULT_GRADE: Grade = { exposure: 1, contrast: 1.3, saturation: 1.28, temperature: 0, tint: 0, lift: [0, 0, 0], gain: [1, 1, 1], vignette: 0.22, bloom: 0.05, minEV: -2.2, maxEV: 4.2, shafts: 0.35 };

const AO = /* glsl */ `
varying vec2 vUv; uniform sampler2D tD; uniform mat4 uIP; uniform vec2 uPx; uniform vec4 uP; // near, far, radius, projScale
float lin( float d ) { return uP.x * uP.y / ( uP.y - d * ( uP.y - uP.x ) ); }
vec3 pos( vec2 uv ) { float d = texture2D( tD, uv ).r; float z = lin( d ); vec4 v = uIP * vec4( uv * 2.0 - 1.0, 1.0, 1.0 ); vec3 r = v.xyz / v.w; return r * ( z / - r.z ); }
void main() {
  float d0 = texture2D( tD, vUv ).r; if ( d0 >= 0.99999 ) { gl_FragColor = vec4( 1.0, 1.0, 0.0, 1.0 ); return; }
  vec3 p = pos( vUv );
  vec3 r = pos( vUv + vec2( uPx.x, 0.0 ) ) - p, l = p - pos( vUv - vec2( uPx.x, 0.0 ) ); vec3 t = pos( vUv + vec2( 0.0, uPx.y ) ) - p, b = p - pos( vUv - vec2( 0.0, uPx.y ) );
  vec3 n = normalize( cross( abs( r.z ) < abs( l.z ) ? r : l, abs( t.z ) < abs( b.z ) ? t : b ) );
  float rad = uP.z; float sr = clamp( rad * uP.w / - p.z, 3.0, 90.0 );
  float ign = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
  float o = 0.0;
  for ( int i = 0; i < AO_N; i ++ ) {
    float a = ( float( i ) + ign ) / float( AO_N ); float ph = ( float( i ) * 2.39996 + ign * 6.2831853 );
    vec2 uv = vUv + vec2( cos( ph ), sin( ph ) ) * a * sr * uPx;
    vec3 v = pos( uv ) - p; float vv = dot( v, v ); float vn = dot( v, n ) - 0.012 * - p.z * 0.12 - 0.008;
    o += max( 0.0, vn ) / ( vv + 0.03 ) * max( 0.0, 1.0 - vv / ( rad * rad ) ) * rad;
  }
  float ao = clamp( 1.0 - o * 1.35 / float( AO_N ), 0.0, 1.0 );
  gl_FragColor = vec4( mix( ao, 1.0, smoothstep( 60.0, 120.0, - p.z ) ), 1.0, 0.0, 1.0 );
}`;
const BLUR = /* glsl */ `
varying vec2 vUv; uniform sampler2D tA, tD; uniform vec2 uPx, uDir; uniform vec4 uP;
float lin( float d ) { return uP.x * uP.y / ( uP.y - d * ( uP.y - uP.x ) ); }
void main() { float z = lin( texture2D( tD, vUv ).r ); float s = 0.0, w = 0.0; for ( int i = -3; i <= 3; i ++ ) { vec2 uv = vUv + uDir * uPx * float( i ); float zi = lin( texture2D( tD, uv ).r ); float k = exp( - float( i * i ) * 0.12 ) * max( 0.0, 1.0 - abs( zi - z ) / ( 0.03 * z + 0.05 ) ); s += texture2D( tA, uv ).r * k; w += k; } gl_FragColor = vec4( w > 0.0 ? s / w : 1.0 ); }`;
const DOWN = /* glsl */ `
varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx; uniform float uFirst;
vec3 f( vec2 o ) { vec3 c = texture2D( tA, vUv + o * uPx ).rgb; c = min( c, vec3( 400.0 ) ); return uFirst > 0.5 ? c / ( 1.0 + max( c.r, max( c.g, c.b ) ) * 0.03 ) : c; }
void main() { vec3 c = f( vec2( 0.0 ) ) * 4.0 + f( vec2( -1.0, -1.0 ) ) + f( vec2( 1.0, -1.0 ) ) + f( vec2( -1.0, 1.0 ) ) + f( vec2( 1.0, 1.0 ) ); gl_FragColor = vec4( c / 8.0, 1.0 ); }`;
const UP = /* glsl */ `
varying vec2 vUv; uniform sampler2D tA, tB; uniform vec2 uPx; uniform float uMix;
void main() { vec3 c = vec3( 0.0 ); for ( int i = 0; i < 4; i ++ ) { float a = float( i ) * 1.5708; c += texture2D( tA, vUv + vec2( cos( a ), sin( a ) ) * uPx * 1.5 ).rgb * 0.17 + texture2D( tA, vUv + vec2( cos( a + 0.785 ), sin( a + 0.785 ) ) * uPx ).rgb * 0.08; } gl_FragColor = vec4( mix( texture2D( tB, vUv ).rgb, c, uMix ), 1.0 ); }`;
const LUM = /* glsl */ `varying vec2 vUv; uniform sampler2D tA; void main(){ vec3 c = texture2D( tA, vUv ).rgb; float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); vec2 q = vUv - vec2( 0.5, 0.45 ); float w = exp( - dot( q, q ) * 3.0 ); gl_FragColor = vec4( log2( clamp( l, 0.002, 60.0 ) ) * w, w, 0.0, 1.0 ); }`;
const ADAPT = /* glsl */ `varying vec2 vUv; uniform sampler2D tL, tP; uniform float uK; void main(){ vec2 a = textureLod( tL, vec2( 0.5 ), 6.0 ).rg; float ev = a.r / max( a.g, 1e-3 ); float p = texture2D( tP, vec2( 0.5 ) ).r; gl_FragColor = vec4( uK > 0.999 ? ev : mix( p, ev, uK ), 0.0, 0.0, 1.0 ); }`;
const SHAFT = /* glsl */ `varying vec2 vUv; uniform sampler2D tA, tD; uniform vec3 uS; void main(){ vec2 st = ( uS.xy - vUv ) / 20.0; vec2 uv = vUv + st * fract( 52.98 * fract( dot( gl_FragCoord.xy, vec2( 0.0671, 0.00584 ) ) ) ); vec3 s = vec3( 0.0 ); float w = 1.0; for ( int i = 0; i < 18; i ++ ) { float sky = step( 0.99999, texture2D( tD, uv ).r ); s += min( texture2D( tA, uv ).rgb, vec3( 60.0 ) ) * sky * w; w *= 0.94; uv += st; } float r = length( ( uS.xy - vUv ) * vec2( 1.6, 1.0 ) ); gl_FragColor = vec4( s / 18.0 * uS.z * exp( - r * 2.2 ), 1.0 ); }`;
const FINAL = /* glsl */ `
varying vec2 vUv; uniform sampler2D tC, tAO, tB, tE, tS; uniform vec2 uPx; uniform float uT, uAO, uShafts, uFade, uSharp; uniform vec3 uFadeCol; uniform vec4 uG0; uniform vec4 uG1; uniform vec3 uLift, uGain; uniform vec3 uEV; uniform vec4 uGhost;
vec3 agx( vec3 c ) {
  const mat3 i = mat3( 0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859 );
  const mat3 o = mat3( 1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405 );
  c = i * c; c = clamp( ( log2( max( c, 1e-10 ) ) + 12.47393 ) / 16.5, 0.0, 1.0 );
  vec3 x2 = c * c, x4 = x2 * x2; c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
  return c;
}
vec3 agxOut( vec3 c ) { const mat3 o = mat3( 1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405 ); return o * c; }
void main() {
  vec3 c = texture2D( tC, vUv ).rgb;
  if ( uSharp > 0.0 ) { vec3 n = ( texture2D( tC, vUv + vec2( uPx.x, 0.0 ) ).rgb + texture2D( tC, vUv - vec2( uPx.x, 0.0 ) ).rgb + texture2D( tC, vUv + vec2( 0.0, uPx.y ) ).rgb + texture2D( tC, vUv - vec2( 0.0, uPx.y ) ).rgb ) * 0.25; vec3 d = c - n; c = max( c + clamp( d, - c * 0.35, c * 0.35 ) * uSharp, 0.0 ); }
  float ao = mix( 1.0, texture2D( tAO, vUv ).r, uAO );
  float ev = clamp( texture2D( tE, vec2( 0.5 ) ).r, uEV.x, uEV.y );
  float lum = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c *= mix( ao, 1.0, 0.45 * smoothstep( exp2( ev ) * 0.5, exp2( ev ) * 4.0, lum ) );
  c = mix( c, texture2D( tB, vUv ).rgb, uG1.w );
  c += texture2D( tS, vUv ).rgb * uShafts;
  c *= uG0.x * uEV.z * 0.34 / exp2( ev * 0.84 );
  vec2 q = vUv - 0.5; c *= 1.0 - uG1.z * smoothstep( 0.12, 0.75, dot( q, q ) * 1.9 );
  c *= vec3( 1.0 + uG1.x * 0.12, 1.0 + uG1.y * 0.06, 1.0 - uG1.x * 0.12 ) * uGain;
  c = agx( c );
  c = clamp( c + uLift * ( 1.0 - c ), 0.0, 1.0 );
  c = pow( c, vec3( uG0.y ) ); float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); c = mix( vec3( l ), c, uG0.z );
  c = clamp( agxOut( c ), 0.0, 1.0 );
  float gn = fract( sin( dot( gl_FragCoord.xy + uT * 61.0, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5;
  c += gn * ( 0.012 + 0.006 * ( 1.0 - l ) );
  c = mix( c, uFadeCol, uFade );
  gl_FragColor = vec4( c, 1.0 );
}`;

export interface PostQuality { msaa: number; ao: 0 | 1 | 2; bloom: boolean; shafts: boolean; sharpen: number }

export class Post {
  hdr: THREE.WebGLRenderTarget; private ao: THREE.WebGLRenderTarget; private ao2: THREE.WebGLRenderTarget; private chain: THREE.WebGLRenderTarget[] = []; private ups: THREE.WebGLRenderTarget[] = [];
  private lum: THREE.WebGLRenderTarget; private ev: THREE.WebGLRenderTarget[]; private shaft: THREE.WebGLRenderTarget; private white: THREE.DataTexture; private black: THREE.DataTexture;
  private mAO: THREE.ShaderMaterial; private mBlur = pass(BLUR, { tA: { value: null }, tD: { value: null }, uPx: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2() }, uP: { value: new THREE.Vector4() } });
  private mDown = pass(DOWN, { tA: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } }); private mUp = pass(UP, { tA: { value: null }, tB: { value: null }, uPx: { value: new THREE.Vector2() }, uMix: { value: 0.6 } });
  private mLum = pass(LUM, { tA: { value: null } }); private mAdapt = pass(ADAPT, { tL: { value: null }, tP: { value: null }, uK: { value: 1 } }); private mShaft = pass(SHAFT, { tA: { value: null }, tD: { value: null }, uS: { value: new THREE.Vector3() } });
  private mFinal = pass(FINAL, { tC: { value: null }, tAO: { value: null }, tB: { value: null }, tE: { value: null }, tS: { value: null }, uPx: { value: new THREE.Vector2() }, uT: { value: 0 }, uAO: { value: 1 }, uShafts: { value: 0 }, uFade: { value: 0 }, uFadeCol: { value: new THREE.Color(0, 0, 0) }, uSharp: { value: 0 }, uG0: { value: new THREE.Vector4() }, uG1: { value: new THREE.Vector4() }, uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3() }, uEV: { value: new THREE.Vector3() }, uGhost: { value: new THREE.Vector4() } });
  grade: Grade = { ...DEFAULT_GRADE }; q: PostQuality = { msaa: 4, ao: 1, bloom: true, shafts: true, sharpen: 0.3 };
  fade = 0; readonly fadeColor: THREE.Color; snapExposure = true; exposureBias = 1;
  w = 1; h = 1;

  constructor(private r: THREE.WebGLRenderer) {
    const o = { type: THREE.HalfFloatType, depthBuffer: false } as const;
    this.lum = new THREE.WebGLRenderTarget(64, 64, { ...o, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.ev = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { ...o, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.white.needsUpdate = true; this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.mAO = pass(AO, { tD: { value: null }, uIP: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uP: { value: new THREE.Vector4() } }, { defines: { AO_N: 7 } });
    this.fadeColor = this.mFinal.uniforms.uFadeCol.value;
  }
  setSize(w: number, h: number) {
    w = Math.max(64, Math.round(w)); h = Math.max(64, Math.round(h)); if (w === this.w && h === this.h && this.hdr?.samples === this.q.msaa) return; this.w = w; this.h = h;
    this.freeTargets();
    const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter;
    this.hdr = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.q.msaa, depthTexture: d });
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2); const a = { depthBuffer: false, format: THREE.RedFormat } as const;
    this.ao = new THREE.WebGLRenderTarget(hw, hh, a); this.ao2 = new THREE.WebGLRenderTarget(hw, hh, a);
    const o = { type: THREE.HalfFloatType, depthBuffer: false } as const; let cw = hw, ch = hh;
    for (let i = 0; i < 6 && Math.min(cw, ch) > 6; i++) { this.chain.push(new THREE.WebGLRenderTarget(cw, ch, o)); this.ups.push(new THREE.WebGLRenderTarget(cw, ch, o)); cw = Math.ceil(cw / 2); ch = Math.ceil(ch / 2); }
    this.shaft = new THREE.WebGLRenderTarget(Math.ceil(w / 4), Math.ceil(h / 4), o);
  }
  private freeTargets() { this.hdr?.depthTexture?.dispose(); for (const t of [this.hdr, this.ao, this.ao2, this.shaft, ...this.chain, ...this.ups]) t?.dispose(); this.chain = []; this.ups = []; }

  render(cam: THREE.PerspectiveCamera, dt: number) {
    const r = this.r, D = this.hdr.depthTexture, P = new THREE.Vector4(cam.near, cam.far, 0.55, cam.projectionMatrix.elements[5] * this.h * 0.25); const ac = r.autoClear; r.autoClear = false;
    let aoT: THREE.Texture = this.white;
    if (this.q.ao > 0) {
      const u = this.mAO.uniforms; if (this.mAO.defines.AO_N !== (this.q.ao > 1 ? 12 : 7)) { this.mAO.defines.AO_N = this.q.ao > 1 ? 12 : 7; this.mAO.needsUpdate = true; }
      u.tD.value = D; u.uIP.value.copy(cam.projectionMatrixInverse); u.uPx.value.set(1 / this.ao.width, 1 / this.ao.height); u.uP.value.copy(P); draw(r, this.mAO, this.ao);
      const b = this.mBlur.uniforms; b.tD.value = D; b.uP.value.copy(P); b.uPx.value.copy(u.uPx.value);
      b.tA.value = this.ao.texture; b.uDir.value.set(1, 0); draw(r, this.mBlur, this.ao2); b.tA.value = this.ao2.texture; b.uDir.value.set(0, 1); draw(r, this.mBlur, this.ao); aoT = this.ao.texture;
    }
    const n = this.q.bloom ? this.chain.length : 1; let src: THREE.Texture = this.hdr.texture, sw = this.w, sh = this.h;
    for (let i = 0; i < n; i++) { const u = this.mDown.uniforms; u.tA.value = src; u.uPx.value.set(1 / sw, 1 / sh); u.uFirst.value = i === 0 ? 1 : 0; draw(r, this.mDown, this.chain[i]); src = this.chain[i].texture; sw = this.chain[i].width; sh = this.chain[i].height; }
    let bloomT: THREE.Texture = this.chain[0].texture;
    if (this.q.bloom) { let cur = this.chain[n - 1].texture, cw = this.chain[n - 1].width, ch = this.chain[n - 1].height; for (let i = n - 2; i >= 0; i--) { const u = this.mUp.uniforms; u.tA.value = cur; u.tB.value = this.chain[i].texture; u.uPx.value.set(1 / cw, 1 / ch); u.uMix.value = 0.62; draw(r, this.mUp, this.ups[i]); cur = this.ups[i].texture; cw = this.ups[i].width; ch = this.ups[i].height; } bloomT = cur; }
    this.mLum.uniforms.tA.value = this.chain[Math.min(2, n - 1)].texture; draw(r, this.mLum, this.lum);
    const au = this.mAdapt.uniforms; au.tL.value = this.lum.texture; au.tP.value = this.ev[1].texture; au.uK.value = this.snapExposure ? 1 : 1 - Math.exp(-dt * 1.7); this.snapExposure = false; draw(r, this.mAdapt, this.ev[0]); this.ev.reverse();
    let shaftT: THREE.Texture = this.black; let sh0 = 0;
    if (this.q.shafts && this.grade.shafts > 0) {
      const s = new THREE.Vector3().copy(G.uSunDir.value).multiplyScalar(1000).add(cam.position).project(cam); const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).dot(G.uSunDir.value);
      if (f > 0.15 && Math.abs(s.x) < 1.7 && Math.abs(s.y) < 1.9) { sh0 = this.grade.shafts * THREE.MathUtils.smoothstep(f, 0.15, 0.6); const u = this.mShaft.uniforms; u.tA.value = this.chain[0].texture; u.tD.value = D; u.uS.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, 1); draw(r, this.mShaft, this.shaft); shaftT = this.shaft.texture; }
    }
    const g = this.grade, u = this.mFinal.uniforms; u.tC.value = this.hdr.texture; u.tAO.value = aoT; u.tB.value = bloomT; u.tE.value = this.ev[1].texture; u.tS.value = shaftT; u.uShafts.value = sh0; u.uPx.value.set(1 / this.w, 1 / this.h); u.uT.value = (performance.now() % 10000) / 1000; u.uAO.value = this.q.ao > 0 ? 1 : 0; u.uSharp.value = this.q.sharpen; u.uFade.value = this.fade;
    u.uG0.value.set(g.exposure, g.contrast, g.saturation, 0); u.uG1.value.set(g.temperature, g.tint, g.vignette, this.q.bloom ? g.bloom : 0); u.uLift.value.set(...g.lift); u.uGain.value.set(...g.gain); u.uEV.value.set(g.minEV, g.maxEV, this.exposureBias);
    draw(r, this.mFinal, null); r.autoClear = ac;
  }
  dispose() { this.freeTargets(); }
}
