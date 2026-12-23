// Lamps of moving cars. uHP: place, reach. uHD: direction, kind (0 sealed beam, 1 projector with a sharp cut-off, 2 soft glow of tail lamps and indicators). uHC: colour x intensity, shadow layer or -1
uniform vec4 uHP[12], uHD[12], uHC[12]; uniform int uNH;
vec3 beamAt(int i, vec3 P, out vec3 l) { // light arriving at P on a surface facing the lamp; l points to the lamp
  vec3 v = P - uHP[i].xyz; float d2 = dot(v, v), r = uHP[i].w; l = vec3(0.0, 1.0, 0.0); if (d2 > r * r) return vec3(0.0); float d = max(sqrt(d2), 0.05); vec3 u = v / d, D = uHD[i].xyz; l = -u; float c = dot(u, D), k = uHD[i].w, at = sq(sat(1.0 - sq(d2 / (r * r))));
  if (k > 1.5) return uHC[i].rgb * at * sq(sat(c * 0.75 + 0.25)) / (d2 + 0.12); if (c < 0.25) return vec3(0.0);
  vec3 S = normalize(vec3(D.z, 0.0, -D.x)), U = cross(D, S); float h = dot(u, S) / c, e = dot(u, U) / c, cut = 0.034 * smoothstep(0.01, -0.12, h) - 0.004, soft = mix(0.05, 0.010, k), below = smoothstep(cut + soft, cut - soft, e), w = mix(1.45, 1.0, k);
  float hot = exp(-sq((h + 0.03) / (0.15 * w)) - sq((e + 0.028) / (0.036 * w))), wide = exp(-sq(h / 0.62) - sq((e + 0.07) / 0.15)); float I = below * (hot + wide * 0.30) + 0.010 * exp(-sq(h / 0.8) - sq(e / 0.6)); return uHC[i].rgb * at * I / (d2 + 0.25);
}
