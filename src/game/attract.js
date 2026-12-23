// The first screen: a camera nobody holds, somewhere on Level 0. Now and then the hum stops.
import { clamp, damp, rand, noise1, smooth } from '../core/math.js';

export class Attract {
  constructor(G) { this.g = G; this.on = false; this.t = 0; this.q = null; this.ui = null; }
  start(ui) { this.ui = ui; this.on = true; this.t = 0; this.g.view = this; this.g.vm.visible = false; this.shot(); this.wait = rand(9, 13); this.ph = 0; this.g.R.cut = true; }
  stop() { if (!this.on) return; this.on = false; this.end(); this.g.view = null; this.g.vm.visible = true; if (this.g.world.lights) this.g.world.lights.blackout = 0; this.g.R.cut = true; }
  // a long view down a lit hall
  shot() {
    const L = this.g.world.level, N = this.g.world.nav, LT = this.g.world.lights, q = {}; let best = null, bs = -1e9; for (let i = 0; i < 1500; i++) { const c = (Math.random() * N.n) | 0; if (!N.open(c) || N.cost[c] > 2) continue; const x = N.x(c), z = N.z(c), a = Math.round(rand(0, 4)) * (Math.PI / 2) + rand(-0.22, 0.22), dx = -Math.sin(a), dz = -Math.cos(a); const d = L.raycast(x, 1.5, z, dx, 0, dz, 34, q) ? q.t : 34; if (d < 13) continue; let s = -Math.abs(d - 21) * 0.4 + LT.levelAt(x + dx * 4, 1.2, z + dz * 4) * 3; for (const f of [3, 7, 11]) { const px = x + dx * f, pz = z + dz * f; for (const e of [1, -1]) { const w = L.raycast(px, 1.5, pz, dz * e, 0, -dx * e, 9, q) ? q.t : 9; s += w < 1 ? -2 : w < 4.5 ? 1.3 : 0; } } if (L.raycast(x, 1.5, z, dz, 0, -dx, 1.2, q) || L.raycast(x, 1.5, z, -dz, 0, dx, 1.2, q)) s -= 2; if (s > bs) { bs = s; best = { x, z, a, dx, dz, d }; } }
    const S = this.g.player; this.q = best || { x: S.x, z: S.z, a: S.yaw, dx: -Math.sin(S.yaw), dz: -Math.cos(S.yaw), d: 8 }; this.t = 0;
  }
  place(cam) { const q = this.q, t = this.t, go = Math.min(t * 0.075, Math.max(0, q.d * 0.35)); cam.position.set(q.x + q.dx * go + noise1(t * 0.31, 1) * 0.05, 1.52 + noise1(t * 0.27, 2) * 0.045, q.z + q.dz * go + noise1(t * 0.29, 3) * 0.05); cam.rotation.set(-0.012 + noise1(t * 0.21, 4) * 0.022, q.a - 0.085 + noise1(t * 0.17, 5) * 0.04, noise1(t * 0.19, 6) * 0.012, 'YXZ'); cam.fov = 56; cam.updateMatrixWorld(true); }
  end() { if (this.m) { this.g.R.fx.remove(this.m); this.m = null; } }
  // lamps stutter, go out, something smiles at the end of the hall, and everything is as before
  frame(dt) {
    if (!this.on) return; this.t += dt; const G = this.g, LT = G.world.lights, e = G.R.camera.matrixWorld.elements; if (!LT) return; this.wait -= dt; if (this.wait > 0) return; const p = (this.ph += dt); let b = 0; if (p < 0.5) b = Math.sin(p * 61) * Math.sin(p * 23) > 0.1 ? 0.9 : 0.1; else if (p < 2.9) b = 1; else if (p < 3.2) b = Math.sin(p * 71) > 0 ? 0.8 : 0; LT.blackout = b;
    if (p >= 0.5 && !this.cutS) { this.cutS = true; G.audio.play('breaker', { g: 0.7, wet: 1.4 }); G.emit('hum', 0); this.ui && this.ui.dim(true); const q = this.q, d = clamp(q.d * 0.62, 7, 13); const m = (this.m = G.smilers.make()); this.sx = e[12] + q.dx * d + q.dz * 0.35; this.sz = e[14] + q.dz * d - q.dx * 0.35; this.sk = 0; m.material.uniforms.uK.value.set(0, 0.2, rand(0, 99), 0); G.R.fx.add(m); }
    if (this.m) { const u = this.m.material.uniforms; this.sk = damp(this.sk, p > 1.25 && p < 2.9 ? 1 : 0, p > 2.9 ? 30 : 3.4, dt); u.uAt.value.set(this.sx, 1.72, this.sz, 0); u.uK.value.x = this.sk; u.uK.value.y = 0.15 + 0.85 * smooth(1.9, 2.8, p); u.uK.value.w = this.t; }
    if (p > 2.9 && this.cutS && !this.backS) { this.backS = true; G.audio.play('breaker_on', { g: 0.6, wet: 1.2 }); G.emit('hum', 1); this.ui && this.ui.dim(false); } if (p > 3.4) { LT.blackout = 0; this.end(); this.cutS = this.backS = false; this.ph = 0; this.wait = rand(16, 28); if (this.t > 30) { this.shot(); G.R.cut = true; } }
  }
}
