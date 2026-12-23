// All GLSL for the school. Light units: sky radiance ~ 1, baked values are irradiance / pi.
export const SUN = { dir: [0.4378, 0.2425, 0.8658], col: [11 * .74 / Math.PI, 8.6 * .74 / Math.PI, 5.7 * .74 / Math.PI] };
const HEAD = `precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
#define PI 3.14159265
`;
const SUNMAP = `
const vec3 S = vec3(0.4378, 0.2425, 0.8658);          // towards the sun
const vec3 SUNC = vec3(${SUN.col.map(v => v.toFixed(4)).join(',')});
uniform sampler2DShadow tSun; uniform sampler2D tSunZ;
// The shadow map is the image of the building as the sun sees it, sheared so that the south facade fills it exactly.
vec3 sunUV(vec3 p) { float t = (p.z - 9.55) / S.z; return vec3((p.x - S.x * t + 1.0) / 60.0, (p.y - S.y * t + 0.6) / 7.6, (46.0 - p.z) / 54.0); }
`;
const SHADOW = SUNMAP + `
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float sunVis(vec3 p, vec3 n) {
  vec3 q = sunUV(p + n * 0.012 + S * 0.012);
  if (any(lessThan(q.xy, vec2(0.0))) || any(greaterThan(q.xy, vec2(1.0)))) return OUTSIDE;
#ifdef FASTSUN
  return texture(tSun, q);
#else
  // Two layers. Everything further than D from the surface is treated as sitting at the window, whose penumbra is known exactly;
  // what is closer (a book, a chair, wall bars) casts a nearly sharp contact shadow. No blocker search, so no grain.
  vec2 rp = -n.xy * S.z / max(dot(n, S), 0.04), px = vec2(1.0 / 60.0, 1.0 / 7.6);   // rp: the receiver's own plane under a shadow-map offset, so a desk in low sun does not shade itself
  float dw = max(9.9 - p.z, 0.0), D = clamp(dw * 0.6, 0.06, 1.2), rad = clamp(dw / S.z * 0.0062, 0.004, 0.09), far = 0.0, a = (ign(gl_FragCoord.xy) - 0.5) * 0.4; vec2 e = vec2(cos(a), sin(a));
  for (int i = 0; i < SUNTAPS; i++) { float r = rad * sqrt((float(i) + 0.5) / float(SUNTAPS)), t = float(i) * 2.39996; vec2 o = r * vec2(cos(t) * e.x - sin(t) * e.y, cos(t) * e.y + sin(t) * e.x); far += texture(tSun, vec3(q.xy + o * px, q.z - (D + clamp(dot(rp, o), -0.8, 0.8)) / 54.0)); }
  far /= float(SUNTAPS); if (far <= 0.0) return 0.0;
  ivec2 ts = textureSize(tSunZ, 0); vec2 tx = 1.0 / vec2(ts), f = q.xy * vec2(ts) - 0.5, b = floor(f); f -= b; float near = 0.0;
  for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) { vec2 c = b + vec2(x, y), w = vec2(x < 0 ? 1.0 - f.x : x > 1 ? f.x : 1.0, y < 0 ? 1.0 - f.y : y > 1 ? f.y : 1.0); float z = texelFetch(tSunZ, clamp(ivec2(c), ivec2(0), ts - 1), 0).r - p.z - clamp(dot(rp, ((c + 0.5) * tx - q.xy) / px), -0.8, 0.8); near += step(0.035, z) * step(z, D) * w.x * w.y; }
  return far * (1.0 - near / 9.0);
#endif
}
`;
const PBR = `
uniform vec3 uCam; uniform float uExp, uFlick, uExt, uTime; uniform vec2 uRes;
uniform sampler2DArray tProbe; uniform vec4 uPr[47]; uniform ivec2 uCellPr; uniform vec3 uB0, uB1; uniform sampler2D tNoise;
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec4 enc(vec3 c, float a) { c = max(c * uExp, 0.0); return vec4(c / (1.0 + max(c.r, max(c.g, c.b))), a); }
vec2 octa(vec3 d) { d /= abs(d.x) + abs(d.y) + abs(d.z); if (d.y < 0.0) d.xz = (1.0 - abs(d.zx)) * vec2(d.x < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0); return d.xz * 0.5 + 0.5; }
vec3 probeAt(vec3 p, vec3 R, float lod, int i) {
  vec3 r = R + vec3(equal(R, vec3(0.0))) * 1e-5, t = max((uB0 - p) / r, (uB1 - p) / r); vec3 h = p + R * max(min(t.x, min(t.y, t.z)), 0.1) - uPr[i].xyz;
  float L = min(lod, 3.99), s = 128.0 / exp2(floor(L)); vec2 u = octa(normalize(h)); u = clamp(u, 0.5 / (s * 0.5), 1.0 - 0.5 / (s * 0.5)); return textureLod(tProbe, vec3(u, float(i)), L).rgb;
}
vec3 probe(vec3 p, vec3 R, float rough) {
  float lod = 4.0 * pow(clamp((rough - 0.08) / 0.77, 0.0, 1.0), 0.62); int a = uCellPr.x, b = a; float da = 1e9, db = 1e9;
  for (int i = uCellPr.x; i < uCellPr.x + uCellPr.y; i++) { vec3 q = uPr[i].xyz - p; q.y *= 1.6; float d = dot(q, q); if (d < da) { db = da; b = a; da = d; a = i; } else if (d < db) { db = d; b = i; } }
  vec3 c = probeAt(p, R, lod, a);
#ifndef FASTSUN
  if (db < 1e8) { float w = sqrt(da) / (sqrt(da) + sqrt(db)); w = smoothstep(0.15, 0.5, w) * 0.5; if (w > 0.01) c = mix(c, probeAt(p, R, lod, b), w); }
#endif
  return c;
}
vec2 envBRDF(float r, float nv) { vec4 q = r * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04); float a = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y; return vec2(-1.04, 1.04) * a + q.zw; }
float ggx(vec3 n, vec3 v, vec3 l, float r) { vec3 h = normalize(v + l); float a = max(r * r, 0.004), nh = max(dot(n, h), 0.0), nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 0.02), d = nh * nh * (a * a - 1.0) + 1.0, k = a * 0.5; return min(a * a / (d * d) / 4.0 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k)), 60.0) * nl; }
`;
export const ARCH_VS = HEAD + `
in vec3 position; in vec4 aN, aT; in vec2 uv, uv2; in vec4 aC; in vec2 aS;
uniform mat4 viewMatrix, projectionMatrix;
centroid out vec3 vP; centroid out vec2 vU, vL; flat out vec3 vN, vT, vC; flat out float vLay, vPage, vRot; flat out vec2 vS;
void main() { vP = position; vN = aN.xyz; vRot = aN.w; vT = aT.xyz; vPage = floor(aT.w * 127.0 + 0.5); vU = uv; vL = uv2; vC = pow(aC.rgb / 255.0, vec3(2.2)); vLay = aC.a; vS = aS; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
export const ARCH_FS = HEAD + `
centroid in vec3 vP; centroid in vec2 vU, vL; flat in vec3 vN, vT, vC; flat in float vLay, vPage, vRot; flat in vec2 vS; out vec4 o;
uniform sampler2DArray tAlb, tNrm, tLight, tDir, tArt; uniform sampler2D tRefl; uniform float uPlane, uReflOn, uReflK;
` + SHADOW + PBR + `
// how each layer may be shuffled to hide tiling: 0 = freely, n = in n-ths of the tile, -1 = never
const float Q[17] = float[17](0.,0.,0.,0.,0.,0.,0.,-1.,-1.,6.,-1.,-1.,4.,0.,0.,-1.,-1.);
void main() {
  vec3 N = vN, V = normalize(uCam - vP); float dist = length(uCam - vP); vec3 alb; vec3 nt = vec3(0.0, 0.0, 1.0); float rough, F0 = 0.04, alpha = 1.0;
  vec2 wp = abs(N.y) > 0.5 ? vP.xz : vec2(vP.x + vP.z, vP.y); vec4 m1 = texture(tNoise, wp * 0.117), m2 = texture(tNoise, wp * 0.61 + 0.37);
#ifdef DECAL
  vec4 a = texture(tArt, vec3(vU, vLay)); alpha = clamp((a.a - 0.008) / 0.992, 0.0, 1.0) * vRot; if (alpha < 0.012) discard; alb = a.rgb * vC; rough = 0.55; F0 = 0.035;
#else
  vec2 dx = dFdx(vU), dy = dFdy(vU); vec4 a, b; int li = int(vLay + 0.5); float q = Q[li];
#ifndef FASTSUN
  if (q > -0.5) {
    float k = texture(tNoise, vU * 0.043 + vLay * 0.13).r * 9.0, f = fract(k), i = floor(k); vec2 oa = sin(vec2(3.0, 7.0) * i) * 4.0, ob = sin(vec2(3.0, 7.0) * (i + 1.0)) * 4.0; if (q > 0.5) { oa = floor(oa * q) / q; ob = floor(ob * q) / q; }
    vec4 a0 = textureGrad(tAlb, vec3(vU + oa, vLay), dx, dy), a1 = textureGrad(tAlb, vec3(vU + ob, vLay), dx, dy); float w = smoothstep(0.25, 0.75, f - 0.5 * dot(a0.rgb - a1.rgb, vec3(0.6))); a = mix(a0, a1, w);
    b = mix(textureGrad(tNrm, vec3(vU + oa, vLay), dx, dy), textureGrad(tNrm, vec3(vU + ob, vLay), dx, dy), w);
  } else
#endif
  { a = texture(tAlb, vec3(vU, vLay)); b = texture(tNrm, vec3(vU, vLay)); }
  float m = clamp((a.a - 0.03) / 0.97, 0.0, 1.0); alb = a.rgb * mix(vec3(1.0), vC / 0.6119, m);
  vec2 nn = b.rg * 2.0 - 1.0; nn = vRot > 0.5 ? nn.yx : vec2(nn.x, -nn.y); rough = b.b;
  alb *= 0.86 + 0.28 * m1.r; alb *= 0.95 + 0.10 * m2.g; rough = clamp(rough * (0.82 + 0.42 * m1.g) , 0.07, 1.0);
  if (abs(N.y) < 0.5 && vP.y > -0.4) { float h = mod(vP.y + 0.0001, 3.6); float g = exp(-h * (5.0 + 5.0 * m2.r)) * (0.35 + 0.5 * m1.b); alb *= mix(vec3(1.0), vec3(0.62, 0.55, 0.46), g); rough = mix(rough, 0.8, g * 0.7); }
  if (N.y > 0.5 && li >= 5 && li <= 8) { rough *= mix(0.52, 0.95, smoothstep(0.35, 0.75, m1.b * 0.6 + m2.r * 0.4)); rough = clamp(rough, 0.09, 1.0); F0 = 0.055; nn *= 0.7; }
  nt = normalize(vec3(nn, sqrt(max(1.0 - dot(nn, nn), 0.05))));
#endif
  vec3 B = cross(N, vT), n = normalize(vT * nt.x + B * nt.y + N * nt.z);
  vec3 lc = texture(tLight, vec3(vL, vPage)).rgb, ld = texture(tDir, vec3(vL, vPage)).rgb; vec3 E = exp2(vS.x + vS.y * lc); vec2 ab = (ld.rg * 2.0 - 1.0) * 1.5;
  E *= clamp(nt.z + dot(ab, nt.xy), 0.12, 2.5) * (1.0 - clamp(ld.b - 0.01, 0.0, 1.0) * (1.0 - uFlick));
  float nl = dot(n, S), sh = 0.0; if (dot(N, S) > 0.0 && nl > 0.0) sh = sunVis(vP, N);
  vec3 c = alb * (E + SUNC * nl * sh); float nv = max(dot(n, V), 0.03);
#ifndef EXTERIOR
  vec3 R = reflect(-V, n); if (dot(R, N) < 0.02) R = normalize(R + N * (0.04 - dot(R, N))); vec2 eb = envBRDF(rough, nv); vec3 sp;
  float occ = clamp(lum(E) / (lum(probe(vP, N, 0.85)) + 1e-4), 0.0, 1.25);
#ifdef REFLECT
  if (uReflOn > 0.5 && N.y > 0.5 && abs(vP.y - uPlane) < 0.01) {
    // glossy lobe: narrow across the view, stretched along it, wider the higher the reflected object stands
    vec2 su = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uRes; float hh = min(textureLod(tRefl, su, 3.0).a, 3.4), vy = max(V.y, 0.05), al = rough * rough;
    su += vec2(nt.x, nt.y) * vec2(0.5, 1.0) * min(hh + 0.1, 1.5) / (dist + 1.0) * 0.5; float w = 1.7 * al * hh / (dist * vy + hh) * uRes.y; float lx = log2(1.0 + w * mix(0.35, 1.0, vy) * 0.5 * uReflK); vec4 s = vec4(0.0); float j = ign(gl_FragCoord.xy) - 0.5;
    for (int i = 0; i < 6; i++) { float t = (float(i) - 2.5 + j) / 3.0; s += textureLod(tRefl, su + vec2(0.0, t * w * 0.75 / uRes.y), clamp(lx, 0.0, 5.0)) * exp(-1.6 * t * t); } s /= max(s.a, 1e-4) * 0.0 + 3.55;
    vec3 r = s.rgb; sp = r / max(1.0 - max(r.r, max(r.g, r.b)), 0.004) / uExp;
  } else
#endif
  sp = probe(vP, R, rough) * occ;
  c += sp * (F0 * eb.x + eb.y);
  if (sh > 0.0) c += SUNC * PI * 0.25 * sh * ggx(n, V, S, max(rough, 0.12)) * 0.05 * (1.0 + 18.0 * pow(1.0 - max(dot(V, normalize(V + S)), 0.0), 5.0));
#else
  c *= uExt;
#endif
#ifdef DECAL
  o = enc(c, 1.0); o.a = alpha;
#else
  o = enc(c, clamp((vP.y - uPlane), 0.0, 8.0));
#endif
}`;
export const PROP_VS = HEAD + `
in vec3 position; in vec4 aN; in vec2 uv; in vec4 aC, aL, aD; uniform mat4 viewMatrix, projectionMatrix, modelMatrix;
centroid out vec3 vP, vN, vE, vD; centroid out vec2 vU; flat out vec3 vC; flat out float vLay; flat out int vF; out float vFl;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); mat3 M = mat3(modelMatrix); vP = w.xyz; vN = M * (aN.xyz / 127.0); vF = int(aN.w < 0.0 ? aN.w + 256.0 : aN.w); vU = uv; vC = pow(aC.rgb / 255.0, vec3(2.2)); vLay = aC.a; vE = aL.rgb / 255.0 * exp2(aL.a - 128.0); vD = M * (aD.xyz / 127.0 * 3.0); vFl = aD.w / 127.0; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const PROP_FS = HEAD + `
centroid in vec3 vP, vN, vE, vD; centroid in vec2 vU; flat in vec3 vC; flat in float vLay; flat in int vF; in float vFl; out vec4 o;
uniform sampler2DArray tAlb, tNrm, tArt; uniform float uPlane;
` + SHADOW + PBR + `
void main() {
  vec3 N = normalize(vN), V = normalize(uCam - vP); bool two = (vF & 32) != 0; if (!gl_FrontFacing) N = -N; vec3 alb, n = N; float rough, alpha = 1.0, metal = (vF & 1) != 0 ? 1.0 : 0.0, F0 = 0.04;
#ifdef ARTMAP
  vec4 a = texture(tArt, vec3(vU, vLay)); alb = a.rgb * vC; alpha = clamp((a.a - 0.008) / 0.992, 0.0, 1.0); rough = (vF & 64) != 0 ? 0.16 : 0.62;
#ifdef BLEND
  if (alpha < 0.012) discard;
  if ((vF & 96) == 96) { vec2 g = floor(vU * 2048.0 / 3.0); float r = fract(sin(dot(g, vec2(12.9898, 78.233)) + floor(dot(V, vec3(31.0, 17.0, 23.0))) * 1.7) * 43758.5453); alb *= 0.75 + 5.0 * step(0.93, r); }   // tinsel foil glitter
#endif
#else
  vec4 a = texture(tAlb, vec3(vU, vLay)); vec3 b = texture(tNrm, vec3(vU, vLay)).rgb; float m = clamp((a.a - 0.03) / 0.97, 0.0, 1.0); bool cut = (vF & 2) != 0;
  if (cut) { alb = a.rgb * vC; float w = fwidth(m); alpha = clamp((m - 0.45) / max(w, 1e-3) + 0.5, 0.0, 1.0); if (alpha < 0.05) discard; } else alb = a.rgb * mix(vec3(1.0), vC / 0.6119, m);
  rough = b.b; if ((vF & 64) != 0) rough *= 0.38; vec2 nn = b.rg * 2.0 - 1.0;
  vec3 dpx = dFdx(vP), dpy = dFdy(vP); vec2 dux = dFdx(vU), duy = dFdy(vU); vec3 p2 = cross(dpy, N), p1 = cross(N, dpx), T = p2 * dux.x + p1 * duy.x, B = p2 * dux.y + p1 * duy.y; float iv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  if (!gl_FrontFacing) nn = -nn; n = normalize(N + (T * nn.x - B * nn.y) * iv * (1.0 / max(sqrt(max(1.0 - dot(nn, nn), 0.0)), 0.3)));
  vec4 m1 = texture(tNoise, vP.xz * 0.9 + vP.y * 0.77); alb *= 0.88 + 0.24 * m1.g; rough = clamp(rough * (0.85 + 0.35 * m1.b), 0.06, 1.0); if (metal > 0.5) { rough = max(rough * 0.75, 0.10); }
#endif
  vec3 E = vE * clamp(1.0 + dot(n - N, N + vD), 0.15, 2.4) * (1.0 - clamp(vFl, 0.0, 1.0) * (1.0 - uFlick));
  float nl = dot(n, S), sh = 0.0; vec3 sun = vec3(0.0);
  if (nl > 0.0 && dot(N, S) > 0.0) { sh = sunVis(vP, N); sun = SUNC * nl * sh; } 
  if (two && metal < 0.5) { float back = max(dot(-N, S), 0.0); if (back > 0.0) sun += SUNC * back * sunVis(vP + S * 0.07, vec3(0.0)) * 0.42 * (0.5 + 0.8 * alb); else sun *= 0.72; }
  vec3 c = alb * (E + sun) * (1.0 - metal);
#ifndef EXTERIOR
  float nv = max(dot(n, V), 0.03); vec3 R = reflect(-V, n); vec2 eb = envBRDF(rough, nv); vec3 f0 = mix(vec3(F0), alb, metal); float occ = clamp(lum(E) / (lum(probe(vP, N, 0.85)) + 1e-4), 0.0, 1.2);
  c += probe(vP, R, rough) * occ * (f0 * eb.x + eb.y);
  if (sh > 0.0) c += SUNC * PI * 0.25 * sh * ggx(n, V, S, max(rough, 0.14)) * mix(vec3(0.05), alb, metal);
#endif
  if ((vF & 8) != 0) {
#ifdef ARTMAP
    c += alb * 1.15;
#else
    c = vec3(3.0, 2.95, 2.6) * ((vF & 128) != 0 ? 0.06 + 0.94 * uFlick : 1.0) * (0.75 + 0.35 * abs(dot(N, V)));
#endif
  }
#ifdef EXTERIOR
  c *= uExt;
#endif
#ifdef BLEND
  o = enc(c, 1.0); o.a = alpha;
#elif defined(A2C)
  o = enc(c, alpha);
#else
  o = enc(c, clamp((vP.y - uPlane), 0.0, 8.0));
#endif
}`;
export const GLASS_FS = HEAD + `
centroid in vec3 vP, vN, vE, vD; centroid in vec2 vU; flat in vec3 vC; flat in float vLay; flat in int vF; in float vFl; out vec4 o; uniform sampler2DArray tArt;
` + SHADOW + PBR + `
void main() {
  vec3 N = normalize(vN), V = normalize(uCam - vP); if (dot(N, V) < 0.0) N = -N; float d = 0.0; if ((vF & 4) != 0) { vec4 a = texture(tArt, vec3(vU, vLay)); d = a.a * lum(a.rgb); }
  float nv = max(dot(N, V), 0.02), F = 0.04 + 0.96 * pow(1.0 - nv, 5.0); vec3 R = reflect(-V, N); vec3 E = max(vE, vec3(0.0));
  float bl = max(dot(-N, S), 0.0) + 0.4 * max(dot(N, S), 0.0), ph = pow(max(dot(-V, S), 0.0), 6.0); float sh = bl > 0.0 ? sunVis(vP + S * 0.05, vec3(0.0)) : 0.0;
  vec3 dust = vec3(0.86, 0.84, 0.78) * (E * 0.9 + SUNC * sh * bl * (0.25 + 1.6 * ph)); vec3 c = dust * d + probe(vP, R, 0.10) * F * 1.6 * clamp(lum(E) * 8.0, 0.25, 1.0); float al = clamp(d + F, 0.0, 1.0); al = max(al, 0.02); o = enc(c / al, 1.0); o.a = al;
}`;
// ---- shadow map ----
export const SUN_VS = HEAD + `in vec3 position; in vec2 uv; in vec4 aC, aN; uniform mat4 modelMatrix; out vec2 vU; out float vZ; flat out float vLay; flat out int vF;
const vec3 S = vec3(0.4378, 0.2425, 0.8658);
void main() { vec3 p = (modelMatrix * vec4(position, 1.0)).xyz; float t = (p.z - 9.55) / S.z; vU = uv; vLay = aC.a; vF = int(aN.w < 0.0 ? aN.w + 256.0 : aN.w); vZ = p.z; gl_Position = vec4((p.x - S.x * t + 1.0) / 30.0 - 1.0, (p.y - S.y * t + 0.6) / 3.8 - 1.0, (46.0 - p.z) / 27.0 - 1.0, 1.0); }`;
export const SUN_FS = HEAD + `in vec2 vU; in float vZ; flat in float vLay; flat in int vF; out vec4 o; uniform sampler2DArray tAlb, tArt;
void main() {
#ifdef CUTOUT
  float a = 1.0; if ((vF & 2) != 0) a = (vF & 4) != 0 ? texture(tArt, vec3(vU, vLay)).a : texture(tAlb, vec3(vU, vLay)).a; if (a < 0.45) discard;
#endif
  o = vec4(vZ, 0.0, 0.0, 1.0); }`;
