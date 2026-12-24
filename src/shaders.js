// One surface model for the whole room. Variants are compiled with #defines:
//   ATLAS  wall / door panels (paint + grime + light map)      FLOOR  the floor (planar reflection in wet areas)
//   PROP   per-vertex light, tri-planar detail                 DECAL  tags on fixtures
//   DYN    moving object: light re-scaled by the probe volume  KICK   loose object lit only by the probe volume
//   LITE   cheap linear version for mirror / floor / probe captures
const common = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler3D;
uniform float uFl; uniform float uTime;
const float PI = 3.14159265;
float ndf(float nh, float a2){ float d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d); }
`;
const volume = /* glsl */`
uniform sampler3D tVol; uniform vec3 uVLo, uVHi; uniform vec3 uVG;
vec3 volFace(vec3 q, float g, float f){ return texture(tVol, vec3((q.x + .5) / uVG.x, (q.y + .5) / uVG.y, (g * 6. * uVG.z + f * uVG.z + clamp(q.z, 0.02, uVG.z - 1.02) + .5) / (12. * uVG.z))).rgb; }
vec3 vol(vec3 p, vec3 n, float g){ vec3 q = clamp((p - uVLo) / (uVHi - uVLo), 0., 1.) * (uVG - 1.); vec3 w = n * n; return w.x * volFace(q, g, n.x > 0. ? 0. : 1.) + w.y * volFace(q, g, n.y > 0. ? 2. : 3.) + w.z * volFace(q, g, n.z > 0. ? 4. : 5.); }
`;
export const VERT = /* glsl */`
${common}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform mat4 uRest;
uniform vec3 uLo; uniform float uS; uniform highp sampler2D tM;   // material table: one row per material
in vec4 pos; in vec2 nrm; in vec2 uv; in vec4 aux0; in vec4 aux1;
#ifdef ATLAS
in vec4 tl; centroid out vec4 vTl;
#endif
#ifdef VLIT
in vec4 lit0, lit1, df1;
#endif
#if defined(DYN) || defined(KICK) || defined(DOOR)
${volume}
#endif
#if !defined(ATLAS)
centroid out vec4 vE0, vE1;
#else
centroid out vec3 vR0, vR1;
#endif
out vec3 vP, vL, vN, vLN; out vec2 vUv; centroid out vec4 vMask; centroid out float vAo; flat out vec3 vRnd; flat out vec4 m0, m1, m2, m3; flat out int vId;
vec3 oct(vec2 e){ vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); if (v.z < 0.) v.xy = (1. - abs(v.yx)) * vec2(v.x >= 0. ? 1. : -1., v.y >= 0. ? 1. : -1.); return normalize(v); }
vec3 rgbe(vec4 c){ return c.rgb * exp2(c.a * 255. / 13. - 13.); }
void main(){
  vec3 p = pos.xyz * (uS / 65535.) + uLo; vec3 n = oct(nrm); float w = pos.w; float ao = floor(w / 256.); int id = int(w - ao * 256. + .5);
  vL = p; vLN = n; vec4 W = modelMatrix * vec4(p, 1.); vP = W.xyz; vN = mat3(modelMatrix) * n; vUv = vec2(uv.x, 1. - uv.y); vMask = aux1; vAo = ao / 255.; vRnd = aux0.xyz; vId = id;
  m0 = texelFetch(tM, ivec2(0, id), 0); m1 = texelFetch(tM, ivec2(1, id), 0); m2 = texelFetch(tM, ivec2(2, id), 0); m3 = texelFetch(tM, ivec2(3, id), 0);
#ifdef ATLAS
  vTl = tl * 1e-5;
  vR0 = vR1 = vec3(1.);
#ifdef DOOR
  { vec3 p0 = (uRest * vec4(p, 1.)).xyz, n0 = mat3(uRest) * n, N = normalize(vN); vR0 = clamp((vol(vP, N, 0.) + .012) / (vol(p0, n0, 0.) + .012), .15, 4.); vR1 = clamp((vol(vP, N, 1.) + .006) / (vol(p0, n0, 1.) + .006), .15, 4.); }
#endif
#endif
#ifdef VLIT
  vE0 = vec4(rgbe(lit0), aux0.w); vE1 = vec4(rgbe(lit1), df1.x);
#ifdef DYN
  { vec3 p0 = (uRest * vec4(p, 1.)).xyz, n0 = mat3(uRest) * n, N = normalize(vN); vE0.rgb *= clamp((vol(vP, N, 0.) + .012) / (vol(p0, n0, 0.) + .012), .15, 4.); vE1.rgb *= clamp((vol(vP, N, 1.) + .006) / (vol(p0, n0, 1.) + .006), .15, 4.); }
#endif
#endif
#ifdef KICK
  { vec3 N = normalize(vN); float o = .35 + .65 * vAo; vE0 = vec4(vol(vP, N, 0.) * o, .6); vE1 = vec4(vol(vP, N, 1.) * o, .6); }
#endif
  gl_Position = projectionMatrix * viewMatrix * W;
}`;
const lights = /* glsl */`
uniform vec4 uT0[NL], uT1[NL], uTL[NL];   // end point + group, end point + radius, radiance
uniform vec4 uRoom;                    // SX, PH, -, -
float over(vec3 p, vec3 l){            // partitions between a point and a lamp
  float v = 1.; vec3 d = l - p;
  if ((p.x - uRoom.x) * (l.x - uRoom.x) < 0.) { vec3 q = p + d * ((uRoom.x - p.x) / d.x); if (q.y > 2.) v *= smoothstep(uRoom.y - .05, uRoom.y + .05, q.z); }
  for (int i = 0; i < 3; i++) { float Y = 2.05 + 1.2 * float(i); if ((p.y - Y) * (l.y - Y) < 0.) { vec3 q = p + d * ((Y - p.y) / d.y); if (q.x > uRoom.x) v *= smoothstep(uRoom.y - .05, uRoom.y + .05, q.z); } }
  return v;
}
// direct light of the five lamps: x,y = diffuse per group with the plain normal, z,w = with the shaded normal; specular per group
void lamps(vec3 p, vec3 ng, vec3 n, vec3 v, float rough, out vec4 E, out vec3 S0, out vec3 S1){
  E = vec4(0.); S0 = S1 = vec3(0.); vec3 r = reflect(-v, n); float a = max(rough * rough, .0016), nv = max(dot(n, v), .05);
  for (int i = 0; i < NL; i++) {
    vec3 A = uT0[i].xyz - p, B = uT1[i].xyz - p, D = B - A, C = (A + B) * .5; float vis = over(p, C + p); if (vis < .01) continue;
    float len = length(D), rad = uT1[i].w; vec3 ax = D / len; vec2 e = vec2(0.);
    for (int j = 0; j < 2; j++) { vec3 q = mix(A, B, j == 0 ? .22 : .78); float d2 = dot(q, q); vec3 l = q * inversesqrt(d2); float s = sqrt(max(0., 1. - pow(dot(l, ax), 2.))) / d2; e += vec2(max(dot(ng, l), 0.), max(dot(n, l), 0.)) * s; }
    e *= vis * len * rad / PI * uTL[i].g;
    float g = uT0[i].w; E += g < .5 ? vec4(e.x, 0., e.y, 0.) : vec4(0., e.x, 0., e.y);
    float rd = dot(r, D), t = clamp((dot(r, A) * rd - dot(A, D)) / max(len * len - rd * rd, 1e-4), 0., 1.); vec3 q = A + D * t; vec3 cr = dot(q, r) * r - q; q += cr * clamp(rad / max(length(cr), 1e-4), 0., 1.);
    float d = length(q); vec3 l = q / d, h = normalize(l + v); float nl = dot(n, l); if (nl <= 0.) continue; float nh = max(dot(n, h), 0.), vh = max(dot(v, h), 0.);
    float ar = min(1., a + rad / (2. * d)), al = min(1., a + len * .5 / (2. * d)); float k = a * .5 + .0005; float V = .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k));
    float s = ndf(nh, a * a) * (a / ar) * (a / al) * V * nl * vis * 2. * rad * len * sqrt(max(0., 1. - pow(dot(l, ax), 2.))) / (d * d); s = min(s, 1.4);
    vec3 c = uTL[i].rgb * s; float f = pow(1. - vh, 5.); if (g < .5) S0 += c * vec3(1., f, 0.).x; else S1 += c;
  }
}`;
const sunvs = /* glsl */`uniform highp sampler2DShadow tSun; uniform highp sampler2D tSunT; uniform mat4 uSunM; uniform vec3 uSunC; uniform float uSunOn; float sunAt(vec3 p){ if (uSunOn < .5) return 0.; vec3 s = (uSunM * vec4(p, 1.)).xyz * .5 + .5; float v = textureLod(tSun, vec3(s.xy, s.z - .0006), 0.); vec2 g = textureLod(tSunT, s.xy, 0.).rg; return v * mix(1., g.r, step(g.g, s.z)); }
`;
const carried = /* glsl */`
uniform vec4 uPL0, uPL1, uTo0, uTo1;     // flame or ember: position + size, colour; phone torch: position + on, direction + spread
uniform vec4 uFi0, uFi1;                 // the fire in the stove, once somebody lights it
uniform highp sampler2DShadow tSun; uniform highp sampler2D tSunT; uniform mat4 uSunM; uniform vec3 uSunD, uSunC; uniform float uSunR, uSunOn, uSunS;
float shash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float sunVis(vec3 p, vec3 ng){ vec3 s = (uSunM * vec4(p + ng * .022, 1.)).xyz * .5 + .5; if (min(min(s.x, s.y), min(1. - s.x, 1. - s.y)) < .002) return 1.; float z = s.z - .0006, v = 0.;
#ifdef LITE
  v = textureLod(tSun, vec3(s.xy, z), 0.);
#else
  float h = shash(gl_FragCoord.xy) * 6.283; for (int i = 0; i < 6; i++) { float a = h + float(i) * 2.39996, q = sqrt((float(i) + .5) / 6.); v += textureLod(tSun, vec3(s.xy + vec2(cos(a), sin(a)) * q * uSunR, z), 0.); } v /= 6.;
#endif
  if (v > 0.) { vec2 g = textureLod(tSunT, s.xy, 0.).rg; v *= mix(1., g.r, step(g.g, s.z)); } return v; }
