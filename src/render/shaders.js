// Fragment shaders of the frame, in the order they run. See docs/DESIGN.md for the data they exchange.
import { CAMERA, GBUF, VOXEL, PROBES, LIGHTS, TILES, BRDF } from './glsl.js';
import { GI_SHADE } from './gi.js';

const REFLW = `float reflW(float r) { return 1.0 - smoothstep(0.36, 0.52, r); } float lampSpecW(float r) { return smoothstep(0.16, 0.36, r); }`;

// ---- half-resolution linear depth -------------------------------------------------------------------
export const HZ = CAMERA + /* glsl */ `out vec4 o; uniform highp sampler2D uDepth;
void main() { float d = texelFetch(uDepth, ivec2(gl_FragCoord.xy) * 2, 0).r; o = vec4(d >= 1.0 ? 1000.0 : linZ(d), 0.0, 0.0, 1.0); }`;

// ---- ground-truth ambient occlusion (two slices, eight taps) ------------------------------------------
export const AO = CAMERA + /* glsl */ `out vec4 o; in vec2 vUv; uniform sampler2D uHz, uG1; uniform vec3 uRight, uUp; uniform vec4 uAoP; // radius, pixels per metre at 1 m, power, -
vec3 at(vec2 uv) { return viewRay(uv) * textureLod(uHz, uv, 0.0).r; }
void main() {
  vec2 px = 1.0 / vec2(textureSize(uHz, 0)); float z = textureLod(uHz, vUv, 0.0).r; if (z > 60.0) { o = vec4(1.0); return; }
  vec3 P = viewRay(vUv) * z, V = normalize(-P), N = octDec(texelFetch(uG1, ivec2(gl_FragCoord.xy) * 2, 0).xy); P += N * 0.004 * z;
  float R = uAoP.x, rp = clamp(R * uAoP.y / z, 3.0, 160.0), n1 = ign(gl_FragCoord.xy, uProj.z), n2 = fract(n1 * 7.31 + hash12(gl_FragCoord.xy + 17.0)), vis = 0.0;
  for (int s = 0; s < 2; s++) {
    float ph = (float(s) + n1) * PI * 0.5; vec2 w = vec2(cos(ph), sin(ph)); vec3 D = uRight * w.x + uUp * w.y, oD = D - V * dot(D, V), ax = normalize(cross(D, V)), pN = N - ax * dot(N, ax); float pl = max(length(pN), 1e-4), cN = clamp(dot(pN, V) / pl, 0.0, 1.0), n = sign(dot(oD, pN)) * acos(cN);
    float h0 = cos(n + PI * 0.5), h1 = cos(n - PI * 0.5), l0 = h0, l1 = h1; h0 = -1.0; h1 = -1.0;
    for (int j = 0; j < 4; j++) { float t = (float(j) + n2) * 0.25; t = t * t + 0.02; vec2 of = w * t * rp * px;
      vec3 a = at(vUv + of) - P, b = at(vUv - of) - P; float la = length(a), lb = length(b); float fa = sat(1.0 - la / R), fb = sat(1.0 - lb / R); h1 = max(h1, mix(-1.0, dot(a, V) / la, sqrt(fa))); h0 = max(h0, mix(-1.0, dot(b, V) / lb, sqrt(fb))); }
    float a0 = n + max(-acos(clamp(h0, -1.0, 1.0)) - n, -PI * 0.5), a1 = n + min(acos(clamp(h1, -1.0, 1.0)) - n, PI * 0.5);
    vis += pl * 0.25 * ((cN + 2.0 * a0 * sin(n) - cos(2.0 * a0 - n)) + (cN + 2.0 * a1 * sin(n) - cos(2.0 * a1 - n)));
  }
  o = vec4(pow(sat(vis * 0.5), uAoP.z), 0.0, 0.0, 1.0);
}`;
export const AO_BLUR = CAMERA + /* glsl */ `out vec4 o; uniform sampler2D uAOr, uHz;
void main() { ivec2 p = ivec2(gl_FragCoord.xy), m = textureSize(uHz, 0) - 1; float z = texelFetch(uHz, p, 0).r, s = 0.0, w = 0.0;
  for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++) { ivec2 q = clamp(p + ivec2(x, y), ivec2(0), m); float k = max(0.0, 1.0 - abs(texelFetch(uHz, q, 0).r - z) / (0.025 * z + 0.01)) + 1e-4; s += texelFetch(uAOr, q, 0).r * k; w += k; } o = vec4(s / w, 0.0, 0.0, 1.0); }`;

