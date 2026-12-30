// Shapes the evening. Knows how far along it is, what is still unsaid, what the guest has seen, and what could happen next.
import { parse } from './scenes.js';
import { PHASES, NAMES } from './story.js';
import { IMPACT } from './nlu.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const STEP = [0, 3.2, 10.5, 19.5, 29, 38.5, 49], CURVE = [.10, .20, .38, .55, .80, .66, .32];
export class Director {
  constructor(emo, mem) { this.emo = emo; this.mem = mem; this.scenes = parse(); this.used = new Map(); this.phase = 0; this.progress = 0; this.tension = .12; this.f = { job: 0, lisbon: 0, room: 0, insulted: 0 }; this.turns = 0; this.start = 0; this.t = 0; this.sinceBeat = 0; this.side = 0; this.meant = []; this.last = null; const j = k => (Math.random() - .5) * k; this.nerve = { boil: j(.16), open: j(.24), cold: j(.12), hot: j(.2) }; this.f.nerve = Math.random() < .62 ? 1 : 0; this.far = Math.random() < .74; this.care = this.push = 0; this.daring = [Math.random(), Math.random()]; }   // no two evenings start from quite the same place
  get info() { return PHASES[this.phase]; }
  get secretsOut() { return (this.f.job > 1) + (this.f.lisbon > 1) + (this.f.room > 1); }
  /** Real minutes, turns and revelations all push the evening on. */
  advance(x) { this.progress += x; let p = 0; for (let i = 0; i < STEP.length; i++) if (this.progress >= STEP[i]) p = i; if (this.secretsOut >= 1) p = Math.max(p, 4); if (this.f.job > 1 && this.f.lisbon > 1) p = Math.max(p, 5); if (p === 6 && this.secretsOut === 1 && this.progress < STEP[6] + 5) p = 5; if (p > this.phase) { this.phase = Math.min(this.phase + (p - this.phase > 1 && !this.secretsOut ? 1 : p - this.phase), 6); this.onPhase?.(this.phase); } }
  /** They have run dry at this stage: let the evening turn the corner instead of waiting for the clock. */
  turnCorner() { const next = STEP[Math.min(6, this.phase + 1)]; this.advance(Math.max(1.5, (next - this.progress) * .6)); }
  update(dt) { this.t += dt; this.sinceBeat += dt; if (this.live) this.advance(dt * .0135); const heat = (this.emo.adrian.heat + this.emo.lauren.heat) / 2, want = clamp(CURVE[this.phase] * .55 + heat * .62); this.tension += (want - this.tension) * (1 - Math.exp(-dt / 6)); this.mood(); }
  /** What they have it in them to do right now. The scenes that change everything are gated on these. */
  mood() {
    const a = this.emo.adrian.v, l = this.emo.lauren.v, n = this.nerve, f = this.f, kind = (this.emo.adrian.guest + this.emo.lauren.guest) / 2;
    f.soft = this.care > 3 && a.vulnerability > .46 + n.open * .3 ? 1 : 0;                                                   // he could say it himself
    f.boil = l.resentment > .76 + n.boil || l.anger > .40 + n.boil || a.anger > .56 + n.boil ? 1 : 0;                   // somebody is going to say it badly
    f.open = l.vulnerability > .62 + n.open && a.vulnerability > .52 + n.open && kind > .58 && this.care > 6 && this.far || f.room_soft ? 1 : 0;      // both could bear the room
    f.dare = this.daring[0] < .5 || this.push > 4 || this.care > 5 ? 1 : 0; f.brave = (l.vulnerability > .58 + n.open || f.boil) && (this.daring[1] < .6 || this.push > 9 || this.care > 8) ? 1 : 0;   // some nights nobody dares, unless the guest makes room or trouble
    f.cold = this.side < 4 && (l.affection < .5 || l.resentment > .86 + n.cold || l.anger > .52 + n.cold) ? 1 : 0; f.hot = this.side > -4 && (a.anger > .62 + n.hot || a.embarrassment > .72 && a.vulnerability < .4) ? 1 : 0;      // whoever has been backed all evening does not storm out
  }
  /** Immediate effect of what the guest did, before anyone has answered. */
  impact(r) {
    if (/comfort|mediate|press|touch|apologise|distress/.test(r.act)) this.care++; if (/provoke|criticise|side|insult/.test(r.act)) this.push++;      // asking, listening, stepping between them: what lets people say things
    const k = IMPACT[r.act]; if (!k) return; const to = r.to || (r.act === 'sideA' ? 'adrian' : r.act === 'sideL' ? 'lauren' : null), mult = r.shout ? 1.4 : 1; if (r.act === 'sideA') { this.emo.adrian.feel(k[0], 'the guest took his side', mult); this.emo.lauren.feel(k[1], 'the guest took Adrian’s side', mult); this.side--; } else if (r.act === 'sideL') { this.emo.lauren.feel(k[0], 'the guest took her side', mult); this.emo.adrian.feel(k[1], 'the guest took Lauren’s side', mult); this.side++; } else if (to) { this.emo[to].feel(k[0], r.act === 'insult' ? 'being insulted by the guest' : r.act === 'criticise' ? 'what the guest said about them' : '', mult); this.emo[to === 'adrian' ? 'lauren' : 'adrian'].feel(k[1], '', mult); } else for (const n of ['adrian', 'lauren']) this.emo[n].feel(k[0], '', .6 * mult); for (const n of ['adrian', 'lauren']) this.emo[n].guest = clamp(this.emo[n].guest + k[2] * (n === to || !to ? 1 : .6)); if (r.act === 'insult') this.f.insulted++; if (r.act === 'violence') this.f.insulted += 3;
  }
  ok(s) { return s.cond.every(c => { const m = c.match(/^(!)?([a-z_]+)(?:([=<>])(.+))?$/); if (!m) return true; const v = this.f[m[2]]; if (!m[3]) return m[1] ? !v : !!v; const w = /^\d+$/.test(m[4]) ? +m[4] : m[4], x = v ?? 0; return m[3] === '=' ? x === w : m[3] === '<' ? x < w : x > w; }); }
  /** With one of them gone, the other neither quotes them nor turns to them. */
  fits(s) { const g = this.f.gone; return !g || s.cond.some(c => c.startsWith('gone')) || s.lines.concat(s.after).every(l => l.who !== g && l.to !== g); }
  /** Best authored scene for a set of things that are true right now. */
  find(tags, { loose = false } = {}) {
    const T = new Set(tags), W = { reveal: 7, use: 6, topic: 3, act: 2, to: 1 }; let best = [], bs = -1e9; for (const s of this.scenes) { if (!s.on.length || this.phase < s.from || this.phase > s.to || this.used.has(s.id) || !s.on.every(x => T.has(x)) || !this.ok(s) || !this.fits(s)) continue; const v = s.on.reduce((a, x) => a + (W[x.split(':')[0]] ?? 4), 0) + s.w + Math.random() * 1.2; if (v > bs + 1.3) { best = [s]; bs = v; } else if (v > bs - 1.3) { best.push(s); bs = Math.max(bs, v); } } if (!best.length && loose) return null; return best[Math.random() * best.length | 0] || null;
  }
  /** The next thing they would do by themselves. */
  beat() { let best = null, bs = -1; for (const s of this.scenes) { if (s.on.length || this.phase < s.from || this.phase > s.to || this.used.has(s.id) || !this.ok(s) || !this.fits(s) || s.id === 'greet') continue; const v = s.w * (.7 + Math.random() * .6) + (s.to === this.phase ? 1.5 : 0); if (v > bs) { bs = v; best = s; } } return best; }
  play(s) { this.used.set(s.id, this.t); this.last = s; const L = [...s.lines].map(l => ({ ...l, scene: s.id })), after = s.after.map(l => ({ ...l, scene: s.id })); (after.length ? after : L).at(-1).effect = () => {}; L.at(-1).effect = () => this.settle(s); if (!s.on.length) this.sinceBeat = 0; return { lines: L, after, end: s.end }; }
  settle(s) { for (const [k, v] of Object.entries(s.set)) this.f[k] = typeof v === 'number' && typeof this.f[k] === 'number' ? Math.max(this.f[k], v) : v; for (const [w, d] of Object.entries(s.feel)) this.emo[w].feel(d, ''); for (const [w, d] of Object.entries(s.guest)) this.emo[w].guest = clamp(this.emo[w].guest + d); for (const l of s.later) this.emo[l.who].store(l.about, l.in); if (s.set.job === 2 || s.set.lisbon === 2 || s.set.room === 2) this.onSecret?.(s); this.advance(s.on.length ? .3 : .85); }
  /** Changes reported by the language model, checked before they are believed. */
  learn(st) {
    if (!st || typeof st !== 'object') return; const lim = (o, m) => Object.fromEntries(Object.entries(o || {}).filter(([, x]) => Number.isFinite(+x)).map(([k, x]) => [k, clamp(+x, -m, m)])); for (const n of ['adrian', 'lauren']) if (st[n]) this.emo[n].feel(lim(st[n], .3), String(st.meant || '').slice(0, 90)); if (st.guest) for (const n of ['adrian', 'lauren']) this.emo[n].guest = clamp(this.emo[n].guest + clamp(+st.guest[n] || 0, -.25, .25)); if (st.meant) this.meant.push(String(st.meant).slice(0, 120)); if (Number.isFinite(+st.tension)) this.tension = clamp(this.tension + clamp(+st.tension, -.15, .15));
    if (st.secret) for (const [k, v] of Object.entries(st.secret)) { if (!['job', 'lisbon', 'room'].includes(k)) continue; const n = v === 'out' ? 2 : 1; if (n > this.f[k]) { this.f[k] = n; if (n === 2) this.onSecret?.({ set: { [k]: 2 } }); } } const l = st.later; if (l && NAMES[l.who]) this.emo[l.who].store(String(l.about || '').slice(0, 100), clamp(+l.in || 3, 1, 8));
  }
  turn(r) { this.turns++; this.mem.turns++; this.advance(.42 + (r?.topic && /job|lisbon|room|marriage|suitcase|love/.test(r.topic) ? .7 : 0) + (r?.act && /provoke|criticise|insult|press/.test(r.act) ? .3 : 0)); const due = []; for (const n of ['adrian', 'lauren']) for (const a of this.emo[n].turn()) due.push(`${NAMES[n]} can no longer leave this alone: ${a}`); return due; }
  /** What the model needs to know about where the evening stands. */
  brief(S) {
    const lv = ['not suspected', 'suspected, not spoken', 'out in the open'], L = []; L.push(`Stage of the evening: ${this.info.name}. ${this.info.note}`); L.push(`Tension in the room: ${Math.round(this.tension * 10)}/10. It is ${S.time}. The guest has spoken ${this.turns} times.`); L.push(`Secrets between them: the job, ${lv[this.f.job]}; Lisbon, ${lv[this.f.lisbon]}; the little room, ${lv[this.f.room]}.${this.f.guest_knows_lisbon ? ' The guest has read the Lisbon letter.' : ''}${this.f.guest_knows_job ? ' The guest has seen the library card in Adrian’s coat.' : ''}`); L.push(`Adrian ${this.emo.adrian.describe()}.`); L.push(`Lauren ${this.emo.lauren.describe()}.`); if (this.f.gone) L.push(`${NAMES[this.f.gone]} has left the apartment and cannot speak. Only write the other one.`);
    if (this.phase < 3 && !this.secretsOut) L.push('Do not let a secret come fully out yet unless the guest forces it.'); if (this.f.thrown) L.push('They have asked the guest to leave and mean it. The front door is open. Whatever the guest says now, one or two cold, short lines at most, and no {"wait":true} part.'); if (this.phase === 6) L.push('Let the evening wind down. When it is natural, let one of them offer to see the guest out.'); if (this.emo.adrian.guest < .22 && this.emo.lauren.guest < .25) L.push('They have both nearly had enough of the guest.'); return L.join('\n');
  }
  ending() {
    const f = this.f, a = this.emo.adrian.v, l = this.emo.lauren.v; if (f.thrown) return 'thrown_out'; if (f.gone === 'adrian') return 'adrian_leaves'; if (f.gone === 'lauren') return 'lauren_leaves'; const n = (f.job > 1) + (f.lisbon > 1); if (!n) return this.phase < 3 ? 'early' : 'hollow'; if (n === 1) return 'half'; if (f.room > 1) return 'yellow'; return (a.affection + l.affection) / 2 > .62 && l.anger < .4 ? 'parting' : 'both_out';
  }
}
