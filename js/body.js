// A body that can stand, walk, sit, gesture, look and speak. Knows nothing about the story.
import * as T from '../vendor/three.module.js';
const Q = () => new T.Quaternion(), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), rnd = (a, b) => a + Math.random() * (b - a), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, k, dt) => mix(b, a, Math.exp(-k * dt));
const pick = a => a[Math.random() * a.length | 0];

// ---- motion capture -----------------------------------------------------------------------------------------
export class Mocap {
  static async load(base) { const [j, b] = await Promise.all([fetch(base + 'anim/clips.json').then(r => r.json()), fetch(base + 'anim/clips.bin').then(r => r.arrayBuffer())]); return new Mocap(j, b); }
  constructor(j, buf) {
    this.bones = j.bones; this.n = j.bones.length; this.fps = j.fps; this.clips = {};
    for (const c of j.clips) this.clips[c.name] = { ...c, Q: new Int16Array(buf, c.q, c.frames * this.n * 4), R: new Int16Array(buf, c.r, c.frames * 3), from: 0, len: c.frames - 1, seam: 14 };
    for (const c of Object.values(this.clips)) if (c.tags.includes('walk')) this.cycle(c);
  }
  tagged(...t) { return Object.values(this.clips).filter(c => t.every(k => c.tags.includes(k))); }
  /** Trim a walk to one clean stride pair so it loops without a hitch. */
  cycle(c) {
    const leg = [10, 11, 18, 19, 7, 15], d = (f, g) => { let s = 0; for (const b of leg) { let e = 0; for (let k = 0; k < 4; k++) e += c.Q[(f * this.n + b) * 4 + k] * c.Q[(g * this.n + b) * 4 + k] / 1073676289; s += 1 - Math.abs(e); } return s; };
    let best = [1e9, 0, 30]; for (let p = 26; p < Math.min(50, c.frames - 8); p++) for (let f = 0; f + p + 5 < c.frames; f++) { const s = d(f, f + p) + d(f + 3, f + p + 3); if (s < best[0]) best = [s, f, p]; } c.from = best[1]; c.len = best[2]; c.seam = 5; c.loop = true;
  }
  /** Pose at time t (seconds), looped; the seam is dissolved. */
  sample(c, t, q, r) {
    const L = c.loop ? c.len : c.len - c.seam, f = ((t * this.fps) % L + L) % L; this.frame(c, c.from + f, q, r);
    const over = f - (L - (c.loop ? c.seam : 0)); if (c.loop ? over > 0 : f < c.seam) { const w = c.loop ? over / c.seam : 1 - f / c.seam; this.frame(c, c.loop ? c.from + f - L < 0 ? c.from + f : c.from + f - L : c.from + f + L, tmpQ, tmpR); blend(q, tmpQ, w * .5 * (c.loop ? 1 : 2), null); for (let k = 0; k < 3; k++) r[k] = mix(r[k], tmpR[k], w * .5 * (c.loop ? 1 : 2)); }
  }
  frame(c, f, q, r) { f = clamp(f, 0, c.frames - 1.001); const i = f | 0, w = f - i, n4 = this.n * 4, a = i * n4, b = a + n4; for (let o = 0; o < n4; o += 4) { let d = 0; for (let k = 0; k < 4; k++) d += c.Q[a + o + k] * c.Q[b + o + k]; const s = d < 0 ? -1 : 1; let l = 0; for (let k = 0; k < 4; k++) { const v = c.Q[a + o + k] * (1 - w) + s * c.Q[b + o + k] * w; q[o + k] = v; l += v * v; } l = 1 / Math.sqrt(l); for (let k = 0; k < 4; k++) q[o + k] *= l; } for (let k = 0; k < 3; k++) r[k] = mix(c.R[i * 3 + k], c.R[i * 3 + 3 + k], w) / 16384; }
}
const NB = 22, tmpQ = new Float32Array(NB * 4), tmpR = new Float32Array(3);
function blend(a, b, w, mask) { for (let i = 0; i < NB; i++) { const m = mask ? w * mask[i] : w; if (m <= 0) continue; const o = i * 4; let d = 0; for (let k = 0; k < 4; k++) d += a[o + k] * b[o + k]; const s = d < 0 ? -m : m; let l = 0; for (let k = 0; k < 4; k++) { a[o + k] = a[o + k] * (1 - m) + b[o + k] * s; l += a[o + k] ** 2; } l = 1 / Math.sqrt(l); for (let k = 0; k < 4; k++) a[o + k] *= l; } }
//             Hips Sp  Sp1 Sp2 Nk  Hd  LSh LA LF LH LUL..     RSh RA RF RH RUL..
const UPPER = [0, .25, .6, .9, .7, .55, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0], TORSO = [0, .6, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0];
const REST = new Float32Array(NB * 4); for (let i = 0; i < NB; i++) REST[i * 4 + 3] = 1; const CALM = [1, .8, .5, .3, .3, .3, .3, .1, 0, 0, .4, .3, .3, 0, .3, .1, 0, 0, .4, .3, .3, 0];   // people posing for mocap lean more than people do
/** Plays clips one after another, dissolving between them. */
class Channel {
  constructor(m) { this.m = m; this.q = new Float32Array(NB * 4); this.r = new Float32Array(3); this.q2 = new Float32Array(NB * 4); this.r2 = new Float32Array(3); this.set = []; this.cur = null; this.rate = 1; }
  use(set, fade = .7) { if (set.length && (set.length !== this.set.length || set[0] !== this.set[0])) { this.set = set; this.next(fade); } }
  next(fade = .7, c) { this.old = this.cur; this.cur = { c: c || pick(this.set.filter(c => c !== this.cur?.c).concat(this.set.length === 1 ? this.set : [])), t: 0 }; if (this.set.length > 1) this.cur.t = Math.random() * .5; this.fade = this.old ? 0 : 1; this.fd = fade; }
  update(dt) {
    if (!this.cur) return false; const k = dt * this.rate; this.cur.t += k; if (this.old) this.old.t += k; const c = this.cur.c; if (!c.loop && this.cur.t > (c.len / this.m.fps) - .8 && this.fade >= 1 && this.set.length > 1) this.next(.75);
    this.m.sample(this.cur.c, this.cur.t, this.q, this.r); if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / this.fd); this.m.sample(this.old.c, this.old.t, this.q2, this.r2); const w = 1 - ease(this.fade); blend(this.q, this.q2, w, null); for (let i = 0; i < 3; i++) this.r[i] = mix(this.r[i], this.r2[i], w); if (this.fade >= 1) this.old = null; } return true;
  }
}

