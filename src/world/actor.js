// Acting. Turns directions from the drama ("look hurt", "go to the window")
// into gaze, expression, gesture, walking and speech on a puppet.
import * as THREE from '../../vendor/three.module.min.js';
import { buildPuppet, reach } from './puppet.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = t => t * t * (3 - 2 * t);
const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

// brow: inner height, tilt (+ worried, - angry), raise. lid: openness. mouth: smile, wide, press.
const FACES = {
  flat:      { lid: .62 }, neutral: { lid: .66, smile: .05 },
  warm:      { smile: .55, lid: .60, raise: .12, wide: .1 }, bright: { smile: .85, lid: .76, raise: .35, wide: .25 },
  onair:     { smile: .75, lid: .70, raise: .30, wide: .2 }, dry: { smile: .15, skew: .8, lid: .50, raise: .1, uneven: .35 },
  laugh:     { smile: 1.05, lid: .40, raise: .25, wide: .45, open: .12 }, soft: { smile: .25, lid: .52, tilt: .30 },
  quiet:     { smile: -.05, lid: .50, tilt: .22 }, sad: { smile: -.65, lid: .45, tilt: .75, raise: .1 },
  hurt:      { smile: -.55, lid: .64, tilt: .85, raise: .25, press: .3 }, tense: { smile: -.25, lid: .70, tilt: -.25, press: .5 },
  sharp:     { smile: -.4, lid: .82, tilt: -.55, press: .2 }, angry: { smile: -.7, lid: .78, tilt: -1.0, raise: -.25, wide: .2 },
  cold:      { smile: -.30, lid: .46, tilt: -.35, press: .6 }, nervous: { smile: .1, lid: .88, tilt: .5, raise: .35, wide: .25, dart: 1 },
  pleading:  { smile: -.25, lid: .84, tilt: .95, raise: .35 }, tired: { smile: -.2, lid: .34, tilt: .2, raise: -.1 },
  suspicious:{ smile: -.15, lid: .42, tilt: -.3, uneven: .7, skew: -.5 }, confused: { smile: -.1, lid: .74, tilt: .3, uneven: .6, raise: .2 },
  shocked:   { smile: -.2, lid: 1.05, raise: .9, tilt: .3, open: .22 }, surprised: { lid: 1.0, raise: .8, open: .15, smile: .1 },
  afraid:    { smile: -.4, lid: 1.0, raise: .55, tilt: .9, dart: .8 }, touched: { smile: .4, lid: .58, tilt: .7, raise: .3 },
  relieved:  { smile: .4, lid: .45, tilt: .4, raise: .1 }, whisper: { lid: .78, raise: .3, tilt: .2 }, tape: {}, phone: {},
};
// Hand targets in chest space for the right hand (x mirrors for the left).
const REST = { nell: [.215, -.130, .075], dez: [.262, -.125, .060] };
const POSES = {
  rest: {}, crossed: { R: [-.110, .135, .175], L: [-.105, .170, .205], curl: .9 }, hips: { R: [.215, .015, .040], L: [.215, .015, .040], out: 1, curl: .8 },
  clasp: { R: [.025, .060, .205], L: [.022, .085, .210], curl: .7 }, pockets: { R: [.185, -.030, .085], L: [.185, -.030, .085], curl: .9 },
  desk: { R: [.200, .110, .300], L: [.200, .110, .300], curl: .25 }, mug: { R: [.115, .175, .235], mug: 1, curl: .75 },
  neck: { R: [.085, .505, -.040], curl: .5, out: 1 },
};
const GESTURES = {
  nod:       { d: 1.0, head: t => [Math.sin(t * 12) * .16 * (1 - t), 0, 0] }, shake: { d: 1.1, head: t => [0, Math.sin(t * 14) * .24 * (1 - t), 0] },
  hush:      { d: 2.4, R: [.012, .505, .205], curl: .15, point: 1 }, breathe: { d: 1.8, chest: t => [-.10 * Math.sin(t * 3.14), 0, 0], R: [.04, .27, .15], curl: .2 },
  touchhair: { d: 1.9, R: [.135, .610, .040], out: 1, curl: .5 }, laugh: { d: 1.8, chest: t => [.10 + Math.sin(t * 34) * .035 * (1 - t), 0, 0], head: t => [-.16 + Math.sin(t * 34) * .03, 0, .05], R: [.06, .22, .17] },
  rubneck:   { d: 2.3, R: [.075, .515, -.060], out: 1, curl: .6, head: () => [.18, .1, 0] }, throwhands: { d: 1.5, R: [.40, .36, .22], L: [.40, .36, .22], curl: .05 },
  point:     { d: 1.4, R: [.130, .280, .400], curl: .2, point: 1 }, shrug: { d: 1.5, R: [.285, .180, .235], L: [.285, .180, .235], curl: .05, lift: .035 },
  read:      { d: 6.0, R: [.055, .205, .270], L: [.055, .205, .270], curl: .55, head: () => [.30, 0, 0] }, dance: { d: 4.5, chest: t => [0, Math.sin(t * 26) * .13, Math.sin(t * 26) * .09], head: t => [Math.sin(t * 52) * .09, 0, 0], R: [.24, .20, .20], L: [.24, .20, .20], curl: .8 },
  kick:      { d: .9, kick: 1 }, wipe: { d: 2.2, R: [.055, .560, .160], curl: .7, head: () => [.12, 0, 0] }, hug: { d: 5.0, R: [.22, .30, .36], L: [.22, .30, .36], curl: .3, head: () => [.12, .3, .15] },
  talk1: { d: 1.3, R: [.215, .135, .270], curl: .15 }, talk2: { d: 1.5, R: [.245, .165, .245], L: [.245, .165, .245], curl: .15 }, talk3: { d: 1.2, L: [.205, .150, .280], curl: .2 },
  chop: { d: .9, R: [.150, .210, .330], curl: .1 }, heart: { d: 1.7, R: [-.030, .255, .165], curl: .3 }, glasses: { d: 1.5, R: [.055, .605, .175], curl: .5 }, cups: { d: 1.6, R: [.10, .455, .150], L: [.10, .455, .150], curl: .5 },
};
const TALK = { angry: ['chop', 'throwhands', 'point'], sharp: ['chop', 'point', 'talk2'], bright: ['talk2', 'talk1', 'talk3'], warm: ['talk1', 'talk3', 'heart'], sad: ['heart'], hurt: ['heart', 'talk1'], nervous: ['rubneck', 'talk2', 'talk1'], pleading: ['talk2', 'heart'], dry: ['shrug', 'talk1', 'talk3'], laugh: ['laugh'], tense: ['talk1', 'chop'], tired: ['shrug'], onair: ['talk1', 'talk3'] };

