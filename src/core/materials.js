// Material factory: MeshStandardMaterial with a rewritten lighting path (baked GI volume, room probes, cascaded sun, wetness, water/air fog)
// plus a small texture streamer that starts from mean colours and refines in priority order.
import * as THREE from 'three';
import { G, LIB, LIB_U, VERT_LIB, bindGlobals, NL } from './glsl.js';

export const Q = { tex: 1024, aniso: 4 };
const texInfo = {}; const cache = new Map(); const queue = []; let active = 0; export const stream = { total: 0, done: 0, bytes: 0 };
export async function initTextures(base) { Object.assign(texInfo, await (await fetch(base + 'assets/textures.json')).json()); stream.base = base; }
const srgb8 = c => { const e = c <= .0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - .055; return Math.max(0, Math.min(255, Math.round(e * 255))) };
export function solid(r, g, b, a = 255, color = false) { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
export async function loadBitmap(url, size) { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = await r.blob(); stream.bytes += b.size; const o = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }; let bm = await createImageBitmap(b, o); if (size && bm.width > size) { bm.close(); bm = await createImageBitmap(b, { ...o, resizeWidth: size, resizeHeight: size, resizeQuality: 'high' }); } return bm; }
function pump() { while (active < 6 && queue.length) { queue.sort((a, b) => b.pri - a.pri); const j = queue.shift(); active++; loadBitmap(j.url, j.size).then(b => { const t = j.tex; t.dispose(); t.source = new THREE.Source(b); t.isDataTexture = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; j.res?.(t); }).catch(e => { console.warn(e.message); j.res?.(j.tex); }).finally(() => { active--; stream.done++; pump(); }); } }
export function streamTex(url, { mean = [.5, .5, .5], color = false, pri = 1, size = Q.tex, repeat = true, aniso = Q.aniso } = {}) {
  const key = url + '|' + size; if (cache.has(key)) return cache.get(key);
  const t = new THREE.Texture(); t.source = new THREE.Source({ data: new Uint8Array([color ? srgb8(mean[0]) : mean[0] * 255, color ? srgb8(mean[1]) : mean[1] * 255, color ? srgb8(mean[2]) : mean[2] * 255, 255]), width: 1, height: 1 });
  t.isDataTexture = true; t.flipY = false; t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = aniso; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  cache.set(key, t); stream.total++; t.ready = new Promise(res => queue.push({ url: stream.base + url, tex: t, pri, size, res })); queueMicrotask(pump); return t;
}
export const texSet = (n, pri = 1) => ({ d: streamTex(`assets/tex/${n}_d.webp`, { mean: texInfo[n]?.mean, color: true, pri }), n: streamTex(`assets/tex/${n}_n.jpg`, { mean: [.5, .5, texInfo[n]?.rough ?? .6], pri: pri - .5, size: Math.min(Q.tex, 1024) }) });
export const meanOf = n => texInfo[n]?.mean || [.5, .5, .5];

const VERT_WP = /* glsl */`
vec4 mvPosition=vec4(transformed,1.);
#ifdef USE_INSTANCING
mvPosition=instanceMatrix*mvPosition;
#endif
vec4 wpos4=modelMatrix*mvPosition;
#ifdef WIND
{float ph=dot(wpos4.xz,vec2(.13,.17));float fl=WIND*uWind.z;float bend=max(0.,transformed.y)*fl;wpos4.xz+=uWind.xy*bend*(.035+.045*sin(uTime*1.3+ph)+.02*sin(uTime*3.7+ph*3.1))+fl*.018*vec2(sin(uTime*5.1+wpos4.x*3.+wpos4.y*2.),cos(uTime*4.3+wpos4.z*3.+wpos4.y*2.3))*min(1.,transformed.y);}
#endif
wpos4.xyz=curlW(wpos4.xyz);vWP=wpos4.xyz;mvPosition=viewMatrix*wpos4;gl_Position=projectionMatrix*mvPosition;`;

