// GLSL. All positions are camera-relative metres; the shared Env block carries sun, sky, fog, weather and shadow state.
import { L } from './layers.js';
import { RAZE } from './raze.js';
export const NLIGHT = 8, ENV_FLOATS = 4 * 9 + 16 * 3 + 4 + NLIGHT * 8 + 32;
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
  vec4 uFx;      // number of point lights, dust in the air, 1 = scars exist, power lost
  vec4 uPL[8]; vec4 uPC[8]; // point lights: position relative to the camera, reach | colour
  vec4 uNk[3]; vec4 uNk2[3]; // great blasts: ground zero, distance the front has reached | reach of broken glass, of scorching, of collapse, height of the burst
  vec4 uNf; vec4 uNfC; // fireball: position, 2 = it stands in for the sun | its light at one kilometre, dust it raises
};
float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13 + p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
`;
export const VS = ENV + `
vec4 place(vec3 r){ r.y -= dot(r.xz, r.xz) * 6.8e-8; return uVP * vec4(r, 1.); } // earth curvature incl. refraction
`;
const RUIN = RAZE + `
uniform highp sampler2D uGrd; uniform vec2 uRu; // 0 leave alone, 1 ground from the height map of the tile, 2 ground at this level
float grd(vec2 t){ vec2 p = clamp(vec2(t.x, 1000. - t.y) * .1, 0., 99.999); ivec2 i = ivec2(p); vec2 f = fract(p); float b = texelFetch(uGrd, i + ivec2(1, 0), 0).r, c = texelFetch(uGrd, i + ivec2(0, 1), 0).r; if (f.x + f.y < 1.) { float a = texelFetch(uGrd, i, 0).r; return a + (b - a) * f.x + (c - a) * f.y; } float d = texelFetch(uGrd, i + ivec2(1), 0).r; return d + (c - d) * (1. - f.x) + (b - d) * (1. - f.y); }
vec3 ruin(vec3 r, float h, float pole){ if (h < .3) return r; if (pole > .5 && h >= 13.5) for (int i = 0; i < 3; i++) if (uNk[i].w > 0.) { float l = distance(r.xz, uNk[i].xz); if (l < min(uNk[i].w - 300., uNk2[i].z)) return vec3(r.x, r.y - h + .05, r.z); } // what hung high on a wall lies in the street
  vec4 z = razed(r.xz); if (z.x <= 0.) return r; if (pole > .5 && h < 13.5) { float A = 1.46 * min(1., z.x * 1.7) * smoothstep(0., .3, z.y), k = min(h, 14.) * sin(A); return r + vec3(z.z * k, h * (cos(A) - 1.) + .1, z.w * k); }
  float n = lump((r.xz + uCam.xz) / 7. + 31.), f = z.y * z.y, k = 1. + (.035 + .17 * n * n + (1. - z.x) * .35 - 1.) * z.x * f, e = min(h, 45.) * z.x * (.1 + .25 * n) * f; return r + vec3(z.z * e, h * (k - 1.), z.w * e); }
`;
const BAYER = `
float bayer(vec2 p){ ivec2 q = ivec2(p) & 3; int i = q.x + q.y*4; const int M[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(M[i])+.5)/16.; }
`;
export const LIT = ENV + BAYER + `
float charred(vec2 r){ float c = 0.; for (int i = 0; i < 3; i++) if (uNk2[i].y > 0.) c = max(c, smoothstep(uNk2[i].y, uNk2[i].y * .3, distance(r, uNk[i].xz))); return c; } // scorched by the flash
uniform sampler2D uScar; vec4 scar(vec3 r){ return uFx.z > .5 && max(abs(r.x), abs(r.z)) < 480. ? texture(uScar, (r.xz + uCam.xz) * .0009765625) : vec4(0.); } // scorch, dust, broken glass

