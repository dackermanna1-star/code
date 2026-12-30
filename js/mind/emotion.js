// Twelve feelings per person. Each has a resting level it drifts back to, some feed others, and most are partly hidden.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const KEYS = ['anger', 'frustration', 'sadness', 'anxiety', 'embarrassment', 'affection', 'trust', 'resentment', 'insecurity', 'vulnerability', 'comfort', 'satisfaction'];
// seconds for half of a disturbance to fade
const HALF = { anger: 80, frustration: 150, sadness: 320, anxiety: 170, embarrassment: 55, affection: 900, trust: 1500, resentment: 1400, insecurity: 420, vulnerability: 240, comfort: 200, satisfaction: 1500 };
const START = {
  adrian: { anger: .08, frustration: .25, sadness: .22, anxiety: .42, embarrassment: .15, affection: .62, trust: .45, resentment: .32, insecurity: .60, vulnerability: .12, comfort: .55, satisfaction: .35 },
  lauren: { anger: .16, frustration: .45, sadness: .42, anxiety: .38, embarrassment: .10, affection: .58, trust: .28, resentment: .55, insecurity: .30, vulnerability: .22, comfort: .48, satisfaction: .25 },
};
export class Emotion {
  constructor(who) { this.who = who; this.base = { ...START[who] }; this.v = { ...START[who] }; this.mask = who === 'adrian' ? .74 : .58; this.guest = who === 'adrian' ? .55 : .62; this.later = []; this.log = []; this.leak = 0; this.t = 0; }
  /** Something happened. Deltas are felt at once, but only a fraction moves the resting level. */
  feel(d, why = '', scale = 1) {
    for (const [k, x] of Object.entries(d || {})) { if (!(k in this.v) || !Number.isFinite(+x)) continue; const y = clamp(+x, -.35, .35) * scale, room = y > 0 ? 1 - this.v[k] : this.v[k]; this.v[k] = clamp(this.v[k] + y * (.45 + .55 * room)); this.base[k] = clamp(this.base[k] + y * .22, .02, .95); }
    // what people here do with a hurt: he turns it into anger, she stores it
    const up = k => Math.max(0, +(d?.[k] || 0)) * scale; if (this.who === 'adrian') { this.v.anger = clamp(this.v.anger + up('embarrassment') * .35 + up('insecurity') * .25); this.v.vulnerability = clamp(this.v.vulnerability - up('anger') * .3); } else { this.v.resentment = clamp(this.v.resentment + up('frustration') * .22 + up('anger') * .12); this.v.sadness = clamp(this.v.sadness + up('resentment') * .15); }
    const size = Object.values(d || {}).reduce((s, x) => s + Math.abs(+x || 0), 0) * scale; if (size > .12) { this.leak = Math.min(1, this.leak + size); if (why) this.log.push({ why, size, t: this.t }); if (this.log.length > 24) this.log.shift(); } return size;
  }
  /** A reaction that surfaces only later. */
  store(about, turns = 3, d = { anger: .12, resentment: .08 }) { if (this.later.length < 5) this.later.push({ about, turns, d }); }
  turn() { const due = []; this.later = this.later.filter(l => { if (--l.turns > 0) return true; this.feel(l.d, l.about); due.push(l.about); return false; }); return due; }
  update(dt) {
    this.t += dt; const v = this.v, b = this.base; for (const k of KEYS) v[k] += (b[k] - v[k]) * (1 - Math.pow(.5, dt / HALF[k])); const c = dt / 60; v.anger = clamp(v.anger + Math.max(0, v.frustration - .55) * .10 * c); v.comfort = clamp(v.comfort - (v.anger * .10 + v.anxiety * .06) * c); this.leak *= Math.pow(.5, dt / 2.2);
    // the mask slips as the evening costs more
    const load = v.anger * .35 + v.sadness * .3 + v.vulnerability * .5 + v.anxiety * .15; const m = clamp((this.who === 'adrian' ? .86 : .70) - load * .55, .08, .9); this.mask += (m - this.mask) * (1 - Math.exp(-dt / 8));
  }
  /** What can be seen from outside: masked, except when it leaks. */
  get shown() { const s = {}, open = 1 - this.mask * (1 - this.leak * .8); for (const k of KEYS) s[k] = /affection|trust|comfort|satisfaction/.test(k) ? this.v[k] : this.v[k] * open; return s; }
  get heat() { const v = this.v; return clamp(v.anger * .5 + v.frustration * .22 + v.resentment * .18 + v.sadness * .15 + v.anxiety * .1 - v.affection * .08); }
  willing(topic) { const v = this.v, g = this.guest; const cost = { job: this.who === 'adrian' ? .75 : .45, lisbon: this.who === 'lauren' ? .62 : .4, room: .88, marriage: .5 }[topic] ?? .2; return clamp(.35 + g * .35 + v.trust * .25 + v.vulnerability * .55 - v.anxiety * .15 - v.anger * .1 - cost * .55); }
  describe() {
    const v = this.v, w = x => x > .75 ? 'overwhelming' : x > .55 ? 'strong' : x > .38 ? 'present' : 'slight', top = KEYS.filter(k => !/affection|trust|comfort|satisfaction/.test(k)).map(k => [k, v[k]]).sort((a, b) => b[1] - a[1]).filter(x => x[1] > .28).slice(0, 4).map(([k, x]) => `${w(x)} ${k}`); const l = [`feels ${top.join(', ') || 'steady'}`, `love for partner ${w(v.affection)}`, `trusts partner ${v.trust > .5 ? 'fairly' : v.trust > .3 ? 'a little' : 'barely'}`, `towards the guest ${this.guest > .72 ? 'very warm' : this.guest > .5 ? 'friendly' : this.guest > .3 ? 'guarded' : 'close to done with them'}`, this.mask > .6 ? 'hiding most of it' : this.mask > .35 ? 'hiding it badly' : 'not hiding it any more']; const r = this.log.slice(-3).map(x => x.why).filter(Boolean); if (r.length) l.push('touched lately by: ' + r.join('; ')); if (this.later.length) l.push('has not yet mentioned: ' + this.later.map(x => x.about).join('; ')); return l.join('. ');
  }
}

