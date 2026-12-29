// The drama manager. Chooses scenes to keep the tension on an arc, reads what
// the player says in context, and decides who reacts and how.
import { DramaState } from './state.js';
import { Performer } from './performer.js';

const HOT = ['letters', 'sale', 'tape', 'mother', 'rowan', 'city', 'past', 'listeners', 'money', 'piano', 'heater', 'photo', 'records', 'light', 'snow', 'kettle', 'phone', 'chair', 'sleep', 'show'];
// Where the tension should be, as a share of the way through act one.
const ARC = x => 16 + 46 * Math.pow(Math.min(1, x), 1.35);
export const ENDINGS = {
  breakfast: ['Breakfast', 'They turned it off themselves, together, and went home.'],
  linetwo: ['Line two', 'Nell told the truth to an empty room. It was not empty.'],
  nellgoes: ['The weather in person', 'Nell went out to see it. Dez kept the channel open.'],
  dezgoes: ['Without his gloves', 'Dez could not stay for it. Nell talked until the rain came on.'],
  deadair: ['Dead air', 'Nobody signed off. You were the last one in the room.'],
  static: ['Rain sounds', 'Everybody was very nice about it, right up until one o\'clock.'],
  thrownout: ['Mind the stairs', 'They asked you to go, and for once they agreed on something.'],
  again: ['Again', 'You left the way you left before.'],
};

export class Director {
  constructor({ blocks, nlu, stage, rng = Math.random, playerName = '', seen = {}, onEnd, onNote }) {
    this.state = new DramaState(rng); this.state.playerName = playerName;
    this.nlu = nlu; this.stage = stage; this.rng = rng; this.seen = seen; this.onEnd = onEnd; this.onNote = onNote || (() => {});
    const s0 = this.state;
    this.perf = new Performer(blocks, this.state, stage, {
      line: e => { this.lastSpeaker = e.who; },
      resume: who => this.act < 3 && !s0.absent.has(who) && this.rng() < 0.45,
    });
    this.played = []; this.queue = []; this.sinceAir = 0; this.quietFor = 0; this.silences = 0;
    this.typing = false; this.lastBeatEnd = 0; this.ended = false; this.act = 0;
    this.pending = null; this.hotCount = 0; this.facing = null;
    this.gen = this.main(); this.step();
  }

  // ---- running ----
  update(dt) {
    if (this.ended) return;
    const s = this.state;
    s.t += dt; if (!s.onAir) this.sinceAir += dt; else this.sinceAir = 0;
    const target = this.clockTarget ?? s.clock;
    if (s.clock < target) s.clock = Math.min(target, s.clock + dt / 60 * Math.max(1, (target - s.clock) * 0.9));
    this.perf.update(dt);
    if (this.ended) return;
    if (this.perf.busy) { this.quietFor = 0; return; }
    this.quietFor += dt;
    if (this.cmd?.type === 'play') return this.step();
    if (this.cmd?.type === 'wait') { this.cmd.left -= dt; if (this.cmd.left <= 0) this.step(); return; }
    if (this.cmd?.type === 'ask') {
      if (this.buffered) { const b = this.buffered; this.buffered = null; this.answer(b); return; }
      if (this.typing && this.cmd.grace > 0) { this.cmd.grace -= dt; return; }
      this.cmd.left -= dt;
      if (this.cmd.left <= 0) { this.silences++; this.step('silent'); }
    }
  }
  setTyping(on) {
    if (on && !this.typing) this.perf.hold = 1.8;
    if (!on) this.perf.hold = 0;
    this.typing = on;
  }
  step(value) {
    this.cmd = null;
    const { value: cmd, done } = this.gen.next(value);
    if (done) return;
    this.cmd = cmd;
    if (cmd.type === 'play') { for (const id of cmd.ids.slice().reverse()) this.perf.play(id, { solid: cmd.solid }); }
  }
  // Commands scenes can yield.
  play(...ids) { for (const id of ids) if (id && !this.perf.has(id)) this.missing.add(id); return { type: 'play', ids: ids.filter(id => id && this.perf.has(id)) }; }
  solid(...ids) { return { ...this.play(...ids), solid: true }; }
  wait(left) { return { type: 'wait', left }; }
  ask(on, { wait = 9.5, back = null, tries = 2 } = {}) { return { type: 'ask', on, left: wait, wait, back, tries, grace: 14 }; }

  // Abandon the present scene for another. Used when a secret comes out early.
  jump(gen) { this.perf.clear(); if (this.state.onAir) { this.state.onAir = false; this.stage.action('air', null, ['off']); } this.buffered = null; this.gen = gen; this.step(); }

