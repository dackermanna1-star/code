/**
 * Sky, sun and image-based ambient light.
 * Single-scattering atmosphere (Rayleigh + Mie + ozone) evaluated into a small look-up texture only when the sun or the
 * haze changes; the dome, the fog and the ambient probe all read that one texture, so horizons always match.
 */
import * as THREE from 'three';
import { G, TT_PARS } from './shaderlib.ts';
import { draw, pass } from './fullscreen.ts';

const LUT_FRAG = /* glsl */ `
varying vec2 vUv;
uniform vec3 uSun; uniform vec4 uAtm; // rayleigh mul, mie mul, mie g, ozone mul
const float R0 = 6360.0, R1 = 6460.0;
const vec3 bR = vec3( 5.802, 13.558, 33.1 ) * 1e-3;
const float bM = 3.996e-3;
const vec3 bO = vec3( 0.650, 1.881, 0.085 ) * 1e-3;
float hit( vec3 o, vec3 d, float r ) { float b = dot( o, d ); float c = dot( o, o ) - r * r; float h = b * b - c; if ( h < 0.0 ) return -1.0; h = sqrt( h ); return -b + h; }
bool ground( vec3 o, vec3 d ) { float b = dot( o, d ); float c = dot( o, o ) - R0 * R0; return b < 0.0 && b * b - c > 0.0 && c > 0.0; }
vec3 dens( float h ) { return vec3( exp( - h / 8.0 ) * uAtm.x, exp( - h / 1.2 ) * uAtm.y, max( 0.0, 1.0 - abs( h - 25.0 ) / 15.0 ) * uAtm.w ); }
vec3 ext( vec3 od ) { return bR * od.x + bM * 1.11 * od.y + bO * od.z; }
void main() {
  float az = ( vUv.x - 0.5 ) * 6.2831853;
  float v = clamp( ( vUv.y - 0.0078125 ) / 0.984375, 0.0, 1.0 );
  float el = v * v * 1.5707963;
  vec3 d = vec3( cos( el ) * cos( az ), sin( el ), cos( el ) * sin( az ) );
  vec3 o = vec3( 0.0, R0 + 0.15, 0.0 );
  float tMax = hit( o, d, R1 );
  const int N = 28;
  vec3 sum = vec3( 0.0 ), sumM = vec3( 0.0 ), ms = vec3( 0.0 ); vec3 od = vec3( 0.0 );
  float prev = 0.0;
  for ( int i = 0; i < N; i ++ ) {
    float f = ( float( i ) + 1.0 ) / float( N ); float t = tMax * f * f; float dt = t - prev; float tm = prev + dt * 0.5; prev = t;
    vec3 p = o + d * tm; float h = length( p ) - R0; vec3 de = dens( h ) * dt; od += de;
    vec3 tv = exp( - ext( od ) );
    if ( ! ground( p, uSun ) ) {
      float ts = hit( p, uSun, R1 ); vec3 ol = vec3( 0.0 );
      for ( int j = 0; j < 6; j ++ ) { vec3 q = p + uSun * ts * ( float( j ) + 0.5 ) / 6.0; ol += dens( max( length( q ) - R0, 0.0 ) ) * ts / 6.0; }
      vec3 T = tv * exp( - ext( ol ) );
      sum += de.x * T; sumM += de.y * T;
    }
    ms += ( de.x * bR + de.y * bM ) * tv;
  }
  float mu = dot( d, uSun ); float g = uAtm.z;
  float pR = 0.0596831 * ( 1.0 + mu * mu );
  float pM = 0.1193662 * ( 1.0 - g * g ) * ( 1.0 + mu * mu ) / ( ( 2.0 + g * g ) * pow( 1.0 + g * g - 2.0 * g * mu, 1.5 ) );
  vec3 L = sum * bR * pR + sumM * bM * min( pM, 3.0 );
  // cheap multiple-scattering fill, proportional to sun height
  float s = smoothstep( -0.12, 0.35, uSun.y );
  L += ms * 0.055 * s * mix( vec3( 1.0, 0.72, 0.5 ), vec3( 1.0 ), smoothstep( 0.0, 0.3, uSun.y ) );
  L += vec3( 0.0006, 0.0011, 0.0024 ) * ( 1.0 - s ); // night airglow so that nights stay readable
  gl_FragColor = vec4( L, 1.0 );
}`;

