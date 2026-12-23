// Water standing on paint and glass. xy = slope of the drop surface, z = coverage. p in metres, px = metres per pixel.
vec3 beads(vec2 p, float px, float wet) {
  vec3 r = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    float s = i == 0 ? 0.0095 : 0.021, f = sat(1.6 - px / (s * 0.26)); if (f <= 0.0) continue; vec2 q = p / s + float(i) * 7.3, c = floor(q), h = h22(c + 3.1); if (h.x > wet * (i == 0 ? 0.80 : 0.42)) continue;
    float R = 0.17 + 0.25 * h12(c + 9.0); vec2 d = fract(q) - 0.5 - (h - 0.5) * 0.5; float l = length(d) / R; if (l < 1.0) r = vec3(d / R * f, f * (1.0 - smoothstep(0.85, 1.0, l)));
  }
  return r;
}
vec3 runs(vec2 p, float px, float wet, float t) { // drops sliding down a pane or a door, each leaving a thin trail. p.y points up
  float s = 0.042, f = sat(1.5 - px / 0.0045); if (f <= 0.0) return vec3(0.0); float c = floor(p.x / s), h = h12(vec2(c, 4.0)), H = 0.45 + 0.5 * h, y = (p.y + t * (0.03 + 0.09 * h)) / H + h * 9.0, k = floor(y), h2 = h12(vec2(c, k)); if (h2 > wet * 0.75) return vec3(0.0);
  float yy = (y - k) * H - 0.03, dx = (fract(p.x / s) - 0.5) * s - (h2 - 0.25) * 0.020 - sin(p.y * 34.0 + h2 * 40.0) * 0.0022, R = 0.0036 + 0.0026 * h2; vec2 d = vec2(dx, yy > 0.0 ? yy * 0.55 : yy); float l = length(d) / R; if (l < 1.0) return vec3(d / R, 1.0) * f;
  float tr = yy > 0.0 ? (1.0 - smoothstep(R * 0.35, R * 0.7, abs(dx))) * (1.0 - yy / H) : 0.0; return vec3(dx / R * tr, 0.0, tr * 0.6) * f;
}
