// Her surfaces: one skinned mesh, one program. Skin, hair, eyes, leather, wool, knit, nylon and metal under the same lamps as the room.
import { COMMON, VOLUME, LIGHTS, CARRIED, TONE } from './shaders.js';
const skinning = /* glsl */`
uniform highp sampler2D tB; uniform vec3 uLo; uniform float uS;
in vec4 pos; in vec2 nrm; in vec2 uv; in vec4 bi; in vec4 bw; in vec4 aux;
vec3 oct(vec2 e){ vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); if (v.z < 0.) v.xy = (1. - abs(v.yx)) * vec2(v.x >= 0. ? 1. : -1., v.y >= 0. ? 1. : -1.); return normalize(v); }
mat3x4 bone(float b){ int i = int(b + .5); return mat3x4(texelFetch(tB, ivec2(0, i), 0), texelFetch(tB, ivec2(1, i), 0), texelFetch(tB, ivec2(2, i), 0)); }   // rows
mat3x4 bones(){ vec4 w = bw / 255.; mat3x4 m = bone(bi.x) * w.x; if (w.y > 0.) m += bone(bi.y) * w.y; if (w.z > 0.) m += bone(bi.z) * w.z; if (w.w > 0.) m += bone(bi.w) * w.w; return m; }
`;
export const HER_V = /* glsl */`
${COMMON}
${skinning}
uniform mat4 viewMatrix, projectionMatrix; uniform highp sampler2D tMo; uniform float uMo[8]; uniform mat4 uShM;
out vec3 vP, vL, vN, vLN, vSh; out vec2 vUv; centroid out float vAo, vTone, vLay; flat out int vId;
void main(){
  vec3 p = pos.xyz * (uS / 65535.) + uLo, n = oct(nrm); float ao = floor(pos.w / 256.); vId = int(pos.w - ao * 256. + .5); vL = p; vLN = n; vAo = ao / 255.; vTone = aux.x / 255.; vLay = aux.y / 255.; vUv = uv;
  int mi = int(aux.z + aux.w * 256. + .5); if (mi > 0) { mi--; ivec2 o = ivec2((mi % 256) * 4, mi / 256); vec4 a = texelFetch(tMo, o, 0), b = texelFetch(tMo, o + ivec2(1, 0), 0), c = texelFetch(tMo, o + ivec2(2, 0), 0), d = texelFetch(tMo, o + ivec2(3, 0), 0);
    ivec2 q = o + ivec2(0, 64); vec4 e = texelFetch(tMo, q, 0), f = texelFetch(tMo, q + ivec2(1, 0), 0), g = texelFetch(tMo, q + ivec2(2, 0), 0), h = texelFetch(tMo, q + ivec2(3, 0), 0);
    p += a.xyz * uMo[0] + b.xyz * uMo[1] + c.xyz * uMo[2] + d.xyz * uMo[3] + e.xyz * uMo[4] + f.xyz * uMo[5] + g.xyz * uMo[6] + h.xyz * uMo[7]; }
  mat3x4 M = bones(); vP = vec4(p, 1.) * M; vN = n * mat3(M); vec4 s = uShM * vec4(vP + normalize(vN) * .004, 1.); vSh = s.xyz * .5 + .5;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`;