const NOISE_FRAG = /* glsl */ `
varying vec2 vUv;
vec2 h2( vec2 p ) { p = vec2( dot( p, vec2( 127.1, 311.7 ) ), dot( p, vec2( 269.5, 183.3 ) ) ); return fract( sin( p ) * 43758.5453 ); }
float h1( vec2 p ) { return fract( sin( dot( p, vec2( 41.3, 289.1 ) ) ) * 45758.5453 ); }
float perlin( vec2 p, float per ) { vec2 i = floor( p ), f = fract( p ); vec2 u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
  #define GR( o ) dot( h2( mod( i + o, per ) ) * 2.0 - 1.0, f - o )
  return mix( mix( GR( vec2( 0, 0 ) ), GR( vec2( 1, 0 ) ), u.x ), mix( GR( vec2( 0, 1 ) ), GR( vec2( 1, 1 ) ), u.x ), u.y ); }
float worley( vec2 p, float per ) { vec2 i = floor( p ), f = fract( p ); float m = 1.0; for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) { vec2 o = vec2( x, y ); vec2 r = o + h2( mod( i + o, per ) + 7.0 ) - f; m = min( m, dot( r, r ) ); } return sqrt( m ); }
void main() {
  float a = 0.0, w = 0.5, p = 6.0; for ( int i = 0; i < 6; i ++ ) { a += perlin( vUv * p, p ) * w; w *= 0.52; p *= 2.0; }
  float c = 0.0; w = 0.55; p = 8.0; for ( int i = 0; i < 4; i ++ ) { c += ( 1.0 - worley( vUv * p, p ) ) * w; w *= 0.48; p *= 2.0; }
  float e = 0.0; w = 0.5; p = 32.0; for ( int i = 0; i < 4; i ++ ) { e += perlin( vUv * p, p ) * w; w *= 0.6; p *= 2.0; }
  gl_FragColor = vec4( a * 0.9 + 0.5, c * 0.95, e * 0.9 + 0.5, h1( floor( vUv * 512.0 ) ) );
}`;

