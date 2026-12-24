// Lighting model: baked radiance (lightmaps + probe volumes, one layer per electrical circuit), normalised box-projected
// reflections, planar reflection on damp asphalt, plus a few real-time spots (car headlights, flashlight).
import * as T from '../vendor/three.module.js';
export const GROUPS = ['S', 'C', 'F', 'I', 'B', 'R', 'Y'], GAIN = { S: 1.12, C: 1.45, F: 1.45, I: 1, B: 1, R: 1, Y: 1 };
export const U = {   // uniforms shared by reference across every material
  uTime: { value: 0 }, uGrp: { value: new Float32Array(7).fill(1) }, uWind: { value: 1 },
  uVEa: { value: null }, uVEb: { value: null }, uVIa: { value: null }, uVIb: { value: null },
  uVElo: { value: new T.Vector3() }, uVEhi: { value: new T.Vector3() }, uVIlo: { value: new T.Vector3() }, uVIhi: { value: new T.Vector3() },
  uSpP: { value: [0, 1, 2].map(() => new T.Vector3()) }, uSpD: { value: [0, 1, 2].map(() => new T.Vector3(1, 0, 0)) }, uSpC: { value: [0, 1, 2].map(() => new T.Vector3()) },
  uShM: { value: new T.Matrix4() }, uShT: { value: null }, uShOn: { value: 0 },
  uGrunge: { value: null }, uFog: { value: new T.Vector4(.0105, .0092, .0080, .0052) }, uWet: { value: .55 }, uRain: { value: 0 },
  uMirror: { value: null }, uMirK: { value: 0 }, uRes: { value: new T.Vector2(1, 1) }, uClip: { value: -99 }, uLod: { value: 0 },
};
const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform mat4 viewMatrix; uniform vec3 cameraPosition;
`;
export const VERT = /* glsl */`
precision highp float; precision highp int;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uTime, uWind; uniform vec3 cameraPosition;
in vec3 position; in vec3 normal; in vec2 uv;
#if defined(LM) || defined(SWAY) || defined(CARD)
in vec2 uv1;
#endif
#ifdef INST
in mat4 instanceMatrix;
#ifdef TINT
in vec3 iTint;
#endif
#endif
out vec3 vW, vN; out vec2 vU; 
#ifdef LM
out vec2 vL;
#endif
#ifdef TINT
out vec3 vT;
#endif
out float vZ;
void main(){
  mat4 M = modelMatrix;
#ifdef INST
  M = modelMatrix*instanceMatrix;
#endif
  vec4 w = M*vec4(position, 1.); vec3 n = mat3(M)*normal;
#ifdef SWAY
  { float a = uv1.x, p = uv1.y*6.283; vec2 q = vec2(sin(uTime*1.3+p+w.x*.35), cos(uTime*1.1+p*1.7+w.z*.31))+.45*vec2(sin(uTime*3.7+p*3.), cos(uTime*4.3+p*2.)); w.xz += q*a*uWind; w.y -= dot(q, q)*a*.12*uWind; }
#endif
#ifdef PLANT
  { float h = clamp((w.y-M[3].y)*.12, 0., 1.); float p = M[3].x*1.7+M[3].z; vec2 q = vec2(sin(uTime*.9+p), cos(uTime*.75+p*1.3))+.3*vec2(sin(uTime*2.9+w.x*2.), cos(uTime*3.3+w.z*2.)); w.xz += q*(h*h*.16+.006*step(.06, w.y-M[3].y))*uWind; }
#endif
  vW = w.xyz; vN = n; vU = uv;
#ifdef LM
  vL = uv1;
#endif
#ifdef TINT
  vT = iTint;
#endif
  vec4 v = viewMatrix*w; vZ = -v.z; gl_Position = projectionMatrix*v;
}`;
const LIGHT = /* glsl */`
uniform sampler3D uVEa, uVEb, uVIa, uVIb; uniform vec3 uVElo, uVEhi, uVIlo, uVIhi;
uniform samplerCube uEnv; uniform vec3 uEnP, uEnL, uEnH; uniform float uEnBox;
uniform vec3 uSpP[3], uSpD[3], uSpC[3]; uniform mat4 uShM; uniform sampler2DShadow uShT; uniform float uShOn, uTime; uniform vec4 uFog; uniform float uGrp[7];
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
void volume(vec3 p, out vec3 L0, out vec3 d){
  vec3 q = (p-uVIlo)/(uVIhi-uVIlo);
  if (p.x>-8.98 && p.x<9.95 && p.z<-4.1 && p.z>-13.95 && p.y<3.5) { q = clamp(q, .008, .992); L0 = texture(uVIa, q).rgb; d = texture(uVIb, q).rgb; }
  else { q = (p-uVElo)/(uVEhi-uVElo); q.y = sqrt(max(q.y, 0.))*.857+.0714; q = clamp(q, .004, .996); L0 = texture(uVEa, q).rgb; d = texture(uVEb, q).rgb; }
}
vec3 envAt(vec3 P, vec3 R, float r){
  if (uEnBox > .5) { vec3 a = (uEnH-P)/R, b = (uEnL-P)/R; vec3 m = max(a, b); float t = min(min(m.x, m.y), m.z); vec3 q = P+R*max(t, .01)-uEnP; R = mix(R, q, .92); }
  return textureLod(uEnv, R, r*5.).rgb;
}
float shadow(vec3 P){
  if (uShOn < .5) return 1.; vec4 s = uShM*vec4(P, 1.); if (s.w <= 0.) return 1.; vec3 q = s.xyz/s.w*.5+.5; if (any(greaterThan(abs(q-.5), vec3(.499)))) return 1.; q.z -= .0006;
  float a = 0.; vec2 e = vec2(1./1024.); for (int i=0;i<4;i++) a += texture(uShT, q+vec3(vec2(float(i&1)*2.-1., float(i>>1)*2.-1.)*e, 0.)); return a*.25;
}
// two beams of a car (or one flashlight): soft cookie with a hot centre and a low-beam cut-off
void spots(vec3 P, vec3 N, vec3 V, vec3 alb, vec3 F0, float r, inout vec3 dif, inout vec3 spc){
  for (int i=0;i<3;i++){ if (uSpC[i].x+uSpC[i].z <= 0.) continue;
    vec3 L = uSpP[i]-P; float d2 = dot(L, L), d = sqrt(d2); L /= d; float c = dot(-L, uSpD[i]); if (c < .25) continue;
    float k; if (i < 2) { vec3 rt = normalize(cross(uSpD[i], vec3(0,1,0))); float ax = atan(dot(-L, rt), c), ay = asin(clamp(-L.y, -1., 1.)); k = exp(-ax*ax*5.5)*(smoothstep(.035, -.03, ay+.012)*exp(-pow(max(-ay-.05, 0.)*4.5, 2.))+.035); k += 1.6*exp(-ax*ax*60.-pow(ay+.045, 2.)*700.); if (i==0) k *= shadow(P+N*.03); }
    else k = smoothstep(.86, .985, c)*.55+.9*pow(max(c, 0.), 420.)+.04*smoothstep(.6, .9, c);
    float nl = dot(N, L); vec3 E = uSpC[i]*k/(d2+.4); dif += alb*E*max(nl, 0.); 
    if (nl > 0.) { vec3 H = normalize(L+V); float nh = max(dot(N, H), 0.), a = max(r*r, .012), a2 = a*a, D = a2/(3.14159*pow(nh*nh*(a2-1.)+1., 2.)), vh = max(dot(V, H), 0.); spc += (F0+(1.-F0)*pow(1.-vh, 5.))*min(D, 60.)*.25*E*nl/max(vh*vh, .1); }
  }
}
vec3 fog(vec3 c, vec3 P, float z){ float d = length(P-cameraPosition); float f = 1.-exp(-d*uFog.w*(P.y > 9. ? 1.0 : 1.15)); return mix(c, uFog.rgb*(1.+.4*exp(-max(P.y, 0.)*.12)), f); }
vec3 perturb(vec3 N, vec3 P, vec2 uv, vec3 t){
  vec3 q0 = dFdx(P), q1 = dFdy(P); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 q1p = cross(q1, N), q0p = cross(N, q0); vec3 Tt = q1p*s0.x+q0p*s1.x, B = q1p*s0.y+q0p*s1.y; float m = inversesqrt(max(max(dot(Tt, Tt), dot(B, B)), 1e-20)); return normalize(Tt*m*t.x+B*m*t.y+N*t.z);
}
`;
export const FRAG = COMMON + LIGHT + /* glsl */`
in vec3 vW, vN; in vec2 vU; in float vZ;
#ifdef LM
in vec2 vL; uniform sampler2D uLM;
#endif
#ifdef TINT
in vec3 vT;
#endif
uniform sampler2D uMapD, uMapN, uGrunge; uniform vec3 uCol; uniform vec4 uP; // rough, metal, grime, nrmStrength
uniform vec3 uEmi; uniform int uEG; uniform float uClip, uWet, uRain, uLod; uniform vec2 uRes;
#ifdef GROUND
uniform sampler2DArray uGD, uGN; uniform sampler2D uSplat, uMacro, uCrack, uMirror; uniform float uMirK; uniform vec2 uGS;
#endif
#ifdef PAINT
uniform sampler2D uCrack;
#endif
out vec4 o;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
void main(){
  if (vW.y < uClip) discard;
  vec3 V = normalize(cameraPosition-vW), Ng = normalize(vN); if (dot(Ng, Ng) < .5) Ng = vec3(0,1,0);
#ifdef TWO
  if (!gl_FrontFacing) Ng = -Ng;
#endif
  vec3 N = Ng, alb = uCol; float r = uP.x, met = uP.y, a = 1., ao = 1.; vec3 F0 = vec3(.04);
#ifdef GROUND
  // ---- layered ground: road / lot / patch asphalt, sand, grass, loose dirt with cracks, stains and standing water
  vec3 sp = texture(uSplat, vU).rgb, ma = texture(uMacro, vU).rgb; vec2 m = vW.xz; vec2 m2 = mat2(.8, .6, -.6, .8)*m*.37;
  float age = sp.b; vec3 c0, c1; vec3 n0, n1; float A = age < .25 ? 0. : (age > .75 ? 2. : 1.);
  c0 = texture(uGD, vec3(m*.42, A)).rgb; vec4 t0 = texture(uGN, vec3(m*.42, A)); c0 = mix(c0, texture(uGD, vec3(m2, A)).rgb, .42);
  float ck = 0., pb = 0.; { vec3 k = texture(uCrack, m/6.).rgb; vec3 k2 = texture(uCrack, m2*.33).rgb; ck = max(k.r*smoothstep(.12, .5, ma.b), k.g*smoothstep(.55, .9, ma.b)); ck = max(ck, k2.r*.8*smoothstep(.3, .7, ma.b)); pb = k.b; }
  vec3 cd = texture(uGD, vec3(m*.33, 3.)).rgb; vec4 td = texture(uGN, vec3(m*.33, 3.)); cd = mix(cd, texture(uGD, vec3(m2*1.3, 5.)).rgb, .45);
  vec3 cg = texture(uGD, vec3(m*.36, 4.)).rgb; vec4 tg = texture(uGN, vec3(m*.36, 4.)); cg = mix(cg, texture(uGD, vec3(m2*1.7, 4.)).rgb, .4);
  float hd = clamp(sp.r*1.5-.25+(lum(cd)*2.2-.35)*.6, 0., 1.)*step(.02, sp.r), hg = clamp(sp.g*1.7-.4+(lum(cg)-.12)*1.4, 0., 1.);
  float hardk = (1.-hd)*(1.-hg); ck *= hardk;
  alb = c0*(1.-.35*pb*hardk); alb = mix(alb, vec3(.028, .024, .02), ck*.85); alb = mix(alb, cd, hd); alb = mix(alb, cg, hg);
  vec4 tn = mix(mix(t0, td, hd), tg, hg); vec3 nn = vec3((tn.xy*2.-1.)*1.1, 1.); r = mix(tn.z, 1., .15);
  float gr = texture(uGrunge, m*.07).g, st = ma.r*(.6+.8*gr); alb *= 1.-.72*clamp(st, 0., 1.)*(1.-.5*hg); r = mix(r, .55, st*.5*hardk);
  // moisture: film in low spots, standing water where the height field dips
  float hgt = lum(c0)*1.4+(tn.z-.7)*.5; float wk = clamp(ma.g*1.15+uWet*.75-.72+uRain*.55, 0., 1.); float film = smoothstep(.05, .75, wk)*mix(1., .55, hg); float pud = smoothstep(.80, .93, ma.g+(uWet-.55)*.5+uRain*.22+(gr-.5)*.10-(hgt-.2)*.10)*(1.-hg*.8);
  film = max(film, uRain*.8*step(.05, hardk+hd)); alb *= mix(1., .52, film); r = mix(r, mix(.52, .30, uRain), film*.85); r = mix(r, .035, pud); alb = mix(alb, alb*.55, pud);
  nn.xy *= 1.-.92*pud; nn.xy *= 1.-.25*film;
#ifdef RIPPLE
  if (uRain > .02 || pud > .5) { vec2 rp = vec2(0.); for (int i=0;i<2;i++){ vec2 g = m*(3.2+float(i)*1.7), c = floor(g); float t = fract(uTime*(.9+.3*h21(c))+h21(c+7.)); vec2 q = fract(g)-vec2(.3)-.4*vec2(h21(c+3.), h21(c+9.)); float d = length(q); float w = sin((d-t*.6)*48.)*exp(-pow((d-t*.6)*11., 2.))*(1.-t); rp += normalize(q+1e-4)*w*step(h21(c+floor(uTime*(.9+.3*h21(c)))), uRain*.9); } nn.xy += rp*.55*max(pud, film*.4); }
#endif
  N = normalize(vec3(Ng.x+nn.x*.9, Ng.y, Ng.z-nn.y*.9)); ao = 1.-.6*ck;
#elif defined(CONST)
#else
  vec4 tx = texture(uMapD, vU);
#ifdef ALPHA
#ifdef BLEND
  a = tx.a; 
#else
  { vec2 ts = vec2(textureSize(uMapD, 0)); vec2 dx = dFdx(vU)*ts, dy = dFdy(vU)*ts; float mip = max(0., .5*log2(max(dot(dx, dx), dot(dy, dy)))); a = tx.a*(1.+mip*.22); a = (a-.45)/max(fwidth(a), .001)+.5; if (a < .5) discard; a = 1.; }
#endif
#endif
  alb = tx.rgb*uCol;
#ifdef MVAR
  met = tx.a < .75 ? 1. : 0.;
#endif
#ifndef FLAT
  { vec4 tn = texture(uMapN, vU); vec3 t; t.xy = (tn.xy*2.-1.)*uP.w; t.z = sqrt(max(0.05, 1.-dot(t.xy, t.xy))); N = perturb(Ng, vW, vU, t); r = clamp(tn.z*uP.x, .04, 1.); }
#endif
#endif
#ifdef TINT
  alb *= vT;
#endif
#ifdef PLANT
  alb = mix(vec3(lum(alb)), alb, .62)*vec3(.74, .70, .62);
#endif
#ifdef WORLDTINT
  { vec3 an = abs(Ng); vec2 q = an.y > .7 ? vW.xz : (an.x > .7 ? vW.zy : vW.xy); vec3 g = texture(uGrunge, q*.19).rgb, g2 = texture(uGrunge, q*.043+.3).rgb; float k = uP.z;
    float low = an.y < .6 ? exp(-max(vW.y-(vW.x>-9.&&vW.x<10.&&vW.z<-4.?.15:0.), 0.)*3.2)*(.5+g.r) : 0., run = an.y < .5 ? smoothstep(.45, .8, g.b)*.55 : 0.; float d = clamp(k*((g2.g-.38)*.9+(g.r-.55)*.55+low*.75+run*.5), 0., .85);
    alb = mix(alb, alb*vec3(.42, .36, .28)+vec3(.012, .010, .007), d); r = clamp(r+(g.r-.5)*.18*k+d*.18, .05, 1.); met *= 1.-d*.6; }
#endif
#ifdef PAINT
  { float g = texture(uGrunge, vW.xz*.5).r, k = texture(uCrack, vW.xz/3.).r, w = texture(uGrunge, vW.xz*.06).g; a = smoothstep(.34, .62, g+.42-(w-.35)*.9)*(1.-k*.9); a *= .86; if (a < .02) discard; r = .62-.2*uWet; alb *= .8+.3*g; }
#endif
  r = max(r, .03); F0 = mix(F0, alb, met); vec3 dalb = alb*(1.-met);
  // ---- baked light
  vec3 L0, d, E; volume(vW+Ng*.12, L0, d);
#ifdef LM
  E = texture(uLM, vL).rgb; float k = clamp((1.05+dot(d, N))/(1.05+dot(d, Ng)), .35, 2.2); E *= k;
#else
  E = L0*max(1.+dot(d, N), .06);
#ifdef TRANS
  E = mix(E, L0*max(1.-dot(d, N), .1), .35);
#endif
#endif
  E *= ao; vec3 dif = dalb*E, spc = vec3(0.);
#ifndef NOSPEC
  // ---- reflections, normalised so they never glow in the dark
  { vec3 R = reflect(-V, N); float hz = clamp(1.+dot(R, Ng)*1.3, 0., 1.); R = normalize(mix(R, N, r*r*r*.6)); float nv = clamp(dot(N, V), .02, 1.); vec4 q = r*vec4(-1., -.0275, -.572, .022)+vec4(1., .0425, 1.04, -.04); float a4 = min(q.x*q.x, exp2(-9.28*nv))*q.x+q.y; vec2 ab = vec2(-1.04, 1.04)*a4+q.zw;
    vec3 en = envAt(vW, R, r); float loc = lum(L0)*1.+1e-5, ref = lum(textureLod(uEnv, N, 5.).rgb)+1e-5; float nk = clamp(loc/ref, .0, 2.5); nk = mix(sqrt(nk)*.6+nk*.4, 1., .15*(1.-r)); vec3 F = F0*ab.x+ab.y;
#ifdef GROUND
    if (uMirK > .01) { vec2 s = gl_FragCoord.xy/uRes; s += N.xz*vec2(.055, .085)*(1.-pud*.6)/(1.+vZ*.05); float l = clamp(r*7.5-.2, 0., 5.5); vec3 mr = vec3(0.); float vs = r*.10; for (int i=0;i<5;i++) { float f = float(i)-2.; mr += textureLod(uMirror, vec2(s.x, 1.-s.y+f*vs*.32), l).rgb*(i==2?.32:(abs(f)<1.5?.22:.12)); } en = mix(en*nk, mr, uMirK*smoothstep(.9, .55, r)); nk = 1.; }
#endif
    spc = en*nk*F*hz*mix(1., ao, .8); 
#ifdef COAT
    spc += envAt(vW, reflect(-V, Ng), .06)*min(nk, 1.2)*(.035+.6*pow(1.-clamp(dot(Ng, V), 0., 1.), 5.))*COAT;
#endif
  }
#endif
  spots(vW, N, V, dalb, F0, r, dif, spc);
  vec3 c = dif+spc;
#ifdef EMIS
  { vec3 e = uEmi*(uEG < 0 ? 1. : uGrp[uEG]);
#ifdef EMAP
  e *= tx.rgb;
#endif
  c += e; }
#endif
#ifdef GLASS
  // dirty glazing: reflection + smudges lit by the room, transparency via alpha
  { vec3 g = texture(uMapD, vU*vec2(.9, .9)).rgb; float dirt = clamp(g.r*.35+g.g*.30+g.b*.25, 0., 1.)*uP.z; vec3 R = reflect(-V, Ng); float f = .04+.96*pow(1.-abs(dot(Ng, V)), 5.); vec3 en = envAt(vW, R, .02+g.r*.2); float nk = clamp(lum(L0)/(lum(textureLod(uEnv, Ng, 5.).rgb)+1e-5), 0., 2.); vec3 E2 = L0*(1.+max(dot(d, V), 0.)); c = en*f*2.*mix(nk, 1., .4)+E2*dirt*.42+spc*.5; a = clamp(f+dirt*.34+uP.y, 0., 1.); c += dif*0.; }
#endif
  c = fog(c, vW, vZ);
#if defined(BLEND) || defined(GLASS) || defined(PAINT)
  o = vec4(c*a, a);
#else
  o = vec4(c, vZ);
#endif
}`;
// --- GPU combine of the per-circuit lightmaps -------------------------------------------------
const FSQ = `precision highp float; in vec3 position; out vec2 v; void main(){ v = position.xy*.5+.5; gl_Position = vec4(position.xy, 0., 1.); }`;
export class LightRig {
  constructor(renderer, info, images) {
    this.r = renderer; this.info = info; this.maps = {}; this.w = Object.fromEntries(GROUPS.map(g => [g, 1])); this.tri = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), null); this.tri.frustumCulled = false; this.cam = new T.Camera(); this.dirty = true;
    for (const at in info.lm) {
      const L = {}; let size = 0; for (const g in info.lm[at]) { const im = images[`${at}_${g}`]; const t = new T.Texture(im); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; t.colorSpace = T.NoColorSpace; t.needsUpdate = true; L[g] = { t, r: info.lm[at][g] }; size = Math.max(size, im.width); }
      const gs = Object.keys(L), rt = new T.WebGLRenderTarget(size, size, { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false });
      const u = { uW: { value: new Float32Array(gs.length) }, uPx: { value: 1 / size } }; gs.forEach((g, i) => { u['t' + i] = { value: L[g].t }; u['r' + i] = { value: new T.Vector2(...L[g].r) }; });
      const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: u, vertexShader: FSQ, fragmentShader: `precision highp float; in vec2 v; out vec4 o; uniform float uW[${gs.length}]; uniform float uPx; ${gs.map((g, i) => `uniform sampler2D t${i}; uniform vec2 r${i};`).join('')}