const VIS = c => /[ou]/.test(c) ? { p: .75, w: -.1, o: .75 } : /[aw]/.test(c) ? { p: 0, w: .15, o: 1 } : /[ei]/.test(c) ? { p: 0, w: .55, o: .6 } : /[bmp]/.test(c) ? { p: 0, w: 0, o: 0, m: 1 } : /[fv]/.test(c) ? { p: 0, w: .1, o: .15 } : /[qrsjzx]/.test(c) ? { p: .2, w: .2, o: .3 } : { p: 0, w: .1, o: .45 };

export class Actor {
  constructor(name, scene, world) {
    this.name = name; this.w = world; this.p = buildPuppet(name); scene.add(this.p.root);
    this.pos = V(0, 0, 0); this.yaw = 0; this.path = []; this.speed = 0; this.phase = 0; this.offstage = false;
    this.face = { ...FACES.neutral }; this.faceTo = FACES.neutral; this.baseFace = 'neutral';
    this.gaze = null; this.gazeUntil = 0; this.lookYaw = 0; this.lookPitch = 0; this.eyeYaw = 0; this.eyePitch = 0;
    this.pose = 'rest'; this.gest = null; this.blink = 0; this.nextBlink = 2; this.t = Math.random() * 10; this.seed = Math.random() * 100;
    this.hands = { R: V(...REST[name]), L: V(...REST[name]) }; this.curl = .35; this.lift = 0; this.speech = null; this.sway = 0; this.fidget = 4;
    this.stepAcc = 0; this.sinceTalkGesture = 0; this.mood = 'neutral'; this.accum = 0; this.jit = V(0, 0, 0);
  }
  setFace(m) { this.baseFace = FACES[m] ? m : 'neutral'; this.faceTo = FACES[this.baseFace]; this.mood = m; }
  gesture(g) { if (GESTURES[g]) this.gest = { g: GESTURES[g], name: g, t: 0, side: 1 }; }
  look(target, dur = 5) { this.gaze = target; this.gazeUntil = this.t + dur; }
  say(text, mood, dur, env) {
    this.speech = { text: text.toLowerCase().replace(/[^a-z .,?!]/g, ''), mood, dur, env, t: 0 }; if (FACES[mood] && !['tape', 'phone'].includes(mood)) { this.faceTo = FACES[mood]; this.mood = mood; } this.sinceTalkGesture = .9 - Math.random() * .5;
    if (['angry', 'sharp', 'cold'].includes(mood) && this.pose === 'mug') this.pose = 'rest';
  }
  cut() { this.speech = null; }
  get speaking() { return !!this.speech; }

