// All GLSL for the deferred pipeline.
const H = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler3D; precision highp sampler2DArrayShadow;
`;
const COMMON = `
layout(std140) uniform Frame { mat4 VP, VPj, iVPj, pVP, V, iV; vec4 cam, scr, tm, fogA, fogB, fogP, ambLo, ambHi, misc, foc; };
float pit(float y){ return exp(-max(ambLo.w - y, 0.) * ambHi.w); } // how much of the day gets down a shaft: ambLo.w its edge, ambHi.w how fast it dies
// cam.xyz pos, w=tan(fovy/2) | scr w,h,1/w,1/h | tm: time, frame, dt, rain | fogP: start, density, heightFalloff, heightBase
// misc: near, far, wetGlobal, exposure | foc: focus distance, dof strength, planeZ, aspect
const float PI = 3.14159265;
float ign(vec2 p){ p += 5.588238 * mod(tm.y, 64.); return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
uint pcg(uvec3 v){ v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; return v.x + v.y * v.z; } // spatially white: no lattice to see in the dark
float hash(vec2 p, float k){ return float(pcg(uvec3(uvec2(p), uint(mod(tm.y, 1024.)) * 3u + uint(k)) ) >> 8u) / 16777216.; }
vec2 vogel(int i, float n, float a){ float r = sqrt((float(i) + .5) / n), t = float(i) * 2.399963 + a; return r * vec2(cos(t), sin(t)); }
vec2 octE(vec3 n){ n /= abs(n.x) + abs(n.y) + abs(n.z); vec2 s = vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return n.z >= 0. ? n.xy : (1. - abs(n.yx)) * s; }
vec3 octD(vec2 e){ vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); float t = max(-n.z, 0.); n.x += n.x >= 0. ? -t : t; n.y += n.y >= 0. ? -t : t; return normalize(n); }
vec3 wpos(vec2 uv, float d){ vec4 p = iVPj * vec4(vec3(uv, d) * 2. - 1., 1.); return p.xyz / p.w; }
float linZ(float d){ float n = misc.x, f = misc.y; return 2. * n * f / (f + n - (d * 2. - 1.) * (f - n)); }
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
`;
const NOISE = `uniform sampler2D tNoise;
float hash31(vec3 p){ return float(pcg(uvec3(ivec3(p) + 4096)) >> 8u) / 16777216.; }
float fbm2(vec2 p){ return texture(tNoise, p).r; }
`;
const FOG = `
vec4 fogAt(vec3 w){ // rgb colour, a = transmittance
  vec3 d = w - cam.xyz; float L = length(d); float s = max(L - fogP.x, 0.);
  float k = max(fogP.z, 1e-4), y0 = cam.y - fogP.w, dy = d.y / max(L, 1e-3);
  float h = abs(dy) < 1e-3 ? exp(-k * y0) : exp(-k * y0) * (1. - exp(-k * dy * L)) / (k * dy * L);
  float t = exp(-s * fogP.y * (.35 + 1.3 * clamp(h, 0., 6.)));
  return vec4(mix(fogA.rgb, fogB.rgb, smoothstep(-.12, .42, dy + (w.y - fogP.w) * .018)) * pit(w.y), t); }
`;
// leaves and grass: uW = wind now, time, time a frame ago | uPl = her feet, how much they press down. k: how freely this point moves
const SWAY = `uniform vec4 uW, uPl; uniform vec4 uTr[20];
vec3 sway(vec3 p, float k, float t){ if(k <= 0.) return p; float a = p.x * .34 + p.z * .51, g = .30 + uW.x; float b = k * g * (.50 + .55 * sin(t * .9 + a) + .28 * sin(t * 2.3 + a * 2.7) + .10 * sin(t * 6.1 + p.x * 7. + p.y * 5.) + .06 * sin(t * 9.7 + p.z * 11.)); p += vec3(b * .20, -abs(b) * .035, b * .07 * sin(t * 1.3 + a * 1.9));
  vec3 d = p - uPl.xyz; float r = length(d.xz), h = smoothstep(1.1, -.1, d.y) * step(-.4, d.y), q = uPl.w * k * h * smoothstep(.62, .05, r); p.xz += d.xz / max(r, .02) * q * .30; p.y -= q * .22 * max(d.y, 0.);
  // a line of something low that goes through it. uTr: x, z, how flat (below zero: a new line starts here), height of the ground
  int n = int(uW.w); for(int i = 1; i < n; i++){ vec4 A = uTr[i - 1], B = uTr[i]; if(B.z < 0.) continue; vec2 e = B.xy - A.xy, w = p.xz - A.xy; float u = clamp(dot(w, e) / max(dot(e, e), 1e-4), 0., 1.), l = length(w - e * u); if(l > .95) continue; float y = max(0., p.y - mix(A.w, B.w, u)); if(y > 2.2) continue; float f = mix(abs(A.z), B.z, u) * smoothstep(.95, .42, l) * min(1., k * 3.); vec2 o = e / max(length(e), 1e-3), sd = (w - e * u) / max(l, .05); p.xz += (o * .75 + sd * .35) * y * f; p.y -= y * f * .84; }
  return p; }
`;
// what grows on a card: 42 sprig of leaves, 43 blades of grass, 44 fern frond, 45 needles. Returns how much of the pixel is covered; id tells one leaf from the next, rib its middle
const LEAF = `float lh(float n){ return fract(sin(n * 91.7 + 3.1) * 47453.5); }
float blade(vec2 p, float len, float w, float pw, float e, out float t){ t = p.y / len; if(t < -.02 || t > 1.02) return 0.; float r = w * pow(max(sin(3.1416 * pow(clamp(t, 0., 1.), pw)), 0.), .8); return smoothstep(e, -e, abs(p.x) - r); }
float leafCard(int k, vec2 u, float seed, vec2 fw, out float id, out float rib){ float e = max(max(fw.x, fw.y) * .6, .002), a = 0., t; id = 0.; rib = 0.; float x = u.x - .5, y = u.y;
  if(k == 43){ for(int i = -1; i <= 1; i++){ float c = floor(u.x * 11.) + float(i); if(c < 0. || c > 10.) continue; float r = lh(c + seed * 13.), q = lh(c * 3.7 + seed * 5.), h = .42 + .58 * r, bx = (c + .5 + (q - .5) * .8) / 11., lean = (lh(c * 1.9 + seed) - .5) * .34, X = u.x - bx - lean * y * y, w = .030 * (1. - .85 * pow(clamp(y / h, 0., 1.), 1.4)); float m = smoothstep(e, -e, abs(X) - w) * smoothstep(e, -e, y - h); if(m > a){ a = m; id = q; rib = y / h; } } return a; }
  float N = k == 42 ? 5. : k == 44 ? 17. : 26., ang = k == 42 ? .95 : k == 44 ? 1.22 : .72, sd = x < 0. ? 1. : 0.; a = smoothstep(e, -e, abs(x) - (k == 45 ? .014 : .009) * (1.15 - y)) * step(y, .97);
  for(int j = 0; j < 3; j++){ float i = floor(y * N - sd * .5) - float(j), yb = (i + sd * .5) / N; if(yb < .04 || yb > .97) continue; float h = lh(i * 2. + sd + seed * 17.), pr = k == 44 ? smoothstep(-.12, .22, yb) * pow(1. - yb, .75) * 1.15 : k == 42 ? .55 + .45 * sin(3.1 * yb + .3) : pow(1. - yb, .55) * smoothstep(-.1, .1, yb);
    float an = ang + (h - .5) * (k == 42 ? .5 : .12), L = (k == 42 ? .40 : k == 44 ? .46 : .44) * pr * (.85 + .3 * h), W = k == 42 ? .085 * (.8 + .4 * h) : k == 44 ? .021 : .0085; vec2 q = vec2(abs(x), y - yb), d = vec2(sin(an), cos(an)); float m = blade(vec2(q.x * d.y - q.y * d.x, dot(q, d)), max(L, .01), W, k == 42 ? .82 : .7, e, t); if(m > a){ a = m; id = h; rib = 1. - abs(q.x * d.y - q.y * d.x) / W; } }
  if(k == 42){ float m = blade(vec2(x, y - .66), .33, .075, .82, e, t); if(m > a){ a = m; id = .5; rib = 0.; } } return a; }
`;
export const S = {};
S.fsv = H + `out vec2 uv; void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

