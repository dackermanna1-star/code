import { L } from './layers.js';
import { SKEL, MAT } from './human.js';
import { DMG } from './dmg.js';
export const H = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2D; precision highp sampler2DShadow;
layout(std140) uniform F { mat4 VP; mat4 S0; mat4 S1; mat4 S2; vec4 cam; vec4 sun; vec4 sunC; vec4 sky; vec4 gnd; vec4 fog; vec4 hor; vec4 tm; vec4 org; vec4 lmo; vec4 fx; vec4 pl[16]; vec4 zo[16]; vec4 dmo; };
// lmo: lamp map corner rel. camera, 1/size, on | fx: wind xy, moving-shadow on, reflections on | pl: 8 point lights (position rel. camera + reach, colour + falloff)
// cam: xyz world position (z), w time | sun: dir, night 0..1 | fog: density, height falloff, -, exposure | tm: signal phase, wind, detail on, near pass | zo: big blasts (centre, front, flat radius | ruin, glass, burn radius, seed) | dmo: grid origin in terrain samples | org: tile grid origin rel. camera, inv tile
`;
export const LIGHT = `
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
// what shows through a broken window where no real room has been built: a dark box with a floor, a ceiling and a back wall
const ROOM = `vec3 room(float al, float z, vec3 v, vec3 n) { vec3 d = vec3(dot(v.xy, vec2(-n.y, n.x)), -dot(v.xy, n.xy), v.z); vec3 p = vec3(mod(al, 4.3), .02, mod(z, 3.2)); d.y = max(d.y, .02); float tx = ((d.x > 0. ? 4.3 : 0.) - p.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), tz = ((d.z > 0. ? 3.2 : 0.) - p.z) / (abs(d.z) < 1e-4 ? 1e-4 : d.z), ty = 4.6 / d.y, t = min(tx, min(ty, tz)); float s = zh(ivec2(floor(vec2(al / 4.3, z / 3.2)))); vec3 c = t == tz ? (d.z > 0. ? vec3(.5) : vec3(.26, .17, .10)) : mix(vec3(.42, .38, .32), vec3(.30, .36, .38), s) * (t == ty ? .8 : 1.); vec3 h = p + d * t; if (t == ty && h.z < 1.2 && fract(h.x * .7 + s) < .55) c = vec3(.10, .07, .05); return c * exp(-t * abs(d.y) * .55) * .42; }
`;
const DITH = `float bayer(vec2 p) { ivec2 q = ivec2(p) & 3; int v = q.x ^ q.y; int b = ((v & 1) << 3) | ((q.y & 1) << 2) | (v & 2) | ((q.y & 2) >> 1); return (float(b) + .5) / 16.; }\n`;
// ---- everything built from quads: streets, buildings, furniture, vehicles, trees
// kind: static city mesh, 'inst' for repeated models, 'piece' for a slab of building in motion
export const worldVS = (inst, piece, hum) => H + `
in vec4 aP; in vec4 aN; in vec2 aU; in vec4 aC; ${inst ? 'in vec4 iP; in vec2 iS; in vec4 iC; in vec4 iQ; uniform vec4 uW;' : ''}
uniform vec4 uO; uniform vec4 uD; uniform mat4 uV; uniform float uZ; ${inst ? '' : `uniform vec4 uQo; out vec3 vQ;${piece ? ' uniform mat4 uMt; out vec3 vN0;' : ''}`}
out vec3 vR; out vec3 vN; out vec2 vU; out vec4 vC; flat out int vL; flat out int vF; out float vA; out float vFade;${hum ? ' out vec3 vX; out vec3 vZ; flat out vec4 vI;' : ''}
${inst ? `vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
${SKEL}` : ''}
void main() {
  vec3 p = aP.xyz * vec3(.01, .01, .0125); int f = int(aP.w); vec3 n = aN.xyz; float ao = aN.w; int lay = int(aC.x * 255. + .5); vec4 col = vec4(aC.yzw, 1.); vU = aU / 256.; vF = f;
  ${inst ? `
  int lim = f >> 8; vFade = 0.; float lampk = -1.;
  bool hu = uW.y < -50.;
  if (hu) {                                             // people: finer coordinates, joints with soft weights
    int lo = f & 255; vF = 0; p *= uW.x; float h0 = fract(sin(dot(floor(iC * 255. + .5), vec4(12.9898, 78.233, 37.719, 4.581))) * 43758.5453); col = vec4(cloth(aC, iC, h0), aC.w);
    ${hum ? 'vec3 q1 = p, q2 = p; vX = vec3(1., 0., 0.); vZ = vec3(0., 0., 1.); int sk = (int(iC.w * 255. + .5) >> 3) & 7; float h1 = fract(h0 * 97.31); vI = vec4(uW.z + ((sk > 1 && sk < 6) || sk == 7 ? (uW.z > 0. ? (h1 < .5 ? 0. : 1.) : (h1 < .5 ? 1. : 2.)) : uW.z > 0. ? floor(h1 * 3.99) : h1 < .6 ? 0. : h1 < .8 ? 1. : 3.), floor(fract(h0 * 311.7) * 25.), h0, uW.w);' : ''}
    if (lim != 42) { ${hum ? 'if (lay == 1) { person(lim, lo, q1, vX); person(lim, lo, q2, vZ); }' : ''} person(lim, lo, p, n); p *= vec3(iS.x, iS.x, iS.y); }
    else { p *= vec3(iS.x, iS.x, iS.y); p.xz = rot(p.xz, iQ.x); n.xz = rot(n.xz, iQ.x); p.yz = rot(p.yz, iQ.y); n.yz = rot(n.yz, iQ.y); ${hum ? 'vX.xz = rot(vX.xz, iQ.x); vZ.xz = rot(vZ.xz, iQ.x); vX.yz = rot(vX.yz, iQ.y); vZ.yz = rot(vZ.yz, iQ.y);' : ''} }
    ${hum ? 'vX.xy = rot(vX.xy, iP.w); vZ.xy = rot(vZ.xy, iP.w);' : ''}
  } else if ((f & 128) != 0) {                          // leaves: cards keep their shape whatever the crown's proportions, and sway
    vec3 c0 = p * vec3(iS.x, iS.x, iS.y); float sz = float(lim & 127) / 64. * iS.x; if (sz > 0.) { float h = fract(sin(dot(aP.xyz, vec3(.1271, .3117, .0747))) * 437.5453), h2 = fract(h * 57.31), h3 = fract(h * 311.7); float az = h * 6.283, el = (h2 - .25) * 1.5, ro = h3 * 6.283; vec3 U = vec3(-sin(az), cos(az), 0.), V = vec3(-cos(az) * sin(el), -sin(az) * sin(el), cos(el)); vec2 q = rot(vU * 2. - 1., ro) * sz; c0 += U * q.x + V * q.y; col.rgb *= .80 + .40 * h2; }
    float w = cam.w * 1.1 + iP.x * .31 + c0.x * .5; float am = tm.y * .012 * c0.z; c0.xy += am * vec2(sin(w), cos(w * 1.17)) + tm.y * .035 * vec2(sin(cam.w * 4.3 + c0.z * 2.1 + c0.y * 3.), cos(cam.w * 3.7 + c0.x * 2.7)); p = c0; ao *= .96 + .04 * sin(w * 2.);
  }
  else { if (lim >= 20 && lim < 22) { vec2 pv = vec2(lim == 20 ? uW.x : uW.y, uW.z); p.xz = rot(p.xz - pv, -iQ.z) + pv; n.xz = rot(n.xz, -iQ.z); if (lim == 20) { vec2 c = vec2(uW.x, sign(aP.y) * uW.w); p.xy = rot(p.xy - c, iQ.w) + c; n.xy = rot(n.xy, iQ.w); } }
    else if (lim >= 8 && lim < 15) { int st = int(iC.w * 255. + .5); float bl = step(.5, fract(cam.w * 1.5 + iP.w)); lampk = lim == 8 ? ((st & 1) != 0 ? 2.2 : 0.) : lim == 9 ? ((st & 2) != 0 ? 2.6 : (st & 1) != 0 ? 1.15 : 0.) : lim == 10 ? ((st & 4) != 0 ? bl * 2.4 : 0.) : lim == 11 ? ((st & 8) != 0 ? bl * 2.4 : 0.) : lim == 12 ? ((st & 16) != 0 ? 1.6 : 0.) : (st & 32) != 0 ? step(.5, fract(cam.w * 2.3 + (lim == 14 ? .5 : 0.))) * 4. : 0.; }
    p *= vec3(iS.x, iS.x, iS.y); if (uW.z > 0.) { p.xz = rot(p.xz, iQ.x); n.xz = rot(n.xz, iQ.x); p.yz = rot(p.yz, iQ.y); n.yz = rot(n.yz, iQ.y); } }
  p.xy = rot(p.xy, iP.w); n.xy = rot(n.xy, iP.w); p += iP.xyz; if (!hu && min(aC.y, min(aC.z, aC.w)) > .99) col.rgb *= iC.rgb;
  if (lim == 60) vF = 2048;                             // trim inside the car you sit in: the roof keeps the sky off it
  if (lampk >= 0.) { vF = 48; col.a = lampk > 0. ? 1. + lampk : .55; }
  ` : 'vFade = (f & 4) != 0 ? uD[f & 3] : 0.;'}
  ${piece ? 'vQ = p + uO.xyz; vN0 = n; vR = (uMt * vec4(vQ, 1.)).xyz; vN = mat3(uMt) * n;' : `vR = p + uO.xyz; vN = n; ${inst ? '' : 'vQ = vR - uQo.xyz;'}`} vC = col; vL = lay; vA = ao; gl_Position = uV * vec4(vR, 1.);
  ${inst ? `if (hu) return; int ln = (f >> 4) & 3; if (ln > 0 && (f & 128) == 0) { float t = fract(tm.x + floor(iC.w * 255. + .5) / 256.); int on = t < .42 ? 3 : t < .47 ? 2 : 1; vC.a = on == ln ? 3. : .12; }
  else if (lim > 43 && lim < 52) { float t = fract(tm.x + floor(iC.w * 255. + .5) / 256. + (lim > 47 ? .5 : 0.)); int k = lim & 3; float left = ceil((.42 - t) * 60.), on = k == 0 ? (t < .18 ? 0. : t < .42 ? step(.5, fract(t * 60.)) : 1.) : k == 1 ? (t < .18 ? 1. : 0.) : t >= .18 && t < .42 && (k == 3 || left > 9.) ? 1. : 0.; if (k > 1) { float d = k == 2 ? floor(left / 10.) : mod(left, 10.); vU += vec2(mod(d, 4.), floor(d / 4.)) * .25; } vF = 48; vC.a = on > .5 ? 3.4 : .1; if (on < .5) gl_Position.z += .00002 * gl_Position.w; else gl_Position.z -= .00004 * gl_Position.w; }` : ''}
}`;
// surface numbers: r normal strength is baked into uN (xy normal, z roughness, w metalness)
// solid: the same surface for meshes that are fully faded in, untouched and have no cut-outs. With no discard in it the GPU can reject hidden pixels before shading them
export const worldFS = (inst, sign, dm = !inst, piece = false, solid = false) => H + LIGHT + DITH + (dm ? DMG + ROOM : '') + `
in vec3 vR; in vec3 vN; in vec2 vU; in vec4 vC; flat in int vL; flat in int vF; in float vA; in float vFade; out vec4 o;
uniform sampler2DArray uT, uN; uniform sampler2D uM, uNz; uniform vec4 uMo; ${sign ? 'uniform sampler2D uG;' : ''} uniform vec4 uO; uniform float uIn; ${dm ? 'in vec3 vQ;' : ''} ${piece ? 'in vec3 vN0;' : ''}
void main() {
  ${solid ? '' : `float bd = bayer(gl_FragCoord.xy); ${inst ? '' : 'if (vFade > 0. && vFade > bd) discard;'} if (uIn < bd) discard;`}
  ${dm ? `int dk = 0; float soot = 0.; vec4 scar = vec4(0.); if (tm.z > .5 && uPc != -1) { zgr = (vF & 256) != 0; dk = dmg(vQ, normalize(${piece ? 'vN0' : 'vN'}), soot, scar); if (dk == 1) discard; if (uPc == -2 ? scar.b <= .5 : (vF & 256) != 0 && scar.b > .5) discard; }` : ''}
  ${solid ? 'const bool cut = false;' : `bool cut = vL >= ${L.CUT};`} vec2 dx = dFdx(vU), dy = dFdy(vU); vec3 px = dFdx(vR), py = dFdy(vR); float dist = length(vR); vec3 v = vR / max(dist, .001), wp = vR + cam.xyz;
  ${sign ? 'vec4 t = texture(uG, vU * 32. / vec2(textureSize(uG, 0))); if (t.a < .5) discard; t.a = .5; float g = 0.; vec3 c = lin(t.rgb); vec4 nm = vec4(.5, .5, .55, 0.);' : `vec4 t = texture(uT, vec3(vU, float(vL)));
  ${solid ? '' : 'if (cut) { float lod = .5 * log2(max(dot(dx, dx), dot(dy, dy)) * 65536.); t.a *= 1. + max(0., lod) * .22; if (t.a < .45) discard; if ((vF & 128) != 0 && dist < 90. && abs(dot(normalize(cross(px, py)), v)) < .10 + .20 * bd) discard; }'}
  float tint = cut ? 1. : clamp(t.a * 2. - 1., 0., 1.), g = cut ? 0. : clamp(1. - t.a * 2., 0., 1.); vec3 c = lin(t.rgb) * mix(vec3(1.), lin(vC.rgb), tint); vec4 nm = texture(uN, vec3(vU, float(vL)));`}
  vec3 n0 = normalize(vN), n; if (!gl_FrontFacing && cut && (vF & 128) == 0) n0 = -n0; n = n0; float leaf = (vF & 128) != 0 ? 1. : 0., rough = nm.z, met = nm.w;
  if (leaf < .5 && dist < 160.) { float det = dx.x * dy.y - dx.y * dy.x; vec3 T = (px * dy.y - py * dx.y) * sign(det), B = (py * dx.x - px * dy.x) * sign(det); T -= n0 * dot(T, n0); B -= n0 * dot(B, n0); float lt = dot(T, T), lb = dot(B, B); if (lt > 1e-20 && lb > 1e-20) { vec2 b = (nm.xy * 2. - 1.) * smoothstep(160., 60., dist); n = normalize(n0 + T * inversesqrt(lt) * b.x * 1.3 + B * inversesqrt(lb) * b.y * 1.3); } }
  if ((vF & 8) != 0) { vec2 w = (vR.xy - uMo.xy) * uMo.z; vec3 m = lin(texture(uM, w).rgb); c = lin(t.rgb) * m * 1.55;
    if ((vF & 512) != 0 && vL == ${L.grass} && dist < 260.) {      // yards: the photograph from the air says whether it is planted or paved
      vec4 a = texture(uNz, wp.xy / 5.3), b = texture(uNz, wp.xy / 1.1), e3 = texture(uNz, wp.xy / .21); float lm = dot(m, vec3(.3, .55, .15)), gs = smoothstep(.98, 1.12, m.g / (m.r + .008)), dirt = smoothstep(.56, .70, a.r * .7 + b.g * .3), fd = smoothstep(260., 160., dist);
      vec3 gc = mix(vec3(.060, .098, .026), vec3(.135, .155, .055), clamp(a.g * .8 + b.r * .5 - .15, 0., 1.)) * (.45 + 1.1 * e3.g); gc = mix(gc, vec3(.165, .125, .085) * (.6 + .7 * b.g), dirt * .9);
      vec3 pc = lin(texture(uT, vec3(wp.xy / 3.1, float(${L.concrete}))).rgb) * mix(vec3(lm), m, .5) / max(lm, .02) * clamp(lm * 1.15, .10, .40) * (.72 + .5 * a.g); vec2 j = abs(fract(wp.xy / 1.55) - .5); pc *= 1. - .35 * smoothstep(.485, .497, max(j.x, j.y)) * smoothstep(60., 25., dist); pc = mix(pc, vec3(.05, .07, .03), smoothstep(.485, .5, max(j.x, j.y)) * smoothstep(.55, .7, b.g) * .8);
      c = mix(c, mix(pc, gc, gs), fd); } }
  ${dm ? `if (dk > 1 && g > .5) { float al = dot(vQ.xy, vec2(-n0.y, n0.x)); if (zn2(vec2(al * 5.1 + vQ.z * 1.7, vQ.z * 4.3 - al)) < .80) { if (dk == 3) discard; c = room(al, vQ.z, v, n0); g = 0.; met = 0.; rough = 1.; nm.z = 1.; } }
  if (soot > 0.) { float k = clamp(soot * 1.25 * (.55 + .9 * zn2(vQ.xy * .9 + vQ.z * vec2(.7, 1.1))), 0., 1.); c = mix(c, c * vec3(.10, .095, .09) + .004, k); g *= 1. - k * .7; rough = mix(rough, .95, k); met *= 1. - k; }
  if (zrb > 0. && (vF & 256) != 0) { float rd = c.r + c.g + c.b < .5 && abs(c.r - c.b) < .05 ? .42 : .95; scar.a = max(scar.a, zrb * rd * (.45 + .9 * zn2(vQ.xy * .11))); scar.r = max(scar.r, soot * .55); }
  if (scar.r + scar.a > .004 && (n0.z > .4 || (vF & 256) != 0)) { float a = zn2(vQ.xy * .55), b = zn2(vQ.xy * 3.1), k = smoothstep(.12, .85, scar.r * 1.2 + (a - .5) * .5 * scar.r + (b - .5) * .3 * scar.r); if (scar.a > .01) { float q = smoothstep(.18, .62, scar.a + (b - .5) * .45 + (a - .5) * .3); vec4 u = texture(uT, vec3(vQ.xy / 2.6, float(${L.rubble}))); vec3 ru = lin(u.rgb); ru = mix(mix(ru, vec3(dot(ru, vec3(.35, .5, .15))), .22), vec3(.17, .155, .14) * (.6 + .8 * b), .18 + .45 * soot); c = mix(c, ru, q * step(.004, scar.a)); vec4 m2 = texture(uN, vec3(vQ.xy / 2.6, float(${L.rubble}))); n = normalize(mix(n, normalize(vec3(m2.xy * 2. - 1., 1.)), q)); rough = mix(rough, .92, q); } c *= mix(vec3(1.), vec3(.085, .08, .075), k); rough = mix(rough, .96, k); if (dist < 60. && scar.r > .3) { vec2 w = vQ.xy * .8; float cr = abs(zn2(w) - .5); c *= 1. - .6 * smoothstep(.05, .0, cr) * smoothstep(.3, .7, scar.r); } }` : ''}
  ${sign ? '' : `
  // weather: broad staining, soot streaks down walls, splash dirt at the foot, grain close up
  if (leaf < .5 && !cut${inst ? ' && dist < 90.' : ''}) {
    float gr = 1. - g; ${inst ? 'float dirt = texture(uNz, vU * .7 + fract(uO.xy + vC.rg * 7.)).r; if (vL != ' + L.carside + ') c *= 1. - .22 * smoothstep(.45, .8, dirt) * gr; else { c *= 1. - .14 * smoothstep(.5, .8, dirt) * gr; float lowd = smoothstep(.95, .22, vU.y); c = mix(c, vec3(.13, .12, .105), lowd * (.08 + .34 * dirt) * gr); }' : `
    if (n0.z > .6) { vec4 a = texture(uNz, wp.xy / 64.), b = texture(uNz, wp.xy / 11.), d = texture(uNz, wp.xy / .9); float near = smoothstep(26., 4., dist); bool road = vL == ${L.asphalt}; float st = smoothstep(.5, .78, b.r * .6 + a.r * .45);
      c *= mix(vec3(1.), vec3(.60, .58, .56), st * (road ? .55 : .42) * gr); c *= 1. + (a.g - .5) * .34; c *= 1. + (d.g - .5) * (road ? 1.05 : .5) * near; n.xy += (vec2(d.g, d.a) - .5) * (road ? .62 : .26) * near; n = normalize(n);
      if ((vF & 512) != 0) {
        if (vL == ${L.walk}) {                             // flags laid at different times, gum, hairline cracks, dirt in the joints
          vec2 s = vU * 2., id = floor(s), f = fract(s); float h = h21(id + 17.3), h2 = h21(id.yx * 1.7 + 3.1), h3 = h21(id * 2.3 + 9.7), tone = mix(.41, .58, h); if (h2 > .95) tone = .74; if (h2 < .05) tone *= .74; c *= mix(vec3(1.05, 1., .93), vec3(.97, 1., 1.03), h3) * tone;
          vec2 e2 = min(f, 1. - f) * 1.525; c *= 1. - .40 * smoothstep(.09, .0, min(e2.x, e2.y)) * (.3 + b.a);
          float fine = smoothstep(34., 12., dist); if (fine > 0.) { for (int k = 0; k < 2; k++) { vec2 g = vU * (k == 0 ? 7.3 : 4.1) + float(k) * 3.7, gi = floor(g), gf = fract(g) - .5; float q = h21(gi * 1.31 + 5.7), z = k == 0 ? .42 : .74; vec2 o = vec2(fract(q * 71.), fract(q * 137.)) * .56 - .28; float rr = length((gf - o) * vec2(1., .82 + .3 * fract(q * 19.))) * z, R = (k == 0 ? .013 : .021) + .018 * fract(q * 313.), gm = step(.40 - .5 * (a.r - .35), q) * smoothstep(R + .006, R - .003, rr); c = mix(c, k == 0 ? vec3(.045, .041, .040) : vec3(.075, .07, .066), gm * .72 * fine); }
            if (h3 > .86) { float an = h * 6.28, q = dot(f - .5, vec2(cos(an), sin(an))) + (texture(uNz, vU * .23).g - .5) * .55 + (h2 - .5) * .4; c *= 1. - .66 * smoothstep(.016, .003, abs(q) * 1.525) * fine; } }
        } else if (road) {                                 // u runs along the street: worn lanes, squares cut and filled, tarred joints
          vec2 m2 = vU * 7.; c *= .80 * mix(.80, 1.16, texture(uNz, vec2(m2.x / 110., m2.y / 4.6)).r); vec2 pc = m2 / vec2(11., 5.2), pi = floor(pc), pf = (fract(pc) - .5) * vec2(11., 5.2); float q = h21(pi + 2.7); if (q > .60) { vec2 hs = vec2(.5 + 2.8 * fract(q * 57.), .35 + 1.0 * fract(q * 131.)), o = (vec2(fract(q * 311.), fract(q * 733.)) - .5) * (vec2(11., 5.2) - 2. * hs) * .8, w2 = abs(pf - o) - hs; float dd = max(w2.x, w2.y) + (d.a - .5) * .05; c = mix(c, c * (fract(q * 17.) > .28 ? vec3(.58, .58, .60) : vec3(1.2, 1.18, 1.15)), smoothstep(.02, -.02, dd)); c *= 1. - .5 * smoothstep(.05, .0, abs(dd)) * smoothstep(60., 20., dist); }
          float tl = abs(texture(uNz, m2 / vec2(23., 15.)).b - .5); c = mix(c, vec3(.028), smoothstep(.0085, .003, tl) * smoothstep(.5, .62, a.b) * .8 * smoothstep(50., 25., dist));
        } }
      if (road) { float cr = smoothstep(.035, .0, abs(b.b - .5)) * smoothstep(.45, .7, a.r) * near; c *= 1. - cr * .55; rough = mix(rough, .52, st * .7); } else rough = mix(rough, .7, st * .4); }
    else if (abs(n0.z) < .5) { vec2 w = vec2(dot(wp.xy, vec2(-n0.y, n0.x)), wp.z); vec4 a = texture(uNz, w / 32.), b = texture(uNz, vec2(w.x / 5., w.y / 48.)), d = texture(uNz, w / 1.6); float near = smoothstep(24., 5., dist);
      float so = smoothstep(.46, .8, b.r * .75 + a.r * .35), foot = clamp(1. - vA, 0., 1.); c *= mix(vec3(1.), vec3(.58, .54, .50), clamp(so * .52 + foot * smoothstep(.3, .7, a.g) * .7, 0., .8) * gr); c *= 1. + (a.g - .5) * .30 * gr; c *= 1. + (d.g - .5) * .34 * near * gr; rough = mix(rough, .9, so * .3 * gr); rough += (d.r - .5) * .1 * g; }`}
  }`}
  float nl = dot(n, sun.xyz), dif = mix(max(nl, 0.), max(nl * .55 + .4, 0.), leaf), sh = dif > 0. && sunC.a > 0. ? shadow(vR, n0, max(dot(n0, sun.xyz), 0.)) : 0.;
  vec3 amb = mix(gnd.rgb, skyA(), n.z * .5 + .5); float ao = clamp(vA, 0., 1.), cabin = (vF & 2048) != 0 && (vF & 128) == 0 ? 1. : 0.; ao *= 1. - cabin * mix(-.15, .30, sun.w); c += cabin * (1. - sun.w) * vec3(.017, .0172, .018); vec3 pt = points(vR, n) * (1. - .72 * leaf * smoothstep(80., 400., dist)), L0 = amb * ao + sunC.rgb * dif * sh * mix(1., ao, .3) + sunC.rgb * leaf * vec3(.16, .17, .05) * max(-nl, 0.) * sh + lamps(vR, n0) * mix(1., ao, .5) * (1. - .68 * cabin) + pt;
  float nt = sun.w * (1. - ${dm ? 'zoff' : '0.'}); vec3 e = vec3(0.);
  // specular: sun highlight plus what the reflection cube sees
  { vec3 r = reflect(v, n), h = normalize(sun.xyz - v); float nv = max(dot(-v, n), 0.), f5 = pow(1. - nv, 5.); bool paint = ${sign ? 'false' : `vL == ${L.carside} || vL == ${L.carfront}`}; float rg = paint ? .06 : g > .5 ? .03 : clamp(rough, .08, 1.); vec3 F0 = mix(vec3(.04), c, met); vec3 F = F0 + (max(vec3(1. - rg), F0) - F0) * f5; float a2 = rg * rg; a2 *= a2; a2 = max(a2, .0004); float nh = max(dot(n, h), 0.), dd = nh * nh * (a2 - 1.) + 1.; float D = a2 / (3.1416 * dd * dd), vis = .25 / max(mix(max(nl, 0.) * nv, 1., .12 + rg * .4), .02);
    if (leaf < .5) { float occ = mix(ao, 1., .35) * (rg > .6 ? .55 : 1.) * (1. - mix(.70, .86, sun.w) * cabin); e += env(r, rg) * F * occ * (g > .5 ? 1.6 + 2.2 * (1. - f5) : 1.); e += sunC.rgb * min(D * vis, 60.) * F * max(nl, 0.) * sh; c *= 1. - met * .85; } else e += sunC.rgb * .05 * pow(nh, 12.) * sh; }
  ${sign ? 'e += c * nt * ((vF & 64) != 0 ? 1.9 : (vF & 512) != 0 ? .05 : 1.1);' : `if (g > .02) { c = mix(c, c * .62, g); float lit = h21(floor(vU) + floor(vR.xy + cam.xy * 0. - uO.xy) * .013 + vec2(float(vL)) * .37); bool shop = vL >= ${L.storeglass} && vL <= ${L.store3}; if (shop) lit = .7 + .2 * lit; e += (shop ? .42 : 1.) * (vL == ${L.carglass} ? 0. : 1.) * g * nt * step(.56, lit) * mix(vec3(1.0, .66, .34), vec3(.8, .85, .95), step(.93, lit)) * (.35 + .65 * fract(lit * 17.)) * (.3 + t.r * 2.2) * .9; }
  if ((vF & 64) != 0 && !cut) { e += c * nt * (vL == ${L.litstrip} ? 13. : 5.); } int ln = (vF >> 4) & 3; if (ln > 0 && (vF & 128) == 0) { c *= min(vC.a, 1.); e += c * max(vC.a - 1., 0.) * (1.2 + 1.6 * nt); }`}
  o = fin(c * L0 + e, vR);
}`;
// ---- people: skin that lets light through, hair that shines along its strands, cloth with folds
export const personFS = H + LIGHT + `
in vec3 vR; in vec3 vN; in vec2 vU; in vec4 vC; flat in int vL; flat in int vF; in float vA; in vec3 vX; in vec3 vZ; flat in vec4 vI; out vec4 o; uniform sampler2DArray uH; uniform sampler2D uNz;
vec4 cell(vec2 p, vec2 at, float k, float l, vec2 dx, vec2 dy) { return textureGrad(uH, vec3((at + clamp(p, .004, .996)) * k, l), dx * k, dy * k); }
void main() {
  int m = vL; float dist = length(vR); vec3 v = vR / max(dist, .001), n0 = normalize(vN), n, c = vC.rgb; if (!gl_FrontFacing) n0 = -n0; n = n0; vec2 dx = dFdx(vU), dy = dFdy(vU); vec3 px = dFdx(vR), py = dFdy(vR);
  float det = dx.x * dy.y - dx.y * dy.x; vec3 T = (px * dy.y - py * dx.y) * sign(det), B = (py * dx.x - px * dy.x) * sign(det); T -= n0 * dot(T, n0); B -= n0 * dot(B, n0); T *= inversesqrt(max(dot(T, T), 1e-20)); B *= inversesqrt(max(dot(B, B), 1e-20));
  float rough = .86, ao = clamp(vA, 0., 1.), f0 = .04, sheen = 0., skin = 0., hair = 0., x = floor(vC.a * 255. + .5), near = smoothstep(14., 3., dist);
  if (m == ${MAT.face}) { float q = mod(vI.x, 4.); vec2 at = vec2(mod(q, 2.), floor(q / 2.)); float l = floor(vI.x / 4.); vec4 k = cell(vU, at, .5, l, dx, dy), g = cell(vU, at, .5, 3. + l, dx, dy); vec3 t = k.rgb * 1.25; c = mix(t * t * .9, c * t, k.a); vec3 w = g.rgb * 2. - 1.; n = normalize(vX * w.x + cross(vZ, vX) * w.y + vZ * w.z); ao *= g.a; float wet = 1. - k.a; rough = mix(.50, .10, wet); skin = 1. - .6 * wet; f0 = .028; }
  else if (m == ${MAT.skin}) { skin = 1.; rough = .52; f0 = .028; float z = texture(uNz, vU * 1.7).g; c *= .92 + .16 * z; }
  else if (m == ${MAT.hair}) { hair = 1.; float s = texture(uNz, vec2(vU.x * 1.9, vU.y * .11)).g, s2 = texture(uNz, vec2(vU.x * 7., vU.y * .23 + .3)).a; c *= mix(1., (.35 + 1.3 * s) * (.45 + 1.1 * s2), smoothstep(30., 6., dist)); ao *= mix(1., .55 + .6 * s, near); n = normalize(n0 + T * (s2 - .5) * .8 * near); }
  else if (m == ${MAT.hard} || m == ${MAT.lens} || m == ${MAT.screen}) { rough = m == ${MAT.hard} ? .35 : .06; if (m != ${MAT.hard}) f0 = .08; }
  else {
    float k = x > 2.5 ? 3. : x; if (m == ${MAT.denim}) k = 1.; vec2 at = vec2(mod(k, 2.), floor(k / 2.)); vec4 g = cell(vec2(fract(vU.x), fract(vU.y)), at, .5, 5., dx, dy); vec2 b = g.rg * 2. - 1.; float amp = m == ${MAT.shoe} ? 0. : m == ${MAT.puff} ? .5 : m == ${MAT.wool} ? .7 : m == ${MAT.denim} ? 1.1 : 1.; n = normalize(n0 + (T * b.x + B * b.y) * amp * 1.5); ao *= mix(1., g.a, amp);
    if (m == ${MAT.print}) { float id = vI.y; if (vI.w > .5) id = vI.z < .3 ? 2. : vI.z < .45 ? 8. : vI.z < .6 ? 11. : vI.z < .7 ? 1. : 0.; bool all = id == 1. || id == 2. || id == 8. || id == 11. || id == 15.; vec2 q; if (all) q = fract(vec2(vU.x * 4., vU.y * (x > 1.5 ? 2.36 : 2.56))); else { q = vec2((vU.x - .5) / .27 + .5, (vU.y - .62) * 2.35 + .5); if (id == 3.) q.x = fract(vU.x * 4.); }
      if (id > .5 && id < 15.5 && (all || x < 1.5) && min(q.x, q.y) > 0. && max(q.x, q.y) < 1.) { vec2 s = all ? vec2(4., 2.5) : vec2(1. / .27, 2.35); vec4 t = cell(q, vec2(mod(id, 4.), floor(id / 4.)), .25, 2., dx * s, dy * s); vec3 tc = t.rgb / max(t.a, .01); tc *= tc; float lb = dot(c, vec3(.3, .55, .15)); if (lb > .30 && dot(tc, vec3(.333)) > .5) tc = vec3(.03, .035, .05); c = mix(c, tc, t.a * .92); } }
    float w = texture(uNz, vU * vec2(9., 7.)).g - .5, w2 = texture(uNz, vU * 1.3).r - .5; c *= 1. + w * .30 * near + w2 * .22; if (m == ${MAT.denim}) { float fade = smoothstep(.1, .5, g.a) * texture(uNz, vU * .9).g; c = mix(c, c * 1.7 + .012, fade * .45 * (.4 + .6 * max(dot(n0, vX), 0.))); }
    if (m == ${MAT.nylon} || m == ${MAT.puff}) { rough = .48; f0 = .045; } else if (m == ${MAT.shoe}) { rough = .55; } else if (m == ${MAT.wool}) sheen = .5; else if (m == ${MAT.canvas}) { rough = .75; sheen = .12; } else sheen = .28;
  }
  float nl = dot(n, sun.xyz), nv = max(dot(-v, n), 0.), g0 = dot(n0, sun.xyz); vec3 wr = skin * vec3(.25, .14, .10), d3 = clamp((nl + wr) / (1. + wr), 0., 1.); if (hair > .5) d3 = vec3(clamp((nl + .35) / 1.35, 0., 1.)) * .8; float sh = max(d3.r, 0.) > 0. && sunC.a > 0. ? shadow(vR, n0, max(g0, 0.)) : 0.; vec3 shc = mix(vec3(sh), pow(vec3(sh), vec3(.88, 1., 1.03)), skin);
  vec3 amb = mix(gnd.rgb, skyA(), n.z * .5 + .5), aoc = mix(vec3(ao), pow(vec3(ao), vec3(.86, 1., 1.05)), skin), L0 = amb * aoc + sunC.rgb * d3 * shc * mix(1., ao, .45) + lamps(vR, n) * mix(1., ao, .5) + points(vR, n), e = vec3(0.);
  vec3 r = reflect(v, n), h = normalize(sun.xyz - v); float f5 = pow(1. - nv, 5.), nh = max(dot(n, h), 0.), F = f0 + (max(1. - rough, f0) - f0) * f5, a2 = rough * rough; a2 = max(a2 * a2, .0004); float dd = nh * nh * (a2 - 1.) + 1., D = a2 / (3.1416 * dd * dd), vis = .25 / max(mix(max(nl, 0.) * nv, 1., .12 + rough * .4), .02);
  if (hair < .5) { e += env(r, rough) * F * ao * (rough > .6 ? .5 : 1.) + sunC.rgb * min(D * vis, 40.) * F * max(nl, 0.) * sh; e += sheen * c * (amb * ao + sunC.rgb * sh * max(nl * .5 + .5, 0.)) * pow(1. - nv, 3.); }
  else { float j = (texture(uNz, vU * vec2(3., .3)).b - .5) * .35; vec3 t1 = normalize(B + n0 * (j - .10)), t2 = normalize(B + n0 * (j + .16)); float a = dot(t1, h), b = dot(t2, h); e += sunC.rgb * sh * smoothstep(-.3, .4, g0) * (vec3(.055) * pow(max(1. - a * a, 0.), 60.) + c * 1.1 * pow(max(1. - b * b, 0.), 18.)) + env(r, .55) * (.02 + .10 * f5) * ao; }
  o = fin(c * L0 + e, vR);
}`;
// ---- paint, paper, stains, water, neon and shop interiors: thin quads blended over the finished surfaces (geom/decal.js)
export const decalFS = H + LIGHT + DMG + `
in vec3 vR; in vec3 vN; in vec2 vU; in vec4 vC; flat in int vL; flat in int vF; in float vA; in float vFade; in vec3 vQ; out vec4 o;
uniform sampler2DArray uA; uniform sampler2D uNz; uniform float uIn;
vec4 art(vec2 p, vec2 dx, vec2 dy, int i) { return textureGrad(uA, vec3((vec2(float(i & 3) * 512., float(i >> 2) * 256.) + vec2(1.) + clamp(vec2(fract(p.x), 1. - p.y), 0., 1.) * vec2(510., 254.)) / 2048., 2.), dx * vec2(.25, -.125), dy * vec2(.25, -.125)); }
void main() {
  int pg = vL & 3, kd = vL >> 2; vec2 u = vU / 64.; vec4 t = texture(uA, vec3(u, float(pg))); vec2 gx = dFdx(vU), gy = dFdy(vU); float dist = length(vR); vec3 v = vR / max(dist, .001), n = normalize(vN), wp = vR + cam.xyz; float soot = 0.;
  if (tm.z > .5 && uPc != -1) { zgr = (vF & 256) != 0; vec4 sc; int dk = dmg(vQ, n, soot, sc); if (dk == 1 || dk > 1 && (kd == 5 || (vF & 1024) != 0) || (vF & 256) != 0 && sc.b > .5) discard; }
  float nl = dot(n, sun.xyz), dif = max(nl, 0.), sh = dif > 0. && sunC.a > 0. ? shadow(vR, n, dif) : 0., nt = sun.w * (1. - zoff); vec3 amb = mix(gnd.rgb, skyA(), n.z * .5 + .5), L0 = amb * .92 + sunC.rgb * dif * sh + lamps(vR, n) + points(vR, n), e = vec3(0.), c; float a = uIn * smoothstep(210., 150., dist);
  vec3 r = reflect(v, n); float f5 = pow(1. - max(dot(-v, n), 0.), 5.);
  if (kd == 5) {                                          // look into the shop: walls, ceiling, floor and a back wall with everything on it
    float W = vC.r * 25.5, Hh = vC.g * 6.375, D = 3.4; int id = vF >> 9 & 15; vec3 q = vec3(vU.x, 0., vU.y), d = vec3(dot(v.xy, vec2(-n.y, n.x)), max(-dot(v.xy, n.xy), .03), v.z); float rp = max(1., floor(W / 4.8 + .4));
    float tx = ((d.x > 0. ? W : 0.) - q.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), tz = ((d.z > 0. ? Hh : 0.) - q.z) / (abs(d.z) < 1e-4 ? 1e-4 : d.z), ty = D / d.y, m = min(tx, min(ty, tz)); vec3 h = q + d * m; float foot = dist * .0011 * rp / W;
    vec2 bx = vec2(max(length(vec2(gx.x, gy.x)), .0006) * rp / W * (1. + ty * .5), 0.), by = vec2(0., bx.x * 2.);
    vec3 av = lin(textureLod(uA, vec3((vec2(float(id & 3) * 512., float(id >> 2) * 256.) + vec2(256., 150.)) / 2048., 2.), 6.).rgb);
    if (m == ty) c = lin(art(vec2(h.x / W * rp, h.z / Hh), bx, by, id).rgb);
    else if (m == tx) c = lin(art(vec2(h.y / D * .72 + .1, h.z / Hh), bx * 1.6, by * 1.6, id).rgb) * .72;
    else if (d.z > 0.) { vec2 g = abs(fract(vec2(h.x / 1.5, h.y / 1.7 + .2)) - .5); c = vec3(.62) + step(g.x, .40) * step(g.y, .10) * vec3(2.6, 2.5, 2.2) * ((vF & 16384) != 0 ? 0. : 1.); }
    else { vec2 g = floor(h.xy / .42); c = mix(av, vec3(.34, .32, .29), .6) * (.62 + .22 * mod(g.x + g.y, 2.)); }
    if ((vF & 8192) != 0) { float ts = .42 / d.y; vec3 s = q + d * ts; if (ts < m && s.z < 1.18 && s.x > .05 && s.x < W - .05) { vec4 k = textureGrad(uA, vec3((vec2(float(id & 1) * 512., 1536.) + vec2(1.) + vec2(fract(s.x / 2.4) , 1. - clamp(s.z / 1.18, 0., 1.)) * vec2(510., 254.)) / 2048., 2.), bx * .5, by * .5); c = lin(k.rgb) * .9; h.y = .42; } }
    float lit = (vF & 16384) != 0 ? 0. : 1.; c *= (.20 + .34 * lit * mix(1., 1.55, nt)) * mix(1., .72, h.y / D) * (vC.b * 1.25) * mix(lit * .9 + .1, 1., 1. - nt); c += av * dif * sh * .10;
    e = env(r, .03) * (.045 + .955 * f5) * (1.5 + 1.6 * (1. - f5)) * .8; c += e; if (soot > 0.) c *= 1. - .7 * soot; o = vec4(fin(c, vR).rgb, a); return;
  }
  vec2 w = abs(n.z) > .6 ? wp.xy : vec2(dot(wp.xy, vec2(-n.y, n.x)), wp.z); vec4 z1 = texture(uNz, w / 1.3), z2 = texture(uNz, w / 7.); a *= t.a * vA;
  if (kd == 0) { c = lin(vC.rgb) * mix(.86, 1.08, z2.g); a = clamp(a * 1.35, 0., 1.) * mix(.55, 1., smoothstep(.16, .40, z1.g + .16)) * mix(.88, 1., z2.r); }             // paint sinks into the pores of the wall
  else if (kd == 1) { c = lin(t.rgb) * lin(vC.rgb) * mix(.88, 1.06, z2.g); a = clamp(a * 1.2, 0., 1.) * mix(.6, 1., smoothstep(.14, .38, z1.g + .17)) * mix(.9, 1., z2.r); }
  else if (kd == 2) { c = lin(t.rgb) * lin(vC.rgb) * mix(.84, 1.04, z2.g); a = clamp(a * 1.15, 0., 1.); }
  else if (kd == 3) { c = lin(vC.rgb) * .5; a *= .75 + .5 * (z2.g - .3); }
  else if (kd == 4) { vec2 rp = (vec2(z1.g, z1.a) - .5) * .02; vec3 q = normalize(r + vec3(rp, 0.)); a = smoothstep(.22, .55, t.a) * vA * uIn; c = vec3(.012); e = env(q, .02) * (.06 + .94 * f5) * 1.25; vec3 hv = normalize(sun.xyz - v); e += sunC.rgb * min(pow(max(dot(n, hv), 0.), 900.) * 20., 30.) * sh; a = clamp(a * (.62 + f5), 0., .96); }
  else if (kd == 7) { c = lin(t.rgb) * .25; e = lin(t.rgb) * (.75 + 2.4 * nt); }
  else c = lin(t.rgb) * lin(vC.rgb);
  if ((vF & 64) != 0) e += c * nt * 1.9; if (soot > 0.) c *= 1. - .85 * soot; o = vec4(fin(c * L0 + e, vR).rgb, clamp(a, 0., 1.));
}`;
export const shadowFS = (dm, piece) => H + (dm ? DMG : '') + `in vec2 vU; in vec3 vN; flat in int vL; flat in int vF; in float vFade; in vec3 vR; ${dm ? 'in vec3 vQ;' : ''} ${piece ? 'in vec3 vN0;' : ''} uniform sampler2DArray uT; void main() { if (vFade > .5) discard; ${dm ? `if (tm.z > .5 && uPc > -1) { float a; vec4 b; zgr = (vF & 256) != 0; if (dmg(vQ, normalize(${piece ? 'vN0' : 'vN'}), a, b) == 1 || (vF & 256) != 0 && b.b > .5) discard; }` : ''} if (vL >= ${L.CUT}) { if (texture(uT, vec3(vU, float(vL))).a < .45) discard; } }`;
// ---- the whole city as prisms
const FADE = `uniform sampler2D uF; uniform vec4 uO; uniform vec4 uTb; float tf(float t) { ivec2 q = ivec2(uTb.xy) + ivec2(int(t) & 7, int(t) >> 3); if (q.x < 0 || q.y < 0 || q.x > 127 || q.y > 127) return 0.; return texelFetch(uF, q, 0).r; } vec3 c565(float c) { int k = int(c + .5); return vec3(float(k >> 11) / 31., float((k >> 5) & 63) / 63., float(k & 31) / 31.); }`;
export const farWallVS = cells => H + FADE + `
layout(location=0) in vec4 aE; layout(location=1) in vec2 aZ; layout(location=2) in vec2 aH; layout(location=3) in vec4 aM; uniform mat4 uV;
uniform vec4 uQo; out vec3 vQ; out vec3 vR; out vec2 vU; flat out vec3 vN; flat out vec3 vC; flat out int vL; out float vY; flat out float vS;
const int CE[${cells.length}] = int[${cells.length}](${cells.map(c => c[0]).join(',')}); const float BW[${cells.length}] = float[${cells.length}](${cells.map(c => c[1].toFixed(2)).join(',')});
void main() { int k = gl_VertexID; float s = (k == 1 || k == 2 || k == 4) ? 1. : 0., t = (k == 2 || k == 4 || k == 5) ? 1. : 0.; int a = int(aM.y); bool ctx = a > 127; a &= 63; if (!ctx && tf(aM.x) > .99) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 p0 = aE.xy * .05, p1 = aE.zw * .05, d = p1 - p0; float l = length(d), z = aZ.x * .1, h = aZ.y * .1; vec3 p = vec3(mix(p0, p1, s), z - 1.5 + (h + 1.5) * t); vR = p + uO.xyz; vQ = vR - uQo.xyz; vN = vec3(d.y, -d.x, 0.) / max(l, .01); vC = c565(aH.x); vL = CE[a]; float fl = max(1., floor(aM.z + .0)); if (h / fl > 5.) fl = max(1., floor(h / 3.3)); float nb = max(1., floor(l / BW[a] + .5)); vU = vec2(s * nb, ((h + 1.5) * t - 1.5) / h * fl); vY = p.z - z; vS = aM.w; gl_Position = uV * vec4(vR, 1.); }`;
export const farWallFS = H + LIGHT + DITH + DMG + `uniform sampler2DArray uT; uniform sampler2D uNz; in vec3 vQ; in vec3 vR; in vec2 vU; flat in vec3 vN; flat in vec3 vC; flat in int vL; in float vY; flat in float vS; out vec4 o;
void main() { int dk = 0; float soot = 0.; vec4 scar; if (tm.z > .5) { dk = dmg(vQ, vN, soot, scar); if (dk == 1) discard; } vec4 t = texture(uT, vec3(vU, float(vL))); float tint = clamp(t.a * 2. - 1., 0., 1.), g = clamp(1. - t.a * 2., 0., 1.); vec3 c = lin(t.rgb) * mix(vec3(1.), lin(vC), tint); float nl = max(dot(vN, sun.xyz), 0.), sh = nl > 0. ? shadow(vR, vN, nl) : 0.; float ao = .62 + .38 * clamp(vY / 14., 0., 1.); vec3 amb = mix(gnd.rgb, skyA(), .5) * ao; vec3 v = normalize(vR), r = reflect(v, vN); vec3 rc = skyc(normalize(vec3(r.xy, max(abs(r.z), .03)))); float fr = .10 + .7 * pow(1. - max(dot(-v, vN), 0.), 4.); vec3 wp = vR + cam.xyz; vec2 wq = vec2(dot(wp.xy, vec2(-vN.y, vN.x)), wp.z); float so = texture(uNz, wq / 40.).r * .55 + texture(uNz, vec2(wq.x / 7., wq.y / 60.)).r * .45; c *= 1. - .42 * smoothstep(.46, .78, so) * (1. - g); if (dk > 1) { c *= mix(1., .16, g); g = 0.; } c *= 1. - .9 * soot;
  float lit = h21(floor(vU) + vS * .173); vec3 e = g * rc * fr * .8 + g * sun.w * (1. - zoff) * step(.58, lit) * mix(vec3(1., .68, .36), vec3(.8, .86, .95), step(.92, lit)) * (.3 + .6 * fract(lit * 17.)); o = fin(c * (amb + sunC.rgb * nl * sh * mix(.75, 1., ao)) + e, vR); }`;