  goto(target, face) { this.goal = { p: target.clone(), face }; this.path = this.w.findPath(this.pos, target); this.pose = 'rest'; }
  arrive() { const g = this.goal; this.goal = null; if (g?.face != null) this.faceYaw = g.face; g?.then?.(); this.pose = g?.pose || 'rest'; }
  headPos(out = V(0, 0, 0)) { return out.set(this.pos.x, 1.56 * this.p.spec.height, this.pos.z); }

  update(dt) {
    this.t += dt; const p = this.p, st = this.w;
    // ---- walking ----
    let moving = false;
    if (this.path.length) {
      const n = this.path[0], dx = n.x - this.pos.x, dz = n.z - this.pos.z, d = Math.hypot(dx, dz);
      const vmax = this.w.tension > 60 ? 1.55 : 1.15; this.speed = lerp(this.speed, d < .35 && this.path.length === 1 ? .5 : vmax, 1 - Math.exp(-dt * 5));
      const block = st.blocked(this, dx / (d || 1), dz / (d || 1)); if (block) this.speed *= Math.exp(-dt * 7);
      const s = Math.min(d, this.speed * dt); if (d > .02) { this.pos.x += dx / d * s; this.pos.z += dz / d * s; this.yaw += wrap(Math.atan2(dx, dz) - this.yaw) * (1 - Math.exp(-dt * 7)); }
      if (d - s < .06) { this.path.shift(); if (!this.path.length) this.arrive(); }
      moving = this.speed > .1; this.phase += this.speed * dt * 4.7; this.stepAcc += s; if (this.stepAcc > .66) { this.stepAcc = 0; st.onStep?.(this); }
      if (block) { this.stuck = (this.stuck || 0) + dt; if (this.stuck > 2.5) { this.path = []; this.stuck = 0; this.arrive(); } } else this.stuck = 0;
    } else { this.speed *= Math.exp(-dt * 8); if (this.goal) this.arrive(); }
    this.walk = lerp(this.walk || 0, moving ? 1 : 0, 1 - Math.exp(-dt * 8));

    // ---- where to look ----
    let tgt = this.gaze && this.t < this.gazeUntil ? st.resolve(this.gaze, this) : null;
    if (!tgt) tgt = st.socialGaze(this);
    const eye = this.headPos(); let wy = 0, wp = 0;
    if (tgt) { const dx = tgt.x - eye.x, dy = tgt.y - eye.y, dz = tgt.z - eye.z; const abs = Math.atan2(dx, dz); wy = wrap(abs - this.yaw); wp = -Math.atan2(dy, Math.hypot(dx, dz));
      if (!moving) { const over = Math.abs(wy) - .72; if (over > 0) { this.yaw += Math.sign(wy) * Math.min(over, 2.2 * dt); this.turning = 1; } else this.turning = 0;
        // Close to the player, cheat out: turn the head to the other person but never show a whole back.
        const P = st.player?.pos, px = P ? P.x - this.pos.x : 0, pz = P ? P.z - this.pos.z : 0; if (P && Math.hypot(px, pz) < 2.4 && !this.goal?.away) { const py = wrap(Math.atan2(px, pz) - this.yaw), o2 = Math.abs(py) - 1.15; if (o2 > 0) this.yaw += Math.sign(py) * Math.min(o2, 2.8 * dt); }
        if (this.faceYaw != null && Math.abs(wy) < .5) { this.yaw += wrap(this.faceYaw - this.yaw) * (1 - Math.exp(-dt * .8)); } } }
    this.lookYaw = lerp(this.lookYaw, clamp(wy * .78, -1.0, 1.0), 1 - Math.exp(-dt * 5.5)); this.lookPitch = lerp(this.lookPitch, clamp(wp * .7, -.45, .5), 1 - Math.exp(-dt * 5.5));
    this.nextDart = (this.nextDart || 1) - dt; if (this.nextDart < 0) { const k = .05 + (this.face.dart || 0) * .22; this.dart = [(Math.random() - .5) * k * 2, (Math.random() - .5) * k]; this.nextDart = .5 + Math.random() * (this.face.dart ? .7 : 2.2); }
    this.eyeYaw = lerp(this.eyeYaw, clamp(wy - this.lookYaw + (this.dart?.[0] || 0), -.62, .62), 1 - Math.exp(-dt * 22)); this.eyePitch = lerp(this.eyePitch, clamp(wp - this.lookPitch + (this.dart?.[1] || 0), -.35, .4), 1 - Math.exp(-dt * 22));

    // ---- face ----
    if (this.speech) { this.speech.t += dt; if (this.speech.t > this.speech.dur) { this.speech = null; this.after = 1.6; } } else if (this.after > 0) { this.after -= dt; if (this.after <= 0) this.faceTo = FACES[this.baseFace] || FACES.neutral; }
    for (const k of ['smile', 'wide', 'press', 'lid', 'tilt', 'raise', 'uneven', 'skew', 'open', 'dart']) this.face[k] = lerp(this.face[k] || 0, this.faceTo[k] || (k === 'lid' ? .64 : 0), 1 - Math.exp(-dt * 7));
    this.nextBlink -= dt; if (this.nextBlink < 0) { this.blink = 1; this.nextBlink = 1.6 + Math.random() * 3.6 - (this.face.dart || 0); } this.blink = Math.max(0, this.blink - dt * 6.5);

    // ---- gestures ----
    this.sinceTalkGesture += dt;
    if (this.speech && !this.gest && this.sinceTalkGesture > 1.5 && this.speech.dur - this.speech.t > .9) { const l = TALK[this.speech.mood] || ['talk1', 'talk3']; if (Math.random() < .75) { this.gesture(l[Math.floor(Math.random() * l.length)]); this.gest.side = Math.random() < .5 ? -1 : 1; } this.sinceTalkGesture = 0; }
    if (!this.speech && !this.gest && !moving && (this.fidget -= dt) < 0) { this.fidget = 7 + Math.random() * 11; const T = st.tension, r = Math.random(); if (r < .35) this.pose = T > 45 ? 'crossed' : this.name === 'nell' ? 'clasp' : 'pockets'; else if (r < .5) this.pose = T > 30 ? 'hips' : 'rest'; else if (r < .68) this.gesture(this.name === 'nell' ? 'glasses' : 'cups'); else if (r < .8 && T < 55) this.pose = 'mug'; else this.pose = 'rest'; }
    if (this.gest) { this.gest.t += dt; if (this.gest.t > this.gest.g.d) this.gest = null; }

    // Stop-motion: the puppet itself only moves twelve times a second.
    this.accum += dt; const step = st.smooth ? 0 : 1 / 12; if (this.accum < step) return; const adt = Math.max(dt, this.accum); this.accum = 0; this.#apply(adt);
  }

