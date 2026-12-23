// Material factory. MeshStandardMaterial is patched so that indirect light comes from the baked lightmaps (static geometry) or the baked
// probe volumes (anything that moves), both scaled per room at runtime, plus wet ground, planar reflections and world-space grime.
import * as THREE from 'three';
import { U } from './uniforms.js';
import { assets } from '../core/assets.js';

export const GI_PARS = /* glsl */`
precision highp sampler3D;
varying vec3 vWP;
uniform float uTime, uExt, uGA, uGB, uWet, uRain, uReflOn, uReflY, uFogDen, uWrong; uniform float uRoom[10]; uniform vec3 uAmb, uFogCol, uFogGlow, uTintA; uniform vec4 uDim, uRoomMapT, uLmScale, uCanopy; uniform vec2 uEnvLum;
uniform sampler2D uRoomMap, uNoise; uniform sampler3D uPI_A, uPI_B, uPE_A, uPE_B; uniform vec3 uPIo, uPId, uPIn, uPEo, uPEd, uPEn;
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
int roomAt(vec3 p){ vec2 q = (vec2(p.x, -p.z) - uRoomMapT.xy) / uRoomMapT.zw; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || p.y > 3.3) return 0; return int(texture(uRoomMap, q).r * 255. + .5); }
float power(int r){ return r == 0 ? uRoom[1] : uRoom[r]; }
float dimmer(vec3 p){ vec3 d = p - uDim.xyz; return 1. - uDim.w * exp(-dot(d, d) * .16); }
vec3 slab(sampler3D t, vec3 g, vec3 n, float f){ return texture(t, vec3((g.xy + .5) / n.xy, (f * n.z + clamp(g.z + .5, .5, n.z - .5)) / (n.z * 6.))).rgb; }
vec3 cube(sampler3D t, vec3 g, vec3 n, vec3 b){ vec3 s = b * b; return s.x * slab(t, g, n, b.x > 0. ? 0. : 1.) + s.y * slab(t, g, n, b.y > 0. ? 2. : 3.) + s.z * slab(t, g, n, b.z > 0. ? 4. : 5.); }
vec3 probes(vec3 p, vec3 n){
  int r = roomAt(p); vec3 b = vec3(n.x, -n.z, n.y), q = vec3(p.x, -p.z, p.y);
  if (r > 0) { vec3 g = (q - uPIo) / uPId; return cube(uPI_A, g, uPIn, b) * uGA * uRoom[r] * dimmer(p) * uTintA + cube(uPI_B, g, uPIn, b) * uGB * uExt; }
  vec3 g = (q - uPEo) / uPEd; vec3 o = max(max(-g, g - (uPEn - 1.)), 0.); o.z *= .4; float f = exp(-dot(o, o) * .55);
  return (cube(uPE_A, g, uPEn, b) * uGA * uRoom[1] * uTintA + cube(uPE_B, g, uPEn, b) * uGB * uExt) * f + uAmb * (.6 + .4 * n.y);
}
vec3 nrm(vec3 v){ return inverseTransformDirection(v, viewMatrix); }
`;
const FOG = /* glsl */`{ vec3 fv = vWP - cameraPosition; float fd = length(fv), ff = 1. - exp(-pow(fd * uFogDen, 1.35)); vec3 fc = uFogCol + uFogGlow * exp(-length(vWP.xz - vec2(0., 8.)) * .045) * uExt; gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, ff); }`;
const RIPPLE = /* glsl */`
vec2 rip(vec2 p, float t){ vec2 i = floor(p), f = fract(p) - .5; vec4 h = texture(uNoise, (i + .5) / 97.); float k = fract(t + h.x * 7.); vec2 c = f - (h.yz - .5) * .5; float d = length(c); float w = sin((d - k * .5) * 46.) * smoothstep(.09, .0, abs(d - k * .46)) * (1. - k); return c / (d + 1e-3) * w; }
vec2 ripples(vec2 p){ return (rip(p * 3.1, uTime * .9) + rip(p * 4.3 + 7.7, uTime * 1.13) + rip(p * 2.3 + 3.1, uTime * .77)) * uRain; }`;

