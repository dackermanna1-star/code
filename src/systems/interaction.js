// What the player is looking at and what E / left mouse do to it.
import * as THREE from 'three';
import { bus } from '../core/events.js';
import { input } from '../core/input.js';
import { BY_ID } from '../data/products.js';
const o = new THREE.Vector3(), d = new THREE.Vector3();
function box(ox, oy, oz, dx, dy, dz, a, b) { let t0 = 0, t1 = 1e9; for (const [p, v, lo, hi] of [[ox, dx, a[0], b[0]], [oy, dy, a[1], b[1]], [oz, dz, a[2], b[2]]]) { if (Math.abs(v) < 1e-7) { if (p < lo || p > hi) return -1; } else { let q = (lo - p) / v, r = (hi - p) / v; if (q > r) [q, r] = [r, q]; t0 = Math.max(t0, q); t1 = Math.min(t1, r); if (t0 > t1) return -1; } } return t0; }
export class Interaction {
  constructor(g) { this.g = g; this.list = new Set(); this.target = null; this.hold = 0; this.enabled = true; bus.on('key', k => { if (k === 'KeyE') this.press(); if (k === 'KeyQ' && this.enabled && !g.busy) g.inv.drop(); }); }
  /** { id, pos, half, label, use, hold, range, when, any (ignore room), lmb } */
  add(it) { it.half ??= [.15, .15, .15]; if (typeof it.pos === 'string') it.pos = this.g.world.anchors[it.pos]; this.list.add(it); return it; }
  remove(it) { this.list.delete(it); if (this.target === it) this.target = null; }
  press() { const t = this.target; if (!this.enabled || this.g.busy || !t || t.hold) return; if (this.g.ui.choosing) return; t.use?.(t); this.g.tookInput?.(); }
  update(dt) {
    const g = this.g, c = g.view.camera; this.target = null; if (!this.enabled || g.busy) { this.hold = 0; g.ui.prompt(null); return; } c.getWorldPosition(o); c.getWorldDirection(d); let best = 1e9, hit = null; const pr = g.player.room, near = r => (r === 9 ? 1 : r);
    for (const it of this.list) { if (it.off || (it.when && !it.when())) continue; const p = typeof it.pos === 'function' ? it.pos() : it.pos; if (!p) continue; const R = it.range || 2.15; if (Math.abs(p.x - o.x) > R + 1 || Math.abs(p.z - o.z) > R + 1) continue; const h = it.half, t = box(o.x, o.y, o.z, d.x, d.y, d.z, [p.x - h[0], p.y - h[1], p.z - h[2]], [p.x + h[0], p.y + h[1], p.z + h[2]]); if (t < 0 || t > R || t - (it.prio || 0) >= best) continue; if (!it.any && near(it.room ??= g.world.roomAt(p.x, p.z)) !== near(pr)) continue; const l = typeof it.label === 'function' ? it.label(it) : it.label; if (!l) continue; best = t - (it.prio || 0); hit = it; hit._l = l; }
    if (near(pr) === 1) { let bs = null, bt = Math.min(best, 2.15); for (const s of g.stock.slots) { if (Math.abs(s.x - o.x) > 2.4 || Math.abs(s.z - o.z) > 2.4) continue; const [w, h] = BY_ID[s.id].size, wx = Math.abs(s.dz) * w / 2 + .012 + Math.abs(s.dx) * .05, wz = Math.abs(s.dx) * w / 2 + .012 + Math.abs(s.dz) * .05, cx = s.x - s.dx * .05, cz = s.z - s.dz * .05, t = box(o.x, o.y, o.z, d.x, d.y, d.z, [cx - wx, s.y, cz - wz], [cx + wx, s.y + Math.max(h, .06), cz + wz]); if (t > 0 && t < bt) { bt = t; bs = s; } } if (bs) { const s = g.chores.shelfAction(bs); if (s) { hit = s; } } }
    this.target = hit; if (hit?.cont && (input.down('KeyE') || input.lmb)) hit.cont(dt); if (hit?.hold && !g.ui.choosing) { if (input.down('KeyE')) { this.hold += dt / hit.hold; hit.during?.(dt, this.hold); if (this.hold >= 1) { this.hold = -99; hit.use?.(hit); } } else this.hold = 0; } else this.hold = 0; g.ui.prompt(hit ? hit._l : null, hit?.hold ? Math.max(0, this.hold) : 0, !!hit?.hold, hit?.key);
  }
}
