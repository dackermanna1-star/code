#include "common"
// Water in the air, drawn over the finished frame. MODE 0 falling drops, 1 splashes where they land, 2 water dripping from roof edges, 3 distant sheets of rain
#include "rainfn"
#include "beamfn"
uniform highp sampler2D tRainD; uniform vec4 uFall; // direction and depth range (m) of the exposure map
uniform vec4 uLP[40], uLC[40]; uniform int uNL; uniform vec4 uRn; uniform vec2 uOutS; // metres per pixel at 1 m, shutter time, density, seconds per frame
vec3 lamps(vec3 P, vec3 d, int n) { // drops throw most light forward: they glitter between the eye and a lamp
  vec3 c = vec3(0.0); if (uNight.y > 0.001) for (int i = 0; i < n; i++) { vec3 l = uLP[i].xyz - P; float d2 = dot(l, l), r = uLP[i].w; if (d2 > r * r) continue; l /= sqrt(d2); float at = sq(sat(1.0 - sq(d2 / (r * r)))) / (d2 + 0.6), cone = uLC[i].w > 0.0 ? smoothstep(uLC[i].w, uLC[i].w + 0.35, l.y) : 1.0; c += uLC[i].rgb * uNight.y * at * cone * (0.30 + 2.2 * pow(sat(dot(d, l)), 5.0)); } return c;
}
vec3 beamsOn(vec3 P, vec3 d) { vec3 c = vec3(0.0); for (int i = 0; i < min(uNH, 8); i++) { vec3 l, E = beamAt(i, P, l); c += E * (0.10 + 1.1 * pow(sat(dot(d, l)), 4.0)); } return c; }
vec3 waterL(vec3 P, vec3 d, int n) { return beamsOn(P, d) + shIrr(vec3(0, 1, 0)) * 1.02 + uWx.x * vec3(0.8, 0.88, 1.0) * 0.8 + lamps(P, d, n) + uSunCol.rgb * (0.05 + 1.2 * pow(sat(dot(d, uSun.xyz)), 10.0)); }
#ifdef VERT
#if MODE == 3
out vec2 vUv; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 1.0, 1.0); }
#else
out vec2 vUv; flat out vec4 vL; flat out vec4 vS; out float vZ;
vec3 hitAt(vec3 Q, out float zd) { vec3 q = (uRainVP * vec4(Q, 1.0)).xyz * 0.5 + 0.5; ivec2 n = textureSize(tRainD, 0); ivec2 i = ivec2(floor(q.xy * vec2(n))); if (i.x < 0 || i.y < 0 || i.x >= n.x || i.y >= n.y) { zd = 1.0; return Q; } zd = texelFetch(tRainD, i, 0).r; return Q + uFall.xyz * (zd - q.z) * uFall.w; }
uniform mat4 uCarI; // world to car
#include "shellfn"
bool dry(vec3 p) { if (uQB.w < 0.5) return false; vec3 q = (uCarI * vec4(p, 1.0)).xyz; return q.y > -0.3 && cabinDepth(q) > -0.03; }
void kill() { gl_Position = vec4(2, 2, 2, 1); vUv = vec2(0); vL = vec4(0); vS = vec4(0); vZ = 0.0; }
void streak(vec3 p, vec3 tail, float r, float a, vec2 c) { // a drop drawn out by the shutter, never thinner than a pixel
  vec3 D = tail - p, m = p - uCam.xyz; float z = dot(m, -vec3(uView[0][2], uView[1][2], uView[2][2])); if (z < 0.25) { kill(); return; } float d = length(m), w = max(r, z * uRn.x * 0.75); vec3 S = cross(D, m); float sl = length(S); S = sl > 1e-6 ? S / sl : vec3(1, 0, 0);
  vec3 P = p + D * c.y + S * (c.x - 0.5) * 2.0 * w; vUv = c; vL = vec4(waterL(p, m / d, uNL), a * r / w); vZ = z; gl_Position = uVPnj * vec4(P, 1.0);
}
void main() {
  int id = gl_InstanceID; vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); float fi = float(id), t = uCam.w; vec2 h = h22(vec2(fi, 1.7)), g = h22(vec2(fi * 0.71 + 11.0, 5.3)); vS = vec4(h, g); vec3 cv = (uCam.xyz - uPrevCam.xyz) / uRn.w;