vec3 S(sampler2D t, vec2 r){ vec3 c = texture(t, v).rgb; vec3 s = c*2., w = vec3(2.); for (int i=0;i<4;i++){ vec3 q = texture(t, v+vec2(i<2?float(i)*2.-1.:0., i<2?0.:float(i-2)*2.-1.)*uPx).rgb; vec3 k = step(abs(q-c), vec3(.0125)); s += q*k; w += k; } s /= w; return max(exp2(s*(r.y-r.x)+r.x)-exp2(r.x), 0.); }
void main(){ vec3 c = vec3(0.); ${gs.map((g, i) => `if (uW[${i}] > .001) c += S(t${i}, r${i})*uW[${i}];`).join('')} o = vec4(c, 1.); }` });
      this.maps[at] = { rt, m, gs, last: null };
    }
  }
  volumes(buf) {
    this.vol = {}; for (const nm in this.info.vol) {
      const v = this.info.vol[nm], [nx, ny, nz] = v.n, n = nx * ny * nz; const src = v.groups.map((g, i) => { const h = new Uint16Array(buf, v.off + i * n * 12, n * 6), f = new Float32Array(n * 6); for (let k = 0; k < f.length; k++) f[k] = T.DataUtils.fromHalfFloat(h[k]); return f; });
      const mk = () => { const t = new T.Data3DTexture(new Uint16Array(n * 4), nx, nz, ny); t.format = T.RGBAFormat; t.type = T.HalfFloatType; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.ClampToEdgeWrapping; t.unpackAlignment = 1; t.generateMipmaps = false; return t; };
      const lo = new T.Vector3(v.lo[0], v.lo[2], -v.lo[1]), hi = new T.Vector3(v.hi[0], v.hi[2], -v.hi[1]), dx = (hi.x - lo.x) / (nx - 1) / 2, dz = (hi.z - lo.z) / (ny - 1) / 2, dy = v.quad ? 0 : (hi.y - lo.y) / (nz - 1) / 2; lo.x -= dx; hi.x += dx; lo.z -= dz; hi.z += dz; lo.y -= dy; hi.y += dy;
      this.vol[nm] = { src, a: mk(), b: mk(), n, v, lo, hi }; const k = nm === 'ext' ? 'E' : 'I'; U[`uV${k}a`].value = this.vol[nm].a; U[`uV${k}b`].value = this.vol[nm].b; U[`uV${k}lo`].value.copy(lo); U[`uV${k}hi`].value.copy(hi);
    }
  }
  probes(images) {
    this.env = {}; const [rl, rh] = this.info.reflrange, lut = new Float32Array(256); for (let i = 0; i < 256; i++) lut[i] = 2 ** (i / 255 * (rh - rl) + rl) - 2 ** rl;
    for (const n in this.info.refl) {
      const e = this.info.refl[n], layers = Object.keys(e.layers).map(k => ({ px: images[`refl_${n}_${k}`], gs: e.layers[k] })); const faces = [...Array(6)].map(() => ({ mips: [] })); for (let f = 0; f < 6; f++) for (let s = 128; s >= 4; s >>= 1) faces[f].mips.push({ data: new Uint16Array(s * s * 4), width: s, height: s });
      const tex = new T.CubeTexture(faces.map(f => { const d = new T.DataTexture(f.mips[0].data, 128, 128, T.RGBAFormat, T.HalfFloatType); d.needsUpdate = true; return d; })); tex.format = T.RGBAFormat; tex.type = T.HalfFloatType; tex.colorSpace = T.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = T.LinearMipmapLinearFilter; tex.magFilter = T.LinearFilter; tex.mipmaps = [1, 2, 3, 4, 5].map(m => ({ image: faces.map(f => new T.DataTexture(f.mips[m].data, f.mips[m].width, f.mips[m].height, T.RGBAFormat, T.HalfFloatType)) })); this.env[n] = { tex, layers, faces, e, lut, box: { lo: new T.Vector3(...e.lo), hi: new T.Vector3(...e.hi), p: new T.Vector3(...e.p) }, last: '' };
    }
  }
  updateProbe(E) {
    const w = E.layers.map(l => { let s = 0; for (const g of l.gs) s += this.w[g] * GAIN[g]; return s / l.gs.length; }), key = w.map(x => x.toFixed(2)).join(); if (key === E.last) return; E.last = key; const { lut } = E, F = T.DataUtils.toHalfFloat;
    let y = 0; for (let m = 0, s = 128; s >= 4; s >>= 1, m++) { for (let f = 0; f < 6; f++) { const d = E.faces[f].mips[m].data; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const q = ((y + j) * 768 + f * s + i) * 4; let r = 0, g = 0, b = 0; for (let l = 0; l < w.length; l++) { const p = E.layers[l].px, k = w[l]; r += lut[p[q]] * k; g += lut[p[q + 1]] * k; b += lut[p[q + 2]] * k; } const t = (j * s + i) * 4; d[t] = F(r); d[t + 1] = F(g); d[t + 2] = F(b); d[t + 3] = 15360; } } y += s; } E.tex.needsUpdate = true;
  }
  set(g, v) { if (Math.abs(this.w[g] - v) > .004 || (v === 0 && this.w[g] !== 0) || (v === 1 && this.w[g] !== 1)) { this.w[g] = v; this.dirty = true; } U.uGrp.value[GROUPS.indexOf(g)] = v; }
  update(force, probes = true) {
    if (!this.dirty && !force) return; this.dirty = false; const r = this.r, old = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false;
    for (const at in this.maps) { const m = this.maps[at], key = m.gs.map(g => this.w[g].toFixed(3)).join(); if (key === m.last && !force) continue; m.last = key; m.gs.forEach((g, i) => m.m.uniforms.uW.value[i] = this.w[g] * GAIN[g]); this.tri.material = m.m; r.setRenderTarget(m.rt); r.render(this.tri, this.cam); }
    r.setRenderTarget(old); r.autoClear = ac; const F = T.DataUtils.toHalfFloat;
    for (const nm in this.vol) { const V = this.vol[nm], A = V.a.image.data, B = V.b.image.data, W = V.v.groups.map(g => this.w[g] * GAIN[g]), key = W.map(x => x.toFixed(2)).join(); if (key === V.last) continue; V.last = key; for (let i = 0; i < V.n; i++) { let R = 0, G = 0, Bb = 0, x = 0, y = 0, z = 0, q = 1e-6; for (let k = 0; k < W.length; k++) { const w = W[k]; if (!w) continue; const s = V.src[k], o = i * 6, r_ = s[o] * w, g_ = s[o + 1] * w, b_ = s[o + 2] * w, l = r_ * .3 + g_ * .55 + b_ * .15; R += r_; G += g_; Bb += b_; x += s[o + 3] * l; y += s[o + 4] * l; z += s[o + 5] * l; q += l; } const o = i * 4; A[o] = F(R); A[o + 1] = F(G); A[o + 2] = F(Bb); A[o + 3] = 15360; B[o] = F(x / q); B[o + 1] = F(y / q); B[o + 2] = F(z / q); } V.a.needsUpdate = V.b.needsUpdate = true; }
    if (probes) for (const n in this.env) this.updateProbe(this.env[n]);
  }
}
// --- materials ---------------------------------------------------------------------------------
export class Mats {
  constructor(rig, tex, defs) { this.rig = rig; this.tex = tex; this.defs = defs; this.cache = new Map(); this.count = 0; }
  env(name) { return this.rig.env[name] || this.rig.env.street; }
  make(def, { lm, env = 'fore', inst, tint, sway, plant, coat, grd, col, key = '', two, alphaFade, name }) {
    const id = [key || name, lm || '', env, inst ? 'i' : '', tint ? 't' : '', sway ? 's' : '', plant ? 'p' : '', coat || '', col ? col.join() : ''].join('|'); const c = this.cache.get(id); if (c) return c;
    if (def.tex === 'foliage' && !def.blend) def = { ...def, col: [.60, .56, .47] }; const D = {}, tx = this.tex, u = { ...U, uCol: { value: new T.Vector3(...(col || def.col || [1, 1, 1])) }, uP: { value: new T.Vector4((def.r ?? 1), def.metal || 0, def.grime || 0, def.nrm ?? 1) }, uEmi: { value: new T.Vector3() }, uEG: { value: -1 }, uMapD: { value: null }, uMapN: { value: null } };
    const e = this.env(env); u.uEnv = { value: e.tex }; u.uEnP = { value: e.box.p }; u.uEnL = { value: e.box.lo }; u.uEnH = { value: e.box.hi }; u.uEnBox = { value: 1 };
    if (lm) { D.LM = 1; u.uLM = { value: this.rig.maps[lm].rt.texture }; } if (inst) D.INST = 1; if (tint) D.TINT = 1; if (sway) D.SWAY = 1; if (plant) D.PLANT = 1; if (coat) D.COAT = coat.toFixed(2);
    const o = { side: T.FrontSide, transparent: false, depthWrite: true };
    if (def.glass) { D.GLASS = 1; D.CONST = 1; u.uMapD.value = tx.get('glassdirt'); u.uP.value.set(.05, def.dark ? .82 : (def.haze ? .03 : 0), def.haze ? 1.5 : (def.cool ? .8 : 1.0), 0); o.transparent = true; o.depthWrite = false; o.side = T.DoubleSide; D.TWO = 1; }
    else if (def.ground) { D.GROUND = 1; D.RIPPLE = 1; const w = def.ground; u.uGD = { value: tx.ground.d }; u.uGN = { value: tx.ground.n }; u.uSplat = { value: tx.get('splat_' + w) }; u.uMacro = { value: tx.get('macro_' + w) }; u.uCrack = { value: tx.get('cracks') }; }
    else if (def.paint) { D.PAINT = 1; D.CONST = 1; u.uCrack = { value: tx.get('cracks') }; o.transparent = true; o.depthWrite = false; }
    else if (def.water) { D.CONST = 1; }
    else if (def.tex) {
      const t = tx.pair(def.tex); u.uMapD.value = t.d; u.uMapN.value = t.n; if (def.flat || !t.n) D.FLAT = 1; if (def.alpha) { D.ALPHA = 1; D.TWO = 1; o.side = T.DoubleSide; if (def.blend) { D.BLEND = 1; o.transparent = true; o.depthWrite = false; } else D.TRANS = 1; } if (def.mvar) D.MVAR = 1; if (def.grime && !inst) D.WORLDTINT = 1;
    } else { D.CONST = 1; }
    if (two) { D.TWO = 1; o.side = T.DoubleSide; }
    if (def.emis) { D.EMIS = 1; const k = def.emis, ec = def.ecol || [1, 1, 1]; u.uEmi.value.set(ec[0] * k, ec[1] * k, ec[2] * k); u.uEG.value = GROUPS.indexOf(def.grp || 'S'); if (def.tex) D.EMAP = 1; }
    const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: u, defines: D, ...o });
    if (o.transparent) { m.blending = T.CustomBlending; m.blendEquation = T.AddEquation; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor; m.blendSrcAlpha = T.ZeroFactor; m.blendDstAlpha = T.OneFactor; }
    if (def.paint) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; }
    m.name = name || def.tex || 'c'; this.cache.set(id, m); this.count++; return m;
  }
  setEnv(m, env) { const e = this.env(env); m.uniforms.uEnv.value = e.tex; m.uniforms.uEnP.value = e.box.p; m.uniforms.uEnL.value = e.box.lo; m.uniforms.uEnH.value = e.box.hi; }
}
