#include "common"
#include "gbuf"
// The inside of the car the visitor drives. Kinds: 0 grained, 1 printed, 2 live screen, 3 lining with window openings, 4 mirror, 5 lamp, 6 bare metal, 7 stitching, 8 cut-out ink
uniform mat4 uSVP;
#ifdef VERT
layout(location = 0) in vec3 aPos; layout(location = 1) in vec2 aNrm; layout(location = 2) in vec2 aUv; layout(location = 3) in uvec4 aMat; layout(location = 4) in vec4 aCol; layout(location = 5) in vec4 aExt;
uniform mat4 uPM[16], uPM0[16]; out vec3 vP; out vec3 vN; out vec3 vLp; out vec2 vUv; out vec4 vCol; out vec4 vC; out vec4 vQ; flat out uvec4 vMat; flat out int vPart;
void main() { int k = int(aExt.y * 255.0 + 0.5); vec4 p = vec4(aPos, 1.0), w = uPM[k] * p; vLp = aPos; vUv = aUv; vMat = aMat; vPart = k; vP = w.xyz; vN = mat3(uPM[k]) * octDec(aNrm); vCol = aCol;
#ifdef SHADOW
  gl_Position = uSVP * w;
#else
  gl_Position = uVP * w; vC = uVPnj * w; vQ = uPrevVP * (uPM0[k] * p);
#endif
}
#else
#include "shellfn"
in vec3 vP; in vec3 vN; in vec3 vLp; in vec2 vUv; in vec4 vCol; in vec4 vC; in vec4 vQ; flat in uvec4 vMat; flat in int vPart;
uniform sampler2DArray tMk; uniform vec4 uMB[3];
float glassEdge(int s, vec3 p) { vec4 b = uMB[s]; vec2 q = s == 0 ? p.zy : p.xy, u = (q - b.xy) / (b.zw - b.xy); if (any(lessThan(u, vec2(0.0))) || any(greaterThan(u, vec2(1.0)))) return 0.05; return (textureLod(tMk, vec3(u, float(s)), 0.0).r * 255.0 - 128.0) / 127.0 * 0.05; }
vec4 others(vec3 p) { return vec4(qd(0, vec2(p.y, p.z)) - 0.022 - abs(p.x), qd(1, p.xy) - 0.012 - p.z, p.z - qd(2, vec2(p.x, max(p.y, uQB.z))) - 0.014, qd(3, p.xz) - p.y); }
#ifdef SHADOW
void main() { int ty = int(vMat.y), s = int(vMat.x); if (ty == 3) { vec4 e = others(vLp); e[s] = 1.0; if (min(min(e.x, e.y), min(e.z, e.w)) < 0.0) discard; if (s < 3 && glassEdge(s, vLp) < 0.0) discard; } if (ty == 8 || ty == 7) discard; }
#else
uniform sampler2DArray tG, tMi; uniform sampler2D tArt, tGlow, tLive; uniform vec4 uIll, uLm[3], uDome, uDomeP, uGlow; // backlight, screens, mirror brightness, dirt | lamps 0-11 | light of the roof lamp and its place
vec3 inner(int s, vec3 p) { float h = 0.03; if (s == 0) return normalize(vec3(-sign(p.x), (qd(0, vec2(p.y + h, p.z)) - qd(0, p.yz)) / h, (qd(0, vec2(p.y, p.z + h)) - qd(0, p.yz)) / h)); if (s == 1) return normalize(vec3((qd(1, p.xy + vec2(h, 0.0)) - qd(1, p.xy)) / h, (qd(1, p.xy + vec2(0.0, h)) - qd(1, p.xy)) / h, -1.0)); if (s == 2) return normalize(vec3(-(qd(2, p.xy + vec2(h, 0.0)) - qd(2, p.xy)) / h, -(qd(2, p.xy + vec2(0.0, h)) - qd(2, p.xy)) / h, 1.0)); return normalize(vec3((qd(3, p.xz + vec2(h, 0.0)) - qd(3, p.xz)) / h, -1.0, (qd(3, p.xz + vec2(0.0, h)) - qd(3, p.xz)) / h)); }
uniform mat3 uRot; uniform float uFrit; // 1 = dotted border on the windshield, 2 added while a mirror is rendered
void main() {
  int ty = int(vMat.y), l = int(vMat.x); vec3 R = vP - uCam.xyz, V = -normalize(R), N = normalize(vN); vec2 vel = velocity(vC, vQ); vec3 tint = vCol.rgb * vCol.rgb * 2.0, alb = tint, em = vec3(0.0); float ao = vCol.a, rough = float(vMat.z) / 255.0, metal = float(vMat.w) / 255.0; int id = 11;
  if (ty == 3) {
    vec3 p = vLp; vec4 e = others(p); e[l] = 1.0; float m = min(min(e.x, e.y), min(e.z, e.w)); if (m < 0.0) discard; int o = m == e.x ? 0 : m == e.y ? 1 : m == e.z ? 2 : 3; vec3 n = inner(l, p); float k = 1.0 - smoothstep(0.0, 0.040, m); n = normalize(n + inner(o, p) * k * 0.85); ao *= mix(1.0, 0.72, k * k); bool cloth = l == 3 || vCol.r > 0.42; vec2 uv = (l == 0 ? p.zy : l == 3 ? p.xz : p.xy) / (cloth ? 0.045 : 0.040); vec4 a = texture(tG, vec3(uv, cloth ? 5.0 : 1.0), uIll.w); alb *= a.b * 2.0;
    float g = l < 3 ? glassEdge(l, p) : 0.05; if (g < 0.0) { if (l != 1) discard; float w = -g; if (w > (mod(uFrit, 2.0) > 0.5 ? 0.024 : 0.007)) discard; vec2 c = mat2(0.7071, 0.7071, -0.7071, 0.7071) * p.xy / 0.0042; float r = 0.70 - (w - 0.008) / 0.016 * 0.56; if (w > 0.008 && length(fract(c) - 0.5) > r) discard; writeG(vec3(0.004), ao, normalize(uRot * n), vel, 0.55, 0.0, 0.0, 11, em); return; } /* printed border of the windshield */
    if (g < 0.011) { alb = vec3(0.010); rough = 0.62; n = normalize(n + vec3(0.0, 0.0, 0.0)); ao *= 0.8; a = vec4(0.5); } else if (g < 0.0145) { alb *= 0.15; ao *= 0.4; } else ao *= smoothstep(0.010, 0.030, g) * 0.25 + 0.75;
    N = normalize(uRot * n); N = bump(N, R, uv, unpackN(a, 0.7)); writeG(alb, ao, N, vel, 0.9, 0.0, 0.0, 11, em); return;
  }
  if (ty == 4 && uFrit > 1.5) discard; /* the plate itself lies in the plane it is looked through */ if (dot(N, V) < 0.0) N = -N;
  if (ty == 0) {
    float s = l == 0 || l == 7 ? 0.055 : l == 1 ? 0.045 : l == 2 ? 0.040 : l == 3 ? 0.050 : l == 4 ? 0.075 : l == 5 ? 0.045 : 0.34; vec2 uv = vUv / s; if (l == 6) uv = vec2(vUv.x, vUv.y) / vec2(0.42, 0.30); vec4 a = texture(tG, vec3(uv, float(l)), uIll.w); float t = a.b * 2.0; alb = l == 6 ? tint * mix(vec3(0.30, 0.24, 0.20), vec3(1.9, 1.7, 1.45), sat(a.b * 1.5 - 0.15)) : tint * t; float w = fbm2(vLp.xz * 9.0 + vLp.y * 7.0); alb *= 0.90 + 0.20 * w;
    N = bump(N, R, uv, unpackN(a, l == 4 ? 1.0 : 0.75)); rough = sat(rough * (0.5 + a.a)); if (l == 0) rough = mix(rough, rough * 0.8, smoothstep(0.45, 0.7, w)); float up = sat(uRot[1].y * N.y); alb = mix(alb, vec3(0.20, 0.18, 0.15), uIll.z * 0.10 * smoothstep(0.6, 1.0, up) * (0.4 + w)); /* a little dust on top */
  } else if (ty == 1) { alb *= texture(tArt, vUv, uIll.w).rgb; em = texture(tGlow, vUv, uIll.w).rgb * uIll.x; }
  else if (ty == 2) { vec3 c = texture(tLive, vUv, uIll.w).rgb; if (l == 1) { em = c * uIll.y; alb = vec3(0.004); rough = 0.12; } else { alb = c * 0.8; em = c * uIll.x * 0.45; } }
  else if (ty == 4) { vec3 c = textureLod(tMi, vec3(1.0 - vUv.x, vUv.y, float(l)), 0.0).rgb; vec2 q = abs(vUv - 0.5) * 2.0; em = c * tint; alb = vec3(0.0); rough = 1.0; ao = 0.0; }
  else if (ty == 5) { float I = uLm[l >> 2][l & 3]; vec3 g = l == 0 || l == 9 ? vec3(1.0) : texture(tGlow, vUv, uIll.w).rgb; if (l > 0 && l < 9 && g.r < 0.35) discard; em = tint * g * I; alb = l == 9 ? tint * 0.55 : l == 0 ? tint * 0.7 : vec3(0.02); }
  else if (ty == 6) { float n = vn(vLp.xy * 900.0) * 0.5 + vn(vLp.zy * 300.0) * 0.5; rough = sat(rough + 0.06 * (n - 0.5)); }
  else if (ty == 7) { float f = fract(vUv.x / 0.0062); if (f > 0.72) discard; alb *= 0.6 + 0.6 * sin(f / 0.72 * 3.14159); }
  else if (ty == 8) { if (texture(tGlow, vUv, uIll.w).r < 0.42) discard; if (l == 1) alb *= mix(vec3(1.0), vec3(3.0), step(texture(tArt, vUv).r, 0.8)); }
  if (ty != 4) { vec3 q = uGlow.xyz - vP; float d2 = dot(q, q); em += alb * vec3(0.82, 0.90, 1.0) * uGlow.w * (0.3 + 0.7 * sat(dot(N, q / sqrt(d2 + 1e-5)))) / (d2 + 0.03); } /* what the instruments spill */
  if (uDome.w > 0.0 && ty != 4) { vec3 q = uDomeP.xyz - vP; float d2 = dot(q, q), d = sqrt(d2); em += alb * uDome.rgb * uDome.w * (0.25 + 0.75 * sat(dot(N, q / d))) / (d2 + 0.05) * (metal > 0.5 ? 0.3 : 1.0); }
  writeG(alb, ao, N, vel, max(0.05, rough), metal, 0.0, id, em);
}
#endif
#endif
