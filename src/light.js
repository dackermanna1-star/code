// Sun, sky colours, scene lights, and the shader hooks that make every material in the world share
// one light model: sky image-based lighting from the live storm sky, cloud shadows, headlights, lightning.
import { T } from './gl.js';
import { sunTransmittance } from './volumetrics.js';
import { SunLight } from '../vendor/SunLight.js';
import { clamp, smooth, lerp } from './util.js';

export const TIMES = { noon: { el: 52, az: 215, cu: .55, alto: .2, mie: 1.4 }, afternoon: { el: 27, az: 250, cu: .5, alto: .3, mie: 1.7 }, golden: { el: 9, az: 272, cu: .4, alto: .45, mie: 2.0 }, dusk: { el: 1.4, az: 285, cu: .3, alto: .5, mie: 1.6 }, night: { el: -14, az: 300, cu: .3, alto: .2, mie: 1 } };

function skyRadiance(dir, sun, E, mie) {   // coarse CPU single scattering
  const RE = 6.36e6, RA = 6.42e6, BR = [5.8e-6, 13.5e-6, 33.1e-6], BM = 4.4e-6 * mie, oy = RE + 300; const hit = (x, y, z, d) => { const b = x * d.x + y * d.y + z * d.z, c = x * x + y * y + z * z - RA * RA, D = b * b - c; return D < 0 ? 0 : -b + Math.sqrt(D); };
  const L = Math.min(hit(0, oy, 0, dir), 4.2e5), N = 12; let or = 0, om = 0; const out = [0, 0, 0]; const mu = dir.dot(sun), g = .76, pr = .0596831 * (1 + mu * mu), pm = .1193662 * ((1 - g * g) * (1 + mu * mu)) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * mu, 1.5));
  for (let i = 0; i < N; i++) {
    const t = L * ((i + .5) / N) ** 2, dt = L * (((i + 1) / N) ** 2 - (i / N) ** 2), x = dir.x * t, y = oy + dir.y * t, z = dir.z * t, r = Math.hypot(x, y, z), h = Math.max(0, r - RE), dr = Math.exp(-h / 8000), dm = Math.exp(-h / 1600); or += dr * dt; om += dm * dt;
    const s = (x * sun.x + y * sun.y + z * sun.z) / r, S = sunTransmittance(s, h, mie), u = smooth(-.10, .02, s + h * 4e-6);
    for (let c = 0; c < 3; c++) { const T0 = Math.exp(-(BR[c] * or + BM * 1.1 * om)); out[c] += E * dt * u * (T0 * S[c] * (dr * BR[c] * pr + dm * BM * pm) + T0 * dr * BR[c] * .030 * Math.pow(S[c], .35)); }
  } return out;
}
export class Lighting {
  constructor(scene, U, q) {
    this.U = U; this.sun = new SunLight(0xffffff, 20); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(q.shadow, q.shadow); s.camera.near = .5; s.camera.far = q.shadowFar; s.bias = -.0004; s.normalBias = .06; s.radius = 1.6;
    this.flash = new T.DirectionalLight(0xc4d2ff, 0); scene.add(this.sun, this.flash, this.flash.target); this.el = 30; this.az = 250; this.dir = new T.Vector3();
  }
  set(cfg) { Object.assign(this, { el: cfg.el, az: cfg.az, mie: cfg.mie }); this.U.uCu.value = cfg.cu; this.U.uAlto.value = cfg.alto; this.update(); }
  update() {
    const U = this.U, e = this.el * Math.PI / 180, a = this.az * Math.PI / 180, E = 20, night = smooth(-2, -10, this.el); this.night = night;
    const d = this.dir.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); U.uMie.value = this.mie; U.uE.value = E; U.uNight.value = night; U.uSun.value.copy(d);
    const g = sunTransmittance(d.y, 100, this.mie), hi = sunTransmittance(Math.max(d.y + .045, d.y), 9000, this.mie * .3); let top = [0, 0, 0], hz = [0, 0, 0]; const v = new T.Vector3();
    for (let i = 0; i < 4; i++) { const an = a + i * Math.PI / 2; const x = skyRadiance(v.set(Math.sin(an) * .6, .8, -Math.cos(an) * .6), d, E, this.mie), y = skyRadiance(v.set(Math.sin(an + .5), .12, -Math.cos(an + .5)).normalize(), d, E, this.mie); for (let c = 0; c < 3; c++) { top[c] += x[c] / 4; hz[c] += y[c] / 4; } }
    const N = [.0011, .0017, .0036]; for (let c = 0; c < 3; c++) { top[c] += N[c] * night; hz[c] += N[c] * .8 * night; }
    if (night > .3) { // moonlight stands in for the sun
      const m = night * .013; U.uE.value = E * m / 3; U.uSun.value.set(.45, .62, .64).normalize(); d.copy(U.uSun.value); for (let c = 0; c < 3; c++) { g[c] = [.62, .74, 1][c] * m / 3; hi[c] = [.62, .74, 1][c] * m / 3; } }
    U.uSunC.value.set(...g.map(x => x * E / Math.PI)); U.uSunHi.value.set(...hi.map(x => x * E / Math.PI)); U.uAmbT.value.set(...top); U.uAmbH.value.set(...hz);
    U.uGroundC.value.set(.15, .135, .075).multiply(new T.Vector3(top[0] * .8 + g[0] * E * Math.max(d.y, 0) * .10, top[1] * .8 + g[1] * E * Math.max(d.y, 0) * .10, top[2] * .8 + g[2] * E * Math.max(d.y, 0) * .10));
    this.sun.position.copy(d); this.sun.updateMatrixWorld(); const mx = Math.max(...g, 1e-4); this.sun.color.setRGB(g[0] / mx, g[1] / mx, g[2] / mx); this.sun.intensity = E * mx; this.sunMax = mx;
  }
  lightning(L, cam) { this.flash.intensity = Math.min(26, L.i * 4.2); if (L.i > .001) { this.flash.target.position.copy(cam); this.flash.position.set(L.x, L.y, L.z); this.flash.target.updateMatrixWorld(); } this.U.uFlashAmb.value = Math.min(5, L.i * .75); }
}

