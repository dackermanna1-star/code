import { L } from './layers.js';
const H = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2D; precision highp sampler2DShadow;
layout(std140) uniform F { mat4 VP; mat4 S0; mat4 S1; mat4 S2; vec4 cam; vec4 sun; vec4 sunC; vec4 sky; vec4 gnd; vec4 fog; vec4 hor; vec4 tm; vec4 org; vec4 lmo; vec4 fx; vec4 pl[16]; };
// lmo: lamp map corner rel. camera, 1/size, on | fx: wind xy, moving-shadow on, reflections on | pl: 8 point lights (position rel. camera + reach, colour + falloff)
// cam: xyz world position (z), w time | sun: dir, night 0..1 | fog: density, height falloff, -, exposure | tm: signal phase, wind, detail on, near pass | org: tile grid origin rel. camera, inv tile
`;
const LIGHT = `
uniform sampler2DShadow uS0, uS1, uS2; uniform sampler2D uLm; uniform samplerCube uE;
vec3 skyc(vec3 d) { float h = max(d.z, 0.); vec3 c = mix(hor.rgb, sky.rgb, 1. - exp(-h * 4.2)); c *= 1. - .30 * h; float s = max(dot(d, sun.xyz), 0.); c += sunC.rgb * (pow(s, 5.) * .05 + pow(s, 48.) * .10) * vec3(1., .92, .8); return c; }
float cascade(sampler2DShadow s, vec3 p, float t) { float k = 0.; k += texture(s, vec3(p.xy + t * vec2(-.5, -.5), p.z)); k += texture(s, vec3(p.xy + t * vec2(.5, -.5), p.z)); k += texture(s, vec3(p.xy + t * vec2(-.5, .5), p.z)); k += texture(s, vec3(p.xy + t * vec2(.5, .5), p.z)); return k * .25; }
float tent(sampler2DShadow s, vec3 p, float t) { float k = texture(s, p) * 4.; for (int i = -1; i <= 1; i += 2) { k += (texture(s, p + vec3(t * float(i), 0., 0.)) + texture(s, p + vec3(0., t * float(i), 0.))) * 2.; k += texture(s, p + vec3(t * float(i), t, 0.)) + texture(s, p + vec3(t * float(i), -t, 0.)); } return k / 16.; }
float shadow(vec3 r, vec3 n, float nl) {
  float mv = 1.; if (fx.z > 0.) { vec4 m = S2 * vec4(r + n * .03 + sun.xyz * .03, 1.); vec3 q = m.xyz * .5 + .5; if (max(abs(m.x), abs(m.y)) < .98 && q.z < 1.) mv = cascade(uS2, q, 1.5 / 1024.); }
  vec4 a = S0 * vec4(r + n * (.04 + .06 * (1. - nl)) + sun.xyz * .03, 1.); vec3 p = a.xyz * .5 + .5; vec2 e = abs(a.xy); float m = max(e.x, e.y);
  if (m < .97 && p.z < 1.) return min(mv, tent(uS0, p, 1.35 / 3072.));
  a = S1 * vec4(r + n * .35 + sun.xyz * .2, 1.); p = a.xyz * .5 + .5; e = abs(a.xy); m = max(e.x, e.y); if (m < 1. && p.z < 1.) return min(mv, mix(cascade(uS1, p, 1.3 / 2048.), 1., smoothstep(.86, 1., m))); return mv;
}
vec3 fogged(vec3 c, vec3 r) { float d = length(r), z0 = cam.z, b = fog.y, dz = r.z; float t = abs(dz) < .5 ? exp(-z0 * b) : (exp(-z0 * b) - exp(-(z0 + dz) * b)) / (b * dz); float f = 1. - exp(-fog.x * d * max(t, .0) - fog.x * .12 * d); vec3 v = r / max(d, .001); vec3 fc = mix(hor.rgb, skyc(vec3(v.xy, abs(v.z) * .3)), .35); return mix(c, fc, clamp(f, 0., 1.)); }
vec4 fin(vec3 c, vec3 r) { return vec4(clamp(fogged(c, r), vec3(0.), vec3(200.)), min(length(r), 6e4)); }
vec3 skyA() { vec3 a = sky.rgb * .75 + hor.rgb * .35; return mix(vec3(dot(a, vec3(.36, .36, .28))) * vec3(1.02, 1., .97), a, .38); }
vec3 lin(vec3 c) { return c * c * (.7 + .3 * c); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
// street lamps, shop light, headlights and fires, from the map drawn around the viewer
vec3 lamps(vec3 r, vec3 n) { if (lmo.w <= 0.) return vec3(0.); vec2 q = (r.xy - lmo.xy) * lmo.z; vec2 e = abs(q - .5); if (max(e.x, e.y) > .495) return vec3(0.); vec4 t = textureLod(uLm, q, 0.); float L = dot(t.rgb, vec3(.3333)); if (L < 2e-4) return vec3(0.); float dz = t.a / L - r.z; float at = dz > 0. ? 1. / (1. + dz * .035) : exp(dz * .8); return t.rgb * at * (.35 + .65 * clamp(n.z * (dz > 0. ? 1. : -1.) * .6 + .55, 0., 1.)) * smoothstep(.495, .42, max(e.x, e.y)); }
vec3 points(vec3 r, vec3 n) { vec3 s = vec3(0.); for (int i = 0; i < 8; i++) { vec4 p = pl[i * 2]; if (p.w <= 0.) break; vec3 d = p.xyz - r; float l = dot(d, d), a = 1. - l / (p.w * p.w); if (a <= 0.) continue; s += pl[i * 2 + 1].rgb * (max(dot(n, d) * inversesqrt(l), 0.) * .8 + .2) * a * a / (1. + l * pl[i * 2 + 1].w); } return s; }
vec3 env(vec3 r, float rough) { return fx.w > 0. ? textureLod(uE, r, rough * 5.5).rgb : (r.z > -.05 ? skyc(normalize(vec3(r.xy, max(r.z, .02)))) : gnd.rgb * .6); }
`;
const DITH = `float bayer(vec2 p) { ivec2 q = ivec2(p) & 3; int v = q.x ^ q.y; int b = ((v & 1) << 3) | ((q.y & 1) << 2) | (v & 2) | ((q.y & 2) >> 1); return (float(b) + .5) / 16.; }\n`;
const SKEL = `void person(int lim, inout vec3 p, inout vec3 n) { float w = iC.w * 6.283 + cam.w * 6.6, piv = lim <= 2 ? .84 : 1.4, a = sin(w + (lim == 1 || lim == 4 ? 0. : 3.1416)) * (lim <= 2 ? .55 : .42) * step(.01, iC.w); p = vec3(p.x * cos(a) + (p.z - piv) * sin(a), p.y, (p.z - piv) * cos(a) - p.x * sin(a) + piv); }`;
// ---- everything built from quads: streets, buildings, furniture, vehicles, trees
export const worldVS = inst => H + `
in vec4 aP; in vec4 aN; in vec2 aU; in vec4 aC; ${inst ? 'in vec4 iP; in vec2 iS; in vec4 iC; in vec4 iQ; uniform vec4 uW;' : ''}
uniform vec4 uO; uniform vec4 uD; uniform mat4 uV; uniform float uZ;
out vec3 vR; out vec3 vN; out vec2 vU; out vec4 vC; flat out int vL; flat out int vF; out float vA; out float vFade;
${inst ? `vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
${SKEL}` : ''}
void main() {
  vec3 p = aP.xyz * vec3(.01, .01, .0125); int f = int(aP.w); vec3 n = aN.xyz; float ao = aN.w; int lay = int(aC.x * 255. + .5); vec4 col = vec4(aC.yzw, 1.); vU = aU / 256.; vF = f;
  ${inst ? `
  int lim = f >> 8; vFade = 0.; float lampk = -1.;
  if ((f & 128) != 0) {                                 // leaves: cards keep their shape whatever the crown's proportions, and sway
    vec3 c0 = p * vec3(iS.x, iS.x, iS.y); float sz = float(lim & 127) / 64. * iS.x; if (sz > 0.) { float h = fract(sin(dot(aP.xyz, vec3(.1271, .3117, .0747))) * 437.5453), h2 = fract(h * 57.31), h3 = fract(h * 311.7); float az = h * 6.283, el = (h2 - .25) * 1.5, ro = h3 * 6.283; vec3 U = vec3(-sin(az), cos(az), 0.), V = vec3(-cos(az) * sin(el), -sin(az) * sin(el), cos(el)); vec2 q = rot(vU * 2. - 1., ro) * sz; c0 += U * q.x + V * q.y; col.rgb *= .80 + .40 * h2; }
    float w = cam.w * 1.1 + iP.x * .31 + c0.x * .5; float am = tm.y * .012 * c0.z; c0.xy += am * vec2(sin(w), cos(w * 1.17)) + tm.y * .035 * vec2(sin(cam.w * 4.3 + c0.z * 2.1 + c0.y * 3.), cos(cam.w * 3.7 + c0.x * 2.7)); p = c0; ao *= .96 + .04 * sin(w * 2.);
  } else if (lim > 0 && lim < 8) { person(lim, p, n); p *= vec3(iS.x, iS.x, iS.y); }
  else { if (lim >= 20 && lim < 22) { vec2 pv = vec2(lim == 20 ? uW.x : uW.y, uW.z); p.xz = rot(p.xz - pv, -iQ.z) + pv; n.xz = rot(n.xz, -iQ.z); if (lim == 20) { vec2 c = vec2(uW.x, sign(aP.y) * uW.w); p.xy = rot(p.xy - c, iQ.w) + c; n.xy = rot(n.xy, iQ.w); } }
    else if (lim >= 8 && lim < 15) { int st = int(iC.w * 255. + .5); float bl = step(.5, fract(cam.w * 1.5 + iP.w)); lampk = lim == 8 ? ((st & 1) != 0 ? 2.2 : 0.) : lim == 9 ? ((st & 2) != 0 ? 2.6 : (st & 1) != 0 ? 1.15 : 0.) : lim == 10 ? ((st & 4) != 0 ? bl * 2.4 : 0.) : lim == 11 ? ((st & 8) != 0 ? bl * 2.4 : 0.) : lim == 12 ? ((st & 16) != 0 ? 1.6 : 0.) : (st & 32) != 0 ? step(.5, fract(cam.w * 2.3 + (lim == 14 ? .5 : 0.))) * 4. : 0.; }
    p *= vec3(iS.x, iS.x, iS.y); if (uW.z > 0.) { p.xz = rot(p.xz, iQ.x); n.xz = rot(n.xz, iQ.x); p.yz = rot(p.yz, iQ.y); n.yz = rot(n.yz, iQ.y); } }
  p.xy = rot(p.xy, iP.w); n.xy = rot(n.xy, iP.w); p += iP.xyz; if (min(aC.y, min(aC.z, aC.w)) > .99) col.rgb *= iC.rgb;
  if (lampk >= 0.) { vF = 48; col.a = lampk > 0. ? 1. + lampk : .55; }
  ` : 'vFade = (f & 4) != 0 ? uD[f & 3] : 0.;'}
  vR = p + uO.xyz; vN = n; vC = col; vL = lay; vA = ao; gl_Position = uV * vec4(vR, 1.);
  ${inst ? 'int ln = (f >> 4) & 3; if (ln > 0 && (f & 128) == 0) { float ax = mod(floor(iP.w / 1.5708 + .5), 2.); float t = fract(tm.x + ax * .5); int on = t < .42 ? 3 : t < .48 ? 2 : 1; vC.a = on == ln ? 3. : .12; }' : ''}
}`;
// surface numbers: r normal strength is baked into uN (xy normal, z roughness, w metalness)
export const worldFS = (inst, sign) => H + LIGHT + DITH + `
in vec3 vR; in vec3 vN; in vec2 vU; in vec4 vC; flat in int vL; flat in int vF; in float vA; in float vFade; out vec4 o;
uniform sampler2DArray uT, uN; uniform sampler2D uM, uNz; uniform vec4 uMo; ${sign ? 'uniform sampler2D uG;' : ''} uniform vec4 uO; uniform float uIn;
void main() {
  float bd = bayer(gl_FragCoord.xy); ${inst ? '' : 'if (vFade > 0. && vFade > bd) discard;'} if (uIn < bd) discard;
  bool cut = vL >= ${L.CUT}; vec2 dx = dFdx(vU), dy = dFdy(vU); vec3 px = dFdx(vR), py = dFdy(vR); float dist = length(vR); vec3 v = vR / max(dist, .001), wp = vR + cam.xyz;
  ${sign ? 'vec4 t = texture(uG, vU); t.a = .5; float g = 0.; vec3 c = lin(t.rgb); vec4 nm = vec4(.5, .5, .55, 0.);' : `vec4 t = texture(uT, vec3(vU, float(vL)));
  if (cut) { float lod = .5 * log2(max(dot(dx, dx), dot(dy, dy)) * 65536.); t.a *= 1. + max(0., lod) * .22; if (t.a < .45) discard; }
  float tint = cut ? 1. : clamp(t.a * 2. - 1., 0., 1.), g = cut ? 0. : clamp(1. - t.a * 2., 0., 1.); vec3 c = lin(t.rgb) * mix(vec3(1.), lin(vC.rgb), tint); vec4 nm = texture(uN, vec3(vU, float(vL)));`}
  vec3 n0 = normalize(vN), n; if (!gl_FrontFacing && cut && (vF & 128) == 0) n0 = -n0; n = n0; float leaf = (vF & 128) != 0 ? 1. : 0., rough = nm.z, met = nm.w;
  if (leaf < .5 && dist < 160.) { float det = dx.x * dy.y - dx.y * dy.x; vec3 T = (px * dy.y - py * dx.y) * sign(det), B = (py * dx.x - px * dy.x) * sign(det); T -= n0 * dot(T, n0); B -= n0 * dot(B, n0); float lt = dot(T, T), lb = dot(B, B); if (lt > 1e-20 && lb > 1e-20) { vec2 b = (nm.xy * 2. - 1.) * smoothstep(160., 60., dist); n = normalize(n0 + T * inversesqrt(lt) * b.x * 1.3 + B * inversesqrt(lb) * b.y * 1.3); } }
  if ((vF & 8) != 0) { vec2 w = (vR.xy - uMo.xy) * uMo.z; vec3 m = lin(texture(uM, w).rgb); c = lin(t.rgb) * m * 1.55; }
  ${sign ? '' : `
  // weather: broad staining, soot streaks down walls, splash dirt at the foot, grain close up
  if (leaf < .5 && !cut${inst ? ' && dist < 90.' : ''}) {
    float gr = 1. - g; ${inst ? 'float dirt = texture(uNz, vU * .7 + fract(uO.xy + vC.rg * 7.)).r; if (vL != ' + L.carside + ') c *= 1. - .22 * smoothstep(.45, .8, dirt) * gr; else { c *= 1. - .14 * smoothstep(.5, .8, dirt) * gr; }' : `
    if (n0.z > .6) { vec4 a = texture(uNz, wp.xy / 64.), b = texture(uNz, wp.xy / 11.), d = texture(uNz, wp.xy / .9); float near = smoothstep(26., 4., dist); bool road = vL == ${L.asphalt}; float st = smoothstep(.5, .78, b.r * .6 + a.r * .45);
      c *= mix(vec3(1.), vec3(.60, .58, .56), st * (road ? .55 : .42) * gr); c *= 1. + (a.g - .5) * .34; c *= 1. + (d.g - .5) * (road ? 1.05 : .5) * near; n.xy += (vec2(d.g, d.a) - .5) * (road ? .62 : .26) * near; n = normalize(n);
      if (road) { float cr = smoothstep(.035, .0, abs(b.b - .5)) * smoothstep(.45, .7, a.r) * near; c *= 1. - cr * .55; rough = mix(rough, .52, st * .7); } else rough = mix(rough, .7, st * .4); }
    else if (abs(n0.z) < .5) { vec2 w = vec2(dot(wp.xy, vec2(-n0.y, n0.x)), wp.z); vec4 a = texture(uNz, w / 32.), b = texture(uNz, vec2(w.x / 5., w.y / 48.)), d = texture(uNz, w / 1.6); float near = smoothstep(24., 5., dist);
      float so = smoothstep(.46, .8, b.r * .75 + a.r * .35), foot = clamp(1. - vA, 0., 1.); c *= mix(vec3(1.), vec3(.58, .54, .50), clamp(so * .52 + foot * smoothstep(.3, .7, a.g) * .7, 0., .8) * gr); c *= 1. + (a.g - .5) * .30 * gr; c *= 1. + (d.g - .5) * .34 * near * gr; rough = mix(rough, .9, so * .3 * gr); rough += (d.r - .5) * .1 * g; }`}
  }`}
  float nl = dot(n, sun.xyz), dif = mix(max(nl, 0.), max(nl * .55 + .4, 0.), leaf), sh = dif > 0. && sunC.a > 0. ? shadow(vR, n0, max(dot(n0, sun.xyz), 0.)) : 0.;
  vec3 amb = mix(gnd.rgb, skyA(), n.z * .5 + .5); float ao = clamp(vA, 0., 1.); vec3 pt = points(vR, n), L0 = amb * ao + sunC.rgb * dif * sh * mix(1., ao, .3) + sunC.rgb * leaf * vec3(.16, .17, .05) * max(-nl, 0.) * sh + lamps(vR, n0) * mix(1., ao, .5) + pt;
  float nt = sun.w; vec3 e = vec3(0.);
  // specular: sun highlight plus what the reflection cube sees
  { vec3 r = reflect(v, n), h = normalize(sun.xyz - v); float nv = max(dot(-v, n), 0.), f5 = pow(1. - nv, 5.); bool paint = ${sign ? 'false' : `vL == ${L.carside} || vL == ${L.carfront}`}; float rg = paint ? .06 : g > .5 ? .03 : clamp(rough, .08, 1.); vec3 F0 = mix(vec3(.04), c, met); vec3 F = F0 + (max(vec3(1. - rg), F0) - F0) * f5; float a2 = rg * rg; a2 *= a2; a2 = max(a2, .0004); float nh = max(dot(n, h), 0.), dd = nh * nh * (a2 - 1.) + 1.; float D = a2 / (3.1416 * dd * dd), vis = .25 / max(mix(max(nl, 0.) * nv, 1., .12 + rg * .4), .02);
    if (leaf < .5) { float occ = mix(ao, 1., .35) * (rg > .6 ? .55 : 1.); e += env(r, rg) * F * occ * (g > .5 ? 1.6 + 2.2 * (1. - f5) : 1.); e += sunC.rgb * min(D * vis, 60.) * F * max(nl, 0.) * sh; c *= 1. - met * .85; } else e += sunC.rgb * .05 * pow(nh, 12.) * sh; }
  ${sign ? 'e += c * nt * 1.1;' : `if (g > .02) { c = mix(c, c * .62, g); float lit = h21(floor(vU) + floor(vR.xy + cam.xy * 0. - uO.xy) * .013 + vec2(float(vL)) * .37); bool shop = vL >= ${L.storeglass} && vL <= ${L.store3}; if (shop) lit = .7 + .2 * lit; e += (shop ? .42 : 1.) * (vL == ${L.carglass} ? 0. : 1.) * g * nt * step(.56, lit) * mix(vec3(1.0, .66, .34), vec3(.8, .85, .95), step(.93, lit)) * (.35 + .65 * fract(lit * 17.)) * (.3 + t.r * 2.2) * .9; }
  if ((vF & 64) != 0 && !cut) { e += c * nt * 5.; } int ln = (vF >> 4) & 3; if (ln > 0 && (vF & 128) == 0) { c *= min(vC.a, 1.); e += c * max(vC.a - 1., 0.) * (1.2 + 1.6 * nt); }`}
  o = fin(c * L0 + e, vR);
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
export const farWallFS = H + LIGHT + DITH + `uniform sampler2DArray uT; uniform sampler2D uNz; in vec3 vR; in vec2 vU; flat in vec3 vN; flat in vec3 vC; flat in int vL; in float vY; flat in float vS; out vec4 o;
void main() { vec4 t = texture(uT, vec3(vU, float(vL))); float tint = clamp(t.a * 2. - 1., 0., 1.), g = clamp(1. - t.a * 2., 0., 1.); vec3 c = lin(t.rgb) * mix(vec3(1.), lin(vC), tint); float nl = max(dot(vN, sun.xyz), 0.), sh = nl > 0. ? shadow(vR, vN, nl) : 0.; float ao = .62 + .38 * clamp(vY / 14., 0., 1.); vec3 amb = mix(gnd.rgb, skyA(), .5) * ao; vec3 v = normalize(vR), r = reflect(v, vN); vec3 rc = skyc(normalize(vec3(r.xy, max(abs(r.z), .03)))); float fr = .10 + .7 * pow(1. - max(dot(-v, vN), 0.), 4.); vec3 wp = vR + cam.xyz; vec2 wq = vec2(dot(wp.xy, vec2(-vN.y, vN.x)), wp.z); float so = texture(uNz, wq / 40.).r * .55 + texture(uNz, vec2(wq.x / 7., wq.y / 60.)).r * .45; c *= 1. - .42 * smoothstep(.46, .78, so) * (1. - g);
  float lit = h21(floor(vU) + vS * .173); vec3 e = g * rc * fr * .8 + g * sun.w * step(.58, lit) * mix(vec3(1., .68, .36), vec3(.8, .86, .95), step(.92, lit)) * (.3 + .6 * fract(lit * 17.)); o = fin(c * (amb + sunC.rgb * nl * sh * mix(.75, 1., ao)) + e, vR); }`;
export const farRoofVS = H + FADE + `layout(location=0) in vec3 aQ; layout(location=1) in float aK; layout(location=2) in vec4 aM; uniform mat4 uV; out vec3 vR; flat out vec3 vC; flat out float vP; flat out float vS;
void main() { if (aM.w < .5 && tf(aM.x) > .99) { gl_Position = vec4(2., 2., 2., 1.); return; } vR = vec3(aQ.xy * .05, aQ.z * .1) + uO.xyz; vC = c565(aK); vP = aM.y; vS = aM.z; gl_Position = uV * vec4(vR, 1.); }`;
export const farRoofFS = H + LIGHT + `in vec3 vR; flat in vec3 vC; flat in float vP; flat in float vS; out vec4 o; void main() { vec3 n = vP < .5 ? vec3(0., 0., 1.) : normalize(cross(dFdx(vR), dFdy(vR))); if (n.z < 0.) n = -n; float nl = max(dot(n, sun.xyz), 0.), sh = shadow(vR, n, nl); vec3 c = lin(vC) * (.9 + .2 * fract(vS * .37)); vec3 amb = mix(gnd.rgb, skyA(), n.z * .5 + .5); o = fin(c * (amb + sunC.rgb * nl * sh), vR); }`;
// ---- distant ground: 32 m terrain wearing the painted survey maps
export const terrVS = H + `layout(location=0) in vec2 aQ; uniform mat4 uV; uniform vec4 uO; uniform highp sampler2D uZt; uniform vec4 uTz; out vec3 vR; out vec2 vW; void main() { vec2 w = aQ * uO.w; ivec2 q = ivec2(uTz.xy + w / 32. + .5); float z = texelFetch(uZt, clamp(q, ivec2(0), ivec2(1088)), 0).r; vR = vec3(w + uO.xy, z + uO.z); vW = w; gl_Position = uV * vec4(vR, 1.); }`;
export const terrFS = H + LIGHT + `in vec3 vR; in vec2 vW; out vec4 o; uniform sampler2D uM, uOv, uCx, uF; uniform vec4 uMf, uOvm, uCxm; uniform vec3 uTg; uniform float uSea;
void main() { vec2 w = vR.xy; vec2 tq = (w - org.xy) / 256.; ivec2 ti = ivec2(floor(tq)); if (ti.x >= 0 && ti.y >= 0 && ti.x < 128 && ti.y < 128 && texelFetch(uF, ti, 0).r > .6) discard;
  vec3 c; bool got = false; if (uMf.w > 0.) { c = texture(uM, vW * uMf.z).rgb; got = !(abs(c.r - .227) < .025 && abs(c.g - .29) < .025 && abs(c.b - .298) < .03); } if (!got) { vec2 ov = (w - uOvm.xy) * uOvm.zw; vec4 k = texture(uOv, ov); vec2 cx = (w - uCxm.xy) * uCxm.zw; vec3 x = texture(uCx, cx).rgb; bool in_ = ov.x > 0. && ov.y > 0. && ov.x < 1. && ov.y < 1.; bool wat = abs(k.r - .227) < .02 && abs(k.g - .29) < .02; c = in_ && !wat ? k.rgb : x; }
  vec3 n = normalize(cross(dFdx(vR), dFdy(vR))); if (n.z < 0.) n = -n; float nl = max(dot(n, sun.xyz), 0.); vec3 amb = skyA(); o = fin(lin(c) * (amb * .82 + sunC.rgb * nl * shadow(vR, n, nl) * .92), vR); }`;
export const seaFS = H + LIGHT + `uniform sampler2D uNz; in vec3 vR; in vec2 vW; out vec4 o; void main() { vec2 p = vR.xy + cam.xy; float d = length(vR); float t = cam.w; vec3 v = vR / d; vec2 g = vec2(0.); float amp = 1. / (1. + d * .006); 
  for (int i = 0; i < 4; i++) { float f = .11 * pow(2.1, float(i)); vec2 k = vec2(cos(float(i) * 1.9 + .6), sin(float(i) * 1.9 + .6)); float ph = dot(p, k) * f + t * (.9 + .5 * float(i)); g += k * cos(ph + sin(dot(p, k.yx) * f * .7)) * .05 * (i > 1 ? amp : 1.) * (1. / (1. + d * .0012)); } { vec2 a = texture(uNz, p / 13. + t * vec2(.012, .009)).ga - .5, b = texture(uNz, p / 4.1 - t * vec2(.021, -.013)).ga - .5; g += (a * .30 + b * .22) / (1. + d * .012); } vec3 n = normalize(vec3(-g, 1.)); vec3 r = reflect(v, n); r.z = abs(r.z); float fr = .03 + .97 * pow(1. - max(dot(-v, n), 0.), 5.); vec3 c = mix(vec3(.018, .045, .048) * (sunC.rgb * .55 + sky.rgb), mix(skyc(r), env(r, .12), fx.w * exp(-d * .004)), fr * .86); float s = pow(max(dot(r, sun.xyz), 0.), 220.) * sunC.a; c += sunC.rgb * s * 2.2; o = fin(c, vR); }`;
export const seaVS = H + `layout(location=0) in vec2 aQ; uniform mat4 uV; uniform vec4 uO; out vec3 vR; out vec2 vW; void main() { vR = vec3(aQ * uO.w + uO.xy, uO.z); vW = aQ; gl_Position = uV * vec4(vR, 1.); }`;
export const skyVS = `#version 300 es
out vec2 q; void main() { q = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(q, .99999, 1.); }`;
export const skyFS = H + LIGHT + `in vec2 q; uniform vec3 uR, uU, uFw; uniform sampler2D uNz; out vec4 o;
float cov(vec2 p) { float a = texture(uNz, p * .031).r, b = texture(uNz, p * .11 + .37).r, c = texture(uNz, p * .43 + .11).g, d = texture(uNz, p * 1.3).g; return a * .62 + b * .27 + (c * .08 + d * .03); }
void main() { vec3 d = normalize(uFw + uR * q.x + uU * q.y); float up = max(d.z, 0.); vec3 c = skyc(vec3(d.xy, up)); float s = max(dot(d, sun.xyz), 0.); c += sunC.rgb * (pow(s, 14.) * .05 + pow(s, 420.) * .5) * sunC.a;
  if (d.z > .012) { vec2 w = fx.xy * cam.w * .0011; vec2 p = d.xy / (d.z + .10) * 2.1 + w; float n = cov(p), k = smoothstep(.50, .60, n); vec2 sd = sun.xy / max(sun.z + .25, .25); float n2 = cov(p + sd * .20), n3 = cov(p + sd * .07); float th = smoothstep(.50, .74, n), li = exp(-max(0., n2 - .46) * 6.5 - max(0., n3 - .48) * 4.5);
    vec3 cl = (sky.rgb * .55 + hor.rgb * .42) * (1. - .42 * th) + sunC.rgb * li * (.46 + .40 * pow(s, 5.)); float ci = smoothstep(.50, .86, texture(uNz, d.xy / (d.z + .22) * vec2(.05, .16) + w * .4).b) * .22; c = mix(c, hor.rgb * .75 + sunC.rgb * .20, ci * smoothstep(.05, .3, d.z)); float fade = smoothstep(.012, .20, d.z); c = mix(c, cl, k * fade * .94);
    vec2 sq = d.xy / (d.z + .3) * 420., sp = floor(sq); float sr = h21(sp + 7.); c += vec3(step(.9988, h21(sp))) * smoothstep(.16 + .2 * sr, .0, length(fract(sq) - .5)) * sun.w * (.25 + .6 * sr) * smoothstep(.02, .3, d.z) * (1. - k); c += sunC.rgb * smoothstep(.99985, .99993, dot(d, sun.xyz)) * 40. * sunC.a * (1. - k * .97); }
  o = vec4(min(c, vec3(200.)), 6e4); }`;
// distant trees: crossed cards from the model set, 12 bytes each
export const farTreeVS = H + FADE + `in vec4 aP; in vec4 aN; in vec2 aU; in vec4 aC; in vec4 iP; in vec4 iC; uniform mat4 uV; uniform vec3 uLf[10]; out vec3 vR; out vec3 vN; out vec2 vU; out vec4 vC; flat out int vL; flat out int vF; out float vA; out float vFade;
void main() { if (tf(iC.x) > .99) { gl_Position = vec4(2., 2., 2., 1.); return; } vec3 p = aP.xyz * vec3(.01, .01, .0125); float h = iC.z / 7., r = max(iC.w / 25., h * (iC.y == 5. || iC.y == 6. ? .18 : .29)); float a = iP.x * .37, c = cos(a), s = sin(a); p *= vec3(r, r, h); p = vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z) + iP.xyz * .05; vec3 n = aN.xyz; vN = vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z); vR = p + uO.xyz; vU = aU / 256.; vF = int(aP.w); vL = int(aC.x * 255. + .5); int k = int(iC.y); vC = vec4((vF & 128) != 0 ? uLf[k] * (.9 + .2 * fract(iP.y * .173)) : aC.yzw, 1.); vA = aN.w; vFade = 0.; gl_Position = uV * vec4(vR, 1.); }`;
