// Adrian and Lauren: meshes, skin, cloth, hair and eyes, lit by the baked probes and the live lamps.
import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { loadImage } from './world.js';
const SH = `uniform vec3 shA[9], shB[9]; uniform float fillK; varying vec3 vWp;
vec3 shE(vec3 c[9], vec3 n){ return max(vec3(0.), c[0] + c[1]*n.y + c[2]*n.z + c[3]*n.x + c[4]*n.x*n.y + c[5]*n.y*n.z + c[6]*(3.*n.z*n.z-1.) + c[7]*n.x*n.z + c[8]*(n.x*n.x-n.y*n.y)); }
vec3 bakedAt(vec3 vn){ vec3 n = normalize((vec4(vn, 0.) * viewMatrix).xyz); return mix(shE(shA, n), shE(shB, n), clamp((vWp.y - .95)/.65, 0., 1.)); }
float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash21(i), hash21(i+vec2(1.,0.)), f.x), mix(hash21(i+vec2(0.,1.)), hash21(i+vec2(1.,1.)), f.x), f.y); }`;
// Where the panels were sewn together, in the rest pose (y up, z forward, both sides folded onto one).
const SEAMS = {
  jacket: `vec3 q = vec3(abs(p.x), p.y, p.z), dU = normalize(jEL - jSA), dF = normalize(jWR - jEL); float g = 0., da = dot(q - jSA, normalize(dU*.5 + vec3(.86,.0,0.))) + .004;
    g = max(g, ln_(da)*step(1.12, p.y)); float el = dot(q - jEL, dF) > 0. ? dot(q - jEL, dF) : dot(q - jEL, dU);
    if (da > 0. && q.x > .16) { vec3 ax = el > 0. ? dF : dU, r = q - jEL - ax*el, sd = normalize(cross(ax, vec3(0.,0.,1.))), bk = cross(ax, sd); float b = dot(r, bk)*sign(bk.z); g = max(g, ln_(dot(r, sd))*step(b, 0.)); float L = length(jWR - jEL); g = max(g, ln_(el - (L - .024))); if (abs(el + .004) < .062 && b < .012) g = max(g, ln_((fract((el + .004)/.0135 + .5) - .5)*.0135)*.75*smoothstep(.012, .0, b)); }
    else if (da < 0.) { float bk = step(p.z, jSA.z - .004); g = max(g, ln_(p.y - 1.287 - .03*q.x)*bk); g = max(g, ln_(p.z - jSA.z + .004)*step(p.y, 1.17)*step(.09, q.x)); g = max(g, ln_(q.x - .074 - .10*max(0., p.y - 1.05))*bk*step(p.y, 1.287)); g = max(g, ln_(q.x - .118)*(1. - bk)*step(p.y, 1.10)); g = max(g, ln_(p.y - .9585)*step(q.x, .24)); }
    return g;`,
  boot: `vec3 q = vec3(abs(p.x), p.y, p.z); float a = q.z - jAN.z, h = q.y - jAN.y, g = ln_(q.x - jAN.x - .12*max(0., -h))*step(a, -.02)*step(-.036, h); vec2 n = normalize(vec2(.08,-.052)); g = max(g, ln_(dot(vec2(a, h) - vec2(.052,.028), n))*step(h, .028)); g = max(g, ln_(h - .355)*.8); return g;`,
};
/** One patched standard material; `kind` picks the extra behaviour. */
function make(kind, person, opts) {
  const gain = opts.gain ?? .5, head = opts.head ? 1 : 0; delete opts.gain; delete opts.head; const u = { shA: { value: person.shA }, shB: { value: person.shB }, fillK: person.fill, tint: { value: new T.Vector3(1, 1, 1) }, blush: person.blush, wet: person.wet, eyeC: { value: new T.Vector4() }, tights: person.tights, beardK: person.beard, nail: person.nail, lipC: person.lip, lidK: person.lid, jSA: person.jSA, jEL: person.jEL, jWR: person.jWR, jAN: person.jAN, rootC: person.root_, hairAvg: { value: opts.avg ?? .1 }, lashK: { value: opts.dense ?? 1 } }; delete opts.avg; delete opts.dense; const m = new T.MeshStandardMaterial(opts); m.userData.u = u;
  const is = k => kind === k, hairy = kind === 'hair' || kind === 'strand', leather = kind === 'jacket' || kind === 'boot';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.defines = { ...s.defines, HEAD: head };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vRest; attribute vec4 aoV; varying float vAo, vZip, vChB;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = position; vAo = aoV.r; vZip = aoV.g; vChB = aoV.b;${is('jacket') || is('boot') ? ' vAo = .5 + .5*vAo;' : ''}`).replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz;');
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${SH}\nuniform vec3 tint; uniform float blush, wet; uniform vec4 eyeC; varying vec3 vRest; varying float vAo, vZip, vChB; uniform float hairAvg, lashK, tights, beardK, lidK; uniform vec4 nail, lipC; uniform vec3 jSA, jEL, jWR, jAN, rootC;
float n3(vec3 p){ return (vnoise(p.xy) + vnoise(p.yz + 7.3) + vnoise(p.zx + 3.1))/3.; }
float ln_(float d){ d /= .0013; return exp(-d*d); }
float seams(vec3 p){ ${SEAMS[kind] || 'return 0.;'} }
float hide(vec3 p){ float r = 1. - abs(n3(p*vec3(15.,30.,15.))*2. - 1.); return r*r*.34 + n3(p*260.)*.24 + n3(p*760.)*.12 - seams(p)*1.5; } vec3 bakedE; float lipK = 0., nailK = 0.;`);
    f = f.replace('#include <map_fragment>', `#include <map_fragment>
      ${is('dye') ? 'float dyeL = dot(diffuseColor.rgb, vec3(.3,.59,.11)); diffuseColor.rgb = tint * (tintGain < .03 ? 1. : .72 + .5 * smoothstep(.0, tintGain, dyeL)) * (.93 + .14*vnoise(vMapUv*900.));'.replaceAll('tintGain', gain.toFixed(3)) : ''}
      ${hairy ? 'float hl = dot(diffuseColor.rgb, vec3(.3,.59,.11)); diffuseColor.rgb = tint * (.18 + .82*pow(hl/hairAvg, 1.7)); diffuseColor.a = smoothstep(.05, .50, diffuseColor.a) * lashK;' : ''} ${is('strand') ? 'diffuseColor.rgb *= .78 + .50*vZip;' : ''}
      ${is('skin') ? 'bool face = vMapUv.x >= 0. && vRest.y > eyeC.y - .16 && HEAD > 0; bool low = vRest.y < eyeC.y - .035; lipK = face && low ? smoothstep(.35,.95, vChB) : 0.; float roots = face && !low ? vChB : 0.; nailK = HEAD > 0 ? 0. : smoothstep(.45,.75, vZip); diffuseColor.rgb *= tint; if (face) { float dots = .55*vnoise(vRest.xy*2300.) + .45*vnoise(vRest.zy*1500. + 3.); diffuseColor.rgb *= mix(vec3(1.), vec3(.60,.61,.64)*(.72 + .56*dots), vZip*beardK*(1. - lipK)); vec2 le = vec2(abs(vRest.x) - eyeC.x, vRest.y - eyeC.y - .0035)/vec2(.0205,.0115); float lid = smoothstep(1.75, .75, length(le))*smoothstep(-.9, .1, le.y)*step(.0, vRest.z); diffuseColor.rgb *= mix(vec3(1.), vec3(.52,.38,.36), lid*lidK); diffuseColor.rgb = mix(diffuseColor.rgb, lipC.rgb*(.75 + .5*dots), lipK*lipC.a); diffuseColor.rgb = mix(diffuseColor.rgb, rootC*(.7 + .6*dots), roots*.86); } diffuseColor.rgb = mix(diffuseColor.rgb, nail.rgb, nailK*nail.a); float cheek = exp(-dot((abs(vRest.x) - .042)*vec2(1.,0.) + (vRest.y - eyeC.y + .042)*vec2(0.,1.), (abs(vRest.x) - .042)*vec2(1.,0.) + (vRest.y - eyeC.y + .042)*vec2(0.,1.))*900.) * step(.02, vRest.z); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.12,.74,.72), cheek*blush); diffuseColor.rgb *= .97 + .06*vnoise(vMapUv*220.); float leg = tights * step(vRest.y, .86) * step(abs(vRest.x), .30); if (leg > 0.) { float g = saturate(dot(normalize(vNormal), normalize(vViewPosition))); float thick = 1. - pow(.33, 1./max(g, .16)); vec3 sk = mix(diffuseColor.rgb, vec3(.50,.36,.29), .8); diffuseColor.rgb = mix(sk, vec3(.011,.010,.011)*(.7 + .6*vnoise(vRest.xy*vec2(1500.,900.))), thick*leg); }' : ''}
      ${leather ? `diffuseColor.rgb = tint; float zd = vZip*.1; float zipK = ${is('jacket') ? 'smoothstep(.0095, .0085, zd)*step(vZip, .5)' : 'smoothstep(.0050, .0042, zd)'}; float ty = fract(vRest.y*370.); float teeth = smoothstep(.18, .34, ty)*smoothstep(.82, .66, ty)*${is('jacket') ? 'smoothstep(.0042, .0036, zd)*smoothstep(.0002, .0008, zd)' : 'smoothstep(.0021, .0016, zd)'}*zipK; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.010), vec3(.50,.49,.48), teeth), zipK); float sm_ = seams(vRest); diffuseColor.rgb *= 1. - .55*sm_; diffuseColor.rgb *= .80 + .40*n3(vRest*9.);` : ''}
      ${is('metal') ? 'float mk = vZip; diffuseColor.rgb = mk < .1 ? vec3(.93,.62,.30) : mk < .3 ? vec3(.56,.56,.58) : mk < .5 ? vec3(.014,.012,.011) : mk < .7 ? vec3(.62,.61,.57) : vec3(.95);' : ''}
      ${is('eye') ? 'diffuseColor.rgb = tint * pow(mix(vec3(dot(diffuseColor.rgb, vec3(.3,.59,.11))), diffuseColor.rgb, .42), vec3(1.05)); float lidAO = smoothstep(.0125, .001, vRest.y - eyeC.y); lidAO = mix(.34, 1., lidAO) * mix(.6, 1., smoothstep(-.014, -.004, vRest.y - eyeC.y)); float corner = smoothstep(.0135, .006, abs(abs(vRest.x) - eyeC.x)); diffuseColor.rgb *= lidAO * mix(.62, 1., corner);' : ''}
      ${is('teeth') ? 'diffuseColor.rgb *= vec3(.80,.76,.70) * smoothstep(-.012, .05, vRest.z - eyeC.z + .03);' : ''}`);
    f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      ${is('skin') ? 'float pore = vnoise(vMapUv*520.)*.6 + vnoise(vMapUv*1100.)*.4; roughnessFactor = mix(roughnessFactor + (pore - .5)*.26, .30, lipK*.8); roughnessFactor = mix(roughnessFactor, nail.r > .2 ? .34 : .13, nailK); roughnessFactor = mix(roughnessFactor, .72, vZip*beardK*step(.5, float(HEAD))*.5); roughnessFactor = mix(roughnessFactor, .62, step(.001, leg));' : ''}
      ${leather ? 'roughnessFactor = clamp(roughnessFactor + (n3(vRest*21.) - .5)*.22 + (n3(vRest*300.) - .5)*.16 + sm_*.2, .22, .85); roughnessFactor = mix(roughnessFactor, mix(.8, .30, teeth), zipK);' : ''}${is('metal') ? 'roughnessFactor = mk < .1 ? .24 : mk < .3 ? .30 : mk < .5 ? .55 : mk < .7 ? .30 : .05;' : ''}`);
    if (leather) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = zipK*teeth;'); if (is('metal')) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mk < .3 || mk > .7 ? 1. : 0.;');
    f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${is('skin') ? 'vec3 soft = normal; { float e = .35; vec2 p = vMapUv*560.; float k = .12; vec2 g = vec2(vnoise(p+vec2(e,0.))-vnoise(p-vec2(e,0.)), vnoise(p+vec2(0.,e))-vnoise(p-vec2(0.,e))); vec3 t1 = normalize(cross(normal, vec3(0.,1.,.13))), t2 = cross(normal, t1); normal = normalize(normal + (t1*g.x + t2*g.y)*k*smoothstep(3.2, .7, length(vViewPosition))); }' : is('dye') || is('cloth') ? '{ vec2 p = vMapUv*1500.; vec2 g = vec2(vnoise(p+vec2(.5,0.))-vnoise(p-vec2(.5,0.)), vnoise(p+vec2(0.,.5))-vnoise(p-vec2(0.,.5))); normal = normalize(normal + vec3(g, 0.)*.16*smoothstep(3., .8, length(vViewPosition))); }' : leather ? '{ vec3 px = dFdx(vRest), py = dFdy(vRest); float e = .0016; vec3 q = vRest; float h0 = hide(q); vec3 gr = (vec3(hide(q + vec3(e,0.,0.)), hide(q + vec3(0.,e,0.)), hide(q + vec3(0.,0.,e))) - h0)/e; vec3 vx = dFdx(-vViewPosition), vy = dFdy(-vViewPosition); vec3 r1 = cross(vy, normal), r2 = cross(normal, vx); float dt_ = dot(vx, r1); float bx = dot(gr, px), by = dot(gr, py); normal = normalize(abs(dt_)*normal - .0011*sign(dt_)*(bx*r1 + by*r2)*smoothstep(5., 1., length(vViewPosition))); }' : ''}`);
    f = f.replace('#include <lights_fragment_maps>', `
      #if defined( RE_IndirectDiffuse )
        ${is('skin') ? 'vec3 en = bakedAt(normal), es = bakedAt(soft); bakedE = vec3(mix(en.r, es.r, .8), mix(en.g, es.g, .5), mix(en.b, es.b, .25)); float flat_ = dot(shE(shB, vec3(0.)) , vec3(.33)); bakedE.r = mix(bakedE.r, max(bakedE.r, flat_), .10);' : 'bakedE = bakedAt(normal);'}
        bakedE *= ${is('skin') ? 'mix(vec3(vAo), pow(vec3(vAo), vec3(.86,.98,1.03)), smoothstep(.12, .5, vAo))' : is('eye') ? '1.' : 'vAo'}; float nv = saturate(dot(normal, geometryViewDir)); bakedE += fillK * vec3(1., .86, .72) * (.35 + .65*nv) * mix(.35, 1., vAo);
        irradiance += bakedE;
      #endif
      ${hairy ? 'vec3 hairLit = reflectedLight.directDiffuse; reflectedLight.directSpecular *= .06;' : ''}
      #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
        radiance += getIBLRadiance( geometryViewDir, normal, material.roughness ) * clamp(sqrt(dot(bakedE, vec3(.3,.59,.11)))*${is('eye') ? '1.5' : is('skin') ? '.95' : leather ? '1.0' : is('metal') ? '1.25' : '.8'}, 0., 1.4) * ${is('eye') ? '1.' : 'vAo'};
        reflectedLight.directDiffuse *= ${is('eye') ? '1.' : 'mix(.55, 1., vAo)'}; reflectedLight.directSpecular *= ${is('eye') ? '1.' : 'mix(.2, 1., vAo)'};
      #endif`);
    if (is('skin')) f = f.replace('#include <lights_physical_pars_fragment>', T.ShaderChunk.lights_physical_pars_fragment
      .replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );', 'vec3 wr = vec3(.22,.14,.10); vec3 wl = saturate((dot(geometryNormal, directLight.direction) + wr)/((1. + wr)*(1. + wr))); reflectedLight.directDiffuse += wl * directLight.color * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );'));
    if (is('dye') || is('cloth')) f = f.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= 1. + .55*pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.5);');
    if (hairy) f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { vec3 V = normalize(vViewPosition), tg = normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz + normal*.25 + .3*(vnoise(vMapUv*vec2(300.,6.)) - .5)); vec3 L = normalize((viewMatrix*vec4(.1,1.,.25,0.)).xyz); float th = dot(tg, normalize(L+V)); float sp = pow(sqrt(max(0.,1.-th*th)), 46.); reflectedLight.indirectSpecular += (bakedE * .05 + hairLit * .55) * sp * (tint*3. + .08); reflectedLight.indirectDiffuse *= .8; reflectedLight.indirectSpecular *= .75; }`);
    if (is('strand')) f = f.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace(/normal \*= faceDirection;/g, ''));
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'person' + kind + gain + head; return m;
}
const LOOK = {
  adrian: { top: { dye: [.37, .425, .52], gain: .15, rough: .80 }, bottom: { dye: [.026, .028, .034], gain: .30, rough: .88 }, shoes: { rough: .38 }, hair: [.046, .030, .020], skin: [.98, .90, .84], brows: [.32, .26, .22], eyes: [.80, .90, .92], beard: .62, nail: [.62, .40, .33, .55], lip: [.42, .20, .17, .25], lid: .10 },
  lauren: { top: { dye: [.0075, .0072, .0082], gain: .25, rough: .78 }, jacket: [.0066, .0063, .0066], boots: [.0056, .0053, .0056], hair: [.070, .030, .016], skin: [.98, .90, .845], brows: [.30, .19, .14], eyes: [.62, .60, .52], beard: 0, nail: [.060, .006, .011, .97], lip: [.33, .075, .075, .62], lid: .62 },
};
/** Loose vertices follow the head. */
function tidy(P) {
  for (const o of Object.values(P.meshes)) { const nb = o.skeleton.bones.findIndex(b => b.name === 'neutral_bone'), hd = o.skeleton.bones.findIndex(b => b.name === 'Head'), J = o.geometry.attributes.skinIndex; if (nb >= 0) for (let i = 0; i < J.array.length; i++) if (J.array[i] === nb) J.array[i] = hd; }
}
export async function loadPerson(name, base, tick = () => {}) {
  const buf = await fetch(`${base}people/${name}.glb`).then(r => { if (!r.ok) throw new Error('Could not load ' + name); return r.arrayBuffer(); }); tick(2);
  const g = await new Promise((res, rej) => new GLTFLoader().parse(buf, '', res, rej)), root = g.scene, L = LOOK[name], P = { name, root, meshes: {}, shA: Array.from({ length: 9 }, () => new T.Vector3()), shB: Array.from({ length: 9 }, () => new T.Vector3()), fill: { value: .10 }, blush: { value: .15 }, tights: { value: name === 'lauren' ? 1 : 0 }, heel: name === 'lauren' ? .0504 : 0, beard: { value: L.beard }, nail: { value: new T.Vector4(...L.nail) }, lip: { value: new T.Vector4(...L.lip) }, lid: { value: L.lid }, jSA: { value: new T.Vector3() }, jEL: { value: new T.Vector3() }, jWR: { value: new T.Vector3() }, jAN: { value: new T.Vector3() }, root_: { value: new T.Vector3(...L.hair).multiplyScalar(.8) }, wet: { value: 0 }, mats: [] };
  root.traverse(o => { if (o.isMesh) P.meshes[o.name] = o; }); const waits = [];
  const tex = (n, srgb = true, clamp = false) => { const t = new T.Texture(); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.flipY = false; t.wrapS = t.wrapT = clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.anisotropy = 8; waits.push(loadImage(`${base}people/${name}_${n}.webp`).then(i => { t.image = i; t.needsUpdate = true; tick(); })); return t; };
  root.updateMatrixWorld(true); const eye = new T.Vector3(); root.getObjectByName('LeftEye').getWorldPosition(eye); P.eyeRest = eye; for (const [k, b] of [['jSA', 'LeftArm'], ['jEL', 'LeftForeArm'], ['jWR', 'LeftHand'], ['jAN', 'LeftFoot']]) root.getObjectByName(b).getWorldPosition(P[k].value);
  const V = (m, c) => { m.userData.u.tint.value.set(...c); return m; }, E = m => { m.userData.u.eyeC.value.set(Math.abs(eye.x), eye.y, eye.z, 0); return m; };
  const mk = {
    head: () => E(V(make('skin', P, { map: tex('head'), roughness: .50, head: 1 }), L.skin)), body: () => E(V(make('skin', P, { map: tex('body'), roughness: .56 }), L.skin)),
    eyes: () => E(V(make('eye', P, { map: tex('eyes'), roughness: .07 }), L.eyes)), teeth: () => E(make('teeth', P, { map: tex('teeth'), roughness: .3 })), tongue: () => E(make('teeth', P, { map: tex('tongue'), roughness: .4 })),
    hair: () => V(make('hair', P, { map: tex('hair'), roughness: .52, avg: name === 'adrian' ? .052 : .16, alphaTest: .42, side: T.DoubleSide, alphaToCoverage: true }), L.hair),
    strands: () => V(make('strand', P, { map: tex('strands'), roughness: .55, avg: .23, alphaTest: .34, side: T.DoubleSide, alphaToCoverage: true }), L.hair),
    brows: () => V(make('hair', P, { map: tex('brows'), roughness: .8, avg: .05, dense: .85, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), L.brows.map(v => v * .12)), lashes: () => V(make('hair', P, { map: tex('lashes'), roughness: .8, dense: name === 'adrian' ? .38 : .60, transparent: true, depthWrite: false, side: T.DoubleSide }), [.006, .005, .005]),
    top: () => V(make('dye', P, { map: tex('top'), normalMap: tex('top_n', false), roughness: L.top.rough, gain: L.top.gain, side: T.DoubleSide }), L.top.dye), bottom: () => V(make('dye', P, { map: tex('top'), normalMap: tex('top_n', false), roughness: L.bottom.rough, gain: L.bottom.gain, side: T.DoubleSide }), L.bottom.dye),
    jacket: () => V(make('jacket', P, { roughness: .50, side: T.DoubleSide }), L.jacket), trim: () => make('metal', P, { roughness: .3, metalness: 1 }),
    shoes: () => L.boots ? V(make('boot', P, { roughness: .36, side: T.DoubleSide }), L.boots) : make('cloth', P, { map: tex('shoes'), roughness: L.shoes.rough, normalMap: tex('shoes_n', false) }),
  };
  { const G = P.meshes.eyes.geometry, uv = G.attributes.uv, ix = G.index, keep = []; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); if (uv.getX(a) > .86 && uv.getY(a) > .86) continue; keep.push(a, ix.getX(i + 1), ix.getX(i + 2)); } G.setIndex(keep); }
  tidy(P);
  for (const [n, o] of Object.entries(P.meshes)) { o.geometry.setAttribute('aoV', !/teeth|tongue/.test(n) && o.geometry.attributes.color || new T.BufferAttribute(new Float32Array(o.geometry.attributes.position.count * 4).fill(/teeth|tongue/.test(n) ? .5 : 1), 4)); o.geometry.deleteAttribute('color'); o.material = mk[n](); P.mats.push(o.material); o.frustumCulled = false; o.castShadow = !/brows|lashes|teeth|tongue|eyes/.test(n); o.receiveShadow = n !== 'eyes' && n !== 'teeth' && n !== 'tongue'; if (n === 'brows' || n === 'lashes') o.renderOrder = 3; if (n === 'hair' || n === 'strands') o.renderOrder = 2; }
  await Promise.all(waits); return P;
}