// ---- light volume: light scattered at a coarse grid of points; feeds fog, particles, reflections --------
export const LV_SAMPLE = /* glsl */ `uniform sampler2D uLV; uniform vec4 uLVn; // cells x, layers, cells z, size
uniform float uLVh; vec3 lightVol(vec3 P) { float y = clamp(P.y / uLVh * uLVn.y - 0.5, 0.0, uLVn.y - 1.001), k = floor(y); vec2 q = clamp(P.xz / uLVn.w, vec2(0.5), uLVn.xz - 0.5); vec2 s = vec2(uLVn.x * uLVn.y, uLVn.z);
  return mix(textureLod(uLV, vec2(q.x + k * uLVn.x, q.y) / s, 0.0).rgb, textureLod(uLV, vec2(q.x + (k + 1.0) * uLVn.x, q.y) / s, 0.0).rgb, y - k); }
`;
export const LV = PROBES + LIGHTS + /* glsl */ `out vec4 o; uniform vec4 uLVn; uniform float uLVh, uProjF; uniform sampler2D uPrevLV;
void main() { vec2 f = gl_FragCoord.xy; float k = floor(f.x / uLVn.x); vec3 P = vec3((f.x - k * uLVn.x) * uLVn.w, (k + 0.5) / uLVn.y * uLVh, f.y * uLVn.w);
  P.xz += (hash22(f + uProjF * 1.37) - 0.5) * uLVn.w * 0.8;
  ivec2 c = ivec2(clamp(P.xz / uLightGN.z, vec2(0.0), uLightGN.xy - 1.0)); int K = int(uLightGN.w); vec3 s = vec3(0.0);
  for (int i = 0; i < K; i++) { uint e = texelFetch(uLightG, ivec2(c.x * K + i, c.y), 0).r; if (e == 65535u) break; int id = int(e & 1023u); vec4 col = texelFetch(uLightC, ivec2(0, id), 0); if (col.w <= 0.0) continue; Lamp l = getLamp(id); vec3 d = P - l.p; float D = length(d); if (D > l.range) continue; float g;
    if (l.type < 0.5) { float A = 4.0 * l.hu * l.hv; g = A * max(0.0, dot(d, l.ax) / D) / (D * D + A); } else { g = 1.0 / (D * D + 0.06); g *= lampShape(l, d / D); }
    float hd = length(d.xz); if ((e & 1024u) != 0u && hd > 0.1) g *= polarHard(float(id), d.xz, hd, P.y, l.p.y); s += col.rgb * g * lampWindow(D, l.range) * 0.0796; }
  s += (sampleGIFast(P, vec3(0.0, 1.0, 0.0)) + sampleGIFast(P, vec3(0.0, -1.0, 0.0))) * 0.5; o = vec4(mix(texelFetch(uPrevLV, ivec2(f), 0).rgb, s, 0.25), 1.0); }`;

