// Panes: they mirror the room (rays through the voxel scene), collect fingerprints, crack where they
// are hit and finally come down, leaving teeth in the frame.
import * as THREE from 'three';
import { COMMON, CAMERA, VOXEL, PROBES, LIGHTS, BRDF } from '../render/glsl.js';
import { GI_SHADE } from '../render/gi.js';
import { LV_SAMPLE } from '../render/shaders.js';
import { shared } from '../render/surface.js';
import { V } from '../render/pass.js';
import { rand, clamp } from '../core/math.js';

const VERT = /* glsl */ `precision highp float;
in vec4 iP, iS, iA, iB; in vec2 iC; out vec3 vP; out vec2 vQ; flat out vec4 vS, vA, vB; flat out vec3 vN; flat out vec2 vC2;
void main() { vec3 U = iP.w > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0); vQ = position.xy * iS.xy; vec3 w = iP.xyz + U * vQ.x + vec3(0.0, vQ.y, 0.0); vP = w; vN = iP.w > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0); vS = iS; vA = iA; vB = iB; vC2 = iC; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`;
const FRAG = CAMERA + VOXEL + PROBES + LIGHTS + GI_SHADE + LV_SAMPLE + BRDF + /* glsl */ `
in vec3 vP; in vec2 vQ; flat in vec4 vS, vA, vB; flat in vec3 vN; flat in vec2 vC2; out vec4 o; uniform sampler2D uMasks, uFogT, uHz; uniform float uFrost;
// broken glass around an impact: x = line, y = crushed centre
vec2 star(vec4 h, vec2 q) { if (h.w <= 0.0) return vec2(0.0); vec2 d = q - h.xy; float r = length(d), a = atan(d.y, d.x) / (2.0 * PI) + 0.5, n = 9.0 + floor(h.z * 7.0), wob = (vnoise(vec2(r * 14.0, h.z * 90.0)) - 0.5) * 0.35, t = a * n + wob, id = mod(floor(t), n), f = fract(t); float R = h.w * (0.35 + 0.9 * hash12(vec2(id, h.z * 31.0))), R2 = h.w * (0.35 + 0.9 * hash12(vec2(mod(id + 1.0, n), h.z * 31.0)));
  float px = 0.0011 + 0.0006 * length(fwidth(q)) * 900.0, w = min(f * step(r, R) + (1.0 - step(r, R)) * 9.0, (1.0 - f) * step(r, R2) + (1.0 - step(r, R2)) * 9.0) * 2.0 * PI * r / n; float l = 1.0 - smoothstep(px * 0.4, px, w);
  for (int k = 0; k < 3; k++) { float rr = h.w * (0.10 + 0.17 * float(k)) * (0.7 + 0.6 * hash12(vec2(id + float(k) * 7.0, h.z * 57.0))); rr *= 1.0 + 0.10 * (f - 0.5) * (hash12(vec2(id, float(k))) - 0.5) * 8.0; if (hash12(vec2(id * 3.1, float(k) + h.z * 11.0)) < 0.7 && rr < max(R, R2)) l = max(l, 1.0 - smoothstep(px * 0.3, px, abs(r - rr))); }
  return vec2(l * smoothstep(h.w * 1.3, h.w * 0.2, r) + 0.0, 1.0 - smoothstep(0.006, 0.02, r)); }
void main() {
  vec2 e2 = vS.xy - abs(vQ); float edge = min(e2.x, e2.y);
  if (vC2.x > 0.5) { // only what still sits in the putty
    float per = e2.x < e2.y ? vQ.y * sign(vQ.x) + 31.0 * sign(vQ.x) : vQ.x * sign(vQ.y) + 57.0 * sign(vQ.y); float k = per * 7.0 + vS.z * 40.0, i = floor(k), f = fract(k), a = hash12(vec2(i, vS.z)), b = hash12(vec2(i + 1.0, vS.z)); float jag = 0.012 + 0.16 * mix(a * a * a, b * b * b, f) * (0.6 + 0.4 * abs(f - 0.5) * 2.0); if (edge > jag) discard; }
  vec3 Vw = uCam - vP; float D = length(Vw); Vw /= D; vec3 N = dot(vN, Vw) < 0.0 ? -vN : vN; vec2 s1 = star(vA, vQ), s2 = star(vB, vQ); float cr = max(s1.x, s2.x), hole = max(s1.y, s2.y); if (vC2.x < 0.5 && hole > 0.6) discard;
  vec3 nw = vec3(vnoise(vQ * 2.3 + vS.z * 9.0) - 0.5, vnoise(vQ * 2.1 + 17.0 + vS.z * 5.0) - 0.5, 0.0) * 0.010; N = normalize(N + (abs(vN.z) > 0.5 ? vec3(nw.x, nw.y, 0.0) : vec3(0.0, nw.y, nw.x)) + cr * 0.12 * (hash12(floor(vQ * 60.0)) - 0.5));
  float nv = max(dot(N, Vw), 0.02), F = 0.04 + 0.96 * pow(1.0 - nv, 5.0); F = min(1.0, 2.0 * F / (1.0 + F)); vec3 R = reflect(-Vw, N), c = vec3(0.0);
  Hit g = traceVox(vP + N * 0.03, R, 34.0, 48); if (g.t >= 0.0) { vec3 q = vP + N * 0.03 + R * g.t; c = g.alb * (probeIrr(clamp(floor((q + g.n * 0.5 - uPrO.xyz) / uPrS.xyz + 0.5), vec3(0.0), uPrN.xyz - 1.0), g.n) + lightVol(q + g.n * 0.3) * 1.4); if (g.n.y < -0.5) c += lampAt(q, 1.0); }
  { ivec2 cl = ivec2(clamp(vP.xz / uLightGN.z, vec2(0.0), uLightGN.xy - 1.0)); int K = int(uLightGN.w); for (int i = 0; i < K; i++) { uint e = texelFetch(uLightG, ivec2(cl.x * K + i, cl.y), 0).r; if (e == 65535u) break; int id = int(e & 1023u); vec4 col = texelFetch(uLightC, ivec2(0, id), 0); if (col.w <= 0.0) continue; Lamp l = getLamp(id); if (l.type < 0.5) continue; vec3 d = l.p - vP; float L = length(d); if (L > l.range || (g.t >= 0.0 && L > g.t + 0.6)) continue; float off = length(R * max(dot(R, d / L), 0.0) * L - d); c += col.rgb * 1.4 * (1.0 - smoothstep(0.05, 0.10 + L * 0.012, off)); } }
  float sm = texture(uMasks, vQ * 0.45 + vS.z).g, dr = texture(uMasks, vec2(vQ.x * 0.6 + vS.z * 3.0, vQ.y / 3.0 + 0.5)).r, grime = clamp(0.035 + 0.16 * sm * sm + 0.10 * dr + 0.35 * smoothstep(0.10, 0.0, edge) * sm, 0.0, 0.5) * vS.w; vec3 amb = lightVol(vP + N * 0.1);
  float fr = uFrost; float A = clamp(F + grime * 0.55 + cr * 0.85 + fr * 0.0, 0.0, 1.0); vec3 lit = c * F * (1.0 - cr) + amb * vec3(0.92, 0.95, 0.90) * (grime * 0.42 + cr * 1.15); if (vC2.x > 0.5) lit += amb * vec3(0.7, 0.85, 0.78) * (1.0 - smoothstep(0.0, 0.01, abs(edge))) * 0.5;
  float T = textureLod(uFogT, gl_FragCoord.xy * uRes.zw, 0.0).a; o = vec4(min(lit, vec3(30.0)) * T, A); }`;

