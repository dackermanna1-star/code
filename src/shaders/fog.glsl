#include "common"
#include "fsq"
#ifdef FRAG
in vec2 vUv; out vec4 o; uniform sampler2D tDepth;
float dens(float y) { return uFog.x * exp(-max(y, -4.0) * uFog.y); }
float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }
#if MODE == 0
uniform sampler2DArrayShadow tShC; uniform sampler2D tZ; // half-res sun shafts: integral of lit density
void main() {
  float z = textureLod(tZ, vUv, 0.0).r; vec3 F = worldPos(vUv, 0.5) - uCam.xyz; vec3 d = normalize(F); float cz = dot(d, -vec3(uView[0][2], uView[1][2], uView[2][2])); float dist = min(z / max(cz, 0.1), 110.0); const int N = 14; float n = ignT(gl_FragCoord.xy), acc = 0.0, t0 = 0.0;
  for (int i = 0; i < N; i++) { float t1 = dist * pow((float(i) + 1.0) / float(N), 1.6), dt = t1 - t0, t = t0 + dt * n; t0 = t1; vec3 P = uCam.xyz + d * t; float vz = t * cz; int c = vz < uSplit.x ? 0 : vz < uSplit.y ? 1 : vz < uSplit.z ? 2 : 3; vec4 s = uShadowVP[c] * vec4(P, 1.0); vec3 q = s.xyz * 0.5 + 0.5; float v = q.z >= 1.0 || q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0 ? 1.0 : SHTEX(tShC, vec4(q.xy, float(c), q.z)); acc += v * dens(P.y) * dt; }
  o = vec4(acc, 0, 0, 1);
}
#else
#include "skyfn"
uniform sampler2D tShaft, tZ;
void main() {
  float d = texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).r; vec3 P = worldPos(vUv, d), v = P - uCam.xyz; float D = length(v); v /= D; if (d >= 1.0) D = 14000.0;
  float k = v.y * uFog.y, y0 = uCam.y, od = uFog.x * exp(-max(y0, -4.0) * uFog.y) * (abs(k * D) > 1e-4 ? (1.0 - exp(-k * D)) / k : D); od = min(od, 12.0); float T = exp(-od);
  vec2 ts = vec2(textureSize(tShaft, 0)); vec2 p = vUv * ts - 0.5; ivec2 b = ivec2(floor(p)); vec2 f = fract(p); float z = linZ(d), s = 0.0, w = 0.0; for (int i = 0; i < 4; i++) { ivec2 q = clamp(b + ivec2(i & 1, i >> 1), ivec2(0), ivec2(ts) - 1); float ww = ((i & 1) == 1 ? f.x : 1.0 - f.x) * ((i >> 1) == 1 ? f.y : 1.0 - f.y) + 0.02; ww /= 0.05 + abs(texelFetch(tZ, q, 0).r - z) / z; s += texelFetch(tShaft, q, 0).r * ww; w += ww; } s /= w;
  float c = dot(v, uSun.xyz), nearOd = min(od, uFog.x * 110.0); vec3 sunS = uSunCol.rgb * PI * (hg(c, uFog.z) * 0.65 + hg(c, 0.2) * 0.35); vec3 hz = skyLut(normalize(vec3(v.x, max(v.y, 0.012) , v.z)), uSun.xyz) * uNight.w + cityGlow(vec3(v.x, max(v.y, 0.0), v.z)); vec3 ambS = uSH[0].rgb * 0.282;
  // near field: shadowed single scattering. far field: converges to horizon sky
  vec3 nearIn = (sunS * s * uFog.w + ambS * nearOd) * exp(-nearOd * 0.5); float farT = exp(-max(0.0, od - nearOd)); vec3 inS = d >= 1.0 ? sunS * s * uFog.w * exp(-nearOd) * 0.55 : nearIn + hz * (1.0 - farT) * exp(-nearOd); float Tr = d >= 1.0 ? 1.0 : T; o = vec4(fin(inS), Tr);
}
#endif
#endif