/** opts: gi 'int'|'ext'|'probe'|'none', nr (packed normal+roughness), wet, lot, terrain, plane (reflective), product, grime, lit */
export function patch(m, o = {}) {
  m.userData.o = o; const d = m.defines ??= {}; const lm = o.gi === 'int' || o.gi === 'ext';
  if (lm) d.GI_LM = 1; else if (o.gi !== 'none') d.GI_PROBE = 1; if (o.gi === 'ext' || o.outside) d.OUTSIDE = 1; if (o.nr) d.PACKED_NR = 1; if (o.wet) d.WETTABLE = 1; if (o.lot) d.LOT = 1; if (o.terrain) d.TERRAIN = 1; if (o.plane !== undefined) d.REFL = 1; if (o.product) d.PRODUCT = 1; if (o.grime) d.GRIME = o.grime.toFixed(2); if (o.dry) d.DRY = 1; if (o.foliage) d.FOLIAGE = 1; if (o.noise) d.PLAIN = 1;
  m.onBeforeCompile = s => {
    for (const k in U) s.uniforms[k] = U[k];
    if (lm) { s.uniforms.uLA = o.gi === 'int' ? U.uLmIA : U.uLmEA; s.uniforms.uLB = o.gi === 'int' ? U.uLmIB : U.uLmEB; s.uniforms.uLS = { value: o.gi === 'int' ? [0, 1] : [2, 3] }; }
    if (o.terrain) for (const k of ['gravel', 'grass', 'forest', 'mud']) { s.uniforms['t_' + k] = { value: assets.tex[k] }; s.uniforms['n_' + k] = { value: assets.tex[k + '_n'] }; }
    if (o.uniforms) Object.assign(s.uniforms, o.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vWP;
      #ifdef GI_LM
        attribute vec2 uv1; varying vec2 vLm;
      #endif
      #ifdef PRODUCT
        attribute vec4 iCell; attribute vec2 aMR; varying vec2 vMR; varying vec2 vPuv;
      #endif
      #ifdef TERRAIN
        varying vec3 vSplat;
      #endif
      #ifdef FOLIAGE
        uniform float uTime, uWind;
      #endif
      ${o.vpars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef FOLIAGE
        { vec4 ip = modelMatrix * vec4(0., 0., 0., 1.);
        #ifdef USE_INSTANCING
          ip = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
        #endif
        float k = ${o.foliage === 'scrub' ? 'position.y * .22' : 'pow(max(position.y - 3., 0.) * .06, 1.5) * .5 + (1. - uv.x) * .0'}; transformed.x += sin(uTime * 1.3 + ip.x * .3 + ip.z * .2 + position.y * .2) * k * uWind + sin(uTime * 3.7 + ip.x + position.x * 2.) * k * uWind * .25; transformed.z += cos(uTime * 1.1 + ip.z * .3) * k * uWind * .6; }
      #endif
      ${o.vmain || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        w = instanceMatrix * w;
      #endif
      vWP = (modelMatrix * w).xyz; }
      #ifdef GI_LM
        vLm = uv1;
      #endif
      #ifdef PRODUCT
        vMR = aMR; vPuv = iCell.xy + uv * iCell.zw;
      #endif
      #ifdef TERRAIN
        vSplat = color.rgb;
      #endif`);
    if (o.terrain) s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb = vec3(1.);');
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${/varying vec3 vWP/.test(s.fragmentShader) ? '' : GI_PARS}
      #ifdef GI_LM
        varying vec2 vLm; uniform sampler2D uLA, uLB; uniform int uLS[2];
      #endif
      #ifdef PRODUCT
        varying vec2 vMR; varying vec2 vPuv;
      #endif
      #ifdef TERRAIN
        varying vec3 vSplat; uniform sampler2D t_gravel, t_grass, t_forest, t_mud, n_gravel, n_grass, n_forest, n_mud;
      #endif
      #ifdef LOT
        uniform sampler2D uLot, uPuddle;
      #endif
      #ifdef REFL
        uniform sampler2D uRefl; uniform mat4 uReflM;
      #endif
      ${o.wet || o.plane !== undefined ? RIPPLE : ''}
      ${o.fpars || ''}
      float gWet = 0., gPud = 0., gRough = -1.; vec3 gNs = vec3(0., 0., 1.);`);
    f = f.replace('#include <map_fragment>', `
      #ifdef PRODUCT
        diffuseColor.rgb *= texture2D(map, vPuv).rgb;
      #elif defined(TERRAIN)
        { vec2 q = vWP.xz; float ns = texture(uNoise, q * .037).g + texture(uNoise, q * .21).r * .6 - .8; vec4 w = vec4(vSplat, max(0., 1. - vSplat.r - vSplat.g - vSplat.b));
        vec4 cg = texture(t_gravel, q * .42), cs = texture(t_grass, q * .37), cf = texture(t_forest, q * .43), cm = texture(t_mud, q * .33); vec4 h = vec4(lum(cg.rgb) * .8, lum(cs.rgb), lum(cf.rgb) * 1.4, lum(cm.rgb)) + ns * .25; w = w * (h + .35); w = pow(w, vec4(3.)); w /= dot(w, vec4(1.)) + 1e-5;
        diffuseColor.rgb = (cg.rgb * w.x + cs.rgb * w.y + cf.rgb * w.z + cm.rgb * w.w) * (.72 + .5 * texture(uNoise, q * .011).g); vec3 nn = texture(n_gravel, q * .42).rgb * w.x + texture(n_grass, q * .37).rgb * w.y + texture(n_forest, q * .43).rgb * w.z + texture(n_mud, q * .33).rgb * w.w; gNs = vec3((nn.xy * 2. - 1.) * 1.3, 1.); gRough = nn.z; gPud = w.w + w.x * .35; }
      #else
        #include <map_fragment>
        #if defined(USE_ALPHATEST) && defined(USE_MAP)
          { vec2 ts = vec2(textureSize(map, 0)); vec2 dx = dFdx(vMapUv * ts), dy = dFdy(vMapUv * ts); diffuseColor.a *= 1. + max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)))) * .3; }
        #endif
      #endif`).replace('#include <color_fragment>', `#include <color_fragment>
      vec3 gN = nrm(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)))) ; if (dot(gN, cameraPosition - vWP) < 0.) gN = -gN;
      #ifdef GRIME
        { vec2 g2 = abs(gN.y) > .6 ? vWP.xz : vec2(vWP.x + vWP.z, vWP.y); vec4 g = texture(uNoise, g2 * .23), g3 = texture(uNoise, g2 * 1.7 + .3); float low = abs(gN.y) < .6 ? smoothstep(.75, 0., vWP.y) : 0.; vec4 g4 = texture(uNoise, g2 * .061 + .7); float a = clamp((g4.g * .6 + g.g * .4 - .5) * 1.1 + (g3.r - .5) * .16 + low * (.35 + g.r * .5), 0., .8) * GRIME; diffuseColor.rgb *= mix(vec3(1.), vec3(.6, .53, .41), a); }
      #endif
      #ifdef LOT
        vec2 lq = vec2((vWP.x + 24.) / 48., 1. - vWP.z / 28.41); vec3 lt = texture(uLot, lq).rgb; { float in1 = step(0., lq.y); lt *= in1; float gr = texture(uNoise, vWP.xz * .9).r; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .6, .53) * (.7 + gr * .5), smoothstep(.35, .7, lt.r * (.55 + gr * .8)) * .85); diffuseColor.rgb *= 1. - lt.g * .72; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.018), lt.b * .85); diffuseColor.rgb *= .8 + texture(uNoise, vWP.xz * .045).g * .5; gPud = texture(uPuddle, lq).r * in1; }
      #endif`);
    f = f.replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness;
      #ifdef PACKED_NR
        vec4 nrS = texture2D(normalMap, vNormalMapUv); roughnessFactor *= nrS.b;
      #elif defined(USE_ROUGHNESSMAP)
        roughnessFactor *= texture2D(roughnessMap, vRoughnessMapUv).g;
      #endif
      #ifdef PRODUCT
        roughnessFactor = vMR.y;
      #endif
      #ifdef TERRAIN
        roughnessFactor = gRough;
      #endif
      #ifdef PLAIN
        roughnessFactor = clamp(roughnessFactor + (texture(uNoise, vWP.xz * .8 + vWP.y * .7).r - .5) * .35, .06, 1.);
      #endif
      #ifdef LOT
        roughnessFactor = mix(roughnessFactor, .38, lt.g * .7 + lt.b * .6);
      #endif
      #ifdef WETTABLE
        { float cov = 1.; if (vWP.x > uCanopy.x && vWP.x < uCanopy.z && vWP.z > uCanopy.y && vWP.z < uCanopy.w && vWP.y < 4.4) cov = .14 + .3 * smoothstep(1.6, 0., min(min(vWP.x - uCanopy.x, uCanopy.z - vWP.x), min(vWP.z - uCanopy.y, uCanopy.w - vWP.z))); if (vWP.z < 1.75 && vWP.z > -.1 && abs(vWP.x) < 7.9 && vWP.y < 2.7) cov = .25;
        gWet = uWet * cov * (gN.y > .3 ? 1. : .55); float pd = gN.y > .8 ? smoothstep(1.02 - gWet * .72, 1.08 - gWet * .55, gPud * .8 + texture(uNoise, vWP.xz * .06).a * .3) * smoothstep(.12, .5, gWet) : 0.; gPud = pd; diffuseColor.rgb *= mix(1., .5, gWet) * mix(1., .55, pd); roughnessFactor = mix(roughnessFactor, mix(.3, .42, texture(uNoise, vWP.xz * .5).r), gWet * .8); roughnessFactor = mix(roughnessFactor, vWP.z < -18. ? .42 : .2, pd); }
      #endif`);
    if (o.product) f = f.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMR.x;');
    f = f.replace('#include <normal_fragment_maps>', `
      #ifdef PACKED_NR
        { vec3 mapN; mapN.xy = (nrS.xy * 2. - 1.) * normalScale * (1. - gPud); mapN.z = sqrt(max(0., 1. - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN); }
      #elif defined(TERRAIN)
        { vec3 wn = nrm(normal); wn = normalize(wn + vec3(gNs.x, 0., -gNs.y) * .8 * (1. - gPud)); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz); }
      #else
        #include <normal_fragment_maps>
      #endif
      #ifdef WETTABLE
        if (gPud > .01 || gWet > .3) { vec2 r = ripples(vWP.xz) * (gPud * .42 + gWet * .06) * smoothstep(15., 3., distance(vWP, cameraPosition)); normal = normalize(mix(normal, normalize((viewMatrix * vec4(r.x, 1., r.y, 0.)).xyz), gPud * .95)); }
      #endif`);
    f = f.replace('#include <lights_fragment_maps>', `
      vec3 wN = nrm(normal), gi;
      #ifdef GI_LM
        { vec3 a = texture(uLA, vLm).rgb, b = texture(uLB, vLm).rgb; a *= a * uLmScale[uLS[0]]; b *= b * uLmScale[uLS[1]];
        #ifdef OUTSIDE
          gi = a * uGA * uRoom[1] * uTintA + b * uGB * uExt + uAmb * (.55 + .45 * wN.y);
        #else
          vec3 rp = vWP + gN * .12; int rid = roomAt(rp); gi = a * uGA * power(rid) * dimmer(vWP) * uTintA + b * uGB * uExt + uAmb * .12;
        #endif
        #ifdef PACKED_NR
          gi *= clamp(1. + dot(wN - gN, vec3(0., .55, 0.)), .5, 1.5);
        #endif
        }
      #elif defined(GI_PROBE)
        gi = probes(vWP + gN * .05, wN);
        #ifdef FOLIAGE
          gi = gi * .5 + .5 * probes(vWP, vec3(0., 1., 0.)) + uAmb * .5;
        #endif
      #else
        gi = vec3(0.);
      #endif
      irradiance = gi * PI;
      #ifdef USE_ENVMAP
        float occ = clamp(lum(gi) / max(uEnvLum.${o.gi === 'ext' || o.outside ? 'y' : 'x'}, .001), 0., 1.6); vec3 rad = getIBLRadiance(geometryViewDir, normal, material.roughness) * occ;
        #ifdef REFL
          if (uReflOn > .5 && abs(uReflY - ${(o.plane ?? 0).toFixed(3)}) < .02 && gN.y > .7) { vec4 rp4 = uReflM * vec4(vWP, 1.); vec2 ru = rp4.xy / rp4.w + wN.xz * vec2(.09, .09); float rl = material.roughness * 7.5; vec3 rr = textureLod(uRefl, ru, rl).rgb * .6 + textureLod(uRefl, ru + vec2(0., .012) * rl, rl + 1.).rgb * .4; rad = mix(rad, rr, smoothstep(.78, .45, material.roughness)); }
        #endif
        radiance += rad;
      #endif`);
    f = f.replace('#include <fog_fragment>', FOG).replace('#include <dithering_fragment>', `${o.fend || ''}\n#include <dithering_fragment>`);
    if (o.emit) f = f.replace('#include <emissivemap_fragment>', o.emit);
    s.fragmentShader = f; m.userData.shader = s;
  };
  m.customProgramCacheKey = () => JSON.stringify({ ...o, uniforms: 0 }); return m;
}

