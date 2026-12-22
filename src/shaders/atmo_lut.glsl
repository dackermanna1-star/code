#include "common"
#include "fsq"
#ifdef FRAG
#include "atmo"
in vec2 vUv; out vec4 o;
uniform vec3 uL; uniform sampler2D tTrans, tMulti;
vec3 trans(float r, float mu) { return textureLod(tTrans, transUV(r, mu), 0.0).rgb; }
#if MODE == 0
void main() { // transmittance
  float H = sqrt(RT * RT - RG * RG), rho = H * vUv.y, r = sqrt(rho * rho + RG * RG), a = RT - r, b = rho + H, d = a + vUv.x * (b - a);
  float mu = d == 0.0 ? 1.0 : clamp((H * H - rho * rho - d * d) / (2.0 * r * d), -1.0, 1.0);
  vec3 p = vec3(0, r, 0), dir = vec3(sqrt(max(0.0, 1.0 - mu * mu)), mu, 0); float L = max(0.0, raySphere(p, dir, RT)), dt = L / 40.0; vec3 od = vec3(0);
  for (int i = 0; i < 40; i++) { float h = length(p + dir * dt * (float(i) + 0.5)) - RG; vec3 a1, b1, e; medium(max(0.0, h), a1, b1, e); od += e * dt; }
  o = vec4(exp(-od), 1);
}
#elif MODE == 1
void main() { // isotropic multiple scattering (Hillaire 2020)
  float muS = vUv.x * 2.0 - 1.0, r = RG + max(0.01, vUv.y * (RT - RG)); vec3 L = vec3(sqrt(max(0.0, 1.0 - muS * muS)), muS, 0), p0 = vec3(0, r, 0), lum = vec3(0), fms = vec3(0);
  for (int i = 0; i < 64; i++) {
    float u = (float(i / 8) + 0.5) / 8.0, v = (float(i % 8) + 0.5) / 8.0, ct = 1.0 - 2.0 * u, st = sqrt(1.0 - ct * ct), ph = 2.0 * PI * v; vec3 d = vec3(st * cos(ph), ct, st * sin(ph));
    float tg = raySphere(p0, d, RG), tt = tg > 0.0 ? tg : raySphere(p0, d, RT), dt = tt / 20.0; vec3 T = vec3(1);
    for (int j = 0; j < 20; j++) {
      vec3 p = p0 + d * dt * (float(j) + 0.5); float rr = length(p); vec3 sR, sM, e; medium(rr - RG, sR, sM, e); vec3 sS = sR + sM, st2 = exp(-e * dt), ie = max(e, vec3(1e-6)); vec3 up = p / rr; float ms = dot(up, L);
      float sh = raySphere(p, L, RG) > 0.0 ? 0.0 : 1.0; vec3 S = sS * trans(rr, ms) * sh / (4.0 * PI); lum += T * (S - S * st2) / ie; fms += T * (sS - sS * st2) / ie; T *= st2;
    }
    if (tg > 0.0) { vec3 p = p0 + d * tg, n = normalize(p); float ms = dot(n, L); lum += T * trans(RG, ms) * max(0.0, ms) * 0.25 / PI; }
  }
  lum /= 64.0; fms /= 64.0; o = vec4(lum / (1.0 - fms), 1);
}
#else
uniform vec3 uE;
void main() { // sky-view: x = azimuth from sun, y = elevation (finer near the horizon)
  float az = vUv.x * 2.0 * PI, v = vUv.y * 2.0 - 1.0, el = sign(v) * v * v * PI * 0.5; vec3 d = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
  vec3 L = uL, p0 = vec3(0, RG + 0.08, 0); float tg = raySphere(p0, d, RG), tt = tg > 0.0 ? tg : raySphere(p0, d, RT), c = dot(d, L); vec3 T = vec3(1), lum = vec3(0); float t = 0.0, pr = phR(c), pm = phM(c, 0.78);
  for (int i = 0; i < 40; i++) {
    float t1 = tt * sq((float(i) + 1.0) / 40.0), dt = t1 - t; vec3 p = p0 + d * (t + dt * 0.5); t = t1; float rr = length(p); vec3 sR, sM, e; medium(rr - RG, sR, sM, e); vec3 up = p / rr; float ms = dot(up, L); vec3 st2 = exp(-e * dt);
    float sh = raySphere(p, L, RG) > 0.0 ? 0.0 : 1.0; vec3 S = (sR * pr + sM * pm) * trans(rr, ms) * sh + (sR + sM) * textureLod(tMulti, vec2(ms * 0.5 + 0.5, (rr - RG) / (RT - RG)), 0.0).rgb;
    lum += T * (S - S * st2) / max(e, vec3(1e-6)); T *= st2;
  }
  o = vec4(lum * uE, 1);
}
#endif
#endif
