// Smilers. In the dark there is a grin at head height. It comes closer when you look away, and it
// cannot stand light: a lamp, a torch, or enough muzzle flash sends it back where it came from.
import * as THREE from 'three';
import { COMMON } from '../render/glsl.js';
import { P as PT } from '../fx/particles.js';
import { clamp, damp, rand, chance, smooth, gauss } from '../core/math.js';

const VERT = /* glsl */ `out vec2 vQ; out float vZ; uniform vec4 uAt; uniform vec2 uSize; void main() { vQ = position.xy * 2.0; vec4 v = viewMatrix * vec4(uAt.xyz, 1.0); v.xy += position.xy * uSize; vZ = -v.z; gl_Position = projectionMatrix * v; }`;
const FRAG = COMMON + /* glsl */ `out vec4 o; in vec2 vQ; in float vZ; uniform sampler2D uHz; uniform vec4 uProjF, uK; // alpha, open, seed, time
float eye(vec2 p, float s) { p.x *= 1.0 + 0.25 * p.y; float a = length(p * vec2(1.0, 1.35)); float e = smoothstep(s, s * 0.72, a); float pupil = smoothstep(s * 0.30, s * 0.16, length(p + vec2(0.0, 0.01))); return e * (1.0 - pupil * 0.93) + exp(-a * 9.0) * 0.20; }
void main() {
  float gap = textureLod(uHz, gl_FragCoord.xy * uProjF.zw, 0.0).r - vZ; if (gap < -0.05) discard; vec2 p = vQ; float j = (hash12(vec2(floor(uK.w * 14.0), uK.z)) - 0.5) * 0.03; p.x += j * step(0.93, hash12(vec2(floor(uK.w * 9.0), uK.z + 3.0)));
  float e = eye(p - vec2(-0.40, 0.44), 0.17) + eye(p - vec2(0.41, 0.46), 0.165); float x = p.x, c = -0.30 + 0.62 * x * x, op = 0.10 + 0.24 * uK.y, w = smoothstep(0.93, 0.80, abs(x)); float up = c + 0.10 + op * (1.0 - x * x * 0.9), lo = c - op * (1.05 - x * x); float m = smoothstep(up, up - 0.025, p.y) * smoothstep(lo, lo + 0.025, p.y) * w;
  float tx = (x + 0.02 * sin(x * 21.0 + uK.z)) * 9.0, id = floor(tx), f = abs(fract(tx) - 0.5); float mid = c + 0.02 + 0.02 * sin(id * 3.7), g = smoothstep(0.5, 0.40, f) * smoothstep(0.010, 0.034, abs(p.y - mid - (0.5 - f) * 0.05 * sign(p.y - mid))); float teeth = m * g * (0.72 + 0.28 * hash12(vec2(id, uK.z)));
  float glow = exp(-6.0 * abs(p.y - c)) * w * 0.10; float v = (e * 1.25 + teeth + glow) * uK.x * smoothstep(-0.05, 0.1, gap); vec3 col = mix(vec3(0.80, 0.92, 1.0), vec3(1.0, 0.98, 0.90), sat(teeth)); o = vec4(col * v * 3.4, sat(v * 0.6)); }`;