// ---- direct light + diffuse bounce ---------------------------------------------------------------------
export const LIGHT = CAMERA + GBUF + PROBES + LIGHTS + TILES + BRDF + REFLW + /* glsl */ `
out vec4 o; in vec2 vUv; uniform sampler2D uAO, uHz; uniform float uDebug;
uniform highp sampler2D uFlSh; uniform mat4 uFlVP; uniform vec4 uFlP, uFlD, uFlC; // weapon light: pos + on, dir + cos outer, colour + 1 / size
float upAO(float z) { vec2 s = vec2(textureSize(uAO, 0)), q = vUv * s - 0.5, b = floor(q), f = q - b; float r = 0.0, w = 0.0; ivec2 m = ivec2(s) - 1;
  for (int i = 0; i < 4; i++) { vec2 k = vec2(float(i & 1), float(i >> 1)); ivec2 p = clamp(ivec2(b + k), ivec2(0), m); vec2 bl = mix(1.0 - f, f, k); float dz = abs(texelFetch(uHz, p, 0).r - z) / (0.02 * z + 0.01), g = bl.x * bl.y / (0.04 + dz * dz) + 1e-5; r += texelFetch(uAO, p, 0).r * g; w += g; } return r / w; }
float flashShadow(vec3 P, vec3 N, float nz) { vec4 q = uFlVP * vec4(P + N * 0.015, 1.0); vec3 c = q.xyz / q.w * 0.5 + 0.5; if (q.w <= 0.0 || abs(c.x - 0.5) > 0.5 || abs(c.y - 0.5) > 0.5) return 0.0; float a = nz * 6.283, s = 0.0; mat2 M = mat2(cos(a), sin(a), -sin(a), cos(a)); float z = c.z - 0.00035 / max(q.w, 0.3) - 0.00002;
  for (int i = 0; i < 6; i++) s += step(z, textureLod(uFlSh, c.xy + M * PD[i] * uFlC.w * 2.2, 0.0).r); return s / 6.0; }
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); float dz = texelFetch(uDepth, px, 0).r; if (dz >= 1.0) { o = vec4(0.0); return; }
  Surf s = readSurf(px); if (s.cls > 1.5) { o = vec4(s.alb * s.emis, 1.0); return; }
  float z = linZ(dz); vec3 P = worldPos(vUv, z), V = normalize(uCam - P), N = s.N; float nv = max(dot(N, V), 0.02); vec3 R = reflect(-V, N); float nz = ign(gl_FragCoord.xy, uProj.z);
  float ao = upAO(z) * s.ao, alpha = s.rough * s.rough; vec3 f0 = mix(vec3(0.04), s.alb, s.metal), kd = s.alb * (1.0 - s.metal), eb = envBRDF(f0, s.rough, nv);
  float wrap = s.cls == 1.0 ? 0.28 : 0.0; vec3 dif = vec3(0.0), spec = vec3(0.0); float ls = lampSpecW(s.rough);
  ivec2 c = ivec2(clamp(P.xz / uLightGN.z, vec2(0.0), uLightGN.xy - 1.0)); int K = int(uLightGN.w);
  for (int i = 0; i < K; i++) {
    uint e = texelFetch(uLightG, ivec2(c.x * K + i, c.y), 0).r; if (e == 65535u) break; int id = int(e & 1023u); vec4 col = texelFetch(uLightC, ivec2(0, id), 0); if (col.w <= 0.0) continue;
    Lamp l = getLamp(id); vec3 d = P - l.p; float D = length(d); if (D > l.range) continue; float win = lampWindow(D, l.range), df, sp = 0.0;
    if (l.type < 0.5) {
      float h = dot(d, l.ax); if (h < 0.004) continue; vec3 U, W; lampAxes(l, U, W); df = horizonF(rectF(P, l, U, W), N, wrap);
      if (ls > 0.0) { // share of the glossy lobe that lands on the panel
        float rz = max(-dot(R, l.ax), 0.02), t = h / rz; vec3 q = d + R * t; vec2 u = vec2(dot(q, U), dot(q, W)), hh = vec2(l.hu, l.hv), pd = vec2(dot(R, U), dot(R, W)); pd *= pd / max(dot(pd, pd), 1e-5); vec2 br = (t * (alpha * 0.9 + 0.012) + 0.004) * sqrt(1.0 - pd + pd / (rz * rz)); // the lobe lands on the panel at a slant
        vec2 cv = smoothstep(-hh - br, -hh + br, u) - smoothstep(hh - br, hh + br, u); sp = max(cv.x, 0.0) * max(cv.y, 0.0) * smoothstep(0.0, 0.08, -dot(R, l.ax)); }
    } else {
      vec3 L = -d / D; float cs = max(0.0, (dot(N, L) + wrap) / (1.0 + wrap)); float g = 1.0 / (PI * D * D + 0.02); g *= lampShape(l, -L); df = cs * g;
      if (ls > 0.0) { float re = l.r + D * (alpha * 0.9 + 0.01), off = length(R * max(dot(R, L), 0.0) * D - L * D); sp = g * D * D / max(re * re, 1e-3) * (1.0 - smoothstep(re * 0.4, re * 1.25, off)) * step(0.0, dot(R, L)); }
    }
    if ((df + sp) * win * max(col.r, col.g) < 0.0006) continue;
    float vis = 1.0, hd = length(d.xz); if ((e & 1024u) != 0u && hd > 0.12) vis = polarSoft(float(id), d.xz, hd, P.y, l.p.y, l.r, nz, N);
    if (vis > 0.004 && l.tile.x >= 0.0) vis *= tileShadow(false, l.tile.x, d, l.ax, l.tile.z, l.r, nz, N);
    if (vis > 0.004 && l.tile.y >= 0.0) vis *= tileShadow(true, l.tile.y, d, l.ax, l.tile.z, l.r, fract(nz + 0.37), N);
    vis *= win; dif += col.rgb * df * vis; spec += col.rgb * sp * vis * ls;
  }
  for (int k = 0; k < 4; k++) { if (uDynP[k].w <= 0.0) continue; vec3 d = P - uDynP[k].xyz; float D = length(d); if (D > uDynP[k].w) continue; vec3 L = -d / D; float cs = max(0.0, (dot(N, L) + wrap) / (1.0 + wrap)), g = lampWindow(D, uDynP[k].w) / (PI * D * D + 0.12), hd = length(d.xz);
    if (uDynC[k].w >= 0.0 && hd > 0.15) g *= polarSoft(uDynC[k].w, d.xz, hd, P.y, uDynP[k].y, 0.1, nz, N); vec3 H = normalize(L + V); float a2 = max(alpha, 0.05); dif += uDynC[k].rgb * cs * g; spec += uDynC[k].rgb * g * cs * D_GGX(max(dot(N, H), 0.0), a2) * V_Smith(nv, max(cs, 0.01), a2) * PI; }
  if (uFlP.w > 0.0) { vec3 d = P - uFlP.xyz; float D = length(d); vec3 L = -d / D; float cd = dot(-L, uFlD.xyz), q = (cd - uFlD.w) / (1.0 - uFlD.w); if (q > 0.0) { float cs = max(0.0, (dot(N, L) + wrap) / (1.0 + wrap)); // hot spot, corona, spill rings
      float r = acos(min(cd, 1.0)) / acos(uFlD.w), beam = exp(-r * r * 26.0) * 1.0 + exp(-r * r * 6.0) * 0.20 + 0.035 * (1.0 - smoothstep(0.86, 1.0, r)) * (1.0 + 0.25 * sin(r * 30.0)); float g = beam / (D * D + 0.12) * uFlP.w; if (g > 1e-4) { float v = flashShadow(P, N, nz); vec3 H = normalize(L + V); float a2 = max(alpha, 0.03); dif += uFlC.rgb * g * cs * v; spec += uFlC.rgb * g * cs * v * D_GGX(max(dot(N, H), 0.0), a2) * V_Smith(nv, max(cs, 0.01), a2) * PI; } } }
  vec3 gi = sampleGI(P, N, V, R), gl = gGloss;
  vec3 A = 2.0404 * kd - 0.3324, B = -4.7951 * kd + 0.6417, C = 2.7552 * kd + 0.6903, mb = max(vec3(ao), ((ao * A + B) * ao + C) * ao);
  float so = sat(pow(nv + ao, exp2(-16.0 * alpha - 1.0)) - 1.0 + ao); float dao = mix(1.0, ao, 0.35);
  if (s.cls == 1.0) { dif *= mix(vec3(1.0), vec3(1.10, 0.93, 0.88), s.sss); spec *= mix(0.32, 0.62, s.sss); } else if (s.metal < 0.1) spec *= 1.0 - s.sss;
  vec3 cOut = kd * (dif * dao + gi * mb) + spec * eb * dao + gl * eb * so * (1.0 - reflW(s.rough)) + s.alb * s.emis;
  if (uDebug > 0.5) { if (uDebug < 1.5) cOut = s.alb * 0.6; else if (uDebug < 2.5) cOut = N * 0.25 + 0.25; else if (uDebug < 3.5) cOut = vec3(ao) * 0.6; else if (uDebug < 4.5) cOut = gi; else if (uDebug < 5.5) cOut = dif; else if (uDebug < 6.5) cOut = vec3(s.rough) * 0.5; else if (uDebug < 7.5) cOut = spec * eb; }
  o = vec4(min(cOut, vec3(200.0)), 1.0);
}`;

