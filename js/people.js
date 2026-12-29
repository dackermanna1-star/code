// Adrian and Lauren: meshes, skin, cloth, hair and eyes, lit by the baked probes and the live lamps.
import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { loadImage } from './world.js';
const SH = `uniform vec3 shA[9], shB[9]; uniform float fillK; varying vec3 vWp;
vec3 shE(vec3 c[9], vec3 n){ return max(vec3(0.), c[0] + c[1]*n.y + c[2]*n.z + c[3]*n.x + c[4]*n.x*n.y + c[5]*n.y*n.z + c[6]*(3.*n.z*n.z-1.) + c[7]*n.x*n.z + c[8]*(n.x*n.x-n.y*n.y)); }
vec3 bakedAt(vec3 vn){ vec3 n = normalize((vec4(vn, 0.) * viewMatrix).xyz); return mix(shE(shA, n), shE(shB, n), clamp((vWp.y - .95)/.65, 0., 1.)); }
float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash21(i), hash21(i+vec2(1.,0.)), f.x), mix(hash21(i+vec2(0.,1.)), hash21(i+vec2(1.,1.)), f.x), f.y); }`;
/** One patched standard material; `kind` picks the extra behaviour. */
function make(kind, person, opts) {
  const gain = opts.gain ?? .5; delete opts.gain; const u = { shA: { value: person.shA }, shB: { value: person.shB }, fillK: person.fill, tint: { value: new T.Vector3(1, 1, 1) }, blush: person.blush, wet: person.wet, eyeC: { value: new T.Vector4() }, tights: person.tights, hairAvg: { value: opts.avg ?? .1 }, lashK: { value: opts.dense ?? 1 } }; delete opts.avg; delete opts.dense; const m = new T.MeshStandardMaterial(opts); m.userData.u = u;
  const is = k => kind === k;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vRest; attribute vec4 aoV; varying float vAo, vZip;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = position; vAo = aoV.r; vZip = aoV.g;${kind === 'leather' ? ' vAo = .5 + .5*vAo;' : ''}`).replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz;');
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${SH}\nuniform vec3 tint; uniform float blush, wet; uniform vec4 eyeC; varying vec3 vRest; varying float vAo, vZip; uniform float hairAvg, lashK, tights;
float n3(vec3 p){ return (vnoise(p.xy) + vnoise(p.yz + 7.3) + vnoise(p.zx + 3.1))/3.; }
float hide(vec3 p){ float r = 1. - abs(n3(p*vec3(17.,34.,17.))*2. - 1.); return r*r*.62 + n3(p*230.)*.30 + n3(p*720.)*.12; } vec3 bakedE; float lipK;`);
    f = f.replace('#include <map_fragment>', `#include <map_fragment>
      ${is('dye') ? 'float dyeL = dot(diffuseColor.rgb, vec3(.3,.59,.11)); diffuseColor.rgb = tint * (tintGain < .03 ? 1. : .72 + .5 * smoothstep(.0, tintGain, dyeL)) * (.93 + .14*vnoise(vMapUv*900.));'.replaceAll('tintGain', gain.toFixed(3)) : ''}
      ${is('hair') ? 'float hl = dot(diffuseColor.rgb, vec3(.3,.59,.11)); diffuseColor.rgb = tint * (.18 + .82*pow(hl/hairAvg, 1.7)); diffuseColor.a = smoothstep(.08, .62, diffuseColor.a) * lashK;' : ''}
      ${is('skin') ? 'lipK = smoothstep(.05,.16, diffuseColor.r - diffuseColor.g*1.18) * step(vRest.y, eyeC.y - .03) * step(eyeC.y - .115, vRest.y) * step(abs(vRest.x), .045); diffuseColor.rgb *= tint; float cheek = exp(-dot((abs(vRest.x) - .042)*vec2(1.,0.) + (vRest.y - eyeC.y + .042)*vec2(0.,1.), (abs(vRest.x) - .042)*vec2(1.,0.) + (vRest.y - eyeC.y + .042)*vec2(0.,1.))*900.) * step(.02, vRest.z); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.12,.74,.72), cheek*blush); diffuseColor.rgb *= .97 + .06*vnoise(vMapUv*220.); float leg = tights * step(vRest.y, .86) * step(abs(vRest.x), .30); if (leg > 0.) { float g = saturate(dot(normalize(vNormal), normalize(vViewPosition))); float thick = 1. - pow(.42, 1./max(g, .16)); diffuseColor.rgb = mix(diffuseColor.rgb*vec3(.92,.86,.84), vec3(.010,.009,.010), thick*leg); }' : ''}
      ${is('leather') ? 'diffuseColor.rgb = tint; float zipK = kZip * smoothstep(.0085, .0070, vZip*.1) * smoothstep(.0010, .0022, vZip*.1); float teeth = smoothstep(.25, .6, abs(fract(vRest.y*260.) - .5)*2.) * smoothstep(.0072, .0064, vZip*.1) * smoothstep(.0020, .0030, vZip*.1); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.012), vec3(.62,.61,.60), teeth), zipK); float seam = kZip * (1. - smoothstep(.0006, .0014, abs(vZip*.1 - .0145))); diffuseColor.rgb *= 1. - .6*seam;'.replaceAll('kZip', person.zip) : ''}
      ${is('eye') ? 'diffuseColor.rgb = tint * pow(mix(vec3(dot(diffuseColor.rgb, vec3(.3,.59,.11))), diffuseColor.rgb, .72), vec3(1.05)); float lidAO = smoothstep(.0125, .001, vRest.y - eyeC.y); lidAO = mix(.34, 1., lidAO) * mix(.6, 1., smoothstep(-.014, -.004, vRest.y - eyeC.y)); float corner = smoothstep(.0135, .006, abs(abs(vRest.x) - eyeC.x)); diffuseColor.rgb *= lidAO * mix(.62, 1., corner);' : ''}
      ${is('teeth') ? 'diffuseColor.rgb *= vec3(.80,.76,.70) * smoothstep(-.012, .05, vRest.z - eyeC.z + .03);' : ''}`);
    f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      ${is('skin') ? 'float pore = vnoise(vMapUv*520.)*.6 + vnoise(vMapUv*1100.)*.4; roughnessFactor = mix(roughnessFactor + (pore - .5)*.26, .30, lipK*.8); roughnessFactor = mix(roughnessFactor, .62, step(.001, leg));' : ''}
      ${is('leather') ? 'roughnessFactor = clamp(roughnessFactor + (hide(vRest) - .55)*.30, .22, .8); roughnessFactor = mix(roughnessFactor, .28, zipK*teeth);' : ''}`);
    if (is('leather')) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = zipK*teeth;');
    f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${is('skin') ? 'vec3 soft = normal; { float e = .35; vec2 p = vMapUv*560.; float k = .17; vec2 g = vec2(vnoise(p+vec2(e,0.))-vnoise(p-vec2(e,0.)), vnoise(p+vec2(0.,e))-vnoise(p-vec2(0.,e))); vec3 t1 = normalize(cross(normal, vec3(0.,1.,.13))), t2 = cross(normal, t1); normal = normalize(normal + (t1*g.x + t2*g.y)*k*smoothstep(3.2, .7, length(vViewPosition))); }' : is('dye') || is('cloth') ? '{ vec2 p = vMapUv*1500.; vec2 g = vec2(vnoise(p+vec2(.5,0.))-vnoise(p-vec2(.5,0.)), vnoise(p+vec2(0.,.5))-vnoise(p-vec2(0.,.5))); normal = normalize(normal + vec3(g, 0.)*.16*smoothstep(3., .8, length(vViewPosition))); }' : is('leather') ? '{ vec3 px = dFdx(vRest), py = dFdy(vRest); float e = .0016; vec3 q = vRest; float h0 = hide(q); vec3 gr = (vec3(hide(q + vec3(e,0.,0.)), hide(q + vec3(0.,e,0.)), hide(q + vec3(0.,0.,e))) - h0)/e; vec3 vx = dFdx(-vViewPosition), vy = dFdy(-vViewPosition); vec3 r1 = cross(vy, normal), r2 = cross(normal, vx); float dt_ = dot(vx, r1); float bx = dot(gr, px), by = dot(gr, py); normal = normalize(abs(dt_)*normal - .0011*sign(dt_)*(bx*r1 + by*r2)*smoothstep(5., 1., length(vViewPosition))); }' : ''}`);
    f = f.replace('#include <lights_fragment_maps>', `
      #if defined( RE_IndirectDiffuse )
        ${is('skin') ? 'vec3 en = bakedAt(normal), es = bakedAt(soft); bakedE = vec3(mix(en.r, es.r, .8), mix(en.g, es.g, .5), mix(en.b, es.b, .25)); float flat_ = dot(shE(shB, vec3(0.)) , vec3(.33)); bakedE.r = mix(bakedE.r, max(bakedE.r, flat_), .18);' : 'bakedE = bakedAt(normal);'}
        bakedE *= ${is('skin') ? 'pow(vec3(vAo), vec3(.72,.98,1.06))' : is('eye') ? '1.' : 'vAo'}; float nv = saturate(dot(normal, geometryViewDir)); bakedE += fillK * vec3(1., .86, .72) * (.35 + .65*nv) * mix(.35, 1., vAo);
        irradiance += bakedE;
      #endif
      #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
        radiance += getIBLRadiance( geometryViewDir, normal, material.roughness ) * clamp(sqrt(dot(bakedE, vec3(.3,.59,.11)))*${is('eye') ? '1.5' : is('skin') ? '.95' : is('leather') ? '1.25' : '.8'}, 0., 1.4) * ${is('eye') ? '1.' : 'vAo'};
        reflectedLight.directDiffuse *= ${is('eye') ? '1.' : 'mix(.55, 1., vAo)'}; reflectedLight.directSpecular *= ${is('eye') ? '1.' : 'mix(.2, 1., vAo)'};
      #endif`);
    if (is('skin')) f = f.replace('#include <lights_physical_pars_fragment>', T.ShaderChunk.lights_physical_pars_fragment
      .replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );', 'vec3 wr = vec3(.32,.15,.08); vec3 wl = saturate((dot(geometryNormal, directLight.direction) + wr)/((1. + wr)*(1. + wr))); reflectedLight.directDiffuse += wl * directLight.color * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );'));
    if (is('dye') || is('cloth')) f = f.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= 1. + .55*pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.5);');
    if (is('hair')) f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { vec3 V = normalize(vViewPosition), tg = normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz + normal*.25 + .3*(vnoise(vMapUv*vec2(300.,6.)) - .5)); vec3 L = normalize((viewMatrix*vec4(.1,1.,.25,0.)).xyz); float th = dot(tg, normalize(L+V)); float sp = pow(sqrt(max(0.,1.-th*th)), 46.); reflectedLight.indirectSpecular += bakedE * sp * .05 * (tint*3. + .08); reflectedLight.indirectDiffuse *= .8; reflectedLight.indirectSpecular *= .75; }`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'person' + kind + gain + person.zip; return m;
}
const LOOK = {
  adrian: { top: { dye: [.060, .085, .125], gain: .02, rough: .82 }, bottom: { dye: [.030, .034, .046], gain: .25, rough: .9 }, shoes: { rough: .38 }, hair: [.046, .030, .020], skin: [.98, .90, .84], brows: [.32, .26, .22], eyes: [.80, .90, .92] },
  lauren: { top: { dye: [.0105, .0100, .0115], gain: .25, rough: .80 }, jacket: [.0062, .0060, .0064], boots: [.0052, .0050, .0054], hair: [.070, .030, .016], skin: [.98, .90, .845], brows: [.42, .28, .2], eyes: [.92, .90, .90] },
};
/** Loose vertices follow the head; the shirt is taken in at the sleeves. */
function tidy(P) {
  const bones = P.meshes.head.skeleton.bones, ix = n => bones.findIndex(b => b.name === n), W = n => bones[ix(n)].getWorldPosition(new T.Vector3());
  for (const o of Object.values(P.meshes)) { const nb = o.skeleton.bones.findIndex(b => b.name === 'neutral_bone'), hd = o.skeleton.bones.findIndex(b => b.name === 'Head'), J = o.geometry.attributes.skinIndex; if (nb >= 0) for (let i = 0; i < J.array.length; i++) if (J.array[i] === nb) J.array[i] = hd; }
  if (P.name !== 'adrian') return; const g = P.meshes.top.geometry, p = g.attributes.position, J = g.attributes.skinIndex, K = g.attributes.skinWeight, sb = P.meshes.top.skeleton.bones, v = new T.Vector3(), d = new T.Vector3(), c = new T.Vector3(), seg = [];
  for (const s of ['Left', 'Right']) for (const [a, b, k] of [['Arm', 'ForeArm', .20], ['ForeArm', 'Hand', .12], ['Shoulder', 'Arm', .06]]) seg.push([sb.findIndex(x => x.name === s + a), W(s + a), W(s + b), k]);
  for (let i = 0; i < p.count; i++) for (const [j, a, b, k] of seg) { let w = 0; for (let q = 0; q < 4; q++) if (J.getComponent(i, q) === j) w += K.getComponent(i, q); if (w < .05) continue; v.fromBufferAttribute(p, i); d.copy(b).sub(a); const t = Math.max(-.2, Math.min(1.1, c.copy(v).sub(a).dot(d) / d.lengthSq())); c.copy(a).addScaledVector(d, t); v.lerp(c, k * w * (j === seg[1][0] || j === seg[4][0] ? Math.max(0, 1 - Math.max(0, t - .2) / .35) : 1)); p.setXYZ(i, v.x, v.y, v.z); }
  p.needsUpdate = true;
}
export async function loadPerson(name, base, tick = () => {}) {
  const buf = await fetch(`${base}people/${name}.glb`).then(r => { if (!r.ok) throw new Error('Could not load ' + name); return r.arrayBuffer(); }); tick(2);
  const g = await new Promise((res, rej) => new GLTFLoader().parse(buf, '', res, rej)), root = g.scene, L = LOOK[name], P = { name, root, meshes: {}, shA: Array.from({ length: 9 }, () => new T.Vector3()), shB: Array.from({ length: 9 }, () => new T.Vector3()), fill: { value: .10 }, blush: { value: .15 }, tights: { value: name === 'lauren' ? 1 : 0 }, zip: '0.', heel: name === 'lauren' ? .0519 : 0, wet: { value: 0 }, mats: [] };
  root.traverse(o => { if (o.isMesh) P.meshes[o.name] = o; }); const waits = [];
  const tex = (n, srgb = true, clamp = false) => { const t = new T.Texture(); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.flipY = false; t.wrapS = t.wrapT = clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.anisotropy = 8; waits.push(loadImage(`${base}people/${name}_${n}.webp`).then(i => { t.image = i; t.needsUpdate = true; tick(); })); return t; };
  root.updateMatrixWorld(true); const eye = new T.Vector3(); root.getObjectByName('LeftEye').getWorldPosition(eye); P.eyeRest = eye;
  const V = (m, c) => { m.userData.u.tint.value.set(...c); return m; }, E = m => { m.userData.u.eyeC.value.set(Math.abs(eye.x), eye.y, eye.z, 0); return m; };
  const mk = {
    head: () => E(V(make('skin', P, { map: tex('head'), roughness: .50 }), L.skin)), body: () => E(V(make('skin', P, { map: tex('body'), roughness: .56 }), L.skin)),
    eyes: () => E(V(make('eye', P, { map: tex('eyes'), roughness: .07 }), L.eyes)), teeth: () => E(make('teeth', P, { map: tex('teeth'), roughness: .3 })), tongue: () => E(make('teeth', P, { map: tex('tongue'), roughness: .4 })),
    hair: () => V(make('hair', P, { map: tex('hair'), roughness: .52, avg: name === 'adrian' ? .052 : .16, alphaTest: .42, side: T.DoubleSide, alphaToCoverage: true }), L.hair),
    brows: () => V(make('hair', P, { map: tex('brows'), roughness: .8, avg: .05, dense: .85, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), L.brows.map(v => v * .12)), lashes: () => V(make('hair', P, { map: tex('lashes'), roughness: .8, dense: name === 'adrian' ? .38 : .72, transparent: true, depthWrite: false, side: T.DoubleSide }), [.006, .005, .005]),
    top: () => V(make('dye', P, { map: tex('top'), normalMap: name === 'lauren' ? tex('top_n', false) : null, roughness: L.top.rough, gain: L.top.gain, side: T.DoubleSide }), L.top.dye), bottom: () => V(make('dye', P, { map: tex('bottom'), roughness: L.bottom.rough, gain: L.bottom.gain }), L.bottom.dye),
    jacket: () => V(make('leather', Object.assign(P, { zip: '1.' }), { roughness: .40, side: T.DoubleSide }), L.jacket),
    shoes: () => L.boots ? V(make('leather', Object.assign(Object.create(P), { zip: '0.' }), { roughness: .33, side: T.DoubleSide }), L.boots) : make('cloth', P, { map: tex('shoes'), roughness: L.shoes.rough, normalMap: tex('shoes_n', false) }),
  };
  { const G = P.meshes.eyes.geometry, uv = G.attributes.uv, ix = G.index, keep = []; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); if (uv.getX(a) > .86 && uv.getY(a) > .86) continue; keep.push(a, ix.getX(i + 1), ix.getX(i + 2)); } G.setIndex(keep); }
  tidy(P);
  for (const [n, o] of Object.entries(P.meshes)) { o.geometry.setAttribute('aoV', !/teeth|tongue/.test(n) && o.geometry.attributes.color || new T.BufferAttribute(new Float32Array(o.geometry.attributes.position.count * 4).fill(/teeth|tongue/.test(n) ? .5 : 1), 4)); o.geometry.deleteAttribute('color'); o.material = mk[n](); P.mats.push(o.material); o.frustumCulled = false; o.castShadow = !/brows|lashes|teeth|tongue|eyes/.test(n); o.receiveShadow = n !== 'eyes' && n !== 'teeth' && n !== 'tongue'; if (n === 'brows' || n === 'lashes') o.renderOrder = 3; if (n === 'hair') o.renderOrder = 2; }
  await Promise.all(waits); return P;
}