uniform sampler2DShadow uSh0, uSh1;
float shadow(vec3 r, vec3 n, float ndl){
  if (uSunCol.a <= 0. || ndl <= 0.) return 1.; float d = length(r); float bias = 1.;
  vec3 q = r + n * (.04 + d * .0009); vec4 a = uS0 * vec4(q, 1.); vec3 c = vec3(a.xy * .5 + .5, a.z); float s = 1.;
  if (all(lessThan(abs(a.xy), vec2(.97)))) { float g = bayer(gl_FragCoord.xy) * 6.283, w = 1.15 / 1536.; vec2 e = vec2(cos(g), sin(g)) * w; float z = c.z - .00017; s = (texture(uSh0, vec3(c.xy + e, z)) + texture(uSh0, vec3(c.xy - e, z)) + texture(uSh0, vec3(c.xy + vec2(-e.y, e.x), z)) + texture(uSh0, vec3(c.xy + vec2(e.y, -e.x), z))) * .25; }
  else { a = uS1 * vec4(r + n * .5, 1.); if (all(lessThan(abs(a.xy), vec2(.98)))) { c = vec3(a.xy * .5 + .5, a.z); s = mix(texture(uSh1, vec3(c.xy, c.z - .0004)), 1., smoothstep(.85, .98, max(abs(a.x), abs(a.y)))); } }
  return mix(1., s, uSunCol.a);
}
vec3 skyAt(vec3 v){ float h = max(v.y, 0.); vec3 hz = mix(uFog.rgb, uFogSun.rgb, pow(max(dot(normalize(v + vec3(0,1e-4,0)), uSun.xyz), 0.), 6.)); return mix(hz, uZen.rgb, 1. - pow(1. - min(h, 1.), 3.2)); }
vec3 lamps(vec3 r, vec3 n){ vec3 s = vec3(0); int k = int(uFx.x); for (int i = 0; i < k; i++) { vec3 d = uPL[i].xyz - r; float q = dot(d, d), R = uPL[i].w * uPL[i].w; if (q > R) continue; s += uPC[i].rgb * (max(dot(n, d) / sqrt(q + .01), 0.) * .85 + .15) * (1. - q / R) * (1. - q / R) / (1. + q / (R * .03)); } return s; } // fires, explosions
vec3 relief(vec3 n, vec3 p, float h, float k){ vec3 a = dFdx(p), b = dFdy(p), u = cross(b, n), v = cross(n, a); float e = dot(a, u); return normalize(abs(e) * n - sign(e) * k * (dFdx(h) * u + dFdy(h) * v)); } // bump from a height given in the picture
vec3 light(vec3 r, vec3 n){ float ndl = dot(n, uSun.xyz); vec3 amb = mix(uAmbGnd.rgb, uAmbSky.rgb, n.y * .5 + .5); if (uNf.w > 0.) { vec3 D = uNf.xyz - r; float q = dot(D, D); D /= sqrt(q); float nd = max(dot(n, D), 0.); vec3 F = uNfC.rgb * (1e6 / (q + 6e4)); amb += F * .08 + F * nd * (uNf.w > 1.5 ? shadow(r, n, nd) : 1.); if (uNf.w > 1.5) return amb + lamps(r, n); } return amb + uSunCol.rgb * max(ndl, 0.) * shadow(r, n, ndl) + vec3(.55,.6,.8) * uFogSun.a * (.5 + .5 * n.y) + lamps(r, n); }
vec3 fog(vec3 c, vec3 r){ for (int i = 0; i < 3; i++) { if (uNk[i].w <= 0.) continue; float l = distance(r.xz, uNk[i].xz), q = uNk[i].w - l; if (q <= 0. || q > 1600.) continue; float k = smoothstep(0., 25., q) * exp(-q / 330.) * clamp(uNk2[i].z * 1.8 / l, 0., 1.); c = mix(c, vec3(.42, .37, .31) * (uAmbSky.rgb + uSunCol.rgb * .45), k * .9); } float d = length(r); vec3 v = r / max(d, 1e-3); float cy = uCam.y, h = max(abs(r.y), 1.); float dens = uFog.a * exp(-max(min(cy, cy + r.y), 0.) / 900.); float f = 1. - exp(-d * dens); vec3 hz = mix(uFog.rgb, uFogSun.rgb, pow(max(dot(v, uSun.xyz), 0.), 6.) * .85); return mix(c, hz, f); }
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
export const meshVS = VS + RUIN + SURF_OUT + `
layout(location=0) in vec4 aPos; layout(location=1) in vec3 aN; layout(location=2) in float aAO; layout(location=3) in vec2 aU; layout(location=4) in vec3 aC; layout(location=5) in float aL; layout(location=6) in vec4 aP;
uniform vec4 uO; uniform vec4 uTile; // origin relative to the camera, 1/scale; light map offset, tile base height
#ifdef RIG
uniform vec4 uQ; uniform vec3 uCm; vec3 turn(vec3 v){ return v + 2. * cross(uQ.xyz, cross(uQ.xyz, v) + uQ.w * v); }
#endif
uniform float uUV; uniform float uWind;
void main(){ vec3 p = aPos.xyz * uO.w, nn = aN;
#ifdef RIG
  p = turn(p - uCm); nn = turn(nn);
#endif
  vR = p + uO.xyz; if (aP.w > .5 && aL > 50.) { vec3 k = aN * max(0., length(vR) * .0006 - aP.w * .004); p += k; vR += k; } // cables keep a minimum width on screen
  if (aP.z > .5 && aL > 50. && aL != ${L.p_signal}.) { float h = p.x * 1.7 + p.z * 1.3, g = sin(uZen.a * 1.9 + h) + .5 * sin(uZen.a * 4.7 + h * 2.3 + p.y * 2.); vec3 k = (aN * g * .06 + vec3(.02, 0., .015) * g) * (aP.z / 40.) * uWind; vR += k; } // cloth in the wind
  vT = vec3(p.x + uTile.x, p.z + uTile.y, aL < 50. ? aU.y * uUV * 3.2 : uTile.w); vN = nn; vU = aU * uUV; if (aL == ${L.p_signal}. && aP.z > .5) { float q = floor(aP.z + .5) - 1., g = mod(q, 2.), ped = mod(floor(q / 2.), 2.), sc = step(64., q), t = mod(uZen.a + mod(floor(q / 4.), 16.) * 5., 80.); float go; if (sc > .5) { if (ped > .5) go = t >= 50. && t < 78. ? (t < 70. ? 2. : 1.) : 0.; else { t -= g * 25.; go = t < 0. || t >= 25. ? 0. : t < 20. ? 2. : t < 23. ? 1. : 0.; } } else { t = mod(t + g * 40., 80.); go = ped > .5 ? (t < 25. ? 2. : t < 32. ? 1. : 0.) : (t < 34. ? 2. : t < 37. ? 1. : 0.); } if (ped < .5) vU.y += go > 1.5 ? 0. : go > .5 ? .25 : .5; else vU.x += go > 1.5 || go > .5 && fract(uZen.a * 2.) < .5 ? 0. : .25; } vC = aC; vC *= vC; vAO = aAO; vL = aL; vP = aP; vS = aPos.w; if (uRu.x > 0.) vR = ruin(vR, vR.y - (uRu.x > 1.5 ? uRu.y : grd(vT.xy) - uCam.y), aL > 50. && uRu.x < 1.5 && uTile.w > .5 && uTile.w < 50. ? 1. : 0.); gl_Position = place(vR); }
`;
// loose debris: one of ten shapes, placed and turned per instance
export const chipVS = VS + SURF_OUT + `
layout(location=0) in vec3 aV; layout(location=1) in vec3 aN; layout(location=2) in vec4 iP; layout(location=3) in vec4 iQ; layout(location=4) in vec4 iS; uniform vec3 uA; uniform vec4 uTile;
vec3 turn(vec3 v){ return v + 2. * cross(iQ.xyz, cross(iQ.xyz, v) + iQ.w * v); }
void main(){ vec3 p = aV * iS.xyz; vR = turn(p) + iP.xyz + uA; vN = normalize(turn(aN / iS.xyz)); vec3 a = abs(aN); vU = (a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? p.zy : p.xy) * .6 + fract(iP.xz * .37); int k = int(iS.w + .5); vC = vec3(float(k >> 18 & 31), float(k >> 13 & 31), float(k >> 8 & 31)) / 31.; vC *= vC; vL = float(k & 255); vP = vec4(255., 0., 0., 0.); vS = 0.; vAO = 1.; vT = vec3(0., 0., 99.); gl_Position = place(vR); }
`;
export const boxVS = VS + RUIN + SURF_OUT + `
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
  vC = f == 4 ? iR.rgb / 255. : iC.rgb / 255.; vC *= vC; vL = f == 4 ? ${L.r_slab}. : iB.w; vP = vec4(255., 110., 1., fl); vS = iC.w * 37.; vAO = 1.; if (uNk[0].w + uNk[1].w + uNk[2].w > 0.) vR = ruin(vR, r.y, 0.); gl_Position = place(vR);
}
`;
export const surfFS = LIT + RAZE + FADE + `
in vec3 vR; in vec3 vN; in vec2 vU; in vec3 vC; in float vAO; flat in float vL; flat in vec4 vP; flat in float vS; in vec3 vT;
uniform sampler2DArray uTex; uniform sampler2D uLight; uniform float uHasLight;
#ifdef SIGNS
uniform sampler2D uSign;
#endif
out vec4 o;
#ifdef CUT
uniform vec4 uHole[8]; uniform int uHN;
#endif
void main(){
#ifdef CUT
  if (vN.y > .9) for (int i = 0; i < uHN; i++) if (distance(vR.xz, uHole[i].xy) < uHole[i].z * 1.2) discard;
#endif
  fade(); float la = vL; vec2 t = vU, dx = dFdx(vU), dy = dFdy(vU); vec4 c; float glow = 0.; vec3 n = normalize(vN); bool fac = la < 50.;
#ifdef SIGNS
  if (la > 199.5) { c = texture(uSign, vU); glow = vP.y / 255.; c.a = 1.; vec3 b = c.rgb * c.rgb; vec3 q = b * light(vR, n) + b * (uAmbSky.a * glow * 2.2 + glow * .12); o = vec4(fog(q, vR), 1.); return; }
#endif
  float glass = 0., brk = 0.; vec3 em = vec3(0); vec4 sc = scar(vR);
  if (fac) {
    vec2 s = vec2(.5, -.5); bool gf = vP.x < 254.5 && vU.y < 1. && vU.y > -.4; if (gf) { la = vP.x; s = vec2(.5, -1.); } else if (la == ${L.zakkyo}.) { float z = hash(floor(vU) + vS * .31); if (z > .3) la = z > .62 ? ${L.office70}. : ${L.boutique}.; else t.x += floor(z * 37.); } c = textureGrad(uTex, vec3(t * s, la), dx * s, dy * s); vec3 b = c.rgb * c.rgb;
    float wall = smoothstep(.62, .95, c.a); glass = 1. - smoothstep(.12, .44, c.a); c.rgb = b * mix(vec3(1), vC, wall);
    vec2 id = floor(vec2(gf ? vU.x * .5 : vU.x, vU.y)); float h1 = hash(id + vS * .137), h2 = hash(id.yx + vS * .071 + 7.);
    float p = vP.y / 255. * uCam.w; float on = gf ? (vP.x == ${L.g_house}. || vP.x == ${L.g_garage}. || vP.x == ${L.g_shutter}. || vP.x == ${L.g_blank}. || vP.x == ${L.g_dock}. ? step(h1, p * .5) : step(h1, .25 + p * 1.6)) : step(h1, p);
    vec3 warm = mix(vec3(1., .74, .42), vec3(.86, .95, 1.), step(.62, h2)); vec3 base = gf ? b * 2.6 + .05 * warm : (b * 1.5 + .16) * warm * (.55 + .75 * h2);
    // distant windows blend towards their average so that far towers keep glowing evenly
    float ap = max(max(abs(dx.x), abs(dx.y)), max(abs(dy.x), abs(dy.y))); on = mix(on, p, smoothstep(.5, 1.6, ap)); { float lim = vP.z > 3.5 ? .94 : sc.b * 1.1; for (int i = 0; i < 3; i++) if (uNk[i].w > 0.) { float d = distance(vR.xz, uNk[i].xz); if (d < uNk[i].w) lim = max(lim, smoothstep(uNk2[i].x, uNk2[i].x * .4, d)); } if (lim > 0. && glass > .2 && hash(id * 1.7 + vS * .3) < lim) { vec2 f = fract(vU); vec2 e = min(f, 1. - f); float sh = step(min(e.x, e.y), .05 + .13 * hash(floor(f * 9.) + id * 3.1) * noise(f * 13. + id)); brk = 1.; c.rgb = mix(vec3(.012, .013, .015), vec3(.32, .37, .38), sh * .8); glass = sh * .5; on = 0.; } on *= 1. - uFx.w; }
    em = base * on * glass * uAmbSky.a; glass *= 1. - on * uAmbSky.a;
  } else {
    c = texture(uTex, vec3(vU, la));
#ifdef CUT
    if (c.a < .45) discard;
#endif
    vec3 b = c.rgb * c.rgb; c.rgb = b * vC; glow = vP.y == 0. ? 0. : vP.x < 254.5 ? vP.x / 254. : 0.; em = b * vC * glow * 3. * (.1 + uAmbSky.a);
  }
#ifndef SKYLINE
  float far = length(vR); if (far < 90.) { float nr = smoothstep(90., 30., far), wall = fac ? 1. - glass : 1., gy = max(n.y, 0.);
    if (fac) { float u = vU.x * 3.1 + vS * 5., st = smoothstep(.52, .86, noise(vec2(u * 2.6, vU.y * .5 + vS))) * smoothstep(.2, .9, noise(vec2(u * 9., vU.y * .3))), sp = exp(-max(vT.z, 0.) * 1.5) * (.35 + .65 * noise(vT.xy * 2.3)); c.rgb *= 1. - wall * nr * (.30 * st + .34 * sp); c.rgb = mix(c.rgb, c.rgb * vec3(1.02, .97, .88), wall * noise(vec2(u * .4, vU.y * .23 + vS)) * .8); }
    else if (glow == 0.) c.rgb *= 1. - nr * .16 * smoothstep(.45, .9, noise(vT.xy * 1.7 + vR.y * .0 + n.xz * 3.)) * (1. - gy * .5);
    float nn = smoothstep(26., 4., far); if (nn > 0. && glow == 0.) { vec2 g = abs(n.y) > .7 ? vR.xz + uCam.xz : vec2((vR.x + uCam.x) * n.z - (vR.z + uCam.z) * n.x, vR.y + uCam.y); c.rgb *= 1. + (noise(g * 34.) - .5) * .13 * nn * wall + (noise(g * 7.) - .5) * .10 * nn * wall; n = relief(n, vR, sqrt(dot(c.rgb, vec3(.33))), .022 * nn * wall * (fac ? 1. : .5)); }
    c.rgb *= 1. - .3 * uAmbGnd.a * (.35 + .65 * gy);
    if (vAO < .6) c.rgb *= mix(.07, 1., smoothstep(0., .6, vAO)); if (sc.r + sc.g > 0.) { float w = noise(vR.xz * 1.3 + uCam.xz * 1.3 + vR.y); c.rgb *= 1. - .9 * smoothstep(.15, .8, sc.r + (w - .5) * .3) * smoothstep(9., 0., vT.z > 90. ? 0. : vT.z); c.rgb = mix(c.rgb, vec3(.30, .285, .26), sc.g * (.22 + .55 * gy) * (.6 + .4 * w)); }
    if (fac && (glass > .05 || brk > .5) && vP.x > 0. && (brk > .5 || !(vP.x < 254.5 && vU.y < 1.)) && far < 80.) { // a room behind the window: walls, floor and ceiling in true perspective
      vec3 a = dFdx(vR), b = dFdy(vR); float e = dx.x * dy.y - dx.y * dy.x; if (abs(e) > 1e-10) { vec3 U = (a * dy.y - b * dx.y) / e, V = (b * dx.x - a * dy.x) / e, w = normalize(vR), f = vec3(dot(w, U) / dot(U, U), dot(w, V) / dot(V, V), max(-dot(w, normalize(vN)), .02) / (2.6 + 2.8 * hash(floor(vU) * 1.7 + vS))), p = vec3(fract(vU), 0.), k = (step(vec3(0.), f) - p) / (f + step(abs(f), vec3(1e-5)) * 1e-4); float m = min(k.x, min(k.y, k.z)); vec3 q = p + f * m; vec2 id = floor(vU); float h1 = hash(id + vS * .137), h2 = hash(id.yx + vS * .071 + 7.), h3 = hash(id * 1.31 + vS * .37); vec3 wc = mix(vec3(.62, .58, .50), vec3(.52, .56, .60), h2), rm;
        if (m == k.y) rm = f.y > 0. ? vec3(.72) + 1.6 * step(.42, abs(fract(q.x * 2.) - .5) + .1) * step(.3, fract(q.z * 2.2)) * step(fract(q.z * 2.2), .7) : mix(vec3(.30, .22, .15), vec3(.24, .25, .27), step(.5, h3)); else if (m == k.z) { vec2 g = q.xy * vec2(4., 5.); float s = step(hash(floor(g) + h3 * 90.), .55) * step(q.y, .62) * step(.08, fract(g.x)) * step(.08, fract(g.y)); rm = mix(wc, mix(vec3(.36, .26, .18), vec3(.5, .5, .55), hash(floor(g) + 3.)), s); } else rm = wc * .82; rm *= rm * (1. - .55 * q.z);
        float p0 = vP.y / 255. * uCam.w, on = step(h1, p0) * uAmbSky.a, open = step(.38, h3) * smoothstep(80., 55., far) * smoothstep(.05, .4, glass); vec3 warm = mix(vec3(1., .74, .42), vec3(.86, .95, 1.), step(.62, h2)); if (brk > .5) { open = (1. - smoothstep(0., .3, glass)) * smoothstep(80., 55., far); on = 0.; rm *= 1.25; } c.rgb = mix(c.rgb, rm * .5 * (1. - on), open * .85); em = mix(em, rm * warm * on * 2.1 * (.5 + .8 * h2) + em * .12, open * .85); } } }
#endif
  if (uNk2[0].z + uNk2[1].z + uNk2[2].z > 0.) { float w = noise((vR.xz + uCam.xz) * .8 + vR.y * .7), fc = 0.; for (int i = 0; i < 3; i++) if (uNk2[i].y > 0.) { vec3 D = uNk[i].xyz + vec3(0., uNk2[i].w, 0.) - vR; fc = max(fc, smoothstep(uNk2[i].y, uNk2[i].y * .3, length(D)) * (.25 + .75 * smoothstep(-.05, .3, dot(n, normalize(D))))); } c.rgb *= 1. - fc * (.5 + .45 * w); em *= 1. - fc;
    vec4 z = razed(vR.xz); float k = z.x * z.y; if (k > 0.) { vec3 a = abs(n); vec2 g = a.y > .6 ? vR.xz + uCam.xz : vec2(a.x > a.z ? vR.z + uCam.z : vR.x + uCam.x, vR.y + uCam.y); vec3 b = texture(uTex, vec3(g * .25, ${L.s_rubble}.)).rgb; c.rgb = mix(c.rgb, b * b * vec3(.85, .8, .73) * (1. - .6 * fc * w), smoothstep(.15, .8, k) * .88); glass *= 1. - k; em *= 1. - k; glow *= 1. - k; } }
  vec3 lt = light(vR, n) * mix(.55, 1., vAO); lt *= mix(.74, 1., clamp(vT.z * .18 + .1, 0., 1.)); if (uHasLight < -.5) lt = vec3(.92, .88, .80) * (.58 + .24 * n.y + .14 * abs(n.x)); /* lamplit interior */ vec3 col = c.rgb * lt;
  if (glass > .01) { vec3 v = normalize(vR), rf = reflect(v, n); float fr = .16 + .6 * pow(1. - max(dot(-v, n), 0.), 4.); vec3 sk = skyAt(rf); { float az = atan(rf.x, rf.z) * 11. + vS * .9, b1 = floor(az), H = .05 + .42 * hash(vec2(b1, floor(vS))) * step(.25, hash(vec2(b1, 3.))); if (rf.y < H) { vec3 bc = mix(uFog.rgb, uAmbSky.rgb, .5) * (.22 + .4 * hash(vec2(b1, 9.))) * (rf.y < .0 ? .55 : 1.); vec2 wq = vec2(fract(az) * 5., rf.y * 46.); float wl = step(.25, fract(wq.x)) * step(.35, fract(wq.y)); bc *= 1. - .35 * wl; bc += wl * step(.6, hash(floor(wq) + b1)) * uAmbSky.a * vec3(.8, .62, .38) * .7; sk = mix(sk, bc, .82); } } col = mix(col, sk + uSunCol.rgb * pow(max(dot(rf, uSun.xyz), 0.), 220.) * 4. * uSunCol.a, glass * fr); }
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
export const groundFS = LIT + RAZE + FADE + `
in vec3 vR; in vec3 vN; in vec2 vL; uniform sampler2D uLight; out vec4 o; uniform vec4 uHole[8]; uniform int uHN; // craters are cut out here and drawn as their own mesh
#ifdef NEAR
uniform sampler2DArray uTex; uniform sampler2D uMask; uniform sampler2DArray uCells; uniform int uCell[64];
vec3 tx(float l, float s, vec2 dx, vec2 dy){ vec3 a = textureGrad(uTex, vec3(vL * s, l), dx * s, dy * s).rgb; return a * a; }
#else
uniform sampler2D uCol;
#endif
void main(){
  for (int i = 0; i < uHN; i++) if (distance(vR.xz, uHole[i].xy) < uHole[i].z) discard;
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
#ifdef NEAR
  { float far = length(vR), nr = smoothstep(34., 4., far), oil = smoothstep(.62, .9, noise(vL * .55 + 40.)) * road; c *= 1. - .16 * oil; c *= 1. - .22 * smoothstep(.45, .8, m.r) * (1. - smoothstep(.8, 1., m.r)) * smoothstep(60., 25., far) * (.5 + .7 * n1); // gutters gather dirt
    if (nr > 0.) { c *= 1. + (noise(vL * 46.) - .5) * .26 * nr * mix(.55, 1., road) + (hash(floor(vL * 90.)) - .5) * .12 * smoothstep(9., 2., far); n = relief(n, vR, sqrt(dot(c, vec3(.33))), .016 * nr); } }
#endif
  { vec4 sc = scar(vR); if (uNk2[0].y + uNk2[1].y + uNk2[2].y > 0.) { sc.r = max(sc.r, charred(vR.xz) * .75); vec4 z = razed(vR.xz); float rz = z.x * z.y; sc.g = max(sc.g, rz * .5);
#ifdef NEAR
    if (rz > .05) { vec2 g = vR.xz + uCam.xz; float rb = smoothstep(.42, .62, noise(g * .11) * .5 + noise(g * .53) * .28 + rz * .32 - road * .12); c = mix(c, tx(${L.s_rubble}., .22, dx, dy) * vec3(.8, .74, .66) * (.6 + .5 * n1), rb * .93); }
#endif
  } if (sc.r + sc.g > 0.) { vec2 g = vR.xz + uCam.xz; float w = noise(g * 1.1) * .6 + noise(g * 4.7) * .4; c *= 1. - .92 * smoothstep(.12, .85, sc.r + (w - .5) * .35 * step(.01, sc.r)); c = mix(c, vec3(.33, .315, .285) * (.8 + .3 * w), clamp(sc.g * 1.1 + (w - .5) * .5 * sc.g, 0., .85)); } }
  c *= mix(1., .62, wet * (.4 + .6 * road)); vec3 col = c * light(vR, n) + c * lm * uMisc.z * 3.;
  if (wet > .02) { vec3 v = normalize(vR), r = reflect(v, n); float pud = smoothstep(.5, .75, noise(vL * .35) + wet * .25) * wet; float f = (.05 + .8 * pow(1. - max(dot(-v, n), 0.), 4.)) * mix(wet * .45, 1., pud); col = mix(col, skyAt(r), f * .8) + lm * uMisc.z * f * 1.6; }
  o = vec4(fog(col, vR), 1.);
}
`;
export const waterVS = VS + `
layout(location=0) in vec3 aP; uniform vec4 uO; out vec3 vR; out vec2 vL; void main(){ vL = aP.xz; vR = aP + uO.xyz; gl_Position = place(vR); }
`;
export const waterFS = LIT + FADE + `
in vec3 vR; in vec2 vL; uniform sampler2D uLight, uMask; out vec4 o; // only inside the surveyed outline: a pond on a hill must not flood the valley
void main(){ fade(); vec4 mk = texture(uMask, vec2(vL.x, vL.y + 1000.) * .001); if (min(mk.r, mk.b) < .22) discard; float t = uZen.a, d = length(vR); vec2 p = vL; float e = .35, s = exp(-d * .004); float a = noise(p * .7 + vec2(t * .5, t * .2)) + .6 * noise(p * 1.9 - vec2(t * .7, -t * .4)) + 1.3 * noise(p * .11 + t * .06);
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
export const treeVS = VS + RAZE + `
layout(location=0) in vec4 aV; layout(location=1) in vec3 iP; layout(location=2) in vec2 iH; uniform vec4 uO; uniform vec4 uTile; uniform vec3 uRange; out vec3 vR; out vec2 vU; out vec3 vC; flat out float vL; out vec3 vN; out float vT; flat out vec3 vK;
void main(){ float h = iH.x * .1, s = iH.y, a = s * 2.399; bool st = s > 127.5; vec3 b = vec3(iP.x / 60., iP.z / 32., iP.y / 60. - 1000.) + uO.xyz; int k = int(aV.w); vec3 p; float w = h * (st ? .3 : .34) * (.85 + .3 * fract(s * .37)); float ca = cos(a), sa = sin(a);
  vL = fract(s * .619) > .5 ? ${L.p_leaf}. : ${L.p_leaf2}.; vU = aV.xy * .5 + .5; vU.y = 1. - vU.y; vec2 sway = vec2(sin(uZen.a * 1.1 + s * 1.7 + b.x * .1), cos(uZen.a * .9 + s)) * .012 * h;
  if (k == 0) p = vec3(aV.x * w * ca, h * .64 + aV.y * h * .36, aV.x * w * sa); else if (k == 1) p = vec3(-aV.x * w * sa, h * .64 + aV.y * h * .36, aV.x * w * ca); else if (k == 2) p = vec3(aV.x * w * .95, h * .7, aV.y * w * .95); else { vec2 v = normalize(vec2(-b.z, b.x) + 1e-4); p = vec3(v.x, 0, v.y) * aV.x * h * .022; p.y = (aV.y * .5 + .5) * h * .55; vL = ${L.p_bark}.; vU *= vec2(1., 2.); }
  if (k < 3) p.xz += sway * (p.y / h); float burnt = 0.; for (int i = 0; i < 3; i++) { if (uNk[i].w <= 0.) continue; vec2 e = b.xz - uNk[i].xz; float l = length(e), q = uNk[i].w - l; if (q <= 0.) continue; e /= max(l, 1.); float n = fract(s * .371), sv = clamp(1.7 - l / uNk2[i].z + (n - .5) * .7, 0., 1.), A = 1.5 * sv * smoothstep(0., 500., q) + .6 * exp(-q / 260.) * clamp(uNk2[i].z * 3. / l, 0., 1.) * (1. - sv); burnt = max(burnt, smoothstep(uNk2[i].y, uNk2[i].y * .5, l)); if (k < 3) { p.xz *= 1. - .85 * sv; p.y = mix(p.y, h * .5, sv * .7); } p = vec3(p.x + e.x * p.y * sin(A), p.y * cos(A) + .15, p.z + e.y * p.y * sin(A)); } vR = b + p; vT = p.y / h; float g = fract(s * .283); vC = k == 3 ? vec3(.8,.72,.62) : mix(vec3(.78, .9, .55), vec3(.6, .72, .5), g) * (.55 + .55 * vT); vC *= mix(vec3(1.), vec3(.13, .11, .09), burnt); vN = k == 2 ? vec3(0,1,0) : normalize(vec3(p.x, h * .25, p.z)); vK = k == 0 ? vec3(-sa, 0, ca) : k == 1 ? vec3(ca, 0, sa) : k == 2 ? vec3(0, 1, 0) : vec3(0); gl_Position = place(vR); }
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
  if (k == 3) { float b = fract(uZen.a * .42 + aK.y * .0039); s = 2.4; c *= smoothstep(0., .12, b) * smoothstep(.62, .4, b) * 2.; } gl_PointSize = clamp(uG.x * s * .55 / d, 1.6, 26. * s) ; vA = min(1., uG.x * s * .55 / d / 1.6) * uG.y * (1. - uFx.w) * exp(-d * uFog.a * .8) * smoothstep(uG.z, uG.z * .8, d); vC = c; if (d < 6.) vA *= d / 6.; }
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
// ambient occlusion from depth at half size: corners, kerbs, the foot of walls, under vehicles
export const aoFS = BAYER + `
in vec2 vU; out vec4 o; uniform highp sampler2D uD; uniform vec4 uZ; uniform vec2 uT2; // z = x / (d * y + w); tan of the half angles
float lin(vec2 u){ return uZ.x / max(textureLod(uD, u, 0.).r * uZ.y + uZ.w, 1e-7); }
vec3 at(vec2 u){ vec2 r = vec2(textureSize(uD, 0)); u = (floor(u * r + .01) + .5) / r; float z = lin(u); return vec3((u * 2. - 1.) * uT2 * z, -z); }
void main(){ vec3 p = at(vU); if (-p.z > 90.) { o = vec4(1.); return; } vec3 n = normalize(cross(dFdx(p), dFdy(p))); float R = .32 + -p.z * .02, px = clamp(R / (-p.z * uT2.y) * .5, .004, .10), a = bayer(gl_FragCoord.xy) * 6.283, s = 0.; for (int i = 0; i < 9; i++) { float t = (float(i) + .5) / 9., g = a + float(i) * 2.4; vec3 q = at(vU + vec2(cos(g) * uT2.y / uT2.x, sin(g)) * px * t) - p; float l = dot(q, q); s += max(dot(n, q) / sqrt(l + 1e-5) - .2, 0.) * smoothstep(R * R * 4., 0., l); } o = vec4(vec3(mix(1., clamp(1. - s / 9. * 2.6, .25, 1.), smoothstep(90., 45., -p.z))), 1.); }`;
export const finalFS = BAYER + `
in vec2 vU; out vec4 o; uniform sampler2D uT, uB, uAO, uNoi; uniform vec4 uF; uniform vec4 uX; uniform vec4 uGl; uniform vec4 uBend[6]; uniform int uBN; uniform vec2 uRes; // exposure, bloom, dither, saturation | ao, smoothing, glare, heat shimmer
float lum(vec3 c){ c = c / (1. + c); return dot(c, vec3(.3, .59, .11)); }
void main(){ vec2 e = 1. / uRes, q = vU; if (uX.w > 0.) q += vec2(sin(q.y * 190. + uX.z * 0. + q.x * 40.), cos(q.x * 170.)) * uX.w * .0016; for (int i = 0; i < uBN; i++) { vec4 b = uBend[i]; vec2 d = (vU - b.xy) * vec2(uRes.x / uRes.y, 1.); float l = length(d) + 1e-5; if (b.w < 0.) { float wd = .014 + min(b.z, .8) * .045, t = (l - b.z) / wd; if (abs(t) < 1.) q -= d / l * (1. - t * t) * t * wd * max(-.8, b.w * .3); } else if (l < b.z) { float k = (1. - l / b.z) * b.w * .004; q += vec2(sin(vU.y * 260. - uX.z * 21. + sin(vU.x * 90.) * 2.), cos(vU.x * 210. + uX.z * 17.)) * k; } } vec3 c = texture(uT, q).rgb;
  if (uX.y > .5) { vec3 a = texture(uT, q + e * vec2(-1., -1.)).rgb, b = texture(uT, q + e * vec2(1., -1.)).rgb, f = texture(uT, q + e * vec2(-1., 1.)).rgb, g = texture(uT, q + e).rgb; float l = lum(c), la = lum(a), lb = lum(b), lf = lum(f), lg = lum(g), mn = min(l, min(min(la, lb), min(lf, lg))), mx = max(l, max(max(la, lb), max(lf, lg))); if (mx - mn > max(.03, mx * .12)) { vec2 d = vec2(-((la + lb) - (lf + lg)), (la + lf) - (lb + lg)); float r = max((la + lb + lf + lg) * .03125, .0078); d = clamp(d / (min(abs(d.x), abs(d.y)) + r), -6., 6.) * e; vec3 A = .5 * (texture(uT, q + d * -.1667).rgb + texture(uT, q + d * .1667).rgb), B = A * .5 + .25 * (texture(uT, q - d * .5).rgb + texture(uT, q + d * .5).rgb); float lB = lum(B); c = lB < mn || lB > mx ? A : B; } }
  if (uX.x > .5) { vec2 k = e * 1.5; float ao = (texture(uAO, q + k).r + texture(uAO, q - k).r + texture(uAO, q + vec2(k.x, -k.y)).r + texture(uAO, q + vec2(-k.x, k.y)).r) * .25; if (uGl.w > 0.) ao = mix(ao, 1., texture(uNoi, q).a); c *= mix(ao, 1., smoothstep(.7, 1.6, max(c.r, c.g))); }
  c += texture(uB, q).rgb * (uF.y + uGl.x * 3.); c *= uF.x;  c = c * (1. + c * .12) / (1. + c * .62); c = pow(max(c, 0.), vec3(.4545)); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, uF.w); c = mix(c, smoothstep(0., 1., c), .22); c = mix(c, vec3(1., .985, .95), clamp(uGl.y, 0., 1.)); c = mix(c, vec3(dot(c, vec3(.3, .6, .1))) * vec3(.62, .55, .55), uGl.z);
  vec2 v = vU - .5; c *= 1. - dot(v, v) * .22; if (uF.z > 0.) { float d = bayer(vU * uRes) - .5; c = mix(c, floor(c * 31. + .5 + d) / 31., uF.z); } o = vec4(c, 1.); }