// ---- reflections: screen space first, voxel scene as fall-back, half resolution ---------------------------
export const REFL = CAMERA + GBUF + VOXEL + PROBES + LIGHTS + GI_SHADE + REFLW + LV_SAMPLE + /* glsl */ `
out vec4 o; in vec2 vUv; uniform sampler2D uHz, uLit; uniform mat4 uVPj;
vec3 ggx(vec2 u, float a) { float ph = 2.0 * PI * u.x, c = sqrt((1.0 - u.y) / (1.0 + (a * a - 1.0) * u.y)), s = sqrt(1.0 - c * c); return vec3(cos(ph) * s, sin(ph) * s, c); }
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy) * 2; float dz = texelFetch(uDepth, px, 0).r; if (dz >= 1.0) { o = vec4(0.0); return; } Surf s = readSurf(px); if (s.rough > 0.52 || s.cls > 1.5) { o = vec4(0.0); return; }
  vec2 uv0 = (vec2(px) + 0.5) * uRes.zw; float z = linZ(dz); vec3 P = worldPos(uv0, z), V = normalize(uCam - P), N = s.N, T = normalize(abs(N.y) < 0.9 ? cross(N, vec3(0.0, 1.0, 0.0)) : cross(N, vec3(1.0, 0.0, 0.0))), B = cross(N, T);
  vec2 u = vec2(ign(gl_FragCoord.xy, uProj.z), ign(gl_FragCoord.yx + 31.7, uProj.z + 11.0)); u.y *= 0.72; vec3 h = ggx(u, s.rough * s.rough), H = T * h.x + B * h.y + N * h.z, L = reflect(-V, H); if (dot(L, N) < 0.01) L = reflect(-V, N);
  vec3 ro = P + N * (0.01 + 0.004 * z); vec3 col = vec3(0.0); bool hit = false; float t = 0.0, dt = 0.05 + z * 0.015, lt = 0.0; t = dt * (0.3 + u.x);
  for (int i = 0; i < 20; i++) {
    vec3 q = ro + L * t; vec4 cp = uVPj * vec4(q, 1.0); if (cp.w <= 0.02) break; vec2 uv = cp.xy / cp.w * 0.5 + 0.5; if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) break; float zs = textureLod(uHz, uv, 0.0).r, df = cp.w - zs;
    if (df > 0.0) { if (df > dt * 1.4 + 0.12 + 0.02 * zs) { lt = t; t += dt; dt *= 1.28; continue; }
      float a = lt, b = t; for (int k = 0; k < 5; k++) { float m = (a + b) * 0.5; vec4 c2 = uVPj * vec4(ro + L * m, 1.0); vec2 u2 = c2.xy / c2.w * 0.5 + 0.5; if (c2.w > textureLod(uHz, u2, 0.0).r) { b = m; uv = u2; } else a = m; }
      vec2 e = smoothstep(vec2(0.0), vec2(0.06), uv) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - uv); if (hash12(gl_FragCoord.xy + uProj.z) > e.x * e.y) break; vec3 k = textureLod(uLit, uv, 0.0).rgb; float cl = floor(texelFetch(uG1, ivec2(uv * uRes.xy), 0).a * 3.0 + 0.5); if (cl > 1.5) k *= 1.0 - lampSpecW(s.rough); col = k; hit = true; break; }
    lt = t; t += dt; dt *= 1.28; if (t > 14.0) break;
  }
  if (!hit) { Hit g = traceVox(ro + L * max(lt - 0.05, 0.0), L, 40.0, 56); if (g.t >= 0.0) { vec3 q = ro + L * (max(lt - 0.05, 0.0) + g.t); col = g.alb * (probeIrr(clamp(floor((q + g.n * 0.5 - uPrO.xyz) / uPrS.xyz + 0.5), vec3(0.0), uPrN.xyz - 1.0), g.n) + lightVol(q + g.n * 0.3) * (g.n.y < -0.5 ? 0.12 : 1.4)); if (g.n.y < -0.5) col += lampAt(q, 1.0 - lampSpecW(s.rough)); } }
  o = vec4(min(col, vec3(30.0)), 1.0);
}`;
export const REFL_T = CAMERA + /* glsl */ `out vec4 o; in vec2 vUv; uniform sampler2D uCur, uHist, uVel;
void main() { ivec2 p = ivec2(gl_FragCoord.xy), m = textureSize(uCur, 0) - 1; vec4 c = texelFetch(uCur, p, 0); if (c.a < 0.5) { o = c; return; } vec3 a = vec3(0.0), b = vec3(0.0); float n = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec4 k = texelFetch(uCur, clamp(p + ivec2(x, y), ivec2(0), m), 0); if (k.a < 0.5) continue; k.rgb /= 1.0 + lum(k.rgb); a += k.rgb; b += k.rgb * k.rgb; n += 1.0; }
  a /= n; vec3 sd = sqrt(max(b / n - a * a, 0.0)); vec2 v = texelFetch(uVel, p * 2, 0).rg; vec4 h = textureLod(uHist, vUv - v, 0.0); vec2 q = vUv - v; float k = h.a < 0.5 || q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0 ? 1.0 : 0.10; vec3 hc = clamp(h.rgb / (1.0 + lum(h.rgb)), a - sd * 1.5, a + sd * 1.5); vec3 r = mix(hc, k > 0.5 ? a : c.rgb / (1.0 + lum(c.rgb)), k); o = vec4(r / max(1.0 - lum(r), 0.03), 1.0); }`;