export const HER_DEPTH = { v: /* glsl */`
${COMMON}
${skinning}
uniform mat4 uShM; out vec2 vUv; flat out int vId;
void main(){ vec3 p = pos.xyz * (uS / 65535.) + uLo; vId = int(mod(pos.w, 256.) + .5); vUv = uv; gl_Position = uShM * vec4(vec4(p, 1.) * bones(), 1.); }`, f: /* glsl */`
precision mediump float; in vec2 vUv; flat in int vId; uniform sampler2D tHair; out vec4 oC; void main(){ if (vId == 4 && texture(tHair, vUv).a < .45) discard; oC = vec4(1.); }` };
export const HER_F = /* glsl */`
${COMMON}
#define OWNSUN
uniform vec3 cameraPosition; uniform float uDark, uLin;
${TONE}
${VOLUME}
${LIGHTS}
${CARRIED}
uniform samplerCube tEnv, tEnv2; uniform vec3 uEP, uELo, uEHi, uEP2, uELo2, uEHi2; uniform float uEnvE, uEnvE2, uEnvK;
uniform sampler2D tSkin, tHair; uniform sampler2DArray tDet; uniform highp sampler2DShadow tSh; uniform vec4 uShS; uniform vec4 uIris[2]; uniform vec3 uShD; uniform float uFlush;
in vec3 vP, vL, vN, vLN, vSh; in vec2 vUv; centroid in float vAo, vTone, vLay; flat in int vId; out vec4 oC;
vec3 ebox(samplerCube t, vec3 P, vec3 lo, vec3 hi, vec3 p, vec3 r, float rough){ vec3 a = (hi - p) / r, b = (lo - p) / r, f = max(a, b); float d = min(min(f.x, f.y), f.z); vec3 q = p + r * max(d, 0.) - P; return textureLod(t, q.xzy * vec3(1., 1., -1.), rough * 5.6).rgb; }
vec3 env(vec3 p, vec3 r, float rough){ vec3 c = ebox(tEnv, uEP, uELo, uEHi, p, r, rough) / uEnvE; if (uEnvK > .001) c = mix(c, ebox(tEnv2, uEP2, uELo2, uEHi2, p, r, rough) / uEnvE2, uEnvK); return c; }   // relative to the mean light around the probe
float shade(){ vec3 s = vSh; if (any(lessThan(s, vec3(.004))) || any(greaterThan(s, vec3(.996)))) return 1.; float z = s.z - uShS.y, r = uShS.x, k = 0.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) k += texture(tSh, vec3(s.xy + vec2(i, j) * r, z)); return k / 9.; }
vec4 tri(float layer, vec3 p, vec3 w, float s, out vec3 dn){ vec4 c = vec4(0.); dn = vec3(0.); if (w.x > .02) { vec4 t = texture(tDet, vec3(p.yz * s, layer)); c += t * w.x; dn.yz += (t.xy * 2. - 1.) * w.x; } if (w.y > .02) { vec4 t = texture(tDet, vec3(p.xz * s + .37, layer)); c += t * w.y; dn.xz += (t.xy * 2. - 1.) * w.y; } if (w.z > .02) { vec4 t = texture(tDet, vec3(p.xy * s + .71, layer)); c += t * w.z; dn.xy += (t.xy * 2. - 1.) * w.z; } return c; }
float band(float x, float w, float a){ return smoothstep(w + a, w - a, abs(x)); }          // a line of half width w, antialiased over a
float rep(float x, float p){ return (fract(x / p + .5) - .5) * p; }
vec3 rot(vec3 l, vec3 ln, vec3 ng){ // carries a small offset of the rest normal over to the bent surface
  vec3 a = cross(ln, ng); float c = dot(ln, ng); return l * c + cross(a, l) + a * dot(a, l) / (1. + max(c, -.98)); }
uniform float uClip; void main(){ if ((vId == 11 || vId == 17) && vL.z > uClip) discard;
  vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; float px = dist * uDark; vec3 ng = normalize(vN), ln = normalize(vLN); bool back = !gl_FrontFacing; int id = vId; if (back && id != 4 && id != 2) { ng = -ng; ln = -ln; }
  vec3 w = pow(abs(ln), vec3(4.)); w /= w.x + w.y + w.z; vec3 alb = vec3(.5), dn = vec3(0.), sss = vec3(0.), F0 = vec3(.04), emit = vec3(0.); float rough = .5, metal = 0., ao = vAo, al = 1., spk = 1., sheen = 0.; vec3 T = vec3(0.); vec2 q; float nearK = smoothstep(.0016, .0004, px); vec3 d3;
  vec3 dpx = dFdx(vP), dpy = dFdy(vP); vec2 dux = dFdx(vUv), duy = dFdy(vUv);
  if (id == 0) {        // skin
    vec4 t = texture(tSkin, vUv); alb = t.rgb; float lip = t.a - .5; vec4 p = tri(1., vL, w, 30., d3); dn = d3 * .13 * smoothstep(.0009, .0002, px) * (1. - max(lip, 0.) * 1.6); vec3 d4; vec4 m = tri(1., vL, w, 5., d4); dn += d4 * .012; rough = mix(.47, .22, clamp(lip * 2.2, 0., 1.)) + (p.b - .5) * .14 * nearK + (m.b - .5) * .10; alb *= .965 + .07 * m.b; { float sc = smoothstep(1.696, 1.708, vL.z + .10 * (vL.x - .10) + (p.b - .5) * .012 + abs(vL.y) * .10); alb = mix(alb, vec3(.120, .042, .017) * (.7 + .6 * p.b), sc * .9); rough = mix(rough, .7, sc); } alb *= mix(vec3(1.), vec3(1.05, .86, .84), uFlush * smoothstep(.05, .0, length(vL.xz - vec2(.10, 1.585)) - .03) * step(1.5, vL.z)); F0 = vec3(.030); sss = vec3(1., .42, .26);
  } else if (id == 1) { // eye: iris sits behind a clear dome
    vec2 c = vUv - uIris[0].xy; vec4 t = texture(tSkin, vUv); alb = t.rgb; float r = length(c) / uIris[0].z; vec3 T1 = cross(dpy, ng), B1 = cross(ng, dpx); vec3 tx = T1 * dux.x + B1 * duy.x, ty = T1 * dux.y + B1 * duy.y; float iv = inversesqrt(max(max(dot(tx, tx), dot(ty, ty)), 1e-20)); vec2 vt = vec2(dot(V, tx), dot(V, ty)) * iv; float in_ = smoothstep(1.12, .85, r); vec2 u2 = vUv - vt * uIris[0].z * .30 * in_ * (1. - r * r * .8); if (r < 1.15) alb = mix(alb, texture(tSkin, uIris[1].xy + (u2 - uIris[0].xy) * uIris[1].z).rgb, in_); 
    rough = mix(.12, .035, in_); alb *= mix(1., 1.25, in_); ao = mix(.50, 1., smoothstep(.10, .55, ao)); alb *= mix(vec3(1., .86, .82), vec3(1.), smoothstep(.2, .7, ao)); F0 = vec3(.028); sss = vec3(.4, .15, .1);
  } else if (id == 2) { vec4 t = texture(tSkin, vUv); al = clamp((t.a - mix(.42, .16, smoothstep(.0002, .0012, px))) / max(fwidth(t.a) * .7, .12) + .5, 0., 1.); alb = vec3(.030, .014, .008); rough = .6; ng = normalize(vec3(ng.xy, ng.z)); }
  else if (id == 3) { alb = vec3(.085, .006, .012); rough = .11; F0 = vec3(.05); }
  else if (id == 4) {   // hair
    vec4 t = texture(tHair, vUv); float a = t.a; al = clamp((a - .40) / max(fwidth(a), .02) * .8 + .5, 0., 1.); al *= smoothstep(1.12, 1.17, vL.z + (t.r - .5) * .06); if (al < .02) discard; float tn = clamp(t.r * .70 + vTone * .55 - .13, 0., 1.); alb = tn < .5 ? mix(vec3(.120, .034, .0115), vec3(.315, .100, .030), tn * 2.) : mix(vec3(.315, .100, .030), vec3(.540, .215, .078), tn * 2. - 1.); alb *= mix(vec3(1.06, .97, .90), vec3(1.05, 1.10, 1.2), smoothstep(.55, 1., vUv.y) * .6); 
    float dp = .30 + .70 * t.g; ao = clamp(vAo, .1, 1.) * dp; T = cross(dpy, ng) * dux.y + cross(ng, dpx) * duy.y; T = normalize(T + 1e-7); T = normalize(T + ng * (t.b - .5) * .50); rough = .34; if (dot(ng, V) < 0.) ng = -ng;
  } else if (id == 5) { // ribbed cotton
    float rb = rep(vUv.x * 4., .0036), bind = step(.70, vUv.y); float h = cos(rb / .0036 * 6.2832); vec3 tu = normalize(vec3(-vL.y, vL.x - .03, 0.)); alb = vec3(.70, .672, .615); float k = smoothstep(.0024, .0007, px) * (1. - bind); alb *= mix(1., .80 + .20 * h, k); dn = tu * sin(rb / .0036 * 6.2832) * .42 * k; vec4 t = tri(2., vL, w, 26., d3); dn += d3 * .4 * nearK; alb *= mix(1., .80 + .4 * t.b, nearK); rough = .92; sheen = .25; ao = mix(ao, 1., .1); if (back) alb *= .55;
  } else if (id == 6 || id == 7 || id == 12 || id == 15) { // leather: jacket / its seams / boots / their seams
    bool boot = id == 12 || id == 15; if (back) { q = vL.yz; alb = vec3(.055, .012, .016); rough = .42; vec4 t = tri(3., vL, w, 30., d3); dn = d3 * .3 * nearK; alb *= .8 + .4 * t.b; F0 = vec3(.05); }
    else { vec4 t = tri(0., vL, w, boot ? 24. : 17., d3), t2 = tri(0., vL + .31, w, 1.6, d3); vec3 d4; vec4 t3 = tri(0., vL, w, boot ? 60. : 46., d4); vec3 da; t = tri(0., vL, w, boot ? 24. : 17., da); float gk = smoothstep(.0013, .0004, px); dn = da * (boot ? .16 : .34) * gk + d4 * (boot ? .08 : .16) * smoothstep(.0005, .00015, px) + d3 * (boot ? .10 : .16); if (!boot) { vec3 d5; vec4 t5 = tri(0., vL * vec3(1., 1., .7) + .17, w, .62, d5); dn += d5 * .20; ao *= .80 + .26 * smoothstep(.05, .5, t5.b); } alb = mix(vec3(.0115, .0110, .0112), vec3(.024, .0225, .0215), clamp(t2.b * 1.2 - .25, 0., 1.)); rough = (boot ? .31 : .30) + (t2.b - .5) * .20 + (.5 - t.b) * .22 * gk; ao *= mix(1., .42 + .80 * smoothstep(.0, .55, t.b), gk * (boot ? .55 : .85)); float edge = smoothstep(.62, 1., vAo) * smoothstep(.60, .85, t2.a); alb = mix(alb, vec3(.052, .044, .038), edge * .35); F0 = vec3(.058);
      if (id == 7 || id == 15) { vec2 s = vUv * 4.; float wd = id == 7 ? .0021 : .0018, e1 = min(s.y, .021 - s.y), a = max(px * .7, .00008), st = rep(s.x, .0030); float ln2 = band(s.y - wd, .00030, a); float dash = band(st, .00110, a) * ln2; float th = dash * smoothstep(.0012, .0004, px); alb = mix(alb, vec3(.060, .058, .056), th * .9); rough = mix(rough, .7, th); float cr = band(s.y - wd, .0007, .0006) * (1. - dash); ao *= 1. - .35 * cr * smoothstep(.002, .0006, px); } }
  } else if (id == 8) { // zip: woven tape, two rows of teeth
    vec2 s = vUv * 4.; float y = s.y - .00425, a = max(px * .7, .00006), m = band(y, .0024, a), k = smoothstep(.0013, .0004, px); float th = band(rep(s.x + step(0., y) * .0011, .0022), .00072, a); float br = mix(.66, th, k) * m; alb = mix(vec3(.012), vec3(.62, .60, .56), br); metal = br; rough = mix(.8, .30, br); dn = vec3(0.); F0 = mix(vec3(.04), alb, metal);
  } else if (id == 9) { alb = vec3(.66, .645, .615); metal = 1.; vec4 t = tri(1., vL, w, 11., d3); rough = .20 + .22 * t.b; dn = d3 * .05; alb *= .82 + .25 * t.b; F0 = alb; }
  else if (id == 10) { // wool tartan: position along the folded cloth, so the checks break over every pleat
    vec2 s = vUv * 4.; float a = max(px * .6, .00025), P = .076; float x = rep(s.x, P), y = rep(s.y, P); vec3 bk = vec3(.0125, .0120, .0135), bu = vec3(.115, .011, .020), cr = vec3(.34, .30, .25); float bx = band(x, .0125, a), by = band(y, .0125, a); alb = mix(bk, bu, .5 * bx + .5 * by); float lx = band(abs(x) - .0245, .0011, a), ly = band(abs(y) - .0245, .0011, a), gx = band(abs(x) - .0300, .0020, a), gy = band(abs(y) - .0300, .0020, a); alb = mix(alb, vec3(.060, .062, .066), .5 * (gx + gy)); alb = mix(alb, cr, .42 * (lx + ly)); 
    float tw = sin((s.x + s.y) * 6.2832 / .0011); float k = smoothstep(.00045, .00016, px); alb *= 1. + .30 * tw * k; vec4 t = tri(2., vL, w, 17., d3); dn = d3 * .55 * smoothstep(.002, .0005, px); alb *= .80 + .40 * t.b; rough = .90; sheen = .5; if (back) alb *= .7;
  } else if (id == 11) { // nylon: almost clear face on, almost black edge on
    float nv = clamp(abs(dot(ng, V)), .06, 1.), top = smoothstep(.845, .860, vL.z), kn = 1. - .22 * smoothstep(.07, .0, distance(vL.xz, vec2(.075, .56))); vec4 t = tri(2., vL, w, 9., d3); float c = mix((.75 + (t.b - .5) * .10) * kn, .97, top); float cov = 1. - pow(1. - c, 1. / pow(nv, .75)); float yk = smoothstep(.00030, .00010, px); vec2 s = vUv * 4.; float mesh = .5 + .5 * sin(s.x * 6.2832 / .00062) * sin(s.y * 6.2832 / .00050); cov = clamp(cov + (mesh - .5) * .5 * yk, 0., 1.); 
    vec3 sk = vec3(.60, .385, .30) * mix(vec3(1.), vec3(1.05, .80, .78), .4 * (1. - kn)); alb = mix(sk * .86, vec3(.0095, .0085, .0090), cov); rough = .44; sss = vec3(.5, .2, .12) * (1. - cov); sheen = .22 * cov; F0 = vec3(.040); dn = d3 * .06;
  } else if (id == 13) { alb = vec3(.013, .012, .0115); rough = .52; vec4 t = tri(1., vL, w, 6., d3); rough += (t.b - .5) * .3; dn = d3 * .10; float lay = band(rep(vL.z, .0045), .00045, max(px, .0002)) * smoothstep(.0015, .0005, px); alb *= 1. - .5 * lay; if (vL.z < .006) { alb = vec3(.022, .019, .017); rough = .85; } }
  else if (id == 14) { alb = vec3(.075, .058, .045); rough = .8; }
  else { alb = vec3(.0135, .013, .0145); vec4 t = tri(2., vL, w, 17., d3); alb *= .7 + .6 * t.b; dn = d3 * .4 * nearK; rough = .85; }
  // ---- normal, then specular antialiasing
  vec3 n = normalize(ng + rot(dn, ln, ng)); { vec3 fx = dFdx(n), fy = dFdy(n); float va = min(.18, .25 * (dot(fx, fx) + dot(fy, fy))); rough = clamp(rough, .03, 1.); rough = sqrt(sqrt(clamp(rough * rough * rough * rough + va * va + va * rough * rough, 0., 1.))); } if (dot(n, V) < .02) n = normalize(n + V * (.02 - dot(n, V)));
  if (metal > 0.) F0 = mix(vec3(.04), alb, metal);
  // ---- light: the room's own light volume, split into the lamps' share and the rest
  float sh = shade(), shS = sh; if (uSunS > .5) sh = 1.; else shS = 1.; vec4 e0 = vec4(vol(vP, n, 0.), .62), e1 = vec4(vol(vP, n, 1.), .62); vec4 La; vec3 S0, S1; lamps(vP, ng, n, V, rough, La, S0, S1); float l0 = dot(e0.rgb, vec3(.3, .5, .2)), l1 = dot(e1.rgb, vec3(.3, .5, .2));
  float v0 = clamp(l0 * e0.a / max(La.x, 1e-4), 0., 1.15), v1 = clamp(l1 * e1.a / max(La.y, 1e-4), 0., 1.15), g0 = clamp(La.z / max(La.x, 1e-3), 0., 2.2), g1 = clamp(La.w / max(La.y, 1e-3), 0., 2.2); if (La.x < 1e-3) g0 = 1.; if (La.y < 1e-3) g1 = 1.;
  float o = ao, os = clamp(ao * 1.15, 0., 1.); vec3 aoc = pow(vec3(o), 1. - sss * .45); vec3 dir0 = vec3(g0 * sh), dir1 = vec3(g1 * sh); if (sss.r > 0.) { float t = max(dot(ng, uShD), 0.); vec3 sf = mix(vec3(sh), sqrt(vec3(sh)), sss * .7); dir0 = g0 * sf + sss * .07; dir1 = g1 * sf + sss * .07; }
  vec3 A = e0.rgb + e1.rgb * uFl; vec3 E = e0.rgb * mix(aoc, dir0 * (.45 + .55 * o), e0.a) + e1.rgb * uFl * mix(aoc, dir1 * (.45 + .55 * o), e1.a);
  float nv = clamp(dot(n, V), .001, 1.); vec3 kd = alb * (1. - metal), sx, Ex = near_(vP, n, V, rough, sx), c; if (uSunOn > .5) { vec3 q; vec3 e = sun_(vP, n, V, max(rough, .12), q); float wl = clamp(dot(ng, uSunD) * .5 + .5, 0., 1.); Ex += e * shS * (.6 + .4 * o) + sss * uSunC * wl * wl * .10 * shS * sunVis(vP, ng); sx += q * shS; } float lum = dot(A, vec3(.3, .5, .2));
  if (id == 4) { // two highlights per strand: a clear one towards the tip, a coloured one towards the root, plus light coming through
    vec3 sp = vec3(0.); float tv = dot(T, V), sv = sqrt(max(0., 1. - tv * tv)); vec3 thru = vec3(0.); for (int i = 0; i < NL; i++) { vec3 C = (uT0[i].xyz + uT1[i].xyz) * .5 - vP; float vis = over(vP, C + vP); if (vis < .01) continue; float d2 = dot(C, C), len = distance(uT0[i].xyz, uT1[i].xyz); vec3 l = C * inversesqrt(d2); float I = vis * len * uT1[i].w / PI / (d2 + .05) * 2. * (uT0[i].w < .5 ? v0 : v1 * uFl); float tl = dot(T, l), sl = sqrt(max(0., 1. - tl * tl)); float th = tl + tv; float wr = clamp(dot(ng, l) * .6 + .4, 0., 1.); sp += uTL[i].rgb * I * wr * (.034 * exp(-pow(th + .10, 2.) / .013) + alb * .42 * exp(-pow(th - .14, 2.) / .050)) * 1.25; thru += uTL[i].rgb * I * pow(clamp(dot(-V, l), 0., 1.), 6.) * alb * .5; }
    vec3 r = normalize(reflect(-V, normalize(ng + T * .2))); vec3 ev = env(vP, r, .55) * lum; float wrap = 1.; c = (E * 1.06 + Ex) * kd * (.55 + .45 * sv) + (sp + thru) * (.25 + .75 * sh) * ao + ev * (.035 + alb * .10) * ao + sx * .06 * ao;
  } else {
    vec4 r4 = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a4 = min(r4.x * r4.x, exp2(-9.28 * nv)) * r4.x + r4.y; vec2 ab = vec2(-1.04, 1.04) * a4 + r4.zw; vec3 Fr = F0 * ab.x + ab.y; vec3 R = reflect(-V, n); float so = clamp(pow(nv + os, exp2(-16. * rough - 1.)) - 1. + os, 0., 1.) * smoothstep(-.15, .15, dot(R, ng)); vec3 ev = env(vP, R, rough) * lum;
    float ds = .35 + .65 * sh; c = (E + Ex) * kd + emit + sx * mix(F0, vec3(1.), .03) * so + ev * Fr * so * (.75 + .25 * sh) + (S0 * v0 + S1 * v1 * uFl) * mix(F0, vec3(1.), pow(1. - nv, 5.) * (1. - rough) * .6) * ds * smoothstep(0., .3, os + .1);
    if (sheen > 0.) c += E * sheen * pow(1. - nv, 3.) * (alb * .6 + .012); }
  oC = vec4(uLin > .5 ? clamp(c, 0., 4.) : tone(c), al);
}`;
