import { Director } from '../src/engine/director.js';
import { parseScript } from '../src/engine/script.js';
import { getNLU, read } from '../tests/helpers.mjs';
import fs from 'node:fs';

export const blocks = parseScript(read('src/content/beats.txt'), read('src/content/mixins.txt'));
let clips = null; try { clips = JSON.parse(fs.readFileSync(new URL('../assets/voice/index.json', import.meta.url))).clips; } catch {}
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export class HeadlessStage {
  constructor() { this.rec = 0; }
  say(who, text, mood, clip) { const c = clips?.[clip]; return c ? c.d : 0.4 + text.split(/\s+/).length * 0.33; }
  cut() {} action() {} ack() {}
  nameClip(who, name) { return name ? `name_${who}_${name.toLowerCase()}` : null; }
  nextRecord() { return ++this.rec % 2 ? 'organ' : 'theme'; }
}

// Temperaments. Each gets the scene state and returns text, {touch}, or null for silence.
const say = (r, ...l) => l[Math.floor(r() * l.length)];
export const PLAYERS = {
  kind: (d, r) => {
    const s = d.state, last = s.log.filter(l => l.who !== 'you').at(-1)?.text || '';
    if (/heater\?$/.test(last)) return 'why does the piano matter to you?';
    if (/afraid of/.test(last)) return "you're afraid that nobody is listening and you'll be alone";
    if (/work it out/.test(last)) return "you didn't want to hurt her";
    if (/play it\?/.test(last)) return 'play the tape';
    if (/say to them/.test(last)) return say(r, 'say goodbye, together', "tell them it's over and rest");
    if (/one o'clock\.$/.test(last)) return 'yes, what is it?';
    if (/monster/.test(last)) return "you're not a monster dez";
    if (/Why did you go/.test(last)) return say(r, 'I needed to sleep at night', 'your mother told me to go', "because you two never stopped fighting");
    if (/Did you know/.test(last)) return "yes, I'm sorry";
    return say(r, "it's ok nell", 'I missed you both', "you're doing your best dez", 'that must have been hard', "I'm so sorry", 'you two need to talk to each other', "nell, you're wonderful", 'yes');
  },
  truthful: (d, r) => {
    const last = d.state.log.filter(l => l.who !== 'you').at(-1)?.text || '';
    if (/afraid of/.test(last)) return 'being alone in the silence';
    if (/say to them/.test(last)) return say(r, 'tell them the truth about the letters', 'tell the listeners the truth');
    if (/work it out/.test(last)) return say(r, 'you were scared of losing her', "i don't know");
    if (/play it\?/.test(last)) return say(r, 'no', 'yes play it');
    return say(r, 'tell her the truth', 'stop lying', 'be honest', 'nell, you wrote these letters', 'dez is hiding something', "what's wrong with you two?", 'yes');
  },
  hostile: (d, r) => say(r, "you're pathetic", 'shut up', 'I hate this show', 'dez is a coward', 'nell you are a fraud', 'fuck you', 'no', "I'll punch you"),
  sour: (d, r) => (r() < 0.45 ? null : say(r, 'no', "you're both selfish", 'I do not care', "it's all your fault nell", 'whatever', "dez is wrong", 'nobody is listening to you', "that's a lie", 'why?')),
  silent: () => null,
  nellfan: (d, r) => { const last = d.state.log.filter(l => l.who !== 'you').at(-1)?.text || ''; if (/afraid of/.test(last)) return 'being forgotten'; return say(r, 'I agree with nell', 'nell is right', "it's all dez's fault", 'dez you are a liar', "you're great nell", "nell it's ok", 'no'); },
  dezfan: (d, r) => { const last = d.state.log.filter(l => l.who !== 'you').at(-1)?.text || ''; if (/work it out/.test(last)) return 'you were scared of her'; if (/Pruitt|Only until/.test(last)) return 'yes'; return say(r, 'I agree with dez', 'dez is right', 'nell is controlling', "it's not your fault dez", 'nell never listens', "dez you're a good man", 'yes'); },
  smoother: (d, r) => { const last = d.state.log.filter(l => l.who !== 'you').at(-1)?.text || ''; if (/like the weather/.test(last)) return 'yes'; if (/Only until/.test(last)) return 'no'; return say(r, 'you are both right', "let's change the subject", 'calm down', 'please stop fighting', 'haha', 'you both look great', "it's ok"); },
  leaver: (d, r) => (d.state.t > 60 ? 'goodbye, i have to go' : 'hello'),
  babbler: (d, r) => say(r, 'potato', 'do you like turtles?', 'what is the capital of france', 'asdf qwer zxcv', 'WHY IS IT SO COLD', 'lol', 'tell me about your mother', 'who is rowan', 'can i have some tea', '???', 'is the ferry running', 'what about the letters', 'where do babies come from', 'yes', 'no', 'maybe'),
  fidget: (d, r) => (r() < 0.6 ? { touch: say(r, 'letters', 'tape', 'piano', 'switch', 'phone', 'turntable', 'photo', 'window', 'heater', 'kettle', 'board', 'nell', 'dez') } : say(r, 'yes', 'no', 'what is this?', 'sorry')),
};

export function run(kind, seed, { maxT = 3000, verbose = false, seen = {}, name = 'Robin', eager = 0.25 } = {}) {
  const r = rng(seed), stage = new HeadlessStage();
  let result = null; const beats = [], stuck = [];
  const d = new Director({ blocks, nlu: getNLU(), stage, rng: r, playerName: name, seen, onEnd: x => { result = x; }, onNote: (_, b) => { beats.push(b); if (b === 'crisis' || b === 'silence' || b === 'last' || b === 'tape' || b.startsWith('r')) if (d.state.onAir) stuck.push(b); } });
  const player = PLAYERS[kind]; let next = 3, idle = 0, longest = 0, stallAt = null;
  const dt = 0.05;
  for (let t = 0; t < maxT && !result; t += dt) {
    d.update(dt);
    idle = d.perf.current ? 0 : idle + dt; if (idle > longest) { longest = idle; stallAt = beats.at(-1); }
    const asked = d.cmd?.type === 'ask' && !d.perf.busy;
    if (t >= next) {
      next = t + (asked ? 5 : 7 + r() * 12);
      if (asked || r() < eager) {
        const x = player(d, r);
        if (x?.touch) d.touch(x.touch); else if (x) d.hear(x);
        next = t + 4 + r() * 6;
      } else next = t + 1;
    }
  }
  const out = { kind, seed, end: result?.id || 'STALLED', t: d.state.t, beats, longest, stallAt, stuck, state: d.state, log: d.state.log, d };
  if (verbose) for (const l of d.state.log) console.log(`${String(Math.floor(l.t / 60)).padStart(2)}:${String(Math.floor(l.t % 60)).padStart(2, '0')} ${l.air ? '(air) ' : ''}${l.who.toUpperCase()}: ${l.text || `[${l.action}]`}${l.cut ? ' --' : ''}`);
  return out;
}