export const env = { int: null, ext: null, all: new Set() };
const cache = new Map();
const PLAIN = { plastic: [.38, 0], rubber: [.85, 0], chrome: [.18, 1], paint: [.62, 0], steel: [.45, .85] };
/** material for a world mesh: name comes from Blender, group decides how it is lit */
export function worldMaterial(name, group) {
  const gi = group === 'int' || group === 'ext' ? group : 'probe', key = name + ':' + gi + (group === 'far' ? 'f' : ''); if (cache.has(key)) return cache.get(key);
  const T = assets.tex, outside = gi === 'ext' || group === 'far', o = { gi, outside }; let p = { vertexColors: true, envMapIntensity: 1 };
  const set = { paint: 'metal_paint', steel: 'metal' }[name] || name;
  if (T[set] && T[set + '_n']) { p.map = T[set]; p.normalMap = T[set + '_n']; o.nr = true; p.roughness = 1; p.normalScale = new THREE.Vector2(1, -1); }
  if (name === 'signs') { p.map = T.signs; p.roughness = .62; o.grime = outside ? .8 : .35; o.wet = outside; }
  if (PLAIN[name]) { p.roughness = PLAIN[name][0] * (p.map ? 1.5 : 1); p.metalness = PLAIN[name][1]; if (!p.map) o.noise = true; }
  if (/^(metal_rust|rust)$/.test(name)) p.metalness = .35; if (name === 'paint') { p.normalScale = new THREE.Vector2(.5, -.5); o.grime = outside ? .5 : .3; }
  if (/plaster|tile|siding|brick|concrete|sidewalk|wood|ceiling/.test(name)) o.grime = { ceiling: .08, siding_clean: .6, siding_white: .9, tile_floor: .55, wood_dark: .15 }[name] ?? .7;
  if (outside && !/ceiling/.test(name)) o.wet = true;
  if (name === 'asphalt') { o.lot = true; o.plane = -.12; } if (name === 'road') { o.plane = -.12; p.roughness = .9; } if (name === 'tile_floor') { o.plane = 0; p.roughness = .5; } if (name === 'sidewalk' && gi === 'ext') o.plane = 0; if (name === 'wood_dark') p.roughness = .75; if (name === 'tile_wall') p.roughness = .5;
  if (name === 'linepaint') { p.roughness = .7; p.polygonOffset = true; p.polygonOffsetFactor = -2; p.polygonOffsetUnits = -2; p.color = new THREE.Color(.55, .55, .55); }
  const m = patch(new THREE.MeshStandardMaterial(p), o); m.name = key; reg(m, outside); cache.set(key, m); return m;
}
export function reg(m, outside) { m.userData.outside = outside; env.all.add(m); m.envMap = outside ? env.ext : env.int; return m; }
export function setEnv(int, ext) { env.int = int; env.ext = ext; for (const m of env.all) { m.envMap = m.userData.outside ? ext : int; m.needsUpdate = true; } }
/** probe-lit version of an imported material (props, vehicles, characters) */
export function propMaterial(src, extra = {}, params = {}) {
  const m = new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, roughnessMap: src.roughnessMap, metalnessMap: src.metalnessMap, color: src.color, roughness: src.roughness, metalness: src.metalness, emissive: src.emissive, emissiveMap: src.emissiveMap, alphaMap: src.alphaMap, transparent: src.transparent, opacity: src.opacity, alphaTest: src.alphaTest, side: src.side, vertexColors: src.vertexColors, ...params });
  if (src.normalMap) m.normalScale.copy(src.normalScale); m.name = src.name; patch(m, { gi: 'probe', ...extra }); return reg(m, !!extra.outside);
}
export const lightMaterials = {};
/** self-lit lamp surfaces, keyed by room so they die with the power */
export function lampMaterial(name) {
  if (lightMaterials[name]) return lightMaterials[name];
  const C = { cooler: [2.4, 2.9, 3.1], cig: [3, 2.7, 2.2], hidden: [9, 4.5, 1.6], soffit: [4.2, 3.7, 2.8], canopy: [5.2, 6, 4.9], rear: [9, 6, 3], payphone: [9, 5.6, 2.6], pump: [.8, 1.6, .9], motel: [.5, .3, .1], scanner: [3, .05, .02] }[name] || [3.6, 4, 3.75];
  return lightMaterials[name] = new THREE.MeshBasicMaterial({ color: new THREE.Color(...C), name: 'lamp_' + name });
}
