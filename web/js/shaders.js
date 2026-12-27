import { L } from './layers.js';
const H = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2D; precision highp sampler2DShadow;
layout(std140) uniform F { mat4 VP; mat4 S0; mat4 S1; vec4 cam; vec4 sun; vec4 sunC; vec4 sky; vec4 gnd; vec4 fog; vec4 hor; vec4 tm; vec4 org; };
// cam: xyz world position (z), w time | sun: dir, night 0..1 | fog: density, height falloff, -, exposure | tm: signal phase, wind, detail on, near pass | org: tile grid origin rel. camera, inv tile
`;
const LIGHT = `
uniform sampler2DShadow uS0, uS1;
vec3 skyc(vec3 d) { float h = max(d.z, 0.); vec3 c = mix(hor.rgb, sky.rgb, 1. - exp(-h * 3.6)); float s = max(dot(d, sun.xyz), 0.); c += sunC.rgb * (pow(s, 6.) * .07 + pow(s, 64.) * .12); return c; }
float shadow(vec3 r, vec3 n, float nl) {
  vec4 a = S0 * vec4(r + n * .05 + sun.xyz * .04, 1.); vec3 p = a.xyz * .5 + .5; vec2 e = abs(a.xy);
  if (max(e.x, e.y) < .97 && p.z < 1.) { float s = 0.; vec2 t = vec2(1. / 2048.); s += texture(uS0, vec3(p.xy + t * vec2(-.7, -.3), p.z)); s += texture(uS0, vec3(p.xy + t * vec2(.7, .3), p.z)); s += texture(uS0, vec3(p.xy + t * vec2(-.3, .8), p.z)); s += texture(uS0, vec3(p.xy + t * vec2(.3, -.8), p.z)); return s * .25; }
  a = S1 * vec4(r + n * .35 + sun.xyz * .2, 1.); p = a.xyz * .5 + .5; e = abs(a.xy); float m = max(e.x, e.y); if (m < 1. && p.z < 1.) return mix(texture(uS1, p), 1., smoothstep(.86, 1., m)); return 1.;
}
vec3 fogged(vec3 c, vec3 r) { float d = length(r), z0 = cam.z, b = fog.y, dz = r.z; float t = abs(dz) < .5 ? exp(-z0 * b) : (exp(-z0 * b) - exp(-(z0 + dz) * b)) / (b * dz); float f = 1. - exp(-fog.x * d * max(t, .0) - fog.x * .12 * d); vec3 v = r / max(d, .001); vec3 fc = mix(hor.rgb, skyc(vec3(v.xy, abs(v.z) * .3)), .35); return mix(c, fc, clamp(f, 0., 1.)); }
vec3 tone(vec3 c) { c *= fog.w; c = c * (1. + c * .10) / (1. + c * .42); return pow(max(c, 0.), vec3(1. / 2.2)); }
vec3 skyA() { vec3 a = sky.rgb * .75 + hor.rgb * .35; return mix(vec3(dot(a, vec3(.36, .36, .28))) * vec3(1.02, 1., .97), a, .38); }
vec3 lin(vec3 c) { return c * c * (.7 + .3 * c); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
`;
const DITH = `float bayer(vec2 p) { ivec2 q = ivec2(p) & 3; int v = q.x ^ q.y; int b = ((v & 1) << 3) | ((q.y & 1) << 2) | (v & 2) | ((q.y & 2) >> 1); return (float(b) + .5) / 16.; }\n`;
// ---- everything built from quads: streets, buildings, furniture, vehicles, trees
export const worldVS = inst => H + `
in vec4 aP; in vec4 aN; in vec2 aU; in vec4 aC; ${inst ? 'in vec4 iP; in vec2 iS; in vec4 iC;' : ''}
uniform vec4 uO; uniform vec4 uD; uniform mat4 uV; uniform float uZ;
out vec3 vR; out vec3 vN; out vec2 vU; out vec4 vC; flat out int vL; flat out int vF; out float vA; out float vFade;
void main() {
  vec3 p = aP.xyz * vec3(.01, .01, .0125); int f = int(aP.w); vec3 n = aN.xyz; float ao = aN.w; int lay = int(aC.x * 255. + .5); vec4 col = vec4(aC.yzw, 1.);
  ${inst ? `
  int lim = f >> 8; if (lim > 0) { float w = iC.w * 6.283 + cam.w * 6.6, piv = lim <= 2 ? .84 : 1.4, a = sin(w + (lim == 1 || lim == 4 ? 0. : 3.1416)) * (lim <= 2 ? .55 : .42) * step(.01, iC.w); float c = cos(a), s = sin(a); p = vec3(p.x * c + (p.z - piv) * s, p.y, (p.z - piv) * c - p.x * s + piv); }
  if ((f & 128) != 0) { float w = cam.w * 1.3 + iP.x * .7 + p.x; p.xy += tm.y * .035 * vec2(sin(w), cos(w * 1.17)) * p.z; ao *= .94 + .06 * sin(w * 2.); }
  p *= vec3(iS.x, iS.x, iS.y); float c = cos(iP.w), s = sin(iP.w); p = vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z) + iP.xyz; n = vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z); if (min(col.r, min(col.g, col.b)) > .99) col.rgb *= iC.rgb; vFade = 0.;
  ` : 'vFade = (f & 4) != 0 ? uD[f & 3] : 0.;'}
  vR = p + uO.xyz; vN = n; vU = aU / 256.; vC = col; vL = lay; vF = f; vA = ao; gl_Position = uV * vec4(vR, 1.);
  ${inst ? 'int ln = (f >> 4) & 3; if (ln > 0 && (f & 128) == 0) { float ax = mod(floor(iP.w / 1.5708 + .5), 2.); float t = fract(tm.x + ax * .5); int on = t < .42 ? 3 : t < .48 ? 2 : 1; vC.a = on == ln ? 2. : .12; }' : ''}
}`;
export const worldFS = (inst, sign) => H + LIGHT + DITH + `
in vec3 vR; in vec3 vN; in vec2 vU; in vec4 vC; flat in int vL; flat in int vF; in float vA; in float vFade; out vec4 o;
uniform sampler2DArray uT; uniform sampler2D uM; uniform vec4 uMo; ${sign ? 'uniform sampler2D uG;' : ''} uniform vec4 uO; uniform float uIn;
void main() {
  float bd = bayer(gl_FragCoord.xy); ${inst ? '' : 'if (vFade > 0. && vFade > bd) discard;'} if (uIn < bd) discard;
  bool cut = vL >= ${L.CUT}; ${sign ? 'vec4 t = texture(uG, vU); t.a = .5; bool gls = false; float g = 0.; vec3 c = lin(t.rgb);' : `vec4 t = texture(uT, vec3(vU, float(vL)));
  if (cut) { vec2 dx = dFdx(vU), dy = dFdy(vU); float lod = .5 * log2(max(dot(dx, dx), dot(dy, dy)) * 65536.); t.a *= 1. + max(0., lod) * .22; if (t.a < .45) discard; }
  float tint = cut ? 1. : clamp(t.a * 2. - 1., 0., 1.), g = cut ? 0. : clamp(1. - t.a * 2., 0., 1.); vec3 c = lin(t.rgb) * mix(vec3(1.), lin(vC.rgb), tint);`}
  vec3 n = normalize(vN); if (!gl_FrontFacing && cut && (vF & 128) == 0) n = -n;
  if ((vF & 8) != 0) { vec2 w = (vR.xy - uMo.xy) * uMo.z; vec3 m = lin(texture(uM, w).rgb); c = lin(t.rgb) * m * 1.55; }
  float nl = dot(n, sun.xyz), leaf = (vF & 128) != 0 ? 1. : 0.; float dif = mix(max(nl, 0.), max(nl * .55 + .4, 0.), leaf); float sh = dif > 0. && sunC.a > 0. ? shadow(vR, n, nl) : 0.;
  vec3 amb = mix(gnd.rgb, skyA(), n.z * .5 + .5); float ao = clamp(vA, 0., 1.); vec3 L0 = amb * ao + sunC.rgb * dif * sh * mix(1., ao, .3) + sunC.rgb * leaf * .10 * max(-nl, 0.) * sh;
  float nt = sun.w; vec3 e = vec3(0.);
  ${sign ? 'e = c * nt * 1.1;' : `if (g > .02) { vec3 v = normalize(vR), r = reflect(v, n); float fr = .10 + .75 * pow(1. - max(dot(-v, n), 0.), 4.); vec3 rc = r.z > -.05 ? skyc(normalize(vec3(r.xy, max(r.z, .02)))) : gnd.rgb * .6; rc = mix(rc, hor.rgb * .35, smoothstep(.25, -.05, r.z)); c = mix(c, c * .6, g); float lit = h21(floor(vU) + floor(vR.xy + cam.xy * 0. - uO.xy) * .013 + vec2(float(vL)) * .37); bool shop = vL >= ${L.storeglass} && vL <= ${L.store3}; if (shop) lit = .7 + .2 * lit; e = g * rc * fr + (shop ? .30 : 1.) * (vL == ${L.carglass} ? 0. : 1.) * g * nt * step(.56, lit) * mix(vec3(1.0, .66, .34), vec3(.8, .85, .95), step(.93, lit)) * (.35 + .65 * fract(lit * 17.)) * (.3 + t.r * 2.2) * .9; }
  if ((vF & 64) != 0 && !cut) { e += c * nt * 2.4; } int ln = (vF >> 4) & 3; if (ln > 0 && (vF & 128) == 0) { c *= min(vC.a, 1.); e += c * step(1., vC.a) * 1.5; }`}
  o = vec4(tone(fogged(c * L0 + e, vR)), 1.);
}`;
export const shadowFS = H + `in vec2 vU; flat in int vL; in float vFade; in vec3 vR; uniform sampler2DArray uT; void main() { if (vFade > .5) discard; if (vL >= ${L.CUT}) { if (texture(uT, vec3(vU, float(vL))).a < .45) discard; } }`;
// ---- the whole city as prisms
const FADE = `uniform sampler2D uF; uniform vec4 uO; uniform vec4 uTb; float tf(float t) { ivec2 q = ivec2(uTb.xy) + ivec2(int(t) & 7, int(t) >> 3); if (q.x < 0 || q.y < 0 || q.x > 127 || q.y > 127) return 0.; return texelFetch(uF, q, 0).r; } vec3 c565(float c) { int k = int(c + .5); return vec3(float(k >> 11) / 31., float((k >> 5) & 63) / 63., float(k & 31) / 31.); }`;
export const farWallVS = cells => H + FADE + `
layout(location=0) in vec4 aE; layout(location=1) in vec2 aZ; layout(location=2) in vec2 aH; layout(location=3) in vec4 aM; uniform mat4 uV;
out vec3 vR; out vec2 vU; flat out vec3 vN; flat out vec3 vC; flat out int vL; out float vY; flat out float vS;
const int CE[23] = int[23](${cells.map(c => c[0]).join(',')}); const float BW[23] = float[23](${cells.map(c => c[1].toFixed(2)).join(',')});
void main() { int k = gl_VertexID; float s = (k == 1 || k == 2 || k == 4) ? 1. : 0., t = (k == 2 || k == 4 || k == 5) ? 1. : 0.; int a = int(aM.y); bool ctx = a > 127; a &= 63; if (!ctx && tf(aM.x) > .99) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 p0 = aE.xy * .05, p1 = aE.zw * .05, d = p1 - p0; float l = length(d), z = aZ.x * .1, h = aZ.y * .1; vec3 p = vec3(mix(p0, p1, s), z - 1.5 + (h + 1.5) * t); vR = p + uO.xyz; vN = vec3(d.y, -d.x, 0.) / max(l, .01); vC = c565(aH.x); vL = CE[a]; float fl = max(1., floor(aM.z + .0)); if (h / fl > 5.) fl = max(1., floor(h / 3.3)); float nb = max(1., floor(l / BW[a] + .5)); vU = vec2(s * nb, ((h + 1.5) * t - 1.5) / h * fl); vY = p.z - z; vS = aM.w; gl_Position = uV * vec4(vR, 1.); }`;
export const farWallFS = H + LIGHT + DITH + `uniform sampler2DArray uT; in vec3 vR; in vec2 vU; flat in vec3 vN; flat in vec3 vC; flat in int vL; in float vY; flat in float vS; out vec4 o;
void main() { vec4 t = texture(uT, vec3(vU, float(vL))); float tint = clamp(t.a * 2. - 1., 0., 1.), g = clamp(1. - t.a * 2., 0., 1.); vec3 c = lin(t.rgb) * mix(vec3(1.), lin(vC), tint); float nl = max(dot(vN, sun.xyz), 0.), sh = nl > 0. ? shadow(vR, vN, nl) : 0.; float ao = .62 + .38 * clamp(vY / 14., 0., 1.); vec3 amb = mix(gnd.rgb, skyA(), .5) * ao; vec3 v = normalize(vR), r = reflect(v, vN); vec3 rc = skyc(normalize(vec3(r.xy, max(abs(r.z), .03)))); float fr = .08 + .7 * pow(1. - max(dot(-v, vN), 0.), 4.);
  float lit = h21(floor(vU) + vS * .173); vec3 e = g * rc * fr * .8 + g * sun.w * step(.58, lit) * mix(vec3(1., .68, .36), vec3(.8, .86, .95), step(.92, lit)) * (.3 + .6 * fract(lit * 17.)); o = vec4(tone(fogged(c * (amb + sunC.rgb * nl * sh * mix(.75, 1., ao)) + e, vR)), 1.); }`;
export const farRoofVS = H + FADE + `layout(location=0) in vec3 aQ; layout(location=1) in float aK; layout(location=2) in vec4 aM; uniform mat4 uV; out vec3 vR; flat out vec3 vC; flat out float vP; flat out float vS;
void main() { if (aM.w < .5 && tf(aM.x) > .99) { gl_Position = vec4(2., 2., 2., 1.); return; } vR = vec3(aQ.xy * .05, aQ.z * .1) + uO.xyz; vC = c565(aK); vP = aM.y; vS = aM.z; gl_Position = uV * vec4(vR, 1.); }`;
export const farRoofFS = H + LIGHT + `in vec3 vR; flat in vec3 vC; flat in float vP; flat in float vS; out vec4 o; void main() { vec3 n = vP < .5 ? vec3(0., 0., 1.) : normalize(cross(dFdx(vR), dFdy(vR))); if (n.z < 0.) n = -n; float nl = max(dot(n, sun.xyz), 0.), sh = shadow(vR, n, nl); vec3 c = lin(vC) * (.9 + .2 * fract(vS * .37)); vec3 amb = mix(gnd.rgb, skyA(), n.z * .5 + .5); o = vec4(tone(fogged(c * (amb + sunC.rgb * nl * sh), vR)), 1.); }`;
// ---- distant ground: 32 m terrain wearing the painted survey maps
export const terrVS = H + `layout(location=0) in vec2 aQ; uniform mat4 uV; uniform vec4 uO; uniform highp sampler2D uZt; uniform vec4 uTz; out vec3 vR; out vec2 vW; void main() { vec2 w = aQ * uO.w; ivec2 q = ivec2(uTz.xy + w / 32. + .5); float z = texelFetch(uZt, clamp(q, ivec2(0), ivec2(1088)), 0).r; vR = vec3(w + uO.xy, z + uO.z); vW = w; gl_Position = uV * vec4(vR, 1.); }`;
export const terrFS = H + LIGHT + `in vec3 vR; in vec2 vW; out vec4 o; uniform sampler2D uM, uOv, uCx, uF; uniform vec4 uMf, uOvm, uCxm; uniform vec3 uTg; uniform float uSea;
void main() { vec2 w = vR.xy; vec2 tq = (w - org.xy) / 256.; ivec2 ti = ivec2(floor(tq)); if (ti.x >= 0 && ti.y >= 0 && ti.x < 128 && ti.y < 128 && texelFetch(uF, ti, 0).r > .6) discard;
  vec3 c; bool got = false; if (uMf.w > 0.) { c = texture(uM, vW * uMf.z).rgb; got = !(abs(c.r - .227) < .025 && abs(c.g - .29) < .025 && abs(c.b - .298) < .03); } if (!got) { vec2 ov = (w - uOvm.xy) * uOvm.zw; vec4 k = texture(uOv, ov); vec2 cx = (w - uCxm.xy) * uCxm.zw; vec3 x = texture(uCx, cx).rgb; bool in_ = ov.x > 0. && ov.y > 0. && ov.x < 1. && ov.y < 1.; bool wat = abs(k.r - .227) < .02 && abs(k.g - .29) < .02; c = in_ && !wat ? k.rgb : x; }
  vec3 n = normalize(cross(dFdx(vR), dFdy(vR))); if (n.z < 0.) n = -n; float nl = max(dot(n, sun.xyz), 0.); vec3 amb = skyA(); o = vec4(tone(fogged(lin(c) * (amb * .82 + sunC.rgb * nl * shadow(vR, n, nl) * .92), vR)), 1.); }`;
export const seaFS = H + LIGHT + `in vec3 vR; in vec2 vW; out vec4 o; void main() { vec2 p = vR.xy + cam.xy; float d = length(vR); float t = cam.w; vec3 v = vR / d; vec2 g = vec2(0.); float amp = 1. / (1. + d * .006); 
  for (int i = 0; i < 4; i++) { float f = .11 * pow(2.1, float(i)); vec2 k = vec2(cos(float(i) * 1.9 + .6), sin(float(i) * 1.9 + .6)); float ph = dot(p, k) * f + t * (.9 + .5 * float(i)); g += k * cos(ph + sin(dot(p, k.yx) * f * .7)) * .05 * (i > 1 ? amp : 1.) * (1. / (1. + d * .0012)); } vec3 n = normalize(vec3(-g, 1.)); vec3 r = reflect(v, n); r.z = abs(r.z); float fr = .03 + .97 * pow(1. - max(dot(-v, n), 0.), 5.); vec3 c = mix(vec3(.018, .045, .048) * (sunC.rgb * .55 + sky.rgb), skyc(r), fr * .82); float s = pow(max(dot(r, sun.xyz), 0.), 220.) * sunC.a; c += sunC.rgb * s * 2.2; o = vec4(tone(fogged(c, vR)), 1.); }`;
export const seaVS = H + `layout(location=0) in vec2 aQ; uniform mat4 uV; uniform vec4 uO; out vec3 vR; out vec2 vW; void main() { vR = vec3(aQ * uO.w + uO.xy, uO.z); vW = aQ; gl_Position = uV * vec4(vR, 1.); }`;
export const skyVS = `#version 300 es
out vec2 q; void main() { q = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(q, .99999, 1.); }`;
export const skyFS = H + LIGHT + `in vec2 q; uniform vec3 uR, uU, uFw; out vec4 o; float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void main() { vec3 d = normalize(uFw + uR * q.x + uU * q.y); vec3 c = skyc(vec3(d.xy, max(d.z, 0.))); if (d.z > .01) { vec2 p = d.xy / (d.z + .12) * 1.9 + cam.w * .0016; float n = ns(p) * .5 + ns(p * 2.3) * .27 + ns(p * 5.1) * .15 + ns(p * 11.) * .08; float k = smoothstep(.52, .84, n) * smoothstep(.01, .22, d.z) * .75; vec3 cl = mix(sky.rgb * .9 + hor.rgb * .5, sunC.rgb * .42 + hor.rgb * .7, .55 + .45 * (n - .5) * 2.); c = mix(c, cl, k); vec2 sq = d.xy / (d.z + .3) * 420., sp = floor(sq); float sr = h21(sp + 7.); c += vec3(step(.9988, h21(sp))) * smoothstep(.16 + .2 * sr, .0, length(fract(sq) - .5)) * sun.w * (.25 + .6 * sr) * smoothstep(.02, .3, d.z) * (1. - k); }
  float s = dot(d, sun.xyz); c += sunC.rgb * smoothstep(.99985, .99993, s) * 14. * sunC.a; o = vec4(tone(c), 1.); }`;
// soft light pools under street lamps, glow at the lamp
export const poolVS = H + `layout(location=4) in vec4 iP; uniform mat4 uV; uniform vec4 uO; out vec2 q; out vec3 vR; void main() { int k = gl_VertexID; q = vec2((k == 1 || k == 2 || k == 4) ? 1. : -1., (k == 2 || k == 4 || k == 5) ? 1. : -1.); vR = iP.xyz + uO.xyz + vec3(q * iP.w, .06); gl_Position = uV * vec4(vR, 1.); gl_Position.z -= .0009 * gl_Position.w; }`;
export const poolFS = H + LIGHT + `in vec2 q; in vec3 vR; out vec4 o; void main() { float r = dot(q, q), a = pow(max(0., 1. - r), 2.2) * sun.w * exp(-length(vR) * .0016); o = vec4(vec3(1., .74, .44) * a * .34, 1.); }`;
// distant trees: crossed cards from the model set, 12 bytes each
export const farTreeVS = H + FADE + `in vec4 aP; in vec4 aN; in vec2 aU; in vec4 aC; in vec4 iP; in vec4 iC; uniform mat4 uV; uniform vec3 uLf[10]; out vec3 vR; out vec3 vN; out vec2 vU; out vec4 vC; flat out int vL; flat out int vF; out float vA; out float vFade;
void main() { if (tf(iC.x) > .99) { gl_Position = vec4(2., 2., 2., 1.); return; } vec3 p = aP.xyz * vec3(.01, .01, .0125); float h = iC.z / 7., r = max(iC.w / 25., h * (iC.y == 5. || iC.y == 6. ? .18 : .29)); float a = iP.x * .37, c = cos(a), s = sin(a); p *= vec3(r, r, h); p = vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z) + iP.xyz * .05; vec3 n = aN.xyz; vN = vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z); vR = p + uO.xyz; vU = aU / 256.; vF = int(aP.w); vL = int(aC.x * 255. + .5); int k = int(iC.y); vC = vec4((vF & 128) != 0 ? uLf[k] * (.9 + .2 * fract(iP.y * .173)) : aC.yzw, 1.); vA = aN.w; vFade = 0.; gl_Position = uV * vec4(vR, 1.); }`;