vec3 sun_(vec3 p, vec3 n, vec3 v, float rough, out vec3 sp){ sp = vec3(0.); float nl = dot(n, uSunD); if (uSunOn < .5 || nl <= 0.) return vec3(0.); vec3 E = uSunC * nl * sunVis(p, n), h = normalize(uSunD + v); sp = E * PI * min(ndf(max(dot(n, h), 0.), max(rough * rough * rough * rough, 4e-5)) * .25, 40.); return E; }
vec3 near_(vec3 p, vec3 n, vec3 v, float rough, out vec3 sp){
  vec3 E = vec3(0.); sp = vec3(0.); float a2 = max(rough * rough * rough * rough, 1e-4);
  if (uPL1.g + uPL1.r > 1e-5) { vec3 d = uPL0.xyz - p; float d2 = dot(d, d) + uPL0.w * uPL0.w; vec3 l = d * inversesqrt(d2); float nl = clamp(dot(n, l) * .92 + .08, 0., 1.) / d2; E += uPL1.rgb * nl; vec3 h = normalize(l + v); sp += uPL1.rgb * min(ndf(max(dot(n, h), 0.), max(a2, .0004)) * .25, 30.) * nl * PI; }
  if (uTo0.w > .001) { vec3 d = uTo0.xyz - p; float d2 = dot(d, d) + .0004; vec3 l = d * inversesqrt(d2); float c = dot(-l, uTo1.xyz); float s = smoothstep(uTo1.w, uTo1.w + .30, c) * (.55 + .45 * smoothstep(.80, .97, c)); float nl = max(dot(n, l), 0.) * s * uTo0.w / d2; vec3 k = vec3(1., .97, .90); E += k * nl; vec3 h = normalize(l + v); sp += k * min(ndf(max(dot(n, h), 0.), max(a2, .0004)) * .25, 30.) * nl * PI; }
  if (uFi1.w > .001) { vec3 d = uFi0.xyz - p; float d2 = dot(d, d) + uFi0.w * uFi0.w; vec3 l = d * inversesqrt(d2); float nl = clamp(dot(n, l) * .85 + .15, 0., 1.) / d2 * smoothstep(100., 40., d2); E += uFi1.rgb * nl; vec3 h = normalize(l + v); sp += uFi1.rgb * min(ndf(max(dot(n, h), 0.), max(a2, .004)) * .25, 8.) * nl * PI; }
#ifndef OWNSUN
  if (uSunOn > .5) { vec3 q; E += sun_(p, n, v, rough, q); sp += q; }
#endif
  return E;
}`;
export const FRAG = /* glsl */`
${common}
#ifndef LITE
#define DETAIL
#endif
uniform vec3 cameraPosition; uniform float uExp; uniform vec2 uRes; uniform float uDark;
uniform sampler2DArray tBC, tBN; uniform sampler2D tD0, tD1; uniform float uGain[16];
#ifdef ATLAS
uniform sampler2D tPaint, tL0, tL1; uniform float uRng; centroid in vec4 vTl; centroid in vec3 vR0, vR1;
#ifndef FLOOR
uniform sampler2D tGrime;
#endif
#else
centroid in vec4 vE0, vE1;
#endif
#ifdef PROP
uniform sampler2DArray tTC, tTN, tLab;
#endif
#ifdef DECAL
uniform sampler2D tPaint;
#endif
#ifndef LITE
uniform samplerCube tEnv; uniform vec3 uEP, uELo, uEHi; uniform float uEnv, uEnvE; uniform sampler2D tRefl; uniform float uReflOn; uniform mat4 uReflM;
${lights}
#endif
${carried}
uniform vec4 uRip[6], uPee[6];
#ifdef FLOOR
uniform sampler2D tFilm; uniform vec4 uFilm;
#endif
#ifdef PROP
uniform sampler2D tScr; uniform float uScr, uEmb;
#endif
in vec3 vP, vL, vN, vLN; in vec2 vUv; centroid in vec4 vMask; centroid in float vAo; flat in vec3 vRnd; flat in vec4 m0, m1, m2, m3; flat in int vId;
out vec4 oC;
uniform mat4 uMdl; uniform vec4 uSwirl;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 tone(vec3 c){   // plain camera response: linear low end, soft shoulder, no grading
  c *= uExp; vec3 x = max(c - .0025, 0.); vec3 y = (x * (x * 1.35 + .08)) / (x * (x * 1.22 + .60) + .13); y = min(y * 1.02, 1.); y = mix(vec3(dot(y, vec3(.3, .59, .11))), y, .96);
  vec2 q = gl_FragCoord.xy / uRes - .5; y *= 1. - dot(q, q) * .34; float g = hash(gl_FragCoord.xy + fract(uTime * 7.13) * 611.) + hash(gl_FragCoord.yx + fract(uTime * 3.7) * 397.) - 1.; vec3 s = mix(y * 12.92, 1.055 * pow(max(y, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, y)); return s + g * (.016 + .022 * (1. - s.g)); }
#ifndef LITE
vec3 env(vec3 p, vec3 r, float rough){ vec3 a = (uEHi - p) / r, b = (uELo - p) / r, f = max(a, b); float d = min(min(f.x, f.y), f.z); vec3 q = p + r * max(d, 0.) - uEP; return textureLod(tEnv, q.xzy * vec3(1., 1., -1.), sqrt(clamp(rough, 0., 1.)) * 0. + rough * 5.6).rgb; }
#endif
#ifdef PROP
vec4 T2(sampler2D t, vec3 p, vec3 w, float s){ vec4 c = vec4(0.); if (w.x > .02) c += texture(t, p.yz * s) * w.x; if (w.y > .02) c += texture(t, p.xz * s + .37) * w.y; if (w.z > .02) c += texture(t, p.xy * s + .71) * w.z; return c; }
#endif
#ifndef LITE
uniform highp sampler2DShadow tSh; uniform mat4 uShM; uniform vec3 uShD; uniform vec4 uHer[9];   // [0] = where she stands, reach, on; then spheres that stand in for her when shading contact
vec2 herShade(vec3 p, vec3 n){
  vec2 d0 = p.xy - uHer[0].xy; float far = dot(d0, d0); if (uHer[0].w < .5 || far > uHer[0].z) return vec2(1.); float fade = 1. - smoothstep(.55, 1., far / uHer[0].z), o = 1.;
  for (int i = 1; i < 9; i++) { vec3 v = uHer[i].xyz - p; float l2 = dot(v, v), r2 = uHer[i].w * uHer[i].w, il = inversesqrt(l2 + 1e-6); o *= 1. - clamp((dot(n, v) * il * .8 + .2) * r2 / max(l2, r2), 0., .92); }
  float k = 0., nl = dot(n, uShD); if (nl > .02) { vec3 s = (uShM * vec4(p + n * .006, 1.)).xyz * .5 + .5; vec2 e = min(s.xy, 1. - s.xy); float in_ = smoothstep(0., .06, min(e.x, e.y)); if (in_ > 0.) { float z = min(s.z - .0012, .9999), r = .0016 + .013 * smoothstep(.05, 1.3, sqrt(far)), h = hash(gl_FragCoord.xy) * 6.283, sh = 0.; for (int i = 0; i < 8; i++) { float a = h + float(i) * 2.39996, q = r * sqrt((float(i) + .5) / 8.); sh += texture(tSh, vec3(s.xy + vec2(cos(a), sin(a)) * q, z)); } k = (1. - sh / 8.) * in_ * smoothstep(.02, .30, nl); } }
  return vec2(mix(1., o, fade), 1. - k * fade); }
#endif
void main(){
  vec3 lp = vL, ln = normalize(vLN), an = abs(ln); vec3 ng = normalize(vN); vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; float px = dist * uDark;   // metres per pixel
#ifdef PROP
  vec3 w = pow(an, vec3(5.)); w /= w.x + w.y + w.z; vec3 dom = step(vec3(.999 * max(an.x, max(an.y, an.z))), an);
#else
  vec3 dom = step(vec3(.999 * max(an.x, max(an.y, an.z))), an); vec3 w = dom;
#endif
  vec2 bp = dom.x > .5 ? lp.yz : dom.y > .5 ? lp.xz : lp.xy;
  vec3 off = vec3(vRnd.y * 3.7, vRnd.z * 5.1, vRnd.x * 2.3);
  vec3 alb = m0.rgb; float rough = m0.a, metal = m1.x, layer = m1.y, H = .5; vec3 dn = vec3(0.);   // dn: normal offset in local space
  float seed = vRnd.x, al = 1.; vec3 emit = vec3(0.);
  // ---- base material
  if (layer > -.5) {
    vec2 q;
#ifdef ATLAS
    if (layer == 7.) q = vec2(vTl.x / max(vTl.x + vTl.y, 1e-4), 1. - vTl.z / max(vTl.z + vTl.w, 1e-4)); else
#endif
    q = (dom.z > .5 && layer == 3. ? bp.yx : bp) * vec2(1., -1.) / m1.z + (layer == 6. || layer == 8. ? off.xy : vec2(0.));
    vec4 b = texture(tBC, vec3(q, layer)); vec3 bc = b.rgb * uGain[int(layer)];
#ifdef DETAIL
    vec4 bn = texture(tBN, vec3(q, layer)); H = bn.b; vec2 t = (bn.rg * 2. - 1.) * m2.y * max(m1.w, .35); dn += dom.x > .5 ? vec3(0., t) : dom.y > .5 ? vec3(t.x, 0., t.y) : vec3(t, 0.);
#endif
    alb *= mix(vec3(1.), bc, m1.w); rough = mix(rough, clamp(rough * (.55 + .9 * b.a), .04, 1.), m1.w);
  }
#ifdef PROP
  int tx = -1;
  if (vId == TEXID) {
    tx = int(vRnd.x * 255. + .5); vec4 c = tx < 11 ? texture(tTC, vec3(vUv, float(tx))) : texture(tLab, vec3(vUv, float(tx - 11))); alb = c.rgb; seed = .5;
    if (tx >= 11) { if (c.a < .5) discard; rough = tx == 11 ? .38 : .5; metal = 0.; }
    else {
      vec4 tn = texture(tTN, vec3(vUv, float(tx))); rough = tn.b; metal = tn.a;
#ifdef DETAIL
      vec3 dpx = dFdx(lp), dpy = dFdy(lp); vec2 dux = dFdx(vUv), duy = dFdy(vUv); vec3 c1 = cross(dpy, ln), c2 = cross(ln, dpx); vec3 T = c1 * dux.x + c2 * duy.x, B = -(c1 * dux.y + c2 * duy.y); float iv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); vec2 t = tn.rg * 2. - 1.; dn += (T * t.x + B * t.y) * iv;
#endif
    }
  }
#endif
#ifdef PROP
  if (vId == SCREENID) { vec3 t = texture(tScr, vUv).rgb; if (vRnd.x < .5) emit = t * uScr; else { alb = t; rough = .36; } }
#endif
  alb *= 1. + m2.w * (seed - .5) * 2.; alb *= mix(vec3(1.), vec3(1.05, 1., .86 + .1 * vRnd.z), min(1., m2.w * 6.) * vRnd.y);
  // ---- shared close-up detail
#ifdef PROP
  vec4 d0 = T2(tD0, lp + off, w, 1.7); 
#ifdef DETAIL
  vec4 d0f = T2(tD0, lp, w, 6.3), d1 = T2(tD1, lp, w, 3.1);
#endif
#else
  vec2 bq = bp + vec2(dom.x * .37, dom.y * .71); vec4 d0 = texture(tD0, bq * 1.13);
#ifdef DETAIL
  vec4 d0f = texture(tD0, bq * 5.1 + .3), d1 = texture(tD1, bq * 2.9);
#endif
#endif
#ifdef LITE
  vec4 d0f = d0, d1 = vec4(.5, .5, .5, 0.);
#endif
  float grunge = d0.g * .62 + d0f.g * .38, chip = d1.b;
#ifdef DETAIL
  float wv = m2.x; if (wv > 0.) {
#ifdef PROP
    vec2 q = T2(tD1, lp + off, w, 2.1).rg * 2. - 1.;
#else
    vec2 q = texture(tD1, bq * 2.3 + vRnd.yz * 7.).rg * 2. - 1.;
#endif
    q *= wv * .055; dn += dom.x > .5 ? vec3(0., q) : dom.y > .5 ? vec3(q.x, 0., q.y) : vec3(q, 0.); }
#endif
  // ---- grime layers
  float dirt = vMask.x * .85, stain = vMask.y, wet = vMask.z, wear = vMask.w, gloss = 0., e = 1.;
  vec4 paint = vec4(0.);
#ifdef ATLAS
  e = min(min(vTl.x, vTl.y), min(vTl.z, vTl.w));
#ifdef FLOOR
  vec4 g = texture(tPaint, vUv); paint = vec4(.028, .026, .024, g.a);
#else
  vec4 g = texture(tGrime, vUv); paint = texture(tPaint, vUv); wear += g.a * .55;
#endif
  dirt += g.r; stain += g.g; gloss = g.b - .5; wet = max(wet, smoothstep(.80, .92, g.b));
#ifdef FLOOR
  float fh = 0.; vec2 fg = vec2(0.); { vec2 q = vP.xy * uFilm.xy; vec4 f0 = texture(tFilm, q); fh = f0.r; if (fh > .01) { vec2 k = uFilm.zw * 1.2; fg = vec2(texture(tFilm, q + vec2(k.x, 0.)).r - texture(tFilm, q - vec2(k.x, 0.)).r, texture(tFilm, q + vec2(0., k.y)).r - texture(tFilm, q - vec2(0., k.y)).r) * .001 / (2. * k / uFilm.xy); float m = smoothstep(.06, .16, fh - .10 * d0f.r); wet = max(wet, m); fh *= m; fg *= m; } }
#endif
  float ed = exp(-e / .0016) * .55 + exp(-e / .0065) * .22; dirt += ed * (.22 + g.r * 1.3) * step(1e-5, e + ed * 0.); wear += exp(-e / .010) * .30 * step(.0001, m3.w - .501);
  if (e < 1e-5) dirt += .22;
#endif
#ifdef DECAL
  paint = texture(tPaint, vUv);
#endif
  // chips and rubbed edges
  float f = layer > -.5 && m1.w < .01 ? H * .55 + chip * .45 : chip; float wa = wear * .52; float wk = smoothstep(.045, -.02, f - wa) * step(.02, wear);
  vec3 wc = m3.rgb; if (layer > -.5 && m1.w < .01) wc *= .55 + .9 * H;
  bool ident = m3.r == m0.r && m3.g == m0.g;
  if (ident) { wk *= .5; wc = alb * .72; }
  alb = mix(alb, wc, wk); rough = mix(rough, m3.w, wk); metal *= 1. - wk * .9;
#ifdef DETAIL
  if (px < .0012 && !ident) { float hh = wk; vec3 dpx = dFdx(lp), dpy = dFdy(lp); vec3 r1 = cross(dpy, ln), r2 = cross(ln, dpx); float det = dot(dpx, r1); dn += sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2) * .0004 / max(abs(det), 1e-12) * smoothstep(.0012, .0004, px); }
