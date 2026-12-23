#include "common"
#include "fsq"
#ifdef FRAG
#include "skyfn"
#include "gifn"
// One height slice of the irradiance volume: every probe traces a few rays through the voxel world.
in vec2 vUv; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2;
uniform sampler3D tVox, tVoxN; uniform sampler2DArrayShadow tShC; uniform int uLayer, uRay0, uRays; uniform float uVoxel; uniform ivec3 uVN; // voxel dims (x, z, y)
int bitfieldRev9(int i) { int r = 0; for (int k = 0; k < 9; k++) { r = (r << 1) | (i & 1); i >>= 1; } return r; }
vec3 fib(int i) { float b = float(bitfieldRev9(i)) + 0.5; float y = 1.0 - 2.0 * b / 512.0, r = sqrt(1.0 - y * y), a = b * 2.39996323; return vec3(r * cos(a), y, r * sin(a)); }
float vis(vec3 P) { vec4 s = uShadowVP[3] * vec4(P + uSun.xyz * 0.5, 1.0); vec3 q = s.xyz * 0.5 + 0.5; if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return 1.0; return SHTEX(tShC, vec4(q.xy, 3.0, q.z)); }
vec4 vox(ivec3 c) { return texelFetch(tVox, c.xzy, 0); }
void main() {
  ivec2 pi = ivec2(gl_FragCoord.xy); vec3 P = uGIMin.xyz + (vec3(float(pi.x), float(uLayer), float(pi.y)) + 0.5) * uGISize.w; ivec3 dims = uVN.xzy; vec3 ro = (P - uGIMin.xyz) / uVoxel;
  float sol = 0.0; for (int i = 0; i < 8; i++) sol += step(0.92, vox(ivec3(ro) - ivec3(i & 1, (i >> 1) & 1, i >> 2)).a);
  if (sol > 5.5) { // buried or wedged into a corner: dilate from valid neighbours so interpolation does not leak darkness
    vec4 a = vec4(0), b = vec4(0), c = vec4(0); float w = 0.0; ivec3 g = ivec3(pi, uLayer), m = textureSize(tG0, 0) - 1;
    for (int i = 0; i < 6; i++) { ivec3 d = ivec3(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0, i == 4 ? 1 : i == 5 ? -1 : 0), q = clamp(g + d, ivec3(0), m); vec4 s = texelFetch(tG0, q, 0); float k = step(1e-4, s.x) * (i == 4 ? 2.0 : 1.0); a += s * k; b += texelFetch(tG1, q, 0) * k; c += texelFetch(tG2, q, 0) * k; w += k; }
    w = max(w, 1e-3); o0 = a / w; o1 = b / w; o2 = c / w; return;
  }
  vec4 r = vec4(0), g = vec4(0), bl = vec4(0);
  for (int k = 0; k < uRays; k++) {
    int idx = (uRay0 + k) & 511; vec3 d = fib(idx); vec3 inv = 1.0 / (d + vec3(1e-6)); ivec3 st = ivec3(sign(d)), c = ivec3(floor(ro + sign(d) * 0.02)); /* probes sit on voxel corners: start in the voxel the ray leaves through */ vec3 td = abs(inv), tm = (vec3(c) + max(sign(d), 0.0) - ro) * inv; float t = 0.0, rnd = h13(P * 3.1 + float(idx) * 0.37); bool hit = false; vec4 v = vec4(0);
    for (int i = 0; i < 80; i++) {
      if (any(lessThan(c, ivec3(0))) || any(greaterThanEqual(c, dims))) break; v = vox(c); if (v.a > 0.0) { rnd -= v.a; if (rnd < 0.0 || v.a > 0.95) { hit = true; break; } }
      if (tm.x < tm.y && tm.x < tm.z) { t = tm.x; tm.x += td.x; c.x += st.x; } else if (tm.y < tm.z) { t = tm.y; tm.y += td.y; c.y += st.y; } else { t = tm.z; tm.z += td.z; c.z += st.z; }
    }
    vec3 L;
    if (hit) {
      vec3 H = P + d * t * uVoxel; vec4 nn = texelFetch(tVoxN, c.xzy, 0); vec3 N = nn.xyz * 2.0 - 1.0; float ln = length(N); N = ln > 0.2 ? N / ln : -d; if (dot(N, d) > 0.35) N = -N; vec3 alb = v.rgb * v.rgb * (1.0 - 0.42 * uWet.x * sat(N.y)); float thin = v.a < 0.9 ? 1.0 : 0.0;
      vec3 u = giUV(H + N * uGISize.w * 0.9); vec3 irr = vec3(giC(textureLod(tG0, u, 0.0), N), giC(textureLod(tG1, u, 0.0), N), giC(textureLod(tG2, u, 0.0), N)); float ndl = dot(N, uSun.xyz);
      L = alb * (uSunCol.rgb * mix(sat(ndl), 0.45, thin) * vis(H + N * 0.35) + irr) + nn.a * vec3(1.0, 0.62, 0.3) * uNight.z * 0.6;
    } else { L = d.y > -0.02 ? skyNoSun(d) : mix(uGround.rgb, skyNoSun(vec3(d.x, 0.02, d.z)), sat(1.0 + d.y * 6.0) * 0.6); L = mix(vec3(luma(L)), L, 0.68); } // cameras balance skylight towards neutral
    L = fin(L); r += vec4(L.r, L.r * d); g += vec4(L.g, L.g * d); bl += vec4(L.b, L.b * d);
  }
  float n = 1.0 / float(uRays); o0 = r * n; o1 = g * n; o2 = bl * n;
}
#endif