// ---------------------------------------------------------------- geometry
S.geoV = H + COMMON + SWAY + `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec2 aU; layout(location=3) in vec4 aC; layout(location=4) in vec4 aM;
uniform mat4 uM, uMp; out vec3 vW; out vec3 vN; out vec2 vU; out vec4 vC; out vec4 vM; out float vD; out vec4 vCur, vPrv; out vec3 vL;
void main(){ vec4 w = uM * vec4(aP, 1.), pw = uMp * vec4(aP, 1.); int fl = int(aM.x * 255. + .5); float pr = 0.; if(fl >= 42 && fl < 46){ float y0 = w.y; w.xyz = sway(w.xyz, aN.w, uW.y); pw.xyz = sway(pw.xyz, aN.w, uW.z); if(fl == 43 && uW.w > .5) pr = clamp((y0 - w.y - .10) * 3., 0., 1.); } vW = w.xyz; vL = aP; vN = mat3(uM) * aN.xyz; vD = aN.w; vU = aU; vC = aC; vC.rgb = mix(vC.rgb, vec3(.80, .86, .83), pr * .85); /* laid flat it shows its pale side */ vM = aM; vCur = VP * w; vPrv = pVP * pw; gl_Position = VPj * w; }`;
S.geoF = H + COMMON + NOISE + LEAF + `
in vec3 vW; in vec3 vN; in vec2 vU; in vec4 vC; in vec4 vM; in float vD; in vec4 vCur, vPrv; in vec3 vL;
layout(location=0) out vec4 g0; layout(location=1) out vec4 g1; layout(location=2) out vec4 g2;
uniform sampler2DArray tA, tN; uniform vec2 uWet; uniform float uEm;  // uWet: amount, floor height bias
// bumpiness each normal map loses to its mip levels; it has to come back as roughness or distant ground glitters
const float NV[24] = float[24](.031, .001, .012, .055, .036, .041, .041, .006, .011, .001, .023, .167, .015, .001, .210, .003, .172, .177, .078, .101, .137, .217, .009, .010);
float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
// break up the repeat: panelled surfaces slide each panel along its own seam (free), loose ones cross-fade between shifted copies
void untile(int l, vec2 u, out vec2 a, out vec2 b, out float w){ a = b = u; w = 0.;
  if(l == 7) a.y += h1(floor(u.x - .655)); else if(l == 9) a.y += h1(floor(u.x - .78) + 7.); else if(l == 13) a.y += h1(floor(u.x - .115) + 3.); else if(l == 11) a.y += h1(floor(u.x) + 5.);
  else if(l == 2){ float v = u.y - .4375; a.x += h1(floor(v) * 2. + step(.5455, fract(v))); }
  else if(l == 0 || l == 3 || l == 6 || l == 14 || (l >= 17 && l <= 21)){ float k = texture(tNoise, u * .083).g * 7., i = floor(k), f = fract(k); a += vec2(h1(i), h1(i + 31.)); b += vec2(h1(i + 1.), h1(i + 32.)); w = smoothstep(.38, .62, f); } }
// how much of this pixel a square lattice of bars (half width h, unit period) covers: exact area, so far wire turns to a veil and not to moire
float holes(vec2 q, float h){ vec2 w = max(fwidth(q), 1e-4); h *= 1. - .45 * smoothstep(.3, 1.2, max(w.x, w.y)); vec2 a = q - w * .5 + h, b = a + w; vec2 c = clamp((floor(b) * 2. * h + min(fract(b), 2. * h) - floor(a) * 2. * h - min(fract(a), 2. * h)) / w, 0., 1.); return 1. - (1. - c.x) * (1. - c.y); }
void main(){
  vec3 N = normalize(vN); int layer = int(vM.x * 255. + .5); vec3 c = vC.rgb * vC.rgb; float rough = vM.y, metal = vM.z, em = vM.w * vM.w * 40. * uEm;
  float det = vD; vec3 tn = vec3(0., 0., 1.); float lost = 0., leaf = 0.;
  if(layer == 46){ leaf = 3.; layer = 23; } // thin cloth: light comes through it, and the shadow of whatever stands behind
  if(layer >= 42 && layer < 46){ float id, rib, sd = floor(vU.x * .5); vec2 u = vec2(vU.x - sd * 2., vU.y); float m = leafCard(layer, u, sd, max(abs(dFdx(u)) + abs(dFdy(u)), 1e-4), id, rib); if(m < .15 + .7 * ign(gl_FragCoord.xy)) discard; leaf = 3.; det = 0.; N = normalize(N + (fract(vec3(id * 7.3, id * 13.7, id * 29.1)) - .5) * .7); c *= (.55 + .9 * id) * (.80 + .4 * fbm2(vW.xz * .31 + vW.y * .17)); if(layer == 43) c *= .35 + .75 * u.y; else c *= .82 + .30 * smoothstep(.0, .5, rib); }
  if(layer == 40){ vec2 q = abs(N.x) > .7 ? vW.zy : vW.xy; if(ign(gl_FragCoord.xy) > holes(vec2(q.x + q.y, q.x - q.y) * 11., .07)) discard; }
  if(layer == 41){ if(abs(N.y) > .7 && ign(gl_FragCoord.xy) > holes(vW.xz * 9., .14)) discard; }
  if(layer < 32 && det > 0.01){
    vec2 dux = dFdx(vU), duy = dFdy(vU), ua, ub; float uw; untile(layer, vU, ua, ub, uw); vec3 t = vec3(0.), nr = vec3(0.); if(uw < .99){ t = textureGrad(tA, vec3(ua, layer), dux, duy).rgb * (1. - uw); nr = textureGrad(tN, vec3(ua, layer), dux, duy).rgb * (1. - uw); } if(uw > .01){ t += textureGrad(tA, vec3(ub, layer), dux, duy).rgb * uw; nr += textureGrad(tN, vec3(ub, layer), dux, duy).rgb * uw; } t *= t; c *= mix(vec3(1.), t * 4., det);
    tn.xy = (nr.xy * 2. - 1.) * det * 1.15; rough = clamp(rough + (nr.z - .6) * det * .8, .05, 1.);
    vec3 dpx = dFdx(vW), dpy = dFdy(vW);
    lost = NV[min(layer, 23)] * det * det * 1.3 * (1. - inversesqrt(max(max(dot(dux, dux), dot(duy, duy)) * 1048576., 1.))); rough = sqrt(sqrt(rough * rough * rough * rough + lost));
    vec3 a = cross(dpy, N), b = cross(N, dpx); vec3 T = a * dux.x + b * duy.x, B = a * dux.y + b * duy.y; float m = 1. / sqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
    N = normalize(T * m * tn.x + B * m * tn.y + N * sqrt(max(1. - dot(tn.xy, tn.xy), .05)));
  }
  // grime, water streaks and dust: large scale, world locked, so no two surfaces repeat
  float g = vC.a; vec3 Ng = normalize(vN);
  if(g > .003){
    vec2 q = abs(Ng.y) > .7 ? vW.xz : vec2(vW.x + vW.z * .83, vW.y);
    float big = fbm2(q * .037 + .13), mid = fbm2(q * .21), fine = fbm2(q * .93);
    float side = 1. - smoothstep(.3, .8, abs(Ng.y));
    float streak = side * smoothstep(.42, .85, fbm2(vec2(q.x * .55, q.y * .045)) * .7 + mid * .45) ;
    float soot = smoothstep(.35, .80, big * .75 + mid * .35);
    c *= 1. - g * (.55 * soot + .50 * streak) ; c *= mix(1., .78 + .44 * fine, g);
    c = mix(c, c * vec3(1.06, 1., .88), g * soot * .8);
    float dust = smoothstep(.55, 1., Ng.y) * smoothstep(.40, .75, mid) * g; c = mix(c, vec3(.050, .048, .044) + c * .5, dust * .45); rough = mix(rough, .95, dust * .5);
    rough = clamp(rough - streak * g * .16, .05, 1.);
  }
  float wet = uWet.x, fp0 = max(length(dFdx(vW)), length(dFdy(vW)));
  if(wet > .01){
    float up = smoothstep(.80, .98, Ng.y), flat_ = smoothstep(.975, .996, Ng.y), pn = fbm2(vW.xz * .052 + .37) * .72 + fbm2(vW.xz * .23) * .28;
    float pud = flat_ * smoothstep(.60 - wet * .20, .64 - wet * .16, pn);
    float damp_ = wet * (.35 + .65 * up); c *= 1. - .48 * damp_; rough = mix(rough, sqrt(sqrt(pow(rough * mix(.80, .42, max(flat_, 1. - up)), 4.) + lost * .35)), damp_);
    vec3 pN = vec3(0., 1., 0.); float pr = .045, ring = tm.w * smoothstep(.055, .012, fp0);
    if(tm.w > .01) pr += tm.w * .10 * (1. - .7 * smoothstep(.055, .012, fp0));
    if(ring > .01 && pud > .01){ vec2 r = vec2(0.); for(int i = 0; i < 3; i++){ vec2 p = vW.xz * (2.6 + float(i)) + float(i) * 3.7, ip = floor(p), fp = fract(p) - .5; float h = fract(sin(dot(ip, vec2(12.99, 78.23))) * 43758.5); float t = fract(tm.x * 1.1 + h); vec2 o = (vec2(fract(h * 17.), fract(h * 31.)) - .5) * .5; float dd = length(fp - o); r += normalize(fp - o + 1e-4) * sin((dd - t * .5) * 36.) * smoothstep(.09, 0., abs(dd - t * .5)) * (1. - t) * (1. - t); } pN = normalize(vec3(r.x * .16 * ring, 1., r.y * .16 * ring)); }
    N = normalize(mix(N, pN, pud * .96)); rough = mix(rough, pr, pud); c *= 1. - .55 * pud; metal *= 1. - pud;
  }
  float aa = rough * rough; vec3 nx = dFdx(N), ny = dFdy(N); rough = sqrt(sqrt(aa * aa + min(.5 * (dot(nx, nx) + dot(ny, ny)), .18))); // widen the lobe by how much the normal turns inside the pixel
  float ao = 1.; vec2 a = vCur.xy / vCur.w, b = vPrv.xy / vPrv.w;
  g0 = fit(vec4(sqrt(clamp(c, 0., 1.)), ao)); g1 = fit(vec4(octE(N), rough, leaf)); g2 = fit(vec4(clamp((a - b) * .5, -2., 2.), em, metal));
}`;
const BONES = `uniform sampler2D tB; uniform ivec2 uB; // row, bone count
mat4 bone(int i, int o){ int x = i * 3 + o; vec4 a = texelFetch(tB, ivec2(x, uB.x), 0), b = texelFetch(tB, ivec2(x + 1, uB.x), 0), c = texelFetch(tB, ivec2(x + 2, uB.x), 0); return mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.); }
mat4 skin(ivec4 i, vec4 w, int o){ return bone(i.x, o) * w.x + bone(i.y, o) * w.y + bone(i.z, o) * w.z + bone(i.w, o) * w.w; }
`;
S.skinV = H + COMMON + BONES + `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec2 aU; layout(location=3) in ivec4 aI; layout(location=4) in vec4 aW; layout(location=5) in vec4 aE;
out vec3 vW, vN; out vec2 vU; out vec4 vCur, vPrv; out vec4 vE;
void main(){ vec4 w = aW / dot(aW, vec4(1.)); mat4 m = skin(aI, w, 0); vec4 p = m * vec4(aP, 1.), q = skin(aI, w, uB.y * 3) * vec4(aP, 1.); vW = p.xyz; vN = mat3(m) * aN.xyz; vU = aU; vE = aE; vCur = VP * p; vPrv = pVP * q; gl_Position = VPj * p; }`;
S.skinF = H + COMMON + NOISE + `
in vec3 vW, vN; in vec2 vU; in vec4 vCur, vPrv; in vec4 vE; uniform sampler2D tA, tN; uniform vec4 uTint; uniform vec4 uSk; // uSk: wetness, waterline y, dirt, -
layout(location=0) out vec4 g0; layout(location=1) out vec4 g1; layout(location=2) out vec4 g2;
void main(){
  vec3 N = normalize(gl_FrontFacing ? vN : -vN), c = texture(tA, vU).rgb; c *= c; c *= uTint.rgb; vec3 nr = texture(tN, vU).rgb; vec2 t = nr.xy * 2. - 1.;
  vec3 dpx = dFdx(vW), dpy = dFdy(vW); vec2 dux = dFdx(vU), duy = dFdy(vU); vec3 a = cross(dpy, N), b = cross(N, dpx); vec3 T = a * dux.x + b * duy.x, B = a * dux.y + b * duy.y; float m = 1. / sqrt(max(max(dot(T, T), dot(B, B)), 1e-14));
  float kind = floor(vE.y * 255. / 80. + .5);
  if(kind < .5 && uSk.w > 0.){ // cloth is never smooth: soft lumps, and creases where they meet; fades out before it can shimmer
    float far = smoothstep(.0045, .0012, max(length(dpx), length(dpy))); vec2 q = vU * 3.1; const float e = .006; vec3 h = vec3(0.); for(int i = 0; i < 3; i++){ vec2 u = q + (i == 1 ? vec2(e, 0.) : i == 2 ? vec2(0., e) : vec2(0.)); float a0 = textureLod(tNoise, u * vec2(.55, 1.), 0.).r, a1 = textureLod(tNoise, u * 2.3 + .4, 0.).g; h[i] = 1. - abs(a0 * 2. - 1.) + .35 * a1; }
    t += (h.xx - h.yz) * vec2(1., 1.) * 2.6 * far; c *= 1. + (h.x - .85) * .16 * far; }
  t *= min(1., .9 / max(length(t), 1e-3)); N = normalize(T * m * t.x + B * m * t.y + N * sqrt(max(1. - dot(t, t), .05)));
  float rough = nr.z, wet = max(uSk.x, smoothstep(.03, -.05, vW.y - uSk.y));
  if(kind < .5){ c *= 1. - .45 * wet; rough = mix(rough, rough * .55, wet); } else if(kind > 1.5){ c *= 1. - .4 * wet; rough = mix(rough, .28, wet); } else rough = mix(rough, .3, wet);
  float aa = rough * rough; vec3 nx = dFdx(N), ny = dFdy(N); rough = sqrt(sqrt(aa * aa + min(.5 * (dot(nx, nx) + dot(ny, ny)), .18))); // widen the lobe by how much the normal turns inside the pixel
  g0 = fit(vec4(sqrt(c), vE.x)); g1 = fit(vec4(octE(N), rough, kind)); vec2 p = vCur.xy / vCur.w, q = vPrv.xy / vPrv.w; // a held-back fill and a rim from above, on the heroine only: swamped by any real light, it just keeps her from vanishing in the dark
  float nv = max(dot(N, normalize(cam.xyz - vW)), 0.), up = N.y * .5 + .5; float fl = uSk.w * (.22 + .30 * up * up + 1.5 * up * pow(1. - nv, 2.5)) * (.45 + .55 * vE.x); g2 = fit(vec4(clamp((p - q) * .5, -2., 2.), -fl, 0.)); /* negative: takes her own colour, see ambF */
}`;
// geometry decals: stains, puddles, graffiti, posters. Blended straight into the G-buffer.
S.decV = H + COMMON + `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec2 aU; layout(location=3) in vec4 aC; layout(location=4) in vec4 aM; out vec2 vU; out vec4 vC, vM; out vec3 vN, vW;
void main(){ vU = aU; vC = aC; vM = aM; vN = aN.xyz; vW = aP; gl_Position = VPj * vec4(aP, 1.); gl_Position.z -= 2.5e-5 * gl_Position.w; }`;
S.decF = H + COMMON + NOISE + `
in vec2 vU; in vec4 vC, vM; in vec3 vN, vW; uniform sampler2D tG; layout(location=0) out vec4 g0; layout(location=1) out vec4 g1; layout(location=2) out vec4 g2;
void main(){ int k = int(vM.x * 255. + .5); float a = vC.a; vec3 c = vC.rgb * vC.rgb; float r = vM.y; vec2 q = vU * 2. - 1.; vec2 w = abs(vN.y) > .7 ? vW.xz : vec2(vW.x + vW.z, vW.y);
  float n = fbm2(w * .31 + vM.zw), f = fbm2(w * 1.3 + vM.wz);
  if(k == 0){ float d = length(q); a *= smoothstep(1., .25, d + (n - .5) * .9); }                                    // blotch
  else if(k == 1){ float s = fbm2(vec2(w.x * .9, w.y * .05) + vM.zw); a *= smoothstep(1., .5, abs(q.x)) * smoothstep(-1.05, .9, q.y) * smoothstep(.35, .7, s + .28 * vU.y) * smoothstep(1., .96, q.y); } // leak
  else if(k == 2){ float d = length(q); a *= smoothstep(1., .82, d + (n - .5) * .8 + (f - .5) * .25); }                  // hard puddle
  else if(k == 3){ vec4 t = texture(tG, vU); a *= t.a * smoothstep(.18, .42, f + .10) ; c *= mix(vec3(1.), t.rgb, 1.); }   // painted lettering / graffiti atlas
  else if(k == 4){ a *= smoothstep(.0, .5, 1. - abs(q.x)) * smoothstep(0., .5, 1. - abs(q.y)); }                       // soft box
  else if(k == 5){ a *= smoothstep(1., .0, length(q)); }                                                              // round contact shadow
  if(a < .004) discard; g0 = vec4(sqrt(c), a); g1 = vec4(octE(vN), r, a * (k == 2 ? 1. : k == 3 ? .6 : .35)); g2 = vec4(0.); }`;