// ---- visemes -------------------------------------------------------------------------------------------------
const VIS = { a: ['aa', .85], e: ['E', .7], i: ['I', .6], o: ['O', .8], u: ['U', .75], y: ['I', .5], b: ['PP', 1], p: ['PP', 1], m: ['PP', .95], f: ['FF', .9], v: ['FF', .85], t: ['DD', .55], d: ['DD', .55], n: ['nn', .5], l: ['nn', .6], s: ['SS', .55], z: ['SS', .55], c: ['kk', .45], k: ['kk', .5], g: ['kk', .5], q: ['kk', .5], x: ['SS', .5], j: ['CH', .7], r: ['RR', .55], w: ['U', .8], h: ['aa', .25] }, DI = { th: ['TH', .7], sh: ['CH', .8], ch: ['CH', .8], oo: ['U', .85], ee: ['I', .75], ou: ['O', .75], ow: ['O', .75], ea: ['E', .7], ai: ['E', .75], ay: ['E', .75], oa: ['O', .8], ph: ['FF', .9], wh: ['U', .7], ck: ['kk', .5], ng: ['nn', .5], ll: ['nn', .6] };
export const VISEMES = ['PP', 'FF', 'TH', 'DD', 'kk', 'CH', 'SS', 'nn', 'RR', 'aa', 'E', 'I', 'O', 'U'];
/** Rough mouth timeline from spelling: [{t0,t1,v,w}] in 0..1 of the line, with pauses at punctuation. */
export function mouthTrack(text) {
  const out = []; let t = 0; const w = text.toLowerCase().replace(/[^a-z'.,!?;:—–\- ]/g, ' ');
  for (let i = 0; i < w.length;) { const c = w[i], d = DI[w.slice(i, i + 2)]; if (d) { out.push({ t0: t, t1: t + 1.7, v: d[0], w: d[1] }); t += 1.7; i += 2; continue; } if (VIS[c]) { const vow = 'aeiou'.includes(c), len = vow ? 1.45 : .85; if (!(c === 'e' && !/[a-z]/.test(w[i + 1] || ' '))) { out.push({ t0: t, t1: t + len, v: VIS[c][0], w: VIS[c][1] }); t += len; } } else if (c === ' ') t += .35; else if (/[.!?]/.test(c)) t += 5; else if (/[,;:—–]/.test(c)) t += 2.8; i++; }
  const T1 = Math.max(t, 1); for (const o of out) { o.t0 /= T1; o.t1 /= T1; } return out;
}

// ---- the body ------------------------------------------------------------------------------------------------
export class Body {
  constructor(person, mocap) {
    this.p = person; this.m = mocap; this.root = person.root; this.B = {}; this.root.updateMatrixWorld(true); this.root.traverse(o => { if (o.isBone) this.B[o.name] = o; });
    this.GR = {}; this.GP = {}; for (const [n, b] of Object.entries(this.B)) { this.GR[n] = b.getWorldQuaternion(Q()); this.GP[n] = b.getWorldPosition(V()); }
    this.list = mocap.bones.map(n => { const b = this.B[n], par = b.parent.isBone ? this.GR[b.parent.name].clone().invert() : Q(); return { b, A: par, G: this.GR[n] }; });
    this.leg = this.B.LeftLeg.position.length() + this.B.LeftFoot.position.length(); this.hipRest = this.B.Hips.position.clone(); this.ankle = this.GP.LeftFoot.y + (person.heel || 0); this.hipRest.y += person.heel || 0; this.eyeH = this.GP.LeftEye.y + (person.heel || 0);
    this.pos = V(); this.yaw = 0; this.speed = 0; this.q = new Float32Array(NB * 4); this.r = new Float32Array(3);
    this.idle = new Channel(mocap); this.idle.use(mocap.tagged('idle').filter(c => !c.tags.includes('tense'))); this.walk = new Channel(mocap); this.walk.use([mocap.clips[person.name === 'lauren' ? 'walk_c' : 'walk_a']]); this.sitc = new Channel(mocap); this.sitc.use(mocap.tagged('sit').filter(c => !c.tags.includes('low'))); this.act = new Channel(mocap); this.actW = 0; this.actTo = 0;
    this.walkW = 0; this.sit = 0; this.sitTo = 0; this.seat = null; this.feet = ['Left', 'Right'].map(s => ({ s, pos: V(), q: Q(), t: 1, from: V(), fq: Q(), to: V(), tq: Q() })); this.planted = false;
    this.look = { target: null, w: 1, yaw: 0, pitch: 0, vy: 0, vp: 0, eyeW: 1, avoid: 0, sac: 0, sx: 0, sy: 0 }; this.gz = V(); this.post = { slump: 0, lean: 0, tense: 0, tilt: 0 }; this.postTo = { slump: 0, lean: 0, tense: 0, tilt: 0 }; this.breath = { t: Math.random() * 9, rate: .24, amp: 1 };
    this.arms = { Left: { w: 0, to: 0, target: V(), pole: V(), rot: null }, Right: { w: 0, to: 0, target: V(), pole: V(), rot: null } }; this.pose = null; this.poseT = 0; this.grip = { Left: 0, Right: 0 }; this.held = {}; this.nod = 0; this.shake = 0; this.shrug = 0; this.jolt = 0;
    this.face = {}; this.faceNow = {}; this.vis = {}; this.blink = { next: 2, t: 9, dur: .16 }; this.speech = null; this.morphs = Object.values(person.meshes).filter(m => m.morphTargetDictionary); this.fingers(); this.stride = this.measureStride();
    this.w = (Math.random() * 100) | 0; this.time = 0;
  }
  fingers() {   // each knuckle curls about the axis that carries the finger towards the palm
    this.curls = []; for (const s of ['Left', 'Right']) { const f = this.GP[s + 'HandMiddle1'].clone().sub(this.GP[s + 'Hand']).normalize(), side = this.GP[s + 'HandIndex1'].clone().sub(this.GP[s + 'HandPinky1']).normalize(), n = V().crossVectors(f, side).multiplyScalar(s === 'Left' ? 1 : -1).normalize(); this[s + 'Hand'] = { f, side: V().crossVectors(n, f).multiplyScalar(s === 'Left' ? 1 : -1).normalize(), n }; const S = this[s + 'Hand']; if (S.side.dot(side) < 0) S.side.negate();
      for (const fn of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) for (let k = 1; k < 4; k++) { const nm = `${s}Hand${fn}${k}`, b = this.B[nm]; if (!b) continue; const d = fn === 'Thumb' ? S.side.clone().addScaledVector(f, .7).normalize() : f, ax = fn === 'Thumb' ? V().crossVectors(d, V().copy(f).addScaledVector(n, .8)).normalize() : V().crossVectors(d, n).normalize(); this.curls.push({ b, s, fn, k, ax, A: this.GR[b.parent.name].clone().invert(), G: this.GR[nm], a: 0 }); } }
    for (const c of this.curls) if (c.k === 1) { const H = this[c.s + 'Hand'], d = this.GP[`${c.s}Hand${c.fn}3`].clone().sub(this.GP[`${c.s}Hand${c.fn}1`]), a = Math.atan2(d.dot(H.side), d.dot(H.f)); c.sp = (c.fn === 'Thumb' ? -Math.max(0, a - .36) : -a * .62) * (c.s === 'Left' ? 1 : -1); }
  }
  measureStride() { const c = this.walk.set[0], L = c.len, q = new Float32Array(NB * 4), r = new Float32Array(3); let last, sum = 0, n = 0; for (let f = 0; f < L; f++) { this.m.frame(c, c.from + f, q, r); this.pose_(q, r); this.root.position.set(0, 0, 0); this.root.quaternion.identity(); this.root.updateMatrixWorld(true); const a = this.B.LeftFoot.getWorldPosition(V()), b = this.B.RightFoot.getWorldPosition(V()); if (last) { const st = a.y < b.y ? a.z - last[0].z : b.z - last[1].z; sum -= st; n++; } last = [a, b]; } return Math.max(.5, sum / n * this.m.fps); }
  pose_(q, r) { for (let i = 0; i < NB; i++) { const L = this.list[i], o = i * 4; tq.set(q[o], q[o + 1], q[o + 2], q[o + 3]); L.b.quaternion.copy(L.A).multiply(tq).multiply(L.G); } this.B.Hips.position.set(r[0] * this.leg, r[1] * this.leg + this.ankle, r[2] * this.leg); }

  // ---- intentions
  /** path: array of {x,z}; resolves when there. */
  go(path, speed = .95) { this.stop(); this.path = path.map(p => V(p.x, 0, p.z)); this.want = speed; return new Promise(r => { this.arrive = r; }); }
  stop() { this.path = null; const a = this.arrive; this.arrive = null; a?.(false); }
  faceTo(p) { this.turnTo = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  sitOn(seat) { this.seat = seat; this.sitTo = 1; this.turnTo = seat.yaw; return new Promise(r => { this.onSat = r; }); }
  standUp() { if (!this.sitTo) return Promise.resolve(); this.sitTo = 0; return new Promise(r => { this.onStood = r; }); }
  get seated() { return this.sit > .5; }
  act_(clips, w = 1, rate = 1) { this.act.rate = rate; if (clips.length) this.act.use(clips, .45); this.actTo = w; }
  posture(name, secs = 0) { if (name === this.pose) return; this.pose = name; this.poseT = secs; }
  say(text, dur) { this.speech = { track: mouthTrack(text), t: 0, dur, i: 0, text, beats: [...text.matchAll(/\b(?:\w{6,}|not|never|you|I)\b/g)].map(m => m.index / text.length) }; }
  hush() { this.speech = null; }
  get headPos() { return this.B.Head.getWorldPosition(this._h ||= V()).addScaledVector(UP, .07); }

  // ---- per frame
  update(dt) {
    dt = Math.min(dt, .05); this.time += dt; this.travel(dt); this.sit = this.sitTo > this.sit ? Math.min(1, this.sit + dt / 1.5) : Math.max(0, this.sit - dt / 1.25); if (this.sit === 1 && this.onSat) { const f = this.onSat; this.onSat = null; f(); } if (this.sit === 0 && this.onStood) { const f = this.onStood; this.onStood = null; this.seat = null; f(); }
    // layers: stand/walk, then sitting torso, then gesture
    const pt = this.postTo, p = this.post; for (const k in p) p[k] = damp(p[k], pt[k], 2.2, dt);
    this.idle.use(this.m.tagged('idle').filter(c => c.tags.includes('tense') === (pt.tense > .5))); this.idle.rate = .82 + p.tense * .2; this.idle.update(dt); this.q.set(this.idle.q); this.r.set(this.idle.r); blend(this.q, REST, .55, CALM);
    this.walkW = damp(this.walkW, clamp(this.speed / .45), 7, dt); if (this.walkW > .01) { this.walk.rate = clamp(this.speed / this.stride, .45, 1.5); this.walk.update(dt); blend(this.q, this.walk.q, ease(this.walkW), null); for (let k = 0; k < 3; k++) this.r[k] = mix(this.r[k], this.walk.r[k], ease(this.walkW)); }
    const s = ease(this.sit); if (s > 0) { this.sitc.rate = .8; this.sitc.update(dt); blend(this.q, this.sitc.q, s, TORSO); }
    this.actW = damp(this.actW, this.actTo, this.actTo > this.actW ? 3.6 : 2.2, dt); if (this.actW > .01 && this.act.update(dt)) blend(this.q, this.act.q, this.actW * (s > .5 ? .8 : .92), UPPER);
    this.pose_(this.q, this.r); this.place(dt, s); this.trunk(dt, s); this.root.updateMatrixWorld(true); this.legs(dt, s); this.hang(s); this.reach(dt); this.gaze(dt); this.hands(dt); this.express(dt);
  }
  travel(dt) {
    let want = 0, near = true; if (this.path?.length && this.sit < .02) {
      near = false; const t = this.path[0], dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz), last = this.path.length === 1; if (d < (last ? .06 : .3)) { this.path.shift(); if (!this.path.length) { this.path = null; const a = this.arrive; this.arrive = null; a?.(true); near = true; } } else { const dir = Math.atan2(dx, dz), e = Math.abs(wrap(dir - this.yaw)); this.turnTo = dir; want = this.want * clamp(1.25 - e * .9) * (last ? clamp(d / .55, .28) : 1); if (this.block?.(this, dx / d, dz / d)) want = 0; }
    }
    this.speed = damp(this.speed, want, want > this.speed ? 4 : 7, dt); if (this.turnTo != null) { const e = wrap(this.turnTo - this.yaw), k = this.path ? 5.5 : 3.2, w = clamp(e * k, -2.9, 2.9); this.av = damp(this.av || 0, w, 9, dt); this.yaw = wrap(this.yaw + this.av * dt); if (Math.abs(e) < .01 && !this.path) this.av = 0; }
    if (this.path?.length) { const t = this.path[0], a = Math.atan2(t.x - this.pos.x, t.z - this.pos.z), d = Math.hypot(t.x - this.pos.x, t.z - this.pos.z), e = wrap(a - this.yaw), dir = Math.abs(e) < .9 ? a : this.yaw, st = Math.min(d, this.speed * dt); this.pos.x += Math.sin(dir) * st; this.pos.z += Math.cos(dir) * st; }
  }
  place(dt, s) {
    this.root.position.copy(this.pos); this.root.quaternion.setFromAxisAngle(UP, this.yaw); const h = this.B.Hips.position; h.y = Math.min(h.y, this.hipRest.y * 1.005) - .012;
    if (this.seat && s > 0) { const st = this.seat, k = this.sit, lx = st.x - this.pos.x, lz = st.z - this.pos.z, c = Math.cos(-this.yaw), n = Math.sin(-this.yaw), tx = lx * c + lz * n, tz = -lx * n + lz * c; const back = ease(clamp(k * 1.25)), down = ease(clamp((k - .12) / .88)); h.x = mix(h.x, tx, back); h.z = mix(h.z, tz, back); h.y = mix(h.y, st.h + .105, down); this.dip = Math.sin(Math.PI * clamp(k)) * .75; } else this.dip = 0;
  }
  trunk(dt, s) {
    const p = this.post, b = this.breath; b.t += dt * b.rate * 2 * Math.PI; const br = Math.sin(b.t) * .5 + Math.sin(b.t * .5 + 1) * .12, amp = b.amp; this.jolt = damp(this.jolt, 0, 5, dt);
    const add = (n, pitch, yaw = 0, roll = 0) => { const L = this.list[this.m.bones.indexOf(n)]; te.set(pitch, yaw, roll, 'YXZ'); tq.setFromEuler(te); tr.copy(L.A).invert().multiply(L.b.quaternion); L.b.quaternion.copy(L.A).multiply(tq).multiply(tr); };
    // a seated mocap hip is upright; standing leans come from the hips
    if (s > 0) { const H = this.B.Hips; ts.setFromAxisAngle(X, -.16 * s * (this.seat?.recline ?? 1)); H.quaternion.premultiply(ts); }
    add('Spine', p.slump * .10 + p.lean * .13 + this.dip * .45, 0, p.tilt * .04); add('Spine1', p.slump * .13 + p.lean * .08 + this.dip * .25 - br * .010 * amp - this.jolt * .05); add('Spine2', p.slump * .12 - p.tense * .03 - br * .017 * amp, 0, 0); add('Neck', p.slump * .10 - this.dip * .3 + br * .012 * amp); add('Head', p.slump * .08 - this.dip * .25 - p.lean * .06, 0, p.tilt * .13);
    const sh = -.085 + p.tense * .10 + this.shrug * .30 + br * .014 * amp - p.slump * .03 + this.jolt * .12; add('LeftShoulder', 0, 0, sh); add('RightShoulder', 0, 0, -sh); this.shrug = damp(this.shrug, 0, 3.2, dt);
  }
  // two-bone reach; keeps the current twist
  ik(a, b, c, target, pole, w) {
    if (w <= .001) return; const A = a.getWorldPosition(v1), B = b.getWorldPosition(v2), C = c.getWorldPosition(v3), l1 = A.distanceTo(B), l2 = B.distanceTo(C); v4.copy(target).sub(A); const d = clamp(v4.length(), Math.abs(l1 - l2) + .01, (l1 + l2) * .999); v4.normalize(); const cos = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sin = Math.sqrt(1 - cos * cos); v5.copy(pole).addScaledVector(v4, -pole.dot(v4)); if (v5.lengthSq() < 1e-6) v5.copy(X); v5.normalize(); v6.copy(A).addScaledVector(v4, l1 * cos).addScaledVector(v5, l1 * sin); v7.copy(A).addScaledVector(v4, d);
    const qa = a.quaternion.clone(), qb = b.quaternion.clone(); this.swing(a, B.sub(A), v6.clone().sub(A)); b.getWorldPosition(v2); c.getWorldPosition(v3); this.swing(b, v3.sub(v2), v7.sub(v2)); if (w < 1) { a.quaternion.slerp(qa, 1 - w); b.quaternion.slerp(qb, 1 - w); a.updateMatrixWorld(true); }
  }
  swing(b, from, to) { tq.setFromUnitVectors(from.normalize(), to.normalize()); this.worldQ(b, tq.multiply(b.getWorldQuaternion(tr))); }
  worldQ(b, q) { b.parent.getWorldQuaternion(ts).invert(); b.quaternion.copy(ts.multiply(q)); b.updateMatrixWorld(true); }
  legs(dt, s) {
    const moving = this.walkW > .5, fwd = v8.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), left = v9.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), pinW = 1 - ease(clamp(this.walkW * 1.6)), other = f => this.feet[f === this.feet[0] ? 1 : 0];
    for (const f of this.feet) {
      const foot = this.B[f.s + 'Foot'], now = foot.getWorldPosition(V()), nq = foot.getWorldQuaternion(Q()), side = f.s === 'Left' ? 1 : -1;
      if (s > .3 && this.seat) { const st = this.seat; now.set(st.x, 0, st.z).addScaledVector(fwd, (st.foot ?? .47) + (side * (st.stag ?? .03))).addScaledVector(left, side * (this.p.name === 'lauren' ? .075 : .13)); now.y = this.ankle; nq.setFromAxisAngle(UP, this.yaw + side * (this.p.name === 'lauren' ? .02 : .14)).multiply(this.GR[f.s + 'Foot']); }
      else { now.y = Math.max(this.ankle * .98, now.y); }
      if (!this.planted || pinW < .02) { f.pos.copy(now); f.pos.y = this.ankle; f.q.copy(nq); f.t = 1; continue; }
      const ground = now.clone(); ground.y = this.ankle; const err = Math.hypot(ground.x - f.pos.x, ground.z - f.pos.z), ang = f.q.angleTo(nq); if (f.t >= 1 && other(f).t > .75 && (err > (s > .3 ? .05 : .11) || ang > .55)) { f.t = 0; f.from.copy(f.pos); f.fq.copy(f.q); f.to.copy(ground); f.tq.copy(nq); f.dur = clamp(.26 + err * .5, .26, .5); }
      if (f.t < 1) { f.t = Math.min(1, f.t + dt / f.dur); const e = ease(f.t); f.to.lerp(ground, .25); f.pos.lerpVectors(f.from, f.to, e); f.pos.y = this.ankle + Math.sin(Math.PI * f.t) * Math.min(.055, .02 + f.from.distanceTo(f.to) * .12); f.q.slerpQuaternions(f.fq, f.tq, e); if (f.t >= 1) this.onStep?.(.35); }
      const pole = fwd.clone().addScaledVector(left, side * (s > .3 ? (this.p.name === 'lauren' ? -.02 : .16) : .08)); if (s > .3) pole.y = .9; this.ik(this.B[f.s + 'UpLeg'], this.B[f.s + 'Leg'], foot, f.pos, pole, pinW); this.worldQ(foot, foot.getWorldQuaternion(Q()).slerp(f.q, pinW));
    }
    this.planted = true; if (moving) { const l = this.B.LeftFoot.getWorldPosition(v1).y - this.B.RightFoot.getWorldPosition(v2).y; if (Math.sign(l) !== this._ls && Math.abs(l) > .02) { this._ls = Math.sign(l); this.onStep?.(clamp(this.speed)); } }
  }
  /** Mocap actors hold their arms off their sides: bring idle hands in beside the thigh, elbows just clear of the ribs. */
  hang(s) {
    const cq = this.B.Spine1.getWorldQuaternion(Q()).multiply(tr.copy(this.GR.Spine1).invert()), L = V(1, 0, 0).applyQuaternion(cq), F = V(0, 0, 1).applyQuaternion(cq), U = V(0, 1, 0).applyQuaternion(cq), O = this.B.Spine1.getWorldPosition(V()), her = this.p.name === 'lauren', room = her ? .206 : .232, by = her ? .075 : .055; for (const [n, sd] of [['Left', 1], ['Right', -1]]) {
      const w0 = 1 - clamp(this.arms[n].w), idle = w0 * (1 - this.actW) * (1 - s); if (w0 < .01) continue; const arm = this.B[n + 'Arm'], fore = this.B[n + 'ForeArm'], hand = this.B[n + 'Hand'], turn = (b, a) => { tq.setFromAxisAngle(F, -sd * a); this.worldQ(b, tq.multiply(b.getWorldQuaternion(tr))); };
      const S = arm.getWorldPosition(v2), up = fore.getWorldPosition(v3).sub(S), len = up.length(), uo = Math.atan2(up.dot(L) * sd, Math.max(.02, -up.dot(U))), low = ease(clamp((-up.dot(U) / len - .45) / .4)), clear = Math.asin(clamp((room - V().copy(S).sub(O).dot(L) * sd) / len, -.2, .6)); if (low < .01) continue; const a = (uo - clear) * (uo < clear ? w0 : idle); if (Math.abs(a) > .002) turn(arm, a * low);
      const E = fore.getWorldPosition(v2), k = hand.getWorldPosition(v1).sub(E), ho = hand.getWorldPosition(v3).sub(arm.getWorldPosition(v4)).dot(L) * sd, r = k.length(); if (k.y < 0) turn(fore, clamp((ho - by) / r, -.12, .40) * low * idle);
    }
  }
  /** Named arm poses, in body space: x left, y up from the chest, z forward. */
  static POSES = {
    crossed: { Left: [[-.045, -.135, .235], [.62, -.8, 0], [[-.9, .16, -.36], [.16, .95, .15]]], Right: [[.055, -.20, .205], [-.62, -.8, 0], [[.9, .16, -.32], [-.16, .95, .15]]] },
    hug: { Left: [[-.13, -.17, .20], [.5, -.8, .1], [[-.95, .1, -.05], [.1, .9, .35]]], Right: [[.10, -.30, .19], [-.5, -.8, .1], [[.95, .05, .1], [0, .9, .4]]] },
    neck: { Right: [[-.115, .155, -.035], [-.85, .1, .45], [[.85, .10, -.45], [.05, -1, 0]]] },
    brow: { Right: [[-.075, .20, .155], [-.75, -.45, .3], [[.45, .85, .02], [-.85, .45, .1]]] },
    mouth: { Left: [[.065, .085, .165], [.6, -.75, .2], [[-.42, .88, -.05], [.88, .42, .1]]] },
    hip: { Left: [[.215, -.36, .02], [.85, 0, -.55], [[-.45, -.55, .55], [-.1, .7, .65]]] },
    clasp: { Left: [[.035, -.37, .22], [.6, -.6, -.3], [[-.6, -.45, .6], [.1, .75, .6]]], Right: [[-.035, -.37, .235], [-.6, -.6, -.3], [[.6, -.45, .6], [-.1, .75, .6]]] },
    lapHold: { Left: [[.05, -.31, .30], [.6, -.5, -.2], [[-.6, -.2, .75], [.2, .8, .5]]], Right: [[-.05, -.31, .30], [-.6, -.5, -.2], [[.6, -.2, .75], [-.2, .8, .5]]] },
    chestHand: { Right: [[.015, -.07, .19], [-.7, -.65, .2], [[.92, .28, -.1], [-.28, .92, .2]]] },
  };
  reach(dt) {
    if (this.poseT > 0) { this.poseT -= dt; if (this.poseT <= 0) this.pose = null; } const S2 = this.B.Spine2, chest = S2.getWorldPosition(V()).addScaledVector(UP, .12), yaw = this.yaw, sc = this.leg / .82;
    const space = (a, o) => o.set(a[0], a[1], a[2]).multiplyScalar(sc).applyAxisAngle(UP, yaw), pz = Body.POSES[this.pose];
    for (const s of ['Left', 'Right']) {
      const A = this.arms[s], busy = this.held[s], g = !busy && pz?.[s]; let w = 0, k = 4.2;
      if (A.world) { w = A.worldW ?? 1; A.goal = A.world; A.p = space(s === 'Left' ? [.6, -.8, 0] : [-.6, -.8, 0], A.p || V()); A.R = A.aim ? this.handQ(s, A.aim[0], A.aim[1]) : null; k = 5; }
      else if (this.carried && s === 'Left') { w = 1; k = 3; A.goal = space([.27, -.62, .04], V()).add(chest); A.p = space([.8, -.5, -.6], A.p || V()); A.R = this.handQ(s, V(0, -1, 0), space([0, 0, 1], V())); }
      else if (busy) { const d = ease(busy.lift), sd = s === 'Left' ? 1 : -1, rest = this.sit > .5 ? [sd * .19, -.21, .30] : [sd * .16, -.17, .27]; w = 1; const m = this.mouthPos(v10), r = space(rest, V()).add(chest); r.y += Math.sin(this.time * .9 + this.w) * .006 + this.actW * Math.sin(this.time * 2.3) * .012; const sip = m.clone().add(space([sd * .075, -.075, .075], V())); A.goal = r.lerp(sip, d); A.p = space([sd * .75, -.7, -.1 + d * .5], A.p || V()); A.R = this.handQ(s, space([-sd * .62, .05 + d * .12, .75 - d * .35], V()), space([-.05 * sd, 1, -d * .5 + .05], V())); }
      else if (g) { w = 1; A.goal = space(g[0], V()).add(chest); if (this.pose === 'neck' || this.pose === 'brow' || this.pose === 'mouth') A.goal.add(this.B.Head.getWorldPosition(v10).sub(chest).sub(space([0, .24, .02], V())).multiplyScalar(.8)); A.p = space(g[1], A.p || V()); A.R = this.handQ(s, space(g[2][0], V()), space(g[2][1], V())); k = 3.4; }
      A.w = damp(A.w, w, w > A.w ? k : 3, dt); if (A.w < .004 || !A.goal) continue; A.cur ||= A.goal.clone(); if (A.w < .06) A.cur.copy(A.goal); const f = 1 - Math.exp(-9 * dt); A.cur.lerp(A.goal, f); const e = ease(clamp(A.w)); this.ik(this.B[s + 'Arm'], this.B[s + 'ForeArm'], this.B[s + 'Hand'], A.cur, A.p, e); if (A.R) { (A.rq ||= A.R.clone()).slerp(A.R, f); const h = this.B[s + 'Hand']; this.worldQ(h, h.getWorldQuaternion(Q()).slerp(A.rq, e)); }
    }
  }
  /** World rotation that points the fingers along f with the thumb side towards s. */
  handQ(side, f, s) { const H = this[side + 'Hand'], m = (f, s) => { const a = f.clone().normalize(), c = V().crossVectors(a, s).normalize(), b = V().crossVectors(c, a); return new T.Matrix4().makeBasis(a, b, c); }; return Q().setFromRotationMatrix(m(f, s).multiply(m(H.f, H.side).transpose())).multiply(this.GR[side + 'Hand']); }
  mouthPos(o) { this.B.Head.getWorldQuaternion(tq); tr.copy(this.GR.Head).invert(); tq.multiply(tr); return o.set(0, this.GP.LeftEye.y - .068 - this.GP.Head.y, this.GP.LeftEye.z + .022 - this.GP.Head.z).applyQuaternion(tq).add(this.B.Head.getWorldPosition(v1)); }
  palm(side, o) { const h = this.B[side + 'Hand'], H = this[side + 'Hand']; h.getWorldQuaternion(tq); tr.copy(this.GR[side + 'Hand']).invert(); tq.multiply(tr); return o.copy(H.f).multiplyScalar(.085).addScaledVector(H.n, .032).applyQuaternion(tq).add(h.getWorldPosition(v1)); }
  gaze(dt) {
    const L = this.look, head = this.B.Head, hp = head.getWorldPosition(v1).clone(); hp.y += .07; const hd = head.getWorldQuaternion(Q()).multiply(tr.copy(this.GR.Head).invert()), f = V(0, 0, 1).applyQuaternion(hd), cy = Math.atan2(f.x, f.z), cp = Math.asin(clamp(f.y, -1, 1)); let ty = cy, tp = cp, on = L.target ? L.w : 0;
    if (L.target) { const t = L.target.isVector3 ? L.target : L.target(this.gz); this.gz.copy(t); const d = v2.copy(this.gz).sub(hp), rel = clamp(wrap(Math.atan2(d.x, d.z) - this.yaw), -1.25, 1.25); ty = this.yaw + rel + (L.avoid ? Math.sign(L.avoid) * Math.min(.7, Math.abs(L.avoid)) : 0); tp = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -.6, .45) - Math.abs(L.avoid) * .35; }
    if (!L.init) { L.yaw = cy; L.pitch = cp; L.init = 1; } const ey = wrap(ty - L.yaw), dead = Math.abs(ey) < .10 && !L.avoid ? .25 : 1, K = 34 * dead; L.vy += (ey * K - L.vy * 10.5) * dt; L.vp += ((tp - L.pitch) * 30 - L.vp * 10) * dt; L.yaw = wrap(L.yaw + L.vy * dt); L.pitch += L.vp * dt; L.on = damp(L.on || 0, on, 4, dt);
    this.nodT = (this.nodT || 0) + dt; const nod = this.nod > 0 ? Math.sin(this.nodT * 9) * .085 * clamp(this.nod * 2) : 0, shk = this.shake > 0 ? Math.sin(this.nodT * 8) * .12 * clamp(this.shake * 2) : 0; this.nod = Math.max(0, this.nod - dt); this.shake = Math.max(0, this.shake - dt); const sp = this.speech ? Math.sin(this.time * 5.1 + this.w) * .016 + Math.sin(this.time * 2.3) * .022 : 0;
    const dy = wrap(L.yaw - cy) * .86 * L.on + shk, dp = (L.pitch - cp) * .8 * L.on - nod + sp, side = V(Math.cos(cy), 0, -Math.sin(cy)); for (const [n, k] of [['Neck', .42], ['Head', .58]]) { const b = this.B[n]; tq.setFromAxisAngle(UP, dy * k); tr.setFromAxisAngle(side, -dp * k); this.worldQ(b, tq.multiply(tr).multiply(b.getWorldQuaternion(Q()))); }
    // eyes: quick, small, never still
    L.sac -= dt; if (L.sac <= 0) { L.sac = rnd(.25, 1.4); const wide = this.wander || 0; L.sx = rnd(-1, 1) * (.018 + wide * .22); L.sy = rnd(-1, .7) * (.014 + wide * .1); if (Math.random() < .12) this.blink.next = 0; }
    const H = head.getWorldQuaternion(Q()).multiply(tr.copy(this.GR.Head).invert()), hi = H.clone().invert(); let mp = 0; for (const s of ['LeftEye', 'RightEye']) { const b = this.B[s]; let yw = 0, pt = 0; if (L.target) { v2.copy(this.gz).sub(b.getWorldPosition(v3)).applyQuaternion(hi); yw = Math.atan2(v2.x, v2.z); pt = Math.atan2(v2.y, Math.hypot(v2.x, v2.z)); if (L.avoid) { yw += L.avoid * .9; pt -= Math.abs(L.avoid) * .5; } } yw = clamp(yw + L.sx, -.55, .55); pt = clamp(pt + L.sy, -.42, .30); const E = this._e ||= {}; const e = E[s] ||= { y: 0, p: 0 }; const k = 1 - Math.exp(-38 * dt); e.y += (yw - e.y) * k; e.p += (pt - e.p) * k; mp = e.p; this.worldQ(b, H.clone().multiply(tq.setFromAxisAngle(UP, e.y)).multiply(tr.setFromAxisAngle(X, -e.p)).multiply(this.GR[s])); } this.eyePitch = mp;
  }
  hands(dt) {
    for (const s of ['Left', 'Right']) { const hold = this.held[s]; this.grip[s] = damp(this.grip[s], hold ? 1 : this.carried && s === 'Left' ? .95 : 0, 6, dt); }
    for (const c of this.curls) { const g = this.grip[c.s], hold = this.held[c.s], base = c.fn === 'Thumb' ? .20 : ({ Index: .30, Middle: .36, Ring: .42, Pinky: .46 })[c.fn] * (c.k === 1 ? .85 : 1.12), tight = hold ? (c.fn === 'Thumb' ? .30 : c.k === 1 ? .62 : .72) : (c.fn === 'Thumb' ? .5 : 1.25), a = mix(base + Math.sin(this.time * .7 + c.k + c.fn.length) * .03 + this.post.tense * .10, tight, g); tq.setFromAxisAngle(c.ax, a); if (c.sp) tq.premultiply(tr.setFromAxisAngle(this[c.s + 'Hand'].n, c.sp * (hold ? .5 : 1))); c.b.quaternion.copy(c.A).multiply(tq).multiply(c.G); }
    this.root.updateMatrixWorld(true); if (this.carried) { const c = this.carried, e = (c.k = Math.min(1, c.k + dt / .55)) ** 2 * (3 - 2 * c.k), y = c.r + wrap(this.yaw - c.r) * e; this.palm('Left', v2); v3.copy(c.grip).applyAxisAngle(UP, y); c.obj.rotation.y = y; v2.sub(v3).addScaledVector(UP, .012); c.obj.position.lerpVectors(c.p, v2, e); }
    for (const s of ['Left', 'Right']) { const h = this.held[s]; if (!h) continue; h.lift = damp(h.lift, h.liftTo || 0, 3.4, dt); this.palm(s, h.obj.position); const sd = s === 'Left' ? 1 : -1; tq.setFromAxisAngle(UP, this.yaw); h.obj.quaternion.copy(tq).multiply(tr.setFromEuler(te.set(-ease(h.lift) * .62, 0, sd * .06))); h.obj.position.addScaledVector(UP, -.045); }
  }
  /** Pick up something with a handle: it hangs from the left hand and turns with the body. `grip` is the handle in its own space. */
  carry(obj, grip) { this.carried = obj ? { obj, grip, k: 0, p: obj.position.clone(), r: obj.rotation.y } : null; }
  hold(side, obj) { this.held[side] = { obj, lift: 0, liftTo: 0 }; } drop(side) { const h = this.held[side]; delete this.held[side]; return h?.obj; }
  express(dt) {
    const F = this.face, N = this.faceNow, set = (k, v, r = 6) => { N[k] = damp(N[k] || 0, v, r, dt); }; const keys = new Set([...Object.keys(F), ...Object.keys(N)]); for (const k of keys) set(k, F[k] || 0, this.faceRate || 4.5);
    const b = this.blink; b.next -= dt; b.t += dt; if (b.next <= 0) { b.t = 0; b.dur = rnd(.13, .22); b.next = Math.random() < .12 ? .25 : rnd(1.8, 5.5) / (1 + this.post.tense * .8); } const bl = b.t < b.dur ? Math.sin(Math.PI * Math.min(1, b.t / b.dur)) ** .7 : 0;
    const out = { ...N }; const lid = clamp(-this.eyePitch * 1.1, 0, .5); out.eyeBlinkLeft = clamp((N.eyeBlinkLeft || 0) + bl + lid * .45); out.eyeBlinkRight = clamp((N.eyeBlinkRight || 0) + bl + lid * .45); out.eyeLookDownLeft = out.eyeLookDownRight = lid; out.eyeLookUpLeft = out.eyeLookUpRight = clamp(this.eyePitch * 1.6);
    // speech
    const T0 = {}; const sp = this.speech; if (sp) { sp.t += dt; const u = sp.t / sp.dur; if (u > 1.02) this.speech = null; else { for (const o of sp.track) { if (o.t1 < u - .03) continue; if (o.t0 > u + .03) break; const m = (o.t0 + o.t1) / 2, h = Math.max((o.t1 - o.t0) * .85, .018), k = clamp(1 - Math.abs(u - m) / h); if (k > 0) T0[o.v] = Math.max(T0[o.v] || 0, o.w * Math.min(1, k * 1.5)); } } }
    const loud = this.loud ?? 1; for (const v of VISEMES) { this.vis[v] = damp(this.vis[v] || 0, (T0[v] || 0) * loud, 20, dt); out['viseme_' + v] = this.vis[v] * .62; } const jaw = (this.vis.aa || 0) * .11 + (this.vis.O || 0) * .05 + (this.vis.E || 0) * .04; out.jawOpen = clamp((N.jawOpen || 0) + jaw);
    // shirts and sleeves sit differently on a hanging arm than on a raised one
    { const S = this.B.Spine2, iq = S.getWorldQuaternion(tq).multiply(tr.copy(this.GR.Spine2).invert()).invert(); for (const [n, sd] of [['Left', 1], ['Right', -1]]) { const d = this.B[n + 'ForeArm'].getWorldPosition(v1).sub(this.B[n + 'Arm'].getWorldPosition(v2)).applyQuaternion(iq).normalize(), r = this.armRest ||= Math.atan2(this.GP.LeftForeArm.x - this.GP.LeftArm.x, this.GP.LeftArm.y - this.GP.LeftForeArm.y); out['arm' + n] = clamp((r - Math.atan2(d.x * sd, Math.max(.001, -d.y))) / .70, 0, 1.1) * ease(clamp((-d.y - .1) / .6)); } }
    for (const m of this.morphs) { const d = m.morphTargetDictionary, w = m.morphTargetInfluences; for (const k in d) w[d[k]] = out[k] || 0; }
  }
}
const tq = Q(), tr = Q(), ts = Q(), te = new T.Euler(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), v6 = V(), v7 = V(), v8 = V(), v9 = V(), v10 = V();
