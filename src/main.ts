import { Match, DT } from './sim/match.ts';
import { Brain, STYLES } from './sim/brain.ts';
import { Rng, sat, damp } from './core/math.ts';
import { emptyPad, type Pad, type FightEvent } from './sim/fighter.ts';
import { type Hit } from './sim/injury.ts';
import { Stage } from './render/stage.ts';
import { pack, blend } from './render/frame.ts';
import { Forge } from './render/forge.ts';
import { Sound } from './audio/audio.ts';
import { Input, toPad, type Raw } from './game/input.ts';
import { load, keysOf } from './game/settings.ts';
import { Hud } from './ui/hud.ts';
import { Menu } from './ui/menu.ts';
import { buildTouch } from './ui/touch.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T, S = load(), KEEP = 330;
type State = 'boot' | 'menu' | 'fight' | 'result';
interface Shot { t: number; f: Float32Array }
class Game {
  state: State = 'boot'; stage!: Stage; m!: Match; sound = new Sound(); input = new Input(); forge = new Forge(); hud = new Hud($('hud'), $('say')); menu: Menu; brains: (Brain | null)[] = [null, null];
  private acc = 0; private last = 0; private prev!: Float32Array; private cur!: Float32Array; private mix!: Float32Array; private tape: Shot[] = []; private free: Float32Array[] = []; private marks: { t: number; h?: Hit; e?: FightEvent }[] = []; private slow = { t: 0, s: 1 }; private scale = 1; paused = false; private phase = ''; private replay: { t: number; end: number; ko: number; i: number } | null = null; private replayed = false; private skip: HTMLElement | null = null; private pads: [Pad, Pad] = [emptyPad(), emptyPad()]; private loadId = 0; private shown = false; private touching = false; private face = 0; private cutFade = 0; private queuedFight = false;
  constructor() {
    this.scheme(); this.sound.setVolume(S); this.menu = new Menu($('ui'), S, this.input, { start: () => this.fight(), change: k => this.changed(k), resume: () => this.pause(false), rematch: () => this.fight(), quit: () => this.toMenu(), sound: k => this.sound.ui(k) });
    const wake = () => this.sound.unlock(); addEventListener('pointerdown', wake); addEventListener('keydown', wake); addEventListener('touchend', wake); addEventListener('click', wake); addEventListener('resize', () => this.stage?.resize()); addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP' && this.state === 'fight') { if (this.replay) this.endReplay(); else if (this.state === 'fight') this.pause(!this.paused); else if (this.menu.panelOpen) this.menu.closePanel(); } }); document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'fight' && !this.replay) this.pause(true); });
    this.input.onMenuButton = () => { if (this.state === 'fight') this.pause(!this.paused); }; addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !this.touching) { this.touching = true; if (this.state === 'fight') this.showTouch(true); } }); this.pads2 = buildTouch($('touch'), this.input); this.scheme();
  }
  async boot() {
    const bar = $('bootbar'), msg = $('bootmsg'); let snd = 0; const show = () => { bar.style.transform = `scaleX(${.8 * (this.forge.prog[S.a] + this.forge.prog[S.b]) / 2 + .2 * snd})`; }; this.forge.onProgress = show; await tick(30); const bodies = Promise.all([this.forge.need(S.a), this.forge.need(S.b)]);
    const g = this.sound.prepare(); let t = performance.now(); for (const p of g) { snd = p; if (performance.now() - t > 24) { show(); await tick(0); t = performance.now(); } } await bodies; msg.textContent = 'Lighting the room'; show(); await tick(40);
    try { this.stage = new Stage($<HTMLCanvasElement>('view'), S.quality); } catch { msg.textContent = 'This browser could not start 3D graphics. Turn on hardware acceleration or try another browser.'; return; } this.preview(); this.state = 'menu'; this.last = performance.now(); this.step(this.last); await tick(0); $('boot').remove(); this.menu.main(); for (let i = 0; i < 4; i++) this.forge.start(i);
  }
  private changed(k: string) {
    if (k === 'master' || k === 'voice' || k === 'ambience') this.sound.setVolume(S); if (k === 'blood' && this.stage.fx) this.stage.fx.gore = S.blood; if (k === 'easy') this.scheme(); if (k === 'shake') this.stage.rig.still = !S.shake; if (k === 'readout') this.hud.readout = S.readout || S.mode === 'practice'; if (k === 'quality') { this.stage.setQuality(S.quality); this.stage.load(this.m); this.tune(); }
    if (this.state === 'menu' && (k === 'a' || k === 'b' || k === 'arena')) { const id = ++this.loadId; this.menu.ready(false); Promise.all([this.forge.need(S.a), this.forge.need(S.b), tick(30)]).then(() => { if (id !== this.loadId || this.state !== 'menu') return; this.preview(); this.menu.ready(true); }); }
  }
  private tune() { this.stage.fx!.gore = S.blood; this.stage.rig.still = !S.shake; }
  private setup(m: Match) { this.m = m; this.stage.load(m); this.tune(); this.prev = pack(m); this.cur = pack(m); this.mix = this.stage.frameBuf(); this.tape = []; this.free = []; this.marks = []; this.acc = 0; this.slow = { t: 0, s: 1 }; this.scale = 1; this.phase = ''; this.replay = null; this.replayed = false; this.sound.enter(m.arena.id, m.arena.floor, m.arena.reverb); }
  private preview() { this.brains = [null, null]; const m = new Match({ a: S.a, b: S.b, arena: S.arena, practice: true, seed: 3 }); for (let i = 0; i < 90; i++) m.step([emptyPad(), emptyPad()]); m.events.length = 0; this.setup(m); this.stage.rig.cut('menu'); }
  toMenu() { this.endReplay(true); this.state = 'menu'; this.paused = false; this.input.enabled = false; this.showTouch(false); $('hud').hidden = true; $('pausebtn')?.remove(); this.preview(); this.menu.main(); }
  fight() {
    this.endReplay(true); this.menu.hide(); this.paused = false; this.showPause(); const seed = Math.random() * 1e9 | 0, practice = S.mode === 'practice', m = new Match({ a: S.a, b: S.b, arena: S.arena, seed, rounds: S.rounds, practice }); this.setup(m);
    const L = S.level, ai = (i: number, l: number) => new Brain(m.f[i], l, STYLES[i ? S.b : S.a], new Rng(seed + i * 77 + 5), S.mode !== 'watch'); this.brains = [S.mode === 'watch' ? ai(0, L) : null, S.mode === 'solo' || S.mode === 'watch' ? ai(1, L) : practice && S.partner === 'fight' ? ai(1, L) : null];
    this.input.solo = S.mode !== 'duel'; this.input.clear(); this.input.enabled = S.mode !== 'watch'; this.state = 'fight'; this.scheme(); this.hud.reset(m); if (S.easy && S.mode !== 'watch' && !this.touching) this.hud.hint(keysOf(S)[0]); this.hud.readout = S.readout || practice; $('hud').hidden = false; this.showTouch(this.touching && S.mode !== 'watch'); this.stage.rig.cut(practice ? 'fight' : 'intro'); if (!practice) this.hud.big(m.f[0].build.name.split(' ')[1] + ' vs ' + m.f[1].build.name.split(' ')[1], '', 1.5);
  }
  private showPause() { if ($('pausebtn')) return; const b = document.createElement('button'); b.id = 'pausebtn'; b.type = 'button'; b.textContent = 'Pause'; b.onclick = () => { b.blur(); if (this.state === 'fight') this.pause(true); }; document.body.append(b); }
  private pads2: ((easy: boolean) => void) | null = null;
  /** Simple or full controls: keys, gamepad, touch buttons and the helping hand all switch together. */
  private scheme() { this.input.easy = S.easy; this.input.keys = keysOf(S); this.pads2?.(S.easy); if (this.m) for (const i of [0, 1]) this.m.f[i].assist = S.easy && this.state === 'fight' && !this.brains[i] && (i === 0 ? S.mode !== 'watch' : S.mode === 'duel'); }
  private showTouch(v: boolean) { $('touch').hidden = !v; document.body.classList.toggle('touching', v); }
  pause(v: boolean) { if (this.state !== 'fight' || v === this.paused) return; this.paused = v; this.input.clear(); this.input.enabled = !v && S.mode !== 'watch'; $('pausebtn')?.toggleAttribute('hidden', v); if (v) this.menu.pause(); else { this.menu.closePanel(); this.last = performance.now(); } }

  // ------------------------------------------------------------------ one simulation tick
  private sim(raw: [Raw, Raw]) {
    const m = this.m; for (const i of [0, 1] as const) { const b = this.brains[i]; let p: Pad; if (b) p = b.think(DT); else if (this.state === 'menu') p = emptyPad(); else if (i === 1 && S.mode !== 'duel') { p = emptyPad(); if (S.partner === 'guard') p.block = true; } else p = toPad(raw[i], m.f[i], this.stage.rig.right); raw[i].press = []; this.pads[i] = p; }
    m.step(this.pads); for (const h of m.hits) { this.stage.hit(h); this.sound.hit(h, m); this.hud.hit(h); this.marks.push({ t: m.time, h: { ...h } }); if (S.slowmo && this.state === 'fight') { if (h.ko) this.slow = { t: 1.15, s: .16 }; else if (!h.blocked && h.J > 27 && /chin|jaw|temple|liver|eye|nose|mouth|cheek/.test(h.region)) this.slow = { t: Math.max(this.slow.t, .13), s: .32 }; else if (!h.blocked && h.J > 9 && this.slow.t <= .02) this.slow = { t: Math.min(.1, .028 + .0017 * h.J), s: .06 }; } }
    for (const e of m.events) { this.stage.event(e); this.sound.event(e, m); if (this.state === 'fight') this.hud.event(e); if (e.type === 'slam' && e.k > .3 || e.type === 'break') this.marks.push({ t: m.time, e: { ...e } }); if (e.type === 'evade' && S.slowmo && this.state === 'fight' && !this.brains[e.who]) this.slow = { t: .2, s: .38 }; if (e.type === 'ko' && S.slowmo) this.slow = { t: 1.15, s: .16 }; } m.events.length = 0;
    if (this.world++ & 1) { const f = pack(m, this.free.pop()); this.tape.push({ t: m.time, f }); if (this.tape.length > KEEP) this.free.push(this.tape.shift()!.f); }
  }
  private world = 0;
  private phases() {
    const m = this.m, rig = this.stage.rig, now = m.phase + m.round; if (this.state !== 'fight' || m.opts.practice) return;
    if (now !== this.phase) { const was = this.phase; this.phase = now; if (m.phase === 'intro') { this.stage.rig.cut('intro'); if (was) this.cutFade = 1; } if (m.phase === 'fight') { rig.cut('fight'); this.hud.big(m.round === m.opts.rounds && m.round > 1 ? 'Last round' : 'Round ' + m.round, '', 1); } if (m.phase === 'break') { this.hud.big('Break', '', .9); this.face = 0; rig.cut('face', 0); this.cutFade = 1; } if (m.phase === 'over') this.hud.big(m.how === 'Decision' ? 'Time' : m.how, '', 2); }
    if (m.phase === 'break' && m.phaseT > 2 && !this.face) { this.face = 1; rig.cut('face', 1); this.cutFade = 1; }
    if (m.phase === 'over') { const ko = [...this.marks].reverse().find(q => q.h?.ko); if (!this.replayed && m.phaseT > 1.7) { this.replayed = true; if (S.replay && ko && this.tape.length && this.tape[0].t < ko.t - .5) { this.startReplay(ko.t, ko.h!); return; } } if (m.phaseT > 2.4 && this.replayed) this.finish(); }
  }
  private startReplay(t: number, h: Hit) { const r = this.stage.rig; this.replay = { t: t - .75, end: Math.min(t + 1.35, this.tape[this.tape.length - 1].t), ko: t, i: 0 }; r.replayAz = r.az + (Math.random() < .5 ? -.75 : .55); r.cut('replay', h.to); this.cutFade = 1; this.hud.big('', '', .1); $('hud').hidden = true; $('pausebtn')?.remove(); const b = document.createElement('button'); b.type = 'button'; b.className = 'skip'; b.textContent = 'Skip replay'; b.onclick = () => this.endReplay(); $('ui').append(b); this.skip = b; this.input.enabled = true; this.input.anyKey = () => { if (this.replay && this.replay.t > this.replay.ko - .7) this.endReplay(); }; }
  private endReplay(quiet = false) { this.skip?.remove(); this.skip = null; this.input.anyKey = null; if (!this.replay) return; this.replay = null; this.sound.timeScale(1); if (!quiet) { this.cutFade = 1; this.finish(); } }
  private finish() { if (this.state !== 'fight') return; this.state = 'result'; this.input.enabled = false; this.showTouch(false); $('hud').hidden = true; $('pausebtn')?.remove(); const w = this.m.winner; this.stage.rig.cut('over', this.m.f[w].mode === 'stand' ? w : 1 - w); this.menu.result(this.m); }

  // ------------------------------------------------------------------ one drawn frame
  private step(now: number) {
    const real = Math.max(0, Math.min(.1, (now - this.last) / 1000)); this.stage.pace(now - this.last); this.last = now; const raw = this.input.poll(), m = this.m, st = this.stage; if (this.paused) return; const dt = real;
    if (this.slow.t > 0) { this.slow.t -= real; this.scale = damp(this.scale, this.slow.s, this.slow.s < .1 ? 120 : 40, real); } else this.scale = damp(this.scale, 1, 14, real); let frame: Float32Array, sdt: number, live = true;
    if (this.replay) {
      const R = this.replay, sp = R.t > R.ko - .12 && R.t < R.ko + .22 ? .12 : .34; sdt = real * sp; const was = R.t; R.t += sdt; this.sound.timeScale(sp); while (R.i < this.tape.length - 2 && this.tape[R.i + 1].t < R.t) R.i++; const a = this.tape[R.i], b = this.tape[Math.min(R.i + 1, this.tape.length - 1)]; frame = blend(a.f, b.f, sat((R.t - a.t) / Math.max(1e-4, b.t - a.t)), this.mix, m.arena.props.length); live = false;
      for (const q of this.marks) if (q.t > was && q.t <= R.t) { if (q.h) { this.stage.hit(q.h); this.sound.hit(q.h, m); } if (q.e) { this.stage.event(q.e); this.sound.event(q.e, m); } } if (R.t >= R.end) { this.endReplay(); }
    } else {
      sdt = dt * this.scale; this.acc = Math.min(this.acc + sdt, DT * 9); this.sound.timeScale(this.scale); let n = 0; while (this.acc >= DT) { const t = this.prev; this.prev = this.cur; this.cur = t; const ph = m.phase; this.sim(raw); pack(m, this.cur); if (ph === 'break' && m.phase === 'intro') this.prev.set(this.cur); this.acc -= DT; n++; } if (!n) for (const i of [0, 1] as const) for (const p of raw[i].press) this.input.push(i, p); frame = blend(this.prev, this.cur, this.acc / DT, this.mix, m.arena.props.length); this.phases();
    }
    const me = this.state === 'fight' && !this.replay && S.mode === 'solo' ? m.f[0] : null; st.daze = damp(st.daze, me ? sat(me.stun * .9 + (me.mode === 'out' ? .6 : 0)) : 0, 6, real); this.cutFade = Math.max(0, this.cutFade - real * 4.5); st.fade = this.cutFade; st.draw(frame, real, sdt, m.time, this.state === 'menu' && innerWidth > 720 ? .42 : 0, live);
    const c = st.rig.cam.position; this.sound.listener(st.rig.right, [c.x, c.y, c.z]); this.sound.update(m, sdt, me ? 0 : -1); if (this.state === 'fight') this.hud.update(m, real);
  }
  run() { const f = (t: number) => { requestAnimationFrame(f); if (this.state === 'boot') return; this.step(t); }; requestAnimationFrame(f); }
}
const tick = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const game = new Game(); game.run(); void game.boot(); (window as unknown as { rawbone: Game }).rawbone = game;