`;
// ---------- rain ----------
export const rainVS = VS + `
layout(location=0) in vec4 aP; uniform vec4 uR; out float vA; void main(){ vec3 b = vec3(24., 16., 24.), v = vec3(1.4, -13., .6); vec3 p = aP.xyz * b; p += v * uZen.a * (.8 + .4 * fract(aP.x * 91.)); p = mod(p - uCam.xyz + b * .5, b) - b * .5; p += normalize(v) * aP.w * -.62; vA = uR.x * (1. - aP.w * .7) * smoothstep(12., 4., length(p)); gl_Position = uVP * vec4(p, 1.); }
`;
export const rainFS = `in float vA; out vec4 o; uniform vec4 uTint; void main(){ o = vec4(uTint.rgb * vA, vA * .0); }`;
// ---------- vehicles: lamps, turning wheels, crushed bodywork, reflecting paint and glass ----------
export const vehVS = VS + `
layout(location=0) in vec4 aPos; layout(location=1) in vec3 aN; layout(location=3) in vec2 aU; layout(location=4) in vec3 aC; layout(location=6) in vec4 aP;
layout(location=8) in vec4 iP; layout(location=9) in vec4 iQ; layout(location=10) in vec4 iR; layout(location=11) in vec4 iD;
uniform float uQ; uniform vec4 uHub[8]; uniform vec4 uDim; out vec3 vR; out vec3 vN; out vec3 vC; out vec3 vL; out vec2 vU; flat out vec4 vM;
vec2 rt(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
void main(){ vec3 p = aPos.xyz * uQ, n = aN; int w = int(aP.w + .5), F = int(iR.w + .5), l = int(aP.y + .5); float T = uZen.a, id = iQ.r * 31. + iQ.g * 17.; bool gone = false;
  if (w > 0) { vec4 h = uHub[w - 1]; p -= h.xyz; p.xy = rt(p.xy, -iR.y); n.xy = rt(n.xy, -iR.y); if (h.w > .5) { p.xz = rt(p.xz, iR.z); n.xz = rt(n.xz, iR.z); } p += h.xyz; int b = w <= 4 ? w : 4; if ((F & (128 << b)) != 0) gone = true; }
  vL = p; float dm = iD.x + iD.y + abs(iD.z) + iD.w;
  if (dm > .001 && w == 0 && aP.x != 250.) { float a = sin(p.y * 9. + p.z * 7. + id) * .5 + sin(p.z * 13. - p.y * 5. + p.x * 6.) * .5, e = smoothstep(uDim.x * .1, uDim.x, p.x), r = smoothstep(uDim.y * .1, uDim.y, -p.x), up = smoothstep(.75, uDim.w, p.y);
    p.x -= e * iD.x * uDim.x * (.42 + .1 * a); p.y += e * iD.x * .16 * a * step(.5, p.y); p.x += r * iD.y * uDim.y * (.42 + .1 * a); float s = smoothstep(.15, 1., p.z * sign(iD.z) / uDim.z) * (1. - pow(abs(p.x) / (uDim.x + .5), 3.) * .6); p.z -= sign(iD.z) * s * abs(iD.z) * uDim.z * (.6 + .16 * a);
    p.y = mix(p.y, .72 + (p.y - .72) * .22 + a * .05, up * iD.w); p += vec3(sin(p.y * 17. + p.x * 11.), sin(p.x * 14. + p.z * 9.), sin(p.x * 12. - p.y * 15.)) * .028 * min(1., dm); n = normalize(n + vec3(sin(p.y * 17. + p.z * 13.), sin(p.x * 11. + id), sin(p.x * 15. - p.y * 9.)) * .6 * min(1., dm)); }
  float g = 0.; bool blink = fract(T * 1.45 + id * .13) < .52, lit = (F & 1) != 0 && (F & 128) == 0;
  if (l == 1) g = lit ? 1. : .03; else if (l == 2) g = (lit ? .34 : .0) + ((F & 2) != 0 ? 1. : 0.); else if (l == 3) g = (F & 2) != 0 ? 1.2 : 0.; else if (l == 4) g = (F & 4) != 0 && blink ? 1.3 : 0.; else if (l == 5) g = (F & 8) != 0 && blink ? 1.3 : 0.; else if (l == 6) g = (F & 8192) != 0 ? 1. : 0.; else if (l == 7) g = lit ? .7 : .12; else if (l == 9) g = (F & 128) == 0 ? .75 : 0.; else if (l == 8) g = (F & 16) != 0 ? step(.5, fract(T * 2.6 + id)) * 2. + .15 : .05; else if (l == 10) g = (F & 16) != 0 ? step(fract(T * 2.6 + id), .5) * 2. + .15 : .05;
  if ((F & 192) != 0) g = l == 0 ? 0. : (F & 128) != 0 && l != 4 && l != 5 ? 0. : g; 
#ifdef DEPTH
  if (aP.x == 250.) gone = true;
#endif
  if ((F & 32) != 0 && aP.x == 253. && l == 0) { p.y -= .0; g = -1.; }
  p.yz = rt(p.yz, iR.x); n.yz = rt(n.yz, iR.x); p.xy = rt(p.xy, iQ.w); n.xy = rt(n.xy, iQ.w); p.xz = rt(p.xz, iP.w); n.xz = rt(n.xz, iP.w); vR = p + iP.xyz; vN = n; vC = aP.z > .5 ? iQ.rgb : aC; vC *= vC; vU = aU; vM = vec4(aP.x, g, (F & 64) != 0 ? 1. : 0., min(1., dm)); gl_Position = gone ? vec4(2., 2., 2., 1.) : place(vR); }
`;
export const vehFS = LIT + `
in vec3 vR; in vec3 vN; in vec3 vC; in vec3 vL; in vec2 vU; flat in vec4 vM; out vec4 o;
void main(){ float m = vM.x; if (m == 250.) { vec2 q = abs(vU - .5) * 2.; float a = (1. - smoothstep(.45, 1., q.x)) * (1. - smoothstep(.25, 1., q.y)); if (a * .8 <= bayer(gl_FragCoord.xy)) discard; o = vec4(fog(uAmbSky.rgb * .012, vR), 1.); return; }
  vec3 n = normalize(vN), v = normalize(vR), c = vC; if (dot(n, v) > 0.) n = -n; float nd = max(dot(-v, n), 0.), wet = uAmbGnd.a, gl = 0., dirt = noise(vL.xz * 3. + vL.y * 5.) * smoothstep(.75, .15, vL.y) * .5;
  if (vM.z > .5) { float s = noise(vL.xz * 4. + vL.y * 7.); c = mix(vec3(.012, .011, .010), vec3(.09, .05, .03), s * s * step(.62, s)); m = 255.; } else { c = mix(c, vec3(.17, .15, .12), dirt * (m == 254. ? .55 : .35)); if (vM.w > .02 && m == 254.) { float s = noise(vL.xy * 14. + vL.z * 9.); c = mix(c, vec3(.14, .14, .145), smoothstep(.62, .72, s) * vM.w * .8); } }
  if (m == 254.) gl = .055 + .55 * pow(1. - nd, 4.); else if (m == 253.) gl = .16 + .7 * pow(1. - nd, 4.); else if (m == 252.) gl = .42;
  float br = 0.; if (vM.y < -.5) { float s = noise(vL.xy * 26. + vL.z * 21.), q = noise(vL.xy * 7. + vL.z * 6.); br = 1.; c = mix(vec3(.02), vec3(.55, .62, .64), step(.6, q) * step(.45, s) * .7); gl *= step(.55, q); }
  vec3 lt = light(vR, n) * mix(.5, 1., clamp(vL.y * 1.4 + .15 + max(n.y, 0.), 0., 1.)), col = c * (lt + vec3(1., .8, .56) * uMisc.z * .17 * (.6 + .4 * n.y));
  if (gl > .01) { vec3 r = reflect(v, n), s = skyAt(r); float h = smoothstep(-.04, .42, r.y); s = mix(uAmbGnd.rgb * .5 + uAmbSky.rgb * .12, s * (.45 + .55 * h), smoothstep(-.12, .1, r.y)); s += vec3(1., .82, .6) * uMisc.z * .5 * smoothstep(.82, .97, sin(r.x * 9. + vL.x) * .5 + .5) * smoothstep(.0, .3, r.y); col = mix(col, s, gl) + uSunCol.rgb * pow(max(dot(r, uSun.xyz), 0.), m == 253. ? 420. : 160.) * (m == 253. ? 5. : 2.2) * shadow(vR, n, 1.) * uSunCol.a; }
  if (vM.y > 0.) col += (vC * 1.6 + .15 * step(.5, vC.g)) * vM.y * (.55 + 2.2 * uAmbSky.a); o = vec4(fog(col, vR), 1.); }
`;
// ---------- people: skinned by joint angles ----------
export const bodyVS = VS + `
layout(location=0) in vec4 aPos; layout(location=1) in vec3 aN; layout(location=4) in vec3 aC; layout(location=6) in vec4 aP;
layout(location=8) in vec4 iP; layout(location=9) in vec4 iC; layout(location=10) in vec4 iA; layout(location=11) in vec4 iB; layout(location=12) in vec4 iE; layout(location=13) in vec4 iF; layout(location=14) in vec4 iG;
uniform float uQ; out vec3 vR; out vec3 vN; out vec3 vC; out float vG; out float vY; flat out float vB; // legs: hips, knees; arms: shoulders, elbows; lean, head yaw and pitch, drop; arms out, twist, size; whole body pitch, roll, hidden parts, accent
vec2 rt(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
vec3 unp(float f){ return vec3(floor(f / 65536.), mod(floor(f / 256.), 256.), mod(f, 256.)) / 255.; }
void trunk(inout vec3 p, inout vec3 n){ p.y -= .95; p.xy = rt(p.xy, -iE.x); n.xy = rt(n.xy, -iE.x); p.y += .95; p.xz = rt(p.xz, iF.z); n.xz = rt(n.xz, iF.z); }
void bone(int k, inout vec3 p, inout vec3 n){
  if (k >= 7 && k <= 12) { bool r = k > 9; int j = (k - 7) % 3; float hp = r ? iA.y : iA.x, kn = r ? iA.w : iA.z; if (j == 2) { float a = clamp(kn - hp, -.5, .9) * .72; p.y -= .08; p.xy = rt(p.xy, a); n.xy = rt(n.xy, a); p.y += .08; } if (j > 0) { p.y -= .49; p.xy = rt(p.xy, -kn); n.xy = rt(n.xy, -kn); p.y += .49; } p.y -= .9; p.xy = rt(p.xy, hp); n.xy = rt(n.xy, hp); p.y += .9; return; }
  if (k == 15) { float s = clamp(p.z * 5., -1., 1.), h = mix(iA.x, iA.y, s * .5 + .5) * .8, f = max(iA.x, iA.y); if (p.x > -.02) h = max(h, f * mix(.7, 1.03, smoothstep(.7, 1.2, f))); else h = min(h, min(iA.x, iA.y) * .8); if (f > 1.) p.x = abs(p.x) < .05 ? p.x : p.x + sign(p.x) * .02; p.y -= .92; p.xy = rt(p.xy, h); n.xy = rt(n.xy, h); p.y += .92; return; }
  if (k == 0) return; if (k == 2) { p.y -= 1.47; p.xy = rt(p.xy, -iE.z); n.xy = rt(n.xy, -iE.z); p.xz = rt(p.xz, iE.y); n.xz = rt(n.xz, iE.y); p.y += 1.47; }
  else if (k > 2) { bool r = k == 5 || k == 6 || k == 13; float sh = r ? iB.y : iB.x, el = r ? iB.w : iB.z, ab = r ? iF.y : iF.x, sd = r ? 1. : -1.; vec3 c = vec3(0., 1.4, sd * .19); if (k != 3 && k != 5) { vec3 e = vec3(0., 1.135, sd * .2); p -= e; p.xy = rt(p.xy, el); n.xy = rt(n.xy, el); float in_ = -sd * min(.75, el * .32); p.xz = rt(p.xz, in_); n.xz = rt(n.xz, in_); p += e; } p -= c; p.xy = rt(p.xy, sh); n.xy = rt(n.xy, sh); p.yz = rt(p.yz, -sd * ab); n.yz = rt(n.yz, -sd * ab); p += c; }
  trunk(p, n); }
int up(int k){ return k == 1 || k == 15 ? 0 : k == 2 || k == 3 || k == 5 ? 1 : k == 4 ? 3 : k == 6 ? 5 : k == 7 || k == 10 ? 0 : k == 13 ? 6 : k == 14 ? 4 : k - 1; }
void main(){ int k = int(aP.w + .5), s = int(aP.y + .5), H = int(iG.z + .5); float w = aP.x / 255.; vec3 q = aPos.xyz * uQ, p = q, n = aN; if (k == 14 || k == 13 && s == 5) { vec3 g = vec3(.012, .83, k == 13 ? .2 : -.2), h = g, m = n; bone(k == 13 ? 6 : 4, h, m); p = h + p - g; } else bone(k, p, n); if (w < .99) { vec3 a = q, b = aN; bone(up(k), a, b); p = mix(a, p, w); n = normalize(mix(b, n, w)); }
  int g = k == 2 ? 1 : k == 3 || k == 4 || k == 14 ? 2 : k == 5 || k == 6 || k == 13 ? 4 : k >= 7 && k <= 9 ? 8 : k >= 10 && k <= 12 ? 16 : 32; bool gone = (H & g) != 0; if (k == 13 && aPos.y * uQ > .735 && q.x < .06 && q.x > .015 && q.z > .16 && s == 0 && (H & 128) == 0) gone = true;
  vY = q.y; p.y += iE.w; p.y -= .9; p.yz = rt(p.yz, iG.y); n.yz = rt(n.yz, iG.y); p.xy = rt(p.xy, iG.x); n.xy = rt(n.xy, iG.x); p.y += .9; p *= iF.w; p.xz = rt(p.xz, iP.w); n.xz = rt(n.xz, iP.w); vR = p + iP.xyz; vN = n; vec3 c = s == 1 ? unp(iC.x) : s == 2 ? unp(iC.y) : s == 3 ? unp(iC.z) : s == 4 ? unp(iC.w) : s == 5 ? unp(iG.w) : vec3(1.); vC = c * aC; vC *= vC; vG = aP.z / 60.; vB = (H & 64) != 0 ? 1. : 0.; gl_Position = gone ? vec4(2., 2., 2., 1.) : place(vR); }
`;
export const bodyFS = LIT + `
in vec3 vR; in vec3 vN; in vec3 vC; in float vG; in float vY; flat in float vB; out vec4 o;
void main(){ vec3 n = normalize(vN), v = normalize(vR), c = mix(vC, vec3(.02, .017, .015) * (1. + noise(vR.xz * 30.)), vB * .9); float rim = pow(1. - max(dot(-v, n), 0.), 3.); vec3 lt = light(vR, n) * mix(.55, 1., clamp(vY * .7 + .15, 0., 1.)); vec3 col = c * (lt + vec3(1., .8, .56) * uMisc.z * .2 * (.65 + .35 * n.y)) + c * uAmbSky.rgb * rim * .5; col += vC * vG * (.5 + 1.6 * uAmbSky.a); o = vec4(fog(col, vR), 1.); }
`;