#endif
  // paint: alpha is the density of the coat, so soft spray breaks up into droplets when you lean in
#if defined(ATLAS) || defined(DECAL)
  { float a = paint.a, k = smoothstep(.0011, .00035, px); float dr = d0f.r * .75 + d0.r * .25; float c = smoothstep(dr - .13, dr + .13, a * 1.30 - .13); a = mix(a, c, k * (1. - smoothstep(.93, 1., a))); a *= 1. - wk * .92;
#ifndef FLOOR
#ifdef ATLAS
    if (e < 1e-5) a *= .55;
#endif
    a *= 1. - .85 * d0.b * smoothstep(.25, .7, d0f.g);
#endif
#ifdef DECAL
    if (a < .01) discard; alb = paint.rgb * (.92 + .16 * d0f.g); rough = .42; metal = 0.; al = a;
#else
    alb = mix(alb, paint.rgb * (.90 + .2 * d0f.g), a); rough = mix(rough, .40 + .18 * d0f.g, a); metal *= 1. - a;
#ifdef DETAIL
    if (px < .0011) { vec3 dpx = dFdx(lp), dpy = dFdy(lp); vec3 r1 = cross(dpy, ln), r2 = cross(ln, dpx); float det = dot(dpx, r1); dn -= sign(det) * (dFdx(a) * r1 + dFdy(a) * r2) * .000045 / max(abs(det), 1e-12) * k; }
#endif
#endif
  }