const FACES = {   // tone of a line, on top of the slower weather of the face
  warm: { mouthSmileLeft: .55, mouthSmileRight: .55, cheekSquintLeft: .4, cheekSquintRight: .4, browInnerUp: .15 }, bright: { mouthSmileLeft: .75, mouthSmileRight: .72, cheekSquintLeft: .55, cheekSquintRight: .55, browOuterUpLeft: .3, browOuterUpRight: .3 }, amused: { mouthSmileLeft: .5, mouthSmileRight: .25, cheekSquintLeft: .4, eyeSquintLeft: .2, eyeSquintRight: .15 }, dry: { mouthSmileLeft: .26, mouthDimpleRight: .3, browOuterUpLeft: .35, eyeSquintLeft: .15, eyeSquintRight: .15 }, flat: { mouthPressLeft: .25, mouthPressRight: .25, eyeBlinkLeft: .08, eyeBlinkRight: .08 }, tired: { eyeBlinkLeft: .22, eyeBlinkRight: .22, mouthFrownLeft: .2, mouthFrownRight: .2, browInnerUp: .25 }, nervous: { browInnerUp: .5, mouthSmileLeft: .3, mouthSmileRight: .2, mouthPressLeft: .3, mouthPressRight: .3, eyeWideLeft: .15, eyeWideRight: .15 }, soft: { browInnerUp: .4, mouthSmileLeft: .18, mouthSmileRight: .18, eyeSquintLeft: .1, eyeSquintRight: .1 }, tender: { browInnerUp: .45, mouthSmileLeft: .3, mouthSmileRight: .3, eyeSquintLeft: .15, eyeSquintRight: .15 },
  hurt: { browInnerUp: .8, mouthFrownLeft: .45, mouthFrownRight: .45, mouthPressLeft: .2, mouthPressRight: .2, eyeSquintLeft: .15, eyeSquintRight: .15 }, bitter: { mouthSmileLeft: .3, mouthFrownRight: .3, noseSneerLeft: .25, browDownLeft: .3, browDownRight: .3 }, cold: { browDownLeft: .28, browDownRight: .28, mouthPressLeft: .4, mouthPressRight: .4, eyeSquintLeft: .2, eyeSquintRight: .2 }, sharp: { browDownLeft: .5, browDownRight: .5, eyeWideLeft: .2, eyeWideRight: .2, noseSneerLeft: .2, noseSneerRight: .2 }, angry: { browDownLeft: .85, browDownRight: .85, noseSneerLeft: .5, noseSneerRight: .5, eyeWideLeft: .25, eyeWideRight: .25, mouthStretchLeft: .2, mouthStretchRight: .2 }, pleading: { browInnerUp: .9, eyeWideLeft: .25, eyeWideRight: .25, mouthFrownLeft: .25, mouthFrownRight: .25 },
};
export const TONES = Object.keys(FACES);
/** Expression targets: the shown feelings, plus whatever tone the current line has. */
export function faceOf(e, tone, k = 1) {
  const s = e.shown, f = {}, add = (n, x) => { if (x > .004) f[n] = Math.min(1, (f[n] || 0) + x); }, both = (n, x) => { add(n + 'Left', x); add(n + 'Right', x); };
  both('browDown', s.anger * .7 + s.frustration * .25); add('browInnerUp', s.sadness * .65 + s.anxiety * .4 + s.vulnerability * .4 + s.embarrassment * .2); both('mouthFrown', s.sadness * .45 + s.resentment * .15); both('mouthPress', s.anger * .3 + s.frustration * .35 + s.anxiety * .15); both('noseSneer', s.anger * .25); both('eyeSquint', s.anger * .2 + s.resentment * .2); both('eyeWide', s.anxiety * .22); both('eyeBlink', s.sadness * .16 + s.embarrassment * .15); both('mouthSmile', Math.max(0, s.comfort * .3 + s.affection * .1 - s.anger * .5 - s.sadness * .5 - .12)); if (e.mask > .55) both('mouthSmile', .06);
  for (const [n, x] of Object.entries(FACES[tone] || {})) add(n, x * k); if (FACES[tone] && /warm|bright|amused|tender/.test(tone)) for (const n of ['mouthFrownLeft', 'mouthFrownRight', 'browDownLeft', 'browDownRight']) if (f[n]) f[n] *= .35; return f;
}
