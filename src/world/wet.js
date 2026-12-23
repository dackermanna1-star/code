// Life at the waterline: wakes and splashes, held breath, bullets that die in the water, bodies that
// drift in it and the red that comes off them.
import { P } from '../fx/particles.js';
import { clamp, damp, rand, chance, gauss } from '../core/math.js';
import { DRY } from './water.js';

const BREATH = 16, O = { x: 0, y: 0, z: 0 }; // seconds
export class Wet {
  constructor(G) { this.g = G; G.wet = this; G.systems.push(this); this.air = 1; this.head = false; this.in = false; this.lens = 0; this.drip = 0; this.wake = 0; this.tick = 0; G.on('npcstep', (e) => this.tread(e)); G.on('explosion', (e) => this.blast(e)); }
  onLevel() { const w = this.w = this.g.world.water; w.onSplash = (x, y, z, k, p) => this.g.fx.splash(x, y, z, k * 1.6, { body: p.r, quiet: k < 0.25 }); this.air = 1; this.head = this.in = false; this.lens = this.drip = 0; this.g.R.fxState.under = this.g.R.fxState.wet = 0; }
  get on() { return this.w && this.w.on; }
  // before the physics step: everything loose is pushed up by the water it displaces
  pre(dt) {
    if (!this.on) return; const G = this.g, A = G.actors, w = this.w, L = G.world.level; this.tick++; w.step(dt, G.player); if (!A) return;
    for (const list of [A.list, A.corpses]) for (const a of list) { const ch = a.ch, rag = ch && ch.rag; if (!rag || rag.parked || ch.mode !== 'rag') continue; const p = G.world.phys.read(rag.h[1], O), dp = w.deep(p.x, p.z); if (!dp || p.y > L.sea + 0.5) { a.inWater = 0; continue; }
      const m = ch.motor, deep = dp > 0.6; if (!a.inWater) { a.inWater = 1; const v = G.world.phys.vel(rag.h[1], {}); G.fx.splash(p.x, L.sea, p.z, clamp(-v.y * 0.35 + 0.7, 0.6, 3), { body: 0.6 }); }
      if (deep && m && m.on && (m.mode === 'reel' || m.mode === 'kneel' || m.mode === 'slump')) m.drop(); if (!rag.awake()) continue; w.body(rag, dt);
      if (deep && a.alive && a.vit && a.vit.phys && p.y < L.sea - 0.1) { a.drown = (a.drown || 0) + dt; if (this.tick % 7 === 0) { w.hit(p.x + gauss() * 0.4, p.z + gauss() * 0.4, 0.2, rand(0.01, 0.03)); if (chance(0.3)) this.bubbles(p.x, p.y, p.z, 3); } }
      if (this.tick % 10 === 0 && a.bleed > 4) { a.bleed *= 0.985; w.dye(p.x + gauss() * 0.12, p.z + gauss() * 0.12, 0.3, clamp(a.bleed * 0.0016, 0.03, 0.16)); } }
  }
  step(dt) {
    const S = this.g.R.fxState; if (!this.on) return; const G = this.g, q = G.player, w = this.w, sea = G.world.level.sea, dp = w.deep(q.x, q.z), stand = dp ? sea - q.y : 0, sp = Math.hypot(q.vx, q.vz), eye = q.y + q.eyeH;
    if (stand > 0.03) {
      if (!this.in) { this.in = true; const v = Math.max(0, -q.vy); if (stand > 0.02) G.fx.splash(q.x, sea, q.z, dp > 0.5 ? clamp(0.8 + v * 0.35, 0.8, 3.2) : 0.35 + v * 0.1, { body: dp > 0.5 ? 0.45 : 0.18, own: true }); }
      this.drip = Math.max(this.drip, stand > 0.5 ? 9 : 4); this.wake -= dt * (0.6 + sp); if (this.wake <= 0 && sp > 0.25) { this.wake = 0.26; w.hit(q.x + q.vx * 0.12, q.z + q.vz * 0.12, 0.2 + stand * 0.14, -clamp(sp * 0.0045, 0.002, 0.016) * (stand > 0.3 ? 1.6 : 1)); w.stir(0.02 * sp); }
      if (stand > 0.7 && this.tick % 26 === 0 && sp < 0.3) w.hit(q.x + gauss() * 0.2, q.z + gauss() * 0.2, 0.25, 0.0025);
    } else if (this.in) { this.in = false; }
    // breath
    const under = q.alive && dp > 0 && eye < sea - 0.02; if (under !== this.head) { this.head = under; G.emit(under ? 'dive' : 'surface', { air: this.air }); if (!under) { this.lens = 1; if (this.air < 0.45) G.audio.play && G.audio.play('gasp', { g: 0.7, wet: 0.2 }); } }
    if (under) { this.air = Math.max(0, this.air - dt / BREATH); this.bub = (this.bub ?? 1) - dt * (this.air < 0.3 ? 1.8 : 1); if (this.bub <= 0) { this.bub = rand(1.1, 2.4); const c = G.R.camera.matrixWorld.elements; this.bubbles(c[12] - c[8] * 0.3, c[13] - 0.1, c[14] - c[10] * 0.3, 5); G.emit('bubble', { x: q.x, y: eye, z: q.z }); } if (this.air <= 0) { this.choke = (this.choke || 0) - dt; if (this.choke <= 0) { this.choke = 0.8; G.hurtPlayer(9, { x: q.x, y: eye, z: q.z, ox: q.x, oz: q.z, dx: 0, dy: 0, dz: 0, melee: true }); } } } else this.air = Math.min(1, this.air + dt / 3.5);
    if (this.drip > 0 && !dp) { this.drip -= dt; if (sp > 0.4 && this.tick % 9 === 0 && chance(this.drip / 9)) G.fx.pt.add({ t: P.DROP, x: q.x + gauss() * 0.16, y: q.y + rand(0.3, 1), z: q.z + gauss() * 0.16, vx: q.vx * 0.6, vy: 0, vz: q.vz * 0.6, life: 0.6, s: 0.004, c: [0.75, 0.85, 0.88], a: 0.6, g: 9.8, hit: 1, fade: 0.2 }); }
    // gun, hands and mask keep running for a moment
    this.lens = Math.max(0, this.lens - dt * 0.42); S.under = damp(S.under || 0, under ? 1 : 0, 14, dt); S.wet = Math.max(this.lens, 0);
  }
  tread(e) { if (!this.on) return; const d = this.w.deep(e.x, e.z); if (d <= 0.02) return; const k = clamp((e.sp || 1) * 0.12, 0.12, 0.6); this.w.hit(e.x, e.z, 0.16 + d * 0.12, -0.006 - k * 0.012); if (d > 0.1 && Math.hypot(e.x - this.g.player.x, e.z - this.g.player.z) < 18) this.g.fx.splash(e.x, this.g.world.level.sea, e.z, k, { quiet: true }); }
  blast(e) { if (!this.on) return; const w = this.w; w.stir(1); for (let i = 0; i < 10; i++) { const a = rand(0, 6.28), r = rand(0.2, 3.4); if (w.at(e.x + Math.cos(a) * r, e.z + Math.sin(a) * r) !== DRY) { w.hit(e.x + Math.cos(a) * r, e.z + Math.sin(a) * r, rand(0.3, 0.7), rand(-0.09, -0.03)); if (i < 5) this.g.fx.splash(e.x + Math.cos(a) * r, this.g.world.level.sea, e.z + Math.sin(a) * r, 3.4 - r * 0.6, { body: 0.7, quiet: i > 0 }); } } }
  bubbles(x, y, z, n) { const sea = this.g.world.level.sea; for (let i = 0; i < n; i++) { const h = Math.max(0.05, sea - y), v = rand(0.5, 0.9); this.g.fx.pt.add({ t: P.CHIP, x: x + gauss() * 0.06, y: y + gauss() * 0.04, z: z + gauss() * 0.06, vx: gauss() * 0.1, vy: v, vz: gauss() * 0.1, life: Math.min(3, h / v), s: rand(0.004, 0.012), c: [0.75, 0.95, 0.95], a: 0.5, g: 0, drag: 0.2, fade: 0.1 }); } this.w.hit(x, z, 0.14, 0.004); }
  // ---- bullets ----
  // where the flight of a bullet meets the surface within t metres, -1 if it does not
  cross(b, t) { const w = this.w; if (!w || !w.on || Math.abs(b.dy) < 1e-5) return -1; const u = (this.g.world.level.sea - b.y) / b.dy; if (u <= 1e-4 || u >= t) return -1; return w.at(b.x + b.dx * u, b.z + b.dz * u) !== DRY ? u : -1; }
  // returns false when the water keeps it
  shot(b, dmg) {
    const G = this.g, sea = G.world.level.sea, k = b.pellet ? 0.5 : clamp(0.7 + dmg / 80, 0.7, 1.8), into = b.dy < 0; b.y = sea; if (into && b.dy > -0.16 && !b.pellet && chance(0.75)) { b.dy = -b.dy * rand(0.4, 0.9); b.e *= 0.55; G.fx.splash(b.x, sea, b.z, k * 0.7, { along: [b.dx, b.dz] }); G.emit('rico', { x: b.x, y: sea, z: b.z }); return true; }
    if (!b.pellet || chance(0.5)) G.fx.splash(b.x, sea, b.z, k * (into ? 1 : 0.6)); b.under = into; if (into) { this.trail(b, dmg); b.e *= 0.8; } return b.e > 0.08; }
  // energy left after s metres of water
  slow(b, s) { b.e *= Math.exp(-s * (b.pellet ? 3.4 : 1.5)); if (b.e < 0.14) b.left = 0; }
  trail(b, dmg) { const n = Math.round(clamp(dmg / 7, 3, 9)); for (let i = 0; i < n; i++) { const u = rand(0.05, 1) * 0.9; this.g.fx.pt.add({ t: P.CHIP, x: b.x + b.dx * u, y: b.y + b.dy * u, z: b.z + b.dz * u, vx: gauss() * 0.08, vy: 0.35, vz: gauss() * 0.08, life: rand(0.5, 1.3), s: rand(0.004, 0.01), c: [0.8, 0.97, 0.97], a: 0.5, g: 0, drag: 0.4, fade: 0.3 }); } }
  // can someone at a see a head at b? The surface mirrors when it is looked at from the side
  veiled(ax, ay, az, bx, by, bz) { const w = this.w; if (!w || !w.on) return false; const sea = this.g.world.level.sea, ub = by < sea && w.at(bx, bz) !== DRY, ua = ay < sea && w.at(ax, az) !== DRY; if (ua === ub) return false; const h = ub ? ay - sea : by - sea; return Math.hypot(bx - ax, bz - az) > 2.6 * Math.max(0.3, h); }
}