#endif
  // yellow-brown absorption, then dirt that settles where the grunge is highest
  dirt *= m2.z; stain = clamp(stain, 0., 1.); float sm = stain * (.55 + .75 * d0.g); alb *= mix(vec3(1.), vec3(.60, .36, .115), clamp(sm, 0., 1.) * .82); rough = mix(rough, max(rough, .34), sm * .5);
  float cov = smoothstep(1.02 - dirt * 1.18 - .30, 1.02 - dirt * 1.18 + .34, grunge); cov = clamp(cov * min(1., dirt * 2.2), 0., 1.); float film = clamp(dirt * .42, 0., .55);
  vec3 dc = mix(vec3(.052, .043, .031), vec3(.115, .098, .070), d0f.g * .8); alb = mix(alb, dc, clamp(cov * .80 + film * .55, 0., .93)); rough = mix(rough, .86, clamp(cov * .85 + film * .35, 0., 1.)); metal *= 1. - cov * .8;
  float smear = d0.a * (.4 + .6 * d0f.a); rough += smear * .13 + d0.b * .10 - gloss * .16; alb += d0.b * .035 * (1. - metal);
#ifdef DETAIL
  { float up = clamp(ng.z, 0., 1.); float fib = d1.a * (up * .8 + .12) * (1. - wet); alb = mix(alb, vec3(.33, .31, .27), fib * .55); rough = mix(rough, .95, fib * .7); }
#endif
  wet = clamp(wet, 0., 1.); alb *= 1. - .42 * wet * (1. - metal); rough = mix(rough, .035, wet); dn *= 1. - wet * .93;
#ifdef FLOOR
  if (fh > .005) { alb *= exp(-fh * vec3(.10, .34, 1.35) * 1.5); dn = mix(dn, vec3(-fg * 1.6, 0.), .9); rough = min(rough, .03 + .25 * (1. - smoothstep(.05, .2, fh))); }
#endif
  if (vId == WATERID || vId == SLUDGEID) { vec2 q = lp.xy * 38.; float sw = length(vP.xy - uSwirl.xy); dn = (1. + uSwirl.z * 26. * exp(-sw * sw * 14.)) * vec3(sin(q.x + uTime * 1.3) + sin(q.y * 1.3 - uTime), cos(q.y - uTime * 1.1) + sin(q.x * .8 + uTime * .7), 0.) * .012;  for (int i = 0; i < 6; i++) { vec4 r = uRip[i]; if (r.w <= 0.) continue; vec2 d = vP.xy - r.xy; float D = length(d), t = uTime - r.z; if (t < 0. || t > 2.5) continue; float ph = (D - t * .19) * 210.; dn.xy += d / max(D, .002) * cos(ph) * exp(-abs(D - t * .19) * 34.) * exp(-t * 2.1) * r.w; } if (vId == WATERID) for (int i = 0; i < 6; i++) { vec4 r = uPee[i]; if (r.w > 0. && distance(vP.xy, r.xy) < r.z) { alb = mix(alb, vec3(.42, .235, .022), clamp(r.w, 0., 1.) * .85); } } }