const DOME_VERT = /* glsl */ `varying vec3 vWPos; varying vec3 vDir; void main(){ vDir = position; vWPos = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position * 100.0, 1.0 ); gl_Position = p.xyww; }`;
const DOME_FRAG = /* glsl */ `
#define uEvi 0.0
${TT_PARS.replace('uniform float uEvi;', '')}
varying vec3 vDir;
uniform float uProbe; uniform vec3 uGround; uniform float uStars; uniform vec3 uMoon; uniform float uMoonOn; uniform vec4 uCl; // cover, density, cirrus, scale
uniform mat3 uStarRot;
float cl( vec2 q, float cover ) {
  float b = texture2D( uNoise, q ).r * 0.66 + texture2D( uNoise, q * 2.7 + 0.31 ).g * 0.34;
  float e = texture2D( uNoise, q * 6.3 + 0.7 ).g * 0.55 + texture2D( uNoise, q * 15.1 + 0.13 ).g * 0.3 + texture2D( uNoise, q * 21.7 ).b * 0.25;
  float t = 1.0 - cover * 0.86; float n = b + 0.1 - ( 1.0 - e ) * 0.3 * ( 1.0 - cover * 0.6 );
  return smoothstep( t - 0.12, t + 0.12, n + 0.06 ); }
void main() {
  vec3 d = normalize( vDir );
  vec3 col = ttSky( vec3( d.x, max( d.y, 0.0 ), d.z ) );
  float mu = dot( d, uSunDir );
  if ( uProbe < 0.5 ) {
    float disc = smoothstep( 0.99996, 0.999985, mu );
    col += uSunCol * ( disc * 60.0 + 0.05 * pow( max( mu, 0.0 ), 900.0 ) + 0.012 * pow( max( mu, 0.0 ), 120.0 ) ) * step( 0.0, d.y );
    if ( uStars > 0.01 && d.y > 0.0 ) {
      vec3 sd = uStarRot * d; vec3 c = floor( sd * 190.0 ); float h = fract( sin( dot( c, vec3( 12.99, 78.23, 37.71 ) ) ) * 43758.5 );
      vec3 f = fract( sd * 190.0 ) - 0.5; float st = step( 0.9965, h ) * smoothstep( 0.28, 0.0, length( f ) ) * ( 0.25 + 3.0 * pow( fract( h * 917.0 ), 6.0 ) );
      float mw = texture2D( uNoise, sd.xz * 0.9 ).r * exp( - pow( sd.y * 3.0 + sd.x * 1.2, 2.0 ) );
      col += ( st * 0.05 + mw * 0.0016 ) * uStars * smoothstep( 0.0, 0.25, d.y );
    }
    float md = dot( d, uMoon ); col += uMoonOn * vec3( 0.9, 0.95, 1.0 ) * ( smoothstep( 0.99995, 0.99997, md ) * 0.35 + 0.004 * pow( max( md, 0.0 ), 300.0 ) );
  }
  if ( d.y > 0.005 ) {
    vec2 q = d.xz / ( d.y + 0.07 );
    vec2 off = uCloudOff;
    float fade = smoothstep( 0.005, 0.16, d.y );
    vec3 amb = ttSky( vec3( 0.0, 1.0, 0.0 ) ) * 0.55 + ttSky( normalize( vec3( d.x, 0.12, d.z ) ) ) * 0.5;
    // high cirrus
    if ( uCl.z > 0.01 ) { float ci = texture2D( uNoise, q * vec2( 0.05, 0.13 ) + off * 0.5 ).r * texture2D( uNoise, q.yx * vec2( 0.09, 0.27 ) + texture2D( uNoise, q * 0.07 ).g * 0.07 - off * 0.3 ).b; ci = smoothstep( 0.22, 0.5, ci ) * uCl.z * fade * 0.5; col = mix( col, uSunCol * ( 0.05 + 0.09 * pow( max( mu, 0.0 ), 6.0 ) ) + amb * 0.9, ci ); }
    float s = uCl.w;
    float c0 = cl( q * s + off * 2.2, uCl.x );
    if ( c0 > 0.003 ) {
      vec2 toSun = ( uSunDir.xz / max( uSunDir.y, 0.2 ) - q * 0.15 ) * 0.045 * s;
      float c1 = cl( q * s + off * 2.2 + toSun, uCl.x ); float c2 = cl( q * s + off * 2.2 + toSun * 2.4, uCl.x );
      float shade = exp( - ( c0 * 0.3 + c1 * 0.62 + c2 * 0.62 ) * uCl.y ); shade = mix( shade, sqrt( shade ), ( 1.0 - d.y ) * 0.8 * smoothstep( 1.0, 0.6, uCl.x ) );
      float silver = pow( max( mu, 0.0 ), 8.0 ) * ( 1.0 - c0 ) * 0.5;
      float ov = smoothstep( 0.72, 0.99, uCl.x ); vec3 cc = uCloudSun * ( 1.0 - ov ) * ( shade * 0.25 + silver * 0.25 ) + amb * ( 0.62 - 0.3 * c0 * min( uCl.y, 1.4 ) );
      cc = mix( cc, uOver.rgb * ( 0.5 + 0.5 * d.y ) * ( 0.72 + 0.56 * texture2D( uNoise, q * s * 0.9 + off * 2.0 ).r + 0.25 * ( texture2D( uNoise, q * s * 4.1 + off * 2.0 ).r - 0.5 ) ), ov );
      float a = clamp( c0 * 1.25, 0.0, 1.0 ) * fade;
      col = mix( col, cc, a );
    }
  }
  if ( uProbe > 0.5 ) { col = mix( col, uGround, smoothstep( 0.02, -0.06, d.y ) ); }
  else if ( d.y < 0.0 ) { col = mix( col, col * 0.75, smoothstep( 0.0, -0.2, d.y ) ); }
  gl_FragColor = vec4( min( col, vec3( 900.0 ) ), 1.0 );
}`;