  // ---- hearing the player ----
  hear(text) {
    if (this.ended) return null;
    const s = this.state;
    const r = this.nlu.parse(text, { addressee: this.#addressee() });
    this.lastHeard = s.t;
    const prior = s.memory.filter(m => m.norm === r.norm).length;
    s.log.push({ t: s.t, clock: s.clock, who: 'you', text: r.raw, air: s.onAir });
    s.memory.push({ t: s.t, norm: r.norm, raw: r.raw, acts: r.acts.map(a => a.act), topics: r.topics, onAir: s.onAir });
    if (s.onAir) s.airtime.push(r.raw);
    r.repeat = prior; this.typing = false; this.perf.hold = 0; this.quietFor = 0;
    this.stage.action('look', 'nell', ['P', 'glance']); this.stage.action('look', 'dez', ['P', 'glance']);
    this.last = r;
    this.#strike(r); if (this.ended || this.leaving) return r;

    if (this.cmd?.type === 'ask' && !this.perf.busy) { this.answer(r); return r; }
    // Someone is mid-scene. Is this an answer to the question being asked, worth breaking in for, or a murmur?
    const f = this.perf.stack[0], solid = this.perf.top?.solid;
    const upcoming = this.cmd?.type === 'play' ? null : this.cmd;
    if (f?.gist && this.#answerish(r)) { this.buffered = r; if (upcoming) return r; this.perf.skipRest(); return r; }
    if (solid) { if (!this.act) s.flags.add('spokeearly'); this.stage.ack?.(r); this.#quietEffects(r); return r; }
    const re = this.react(r);
    // A line already cut off once gets to finish. They heard you; they nod, and carry on.
    if (re && re.strong && (re.jump || !this.perf.current?.again)) { this.#lay(re); return r; }
    this.stage.ack?.(r); this.#quietEffects(r);
    const talking = this.perf.current?.who;
    if (++this.murmurs % 5 === 0 && this.act === 1 && this.heckles < 3 && !this.perf.top?.gist && this.perf.has(`heckle_${talking}`)) { this.heckles++; this.perf.interrupt(`heckle_${talking}`); }
    return r;
  }
  murmurs = 0; heckles = 0; lastHeard = 0; hushes = 0; missing = new Set(); lays = [];

  #addressee() {
    const f = this.facing; if (f && !this.state.absent.has(f)) return f;
    const l = this.lastSpeaker; if ((l === 'nell' || l === 'dez') && !this.state.absent.has(l)) return l;
    return this.state.absent.has('nell') ? 'dez' : 'nell';
  }
  #answerish(r) { return r.acts.some(a => ['yes', 'no', 'unsure', 'pick', 'side', 'reason', 'fear', 'mediate', 'sorry', 'refuse', 'comfort', 'praise', 'howru', 'miss', 'end', 'keep', 'why'].includes(a.act)); }
  #quietEffects(r) {
    const s = this.state;
    for (const a of r.acts.slice(0, 1)) {
      if (a.act === 'comfort') s.apply('tension', [-1]);
      if (a.act === 'insult') { s.apply('tension', [3]); s.apply('bond', [a.target || 'both', -1]); }
      if (a.act === 'side') s.apply('side', [a.target, 1]);
    }
  }
  #strike(r) {
    const s = this.state, has = a => r.acts.find(x => x.act === a);
    if (has('threat') || has('lewd')) s.strikes += 2.2;
    else if (has('insult')) s.strikes += r.acts[0].act === 'insult' ? 1.1 : 0.5;
    else s.strikes = Math.max(0, s.strikes - (has('sorry') ? 1.5 : 0.25));
    if (s.strikes >= 4.2 && s.absent.size === 0 && !s.onAir && this.act < 4) this.finish('thrownout', s.bond.nell < s.bond.dez ? 'end_out_nell' : 'end_out_dez');
    else if (has('bye') && has('bye').conf > 0.8 && this.act < 4 && !this.#sayingItForThem(r)) this.tryLeave();
  }
  // "Say goodbye to them" is advice about the show, not somebody putting a coat on.
  #sayingItForThem(r) { return this.cmd?.on?.end || /\b(say|tell|wish|bid|let)\b.*\b(goodbye|bye|good night|goodnight|farewell)\b/.test(r.norm); }
  tryLeave() {
    const s = this.state;
    if (this.ended || this.leaving) return;
    if (!s.flags.has('warned')) { s.flags.add('warned'); s.warnedAt = s.t; if (this.perf.busy && this.perf.top.solid) return; this.#lay({ id: this.perf.playable('leave_warn') ? 'leave_warn' : 'r_bye' }); }
    else if (s.t - s.warnedAt > 1.5) this.finish('again', s.t < 150 ? 'end_again_early' : 'end_again');
  }

  #lay(re) {
    this.hotCount++;
    if (re.fx) for (const [v, ...a] of re.fx) this.state.apply(v, a.map(String));
    if (re.jump) return this.jump(re.jump);
    if (!re.id) return;
    // However fast somebody types, the scene has to be able to move.
    this.lays = this.lays.filter(t => t > this.state.t - 20); if (this.lays.length >= 7) return; this.lays.push(this.state.t); (this.uses[re.id] ||= []).push(this.state.t);
    this.perf.interrupt(re.id, { delay: 0.25 });
  }

  // An answer to a question a scene asked.
  answer(r) {
    const c = this.cmd, s = this.state;
    const hit = this.#match(c.on, r);
    // The same words twice to one question get a reaction. Saying "yes" to two questions is just two answers.
    const again = (c.heard ||= []).includes(r.norm); c.heard.push(r.norm);
    if (hit && !again) { this.lastAnswer = r; return this.step(hit); }
    const re = this.react(r);
    if (re && (re.strong || !('other' in c.on))) {
      c.tries--; c.left = c.tries > 0 ? Math.max(6, c.wait * 0.75) : 4;
      this.#lay(re);
      if (c === this.cmd && c.tries >= 0 && c.back && !re.jump && this.perf.stack.length === 1 && this.perf.playable(c.back)) {
        const top = this.perf.stack.pop(); this.perf.play(c.back); this.perf.stack.push(top);
      }
      if (c === this.cmd && c.tries < 0) { c.left = 1; }
      return;
    }
    this.lastAnswer = r; this.step('other');
  }
  #match(on, r) {
    const t = spec => {
      const [act, arg] = spec.split(':');
      if (act === '*') return 0.1;
      if (act === 'topic') return r.topics.includes(arg) ? 0.5 : 0;
      const a = r.acts.find(x => x.act === act && (!arg || x.target === arg || x.topic === arg || x.reason === arg));
      return a ? a.conf : 0;
    };
    let best = null, bs = 0;
    for (const [key, specs] of Object.entries(on)) for (const sp of [].concat(specs || [])) { const v = t(sp); if (v > bs) { bs = v; best = key; } }
    return best;
  }

  // Reaction anywhere, any time. Later rules only speak if earlier ones pass.
  react(r) {
    const s = this.state, P = id => this.perf.playable(id), T = s.tension;
    const out = (id, strong = true, extra = {}) => (P(id) ? { id, strong: strong && !this.#tired(id), ...extra } : null);
    const late = this.act >= 3, top = r.acts[0], alone = s.absent.size > 0;
    if (r.repeat >= 1 && r.tokens.length > 1 && !late && (s.depth.repeat || 0) < 2 && P('r_repeat')) { s.depth.repeat = (s.depth.repeat || 0) + 1; return { id: 'r_repeat', strong: true }; }
    const rev = r.acts.find(a => a.act === 'reveal');
    if (rev) { const x = this.#revealed(rev, alone); if (x) return x; }
    const order = r.acts.filter(a => a.conf >= 0.4);
    for (const a of order) {
      const who = a.target === 'both' || !a.target ? 'both' : s.absent.has(a.target) ? 'both' : a.target;
      const sfx = w => `_${w === 'both' && alone ? (s.absent.has('nell') ? 'dez' : 'nell') : w}`;
      let x = null;
      switch (a.act) {
        case 'threat': x = out('r_threat'); break;
        case 'lewd': x = out('r_lewd'); break;
        case 'quiet': x = out('r_quiet'); break;
        case 'insult': x = out('r_insult' + sfx(who)); break;
        case 'comfort': x = out('r_comfort' + sfx(who)); break;
        case 'praise': x = out('r_praise' + sfx(who)); break;
        case 'blame': x = out('r_blame' + sfx(who)); break;
        case 'accuse': x = out('r_accuse' + sfx(who)); break;
        case 'flirt': x = out('r_flirt' + sfx(who)); break;
        case 'side': {
          const n = s.sided.length, flips = n > 1 && s.sided[n - 1] !== a.target && s.sided.slice(-3).includes(a.target);
          x = flips && !s.flags.has('flipped') ? out(`r_flip_${a.target}`, true, { fx: [['set', 'flipped']] }) : out(`r_side_${a.target}`); break;
        }
        case 'mediate': x = out(late ? 'r_mediate_late' : 'r_mediate'); break;
        case 'truth': x = late || (s.know.sale >= 3 && s.know.letters >= 3) ? out('r_truth_out') : this.#pressTruth(a) || out('r_truth'); break;
        case 'keep': x = out(s.know.sale >= 3 ? 'r_keep_late' : 'r_keep'); break;
        case 'end': x = out(s.know.sale >= 3 ? 'r_end_late' : 'r_end'); break;
        case 'miss': x = out('r_miss'); break;
        case 'sorry': x = out('r_sorry'); break;
        case 'fear': x = a.conf > 0.7 && !late ? out('r_fear_early') : null; break;
        case 'do': {
          const m = { play: 'r_play', air: 'r_air', drink: 'r_drink', sit: 'r_sit' }[a.topic];
          if (a.topic === 'tape') x = this.#tapeAsked(); else if (m) x = out(m); break;
        }
        case 'who': x = out('r_who'); break;
        case 'swear': x = s.onAir ? out('r_swear_air') : out('r_swear', false); break;
        case 'nonsense': x = out('r_nonsense'); break;
        case 'wrong': if (!r.topics.some(t => ['mother', 'rowan', 'tape', 'sale', 'letters'].includes(t))) x = late ? null : out('r_wrong'); break;
      }
      if (x) return x;
      if (['wrong', 'why', 'howru'].includes(a.act)) break;
    }
    for (const t of HOT) if (r.topics.includes(t)) { const x = this.topic(t); if (x) return x; }
    const soft = { greet: 'r_greet', howru: 'r_howru', thanks: 'r_thanks', bye: 'r_bye', laugh: 'r_laugh', wow: 'r_wow', confused: 'r_confused', why: 'r_why', refuse: 'r_refuse', yes: 'r_yes', no: 'r_no', unsure: 'r_unsure' };
    for (const a of order) if (soft[a.act]) { const x = out(soft[a.act], a.act === 'laugh' && T > 55); if (x) return x; }
    if (r.shout) return out('r_shout', false);
    const d = r.question ? ['deflect_q', 'deflect_q2'] : T > 55 ? ['deflect_tense', 'deflect_n'] : ['deflect', 'deflect_n'];
    const ok = d.filter(P); return ok.length ? { id: ok[Math.floor(this.rng() * ok.length)], strong: false } : null;
  }
  // Kindness lands, but the tenth kindness in five minutes gets a nod. Insults always land.
  #tired(id) {
    if (!/^r_(comfort|praise|miss|sorry|mediate|flirt|play|sit|drink|air)/.test(id) || id === 'r_mediate_late') return false;
    const line = this.perf.blocks[id].find(c => c.type === 'line'), used = (this.uses[id] || []).filter(t => t > this.state.t - 240);
    return used.length >= Math.min(3, line.alts.length) || (used.length > 0 && this.state.t - used.at(-1) < 25);
  }
  uses = {};
  topic(t) {
    const s = this.state;
    if (t === 'letters' && s.know.letters >= 3) return { id: this.perf.playable('topic_letters_3') && !s.depth.letters3 ? ((s.depth.letters3 = 1), 'topic_letters_3') : 'r_letters_out', strong: true };
    if (t === 'sale' && s.know.sale >= 3) return { id: !s.depth.sale3 ? ((s.depth.sale3 = 1), 'topic_sale_3') : 'r_sale_out', strong: true };
    if (t === 'tape' && this.act >= 3) return null;
    const cap = t === 'letters' || t === 'sale' ? 2 : 3, d = s.depth[t] || 0;
    for (let k = d + 1; k <= cap; k++) if (this.perf.playable(`topic_${t}_${k}`)) { s.depth[t] = k; return { id: `topic_${t}_${k}`, strong: true }; }
    return null;
  }
  // The player says the secret out loud.
  #revealed(a, alone) {
    const s = this.state, t = a.topic, both = !alone;
    // Once the row has started, it does not start again: the word is out, and they are getting to it.
    if (this.act >= 2 && s.know[t] < 3 && t !== 'tape') { s.flags.add(`shouted_${t}`); return null; }
    if (t === 'sale') {
      if (s.know.sale >= 3) return this.topic('sale');
      if (s.absent.has('dez')) return null;                       // handled by the scene with Nell
      if (s.absent.has('nell')) return this.topic('sale');
      if (s.know.sale >= 2 || s.hints.sale >= 3 || s.depth.sale >= 2) return { strong: true, jump: this.crisis('told') };
      return this.topic('sale');
    }
    if (t === 'letters') {
      if (s.know.letters >= 3) return this.topic('letters');
      if (s.absent.has('nell')) return this.perf.playable('adez_letters') && s.know.letters < 2 ? { id: 'adez_letters', strong: true } : null;
      if (both && (s.flags.has('accused') || s.know.letters >= 2)) return { strong: true, jump: this.crisis('letters') };
      s.flags.add('accused'); return { id: 'mail_accuse', strong: true };
    }
    if (t === 'tape') return this.act < 4 ? this.#tapeAsked() : null;
    return null;
  }
  #pressTruth() {
    const s = this.state; if (s.absent.size) return null;
    s.depth.truth = (s.depth.truth || 0) + 1;
    if (s.depth.truth >= 2 && this.act === 1 && this.played.length >= 5 && s.hints.sale >= 2) return { strong: true, jump: this.crisis('dez') };
    return null;
  }
  #tapeAsked() {
    const s = this.state;
    if (s.know.tape >= 3 && !s.flags.has('tapeplayed')) return this.act >= 3 ? { strong: true, jump: this.playTape() } : null;
    if (this.act >= 3 && !s.flags.has('tapeplayed') && s.absent.size === 0) {
      if (s.flags.has('tapeasked')) return { strong: true, jump: this.playTape() };     // asked twice: that settles it
      s.flags.add('tapeasked'); return { strong: true, jump: this.reckoning(true) };
    }
    return this.topic('tape');
  }

  // ---- things the player does with their hands ----
  touch(obj) {
    if (this.ended) return;
    const s = this.state, free = !this.perf.top?.solid;
    const say = id => { if (free && this.perf.playable(id)) this.#lay({ id }); };
    this.lastHeard = s.t; s.memory.push({ t: s.t, act: `touch:${obj}` });
    s.log.push({ t: s.t, clock: s.clock, who: 'you', action: obj });
    if (obj === 'phone') {
      if (this.cmd?.on?.pickup) return this.step('pickup');
      return say(s.flags.has('phonedead') ? 'topic_phone_1' : (s.flags.add('phonedead'), 'phone_dead'));
    }
    if (obj === 'turntable') {
      const next = this.stage.nextRecord?.();
      if (this.cmd?.on?.music) { this.touchedRecord = true; return this.step('music'); }
      if (this.cmd?.on?.new) return this.step(next === 'organ' ? 'new' : 'old');
      return say(this.topic('records')?.id || 'r_play');
    }
    if (obj === 'switch') {
      if (s.onAir) return;
      if (this.cmd?.on?.air) return this.step('air');
      const n = s.hot = (s.hot || 0) + 1;
      if (this.act < 1 || !free) return;
      const id = n === 1 ? 'hot_1' : s.tension > 45 || n > 2 ? 'hot_3' : 'hot_2';
      if (this.perf.playable(id) && s.absent.size === 0) this.#lay({ id });
      return;
    }
    if (obj === 'tape') {
      if (this.act >= 3) { const x = free && this.act < 4 && this.#tapeAsked(); if (x) this.#lay(x); return; }
      return say(s.know.tape ? (this.topic('tape')?.id || 'topic_tape_2') : 'tape_table');
    }
    if (obj === 'letters') { s.lettersRead = (s.lettersRead || 0) + 1; if (this.act < 2) say(s.lettersRead > 1 ? 'obj_letters_again' : 'obj_letters'); return; }
    if (obj === 'piano') { if (this.act >= 3) s.apply('insight', ['nell', '1']); return say(s.depth.pianoTouched ? this.topic('piano')?.id : ((s.depth.pianoTouched = 1), 'obj_piano')); }
    if (obj === 'photo') return say(this.topic('photo')?.id || 'photo_look');
    if (obj === 'board') return say(s.depth.board ? this.topic('chair')?.id : ((s.depth.board = 1), 'obj_board'));
    if (obj === 'window') return say(s.depth.window ? this.topic('light')?.id : ((s.depth.window = 1), 'obj_window'));
    if (obj === 'door') { if (!s.depth.door && !s.flags.has('warned') && free && this.perf.playable('obj_coat')) { s.depth.door = 1; return say('obj_coat'); } return this.tryLeave(); }
    if (obj === 'nell' || obj === 'dez') {
      if (s.absent.has(obj)) return;
      if (this.cmd?.type === 'ask' && !this.perf.busy) return this.answer({ acts: [{ act: 'comfort', target: obj, conf: 0.8 }], topics: [], tokens: ['hug'], raw: '', norm: `hug${s.t}` });
      return say(`r_comfort_${obj}`);
    }
    const map = { heater: 'heater', kettle: 'kettle', couch: 'chair' };
    if (map[obj]) say(this.topic(map[obj])?.id);
  }

  // ---- the shape of the night ----
  *main() {
    yield* this.arrival();
    this.act = 1;
    while (true) {
      const next = this.choose();
      if (next === 'static') return yield* this.end('static');
      if (next === 'crisis') return yield* this.crisis(this.state.flags.has('nellknows') ? 'nell' : 'dez');
      this.played.push(next); this.onNote('beat', next);
      yield* this[next]();
      if (this.act === 1 && this.state.t - this.lastHeard > 80 && this.hushes < 4) { this.lastHeard = this.state.t; yield this.play(`silent_${++this.hushes}`); }
      yield this.wait(1.2 + this.rng() * 1.6);
    }
  }
  choose() {
    const s = this.state, n = this.played.filter(b => b !== 'link').length;
    this.clockTarget = Math.min(41, 26 + n * 2.4);
    const known = s.know.sale >= 2 || s.know.letters >= 2;
    const nellknows = s.flags.has('nellknows');
    if ((nellknows && this.played.at(-1) !== 'anell') || (known && n >= 5 && s.tension >= 55) || (n >= 6 && (s.tension >= 48 || s.t > 660)) || n >= 7) {
      const faced = s.insight.nell + s.insight.dez, open = known && !s.flags.has('covered');
      return s.tension < 38 && !nellknows && !open && faced < 6 && s.strikes < 2 ? 'static' : 'crisis';
    }
    if (this.sinceAir > 165 && this.played.at(-1) !== 'link' && this.played.at(-1) !== 'interview') return 'link';
    const want = ARC((n + 1) / 7), diff = want - s.tension;
    const recent = new Set(s.memory.slice(-6).flatMap(m => m.topics || []));
    const beats = {
      heater:    { d: 8, about: ['heater', 'money', 'piano'], ok: true },
      mail:      { d: 6, about: ['letters', 'listeners'], ok: s.know.letters < 2 },
      music:     { d: 3, about: ['records', 'show'], ok: true },
      photo:     { d: 18, about: ['mother', 'photo'], ok: n >= 1 },
      interview: { d: 9, about: ['past'], ok: n >= 1 && this.sinceAir > 70, w: 1.4 },
      phone:     { d: 9, about: ['phone', 'sale'], ok: n >= 2 && s.know.sale < 3, w: 1.3 },
      adez:      { d: 5, about: ['sale', 'city'], ok: n >= 2 && s.bond.dez > -3 && !this.played.includes('anell') && s.know.sale < 2, w: 1 + s.bond.dez * 0.12 },
      anell:     { d: 7, about: ['letters', 'listeners'], ok: n >= 2 && s.bond.nell > -3 && s.know.letters < 3, w: 1 + s.bond.nell * 0.12 },
    };
    // Everyone gets at least one conversation alone with somebody.
    const alone = this.played.includes('adez') || this.played.includes('anell');
    if (!alone && n >= 4) for (const k of ['adez', 'anell']) if (beats[k].ok) beats[k].w += 3;
    let best = null, bs = -1e9;
    for (const [k, b] of Object.entries(beats)) {
      if (!b.ok || this.played.includes(k)) continue;
      let v = 10 * (b.w || 1) - Math.abs(b.d - diff) * 0.35;
      if (b.about.some(t => recent.has(t))) v += 5;
      v -= Math.min(3, (this.seen[k] || 0)) * 1.2;           // prefer scenes this player has met less
      v += this.rng() * 4;
      if (v > bs) { bs = v; best = k; }
    }
    return best || 'crisis';
  }

  *arrival() {
    const s = this.state;
    yield this.solid('open_1');
    const a = s.flags.has('spokeearly') ? (this.last?.acts.some(x => x.act === 'swear') ? 'swore' : 'spoke') : yield this.ask({ swore: ['swear', 'insult', 'threat', 'lewd'], spoke: '*' }, { wait: 6 });
    if (a === 'silent') s.apply('bond', ['nell', '1']);
    yield this.solid(a === 'silent' ? 'open_silent' : a === 'swore' ? 'open_swore' : 'open_spoke', 'open_out');
    yield this.play('greet_1');
    const g = yield this.ask({ bad: ['insult', 'no', 'wrong'], praise: ['praise', 'yes', 'flirt', 'comfort'], missed: ['miss', 'sorry', 'topic:past'], howru: ['howru', 'greet', 'thanks'], other: null }, { wait: 10 });
    yield this.play(`greet_${g}`);
    this.clockTarget = 25;
    yield this.wait(0.8);
    yield this.play('asked_1');
    const w = yield this.ask({ dez: ['side:dez', 'reveal'], nell: ['side:nell'], nobody: ['no', 'refuse'], other: ['yes', 'unsure', 'mediate'] }, { wait: 9 });
    const saidNobody = /\b(nobody|no one|myself|my own|neither|me)\b/.test(this.last?.norm || '') && w !== 'silent';
    const named = w !== 'silent' && (/\bnell\b/.test(this.last?.norm) ? 'nell' : /\bdez\b/.test(this.last?.norm) ? 'dez' : null);
    yield this.play(`asked_${w === 'silent' ? 'other' : saidNobody ? 'nobody' : named || w}`);
  }
  *heater() {
    yield this.play('heater_in');
    const a = yield this.ask({ why: ['why'], piano: ['pick:piano', 'side:nell'], heater: ['pick:heater', 'side:dez'], both: ['mediate', 'unsure', 'refuse'] , other: ['topic:money'] }, { back: 'heater_back' });
    yield this.play({ silent: 'heater_silent', other: 'heater_both' }[a] || `heater_${a}`);
    if (a === 'why') { const b = yield this.ask({ piano: ['pick:piano', 'side:nell'], heater: ['pick:heater', 'side:dez'], other: '*' }, { wait: 6 }); if (b === 'piano' || b === 'heater') yield this.play(`heater_${b}`); }
  }
  *mail() {
    yield this.play('mail_in');
    const a = yield this.ask({ accuse: ['reveal:letters', 'accuse'], sad: ['pick:sad', 'comfort'], funny: ['pick:funny', 'laugh'], who: ['who', 'why', 'wrong'], other: ['yes', 'no', 'unsure', 'refuse'] }, { back: 'mail_back' });
    if (a === 'accuse') { this.state.flags.add('accused'); return yield this.play('mail_accuse'); }
    if (a === 'who') { yield this.play('mail_who'); }
    yield this.play(a === 'silent' ? 'mail_silent' : a === 'other' ? 'mail_other' : null, a === 'sad' ? 'mail_sad' : a === 'funny' ? 'mail_funny' : this.rng() < 0.5 ? 'mail_sad' : 'mail_funny');
  }
  *music() {
    yield this.play('music_in');
    const a = yield this.ask({ new: ['pick:new', 'side:dez', 'topic:city'], old: ['pick:old', 'side:nell', 'topic:mother'], both: ['mediate', 'unsure', 'refuse'], other: ['yes', 'no'] }, { back: 'music_back', wait: 11 });
    yield this.play(a === 'silent' ? 'music_silent' : a === 'other' ? 'music_both' : `music_${a}`);
  }
  *photo() {
    yield this.play('photo_in');
    const a = yield this.ask({ sorry: ['sorry', 'comfort'], yes: ['yes'], no: ['no', 'unsure', 'wow'], other: ['refuse', 'praise', 'miss'] }, { back: 'photo_back' });
    yield this.play(a === 'silent' ? 'photo_yes' : `photo_${a}`);
    yield this.play('photo_2');
    const b = yield this.ask({ kind: ['comfort', 'unsure', 'mediate', 'sorry', 'fear'], stop: ['yes', 'side:dez', 'end', 'blame:nell'], goon: ['no', 'side:nell', 'keep'], other: ['refuse'] }, { wait: 11 });
    yield this.play(b === 'silent' || b === 'other' ? 'photo_silent' : `photo_${b}`);
  }
  *interview() {
    const s = this.state;
    yield this.solid('iv_in');
    const a = yield this.ask({ reveal: ['reveal:sale', 'reveal:letters', 'reveal:tape'], swore: ['swear'], insult: ['insult', 'threat', 'lewd'], mother: ['reason:mother', 'topic:mother'], fighting: ['reason:fighting', 'blame'], love: ['reason:love', 'flirt', 'topic:rowan'], money: ['reason:money', 'topic:money'], self: ['reason:self', 'fear', 'topic:sleep'], sorry: ['sorry'], refuse: ['refuse', 'no'], other: '*' }, { wait: 11, tries: 0 });
    if (['money', 'fighting', 'mother', 'love', 'self', 'sorry'].includes(a)) s.reason = a; else if (a === 'silent' || a === 'refuse') s.reason = 'silent';
    yield this.solid(`iv_${a}`, 'iv_out');
    if (a === 'reveal') {
      const t = this.lastAnswer.acts.find(x => x.act === 'reveal').topic;
      if (t === 'sale') { s.know.sale = Math.max(2, s.know.sale); this.gen = this.crisis('told'); return yield this.wait(0.1); }
      if (t === 'letters') { s.flags.add('accused'); yield this.play('mail_accuse'); }
    }
  }
  *phone() {
    const s = this.state;
    yield this.play('phone_ring');
    const a = yield this.ask({ pickup: ['do:phone'], silent: null }, { wait: 6.5, tries: 1 });
    if (a === 'pickup') {
      yield this.solid('phone_player');
      const b = yield this.ask({ tell: ['reveal:sale', 'truth', 'topic:sale', 'accuse'], cover: ['no', 'refuse', 'unsure', 'topic:snow', 'yes', 'comfort'], other: '*' }, { wait: 9, tries: 1 });
      if (b === 'tell') { this.gen = this.crisis('told'); return yield this.wait(0.1); }
      return yield this.play('phone_cover');
    }
    yield this.play('phone_dez');
    const c = yield this.ask({ yes: ['yes', 'side:dez', 'comfort'], no: ['no', 'side:nell', 'accuse', 'reveal:sale', 'unsure'], other: ['refuse', 'mediate'] }, { wait: 9 });
    yield this.play(c === 'silent' || c === 'other' ? 'phone_silent' : `phone_${c}`);
  }
  *adez() {
    const s = this.state;
    yield this.play('adez_in');
    const a = yield this.ask({ fine: ['yes', 'praise', 'side:nell'], bad: ['no', 'wrong', 'fear', 'topic:sleep', 'topic:letters', 'accuse', 'insult', 'comfort'], other: ['unsure', 'refuse'] }, { wait: 8 });
    yield this.play(a === 'silent' ? 'adez_other' : `adez_${a}`, 'adez_2');
    const b = yield this.ask({ tell: ['yes', 'why', 'wrong', 'comfort', 'confused', 'miss', 'reveal:sale'], refuse: ['no', 'refuse', 'truth'], other: ['unsure'] }, { wait: 9 });
    if (b === 'refuse') yield this.play('adez_refuse');
    else {
      yield this.play('adez_tell', 'adez_ask');
      const c = yield this.ask({ kind: ['comfort', 'praise', 'yes', 'mediate', 'fear', 'miss', 'side:dez', 'sorry'], truth: ['truth', 'reveal', 'keep'], harsh: ['insult', 'blame', 'no', 'accuse', 'quiet'], other: '*' }, { wait: 10 });
      yield this.play(c === 'silent' || c === 'other' ? 'adez_silent' : `adez_${c}`);
    }
    yield this.play('adez_out');
  }
  *anell() {
    const s = this.state;
    yield this.play('anell_in');
    const a = yield this.ask({ sale: ['reveal:sale'], yes: ['yes', 'truth', 'accuse:dez', 'wrong'], no: ['no', 'unsure'], other: ['refuse'] }, { wait: 9 });
    yield this.play(a === 'silent' ? 'anell_other' : `anell_${a}`);
    if (a !== 'sale' && s.know.letters < 3) {
      yield this.play('anell_2');
      const b = yield this.ask({ kind: ['comfort', 'praise', 'yes', 'miss', 'fear', 'sorry', 'mediate', 'laugh', 'side:nell'], truth: ['truth', 'reveal'], harsh: ['insult', 'blame', 'accuse', 'quiet', 'no'], other: ['wow', 'why'] }, { wait: 10 });
      yield this.play(b === 'silent' ? 'anell_silent' : b === 'other' ? 'anell_kind' : `anell_${b}`);
    }
    yield this.play('anell_out');
  }
  *link() {
    const T = this.state.tension;
    yield this.solid(T < 32 ? 'link_low' : T < 54 ? 'link_mid' : 'link_high');
  }

  *crisis(how) {
    const s = this.state;
    this.act = 2; this.clockTarget = 45; this.onNote('beat', 'crisis');
    const knew = s.know.sale >= 2;
    const saleScene = function* (d, lead) {
      if (lead === 'told') { s.flags.add('told'); yield d.play('blow_sale_told', s.flags.has('promised') ? 'promise_break' : null); }
      else yield d.play(lead === 'nell' ? 'blow_sale_nell' : 'blow_sale_dez');
      yield d.play('blow_sale_2');
      if (lead === 'told') return yield d.play('knew_yes_told');
      const a = yield d.ask({ yes: ['yes', 'sorry', 'truth', 'accuse:dez'], no: ['no', 'unsure', 'wow'], other: ['refuse', 'mediate', 'comfort'] }, { wait: 8, tries: 1 });
      if (a === 'no') s.flags.add('denied');
      yield d.play(a === 'yes' ? 'knew_yes' : a === 'no' ? (knew ? 'knew_no_lie' : 'knew_no_true') : 'knew_silent');
    };
    const lettersScene = function* (d, lead) {
      yield d.play(lead === 'told' ? 'blow_letters_told' : 'blow_letters_dez', 'blow_letters_2');
      const a = yield d.ask({ kind: ['comfort', 'no', 'praise', 'miss', 'fear', 'sorry', 'mediate', 'unsure', 'keep', 'side:nell'], harsh: ['insult', 'yes', 'blame', 'quiet', 'side:dez', 'accuse'], other: '*' }, { wait: 10, tries: 1 });
      yield d.play(a === 'harsh' ? 'mad_harsh' : a === 'kind' ? 'mad_kind' : 'mad_silent');
    };
    if (how === 'letters') { yield* lettersScene(this, 'told'); yield this.wait(1.5); if (s.know.sale < 3) yield* saleScene(this, s.flags.has('shouted_sale') ? 'told' : 'dez'); }
    else { yield* saleScene(this, how); yield this.wait(1); yield this.play('time_quarter'); yield this.wait(1); if (s.know.letters < 3) yield* lettersScene(this, s.flags.has('shouted_letters') ? 'told' : 'dez'); }
    yield* this.silence();
    yield* this.reckoning();
  }
  *silence() {
    this.clockTarget = 47; this.onNote('beat', 'silence');
    yield this.play('silence_in');
    const a = yield this.ask({ music: ['do:play'], spoken: '*' }, { wait: 13, tries: 0 });
    if (a === 'music' && !this.touchedRecord) this.stage.action('music', null, [this.stage.nextRecord?.() || 'theme']);
    yield this.play(a === 'silent' ? 'silence_kept' : `silence_${a}`);
  }
  *reckoning(tapeNow = false) {
    const s = this.state;
    this.act = 3; this.clockTarget = 49;
    const kind = ['comfort', 'praise', 'miss', 'mediate', 'sorry', 'end', 'keep', 'topic:mother', 'topic:sleep', 'yes'];
    const harsh = ['insult', 'blame', 'quiet', 'accuse'];
    const once = f => !s.flags.has(f) && (s.flags.add(f), true);
    const nell = function* (d) {
      if (!once('rn1')) return; d.onNote('beat', 'rn1');
      yield d.play('rn1');
      const a = yield d.ask({ hit: ['fear:alone', 'topic:listeners'], near: [...kind, 'fear:hurt', 'reason:self'], harsh, miss: ['unsure', 'no', 'refuse', 'wow'], other: '*' }, { wait: 13, tries: 1 });
      yield d.play(a === 'silent' ? 'rn1_silent' : a === 'other' ? 'rn1_miss' : `rn1_${a}`);
    };
    const dez = function* (d) {
      if (!once('rd1')) return; d.onNote('beat', 'rd1');
      yield d.play('rd1');
      const a = yield d.ask({ hit: ['fear', 'topic:mother'], near: [...kind.slice(0, 7), 'reason'], harsh, miss: ['unsure', 'no', 'refuse', 'wow', 'yes'], other: '*' }, { wait: 13, tries: 1 });
      yield d.play(a === 'silent' ? 'rd1_silent' : a === 'other' ? 'rd1_miss' : `rd1_${a}`);
    };
    if (!tapeNow) {
      const order = s.bond.nell >= s.bond.dez ? [nell, dez] : [dez, nell];
      yield* order[0](this); yield this.wait(1.5);
      if (s.reason && once('callback')) {
        const c = `callback_${s.reason}`; yield this.play(c);
        if (this.perf.has(`${c}_yes`)) {
          const a = yield this.ask({ yes: ['yes', 'sorry', 'comfort', 'reason', 'mediate', 'miss', 'topic:mother'], other: '*' }, { wait: 9, tries: 1 });
          if (a === 'yes') yield this.play(`${c}_yes`);
        }
        yield this.wait(1);
      }
      yield* order[1](this); yield this.wait(1.5);
    }
    if (s.know.tape < 3) {
      yield this.play('tape_in');
      const a = yield this.ask({ play: ['do:tape', 'yes', 'keep', 'do:play', 'truth', 'end', 'comfort'], no: ['no', 'refuse'], other: ['unsure', 'mediate'] }, { wait: 12, tries: 1 });
      const go = a === 'play' || (a !== 'no' && s.insight.nell + s.insight.dez >= 9);
      yield* go ? this.tapePlays() : this.tapeLeft();
    }
    yield* this.lastAsk();
  }
  *tapePlays() { this.onNote('beat', 'tape'); yield this.solid('tape_play'); yield this.wait(2.5); }
  *tapeLeft() { yield this.play('tape_no'); }
  *playTape() { yield* this.tapePlays(); yield* this.lastAsk(); }
  *lastAsk() {
    const s = this.state; this.clockTarget = 50; this.onNote('beat', 'last');
    yield this.play('last_ask');
    const a = yield this.ask({ truth: ['truth', 'do:air', 'reveal:letters', 'topic:letters', 'topic:listeners', 'sorry'], keep: ['keep'], end: ['end', 'bye', 'mediate', 'thanks', 'comfort', 'miss'], other: '*', air: null }, { wait: 13, tries: 1 });
    const k = a === 'air' ? 'truth' : a, ending = this.pickEnding(k), warm = ending === 'breakfast' || ending === 'linetwo';
    const line = warm ? { silent: 'last_other' }[k] || `last_${k}` : k === 'truth' ? 'last_truth_no' : k === 'end' ? 'last_cold' : k === 'silent' ? 'last_other' : `last_${k}`;
    yield this.play(line);
    yield* this.end(ending);
  }
  pickEnding(k) {
    const s = this.state, need = 7, tape = s.flags.has('tapeplayed');
    const n = s.insight.nell + s.bond.nell * 0.3, d = s.insight.dez + s.bond.dez * 0.3;
    const nOK = n >= need, dOK = d >= need;
    if (k === 'truth' && nOK) return 'linetwo';
    if (nOK && dOK) return tape ? 'breakfast' : 'linetwo';
    if (!nOK && !dOK && !(tape && s.tension < 60)) return 'deadair';
    return n > d ? 'dezgoes' : 'nellgoes';
  }
  *end(id) {
    this.act = 4; this.clockTarget = id === 'static' ? 59.9 : 57; this.onNote('beat', `end:${id}`);
    yield this.solid(`end_${id}`);
    this.#over(id);
  }
  finish(id, block) {
    this.leaving = true; this.act = 4; this.perf.clear();
    this.gen = (function* (d) { yield d.solid(block); d.#over(id); })(this); this.step();
  }
  #over(id) {
    this.ended = true;
    const [title, blurb] = ENDINGS[id];
    this.result = { id, title, blurb, played: this.played.slice(), log: this.state.log, t: this.state.t };
    this.onEnd?.(this.result);
  }
}
