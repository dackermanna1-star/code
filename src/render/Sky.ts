import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { U } from './shared';
import { clamp, lerp, smoothstep } from '../core/math';

type V3 = [number, number, number];
/** Look keyed by sun elevation in degrees. Colours are linear radiance. */
interface Key { e: number; sun: V3; zen: V3; hor: V3; glow: V3; fog: V3; night: number; exp: number; env: number }
const KEYS: Key[] = [
  { e: -22, sun: [0.16, 0.22, 0.38], zen: [0.0032, 0.0055, 0.013], hor: [0.026, 0.026, 0.034], glow: [0.03, 0.025, 0.03], fog: [0.02, 0.02, 0.026], night: 1, exp: 1.75, env: 1.15 },
  { e: -9, sun: [0.16, 0.22, 0.4], zen: [0.012, 0.03, 0.085], hor: [0.075, 0.09, 0.15], glow: [0.2, 0.12, 0.12], fog: [0.05, 0.062, 0.1], night: 0.95, exp: 1.6, env: 1.1 },
  { e: -4, sun: [0.12, 0.15, 0.25], zen: [0.035, 0.075, 0.19], hor: [0.2, 0.2, 0.28], glow: [0.95, 0.42, 0.2], fog: [0.14, 0.15, 0.21], night: 0.75, exp: 1.4, env: 1.05 },
  { e: 1.5, sun: [4.2, 1.35, 0.35], zen: [0.12, 0.2, 0.46], hor: [0.78, 0.5, 0.42], glow: [5.2, 1.9, 0.5], fog: [0.5, 0.35, 0.33], night: 0.35, exp: 1.12, env: 0.85 },
  { e: 9, sun: [10.5, 5.4, 2.1], zen: [0.17, 0.36, 0.8], hor: [1.15, 0.95, 0.72], glow: [4.6, 2.5, 1.1], fog: [0.8, 0.64, 0.49], night: 0.06, exp: 0.92, env: 0.78 },
  { e: 20, sun: [12.5, 9.2, 6], zen: [0.17, 0.42, 1.0], hor: [0.98, 1.1, 1.22], glow: [2.4, 1.9, 1.35], fog: [0.72, 0.79, 0.86], night: 0, exp: 0.82, env: 0.75 },
  { e: 50, sun: [12.5, 11, 9], zen: [0.17, 0.45, 1.15], hor: [0.92, 1.12, 1.35], glow: [1.9, 1.7, 1.4], fog: [0.74, 0.86, 0.98], night: 0, exp: 0.78, env: 0.75 },
];
export const TIMES = { midday: 13, golden: 17.35, sunset: 18.35, blue: 19.15, night: 22.5, dawn: 6.9 } as const;
export type TimeName = keyof typeof TIMES;

const DOME = /* glsl */ `
varying vec3 vD; uniform vec3 uZen,uHor,uGlow,uSunD,uSunC,uGround,uCloudLit,uCloudDark; uniform float uCover,uTime,uNightS,uEnvPass; uniform sampler2D uNoise;
float fbm(vec2 p){ float a=textureLod(uNoise,p,0.).r*.5+textureLod(uNoise,p*2.13+.3,0.).g*.25+textureLod(uNoise,p*4.7+.7,0.).b*.14+textureLod(uNoise,p*9.7,0.).a*.07; return a/.96; }
void main(){
  vec3 d=normalize(vD); float y=max(d.y,0.), sd=max(dot(d,uSunD),0.);
  float h=pow(1.-y,4.5); vec3 c=mix(uZen,uHor,h*.92+.08*(1.-y));
  float az=max(dot(normalize(d.xz+1e-5),normalize(uSunD.xz+1e-5)),0.);
  c+=uGlow*(pow(az,3.)*pow(1.-y,9.)*.55+pow(sd,18.)*.22+pow(sd,120.)*.35)*(1.-uCover*.85);
  if(uNightS>.3&&uEnvPass<.5){ vec3 g=floor(d*190.); float s=fract(sin(dot(g,vec3(12.98,78.2,37.7)))*43758.5); vec3 f=fract(d*190.)-.5; c+=vec3(.8,.9,1.)*step(.9975,s)*smoothstep(.3,.0,length(f))*(uNightS-.3)*1.2*smoothstep(.05,.4,y)*(1.-uCover)*(.6+.4*sin(uTime*3.+s*900.)); }
  float disc=smoothstep(.99985,.99996,sd); if(uEnvPass<.5) c+=uSunC*disc*22.*(1.-smoothstep(.2,.7,uCover));
  if(d.y>.008){
    vec2 p=d.xz/(d.y+.09); vec2 w=vec2(uTime*.0011,uTime*.0006);
    float n=fbm(p*.045+w), n2=fbm(p*.045+w+normalize(uSunD.xz+1e-4)*.013); float th=mix(.63,.2,uCover); float a=smoothstep(th,th+mix(.2,.34,uCover),n);
    float lit=clamp((n-n2)*3.2+.45,0.,1.); vec3 cc=mix(uCloudDark,uCloudLit,lit*(1.-uCover*.55)); cc+=uSunC*.05*pow(sd,8.)*(1.-a)*(1.-uCover);
    float thick=smoothstep(th,1.,n); cc=mix(cc,uCloudDark,thick*.55);
    float cir=smoothstep(.45,.95,fbm(vec2(p.x*.018+p.y*.006,p.y*.06)+w*.4))*.35*(1.-uCover); c=mix(c,mix(uHor,uCloudLit,.6),cir*smoothstep(.02,.3,y));
    c=mix(c,cc,a*smoothstep(.0,.16,d.y)*.96);
  }
  if(uCover>.6) c=mix(c,mix(uCloudDark,uCloudLit,.35+.25*y),(uCover-.6)*1.4);
  c+=vec3(1.,.62,.34)*uNightS*.028*pow(1.-y,5.);
  if(uEnvPass>.5){ c=mix(vec3(dot(c,vec3(.25,.65,.1))),c,.72); c=mix(c,uGround,smoothstep(.02,-.06,d.y)); } else if(d.y<0.) c=mix(uHor,c,.5);
  gl_FragColor=vec4(max(c,0.),1.);
}`;

