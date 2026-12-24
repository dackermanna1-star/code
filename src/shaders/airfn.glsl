// Boxes of air kept as slices side by side in ordinary 2D textures: a fine one near the action, a coarse one around it. Coordinates are in cells, centres at .5
uniform vec4 uG[6]; // per box: cells x y z, cell size | tiles per row, rows, 1 / atlas size | world corner, time
#define uGd uG[0]
#define uTl uG[1]
#define uOg uG[2]
vec2 tileOf(float z) { return vec2(mod(z, uTl.x), floor(z / uTl.x + 1e-4)); }
vec4 smpG(sampler2D t, vec3 c, vec4 n, vec4 l) { vec2 q = clamp(c.xy, vec2(0.5), n.xy - 0.5); float z = clamp(c.z - 0.5, 0.0, n.z - 1.0), a = floor(z), b = min(a + 1.0, n.z - 1.0); vec2 A = vec2(mod(a, l.x), floor(a / l.x + 1e-4)), B = vec2(mod(b, l.x), floor(b / l.x + 1e-4)); return mix(textureLod(t, (A * n.xy + q) * l.zw, 0.0), textureLod(t, (B * n.xy + q) * l.zw, 0.0), z - a); }
vec4 smp(sampler2D t, vec3 c) { return smpG(t, c, uG[0], uG[1]); }
vec4 smpC(sampler2D t, vec3 c) { return smpG(t, c, uG[3], uG[4]); }
vec4 cel(sampler2D t, ivec3 c) { ivec3 n = ivec3(uGd.xyz); c = clamp(c, ivec3(0), n - 1); int w = int(uTl.x); return texelFetch(t, ivec2(c.z % w, c.z / w) * n.xy + c.xy, 0); }
float inBoxG(vec3 c, vec3 n) { vec3 a = min(c, n - c); return smoothstep(0.0, 3.0, min(a.x, a.z)) * smoothstep(0.0, 3.0, n.y - c.y); }
float inBox(vec3 c) { return inBoxG(c, uGd.xyz); }
vec3 ember(float t) { t = max(t, 0.0); return vec3(1.0, 0.13 + 0.62 * sat(t * 1.05 - 0.12), 0.012 + 0.42 * sq(sat(t * 1.1 - 0.35))) * t * t; } // colour of glowing soot, 1 = 1900 K