// ---- fog -------------------------------------------------------------------------------------------------
export const FOG = CAMERA + LIGHTS + LV_SAMPLE + /* glsl */ `out vec4 o; in vec2 vUv; uniform sampler2D uHz; uniform vec4 uFog, uFogC; // density, height falloff, far, noise | tint, ambient
uniform highp sampler2D uFlSh; uniform mat4 uFlVP; uniform vec4 uFlP, uFlD, uFlC, uFan[2]; // hub, angle | normal x, z, radius, lamp + 1
void main() { float z = textureLod(uHz, vUv, 0.0).r; vec3 rd = viewRay(vUv); float len = length(rd), D = min(z * len, uFog.z); rd /= len; float n = ign(gl_FragCoord.xy, uProj.z), T = 1.0; vec3 S = vec3(0.0); const int N = 10;
  float pt = 0.0; for (int i = 0; i < N; i++) { float f = (float(i) + 0.5 + (n - 0.5)) / float(N), t1 = (float(i) + 1.0) / float(N); t1 = t1 * t1 * 0.6 + t1 * 0.4; float t = (f * f * 0.6 + f * 0.4) * D, dt = t1 * D - pt; pt = t1 * D; vec3 P = uCam + rd * t;
    float dn = uFog.x * (1.0 + uFog.y * exp(-P.y * 1.6)); if (uFog.w > 0.0) dn *= max(0.0, 1.0 + uFog.w * (vnoise3(P * 0.55 + vec3(uProj.w * 0.05, uProj.w * 0.02, 0.0)) * 2.0 - 1.0));
    vec3 L = lightVol(P) + uFogC.a * uFogC.rgb; for (int k = 0; k < 4; k++) { if (uDynP[k].w <= 0.0) continue; vec3 q = P - uDynP[k].xyz; float d2 = dot(q, q); L += uDynC[k].rgb * 0.020 / (d2 + 0.35) * lampWindow(sqrt(d2), uDynP[k].w); }
    if (uFlP.w > 0.0) { vec3 q = P - uFlP.xyz; float d = length(q), cd = dot(q / max(d, 1e-3), uFlD.xyz); if (cd > uFlD.w) { float r = acos(min(cd, 1.0)) / acos(uFlD.w); vec4 h = uFlVP * vec4(P, 1.0); vec3 c = h.xyz / h.w * 0.5 + 0.5; float v = step(c.z - 0.0002, textureLod(uFlSh, c.xy, 0.0).r); L += uFlC.rgb * uFlP.w * (exp(-r * r * 26.0) + 0.2 * exp(-r * r * 6.0)) / (d * d + 0.3) * v * 0.16; } }
    if (uFan[1].w > 0.5) { int id = int(uFan[1].w - 0.5); vec4 lt = texelFetch(uLightT, ivec2(0, id), 0); vec3 n3 = vec3(uFan[1].x, 0.0, uFan[1].y), q = P - lt.xyz; float qn = dot(q, n3), hn = dot(uFan[0].xyz - lt.xyz, n3); if (qn > hn + 0.12 && dot(q, q) < lt.w * lt.w) { vec3 h = lt.xyz + q * (hn / qn) - uFan[0].xyz; float r = length(h); if (r < uFan[1].z && r > 0.17) { float w = atan(h.y, h.x * n3.z - h.z * n3.x) - uFan[0].w, b = smoothstep(-0.35, 0.25, cos(w * 5.0)), hd = length(q.xz); L += texelFetch(uLightC, ivec2(0, id), 0).rgb * b * polarHard(float(id), q.xz, hd, P.y, lt.y) * lampWindow(length(q), lt.w) / (dot(q, q) + 0.5) * 0.10; } } }
    float a = 1.0 - exp(-dn * dt); S += T * a * L * uFogC.rgb; T *= 1.0 - a; }
  o = vec4(S, T); }`;

// ---- composite: reflections and fog over the lit scene -------------------------------------------------------
export const COMPOSITE = CAMERA + GBUF + BRDF + REFLW + /* glsl */ `out vec4 o; in vec2 vUv; uniform sampler2D uLit, uRefl, uFogT, uHz, uAO;
void main() { ivec2 px = ivec2(gl_FragCoord.xy); float dz = texelFetch(uDepth, px, 0).r, z = dz >= 1.0 ? 1000.0 : linZ(dz); vec3 c = texelFetch(uLit, px, 0).rgb;
  vec2 sz = vec2(textureSize(uHz, 0)), q = vUv * sz - 0.5, b = floor(q), f = q - b; ivec2 m = ivec2(sz) - 1; vec4 fg = vec4(0.0), rf = vec4(0.0); float w = 0.0, wr = 0.0;
  for (int i = 0; i < 4; i++) { vec2 k = vec2(float(i & 1), float(i >> 1)); ivec2 p = clamp(ivec2(b + k), ivec2(0), m); vec2 bl = mix(1.0 - f, f, k); float d = abs(texelFetch(uHz, p, 0).r - z) / (0.03 * z + 0.02), g = bl.x * bl.y / (0.03 + d * d) + 1e-5; fg += texelFetch(uFogT, p, 0) * g; w += g; vec4 r = texelFetch(uRefl, p, 0); rf += vec4(r.rgb, 1.0) * r.a * g; }
  fg /= w; if (dz < 1.0) { vec4 g1 = texelFetch(uG1, px, 0); if (g1.a < 0.5 && g1.z < 0.52 && rf.a > 0.0) { Surf s = readSurf(px); vec3 V = -normalize(viewRay(vUv)); float nv = max(dot(s.N, V), 0.02), ao = textureLod(uAO, vUv, 0.0).r * s.ao, a = s.rough * s.rough; vec3 f0 = mix(vec3(0.04), s.alb, s.metal); if (s.wet > 0.5 && s.rough < 0.1) f0 = vec3(0.03); c += rf.rgb / rf.a * envBRDF(f0, s.rough, nv) * reflW(s.rough) * sat(pow(nv + ao, exp2(-16.0 * a - 1.0)) - 1.0 + ao); } }
  o = vec4(c * fg.a + fg.rgb, 0.0); }`;

