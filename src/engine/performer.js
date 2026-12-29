// Performs blocks of script on a stage, one cue at a time, on a clock.
// Blocks stack: a reaction can be laid over a scene, and when it finishes the
// scene picks up again. A scene interrupted before its "gist" mark repeats the
// line it lost; after the gist, what is left is only a question, so it moves on.
import { lineId } from './script.js';

export class Performer {
  constructor(blocks, state, stage, hooks = {}) {
    Object.assign(this, { blocks, state, stage, hooks });
    this.stack = []; this.t = 0; this.current = null; this.hold = 0;
  }
  get busy() { return this.stack.length > 0; }
  get top() { return this.stack[this.stack.length - 1]; }
  has(id) { return !!this.blocks[id]; }

  // Can anybody who is in the room say something in this block?
  playable(id) {
    return this.has(id) && this.blocks[id].some(c => c.type === 'line' && !this.state.absent.has(c.who) && this.state.test(c.cond));
  }

  play(id, opts = {}) {
    if (!this.has(id)) throw new Error(`No script block "${id}"`);
    this.stack.push({ id, cues: this.blocks[id], i: 0, gist: false, solid: !!opts.solid, readyAt: this.t + (opts.delay || 0), lineEnd: this.t, onDone: opts.onDone });
  }

  // Lay a reaction over whatever is happening. Cuts the line being spoken.
  interrupt(id, opts = {}) {
    if (this.current) {
      const c = this.current, frac = (this.t - c.start) / c.dur;
      this.stage.cut(c.who); this.#endLog(true);
      const cue = c.frame.cues[c.index];
      if (frac < 0.6 && !c.frame.gist && cue.fallback === null && !c.again) { c.frame.i = c.index; c.frame.redo = c.index; if (frac > 0.25) c.frame.resume = c.who; }
      this.current = null;
    }
    const f = this.top; if (f) f.readyAt = this.t;
    this.play(id, opts);
  }

  clear() {
    if (this.current) { this.stage.cut(this.current.who); this.#endLog(true); this.current = null; }
    this.stack.length = 0;
  }
  // Move on without the remaining words. What they would have changed still changes.
  skipRest() {
    for (const f of this.stack.slice().reverse()) {
      for (; f.i < f.cues.length; f.i++) {
        const c = f.cues[f.i]; if (c.type !== 'do' || !this.state.test(c.cond)) continue;
        if (c.verb === 'air' && (c.args[0] === 'on') !== this.state.onAir) { this.state.onAir = c.args[0] === 'on'; this.stage.action('air', null, c.args); }
        else if (c.verb === 'goto' && c.who) { c.args[0] === 'out' ? this.state.absent.add(c.who) : this.state.absent.delete(c.who); this.stage.action('goto', c.who, c.args); }
        else if (!c.who && !this.#worn(f.id, c)) this.state.apply(c.verb, c.args);
      }
    }
  }

  // Small talk moves people less each time: a reaction only counts so often.
  #worn(id, cue) {
    if (!/^(r_|obj_|deflect)/.test(id) || !['insight', 'bond', 'side', 'tension'].includes(cue.verb)) return false;
    const k = `${id}:${cue.verb}`, n = (this.counts ||= {})[k] = ((this.counts || {})[k] || 0) + 1;
    return n > { insight: 1, bond: 3, side: 3, tension: 3 }[cue.verb];
  }

  #endLog(cut) { const c = this.current; if (c && cut && c.entry && !c.entry.cut) { c.entry.cut = true; } }

  update(dt) {
    this.t += dt;
    if (this.current && this.t >= this.current.end) this.current = null;
    let guard = 0;
    while (this.stack.length && guard++ < 60) {
      const f = this.top;
      if (f.i >= f.cues.length) {
        if (this.current) return;             // let the last line finish
        if (this.t < f.readyAt) return;
        this.stack.pop();
        const under = this.top;
        if (under) {
          under.readyAt = this.t + 0.45;
          const who = under.resume; under.resume = null;
          if (who && this.hooks.resume?.(who)) this.play(`resume_${who}`, { delay: 0.3 });
        }
        f.onDone?.();
        continue;
      }
      const cue = f.cues[f.i];
      if (!this.state.test(cue.cond)) { f.i++; continue; }
      if (cue.type === 'do') {
        const early = cue.overlap && this.current && this.t >= this.current.start + this.current.dur * 0.35;
        if (!early && (this.current || this.t < f.readyAt)) return;
        f.i++;
        if (cue.verb === 'wait') { f.readyAt = this.t + +cue.args[0]; continue; }
        if (cue.verb === 'gist') { f.gist = true; continue; }
        if (cue.verb === 'goto' && cue.who) { cue.args[0] === 'out' ? this.state.absent.add(cue.who) : this.state.absent.delete(cue.who); }
        if (cue.verb === 'air') this.state.onAir = cue.args[0] === 'on';
        if (!cue.who && this.#worn(f.id, cue)) continue;
        if (!cue.who && this.state.apply(cue.verb, cue.args)) { this.hooks.state?.(cue); continue; }
        if (cue.who && this.state.absent.has(cue.who) && cue.args[0] !== 'out') continue;
        this.stage.action(cue.verb, cue.who, cue.args);
        continue;
      }
      // a spoken line
      if (this.state.absent.has(cue.who)) { f.i++; continue; }
      if (this.current) {
        const left = this.current.end - this.t;
        if (cue.cut === 0) return;
        if (left > (cue.cut === 2 ? this.current.dur * 0.28 : 0.35)) return;
        if (cue.cut === 2) { this.stage.cut(this.current.who); this.#endLog(true); }
        this.current = null;
      } else if (this.t < f.readyAt) return;
      if (this.hold > 0 && cue.cut === 0 && !f.solid) { this.hold -= dt; return; } // the player is typing: leave them a gap
      this.#speak(cue, f);
      f.i++;
    }
  }

  #speak(cue, f) {
    const st = this.state;
    let text, clip;
    if (cue.fallback !== null) {
      const n = this.stage.nameClip?.(cue.who, st.playerName);
      if (st.playerName && n) { text = cue.alts[0].replace('{name}', st.playerName); clip = n; }
      else if (cue.fallback) { text = cue.fallback; clip = lineId(cue.who, cue.mood, text); }
      else return;
    } else { text = st.pick(cue.alts, `${f.id}:${f.i}`); clip = lineId(cue.who, cue.mood, text); }
    const dur = this.stage.say(cue.who, text, cue.mood, clip);
    const entry = { t: st.t, clock: st.clock, who: cue.who, text, air: st.onAir, whisper: cue.mood === 'whisper' };
    st.log.push(entry);
    this.current = { who: cue.who, start: this.t, dur, end: this.t + dur, frame: f, index: f.i, entry, again: f.redo === f.i }; // a line gets one second chance
    f.readyAt = this.t + dur + 0.28 + Math.min(0.35, (100 - st.tension) / 300);
    this.hooks.line?.(entry, cue);
  }
}