// ---- sky: hand-assembled winter panorama wrapped round the horizon ----
export const SKY_VS = HEAD + `in vec3 position; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uCam; out vec3 vD; void main() { vD = position; gl_Position = (projectionMatrix * viewMatrix * vec4(position * 100.0 + uCam, 1.0)).xyww; }`;
export const SKY_FS = HEAD + `in vec3 vD; out vec4 o; uniform sampler2D tPano; uniform float uExp, uExt;
void main() { vec3 d = normalize(vD); float e = degrees(asin(clamp(d.y, -1.0, 1.0))), u = fract(atan(d.x, -d.z) / 6.2831853 + PANO); vec3 c = textureLod(tPano, vec2(u, clamp((38.0 - e) / 42.0, 0.004, 0.996)), 0.0).rgb * 1.25; vec3 z = vec3(0.62, 0.80, 1.12); c = mix(c, z, smoothstep(24.0, 40.0, e)); vec3 S = vec3(0.4378, 0.2425, 0.8658); float s = max(dot(d, S), 0.0); c += vec3(1.0, 0.82, 0.58) * (0.5 * pow(s, 8.0) + 1.5 * pow(s, 90.0) + 60.0 * smoothstep(0.99990, 0.99996, s)); c *= uExt * uExp; o = vec4(c / (1.0 + max(c.r, max(c.g, c.b))), 8.0); }`;
// ---- post ----
export const FS_VS = HEAD + `in vec3 position; out vec2 vU; void main() { vU = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const DEC = `vec3 dec(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 0.004); }
`;
export const DOWN_FS = HEAD + DEC + `in vec2 vU; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float first;
void main() { vec3 s = vec3(0.0); float W = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 c = textureLod(t, vU + vec2(x, y) * px, 0.0).rgb; if (first > 0.5) c = min(dec(c), vec3(40.0)); float w = (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0) * (first > 0.5 ? 1.0 / (1.0 + max(c.r, max(c.g, c.b))) : 1.0); s += c * w; W += w; } o = vec4(s / W, 1.0); }`;
export const UP_FS = HEAD + `in vec2 vU; out vec4 o; uniform sampler2D t, u; uniform vec2 px; uniform float k; void main() { vec3 s = textureLod(u, vU, 0.0).rgb * 4.0; s += (textureLod(u, vU + vec2(px.x, 0), 0.0).rgb + textureLod(u, vU - vec2(px.x, 0), 0.0).rgb + textureLod(u, vU + vec2(0, px.y), 0.0).rgb + textureLod(u, vU - vec2(0, px.y), 0.0).rgb) * 2.0; s += textureLod(u, vU + px, 0.0).rgb + textureLod(u, vU - px, 0.0).rgb + textureLod(u, vU + px * vec2(1, -1), 0.0).rgb + textureLod(u, vU + px * vec2(-1, 1), 0.0).rgb; o = vec4(mix(textureLod(t, vU, 0.0).rgb, s / 16.0, k), 1.0); }`;
export const SHAFT_FS = HEAD + SUNMAP + `in vec2 vU; out vec4 o; uniform sampler2D tDepth, tNoise; uniform mat4 uInv; uniform vec3 uCam; uniform float uTime; uniform vec2 uZ;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  float d = texture(tDepth, vU).r; vec4 w = uInv * vec4(vU * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); vec3 p = w.xyz / w.w, r = p - uCam; float L = length(r); r /= L; float z = L; L = min(L, 26.0);
  vec3 q = r + vec3(equal(r, vec3(0.0))) * 1e-5, a = (vec3(-0.1, 0.0, -3.0) - uCam) / q, b = (vec3(58.3, 6.95, 9.9) - uCam) / q, lo = min(a, b), hi = max(a, b); float t0 = max(max(lo.x, max(lo.y, lo.z)), 0.0), t1 = min(min(hi.x, min(hi.y, hi.z)), L), s = 0.0;
  if (t1 > t0) { float st = (t1 - t0) / float(STEPS), t = t0 + st * ign(gl_FragCoord.xy); for (int i = 0; i < STEPS; i++) { vec3 x = uCam + r * t; vec3 k = sunUV(x); if (all(greaterThan(k.xy, vec2(0.0))) && all(lessThan(k.xy, vec2(1.0)))) { float n = texture(tNoise, x.xz * 0.16 + vec2(uTime * 0.006, x.y * 0.21)).r; s += texture(tSun, k) * (0.45 + 1.1 * n) * exp(-t * 0.03); } t += st; } s *= st; }
  float c = dot(r, S), g = 0.62, ph = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5) * 0.5 + 0.12; o = vec4(s * ph, z, 0.0, 1.0); }`;
export const BLUR_FS = HEAD + `in vec2 vU; out vec4 o; uniform sampler2D t; uniform vec2 px; void main() { vec2 c = textureLod(t, vU, 0.0).rg; float s = 0.0, W = 0.0; for (int i = -4; i <= 4; i++) { vec2 q = textureLod(t, vU + px * float(i), 0.0).rg; float w = exp(-float(i * i) / 10.0) * exp(-abs(q.g - c.g) / (0.05 * c.g + 0.05)); s += q.r * w; W += w; } o = vec4(s / W, c.g, 0.0, 1.0); }`;
export const FINAL_FS = HEAD + DEC + `in vec2 vU; out vec4 o; uniform sampler2D tCol, tBloom, tShaft, tDepth; uniform vec2 uRes; uniform float uTime, uExp, uShaft, uFade, uGrain; uniform vec2 uZ;
vec3 agx(vec3 v) {
  v = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104) * v;
  v = clamp((log2(max(v, 1e-10)) + 12.47393) / (4.026069 + 12.47393), 0.0, 1.0); vec3 x2 = v * v, x4 = x2 * x2; v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232;
  float l = dot(v, vec3(0.2126, 0.7152, 0.0722)); v = pow(max(v, 0.0), vec3(1.16)) * 1.03; v = mix(vec3(l), v, 1.22);
  return clamp(mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116) * v, 0.0, 1.0); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 px = 1.0 / uRes, c = vU - 0.5; float r2 = dot(c, c); vec2 ca = c * r2 * 0.0035; vec3 s = vec3(textureLod(tCol, vU - ca, 0.0).r, textureLod(tCol, vU, 0.0).g, textureLod(tCol, vU + ca, 0.0).b);
  vec3 bl = (textureLod(tCol, vU + vec2(px.x, 0), 0.0).rgb + textureLod(tCol, vU - vec2(px.x, 0), 0.0).rgb + textureLod(tCol, vU + vec2(0, px.y), 0.0).rgb + textureLod(tCol, vU - vec2(0, px.y), 0.0).rgb) * 0.25; vec3 df = s - bl; s = clamp(s + clamp(df, -0.06, 0.06) * 0.38, 0.0, 0.995);
  vec3 h = dec(s); float d = texture(tDepth, vU).r, z = uZ.x * uZ.y / (uZ.y - d * (uZ.y - uZ.x));
  if (uShaft > 0.0) { vec2 hp = 2.0 / uRes; float S0 = 0.0, W = 0.0; for (int i = 0; i < 4; i++) { vec2 q = textureLod(tShaft, vU + (vec2(i & 1, i >> 1) - 0.5) * hp, 0.0).rg; float w = 1.0 / (0.02 + abs(q.g - z) / z); S0 += q.r * w; W += w; } h += vec3(1.0, 0.83, 0.60) * (S0 / W) * uShaft * uExp; }
  h = mix(h, textureLod(tBloom, vU, 0.0).rgb, 0.075); h *= 1.0 - 0.55 * r2; h *= uFade * vec3(0.985, 0.985, 1.075);
  vec3 k = agx(h); k = pow(k, vec3(2.2));  k = pow(clamp(k, 0.0, 1.0), vec3(1.0 / 2.2));
  float g = hash(gl_FragCoord.xy + fract(uTime) * vec2(71.3, 113.7)) - 0.5, l = dot(k, vec3(0.333)); k += g * uGrain * (0.35 + 0.65 * (1.0 - abs(2.0 * l - 0.9))); o = vec4(k, 1.0); }`;
export const LUMA_FS = HEAD + DEC + `in vec2 vU; out vec4 o; uniform sampler2D t; void main() { float s = 0.0, W = 0.0; for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec2 u = vU + (vec2(x, y) - 1.5) / 4.0 / 24.0; vec3 c = dec(textureLod(t, u, 0.0).rgb); float w = exp(-6.0 * dot(u - vec2(0.5, 0.45), u - vec2(0.5, 0.45))); s += log2(clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-3, 8.0)) * w; W += w; } o = vec4(s / W, W / 16.0, 0.0, 1.0); }`;
export const DUST_VS = HEAD + SUNMAP + `in vec4 position; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uCam; uniform float uTime, uExp, uPx; uniform vec3 uB0, uB1; out float vA;
void main() { vec3 R = vec3(7.0, 3.4, 7.0), d = vec3(sin(uTime * 0.11 + position.w * 40.0), sin(uTime * 0.07 + position.w * 91.0) * 0.6 - uTime * 0.012, cos(uTime * 0.09 + position.w * 63.0)) * 0.16, p = position.xyz * R + d; p = uCam + mod(p - uCam + R * 0.5, R) - R * 0.5; vec3 k = sunUV(p); float s = all(greaterThan(k.xy, vec2(0.0))) && all(lessThan(k.xy, vec2(1.0))) ? texture(tSun, k) : 0.0; vec3 r = p - uCam; float L = length(r), c = dot(r / L, S); vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; float sz = uPx * (0.0011 + 0.0016 * fract(position.w * 17.0)) / max(-v.z, 0.1), g = 0.55 + 0.45 * sin(uTime * (0.6 + position.w) + position.w * 200.0); gl_PointSize = clamp(sz, 1.0, 5.0); vA = s * min(sz * sz, 1.0) * g * (0.22 + 2.2 * pow(max(c * 0.5 + 0.5, 0.0), 5.0)) * smoothstep(0.15, 0.5, L) * smoothstep(3.6, 2.4, L); if (vA < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`;
export const DUST_FS = HEAD + `in float vA; out vec4 o; uniform float uExp; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float a = clamp(1.0 - dot(q, q), 0.0, 1.0); vec3 c = vec3(2.6, 2.1, 1.5) * uExp * 0.5; o = vec4(c / (1.0 + max(c.r, max(c.g, c.b))), a * clamp(vA, 0.0, 0.6)); }`;
