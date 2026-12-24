// Uber shader for the station, trains, decals and glass. Lighting is baked in Cycles (js never adds fake ambient):
//   steady light + 3-lobe directional response + separate layers for train light and flickering tubes,
//   specular from box-projected probes captured in the running scene, planar reflections on the floor you stand on.
export const NPROBE = 21;

const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2D;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
`;

export const VERT = /* glsl */`
${COMMON}
in vec3 position; in vec3 aN; in vec2 aUv, aLm; in vec4 aC, aM;
uniform vec4 uQ; uniform vec3 uUv; uniform vec4 uDoor;
out vec3 vW, vN, vNl, vLo, vM; out vec2 vUv, vLm; out vec4 vC;
void main() {
  vec3 p = position;
#ifdef TRAIN
  float a = aM.z, o = a < .5 ? 0. : a < 1.5 ? -uDoor.x : a < 2.5 ? uDoor.x : a < 3.5 ? -uDoor.y : a < 4.5 ? uDoor.y : 0.;
  p.x += o * .6 / uQ.w;
#endif
  vec4 w = modelMatrix * vec4(p, 1.);
  vW = w.xyz; vNl = aN; vN = mat3(modelMatrix) * aN; vLo = p * uQ.w + uQ.xyz;
  vUv = aUv * uUv.x; vLm = aLm; vC = aC; vM = vec3(aM.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const LIB = /* glsl */`
const float SQ23 = .81649658, SQ16 = .40824829, SQ12 = .70710678, SQ13 = .57735027;
float sat(float x) { return clamp(x, 0., 1.); }
float lum(vec3 c) { return dot(c, vec3(.2627, .678, .0593)); }
vec3 dec(vec3 v) { return max(exp2(v * 12. - 8.) - .00390625, 0.); }
vec3 lin(vec3 c) { return c * (c * (c * .305306011 + .682171111) + .012522878); }
float h11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
vec3 h32(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float cov(vec2 e, float s) { return smoothstep(e.x - 3., e.x + 5., s) * (1. - smoothstep(e.y - 5., e.y + 3., s)); }

// ------------------------------------------------------------------ probes (octahedral, 5 roughness levels in one atlas)
vec2 octE(vec3 d) { d /= abs(d.x) + abs(d.y) + abs(d.z); vec2 p = d.y >= 0. ? d.xz : (1. - abs(d.zx)) * vec2(d.x >= 0. ? 1. : -1., d.z >= 0. ? 1. : -1.); return p * .5 + .5; }
vec3 pTap(int i, vec2 o, float l) {
  float s = 256. / exp2(l), y = 512. - 512. / exp2(l);
  vec2 cell = vec2(float(i - (i / 7) * 7) * 256., float(i / 7) * 496.);
  return textureLod(uPA, (cell + vec2(0., y) + 1. + o * (s - 2.)) / vec2(1792., 1488.), 0.).rgb;
}
vec3 pLod(int i, vec3 d, float r) { float l = 4. * pow(sat(r / .9), .714), a = floor(l); vec2 o = octE(d); return mix(pTap(i, o, a), pTap(i, o, min(a + 1., 4.)), l - a); }
vec3 boxR(vec3 P, vec3 R, vec3 lo, vec3 hi, vec3 c) {
  vec3 iv = 1. / (R + vec3(1e-5) * (step(0., R) * 2. - 1.)), t = max((lo - P) * iv, (hi - P) * iv); float k = max(min(min(t.x, t.y), t.z), 0.); return P + R * k - c;
}
struct PR { vec3 s; float e; };
PR probe1(int i, vec3 P, vec3 R, vec3 N, float r, vec3 lo, vec3 hi) {
  PR o; vec3 c = uPP[i].xyz, d = boxR(clamp(P, lo + .01, hi - .01), R, lo, hi, c); o.s = pLod(i, normalize(mix(d, R, r * r)), r); o.e = lum(pTap(i, octE(N), 4.)); return o;
}
PR probe(vec3 P, vec3 R, vec3 N, float r) {
  vec3 lo, hi; int i0, n; float f = 0.; 
  if (P.y < -5.6) {                                                                    // Flushing platform: symmetric, one set for both halves
    if (P.z < 0.) { P.z = -P.z; R.z = -R.z; N.z = -N.z; }
    lo = vec3(-7.25, -10.4, -80.); hi = vec3(7.25, -6.1, 80.); i0 = 7; n = 4; f = (P.z - 11.43) / 22.86;
  } else if (P.y < -1.9 && abs(P.x) < 9. && !(P.y > -1.95)) {                          // 41 St lower mezzanine and passage
    if (P.z < 0.) { P.z = -P.z; R.z = -R.z; N.z = -N.z; } n = 1;
    if (P.z > 11.95) { i0 = 16; lo = vec3(-1.8, -4.6, 11.); hi = vec3(1.8, -2.35, 30.1); } else { i0 = 15; lo = vec3(-8.55, -4.6, -12.); hi = vec3(5.05, -2.2, 12.); }
  } else if (P.y > 3.9) {                                                              // upper mezzanine
    if (P.z < 0.) { P.z = -P.z; R.z = -R.z; N.z = -N.z; } n = 1;
    if (P.x > 36.6) { i0 = 17; lo = vec3(36., 4.4, 5.5); hi = vec3(50., 11.6, 8.5); } else { i0 = 11; n = 4; lo = vec3(-36.6, 4.42, -10.97); hi = vec3(36.7, 7., 10.97); f = (P.x + 27.) / 18.; }
  } else {
    if (P.z < 0.) { P.z = -P.z; R.z = -R.z; N.z = -N.z; }
    lo = vec3(-90., -1.4, -1.); hi = vec3(90., 3.2, 13.72); i0 = 0; n = 7; f = (P.x + 68.58) / 22.86;
  }
  f = clamp(f, 0., float(n - 1)); float a = min(floor(f), float(max(n - 2, 0))), k = smoothstep(.3, .7, f - a);
  PR u = probe1(i0 + int(a), P, R, N, r, lo, hi); if (n == 1) return u;
  PR v = probe1(i0 + int(a) + 1, P, R, N, r, lo, hi); u.s = mix(u.s, v.s, k); u.e = mix(u.e, v.e, k); return u;
}
vec2 envB(float r, float nv) { vec4 a = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float b = min(a.x * a.x, exp2(-9.28 * nv)) * a.x + a.y; return vec2(-1.04, 1.04) * b + a.zw; }

// ------------------------------------------------------------------ haze: only the lit part of the ray scatters light
vec3 haze(vec3 c, vec3 dir, float dist, float a) {
  float d = min(dist, 260.), ext = exp(-d * uHazeK);
  float t0 = 0., t1 = d;                                                              // clip ray to the lit station length
  bool fl = uEye.y < -5.6; float p = fl ? uEye.z : uEye.x, q = fl ? dir.z : dir.x, H = 84.;
  if (abs(q) > 1e-4) { float x0 = (-H - p) / q, x1 = (H - p) / q; t0 = max(t0, min(x0, x1)); t1 = min(t1, max(x0, x1)); } else if (abs(p) > H) t1 = t0;
  float w = max(exp(-t0 * uHazeK) - exp(-max(t1, t0) * uHazeK), 0.);
  vec3 o = c * ext + uHz * w * a;
  for (int i = 0; i < 2; i++) if (uHP[i].w > 0.) {
    vec3 Q = uEye - uHP[i].xyz; float b = dot(dir, Q), cc = 1. / sqrt(max(dot(Q, Q) - b * b, .02)), g = cc * (atan((d + b) * cc) - atan(b * cc));
    vec3 m = Q + dir * clamp(-b, 0., d); float cn = dot(normalize(m + uHD[i] * .6), uHD[i]); o += vec3(1., .94, .82) * uHP[i].w * a * .00007 * g * smoothstep(-.35, .9, cn);
  }
  return o;
}

// irradiance from the lit window strip of a passing train: form factor of a long band, broken up by the posts between windows
float windows(float lat, float y, vec2 n, float s, vec2 ext) {
  float d = abs(lat) - 1.33; if (d < 0. || s < ext.x || s > ext.y) return 0.; float x = s - ext.x, k = abs(fract(x / 15.65) - .5) * 15.65;
  vec2 A = normalize(vec2(-sign(lat) * d, .92 - y)), B = normalize(vec2(-sign(lat) * d, 1.92 - y)); float f = .5 * abs((n.x * B.y - n.y * B.x) - (n.x * A.y - n.y * A.x)) * step(0., dot(n, A + B));
  float p = smoothstep(.22, .62, .5 + .5 * cos(6.2832 * x / 2.608)); return .85 * f * mix(p, .55, sat(d * .5)) * smoothstep(7.8, 7.1, k);
}`;

export const FRAG = /* glsl */`
${COMMON}
in vec3 vW, vN, vNl, vLo, vM; in vec2 vUv, vLm; in vec4 vC;
layout(location = 0) out vec4 oC;
uniform sampler2DArray uMC, uMN, uSg, uDc, uLB, uLD, uLA, uLC;
uniform sampler2D uMac, uPA, uRf;
uniform float uTile[17], uMet[17];
uniform vec3 uEye; uniform float uT, uLite, uFl, uClipY;
uniform vec4 uCE, uCL, uCF;                       // light-spill extents of trains: express / local (z>0 lo,hi, z<0 lo,hi), Flushing (x>0, x<0)
uniform vec4 uHP[2]; uniform vec3 uHD[2];         // headlights
uniform vec4 uPP[${NPROBE}];                      // probe positions, w = probe ready
uniform mat4 uTM; uniform vec3 uPl;               // planar reflection: matrix, (height, strength, max lod)
uniform vec3 uHz; uniform float uHazeK;
uniform float uSlot, uIn, uStat; uniform vec4 uLamp; uniform float uCarProbe; uniform mat4 uCarInv;
uniform float uDbg;
#ifdef DYN
uniform vec3 uLmc;
#endif

${LIB}
void main() {
  if (uLite > .5 && vW.y < uClipY) discard;
  int L = int(vM.x + .5); float aux = floor(vM.z + .5);
  vec3 Ng = normalize(vN), Vv = uEye - vW; float dist = length(Vv); vec3 V = Vv / dist; float outside = 1.;
#ifdef GLASS
  if (dot(Ng, V) < 0.) { Ng = -Ng; outside = 0.; }
#endif
  vec2 gx = dFdx(vUv), gy = dFdy(vUv); vec3 px = dFdx(vW), py = dFdy(vW);
  vec3 q2 = cross(py, Ng), q1 = cross(Ng, px), Tu = q2 * gx.x + q1 * gy.x, Tv = q2 * gx.y + q1 * gy.y; float iv = inversesqrt(max(max(dot(Tu, Tu), dot(Tv, Tv)), 1e-20)); Tu *= iv; Tv *= iv;
  vec3 tint = lin(vC.rgb), alb, n = Ng, emi = vec3(0.); float rough, metal = 0., alpha = 1., e = vC.a * 20., wet = 0.;
  vec3 tw = vW.y > 3.9 ? vW * .131 : vW * .117;                                       // macro grime, projected on the dominant axis
  vec2 mq = abs(Ng.y) > .6 ? tw.xz : abs(Ng.x) > .6 ? tw.zy : tw.xy; vec3 mac = texture(uMac, mq).rgb; float up = sat(Ng.y);
  float fy = vW.y < -8.95 ? -9.1 : vW.y < -1.6 ? -4.6 : vW.y < 4.4 ? 0. : 4.42, hgt = vW.y - fy;

  if (L < 32) {
    float T = uTile[L], fl = float(L); vec2 uv = vUv / T, sh = vec2(0.); vec3 hv = vec3(.5); float cells = L == 1 ? 8. : (L == 0 || L == 8) ? 6. : 0.;
    if (cells > 0.) {
      vec3 at = abs(Tu), av = abs(Tv);
      vec3 su = at.x > at.y && at.x > at.z ? vec3(sign(Tu.x), 0, 0) : at.y > at.z ? vec3(0, sign(Tu.y), 0) : vec3(0, 0, sign(Tu.z)), sv = av.x > av.y && av.x > av.z ? vec3(sign(Tv.x), 0, 0) : av.y > av.z ? vec3(0, sign(Tv.y), 0) : vec3(0, 0, sign(Tv.z));
      vec2 K = floor(vec2(dot(vW, su), dot(vW, sv)) / T - uv + .5), id = floor(uv * cells) + K * cells + floor(vW.y / 4.) * 17.; hv = h32(id + 3.7);
      if (L == 1) sh = floor(h32(id + 91.1).xy * 8.) / 8.;                             // glazed tile: every tile is drawn from a pool of 64
    }
    vec4 c = textureGrad(uMC, vec3(uv + sh, fl), gx / T, gy / T); vec3 nm = textureGrad(uMN, vec3(uv + sh, fl), gx / T, gy / T).rgb;
    alb = lin(c.rgb) * mix(vec3(1.), tint, nm.b); rough = c.a; metal = uMet[L];
    vec2 b = nm.xy * 2. - 1.; float al0 = lum(alb);
    if (L == 14) { b *= .45; rough = clamp(rough * 1.05 + .02, .1, 1.); alb = min(mix(vec3(al0), alb, .55) * 1.5, vec3(.8)); }                 // brushed stainless
    if (L == 2) alb = mix(alb, lin(tint) * vec3(.60, .36, .045), .55) * (.72 + .42 * mac.r);
    if (L == 6) alb = mix(vec3(al0), alb, .84);
    if (L == 3) alb = mix(alb, vec3(.44, .385, .28), .30);
#ifdef TRAIN
    if (L == 7) alb = mix(vec3(al0), alb, .35) * .9;
#endif
    if (L == 1) { b += (hv.xy - .5) * .035; float old = step(.95, hv.z); alb = mix(alb, vec3(.55, .53, .47) * al0 * 2., .42) * mix(vec3(1.), vec3(.88, .83, .72), old) * (.95 + .07 * hv.x); rough *= .85 + .4 * hv.y; }
    if (L == 0 || L == 8) { b += (hv.xy - .5) * .012; alb *= .86 + .26 * hv.z; rough *= .88 + .24 * hv.x; }
#ifndef TRAIN
    if (cells > 0. && uLite < .5 && dist < 16.) {   // a century of knocks: crazed, chipped and stained tiles, dirt worked in along the grout
      float nr = sat(1.6 - dist / 10.); vec2 cf = fract(uv * cells), eg2 = min(cf, 1. - cf); float eg = min(eg2.x, eg2.y); vec3 m2 = texture(uMac, mq * 5.7 + hv.xy).rgb; bool wall = L == 1;
      alb *= 1. - nr * (wall ? .38 : .26) * smoothstep(.18, .0, eg + (m2.r - .5) * .22); alb *= 1. - nr * (wall ? .20 : .10) * smoothstep(.45, .85, m2.b); rough += nr * .16 * smoothstep(.4, .8, m2.b);
      float ck = step(wall ? .86 : .90, hv.x) * smoothstep(.016, .004, abs(dot(cf - .5, normalize(hv.yz - .5)) + (m2.g - .5) * .5 + (hv.z - .5) * .3)); alb *= 1. - .62 * nr * ck; rough += .25 * nr * ck;
      vec2 cc = cf - step(.5, fract(hv.zx * 7.3)); float cd = length(cc) + (m2.r - .5) * .34, ch = step(.90, hv.y) * nr, cp = smoothstep(.27, .24, cd) * ch; b += normalize(cc + 1e-4) * smoothstep(.05, .0, abs(cd - .26)) * ch * .45;
      alb = mix(alb, (wall ? vec3(.36, .27, .19) : vec3(.10, .095, .085)) * (.45 + .8 * m2.b), cp); rough = mix(rough, .92, cp);
    }
#endif
    if (uLite < .5) n = normalize(Tu * b.x + Tv * b.y + Ng * sqrt(max(1. - dot(b, b), .05)));
    // ---- grime: blotches, runs, splash zone at the foot of walls and columns, traffic polish on floors, gum
    float g = mac.r, run = (1. - up) * mac.g;
#ifndef TRAIN
    if (up > .8 && (L == 0 || L == 8 || L == 9)) {
      alb *= mix(.60, 1.20, smoothstep(.15, .85, g)); rough = mix(rough, rough * .74, smoothstep(.35, .8, mac.b)) + .10 * (1. - g);
      vec2 gq = vW.xz * vec2(2.7, 2.9); for (int k = 0; k < 2; k++) { vec2 gi = floor(gq); vec3 gh = h32(gi + float(k) * 57.); vec2 gf = fract(gq) - .2 - .6 * gh.xy; float gr = .028 + .032 * gh.z, dd = length(gf * vec2(1., .8 + .4 * gh.x)) + (mac.b - .5) * .02; float s = smoothstep(gr + .014, gr, dd) * step(gh.x + gh.y, k == 0 ? 1.15 : .8); alb = mix(alb, vec3(.012, .011, .010) + .02 * gh.y, s * .82); rough = mix(rough, .62, s); gq = gq * 1.93 + 11.; }
    } else if (up < .5) {
      float foot = smoothstep(.55, 0., hgt - (mac.r - .5) * .5) * step(-.05, hgt); alb *= mix(1., .42, foot * .8); rough = mix(rough, .75, foot * .5);
      alb *= mix(vec3(1.), vec3(.62, .52, .40), smoothstep(.35, .9, run) * (L == 1 || L == 4 ? .75 : L == 3 ? .5 : .45)); alb *= .84 + .26 * g; rough += .12 * run;
    } else alb *= .8 + .3 * g;
#else
    alb *= .86 + .2 * g; rough = clamp(rough + (mac.b - .5) * .16, .08, 1.);
    if (vLo.y < -.1 || abs(vLo.x) > 7.69) { alb *= .75; rough += .12; metal *= .7; }
#endif
    emi = tint * e;
  } else if (L < 48) {
    vec4 c = textureGrad(uSg, vec3(vUv / 8., float(L - 32)), gx / 8., gy / 8.); alb = lin(c.rgb) * tint; rough = max(c.a, .12); emi = alb * e * 1.4; alb *= (.88 + .2 * mac.r) * (1. + .55 * smoothstep(.3, .75, lum(alb)));
  } else {
    vec4 c = textureGrad(uDc, vec3(vUv / 8., float(L - 48)), gx / 8., gy / 8.); alb = lin(c.rgb) * tint; alpha = c.a; rough = .7;
    if (aux == 1.) { wet = 1.; rough = .045; alb *= .35; alpha = smoothstep(.12, .6, c.a) * .86; }
  }
#ifndef TRAIN
  if (aux == 1. && e > 0.) emi *= uFl;
  if (L == 11 && e > 0.) emi *= mix(.72, 1.06, mac.r);
#else
  if (aux > 4.5) emi *= aux < 5.5 ? uLamp.x * 3. : aux < 6.5 ? uLamp.y : aux < 7.5 ? uLamp.z * 3. : uLamp.w;
  else if (e > 3.) emi *= uIn * mix(.8, 1.05, mac.b);
#endif

  // ------------------------------------------------------------------ baked light
  vec3 E; float nv = max(dot(n, V), .02), track = 1.;
#ifdef TRAIN
  { vec4 t = texture(uLC, vec3(vLm, uSlot)); float a = P_FADE(vW); E = dec(t.rgb) * ((1. - t.a) * uIn + t.a * a);
    if (a < 1.) { float s = fract((vW.y < -5.6 ? vW.z : vW.x) / 11.43) - .5; E += (1. - a) * vec3(1., .86, .66) * .10 * exp(-s * s * 900.) * sat(.35 + abs(n.z)) * step(.35, vLo.y) * smoothstep(0., .5, t.a); }
    E *= mix(1., .55 + .45 * sat(dot(n, Ng) * 2. - 1.), .5); }
#else
  {
#ifdef DYN
    vec3 uvp = uLmc;
#else
    vec3 uvp = vec3(vLm, floor(vM.y + .5));
#endif
    E = dec(texture(uLB, uvp).rgb); vec3 ax = dec(texture(uLA, uvp).rgb);
    bool zf = vW.y < -5.6 || (vW.y < -4.62 && abs(vW.x) < 7.3 && abs(vW.z) > 10.3); float s = zf ? vW.z : vW.x; bool neg = zf ? vW.x < 0. : vW.z < 0.;
    float a = 0., b = 0.;
    if (zf) { a = cov(neg ? uCF.zw : uCF.xy, s); b = cov(neg ? uCF.xy : uCF.zw, s); }
    else if (vW.y < 3.9) { a = cov(neg ? uCE.zw : uCE.xy, s); b = cov(neg ? uCL.zw : uCL.xy, s); }
    float u = zf ? abs(vW.x) : abs(vW.z), dn = vW.y - (zf ? -9.1 : 0.);                 // trains block the fixed light around their track
    if (zf) track = mix(1., dn < -.12 ? .16 : u > 7. ? .3 : 1., step(4.12, u) * a);
    else if (vW.y > -2. && vW.y < 3.4) track = mix(1., dn < -.12 ? .16 : .8, step(u, 3.36) * a) * mix(1., dn < -.12 ? .16 : u > 13. ? .3 : 1., step(10.64, u) * b);
    E = E * track + vec3(1., .985, .94) * ax.b * uFl + vec3(.96, 1., .97) * ax.r * a + (zf ? vec3(.96, 1., .97) : vec3(1., .96, .86)) * ax.g * b;
    if (abs(s) > 80.2 && vW.y < 3.9) {                                                 // tunnel walls catch the light of the car windows going by
      float ln = (zf ? n.x : n.z) * (neg ? -1. : 1.), yr = vW.y - (zf ? -9.1 : 0.);
      E += vec3(1., .96, .88) * (zf ? windows(u - 5.53, yr, vec2(ln, n.y), s, neg ? uCF.zw : uCF.xy) : windows(u - 1.95, yr, vec2(ln, n.y), s, neg ? uCE.zw : uCE.xy) + windows(u - 12.05, yr, vec2(ln, n.y), s, neg ? uCL.zw : uCL.xy));
    }
#ifdef DYN
    E *= .62 + .38 * n.y;
#else
    if (uLite < .5 && wet < .5) {                                                      // directional response to the material normal
      vec3 r = texture(uLD, uvp).rgb; r /= max(r.x + r.y + r.z, .01); vec3 nl = normalize(vNl), ref = abs(nl.y) > .9 ? vec3(0., 0., -1.) : vec3(0., 1., 0.); mat3 m = mat3(modelMatrix); vec3 T3 = normalize(cross(ref, nl)), B3 = cross(nl, T3); T3 = normalize(m * T3); B3 = normalize(m * B3); vec3 q = vec3(dot(n, T3), dot(n, B3), dot(n, Ng));
      vec3 w = max(vec3(dot(q, vec3(SQ23, 0., SQ13)), dot(q, vec3(-SQ16, SQ12, SQ13)), dot(q, vec3(-SQ16, -SQ12, SQ13))), 0.); E *= clamp(3. * dot(w * w, r), .25, 2.2);
    }
#endif
  }
#endif
  float El = lum(E); vec3 F0 = mix(vec3(.04), alb, metal), kd = alb * (1. - metal), spec = vec3(0.), head = vec3(0.);
  if (wet > .5) F0 = vec3(.025);

  for (int i = 0; i < 2; i++) if (uHP[i].w > 0.) {
    vec3 l = uHP[i].xyz - vW; float d2 = dot(l, l), d = sqrt(d2); l /= d; float c = dot(-l, uHD[i]);
    if (c > .6) { float k = uHP[i].w * (smoothstep(.70, .99, c) + .10 * smoothstep(.6, .8, c)) / (d2 + 6.) * exp(-d * .006); vec3 hc = vec3(1., .93, .80) * k; head += hc * max(dot(n, l), 0.) * kd;
      vec3 h = normalize(l + V); float al = max(rough * rough, .02), nh = max(dot(n, h), 0.), D = al * al / (3.1416 * pow(nh * nh * (al * al - 1.) + 1., 2.)); spec += hc * max(dot(n, l), 0.) * min(D, 60.) * F0 * .8; }
  }

  if (uLite > .5) {
    vec3 c = (alb * mix(1., .75, metal)) * E + head + min(emi, 14.); 
#ifdef TRAIN
    c = haze(c, -V, dist, 1.);
#endif
    oC = vec4(c, alpha < 1. ? alpha : sat((vW.y - uPl.x) * .25)); return;
  }

  // ------------------------------------------------------------------ specular
  { vec3 dx = dFdx(n), dy = dFdy(n); float va = min(.18, .5 * (dot(dx, dx) + dot(dy, dy))); rough = sqrt(sqrt(clamp(rough * rough * rough * rough + va, .0009, 1.))); }
  vec3 R = reflect(-V, n); R = normalize(mix(R, n, rough * rough * .35)); float hz = sat(1. + 1.2 * dot(R, Ng)); hz *= hz;
  float occ = 1.; vec3 rs = vec3(0.);
#ifdef TRAIN
  float inn = step(abs(vLo.z), 1.262) * step(.0, vLo.y) * step(vLo.y, 2.24) * step(abs(vLo.x), 7.64);
#ifdef GLASS
  inn = 1. - outside;
#endif
  if (inn > .5) { mat3 ci = mat3(uCarInv); vec3 lo = vec3(-7.6, .02, -1.24), hi = vec3(7.6, 2.22, 1.24); vec3 rl = ci * R, d = boxR(clamp(vLo, lo + .01, hi - .01), rl, lo, hi, vec3(1.2, 1.25, 0.)); int pi = 19 + int(uCarProbe); rs = pLod(pi, normalize(d), rough) * mix(.6, 1., uIn); float pe = lum(pTap(pi, octE(ci * n), 4.)); occ = min(El / max(pe, .02), 1.3);
#ifdef GLASS
    occ = 1.;
#endif
  }
  else {
    PR p = probe(vW, R, n, rough); rs = p.s; occ = min(El / max(p.e, .02), 1.25);
    if (L == 14 && abs(n.y) < .8) {   // horizontal brushing smears reflections up and down the car side, pulling in the platform lights
      float r1 = rough * .8; vec3 a1 = normalize(n + vec3(0., .20, 0.)), a2 = normalize(n + vec3(0., .42, 0.)), a3 = normalize(n - vec3(0., .22, 0.));
      rs = rs * .34 + probe(vW, reflect(-V, a1), n, r1).s * .28 + probe(vW, reflect(-V, a2), n, r1).s * .20 + probe(vW, reflect(-V, a3), n, r1).s * .18;
    }
  }
#else
  PR p = probe(vW, R, n, wet > .5 ? .1 : rough); rs = p.s; occ = min(El / max(p.e, .012), 1.4);
#endif
  occ = pow(occ, mix(.55, .9, metal));
#ifndef TRAIN
  float pk = uPl.y * smoothstep(.9, .97, Ng.y) * (1. - smoothstep(.012, .05, abs(vW.y - uPl.x)));
  if (pk > 0.) {
    vec4 pc = uTM * vec4(vW, 1.); vec2 uv = pc.xy / pc.w; vec2 nd = (n - Ng).xz; float gz = max(nv, .06);
    float h = textureLod(uRf, uv, 3.).a * 4., spread = rough * rough * (.25 + h) / (.6 + dist * .5 * gz + h), lod = clamp(log2(1. + spread * 95.), 0., uPl.z);
    vec2 o = vec2(nd.x + nd.y, nd.y - nd.x) * .035 / (1. + dist * .22); float st = min(spread * .17, .10) * (1. - gz);
    vec3 s = textureLod(uRf, uv + o, lod).rgb * .34 + (textureLod(uRf, uv + o + vec2(0., st), lod).rgb + textureLod(uRf, uv + o - vec2(0., st), lod).rgb) * .22 + (textureLod(uRf, uv + o + vec2(0., st * 2.2), lod + .5).rgb + textureLod(uRf, uv + o - vec2(0., st * 2.2), lod + .5).rgb) * .11;
    float ed = smoothstep(0., .04, uv.x) * smoothstep(1., .96, uv.x) * smoothstep(0., .04, uv.y) * smoothstep(1., .96, uv.y); rs = mix(rs * occ, s, pk * ed); occ = mix(occ, 1., pk * ed); if (pk * ed > 0.) { rs /= max(occ, .01); }
  }
#endif
  vec2 ab = envB(rough, nv); vec3 sp = rs * occ * hz * (F0 * ab.x + ab.y);
  vec3 col = kd * E + head + sp + spec + emi;
#ifdef GLASS
  float F0g = mix(.12, .06, outside), F = F0g + (1. - F0g) * pow(1. - nv, 5.); float dirt = .035 + .10 * smoothstep(.35, .9, mac.r) + .05 * mac.g; col = rs * occ * F * 1.5 + spec * 2. + E * vec3(.30, .29, .26) * dirt; alpha = sat(F * .8 + dirt * 1.3 + .07);
  if (L >= 48) { }
#endif
  if (wet > .5) { float F = .02 + .98 * pow(1. - nv, 5.); col = rs * occ * F * 1.1 + kd * E * .5; alpha *= .55 + .45 * F; }
  col = haze(col, -V, dist, 1.);
  if (uDbg > .5) col = uDbg < 1.5 ? E : uDbg < 2.5 ? alb : uDbg < 3.5 ? n * .5 + .5 : uDbg < 4.5 ? sp : uDbg < 5.5 ? rs : vec3(rough);
  col = min(col, vec3(60.)); col /= 1. + max(col.r, max(col.g, col.b));                 // tone-weighted so MSAA resolves bright tubes cleanly
#if defined(GLASS)
  oC = vec4(col, alpha);
#elif defined(DECAL)
  oC = vec4(col * alpha, alpha);
#else
  oC = vec4(col, 1.);
#endif
}`.replace('P_FADE(vW)', '(1. - smoothstep(76., 92., abs(vW.y < -5.6 ? vW.z : vW.x)))');

// ------------------------------------------------------------------ people
// Skinned on the GPU from a bone texture; lit by the same probes, lightmaps, trains and headlights as the station.
export const PVERT = /* glsl */`
${COMMON}
in vec4 position; in vec4 aN; in vec2 aUv; in vec4 aB, aW, aBl, aMo;
uniform vec4 uQ; uniform highp sampler2D uBones; uniform float uRow; uniform vec2 uFace;
out vec3 vW, vN, vR; out vec2 vUv; out vec4 vK;
void main() {
  float kd = position.w; vec3 r = position.xyz * uQ.w + uQ.xyz; float ao = aN.w;
#ifdef RIGID
  vec4 p = vec4(r, 1.); vec3 n = aN.xyz;
#else
  r += aBl.xyz * (.012 * uFace.x) + aMo.xyz * (.016 * uFace.y);
  mat3x4 m = mat3x4(0.); int y = int(uRow);
  for (int i = 0; i < 4; i++) { float w = aW[i]; if (w > 0.) { int b = int(aB[i]) * 3; m += w * mat3x4(texelFetch(uBones, ivec2(b, y), 0), texelFetch(uBones, ivec2(b + 1, y), 0), texelFetch(uBones, ivec2(b + 2, y), 0)); } }
  vec4 p = vec4(vec4(r, 1.) * m, 1.); vec3 n = vec4(aN.xyz, 0.) * m;
#endif
  vec4 w = modelMatrix * p; vW = w.xyz; vN = mat3(modelMatrix) * n; vR = r; vUv = aUv; vK = vec4(kd, ao, aBl.w, aMo.w);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const PFRAG = /* glsl */`
${COMMON}
in vec3 vW, vN, vR; in vec2 vUv; in vec4 vK; layout(location = 0) out vec4 oC;
uniform sampler2DArray uPC, uPN, uLB, uLA; uniform sampler2D uPA, uMac;
uniform vec3 uEye, uLmc; uniform float uT, uLite, uFl, uClipY, uLayer, uDbg; uniform vec4 uCE, uCL, uCF; uniform vec4 uHP[2]; uniform vec3 uHD[2]; uniform vec4 uPP[${NPROBE}]; uniform vec3 uHz, uPl; uniform float uHazeK;
uniform vec4 uTint[4], uHair, uFur, uGlow; uniform vec3 uGlowC; uniform vec4 uCar; uniform mat4 uCarInv; uniform float uSelf;
${LIB}
// diffuse light arriving at P for normal N, measured by the nearest probes, colour included
vec3 irr(vec3 P, vec3 N) {
  int i0, n = 1; float f = 0.; if (P.z < 0. && !(P.y > -5.6 && P.y < -1.9)) { P.z = -P.z; N.z = -N.z; }
  if (P.y < -5.6) { i0 = 7; n = 4; f = (P.z - 11.43) / 22.86; } else if (P.y < -1.9) { P.z = abs(P.z); i0 = P.z > 11.95 ? 16 : 15; } else if (P.y > 3.9) { if (P.x > 36.6) i0 = 17; else { i0 = 11; n = 4; f = (P.x + 27.) / 18.; } } else { i0 = 0; n = 7; f = (P.x + 68.58) / 22.86; }
  f = clamp(f, 0., float(n - 1)); float a = min(floor(f), float(max(n - 2, 0))); vec2 o = octE(N); vec3 u = pTap(i0 + int(a), o, 4.); return n == 1 ? u : mix(u, pTap(i0 + int(a) + 1, o, 4.), f - a);
}
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = vec4(h32(i).x, h32(i + vec2(1., 0.)).x, h32(i + vec2(0., 1.)).x, h32(i + vec2(1., 1.)).x); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
float vn3(vec3 p) { float z = floor(p.z), f = p.z - z; f = f * f * (3. - 2. * f); return mix(vn(p.xy + z * 37.7), vn(p.xy + (z + 1.) * 37.7), f); }
// folds: ridged noise in the garment's own rest space, stretched downwards, returned as a rest-space gradient
float fold(vec3 p) { float a = 2. * vn3(p * vec3(15., 6., 15.)) - 1., b = 2. * vn3(p * vec3(34., 19., 34.) + 9.) - 1.; return (1. - a * a) * .84 + (1. - b * b) * .16; }
void main() {
  if (uLite > .5 && vW.y < uClipY) discard;
  int code = int(vK.x + .5), K = code & 15, slot = code >> 4; float ao = vK.y; vec3 Vv = uEye - vW; float dist = length(Vv); vec3 V = Vv / dist, Ng = normalize(vN), n; bool fur = K == 10, hair = K == 5, cloth = K == 1 || K == 2 || K == 4 || K == 9; if (dot(Ng, V) < 0. && K != 0) Ng = -Ng;
  vec2 gx = dFdx(vUv), gy = dFdy(vUv); vec4 c = vec4(0., 0., 0., 1.); vec3 alb; float alpha = 1.;
  if (fur) {                                                                           // beards and cropped hair: layered strands
    float k = uFur[slot]; vec2 q = vUv * k; float w = max(length(gx), length(gy)) * k, h = vK.z; vec2 id = floor(q); vec3 r = h32(id); vec2 d = fract(q) - .5 - (r.xy - .5) * .6 + vec2(sin(h * 3. + r.z * 6.), cos(h * 2.6 + r.x * 6.)) * .16 * h;
    float len = .35 + .65 * r.z, s = smoothstep(.0, .12, len * smoothstep(.05, .5, vK.w) - h * .92) * (1. - smoothstep(.30, .52, length(d) * (.62 + .8 * h))), avg = clamp(1.05 - h, 0., 1.) * smoothstep(.10, .45, vK.w) * .80; alpha = mix(s, avg * (.55 + .9 * vn(vUv * 900.)), smoothstep(.22, .62, w)); alb = uHair.rgb * (.55 + .75 * h) * (.75 + .5 * r.x); ao *= .45 + .55 * h; if (h < .12) alpha *= .6;
  } else { c = texture(uPC, vec3(vUv, uLayer)); alb = lin(c.rgb); alpha = c.a; }
  float strand = .5;
  if (hair) {                                                                          // painted hair cards get individual strands, and break up at their edges
    float w = max(length(gx), length(gy)) * 1024., fd = sat(1.6 - w * .55), fc = sat(1.8 - w * .16); vec2 q = vUv * vec2(1024., 26.); float a1 = vn(q * vec2(.95, 1.) + 3.), a2 = vn(q * vec2(.23, .7)), a3 = vn(q * vec2(.06, .35) + 7.); strand = mix(.5, a1, fd) * .5 + mix(.5, a2, fc) * .5; alb *= .42 + .75 * strand + .5 * (a3 - .35);
    float ed = abs(dot(Ng, V)); alpha *= mix(1., smoothstep(.10, .62, strand + ed * 1.5 - .12), fc);
  }
#ifdef ALPHA
  if (uLite > .5 || uSelf > .5) { if (alpha < .45) discard; } else { alpha = fur ? alpha : K == 6 ? sat((alpha - .16) * 1.25) * .92 : sat((alpha - .42) / max(fwidth(alpha), .08) + .5); if (alpha < .02) discard; }
#else
  alpha = 1.;
#endif
  if (slot > 0 && !fur && uTint[slot].w > 0.) { float l0 = lum(alb); alb = mix(alb, uTint[slot].rgb * mix(l0, .36 * sqrt(l0), .7), uTint[slot].w); }
  // ---- surface
  float rough = K == 0 ? .50 : K == 3 ? .40 : K == 4 ? .56 : K == 5 ? .46 : K == 7 ? .07 : K == 8 ? .26 : K == 9 ? .58 : K == 11 ? .3 : K == 10 ? .6 : K == 6 ? .7 : .86, F0 = K == 0 ? .030 : K == 7 ? .035 : K == 11 ? .5 : .04;
  n = Ng;
  if (uLite < .5 && !fur && K != 7) {
    vec3 px = dFdx(vW), py = dFdy(vW), q2 = cross(py, Ng), q1 = cross(Ng, px), Tu = q2 * gx.x + q1 * gy.x, Tv = q2 * gx.y + q1 * gy.y; float iv = inversesqrt(max(max(dot(Tu, Tu), dot(Tv, Tv)), 1e-20)); Tu *= iv; Tv *= iv; if (!gl_FrontFacing && K != 0) { }
    vec2 b = texture(uPN, vec3(vUv, uLayer)).xy * 2. - 1.; b.y = -b.y; if (K == 4) b *= 1.5; float near = sat(1.7 - dist * .75);
    if (near > 0.) {                                                                   // weave, pores and fibres when you stand close
      if (cloth && K != 4) { float fq = K == 2 ? 7000. : 5200., nr = near * sat(1.7 - max(length(gx), length(gy)) * fq * .8); vec2 w = vUv * fq; float tw = K == 2 ? sin(w.x + w.y) : sin(w.x) * sin(w.y), fz = vn(vUv * 1900.) * .6 + vn(vUv * 640.) * .4 - .5; b += vec2(cos(w.x), cos(w.y)) * .13 * nr; alb *= 1. + .16 * nr * tw + .20 * near * fz; }
      if (K == 0) { float e = .0012; vec2 q = vUv * 460.; float h0 = vn(q) * .6 + vn(q * 2.3) * .4; b += (vec2(vn(q + vec2(.35, 0.)), vn(q + vec2(0., .35))) * .6 + vec2(vn(q * 2.3 + vec2(.35, 0.)), vn(q * 2.3 + vec2(0., .35))) * .4 - h0) * .55 * near; alb *= 1. + near * .18 * (h0 - .5); rough += near * .16 * (h0 - .5); }
    }
    n = normalize(Tu * b.x + Tv * b.y + Ng * sqrt(max(1. - dot(b, b), .05)));
    if (cloth && dist < 9.) { float h = fold(vR), k = (K == 4 ? .013 : K == 2 ? .0048 : .0115) * sat(1.6 - dist * .18); vec3 R1 = cross(py, n), R2 = cross(n, px); float det = dot(px, R1); vec3 g = sign(det) * (dFdx(h) * R1 + dFdy(h) * R2) * k; n = normalize(abs(det) * n - g); ao *= .82 + .24 * h; }
  }
  if (K == 0) { float gl = vn(vUv * 34.); rough = clamp(rough - .10 * gl, .3, .7); }
  // ---- light
  vec3 E; bool in_ = uCar.x > .5; float nv = max(dot(n, V), .03); vec3 Es = vec3(0.);
  vec3 nd = K == 0 ? normalize(mix(Ng, n, .35)) : n;
  if (in_) { mat3 ci = mat3(uCarInv); int pi = 19 + int(uCar.y); vec3 u = ci * nd; E = pTap(pi, octE(u), 4.) * uCar.z; if (K == 0) Es = pTap(pi, octE(normalize(u + ci * V * .9)), 4.) * uCar.z; }
  else {
    vec3 Lb = dec(texture(uLB, uLmc).rgb), ax = dec(texture(uLA, uLmc).rgb), up = irr(vW, vec3(0., 1., 0.)); bool zf = vW.y < -5.6; float s = zf ? vW.z : vW.x; bool neg = zf ? vW.x < 0. : vW.z < 0.; float a = 0., b = 0.;
    if (zf) { a = cov(neg ? uCF.zw : uCF.xy, s); b = cov(neg ? uCF.xy : uCF.zw, s); } else if (vW.y < 3.9) { a = cov(neg ? uCE.zw : uCE.xy, s); b = cov(neg ? uCL.zw : uCL.xy, s); }
    Lb += vec3(1., .985, .94) * ax.b * uFl; float k = clamp(lum(Lb) / max(lum(up), .02), .12, 3.); vec3 tl = vec3(.96, 1., .97) * ax.r * a, tr = (zf ? vec3(.96, 1., .97) : vec3(1., .96, .86)) * ax.g * b;
    float sd = zf ? nd.x * (neg ? -1. : 1.) : nd.z * (neg ? -1. : 1.);                  // trains light people from the side: express/near track one way, local the other
    float w1 = zf ? .5 + .9 * sd : .5 - .9 * sd, w2 = zf ? .5 - .9 * sd : .5 + .9 * sd; E = irr(vW, nd) * k + tl * max(w1, .12) * 1.5 + tr * max(w2, .12) * 1.5; if (K == 0) Es = irr(vW, normalize(nd + V * .9)) * k + (tl + tr) * .6;
  }
  float o = ao * ao * .35 + ao * .65; vec3 aoc = K == 0 ? pow(vec3(o), vec3(.76, .94, 1.02)) : vec3(o); if (K == 0) { E = mix(E, Es, vec3(.38, .20, .13)); }
  vec3 dif = E * aoc, spec = vec3(0.), head = vec3(0.);
  if (uGlow.w > 0.) { vec3 l = uGlow.xyz - vW; float d2 = dot(l, l) + .004; l *= inversesqrt(d2); dif += uGlowC * uGlow.w * sat(dot(n, l) * .8 + .2) / d2; }
  for (int i = 0; i < 2; i++) if (uHP[i].w > 0.) { vec3 l = uHP[i].xyz - vW; float d2 = dot(l, l), d = sqrt(d2); l /= d; float cc = dot(-l, uHD[i]); if (cc > .6) { float k = uHP[i].w * (smoothstep(.70, .99, cc) + .10 * smoothstep(.6, .8, cc)) / (d2 + 6.) * exp(-d * .006); dif += vec3(1., .93, .80) * k * sat(dot(n, l)); if (K == 9 && lum(alb) > .35 && lum(alb) - min(alb.r, alb.b) < .12) head += vec3(1., .95, .85) * k * 2.5 * smoothstep(.8, 1., dot(V, l)); } }
  if (uLite > .5) { oC = vec4(alb * dif, alpha < 1. ? 1. : sat((vW.y - uPl.x) * .25)); oC.a = sat((vW.y - uPl.x) * .25); return; }
  vec3 dx = dFdx(n), dy = dFdy(n); float va = min(.18, .5 * (dot(dx, dx) + dot(dy, dy))); rough = sqrt(sqrt(clamp(rough * rough * rough * rough + va, .0009, 1.)));
  vec3 nr = n; if (hair || fur) { vec3 T = normalize(cross(cross(n, vec3(0., 1., 0.)), n) + 1e-4 + n * (strand - .5) * 1.1); nr = normalize(mix(n, normalize(V - T * dot(V, T) + 1e-4), .6)); }
  vec3 R = reflect(-V, nr), rs; float oc;
  if (in_) { mat3 ci = mat3(uCarInv); vec3 rl = ci * R; int pi = 19 + int(uCar.y); rs = pLod(pi, rl, rough) * uCar.z; oc = 1.; } else { PR p = probe(vW, R, nr, rough); rs = p.s; oc = min(lum(E) / max(p.e, .012), 1.4); }
  float so = sat(pow(nv + ao, exp2(-10. * rough - 1.)) - 1. + ao); vec2 ab = envB(rough, max(dot(nr, V), .03)); vec3 sp;
  if (hair) { sp = rs * oc * so * (.045 * ab.x + ab.y) * (.5 + 2. * alb / max(lum(alb) + .03, .03)) * (.25 + 1.5 * strand); }
  else sp = rs * oc * so * (F0 * ab.x + ab.y) * (K == 1 || K == 2 ? .45 : K == 0 ? .9 : 1.);
  vec3 col = alb * dif + sp + head; if (cloth) { float rim = pow(1. - nv, 3.5); col += E * o * rim * (K == 4 ? .02 : .055) * (.35 + .65 * alb / max(lum(alb), .02) * .5); }   // fibres catch grazing light
  if (K == 7) { col = alb * dif * .85 + rs * oc * (F0 + .5 * pow(1. - nv, 5.)) * .8; }
#ifdef EMIT
  if (K == 8 && slot == 3) col = alb * uTint[3].x;
#endif
  col = haze(col, -V, dist, 1.); if (uDbg > .5) col = uDbg < 1.5 ? dif : uDbg < 2.5 ? alb : uDbg < 3.5 ? n * .5 + .5 : uDbg < 4.5 ? sp : vec3(ao);
  col = min(col, vec3(60.)); col /= 1. + max(col.r, max(col.g, col.b)); oC = vec4(col, alpha);
}`;
// soft contact shadow: how much of the ceiling the wearer's feet, legs and body hide from each point of the floor
export const HVERT = /* glsl */`
${COMMON}
in vec3 position; uniform vec4 uBox; uniform float uFy; out vec3 vW; void main() { vW = vec3(uBox.x + position.x * uBox.z, uFy, uBox.y + position.y * uBox.w); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
export const HFRAG = /* glsl */`
${COMMON}
in vec3 vW; uniform vec4 uS[8]; uniform float uA, uFy; uniform vec4 uBox; layout(location = 0) out vec4 oC;
void main() { float v = 1.; for (int i = 0; i < 8; i++) { vec3 d = uS[i].xyz - vW; float r = uS[i].w, h = max(d.y, r * .6), q = dot(d.xz, d.xz) + h * h; v *= 1. - clamp(r * r * h / (q * sqrt(q)) * (i < 4 ? 1.5 : 1.15), 0., .93); } vec2 e = abs(vW.xz - uBox.xy) / (vec2(uBox.z, uBox.w) * .5); v = mix(v, 1., smoothstep(.7, 1., max(e.x, e.y))); oC = vec4(0., 0., 0., (1. - v) * uA); }`;

// ------------------------------------------------------------------ live displays (countdown clocks, fare readers)
export const SFRAG = /* glsl */`
${COMMON}
in vec3 vW; in vec2 vUv; uniform sampler2D uMap; uniform float uGain, uLite; layout(location = 0) out vec4 oC;
void main() { vec3 c = pow(texture(uMap, vUv).rgb, vec3(2.2)) * uGain + .004; if (uLite < .5) c /= 1. + max(c.r, max(c.g, c.b)); oC = vec4(c, 1.); }`;
export const SVERT = /* glsl */`
${COMMON}
in vec3 position; in vec2 uv; out vec3 vW; out vec2 vUv; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }`;

// ------------------------------------------------------------------ probe filter
export const OCTV = `in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
export const OCTF = /* glsl */`
precision highp float; in vec2 vUv; out vec4 oC; uniform samplerCube uCube; uniform float uR, uS, uFlip;
vec3 octD(vec2 p) { p = p * 2. - 1.; if (p.x > 1.) p = vec2(2. - p.x, -p.y); if (p.x < -1.) p = vec2(-2. - p.x, -p.y); if (p.y > 1.) p = vec2(-p.x, 2. - p.y); if (p.y < -1.) p = vec2(-p.x, -2. - p.y);
  vec3 d = vec3(p.x, 1. - abs(p.x) - abs(p.y), p.y); if (d.y < 0.) d.xz = (1. - abs(d.zx)) * vec2(d.x >= 0. ? 1. : -1., d.z >= 0. ? 1. : -1.); return normalize(d); }
float vdc(uint b) { b = (b << 16u) | (b >> 16u); b = ((b & 0x55555555u) << 1u) | ((b & 0xAAAAAAAAu) >> 1u); b = ((b & 0x33333333u) << 2u) | ((b & 0xCCCCCCCCu) >> 2u); b = ((b & 0x0F0F0F0Fu) << 4u) | ((b & 0xF0F0F0F0u) >> 4u); b = ((b & 0x00FF00FFu) << 8u) | ((b & 0xFF00FF00u) >> 8u); return float(b) * 2.3283064365386963e-10; }
void main() {
  vec3 N = octD((vUv * uS - 1.) / (uS - 2.)), c = vec3(0.); float w = 0.; vec3 fl = vec3(1.);
  if (uR < .02) { oC = vec4(min(textureLod(uCube, N * fl, 0.).rgb, 16.), 1.); return; }
  float a = uR * uR; vec3 up = abs(N.y) < .99 ? vec3(0., 1., 0.) : vec3(1., 0., 0.), T = normalize(cross(up, N)), B = cross(N, T);
  if (uR > .85) { for (int i = 0; i < 96; i++) { float u = (float(i) + .5) / 96., ph = 6.2831853 * vdc(uint(i)), st = sqrt(u); vec3 l = T * cos(ph) * st + B * sin(ph) * st + N * sqrt(1. - u); c += min(textureLod(uCube, l * fl, 5.).rgb, 16.); w += 1.; } oC = vec4(c / w, 1.); return; }
  for (int i = 0; i < 64; i++) { float u = (float(i) + .5) / 64., ph = 6.2831853 * vdc(uint(i)), ct = sqrt((1. - u) / (1. + (a * a - 1.) * u)), st = sqrt(1. - ct * ct); vec3 h = T * cos(ph) * st + B * sin(ph) * st + N * ct, l = 2. * dot(N, h) * h - N; float nl = dot(N, l);
    if (nl > 0.) { float D = a * a / (3.14159 * pow(ct * ct * (a * a - 1.) + 1., 2.)), pdf = D * .25 + 1e-4, lod = max(.5 * log2(6. * 256. * 256. / (64. * pdf * 12.566)) + .5, 0.); c += min(textureLod(uCube, l * fl, lod).rgb, 16.) * nl; w += nl; } }
  oC = vec4(c / w, 1.);
}`;

// ------------------------------------------------------------------ post
export const DOWN = /* glsl */`
precision highp float; in vec2 vUv; out vec4 oC; uniform sampler2D uTex; uniform vec2 uPx; uniform float uFirst;
vec3 s(vec2 o) { vec3 c = texture(uTex, vUv + o * uPx).rgb; if (uFirst > .5) { c = c / max(1. - max(c.r, max(c.g, c.b)), .008); c = min(c, 40.); c /= 1. + max(c.r, max(c.g, c.b)) * .04; } return c; }
void main() { vec3 a = s(vec2(-2, -2)) + s(vec2(2, -2)) + s(vec2(-2, 2)) + s(vec2(2, 2)), b = s(vec2(-2, 0)) + s(vec2(2, 0)) + s(vec2(0, -2)) + s(vec2(0, 2)), c = s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1)), d = s(vec2(0)); oC = vec4(a * .03125 + b * .0625 + c * .125 + d * .125, 1.); }`;
export const UP = /* glsl */`
precision highp float; in vec2 vUv; out vec4 oC; uniform sampler2D uTex, uLow; uniform vec2 uPx; uniform float uK;
void main() { vec3 c = vec3(0.); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) c += texture(uLow, vUv + vec2(x, y) * uPx).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); oC = vec4(mix(texture(uTex, vUv).rgb, c / 16., uK), 1.); }`;
export const ADAPT = /* glsl */`
precision highp float; in vec2 vUv; out vec4 oC; uniform sampler2D uTex, uPrev; uniform float uDt;
void main() { float s = 0., w = 0.; for (int y = 0; y < 6; y++) for (int x = 0; x < 9; x++) { vec2 p = (vec2(x, y) + .5) / vec2(9., 6.); vec3 c = texture(uTex, p).rgb; vec2 q = p - .5; float k = exp(-dot(q, q) * 3.); s += k * log2(max(dot(c, vec3(.26, .68, .06)), .002)); w += k; }
  float t = s / w, p = texelFetch(uPrev, ivec2(0), 0).r; if (uDt > 5. || p == 0.) p = t; oC = vec4(mix(p, t, 1. - exp(-uDt * (t > p ? 2.2 : .9))), 0., 0., 1.); }`;
export const FINAL = /* glsl */`
precision highp float; in vec2 vUv; out vec4 oC; uniform sampler2D uTex, uBl, uAd; uniform vec2 uPx; uniform float uT, uFade, uExp, uSharp, uGrain, uBloom, uDbg;
vec3 inv(vec3 c) { return c / max(1. - max(c.r, max(c.g, c.b)), .008); }
vec3 agx(vec3 v) {
  v = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * v;
  v = clamp((log2(max(v, 1e-10)) + 12.47393) / 16.5, 0., 1.); vec3 x2 = v * v, x4 = x2 * x2;
  v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + .4298 * x2 + .1191 * v - .00232;
  float l = dot(v, vec3(.2126, .7152, .0722)); v = pow(max(v, 0.), vec3(1.10)); v = l + 1.14 * (v - l);
  v = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * v; return clamp(v, 0., 1.);
}
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 d = vUv - .5; float r2 = dot(d, d), ca = r2 * .0016; vec3 c; c.r = texture(uTex, vUv + d * ca).r; vec4 m = texture(uTex, vUv); c.g = m.g; c.b = texture(uTex, vUv - d * ca).b;
  if (uSharp > 0.) { vec3 a = texture(uTex, vUv + vec2(uPx.x, 0)).rgb, b = texture(uTex, vUv - vec2(uPx.x, 0)).rgb, e = texture(uTex, vUv + vec2(0, uPx.y)).rgb, f = texture(uTex, vUv - vec2(0, uPx.y)).rgb, mn = min(min(a, b), min(e, f)), mx = max(max(a, b), max(e, f)); c = clamp(c + (c * 4. - a - b - e - f) * uSharp, min(mn, c), max(mx, c)); }
  if (uDbg > .5) { c = inv(c); oC = vec4(pow(uDbg < 1.5 || (uDbg > 3.5 && uDbg < 5.5) ? c * 2. : c, vec3(1. / 2.2)), 1.); return; }
  c = inv(c); c = mix(c, texture(uBl, vUv).rgb, uBloom);
  float ad = texelFetch(uAd, ivec2(0), 0).r; float ev = clamp(pow(.075 / exp2(ad), .34), .62, 1.75); c *= uExp * ev;
  c *= 1. - .55 * smoothstep(.12, .62, r2);
  c = agx(c); float g = h(gl_FragCoord.xy + fract(uT * 7.13) * 917.) + h(gl_FragCoord.xy + 31.7 + fract(uT * 3.77) * 613.) - 1.; c += g * uGrain * (1. - .6 * dot(c, vec3(.33)));
  oC = vec4(c * uFade, 1.);
}`;
