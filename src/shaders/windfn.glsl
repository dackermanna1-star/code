// Layered wind: slow canopy sway, branch bob, leaf flutter. w: x = height weight, y = branch weight, z = flutter weight, ph = phase
vec3 windOffset(vec3 p, vec3 root, vec4 w, float t) {
  vec2 d = uWind.xy; float s = uWind.z; float gust = 0.55 + 0.45 * sin(t * 0.31 + dot(root.xz, d) * 0.045) * sin(t * 0.173 + dot(root.xz, d) * 0.021 + 1.7); gust = mix(1.0, gust * 1.5, uWind.w); float a = s * gust;
  float sway = sin(t * 0.83 + root.x * 0.37 + root.z * 0.21) * 0.6 + sin(t * 1.71 + root.z * 0.53) * 0.25 + 0.55;
  vec3 o = vec3(d.x, 0.0, d.y) * sway * w.x * a;
  float b = sin(t * 2.13 + w.w * 6.2831 + p.x * 0.35) * 0.65 + sin(t * 3.31 + w.w * 11.0 + p.z * 0.5) * 0.35;
  o += vec3(d.x * 0.45, 0.55, d.y * 0.45) * b * w.y * a;
  vec3 f = vec3(sin(t * 7.1 + p.x * 9.0 + w.w * 40.0), sin(t * 8.3 + p.z * 8.0 + w.w * 23.0), sin(t * 6.4 + p.y * 9.0 + w.w * 31.0));
  return o + f * w.z * a;
}
