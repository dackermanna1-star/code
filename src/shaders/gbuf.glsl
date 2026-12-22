// G-buffer packing. IDs: 1 default, 2 foliage, 3 car paint (clear coat), 4 window glass, 5 grass blade, 6 cloth/thin
#ifdef FRAG
layout(location = 0) out vec4 oA;  // albedo, ambient occlusion
layout(location = 1) out vec4 oN;  // oct normal, velocity
layout(location = 2) out vec4 oM;  // roughness, metalness, parameter, id
layout(location = 3) out vec4 oE;  // emissive radiance
void writeG(vec3 alb, float ao, vec3 n, vec2 vel, float rough, float metal, float prm, int id, vec3 em) {
  oA = vec4(alb, ao); oN = vec4(octEnc(n), vel); oM = vec4(rough, metal, prm, float(id) / 255.0); oE = vec4(em, 1.0);
}
vec2 velocity(vec4 c, vec4 p) { return (c.xy / c.w - p.xy / p.w) * 0.5; }
vec3 bump(vec3 N, vec3 P, vec2 uv, vec3 t) { // tangent frame from derivatives; v grows downward in image space
  vec3 a = dFdx(P), b = dFdy(P); vec2 c = dFdx(uv), d = dFdy(uv); vec3 bp = cross(b, N), ap = cross(N, a);
  vec3 T = bp * c.x + ap * d.x, B = bp * c.y + ap * d.y; float m = max(dot(T, T), dot(B, B)); if (m < 1e-20) return N; m = inversesqrt(m);
  return normalize(T * m * t.x - B * m * t.y + N * t.z);
}
vec3 unpackN(vec4 s, float k) { vec2 n = (s.xy * 2.0 - 1.0) * k; return vec3(n, sqrt(max(0.05, 1.0 - dot(n, n)))); }
#endif
