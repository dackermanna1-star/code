// Grass and crops (GPU-placed around the camera), and wind-reactive trees with a damage model.
import { T, pass, half } from './gl.js';
import { mat } from './light.js';
import { clamp, hash2, rng, TAU, lerp, smooth, mod } from './util.js';
import { groundHeight, coverAt } from './land.js';

export const WIND_GLSL = /* glsl */`
uniform vec4 uVx, uVp; uniform vec2 uWindV; uniform float uGust; // uVx: rm, V, -, - ; uVp: tornado xz, translation xz
vec2 windG(vec3 p){ vec2 w = uWindV*(.75+.5*uGust+.45*sin(p.x*.031+p.z*.043-uTime*1.7)+.25*sin(p.x*.11-p.z*.07-uTime*3.1)); if(uVx.y>1.){ vec2 d = p.xz-uVp.xy; float r = length(d)+.01, u = r/uVx.x; float v = uVx.y*(u<1.? u : pow(u,-.72)); d /= r; w += vec2(d.y,-d.x)*v - d*v*.42*smoothstep(.4,1.1,u); } return w; }
`;
const V = x => ({ value: x });
export const windUniforms = W => ({ uVx: V(new T.Vector4()), uVp: V(new T.Vector4()), uGust: V(0), uWindV: W.uWindV });

