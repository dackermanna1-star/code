#include "common"
#include "fsq"
#ifdef FRAG
in vec2 vUv; out vec4 o;
#if MODE == 0
#include "skyfn"
void main() { vec3 d = octDec(vUv * 2.0 - 1.0); vec3 c = d.y > 0.0 ? skyNoSun(d) : mix(skyNoSun(normalize(vec3(d.x, 0.01, d.z))), uGround.rgb, smoothstep(0.0, 0.12, -d.y)); o = vec4(c, 1); } // sky -> octahedral
#elif MODE == 1
uniform sampler2DArray tSrc; uniform float uLod, uRough, uLayer; // GGX prefilter from the previous mip
void main() {
  vec3 N = octDec(vUv * 2.0 - 1.0), up = abs(N.y) < 0.99 ? vec3(0, 1, 0) : vec3(1, 0, 0), T = normalize(cross(up, N)), B = cross(N, T); float a = uRough * uRough, w = 0.0; vec3 c = vec3(0); const int K = 32; float sz = float(textureSize(tSrc, int(uLod)).x), bd = 0.5 / sz;
  for (int i = 0; i < K; i++) { float u = (float(i) + 0.5) / float(K), ph = float(i) * 2.39996323; float ct = sqrt((1.0 - u) / (1.0 + (a * a - 1.0) * u)), st = sqrt(1.0 - ct * ct); vec3 h = T * st * cos(ph) + B * st * sin(ph) + N * ct, l = 2.0 * ct * h - N; float nl = dot(N, l); if (nl > 0.0) { vec2 uv = clamp(octEnc(l) * 0.5 + 0.5, bd, 1.0 - bd); c += min(textureLod(tSrc, vec3(uv, uLayer), uLod).rgb, vec3(80.0)) * nl; w += nl; } }
  o = vec4(c / max(w, 1e-3), 1);
}
#elif MODE == 2
uniform sampler2DArray tFaces; // six rendered faces -> octahedral layer
void main() {
  vec3 d = octDec(vUv * 2.0 - 1.0), a = abs(d); float f; vec2 u; float m;
  if (a.x >= a.y && a.x >= a.z) { m = a.x; f = d.x > 0.0 ? 0.0 : 1.0; u = vec2(d.x > 0.0 ? -d.z : d.z, -d.y); } else if (a.y >= a.z) { m = a.y; f = d.y > 0.0 ? 2.0 : 3.0; u = vec2(d.x, d.y > 0.0 ? d.z : -d.z); } else { m = a.z; f = d.z > 0.0 ? 4.0 : 5.0; u = vec2(d.z > 0.0 ? d.x : -d.x, -d.y); }
  vec2 s = vec2(textureSize(tFaces, 0).xy); vec2 uv = clamp(u / m * 0.5 + 0.5, 0.5 / s, 1.0 - 0.5 / s); o = vec4(textureLod(tFaces, vec3(uv, f), 0.0).rgb, 1);
}
#else
uniform sampler2D tEnv; // SH projection: 9x1 target, radiance convolved with cosine lobe / PI
void main() {
  int c = int(gl_FragCoord.x); vec3 s = vec3(0); const int A = 48, E = 24; float dA = 0.0;
  for (int j = 0; j < E; j++) for (int i = 0; i < A; i++) {
    float th = PI * (float(j) + 0.5) / float(E), ph = 2.0 * PI * (float(i) + 0.5) / float(A), st = sin(th); vec3 d = vec3(st * cos(ph), cos(th), st * sin(ph)); vec3 L = textureLod(tEnv, octEnc(d) * 0.5 + 0.5, 0.0).rgb * st; float x = d.x, y = d.y, z = d.z;
    float Y = c == 0 ? 0.282095 : c == 1 ? 0.488603 * y : c == 2 ? 0.488603 * z : c == 3 ? 0.488603 * x : c == 4 ? 1.092548 * x * y : c == 5 ? 1.092548 * y * z : c == 6 ? 0.315392 * (3.0 * z * z - 1.0) : c == 7 ? 1.092548 * x * z : 0.546274 * (x * x - y * y); s += L * Y;
  }
  s *= (PI / float(E)) * (2.0 * PI / float(A)); o = vec4(s * (c == 0 ? 1.0 : c < 4 ? 2.0 / 3.0 : 0.25), 1);
}
#endif
#endif
