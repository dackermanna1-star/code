// Physically based atmosphere (Rayleigh + Mie + ozone, multiple scattering LUT), units: km
const float RG = 6360.0, RT = 6460.0;
uniform float uHaze; // aerosol multiplier (LA marine-layer / smog haze)
const vec3 RAY = vec3(5.802, 13.558, 33.1) * 1e-3;
const vec3 OZO = vec3(0.650, 1.881, 0.085) * 1e-3;
void medium(float h, out vec3 sR, out vec3 sM, out vec3 ext) {
  float r = exp(-h / 8.0), m = exp(-h / 1.2) * uHaze, o = max(0.0, 1.0 - abs(h - 25.0) / 15.0);
  sR = RAY * r; sM = vec3(3.996e-3) * m; ext = sR + sM + vec3(4.4e-4) * m + OZO * o;
}
float raySphere(vec3 o, vec3 d, float R) { float b = dot(o, d), c = dot(o, o) - R * R, h = b * b - c; if (h < 0.0) return -1.0; h = sqrt(h); float a = -b - h, e = -b + h; return a > 0.0 ? a : (e > 0.0 ? e : -1.0); }
vec2 transUV(float r, float mu) {
  float H = sqrt(RT * RT - RG * RG), rho = sqrt(max(0.0, r * r - RG * RG)), disc = r * r * (mu * mu - 1.0) + RT * RT;
  float d = max(0.0, -r * mu + sqrt(max(0.0, disc))), a = RT - r, b = rho + H; return vec2((d - a) / (b - a), rho / H);
}
float phR(float c) { return 3.0 / (16.0 * PI) * (1.0 + c * c); }
float phM(float c, float g) { float g2 = g * g; return 3.0 / (8.0 * PI) * (1.0 - g2) * (1.0 + c * c) / ((2.0 + g2) * pow(max(1e-4, 1.0 + g2 - 2.0 * g * c), 1.5)); }