const LIGHTS = /* glsl */`
vec3 geometryPosition=-vViewPosition,geometryNormal=normal,geometryViewDir=normalize(vViewPosition),geometryClearcoatNormal=vec3(0.);
#ifdef USE_CLEARCOAT
geometryClearcoatNormal=clearcoatNormal;
#endif
IncidentLight directLight;directLight.visible=true;vec3 nW=inverseTransformDirection(normal,viewMatrix),vW=normalize(cameraPosition-vWP);
vec4 giv=gi(vWP,nW);float key=1.;
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>2
if(receiveShadow){vec3 s0=vDirectionalShadowCoord[0].xyz,s1=vDirectionalShadowCoord[1].xyz,s2=vDirectionalShadowCoord[2].xyz;
 if(max(abs(s0.x-.5),abs(s0.y-.5))<.485)key=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,1.,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
 else if(max(abs(s1.x-.5),abs(s1.y-.5))<.49)key=getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,1.,directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowRadius,vDirectionalShadowCoord[1]);
 else if(max(abs(s2.x-.5),abs(s2.y-.5))<.495)key=getShadow(directionalShadowMap[2],directionalLightShadows[2].shadowMapSize,1.,directionalLightShadows[2].shadowBias,directionalLightShadows[2].shadowRadius,vDirectionalShadowCoord[2]);}
#endif
#ifdef EXTRA_SHADOW
key*=EXTRA_SHADOW;
#endif
key*=cloudShadow(vWP);vec3 keyC=uSunCol*key;
if(uSea.w>.5&&vWP.y<uSea.x&&!isDry(vWP-nW*.0+vec3(0.,.0,0.))){float dp=uSea.x-vWP.y;keyC*=caust(vWP,dp)*exp(-dp*vec3(.20,.06,.05));giv.rgb*=exp(-dp*vec3(.16,.05,.04))*.9;}
directLight.color=keyC;directLight.direction=normalize((viewMatrix*vec4(uSunDir,0.)).xyz);
RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
#ifdef LEAF
{float th=pow(clamp(dot(-vW,uSunDir)*.5+.5,0.,1.),3.);reflectedLight.directDiffuse+=keyC*material.diffuseColor*vec3(1.05,1.15,.45)*LEAF*(.10+.42*th)*max(0.,.35-.65*dot(nW,uSunDir));reflectedLight.indirectDiffuse+=giv.rgb*material.diffuseColor*.08*LEAF;}
#endif
#ifndef NO_LOCAL
for(int i=0;i<NL;i++){vec4 L=uLights[i];if(L.w<=0.)continue;vec3 d=L.xyz-vWP;float r2=dot(d,d);if(r2>L.w*L.w)continue;float r=sqrt(r2),at=pow(1.-pow(r/L.w,4.),2.)/(r2+.15);
 if(uLightC[i].w>.5)at*=mix(.08,1.,1.-giv.a*.0)*step(.5,giv.a+.35);directLight.color=uLightC[i].rgb*at;directLight.direction=normalize((viewMatrix*vec4(d/r,0.)).xyz);RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}
#endif
#ifdef FUZZ
{float fz=pow(1.-clamp(dot(nW,vW),0.,1.),3.);reflectedLight.indirectDiffuse+=giv.rgb*(material.diffuseColor*.6+.03)*fz*FUZZ;reflectedLight.directDiffuse+=keyC*(material.diffuseColor*.5+.02)*fz*FUZZ*.12*clamp(dot(nW,uSunDir)+.4,0.,1.);}
#endif
vec3 irradiance=vec3(0.),iblIrradiance=giv.rgb,clearcoatRadiance=vec3(0.),rW=reflect(-vW,nW);
vec3 radiance=specEnv(vWP,rW,material.roughness,giv.a,giv.rgb);
#ifdef USE_CLEARCOAT
clearcoatRadiance=specEnv(vWP,reflect(-vW,inverseTransformDirection(clearcoatNormal,viewMatrix)),material.clearcoatRoughness,giv.a,giv.rgb);
#endif
`;
const SURF = /* glsl */`
#ifdef WETTABLE
if(uWet>.002){vec3 wn=inverseTransformDirection(normal,viewMatrix);float op=rainOpen(vWP)*uWet;float up=smoothstep(.75,.97,wn.y);vec2 pq=vWP.xz;
 float pn=texture(uNoise,pq*.11).r*.65+texture(uNoise,pq*.37).g*.35;float pud=WETTABLE*up*smoothstep(.62-.22*uWet,.74-.22*uWet,pn)*op;float wt=op*(up*.55+.45);
 float run=(1.-up)*op*smoothstep(.55,.75,texture(uNoise,vec2(dot(vWP.xz,vec2(1.,1.))*.55,vWP.y*.06+uTime*.02)).g);
 diffuseColor.rgb*=mix(1.,.52,wt);
#ifdef TERRAIN
 roughnessFactor=mix(roughnessFactor,.66,wt); /* sand drains: darker, hardly shinier */
#else
 roughnessFactor=mix(roughnessFactor,.22,wt*.85);
#endif
 roughnessFactor=mix(roughnessFactor,.12,run*.7);
 if(pud>.01){roughnessFactor=mix(roughnessFactor,.035,pud);vec3 rn=normalize(vec3(0.,1.,0.)+rippleN(pq,uRain).xzy*uRain);normal=normalize(mix(normal,(viewMatrix*vec4(rn,0.)).xyz,pud));}
 else if(uRain>.05&&up>.5){vec3 rn=rippleN(pq,uRain)*.35*op;normal=normalize(normal+(viewMatrix*vec4(rn.x,0.,rn.y,0.)).xyz);}}
#endif
#ifdef DUSTY
{vec3 wn=inverseTransformDirection(normal,viewMatrix);float du=smoothstep(.7,1.,wn.y)*uDust*DUSTY;vec2 q=vWP.xz;float n=texture(uNoise,q*1.7).r*.5+texture(uNoise,q*9.).g*.5;float sp=smoothstep(.66,.8,texture(uNoise,q*23.+.3).g);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.38,.32),du*(.02+.09*n*n+.10*sp));roughnessFactor=min(1.,roughnessFactor+du*(.05*n+.25*sp));
 float sm=texture(uNoise,(q+vWP.y)*.63+.17).g;roughnessFactor*=mix(.86,1.18,sm);float sc=texture(uNoise,q*1.3+vWP.yy*.8).b;roughnessFactor=mix(roughnessFactor,min(1.,roughnessFactor+.22),sc*.6);}
#endif
`;
export function mat(o = {}) {
  const phys = o.clearcoat > 0; const m = new (phys ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color: o.color ?? 0xffffff, roughness: o.rough ?? 1, metalness: o.metal ?? 0, side: o.double ? THREE.DoubleSide : THREE.FrontSide });
  if (phys) { m.clearcoat = o.clearcoat; m.clearcoatRoughness = o.ccRough ?? .06; }
  let set = o.set; if (o.tex) set = texSet(o.tex, o.pri ?? 1); if (set) { m.map = set.d; if (set.n) m.normalMap = set.n; } if (o.map) m.map = o.map; if (o.nmap) m.normalMap = o.nmap; if (o.nscale !== undefined) m.normalScale.set(o.nscale, o.nscale);
  if (o.emissive !== undefined) { m.emissive.set(o.emissive); m.emissiveIntensity = o.glow ?? 1; } if (o.emissiveMap) m.emissiveMap = o.emissiveMap;
  if (o.alphaTest) { m.alphaTest = o.alphaTest; m.alphaToCoverage = o.a2c !== false; } if (o.transparent) { m.transparent = true; m.opacity = o.opacity ?? 1; m.depthWrite = !!o.depthWrite; } if (o.vertexColors) m.vertexColors = true;
  const D = m.defines = { ...(m.defines || {}) }; if (o.wet !== false) D.WETTABLE = (o.puddle ?? (o.wet === true ? 1 : .0)).toFixed(2); if (o.wind) D.WIND = o.wind.toFixed(3); if (o.leaf) D.LEAF = o.leaf.toFixed(3); if (o.fuzz) D.FUZZ = o.fuzz.toFixed(2); if (o.dust) D.DUSTY = o.dust.toFixed(2); if (o.nolocal) D.NO_LOCAL = 1; if (o.mixed) D.MIXED = 1; if (o.fold) D.FOLD = 1; Object.assign(D, o.defines || {});
  if (set?.n || o.nmap) D.PACKED = 1; const hooks = o.hooks || {}; const uni = o.uniforms;
  m.onBeforeCompile = sh => {
    bindGlobals(sh, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime;uniform vec4 uWind;varying vec3 vWP;${VERT_LIB}\n${hooks.vpars || ''}`).replace('#include <project_vertex>', VERT_WP).replace('#include <begin_vertex>', `#include <begin_vertex>\n${hooks.vert || ''}`);
    if (hooks.vnormal) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${hooks.vnormal}`);
    let F = sh.fragmentShader;
    F = F.replace('#include <common>', `#include <common>\nvarying vec3 vWP;${LIB_U}\n${hooks.fpars0 || ''}`).replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n`).replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n${LIB}\n${hooks.fpars || ''}`);
    F = F.replace('#include <map_fragment>', `#ifdef USE_MAP\n{vec4 tx=texture2D(map,vMapUv);\n#ifdef USE_ALPHATEST\nvec2 dx=dFdx(vMapUv*512.),dy=dFdy(vMapUv*512.);tx.a*=1.+.22*max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));\n#endif\ndiffuseColor*=tx;}\n#endif\n${hooks.color || ''}`);
    F = F.replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;float mixedMetal=metalness;vec3 pk=vec3(.5,.5,1.);\n#ifdef PACKED\npk=texture2D(normalMap,vNormalMapUv).xyz;\n#ifdef MIXED\nmixedMetal=step(.5,pk.z);pk.z=pk.z>.5?(pk.z-.5)*2.:pk.z*2.;\n#endif\nroughnessFactor*=pk.z;\n#endif`);
    F = F.replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mixedMetal;');
    F = F.replace('#include <normal_fragment_maps>', `#ifdef PACKED\n{vec3 mn;mn.xy=(pk.xy*2.-1.)*normalScale;mn.z=sqrt(max(.04,1.-dot(mn.xy,mn.xy)));normal=normalize(tbn*mn);}\n#endif\n${hooks.normal || ''}\n${SURF}\n${hooks.surf || ''}`);
    F = F.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${hooks.emit || ''}`);
    F = F.replace('#include <lights_fragment_begin>', LIGHTS).replace('#include <lights_fragment_maps>', hooks.lights || '');
    F = F.replace('#include <opaque_fragment>', `${hooks.final || ''}\n#include <opaque_fragment>\ngl_FragColor.rgb=applyAtmos(min(gl_FragColor.rgb,vec3(400.)),vWP);`).replace('#include <fog_fragment>', '');
    sh.fragmentShader = F; hooks.compile?.(sh);
  };
  const key = JSON.stringify([hooks.key || '', !!uni, o.double]); m.customProgramCacheKey = () => key; m.userData.opts = o; return m;
}
