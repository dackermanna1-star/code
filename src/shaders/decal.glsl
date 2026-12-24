#include "common"
#include "gbuf"
// Markings, covers and grime laid over finished surfaces by blending into the G-buffer.
// aMat.y: 0 painted legend (mask in the sheet, worn away), 1 solid cover (colour + relief), 2 flat paint stripe, 3 ambient occlusion of a box standing on the ground, 4 stain
// aUv: sheet coordinates, or metres from the centre for 2-4. aExt: half size on a log scale (xy), wear (0 = fresh), random
#ifdef VERT
layout(location = 0) in vec3 aPos; layout(location = 1) in vec2 aNrm; layout(location = 2) in vec2 aUv; layout(location = 3) in uvec4 aMat; layout(location = 4) in vec4 aCol; layout(location = 5) in vec4 aExt;
out vec3 vP; out vec3 vN; out vec2 vUv; out vec4 vCol; out vec4 vExt; out vec4 vC; out vec4 vQ; flat out uvec4 vMat;
void main() { vP = aPos; vN = octDec(aNrm); vUv = aUv; vCol = aCol; vExt = aExt; vMat = aMat; gl_Position = uVP * vec4(aPos, 1.0); vC = uVPnj * vec4(aPos, 1.0); vQ = uPrevVP * vec4(aPos, 1.0); }
#else
uniform sampler2DArray tA, tB; uniform sampler2D tScar; uniform vec4 uMatP[48], uScarS; uniform float uBias;
in vec3 vP; in vec3 vN; in vec2 vUv; in vec4 vCol; in vec4 vExt; in vec4 vC; in vec4 vQ; flat in uvec4 vMat;
#define HALF exp2(vExt.xy * 10.0 - 6.0)
void main() {
  int ty = int(vMat.y); vec2 vel = velocity(vC, vQ), p = vP.xz; vec3 N = normalize(vN); vec4 Sc = texture(tScar, (p - uScarS.xy) * uScarS.zw); float gone = 1.0 - smoothstep(0.30, 0.75, Sc.b + (vn(p * 9.0) - 0.5) * 0.25);
#ifdef AOPASS
  vec2 h = HALF, q = abs(vUv) - h + 0.28; float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.28; float o = (1.0 - smoothstep(-0.42, 0.62, sd)); o = o * o * vExt.z + exp(-max(sd, 0.0) * 5.0) * 0.16 * vExt.z; float k = sat(1.0 - o * gone);
  oA = vec4(0, 0, 0, k); oN = vec4(0, 0, 0, 1); oM = vec4(0, 0, 0, 1); oE = vec4(0, 0, 0, 1);
#else
  float nz = vn(p * 41.0) * 0.6 + vn(p * 103.0) * 0.4, big = fbm2(p * 1.3 + 5.0), aa = max(length(dFdx(p)), length(dFdy(p))); nz = mix(nz, 0.5, sat(aa * 22.0)); vec3 tint = vCol.rgb * vCol.rgb * 2.0, alb = tint; float a = vCol.a, rough = 0.66, na = 0.0; vec3 n = N; float metal = 0.0;
  if (ty == 0 || ty == 2) {
    if (ty == 0) { vec4 t = texture(tA, vec3(vUv, float(vMat.x)), uBias); a *= smoothstep(0.25, 0.75, t.a); alb *= t.rgb; } else { vec2 e = HALF - abs(vUv) + (vn(p * 27.0) - 0.5) * 0.016; float w = max(aa, 0.004); a *= sat(e.x / w + 0.5) * sat(e.y / w + 0.5); }
    float w = vExt.z, keep = w < 0.02 ? 1.0 : smoothstep(w - 0.17, w + 0.12, nz * 0.55 + big * 0.62 + vn(p * vec2(6.0, 6.0) + 31.0) * 0.18 - 0.12); a *= keep * 0.93; alb *= 0.80 + 0.28 * nz; alb *= mix(vec3(1), vec3(0.80, 0.77, 0.71), big); rough = 0.58 + 0.2 * nz;
  } else if (ty == 1) {
    vec4 t = texture(tA, vec3(vUv, float(vMat.x)), uBias), b = texture(tB, vec3(vUv, float(vMat.x)), uBias); a *= smoothstep(0.3, 0.7, t.a); alb = t.rgb * tint * (0.82 + 0.36 * big); rough = b.b; metal = (1.0 - b.a) * 2.0; n = bump(N, vP - uCam.xyz, vUv, unpackN(b, 1.4)); na = a;
    float d = smoothstep(0.45, 0.8, big + (nz - 0.5) * 0.3); alb = mix(alb, vec3(0.20, 0.17, 0.13), d * 0.35); metal *= 1.0 - d * 0.6;
  } else { vec2 h = HALF; float d = length(vUv / h); d += (vn(p * 7.0 + vExt.w * 40.0) - 0.5) * 0.55 + (big - 0.5) * 0.5; a *= 1.0 - smoothstep(0.45, 1.0, d); a *= 0.55 + 0.6 * nz; rough = float(vMat.z) / 255.0; }
  a *= gone; alb = mix(alb, vec3(0.022, 0.019, 0.016), sat(Sc.r * 1.15) * (ty == 1 ? 0.7 : 0.95)); alb = mix(alb, vec3(0.36, 0.335, 0.30), sat(Sc.g) * 0.8); if (a < 0.004) discard; oA = vec4(alb, a); vec2 o = octEnc(n); oN = vec4(o, vel.x, na); oM = vec4(rough, metal, 0.0, a); oE = vec4(0);
#endif
}
#endif
