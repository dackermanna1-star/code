#include "common"
#include "fsq"
#ifdef FRAG
#include "brdf"
#include "gifn"
#include "probefn"
#define SSR_MAX mix(0.34, 0.46, uWet.x)
in vec2 vUv; out vec4 o; uniform sampler2D tAlb, tNrm, tMat, tDepth, tLit, tSSR, tEnv; uniform float uUseSSR;
vec3 envSky(vec3 d, float rough) { float s = float(textureSize(tEnv, 0).x), lod = rough * 5.0; vec2 uv = octEnc(d) * 0.5 + 0.5; float b = 0.5 * exp2(lod) / s; return textureLod(tEnv, clamp(uv, b, 1.0 - b), lod).rgb; }
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); float d = texelFetch(tDepth, px, 0).r; if (d >= 1.0) discard; vec4 A = texelFetch(tAlb, px, 0), M = texelFetch(tMat, px, 0); int id = int(M.a * 255.0 + 0.5);
  vec3 P = worldPos(vUv, d), N = octDec(texelFetch(tNrm, px, 0).xy), V = normalize(uCam.xyz - P); float nv = max(dot(N, V), 1e-3); if (dot(N, V) < 0.0) N = normalize(N - V * dot(N, V) * 1.02); vec3 R = reflect(-V, N); float ao = texelFetch(tLit, px, 0).a, noise = ignT(gl_FragCoord.xy + 9.0), w; bool fol = id == 2 || id == 5;
  float rough = id == 3 ? max(M.b, 0.02) : M.r, so = sat(pow(nv + ao, exp2(-16.0 * rough - 1.0)) - 1.0 + ao); vec3 f0 = id == 3 ? vec3(0.04) : id == 7 ? vec3(mix(0.04, 0.021, M.b)) : mix(vec3(fol ? 0.028 : 0.04), A.rgb, M.g);
  float inGI = giFade(P); vec3 rad; if (rough < 0.62 && !fol && inGI > 0.05) { rad = probeRefl(P, R, rough, noise, w); rad = mix(envSky(R, rough), rad, inGI); } else { rad = envSky(R, rough); }
  // occlude sky-only reflections with the local irradiance level
  if (inGI > 0.0) { vec3 g = giMean(P + N * uGISize.w * 0.6); float k = sat(luma(g) / max(luma(uSH[0].rgb) * 0.282, 1e-4) * 1.35); if (rough >= 0.62 || fol) rad = mix(rad, rad * k * k + g * (1.0 - k), inGI); }
  rad += uWx.x * vec3(0.80, 0.88, 1.0) * sat(R.y * 1.5 + 0.2);
  if (uUseSSR > 0.0 && rough < SSR_MAX) { vec4 s = textureLod(tSSR, vUv, 0.0); if (rough > 0.1) { vec2 o = 1.6 / vec2(textureSize(tSSR, 0)) * (0.6 + rough * 3.0); float a = noise * 6.2831853; vec2 e1 = vec2(cos(a), sin(a)) * o, e2 = vec2(-e1.y * o.x / o.y, e1.x * o.y / o.x); s = (s + textureLod(tSSR, vUv + e1, 0.0) + textureLod(tSSR, vUv - e1, 0.0) + textureLod(tSSR, vUv + e2, 0.0) + textureLod(tSSR, vUv - e2, 0.0)) * 0.2; } rad = mix(rad, s.rgb / max(s.a, 1e-3), s.a); }
  vec2 e = envBRDF(rough, fol ? max(nv, 0.4) : nv); vec3 sp = rad * (f0 * e.x + e.y) * so;
  if (id == 3) { vec3 bf = mix(vec3(0.03), A.rgb, M.g * 0.85); vec2 b = envBRDF(M.r, nv); vec3 r2 = envSky(R, M.r); if (inGI > 0.05) { vec3 pr = probeRefl(P, R, M.r, noise, w); r2 = mix(r2, pr, inGI); } sp = sp + r2 * (bf * b.x + b.y * 0.5) * so * (1.0 - (0.04 * e.x + e.y)); }
  if (id == 4) { float f = 0.045 + 0.955 * pow(max(1.0 - nv, 0.0), 5.0); sp = rad * f; }
  if (fol) sp *= 0.4 * A.a; if (id == 11) sp = mix(sp, vec3(luma(sp)), 0.75) * min(A.a * 1.5, 1.0); o = vec4(fin(sp), 0.0);
}
#endif
