#include "common"
#ifdef VERT
out vec2 vUv; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 1.0, 1.0); }
#else
#include "skyfn"
in vec2 vUv; layout(location = 0) out vec4 o; uniform vec3 uDisc; uniform float uStars;
void main() {
  vec3 d = normalize(worldPos(vUv, 1.0) - uCam.xyz); vec3 c = skyLut(d, uSun.xyz) * uNight.w + cityGlow(d); vec4 k = cloudMap(d);
  float cs = dot(d, uSun.xyz), r = acos(clamp(cs, -1.0, 1.0)) / uSun.w; if (r < 1.25) { float mu = sqrt(max(0.0, 1.0 - r * r)); c += uDisc * (1.0 - 0.6 * (1.0 - mu)) * smoothstep(1.08, 0.94, r) * step(-0.01, d.y); }
  if (uStars > 0.0) { vec3 q = d * 220.0; vec3 i = floor(q); float h = h13(i); if (h > 0.9965) { vec3 f = fract(q) - 0.5; c += vec3(0.8, 0.9, 1.0) * uStars * smoothstep(0.35, 0.0, length(f)) * (h - 0.9965) * 140.0 * sat(d.y * 4.0); } }
  o = vec4(fin(c * k.a + k.rgb), 1.0);
}
#endif
