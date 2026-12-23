// Farthest view depth of each tile, packed into two bytes (rounded away from the viewer).
#include "fsq"
#ifdef FRAG
out vec4 o; uniform sampler2D tZ; uniform vec2 uTiles; uniform float uCut; // what is nearer than this moves with the viewer and hides nothing
void main() {
  ivec2 n = textureSize(tZ, 0), a = ivec2(floor((gl_FragCoord.xy - 0.5) / uTiles * vec2(n))), b = min(ivec2(ceil((gl_FragCoord.xy + 0.5) / uTiles * vec2(n))), n) - 1; float z = 0.0;
  for (int j = 0; j < 24; j++) { if (a.y + j > b.y) break; for (int i = 0; i < 32; i++) { if (a.x + i > b.x) break; float q = texelFetch(tZ, a + ivec2(i, j), 0).r; z = max(z, q < uCut ? 1e6 : q); } }
  float e = ceil(min(z / 650.0, 1.0) * 65535.0); o = vec4(floor(e / 256.0), mod(e, 256.0), 0.0, 255.0) / 255.0;
}
#endif