// ---- temporal anti-aliasing and upscaling -----------------------------------------------------------------------
export const TAA = /* glsl */ `out vec4 o; in vec2 vUv; uniform sampler2D uCur, uHist, uVel; uniform highp sampler2D uDepth; uniform vec4 uRes, uOut; uniform vec4 uJit; // jitter in internal pixels, reset, exposure
vec3 toY(vec3 c) { return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); } vec3 fromY(vec3 c) { float t = c.x - c.z; return vec3(t + c.y, c.x + c.z, t - c.y); }
vec3 tm(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b)) * uJit.w); } vec3 itm(vec3 c) { return c / max(1e-3, 1.0 - max(c.r, max(c.g, c.b)) * uJit.w); }
vec4 cat(vec2 uv) { vec2 p = uv * uOut.xy, c = floor(p - 0.5) + 0.5, f = p - c, f2 = f * f, f3 = f2 * f, w0 = -0.5 * f3 + f2 - 0.5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1.0, w2 = -1.5 * f3 + 2.0 * f2 + 0.5 * f, w3 = 0.5 * f3 - 0.5 * f2, w12 = w1 + w2; vec2 t0 = (c - 1.0) * uOut.zw, t3 = (c + 2.0) * uOut.zw, t12 = (c + w2 / w12) * uOut.zw;
  vec4 s = textureLod(uHist, vec2(t12.x, t0.y), 0.0) * (w12.x * w0.y) + textureLod(uHist, vec2(t0.x, t12.y), 0.0) * (w0.x * w12.y) + textureLod(uHist, t12, 0.0) * (w12.x * w12.y) + textureLod(uHist, vec2(t3.x, t12.y), 0.0) * (w3.x * w12.y) + textureLod(uHist, vec2(t12.x, t3.y), 0.0) * (w12.x * w3.y); float w = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y; return max(s / w, 0.0); }
void main() { vec2 pos = vUv * uRes.xy; ivec2 c = ivec2(floor(pos + uJit.xy)), m = ivec2(uRes.xy) - 1; vec3 s = vec3(0.0), a = vec3(0.0), b = vec3(0.0); float w = 0.0, bd = 2.0, mw = 0.0, rx = 0.0; ivec2 bp = c; vec3 mn = vec3(1e9), mx = vec3(-1e9);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { ivec2 p = clamp(c + ivec2(x, y), ivec2(0), m); vec4 k4 = texelFetch(uCur, p, 0); vec3 k = toY(tm(k4.rgb)); vec2 d = vec2(p) + 0.5 - uJit.xy - pos; float g = exp(-2.4 * dot(d, d)); s += k * g; w += g; mw = max(mw, g); a += k; b += k * k; mn = min(mn, k); mx = max(mx, k); rx = max(rx, min(k4.a, 1.0)); float z = texelFetch(uDepth, p, 0).r; if (z < bd) { bd = z; bp = p; } }
  s /= w; a /= 9.0; vec3 sd = sqrt(max(b / 9.0 - a * a, 0.0)); vec2 v = texelFetch(uVel, bp, 0).rg, h = vUv - v; bool off = h.x < 0.0 || h.y < 0.0 || h.x > 1.0 || h.y > 1.0 || uJit.z > 0.5;
  if (off) { o = vec4(itm(fromY(s)), 1.0); return; }
  vec3 H = toY(tm(cat(h).rgb)); float sp = length(v * uOut.xy); float gm = mix(1.35, 0.85, sat(sp * 0.25)); vec3 lo = max(mn, a - sd * gm), hi = min(mx, a + sd * gm); vec3 ce = (lo + hi) * 0.5, ex = (hi - lo) * 0.5 + 1e-4, dl = H - ce, un = abs(dl / ex); float mu = max(un.x, max(un.y, un.z)); if (mu > 1.0) H = ce + dl / mu;
  float k = mix(0.055, 0.14, sat(sp * 0.12)) * (0.35 + 0.65 * mw) * (mu > 1.0 ? 1.35 : 1.0); k = max(k, rx * 0.5); o = vec4(max(itm(fromY(mix(H, s, k))), 0.0), 1.0); }`;

