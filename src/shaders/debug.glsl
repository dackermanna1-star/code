#include "common"
#include "fsq"
#ifdef FRAG
in vec2 vUv; out vec4 o; uniform sampler2D tAlb, tNrm, tMat, tDepth, tAO, tLit; uniform int uMode;
void main() { vec4 a = textureLod(tAlb, vUv, 0.0), n = textureLod(tNrm, vUv, 0.0), m = textureLod(tMat, vUv, 0.0); float d = textureLod(tDepth, vUv, 0.0).r; vec3 c = uMode == 1 ? pow(a.rgb, vec3(1.0 / 2.2)) : uMode == 2 ? octDec(n.xy) * 0.5 + 0.5 : uMode == 3 ? m.rgb : uMode == 4 ? vec3(textureLod(tAO, vUv, 0.0).r) : uMode == 5 ? vec3(linZ(d) / 60.0) : uMode == 6 ? vec3(abs(n.zw) * 50.0, 0) : uMode == 7 ? pow(textureLod(tLit, vUv, 0.0).rgb * 0.2, vec3(1.0 / 2.2)) : vec3(a.a); o = vec4(c, 1); }
#endif