S.shV = H + SWAY + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=4) in vec4 aM; uniform mat4 uM, uL; void main(){ vec4 w = uM * vec4(aP, 1.); int fl = int(aM.x * 255. + .5); if(fl >= 42 && fl < 46) w.xyz = sway(w.xyz, aN.w, uW.y); gl_Position = uL * w; }`;
S.shLV = H + SWAY + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec2 aU; layout(location=4) in vec4 aM; uniform mat4 uM, uL; out vec2 vU; flat out int vK; void main(){ vec4 w = uM * vec4(aP, 1.); w.xyz = sway(w.xyz, aN.w, uW.y); vU = aU; vK = int(aM.x * 255. + .5); gl_Position = uL * w; }`;
S.shLF = H + LEAF + `in vec2 vU; flat in int vK; void main(){ float id, rib, sd = floor(vU.x * .5); vec2 u = vec2(vU.x - sd * 2., vU.y); if(leafCard(vK, u, sd, max(abs(dFdx(u)) + abs(dFdy(u)), 1e-4), id, rib) < .5) discard; }`;
S.shSkV = H + BONES + `layout(location=0) in vec3 aP; layout(location=3) in ivec4 aI; layout(location=4) in vec4 aW; uniform mat4 uL; void main(){ gl_Position = uL * skin(aI, aW / dot(aW, vec4(1.)), 0) * vec4(aP, 1.); }`;
S.nullF = H + `void main(){}`;

// ---------------------------------------------------------------- screen space
S.aoF = H + COMMON + `in vec2 uv; out vec4 o; uniform sampler2D tD, tG1;
vec3 vp(vec2 u, float z){ return vec3((u * 2. - 1.) * cam.w * vec2(foc.w, 1.) * z, -z); }
void main(){ vec2 ts = vec2(textureSize(tD, 0)), u0 = (floor(uv * ts) + .5) / ts; /* every depth belongs to the middle of its own pixel: reckoned from anywhere else a slope shades itself in stripes */ float d = texture(tD, u0).r; if(d >= 1.){ o = vec4(1., 1e4, 0., 0.); return; } float z = linZ(d); vec3 P = vp(u0, z), N = mat3(V) * octD(texture(tG1, u0).xy), Vd = normalize(-P);
  float nA = ign(gl_FragCoord.xy), nB = fract(nA * 7.31 + .37), occ = 0.; float R = clamp(.75 / (z * cam.w * 2.), .008, .22);
  for(int s = 0; s < 2; s++){ float a = (float(s) + nA) * PI * .5; vec2 dir = vec2(cos(a) / foc.w, sin(a)); vec3 D = vec3(cos(a), sin(a), 0.); vec3 oD = D - dot(D, Vd) * Vd, ax = normalize(cross(D, Vd)); vec3 pN = N - ax * dot(N, ax); float pl = length(pN) + 1e-5; float cN = clamp(dot(pN, Vd) / pl, 0., 1.), n = sign(dot(oD, pN)) * acos(cN); float hs[2];
    for(int k = 0; k < 2; k++){ float sg = k == 0 ? -1. : 1.; float lo = cos(n + sg * PI * .5), h = lo;
      for(int j = 0; j < 5; j++){ float t = (float(j) + nB) / 5.; t = t * t + .012; vec2 u = (floor((u0 + dir * sg * t * R) * ts) + .5) / ts; if(all(lessThan(abs(u - u0), .25 / ts))) continue; vec3 S = vp(u, linZ(textureLod(tD, u, 0.).r)) - P; float l = length(S) + 1e-6; float f = clamp(1. - l * l / .72, 0., 1.); h = max(h, mix(lo, dot(S / l, Vd), f)); }
      hs[k] = acos(clamp(h, -1., 1.)); }
    float h0 = n + max(-hs[0] - n, -PI * .5), h1 = n + min(hs[1] - n, PI * .5);
    occ += pl * .25 * ((cN + 2. * h0 * sin(n) - cos(2. * h0 - n)) + (cN + 2. * h1 * sin(n) - cos(2. * h1 - n))); }
  o = vec4(mix(bad(occ) ? 1. : clamp(occ * .5, 0., 1.), 1., smoothstep(35., 90., z)), z, 0., 0.); }`;
S.aoBlurF = H + COMMON + `in vec2 uv; out vec4 o; uniform sampler2D tX; void main(){ vec2 px = 1. / vec2(textureSize(tX, 0)); vec2 c = texture(tX, uv).rg; float s = 0., w = 0.; for(int y = -2; y < 2; y++) for(int x = -2; x < 2; x++){ vec2 q = texture(tX, uv + (vec2(x, y) + .5) * px).rg; float k = exp(-abs(q.y - c.y) * 7. / max(c.y * .12, .1)) + 1e-4; s += q.x * k; w += k; } o = vec4(s / w, c.y, 0., 0.); }`;