// ---- bloom, exposure -----------------------------------------------------------------------------------------------
export const DOWN = /* glsl */ `out vec4 o; in vec2 vUv; uniform sampler2D uSrc; uniform float uFirst;
vec3 S(vec2 p) { vec3 c = textureLod(uSrc, p, 0.0).rgb; return uFirst > 0.5 ? min(c, vec3(40.0)) : c; } vec3 kw(vec3 c) { return uFirst > 0.5 ? c / (1.0 + lum(c) * 0.25) : c; }
void main() { vec2 t = 1.0 / vec2(textureSize(uSrc, 0)); vec3 a = S(vUv + t * vec2(-2, 2)), b = S(vUv + t * vec2(0, 2)), c = S(vUv + t * vec2(2, 2)), d = S(vUv + t * vec2(-2, 0)), e = S(vUv), f = S(vUv + t * vec2(2, 0)), g = S(vUv + t * vec2(-2, -2)), h = S(vUv + t * vec2(0, -2)), i = S(vUv + t * vec2(2, -2)), j = S(vUv + t * vec2(-1, 1)), k = S(vUv + t * vec2(1, 1)), l = S(vUv + t * vec2(-1, -1)), m = S(vUv + t * vec2(1, -1));
  o = vec4(kw((j + k + l + m) * 0.25) * 0.5 + kw((a + b + d + e) * 0.25) * 0.125 + kw((b + c + e + f) * 0.25) * 0.125 + kw((d + e + g + h) * 0.25) * 0.125 + kw((e + f + h + i) * 0.25) * 0.125, 1.0); }`;
export const UP = /* glsl */ `out vec4 o; in vec2 vUv; uniform sampler2D uSrc; uniform float uK; void main() { vec2 t = 1.0 / vec2(textureSize(uSrc, 0)); vec3 s = textureLod(uSrc, vUv, 0.0).rgb * 4.0; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { if (i == 0 && j == 0) continue; s += textureLod(uSrc, vUv + t * vec2(i, j), 0.0).rgb * (i == 0 || j == 0 ? 2.0 : 1.0); } o = vec4(s / 16.0 * uK, 1.0); }`;
export const EXPO = /* glsl */ `out vec4 o; uniform sampler2D uSrc, uPrev; uniform vec4 uE; // dt, min, max, reset
void main() { float s = 0.0, w = 0.0; for (int y = 0; y < 8; y++) for (int x = 0; x < 8; x++) { vec2 p = (vec2(x, y) + 0.5) / 8.0; float k = exp(-dot(p - 0.5, p - 0.5) * 3.0); s += log2(max(lum(textureLod(uSrc, p, 0.0).rgb), 1e-4)) * k; w += k; } float l = exp2(s / w), t = clamp(0.25 / max(l, 1e-4), uE.y, uE.z), p = texelFetch(uPrev, ivec2(0), 0).r; if (uE.w > 0.5 || !(p > 0.0)) p = t; float r = t > p ? 1.1 : 2.6; o = vec4(exp2(mix(log2(p), log2(t), 1.0 - exp(-uE.x * r))), l, 0.0, 1.0); }`;

