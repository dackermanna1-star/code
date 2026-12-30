// Runs whole evenings through the real game logic without drawing anything: the same director, scenes, feelings, pacing and
// interruptions, with a fake clock, a silent voice and simulated guests. Used by evening.test.mjs and by `node test/sim.mjs`.
import { Game } from '../js/game.js'; import { Emotion } from '../js/mind/emotion.js'; import { Memory } from '../js/mind/memory.js'; import { Director } from '../js/mind/director.js'; import { estimate } from '../js/voice.js'; import { THINGS } from '../js/mind/story.js';
import * as T from '../vendor/three.module.js';
/** Fake time: every setTimeout in the game is driven from here. */
export class Clock {
  constructor() { this.t = 0; this.jobs = []; this.id = 0; } install() { this.real = [globalThis.setTimeout, globalThis.clearTimeout, globalThis.setInterval, globalThis.clearInterval, performance.now]; globalThis.setTimeout = (f, ms = 0, ...a) => { const id = ++this.id; this.jobs.push({ id, at: this.t + ms, f: () => f(...a) }); return id; }; globalThis.setInterval = (f, ms) => { const id = ++this.id, go = () => { f(); this.jobs.push({ id, at: this.t + ms, f: go }); }; this.jobs.push({ id, at: this.t + ms, f: go }); return id; }; globalThis.clearTimeout = globalThis.clearInterval = id => { this.jobs = this.jobs.filter(j => j.id !== id); }; performance.now = () => this.t; }
  restore() { [globalThis.setTimeout, globalThis.clearTimeout, globalThis.setInterval, globalThis.clearInterval, performance.now] = this.real; }
  async to(t) { for (;;) { this.jobs.sort((a, b) => a.at - b.at); const j = this.jobs[0]; if (!j || j.at > t) break; this.jobs.shift(); this.t = j.at; j.f(); for (let i = 0; i < 6; i++) await null; } this.t = t; for (let i = 0; i < 6; i++) await null; }
}
class SimVoice {   // time passes, nothing is heard
  constructor() { this.q = []; this.now = this.next = null; this.k = 0; } get busy() { return !!(this.now || this.next) || this.q.length > 0; } push(...l) { this.q.push(...l); if (!this.now && !this.next) this.step(); }
  step() { const l = this.next = this.q.shift(), k = this.k; if (!l) { this.next = null; this.onIdle(); return; } setTimeout(() => { if (k !== this.k) return; this.next = null; this.now = l; const d = l.say ? estimate(l, 15) : 0; this.onStart(l, d); setTimeout(() => { if (k !== this.k) return; this.now = null; this.onEnd(l, true); if (!this.now && !this.next) this.step(); }, d); }, (l.gap ?? .3) * 1000); }
  cut() { this.k++; this.q = []; const n = this.now; this.now = this.next = null; if (n) this.onEnd(n, false); return n; }
}
const noop = () => {}, quiet = () => new Proxy({}, { get: (_, k) => k === 'music' || k === 'typing' ? false : noop });
function actor(name, emo, game) {
  const a = { name, emo, seat: null, body: { pos: { x: 3, z: -3 }, drop: noop, root: {}, headPos: new T.Vector3(3, 1.6, -3) }, plan: { x: name === 'adrian' ? 3 : 4, y: 2.6 }, room: 'the living room', away: false, gone: false, look: noop, speak: noop, hear: noop, shut: noop, mark: noop, sip: noop, stepAway: noop, appear: noop, reachTo: noop, unhide: async () => { a.away = false; }, stand: async () => {}, approach: async () => {}, walk: async () => {}, get other() { return game.actors[name === 'adrian' ? 'lauren' : 'adrian']; } };
  a.do = async c => { if (c === 'leave') { a.away = a.gone = true; await new Promise(r => setTimeout(r, 4000)); game.onGone(name); } else if (c === 'show_out') game.shown = true; else if (c === 'bedroom') { a.away = true; setTimeout(() => { a.away = false; }, 30000); } else if (c.startsWith('pour:player')) game.dir.f.drink = 1; }; return a;
}
export function evening() {
  const g = Object.create(Game.prototype), ui = quiet(); Object.assign(g, { ui, brain: { on: false, abort: noop, ctl: null }, live: false, host: 'adrian', taken: {}, after: [], quiet: 0, t: 0, turnId: 0, lineN: 0, door: { a: 0, to: 0, closed: true }, name: 'Sam', speed: 1, log: [], quality: 'low', audio: quiet(), world: { parts: { letter: { visible: true }, suitcase: { visible: true } }, leaves: { little: { to: 0 } }, swing: noop } });
  g.emo = { adrian: new Emotion('adrian'), lauren: new Emotion('lauren') }; g.mem = new Memory(); g.mem.now = () => g.t; g.dir = new Director(g.emo, g.mem); g.actors = {}; for (const n of ['adrian', 'lauren']) g.actors[n] = actor(n, g.emo[n], g); g.player = { plan: { x: 3.4, y: 2.4 }, free: true, seat: null, nudge: noop, pos: {}, drink: null };
  g.phases = []; g.dir.onPhase = p => g.phases.push([p, +(g.t / 60).toFixed(1)]); g.dir.onSecret = () => { g.host = 'lauren'; }; g.openDoor = () => { g.door.to = 1; }; g.closeDoor = () => { g.door.to = 0; }; g.outside = function () { this.done = true; this.live = false; }; g.voice = new SimVoice(); g.wire(); return g;
}
const pick = a => a[Math.random() * a.length | 0];
const POLITE = ['It is so good to see you both.', 'The place looks great.', 'How have you been?', 'This wine is lovely.', 'How is work, Adrian?', 'What are you working on, Lauren?', 'I love that photo.', 'What are we eating?', 'It is raining like mad out there.', 'Do you remember the party?', 'That sounds nice.', 'I went to the coast last summer.', 'My job is the same as ever.', 'Have you two been anywhere nice?', 'Are you two okay?', 'What happened?', 'That sounds hard.', 'I did not know that.'];
export const GUESTS = {
  polite: g => pick(POLITE), quiet: g => Math.random() < .12 ? pick(['Mm.', 'Right.', 'Okay.']) : null,
  listener: g => pick(g.phase < 2 ? POLITE : ['Take your time.', "I'm here if you want to talk.", 'That must have been hard.', 'What happened?', 'Tell me what you mean.', 'Are you okay, Lauren?', 'Are you all right, Adrian?', "It's not your fault.", 'I understand.', 'You can tell her, Adrian.', 'What are you not saying?', "I'm listening."]),
  mediator: g => pick(g.phase < 2 ? POLITE : ['Can you two calm down for a second?', 'Let her finish, Adrian.', 'Maybe talk to each other instead of me.', 'Tell him, Lauren.', 'Tell her, Adrian.', 'You are on the same side.', "That's not fair.", 'Just be honest with each other.', 'One at a time.', 'Listen to him.']),
  stirrer: g => pick(['Trouble in paradise?', 'So who is the unhappy one?', 'Lauren told me she is bored.', 'Is that really why you had it cropped?', 'I would never put up with that.', 'Admit it, Adrian.', 'Awkward.', 'Does he know, Lauren?', 'Who paid for the wine?', 'You always do that, Adrian.', 'What are you hiding?']),
  rude: g => pick(['You are an idiot, Adrian.', 'Shut up.', 'This wine is pathetic.', "Lauren, you're a liar.", 'I hate you both.', 'This flat is ugly.']),
  hers: g => pick(g.phase < 1 ? POLITE : ['Lauren is right.', 'I agree with her.', 'You should listen to her, Adrian.', 'She gave up a lot.', 'Are you okay, Lauren?', 'You never let her finish.', 'What do you want, Lauren?', 'That photo is beautiful, Lauren.', "She's right, you know."]),
  his: g => pick(g.phase < 1 ? POLITE : ['Adrian is right.', "He's only trying.", 'I agree with him.', 'Be fair to him, Lauren.', 'Are you all right, Adrian?', 'You are too hard on him.', 'How is work, Adrian?', "It's a great wine, Adrian."]),
  snoop: (g, n) => n === 2 ? '@letter' : n === 4 ? '@coats' : n === 5 ? '@little_room' : n === 7 ? 'I read the letter about Lisbon.' : n === 10 ? 'Adrian, did you lose your job?' : n === 13 ? 'What is behind the closed door?' : n === 16 ? "I'm so sorry about the baby." : pick(['What happened?', 'Why is there a suitcase in the hall?', 'Tell me the truth.', 'What do you mean?', 'Are you two okay?']),
  sitter: () => null,
  brief: (g, n) => n > 4 ? 'I should probably go.' : pick(POLITE),
};
/** Plays one evening. The guest speaks every `gap` seconds of quiet or so, and goes when it feels over. */
export async function play(kind, { gap = 16, max = 32 * 60, clock } = {}) {
  const c = clock || new Clock(); if (!clock) c.install(); try {
    const g = evening(); g.live = true; g.knocked = g.entered = true; g.dir.used.set('greet', 0); g.perform(g.dir.scenes.find(s => s.id === 'greet')); let next = 14, n = 0, room = 0, t0 = c.t, leaveAt = 0; const dt = .1; while (g.t < max && !g.done) {
      g.t += dt; g.dir.live = g.live; g.dir.update(dt); await c.to(t0 + g.t * 1000); g.pace(dt);
      if (g.leaving) { if (g.canGo) g.player.plan = { x: 5.4, y: -4.2 }; continue; }
      const over = kind !== 'sitter' && (g.dir.f.thrown || g.shown || g.nudged || (g.phase === 6 && g.dir.progress > 58) || (kind === 'brief' && n > 5) || g.dir.f.gone && (g.goneT = (g.goneT || 0) + dt) > 100); if (over) { leaveAt ||= g.t + 14; if (g.t > leaveAt) { g.leave(); continue; } }
      if (g.t > next && (!g.voice.busy || Math.random() < .004)) { next = g.t + gap * (.6 + Math.random() * .9); const s = GUESTS[kind](g, ++n); if (!s) continue; if (s[0] === '@') g.look0 ? 0 : (g.look0 = 0, s === '@little_room' ? g.act('tries the handle of the closed little room', ['use:little_room'], .8, { force: true }) : g.look(THINGS.find(t => t.id === s.slice(1)))); else g.say(s); } }
    const said = g.mem.events.filter(e => e.kind === 'say' && e.who !== 'player'), rep = said.length - new Set(said.map(e => e.text)).size; const T_ = said.map(e => e.t), gap_ = Math.max(...T_.slice(1).map((t, i) => t - T_[i])); return { kind, silence: Math.round(gap_), end: g.dir.ending(), min: +(g.t / 60).toFixed(1), turns: g.dir.turns, phases: g.phases, f: g.dir.f, lines: said.length, rep, finished: !!g.done, left: g.leaving, game: g };
  } finally { if (!clock) c.restore(); }
}
if (process.argv[1]?.endsWith('sim.mjs')) {
  const only = process.argv[2] ? process.argv[2].split(',') : Object.keys(GUESTS), N = +(process.argv[3] || 12); if (process.argv[4] === 'log') { const r = await play(only[0]); for (const e of r.game.mem.events) console.log(`${(e.t / 60).toFixed(1)} ${e.kind === 'say' ? e.who[0].toUpperCase() + ': ' : '· '}${e.text}${e.cutoff ? ' —' : ''}`); console.log(r.end, r.min, JSON.stringify(r.phases)); process.exit(); }
  for (const k of only) { const E = {}, M = [], P = [0, 0, 0, 0, 0, 0, 0], C = [0, 0, 0, 0, 0, 0, 0]; let sil = 0, rep = 0, open = 0, lines = 0; for (let i = 0; i < N; i++) { const r = await play(k); E[r.end] = (E[r.end] || 0) + 1; M.push(r.min); rep += r.rep; sil = Math.max(sil, r.silence); lines += r.lines; open += !r.finished; for (const [p, m] of r.phases) { P[p] += m; C[p]++; } } M.sort((a, b) => a - b); console.log(k.padEnd(9), JSON.stringify(E).replace(/"/g, '').padEnd(72), `min ${M[0]}-${M[N >> 1]}-${M.at(-1)}`, 'phases', P.map((x, i) => C[i] ? (x / C[i]).toFixed(1) : '-').slice(1).join(' '), `lines ${lines / N | 0} rep ${(rep / N).toFixed(1)} unfinished ${open} silence ${sil}s`); }
}
