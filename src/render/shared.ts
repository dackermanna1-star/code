import * as THREE from 'three';
import { sharedNoise, NOISE_SIZE } from '../core/math';

/** Uniforms shared by reference across every material in the world. */
export const U = {
  uTime: { value: 0 }, uWet: { value: 0 }, uPuddle: { value: 0 }, uRain: { value: 0 }, uNight: { value: 0 },
  uFogCol: { value: new THREE.Color(0.6, 0.7, 0.8) }, uFogSun: { value: new THREE.Color(1, 0.9, 0.7) }, uFogD: { value: 0.0012 }, uFogH: { value: 0.012 },
  uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(0.5, 0.6, 0.7) },
  uNoise: { value: null as THREE.Texture | null }, uTexC: { value: null as THREE.DataArrayTexture | null }, uTexN: { value: null as THREE.DataArrayTexture | null },
  uTile: { value: new Float32Array(32).fill(2) },
  uLamp: { value: null as THREE.DataTexture | null }, uLampOrg: { value: new THREE.Vector4(0, 0, 8, 1) },
  uHist: { value: null as THREE.Texture | null }, uPrevVP: { value: new THREE.Matrix4() }, uSSR: { value: 0 }, uHistMip: { value: 5 },
  uProbe: { value: null as THREE.CubeTexture | THREE.Texture | null }, uProbeK: { value: 0 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uCine: { value: 0 },
  /** Spilled fluids (oil, coolant, thin, height) and ground litter (glass grit, dirt), seen from above. uSpR = origin xz, 1/size, on. */
  uSpA: { value: null as THREE.Texture | null }, uSpB: { value: null as THREE.Texture | null }, uSpR: { value: new THREE.Vector4() },
  /** Moving lights (headlights, light bars, flashes): 3 vec4 each - pos+range, colour+kind, dir+cone. */
  uDyn: { value: Array.from({ length: 24 }, () => new THREE.Vector4()) }, uDynN: { value: 0 },
};
export const DYN_MAX = 8;

