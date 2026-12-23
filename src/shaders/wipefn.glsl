// Wipers: how long ago a blade passed a point of the windshield (needs vLp, vLn: position and normal in the car)
uniform vec4 uWp, uWs, uWq; // wiper: running, blade position, place in the cycle, active share | windshield: bottom y z, top y z | half width, cycles per second, speed
float wiper(out float blade, out float smear) { // how long ago a blade passed (s)
  blade = 0.0; smear = 0.0; float since = 1e3; vec3 n = normalize(vLn); if (vLp.z < uWs.w - 0.12 || abs(n.z) < 0.22 || abs(n.x) > 0.86) return since; vec2 U = uWs.zw - uWs.xy; float L = length(U); U /= L; float u = dot(vLp.yz - uWs.xy, U);
  for (int j = 0; j < 2; j++) { vec2 d = vec2(vLp.x - uWq.x * (j == 0 ? 0.60 : -0.13), u + 0.035); float r = length(d), a = atan(d.y, -d.x), R1 = min(uWq.x * (j == 0 ? 0.98 : 0.86), L * 1.02), R0 = R1 * 0.20, p = (a - 0.075) / 1.60; float at = 0.075 + 1.60 * uWp.y, off = (a - at) * r; if (r > R0 && r < R1) { blade = max(blade, smoothstep(0.0075, 0.0045, abs(off))); if (p > 0.0 && p < 1.0 && uWp.x > 0.5) { float c1 = acos(1.0 - 2.0 * p) / 6.2831853, s = min(fract(uWp.z - c1 * uWp.w), fract(uWp.z - (1.0 - c1) * uWp.w)) / max(uWq.y, 0.05); since = min(since, s); smear = max(smear, exp(-s * 5.0) * (0.35 + 0.65 * vn(vec2(r * 90.0, 3.0)))); } } if (r < R1 * 0.62) blade = max(blade, smoothstep(0.0065, 0.0040, abs(off + 0.012 * (1.0 - r / R1)))); }
  return since;
}