#if MODE == 0
  float B = id % 5 < 3 ? 5.5 : 16.0, big = g.x * g.x, v = mix(4.4, 9.2, sqrt(big)) * mix(0.42, 1.0, sqrt(uWet.z)); float yc = h.y + (v * t + uCam.y) / (2.0 * B), k = floor(yc), f = fract(yc); vec2 q = h22(vec2(k * 1.37 + 3.0, fi * 0.513)); vec2 xz = q * 2.0 * B + uFall.xz / -uFall.y * f * 2.0 * B; xz = uCam.xz + mod(xz - uCam.xz + B, 2.0 * B) - B; vec3 p = vec3(xz.x, uCam.y + B - f * 2.0 * B, xz.y);
  if (rainAt(p) < 0.5 || dry(p)) { kill(); return; } vec3 vel = uFall.xyz / -uFall.y * v; vel.xz += (g - 0.5) * 0.5; float e = smoothstep(1.0, 0.72, length(p - uCam.xyz) / B), d = distance(p, uCam.xyz);
  streak(p, p - (vel - cv) * uRn.y, mix(0.0005, 0.0016, big) * mix(0.55, 1.0, uWet.z), mix(0.30, 0.46, g.y) * e * smoothstep(0.4, 3.2, d), c);
#elif MODE == 1
  float T = mix(0.20, 0.34, g.x), kt = t / T + h.x * 7.0, k = floor(kt), u = fract(kt), B = id % 4 < 3 ? 6.0 : 15.0; vec2 q = h22(vec2(k * 0.917 + 7.0, fi * 0.377)); vec2 xz = q * 2.0 * B; xz = uCam.xz + mod(xz - uCam.xz + B, 2.0 * B) - B; float zd; vec3 P = hitAt(vec3(xz.x, uCam.y, xz.y), zd); if (zd >= 1.0 || dry(P + vec3(0.0, 0.05, 0.0))) { kill(); return; }
  vec3 m = P - uCam.xyz; float d = length(m); vec3 F = m / d, S = normalize(vec3(-F.z, 0.0, F.x)); vec3 U = normalize(mix(vec3(0, 1, 0), cross(S, F), 0.35)); if (U.y < 0.0) U = -U; float s = mix(0.020, 0.050, g.y * g.y) * mix(0.6, 1.0, uWet.z); vUv = vec2(c.x * 2.0 - 1.0, c.y); vec3 W = P + S * vUv.x * s + U * (c.y * s * 1.15 - 0.002) + vec3(0, 0.004, 0); vL = vec4(waterL(P, F, min(uNL, 24)), 0.36 * smoothstep(B, B * 0.7, d) * smoothstep(0.5, 1.2, d)); vS = vec4(u, h.y * 40.0 + k, uRn.x * d / s, g.y); vZ = dot(m, -vec3(uView[0][2], uView[1][2], uView[2][2])); gl_Position = uVPnj * vec4(W, 1.0);
#else
  float B = 17.0; vec2 xz = h * 2.0 * B; xz = uCam.xz + mod(xz - uCam.xz + B, 2.0 * B) - B; float an = g.x * 6.2831853, z0, z1; vec3 st = vec3(cos(an), 0.0, sin(an)) * 0.15, Q = vec3(xz.x, uCam.y, xz.y), a = hitAt(Q, z0), b; bool ok = false; for (int j = 0; j < 14; j++) { Q += st; b = hitAt(Q, z1); if (z1 < 1.0 && z0 < 1.0 && a.y - b.y > 1.75 && a.y > uCam.y + 0.2) { ok = true; break; } a = b; z0 = z1; }
  if (!ok) { kill(); return; } float H = a.y - b.y, fall = sqrt(2.0 * H / 9.81), T = fall + mix(0.05, 0.9, g.y) / (0.18 + uWet.z * 1.4), tt = fract(t / T + h.x * 9.0) * T; if (tt > fall) { kill(); return; } vec3 p = vec3(b.x, a.y - 0.03 - 4.905 * tt * tt, b.z), vel = vec3(0, -9.81 * tt - 0.4, 0); if (dry(p)) { kill(); return; } streak(p, p - (vel - cv) * uRn.y, 0.0022, 0.75 * smoothstep(B, B * 0.6, distance(p, uCam.xyz)) * smoothstep(0.35, 0.8, uWet.x), c);
