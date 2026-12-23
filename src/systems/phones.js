// Four telephones: the desk line, a wall phone that was disconnected in 1991, the payphone by the road, and one more.
import * as THREE from 'three';
import { bus } from '../core/events.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Phones {
  constructor(g) { this.g = g; this.l = {}; this.live = null; }
  build() { const g = this.g; for (const [k, h, name, snd] of [['phone', [.2, .16, .17], 'phone', 'phone_ring'], ['deadphone', [.13, .26, .16], 'wall phone', 'phone_ring'], ['payphone', [.32, .5, .32], 'payphone', 'payphone_ring'], ['forestphone', [.34, .5, .34], 'payphone', 'payphone_ring']]) { const p = this.l[k] = { k, pos: g.world.anchors[k], snd, ring: null }; g.inter.add({ id: k, pos: p.pos, half: h, range: 2.4, prio: .05, label: () => (this.live ? (this.live.p === p && this.live.can ? 'Hang up' : null) : p.ring ? `Answer the ${name}` : k === 'deadphone' ? 'Wall phone' : g.story?.busyTalk ? null : `Use the ${name}`), use: () => this.use(p) }); } return this; }
  handset(p, off) { const n = this.g.world.nodes[{ phone: 'handset_desk', deadphone: 'handset_dead' }[p.k]]; if (n) n.visible = !off; }
  use(p) { const g = this.g; if (this.live) { if (this.live.can) this.hang(); return; } if (p.ring) { const r = p.ring; p.ring = null; r.loop?.stop(.03); g.audio.play('pickup', { pos: p.pos, gain: .7 }); this.pick(p); r.e.res(true); return; } if (p.k === 'deadphone') { g.audio.play('pickup', { pos: p.pos, gain: .7 }); g.audio.play('hangup', { pos: p.pos, gain: .7, delay: 1.7 }); return g.ui.think(g.flags.deadRang ? 'Nothing. No tone, no hiss. The cord ends in the wall, cut clean.' : 'Dead. Not even a hum.'); } if (p.k === 'forestphone') return g.ui.think('No line runs out here. There never was one.'); this.pick(p); if (p.k === 'payphone') g.audio.play('coin_slot', { pos: p.pos, gain: .6 }); g.ui.phone({ note: this.known(), onDial: n => this.dial(p, n), onHang: () => this.hang(true) }); }
  known() { const f = this.g.flags, l = []; l.push('Sheriff 555-0110'); if (f.ruthNumber) l.push('Sammy\u2019s mom 555-0142'); return 'Written on your hand: ' + l.join(', '); }
  pick(p) { this.live = { p, can: false }; this.g.player.frozen = 'look'; this.handset(p, true); bus.emit('pickup', p.k); }
  hang(quiet) { const l = this.live; if (!l) return; this.live = null; l.snd?.stop(); this.handset(l.p, false); if (!quiet) this.g.audio.play('hangup', { pos: l.p.pos, gain: .7 }); if (this.g.player.frozen === 'look') this.g.player.frozen = false; bus.emit('hangup', l.p.k); l.e?.res(); }
  /** ring until answered (true), stopped, or `secs` pass (false) */
  ring(k, secs = 45, gain = 1) { const g = this.g, p = this.l[k]; if (p.ring) return p.ring.e.p; const e = g.co.promise(); p.ring = { e }; let n = 0; const out = k === 'payphone' || k === 'forestphone'; g.co.run(async () => { const t0 = g.co.t; while (p.ring?.e === e && g.co.t - t0 < secs) { p.ring.loop = g.audio.play(p.snd, { pos: p.pos, gain: gain * (out ? 1.5 : 1), ref: out ? 7 : 2.4 }); n++; await g.co.until(() => p.ring?.e !== e, 4.2); } if (p.ring?.e === e) { p.ring = null; e.res(false); } }); return e.p; }
  stopRing(k) { const p = this.l[k], r = p.ring; if (!r) return; p.ring = null; r.loop?.stop(.05); r.e.res(false); }
  async dial(p, n) {
    const g = this.g, a = g.audio, co = g.co; this.live ??= { p, can: false }; this.live.can = true; const alive = () => this.live?.p === p; const tone = async (s, gap, k) => { for (let i = 0; i < k && alive(); i++) { const h = this.live.snd = a.play(s, { gain: .3 }); await co.until(() => !alive(), gap); h.stop(); } };
    return co.run(async () => {
      if (n === '5550142') { await tone('ringback', 4.2, 2); if (!alive()) return; if (g.flags.ruthDone) { await tone('ringback', 4.2, 4); return this.hang(); } this.live.can = false; a.play('pickup', { gain: .3 }); await g.story.ruth(p); return this.hang(); }
      if (n === '5550110') { if (g.clock.phase >= 4) { await tone('ringback', 4.2, 2); if (!alive()) return; await g.talk.say('road/w.a', { mode: 'phone', only: 1, name: '' }); return this.hang(); } await tone('ringback', 4.2, 4); if (!alive()) return; g.ui.think('Forty minutes out on a good night. Nobody at the desk.'); await tone('busy', 2.2, 2); return alive() && this.hang(); }
      if (n === '5550122') { await tone('busy', 2.2, 4); return alive() && this.hang(); }
      await tone('busy', 2.2, 4); if (alive()) { g.ui.think('Wrong number, or no number at all.'); this.hang(); }
    });
  }
  reset() { for (const k in this.l) { this.l[k].ring?.loop?.stop(.03); this.l[k].ring = null; } if (this.live) { this.live.snd?.stop(); this.handset(this.live.p, false); this.live = null; } }
}