// ---------------------------------------------------------------- shared material hooks
export const LIGHT_PARS = /* glsl */`
uniform sampler2D tEnv; uniform highp sampler3D tMacro; uniform vec3 uS, uSun; uniform float uBase, uFlashAmb, uEnvK; uniform vec2 uMacC; uniform vec4 uHead; uniform vec3 uHeadP, uHeadD;
vec2 skyEq(vec3 d){ return vec2(atan(d.z,d.x)*.15915494+.5, acos(clamp(d.y,-1.,1.))*.31830989); }
vec3 skyEnv(vec3 d, float lod){ return textureLod(tEnv, skyEq(d), lod).rgb; }
vec3 skyIrr(vec3 n){ return (skyEnv(normalize(n+vec3(0.,.25,0.)), 5.)*.6 + skyEnv(normalize(n*.6+vec3(0.,1.,0.)), 6.)*.4)*uEnvK + vec3(.75,.82,1.)*uFlashAmb*(.6+.4*n.y); }
float cloudShadow(vec3 p){ float y0 = uS.y+uBase-690.; vec3 q = p+uSun*max(0.,y0-p.y)/max(uSun.y,.07); vec2 u = (q.xz-uMacC)/72000.+.5; return texture(tMacro, vec3(u, 60./(15200.-uBase+750.))).g; }
vec3 headlights(vec3 p, vec3 n){ if(uHead.x<=0.) return vec3(0.); vec3 d = p-uHeadP; float r2 = dot(d,d)+.5, r = sqrt(r2); d /= r; float c = dot(d,uHeadD); vec3 up = vec3(0.,1.,0.); float v = dot(d,up)-uHeadD.y;
  float beam = smoothstep(.80,.985,c)*(uHead.y>.5? 1. : smoothstep(.035,-.02,v))+.06*smoothstep(.4,.9,c); return vec3(1.,.95,.86)*uHead.x*beam*max(dot(n,-d)*.8+.2,0.)/r2; }
`;
let patched = false;
export function patchChunks() {
  if (patched) return; patched = true; const C = T.ShaderChunk;
  C.lights_pars_begin += `\n#ifdef PLAINS\n${LIGHT_PARS}\n#endif\n`;
  C.lights_fragment_begin = C.lights_fragment_begin
    .replace('getSunLightInfo( sunLight, directLight );', 'getSunLightInfo( sunLight, directLight );\n#ifdef PLAINS\n directLight.color *= cloudShadow(vWP);\n#endif\n')
    .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#if defined(CABIN) && UNROLLED_LOOP_INDEX == 0\n directLight.color *= cloudShadow(vWP);\n#endif\n')
    .replace('vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', `vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
#ifdef PLAINS
 vec3 wN = inverseTransformDirection(geometryNormal, viewMatrix); irradiance += PI*skyIrr(wN)*vAO; irradiance += headlights(vWP, wN)*PI;
#endif`);
  C.lights_fragment_maps += `
#if defined(PLAINS) && defined(RE_IndirectSpecular)
 { vec3 rW = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); float rr = material.roughness; rW = normalize(mix(rW, wN, rr*rr)); float fl = smoothstep(-.25,.05,rW.y); rW.y = max(rW.y,.01); radiance += skyEnv(rW, 1.+rr*5.)*mix(.35,1.,fl)*uEnvK*mix(vAO,1.,.3); 
   #ifdef USE_CLEARCOAT
   vec3 rC = inverseTransformDirection(reflect(-geometryViewDir, geometryClearcoatNormal), viewMatrix); fl = smoothstep(-.12,.03,rC.y); rC.y = max(rC.y,.01); clearcoatRadiance += skyEnv(rC, 0.)*mix(.22,1.,fl)*uEnvK;
   #endif
 }
#endif`;
}
/** MeshStandardMaterial wired into the world light. extra: {uniforms, vert:[[find,repl]..], frag:[[..]], vpars, fpars, key} */
export function mat(U, params, extra = {}) {
  patchChunks(); const M = params.clearcoat ? T.MeshPhysicalMaterial : T.MeshStandardMaterial; const m = new M(params); m.defines = { ...(m.defines || {}), PLAINS: 1, ...(extra.defines || {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tEnv: U.tEnv, tMacro: U.tMacro, uS: U.uS, uSun: U.uSun, uBase: U.uBase, uFlashAmb: U.uFlashAmb, uTime: U.uTime, uEnvK: extra.envK || U.uEnvK, uMacC: U.uMacC, uHead: U.uHead, uHeadP: U.uHeadP, uHeadD: U.uHeadD }, extra.uniforms || {});
    s.vertexShader = 'varying vec3 vWP; varying float vAO;\n' + (extra.vpars || '') + '\n' + s.vertexShader; s.fragmentShader = 'varying vec3 vWP; varying float vAO; uniform float uTime;\n' + s.fragmentShader;
    if (extra.fpars) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + extra.fpars);
    for (const [a, b] of extra.vert || []) s.vertexShader = s.vertexShader.replace(a, b);
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 wpp = vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wpp = instanceMatrix*wpp;\n#endif\n vWP = (modelMatrix*wpp).xyz; }\n${extra.ao || 'vAO = 1.;'}`);
    for (const [a, b] of extra.frag || []) { if (!s.fragmentShader.includes(a)) console.warn('hook missing', a); s.fragmentShader = s.fragmentShader.replace(a, b); }
  };
  m.customProgramCacheKey = () => (extra.key || '') + JSON.stringify(extra.defines || {}) + (extra.ao || ''); return m;
}
export const lightUniforms = () => ({ uFlashAmb: { value: 0 }, uEnvK: { value: 1 }, uHead: { value: new T.Vector4() }, uHeadP: { value: new T.Vector3() }, uHeadD: { value: new T.Vector3(0, 0, 1) } });