  #apply(dt) {
    const p = this.p, t = this.t, k = 1 - Math.exp(-dt * 8.5), gz = this.gest, w = this.walk, boil = this.w.smooth ? 0 : 1;
    p.root.visible = !this.offstage; p.root.position.set(this.pos.x, 0, this.pos.z); p.root.rotation.y = this.yaw;
    const env = gz ? ease(clamp(Math.min(gz.t / .30, (gz.g.d - gz.t) / .35), 0, 1)) : 0, gt = gz ? gz.t / gz.g.d : 0;
    const breath = Math.sin(t * 1.7 + this.seed), sw = Math.sin(t * .43 + this.seed) * (1 - w);
    const bob = Math.abs(Math.sin(this.phase)) * .026 * w;
    p.pelvis.position.set(sw * .016, .926 - .010 * w + bob - .006 * Math.abs(sw), 0); p.pelvis.rotation.set(0, Math.sin(this.phase) * .10 * w, sw * .03);
    const slump = ({ sad: .13, tired: .15, hurt: .07, cold: -.04, angry: .08, afraid: -.05, bright: -.05, onair: -.04 }[this.mood] || 0);
    this.slump = lerp(this.slump || 0, slump, k * .5);
    const ch = gz?.g.chest ? gz.g.chest(gt) : [0, 0, 0];
    p.chest.rotation.set(this.slump + breath * .010 + .05 * w + ch[0] * env, this.lookYaw * .22 - Math.sin(this.phase) * .16 * w + ch[1] * env, -sw * .035 + ch[2] * env);
    p.chest.scale.set(1 + breath * .006, 1, 1 + breath * .012);
    const hd = gz?.g.head ? gz.g.head(gt) : [0, 0, 0], sp = this.speech, tk = sp ? Math.sin(t * 5.3 + this.seed) * .035 : 0;
    p.neck.rotation.set(this.lookPitch * .35 - this.slump * .4 + tk * .5, this.lookYaw * .30, 0);
    p.head.rotation.set(this.lookPitch * .65 + tk + hd[0] * env + (Math.random() - .5) * .006 * boil, this.lookYaw * .48 + hd[1] * env, Math.sin(t * .37 + this.seed * 2) * .035 + this.face.uneven * .07 + hd[2] * env + (Math.random() - .5) * .006 * boil);