// Light that has already landed somewhere lights what is next to it. Along a few directions the lit picture of the last frame is
// gathered wherever a surface rises above the horizon found so far; a quarter of the resolution, smoothed over time and space.
S.giF = H + COMMON + `in vec2 uv; out vec4 o; uniform sampler2D tD, tG1, tG2, tH, tHs; uniform float uReset;
vec3 vp(vec2 u, float z){ return vec3((u * 2. - 1.) * cam.w * vec2(foc.w, 1.) * z, -z); }
void main(){ float d = texture(tD, uv).r; if(d >= 1.){ o = vec4(0., 0., 0., 1e4); return; } float z = linZ(d); if(uReset > .5){ o = vec4(0., 0., 0., z); return; } vec3 P = vp(uv, z), N = mat3(V) * octD(texture(tG1, uv).xy); float nA = ign(gl_FragCoord.xy), nB = fract(nA * 7.31 + .37), R = clamp(3.0 / (z * cam.w * 2.), .04, .40); vec3 s = vec3(0.);
  for(int i = 0; i < 3; i++){ float a = (float(i) + nA) * PI / 3.; vec2 dir = vec2(cos(a) / foc.w, sin(a)); for(int k = 0; k < 2; k++){ float sg = k == 0 ? -1. : 1., mx = .04;
    for(int j = 0; j < 6; j++){ float t = (float(j) + nB) / 6.; t = t * t + .008; vec2 u = uv + dir * sg * t * R; if(u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) break; float sd = textureLod(tD, u, 0.).r; if(sd >= 1.) continue; vec3 S = vp(u, linZ(sd)) - P; float l = length(S); S /= l; float c = dot(N, S); if(c <= mx) continue;
      vec3 Ns = mat3(V) * octD(textureLod(tG1, u, 0.).xy); vec2 pu = u - textureLod(tG2, u, 0.).xy; vec3 L = fit(textureLod(tH, pu, 0.).rgb); float m = max(L.r, max(L.g, L.b)); L *= 1. / (1. + m * .22); s += L * (c * c - mx * mx) * smoothstep(-.05, .45, -dot(Ns, S)) * clamp(1.25 - l * l / 14., 0., 1.); mx = c; } } }
  s /= 6.; vec2 hu = uv - texture(tG2, uv).xy; vec4 h = texture(tHs, hu); float ok = hu.x < 0. || hu.x > 1. || hu.y < 0. || hu.y > 1. || abs(h.a - z) > .06 * z + .1 ? 0. : 1.; o = vec4(mix(fit(s), fit(h.rgb), .93 * ok), z); }`; // nothing bad may get in here: this picture feeds on itself
S.giBF = H + COMMON + `in vec2 uv; out vec4 o; uniform sampler2D tX, tG1; void main(){ vec2 px = 1. / vec2(textureSize(tX, 0)); vec4 c = texture(tX, uv); vec3 n = octD(textureLod(tG1, uv, 0.).xy), s = c.rgb; float w = 1.; for(int i = 1; i < 14; i++){ vec2 u = uv + vogel(i, 14., 1.1) * px * 3.6; vec4 q = texture(tX, u); float k = exp(-abs(q.a - c.a) * 9. / max(c.a * .12, .1)) * pow(max(dot(n, octD(textureLod(tG1, u, 0.).xy)), 0.), 6.); s += q.rgb * k; w += k; } o = vec4(s / w, c.a); }`;

const BRDF = `
struct Sf { vec3 p, n, v, c; float r, m, k, ao; };
float D_G(float h, float a){ float a2 = a * a, d = h * h * (a2 - 1.) + 1.; return a2 / (PI * d * d + 1e-7); }
float V_S(float l, float v, float a){ float k = a * .5; return .25 / ((l * (1. - k) + k) * (v * (1. - k) + k) + 1e-5); }
vec3 shade(Sf s, vec3 L, float wrap, float spec){
  float nl = dot(s.n, L), nv = max(dot(s.n, s.v), 1e-3); float df = clamp((nl + wrap) / ((1. + wrap) * (1. + wrap)), 0., 1.);
  vec3 dif = s.c * (1. - s.m) * df;
  if(s.k > .5 && s.k < 1.5){ float w = .22; float d2 = clamp((nl + w) / (1. + w), 0., 1.); dif = s.c * mix(vec3(df), vec3(d2, mix(df, d2, .55), mix(df, d2, .42)), .55); }
  if(s.k > 2.5){ float b = clamp((-nl + .25) / 1.25, 0., 1.), g = pow(clamp(dot(-L, s.v), 0., 1.), 5.); return s.c * (df * .75 + mix(vec3(1.), vec3(1.15, 1.25, .55), clamp((s.c.g - s.c.r) * 30., 0., 1.) * smoothstep(.045, .12, s.c.g)) * b * (.42 + 1.5 * g)); } // leaves: light comes through them, and turns green in fresh ones
  float l = clamp(nl, 0., 1.); if(l <= 0. || spec <= 0.) return dif;
  vec3 h = normalize(L + s.v); float a = max(s.r * s.r, .003), lh = clamp(dot(L, h), 0., 1.); vec3 F0 = mix(vec3(.04), s.c, s.m); vec3 F = F0 + (1. - F0) * pow(1. - lh, 5.);
  if(s.k > 1.5){ vec3 t = normalize(vec3(0., 1., 0.) - s.n * s.n.y + vec3(1e-3, 0., 0.)); float th = dot(t, normalize(h + s.n * .12)), k = sqrt(max(1. - th * th, 0.)); dif += s.c * (pow(k, 90.) * .9 + pow(k, 14.) * .22) * l * spec; } // strands: the light lies across them in a band
  float sp = D_G(clamp(dot(s.n, h), 0., 1.), a) * V_S(l, nv, a); return dif + F * min(sp, 60.) * l * spec; }
`;
const GB = `uniform sampler2D tG0, tG1, tG2, tD, tAO; in vec2 uv;
bool load(out Sf s){ float d = texture(tD, uv).r; if(d >= 1.){ s.p = vec3(0.); return false; } vec4 a = texture(tG0, uv), b = texture(tG1, uv); s.c = a.rgb * a.rgb; s.n = octD(b.xy); s.r = b.z; s.k = b.w; s.m = texture(tG2, uv).a; s.p = wpos(uv, d); s.v = normalize(cam.xyz - s.p); s.ao = a.a * texture(tAO, uv).r; return true; }
`;
S.ambF = H + COMMON + BRDF + GB + `out vec4 o; uniform sampler2D tGI; uniform float uGI;
vec3 bounce(float z){ vec2 r = vec2(textureSize(tGI, 0)), p = uv * r - .5, f = fract(p), b = (floor(p) + .5) / r; vec3 c = vec3(0.); float w = 0.; for(int i = 0; i < 4; i++){ vec2 q = vec2(i & 1, i >> 1); vec4 g = texture(tGI, b + q / r); float k = ((q.x > .5 ? f.x : 1. - f.x) * (q.y > .5 ? f.y : 1. - f.y) + .02) / (.03 + abs(g.a - z) / max(z, .1)); c += g.rgb * k; w += k; } return c / w; }
void main(){ Sf s; if(!load(s)){ o = vec4(0.); return; } float h = s.n.y * .5 + .5; vec3 a = mix(ambLo.rgb, ambHi.rgb, h * h) * pit(s.p.y); float fr = pow(1. - max(dot(s.n, s.v), 0.), 4.);
  float ao = s.ao; vec3 m = max(vec3(ao), ((ao * (2.0404 * s.c - .3324) + (-4.7951 * s.c + .6417)) * ao + (2.7552 * s.c + .6903)) * ao); 
  vec3 c = s.c * a * m + a * fr * (1. - s.r * .6) * .25 * ao; if(uGI > 0.) c += s.c * (1. - s.m) * bounce(linZ(texture(tD, uv).r)) * uGI * mix(vec3(1.), m, .6); float em = texture(tG2, uv).b; c += em >= 0. ? (s.c * .85 + .15) * em : -em * (s.c / (dot(s.c, vec3(.3, .6, .1)) + .12) * .55 + .025); o = vec4(fit(c), 1.); }`;
S.lightF = H + COMMON + BRDF + GB + `out vec4 o; uniform vec4 uL0, uL1, uL2, uL3; uniform ivec4 uLi; uniform mat4 uLM; uniform sampler2DArray tSh; uniform sampler2DArrayShadow tShC;
// L0 pos,radius | L1 color, spec | L2 dir, cosOuter  | L3 cosInner, soft, len/wrap, aoPower | Li type, shadow slot, cookie, bias
// every tap is compared against the plane of the lit surface at that tap, so the blur needs no big offset and shadows stay attached to feet
float shadow(vec3 p, vec3 n, vec3 L){ int sl = uLi.y; vec4 q = uLM * vec4(p + n * .006, 1.); vec2 uv0 = q.xy / q.w * .5 + .5; if(any(lessThan(uv0, vec2(.001))) || any(greaterThan(uv0, vec2(.999)))) return 1.;
  vec3 r0 = vec3(uLM[0].x, uLM[1].x, uLM[2].x), r1 = vec3(uLM[0].y, uLM[1].y, uLM[2].y), r3 = vec3(uLM[0].w, uLM[1].w, uLM[2].w), P = vec3(dot(n, r0) / dot(r0, r0), dot(n, r1) / dot(r1, r1), dot(n, r3)); float A = dot(n, p + n * .006 - uL0.xyz), lz = q.w, tx = 2. / float(textureSize(tSh, 0).x), nr = .15;
  float a = ign(gl_FragCoord.xy) * 6.283, rad = uL3.y, K = uL0.w / (uL0.w - nr), tw = lz * tx / length(r0), bz = (.010 + tw * 1.5) * (.7 + .3 * float(uLi.w)), M = .05 + lz * rad * 8.;
  if(dot(n, L) < .06){ A = -lz; P = vec3(0., 0., -1.); } float bl = 0., bn = 0.;
#define ZR(u) (K - K * nr / (clamp(A / min(dot(P, vec3((u) * 2. - 1., 1.)), -1e-4), lz - M, lz + M) - bz))
  // the search starts on the pixel itself: a thin thing right above it must not be missed
  for(int i = 0; i < 6; i++){ float t = float(i) * 2.399963 + a; vec2 u = uv0 + vec2(cos(t), sin(t)) * float(i) * rad * .58; float d = textureLod(tSh, vec3(u, sl), 0.).r; if(d < ZR(u)){ bl += K * nr / (K - d); bn += 1.; } }
  if(bn < .5) return 1.; bl /= bn; float pen = max(clamp((lz - bl) / bl * 5., .12, 3.2) * rad, .8 * tx); float v = 0.; for(int i = 0; i < 12; i++){ vec2 u = uv0 + vogel(i, 12., a) * pen; v += texture(tShC, vec4(u, float(sl), ZR(u))); } return v / 12.; }
// the last hand's breadth before a surface: marched through the depth buffer, for lamps that have no shadow map and for what a map is too coarse to hold
float contact(vec3 p, vec3 n, vec3 L, float r){ float len = min(uLi.z == 2 ? .16 : .55, r * .8), a = ign(gl_FragCoord.xy + 23.); vec4 c0 = VPj * vec4(p + n * .010, 1.), c1 = VPj * vec4(p + n * .010 + L * len, 1.); for(int i = 0; i < 9; i++){ float t = (float(i) + .25 + a * .75) / 9.; t *= mix(t, 1., .35); vec4 c = mix(c0, c1, t); if(c.w < .1) break; vec2 u = c.xy / c.w * .5 + .5; if(u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) break; float dz = c.w - linZ(textureLod(tD, u, 0.).r); if(dz > .006 + c.w * .0012 && dz < .05 + len * .22) return smoothstep(.45, 1., t); } return 1.; }
void main(){ Sf s; bool ok = load(s); vec3 ng = normalize(cross(dFdx(s.p), dFdy(s.p)) + 1e-20); if(!ok) discard; vec3 d = uL0.xyz - s.p; int ty = uLi.x; // ng: the true face, without the normal map
  if(ty == 4){ // occluder blob
    vec3 q = d / max(uL1.xyz, .01); float k = max(0., 1. - dot(q, q)); float f = max(0., dot(s.n, normalize(d + 1e-4)) * .5 + .5); o = vec4(vec3(k * k * uL1.w * f), 1.); return; }
  if(ty == 2){ vec3 ax = uL2.xyz * uL3.z; float t = clamp(dot(s.p - uL0.xyz, uL2.xyz) / max(uL3.z, .01), -1., 1.); d = uL0.xyz + ax * t - s.p; }
  float r2 = dot(d, d), r = sqrt(r2); if(r > uL0.w) discard; vec3 L = d / r; float x = r / uL0.w, win = 1. - x * x * x * x; float att = win * win / (r2 + .25);
  if(ty == 0){ float c = dot(-L, uL2.xyz); float k = smoothstep(uL2.w, uL3.x, c); if(k <= 0.) discard; att *= k * k * (3. - 2. * k); }
  if(ty == 3){ float c = max(dot(-L, uL2.xyz), 0.); att *= c * pit(s.p.y); }                                  // window / panel: emits along its normal
  float wr = ty == 1 || ty == 3 ? uL3.z : 0.; float sp = uL1.w; float sh = 1.; if(uLi.y >= 0) { float kg = dot(ng, s.n); sh = dot(s.n, L) > -.05 || s.k > .5 ? shadow(s.p, s.k < .5 && kg > .75 ? ng : s.n, L) : 0.; }
  if(sh <= 0.) discard; if(uLi.z > 0 && dot(s.n, L) > 0.) sh *= contact(s.p, ng, L, r); vec3 c = shade(s, L, wr, sp) * uL1.rgb * att * sh; c *= mix(1., s.ao, uL3.w); o = vec4(min(fit(c), vec3(60.)), 1.); }`;