#ifdef PROP
  if (vId == SKINID) {
    float red = vMask.y, nail = vMask.w; alb = m0.rgb * mix(vec3(1.), vec3(1.10, .74, .70), red * .65); alb *= .86 + .28 * d0.g; alb = mix(alb, alb * vec3(.80, .62, .55), smoothstep(.55, .8, d0f.g) * .25); rough = .46 + .12 * d0f.g;
#ifdef DETAIL
    vec4 q1 = T2(tD1, lp, w, 9.), q2 = T2(tD1, lp + off + .3, w, 23.); vec2 b = (q1.rg + q2.rg * 1.3 - 1.15) * .34; dn = (dom.x > .5 ? vec3(0., b) : dom.y > .5 ? vec3(b.x, 0., b.y) : vec3(b, 0.)) * (1. - nail * .9);
#endif
    if (nail > .5) { alb = vec3(.62, .40, .33); rough = .27; dn *= .1; if (vMask.x > .2) { alb = vec3(.10, .075, .055); rough = .7; } }
  }
  if (vId == EMBERID) { float x = vUv.x + (d0f.g - .5) * .25; float hot = smoothstep(.62, .05, x) * (.35 + .65 * smoothstep(.30, .62, d0f.g + .2 * sin(uTime * 3.1 + lp.y * 2100.))); float crack = smoothstep(.45, .8, d0.g * .5 + d0f.g * .6); emit = vec3(1., .16 + .22 * uEmb, .012 + .05 * uEmb) * hot * (uEmb * 5.5 + .55 * step(.01, uEmb)) * (.4 + crack); alb = mix(vec3(.38, .375, .365), vec3(.035), smoothstep(.16, -.02, vUv.x)) * (.55 + .7 * d0f.g); rough = .96; metal = 0.; }
#endif
  rough = clamp(rough, .03, 1.);
  // ---- normal
#ifdef DETAIL
  vec3 l2 = normalize(ln + dn * mix(1., .25, smoothstep(.002, .012, px))); vec3 n = normalize(ng + mat3(uMdl) * (l2 - ln));
  // bevels go sub-pixel far away: trade their normals for roughness instead of sparkle
  { vec3 fx = dFdx(n), fy = dFdy(n); float va = min(.28, .30 * (dot(fx, fx) + dot(fy, fy))); rough = sqrt(sqrt(clamp(rough * rough * rough * rough + va * va + va * rough * rough, 0., 1.))); }
  if (dot(n, V) < .02) n = normalize(n + V * (.02 - dot(n, V)));
#else
  vec3 n = ng;
#endif
  // ---- light
  vec4 e0, e1;
#ifdef ATLAS
  e0 = texture(tL0, vUv); e1 = texture(tL1, vUv); e0.rgb = pow(e0.rgb, vec3(2.2)) * uRng * vR0; e1.rgb = pow(e1.rgb, vec3(2.2)) * uRng * vR1;
  float ao = vAo; { float o = mix(1., .45 + .55 * ao, .85); e0.rgb *= o; e1.rgb *= o; }
#else
  e0 = vE0; e1 = vE1; float ao = vAo;
#endif
  vec3 F0 = mix(vec3(.042), alb, metal), kd = alb * (1. - metal);
#ifdef LITE
  vec3 E = e0.rgb + e1.rgb * uFl; vec3 sx; E += near_(vP, n, V, .6, sx); vec3 c = E * (kd + F0 * .9) + emit;
  oC = vec4(clamp(c, 0., 4.), 1.);
#ifdef DECAL
  oC.a = al;
#endif
#else
  vec4 La; vec3 S0, S1; lamps(vP, ng, n, V, rough, La, S0, S1);
  float l0 = dot(e0.rgb, vec3(.3, .5, .2)), l1 = dot(e1.rgb, vec3(.3, .5, .2)); float v0 = clamp(l0 * e0.a / max(La.x, 1e-4), 0., 1.15), v1 = clamp(l1 * e1.a / max(La.y, 1e-4), 0., 1.15);
  float g0 = clamp(La.z / max(La.x, 1e-3), 0., 2.6), g1 = clamp(La.w / max(La.y, 1e-3), 0., 2.6); if (La.x < 1e-3) g0 = 1.; if (La.y < 1e-3) g1 = 1.;
  float hemi = .82 + .18 * (.5 + .5 * n.z) / (.5 + .5 * ng.z + .05);
  vec3 E = e0.rgb * mix(min(hemi, 1.1), g0, e0.a) + e1.rgb * mix(min(hemi, 1.1), g1, e1.a) * uFl;
  vec2 hs = herShade(vP, ng); E *= hs.x * mix(.42, 1., hs.y); S0 *= hs.y; S1 *= hs.y;
  float nv = clamp(dot(n, V), .001, 1.); vec4 r4 = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a4 = min(r4.x * r4.x, exp2(-9.28 * nv)) * r4.x + r4.y; vec2 ab = vec2(-1.04, 1.04) * a4 + r4.zw; vec3 Fr = F0 * ab.x + ab.y;
  vec3 R = reflect(-V, n); float so = clamp(pow(nv + ao, exp2(-16. * rough - 1.)) - 1. + ao, 0., 1.); so *= smoothstep(-.12, .12, dot(R, ng));
  so *= mix(.3, 1., hs.x); vec3 Et = e0.rgb + e1.rgb * uFl; float lum = dot(Et, vec3(.3, .5, .2)); vec3 ev = env(vP, R, rough); float loc = mix(1., clamp(lum / uEnvE, .05, 1.6), .35 + .5 * rough); vec3 spec = ev * uEnv * loc;
#ifdef FLOOR
  if (uReflOn > .5) { vec4 q = uReflM * vec4(vP, 1.); vec2 s = q.xy / q.w; s += (n.xy - ng.xy) * vec2(.35, .35); float sp = rough * .055; vec3 rf = vec3(0.); float h = hash(gl_FragCoord.xy) * 6.283; vec2 a = vec2(cos(h), sin(h)) * sp; if (rough < .07) rf = texture(tRefl, s).rgb; else rf = (texture(tRefl, s + a).rgb + texture(tRefl, s - a).rgb + texture(tRefl, s + a.yx * vec2(-.6, .6)).rgb + texture(tRefl, s + a.yx * vec2(.6, -.6)).rgb) * .25; spec = mix(rf, spec, smoothstep(.30, .55, rough)); so = max(so, .75); }
#endif
  vec3 sx, Ex = near_(vP, n, V, rough, sx);
  if (vId == SKINID) { vec3 w3 = clamp(vec3(g0, g0, g0) * vec3(.86, .97, 1.) + vec3(.20, .05, .0), 0., 2.6); E *= w3 / max(w3.g, .2); }
  vec3 c = (E + Ex) * kd + emit + sx * mix(F0, vec3(1.), .04) * so + spec * Fr * so + (S0 * v0 + S1 * v1 * uFl) * mix(F0, vec3(1.), pow(1. - nv, 5.) * (1. - rough) * .6) * smoothstep(0., .25, ao + .15);
  oC = vec4(tone(c), 1.);
#ifdef DECAL
  oC.a = al;