/** Sun or moon, sky dome, image-based lighting and the palette every shader reads. */
export class Sky {
  hour = 17.35; cover = 0.25; rainDim = 0; fogAmt = 0; exposure = 1; night = 0;
  sun = new SunLight(0xffffff, 1);
  dome: THREE.Mesh; private mat: THREE.ShaderMaterial;
  private pmrem: THREE.PMREMGenerator; private envScene = new THREE.Scene(); private envRT: THREE.WebGLRenderTarget | null = null; private last = { h: -9, c: -9, r: -9, f: -9 };
  flash = 0;
  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene, mapSize: number) {
    this.mat = new THREE.ShaderMaterial({ vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position*900.+cameraPosition,1.); gl_Position.z=gl_Position.w*.99999; }', fragmentShader: DOME, side: THREE.BackSide, depthWrite: false,
      uniforms: { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uGround: { value: new THREE.Color(0.1, 0.1, 0.1) }, uCloudLit: { value: new THREE.Color() }, uCloudDark: { value: new THREE.Color() }, uCover: { value: 0 }, uTime: U.uTime, uNightS: { value: 0 }, uEnvPass: { value: 0 }, uNoise: U.uNoise } });
    this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.dome.matrixAutoUpdate = false; scene.add(this.dome);
    const m2 = this.mat.clone(); m2.uniforms = { ...this.mat.uniforms, uEnvPass: { value: 1 } }; m2.vertexShader = 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position*50.,1.); }'; const e = new THREE.Mesh(this.dome.geometry, m2); e.frustumCulled = false; this.envScene.add(e);
    this.pmrem = new THREE.PMREMGenerator(r);
    this.sun.castShadow = true; this.setShadow(mapSize); scene.add(this.sun);
  }
  setShadow(size: number, far = 230) { const s = this.sun.shadow; if (size <= 0) { this.sun.castShadow = false; return; } this.sun.castShadow = true; if (s.mapSize.x !== size) { s.mapSize.set(size, size); s.map?.dispose(); (s as unknown as { map: null }).map = null; } s.camera.far = far; s.camera.near = 0.5; s.bias = -0.0004; s.normalBias = 0.06; s.radius = 1.6; }
  /** Recompute the palette; the environment map is only rebuilt when something visibly changed. */
  update(force = false) {
    const ang = ((this.hour - 6.2) / 12.4) * Math.PI, el = Math.sin(ang) * 48, e = this.hour > 18.6 || this.hour < 6.2 ? Math.max(-22, Math.sin(ang) * 60) : el;
    let i = 0; while (i < KEYS.length - 2 && e > KEYS[i + 1].e) i++; const a = KEYS[i], b = KEYS[i + 1], t = clamp((e - a.e) / (b.e - a.e), 0, 1), mix = (x: V3, y: V3): V3 => [lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)];
    const c = this.cover, dim = 1 - this.rainDim * 0.42, night = clamp(lerp(a.night, b.night, t) + c * 0.12 * smoothstep(20, 5, e) + this.rainDim * 0.35, 0, 1); this.night = night;
    let zen = mix(a.zen, b.zen), hor = mix(a.hor, b.hor), glow = mix(a.glow, b.glow), fog = mix(a.fog, b.fog), sun = mix(a.sun, b.sun);
    const lum = (v: V3) => v[0] * 0.25 + v[1] * 0.65 + v[2] * 0.1, gray = (v: V3, k: number, m = 1): V3 => { const l = lum(v) * m; return [lerp(v[0], l * 0.97, k), lerp(v[1], l * 0.995, k), lerp(v[2], l * 1.06, k)]; };
    const dayAmt = smoothstep(-8, 12, e), ovc = lum(hor) * 0.85 + lum(sun) * 0.035;
    zen = gray(zen, c * 0.9, 1) as V3; zen = zen.map((v, k) => lerp(v, ovc * [0.9, 0.97, 1.06][k] * 0.85, c * 0.92) * dim) as V3; hor = gray(hor, c * 0.85).map(v => v * dim) as V3; glow = glow.map(v => v * (1 - c * 0.9)) as V3; fog = gray(fog, c * 0.8).map(v => v * dim) as V3;
    const sk = Math.pow(1 - smoothstep(0.35, 0.95, c), 1.3) * (1 - this.fogAmt * 0.8); sun = sun.map(v => v * lerp(0.05, 1, sk)) as V3;
    const u = this.mat.uniforms; const f = this.flash; if (f > 0) { zen = zen.map(v => v + f * 0.9) as V3; hor = hor.map(v => v + f * 0.7) as V3; }
    u.uZen.value.setRGB(...zen); u.uHor.value.setRGB(...hor); u.uGlow.value.setRGB(...glow); u.uCover.value = c; u.uNightS.value = night;
    const moon = e < -3; const D = u.uSunD.value as THREE.Vector3; if (moon) D.set(-0.45, 0.72, 0.52).normalize(); else { const er = Math.max(e, 1.2) * (Math.PI / 180); D.set(Math.cos(ang) * Math.cos(er), Math.sin(er), Math.max(0.2, Math.sin(ang) * 0.8) * Math.cos(er)).normalize(); }
    u.uSunC.value.setRGB(...sun);
    const cl = [0, 1, 2].map(k => hor[k] * 0.9 + sun[k] * 0.055 + 0.004) as V3, cd = [0, 1, 2].map(k => (zen[k] * 0.55 + hor[k] * 0.4) * lerp(0.85, 0.62, c)) as V3; u.uCloudLit.value.setRGB(...cl); u.uCloudDark.value.setRGB(...cd);
    u.uGround.value.setRGB(...([0, 1, 2].map(k => hor[k] * 0.12 + zen[k] * 0.08 + sun[k] * 0.012 + night * [0.02, 0.013, 0.007][k]) as V3));
    this.sun.position.copy(D); this.sun.color.setRGB(...sun); this.sun.intensity = 1; this.sun.visible = lum(sun) > 0.01;
    U.uSunDir.value.copy(D); U.uSunCol.value.setRGB(...sun); U.uAmb.value.setRGB(...([0, 1, 2].map(k => zen[k] * 0.6 + hor[k] * 0.4) as V3)); U.uNight.value = night;
    const fg = this.fogAmt; U.uFogCol.value.setRGB(...(fog.map((v, k) => lerp(v, hor[k] * 0.8, fg * 0.6)) as V3)); U.uFogSun.value.setRGB(...([0, 1, 2].map(k => fog[k] + glow[k] * 0.3 * (1 - fg * 0.6)) as V3));
    U.uFogD.value = 0.00095 + c * 0.0005 + this.rainDim * 0.0032 + fg * 0.021 + night * 0.0004; U.uFogH.value = lerp(0.014, 0.03, fg);
    this.exposure = lerp(a.exp, b.exp, t) * (1 + c * 0.35 * dayAmt) * (1 + this.rainDim * 0.3 * dayAmt);
    const L = this.last; if (force || Math.abs(L.h - this.hour) > 0.12 || Math.abs(L.c - c) > 0.1 || Math.abs(L.r - this.rainDim) > 0.12 || Math.abs(L.f - fg) > 0.12) { this.last = { h: this.hour, c, r: this.rainDim, f: fg }; this.rebuildEnv(); }
    this.scene.environmentIntensity = lerp(a.env, b.env, t);
  }
  private rebuildEnv() { const n = this.pmrem.fromScene(this.envScene, 0, 0.1, 100); this.envRT?.dispose(); this.envRT = n; this.scene.environment = n.texture; }
}
