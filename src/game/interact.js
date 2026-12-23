// Things you can use: the closest one you look at answers to F, some only after holding it a moment.
export class Interact {
  constructor(G) { this.g = G; G.use = this; G.systems.push(this); this.items = new Set(); this.cur = null; this.active = null; this.prog = 0; }
  // {x, y, z, r: reach, label: string | () => string, hold: seconds, on: () => void, when: () => bool, tick: (k) => void}
  add(o) { this.items.add(o); return o; }
  remove(o) { this.items.delete(o); if (this.cur === o) this.cur = null; if (this.active === o) this.stop(); }
  onLevel() { this.items.clear(); this.cur = this.active = null; this.prog = 0; }
  stop() { this.active = null; this.prog = 0; }
  interact() { const c = this.cur; if (!c || (c.pass && c.pass())) return false; if (c.hold) { if (this.active !== c) { this.active = c; this.prog = 0; c.begin && c.begin(); } } else c.on(); return true; }
  step(dt, inp) {
    const G = this.g, P = G.player, e = G.R.camera.matrixWorld.elements; let best = null, bs = 0.35; if (P.alive) for (const o of this.items) { const dx = o.x - e[12], dy = o.y - e[13], dz = o.z - e[14], d = Math.hypot(dx, dy, dz); if (d > (o.r || 1.9)) continue; const c = -(dx * e[8] + dy * e[9] + dz * e[10]) / Math.max(d, 0.05), s = c + (0.9 - d) * 0.16; if (s < bs || c < (d < 0.9 ? 0.2 : 0.62)) continue; if (o.when && !o.when()) continue; bs = s; best = o; }
    if (this.active && (best !== this.active || !inp.use)) this.stop(); this.cur = best; if (this.active) { this.prog += dt / this.active.hold; this.active.tick && this.active.tick(this.prog); if (this.prog >= 1) { const o = this.active; this.stop(); o.on(); } }
  }
  get label() { const c = this.cur; return c ? (typeof c.label === 'function' ? c.label() : c.label) : ''; }
}