#endif
#endif
}`;
export const MIRROR = { v: /* glsl */`
${common}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix, uReflM; uniform vec3 uLo; uniform float uS; uniform vec4 uAt; uniform vec3 uAt2; in vec4 pos; in vec2 nrm; out vec3 vP, vN; out vec4 vR; out vec2 vUv;
vec3 oct(vec2 e){ vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); if (v.z < 0.) v.xy = (1. - abs(v.yx)) * vec2(v.x >= 0. ? 1. : -1., v.y >= 0. ? 1. : -1.); return normalize(v); }
void main(){ vec3 p = pos.xyz * (uS / 65535.) + uLo; vP = p; vN = oct(nrm); vR = uReflM * vec4(p, 1.); vec2 q = uAt.w > .5 ? vec2(uAt.x + (uAt2.y - p.z) * uAt.z, uAt.y + p.y * uAt.z) : vec2(uAt.x + p.y * uAt.z, uAt.y + p.z * uAt.z); vUv = vec2(q.x / 8192., 1. - q.y / 4096.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
f: /* glsl */`
${common}
uniform vec3 cameraPosition; uniform float uExp; uniform vec2 uRes; uniform float uDark; uniform sampler2D tRefl, tD0, tD1, tPaint, tGrime, tL0, tL1; uniform vec2 uVp; uniform float uRng; in vec3 vP, vN; in vec4 vR; in vec2 vUv; out vec4 oC;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
//TONE
void main(){
  vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; float px = dist * uDark; vec3 n = normalize(vN); vec2 s = vR.xy / vR.w; float edge = 0.;
  vec2 y = vec2(vP.y, vP.z); vec4 d0 = texture(tD0, y * 1.1 + .2), d1 = texture(tD0, y * 4.7), m = texture(tD1, y * 2.6), g = texture(tGrime, vUv), p = texture(tPaint, vUv);
  s += n.yz * vec2(.55, .55) + (m.rg - .5) * .0035;   // shards sit at slightly different angles, glass is not flat
  float haze = clamp(.10 + g.r * .9 + d0.a * .35 + d1.a * .15, 0., 1.); float b = haze * .010; float h = hash(gl_FragCoord.xy) * 6.283; vec2 a = vec2(cos(h), sin(h)) * b; vec3 r = (texture(tRefl, clamp(s, vec2(.001), uVp)).rgb * 2. + texture(tRefl, clamp(s + a, vec2(.001), uVp)).rgb + texture(tRefl, clamp(s - a, vec2(.001), uVp)).rgb) * .25; r *= vec3(.80, .845, .82);
  vec3 E = pow(texture(tL0, vUv).rgb, vec3(2.2)) + pow(texture(tL1, vUv).rgb, vec3(2.2)) * uFl; E = max(E * uRng, vec3(.10, .10, .09));
  // silver eaten away from the rims and in freckles
  float ry = min(abs(fract((vP.y - 1.) / 1.28) - .0) * 1.28, 10.); vec2 q = vec2(min(mod(vP.y - 1., 1.30), 1.24 - mod(vP.y - 1., 1.30)), min(vP.z - 1.14, 1.90 - vP.z)); float rim = max(exp(-max(q.x, 0.) / .035), exp(-max(q.y, 0.) / .05) * (vP.z < 1.4 ? 1.2 : .7)); float ds = smoothstep(.06, -.05, m.b * .7 + d0.g * .3 - rim * .60); float fr = smoothstep(.985, .998, d1.r) * smoothstep(.55, .8, d0.g);
  ds = clamp(ds + fr * .8, 0., 1.); vec3 c = mix(r, vec3(.030, .024, .018) * E * 2., ds * .92);
  float dirt = clamp(g.r * 1.1 + d0.a * .16 + smoothstep(.72, .95, d1.g) * .10 * (1. + rim * 2.), 0., 1.); c = mix(c, E * vec3(.36, .33, .27), dirt * .34 + d0.b * .30); c = mix(c, E * vec3(.45, .33, .13), g.g * .16);
  float k = smoothstep(.0011, .00035, px), al = p.a, dr = d1.r; al = mix(al, smoothstep(dr - .13, dr + .13, al * 1.3 - .13), k * (1. - smoothstep(.93, 1., al))); c = mix(c, p.rgb * E, al * .96);
  // the painted coat casts a faint double in the silver
  float al2 = texture(tPaint, vUv + vec2(.0004, .0008)).a; c *= 1. - .35 * al2 * (1. - al);
  float fre = pow(1. - max(dot(n, V), 0.), 5.); c = mix(c, r, fre * .5); oC = vec4(tone(c), 1.);
}` };
MIRROR.f = MIRROR.f.replace('//TONE', FRAG.slice(FRAG.indexOf('vec3 tone('), FRAG.indexOf('#ifndef LITE\nvec3 env(')));
const hashS = 'float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\n';
export const TONE = 'uniform float uExp; uniform vec2 uRes;\n' + hashS + FRAG.slice(FRAG.indexOf('vec3 tone('), FRAG.indexOf('#ifndef LITE\nvec3 env('));
export const COMMON = common, VOLUME = volume, LIGHTS = lights, CARRIED = carried;
export const TUBE = { v: /* glsl */`${common}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 uLo; uniform float uS; in vec4 pos; in vec2 nrm; out vec3 vP; void main(){ vP = pos.xyz * (uS / 65535.) + uLo; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
f: /* glsl */`${common}
uniform vec3 uC; uniform vec4 uA, uB; uniform float uI, uLin, uExp; in vec3 vP; out vec4 oC;
void main(){ vec3 d = uB.xyz - uA.xyz; float L = length(d), t = dot(vP - uA.xyz, d) / (L * L), e = min(t, 1. - t) * L; float k = smoothstep(.0, .10, e) * .8 + .2 * smoothstep(-.01, .03, e); vec3 c = mix(uC * vec3(.9, .55, .28) * .25, uC, k); float bs = smoothstep(.055, .02, e); c *= 1. - .9 * bs * .8; c *= uI; if (uLin > .5) { oC = vec4(min(c, vec3(12.)), 1.); return; } c = 1. - exp(-c * uExp * .35); oC = vec4(pow(c, vec3(1. / 2.2)), 1.); }` };
export const GLOW = { v: /* glsl */`${common}
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uP; uniform vec2 uSz; in vec3 position; out vec2 q; void main(){ q = position.xy; vec4 v = viewMatrix * vec4(uP, 1.); v.xyz *= 1. - .10 / max(length(v.xyz), .2); v.xy += position.xy * uSz; gl_Position = projectionMatrix * v; }`,
f: /* glsl */`${common}
uniform vec3 uC; uniform float uI; in vec2 q; out vec4 oC; void main(){ float r = length(q); float a = exp(-r * r * 9.) * .5 + exp(-r * 5.) * .35 * smoothstep(1., .5, r); oC = vec4(uC * a * uI, 0.); }` };
export const WATER = { v: /* glsl */`${common}
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uA; uniform float uH, uR, uFlow; uniform vec3 cameraPosition; in vec3 position, normal; out vec3 vN, vP; out float vT;
void main(){ float t = 1. - position.y; float neck = mix(1.25, .62, sqrt(t)); float w = sin(t * 23. - uTime * 31.) * .10 + sin(t * 61. - uTime * 47.) * .06; vec3 p = uA + vec3(position.x * uR * neck * (1. + w), position.z * uR * neck * (1. - w), -t * uH); p.xy += vec2(sin(uTime * 3.1 + t * 4.), cos(uTime * 2.3 + t * 5.)) * .0009 * t; p.x += .018 * (1. - (1. - t) * (1. - t)); vN = normalize(vec3(normal.x, normal.z, w * 1.6)); vP = p; vT = t; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
f: /* glsl */`${common}
uniform vec3 cameraPosition; uniform float uE, uExp; in vec3 vN, vP; in float vT; out vec4 oC;
void main(){ vec3 V = normalize(cameraPosition - vP), n = normalize(vN); float nv = abs(dot(n, V)); float f = .02 + .98 * pow(1. - nv, 4.); vec3 r = reflect(-V, n); float sp = smoothstep(.55, .95, r.z) * .9 + smoothstep(.2, .6, abs(sin(vP.z * 420. + uTime * 50.) * n.y)) * .16; float a = clamp(f * .8 + sp + .10, 0., .92); vec3 c = vec3(.75, .8, .78) * (f * .6 + sp * 1.6 + .12) * uE * uExp * .8; oC = vec4(pow(c / (1. + c), vec3(1. / 2.2)), a); }` };
export const SHADOW = { v: /* glsl */`${common}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position; out vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`,
f: /* glsl */`${common}
uniform float uA; in vec2 q; out vec4 oC; void main(){ float r = length(q); oC = vec4(vec3(1. - uA * pow(max(0., 1. - r), 1.6)), 1.); }` };

export const SUNVS = sunvs;
export const INK = { v: /* glsl */`${common}
${sunvs}uniform vec3 uSunD; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; ${volume}
in vec3 position; in vec4 iP, iN, iC; out vec2 q; out vec3 vS, vE, vN, vW; flat out vec3 vK;
void main(){ vec3 n = normalize(iN.xyz), t = iC.xyz - n * dot(iC.xyz, n); t = dot(t, t) > 1e-6 ? normalize(t) : normalize(cross(n, abs(n.z) < .9 ? vec3(0., 0., 1.) : vec3(1., 0., 0.))); vec3 b = cross(n, t); q = position.xy * 1.15; vec3 p = iP.xyz + (t * q.x + b * q.y) * iP.w; vS = p; vec4 W = modelMatrix * vec4(p, 1.); vW = W.xyz; vN = normalize(mat3(modelMatrix) * n); vE = vol(vW, vN, 0.) + vol(vW, vN, 1.) * uFl; if (uSunOn > .5) vE += uSunC * max(dot(vN, uSunD), 0.) * sunAt(vW + vN * .02); vK = vec3(iN.w, iC.w, iP.w); gl_Position = projectionMatrix * viewMatrix * W; }`,
f: /* glsl */`${common}
uniform sampler2D tD0; uniform float uLin, uDark; ${TONE}
uniform vec3 cameraPosition; in vec2 q; in vec3 vS, vE, vN, vW; flat in vec3 vK; out vec4 oC;
void main(){ float r = length(q), f = max(fwidth(r), .10); float a = 1. - smoothstep(1. - f, 1. + f * .3, r); if (a <= 0.) discard; vec3 an = abs(vN); vec2 s = an.x > an.y && an.x > an.z ? vS.yz : an.y > an.z ? vS.xz : vS.xy; float g = texture(tD0, s * 5.7).g * .6 + texture(tD0, s * 17.).g * .4;
  float dry = smoothstep(.62 - .34 * (1. - vK.y), .72, g + .14 * r) * (1. - vK.y * .72); a *= mix(1., .10, dry); a *= .80 + .16 * vK.y;
  vec3 V = normalize(cameraPosition - vW); float fr = pow(1. - abs(dot(V, vN)), 3.); vec3 alb = vK.x > .001 ? vec3(vK.x) : vec3(.0075, .0072, .0095); vec3 c = vE * (alb + (vK.x > .001 ? 0. : .012 + .10 * fr)); oC = vec4((uLin > .5 ? c : tone(c)) * a, a); }` };

// ---- liquids
const wetFrag = /* glsl */`
uniform vec3 cameraPosition; uniform float uLin, uDark, uEnv; uniform samplerCube tEnv; uniform vec3 uEP, uELo, uEHi; uniform vec4 uRoom;
${lights.replace('uniform vec4 uRoom;', '')}
${carried}
vec3 env(vec3 p, vec3 r, float rough){ vec3 a = (uEHi - p) / r, b = (uELo - p) / r, f = max(a, b); float d = min(min(f.x, f.y), f.z); vec3 q = p + r * max(d, 0.) - uEP; return textureLod(tEnv, q.xzy * vec3(1., 1., -1.), rough * 5.6).rgb; }
vec3 glint(vec3 p, vec3 n, vec3 V, float rough){ vec4 E; vec3 a, b, c; lamps(p, n, n, V, rough, E, a, b); near_(p, n, V, rough, c); return (a + b * uFl + c) * .06; }
vec4 body(vec3 p, vec3 n, vec3 V, vec3 tint){ float nv = max(dot(n, V), 0.), f = .02 + .98 * pow(1. - nv, 5.); vec3 rr = refract(-V, n, 1. / 1.33); vec3 c = env(p, rr, .12) * uEnv * tint * 1.55 * (1. - f) + env(p, reflect(-V, n), .02) * uEnv * f + glint(p, n, V, .10); return vec4(c, clamp(.62 + f, 0., 1.)); }
`;
export const JET = { v: /* glsl */`${common}
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float uDark; in vec3 position, vel; in vec4 par; out vec3 vP, vS, vA; out vec3 q;
void main(){ vec3 V = cameraPosition - position; float d = length(V); vec3 a = normalize(vel), s = normalize(cross(a, V)); float r = max(par.z, d * uDark * .55); vS = s; vA = a; q = vec3(par.x * 1.9, par.y, par.w); vP = position + s * par.x * 1.9 * r; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
f: /* glsl */`${common}
${TONE} ${wetFrag}
in vec3 vP, vS, vA, q; out vec4 oC;
void main(){ float k = smoothstep(.09, .30, q.z) * 1.22, w = 6.28318 * q.y / .0165 + .7 * sin(q.y * 71.) , pr = 1. + k * cos(w); pr *= mix(1., .80, k * .5); float x = q.x / max(pr, .001); float aa = fwidth(q.x) * 1.2 + .05; float cov = smoothstep(pr + aa * .5, pr - aa * .5, abs(q.x)); if (pr <= .02 || cov <= .01) discard; x = clamp(x, -.985, .985);
  vec3 V = normalize(cameraPosition - vP), n = normalize(vS * x + cross(vS, vA) * sign(dot(cross(vS, vA), V)) * sqrt(1. - x * x) + vA * k * sin(w) * .55); vec4 c = body(vP, n, V, vec3(1., .84, .34)); oC = vec4((uLin > .5 ? c.rgb : tone(c.rgb)) * c.a * cov, c.a * cov); }` };
export const DROPS = { v: /* glsl */`${common}
uniform mat4 viewMatrix, projectionMatrix; uniform float uDark; in vec3 position; in vec4 par; out vec3 vP; out vec4 vK; flat out float vR;
void main(){ vP = position; vK = par; vec4 v = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; float px = par.x * 2.3 / (max(-v.z, .02) * uDark); vR = px; gl_PointSize = clamp(px, 1.3, 220.); }`,
f: /* glsl */`${common}
${TONE} ${wetFrag}
uniform mat4 viewMatrix; in vec3 vP; in vec4 vK; flat in float vR; out vec4 oC;
void main(){ vec2 q = (gl_PointCoord * 2. - 1.) * 1.15; q.y = -q.y; float r = length(q); float cov = (1. - smoothstep(1. - 2. / max(vR, 2.), 1.02, r)) * min(1., vR * .9); if (cov <= .01) discard; if (vK.y > 1.5) { float g = vK.y - 2.; vec3 c = vec3(g) * .2; oC = vec4((uLin > .5 ? c : tone(c)) * cov, cov); return; } if (vK.y > .5) { vec3 c = mix(vec3(1., .22, .03), vec3(1., .75, .35), vK.z) * vK.z * 6.; c = uLin > .5 ? c : 1. - exp(-c * 1.4); oC = vec4(c * cov, cov * .4); return; }
  vec3 n = vec3(q, sqrt(max(0., 1. - r * r))) * mat3(viewMatrix); vec3 V = normalize(cameraPosition - vP); vec4 c = body(vP, normalize(n), V, vec3(1., .86, .42)); if (vK.w > .5) { float ring = smoothstep(.55, .95, r); c.a = mix(.10, .75, ring); c.rgb = mix(c.rgb, c.rgb * 1.3 + .02, ring); } oC = vec4((uLin > .5 ? c.rgb : tone(c.rgb)) * c.a * cov, c.a * cov); }` };
export const TRAIL = { v: /* glsl */`${common}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; ${volume} in vec3 position, nor, sid; in vec4 par; out vec3 vP, vN, vS, vE; out vec4 k; out vec2 q;
void main(){ vec3 p = position + sid * par.x * par.y; vP = p; vN = nor; vS = sid; k = par; q = vec2(par.x, par.w); vE = vol(p, nor, 0.) + vol(p, nor, 1.) * uFl; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
f: /* glsl */`${common}
${TONE} ${wetFrag}
uniform sampler2D tD0; uniform float uDisc; in vec3 vP, vN, vS, vE; in vec4 k; in vec2 q; out vec4 oC;
void main(){ float age = uTime - k.z, dry = exp(-max(age, 0.) / 26.); vec3 s = vP; float nz = texture(tD0, (abs(vN.z) > .6 ? s.xy : abs(vN.x) > .6 ? s.yz : s.xz) * 6.).g; float u = q.x, edge = uDisc > .5 ? length(q) + (nz - .5) * .35 : abs(u) + (nz - .5) * .22; float cov = smoothstep(1.0, .80, edge) * smoothstep(.02, .25, dry); if (cov < .01) discard; float wet = smoothstep(.12, .6, dry);
  vec3 T = cross(vN, vS); float tl = uDisc > .5 ? .05 + .55 * pow(clamp(edge, 0., 1.), 5.) : .55 + .9 * edge; vec3 n = normalize(vN + (vS * u + (uDisc > .5 ? T * q.y : T * 0.)) * tl * wet); vec3 V = normalize(cameraPosition - vP); float nv = max(dot(n, V), 0.), f = .02 + .98 * pow(1. - nv, 5.); vec3 c = env(vP, reflect(-V, n), .04) * uEnv * f * 1.2 + glint(vP, n, V, .11); c *= wet; float a = (.13 + .16 * wet) * cov * (uDisc > .5 ? .8 : 1.); vec3 body_ = vE * vec3(.34, .20, .03); vec3 o = uLin > .5 ? body_ * a + c * cov : tone(body_) * a + (tone(c + .004) - tone(vec3(.004))) * cov * (uDisc > .5 ? .55 : 1.); oC = vec4(max(o, 0.), a); }` };
const quadV = /* glsl */`in vec3 position; out vec2 uv; void main(){ uv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
export const GROUND = { v: /* glsl */`uniform vec3 uLo; uniform float uS; uniform vec2 uRm; in vec4 pos; out float h; void main(){ vec3 p = pos.xyz * (uS / 65535.) + uLo; h = p.z * 1000.; gl_Position = vec4(p.xy / uRm * 2. - 1., .5 - p.z * 4., 1.); }`, f: `precision highp float; in float h; out vec4 o; void main(){ o = vec4(h, 0., 0., 1.); }`,
  bv: /* glsl */`uniform vec4 uB; uniform vec2 uRm; in vec3 position; void main(){ vec2 p = mix(uB.xy, uB.zw, position.xy * .5 + .5); gl_Position = vec4(p / uRm * 2. - 1., 0., 1.); }`, bf: `precision highp float; out vec4 o; void main(){ o = vec4(60., 0., 0., 1.); }` };
export const FILM = { v: quadV, f: /* glsl */`precision highp float; uniform sampler2D tF, tB, tD0; uniform vec2 uPx, uRm; uniform vec4 uD[8]; in vec2 uv; out vec4 o; float h, b, z;
float nz(vec2 p){ return texture(tD0, p * uRm * 2.3).g; }
float fl(vec2 d){ vec2 p = uv + d * uPx; float hn = texture(tF, p).r, bn = texture(tB, p).r, s = h + b, sn = hn + bn; bool out_ = s > sn; float up = out_ ? h : hn, rc = out_ ? hn : h, pin = rc > .03 ? .06 : .26 + .62 * (out_ ? nz(p) : z); float m = smoothstep(pin, pin + .45, up); return clamp((sn - s) * .22 * m, -h * .235, hn * .235); }
void main(){ h = texture(tF, uv).r; b = texture(tB, uv).r; z = nz(uv); float n = h + fl(vec2(1., 0.)) + fl(vec2(-1., 0.)) + fl(vec2(0., 1.)) + fl(vec2(0., -1.)); if (b < 40.) for (int i = 0; i < 8; i++) if (uD[i].w > 0.) { float d = distance(uv * uRm, uD[i].xy) / uD[i].z; n += uD[i].w * exp(-d * d * 2.); } o = vec4(clamp(n, 0., 9.), 0., 0., 1.); }` };
// ---- smoke and fire
export const SMOKE = { v: /* glsl */`${common}
${sunvs}uniform mat4 viewMatrix, projectionMatrix; uniform float uDark; uniform vec4 uPL0, uPL1; ${volume} in vec4 position; out float vA, vH; out vec3 vC; flat out vec2 vO;
void main(){ float s = floor(position.w) * 1e-4, a = fract(position.w); vec3 p = position.xyz; vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; float d = max(-v.z, .02), px = s * 2.6 / (d * uDark); gl_PointSize = clamp(px, 1.5, 380.); vA = a * min(1., px * px / 2.25) * smoothstep(.05, .22, d); vec3 E = vol(p, vec3(0., 0., 1.), 0.) + vol(p, vec3(0., 0., 1.), 1.) * uFl; E = E * .75 + .25 * (vol(p, vec3(1., 0., 0.), 0.) + vol(p, vec3(-1., 0., 0.), 0.)); vec3 L = uPL0.xyz - p; E += uPL1.rgb / (dot(L, L) + .002) * .5; if (uSunOn > .5) E += uSunC * .42 * sunAt(p); vC = E; vO = fract(position.xy * 91.7 + float(gl_VertexID) * .37); vH = s; }`,
f: /* glsl */`${common}
uniform float uLin; uniform sampler2D tD0; ${TONE} in float vA, vH; in vec3 vC; flat in vec2 vO; out vec4 oC;
void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r2 = dot(q, q); if (r2 > 1.) discard; float g = exp(-r2 * 3.4) * (1. - r2 * r2); float n = texture(tD0, vO + q * vH * .9).g; g *= mix(1., .35 + 1.3 * n, smoothstep(.008, .03, vH)); float a = clamp(vA * g, 0., .9); vec3 c = vC * vec3(.80, .83, .88); c = uLin > .5 ? c : tone(c); float dz = (hash(gl_FragCoord.xy + vO * 517.) - .5) / 255.; oC = vec4(max(c * a + dz, 0.), max(a + dz, 0.)); }` };
export const FLAME = { v: /* glsl */`${common}
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uP, uBend; uniform float uH; in vec3 position; out vec2 q; void main(){ q = vec2(position.x, position.y * .5 + .5); vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 up = vec3(0., 0., 1.); vec3 p = uP + R * position.x * uH * .36 + up * (q.y * 1.12 - .06) * uH + uBend * q.y * q.y * uH; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
f: /* glsl */`${common}
uniform float uA; in vec2 q; out vec4 oC;
void main(){ float y = (q.y * 1.12 - .06); float t = uTime; float sway = (sin(y * 7. - t * 13.) * .10 + sin(y * 15. - t * 23. + 1.) * .05) * y; float x = (q.x + sway) * 1.0; float w = .60 * pow(clamp(y, 0., 1.), .34) * pow(clamp(1. - y, 0., 1.), .72) * (1. + .06 * sin(t * 17.) * y); float d = abs(x) / max(w, .001); float in_ = smoothstep(1.05, .70, d) * step(0., y) * step(y, 1.); if (in_ < .004) discard;
  float core = smoothstep(.95, .15, d); float blue = smoothstep(.34, .02, y) * smoothstep(.25, .95, d + .25); float dark = smoothstep(.26, .08, y) * smoothstep(.7, .0, d); vec3 body = mix(vec3(1., .30, .03), vec3(1., .74, .30), core) * (.8 + 2.6 * core * smoothstep(.10, .42, y) * smoothstep(1., .72, y)); vec3 c = body * (1. - dark * .82) * smoothstep(-.02, .30, y) + vec3(.05, .16, .85) * blue * .8; c *= in_ * uA; oC = vec4(1. - exp(-c * 1.6), in_ * uA * .35 * (1. - dark)); }` };
