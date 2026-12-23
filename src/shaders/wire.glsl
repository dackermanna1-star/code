#include "common"
// Overhead cables: ribbons that turn to the viewer, blended over the finished picture with analytic coverage so that sub-pixel wires stay smooth.
#ifdef VERT
layout(location = 0) in vec3 aPos; layout(location = 1) in vec2 aNrm; layout(location = 2) in vec2 aUv; layout(location = 4) in vec4 aCol; layout(location = 5) in vec4 aExt;
out vec2 vD; out vec3 vL;
void main() {
  vec3 p = aPos + vec3(uWind.x, 0.0, uWind.y) * (sin(uCam.w * 0.9 + aPos.x * 0.05 + aPos.z * 0.07 + aExt.w * 6.0) * 0.6 + sin(uCam.w * 1.7 + aExt.w * 20.0) * 0.3) * aExt.x * uWind.z * 0.16, T = octDec(aNrm), V = uCam.xyz - p; float d = length(V); V /= d;
  vec3 S = normalize(cross(T, V)); float px = d * 2.0 / (uProj[1][1] * uRes.y), R = aUv.y / px, W = R + 1.0; vD = vec2(aUv.x * W, R); vec3 alb = aCol.rgb * aCol.rgb * 2.0; float s = sqrt(max(0.0, 1.0 - sq(dot(T, uSun.xyz)))) * 0.5; vL = alb * (shIrr(vec3(0, -1, 0)) * 0.5 + shIrr(vec3(0, 1, 0)) * 0.5 + uSunCol.rgb * s) + 0.03 * shIrr(vec3(0, 1, 0)); gl_Position = uVP * vec4(p + S * aUv.x * W * px, 1.0);
}
#else
in vec2 vD; in vec3 vL; layout(location = 0) out vec4 o;
void main() { float R = vD.y, a = sat(R + 0.5 - abs(vD.x)); if (R < 0.5) a *= 2.0 * R / sq(R + 0.5); if (a < 0.003) discard; o = vec4(vL * a, 1.0 - a); }
#endif