S.ssrF = H + COMMON + `in vec2 uv; out vec4 o; uniform sampler2D tD, tG1, tG2, tH; ${NOISE}
void main(){ vec4 g = texture(tG1, uv); float d = texture(tD, uv).r; if(d >= 1. || g.z > .62){ o = vec4(0.); return; } vec3 P = wpos(uv, d), n = octD(g.xy), v = normalize(P - cam.xyz); n = normalize(mix(n, vec3(0., 1., 0.), .85 * smoothstep(.86, .96, n.y))); /* what shines on the ground is the water on it, and water lies flat: with the grain of the asphalt in it every pixel looks somewhere else and a reflection turns to lace */
  float u1 = ign(gl_FragCoord.xy), u2 = fract(u1 * 11.7 + .61); float a = g.z * g.z; vec3 T = normalize(cross(n, abs(n.y) < .99 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), B = cross(n, T); float th = a * sqrt(u1 / (1. - u1 * .75)) * .3, ph = 6.283 * u2; vec3 h = normalize(n + (T * cos(ph) + B * sin(ph)) * min(th, .9)); vec3 R = reflect(v, h); if(dot(R, n) < 0.) R = reflect(v, n);
  float F = .035 + max(.965 - g.z * 1.2, .1) * pow(1. - max(dot(-v, n), 0.), 5.); F = mix(F, .75, texture(tG2, uv).a * .8); vec4 hit = vec4(0.); float st = .10, t = .04 + u2 * .10, pt = 0., far = 2.5; vec3 S0 = P + n * .02;
  for(int i = 0; i < 26; i++){ vec3 q = S0 + R * t; vec4 c = VPj * vec4(q, 1.); if(c.w < .05) break; vec3 s = c.xyz / c.w * .5 + .5; if(s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1.) break; float z = linZ(textureLod(tD, s.xy, 0.).r), dz = c.w - z;
    if(dz > 0. && dz < st * 2.2 + .06){ float lo = pt, hi = t; for(int k = 0; k < 4; k++){ float m = (lo + hi) * .5; c = VPj * vec4(S0 + R * m, 1.); s = c.xyz / c.w * .5 + .5; if(c.w > linZ(textureLod(tD, s.xy, 0.).r)) hi = m; else lo = m; } c = VPj * vec4(S0 + R * hi, 1.); s = c.xyz / c.w * .5 + .5; /* it went behind that, not into it: a hand in front of a puddle is not in the puddle */ if(c.w - linZ(textureLod(tD, s.xy, 0.).r) < .05 + st * .16){ vec2 e = smoothstep(vec2(0.), vec2(.08), s.xy) * smoothstep(vec2(1.), vec2(.92), s.xy); vec3 hc = textureLod(tH, s.xy, 0.).rgb; float hm = max(hc.r, max(hc.g, hc.b)); hit = vec4(hc / max(1., hm / mix(.7, .32, smoothstep(.08, .32, g.z))), e.x * e.y); far = min(hi, 2.5); break; } }
    pt = t; t += st; st *= 1.22; }
  float rf = 1. - smoothstep(.20, .50, g.z) * .9 - .1 * smoothstep(.5, .62, g.z); vec3 miss = mix(fogA.rgb, fogB.rgb, clamp(R.y * 1.5, 0., 1.)) * .8; o = vec4(fit(mix(miss, hit.rgb, hit.a) * F * rf), far); }`; // alpha: how far off the thing in the mirror is
S.volF = H + COMMON + `in vec2 uv; out vec4 o; uniform vec4 uL0, uL1, uL2, uL3; uniform ivec4 uLi; uniform mat4 uLM; uniform sampler2D tD; uniform sampler2DArrayShadow tShC; uniform sampler3D tV; uniform float uVol;
void main(){ float d = texture(tD, uv).r; vec3 e = wpos(uv, min(d, .99999)), rd = e - cam.xyz; float L = length(rd); rd /= L; vec3 oc = cam.xyz - uL0.xyz; float b = dot(oc, rd), c = dot(oc, oc) - uL0.w * uL0.w, h = b * b - c; if(h <= 0.) discard; h = sqrt(h); float t0 = max(-b - h, 0.), t1 = min(-b + h, L);
  if(uLi.x == 0){ // clip to cone
    vec3 ax = uL2.xyz; float ca = uL2.w - .01, c2 = ca * ca; float dv = dot(rd, ax), co = dot(oc, ax); float A = dv * dv - c2, B = 2. * (dv * co - b * c2), C = co * co - dot(oc, oc) * c2; float D = B * B - 4. * A * C;
    if(D < 0.) { if(A < 0.) discard; } else { D = sqrt(D); float r0 = (-B - D) / (2. * A), r1 = (-B + D) / (2. * A); if(r0 > r1){ float q = r0; r0 = r1; r1 = q; } 
      if(A < 0.){ t0 = max(t0, r0); t1 = min(t1, r1); } else { bool i0 = co > 0. && co * co > dot(oc, oc) * c2; if(i0) t1 = min(t1, r0 > 0. ? r0 : t1); else if(dot(oc + rd * r1, ax) > 0.) t0 = max(t0, r1); else if(dot(oc + rd * r0, ax) > 0.) t1 = min(t1, r0); } } }
  if(t1 <= t0) discard; const int N = 15; float dt = (t1 - t0) / float(N), t = t0 + dt * ign(gl_FragCoord.xy); float s = 0.; float g = .45; 
  for(int i = 0; i < N; i++, t += dt){ vec3 p = cam.xyz + rd * t, q = uL0.xyz - p; float r2 = dot(q, q), r = sqrt(r2); vec3 l = q / r; float x = r / uL0.w, w = 1. - x * x * x * x; float a = w * w / (r2 + .6); if(uLi.x == 0){ float k = smoothstep(uL2.w, mix(uL3.x, 1., .5), dot(-l, uL2.xyz)); a *= k * (1.35 - .35 * k) * smoothstep(-.1, .9, r); } else if(uLi.x == 3) a *= max(dot(-l, uL2.xyz), 0.); if(a <= 0.) continue;
    if(uLi.y >= 0){ vec4 c = uLM * vec4(p, 1.); vec3 u = c.xyz / c.w * .5 + .5; if(u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) a *= texture(tShC, vec4(u.xy, float(uLi.y), u.z - .00005)); }
    float ns = texture(tV, p * .085 + vec3(tm.x * .010, -tm.x * .006, tm.x * .004)).r * .6 + texture(tV, p * .31 - vec3(tm.x * .021, 0., 0.)).r * .4; a *= .25 + 1.5 * smoothstep(.25, .75, ns);
    float cs = dot(-l, -rd); a *= (1. - g * g) / pow(1. + g * g - 2. * g * -cs, 1.5) * .25; s += a; }
  o = vec4(fit(uL1.rgb * s * dt * uVol), 1.); }`;
// the rougher the ground and the farther the thing, the softer its image, and longer than it is wide
S.ssrBF = H + COMMON + `in vec2 uv; out vec4 o; uniform sampler2D tX, tG1, tD; void main(){ float d = texture(tD, uv).r; vec4 c = texture(tX, uv); if(d >= 1. || c.a <= 0.){ o = c; return; } vec2 r = vec2(textureSize(tX, 0)); float z = linZ(d), rg = texture(tG1, uv).z, a = ign(gl_FragCoord.xy) * 6.283, R0 = (.008 + .42 * rg * smoothstep(.08, .30, rg)) / z * r.y, m = c.a, w = 1.;
  for(int i = 0; i < 4; i++){ vec2 u = uv + vogel(i, 4., a) * R0 * vec2(1., 1.5) * 1.4 / r; float k = texture(tX, u).a; if(k > 0.){ m += k; w += 1.; } } m /= w; float R = min(R0 * m, 24.); if(R < .4){ o = c; return; } float q0 = 1. / (1. + 4. * lum(c.rgb)); vec3 s = c.rgb * q0; w = q0;
  for(int i = 0; i < 16; i++){ vec2 u = uv + vogel(i, 16., a) * R * vec2(.75, 1.7) / r; vec4 q = texture(tX, u); float zz = linZ(texture(tD, u).r), k = q.a > 0. ? exp(-abs(zz - z) / (.06 * z)) / (1. + 4. * lum(q.rgb)) : 0.; s += q.rgb * k; w += k; } o = vec4(s / w, c.a); }`;