// ---- the camera: a chest-worn body camera ----------------------------------------------------------------------------
export const POST = /* glsl */ `out vec4 o; in vec2 vUv; uniform sampler2D uSrc, uBloom, uExpo; uniform vec4 uOut, uFx, uFx2, uFx3, uGrade; uniform float uTime, uLens, uCamK; // uFx3: under water, water running off the lens
// drops that sit on the glass and tear down it: offset of the picture behind them
vec2 lensDrops(vec2 p, float k) { vec2 s = vec2(0.0); for (int i = 0; i < 3; i++) { float f = float(i), z = i == 0 ? 5.0 : i == 1 ? 9.0 : 15.0; vec2 q = p * z; float cx = floor(q.x), v = 0.25 + 0.9 * hash12(vec2(cx, f * 7.0 + 1.0)); q.y += (1.0 - k) * v * (i == 0 ? 3.2 : 0.5) + hash12(vec2(cx, f)) * 9.0; vec2 c = vec2(cx, floor(q.y)), h = hash22(c + f * 31.0); if (hash12(c * 1.7 + f) > 0.62) continue; vec2 d = fract(q) - 0.5 - (h - 0.5) * 0.5; d.x += sin(q.y * 2.0 + h.x * 9.0) * 0.05; d.y *= i == 0 ? 0.62 : 0.85; float r = (0.13 + 0.20 * h.x) * smoothstep(0.0, 0.35, k - h.y * 0.35), l = length(d); s += l < r ? d / max(r, 1e-3) * sqrt(1.0 - l * l / (r * r)) * 1.6 / z : vec2(0.0); } return s; }
// uFx: damage, low health, glitch, flash-blind | uFx2: scope (radius), saturation, fade to black, night | uGrade: tint rgb, contrast
vec3 agx(vec3 v) { const mat3 M = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104); v = M * v; v = clamp((log2(max(v, 1e-6)) + 12.47393) / 16.5, 0.0, 1.0); vec3 x2 = v * v, x4 = x2 * x2; v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232;
  float l = dot(v, vec3(0.2126, 0.7152, 0.0722)); v = pow(max(v, 0.0), vec3(1.14)); v = l + (v - l) * 1.14; const mat3 I = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116); return max(I * v, 0.0); }
vec3 src(vec2 p) { return textureLod(uSrc, p, 0.0).rgb; }
void main() { vec2 uv = vUv, c = uv - 0.5; float asp = uOut.x * uOut.w; vec2 ca = c * vec2(asp, 1.0); float r2 = dot(ca, ca); uv = 0.5 + c * (1.0 + uLens * (r2 - 0.25 * asp * asp - 0.25));
  if (uFx3.x > 0.0) uv += vec2(sin(vUv.y * 11.0 + uTime * 1.9) + 0.5 * sin(vUv.y * 23.0 - uTime * 2.7), cos(vUv.x * 9.0 + uTime * 1.6)) * 0.0021 * uFx3.x;
  if (uFx3.y > 0.0) { uv.y += 0.02 * uFx3.y * uFx3.y * sin(vUv.x * 7.0 + uTime * 6.0) * smoothstep(0.75, 1.0, uFx3.y); uv -= lensDrops(vUv * vec2(asp, 1.0), uFx3.y) * 0.34; }
  if (uFx.z > 0.0) { float ln = floor(vUv.y * 90.0), t = floor(uTime * 24.0); float g = step(1.0 - uFx.z * 0.35, hash12(vec2(ln, t))); uv.x += g * (hash12(vec2(ln * 1.3, t + 5.0)) - 0.5) * 0.09 * uFx.z; uv.y += step(0.985, hash12(vec2(t, 3.0))) * 0.02 * uFx.z; }
  float cab = (0.0005 * uCamK + uFx.x * 0.004 + uFx.z * 0.006) * (0.3 + r2 * 2.4); vec2 dir = c; vec3 m = src(uv); vec3 col = vec3(src(uv + dir * cab * 2.0).r, m.g, src(uv - dir * cab * 2.0).b);
  { vec2 t = uOut.zw; vec3 n = src(uv + vec2(0.0, t.y)), s = src(uv - vec2(0.0, t.y)), e = src(uv + vec2(t.x, 0.0)), w = src(uv - vec2(t.x, 0.0)); vec3 mn = min(m, min(min(n, s), min(e, w))), mx = max(m, max(max(n, s), max(e, w))); vec3 a = sqrt(sat(min(mn, 2.0 - mx) / max(mx, 1e-3))); vec3 k = a * -0.105; col = max((col + (n + s + e + w) * k) / (1.0 + 4.0 * k), 0.0); }
  vec3 bl = textureLod(uBloom, uv, 0.0).rgb; float ex = texelFetch(uExpo, ivec2(0), 0).r; col = mix(col, bl, 0.055 + uFx.w * 0.25) + bl * 0.012; col *= ex; col *= 1.0 - 0.34 * smoothstep(0.16, 1.15, r2); col = col * (1.0 + uFx.w * 9.0) + uFx.w * uFx.w * 1.5; col *= uGrade.rgb;
  col = agx(col); float l = lum(col); col = mix(vec3(l), col, uFx2.y * (1.0 - 0.65 * uFx.y)); col = mix(vec3(0.18), col, uGrade.w); col = max(col, 0.0);
  float ed = smoothstep(0.10, 0.75, r2); col = mix(col, col * vec3(0.75, 0.10, 0.07), sat(uFx.x * (0.25 + ed) + uFx.y * ed * (0.55 + 0.2 * sin(uTime * 5.5)))); 
  vec2 gp = floor(vUv * uOut.xy); float g = hash12(gp + fract(uTime * 7.13) * 611.0) + hash12(gp * 1.7 + fract(uTime * 3.7) * 313.0) - 1.0; float gb = hash12(floor(gp * 0.5) + fract(uTime * 5.3) * 97.0) - 0.5; col += (g * 0.020 + gb * 0.014) * (0.25 + 0.75 * uCamK) * (0.35 + 0.9 * (1.0 - l)) * (1.0 + uFx.z * 3.0);
  if (uFx.z > 0.0) { float sn = hash12(vec2(gp.y, floor(uTime * 60.0))); col = mix(col, vec3(sn * 0.6), step(1.0 - uFx.z * 0.06, hash12(vec2(floor(gp.y * 0.33), floor(uTime * 30.0) + 9.0))) * 0.6); }
  if (uFx2.x > 0.0) { // telescopic sight: eye box, tube, etched reticle with a lit centre
    vec2 q = ca / 0.465; float r = length(q), px = uOut.w / 0.465; vec2 eb = vec2(sin(uTime * 0.7), cos(uTime * 0.53)) * 0.018; float th = px * 0.85, aq = max(abs(q.x), abs(q.y)); vec2 d = abs(q);
    float fine = (1.0 - smoothstep(th * 0.5, th * 0.5 + px, min(d.x, d.y))) * step(0.012, aq) * step(aq, 0.56), post = (1.0 - smoothstep(0.009, 0.009 + px, min(d.x, d.y))) * smoothstep(0.55, 0.56, aq) * (q.y > 0.55 && d.x < 0.02 ? 0.0 : 1.0); vec2 mq = vec2(d.y < d.x ? d.x : d.y, min(d.x, d.y)); float md = abs(fract(mq.x / 0.11 + 0.5) - 0.5) * 0.11, dots = (1.0 - smoothstep(0.0055, 0.0055 + px, length(vec2(md, mq.y)))) * step(0.06, mq.x) * step(mq.x, 0.5);
    col = mix(col, vec3(0.004), sat(max(max(fine, post), dots)) * 0.96); col = mix(col, vec3(1.0, 0.10, 0.05), (1.0 - smoothstep(0.0035, 0.0035 + px * 1.4, r)) * 0.95);
    float sh = smoothstep(0.80, 1.0, length(q + eb)); col *= 1.0 - sh * 0.92; float ring = smoothstep(0.985, 0.985 + px * 2.0, r); float lip = smoothstep(1.0, 1.02, r) * smoothstep(1.10, 1.03, r) * (0.5 + 0.5 * (q.y / max(r, 1e-3))); col = mix(col, vec3(0.012) * lip + 0.001, ring * uFx2.x); }
  col *= 1.0 - uFx2.z; col = max(col, 0.0); o = vec4(col + (hash12(gp + 0.5) - 0.5) / 255.0, 1.0); }`;