    // hands
    const rest = REST[this.name], pose = POSES[this.pose] || POSES.rest, wide = this.name === 'dez' ? 1.10 : 1;
    p.arms.forEach((a, i) => {
      const side = i === 0 ? 'L' : 'R'; let T = pose[side] || rest, curl = pose[side] ? pose.curl : .38, out = pose[side] && pose.out ? 1 : 0;
      const goal = V(T[0] * wide, T[1], T[2]); if (!pose[side]) { goal.z += Math.sin(this.phase + (i ? 0 : Math.PI)) * .17 * w; goal.y += .03 * w + breath * .003; }
      if (gz) { const flip = gz.side === -1 && !(gz.g.R && gz.g.L), G = gz.g[flip ? (side === 'R' ? 'L' : 'R') : side]; if (G) { goal.lerp(V(G[0] * wide, G[1], G[2]), env); curl = lerp(curl, gz.g.curl ?? .3, env); out = Math.max(out, gz.g.out ? env : 0); if (sp) { goal.y += Math.sin(t * 7 + i) * .013 * env; goal.x += Math.sin(t * 5.1 + i * 2) * .012 * env; } } }
      const h = this.hands[side]; h.lerp(goal, 1 - Math.exp(-dt * 10));
      const S = a.sh.clone(); if (gz?.g.lift) S.y += gz.g.lift * env; S.y += this.slump * -.05;
      const T3 = V(h.x * a.sd, h.y, h.z), E = reach(a, S, T3, p.L[0], p.L[1], V(a.sd * (.55 + out * 1.4), -.35, -1 + out * .5));
      a.hand.position.copy(E); a.hand.quaternion.copy(a.lo.quaternion); if (h.y > .02) a.hand.rotateY(a.sd * -.9 * clamp(h.y * 4, 0, 1));
      a.c = lerp(a.c ?? .35, curl, k); a.hand.curl(a.c); if (gz?.g.point && a.sd === gz.side * 1 && env > .4) { a.hand.fingers[a.sd > 0 ? 0 : 3].rotation.x = -.05; a.hand.fingers[a.sd > 0 ? 0 : 3].tip.rotation.x = -.05; for (let q = 0; q < 4; q++) if (q !== (a.sd > 0 ? 0 : 3)) { a.hand.fingers[q].rotation.x = -1.25; a.hand.fingers[q].tip.rotation.x = -1.4; } }
    });
    p.mug.visible = this.pose === 'mug' && !gz && !w;
    // feet
    p.legs.forEach((l, i) => {
      const ph = this.phase + (i ? Math.PI : 0), kick = gz?.g.kick && i === 0 ? Math.sin(Math.min(1, gt * 1.4) * Math.PI) : 0;
      const F = V(l.hip.x * 1.12, .053 - p.pelvis.position.y + Math.max(0, Math.cos(ph)) * .085 * w + kick * .16, Math.sin(ph) * .235 * w + kick * .34 + .004);
      const E = reach(l, l.hip, F, p.K[0], p.K[1], V(l.sd * .12, 0, 1)); l.foot.position.copy(E); l.foot.rotation.set(-Math.cos(ph) * .35 * w - kick * .4, l.sd * .14, 0);
    });