S.compF = H + COMMON + NOISE + FOG + `in vec2 uv; out vec4 o; uniform sampler2D tH, tR, tVo, tD, tAO; uniform vec4 uS0, uS1, uS2, uS3; // sky: horizon + amount | zenith + cloud | towards the sun or moon + its size | its colour + stars
vec3 sky(vec3 d){ float y = max(d.y, 0.), h = pow(1. - y, 3.); vec3 c = mix(uS1.rgb, uS0.rgb, h); float s = max(dot(d, uS2.xyz), 0.); vec3 S = uS3.rgb;
  float cl = 0.; if(uS1.w > .01 && d.y > .01){ vec2 p = d.xz / (d.y + .16); float a = fbm2(p * .031 + tm.x * .0006), b = fbm2(p * .093 - tm.x * .0011 + .3), e = fbm2(p * .31 + .7); cl = smoothstep(1. - uS1.w, 1.25 - uS1.w * .8, a * .62 + b * .30 + e * .14 + .12) * smoothstep(.01, .16, d.y); float th = fbm2(p * .031 + uS2.xz * .012 + tm.x * .0006); c = mix(c, mix(uS0.rgb * 1.05, uS1.rgb * .55, .35 + .5 * a) + S * (pow(s, 6.) * .30 + pow(s, 40.) * .9) * smoothstep(.75, .30, th) , cl); }
  if(uS3.w > .01 && d.y > .0){ // three sizes of star; the fullest sky has the great band across it. uS2.w below zero: they go out round the place it points to, each in its own moment
    float R = -uS2.w, ang = acos(clamp(dot(d, uS2.xyz), -1., 1.)), full = clamp(uS3.w - 1.4, 0., 1.), v = dot(d, vec3(.602, -.492, -.629)), u = dot(d, vec3(.80, .37, .47)), low = smoothstep(.02, .3, d.y) * (1. - cl), band = 0.;
    if(full > 0.){ v += (fbm2(vec2(u * .23, .3)) - .5) * .16; float a = fbm2(vec2(u * .40, v * .75) + .2), e = fbm2(vec2(u * 1.7, v * 2.4) + .6), wide = .13 + .07 * exp(-u * u * 7.); band = exp(-v * v / (wide * wide)); float lane = smoothstep(.50, .74, a * .55 + e * .45 + .22 * exp(-v * v / .0022)); band *= full * (.25 + 1.25 * a) * (1. - .86 * lane); float gone = R > 0. ? 1. - clamp(R * 6., 0., 1.) * (1. - smoothstep(R * 1.02, R * 1.02 + .22, ang)) : 1.; c += mix(vec3(.46, .60, .92), vec3(1., .80, .62), exp(-u * u * 9.) * exp(-v * v * 160.) * .8) * band * .034 * low * gone; }
    for(int i = 0; i < (full > 0. ? 3 : 1); i++){ float sc = i == 0 ? 190. : i == 1 ? 330. : 540., th = i == 0 ? .9965 : i == 1 ? .9900 - .03 * band : .978 - .10 * band; vec3 q = d * sc, ip = floor(q) + float(i) * 57.; float r = hash31(ip); if(r > th){ vec3 f = fract(q) - .5; float k = smoothstep(.40, .0, length(f)), h = fract(r * 9871.3), w = R > 0. ? ang * (.80 + .4 * h) - R : 1., on = smoothstep(-.03, .0, w) * (1. + 2.2 * exp(-w * w * 700.)); vec3 tint = mix(vec3(1., .82, .64), vec3(.68, .82, 1.), smoothstep(.0, .35, fract(r * 3571.7)));
      c += tint * k * k * (r - th) / (1. - th) * (i == 0 ? 1.05 : i == 1 ? .42 * full : .20 * full) * uS3.w * low * on * (.75 + .25 * sin(tm.x * (1. + h * 2.6) + r * 9e3)); } } }
  c += S * (pow(s, 5.) * .05 + pow(s, 60.) * .22 + pow(s, 700.) * .8) * (1. - cl * .5) + S * smoothstep(cos(uS2.w), cos(uS2.w * .93), s) * step(.0001, uS2.w) * 14. * (1. - cl * .93); return c; }
void up(float z, out vec3 R, out vec3 Vo){ // half to full size, weighed by depth; a reflection ray that found a lamp its neighbours missed is held down to their level
  vec2 r = vec2(textureSize(tAO, 0)), p = uv * r - .5, f = fract(p), b = (floor(p) + .5) / r; R = Vo = vec3(0.); float w = 0., m1 = 0., m2 = 0., k[4]; vec3 s[4];
  for(int i = 0; i < 4; i++){ vec2 q = vec2(i & 1, i >> 1), u = b + q / r; k[i] = (q.x > .5 ? f.x : 1. - f.x) * (q.y > .5 ? f.y : 1. - f.y) + .02; float zz = texture(tAO, u).g; k[i] *= 1. / (.04 + abs(zz - z) / max(z, .1)); s[i] = texture(tR, u).rgb; Vo += texture(tVo, u).rgb * k[i]; w += k[i]; float l = lum(s[i]); if(l > m1){ m2 = m1; m1 = l; } else m2 = max(m2, l); }
  for(int i = 0; i < 4; i++) R += s[i] * k[i] * min(1., (m2 * 1.3 + .0008) / max(lum(s[i]), 1e-5)); R /= w; Vo /= w; }
void main(){ float d = texture(tD, uv).r; vec3 c = texture(tH, uv).rgb; float z = linZ(d); vec3 rf, vo; up(d < 1. ? z : 1e4, rf, vo); if(d < 1.) c += rf; vec3 w = wpos(uv, min(d, .99999)); vec4 f = fogAt(w); if(d >= 1.) f.a = 0.; if(uS0.w > .003){ vec3 rd = normalize(w - cam.xyz); vec3 hz = uS3.rgb * uS0.w * pow(max(dot(rd, uS2.xyz), 0.), 7.) * .16; /* the mist glows towards the light: on the last of the ground and on the sky just over it alike, or the land ends in a line */ if(d >= 1.) f.rgb = mix(f.rgb + hz, sky(rd), uS0.w * smoothstep(-.02, .12, rd.y)); else f.rgb += hz * (1. - f.a); } c = c * f.a + f.rgb * (1. - f.a); c += vo; o = vec4(min(fit(c), vec3(6e4)), 1.); }`;

// ---------------------------------------------------------------- transparents
S.fxV = H + COMMON + `layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC; out vec2 vU; out vec4 vC; flat out vec4 vB; out vec3 vW; flat out int vK;
uniform sampler2D tD, tG1; uniform sampler2DArrayShadow tShC; uniform vec4 fA[8], fB[8], fC[8], fD[8]; uniform mat4 fM[4]; uniform int fN;
// every drop, mote and puff is lit by the lamps around it, and only where their light really reaches
vec3 lamps(vec3 p, float fw){ vec3 s = vec3(0.), e = normalize(cam.xyz - p); for(int i = 0; i < fN; i++){ vec3 d = fA[i].xyz - p; float r2 = dot(d, d), r = sqrt(r2); if(r > fA[i].w) continue; vec3 l = d / r; float x = r / fA[i].w, w = 1. - x * x * x * x, a = w * w / (r2 + .5); int ty = int(fD[i].y); if(ty == 0){ float k = smoothstep(fC[i].w, fD[i].x, dot(-l, fC[i].xyz)); a *= k * k * (3. - 2. * k); } else if(ty == 3) a *= max(dot(-l, fC[i].xyz), 0.); if(a <= 0.) continue;
  int sl = int(fB[i].w); if(sl >= 0){ vec4 c = fM[sl] * vec4(p, 1.); vec3 u = c.xyz / c.w * .5 + .5; if(u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) a *= texture(tShC, vec4(u.xy, float(sl), u.z - .00005)); }
  s += fB[i].rgb * a * mix(1., .55 + 1.5 * pow(max(dot(-l, e), 0.), 5.), fw); } return s / (1. + .22 * max(s.r, max(s.g, s.b))); }
// A: pos, size | B: axis/vel xyz, kind | C: colour, alpha
void main(){ int id = gl_VertexID; vec2 q = vec2(id == 1 || id == 2 || id == 4 ? 1. : -1., id == 2 || id == 4 || id == 5 ? 1. : -1.); vU = q; vC = aC; vB = aB; vK = int(floor(aB.w)); vec3 R = vec3(V[0][0], V[1][0], V[2][0]), U = vec3(V[0][1], V[1][1], V[2][1]); vec3 p = aA.xyz;
  if(vK == 1){ vec3 d = aB.xyz; float l = length(d); d /= l; vec3 s = normalize(cross(d, p - cam.xyz)); p += d * q.y * l * .5 + s * q.x * aA.w; } // streak
  else { float a = aB.x; vec2 r = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); p += (R * r.x + U * r.y) * aA.w; }
  if(vK == 4){ vec4 c = VPj * vec4(aA.xyz, 1.); vec2 u = c.xy / c.w * .5 + .5; bool ok = c.w > .2 && u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.; if(ok && aB.z < .5) ok = abs(linZ(textureLod(tD, u, 0.).r) - c.w) < .30 && octD(textureLod(tG1, u, 0.).xy).y > .6; if(!ok){ gl_Position = vec4(2., 2., 2., 1.); return; } p = aA.xyz + (R * q.x + vec3(0., 1., 0.) * (q.y * .5 + .5) * 1.1) * aA.w; }
  if(vK != 3 && max(aC.r, max(aC.g, aC.b)) < .6) vC.rgb = aC.rgb * ((ambHi.rgb * 3.2 + .22) + lamps(vK == 1 || vK == 4 ? aA.xyz : p, vK == 2 ? .5 : 1.) * (vK == 2 ? .8 : 1.6));
  vW = p; gl_Position = VPj * vec4(p, 1.); }`;
