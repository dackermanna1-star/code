// GLSL. All positions are camera-relative metres; the shared Env block carries sun, sky, fog, weather and shadow state.
import { L } from './layers.js';
export const ENV_FLOATS = 4 * 9 + 16 * 3;
const ENV = `
layout(std140) uniform Env {
  vec4 uSun;     // direction to the light, 1 = sun 0 = moon
  vec4 uSunCol;  // colour, shadow strength
  vec4 uAmbSky;  // upper ambient, night factor
  vec4 uAmbGnd;  // lower ambient, wetness
  vec4 uFog;     // horizon colour, extinction per metre
  vec4 uFogSun;  // horizon colour towards the sun, lightning flash
  vec4 uZen;     // zenith colour, time in seconds
  vec4 uCam;     // camera world position, share of lit windows
  vec4 uMisc;    // viewport w, h, streetlight level, cloud cover
  mat4 uVP; mat4 uS0; mat4 uS1;
};
float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13 + p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
`;
const VS = ENV + `
vec4 place(vec3 r){ r.y -= dot(r.xz, r.xz) * 6.8e-8; return uVP * vec4(r, 1.); } // earth curvature incl. refraction
`;
const BAYER = `
float bayer(vec2 p){ ivec2 q = ivec2(p) & 3; int i = q.x + q.y*4; const int M[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(M[i])+.5)/16.; }
`;
const LIT = ENV + BAYER + `
uniform sampler2DShadow uSh0, uSh1;
float shadow(vec3 r, vec3 n, float ndl){
  if (uSunCol.a <= 0. || ndl <= 0.) return 1.; float d = length(r); float bias = 1.;
  vec3 q = r + n * (.04 + d * .0009); vec4 a = uS0 * vec4(q, 1.); vec3 c = vec3(a.xy * .5 + .5, a.z); float s = 1.;
  if (all(lessThan(abs(a.xy), vec2(.97)))) { s = texture(uSh0, vec3(c.xy, c.z - .00015)); }
  else { a = uS1 * vec4(r + n * .5, 1.); if (all(lessThan(abs(a.xy), vec2(.98)))) { c = vec3(a.xy * .5 + .5, a.z); s = mix(texture(uSh1, vec3(c.xy, c.z - .0004)), 1., smoothstep(.85, .98, max(abs(a.x), abs(a.y)))); } }
  return mix(1., s, uSunCol.a);
}
vec3 skyAt(vec3 v){ float h = max(v.y, 0.); vec3 hz = mix(uFog.rgb, uFogSun.rgb, pow(max(dot(normalize(v + vec3(0,1e-4,0)), uSun.xyz), 0.), 6.)); return mix(hz, uZen.rgb, 1. - pow(1. - min(h, 1.), 3.2)); }
vec3 light(vec3 r, vec3 n){ float ndl = dot(n, uSun.xyz); vec3 amb = mix(uAmbGnd.rgb, uAmbSky.rgb, n.y * .5 + .5); return amb + uSunCol.rgb * max(ndl, 0.) * shadow(r, n, ndl) + vec3(.55,.6,.8) * uFogSun.a * (.5 + .5 * n.y); }
vec3 fog(vec3 c, vec3 r){ float d = length(r); vec3 v = r / max(d, 1e-3); float cy = uCam.y, h = max(abs(r.y), 1.); float dens = uFog.a * exp(-max(min(cy, cy + r.y), 0.) / 900.); float f = 1. - exp(-d * dens); vec3 hz = mix(uFog.rgb, uFogSun.rgb, pow(max(dot(v, uSun.xyz), 0.), 6.) * .85); return mix(c, hz, f); }
`;
const FADE = `
#ifdef FADE
uniform vec2 uFade; // amount, sign
void fade(){ float b = bayer(gl_FragCoord.xy); if (uFade.y > 0. ? b >= uFade.x : b < 1. - uFade.x) discard; }
#else
void fade(){}
#endif
`;
// ---------- buildings, infrastructure, props, middle-distance boxes and the skyline share one surface shader ----------
const SURF_OUT = `
out vec3 vR; out vec3 vN; out vec2 vU; out vec3 vC; out float vAO; flat out float vL; flat out vec4 vP; flat out float vS; out vec3 vT;
`;
export const meshVS = VS + SURF_OUT + `
layout(location=0) in vec4 aPos; layout(location=1) in vec3 aN; layout(location=2) in float aAO; layout(location=3) in vec2 aU; layout(location=4) in vec3 aC; layout(location=5) in float aL; layout(location=6) in vec4 aP;
uniform vec4 uO; uniform vec4 uTile; // origin relative to the camera, 1/scale; light map offset, tile base height
uniform float uUV; uniform float uWind;
void main(){ vec3 p = aPos.xyz * uO.w; vR = p + uO.xyz; if (aP.w > .5 && aL > 50.) { vec3 k = aN * max(0., length(vR) * .0006 - aP.w * .004); p += k; vR += k; } // cables keep a minimum width on screen
  if (aP.z > .5 && aL > 50. && aL != ${L.p_signal}.) { float h = p.x * 1.7 + p.z * 1.3, g = sin(uZen.a * 1.9 + h) + .5 * sin(uZen.a * 4.7 + h * 2.3 + p.y * 2.); vec3 k = (aN * g * .06 + vec3(.02, 0., .015) * g) * (aP.z / 40.) * uWind; vR += k; } // cloth in the wind
  vT = vec3(p.x + uTile.x, p.z + uTile.y, aL < 50. ? aU.y * uUV * 3.2 : uTile.w); vN = aN; vU = aU * uUV; if (aL == ${L.p_signal}. && aP.z > .5) { float t = mod(uZen.a + (mod(aP.z, 2.) < .5 ? 40. : 0.), 80.); if (aP.z < 2.5) vU.y += (t < 34. ? 0. : t < 37. ? .25 : .5); else vU.x += t < 32. && (t < 26. || fract(t * 2.) < .5) ? 0. : .25; } vC = aC; vC *= vC; vAO = aAO; vL = aL; vP = aP; vS = aPos.w; gl_Position = place(vR); }
`;
export const boxVS = VS + SURF_OUT + `
layout(location=0) in vec4 aV; // unit box corner, face
#ifdef SKYLINE
layout(location=1) in vec2 iXZ; layout(location=2) in vec2 iYH; layout(location=3) in vec4 iB; layout(location=4) in vec4 iC; layout(location=5) in vec4 iR; uniform sampler2D uLoaded; uniform vec4 uGrid;
#else
layout(location=1) in vec4 iP; layout(location=3) in vec4 iB; layout(location=4) in vec4 iC; layout(location=5) in vec4 iR;
#endif
uniform vec4 uO; uniform vec4 uTile;
void main(){
#ifdef SKYLINE
  vec3 o = vec3(iXZ.x, iYH.x / 8., iXZ.y) + uO.xyz; float H = iYH.y / 10.; vec2 h2 = iB.xy; vec2 g = (iXZ - uGrid.xy) * uGrid.zw; if (texture(uLoaded, g).r > .5) { gl_Position = vec4(2,2,2,1); return; }
#else
  vec3 q = vec3(iP.x / 60. - 24., iP.z / 32., iP.y / 60. - 1024.); vec3 o = q + uO.xyz; float H = iP.w / 32.; vec2 h2 = iB.xy * iB.xy / 256.;
#endif
  float a = iB.z * 3.14159265 / 256.; vec2 d = vec2(cos(a), sin(a)); vec3 p = aV.xyz; int f = int(aV.w);
  vec2 l = p.xz * h2; vec3 r = vec3(l.x * d.x - l.y * d.y, p.y * H - (p.y < .5 ? 1.5 : 0.), l.x * d.y + l.y * d.x); vR = o + r; float fl = max(1., iR.w * .5);
#ifdef SKYLINE
  vT = vec3(0, 0, 99.);
#else
  vT = vec3(q.x + r.x + uTile.x, q.z + r.z + uTile.y, f == 4 ? 99. : r.y);
#endif
  float w = f < 2 ? h2.x * 2. : h2.y * 2.; float nb = max(1., floor(w / 3.4 + .5)); vec3 n = f == 0 ? vec3(0,0,1) : f == 1 ? vec3(0,0,-1) : f == 2 ? vec3(1,0,0) : f == 3 ? vec3(-1,0,0) : vec3(0,1,0);
  vN = vec3(n.x * d.x - n.z * d.y, n.y, n.x * d.y + n.z * d.x); float e = f == 0 ? p.x : f == 1 ? -p.x : f == 2 ? -p.z : p.z; vU = f == 4 ? l / 8. : vec2((e * .5 + .5) * nb, p.y * fl - (p.y < .5 ? 1.5 * fl / H : 0.));
  vC = f == 4 ? iR.rgb / 255. : iC.rgb / 255.; vC *= vC; vL = f == 4 ? ${L.r_slab}. : iB.w; vP = vec4(255., 110., 1., fl); vS = iC.w * 37.; vAO = 1.; gl_Position = place(vR);
}
`;
export const surfFS = LIT + FADE + `
in vec3 vR; in vec3 vN; in vec2 vU; in vec3 vC; in float vAO; flat in float vL; flat in vec4 vP; flat in float vS; in vec3 vT;
uniform sampler2DArray uTex; uniform sampler2D uLight; uniform float uHasLight;
#ifdef SIGNS
uniform sampler2D uSign;
#endif
out vec4 o;
void main(){
  fade(); float la = vL; vec2 t = vU, dx = dFdx(vU), dy = dFdy(vU); vec4 c; float glow = 0.; vec3 n = normalize(vN); bool fac = la < 50.;
#ifdef SIGNS
  if (la > 199.5) { c = texture(uSign, vU); glow = vP.y / 255.; c.a = 1.; vec3 b = c.rgb * c.rgb; vec3 q = b * light(vR, n) + b * (uAmbSky.a * glow * 2.2 + glow * .12); o = vec4(fog(q, vR), 1.); return; }
#endif
  float glass = 0.; vec3 em = vec3(0);
  if (fac) {
    vec2 s = vec2(.5, -.5); bool gf = vP.x < 254.5 && vU.y < 1. && vU.y > -.4; if (gf) { la = vP.x; s = vec2(.5, -1.); } else if (la == ${L.zakkyo}.) { float z = hash(floor(vU) + vS * .31); if (z > .3) la = z > .62 ? ${L.office70}. : ${L.boutique}.; else t.x += floor(z * 37.); } c = textureGrad(uTex, vec3(t * s, la), dx * s, dy * s); vec3 b = c.rgb * c.rgb;
    float wall = smoothstep(.62, .95, c.a); glass = 1. - smoothstep(.12, .44, c.a); c.rgb = b * mix(vec3(1), vC, wall);
    vec2 id = floor(vec2(gf ? vU.x * .5 : vU.x, vU.y)); float h1 = hash(id + vS * .137), h2 = hash(id.yx + vS * .071 + 7.);
    float p = vP.y / 255. * uCam.w; float on = gf ? (vP.x == ${L.g_house}. || vP.x == ${L.g_garage}. || vP.x == ${L.g_shutter}. || vP.x == ${L.g_blank}. || vP.x == ${L.g_dock}. ? step(h1, p * .5) : step(h1, .25 + p * 1.6)) : step(h1, p);
    vec3 warm = mix(vec3(1., .74, .42), vec3(.86, .95, 1.), step(.62, h2)); vec3 base = gf ? b * 2.6 + .05 * warm : (b * 1.5 + .16) * warm * (.55 + .75 * h2);
    // distant windows blend towards their average so that far towers keep glowing evenly
    float ap = max(max(abs(dx.x), abs(dx.y)), max(abs(dy.x), abs(dy.y))); on = mix(on, p, smoothstep(.5, 1.6, ap)); em = base * on * glass * uAmbSky.a; glass *= 1. - on * uAmbSky.a;
  } else {
    c = texture(uTex, vec3(vU, la));
#ifdef CUT
    if (c.a < .45) discard;
#endif
    vec3 b = c.rgb * c.rgb; c.rgb = b * vC; glow = vP.y == 0. ? 0. : vP.x < 254.5 ? vP.x / 254. : 0.; em = b * vC * glow * 3. * (.1 + uAmbSky.a);
  }
  vec3 lt = light(vR, n) * mix(.55, 1., vAO); lt *= mix(.74, 1., clamp(vT.z * .18 + .1, 0., 1.)); if (uHasLight < -.5) lt = vec3(.92, .88, .80) * (.58 + .24 * n.y + .14 * abs(n.x)); /* lamplit interior */ vec3 col = c.rgb * lt;
  if (glass > .01) { vec3 v = normalize(vR), rf = reflect(v, n); float fr = .16 + .6 * pow(1. - max(dot(-v, n), 0.), 4.); vec3 sk = skyAt(rf); sk = mix(sk, sk * .35 + vec3(.02), step(rf.y, .06) * .7); col = mix(col, sk + uSunCol.rgb * pow(max(dot(rf, uSun.xyz), 0.), 220.) * 4. * uSunCol.a, glass * fr); }
  if (uHasLight > .5 && uMisc.z > 0.) { vec3 lm = texture(uLight, vec2(vT.x, vT.y) * .001).rgb; lm *= lm; col += c.rgb * lm * uMisc.z * 1.7 * exp(-max(vT.z, 0.) * .11) * (1. - max(n.y, 0.) * step(3., vT.z)); }
  o = vec4(fog(col + em, vR), 1.);
}
`;
// ---------- ground ----------
export const groundVS = VS + `
layout(location=0) in vec4 aG; layout(location=1) in float aH; layout(location=2) in vec2 aN;
uniform vec4 uO; out vec3 vR; out vec3 vN; out vec2 vL;
void main(){ vL = vec2(aG.x * 10., -aG.y * 10.); vR = uO.xyz + vec3(vL.x, aH * .1 - aG.z * uO.w, vL.y); vN = vec3(aN.x, sqrt(max(0., 1. - dot(aN, aN))), aN.y); gl_Position = place(vR); }
`;
export const groundFS = LIT + FADE + `
in vec3 vR; in vec3 vN; in vec2 vL; uniform sampler2D uLight; out vec4 o;
#ifdef NEAR
uniform sampler2DArray uTex; uniform sampler2D uMask; uniform sampler2DArray uCells; uniform int uCell[64];
vec3 tx(float l, float s, vec2 dx, vec2 dy){ vec3 a = textureGrad(uTex, vec3(vL * s, l), dx * s, dy * s).rgb; return a * a; }
#else
uniform sampler2D uCol;
#endif
void main(){
  fade(); vec3 n = normalize(vN), c; float wet = uAmbGnd.a, road = 0.; vec3 lm = texture(uLight, vec2(vL.x, vL.y + 1000.) * .001).rgb; lm *= lm;
#ifdef NEAR
  vec2 dx = dFdx(vL), dy = dFdy(vL), q = vec2(vL.x, vL.y + 1000.) * .001; vec4 m; ivec2 ci = clamp(ivec2(q * 8.), ivec2(0), ivec2(7)); int cl = uCell[ci.y * 8 + ci.x];
  if (cl >= 0) m = textureGrad(uCells, vec3(fract(q * 8.), float(cl)), dx * .008, dy * .008); else m = texture(uMask, q);
  float px = max(length(dx), length(dy)), k = 1. / clamp(px * 1.5, cl >= 0 ? .12 : .4, 1.); if (min(m.r, m.b) > .5) discard;
  float n1 = noise(vL * .9), n2 = noise(vL * .07); float grit = noise(vL * 6.) * .5 + n1 * .5;
  c = tx(${L.s_lot}., .25, dx, dy) * mix(vec3(.93,.9,.84), vec3(1.06,1.05,1.02), n2);
  float veg = smoothstep(-.12, .12, m.b - mix(.5, .25 + grit * .55, step(m.b, .85) * step(.2, m.b)));
  if (veg > 0.) { vec3 g = tx(${L.s_grass}., .25, dx, dy) * mix(.75, 1.2, n2); if (m.a > .7) g = tx(${L.s_forest}., .2, dx, dy); else if (m.a > .3) g = tx(${L.s_farm}., .125, dx, dy); c = mix(c, g, veg); }
  float dirt = clamp((m.a - .55) * k + .5, 0., 1.) * (1. - step(.4, m.b)); if (dirt > 0.) c = mix(c, tx(${L.s_dirt}., .2, dx, dy), dirt);
  float pool = step(.5, min(m.g, m.b)); float pav = clamp((m.g - .5) * k + .5, 0., 1.); if (pav > 0.) c = mix(c, tx(${L.s_paver}., .4, dx, dy) * mix(vec3(.95), vec3(1.08,1.02,.96), n2), pav); c = mix(c, vec3(.12,.42,.55), pool);
  road = clamp((m.r - .5) * k + .5, 0., 1.); if (road > 0.) { vec3 a = tx(${L.s_asphalt}., .25, dx, dy) * mix(.82, 1.25, n2); c = mix(c, a, road); }
#else
  vec4 m = texture(uCol, vec2(vL.x, vL.y + 1000.) * .001); c = m.rgb * m.rgb; if (m.a > .5) { vec3 v = normalize(vR), r = reflect(v, vec3(0,1,0)); float f = .06 + .7 * pow(1. - max(-v.y, 0.), 4.); c = mix(vec3(.018,.04,.05) * (uAmbSky.rgb + uSunCol.rgb * .4) * 1.4, skyAt(r), f) + uSunCol.rgb * pow(max(dot(normalize(r + vec3(0.)), uSun.xyz), 0.), 90.) * 1.2; o = vec4(fog(c + lm * uMisc.z * .12, vR), 1.); return; }
#endif
  c *= mix(1., .62, wet * (.4 + .6 * road)); vec3 col = c * light(vR, n) + c * lm * uMisc.z * 3.;
  if (wet > .02) { vec3 v = normalize(vR), r = reflect(v, n); float pud = smoothstep(.5, .75, noise(vL * .35) + wet * .25) * wet; float f = (.05 + .8 * pow(1. - max(dot(-v, n), 0.), 4.)) * mix(wet * .45, 1., pud); col = mix(col, skyAt(r), f * .8) + lm * uMisc.z * f * 1.6; }
  o = vec4(fog(col, vR), 1.);
}
`;
export const waterVS = VS + `
layout(location=0) in vec3 aP; uniform vec4 uO; out vec3 vR; out vec2 vL; void main(){ vL = aP.xz; vR = aP + uO.xyz; gl_Position = place(vR); }
`;
export const waterFS = LIT + FADE + `
in vec3 vR; in vec2 vL; uniform sampler2D uLight; out vec4 o;
void main(){ fade(); float t = uZen.a, d = length(vR); vec2 p = vL; float e = .35, s = exp(-d * .004); float a = noise(p * .7 + vec2(t * .5, t * .2)) + .6 * noise(p * 1.9 - vec2(t * .7, -t * .4)) + 1.3 * noise(p * .11 + t * .06);
  float b = noise((p + vec2(e, 0)) * .7 + vec2(t * .5, t * .2)) + .6 * noise((p + vec2(e, 0)) * 1.9 - vec2(t * .7, -t * .4)) + 1.3 * noise((p + vec2(e, 0)) * .11 + t * .06), c = noise((p + vec2(0, e)) * .7 + vec2(t * .5, t * .2)) + .6 * noise((p + vec2(0, e)) * 1.9 - vec2(t * .7, -t * .4)) + 1.3 * noise((p + vec2(0, e)) * .11 + t * .06);
  vec3 n = normalize(vec3((a - b) * (.05 + .3 * s), 1., (a - c) * (.05 + .3 * s))), v = normalize(vR), r = reflect(v, n); r.y = abs(r.y); float f = .05 + .75 * pow(1. - max(dot(-v, n), 0.), 4.);
  vec3 deep = vec3(.02, .045, .045) * (uAmbSky.rgb * 1.2 + uSunCol.rgb * max(uSun.y, 0.)) * 1.6; vec3 lm = texture(uLight, vec2(vL.x + n.x * 90., vL.y + 1000. + n.z * 90.) * .001).rgb; lm *= lm;
  vec3 col = mix(deep, skyAt(r), f) + uSunCol.rgb * pow(max(dot(r, uSun.xyz), 0.), 160.) * 2.5 + lm * uMisc.z * (.1 + f * .9); o = vec4(fog(col, vR), 1.); }
`;
// ---------- overview terrain beyond the loaded tiles, and the far mountains ----------
export const overVS = VS + `
layout(location=0) in vec2 aG; layout(location=1) in float aH; layout(location=2) in vec2 aN; uniform vec4 uO; uniform float uStep; uniform float uDrop, uHs; out vec3 vR; out vec2 vW; out vec3 vN; out float vH;
void main(){ vec2 p = aG * uStep; vW = p; vH = aH * uHs; vR = vec3(p.x, vH - uDrop, -p.y) + uO.xyz; vN = vec3(aN.x, sqrt(max(0., 1. - dot(aN, aN))), aN.y); gl_Position = place(vR); }
`;
export const overFS = LIT + `
in vec3 vR; in vec2 vW; in vec3 vN; in float vH; out vec4 o; uniform vec4 uRect; // overview: tile-grid uv origin and scale
#ifdef FAR
uniform vec4 uBox;
#else
uniform sampler2D uMap, uLoaded; uniform vec2 uOff;
#endif
void main(){ vec3 n = normalize(vN), c;
#ifdef FAR
  if (all(greaterThan(vW, uBox.xy)) && all(lessThan(vW, uBox.zw))) discard; bool sea = vH < .6; float nz = noise(vW * .0013) * .5 + noise(vW * .006) * .5; c = sea ? vec3(.03,.06,.075) : mix(mix(vec3(.09,.12,.06), vec3(.16,.16,.13), smoothstep(150., 10., vH)), vec3(.1,.09,.08), smoothstep(1500., 2300., vH)); c *= .8 + .4 * nz; c = mix(c, vec3(.9,.93,.98), smoothstep(2500., 3100., vH + nz * 500. - 200.));
#else
  vec2 q = (vW + uOff) * uRect.zw - uRect.xy; if (texture(uLoaded, q).r > .5) discard; vec3 a = texture(uMap, vec2(q.x, 1. - q.y)).rgb; c = a * a; bool sea = a.b > a.r + .08 && a.g > a.r + .04 && a.b >= a.g - .02 && vH < 60.;
#endif
  if (sea) { vec3 v = normalize(vR), r = reflect(v, vec3(0,1,0)); float f = .06 + .7 * pow(1. - max(-v.y, 0.), 4.); c = mix(vec3(.018,.04,.05) * (uAmbSky.rgb + uSunCol.rgb * .4) * 1.4, skyAt(r), f) + uSunCol.rgb * pow(max(dot(r, uSun.xyz), 0.), 90.) * 1.2; }
  else { float ndl = max(dot(n, uSun.xyz), 0.); vec3 urb = vec3(1., .7, .42) * smoothstep(.02, .12, c.r) * smoothstep(400., 50., vH) * uMisc.z; float sp = noise(vW * .011) * noise(vW * .031 + 9.); c = c * (mix(uAmbGnd.rgb, uAmbSky.rgb, n.y * .5 + .5) + uSunCol.rgb * ndl) + urb * sp * sp * .9; }
  o = vec4(fog(c, vR), 1.); }
`;
// ---------- vegetation: crossed cards ----------
export const treeVS = VS + `
layout(location=0) in vec4 aV; layout(location=1) in vec3 iP; layout(location=2) in vec2 iH; uniform vec4 uO; uniform vec4 uTile; uniform vec3 uRange; out vec3 vR; out vec2 vU; out vec3 vC; flat out float vL; out vec3 vN; out float vT; flat out vec3 vK;
void main(){ float h = iH.x * .1, s = iH.y, a = s * 2.399; bool st = s > 127.5; vec3 b = vec3(iP.x / 60., iP.z / 32., iP.y / 60. - 1000.) + uO.xyz; int k = int(aV.w); vec3 p; float w = h * (st ? .3 : .34) * (.85 + .3 * fract(s * .37)); float ca = cos(a), sa = sin(a);
  vL = fract(s * .619) > .5 ? ${L.p_leaf}. : ${L.p_leaf2}.; vU = aV.xy * .5 + .5; vU.y = 1. - vU.y; vec2 sway = vec2(sin(uZen.a * 1.1 + s * 1.7 + b.x * .1), cos(uZen.a * .9 + s)) * .012 * h;
  if (k == 0) p = vec3(aV.x * w * ca, h * .64 + aV.y * h * .36, aV.x * w * sa); else if (k == 1) p = vec3(-aV.x * w * sa, h * .64 + aV.y * h * .36, aV.x * w * ca); else if (k == 2) p = vec3(aV.x * w * .95, h * .7, aV.y * w * .95); else { vec2 v = normalize(vec2(-b.z, b.x) + 1e-4); p = vec3(v.x, 0, v.y) * aV.x * h * .022; p.y = (aV.y * .5 + .5) * h * .55; vL = ${L.p_bark}.; vU *= vec2(1., 2.); }
  if (k < 3) p.xz += sway * (p.y / h); vR = b + p; vT = p.y / h; float g = fract(s * .283); vC = k == 3 ? vec3(.8,.72,.62) : mix(vec3(.78, .9, .55), vec3(.6, .72, .5), g) * (.55 + .55 * vT); vN = k == 2 ? vec3(0,1,0) : normalize(vec3(p.x, h * .25, p.z)); vK = k == 0 ? vec3(-sa, 0, ca) : k == 1 ? vec3(ca, 0, sa) : k == 2 ? vec3(0, 1, 0) : vec3(0); gl_Position = place(vR); }
`;
export const treeFS = LIT + FADE + `
in vec3 vR; in vec2 vU; in vec3 vC; flat in float vL; in vec3 vN; in float vT; flat in vec3 vK; uniform sampler2DArray uTex; out vec4 o;
void main(){ vec4 c = texture(uTex, vec3(vU, vL)); if (c.a < .42) discard; fade(); if (vK != vec3(0) && smoothstep(vK.y > .5 ? .3 : .08, vK.y > .5 ? .6 : .3, abs(dot(normalize(vR), vK))) <= bayer(gl_FragCoord.xy)) discard; // a card seen edge-on is only a streak
  vec3 b = c.rgb * c.rgb * vC; float ndl = dot(uSun.xyz, normalize(vN)) * .5 + .5; vec3 col = b * (mix(uAmbGnd.rgb, uAmbSky.rgb, .4 + .5 * vT) + uSunCol.rgb * ndl * .85 * shadow(vR, vec3(0,1,0), 1.)) + b * vec3(1.,.85,.6) * uMisc.z * .22 * (1. - vT) + b * uFogSun.a; o = vec4(fog(col, vR), 1.); }
`;
// ---------- moving things: cars, trains, people (instanced small meshes) ----------
export const moverVS = VS + SURF_OUT + `
layout(location=0) in vec4 aPos; layout(location=1) in vec3 aN; layout(location=2) in float aAO; layout(location=3) in vec2 aU; layout(location=4) in vec3 aC; layout(location=5) in float aL; layout(location=6) in vec4 aP;
layout(location=8) in vec4 iP; layout(location=9) in vec4 iQ; layout(location=10) in float iS; // rel position, yaw; colour, pitch; size - 1
uniform vec4 uO; uniform float uUV; uniform vec2 uWalk; vec2 rot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
void main(){ vec3 p = aPos.xyz * uO.w; vec3 n = aN; float c = cos(iP.w), s = sin(iP.w), cp = cos(iQ.w), sp = sin(iQ.w);
  p *= 1. + iS; int k = int(aP.w + .5); float sd = iQ.r * 40. + iQ.g * 17., T = uZen.a; // moving parts of people and animals
  if (uWalk.x > .5 && uWalk.x < 1.5) p.y += abs(cos(T * 6.4 + sd)) * .022;
  if (k > 0) { float z1 = 1. + iS;
    if (uWalk.x > 2.5) { if (k == 3) p.y += abs(p.z) * sin(T * 21. + sd) * .8; }
    else if (uWalk.x > .5 && k < 5) { bool bk = uWalk.x > 1.5; float f = T * 6.4 + sd + (k == 1 || k == 3 ? 0. : 3.14159);
      if (k < 3) { vec2 kn = vec2(0., .47 * z1), hp = vec2(0., .86 * z1); if (p.y < kn.y) p.xy = kn + rot(p.xy - kn, bk ? -1.45 - .3 * cos(f) : -max(0., cos(f)) * .75); p.xy = hp + rot(p.xy - hp, bk ? 1.05 + .33 * sin(f) : sin(f) * .46); }
      else if (!bk) { vec2 sh = vec2(0., 1.36 * z1); p.xy = sh + rot(p.xy - sh, sin(f) * .42); } }
    if (k == 5 && uWalk.y > .5) p.xz = rot(p.xz, sin(T * .37 + sd) * .55 * max(0., sin(T * .23 + sd * 1.7)));
    if (k == 6) { vec2 sh = vec2(0., 1.36); p.xy = sh + rot(p.xy - sh, 1.1 + .55 * sin(T * 3.1)); } }
  p.xy = vec2(p.x * cp - p.y * sp, p.x * sp + p.y * cp); vec3 r = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c); vR = r + iP.xyz; vN = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c); vU = aU * uUV; vC = aP.z > .5 ? iQ.rgb : aC; vC *= vC; vAO = aAO; vL = aL; vP = vec4(aP.xy, 0., 0.); vS = 0.; vT = vec3(0, 0, 9.); gl_Position = place(vR); }
`;
// ---------- light sprites ----------
export const glowVS = VS + `
layout(location=0) in vec3 aP; layout(location=1) in vec2 aK; uniform vec4 uO; uniform vec3 uG; out vec3 vC; out float vA;
void main(){ vec3 r = vec3(aP.x / 60. - 4., aP.z / 32., aP.y / 60. - 1004.) + uO.xyz; float d = length(r); gl_Position = place(r + vec3(0,.05,0)); int k = int(aK.x); float s = 1.;
  vec3 c = k == 0 ? vec3(1., .93, .8) : k == 1 ? vec3(1., .72, .38) : k == 2 ? vec3(.8, .92, 1.) : k == 3 ? vec3(1., .12, .08) : k == 4 ? vec3(1., .3, .5) : k == 5 ? vec3(.3, .8, 1.) : vec3(.5, 1., .5);
  if (k == 3) { float b = fract(uZen.a * .42 + aK.y * .0039); s = 2.4; c *= smoothstep(0., .12, b) * smoothstep(.62, .4, b) * 2.; } gl_PointSize = clamp(uG.x * s * .55 / d, 1.6, 26. * s) ; vA = min(1., uG.x * s * .55 / d / 1.6) * uG.y * exp(-d * uFog.a * .8) * smoothstep(uG.z, uG.z * .8, d); vC = c; if (d < 6.) vA *= d / 6.; }
`;
export const glowFS = `
in vec3 vC; in float vA; out vec4 o; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1.) discard; float a = (1. - r); a *= a; o = vec4(vC * a * vA, 0.); }
`;
export const sparkVS = VS + `
layout(location=0) in vec4 aP; layout(location=1) in vec2 aD; uniform vec3 uG; out vec3 vC; out float vA;
void main(){ float d = length(aP.xyz); gl_Position = place(aP.xyz * (1. - .25 / max(d, 1.))); float f = max(dot(normalize(aP.xz), -aD), 0.); gl_PointSize = clamp(uG.x * (aP.w < .5 ? 1.1 : .55) / d, 1.8, 60.); vC = aP.w < .5 ? vec3(1., .95, .82) : vec3(1., .1, .06); vA = uG.y * (aP.w < .5 ? f * f : .35 + .5 * f) * smoothstep(520., 380., d); }
`;
// steam and smoke puffs: xyz, size, strength
export const puffVS = VS + `
layout(location=0) in vec4 aP; layout(location=1) in vec2 aD; uniform vec3 uG; out vec3 vC; out float vA;
void main(){ float d = length(aP.xyz); gl_Position = place(aP.xyz); gl_PointSize = clamp(uG.x * aP.w / d, 1., 220.); vC = uAmbSky.rgb * 1.1 + uSunCol.rgb * .28 + vec3(.16, .13, .1) * uAmbSky.a; vA = aD.x * smoothstep(70., 45., d) * smoothstep(.5, 2., d); }
`;
export const puffFS = `in vec3 vC; in float vA; out vec4 o; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float a = 1. - dot(p, p); if (a < 0.) discard; a = a * a * vA; o = vec4(vC * a, a); }`;
// ---------- depth only ----------
export const depthFS = `void main(){}`;
export const depthCutFS = `in vec2 vU; flat in float vL; uniform sampler2DArray uTex; void main(){ if (vL < 199. && vL > 60. && texture(uTex, vec3(vU, vL)).a < .45) discard; }`;
// ---------- sky ----------
export const quadVS = `out vec2 vU;\n#ifndef QZ\n#define QZ 0.\n#endif\n void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vU = p * .5 + .5; gl_Position = vec4(p, QZ, 1.); }`;
export const skyFS = LIT + `
in vec2 vU; out vec4 o; uniform mat4 uInv; uniform vec4 uMoon; uniform vec2 uCloud; uniform float uStars; uniform vec3 uSunDisc;
float fbm(vec2 p){ float a = 0., w = .5; for (int i = 0; i < 5; i++) { a += w * noise(p); p = p * 2.03 + 17.; w *= .5; } return a; }
void main(){ vec4 q = uInv * vec4(vU * 2. - 1., .5, 1.); vec3 v = normalize(q.xyz / q.w); vec3 c = skyAt(vec3(v.x, max(v.y, 0.), v.z)); float night = uAmbSky.a;
  float sd = dot(v, uSunDisc); if (uSun.w > .5) c += uSunCol.rgb * (smoothstep(.99994, .99998, sd) * 14. + pow(max(sd, 0.), 700.) * .5 + pow(max(sd, 0.), 24.) * .1) * (1. - uCloud.x * .8);
  if (night > 0. && v.y > 0.) { vec2 s = v.xz / (v.y + .35) * 180.; float h = hash(floor(s)); vec2 f = fract(s) - .5; c += step(.9925, h) * smoothstep(.22, .0, length(f)) * uStars * (.6 + .4 * sin(uZen.a * 3. + h * 900.)) * vec3(.8, .88, 1.) * smoothstep(.05, .4, v.y); float md = dot(v, uMoon.xyz); vec3 mc = vec3(.95, .93, .85); c += mc * (smoothstep(.99991, .99996, md) * 1.6 * uMoon.w + pow(max(md, 0.), 900.) * .1 * uMoon.w) * (1. - uCloud.x); }
  if (v.y > .015) { vec2 p = v.xz / v.y * 1.1 + uCam.xz * .0004 + uZen.a * vec2(.004, .0022); float d = fbm(p), d2 = fbm(p * 1.0 + uSun.xz * .22); float cov = mix(.62, .18, uCloud.x), a = smoothstep(cov, cov + .28, d) * smoothstep(.015, .16, v.y); float lit = clamp(.62 + (d - d2) * 2.4, .15, 1.25); vec3 cc = (uSunCol.rgb * .62 * lit + uAmbSky.rgb * .8 + uFogSun.rgb * .12) * mix(1., .5, uCloud.y) + uFogSun.a * vec3(.6,.65,.9); cc = mix(cc, uFog.rgb, smoothstep(.2, .02, v.y) * .75); c = mix(c, cc, a * mix(.82, .97, uCloud.x)); }
  c += uFogSun.a * vec3(.12,.13,.2); o = vec4(mix(c, fog(c, v * 1.), 0.), 1.); }
`;
// ---------- post: bloom, tone curve, ordered dither to 15-bit colour, optional interlaced-era softness ----------
export const brightFS = `in vec2 vU; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; void main(){ vec3 a = texture(uT, vU + uPx * vec2(-.5,-.5)).rgb + texture(uT, vU + uPx * vec2(.5,-.5)).rgb + texture(uT, vU + uPx * vec2(-.5,.5)).rgb + texture(uT, vU + uPx * .5).rgb; a *= .25; float l = max(a.r, max(a.g, a.b)); o = vec4(a * smoothstep(.72, 1.5, l), 1.); }`;
export const blurFS = `in vec2 vU; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; void main(){ vec3 a = texture(uT, vU).rgb * .2; for (int i = 1; i < 5; i++) { float w = .2 - float(i) * .04 + .0; a += (texture(uT, vU + uPx * (float(i) * 1.7)).rgb + texture(uT, vU - uPx * (float(i) * 1.7)).rgb) * w * .95; } o = vec4(a * .72, 1.); }`;
export const finalFS = BAYER + `
in vec2 vU; out vec4 o; uniform sampler2D uT, uB; uniform vec4 uF; uniform vec4 uRain; uniform vec2 uRes; // exposure, bloom, dither, saturation
void main(){ vec3 c = texture(uT, vU).rgb + texture(uB, vU).rgb * uF.y; c *= uF.x; c = c * (1. + c * .12) / (1. + c * .62); c = pow(max(c, 0.), vec3(.4545)); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, uF.w); c = mix(c, smoothstep(0., 1., c), .22);
  vec2 v = vU - .5; c *= 1. - dot(v, v) * .22; if (uF.z > 0.) { float d = bayer(vU * uRes) - .5; c = mix(c, floor(c * 31. + .5 + d) / 31., uF.z); } o = vec4(c, 1.); }
`;
// ---------- rain ----------
export const rainVS = VS + `
layout(location=0) in vec4 aP; uniform vec4 uR; out float vA; void main(){ vec3 b = vec3(24., 16., 24.), v = vec3(1.4, -13., .6); vec3 p = aP.xyz * b; p += v * uZen.a * (.8 + .4 * fract(aP.x * 91.)); p = mod(p - uCam.xyz + b * .5, b) - b * .5; p += normalize(v) * aP.w * -.62; vA = uR.x * (1. - aP.w * .7) * smoothstep(12., 4., length(p)); gl_Position = uVP * vec4(p, 1.); }
`;
export const rainFS = `in float vA; out vec4 o; uniform vec4 uTint; void main(){ o = vec4(uTint.rgb * vA, vA * .0); }`;
