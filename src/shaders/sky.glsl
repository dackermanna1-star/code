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
  vec3 q = c * k.a + k.rgb;
  if (uWx.x > 0.0 || uWx.w > 0.0) { // the flash lights the cloud from inside, brightest around the channel
    float az = atan(d.x, -d.z) - uWx.y; az -= 6.2831853 * floor(az / 6.2831853 + 0.5); float el = asin(clamp(d.y, -1.0, 1.0)), g = exp(-(az * az * 2.2 + sq(el - 0.42) * 2.6)); q += uWx.x * vec3(0.72, 0.82, 1.0) * (0.22 + 1.5 * g) * (0.45 + 0.8 * sat(luma(k.rgb) / (luma(uOver.rgb) * 1.15 + uNight.x * 0.060 + 1e-5)));
    if (uWx.w > 0.0 && el > -0.02 && el < 0.50) { float s = uWx.z, x = 0.0, y = el * 13.0, amp = 0.055; for (int i = 0; i < 6; i++) { x += (vn(vec2(y + s * 7.0, s + float(i) * 9.0)) - 0.5) * amp; y *= 2.1; amp *= 0.47; } float px = 1.6 * uRes.w / max(uProj[1][1] * 0.5, 0.1), l = abs(az - x), br = smoothstep(0.50, 0.40, el); q += vec3(0.80, 0.88, 1.0) * uWx.w * br * (smoothstep(px * 1.6, px * 0.4, l) * 26.0 + exp(-l * 60.0) * 1.1);
      for (int j = 0; j < 3; j++) { float e0 = 0.40 - 0.10 * float(j) - 0.04 * h12(vec2(s, float(j))), dd = e0 - el; if (dd > 0.0 && dd < 0.16) { float sg = h12(vec2(s * 3.0, float(j) + 2.0)) > 0.5 ? 1.0 : -1.0, xb = dd * sg * (0.7 + h12(vec2(s, float(j) + 5.0))) + (vn(vec2(el * 60.0, s + float(j))) - 0.5) * 0.022, x0 = 0.0, y2 = e0 * 13.0, a2 = 0.055; for (int i = 0; i < 6; i++) { x0 += (vn(vec2(y2 + s * 7.0, s + float(i) * 9.0)) - 0.5) * a2; y2 *= 2.1; a2 *= 0.47; } q += vec3(0.80, 0.88, 1.0) * uWx.w * smoothstep(px * 1.1, px * 0.2, abs(az - x0 - xb)) * 7.0 * (1.0 - dd / 0.16); } } } }
  o = vec4(fin(q), 1.0);
}
#endif