S.fxF = H + COMMON + NOISE + FOG + `in vec2 vU; in vec4 vC; flat in vec4 vB; in vec3 vW; flat in int vK; out vec4 o; uniform sampler2D tD;
void main(){ float a = vC.a; float z = linZ(texelFetch(tD, ivec2(gl_FragCoord.xy), 0).r), mz = linZ(gl_FragCoord.z); float soft = 1.;
  if(vK == 0){ a *= smoothstep(1., .1, length(vU)); soft = .06; } else if(vK == 1){ a *= (1. - vU.x * vU.x) * smoothstep(1., .3, abs(vU.y)); soft = .05; }
  else if(vK == 2){ float r = length(vU); float n = texture(tNoise, vU * .16 + vB.yz).r * .65 + texture(tNoise, vU * .41 + vB.zy).r * .35; a *= smoothstep(1., .15, r) * smoothstep(.22, .72, n); soft = .7; } // smoke
  else if(vK == 3){ a *= exp(-dot(vU, vU) * 5.) ; soft = .3; } // glow
  else if(vK == 4){ float t = vB.x, m = 0.; vec2 q = vec2(vU.x, vU.y * .5 + .5); for(int i = 0; i < 6; i++){ float h = fract(sin(vB.y * 91.7 + float(i) * 12.99) * 43758.5), k = fract(h * 37.1), sx = (float(i) + .5) / 3. - 1.; vec2 c = vec2(sx * (.25 + .75 * t) * (.6 + .4 * h), (3.2 + k) * t * (1. - t) * (.55 + .45 * h) * (1. - .45 * sx * sx)); vec2 d = (q - c) / vec2(.055, .10); m += exp(-dot(d, d)) * (.35 + .65 * k); } vec2 g = vec2(abs(vU.x) - t * .8, q.y * 3.) / vec2(.22, .30); m += exp(-dot(g, g)) * .28; a *= min(m, 1.) * (1. - t); soft = .02; z += .12; } // a drop breaking on the ground
  a *= clamp((z - mz) / soft, 0., 1.); if(a < .002) discard; vec4 f = fogAt(vW); if(vK == 3 || vK == 0 || vK == 4) { o = vec4(vC.rgb * a * f.a, 0.); } else o = vec4(vC.rgb * a * f.a + f.rgb * (1. - f.a) * a * .5, a * (vK == 2 ? 1. : .35)); o = fit(o); }`;
S.watV = H + COMMON + `layout(location=0) in vec3 aP; layout(location=2) in vec2 aU; uniform mat4 uM; out vec3 vW; out vec2 vU; void main(){ vec4 w = uM * vec4(aP, 1.); vW = w.xyz; vU = aU; gl_Position = VPj * w; }`;
S.watF = H + COMMON + NOISE + FOG + `in vec3 vW; in vec2 vU; out vec4 o; uniform sampler2D tD, tH, tVo; uniform vec4 uCol, uW; uniform vec4 uRp[12]; uniform vec4 uLt[4]; uniform vec4 uLc[4]; uniform vec4 uLd[4]; // uW: kind, amp, flow, opacity
float hgt(vec2 p){ float t = tm.x; float h = (texture(tNoise, p * .045 + vec2(t * .011 * uW.z, t * .007)).g + texture(tNoise, p * .11 - vec2(t * .013, -t * .010 * uW.z)).g * .5 + texture(tNoise, p * .29 + t * .017).g * .22) * uW.y; for(int i = 0; i < 12; i++){ vec4 r = uRp[i]; if(r.w <= 0.) continue; float d = length(p - r.xy), a = r.z; float x = d - a * 1.25; h += r.w * sin(x * 16.) * exp(-x * x * 5.) * exp(-a * 1.6) * .030; } return h; }
void main(){ float zS = linZ(texelFetch(tD, ivec2(gl_FragCoord.xy), 0).r), z = linZ(gl_FragCoord.z); vec2 uv = gl_FragCoord.xy * scr.zw; vec3 v = normalize(vW - cam.xyz);
  if(uW.x < .5){ // water surface
    float px = max(length(dFdx(vW.xz)), length(dFdy(vW.xz))), e = clamp(px * 1.5, .14, .8); float h = hgt(vW.xz); vec3 n = normalize(vec3(h - hgt(vW.xz + vec2(e, 0.)), e, h - hgt(vW.xz + vec2(0., e)))); vec3 nx = dFdx(n), ny = dFdy(n); float sh_ = 1. / (1. / 200. + min(.5 * (dot(nx, nx) + dot(ny, ny)), .12)); bool under = cam.y < vW.y; if(under) n = -n;
    float dep = max(zS - z, 0.); vec2 ru = uv + n.xz * vec2(1., -1.) * .055 * min(dep * 1.5, 1.); float z2 = linZ(texture(tD, ru).r); if(z2 < z) { ru = uv; z2 = zS; } dep = max(z2 - z, 0.); vec3 ref = texture(tH, ru).rgb; vec3 T = exp(-dep * uCol.a * vec3(1.35, 1., .92)); vec3 c = ref * T + uCol.rgb * (1. - T);
    float F = .03 + .97 * pow(1. - clamp(abs(dot(v, n)), 0., 1.), 5.); vec3 R = reflect(v, n); if(!under) R.y = abs(R.y); vec3 rc = mix(fogA.rgb, fogB.rgb, clamp(R.y * 1.5, 0., 1.)) * .9; float t = .12, st = .16, pt = 0.; 
    for(int i = 0; i < 22; i++){ vec4 q = VPj * vec4(vW + R * t, 1.); if(q.w < .05) break; vec2 s = q.xy / q.w * .5 + .5; if(s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1.) break; float dz = q.w - linZ(textureLod(tD, s, 0.).r); if(dz > 0. && dz < st * 2.5 + .1){ vec2 ed = smoothstep(vec2(0.), vec2(.1), s) * smoothstep(vec2(1.), vec2(.9), s); rc = mix(rc, min(textureLod(tH, s, 0.).rgb, vec3(6.)), ed.x * ed.y); break; } pt = t; t += st; st *= 1.25; }
    c = mix(c, rc, F); for(int i = 0; i < 4; i++){ vec3 l = uLt[i].xyz - vW; float r2 = dot(l, l); if(uLt[i].w <= 0. || r2 > uLt[i].w * uLt[i].w) continue; vec3 ld = l / sqrt(r2), hh = normalize(ld - v); float cone = uLd[i].w > -1. ? smoothstep(uLd[i].w, mix(uLd[i].w, 1., .5), dot(-ld, uLd[i].xyz)) : 1.; c += min(uLc[i].rgb * cone * pow(max(dot(n, hh), 0.), sh_) * 6. * (sh_ / 420.) / (r2 + 1.) * (F + .05), vec3(.24)); }
    float foam = smoothstep(.10, .0, zS - z) * smoothstep(.45, .75, texture(tNoise, vW.xz * .7 + n.xz).r); c += foam * uCol.rgb * 2.5; vec4 f = fogAt(vW); o = vec4(c * f.a + f.rgb * (1. - f.a) + texture(tVo, uv).rgb * (1. - T * (1. - F)), 1.); } // the lit air in front of the water stays in front of it
  else if(uW.x < 1.5){ // glass sheet: grime, reflection, slight tint
    vec2 q = vec2(vW.x + vW.z, vW.y); float g = texture(tNoise, q * .19).r * .6 + texture(tNoise, vec2(q.x * .7, q.y * .06)).r * .5; float edge = smoothstep(.12, .0, min(min(vU.x, 1. - vU.x), min(vU.y, 1. - vU.y))); g = smoothstep(.45, .95, g + edge * .5) * uW.y; float F = .04 + .6 * pow(1. - abs(dot(v, normalize(cross(dFdx(vW), dFdy(vW))))), 4.); vec4 f = fogAt(vW); vec3 c = uCol.rgb * (g + F * .8) ; float a = clamp(g * .75 + F * .35 + uW.w, 0., 1.); o = vec4((c * f.a + f.rgb * (1. - f.a)) * a, a); }
  else if(uW.x < 2.5){ // falling water column
    float t = tm.x; vec2 q = vec2(vU.x, vU.y * uW.y); float n = texture(tNoise, vec2(q.x * .45 + .1, q.y * .035 + t * .42)).r * .6 + texture(tNoise, vec2(q.x * 1.6, q.y * .09 + t * .73)).r * .55; float a = smoothstep(.52, .95, n) * smoothstep(0., .22, vU.x) * smoothstep(1., .78, vU.x) * smoothstep(0., .04, vU.y) * uW.w; a *= clamp((zS - z) / .15, 0., 1.); vec4 f = fogAt(vW); o = vec4(uCol.rgb * a * f.a, a * .4); }
  else if(uW.x > 3.5){ // cut face of a body of water: murk by distance travelled, light sinking from above, bright meniscus
    float wob = (texture(tNoise, vec2(vW.x * .09 + tm.x * .02, tm.x * .013)).g - .5) * .05 * uW.z, y = vU.y - wob; if(y > 0.) discard; float d = clamp(zS - z, 0., 34.), T = exp(-d * uCol.a); float sh = texture(tNoise, vec2(vW.x * .055 + y * .022 + tm.x * .006, tm.x * .011)).r * texture(tNoise, vec2(vW.x * .13 + y * .05 - tm.x * .009, .4 + tm.x * .008)).r; float up = exp(y * .30); vec3 c = uCol.rgb * (.45 + 1.5 * up + uW.y * up * smoothstep(.12, .5, sh) * 3.); float ln = smoothstep(-.030, -.004, y); vec4 f = fogAt(vW); float a = clamp(1. - T + ln * .55, 0., 1.); o = vec4(((c * (1. - T) + uCol.rgb * ln * 5.) * f.a + f.rgb * (1. - f.a) * a), a); }
  else { // light card: glow plane for windows
    vec2 q = vU * 2. - 1.; float a = pow(max(0., 1. - dot(q, q)), 2.) * uW.w * clamp((zS - z) / max(.8, z * .07), 0., 1.); o = vec4(uCol.rgb * a, 0.); } o = fit(o); }`;