#endif
}
#endif
#else
in vec2 vUv; layout(location = 0) out vec4 o; uniform sampler2D tDepth;
#if MODE == 3
void main() {
  float z = linZ(texelFetch(tDepth, ivec2(vUv * uRes.xy), 0).r); vec3 d = worldPos(vUv, 0.5) - uCam.xyz; float hl = max(length(d.xz), 1e-3), az = atan(d.x, d.z), el = d.y / hl; vec3 dn = normalize(d); float cz = dot(dn, -vec3(uView[0][2], uView[1][2], uView[2][2])), T = 1.0; vec3 C = vec3(0.0); if (abs(el) > 1.6) { o = vec4(0, 0, 0, 1); return; }
  float side = dot(uFall.xz / -uFall.y, vec2(cos(az), -sin(az)));
  for (int i = 0; i < 4; i++) {
    float D = 13.0 * exp2(float(i) * 0.85), tz = D / hl * length(d) * cz; if (tz > z) break; float y = el * D, v = 7.6 * mix(0.45, 1.0, sqrt(uWet.z)), ln = 0.55 + 0.35 * float(i), pw = D * uRn.x, s = max(0.030, pw * 2.2); float a1 = az * D + y * side, c1 = floor(a1 / s), hh = h12(vec2(c1, float(i) * 7.0 + 1.0)), yy = (y + v * uCam.w * (0.85 + 0.3 * hh)) / ln + hh * 37.0, r = floor(yy), q = h12(vec2(c1 + r * 0.37, r * 1.31 + float(i)));
    if (q > uRn.z * 0.55) continue; float x = abs(fract(a1 / s) - 0.35 - 0.3 * hh) * s / max(pw * 0.62, 0.0012), f = fract(yy) / (0.35 + 0.65 * h12(vec2(r, c1 + 3.0))), a = sat(1.0 - x) * smoothstep(0.0, 0.35, f) * smoothstep(1.0, 0.55, f) * (0.012 + 0.085 * sq(q / (uRn.z * 0.55))) * (1.0 - 0.10 * float(i)) * smoothstep(1.6, 1.0, abs(el)); C += T * a * waterL(uCam.xyz + dn * D / hl * length(d), dn, i < 2 ? min(uNL, 14) : 0); T *= 1.0 - a;
  }
  o = vec4(fin(C), T);
}
#else
flat in vec4 vL; flat in vec4 vS; in float vZ;
void main() {
  if (linZ(texelFetch(tDepth, ivec2(gl_FragCoord.xy / uOutS * uRes.xy), 0).r) < vZ - 0.03) discard;
#if MODE == 1
  float u = vS.x, a = 0.0; vec2 p = vUv; float px = max(vS.z, 0.02); for (int i = 0; i < 7; i++) { vec2 r = h22(vec2(vS.y, float(i) * 3.1)); vec2 q = vec2((r.x - 0.5) * 1.9 * (0.25 + 0.75 * u), (1.35 + 1.5 * r.y) * u - 2.5 * u * u) - p; float R = 0.045 + 0.05 * r.y; a += R / max(R, px) * (1.0 - smoothstep(max(R, px) * 0.5, max(R, px), length(q))); }
  float w = 0.16 + 0.42 * sqrt(u), wall = (1.0 - smoothstep(0.0, 0.05 + px, abs(abs(p.x) - w - p.y * 0.35))) * (1.0 - smoothstep(0.0, 0.34 * (1.0 - u) + 0.02, p.y)); a = sat(a + wall * 0.45 + (1.0 - smoothstep(0.0, 0.06 + px, p.y)) * (1.0 - smoothstep(w, w + 0.05, abs(p.x))) * 0.35) * (1.0 - u * u) * vL.a * smoothstep(0.34, 0.12, px);
#else
  float x = vUv.x * 2.0 - 1.0, a = vL.a * sq(1.0 - x * x) * smoothstep(0.0, 0.30, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
#endif
  if (a < 0.002) discard; o = vec4(fin(vL.rgb * a), 1.0 - a * 0.92);
}
#endif
#endif
