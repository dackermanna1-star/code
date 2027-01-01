// Snow surface: a 2 cm heightfield drawn with nested grids that follow the walker, plus persistent boot prints.
import * as THREE from '../vendor/three.module.min.js';
import { COMMON, LIT } from './glsl.js';
import { U } from './materials.js';

const FS_TRI = `in vec3 position; out vec2 vU; void main(){ vU = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }`;
export function pass(renderer, target, frag, uniforms, defines) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float;' + FS_TRI, fragmentShader: 'precision highp float; precision highp int;\n' + frag, uniforms, defines: defines || {}, depthTest: false, depthWrite: false });
  const q = new THREE.Mesh(g, m); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q); const c = new THREE.Camera(); const old = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.render(s, c); renderer.setRenderTarget(old); return { mesh: q, scene: s, cam: c, mat: m, geo: g };
}

const GCOMMON = /* glsl */`
uniform sampler2D uRelief, uGN, uSplat, uGSky, uGLamp, uStamp; uniform vec4 uMap; uniform sampler2DArray uAlb, uNor;
vec2 muv(vec2 xz){ return vec2((xz.x-uMap.x)/(uMap.y-uMap.x), (-xz.y-uMap.z)/(uMap.w-uMap.z)); }
`;

export function makeGround(renderer, META, tex, arr) {
  const H = META.height, GW = 3200, GH = 2600; const lo = new Float32Array(H.w * H.h); const raw = arr(H.data); for (let i = 0; i < lo.length; i++) lo[i] = H.lo + raw[i] / 65535 * (H.hi - H.lo);
  const loT = new THREE.DataTexture(lo, H.w, H.h, THREE.RedFormat, THREE.FloatType); loT.needsUpdate = true;
  const rt = new THREE.WebGLRenderTarget(GW, GH, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  let p = pass(renderer, rt, `uniform sampler2D uLo, uRes8; uniform vec2 uS; uniform float uRS; in vec2 vU; out vec4 o;
  float L(ivec2 i){ return texelFetch(uLo, clamp(i, ivec2(0), ivec2(uS)-1), 0).r; }
  void main(){ vec2 q = vU*uS-.5; ivec2 i = ivec2(floor(q)); vec2 f = fract(q); float h = mix(mix(L(i),L(i+ivec2(1,0)),f.x), mix(L(i+ivec2(0,1)),L(i+ivec2(1,1)),f.x), f.y); o = vec4(h+(texture(uRes8, vec2(vU.x,1.-vU.y)).r-.5)*uRS, 0., 0., 1.); }`, { uLo: { value: loT }, uRes8: { value: tex.relief }, uS: { value: new THREE.Vector2(H.w, H.h) }, uRS: { value: H.rs } });
  p.mat.dispose(); p.geo.dispose();
  const rn = new THREE.WebGLRenderTarget(GW, GH, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); rn.texture.anisotropy = 8;
  p = pass(renderer, rn, `uniform sampler2D uH; in vec2 vU; out vec4 o; void main(){ vec2 t = 1./vec2(textureSize(uH,0)); float l = texture(uH,vU-vec2(t.x,0)).r, r = texture(uH,vU+vec2(t.x,0)).r, d = texture(uH,vU-vec2(0,t.y)).r, u = texture(uH,vU+vec2(0,t.y)).r, c = texture(uH,vU).r; vec3 n = normalize(vec3(l-r, d-u, .04)); float cav = (c-textureLod(uH,vU,3.).r)*9.+(c-textureLod(uH,vU,5.).r)*2.2; o = vec4(n.xy*.5+.5, clamp(cav+.5,0.,1.), 1.); }`, { uH: { value: rt.texture } });
  p.mat.dispose(); p.geo.dispose(); tex.relief.dispose(); loT.dispose();
  const st = new THREE.WebGLRenderTarget(GW, GH, { depthBuffer: false, format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); renderer.setRenderTarget(st); renderer.setClearColor(0, 1); renderer.clear(); renderer.setRenderTarget(null);
  U.uRelief.value = rt.texture; U.uGN.value = rn.texture; U.uStamp.value = st.texture; const uMap = { value: new THREE.Vector4(...META.map) };

  const fs = (outer) => 'layout(location=0) out highp vec4 o;\n' + COMMON + LIT + GCOMMON + /* glsl */`
uniform sampler2D uOut; in vec3 vP; in float vD;
vec3 alb(float l, vec2 uv){ vec3 a = texture(uAlb, vec3(uv,l)).rgb; return a*a; }
void main(){
  vec3 v = uEye-vP; float d = length(v); v /= d; vec2 xz = vP.xz; vec2 uv = muv(xz), iu = vec2(uv.x, 1.-uv.y);
  // surface coordinates: on a steep bank the pattern runs down the face instead of being smeared along it
  vec2 tc = xz; float slope = 0.;
#ifndef OUTER
  vec2 gd = textureLod(uGN, uv, 3.4).rg*2.-1.; float rel = textureLod(uRelief, uv, 0.).r-textureLod(uRelief, uv, 5.3).r; tc = xz-vec2(gd.x,-gd.y)*rel*1.7; slope = smoothstep(.30,.62, length(texture(uGN, uv).rg*2.-1.));
#endif
  vec4 n0 = texture(uNoise, xz*.043), n1 = texture(uNoise, tc*.31), n2 = texture(uNoise, tc*1.9), n3 = texture(uNoise, tc*7.3); float near = smoothstep(6.,1.5,d);
#ifdef OUTER
  vec3 ng = normalize(cross(dFdx(vP), dFdy(vP))); if(ng.y < 0.) ng = -ng; ng = normalize(mix(vec3(0,1,0), ng, .5)); vec3 sp4 = texture(uOut, vec2(xz.x/${META.outer.R * 2}.+.5, xz.y/${META.outer.R * 2}.+.5)).rgb; float cav = .5, ice = .1*sp4.g;
  // carry the baked light of the yard's edge outwards, then let it fade into the open-street value
  vec2 cq = clamp(xz, vec2(uMap.x,-uMap.w)+.35, vec2(uMap.y,-uMap.z)-.35); float away = length(xz-cq); vec2 eu = muv(cq); eu.y = 1.-eu.y; float eb = 1.-exp(-away/7.); ng = normalize(mix(vec3(0.,1.,0.), ng, smoothstep(0.,1.2,away-.36))); vec3 eg = textureLod(uGSky, eu, 2.).rgb, el = textureLod(uGLamp, eu, 2.).rgb; ice = mix(eg.g, ice, eb); float sk = mix(sq(eg.b)*1.25, .66, eb); vec3 lk = vec3(0);
  for(int i=0;i<NL;i++){ vec3 l = uLP[i].xyz-vP; float d2 = dot(l,l); lk += uLC[i]*uLP[i].w/d2*max(l.y*inversesqrt(d2),0.); } lk = mix(el*el*el*3., lk*.8+vec3(1.,.5,.16)*.035, 1.-exp(-away/3.)); vec4 bk = vec4(sk, lk);
  float st = 0.; vec2 sg = vec2(0);
#else
  vec4 g = texture(uGN, uv); vec2 m0 = (g.rg*2.-1.)*1.; vec3 sp4 = texture(uSplat, iu+((n2.rg-.5)*.075+(n3.rg-.5)*.040)*vec2(1./64.,1./52.)).rgb; vec3 gs = texture(uGSky, iu).rgb; float cav = g.b, ice = gs.g; vec3 ll = texture(uGLamp, iu).rgb; vec4 bk = vec4(sq(gs.b)*1.25, ll*ll*ll*3.);
  float st = 0.; vec2 sg = vec2(0);
  if(d < 16.){ vec2 t = 1./vec2(3200.,2600.); st = texture(uStamp, uv).r; sg = vec2(texture(uStamp,uv+vec2(t.x,0)).r-texture(uStamp,uv-vec2(t.x,0)).r, texture(uStamp,uv+vec2(0,t.y)).r-texture(uStamp,uv-vec2(0,t.y)).r)*smoothstep(16.,9.,d); }
#endif
  float pk = sp4.r, dirt = sp4.g, bare = sp4.b;
#ifndef OUTER
  float soft = 1.-.72*pk; m0 += sg*(.9*soft+.18)*1.0; cav -= st*.12*soft; vec3 ng = vec3(m0.x, 0., -m0.y); ng.y = sqrt(max(1.-dot(m0,m0), .06)); ng = normalize(ng);
#endif
  // --- what the surface is made of
  vec2 rt1 = mat2(.83,.56,-.56,.83)*tc;
  vec3 sA = alb(15., tc/1.5), sB = alb(15., rt1/4.1); vec2 smA = texture(uNor, vec3(tc/1.5,15.)).rg*2.-1., smB = texture(uNor, vec3(rt1/.47,15.)).rg*2.-1.;
  vec3 pow_ = vec3(.79,.825,.868)*(.55+.45*(sA.g+sB.g)*.62)*(.93+.12*n0.g);
  vec3 a = pow_; vec2 dn = smA*.34+smB*.20*smoothstep(9.,2.,d)+(n2.rg-.5)*.16+(n3.rg-.5)*.30*near; float rough = .76, f0 = .022, wrap = .30;
  float kp = smoothstep(.12,.62, pk+(n1.g-.5)*.35);
  if(kp > .004){ vec2 q = tc/1.6, q2 = rt1/4.; vec3 c1 = alb(16., q); vec4 nn = texture(uNor, vec3(q,16.)); vec3 c2 = alb(17., q2); vec2 nm = texture(uNor, vec3(q2,17.)).rg*2.-1.;
    vec3 pc = mix(vec3(.60,.635,.67)*(.5+.9*c1.g), c2*vec3(1.02,1.02,1.03)*.95+.06, .42+.2*n0.r);
    a = mix(a, pc, kp); dn = mix(dn, (nn.rg*2.-1.)*.62+nm*.40, kp); rough = mix(rough, .62, kp); wrap *= 1.-.6*kp; f0 = mix(f0,.03,kp); }
  // brown-grey slush: sand, salt and exhaust
  float kd = clamp(dirt*1.5+(n1.r-.5)*.5*smoothstep(.05,.3,dirt)+(n2.g-.5)*.35*smoothstep(.05,.3,dirt)+(.5-cav)*.55*smoothstep(.15,.4,dirt), 0., 1.)*(1.-.55*slope);
  if(kd > .01){ vec2 q = tc/2.2; vec3 c = alb(19., q); vec2 nm = texture(uNor, vec3(q,19.)).rg*2.-1.; vec3 sl = mix(vec3(.43,.415,.395), vec3(.235,.215,.195), smoothstep(.25,1.,kd))*(.45+1.9*c.g); a = mix(a, a*vec3(.84,.81,.77), smoothstep(0.,.35,kd)); a = mix(a, sl, smoothstep(.28,.92,kd)*.86); dn = mix(dn, nm*.9, smoothstep(.2,.8,kd)); rough = mix(rough, .48, smoothstep(.3,.9,kd)); wrap *= 1.-kd; }
  float kb = smoothstep(.34,.80, bare*(1.-.8*slope)+(n2.r-.5)*.42+(n1.b-.5)*.25+(.5-cav)*.25); float wet = 0.;
  if(kb > .01){ vec2 q = tc/3.; vec3 c = alb(18., q); vec2 nm = texture(uNor, vec3(q,18.)).rg*2.-1.; wet = smoothstep(.45,.62,n1.b)*.8; a = mix(a, c*mix(1.05,.55,wet)+.012, kb); dn = mix(dn, nm*mix(.9,.35,wet), kb); rough = mix(rough, mix(.72,.20,wet), kb); wrap *= 1.-kb; f0 = mix(f0,.04,kb); }
  // trodden ice: smooth, grey, catches every lamp
  float ki = smoothstep(.30,.60, ice+(n1.a-.5)*.30+(n2.b-.5)*.14+(.5-cav)*.15);
  if(ki > .01){ vec3 ic = mix(vec3(.215,.235,.25), vec3(.40,.43,.455), n2.r*.6+n0.b*.5); ic = mix(ic, a, .30); a = mix(a, ic, ki*.88); dn = mix(dn, dn*.18+(n1.rg-.5)*.07, ki); rough = mix(rough, .20+.20*n2.a, ki); f0 = mix(f0, .035, ki); wrap *= 1.-ki; }
  a *= mix(1., .62+.76*cav, .34)*(1.+.16*(n3.b-.5)*near); a *= 1.-.12*st; bk *= 1.-(.46*(1.-.8*pk)+.06)*st*smoothstep(.15,.85,st+.25*(n2.g-.5)); 
  a = mix(a, a*vec3(1.03,1.0,.955), .35*n0.a*(1.-kp));   // old snow yellows a little
#ifdef OUTER
  dn *= .5;
#endif
  ng = normalize(mix(ng, vec3(0.,1.,0.), .72*max(ki, wet*kb)));
  vec3 n = normalize(vec3(ng.x+dn.x*ng.y, ng.y, ng.z-dn.y*ng.y)); rough = clamp(rough+.25*clamp(length(fwidth(n))*1.5,0.,1.)*(1.-ki*.5), .08, 1.);
  Surf S = Surf(a, n, ng, rough, f0, wrap); vec3 sp; vec3 c = shade(S, vP, v, bk, sp);
  // crystals: a few facets per handful of snow line up with a lamp
  float gk = (1.-kd)*(1.-ki)*(1.-kb)*(1.-.5*kp)*smoothstep(13.,3.,d);
  if(gk > .02 && uLampK > .01){ vec2 cell = floor(xz*210.); float h = hash(cell); if(h > .965){ vec3 fn = normalize(vec3(hash(cell+3.1)-.5, .55, hash(cell+7.7)-.5)); vec2 f = fract(xz*210.)-.5; float dt = smoothstep(.5,.15,length(f)); float s = 0.; vec3 e = vec3(0);
    for(int i=0;i<NL;i++){ vec3 l = uLP[i].xyz-vP; float d2 = dot(l,l); l *= inversesqrt(d2); float q = pow(max(dot(fn,normalize(l+v)),0.), 240.); e += uLC[i]*uLP[i].w/d2*q; } c += e*uLampK*dt*gk*9.*clamp(lum(bk.yzw)*3.,0.,1.); } }
  o = vec4(fogged(c+sp, d), 1.);
}`;
  const vs = `precision highp float; precision highp int; uniform mat4 projectionMatrix, viewMatrix; uniform vec3 uEye; uniform sampler2D uRelief, uStamp; uniform vec4 uMap; uniform vec3 uLev; uniform vec2 uCen; in vec2 position; out vec3 vP; out float vD;
  void main(){ float s = uLev.x; vec2 q = position*s+uCen; vec2 r = abs(q-uEye.xz)/(uLev.y*s); float m = smoothstep(.80,.96, max(r.x,r.y))*uLev.z; vec2 g = position; vec2 od = mod(g, 2.); q -= od*s*m; vec2 q0 = q; q = clamp(q, vec2(uMap.x, -uMap.w)+.011, vec2(uMap.y, -uMap.z)-.011);
  vec2 uv = vec2((q.x-uMap.x)/(uMap.y-uMap.x), (-q.y-uMap.z)/(uMap.w-uMap.z)); float l = log2(s/.02)-.3; float h = textureLod(uRelief, uv, max(mix(l, l+1., m), 0.)).r; if(s < .07) h -= textureLod(uStamp, uv, 0.).r*.055*smoothstep(.12,.3,h); h -= .6*step(.02, length(q0-q)); vP = vec3(q.x, h, q.y); vD = 0.; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`;
  const group = new THREE.Group(); const N = 76, levels = 6; const rings = [];
  const grid = (hole) => { const v = [], ix = []; const k = 2 * N + 1; for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) v.push(i, j); const h = N / 2 - 2; for (let j = 0; j < 2 * N; j++) for (let i = 0; i < 2 * N; i++) { const a = i - N, b = j - N; if (hole && a >= -h && a < h && b >= -h && b < h) continue; const q = j * k + i; if ((i + j) & 1) ix.push(q, q + k, q + 1, q + 1, q + k, q + k + 1); else ix.push(q, q + k + 1, q + 1, q, q + k, q + k + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(v), 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(ix), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60); return g; };
  const g0 = grid(false), g1 = grid(true); const base = .045;
  for (let l = 0; l < levels; l++) { const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs(false), uniforms: { ...U, uMap, uLev: { value: new THREE.Vector3(base * 2 ** l, N, l < levels - 1 ? 1 : 0) }, uCen: { value: new THREE.Vector2() } } }); const e = new THREE.Mesh(l ? g1 : g0, m); e.frustumCulled = false; e.renderOrder = 2; group.add(e); rings.push(e); }
  // beyond the fence line
  const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.BufferAttribute(arr(META.outer.pos), 3)); og.setIndex(new THREE.BufferAttribute(arr(META.outer.idx), 1)); og.computeBoundingSphere();
  const om = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, defines: { OUTER: 1 }, vertexShader: 'precision highp float; uniform mat4 projectionMatrix, viewMatrix; in vec3 position; out vec3 vP; out float vD; void main(){ vP = position; vD = 0.; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: fs(true), uniforms: { ...U, uMap } }); const outer = new THREE.Mesh(og, om); outer.renderOrder = 3; group.add(outer);

  // ---- boot prints
  const sg = new THREE.PlaneGeometry(1, 1); const sm = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() }, uMap }, vertexShader: `precision highp float; in vec3 position; uniform vec4 uA, uB, uMap; out vec2 vQ; void main(){ vQ = position.xy*vec2(.22,.42); float c = uA.z, s = uA.w; vec2 w = uA.xy+vec2(vQ.x*c-vQ.y*s, vQ.x*s+vQ.y*c); gl_Position = vec4((w.x-uMap.x)/(uMap.y-uMap.x)*2.-1., (w.y-uMap.z)/(uMap.w-uMap.z)*2.-1., 0., 1.); }`, fragmentShader: `precision highp float; in vec2 vQ; uniform vec4 uB; out vec4 o; void main(){ vec2 p = vQ; p.x *= uB.x; float y = p.y; p.x += .010*sin(y*9.); float w = mix(.041,.056, smoothstep(-.07,.09,y))*sqrt(smoothstep(-.170,-.105,y)*smoothstep(.165,.110,y)); float e = smoothstep(.014,-.012, abs(p.x)-w); float arch = 1.-.22*smoothstep(.04,0.,abs(y+.03)); float tr = 1.; o = vec4(e*arch*tr*uB.y); }` });
  const sMesh = new THREE.Mesh(sg, sm); sMesh.frustumCulled = false; const sScene = new THREE.Scene(); sScene.add(sMesh); const sCam = new THREE.Camera();
  const stamp = (x, z, yaw, side, depth) => { sm.uniforms.uA.value.set(x, -z, Math.cos(yaw), Math.sin(yaw)); sm.uniforms.uB.value.set(side, depth, 0, 0); const o = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(st); renderer.render(sScene, sCam); renderer.setRenderTarget(o); renderer.autoClear = ac; };

  const [x0, x1, y0, y1] = META.map; const surf = arr(META.surf.data);
  const height = (x, z) => { const u = (x - x0) / (x1 - x0) * H.w - .5, v = (-z - y0) / (y1 - y0) * H.h - .5; const i = Math.max(0, Math.min(H.w - 2, Math.floor(u))), j = Math.max(0, Math.min(H.h - 2, Math.floor(v))), f = Math.min(1, Math.max(0, u - i)), g = Math.min(1, Math.max(0, v - j)); const a = lo[j * H.w + i], b = lo[j * H.w + i + 1], c = lo[(j + 1) * H.w + i], d = lo[(j + 1) * H.w + i + 1]; return (a * (1 - f) + b * f) * (1 - g) + (c * (1 - f) + d * f) * g; };
  const kind = (x, z) => { const i = Math.floor((x - x0) / (x1 - x0) * META.surf.w), j = Math.floor((-z - y0) / (y1 - y0) * META.surf.h); return i < 0 || j < 0 || i >= META.surf.w || j >= META.surf.h ? 1 : surf[j * META.surf.w + i]; };
  const update = (x, z) => { for (let l = 0; l < levels; l++) { const s = base * 2 ** (l + 1); rings[l].material.uniforms.uCen.value.set(Math.round(x / s) * s, Math.round(z / s) * s); } };
  return { group, height, kind, update, stamp, rings, outer };
}