export class Glass {
  constructor(W) { this.w = W; this.list = []; this.mesh = null; }
  build() {
    const L = this.w.level; this.list = L.panes.map((p) => { const b = p.b, o = L.addBox({ b: p.b, kind: 'glass', glass: true, thin: true, nolight: true, surf: 'glass', mat: null, seg: null, dead: false }); const q = { ...p, box: o, hp: p.hp || 95, x: (b[0] + b[3]) / 2, y: (b[1] + b[4]) / 2, z: (b[2] + b[5]) / 2, hu: (p.alongX ? b[3] - b[0] : b[5] - b[2]) / 2, hv: (b[4] - b[1]) / 2, hits: 0, broken: false }; o.pane = q; return q; }); this.ready = false; if (!this.list.length) return;
    for (const q of this.list) q.box.body = null; // bodies are added once the physics world has been cleared
  }
  // needs the lamps and probes, so it is made on first use
  make() {
    const W = this.w, R = W.R, n = this.list.length, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = (k) => new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); this.a = { iP: A(4), iS: A(4), iA: A(4), iB: A(4), iC: A(2) }; for (const k in this.a) g.setAttribute(k, this.a[k]); g.instanceCount = n;
    this.list.forEach((q, i) => { q.i = i; this.a.iP.setXYZW(i, q.x, q.y, q.z, q.alongX ? 1 : 0); this.a.iS.setXYZW(i, q.hu, q.hv, Math.random(), q.dirt ?? 1); }); const gi = W.gi;
    const m = new THREE.ShaderMaterial({ name: 'glass', glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: COMMON + FRAG, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...R.camU, ...gi.uniforms, ...gi.voxU, ...gi.lightU, ...R.lvU, uLV: R.hU.uLV, uFogT: R.hU.uFogT, uHz: R.hU.uHz, uMasks: shared.uMasks, uFrost: V(0) } });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 2; R.water.add(this.mesh); this.ready = true; for (const q of this.list) q.box.body = W.phys.staticBox(q.b, q.box, 'glass');
  }
  // bodies and furniture that fly into a pane go through it
  scan(ev) {
    if (!this.list.length) return; for (const c of ev) { const A = c.a && c.a.glass, G = A ? c.a : c.b && c.b.glass ? c.b : null; if (!G || G.dead) continue; const o = A ? c.b : c.a, s = A ? -1 : 1, m = o ? (o.rag ? 40 : o.def ? o.def.m : 0) : 0; if (!m || c.v < (o.rag ? 1.9 : 1.6) || m * c.v < 9) continue; this.smash(G, c.x, c.y, c.z, [c.nx * s, c.ny * s, c.nz * s], clamp(c.v * 0.28, 0.5, 2.2)); }
  }
  // the pane a runner is about to hit
  ahead(x, y, z, dx, dz, d) { const H = this._h || (this._h = {}); return this.list.length && this.w.level.raycast(x, y, z, dx, 0, dz, d, H, 1) && H.box && H.box.glass ? H : null; }
  update() { if (!this.ready && this.list.length && this.w.gi) this.make(); }
  // wound in the pane; enough of them and it falls
  hit(box, x, y, z, dmg, dir) { const q = box.pane; if (!q || q.broken) return false; q.hp -= dmg; if (!this.ready) return false; const u = q.alongX ? x - q.x : z - q.z, v = y - q.y; if (q.hp <= 0 || q.hits >= 3) { this.smash(box, x, y, z, dir); return true; } const T = q.hits & 1 ? this.a.iB : this.a.iA; T.setXYZW(q.i, u, v, Math.random(), clamp(0.16 + dmg * 0.006, 0.2, 0.55)); T.needsUpdate = true; q.hits++; return false; }
  smash(box, x, y, z, dir = [0, 0, 0], force = 1) {
    const q = box.pane; if (!q || q.broken) return; q.broken = true; const W = this.w, L = W.level; box.dead = true; if (box.body) { W.phys.remove(box.body); box.body = null; } L.version++; if (this.ready) { this.a.iC.setXY(q.i, 1, 0); this.a.iC.needsUpdate = true; } W.nav && W.nav.area(q.x, q.z, q.hu + 0.5); this.onBreak && this.onBreak(q, x, y, z, dir, force);
  }
  // panes near a point; fn(box, distance, x, y, z)
  near(x, y, z, r, fn) { for (const q of this.list) { if (q.broken) continue; const b = q.b, px = clamp(x, b[0], b[3]), py = clamp(y, b[1], b[4]), pz = clamp(z, b[2], b[5]), d = Math.hypot(px - x, py - y, pz - z); if (d < r) fn(q.box, d, px, py, pz); } }
  clear() { if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; } this.list = []; this.ready = false; }
}
export { rand };
