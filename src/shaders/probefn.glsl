uniform sampler2DArray tProbe; uniform sampler2D tProbeIdx; uniform vec4 uProbePos[32]; // xyz, ground y
uniform float uProbeK[32]; // how much brighter or darker the day has become since each probe was captured
uniform vec4 uProbeMap; // min xz, 1/size xz
vec3 probeRefl(vec3 P, vec3 R, float rough, float noise, out float w) {
  vec2 q = (P.xz - uProbeMap.xy) * uProbeMap.zw; vec4 ix = textureLod(tProbeIdx, clamp(q, 0.0, 1.0), 0.0); int i = int((noise < ix.b ? ix.g : ix.r) * 255.0 + 0.5); w = 1.0; vec4 pp = uProbePos[i];
  // parallax: ground plane + street-canyon cylinder
  vec3 o = P - pp.xyz; float t = 1e4; if (R.y < -0.001) t = min(t, max(0.05, (pp.w - P.y) / R.y)); float a = dot(R.xz, R.xz), b = dot(o.xz, R.xz), rad = 15.5, c = dot(o.xz, o.xz) - rad * rad; if (a > 1e-5) { float h = b * b - a * c; if (h > 0.0) t = min(t, max(0.3, (-b + sqrt(h)) / a)); }
  vec3 d = normalize(o + R * t); float s = float(textureSize(tProbe, 0).x); float lod = rough * 6.0; vec2 uv = octEnc(d) * 0.5 + 0.5; float bd = 0.5 * exp2(lod) / s; uv = clamp(uv, bd, 1.0 - bd); return textureLod(tProbe, vec3(uv, float(i)), lod).rgb * uProbeK[i];
}