export const farRoofVS = H + FADE + `uniform vec4 uQo; out vec3 vQ; layout(location=0) in vec3 aQ; layout(location=1) in float aK; layout(location=2) in vec4 aM; uniform mat4 uV; out vec3 vR; flat out vec3 vC; flat out float vP; flat out float vS;
void main() { if (aM.w < .5 && tf(aM.x) > .99) { gl_Position = vec4(2., 2., 2., 1.); return; } vR = vec3(aQ.xy * .05, aQ.z * .1) + uO.xyz; vQ = vR - uQo.xyz; vC = c565(aK); vP = aM.y; vS = aM.z; gl_Position = uV * vec4(vR, 1.); }`;
export const farRoofFS = H + LIGHT + DMG + `in vec3 vQ; in vec3 vR; flat in vec3 vC; flat in float vP; flat in float vS; out vec4 o; void main() { vec3 n = vP < .5 ? vec3(0., 0., 1.) : normalize(cross(dFdx(vR), dFdy(vR))); if (n.z < 0.) n = -n; float soot = 0.; vec4 scar; if (tm.z > .5 && dmg(vQ, vec3(0., 0., 1.), soot, scar) == 1) discard; float nl = max(dot(n, sun.xyz), 0.), sh = shadow(vR, n, nl); vec3 c = lin(vC) * (.9 + .2 * fract(vS * .37)) * (1. - .9 * soot); vec3 amb = mix(gnd.rgb, skyA(), n.z * .5 + .5); o = fin(c * (amb + sunC.rgb * nl * sh), vR); }`;
// ---- distant ground: 32 m terrain wearing the painted survey maps
export const terrVS = H + `layout(location=0) in vec2 aQ; uniform mat4 uV; uniform vec4 uO; uniform highp sampler2D uZt; uniform vec4 uTz; out vec3 vR; out vec2 vW; void main() { vec2 w = aQ * uO.w; ivec2 q = ivec2(uTz.xy + w / 32. + .5); float z = texelFetch(uZt, clamp(q, ivec2(0), ivec2(1088)), 0).r; vR = vec3(w + uO.xy, z + uO.z); vW = w; gl_Position = uV * vec4(vR, 1.); }`;
export const terrFS = H + LIGHT + `in vec3 vR; in vec2 vW; out vec4 o; uniform sampler2D uM, uOv, uCx, uF; uniform vec4 uMf, uOvm, uCxm; uniform vec3 uTg; uniform float uSea;
void main() { vec2 w = vR.xy; vec2 tq = (w - org.xy) / 256.; ivec2 ti = ivec2(floor(tq)); if (ti.x >= 0 && ti.y >= 0 && ti.x < 128 && ti.y < 128 && texelFetch(uF, ti, 0).r > .6) discard;
  vec3 c; bool got = false; if (uMf.w > 0.) { c = texture(uM, vW * uMf.z).rgb; got = !(abs(c.r - .227) < .025 && abs(c.g - .29) < .025 && abs(c.b - .298) < .03); } if (!got) { vec2 ov = (w - uOvm.xy) * uOvm.zw; vec4 k = texture(uOv, ov); vec2 cx = (w - uCxm.xy) * uCxm.zw; vec3 x = texture(uCx, cx).rgb; bool in_ = ov.x > 0. && ov.y > 0. && ov.x < 1. && ov.y < 1.; bool wat = abs(k.r - .227) < .02 && abs(k.g - .29) < .02; c = in_ && !wat ? k.rgb : x; }
  vec3 n = normalize(cross(dFdx(vR), dFdy(vR))); if (n.z < 0.) n = -n; if (tm.z > 1.5) for (int i = 0; i < 8; i++) { vec4 a = zo[i * 2]; float d = length(w - org.xy - a.xy); if (d < a.z) { c = mix(c, vec3(.42, .37, .33) * (.8 + .4 * fract(sin(dot(floor((w - org.xy) / 24.), vec2(12.9898, 78.233))) * 43758.5)), .8 * (1. - smoothstep(a.w, zo[i * 2 + 1].x, d))); c *= 1. - .62 * (1. - smoothstep(zo[i * 2 + 1].z * .3, zo[i * 2 + 1].z, d)); } } float nl = max(dot(n, sun.xyz), 0.); vec3 amb = skyA(); o = fin(lin(c) * (amb * .82 + sunC.rgb * nl * shadow(vR, n, nl) * .92), vR); }`;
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
void main() { if (tf(iC.x) > .99) { gl_Position = vec4(2., 2., 2., 1.); return; } if (tm.z > 1.5) { vec2 w = iP.xy * .05 + uO.xy - org.xy; for (int i = 0; i < 8; i++) { float d = length(w - zo[i * 2].xy); if (zo[i * 2].z > d && d < zo[i * 2 + 1].x * 1.1) { gl_Position = vec4(2., 2., 2., 1.); return; } } } vec3 p = aP.xyz * vec3(.01, .01, .0125); float h = iC.z / 7., r = max(iC.w / 25., h * (iC.y == 5. || iC.y == 6. ? .18 : .29)); float a = iP.x * .37, c = cos(a), s = sin(a); p *= vec3(r, r, h); p = vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z) + iP.xyz * .05; vec3 n = aN.xyz; vN = vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z); vR = p + uO.xyz; vU = aU / 256.; vF = int(aP.w); vL = int(aC.x * 255. + .5); int k = int(iC.y); vC = vec4((vF & 128) != 0 ? uLf[k] * (.9 + .2 * fract(iP.y * .173)) : aC.yzw, 1.); vA = aN.w; vFade = 0.; gl_Position = uV * vec4(vR, 1.); }`;

// a depth pass for the prisms once anything has been knocked out of them
export const farDmgFS = roof => H + DMG + `in vec3 vQ; ${roof ? '' : 'flat in vec3 vN;'} void main() { if (tm.z > .5) { float a; vec4 b; if (dmg(vQ, ${roof ? 'vec3(0., 0., 1.)' : 'vN'}, a, b) == 1) discard; } }`;
// depth only, for anything without holes in it
export const depthFS = H + `void main() { }`;