export interface AtmosphereParams {
  rayleigh: number; mie: number; mieG: number; ozone: number;
  /** average ground albedo colour, drives bounce light from below */
  ground: THREE.ColorRepresentation;
}

export class Sky {
  readonly dome: THREE.Mesh;
  private lut: THREE.WebGLRenderTarget; private lutMat: THREE.ShaderMaterial;
  private noise: THREE.WebGLRenderTarget;
  private pmrem: THREE.PMREMGenerator; private env: THREE.WebGLRenderTarget = null;
  private probeScene = new THREE.Scene(); private probeMat: THREE.ShaderMaterial; private domeMat: THREE.ShaderMaterial;
  readonly sunDir = new THREE.Vector3(0.3, 0.8, 0.2);
  readonly sunColor = new THREE.Color();
  readonly moonDir = new THREE.Vector3();
  /** direct light after clouds; W/m²-like arbitrary units (noon ≈ 20) */
  sunStrength = 1;
  night = 0;
  atm: AtmosphereParams = { rayleigh: 1, mie: 1, mieG: 0.78, ozone: 1, ground: '#8a7a60' };
  cover = 0.3; density = 0.8; cirrus = 0.4; cloudScale = 0.05;
  private lastSun = new THREE.Vector3(9, 9, 9); private lastKey = '';
  static readonly SUN = 20;