export function noiseTexture() {
  const t = new THREE.DataTexture(new Uint8Array(sharedNoise()), NOISE_SIZE, NOISE_SIZE, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export const LAMP_COLORS = [ // indexed by lamp type
  [1.0, 0.62, 0.28], // sodium
  [1.0, 0.9, 0.76], // warm LED
  [0.82, 0.92, 1.0], // cool LED
  [1.0, 0.78, 0.5], // shopfront
  [0.35, 0.75, 1.0], // neon cyan
  [1.0, 0.25, 0.32], // neon red
  [0.9, 1.0, 0.95], // fluorescent
];

export interface StaticLight { x: number; y: number; z: number; type: number; power: number }
/** 2D light grid: each 8 m cell lists its 4 most relevant static lights. Fragments pay for at most 4 lights anywhere in the city. */
export function buildLampGrid(lights: StaticLight[], x0: number, z0: number, x1: number, z1: number, cell = 8, R = 30) {
  const nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell), data = new Float32Array(nx * 4 * nz * 4);
  const lists: { w: number; l: StaticLight }[][] = Array.from({ length: nx * nz }, () => []);
  for (const l of lights) {
    const a0 = Math.max(0, Math.floor((l.x - R - x0) / cell)), a1 = Math.min(nx - 1, Math.floor((l.x + R - x0) / cell)), b0 = Math.max(0, Math.floor((l.z - R - z0) / cell)), b1 = Math.min(nz - 1, Math.floor((l.z + R - z0) / cell));
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
      const dx = x0 + (a + 0.5) * cell - l.x, dz = z0 + (b + 0.5) * cell - l.z, d2 = dx * dx + dz * dz;
      if (d2 < R * R) lists[b * nx + a].push({ w: l.power / (d2 + 20), l });
    }
  }
  lists.forEach((q, i) => {
    q.sort((a, b) => b.w - a.w);
    const a = i % nx, b = Math.floor(i / nx);
    for (let k = 0; k < Math.min(4, q.length); k++) {
      const o = (b * nx * 4 + a * 4 + k) * 4, l = q[k].l;
      data[o] = l.x; data[o + 1] = l.y; data[o + 2] = l.z; data[o + 3] = l.type + 0.02 + Math.min(0.95, l.power / 60);
    }
  });
  const t = new THREE.DataTexture(data, nx * 4, nz, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  U.uLamp.value = t; U.uLampOrg.value.set(x0, z0, cell, 1);
  let dirty = false;
  const each = (l: StaticLight, fn: (i: number) => void) => { for (let b = Math.max(0, Math.floor((l.z - R - z0) / cell)); b <= Math.min(nz - 1, Math.floor((l.z + R - z0) / cell)); b++) for (let a = Math.max(0, Math.floor((l.x - R - x0) / cell)); a <= Math.min(nx - 1, Math.floor((l.x + R - x0) / cell)); a++) fn(b * nx + a); };
  const write = (i: number) => { const q = lists[i], a = i % nx, b = Math.floor(i / nx); for (let k = 0; k < 4; k++) { const o = (b * nx * 4 + a * 4 + k) * 4, l = q[k]?.l; data[o] = l?.x ?? 0; data[o + 1] = l?.y ?? 0; data[o + 2] = l?.z ?? 0; data[o + 3] = l ? l.type + 0.02 + Math.min(0.95, l.power / 60) : 0; } };
  return {
    /** Put out one lamp. */
    kill(l: StaticLight) { each(l, i => { const q = lists[i], k = q.findIndex(e => e.l === l); if (k >= 0) { q.splice(k, 1); if (k < 4) write(i); } }); dirty = true; },
    relight(l: StaticLight) { each(l, i => { const q = lists[i]; if (q.some(e => e.l === l)) return; const dx = x0 + ((i % nx) + 0.5) * cell - l.x, dz = z0 + (Math.floor(i / nx) + 0.5) * cell - l.z, d2 = dx * dx + dz * dz; if (d2 < R * R) { q.push({ w: l.power / (d2 + 20), l }); q.sort((a, b) => b.w - a.w); write(i); } }); dirty = true; },
    flush() { if (dirty) { dirty = false; t.needsUpdate = true; } },
  };
}
export type LampGrid = ReturnType<typeof buildLampGrid>;

export const GLSL_COMMON = /* glsl */ `
uniform float uTime, uWet, uPuddle, uRain, uNight, uFogD, uFogH, uSSR, uHistMip;
uniform vec3 uFogCol, uFogSun, uSunDir, uSunCol, uAmb;
uniform sampler2D uNoise, uHist;
uniform highp sampler2D uLamp;
uniform vec4 uLampOrg;
uniform mat4 uPrevVP;
uniform vec4 uDyn[24]; uniform int uDynN;
varying vec3 vWPos;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec3 lampColor(float t){
  if(t<.5) return vec3(1.,.58,.25); if(t<1.5) return vec3(1.,.86,.68); if(t<2.5) return vec3(.8,.9,1.); if(t<3.5) return vec3(1.,.76,.46);
  if(t<4.5) return vec3(.25,.7,1.); if(t<5.5) return vec3(1.,.18,.25); return vec3(.86,1.,.93);
}
vec3 cityFog(vec3 col){
  vec3 V=vWPos-cameraPosition; float d=length(V); vec3 dir=V/max(d,.001);
  float b=uFogH, k=b*dir.y*d, f=uFogD*exp(-b*max(cameraPosition.y,0.))*d*(abs(k)>1e-3?(1.-exp(-k))/k:1.);
  f=1.-exp(-max(f,0.));
  float s=pow(max(dot(dir,uSunDir),0.),6.);
  vec3 fc=mix(uFogCol,uFogSun,s*.75);
  // headlight/streetlight haze sits low
  fc+=vec3(1.,.72,.45)*uNight*.018*exp(-max(vWPos.y-6.,0.)*.05);
  return mix(col,fc,f);
}
`;
const LAMPS = /* glsl */ `
#if defined(RE_Direct) && !defined(NO_LAMPS)
if(uNight>.01){
  ivec2 lc=ivec2(floor((vWPos.xz-uLampOrg.xy)/uLampOrg.z));
  ivec2 ls=textureSize(uLamp,0);
  if(lc.x>=0&&lc.y>=0&&lc.x*4<ls.x&&lc.y<ls.y) for(int k=0;k<LAMP_N;k++){
    vec4 L=texelFetch(uLamp,ivec2(lc.x*4+k,lc.y),0);
    if(L.w<=0.) break;
    vec3 d=L.xyz-vWPos; float r2=dot(d,d), win=max(0.,1.-r2/784.); if(win<=0.) continue;
    float r=sqrt(r2), ty=floor(L.w), pw=fract(L.w)*60.;
    vec3 dn=d/r;
    float cone=ty<2.5?smoothstep(-.05,.55,dn.y):.55+.45*dn.y*.5;
    directLight.direction=normalize((viewMatrix*vec4(dn,0.)).xyz);
    directLight.color=lampColor(ty)*(pw*cone*win*win/(r2+2.)*uNight*6.5);
    directLight.visible=true;
    RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
  }
}
#endif
#if defined(RE_Direct) && !defined(NO_DYN)
for(int k=0;k<uDynN&&k<DYN_N;k++){
  vec4 A=uDyn[k*3]; vec3 d=A.xyz-vWPos; float r2=dot(d,d); if(r2>A.w*A.w) continue;
  vec4 C=uDyn[k*3+1], D=uDyn[k*3+2]; float r=sqrt(r2); vec3 dn=d/max(r,.01); float win=1.-r2/(A.w*A.w), a=win*win/(r2+1.);
  if(C.w>.5){ // low-beam pattern: broad hot spot, sharp cut-off above the horizon
    vec3 q=-dn; float f=dot(q,D.xyz); if(f<.1) continue; vec3 rt=normalize(vec3(D.z,0.,-D.x)+1e-5), up=cross(D.xyz,rt); float lx=dot(q,rt)/f, ly=dot(q,up)/f;
    a=win*win/(r2+3.)*(exp(-lx*lx*9.)*.75+exp(-lx*lx*60.)*1.1)*smoothstep(.035+.03*max(-lx,0.),-.03,ly)*smoothstep(-.75,-.12,ly);
    a*=1.+.12*sin(lx*26.)*exp(-lx*lx*20.);
  }
  directLight.direction=normalize((viewMatrix*vec4(dn,0.)).xyz); directLight.color=C.rgb*a; directLight.visible=true;
  RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
}
#endif
`;
export const GLSL_SSR = /* glsl */ `
/** Screen-space reflection against last frame's half-res colour (rgb) + linear depth (a). */
float ssrStep=.55; // first stride in metres; small pools under a car need a finer one
vec4 ssr(vec3 P, vec3 R, float rough){
  float j=ign(gl_FragCoord.xy+fract(uTime*7.)*61.);
  float st=ssrStep, t=st*(.64+j*(st<.3?.25:.64)); vec3 prev=P;
  for(int i=0;i<SSR_N;i++){
    vec3 p=P+R*t; vec4 c=uPrevVP*vec4(p,1.); if(c.w<.1) break;
    vec2 uv=c.xy/c.w*.5+.5; if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) break;
    float z=textureLod(uHist,uv,0.).a, dz=c.w-z;
    if(dz>.02&&dz<max(st*1.6,.7)+t*.06){
      vec3 a=prev,b=p; for(int k=0;k<4;k++){ vec3 m=(a+b)*.5; vec4 q=uPrevVP*vec4(m,1.); vec2 qu=q.xy/q.w*.5+.5; if(q.w-textureLod(uHist,qu,0.).a>0.) b=m; else a=m; uv=qu; }
      vec2 e=smoothstep(vec2(0.),vec2(.12),uv)*smoothstep(vec2(0.),vec2(.12),1.-uv);
      float lod=clamp(rough*uHistMip*1.6*(.25+min(t*.06,1.)),0.,uHistMip);
      vec3 col=textureLod(uHist,uv,lod).rgb;
      return vec4(min(col,vec3(24.)),e.x*e.y*(1.-smoothstep(50.,90.,t)));
    }
    prev=p; t+=st; st*=1.33;
  }
  return vec4(0.);
}
`;

export interface PatchOpts {
  key: string; vertPars?: string; vertMain?: string; fragPars?: string;
  /** replaces #include <map_fragment> etc. */ albedo?: string; rough?: string; metal?: string; normal?: string; emissive?: string; spec?: string;
  uniforms?: Record<string, THREE.IUniform>; ssr?: boolean; noLamps?: boolean; end?: string; preLight?: string; vertNormal?: string;
}
export const QUALITY = { lamps: 4, ssrSteps: 18, dyn: 6 };
/** Adds city lighting, fog and optional surface code to a standard/physical material. */
export function patch<T extends THREE.Material>(mat: T, o: PatchOpts): T {
  const defs = (mat.defines ??= {}) as Record<string, unknown>;
  defs.LAMP_N = QUALITY.lamps; defs.SSR_N = QUALITY.ssrSteps; defs.DYN_N = QUALITY.dyn; if (o.noLamps) defs.NO_LAMPS = 1; if (o.ssr) defs.USE_SSR = 1;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms ?? {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\n${o.vertPars ?? ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vertNormal ?? ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vertMain ?? ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wp_=vec4(transformed,1.);
        #ifdef USE_BATCHING
          wp_=batchingMatrix*wp_;
        #endif
        #ifdef USE_INSTANCING
          wp_=instanceMatrix*wp_;
        #endif
        vWPos=(modelMatrix*wp_).xyz; }`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL_COMMON}\n#ifdef USE_SSR\n${GLSL_SSR}\n#endif\n${o.fragPars ?? ''}`);
    if (o.albedo) f = f.replace('#include <map_fragment>', o.albedo);
    if (o.rough) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.rough}`);
    if (o.metal) f = f.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${o.metal}`);
    if (o.normal) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal}`);
    if (o.emissive) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.emissive}`);
    if (o.preLight) f = f.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${o.preLight}`);
    f = f.replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n${LAMPS}`);
    if (o.spec) f = f.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${o.spec}`);
    f = f.replace('#include <fog_fragment>', `gl_FragColor.rgb=cityFog(gl_FragColor.rgb);\n${o.end ?? ''}`);
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => `${o.key}|${QUALITY.lamps}|${QUALITY.ssrSteps}|${QUALITY.dyn}|${o.ssr ? 1 : 0}`;
  return mat;
}