export class Smilers {
  constructor(G) { this.g = G; G.smilers = this; G.systems.push(this); this.list = []; this.pool = []; }
  onLevel() { for (const s of this.list) this.g.R.fx.remove(s.mesh); this.list.length = 0; }
  make() {
    const R = this.g.R, m = new THREE.ShaderMaterial({ name: 'smiler', glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: { uHz: R.hU.uHz, uProjF: this.g.fx.pt.uP, uAt: { value: new THREE.Vector4() }, uSize: { value: new THREE.Vector2(0.56, 0.42) }, uK: { value: new THREE.Vector4() } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); q.frustumCulled = false; q.matrixAutoUpdate = false; q.renderOrder = 38; return q;
  }
  // a dark spot some way off, best at the end of a view
  spawn(min = 9, max = 20) {
    const G = this.g, N = G.world.nav, P = G.player, L = G.world.level, LT = G.world.lights; if (this.list.length >= 3) return null; let b = null, bs = -1e9; for (let i = 0; i < 260; i++) { const c = (Math.random() * N.n) | 0; if (!N.open(c) || N.cost[c] > 4) continue; const x = N.x(c), z = N.z(c), d = Math.hypot(x - P.x, z - P.z); if (d < min || d > max || LT.levelAt(x, 1.5, z) > 0.10) continue; const see = L.los(P.x, P.y + P.eyeH, P.z, x, 1.6, z), dx = (x - P.x) / d, dz = (z - P.z) / d, front = -dx * Math.sin(P.yaw) - dz * Math.cos(P.yaw); const s = (see ? 5 : 0) + (front < 0.4 ? 2 : -1) + rand(0, 3); if (s > bs) { bs = s; b = { x, z }; } }
    if (!b) return null; const m = this.pool.pop() || this.make(); G.R.fx.add(m); const s = { x: b.x, y: rand(1.62, 1.82), z: b.z, k: 0, open: 0, lit: 0, t: 0, seed: rand(0, 99), mesh: m, state: 'wait', hold: rand(0.6, 2) }; this.list.push(s); return s;
  }
  gone(s, burnt) { const G = this.g; const i = this.list.indexOf(s); if (i < 0) return; this.list.splice(i, 1); G.R.fx.remove(s.mesh); this.pool.push(s.mesh); if (burnt) { G.audio.at('hollowscream', s, { g: 0.5, r: 1.6, d0: 2 }); for (let q = 0; q < 14; q++) G.fx.pt.add({ t: PT.SMOKE, x: s.x + gauss() * 0.15, y: s.y - rand(0, 1), z: s.z + gauss() * 0.15, vx: gauss() * 0.6, vy: rand(0.2, 1), vz: gauss() * 0.6, life: rand(0.6, 1.4), s: 0.2, s1: 0.7, c: [0.01, 0.01, 0.012], a: 0.7, lit: 0, drag: 1.6, fade: 1.2 }); G.emit('smiler', s); if (G.run) { G.run.pay(35, 'SMILER BANISHED'); } } }
  step(dt) {
    const G = this.g, P = G.player, W = G.world, N = W.nav; if (!this.list.length) return; const e = G.R.camera.matrixWorld.elements; for (const s of [...this.list]) {
      s.t += dt; const dx = P.x - s.x, dz = P.z - s.z, d = Math.hypot(dx, dz) || 1, vx = s.x - e[12], vy = s.y - e[13], vz = s.z - e[14], vd = Math.hypot(vx, vy, vz) || 1, look = (-vx * e[8] - vy * e[9] - vz * e[10]) / vd, see = W.level.los(e[12], e[13], e[14], s.x, s.y, s.z), watched = look > 0.72 && see; const lamp = W.lights.levelAt(s.x, 1.5, s.z); let burn = 0; if (lamp > 0.16) burn += 2.4; if (G.weapons.light && look > 0.955 && see && d < 15) burn += 1; if (G.actors.flashT > 0.3 && watched && d < 12) burn += 1.6; s.lit = Math.max(0, s.lit + (burn ? burn : -0.35) * dt); if (s.lit > 1.15) { this.gone(s, true); continue; }
      s.k = damp(s.k, clamp(1 - s.lit * 0.75) * (s.t > 0.4 ? 1 : 0), 5, dt); s.open = damp(s.open, watched ? smooth(9, 2, d) : 0.15, 3, dt); s.hold -= dt; let sp = watched ? (s.lit > 0.1 ? 0 : 0.30 + s.t * 0.012) : s.hold > 0 ? 0 : 2.9; if (!P.alive) sp = 0; if (burn) sp *= -0.5;
      if (sp) { let ux = dx / d, uz = dz / d; if (!N.walk(s.x, s.z, P.x, P.z) && G.actors.flowOk) { const D = this.D || (this.D = {}); if (N.down(s.x, s.z, D)) { const l = Math.hypot(D.x, D.z) || 1; ux = D.x / l; uz = D.z / l; } } s.x += ux * sp * dt; s.z += uz * sp * dt; } if (watched && !s.seen) { s.seen = true; s.hold = 0.8; G.audio.at('whisper', s, { g: 0.7, d0: 4, max: 40 }); if (d < 8) G.audio.score.sting('scare'); }
      if (chance(dt * 26)) G.fx.pt.add({ t: PT.SMOKE, x: s.x + gauss() * 0.13, y: rand(0.2, 1.95), z: s.z + gauss() * 0.13, vx: 0, vy: 0.05, vz: 0, life: rand(0.5, 1.1), s: 0.28, s1: 0.42, c: [0.004, 0.004, 0.005], a: 0.75 * s.k, lit: 0, fade: 0.8 }); if (s.t % 5 < dt) G.audio.at('whisper', s, { g: 0.35, r: 0.8, d0: 2.4, max: 20 });
      if (d < 1.25 && s.k > 0.4) { G.hurtPlayer(34, { x: s.x, y: 1.6, z: s.z, ox: s.x, oz: s.z, dx: dx / d, dy: 0, dz: dz / d, melee: true }); G.R.fxState.glitch = 1; G.R.fxState.blind = 0; G.audio.play('hollowscream', { g: 0.9, r: 0.8 }); G.audio.score.sting('scare'); P.shake(0.7); this.gone(s, false); }
    }
  }
  frame() { const e = this.g.R.camera.matrixWorld.elements; void e; for (const s of this.list) { const u = s.mesh.material.uniforms, b = Math.sin(s.t * 1.7 + s.seed) * 0.02; u.uAt.value.set(s.x, s.y + b, s.z, 0); u.uK.value.set(s.k, s.open, s.seed, s.t); } }
}
