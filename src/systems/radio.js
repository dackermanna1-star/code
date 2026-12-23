// The boombox behind the counter: Wes Tully's all-night show, three tunes, two bulletins, and whatever else gets onto the frequency.
import { pick } from '../core/events.js';
export class Radio {
  constructor(g) { this.g = g; this.on = true; this.cur = null; this.n = 0; this.queue = []; this.talking = false; this.wait = 2; this.bad = 0; }
  toggle(on) { this.on = !!on; if (!on) { this.cur?.stop?.(.05); this.cur = null; this.voice?.stop(); } else this.wait = .6; }
  get pos() { return this.g.world.anchors.radio; }
  vol() { return this.on && this.g.world.room[1] > .08 ? 1 : 0; }
  /** break in with a spoken item; resolves when it has been read out (or skipped because the radio is off) */
  async speak(ref, o = {}) { const g = this.g; if (!this.vol() && !o.force) return false; this.talking = true; this.cur?.stop?.(.4); this.cur = null; await g.co.wait(.5); const h = g.audio.play('static', { pos: this.pos, gain: o.bad ? .22 : .05, ref: 1.6 }); try { await g.talk.say(ref, { pos: this.pos, mode: undefined, gain: o.bad ? .8 : .95, rate: o.rate, sub: g.player.room === 1 || g.player.room === 9 || o.force }); } finally { h.stop?.(.4); this.talking = false; this.wait = 1.2; } return true; }
  distort(secs = 6) { this.bad = secs; const s = this.g.audio.play('static', { pos: this.pos, gain: .3, ref: 1.8 }); this.g.co.run(async () => { await this.g.co.wait(secs); s.stop(.4); }); }
  update(dt) {
    const g = this.g, a = g.audio; if (!a.ready || g.title) return; if (this.bad > 0) this.bad -= dt; const c = this.cur; if (c?.src) { const t = a.ctx.currentTime, r = this.bad > 0 ? .72 + Math.sin(t * 3) * .1 : g.clock.phase >= 5 ? .8 : 1; c.src.playbackRate.setTargetAtTime(r, t, .2); if (!this.vol()) { c.stop(.05); this.cur = null; this.wait = 1; } }
    if (this.talking || this.cur || !this.vol()) return; if ((this.wait -= dt) > 0) return; const i = this.n++ % 3, h = this.cur = { stop(f = .1) { this.stopped = true; if (this.g) { const t = this.g.context.currentTime; this.g.gain.setTargetAtTime(0, t, f / 3); try { this.src.stop(t + f * 2); } catch { /* ended */ } } } }; Promise.resolve(a.tuneBuf(i)).then(b => { if (h.stopped || this.cur !== h || !b) return; a.fire(h, b, { pos: this.pos, gain: .34, ref: 1.5, bus: a.music }); h.onend = () => { if (this.cur === h) { this.cur = null; this.wait = 2.5; } }; }).catch(() => {});
  }
  reset() { this.cur?.stop?.(.05); this.cur = null; this.talking = false; this.bad = 0; this.wait = 1.5; }
}