  constructor(private r: THREE.WebGLRenderer) {
    this.lut = new THREE.WebGLRenderTarget(128, 64, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
    this.lutMat = pass(LUT_FRAG, { uSun: { value: this.sunDir }, uAtm: { value: new THREE.Vector4() } });
    this.noise = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 });
    const nm = pass(NOISE_FRAG, {}); draw(r, nm, this.noise); nm.dispose(); r.setRenderTarget(null);
    G.uNoise.value = this.noise.texture; G.uSkyLut.value = this.lut.texture;
    G.uSkyGain.value = Sky.SUN;
    const mk = (probe: number) => {
      const m = new THREE.ShaderMaterial({
        vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: probe === 0, toneMapped: false,
        uniforms: { ...G, uProbe: { value: probe }, uGround: { value: new THREE.Color() }, uStars: { value: 0 }, uMoon: { value: this.moonDir }, uMoonOn: { value: 0 }, uCl: { value: new THREE.Vector4() }, uStarRot: { value: new THREE.Matrix3() } },
      });
      m.onBeforeCompile = () => {}; return m;
    };
    this.domeMat = mk(0); this.probeMat = mk(1);
    const g = new THREE.IcosahedronGeometry(1, 3);
    this.dome = new THREE.Mesh(g, this.domeMat); this.dome.frustumCulled = false; this.dome.renderOrder = 50; this.dome.name = 'sky';
    this.dome.userData.noShadow = true;
    const pd = new THREE.Mesh(g, this.probeMat); pd.frustumCulled = false; this.probeScene.add(pd);
    this.pmrem = new THREE.PMREMGenerator(r);
  }

  /** Solar position. lat in degrees, dayOfYear 1–365, hour = local solar time. North = -z, east = +x. */
  static sunPosition(lat: number, dayOfYear: number, hour: number, out: THREE.Vector3, obliquity = 23.44) {
    const dec = -obliquity * Math.cos(((dayOfYear + 10) / 365.25) * 2 * Math.PI) * Math.PI / 180;
    const H = (hour - 12) * 15 * Math.PI / 180, L = lat * Math.PI / 180;
    const sinEl = Math.sin(L) * Math.sin(dec) + Math.cos(L) * Math.cos(dec) * Math.cos(H);
    const e = -Math.cos(dec) * Math.sin(H);
    const n = Math.sin(dec) * Math.cos(L) - Math.cos(dec) * Math.sin(L) * Math.cos(H);
    return out.set(e, sinEl, -n).normalize();
  }

  private transmittance(el: number, out: THREE.Color) {
    // Kasten–Young air mass
    const deg = Math.max(el * 180 / Math.PI, -1.2);
    const m = 1 / (Math.sin(Math.max(deg, 0.1) * Math.PI / 180) + 0.50572 * Math.pow(deg + 6.07995, -1.6364));
    const a = this.atm;
    const R = [5.802e-3, 13.558e-3, 33.1e-3], O = [0.65e-3, 1.881e-3, 0.085e-3];
    const f = (i: number) => Math.exp(-m * (R[i] * 8 * a.rayleigh + 4.4e-3 * 1.2 * a.mie + O[i] * 15 * a.ozone));
    out.setRGB(f(0), f(1), f(2));
    const fade = THREE.MathUtils.smoothstep(deg, -0.8, 1.5); out.multiplyScalar(fade);
    return out;
  }

  /** Returns true when the ambient probe was refreshed. */
  update(scene: THREE.Scene, camPos: THREE.Vector3, force = false): boolean {
    const el = Math.asin(THREE.MathUtils.clamp(this.sunDir.y, -1, 1));
    this.night = 1 - THREE.MathUtils.smoothstep(el * 180 / Math.PI, -9, 1);
    const sun = this.transmittance(el, this.sunColor);
    const direct = 1 - THREE.MathUtils.smoothstep(this.cover, 0.62, 0.98) * 0.94;
    this.sunStrength = direct;
    G.uCloudSun.value.copy(sun).multiplyScalar(Sky.SUN);
    // radiance of a closed cloud deck (CIE overcast: zenith twice as bright as the horizon), thinner cloud lets more through
    const top = (sun.r * 0.3 + sun.g * 0.6 + sun.b * 0.1) * Sky.SUN * Math.max(this.sunDir.y + 0.04, 0) + 0.5 * THREE.MathUtils.smoothstep(el, -0.16, 0.12); const od = 0.115 * Math.exp(-(this.density - 1.1) * 0.9) * top + 0.004; G.uOver.value.set(od * 0.96, od, od * 1.05, 0);
    sun.multiplyScalar(Sky.SUN * direct);
    G.uSunDir.value.copy(this.sunDir); G.uSunCol.value.copy(sun);
    G.uWx.value.w = this.cover;
    for (const m of [this.domeMat, this.probeMat]) {
      m.uniforms.uCl.value.set(this.cover, this.density, this.cirrus, this.cloudScale);
      m.uniforms.uStars.value = this.night * (1 - this.cover * 0.8); m.uniforms.uMoonOn.value = this.night * (1 - this.cover * 0.7);
    }
    const key = [this.atm.rayleigh, this.atm.mie, this.atm.mieG, this.atm.ozone, this.cover.toFixed(1), this.density.toFixed(1), this.cirrus.toFixed(1), G.uWx.value.y.toFixed(1)].join();
    const moved = this.lastSun.angleTo(this.sunDir) > (el < 0.25 ? 0.012 : 0.03);
    if (!force && !moved && key === this.lastKey) return false;
    this.lastSun.copy(this.sunDir); this.lastKey = key;
    this.lutMat.uniforms.uAtm.value.set(this.atm.rayleigh, this.atm.mie, this.atm.mieG, this.atm.ozone);
    draw(this.r, this.lutMat, this.lut);
    // ground seen by the probe: lit by sun + sky
    const gr = this.probeMat.uniforms.uGround.value as THREE.Color; gr.set(this.atm.ground);
    const snow = G.uWx.value.y; if (snow > 0) gr.lerp(new THREE.Color(0.8, 0.84, 0.9), snow * 0.8);
    const sy = Math.max(this.sunDir.y, 0) * 0.318 * 0.7; const amb = 0.9 * THREE.MathUtils.smoothstep(el, -0.15, 0.5) + 0.003;
    gr.r *= sun.r * sy + amb; gr.g *= sun.g * sy + amb; gr.b *= sun.b * sy + amb * 1.1;
    const old = this.env;
    this.env = this.pmrem.fromScene(this.probeScene, 0.0, 0.1, 10, { size: 128 } as any);
    scene.environment = this.env.texture;
    old?.dispose();
    this.r.setRenderTarget(null);
    return true;
  }
  get noiseTexture() { return this.noise.texture; }
  dispose() { this.env?.dispose(); this.env = null; this.lastKey = ''; }
}