    // face
    const f = this.face, bl = this.blink > 0 ? Math.sin(clamp(this.blink, 0, 1) * Math.PI) : 0;
    p.face.eyes.forEach(e => e.rotation.set(this.eyePitch, this.eyeYaw, 0));
    p.face.lids.forEach(l => { const o = clamp(f.lid - (l.sd > 0 ? f.uneven * .1 : 0) + this.eyePitch * -.25, 0, 1.1) * (1 - bl); l.up.rotation.x = lerp(.34, -.92, o); l.lo.rotation.x = lerp(.28, -.0, 0) + lerp(0, .42, clamp(o * 1.1, 0, 1)) - Math.max(0, f.smile) * .16; l.up.rotation.z = l.sd * f.tilt * -.13; });
    p.face.brows.forEach(b => { const u = b.userData; b.position.y = u.y + f.raise * .013 + (u.sd > 0 ? f.uneven * .010 : -f.uneven * .003) - Math.max(0, -f.tilt) * .006; b.position.x = u.x - u.sd * Math.max(0, -f.tilt) * .005; b.rotation.z = u.sd * -f.tilt * .34 * 1; b.position.z = u.z + .001; });
    let open = f.open, wd = f.wide, pk = 0, press = f.press;
    if (sp) {
      const q = clamp(sp.t / sp.dur, 0, .999), c = sp.text[Math.floor(q * sp.text.length)] || ' ', v = VIS(c), e = sp.env ? (sp.env.charCodeAt(Math.min(sp.env.length - 1, Math.floor(sp.t * 25))) - 65) / 25 : (c === ' ' ? .1 : .75);
      const gain = ['angry', 'sharp', 'laugh'].includes(sp.mood) ? 1.2 : ['quiet', 'soft', 'whisper', 'sad'].includes(sp.mood) ? .72 : 1;
      open = clamp(.06 + e * v.o * .85 * gain, 0, 1.1); if (v.m) open = 0; pk = v.p * Math.min(1, e * 1.6); wd = f.wide * .5 + v.w * e; press = v.m ? .5 : 0;
    }
    this.mo = lerp(this.mo || 0, open, .72); this.mp = lerp(this.mp || 0, pk, .6); this.mw = lerp(this.mw || 0, wd, .5);
    p.mouth.set({ open: this.mo, wide: this.mw, smile: f.smile * (sp ? .7 : 1), pucker: this.mp, skew: f.skew, press });
  }
}
export { FACES, GESTURES };
