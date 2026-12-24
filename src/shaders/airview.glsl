#include "common"
#include "fsq"
#ifdef FRAG
#include "airfn"
in vec2 vUv;
#if MODE == 0 // march through the box, few steps, moved around every frame
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oX; uniform sampler2D tD, tL, tV, tDc, tLc, tZ, tH, tHx; uniform vec3 uLo, uHi; uniform highp sampler3D tN; uniform sampler2DArrayShadow tShC; uniform vec4 uK; // most steps, history weight, growth of the steps with distance, shortest step
float shade(vec3 P, float vz) { int c = vz < uSplit.x ? 0 : vz < uSplit.y ? 1 : vz < uSplit.z ? 2 : 3; vec4 s = uShadowVP[c] * vec4(P, 1.0); vec3 q = s.xyz * 0.5 + 0.5; return q.z >= 1.0 || any(lessThan(q.xy, vec2(0.0))) || any(greaterThan(q.xy, vec2(1.0))) ? 1.0 : SHTEX(tShC, vec4(q.xy, float(c), q.z)); }
float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }
void main() {
  vec3 F = worldPos(vUv, 0.5) - uCam.xyz, d = normalize(F); float cz = dot(d, -vec3(uView[0][2], uView[1][2], uView[2][2])), z = textureLod(tZ, vUv, 0.0).r, far = min(z / max(cz, 0.05), 260.0); vec3 iv = 1.0 / (abs(d) + 1e-6) * mix(vec3(-1.0), vec3(1.0), step(vec3(0.0), d)), a = (uLo - uCam.xyz) * iv, b = (uHi - uCam.xyz) * iv, mn = min(a, b), mx = max(a, b); float t0 = max(max(mn.x, max(mn.y, mn.z)), 0.05), t1 = min(min(mx.x, min(mx.y, mx.z)), far); o = vec4(0.0, 0.0, 0.0, 1.0); oX = vec4(60.0, 0.0, 0.0, 0.0);
  if (t1 > t0) {
    float n = ignT(gl_FragCoord.xy), T = 1.0, md = 0.0, mw = 0.0, heat = 0.0; vec3 L = vec3(0.0); float cs = dot(d, uSun.xyz), ph = (hg(cs, 0.62) * 0.55 + hg(cs, -0.18) * 0.45) * PI; vec3 sun = uSunCol.rgb * ph, sky = shIrr(vec3(0, 1, 0)) * 0.72 + uGround.rgb * 0.25; float sh = 1.0, tm = uOg.w, gr = max(uK.z, (t1 - t0) / uK.x * 0.02), a0 = t0; int M = int(uK.x);
    for (int i = 0; i < M; i++) {
      float st = max(uK.w, a0 * gr), t = a0 + n * st; if (i == M - 1) st = max(st, t1 - a0); a0 += st; if (t > t1) break; st = min(st, t1 - t + 0.02); vec3 P = uCam.xyz + d * t, c = (P - uOg.xyz) / uGd.w, e = (P - uG[5].xyz) / uG[3].w; float in1 = all(greaterThan(c, vec3(0.0))) && all(lessThan(c, uGd.xyz)) ? inBox(c) : 0.0; vec4 D = vec4(0.0); if (in1 > 0.0) D = smp(tD, c) * in1; if (in1 < 1.0) D += smpC(tDc, e) * ((1.0 - in1) * inBoxG(e, uG[3].xyz)); heat += D.z * st; float s0 = D.x + D.y; if (s0 < 0.004 && D.z < 0.02) continue;
      /* detail smaller than the cells rides on the flow in two overlapping phases */
      vec3 v = in1 > 0.0 ? smp(tV, c).xyz : vec3(0.0, 1.0, 0.0); v *= min(1.0, 7.0 / (length(v) + 1e-3)); float p1 = fract(tm * 0.55), p2 = fract(tm * 0.55 + 0.5), w = abs(p1 * 2.0 - 1.0); vec3 q1 = P - v * p1 * 1.8, q2 = P - v * p2 * 1.8; float n1 = mix(texture(tN, q1 * 0.105).x * 0.6 + texture(tN, q1 * 0.33).y * 0.4, texture(tN, q2 * 0.105 + 0.37).x * 0.6 + texture(tN, q2 * 0.33 + 0.71).y * 0.4, w); float nn = sat((n1 - 0.27) * 2.1);
      float er = smoothstep(0.0, 1.0, nn * 1.25 - 0.55 * exp(-s0 * 1.6) + 0.12), s = s0 * er * 1.55; if ((i & 1) == 0) sh = shade(P, t * cz); vec4 G = vec4(1.0, 1.0, 0.0, 1.0); if (in1 > 0.0) G = smp(tL, c); if (in1 < 1.0) G = mix(smpC(tLc, e), G, in1); float du = D.y / max(s0, 1e-4); vec3 al = mix(mix(vec3(0.16, 0.155, 0.15), vec3(0.42, 0.42, 0.42), exp(-D.x * 1.2)), vec3(0.62, 0.55, 0.46), du);
      float ms = mix(G.x, sqrt(G.x), 0.35); vec3 S = al * (sun * ms * sh + sky * (0.25 + 0.75 * G.y)) + (al + 0.15) * vec3(1.0, 0.33, 0.08) * G.z * 0.10; float n3 = mix(texture(tN, q1 * 0.23 + 0.13).x, texture(tN, q2 * 0.23 + 0.53).x, w), Tq = min(D.z, 1.5) * (0.30 + 1.25 * sat(nn * 0.9 + n3 * 0.9 - 0.5) * 1.3); vec3 E = ember(Tq) * 13.0 * smoothstep(0.10, 0.42, Tq);
      float he = sat(Tq * 1.2) * 0.8, k = (s * 1.55 + he) * st, a1 = 1.0 - exp(-k); vec3 J = (S * s * 1.55 + E * (0.35 + s * 1.1)) / max(s * 1.55 + he, 1e-4); L += T * a1 * J; md += T * a1 * t; mw += T * a1; T *= 1.0 - a1; if (T < 0.012) { T = 0.0; break; }
    }
    o = vec4(fin(L), T); oX = vec4(mw > 1e-3 ? md / mw : 60.0, min(heat, 8.0), 0.0, 1.0);
  }
  { vec4 q = uPrevVP * vec4(uCam.xyz + d * oX.x, 1.0); vec2 u = q.xy / q.w * 0.5 + 0.5; if (uK.y > 0.0 && q.w > 0.05 && all(greaterThan(u, vec2(0.0))) && all(lessThan(u, vec2(1.0)))) { vec4 h = textureLod(tH, u, 0.0), hx = textureLod(tHx, u, 0.0); float w = uK.y * exp(-abs(hx.z - z) / max(z, 0.5) * 3.0); if (dot(h, vec4(1.0)) < 1e5) { vec4 lim = abs(o - h); o = mix(o, h, w * exp(-abs(o.a - h.a) * 1.6)); oX.y = mix(oX.y, hx.y, w); } } } oX.z = z;
}
#elif MODE == 1 // back to full size along depth edges
out vec4 o; uniform sampler2D tS, tSx, tDepth, tZ;
void main() { float z = linZ(texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).r); vec2 ts = vec2(textureSize(tS, 0)), p = vUv * ts - 0.5; ivec2 b = ivec2(floor(p)); vec2 f = fract(p); vec4 s = vec4(0.0); float w = 0.0; for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) { ivec2 q = clamp(b + ivec2(i, j), ivec2(0), ivec2(ts) - 1); vec2 e = abs(vec2(i, j) - f); float ww = max(0.0, 1.0 - e.x * 0.62) * max(0.0, 1.0 - e.y * 0.62); ww *= ww; ww /= 0.03 + abs(min(texelFetch(tSx, q, 0).z, 200.0) - min(z, 200.0)) / min(z, 200.0); s += texelFetch(tS, q, 0) * ww; w += ww; } s /= w; o = vec4(fin(s.rgb), s.a); }
#elif MODE == 2 // the cloud shades what lies under it
out vec4 o; uniform sampler2D tDepth, tL, tLc;
void main() { float d = texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).r; if (d >= 1.0) { o = vec4(1.0); return; } vec3 P = worldPos(vUv, d), c = (P - uOg.xyz) / uGd.w; vec3 e = min(c, uGd.xyz - c); float in1 = smoothstep(-1.0, 1.5, min(e.x, min(e.y + 1.0, e.z))); vec3 k = (P - uG[5].xyz) / uG[3].w; vec4 G = in1 > 0.0 ? smp(tL, c + uSun.xyz * 0.7) : vec4(1.0); if (in1 < 1.0) { vec3 h = min(k, uG[3].xyz - k); G = mix(mix(vec4(1.0), smpC(tLc, k + uSun.xyz * 0.7), smoothstep(-0.5, 1.5, min(h.x, min(h.y + 1.0, h.z)))), G, in1); } o = vec4(vec3(mix(0.42, 1.0, G.x) * mix(0.62, 1.0, G.y)), 1.0); }
#else // hot air and blast waves bend the light
out vec4 o; uniform sampler2D tSrc, tSx, tDepth; uniform vec4 uShk[4], uShs[4]; uniform vec4 uHt; // centre, radius | strength, width | shimmer on
void main() {
  vec2 off = vec2(0.0); float lum = 1.0; vec3 F = worldPos(vUv, 0.5) - uCam.xyz, d = normalize(F); float zd = linZ(texelFetch(tDepth, ivec2(vUv * vec2(textureSize(tDepth, 0))), 0).r); if (uHt.x > 0.0) { vec2 h = textureLod(tSx, vUv, 0.0).yx; float k = sat(h.x * 0.55); if (k > 0.004) { float s = 34.0 / clamp(h.y, 3.0, 60.0); vec2 p = vUv * vec2(uRes.x / uRes.y, 1.0) * 70.0 / s * 1.0; p = vUv * vec2(uRes.x * uRes.w, 1.0) * 190.0 / s; float t = uCam.w * 3.4; vec2 n = vec2(vn(p + vec2(0.0, -t * 2.2)) + 0.5 * vn(p * 2.1 + vec2(3.0, -t * 4.0)), vn(p + vec2(31.0, -t * 2.6)) + 0.5 * vn(p * 2.1 + vec2(9.0, -t * 4.4))) - 0.75; off += n * k * 0.0042 * s * 0.6; } }
  for (int i = 0; i < 4; i++) { if (uShs[i].x <= 0.0) continue; vec3 m = uShk[i].xyz - uCam.xyz; float R = uShk[i].w, t = dot(m, d), h = length(m - d * t), w = uShs[i].y; if (t < 0.0 && length(m) > R) continue; float e = (h - R) / w, k = uShs[i].x * exp(-e * e) + uShs[i].x * 0.35 * exp(-sq((h - R * 0.93) / (w * 2.2))); float tn = t - sqrt(max(R * R - h * h, 0.0)); if (zd < tn * 0.98) continue; vec4 q = uVPnj * vec4(uShk[i].xyz, 1.0); vec2 cc = q.xy / max(q.w, 0.1) * 0.5 + 0.5, dr = (vUv - cc) * vec2(uRes.x * uRes.w, 1.0); dr /= max(length(dr), 1e-3); off += dr * vec2(uRes.y * uRes.z, 1.0) * k * 0.022; lum += k * 0.16 * sign(-e); }
  vec2 u = clamp(vUv - off, vec2(0.001), vec2(0.999)); vec3 c = texture(tSrc, u).rgb; if (dot(off, off) > 1e-8) { c.r = texture(tSrc, clamp(vUv - off * 1.05, vec2(0.001), vec2(0.999))).r; c.b = texture(tSrc, clamp(vUv - off * 0.95, vec2(0.001), vec2(0.999))).b; } o = vec4(c * lum, 1.0);
}
#endif
#endif
