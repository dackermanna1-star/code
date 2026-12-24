// A cheap full-length mirror screwed to the end wall, a little crooked. It has its own live reflection, so she can see herself down to the boots.
import * as THREE from 'three';
import { COMMON, VOLUME, TONE } from './shaders.js';
const AT = 5.588, C = [1.848, .985], HX = .168, HY = .705, FR = .017, TILT = .017;
const env = /* glsl */`uniform samplerCube tEnv; uniform vec3 uEP, uELo, uEHi;
vec3 env(vec3 p, vec3 r, float lod){ vec3 a = (uEHi - p) / r, b = (uELo - p) / r, f = max(a, b); float d = min(min(f.x, f.y), f.z); vec3 q = p + r * max(d, 0.) - uEP; return textureLod(tEnv, q.xzy * vec3(1., 1., -1.), lod).rgb; }`;
const V = /* glsl */`${COMMON}
uniform mat4 viewMatrix, projectionMatrix, uReflM; in vec3 position, normal; in vec3 q; out vec3 vP, vN, vQ; out vec4 vR;
void main(){ vP = position; vN = normal; vQ = q; vR = uReflM * vec4(position, 1.); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const F = /* glsl */`${COMMON}
uniform vec3 cameraPosition; uniform float uDark, uLin; uniform sampler2D tRefl, tD0, tD1; uniform vec2 uVp; in vec3 vP, vN, vQ; in vec4 vR; out vec4 oC;
${TONE}
${VOLUME}
${env}
float line(vec2 p, vec2 a, vec2 b, out float side){ vec2 d = b - a, e = p - a; float l = length(d); side = (d.x * e.y - d.y * e.x) / l; return dot(e, d) < 0. ? length(e) : dot(e, d) > l * l ? length(p - b) : abs(side); }
void main(){
  vec3 v = cameraPosition - vP; float dist = length(v); v /= dist; float px = dist * uDark; vec3 n = normalize(vN); vec2 q = vQ.xy; vec3 E = vol(vP, n, 0.) + vol(vP, n, 1.) * uFl, c;
  if (vQ.z > .5) { // frame: scuffed black plastic
    vec4 s = texture(tD0, q * 7.3), t = texture(tD0, q * vec2(1.7, 2.1) + .6); float w = smoothstep(.80, .95, s.r) * smoothstep(.4, .7, t.g); vec3 al = mix(vec3(.020, .019, .019), vec3(.16, .15, .135), w * .7 + t.a * .10); vec3 R = reflect(-v, n);
    c = E * al + env(vP, R, 2.2) * (.035 + .4 * pow(1. - max(dot(n, v), 0.), 5.)) * (1. - w * .7);
  } else {
    if (uLin > .5) { oC = vec4(clamp(env(vP, reflect(-v, n), 0.) * vec3(.80, .84, .82), 0., 4.), 1.); return; }
    vec4 d0 = texture(tD0, q * 1.3 + .37), d1 = texture(tD0, q * 5.1 + .11), m = texture(tD1, q * 2.9 + .23); float d = min(${HX} - abs(q.x), ${HY} - abs(q.y)), a = max(px * .6, .00012); vec2 s = vR.xy / vR.w;
    // one corner took a kick: two cracks, and the pieces sit at slightly different angles
    vec2 w = q + (d1.rg - .5) * .006; float s1, s2, c1 = line(w, vec2(.17, -.455), vec2(-.055, -.72), s1), c2 = line(w, vec2(.17, -.455), vec2(-.18, -.565), s2); s += s2 > 0. ? (s1 > 0. ? vec2(.012, -.009) : vec2(-.007, .006)) : vec2(0.);
    s += (m.rg - .5) * .0016 + vec2(sin(q.y * 5.1 + 1.) * .0011, 0.);   // thin glass bows a little
    float haze = clamp(d0.a * .5 + d1.a * .3, 0., 1.), h = hash(gl_FragCoord.xy) * 6.283; vec2 b = vec2(cos(h), sin(h)) * (.0007 + haze * .0022);
    vec3 r = (texture(tRefl, clamp(s, vec2(.001), uVp)).rgb * 2. + texture(tRefl, clamp(s + b, vec2(.001), uVp)).rgb + texture(tRefl, clamp(s - b, vec2(.001), uVp)).rgb) * .25; c = r * vec3(.86, .90, .875);
    float rim = exp(-max(d, 0.) / .016), ds = smoothstep(.07, -.05, m.b * .7 + d0.g * .3 - rim * .58); c = mix(c, vec3(.030, .024, .018) * E * 2., ds * .92);
    float dust = .035 + smoothstep(.5, .95, d0.g) * .09 + smoothstep(-.30, -.70, q.y) * (.05 + .22 * d0.a) + rim * .20 * d1.a + smoothstep(.80, .97, d1.g) * .16; c = mix(c, E * vec3(.42, .39, .33), clamp(dust, 0., .6));
    float k1 = smoothstep(.0007 + a, .0007 - a, c1) , k2 = smoothstep(.00045 + a, .00045 - a, c2), g = smoothstep(.0045, .0, min(c1, c2)); float cov = min(1., .0011 / a); c = mix(c, vec3(.02) * E + r * .25, max(k1, k2) * .85 * cov); c += E * g * .10 * cov;
    c *= mix(.45, 1., smoothstep(0., .010, d));   // the frame stands proud of the glass
    float fre = pow(1. - max(dot(n, v), 0.), 5.); c = mix(c, r, fre * .5);
  }
  oC = vec4(uLin > .5 ? clamp(c, 0., 4.) : tone(c), 1.);
}`;
const SH = /* glsl */`precision highp float; in vec3 vQ; out vec4 oC; void main(){ vec2 e = abs(vQ.xy - vec2(.003, -.010)) - vec2(${HX + FR}, ${HY + FR}); float d = length(max(e, 0.)) + min(max(e.x, e.y), 0.); oC = vec4(0., 0., 0., .62 * exp(-max(d, 0.) / .016) * smoothstep(.062, .03, d)); }`;
const LW = { f: /* glsl */`${COMMON}
uniform vec3 cameraPosition; in vec3 vP, vN; in vec4 vR; in vec2 vUv; out vec4 oC;
${env}
void main(){ vec3 v = normalize(cameraPosition - vP); oC = vec4(clamp(env(vP, reflect(-v, normalize(vN)), .8) * vec3(.62, .65, .63), 0., 4.), 1.); }` };
export class Tall {
  constructor(w, geos) {
    const P = [], N = [], Q = [], I = [], cs = Math.cos(TILT), sn = Math.sin(TILT), at = (x, z, y) => [C[0] + x * cs - z * sn, y, C[1] + x * sn + z * cs];
    const quad = (a, n, id) => { const o = P.length / 3; for (const [x, z, y] of a) { P.push(...at(x, z, y)); N.push(n[0] * cs - n[2] * sn, n[1], n[0] * sn + n[2] * cs); Q.push(x, z, id); } const [A, B, D] = [a[0], a[1], a[2]].map(k => at(...k)), u = B.map((k, i) => k - A[i]), v = D.map((k, i) => k - A[i]), c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], f = c[0] * n[0] + c[1] * n[1] + c[2] * n[2] > 0; I.push(...(f ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(k => k + o)); };
    const rect = (x0, z0, x1, z1, y) => [[x0, z0, y], [x1, z0, y], [x1, z1, y], [x0, z1, y]], X = HX, Z = HY, X1 = X + FR, Z1 = Z + FR, y0 = AT - .008, bw = 5.602;
    quad(rect(-X, -Z, X, Z, AT), [0, -1, 0], 0); const solidN = P.length / 3;
    for (const r of [[-X1, Z, X1, Z1], [-X1, -Z1, X1, -Z], [-X1, -Z, -X, Z], [X, -Z, X1, Z]]) quad(rect(...r, y0), [0, -1, 0], 1);
    const side = (x0, z0, x1, z1, n, back) => quad([[x0, z0, y0], [x1, z1, y0], [x1, z1, back], [x0, z0, back]], n, 1);
    side(-X, -Z, -X, Z, [1, 0, 0], AT); side(X, -Z, X, Z, [-1, 0, 0], AT); side(-X, -Z, X, -Z, [0, 0, 1], AT); side(-X, Z, X, Z, [0, 0, -1], AT); side(-X1, -Z1, -X1, Z1, [-1, 0, 0], bw); side(X1, -Z1, X1, Z1, [1, 0, 0], bw); side(-X1, -Z1, X1, -Z1, [0, 0, -1], bw); side(-X1, Z1, X1, Z1, [0, 0, 1], bw);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('q', new THREE.Float32BufferAttribute(Q, 3)); geo.setIndex(I); geo.computeBoundingBox(); geo.computeBoundingSphere();
    const e = w.probeU(1), u = v => ({ value: v }); this.U = { tRefl: u(null), uReflM: u(new THREE.Matrix4()), uVp: u(new THREE.Vector2(1, 1)) }; const G = w.G, raw = o => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, ...o }), uni = { ...G, ...this.U, uLin: w.lin, tEnv: e.tEnv, uEP: e.uEP, uELo: e.uELo, uEHi: e.uEHi };
    this.mesh = new THREE.Mesh(geo, raw({ vertexShader: V, fragmentShader: F, uniforms: uni })); this.mesh.layers.set(1); w.fin(this.mesh); this.box = geo.boundingBox; this.at = AT; this.c = [[-X, -Z], [X, -Z], [X, Z], [-X, Z]].map(k => new THREE.Vector3(...at(...k, AT)));
    const D = .066, dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(rect(-X1 - D, -Z1 - D, X1 + D, Z1 + D, 5.5965).flatMap(k => at(...k)), 3)); dg.setAttribute('normal', new THREE.Float32BufferAttribute([0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0], 3)); dg.setAttribute('q', new THREE.Float32BufferAttribute(rect(-X1 - D, -Z1 - D, X1 + D, Z1 + D, 2).flatMap(k => [k[0], k[1], 2]), 3)); dg.setIndex([0, 1, 2, 0, 2, 3]);
    this.shade = new THREE.Mesh(dg, raw({ vertexShader: V, fragmentShader: SH, uniforms: uni, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.shade.layers.set(1); w.fin(this.shade);
    // the wall mirrors, as this one shows them: from the probe, one bounce is enough
    const m = w.mirror, z = w.probeU(0); this.wall = { full: m.material, lite: raw({ vertexShader: m.material.vertexShader, fragmentShader: LW.f, uniforms: { ...m.material.uniforms, tEnv: z.tEnv, uEP: z.uEP, uELo: z.uELo, uEHi: z.uEHi } }) }; this.w = w; w.tall = this;
    // the same glass and frame for the marker, liquid and smoke
    const lo = [0, 1, 2].map(k => this.box.min.getComponent(k)), s = Math.max(...[0, 1, 2].map(k => this.box.max.getComponent(k) - lo[k])), mat = geos.find(g => g.kind === 'mirror').geo.attributes.pos.array[3], n = P.length / 3, qp = new Uint16Array(n * 4), qn = new Int16Array(n * 2);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) qp[i * 4 + k] = Math.round((P[i * 3 + k] - lo[k]) / s * 65535); qp[i * 4 + 3] = mat; const a = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], l = Math.abs(a[0]) + Math.abs(a[1]) + Math.abs(a[2]); let x = a[0] / l, y = a[1] / l; if (a[2] < 0) [x, y] = [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)]; qn[i * 2] = Math.round(x * 32767); qn[i * 2 + 1] = Math.round(y * 32767); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('pos', new THREE.BufferAttribute(qp, 4)); sg.setAttribute('nrm', new THREE.BufferAttribute(qn, 2, true)); sg.setIndex(I); sg.boundingBox = this.box; geos.push({ name: 'tall', kind: 'mirror', lo, s, geo: sg });
  }
  // can this eye see the glass at all? (from inside a stall only through its doorway)
  seen(p, fr) { if (p.y > AT - .02 || !fr.intersectsBox(this.box)) return false; if (p.x < 3.1) return true; const t = (p.x - 3.15) / (p.x - C[0]), y = p.y + (AT - p.y) * t; return p.y < 2.05 ? y < 2.1 : this.w.room.doors.some(([a, b]) => y > a - .25 && y < b + .25); }
  swap(lite, own) { const w = this.w, on = !lite || !!w.probeU(1).tEnv.value; this.mesh.visible = on && own !== 'y'; this.shade.visible = !lite; w.mirror.visible = on && own !== 'x'; w.mirror.material = lite ? this.wall.lite : this.wall.full; }
}
