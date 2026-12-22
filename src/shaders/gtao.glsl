#include "common"
#include "fsq"
#ifdef FRAG
in vec2 vUv;
#if MODE == 0
uniform sampler2D tDepth; layout(location = 0) out vec4 o; // half-res linear depth (closest of 4 alternating)
void main() { ivec2 p = ivec2(gl_FragCoord.xy) * 2, m = textureSize(tDepth, 0) - 1; float a = texelFetch(tDepth, min(p, m), 0).r, b = texelFetch(tDepth, min(p + ivec2(1, 0), m), 0).r, c = texelFetch(tDepth, min(p + ivec2(0, 1), m), 0).r, e = texelFetch(tDepth, min(p + 1, m), 0).r; ivec2 q = ivec2(gl_FragCoord.xy); float d = ((q.x + q.y) & 1) == 0 ? min(min(a, b), min(c, e)) : max(max(a, b), max(c, e)); o = vec4(linZ(d)); }
#elif MODE == 1
uniform sampler2D tZ, tNrm; uniform float uRad; layout(location = 0) out vec4 o;
vec3 vpos(vec2 uv, float z) { return vec3((uv * 2.0 - 1.0 + vec2(uProj[2][0], uProj[2][1])) / vec2(uProj[0][0], uProj[1][1]) * z, -z); }
float arc(float h, float n) { return 0.25 * (-cos(2.0 * h - n) + cos(n) + 2.0 * h * sin(n)); }
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); float z = texelFetch(tZ, px, 0).r; if (z > uMisc.y * 0.5) { o = vec4(1); return; }
  vec2 ts = 1.0 / vec2(textureSize(tZ, 0)); vec3 P = vpos(vUv, z * 0.9995), V = normalize(-P), N = normalize(mat3(uView) * octDec(textureLod(tNrm, vUv, 0.0).xy));
  float rad = uRad * (1.0 + z * 0.02), pr = min(rad * uProj[1][1] / z * 0.5, 0.22); if (pr < ts.y * 1.5) { o = vec4(1); return; }
  float n1 = ignT(gl_FragCoord.xy), n2 = fract(ign(gl_FragCoord.yx + 31.7) + uMisc.z * 0.618034), vis = 0.0; const int S = 2, K = 5;
  for (int s = 0; s < S; s++) {
    float ph = (float(s) + n1) * PI / float(S); vec2 om = vec2(cos(ph), sin(ph)); vec3 D = vec3(om, 0.0), oD = D - dot(D, V) * V, ax = cross(D, V), pN = N - ax * dot(N, ax) / dot(ax, ax); float pl = length(pN) + 1e-6, sg = sign(dot(oD, pN)), cn = clamp(dot(pN, V) / pl, -1.0, 1.0), n = sg * acos(cn);
    float h0 = cos(n + PI * 0.5), h1 = cos(n - PI * 0.5); h0 = max(h0, -1.0); h1 = max(h1, -1.0); float c0 = h0, c1 = h1;
    for (int k = 0; k < K; k++) {
      float t = sq((float(k) + n2) / float(K)); vec2 ofs = om * vec2(uRes.y * uRes.z, 1.0) * max(pr * t, ts.y * (1.0 + float(k)));
      vec2 a = vUv + ofs, b = vUv - ofs; vec3 sa = vpos(a, textureLod(tZ, a, 0.0).r) - P, sb = vpos(b, textureLod(tZ, b, 0.0).r) - P; float la = length(sa), lb = length(sb);
      c0 = max(c0, mix(h0, dot(sa, V) / la, sat(1.6 - 1.6 * la / rad))); c1 = max(c1, mix(h1, dot(sb, V) / lb, sat(1.6 - 1.6 * lb / rad)));
    }
    float a0 = n + clamp(acos(clamp(c0, -1.0, 1.0)) - n, -PI * 0.5, PI * 0.5), a1 = n + clamp(-acos(clamp(c1, -1.0, 1.0)) - n, -PI * 0.5, PI * 0.5); vis += pl * (arc(a0, n) + arc(a1, n));
  }
  o = vec4(sat(vis / float(S)));
}
#else
uniform sampler2D tAOi, tZ; layout(location = 0) out vec4 o;
void main() { ivec2 p = ivec2(gl_FragCoord.xy), m = textureSize(tAOi, 0) - 1; float z = texelFetch(tZ, p, 0).r, s = 0.0, w = 0.0; for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++) { ivec2 q = clamp(p + ivec2(x, y), ivec2(0), m); float ww = exp(-abs(texelFetch(tZ, q, 0).r - z) / (0.03 * z + 0.02)); s += texelFetch(tAOi, q, 0).r * ww; w += ww; } o = vec4(s / max(w, 1e-4)); }
#endif
#endif