// ---------------------------------------------------------------- grass
const NF = 256;
export class Grass {
  constructor(scene, U, W, WG, tex, count) {
    this.scene = scene; this.U = U; this.W = W; this.WG = WG; this.tex = tex; this.map = new Float32Array(NF * NF * 4); const t = this.near = new T.DataTexture(this.map, NF, NF, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.wrapS = t.wrapT = T.RepeatWrapping; W.tNear = V(t); this.cx = NaN; this.uC = V(new T.Vector3()); this.build(count);
  }
  build(count) {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
    const g = new T.InstancedBufferGeometry(), P = [], uv = [], ix = []; for (let q = 0; q < 2; q++) { const a = q * Math.PI / 2 + .4; for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const x = i - .5; P.push(Math.cos(a) * x, j / 2, Math.sin(a) * x); uv.push(i, j / 2); } const b = q * 6; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4, b + 3, b + 5, b + 4); }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const A = new Float32Array(count * 4), r = rng(5), n1 = count * .56 | 0; for (let i = 0; i < count; i++) { A[i * 4] = r(); A[i * 4 + 1] = r(); A[i * 4 + 2] = r(); A[i * 4 + 3] = i < n1 ? 0 : 1; } g.setAttribute('aI', new T.InstancedBufferAttribute(A, 4)); g.instanceCount = count;
    this.mesh = new T.Mesh(g, this.mat ||= this.material()); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.layers.set(1); this.scene.add(this.mesh);
  }
  material() {
    const m = mat(this.U, { map: this.tex.grass, alphaTest: .38, side: T.DoubleSide, roughness: .82, alphaToCoverage: true }, {
      key: 'grass', uniforms: { ...this.WG, tNear: this.W.tNear, uC: this.uC, tTrack: this.W.tTrack, uWorldMap: this.W.uWorldMap, uRed: this.W.uRed, tWet: this.W.tWet, tNoise: this.U.tNoise },
      vpars: `uniform float uTime; ${WIND_GLSL} attribute vec4 aI; uniform highp sampler2D tNear, tTrack, tWet; uniform vec3 uC; uniform vec4 uWorldMap; uniform float uRed; uniform highp sampler3D tNoise; varying vec3 vTint; varying float vH;
vec4 nf(vec2 p){ return texelFetch(tNear, ivec2(mod(floor(p),${NF}.)), 0); } float nh(vec2 p){ vec2 f = fract(p); return mix(mix(nf(p).x,nf(p+vec2(1,0)).x,f.x), mix(nf(p+vec2(0,1)).x,nf(p+vec2(1,1)).x,f.x), f.y); }`,
      ao: 'vAO = mix(.38,1.,uv.y);', vert: [['#include <uv_vertex>', `
 float R = aI.w<.5? 23. : 78.; vec2 wp = uC.xz + (fract(aI.xy - uC.xz/(2.*R)) - .5)*2.*R; vec4 nn = nf(wp); float cov = abs(nn.y), kd = floor(cov)-1., hh = fract(cov); float rr = fract(aI.z*7.31), r2 = fract(aI.z*23.7);
 if(kd==5.){ float s = .762; if(nn.y>0.) wp.x = (floor(wp.x/s)+.5)*s+(rr-.5)*.1; else wp.y = (floor(wp.y/s)+.5)*s+(rr-.5)*.1; }
 float ds = distance(wp,uC.xz); float fr = aI.w<.5? smoothstep(23.,18.,ds) : smoothstep(78.,60.,ds)*smoothstep(12.,20.,ds); vec4 tk = textureLod(tTrack,(wp-uWorldMap.xy)*uWorldMap.z+.5,0.); float hs = hh*(.72+.56*rr)*fr*mix(1.,.08,smoothstep(.15,.6,tk.r));
 float ww = aI.w<.5? (kd==5.? .62 : kd>=3.? .52 : .30+hh*.75) : (kd>=3.? 1.15 : .75+hh*.9); if(cov<1.||hs<.03) ww = 0.; if(kd==3.||kd==4.||kd==6.) hs *= aI.w<.5? 1. : .97;
 #include <uv_vertex>
 float col = mod(kd==6.? 4. : kd, 4.), rowv = kd>=4.? 1. : 0.; float fl = r2>.5? uv.x : 1.-uv.x; vMapUv = vec2((col+.012+fl*.976)/4., (rowv+1.-uv.y*.985-.008)/2.); vH = uv.y;
 float wet = textureLod(tWet,(wp-uWorldMap.xy)*uWorldMap.w+.5,0.).r; float mc = textureLod(tNoise, vec3(wp/71.+.3,.5),0.).w; 
 vTint = kd<.5? vec3(.62,.78,.46) : kd<1.5? vec3(.80,.80,.58) : kd<2.5? vec3(.86,.80,.62) : kd<3.5? vec3(1.10,1.04,.94) : kd<4.5? vec3(.70,.86,.55) : kd<5.5? vec3(.60,.80,.45) : kd<6.5? mix(vec3(.6,.75,.4), vec3(4.6,2.6,.25), smoothstep(.5,.75,uv.y)) : vec3(.8,.74,.62); vTint *= (.72+.56*r2)*(.8+.4*mc)*mix(1.,.72,wet);`],
      ['#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(vec3(position.x*.5,1.,position.z*.5));'],
      ['#include <begin_vertex>', `float ca = cos(aI.z*6.283), sa = sin(aI.z*6.283); vec3 lp = vec3((position.x*ca-position.z*sa)*ww, position.y*hs, (position.x*sa+position.z*ca)*ww); vec3 bp = vec3(wp.x, nh(wp)-.02, wp.y);
 vec2 wd = windG(bp); float sp = length(wd); wd *= min(1.,28./max(sp,1.)); float fx = kd>=3.? .030 : .036; float by = position.y*position.y; vec2 of = wd*fx*hs*by*(1.+.25*sin(uTime*(5.+sp*.2)+aI.z*40.)); float l = length(of)/max(hs,.01); lp.y *= 1./sqrt(1.+l*l*1.6); lp.xz += of; vec3 transformed = bp+lp;`]],
      fpars: 'varying vec3 vTint; varying float vH;', frag: [['#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.80)*vTint;'], ['#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);']] });
    return m;
  }
  update(cam) {
    const x0 = Math.floor(cam.x) - NF / 2, z0 = Math.floor(cam.z) - NF / 2; this.uC.value.copy(cam); const full = this.cx !== this.cx || Math.abs(x0 - this.cx) > 60 || Math.abs(z0 - this.cz) > 60; const put = (x, z) => { const k = (mod(z, NF) * NF + mod(x, NF)) * 4; this.map[k] = groundHeight(x, z); this.map[k + 1] = coverAt(x + .5, z + .5); };
    if (full) { for (let j = 0; j < NF; j++) for (let i = 0; i < NF; i++) put(x0 + i, z0 + j); this.cx = x0; this.cz = z0; this.near.needsUpdate = true; return; }
    let n = 0; while (this.cx !== x0 && n < 6) { const s = Math.sign(x0 - this.cx), c = s > 0 ? this.cx + NF : this.cx - 1; for (let j = 0; j < NF; j++) put(c, this.cz + j); this.cx += s; n++; } while (this.cz !== z0 && n < 9) { const s = Math.sign(z0 - this.cz), c = s > 0 ? this.cz + NF : this.cz - 1; for (let i = 0; i < NF; i++) put(this.cx + i, c); this.cz += s; n++; } if (n) this.near.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- trees
export const TREE = { COTTONWOOD: 0, OAK: 1, CEDAR: 2, DEAD: 3, SHRUB: 4 };
const SPEC = [
  { h: 17, w: 7.4, trunk: .42, start: .20, lev: 3, n: [12, 5, 4], up: .42, cell: 0, card: 1.9, dens: 5, tint: [.70, .82, .50] }, { h: 11, w: 6.0, trunk: .36, start: .18, lev: 3, n: [11, 5, 4], up: .25, cell: 1, card: 1.6, dens: 5, tint: [.66, .72, .46] },
  { h: 7.5, w: 2.5, trunk: .17, start: .03, lev: 2, n: [30, 3], up: .12, cell: 2, card: 1.35, dens: 2, tint: [.72, .85, .70], cone: true }, { h: 10.5, w: 5, trunk: .3, start: .25, lev: 3, n: [6, 4, 3], up: .4, cell: 3, card: 1.7, dens: 1, tint: [.7, .65, .6] }, { h: 2.6, w: 2, trunk: .06, start: .02, lev: 2, n: [12, 4], up: .5, cell: 0, card: 1.0, dens: 4, tint: [.62, .80, .46], bush: true }];
function growTree(k, lod) {
  const S = SPEC[k], r = rng(100 + k * 17), P = [], N = [], uv = [], L = [], ix = []; const v = (x, y, z) => new T.Vector3(x, y, z); const cy = S.h * (S.start + (1 - S.start) * .52);
  const tube = (a, b, r0, r1, sides) => { const d = b.clone().sub(a), l = d.length(); d.normalize(); const u = Math.abs(d.y) > .9 ? v(1, 0, 0) : v(0, 1, 0), s = u.clone().cross(d).normalize(), t = d.clone().cross(s), base = P.length / 3; for (let e = 0; e < 2; e++) for (let i = 0; i <= sides; i++) { const an = i / sides * TAU, c = Math.cos(an), q = Math.sin(an), R = e ? r1 : r0, n = s.clone().multiplyScalar(c).addScaledVector(t, q), p = (e ? b : a).clone().addScaledVector(n, R); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); uv.push(i / sides * Math.max(1, Math.round(r0 * 5)), (e ? l : 0) / 1.6); L.push(0, 0); } for (let i = 0; i < sides; i++) { const p = base + i; ix.push(p, p + 1, p + sides + 1, p + 1, p + sides + 2, p + sides + 1); } };
  const cards = []; const card = (p, sz) => cards.push([p, sz]);
  const branch = (p, d, len, rad, lev) => {
    const seg = lod ? (lev === 0 ? 3 : 1) : lev === 0 ? 6 : 3, sides = lod ? (lev ? 3 : 5) : lev === 0 ? 8 : lev === 1 ? 5 : 3; let q = p.clone(), dir = d.clone(); const pts = [q.clone()]; let rr = rad;
    for (let i = 0; i < seg; i++) { const nd = dir.clone().add(v((r() - .5) * .35, (r() - .3) * .16 * (lev ? 1 : .2), (r() - .5) * .35).multiplyScalar(lev ? 1 : .35)).normalize(), n = q.clone().addScaledVector(nd, len / seg), r1 = rad * lerp(1, lev === 0 ? .22 : .3, (i + 1) / seg); if (!(lod && lev > 1)) tube(q, n, rr, r1, sides); rr = r1; q = n; dir = nd; pts.push(q.clone()); }
    const at = t => { const f = t * seg, i = Math.min(seg - 1, f | 0); return pts[i].clone().lerp(pts[i + 1], f - i); };
    if (lev < S.lev - 1) { const n = S.n[lev]; for (let i = 0; i < n; i++) { const t = lev === 0 ? lerp(S.start, .97, (i + r() * .6) / n) : lerp(.3, 1, (i + r()) / n), a = (i * 2.399 + r() * .9) + lev * 1.7, b = at(t); let out, l; if (lev === 0) { out = S.cone ? S.w * (1.02 - t) * 1.05 : S.w * Math.sin(Math.PI * clamp(.22 + .72 * (t - S.start) / (1 - S.start))) * lerp(.8, 1.1, r()); l = out; } else l = len * lerp(.35, .62, r()); const up = S.cone ? .15 : S.up + .5 * t * (lev === 0 ? 1 : .4); branch(b, v(Math.cos(a), up + (r() - .5) * .3, Math.sin(a)).normalize().lerp(lev ? dir : v(0, 0, 0), lev ? .35 : 0).normalize(), Math.max(.4, l), lev === 0 ? Math.max(.025, rad * lerp(.5, .16, t)) : rad * .5, lev + 1); } }
    if (lev === S.lev - 1 || S.cone && lev === 1) { const n = S.dens; for (let i = 0; i < n; i++) card(at(lerp(S.cone ? .15 : .35, 1, (i + r()) / n)), S.card * lerp(.8, 1.25, r())); }
  };
  branch(v(0, -.3, 0), v(0, 1, 0), S.h * (S.cone ? 1 : .86) + .3, S.trunk, 0); if (S.cone) for (let i = 0; i < 5; i++) card(v(0, S.h * (.86 + i * .035), 0), S.card * (.9 - i * .12));
  const keep = lod ? (S.cone ? .55 : .36) : 1; for (const [p, s0] of cards) { if (r() > keep) continue; const s = s0 * (lod ? (S.cone ? 1.25 : 1.6) : 1); if (S.cone) p.y = Math.max(p.y, s * .55); const n = p.clone().sub(v(0, cy * .82, 0)); n.y *= .8; n.normalize(); const m = lod ? 1 : 2; for (let c = 0; c < m; c++) {
    const ax = v(r() - .5, r() - .5, r() - .5).normalize(), u = ax.clone().cross(n.clone().lerp(ax, .1)).normalize(), w = u.clone().cross(v(r() - .5, r() - .5, r() - .5).normalize()).normalize(), b = P.length / 3, cx = S.cell % 2 / 2, cyy = (S.cell >> 1) / 2; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const q = p.clone().addScaledVector(u, (i - .5) * s).addScaledVector(w, (j - .35) * s); P.push(q.x, q.y, q.z); const nn = q.clone().sub(v(0, cy * .75, 0)).normalize().lerp(n, .5).normalize(); N.push(nn.x, nn.y, nn.z); uv.push(cx + (.01 + i * .98) / 2, cyy + (.99 - j * .98) / 2); L.push(1, clamp(Math.hypot(p.x, (p.y - cy) * .7, p.z) / (S.w * .85))); } ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('aLeaf', new T.Float32BufferAttribute(L, 2)); g.setIndex(ix); return g;
}
const TREE_V = /* glsl */`attribute vec4 iA, iB, iC; attribute vec2 aLeaf; varying vec3 vL; 
vec3 ry(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); } vec3 tilt(vec3 p,float a,float d){ vec3 k = vec3(-sin(d),0.,cos(d)); k = vec3(sin(d),0.,-cos(d)); float c=cos(a),s=sin(a); return p*c+cross(k,p)*s*-1.+k*dot(k,p)*(1.-c); }
vec3 treePos(vec3 p, float H, inout vec3 n){ float y0 = p.y/H; p = ry(p,iB.x); n = ry(n,iB.x); vec2 w = windG(iA.xyz); float sp = length(w); vec2 dir = w/max(sp,.1); float f = min(sp,75.)/75.; float up = cos(min(iB.y,1.5)); 
  float sway = (f*1.35+.012)*(1.+.35*sin(uTime*(1.6+f*3.)+iA.x*.3+iA.z*.2)+.14*sin(uTime*7.3+iA.z))*up; float bnd = y0*y0*H*.26*sway*(1.+aLeaf.x*.12); p.xz += dir*bnd; p.y -= bnd*bnd/(H*1.8); 
  if(aLeaf.x>.5){ float fl = (.03+f*.32)*up; p += vec3(sin(uTime*9.+p.y*3.+p.x*5.),sin(uTime*11.+p.x*4.),cos(uTime*8.3+p.z*5.))*fl*.55; }
  float bh = iC.x*H; if(iC.y>.001 && p.y>bh){ vec3 q = p-vec3(0.,bh,0.); q = tilt(q,iC.y,iB.z); p = q+vec3(0.,bh,0.); } 
  p = tilt(p,iB.y,iB.z); n = tilt(n,iB.y,iB.z); return iA.xyz+p*iA.w; }`;
export class Trees {
  constructor(scene, U, W, WG, tex, r, q) {
    this.scene = scene; this.U = U; this.W = W; this.WG = WG; this.tex = tex; this.secs = new Map(); this.active = []; this.events = []; this.near = []; this.lod = [70 * q.trees + 10, 260 * q.trees + 20]; this.shake = 0; this.uL = V(this.lod[1]); this.uCam = V(new T.Vector3());
    const uni = { ...WG, tBark: V(tex.B), tBarkN: V(tex.BN), tLeaf: V(tex.leaves) }; const mk = (H, tint, dead) => { const o = {
      key: 'tree', uniforms: { ...uni, uH: V(H), uTint: V(new T.Vector3(...tint)) }, vpars: `uniform float uTime, uH; ${WIND_GLSL} ${TREE_V}`, ao: 'vAO = aLeaf.x>.5? mix(.42,1.,aLeaf.y*aLeaf.y) : .7; vL = vec3(aLeaf, iB.w);', 
      vert: [['#include <beginnormal_vertex>', 'vec3 objectNormal = normal; vec3 tpos = treePos(position, uH, objectNormal);'], ['#include <begin_vertex>', 'vec3 transformed = tpos; vHue = iC.z; vId = fract(position.x*3.17+position.z*5.3+position.y*1.9);'], ['#include <uv_vertex>', 'vTUv = uv;']],
      fpars: 'uniform highp sampler2DArray tBark, tBarkN; uniform sampler2D tLeaf; uniform vec3 uTint; varying vec3 vL; varying vec2 vTUv; varying float vHue, vId;',
      frag: [['#include <map_fragment>', 'float lf = step(.5,vL.x); if(lf>.5){ if(vId<vL.z) discard; vec4 c = texture2D(tLeaf,vTUv); diffuseColor = vec4(c.rgb*uTint*(.75+.5*vHue), c.a); } else diffuseColor.rgb = texture(tBark, vec3(vTUv,11.)).rgb*vec3(1.05,1.,.95);'], ['#include <alphatest_fragment>', 'if(lf>.5){ diffuseColor.a = smoothstep(.34-.1,.34+.12,diffuseColor.a); if(diffuseColor.a<.35) discard; } else diffuseColor.a = 1.;'], ['#include <roughnessmap_fragment>', 'float roughnessFactor = lf>.5? .78 : .92;'],
        ['#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n if(lf>.5) normal = normalize(vNormal);'], ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n if(lf>.5){ material.specularColor *= .3; material.specularColorBlended *= .3; material.specularF90 *= .35; }'], ['#include <lights_fragment_end>', '#include <lights_fragment_end>\n if(lf>.5){ float bk = pow(max(dot(-geometryViewDir, normalize((viewMatrix*vec4(uSun,0.)).xyz)),0.),3.); reflectedLight.directDiffuse += diffuseColor.rgb*vec3(1.1,1.25,.5)*sunLights[0].color*cloudShadow(vWP)*(.05+.22*bk)*vAO; }']] };
      const m = mat(U, { color: 0xffffff, side: T.DoubleSide, alphaToCoverage: true }, { ...o, vpars: o.vpars + ' varying vec2 vTUv; varying float vHue, vId;' }); 
      const d = new T.MeshDepthMaterial({ side: T.DoubleSide }); d.onBeforeCompile = s => { Object.assign(s.uniforms, o.uniforms, { uTime: U.uTime }); s.vertexShader = `${o.vpars} varying vec2 vTUv; varying float vId;\n` + s.vertexShader.replace('#include <begin_vertex>', 'vec3 nn = vec3(0.,1.,0.); vec3 transformed = treePos(position,uH,nn); vTUv = uv; vL = vec3(aLeaf,iB.w); vId = fract(position.x*3.17+position.z*5.3+position.y*1.9);'); s.fragmentShader = 'uniform sampler2D tLeaf; varying vec3 vL; varying vec2 vTUv; varying float vId;\n' + s.fragmentShader.replace('#include <map_fragment>', 'if(vL.x>.5 && (vId<vL.z || texture2D(tLeaf,vTUv).a<.4)) discard;'); }; d.customProgramCacheKey = () => 'treedepth'; return [m, d]; };
    this.kinds = SPEC.map((S, k) => { const [m, d] = mk(S.h, S.tint); return [0, 1].map(l => { const cap = l ? 700 : 160; const g = new T.InstancedBufferGeometry(); g.copy(growTree(k, l)); for (const n of ['iA', 'iB', 'iC']) { const a = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); } g.instanceCount = 0; const M = new T.Mesh(g, m); M.customDepthMaterial = d; M.castShadow = l === 0 || q.shadow > 1100; M.receiveShadow = true; M.frustumCulled = false; scene.add(M); return { M, g, cap, n: 0 }; }); });
    this.impostors(r); this.cap = 26000; const g = this.far = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.5, 1, 0, .5, 1, 0], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); g.setIndex([0, 1, 2, 1, 3, 2]); for (const n of ['iA', 'iB', 'iC']) { const a = new T.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); } g.instanceCount = 0;
    const fm = mat(U, { color: 0xffffff, side: T.DoubleSide, alphaToCoverage: true, roughness: .85 }, { key: 'treefar', uniforms: { ...WG, tImp: V(this.imp.texture), uL: this.uL, uCam: this.uCam }, vpars: `uniform float uTime; ${WIND_GLSL} attribute vec4 iA, iB, iC; uniform float uL; uniform vec3 uCam; varying vec2 vTUv; varying float vHue, vDf; varying vec3 vR;`, ao: 'vAO = mix(.5,1.,uv.y);',
      vert: [['#include <beginnormal_vertex>', 'vec3 toC = uCam-iA.xyz; float dC = length(toC.xz); vec3 fz = vec3(toC.x,0.,toC.z)/max(dC,.01), fx = vec3(fz.z,0.,-fz.x); vec3 objectNormal = normalize(fz*.55+fx*(position.x*1.5)+vec3(0.,.35+position.y*.7,0.));'], ['#include <begin_vertex>', `float k = iC.w; vec2 dim = k<.5? vec2(${dim(0)}) : k<1.5? vec2(${dim(1)}) : k<2.5? vec2(${dim(2)}) : k<3.5? vec2(${dim(3)}) : vec2(${dim(4)}); float on = step(uL-6.,dC); vec3 p = fx*position.x*dim.x + vec3(0.,position.y*dim.y,0.); vec2 w = windG(iA.xyz); p.xz += w*.010*position.y*position.y*dim.y*(1.+.3*sin(uTime*2.+iA.x)); if(iC.y>.01) p.y = min(p.y, iC.x*dim.y+(p.y-iC.x*dim.y)*max(0.,cos(iC.y))*.6); float cs = cos(iB.y), sn = sin(iB.y); p = vec3(cos(iB.z)*sn*p.y,p.y*cs,sin(iB.z)*sn*p.y)+vec3(p.x,0.,p.z)*mix(1.,.6,sn); vec3 transformed = iA.xyz+p*iA.w*on; vTUv = vec2((k+uv.x)/5.,uv.y); vHue = iC.z; vDf = iB.w;`]],
      fpars: 'uniform sampler2D tImp; varying vec2 vTUv; varying float vHue, vDf;', frag: [['#include <map_fragment>', 'vec4 c = texture2D(tImp,vTUv); float df = fract(sin(dot(floor(vTUv*vec2(320.,64.)),vec2(12.9,78.2)))*43758.5); if(vDf>.05 && df<vDf*.85) discard; diffuseColor = vec4(c.rgb*(.72+.5*vHue), smoothstep(.25,.6,c.a)); if(c.a<.35) discard;'], ['#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'], ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor *= .3; material.specularColorBlended *= .3; material.specularF90 *= .35;']] });
    this.fm = new T.Mesh(g, fm); this.fm.frustumCulled = false; scene.add(this.fm); this.nFar = 0; this.free = []; this.t = 0;
  }
  impostors(r) { // photograph each species once, side-on, unlit
    const S = 256, rt = this.imp = new T.WebGLRenderTarget(S * 5, S, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, samples: 4, colorSpace: T.NoColorSpace, type: T.HalfFloatType }); const sc = new T.Scene();
    r.setRenderTarget(rt); r.setClearColor(0x2a3018, 0); r.clear(); SPEC.forEach((s, k) => { const g = growTree(k, 0), m = new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: { tLeaf: V(this.tex.leaves), tBark: V(this.tex.B), uT: V(new T.Vector3(...s.tint)) }, vertexShader: 'in vec2 aLeaf; out vec2 vU,vL; out vec3 vN; void main(){ vU=uv; vL=aLeaf; vN=normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'precision highp sampler2DArray; in vec2 vU,vL; in vec3 vN; out vec4 o; uniform sampler2D tLeaf; uniform sampler2DArray tBark; uniform vec3 uT; void main(){ if(vL.x>.5){ vec4 c = texture(tLeaf,vU); if(c.a<.4) discard; o = vec4(c.rgb*uT*mix(.42,1.,vL.y*vL.y)*(.85+.3*vN.y),1.); } else o = vec4(texture(tBark,vec3(vU,11.)).rgb*.8,1.); }' }); const [w, h] = dim(k).split(',').map(Number); const c = new T.OrthographicCamera(-w / 2, w / 2, h, 0, -40, 40), M = new T.Mesh(g, m); sc.add(M); rt.viewport.set(k * S, 0, S, S); rt.scissor.set(k * S, 0, S, S); rt.scissorTest = true; r.setRenderTarget(rt); r.render(sc, c); sc.remove(M); g.dispose(); m.dispose(); });
    rt.scissorTest = false; r.setRenderTarget(null);
  }
  /** list: [{x,z,k,s}] */
  addSection(key, list) {
    const a = []; for (const t of list) { const i = this.free.length ? this.free.pop() : this.nFar < this.cap ? this.nFar++ : -1; if (i < 0) break; const h = hash2(t.x * 10, t.z * 10, 3), y = groundHeight(t.x, t.z); const o = { x: t.x, y, z: t.z, k: t.k, s: t.s * (.78 + .44 * h), rot: h * 40, lean: 0, dir: 0, defol: t.k === 3 ? .3 : 0, bh: 1, ba: 0, hue: hash2(t.z * 10, t.x * 10, 4), i, st: 0, res: (t.k === 2 ? 58 : t.k === 4 ? 70 : t.k === 3 ? 38 : 46) * (.82 + .36 * hash2(t.x * 7, t.z * 7, 6)), v: 0, key }; const d = this.dmg?.get(id(o)); if (d) Object.assign(o, d); a.push(o); this.write(o); }
    const cells = new Map(); for (const o of a) { const c = Math.floor(o.x / 100) + ',' + Math.floor(o.z / 100); (cells.get(c) || cells.set(c, []).get(c)).push(o); } this.secs.set(key, { a, cells }); this.far.instanceCount = this.nFar; this.flush = true;
  }
  removeSection(key) { const s = this.secs.get(key); if (!s) return; for (const o of s.a) { const A = this.far.attributes.iA; A.array[o.i * 4 + 3] = 0; this.free.push(o.i); } this.secs.delete(key); this.flush = true; }
  write(o, dst = this.far, i = o.i) { const A = dst.attributes.iA.array, B = dst.attributes.iB.array, C = dst.attributes.iC.array, j = i * 4; A[j] = o.x; A[j + 1] = o.y; A[j + 2] = o.z; A[j + 3] = o.s; B[j] = o.rot; B[j + 1] = o.lean; B[j + 2] = o.dir; B[j + 3] = o.defol; C[j] = o.bh; C[j + 1] = o.ba; C[j + 2] = o.hue; C[j + 3] = o.k; }
  around(x, z, R, fn) { const a = Math.floor((x - R) / 100), b = Math.floor((x + R) / 100), c = Math.floor((z - R) / 100), d = Math.floor((z + R) / 100); for (const s of this.secs.values()) for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const l = s.cells.get(i + ',' + j); if (l) for (const o of l) fn(o); } }
  /** wind loads on every tree near the vortex: leaves strip, then trunks snap or roots let go, then lofting */
  damage(dt, storm) {
    const X = storm.tor; if (X.phase === 'none' || X.V < 25) return; const R = Math.min(1500, X.rm * 5 + 80), w = {}; this.dmg ||= new Map();
    this.around(X.gx, X.gz, R, o => {
      const d = Math.hypot(o.x - X.gx, o.z - X.gz); if (d > R || o.st === 4) return; storm.windAt(o.x, o.y + 6, o.z, w); const s = Math.hypot(w.x, w.z); const q = s / o.res; if (q > .68) { const nd = Math.min(1, o.defol + (q - .62) * .55 * dt); if (nd > o.defol) { o.defol = nd; this.mark(o); } }
      if (o.st === 0 && q > 1) { o.st = hash2(o.x, o.z, 8) < (o.k === 2 ? .7 : .45) ? 1 : 2; o.dir = Math.atan2(w.z, w.x); o.bh = .14 + .4 * hash2(o.z, o.x, 9); o.v = .25; this.active.push(o); this.events.push({ x: o.x, y: o.y, z: o.z, s: o.s }); }
      if ((o.st === 1 || o.st === 2 || o.st === 3) && s > 70 && o.k !== 4 && hash2(o.x * 3, o.z * 3, 10) < .45 && !o.fly) { o.fly = true; if (!this.active.includes(o)) this.active.push(o); if (o.st === 2) o.ba = Math.min(o.ba, .4); o.vx = w.x * .15; o.vy = 5; o.vz = w.z * .15; o.st = 4; o.va = (hash2(o.x, o.z, 12) - .5) * 5; } });
  }
  mark(o) { this.dmg.set(id0(o), { lean: o.lean, dir: o.dir, defol: o.defol, bh: o.bh, ba: o.ba, st: o.st, x: o.x, y: o.y, z: o.z }); if (o.ox === undefined) { } this.write(o); this.flush = true; }
  simulate(dt, storm) {
    const w = {}; for (let i = this.active.length - 1; i >= 0; i--) {
      const o = this.active[i]; if (o.id === undefined) o.id = id(o); if (o.st === 4) { storm.windAt(o.x, o.y + 1, o.z, w); const rx = w.x - o.vx, ry = w.y - o.vy, rz = w.z - o.vz, s = Math.hypot(rx, ry, rz), k = .010 * s; o.vx += rx * k * dt; o.vy += (ry * k - 9.8) * dt; o.vz += rz * k * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.lean += o.va * dt; o.rot += o.va * .7 * dt; const g = groundHeight(o.x, o.z); if (o.y < g + .2) { o.y = g + .2; if (s < 40 || Math.hypot(o.vx, o.vz) < 3) { o.st = 3; o.lean = 1.5; o.va = 0; this.active.splice(i, 1); } else { o.vy = Math.abs(o.vy) * .3 + 1; o.vx *= .75; o.vz *= .75; } } o.defol = Math.min(1, o.defol + dt * .5); }
      else if (o.st === 1) { o.v += (1.1 + 2.6 * Math.sin(o.lean)) * dt; o.lean += o.v * dt; if (o.lean > 1.46) { o.lean = 1.46; o.st = 3; this.active.splice(i, 1); this.events.push({ x: o.x, y: o.y, z: o.z, s: o.s, thud: true }); } } else if (o.st === 2) { o.v += (1.8 + 3 * Math.sin(o.ba)) * dt; o.ba += o.v * dt; const mx = 1.7 + .5 * o.hue; if (o.ba > mx) { o.ba = mx; o.st = 3; this.active.splice(i, 1); } } else this.active.splice(i, 1);
      this.dmg.set(o.id, { lean: o.lean, dir: o.dir, defol: o.defol, bh: o.bh, ba: o.ba, st: o.st === 4 ? 3 : o.st, x: o.x, y: o.y, z: o.z }); this.write(o); this.flush = true; }
  }
  update(dt, cam) {
    this.t -= dt; this.uCam.value.copy(cam); if (this.t < 0 || this.active.length) { this.t = .22; for (const k of this.kinds) for (const l of k) l.n = 0; const [a, b] = this.lod; this.around(cam.x, cam.z, b + 5, o => { const d = Math.hypot(o.x - cam.x, o.z - cam.z); if (d > b) return; const L = this.kinds[o.k][d < a ? 0 : 1]; if (L.n < L.cap) this.write(o, L.g, L.n++); }); for (const k of this.kinds) for (const l of k) { l.g.instanceCount = l.n; l.M.visible = l.n > 0; if (l.n) for (const n of ['iA', 'iB', 'iC']) { const at = l.g.attributes[n]; at.clearUpdateRanges(); at.addUpdateRange(0, l.n * 4); at.needsUpdate = true; } } }
    if (this.flush) { this.flush = false; for (const n of ['iA', 'iB', 'iC']) { const at = this.far.attributes[n]; at.clearUpdateRanges(); at.addUpdateRange(0, this.nFar * 4); at.needsUpdate = true; } this.far.instanceCount = this.nFar; }
  }
}
const id = o => o.id ??= Math.round(o.x * 10) + '_' + Math.round(o.z * 10), id0 = id;
function dim(k) { const S = SPEC[k]; return `${(S.w * 2.35).toFixed(2)},${(S.h * 1.14).toFixed(2)}`; }
export const treeHeight = k => SPEC[k].h, treeTrunk = k => SPEC[k].trunk;
