#include "common"
#include "fsq"
#ifdef FRAG
out vec4 o; uniform sampler2D tRGB, tNA; // joins colour and cut-out mask without a premultiplied round trip
void main() { ivec2 p = ivec2(gl_FragCoord.xy); o = vec4(texelFetch(tRGB, p, 0).rgb, texelFetch(tNA, p, 0).b); }
#endif