// ---------------------------------------------------------------- resolve + post
S.taaF = H + COMMON + `in vec2 uv; out vec4 o; uniform sampler2D tC, tHs, tG2, tD; uniform float uReset;
vec3 T(vec3 c){ return c / (1. + lum(c)); } vec3 I(vec3 c){ return c / max(1. - lum(c), 1e-3); }
vec3 Y(vec3 c){ return vec3(dot(c, vec3(.25, .5, .25)), dot(c, vec3(.5, 0., -.5)), dot(c, vec3(-.25, .5, -.25))); } vec3 iY(vec3 c){ return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
vec3 cr(vec2 u){ vec2 r = scr.xy, p = u * r, c = floor(p - .5) + .5, f = p - c; vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w12 = w1 + w2; vec2 a = (c - 1.) / r, b = (c + w2 / w12) / r, d = (c + 2.) / r;
  vec4 s = vec4(texture(tHs, vec2(b.x, a.y)).rgb, 1.) * w12.x * w0.y + vec4(texture(tHs, vec2(a.x, b.y)).rgb, 1.) * w0.x * w12.y + vec4(texture(tHs, b).rgb, 1.) * w12.x * w12.y + vec4(texture(tHs, vec2(d.x, b.y)).rgb, 1.) * w3.x * w12.y + vec4(texture(tHs, vec2(b.x, d.y)).rgb, 1.) * w12.x * w3.y; return max(s.rgb / s.a, vec3(0.)); }
void main(){ vec2 px = scr.zw; vec3 m1 = vec3(0.), m2 = vec3(0.), c = vec3(0.); float zb = 1e9; vec2 zo = vec2(0.); float wS = 0.; vec3 cS = vec3(0.);
  for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){ vec2 of = vec2(x, y); vec3 s = Y(T(max(texture(tC, uv + of * px).rgb, vec3(0.)))); m1 += s; m2 += s * s; float w = exp(-dot(of, of) * 1.9); cS += s * w; wS += w; float d = texture(tD, uv + of * px).r; if(d < zb){ zb = d; zo = of; } }
  c = cS / wS; m1 /= 9.; m2 = sqrt(max(m2 / 9. - m1 * m1, vec3(0.))); vec2 vel = texture(tG2, uv + zo * px).xy; vec3 wp = wpos(uv + zo * px, min(zb, .99999)); vec4 q0 = VP * vec4(wp, 1.), q1 = pVP * vec4(wp, 1.); vec2 cv = (q0.xy / q0.w - q1.xy / q1.w) * .5; if(zb >= 1.) vel = cv;
  float mv = smoothstep(.3, .9, length((vel - cv) * scr.xy)); // alpha remembers what moved by itself: where that has just left, history is worthless
  vec2 hu = uv - vel; if(uReset > .5 || hu.x < 0. || hu.x > 1. || hu.y < 0. || hu.y > 1.){ o = vec4(max(I(iY(c)), vec3(0.)), mv); return; }
  vec3 h = Y(T(cr(hu))); vec3 lo = m1 - m2 * 1.25, hi = m1 + m2 * 1.25; vec3 e = (hi - lo) * .5 + 1e-4, ce = (hi + lo) * .5, k = (h - ce) / e; float mx = max(abs(k.x), max(abs(k.y), abs(k.z))); if(mx > 1.) h = ce + (h - ce) / mx;
  float sp = length(vel * scr.xy); float al = mix(.055, .16, clamp(sp / 24., 0., 1.)); al = max(al, .55 * clamp(texture(tHs, hu).a * 1.5 - mv * 1.5, 0., 1.)); o = vec4(max(I(iY(mix(h, c, al))), vec3(0.)), mv); o = fit(o); }`;
S.downF = H + `in vec2 uv; out vec4 o; uniform sampler2D tX; uniform vec4 uP; void main(){ vec2 p = 1. / vec2(textureSize(tX, 0)); vec3 a = texture(tX, uv).rgb * 4.; if(uP.x > 0.){ float w = 4. / (1. + max(a.r, max(a.g, a.b)) * .25), s = w; a *= w * .25; for(int i = 0; i < 4; i++){ vec3 q = texture(tX, uv + p * vec2((i & 1) * 2 - 1, (i & 2) - 1)).rgb; float k = 1. / (1. + max(q.r, max(q.g, q.b))); a += q * k; s += k; } a /= s; } else { a += texture(tX, uv + p * vec2(1., 1.)).rgb + texture(tX, uv + p * vec2(-1., 1.)).rgb + texture(tX, uv + p * vec2(1., -1.)).rgb + texture(tX, uv - p).rgb; a /= 8.; } if(uP.x > 0.){ float l = dot(a, vec3(.3, .6, .1)); a *= smoothstep(uP.x, uP.y, l) * .85 + .15; a = min(a, vec3(30.)); } o = vec4(a, 1.); }`;
S.upF = H + `in vec2 uv; out vec4 o; uniform sampler2D tX; uniform vec4 uP; void main(){ vec2 p = uP.x / vec2(textureSize(tX, 0)); vec3 a = texture(tX, uv).rgb * 4.; for(int i = 0; i < 4; i++){ vec2 d = vec2(i < 2 ? 1. : -1., (i & 1) == 0 ? 1. : -1.); a += texture(tX, uv + p * d).rgb; a += texture(tX, uv + p * (i < 2 ? vec2(d.y * 1.4, 0.) : vec2(0., d.y * 1.4))).rgb * 2.; } o = vec4(a / 16. * uP.y, 1.); }`;
S.dofF = H + COMMON + `in vec2 uv; out vec4 o; uniform sampler2D tC, tD; float coc(float z){ float f = foc.x; float s = z > f ? (z - f - 3.) / z : (f - 1.6 - z) / z * 1.7; return clamp(s, 0., 1.) * foc.y; }
void main(){ float z = 1e9, c0 = 0.; for(int i = 0; i < 4; i++){ float q = linZ(texture(tD, uv + (vec2(i & 1, i >> 1) - .5) * scr.zw).r); z = min(z, q); c0 += coc(q) * .25; } /* four real pixels under this one: with only one of them the line between sharp and soft trembles with the jitter of the depth */ float a = ign(gl_FragCoord.xy) * 6.283; vec3 s = texture(tC, uv).rgb; float w = 1.; float mx = foc.y; for(int i = 0; i < 20; i++){ vec2 u = uv + vogel(i, 20., a) * mx * vec2(1. / foc.w, 1.) * .012; float zz = linZ(texture(tD, u).r), c = coc(zz); float r = sqrt((float(i) + .5) / 20.) * mx; float e = .27 * mx + .001, cc = zz < z - .4 ? c : min(c, c0), k = cc < .003 ? 0. : smoothstep(r - e, r + e, cc); s += min(texture(tC, u).rgb, vec3(12.)) * k; w += k; } o = vec4(s / w, clamp(max(c0, (w - 1.) / 20.) * 2.5, 0., 1.)); }`;
S.finF = H + COMMON + `in vec2 uv; out vec4 o; uniform sampler2D tC, tBl, tDo, tRn; uniform float uRn; uniform vec4 uG0, uG1, uG2, uFd; // G0 lift/tint shadows, G1 highlights tint + sat, G2 vignette, grain, contrast, sharpen ; Fd fade rgb+a
vec3 tone(vec3 x){ x *= misc.w; vec3 a = x * (2.51 * x + .03), b = x * (2.43 * x + .59) + .14; return clamp(a / b, 0., 1.); }
void main(){ vec2 q = uv - .5, px = scr.zw; vec2 ca = q * dot(q, q) * .0035; vec3 c; c.r = texture(tC, uv + ca).r; c.g = texture(tC, uv).g; c.b = texture(tC, uv - ca).b; vec3 bl = (texture(tC, uv + vec2(px.x, 0.)).rgb + texture(tC, uv - vec2(px.x, 0.)).rgb + texture(tC, uv + vec2(0., px.y)).rgb + texture(tC, uv - vec2(0., px.y)).rgb) * .25; vec3 sh = c - bl; c += clamp(sh, -.25 * c, .25 * c + .01) * uG2.w; vec4 df = texture(tDo, uv); c = mix(c, df.rgb, smoothstep(.05, .6, df.a));
  if(uRn > 0.){ vec4 rn = texture(tRn, uv); c = c * (1. - rn.a) + rn.rgb; } c = max(c, 0.) + texture(tBl, uv).rgb * .10; float vg = 1. - uG2.x * smoothstep(.18, .95, length(q * vec2(foc.w * .62, 1.)) * 1.25); c *= vg; c = tone(c); c = pow(c, vec3(1. / 2.2));
  float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, uG1.a); c = mix(c, c * c * (3. - 2. * c), uG2.z); c = c * mix(vec3(1.), uG1.rgb, smoothstep(.1, .8, l)) + uG0.rgb * (1. - smoothstep(0., .45, l));
  float n1 = hash(gl_FragCoord.xy, 0.), n2 = hash(gl_FragCoord.xy, 2.); float gr = (n1 + n2 - 1.); c += gr * uG2.y * .8 * (.35 + .65 * (1. - l)); c = mix(c, uFd.rgb, uFd.a); c += (n1 + n2 - 1.) / 255.; o = vec4(c, 1.); }`;
S.blitF = H + `in vec2 uv; out vec4 o; uniform sampler2D tX; void main(){ o = texture(tX, uv); }`;

// ---------------------------------------------------------------- sums that cannot go wrong
// A graphics card answers NaN to the root or the power of something a hair below zero, and 1 - dot(n, v) is that whenever rounding says so. One such pixel, read
// back by the bounced light, turns the whole world black within half a second; the sky stays. The software renderer this is tested on answers with a small number
// instead and shows nothing. So no shader calls these functions by themselves: every pow, sqrt, acos and normalize written above becomes the guarded one here.
// globalThis.hardMath (dev/hard.cjs): 1 = pow answers as a real card does, 2 = the same with the guards taken away, to see that the test still finds it
const hard = globalThis.hardMath || 0, G = hard > 1 ? 0 : 1, NAN = 'uintBitsToFloat(0x7fc00000u)', SAFE = `
bool bad(float x){ return (floatBitsToUint(x) & 0x7f800000u) == 0x7f800000u; } // by its bits: some compilers take isnan(x) and x != x out again
vec3 fit(vec3 c){ return ${G ? 'bad(c.x) || bad(c.y) || bad(c.z) ? vec3(0.) : ' : ''}c; }
vec4 fit(vec4 c){ return ${G ? 'bad(c.x) || bad(c.y) || bad(c.z) || bad(c.w) ? vec4(0.) : ' : ''}c; }
float rawPow(float x, float y){ return ${hard ? `x < 0. ? ${NAN} : ` : ''}pow(x, y); }
float Pow(float x, float y){ return rawPow(${G ? 'max(x, 0.)' : 'x'}, y); }
vec3 Pow(vec3 x, vec3 y){ return vec3(Pow(x.x, y.x), Pow(x.y, y.y), Pow(x.z, y.z)); }
float Sqrt(float x){ return sqrt(${G ? 'max(x, 0.)' : 'x'}); } vec3 Sqrt(vec3 x){ return sqrt(${G ? 'max(x, 0.)' : 'x'}); }
float Acos(float x){ return acos(${G ? 'clamp(x, -1., 1.)' : 'x'}); }
vec2 Normalize(vec2 v){ return ${G ? 'v / sqrt(max(dot(v, v), 1e-30))' : 'normalize(v)'}; } vec3 Normalize(vec3 v){ return ${G ? 'v / sqrt(max(dot(v, v), 1e-30))' : 'normalize(v)'}; }
`;
for (const k in S) S[k] = H + SAFE + S[k].slice(H.length).replace(/\b(pow|sqrt|acos|normalize)\(/g, (_, f) => f[0].toUpperCase() + f.slice(1) + '(');
