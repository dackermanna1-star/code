// Surface model of the works. Light is baked (light maps on walls and floors, per vertex on things) except the sun, which is a real directional light with its own shadow map.
//   SURF  walls, floors, roof       PROP  everything standing about (own finishes and scanned models)
//   DEC   signs, paint, stains      LEAF  cut-out foliage and wire       GLASS  panes and roof lights
//   DYN   moving part               KICK  loose thing lit by the volume  LITE   cheap linear version for reflections and probes
import { COMMON, VOLUME, CARRIED, FRAG } from './shaders.js';
const TONE = FRAG.slice(FRAG.indexOf('float hash(vec2 p)'), FRAG.indexOf('#ifndef LITE\nvec3 env('));
export const SV = /* glsl */`
${COMMON}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix, uRest; uniform vec3 uLo, uUv; uniform float uS, uPw;
in vec4 pos; in vec2 nrm, uv; in vec4 aux0, aux1;
#ifdef PAGE
in vec4 tl; centroid out vec4 vPg;
#endif
#ifdef VLIT
in vec4 lit0, lit1;
#endif
#ifdef LEAN
in vec4 dl; out vec3 vDl;
#endif
#if defined(DYN) || defined(KICK) || defined(LEAF) || defined(GLASS)
${VOLUME}
#endif
#ifdef LOCAL
out vec3 vL, vLN;
#endif
centroid out vec3 vE; out vec3 vP, vN; out vec2 vUv; centroid out vec4 vMask, vRa; flat out int vId;
vec3 oct(vec2 e){ vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); if (v.z < 0.) v.xy = (1. - abs(v.yx)) * vec2(v.x >= 0. ? 1. : -1., v.y >= 0. ? 1. : -1.); return normalize(v); }
vec3 rgbe(vec4 c){ return c.rgb * exp2(c.a * 255. / 13. - 13.); }
void main(){
  vec3 p = pos.xyz * (uS / 65535.) + uLo, n = oct(nrm); float ao = floor(pos.w / 256.); int id = int(pos.w - ao * 256. + .5);
#ifdef LEAF
  float sway = (1. - aux1.w) * clamp(p.z * .5, .15, 1.6); p.xy += vec2(sin(uTime * .9 + p.x * 1.7 + p.z), cos(uTime * .7 + p.y * 1.3 + p.z * 1.4)) * .010 * sway + vec2(sin(uTime * 3.1 + p.y * 9. + p.z * 7.), sin(uTime * 2.7 + p.x * 8.)) * .0022 * sway;
#endif
  vec4 W = modelMatrix * vec4(p, 1.); vP = W.xyz; vN = mat3(modelMatrix) * n; vUv = uv * uUv.z + uUv.xy; vMask = aux1; vRa = vec4(aux0.xyz, ao / 255.); vId = id + (int(aux0.x * 255. + .5) << 8);
#ifdef LOCAL
  vL = p; vLN = n;
#endif
#ifdef PAGE
  vPg = vec4(tl.xy / 65535., tl.zw / 65535. * 16.);
#endif
#ifdef LEAN
  vDl = dl.xyz * 1.5;
#endif
  vE = vec3(0.);
#ifdef VLIT
  vec3 a = rgbe(lit0), b = rgbe(lit1);
#ifdef DYN
  { vec3 p0 = (uRest * vec4(p, 1.)).xyz, n0 = mat3(uRest) * n, N = normalize(vN); a *= clamp((vol(vP, N, 0.) + .012) / (vol(p0, n0, 0.) + .012), .15, 4.); b *= clamp((vol(vP, N, 1.) + .006) / (vol(p0, n0, 1.) + .006), .15, 4.); }
#endif
  vE = a + b * uPw;
#endif
#ifdef KICK
  { vec3 N = normalize(vN); float o = .35 + .65 * ao / 255.; vE = (vol(vP, N, 0.) + vol(vP, N, 1.) * uPw) * o; }
#endif
#ifdef LEAF
  { vec3 N = normalize(n + vec3(0., 0., .9)); vE = (vol(vP, N, 0.) + vol(vP, N, 1.) * uPw) * .7 + (vol(vP, -N, 0.) + vol(vP, -N, 1.) * uPw) * .3; }
#endif
#ifdef GLASS
  { vec3 N = normalize(vN); vE = (vol(vP, N, 0.) + vol(vP, N, 1.) * uPw + vol(vP, -N, 0.) + vol(vP, -N, 1.) * uPw) * .5; }
#endif
  gl_Position = projectionMatrix * viewMatrix * W;
}`;
export const SF = /* glsl */`
${COMMON}
#define OWNSUN
#ifndef LITE
#define DETAIL
#endif
uniform vec3 cameraPosition; uniform float uExp; uniform vec2 uRes; uniform float uDark, uPw; uniform highp sampler2D tM;
uniform sampler2DArray tSC, tSN; uniform sampler2D tD0, tD1;
#ifdef PROP
uniform sampler2DArray tBC, tBN; uniform float uGain[16];
#endif
#if defined(PROP) || defined(LEAF)
uniform sampler2DArray tMC, tMN; uniform highp sampler2D tCl;
#endif
#ifdef PAGE
uniform sampler2D tCtl, tL0, tL1; centroid in vec4 vPg;
#endif
#ifdef DEC
uniform sampler2DArray tDC;
#endif
#ifdef LEAN
in vec3 vDl;
#endif
#ifndef LITE
uniform samplerCube tEnv; uniform vec3 uEP, uELo, uEHi; uniform float uEnv, uEnvE;
#ifdef FLOOR
uniform sampler2D tRefl; uniform float uReflOn; uniform mat4 uReflM; uniform vec4 uRing[8];
vec3 refl(vec2 s){ ivec2 z = textureSize(tRefl, 0); vec2 q = clamp(s, 0., 1.) * vec2(z) - .5, f = fract(q); ivec2 i = ivec2(floor(q)), m = z - 1; vec4 o = vec4(0.); for (int k = 0; k < 4; k++) { ivec2 e = ivec2(k & 1, k >> 1); vec3 c = texelFetch(tRefl, clamp(i + e, ivec2(0), m), 0).rgb; vec2 b = mix(1. - f, f, vec2(e)); float w = b.x * b.y / (1. + 2.5 * max(c.r, max(c.g, c.b))); o += vec4(c, 1.) * w; } return o.rgb / max(o.a, 1e-5); }   // bilinear that does not let the sky eat the edges
#endif
#endif
${CARRIED}
#ifdef GLASS
uniform float uGrp; const vec3 GRPC = vec3(.88, .92, .66);
#endif
#ifdef LOCAL
in vec3 vL, vLN; uniform mat4 uMdl;
#endif
centroid in vec3 vE; in vec3 vP, vN; in vec2 vUv; centroid in vec4 vMask, vRa; flat in int vId; out vec4 oC;
${TONE}
#ifndef LITE
vec3 env(vec3 p, vec3 r, float rough){ vec3 a = (uEHi - p) / r, b = (uELo - p) / r, f = max(a, b); float d = min(min(f.x, f.y), f.z); vec3 q = p + r * max(d, 0.) - uEP; return textureLod(tEnv, q.xzy * vec3(1., 1., -1.), rough * 5.6).rgb; }
uniform highp sampler2DShadow tSh; uniform mat4 uShM; uniform vec3 uShD; uniform vec4 uHer[9]; uniform vec2 uShK;   // uShK: how much of the light comes from one side, how wide that side is
vec2 herShade(vec3 p, vec3 n){
  vec2 d0 = p.xy - uHer[0].xy; float far = dot(d0, d0); if (uHer[0].w < .5 || far > uHer[0].z) return vec2(1.); float fade = 1. - smoothstep(.55, 1., far / uHer[0].z), o = 1.;
  for (int i = 1; i < 9; i++) { vec3 v = uHer[i].xyz - p; float l2 = dot(v, v), r2 = uHer[i].w * uHer[i].w, il = inversesqrt(l2 + 1e-6); o *= 1. - clamp((dot(n, v) * il * .8 + .2) * r2 / max(l2, r2), 0., .92); }
  float k = 0., nl = dot(n, uShD); if (nl > .02) { vec3 s = (uShM * vec4(p + n * .006, 1.)).xyz * .5 + .5; vec2 e = min(s.xy, 1. - s.xy); float in_ = smoothstep(0., .06, min(e.x, e.y)); if (in_ > 0.) { float z = min(s.z - .0012, .9999), r = uSunS > .5 ? .003 : .002 + uShK.y * smoothstep(.05, 1.3, sqrt(far)), h = hash(gl_FragCoord.xy) * 6.283, sh = 0.; for (int i = 0; i < 12; i++) { float a = h + float(i) * 2.39996, q = r * sqrt((float(i) + .5) / 12.); sh += texture(tSh, vec3(s.xy + vec2(cos(a), sin(a)) * q, z)); } k = (1. - sh / 12.) * in_ * smoothstep(.02, .30, nl); } }
  return vec2(mix(1., o, fade), 1. - k * (uSunS > .5 ? 1. : fade)); }
#endif
// one finish: colour + roughness offset, and its relief. Layers below 16 are the washroom's own set
void coat(float L, float sc, vec2 bp, vec2 dx, vec2 dy, out vec4 c, out vec4 r){ vec2 q = bp * vec2(1., -1.) / sc, a = dx * vec2(1., -1.) / sc, b = dy * vec2(1., -1.) / sc;
#ifdef PROP
  if (L < 15.5) { c = textureGrad(tBC, vec3(q, L), a, b); c.rgb *= uGain[int(L)];
#ifdef DETAIL
    r = textureGrad(tBN, vec3(q, L), a, b);
#endif
    return; }
#endif
  c = textureGrad(tSC, vec3(q, L - 16.), a, b);
#ifdef DETAIL
  r = textureGrad(tSN, vec3(q, L - 16.), a, b);
#endif
}
void main(){
#ifdef LOCAL
  vec3 lp = vL, ln = normalize(vLN);
#else
  vec3 lp = vP, ln = normalize(vN);
#endif
  vec3 ng = normalize(vN), V = cameraPosition - vP; float dist = length(V); V /= dist; float px = dist * uDark; int id = vId & 255, cid = vId >> 8;
#if defined(LEAF) || defined(DEC)
  if (dot(ng, V) < 0.) { ng = -ng; ln = -ln; }
#endif
  vec4 m0 = texelFetch(tM, ivec2(0, id), 0), m1 = texelFetch(tM, ivec2(1, id), 0), m2 = texelFetch(tM, ivec2(2, id), 0), m3 = texelFetch(tM, ivec2(3, id), 0), m4 = texelFetch(tM, ivec2(4, id), 0);
  vec3 an = abs(ln), dom = step(vec3(.999 * max(an.x, max(an.y, an.z))), an); if (dom.x > .5) dom.yz = vec2(0.); else if (dom.y > .5) dom.z = 0.;
  vec2 bp = dom.x > .5 ? lp.yz : dom.y > .5 ? lp.xz : lp.xy; vec3 ddx = dFdx(lp), ddy = dFdy(lp); vec2 bx = dom.x > .5 ? ddx.yz : dom.y > .5 ? ddx.xz : ddx.xy, by = dom.x > .5 ? ddy.yz : dom.y > .5 ? ddy.xz : ddy.xy;
  vec3 alb = m0.rgb, dn = vec3(0.), emit = vec3(0.); float rough = m0.a, metal = m1.x, H = .5, seed = vRa.x, al = 1., ao = vRa.w, trn = 0.; vec4 msk = vMask;
#ifdef PAGE
  bool wall = vPg.z > 0.;
  if (wall) { vec4 c = texture(tCtl, vPg.xy);
#ifdef DEC
    msk = vec4(msk.x + c.r * .7, c.g * .9, c.b, c.a);
#else
    msk += c;
#endif
  }
#endif
  vec4 d0 = textureGrad(tD0, bp * 1.13 + vRa.yz * 3.7, bx * 1.13, by * 1.13), d0f = d0, d1 = vec4(.5, .5, .5, 0.);
#ifdef DETAIL
  if (px < .010) d0f = textureGrad(tD0, bp * 5.1 + .3, bx * 5.1, by * 5.1);
  if (px < .006) d1 = textureGrad(tD1, bp * 2.9, bx * 2.9, by * 2.9);
#endif
  float grunge = d0.g * .62 + d0f.g * .38, chip = d1.b * .55 + d0.r * .45; bool mdl = false;
#if defined(PROP) || defined(LEAF)
  if (id == MODELID || id == LEAFMID) {
    mdl = true; vec4 k = texelFetch(tCl, ivec2(cid, 0), 0); vec2 mu = vec2(vUv.x, 1. - vUv.y), ux = dFdx(mu), uy = dFdy(mu), hp = vec2(.6 / 1024.); vec3 q = vec3(k.yz + clamp(fract(mu) * k.w, hp, k.ww - hp), k.x); vec4 c = textureGrad(tMC, q, ux * k.w, uy * k.w); alb = c.rgb; seed = .5; metal = 0.; rough = .6;
#ifdef LEAF
    float af = c.a;
#ifdef LITE
    if (af < .4) discard;
#else
    af = clamp((af - .42) / max(fwidth(af), 1e-3) + .5, 0., 1.); if (af < .02) discard; al = af;
#endif
    trn = 1. - vMask.w;
#endif
#ifdef DETAIL
    vec4 r = textureGrad(tMN, q, ux * k.w, uy * k.w); rough = r.b; metal = r.a; { vec3 c1 = cross(ddy, ln), c2 = cross(ln, ddx), T = c1 * ux.x + c2 * uy.x, B = -(c1 * ux.y + c2 * uy.y); float iv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)), fc = gl_FrontFacing ? 1. : -1.; vec2 t = r.rg * 2. - 1.; dn += (T * t.x + B * t.y) * iv * -fc * vec3(1.); }
#endif
  } else
#endif
  if (m1.y > -.5) {
    vec4 b, r = vec4(.5, .5, .5, .5); { bool up = m1.z < 0. || (m1.y == 3. && dom.z > .5); coat(m1.y, abs(m1.z), up ? bp.yx : bp + (m1.y < 15.5 ? vRa.yz : vec2(0.)), up ? bx.yx : bx, up ? by.yx : by, b, r); } alb *= mix(vec3(1.), b.rgb, m1.w); rough = mix(rough, clamp(rough * (.55 + .9 * b.a), .04, 1.), m1.w); H = r.b;
#ifdef SURF
    alb *= .84 + .32 * textureLod(tD0, bp * .11 + .2, 3.5).g;   // no two metres alike
#endif
#ifdef DETAIL
    vec2 t = (r.rg * 2. - 1.) * m2.y * max(m1.w, .35); dn += dom.x > .5 ? vec3(0., t) : dom.y > .5 ? vec3(t.x, 0., t.y) : vec3(t, 0.);
#endif
  }
#ifdef DEC
  { vec4 c = texture(tDC, vec3(vUv, float(cid))); alb = c.rgb; al = c.a * vRa.y; rough = .55; metal = 0.; H = .5 + (c.a - 1.) * .3; if (al < .012) discard; }
#endif
  alb *= 1. + m2.w * (seed - .5) * 2.; alb *= mix(vec3(1.), vec3(1.05, 1., .86 + .1 * vRa.z), min(1., m2.w * 6.) * vRa.y);
#ifdef DETAIL
  if (m2.x > 0. && px < .012) { vec2 q = (textureGrad(tD1, bp * 2.3 + vRa.yz * 7., bx * 2.3, by * 2.3).rg * 2. - 1.) * m2.x * .055; dn += dom.x > .5 ? vec3(0., q) : dom.y > .5 ? vec3(q.x, 0., q.y) : vec3(q, 0.); }
#endif
  float dirt = msk.x * .85, stain = clamp(msk.y, 0., 1.), wet = msk.z, wear = msk.w, e = 1.;
  // worn-through coats: what lies under the paint, plaster or lino
  float f = mdl ? 1. : H * .45 + chip * .55, wk = smoothstep(.05, -.03, f - wear * .60) * step(.02, wear);
  if (wk > 0.) { vec3 wc = m3.rgb; float wr = m3.w;
#ifndef DEC
    if (m4.x > -.5) { vec4 b, r = vec4(.5); coat(m4.x, m4.y, bp + .37, bx, by, b, r); wc *= b.rgb; wr = clamp(wr * (.55 + .9 * b.a), .04, 1.);
#ifdef DETAIL
      vec2 t = (r.rg * 2. - 1.) * .9; dn = mix(dn, dom.x > .5 ? vec3(0., t) : dom.y > .5 ? vec3(t.x, 0., t.y) : vec3(t, 0.), wk);
#endif
    }
    alb = mix(alb, wc, wk); rough = mix(rough, wr, wk); metal *= 1. - wk * .9;
#ifdef DETAIL
    if (px < .0016) { vec3 r1 = cross(ddy, ln), r2 = cross(ln, ddx); float det = dot(ddx, r1); dn += sign(det) * (dFdx(wk) * r1 + dFdy(wk) * r2) * .0006 / max(abs(det), 1e-12) * smoothstep(.0016, .0005, px); }
#endif
#else
    if (vRa.z < .97) al *= 1. - wk * .92;
#endif
  }
#ifdef DEC
  { float k = smoothstep(.0014, .0004, px), dr = d0f.r * .75 + d0.r * .25, c = smoothstep(dr - .13, dr + .13, al * 1.3 - .13); al = mix(al, c, k * (1. - smoothstep(.93, 1., al))); if (al < .012) discard; }
#endif
  dirt *= m2.z; float sm = stain * (.55 + .75 * d0.g); alb *= mix(vec3(1.), vec3(.60, .37, .13), clamp(sm, 0., 1.) * .80); rough = mix(rough, max(rough, .34), sm * .5);
  float cov = smoothstep(1.02 - dirt * 1.18 - .30, 1.02 - dirt * 1.18 + .34, grunge); cov = clamp(cov * min(1., dirt * 2.2), 0., 1.); float film = clamp(dirt * .42, 0., .55); vec3 dc = mix(vec3(.052, .043, .031), vec3(.115, .098, .070), d0f.g * .8);
#ifdef FLOOR
  dc *= 1.25;
#endif
  alb = mix(alb, dc, clamp(cov * .80 + film * .55, 0., .93)); rough = mix(rough, .88, clamp(cov * .85 + film * .35, 0., 1.)); metal *= 1. - cov * .8; rough += d0.a * .12 + d0.b * .10; alb += d0.b * .03 * (1. - metal);
#ifdef DETAIL
#ifndef GLASS
  { float up = clamp(ng.z, 0., 1.); float fib = (d1.a * .6 + .25 * smoothstep(.45, .8, d0f.g)) * (up * .85 + .06) * (1. - clamp(wet, 0., 1.)) * step(.5, float(!mdl) + up); alb = mix(alb, vec3(.33, .30, .25), fib * .42); rough = mix(rough, .95, fib * .6); }
#endif
#endif
#ifdef FLOOR
  { float w = clamp(wet * 1.35 - (H - .45) * .8 - d0f.r * .10, 0., 1.); wet = smoothstep(.10, .62, w); float dp = smoothstep(.45, 1., w); alb = mix(alb, alb * vec3(.62, .58, .50), dp); }
#endif
  wet = clamp(wet, 0., 1.); alb *= 1. - .42 * wet * (1. - metal); rough = mix(rough, .035, smoothstep(.2, 1., wet)); dn *= 1. - smoothstep(.1, .8, wet) * .96;
  if (id == WATERID) { alb = vec3(.012, .016, .010); rough = .03; metal = 0.; wet = 1.; vec2 q = vP.xy * 9.; dn = vec3(sin(q.x + uTime * .7) + sin(q.y * 1.3 - uTime * .5), cos(q.y - uTime * .6) + sin(q.x * .8 + uTime * .4), 0.) * .0016; }
#if defined(FLOOR) && !defined(LITE)
  if (wet > .5) for (int i = 0; i < 8; i++) { vec4 r = uRing[i]; float t = uTime - r.z; if (r.w <= 0. || t < 0. || t > 2.2) continue; vec2 d = vP.xy - r.xy; float D = length(d), ph = (D - t * .21) * 170.; dn.xy += d / max(D, .002) * cos(ph) * exp(-abs(D - t * .21) * 26.) * exp(-t * 2.) * r.w * .5; }
#endif
  rough = clamp(rough, .03, 1.);
#ifdef DETAIL
  vec3 l2 = normalize(ln + dn * mix(1., .30, smoothstep(.003, .016, px)));
#ifdef LOCAL
  vec3 n = normalize(ng + mat3(uMdl) * (l2 - ln));
#else
  vec3 n = l2;
#endif
  { vec3 fx = dFdx(n), fy = dFdy(n); float va = min(.28, .30 * (dot(fx, fx) + dot(fy, fy))); rough = sqrt(sqrt(clamp(rough * rough * rough * rough + va * va + va * rough * rough, 0., 1.))); } if (dot(n, V) < .02) n = normalize(n + V * (.02 - dot(n, V)));
#else
  vec3 n = ng;
#endif
  // ---- light
  vec3 E = vE;
#ifdef PAGE
  if (wall) { E = pow(texture(tL0, vPg.xy).rgb, vec3(2.2)) * vPg.z + pow(texture(tL1, vPg.xy).rgb, vec3(2.2)) * vPg.w * uPw; ao = 1.; }
#endif
#ifdef LEAN
  E *= clamp((1. + dot(vDl, n)) / max(1. + dot(vDl, ng), .15), .35, 2.2);
#endif
  E *= .55 + .45 * ao; float sl = dot(n, uSunD), sg = dot(ng, uSunD), sv = 0.; vec3 Es = vec3(0.);
#ifdef LEAF
  sl = max(max(sl, 0.), -sl * .65 * trn); sg = abs(sg) + .1;
#endif
  if (sl > 0. && sg > .01 && uSunOn > .5) sv = sunVis(vP, sg > .3 ? ng : ng * (.6 + sg)) * smoothstep(.01, .10, sg);
#ifdef LITE
  if (sv > 0.) Es = uSunC * sl * sv;
  vec3 F0 = mix(vec3(.042), alb, metal), kd = alb * (1. - metal), sx; E += near_(vP, n, V, .6, sx);
#ifdef GLASS
  float ga = .10 + .5 * dirt; vec3 c = vec3(.40, .38, .31) * (E * .8 + .10); al = ga; if (uGrp > .5) { al = 1.; c = GRPC; }
  oC = vec4(clamp(c, 0., 6.) * al, al); return;
#endif
  oC = vec4(clamp((E + Es) * (kd + F0 * .9) + emit, 0., 6.), 1.);
#if defined(DEC)
  oC.a = al;
#endif
#else
  vec2 hs = herShade(vP, ng); E *= hs.x * (uSunS > .5 ? 1. : 1. - uShK.x * (1. - hs.y)); if (uSunS > .5) sv *= hs.y; if (sv > 0.) Es = uSunC * sl * sv;
  vec3 F0 = mix(vec3(.042), alb, metal), kd = alb * (1. - metal); float nv = clamp(dot(n, V), .001, 1.); vec4 r4 = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a4 = min(r4.x * r4.x, exp2(-9.28 * nv)) * r4.x + r4.y; vec2 ab = vec2(-1.04, 1.04) * a4 + r4.zw; vec3 Fr = F0 * ab.x + ab.y;
  vec3 R = reflect(-V, n); float so = clamp(pow(nv + ao, exp2(-16. * rough - 1.)) - 1. + ao, 0., 1.) * smoothstep(-.12, .12, dot(R, ng)) * mix(.3, 1., hs.x), lum = dot(E, vec3(.3, .5, .2)); vec3 ev = env(vP, R, rough), spec = ev * uEnv * mix(1., clamp(lum / uEnvE, .04, 1.8), .35 + .55 * rough);
#ifdef FLOOR
  if (uReflOn > .5 && rough < .55 && ng.z > .9) { vec4 q = uReflM * vec4(vP + vec3(0., 0., max(.004, px * 3.)), 1.); vec2 s = q.xy / q.w + (n.xy - ng.xy) * .35; float sp = rough * .055, h = hash(gl_FragCoord.xy) * 6.283; vec2 a = vec2(cos(h), sin(h)) * sp; vec3 rf = rough < .07 ? refl(s) : (texture(tRefl, s + a).rgb + texture(tRefl, s - a).rgb + texture(tRefl, s + a.yx * vec2(-.6, .6)).rgb + texture(tRefl, s + a.yx * vec2(.6, -.6)).rgb) * .25; spec = mix(rf, spec, smoothstep(.25, .55, rough)); so = max(so, .8); }
#endif
  vec3 sx, Ex = near_(vP, n, V, rough, sx), ss = vec3(0.); if (sv > 0. && dot(n, uSunD) > 0.) { vec3 h = normalize(uSunD + V); float a2 = max(rough * rough * rough * rough, .00002), k = (rough + 1.) * (rough + 1.) * .125, nl = max(dot(n, uSunD), 0.); ss = Es * PI * min(ndf(max(dot(n, h), 0.), a2) * .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k)), 60.) * (F0 + (1. - F0) * pow(1. - max(dot(V, h), 0.), 5.)); }
#ifdef GLASS
  { float cr = vRa.y, g = smoothstep(.35, .9, grunge + dirt * .5 - .2), run = d0.a * .5, a = clamp(.08 + dirt * .30 + g * .45 + run * .25, 0., .92); float w = abs(dot(ng, uSunD)); float sv2 = uSunOn > .5 ? sunVis(vP + uSunD * .05, vec3(0.)) : 0.; vec3 c = mix(vec3(.30, .27, .20), vec3(.46, .45, .40), d0f.g) * (vE * 1.0 + uSunC * w * sv2 * .28); if (uGrp > .5) { a = 1.; float st = smoothstep(.25, .8, textureLod(tD0, bp * vec2(.5, .13), 1.).g) * .55 + smoothstep(.3, .8, d0.g) * .3 + smoothstep(.55, .85, d0f.g) * .2; c = GRPC * vec3(1., .97, .88) * (1. - .75 * st) * (.42 + .3 * d0f.r); }
    float fr = .04 + .96 * pow(1. - abs(dot(ng, V)), 5.); vec3 rf = env(vP, reflect(-V, dot(ng, V) < 0. ? -ng : ng), .03 + .3 * g) * uEnv * fr * (1. - g * .6); vec3 o = c * a + rf; oC = vec4(tone(o), clamp(a + fr * .5, 0., 1.)); oC.rgb = mix(oC.rgb * oC.a, oC.rgb, .55); return; }
#endif
  vec3 c = (E + Es + Ex) * kd + emit + spec * Fr * so + ss + sx * mix(F0, vec3(1.), .04) * so;
  oC = vec4(tone(c), al);
#ifndef DEC
#ifndef LEAF
  oC.a = 1.;
#endif
#endif
#endif
}`;
export const SDEPTH = { v: /* glsl */`
precision highp float; precision highp int; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 uLo, uUv; uniform float uS; in vec4 pos; in vec2 uv; in vec4 aux0, aux1; out vec2 vUv; flat out int vC; out float vT, vD;
void main(){ vec3 p = pos.xyz * (uS / 65535.) + uLo; vUv = uv * uUv.z + uUv.xy; vC = int(aux0.x * 255. + .5); vT = aux1.x; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.); vD = gl_Position.z * .5 + .5; }`,
f: /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray; uniform sampler2DArray tMC; uniform highp sampler2D tCl; in vec2 vUv; flat in int vC; out vec4 oC;
void main(){ 
#ifdef LEAF
  vec4 k = texelFetch(tCl, ivec2(vC, 0), 0); if (textureLod(tMC, vec3(k.yz + fract(vec2(vUv.x, 1. - vUv.y)) * k.w, k.x), 1.5).a < .45) discard;
#endif
  oC = vec4(1.); }`,
g: /* glsl */`
precision highp float; precision highp int; uniform sampler2D tD0; uniform float uGrp; in vec2 vUv; in float vT, vD; out vec4 oC;
void main(){ float g = texture(tD0, vUv * 1.6 + vT * 7.).g * .6 + texture(tD0, vUv * 5.3 + vT * 3.).g * .4; float t = uGrp > .5 ? .16 : .82 - .55 * smoothstep(.40, .85, g + vT * .30 - .12); oC = vec4(t, vD, 0., 1.); }` };
export const SKY = { v: /* glsl */`
precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; in vec3 position; out vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(cameraPosition + position * 8., 1.); gl_Position = vec4(p.xy, p.w * .999999, p.w); }`,
f: /* glsl */`
${COMMON}
uniform sampler2D tSky; uniform float uExp, uLin; uniform vec2 uRes; uniform vec3 uSunD; in vec3 vD; out vec4 oC;
${TONE}
void main(){ vec3 d = normalize(vD); vec2 q = vec2(.5 - atan(d.y, d.x) / 6.2831853, .5 - asin(clamp(d.z, -1., 1.)) / PI); vec3 c = pow(textureLod(tSky, q, 0.).rgb, vec3(2.2)) * 4.; float s = dot(d, uSunD), a = acos(clamp(s, -1., 1.)); c += vec3(1., .93, .80) * (60. * smoothstep(.0062, .0040, a) + 1.6 * exp(-a * 38.) + .35 * exp(-a * 9.)); oC = vec4(uLin > .5 ? min(c, vec3(8.)) : tone(c), 1.); }` };
export const LAMPG = { v: /* glsl */`
precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uLo; uniform float uS; in vec4 pos; void main(){ gl_Position = projectionMatrix * viewMatrix * vec4(pos.xyz * (uS / 65535.) + uLo, 1.); }`,
f: /* glsl */`
precision highp float; uniform vec3 uC; uniform float uI, uLin, uExp; out vec4 oC; void main(){ vec3 c = uC * uI + .02; if (uLin > .5) { oC = vec4(min(c, vec3(8.)), 1.); return; } c = 1. - exp(-c * uExp * .35); oC = vec4(pow(c, vec3(1. / 2.2)), 1.); }` };
export const MOTES = { v: /* glsl */`
precision highp float; precision highp int; uniform mat4 viewMatrix, projectionMatrix, uSunM; uniform vec3 cameraPosition; uniform float uTime, uExp, uPx; uniform highp sampler2DShadow tSun; uniform sampler2D tSunT; uniform vec3 uMLo, uMHi; in vec3 position; out float vA;
void main(){ vec3 h = position, B = vec3(5., 5., 3.); vec3 p = h * B + vec3(sin(uTime * .11 + h.y * 40.), cos(uTime * .09 + h.x * 31.), sin(uTime * .07 + h.x * 17.)) * .22 + vec3(uTime * .012, uTime * .008, -uTime * .010); p = cameraPosition + mod(p - cameraPosition + B * .5, B) - B * .5; vec4 v = viewMatrix * vec4(p, 1.); float d = -v.z; vec3 s = (uSunM * vec4(p, 1.)).xyz * .5 + .5; float a = 0.; if (d > .12 && all(greaterThan(p, uMLo)) && all(lessThan(p, uMHi))) { a = textureLod(tSun, vec3(s.xy, s.z - .0004), 0.); vec2 g = textureLod(tSunT, s.xy, 0.).rg; a *= mix(1., g.r, step(g.g, s.z)); } a *= smoothstep(2.5, 1.6, length(p.xy - cameraPosition.xy)) * smoothstep(.12, .4, d) * (.5 + .5 * sin(uTime * (1. + h.z * 2.) + h.x * 60.) * .8); float r = (.00035 + .0006 * h.z * h.z) / d * uPx; vA = a * min(1., r * r * 1.6); gl_Position = a > .004 ? projectionMatrix * v : vec4(2., 2., 2., 1.); gl_PointSize = max(1.5, r * 2.); }`,
f: /* glsl */`
precision highp float; uniform float uExp; in float vA; out vec4 oC; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = vA * smoothstep(1., .3, r); oC = vec4(vec3(1., .93, .80) * a * min(uExp, 3.) * .34, 0.); }` };
