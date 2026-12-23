// A person: one skinned mesh, animated in layers. Captured locomotion is stretched to the real speed and
// planted with leg IK; the arms take a weapon stance; the spine turns until the barrel points where it
// should; springs carry recoil and pain. Dying hands everything to the ragdoll.
import * as THREE from 'three';
import { surface } from '../render/surface.js';
import { assets } from '../core/assets.js';
import { Pose, PoseTex, loadBody, loadSet, B, NB, ROOT, qmul, qinv, qrot, qaxis, qfromto, nlerp, subtree } from './skeleton.js';
import { Ragdoll } from '../physics/ragdoll.js';
import { WorldGun, loadGuns, gunReady, HOLD } from './guns.js';
import { clamp, lerp, damp, smooth, Spring, Spring3, fbm1, rand, rayCapsule, wrapAngle } from '../core/math.js';

const FDECL = `uniform vec4 uW[8]; uniform vec4 uLook, uTone; uniform vec3 uEyeL, uEyeR;`;
const FSURF = /* glsl */ `{ float head = vCol.r, hue = smoothstep(0.012, 0.05, alb.r - alb.b) * smoothstep(1.05, 1.28, alb.r / max(alb.g, 0.004)); cls = 1.0; sss = max(head * smoothstep(0.03, 0.075, alb.r), vCol.a * hue); metal *= 0.0; rough = mix(clamp(rough * 0.6 + 0.42, 0.5, 1.0), clamp(rough + 0.08, 0.5, 0.8), sss); alb = mix(alb * uTone.rgb + 0.007, mix(vec3(lum(alb)), alb, 0.82), sss);
  float bn = vnoise(vB.xy * 31.0 + vB.zz * 23.0), bm = vnoise(vB.zy * 9.0 + vB.xx * 7.0 + uLook.w);
  if (uLook.x > 0.0) { // what the halls make of people: bloodless skin, tar where the eyes were
    float l = lum(alb); alb = mix(alb, vec3(l) * vec3(0.94, 0.96, 0.86) * 1.05, sss * 0.86 * uLook.x); float mould = smoothstep(0.52, 0.80, bm * 0.7 + bn * 0.42); alb = mix(alb, vec3(0.020, 0.018, 0.012), mould * 0.75 * uLook.x * (0.35 + 0.65 * sss));
    vec3 dl = (vB - uEyeL) * vec3(1.0, 1.15, 0.7), dr = (vB - uEyeR) * vec3(1.0, 1.15, 0.7); float el = length(dl), er = length(dr), e = min(el, er), so = (1.0 - smoothstep(0.013, 0.031, e + (bn - 0.5) * 0.016)) * head; float tr = 0.0; for (int i = 0; i < 2; i++) { vec3 q = i == 0 ? vB - uEyeL : vB - uEyeR; float w = 0.0035 + 0.0035 * bn, x = abs(q.x - (vnoise(vec2(q.y * 55.0, float(i) * 7.0 + uLook.w)) - 0.5) * 0.012); tr = max(tr, (1.0 - smoothstep(w, w * 2.0, x)) * smoothstep(-0.135, -0.02, q.y) * step(q.y, 0.005)); } tr *= head * step(0.0, vB.z - uEyeL.z + 0.06); float tar = sat((so + tr * 0.85) * uLook.x); alb = mix(alb, vec3(0.0035, 0.003, 0.003), tar); rough = mix(rough, 0.14, tar); sss *= 1.0 - tar;
    if (e < 0.0042 && uLook.z > 0.0) { alb = vec3(1.0, 0.86, 0.60); emis = uLook.z; cls = 2.0; } }
  { float d = smoothstep(0.45, 0.85, bm + (0.55 - vB.y) * 0.22) * uLook.y; alb = mix(alb, alb * vec3(0.55, 0.47, 0.36) + vec3(0.006, 0.005, 0.003), d * (1.0 - sss * 0.5)); rough = mix(rough, 0.93, d * 0.6); }
  float bl = 0.0, ho = 0.0; for (int i = 0; i < 8; i++) { float r = uW[i].w; if (r <= 0.0) continue; vec3 d = vB - uW[i].xyz; float down = d.y < 0.0 ? 0.55 : 1.0, q = length(d * vec3(1.0, down, 1.0)) / r; bl = max(bl, 1.0 - smoothstep(0.42, 1.0, q + (bn - 0.5) * 0.65 + (bm - 0.5) * 0.35)); ho = max(ho, 1.0 - smoothstep(0.0055, 0.0105, length(d) + (bn - 0.5) * 0.003)); }
  if (bl > 0.0) { alb = mix(alb, mix(vec3(0.105, 0.0045, 0.0035), vec3(0.045, 0.002, 0.002), bn), bl * 0.94); rough = mix(rough, 0.24, bl * 0.8); sss *= 1.0 - bl; if (cls < 1.5) emis = 0.0; } alb = mix(alb, vec3(0.012, 0.0, 0.0), ho); }`;

// limb tables: [zone, from, to, radius, ragdoll part, bone that owns the wound]
const HITS = [['head', 'Head', '*', 0.105, 2, 'Head'], ['neck', 'Neck', 'Head', 0.062, 2, 'Neck'], ['chest', 'Spine2', 'Neck', 0.155, 1, 'Spine2'], ['chest', 'Spine1', 'Spine2', 0.15, 1, 'Spine1'], ['abdomen', 'Spine', 'Spine1', 0.14, 0, 'Spine'], ['pelvis', 'L_Thigh', 'R_Thigh', 0.115, 0, 'Pelvis'],
  ['uparm', 'R_UpperArm', 'R_Forearm', 0.055, 3, 'R_UpperArm'], ['uparm', 'L_UpperArm', 'L_Forearm', 0.055, 4, 'L_UpperArm'], ['forearm', 'R_Forearm', 'R_Hand', 0.046, 5, 'R_Forearm'], ['forearm', 'L_Forearm', 'L_Hand', 0.046, 6, 'L_Forearm'], ['hand', 'R_Hand', 'R_Finger21', 0.045, 5, 'R_Hand'], ['hand', 'L_Hand', 'L_Finger21', 0.045, 6, 'L_Hand'],
  ['thigh', 'R_Thigh', 'R_Calf', 0.085, 7, 'R_Thigh'], ['thigh', 'L_Thigh', 'L_Calf', 0.085, 8, 'L_Thigh'], ['shin', 'R_Calf', 'R_Foot', 0.06, 9, 'R_Calf'], ['shin', 'L_Calf', 'L_Foot', 0.06, 10, 'L_Calf'], ['foot', 'R_Foot', 'R_Toe0', 0.055, 11, 'R_Foot'], ['foot', 'L_Foot', 'L_Toe0', 0.055, 12, 'L_Foot']];
export const ZONE = { head: 3.6, neck: 2.6, chest: 1.2, abdomen: 1, pelvis: 0.9, uparm: 0.55, forearm: 0.45, hand: 0.35, thigh: 0.7, shin: 0.5, foot: 0.35 };

const mats = new Map(), DIR = { f: [0, 1], b: [0, -1], l: [1, 0], r: [-1, 0] }, LOCO = ['walk_f', 'walk_b', 'walk_l', 'walk_r', 'run_f', 'run_b', 'run_l', 'run_r'];
const q0 = new Float32Array(4), q1 = new Float32Array(4), q2 = new Float32Array(4), v0 = new Float32Array(3), v1 = new Float32Array(3), v2 = new Float32Array(3), fq = new Float32Array(8), cq = new Float32Array(8), ft = new Float32Array(6);

function material(id) {
  let m = mats.get(id); if (m) return m; m = surface({ name: 'person', skinned: true, side: THREE.DoubleSide, defines: { VCOLOR: 1, ALPHATEST: 1, WOUNDS: 1 }, code: { fdecl: FDECL, fsurf: FSURF }, uniforms: { uW: { value: null }, uLook: { value: null }, uTone: { value: null }, uEyeL: { value: null }, uEyeR: { value: null } } }); m.ready = assets.sheet('char/' + id, { mask: true, aniso: 4 }).then((t) => { m.uniforms.uMap.value = t.a; m.uniforms.uNra.value = t.n; }); mats.set(id, m); return m;
}
// hands get their own mask in the unused colour channel
function maskHands(body) {
  if (body.masked) return; body.masked = true; const g = body.geo, C = g.attributes.color, J = g.attributes.skinIndex, W = g.attributes.skinWeight, n = C.count, o = new Uint8Array(n * 4), hand = new Uint8Array(NB); for (const h of ['L_Hand', 'R_Hand']) { hand[B[h]] = 1; for (const b of subtree(B[h])) hand[b] = 1; } for (let i = 0; i < n; i++) { let w = 0; for (let k = 0; k < 4; k++) if (hand[body.map[J.getComponent(i, k)]]) w += W.getComponent(i, k); o[i * 4] = C.getX(i) * 255; o[i * 4 + 1] = C.getY(i) * 255; o[i * 4 + 2] = C.getZ(i) * 255; o[i * 4 + 3] = clamp(w) * 255; } g.setAttribute('color', new THREE.BufferAttribute(o, 4, true)); g.computeBoundingSphere();
}
// where in each gait the left foot reaches furthest: gaits are blended in step
function prep(set, body) {
  if (set._ok) return; const P = new Pose(body), L = B.L_Foot * 3, R = B.R_Foot * 3; for (const k of LOCO) { const c = set[k]; if (!c) continue; const d = DIR[k.slice(-1)]; let best = -1e9; for (let f = 0; f < c.n; f++) { P.begin(); P.add(c, f / (c.n - 1), 1); P.end(); P.fk(); const v = (P.wp[L] - P.wp[R]) * d[0] + (P.wp[L + 2] - P.wp[R + 2]) * d[1]; if (v > best) { best = v; c.u0 = f / (c.n - 1); } } } set._ok = true;
}
// ---- hands ----------------------------------------------------------------------------------------------
// Each hand gets a frame of its own: along the fingers, out of the palm, and the axis the fingers curl about.
const basisQ = (F, N, o) => { let [fx, fy, fz] = F, [nx, ny, nz] = N, l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l; const d = nx * fx + ny * fy + nz * fz; nx -= fx * d; ny -= fy * d; nz -= fz * d; l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; _m.makeBasis(_r.set(fx, fy, fz), _u.set(nx, ny, nz), _f.set(fy * nz - fz * ny, fz * nx - fx * nz, fx * ny - fy * nx)); _q.setFromRotationMatrix(_m); o[0] = _q.x; o[1] = _q.y; o[2] = _q.z; o[3] = _q.w; return o; };
function handsOf(body) {
  if (body.hands) return body.hands; const p = body.bp, bq = body.bq, H = (body.hands = {}); for (const s of ['L', 'R']) {
    const h = B[s + '_Hand'], P = (n) => { const b = B[s + '_' + n] * 3; return [p[b], p[b + 1], p[b + 2]]; }, w = P('Hand'), i = P('Finger1'), m = P('Finger2'), r = P('Finger3'), l = P('Finger4'); const F = [0, 1, 2].map((k) => (m[k] + r[k]) / 2 - w[k]), A = [0, 1, 2].map((k) => i[k] - l[k]), c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const N = s === 'R' ? c(A, F) : c(F, A), len = Math.hypot(...F), iq = new Float32Array(4), fq0 = new Float32Array(4), loc = new Float32Array(4); qinv(iq, 0, bq, h * 4); basisQ(F, N, fq0); qmul(loc, 0, iq, 0, fq0, 0);
    const nn = Math.hypot(...N), palm = new Float32Array(3); qrot(palm, 0, iq, 0, F[0] * 0.74 + (N[0] / nn) * 0.012, F[1] * 0.74 + (N[1] / nn) * 0.012, F[2] * 0.74 + (N[2] / nn) * 0.012); const ax = c(F, N), an = Math.hypot(...ax), fl = Math.hypot(...F), bend = [], v = new Float32Array(3), q = new Float32Array(4); for (let f = 0; f < 5; f++) for (let j = 0; j < 3; j++) { const b = B[`${s}_Finger${f}${j || ''}`]; if (b === undefined) continue; qinv(q, 0, bq, b * 4); let d = ax.map((x) => x / an); if (f === 0) d = j === 0 ? F.map((x, k) => (x / fl) * (s === 'R' ? -1 : 1) * 0.8 + d[k] * 0.5) : F.map((x, k) => (x / fl) * (s === 'R' ? -1 : 1) * 0.85 + d[k] * 0.45); const dn = Math.hypot(...d); qrot(v, 0, q, 0, d[0] / dn, d[1] / dn, d[2] / dn); bend.push({ b, f, j, x: v[0], y: v[1], z: v[2], q: body.lq.slice(b * 4, b * 4 + 4) }); } qinv(iq, 0, loc, 0); H[s] = { inv: iq, palm, bend, len }; }
  return H;
}
// finger curls in degrees: thumb, index, middle, ring, little; three joints each
const GRIPS = { trigger: [[28, 18, 22], [18, 38, 22], [62, 72, 40], [64, 74, 42], [66, 74, 42]], fore: [[4, 12, 16], [30, 38, 24], [36, 42, 28], [40, 44, 30], [44, 46, 30]], wrap: [[10, 10, 14], [50, 62, 34], [54, 64, 36], [58, 66, 38], [60, 66, 38]], claw: [[14, 22, 30], [6, 44, 34], [10, 48, 36], [14, 50, 38], [20, 50, 36]], rest: [[8, 10, 12], [14, 18, 12], [18, 22, 14], [22, 26, 16], [26, 28, 16]], fist: [[34, 30, 30], [74, 86, 50], [78, 88, 52], [80, 88, 52], [82, 88, 52]] };
function curl(P, body, s, name, w = 1, k = 1) { const G = GRIPS[name], L = P.lq; for (const e of handsOf(body)[s].bend) { qaxis(q0, e.x, e.y, e.z, G[e.f][e.j] * k * 0.0174533); qmul(q1, 0, e.q, 0, q0, 0); nlerp(L, e.b * 4, L, e.b * 4, q1, 0, w); } }
const holds = new Map();
// where both hand bones sit in the weapon's frame (x right, y up, -z towards the muzzle)
function holdOf(body, key) {
  const id = key + body.id; let h = holds.get(id); if (h) return h; const H = HOLD[key], S = handsOf(body), one = (s, F, N, at, off) => { const q = new Float32Array(4), o = new Float32Array(4), v = new Float32Array(3), p = new Float32Array(3); basisQ(F, N, q); const n = Math.hypot(...N); qmul(o, 0, q, 0, S[s].inv, 0); qrot(v, 0, o, 0, S[s].palm[0], S[s].palm[1], S[s].palm[2]); for (let k = 0; k < 3; k++) p[k] = at[k] - (N[k] / n) * off - v[k]; return [o, p]; };
  const rk = (H.rake || 16) * 0.0174533, R = one('R', [0.20, -Math.sin(rk), -Math.cos(rk)], [-1, 0, -0.20], H.grip, H.short ? 0.016 : 0.02), L = H.short ? one('L', [0.42, -0.42, -0.80], [0.92, 0.10, 0.42], [H.grip[0], H.grip[1] - 0.012, H.grip[2] - 0.022], 0.040) : one('L', [0.62, 0.05, -0.78], [0.42, 0.90, 0.20], H.fore, H.fr || 0.03); h = { rq: R[0], rp: R[1], lq: L[0], lp: L[1] }; holds.set(id, h); return h;
}

export class Character {
  static async make(G, id, o = {}) { const [body, set, base] = await Promise.all([loadBody(id), loadSet(o.set || 'armed').then((s) => s), loadSet('armed'), loadGuns()]); prep(set, body); prep(base, body); maskHands(body); await Promise.all([material(id).ready, o.gun && gunReady(o.gun)]); return new Character(G, body, set, base, o); }
  constructor(G, body, set, base, o) {
    this.g = G; this.R = G.R; this.body = body; this.set = set; this.base = base; this.s = o.scale || 1; this.tough = o.tough || 1; const P = (this.pose = new Pose(body)); P.s = this.s; this.last = { wp: new Float32Array(NB * 3), wq: new Float32Array(NB * 4) }; this.tex = new PoseTex(body);
    const m = (this.mesh = new THREE.SkinnedMesh(body.geo, material(body.id))); m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.bindMode = 'detached'; m.bind(this.tex.sk, body.bindMatrix); m.frustumCulled = false; this.wounds = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)); this.wr = new Float32Array(8); this.wn = 0; this.look4 = new THREE.Vector4(o.sick || 0, o.dirt ?? 0.35, o.glint || 0, rand(0, 50)); this.tone = new THREE.Vector4(...(o.tone || [1, 1, 1]), 1); const E = (n) => new THREE.Vector3(body.bp[B[n] * 3], body.bp[B[n] * 3 + 1], body.bp[B[n] * 3 + 2] + 0.006); this.eyes = [E('LEye'), E('REye')];
    m.onBeforeRender = (r, s, c, g, mat) => { const u = mat.uniforms; u.uPrevBones.value = this.tex.prev; u.uW.value = this.wounds; u.uLook.value = this.look4; u.uTone.value = this.tone; u.uEyeL.value = this.eyes[0]; u.uEyeR.value = this.eyes[1]; mat.uniformsNeedUpdate = true; }; this.R.scene.add(m);
    this.cast = { mesh: m, x: 0, y: 1, z: 0, r: 1.1, dynamic: true }; this.R.shadows.add(this.cast); this.x = this.y = this.z = 0; this.yaw = 0; this.vx = this.vz = 0; this.ph = Math.random(); this.t = Math.random() * 20; this.wd = { f: 1, b: 0, l: 0, r: 0 }; this.mv = 0; this.run = 0; this.crouch = 0; this.crouchT = 0; this.aimW = 0; this.aimT = 0; this.aim = [0, 1.4, 5]; this.look = null; this.lookD = [0, 0, 1]; this.lean = 0; this.leanT = 0; this.kickS = new Spring(260, 17); this.tw = new Spring3(120, 11); this.hd = new Spring3(150, 11); this.ar = new Spring3(90, 10); this.al = new Spring3(90, 10); this.drop = new Spring(110, 13); this.legs = [0, 0]; this.rel = null; this.relW = 0; this.jaw = 0; this.jawT = 0; this.reachW = 0; this.reachP = [0, 1.3, 1]; this.yawV = 0; this.lastYaw = 0; this.gone = null; this.rag = null; this.mode = 'live'; this.blend = 0; this.from = null; this.gunQ = new Float32Array([0, 0, 0, 1]); this.gunP = new Float32Array(3); this.gunM = new THREE.Matrix4(); this.gun = null; this.visible = true; this.style = o.style || 'gun'; this.head0 = new Float32Array(4); qinv(q0, 0, body.bq, B.Head * 4); qrot(v0, 0, q0, 0, 0, 0, 1); this.hf = v0.slice(); qrot(v0, 0, q0, 0, 0, 1, 0); this.hu = v0.slice(); this.sway = rand(0, 100); if (o.gun) this.setGun(o.gun);
  }
  setGun(key) { if (this.gun) { this.gun.dispose(); this.gun = null; } if (!key) return; this.gun = new WorldGun(this.R, key); this.hold = holdOf(this.body, key); }
  place(x, y, z, yaw) { this.x = x; this.y = y; this.z = z; this.yaw = this.lastYaw = yaw; this.tex.fresh = true; if (this.gun) this.gun.fresh(); }
  get speed() { return Math.hypot(this.vx, this.vz); }

  // ---- every rendered frame ----
  frame(dt) {
    this.t += dt; for (let i = 0; i < 8; i++) if (this.wr[i] > this.wounds[i].w) this.wounds[i].w = Math.min(this.wr[i], this.wounds[i].w + dt * (0.03 + 0.5 * Math.max(0, this.wr[i] * 0.55 - this.wounds[i].w) / Math.max(0.02, this.wr[i])));
    if (this.mode === 'rag') return this.fall(dt); if (dt > 0) { this.last.wp.set(this.pose.wp); this.last.wq.set(this.pose.wq); this.lastDt = dt; } this.animate(dt); if (this.mode === 'up') { this.upT += dt; if (this.upT > this.upD) this.mode = 'live'; }
    if (this.blend > 0) { this.blend = Math.max(0, this.blend - dt / 0.38); const k = smooth(0, 1, this.blend), P = this.pose; for (let b = 0; b < NB; b++) nlerp(P.wq, b * 4, P.wq, b * 4, this.from.wq, b * 4, k); const lp = this.body.lp; for (let j = 0; j < 3; j++) P.wp[B.Pelvis * 3 + j] = lerp(P.wp[B.Pelvis * 3 + j], this.from.wp[B.Pelvis * 3 + j], k); for (const i of subtree(B.Pelvis)) { const p = this.par(i); qrot(P.wp, i * 3, P.wq, p * 4, lp[i * 3] * this.s, lp[i * 3 + 1] * this.s, lp[i * 3 + 2] * this.s); for (let j = 0; j < 3; j++) P.wp[i * 3 + j] += P.wp[p * 3 + j]; } }
    this.finish();
  }
  par(i) { return PARENT(i); }
  finish() { this.tex.write(this.pose); const p = this.pose.wp, b = B.Spine1 * 3; this.cast.x = p[b]; this.cast.y = p[b + 1]; this.cast.z = p[b + 2]; if (this.gun && !this.gunLoose) { this.gun.set(this.gunM); this.gun.show(this.visible, !this.magOut); } this.mesh.visible = this.visible; }

  animate(dt) {
    const P = this.pose, S = this.set, A = this.base, sp = this.speed, c = Math.cos(this.yaw), s = Math.sin(this.yaw), vf = this.vx * s + this.vz * c, vl = this.vx * c - this.vz * s; const yv = dt > 0 ? wrapAngle(this.yaw - this.lastYaw) / dt : 0; this.lastYaw = this.yaw; this.yawV = damp(this.yawV, yv, 9, dt); const spin = Math.abs(this.yawV) > 0.9 && sp < 0.3 ? Math.min(1, Math.abs(this.yawV) * 0.22) : 0;
    this.crouch = damp(this.crouch, this.crouchT, 7, dt); this.aimW = damp(this.aimW, this.aimT, this.aimT > this.aimW ? 9 : 5, dt); this.lean = damp(this.lean, this.leanT, 7, dt);
    // gait: direction weights, walk against run, playback at real speed
    let mvT = Math.max(smooth(0.04, 0.4, sp), spin * 0.7); this.mv = damp(this.mv, mvT, 9, dt); const an = sp > 0.05 ? Math.atan2(vl, vf) : 0, D = this.wd; { let f = Math.max(0, Math.cos(an)), b = Math.max(0, -Math.cos(an)), l = Math.max(0, Math.sin(an)), r = Math.max(0, -Math.sin(an)); if (spin > 0 && sp < 0.1) { f = 0.3; b = 0; l = this.yawV > 0 ? 0.7 : 0; r = this.yawV > 0 ? 0 : 0.7; } if (!S.walk_l) { f += l; l = 0; } if (!S.walk_r) { f += r; r = 0; } const n = f + b + l + r || 1; D.f = damp(D.f, f / n, 10, dt); D.b = damp(D.b, b / n, 10, dt); D.l = damp(D.l, l / n, 10, dt); D.r = damp(D.r, r / n, 10, dt); }
    let wn = 0, rn = 0, du = 0, dr = 0, tot = 0; for (const k in D) { const w = S['walk_' + k], r = S['run_' + k] || w; if (!w) continue; wn += D[k] * w.speed; rn += D[k] * r.speed; du += D[k] * w.dur; dr += D[k] * r.dur; tot += D[k]; } wn = Math.max(0.2, (wn / tot) * this.s); rn = Math.max(wn * 1.1, (rn / tot) * this.s); du /= tot; dr /= tot;
    const runT = smooth(wn * 1.25, rn * 0.98, sp) * (1 - this.crouch * 0.6); this.run = damp(this.run, runT, 6, dt); const nat = lerp(wn, rn, this.run), rate = Math.max(sp, spin * 0.8) / nat, cad = rate < 1 ? Math.max(0.55, rate ** 0.7) : Math.min(rate ** 0.55, 1.75), stride = clamp(rate / cad, 0.35, 1.7); this.ph = (this.ph + (dt * cad) / lerp(du, dr, this.run)) % 1; const ph0 = this.phLast; this.phLast = this.ph;
    P.begin(); const mv = this.mv, idleW = 1 - mv; if (idleW > 0.001) P.add(S.idle, this.t / S.idle.dur, idleW); if (mv > 0.001) for (const k in D) { const w = S['walk_' + k], r = S['run_' + k] || w; if (!w || D[k] < 0.002) continue; if (this.run < 0.998) P.add(w, this.ph + (w.u0 || 0), mv * D[k] * (1 - this.run)); if (this.run > 0.002) P.add(r, this.ph + (r.u0 || 0), mv * D[k] * this.run); }
    if (this.mode === 'up' && this.upC) { const k = 1 - smooth(this.upD - 0.4, this.upD, this.upT); P.lq.forEach((v, i) => (P.lq[i] = v * (1 - k))); for (let i = 0; i < NB; i++) P.aw[i] *= 1 - k; for (let j = 0; j < 3; j++) P.root[j] *= 1 - k; P.rw *= 1 - k; P.add(this.upC, this.upT / this.upD, k, false); }
    P.end(); const up = this.mode === 'up' ? smooth(this.upD - 0.5, this.upD, this.upT) : 1;
    if (this.step && ph0 !== undefined && mv > 0.5) { if (this.ph < ph0) this.step(0, sp); else if (ph0 < 0.5 && this.ph >= 0.5) this.step(1, sp); }
    // arms
    const G = this.gun, short = G && G.def.short; if (G) { curl(P, this.body, 'R', 'trigger', up); curl(P, this.body, 'L', this.rel ? 'wrap' : short ? 'wrap' : 'fore', up, this.rel ? 0.8 : 1); if (this.rel) { this.rel.t += dt; const u = this.rel.t / this.rel.d; this.relW = damp(this.relW, u < 0.90 ? 1 : 0, 9, dt); this.magOut = u > 0.22 && u < 0.58; if (u >= 1) { this.rel = null; this.magOut = false; } } else this.relW = damp(this.relW, 0, 9, dt); } else if (this.grip) { curl(P, this.body, 'R', this.grip, up); curl(P, this.body, 'L', this.grip, up); }
    // stance
    this.drop.step(dt, 0); const H = this.body.hip, cr = this.crouch, dropM = (cr * 0.36 + clamp(this.drop.x, -0.05, 0.4)) * H * up; P.root[1] -= dropM; P.root[0] += Math.sin(this.lean * 1.2) * -0.10; qaxis(q0, 0, 1, 0, this.yaw); P.q.set(q0); if (this.tilt) { qaxis(q1, c, 0, -s, this.tilt); qmul(q2, 0, q1, 0, q0, 0); P.q.set(q2); } P.p[0] = this.x; P.p[1] = this.y; P.p[2] = this.z; P.fk();
    const fwd = [s, 0, c], lef = [c, 0, -s], W = P.wp; this.lefX = c; this.lefZ = -s;
    // feet: remember where the clip wants them before the torso moves
    for (let k = 0; k < 2; k++) { const f = B[k ? 'R_Foot' : 'L_Foot'], h = B[k ? 'R_Thigh' : 'L_Thigh']; fq.set(P.wq.subarray(f * 4, f * 4 + 4), k * 4); let fx = W[f * 3], fy = W[f * 3 + 1] + dropM * this.s, fz = W[f * 3 + 2]; if (sp > 0.05 && mv > 0.05) { const dx = this.vx / sp, dz = this.vz / sp, cx = W[ROOT * 3], cz = W[ROOT * 3 + 2], d = (fx - cx) * dx + (fz - cz) * dz, e = d * (stride - 1) * mv; fx += dx * e; fz += dz * e; fy = this.y + (fy - this.y) * lerp(1, clamp(stride, 0.6, 1.25), mv); } void h;
      const st = cr * (1 - mv * 0.75) * up, z = k ? -0.26 : 0.17, x = k ? -0.05 : 0.05; ft[k * 3] = fx + (fwd[0] * z + lef[0] * x) * st; ft[k * 3 + 1] = Math.max(fy, this.y + 0.075 * this.s) + (k ? 0.045 * st : 0); ft[k * 3 + 2] = fz + (fwd[2] * z + lef[2] * x) * st; }
    // torso: crouch bend, running lean, breath, pain
    this.tw.step(dt); this.hd.step(dt); this.ar.step(dt); this.al.step(dt); this.kickS.step(dt, 0); if (G) { const ay = Math.atan2(this.aim[0] - this.x, this.aim[2] - this.z), d = clamp(wrapAngle(ay - this.yaw), -1.25, 1.25) * this.aimW, ap = clamp(Math.atan2(this.aim[1] - this.y - 1.4 * this.s, Math.hypot(this.aim[0] - this.x, this.aim[2] - this.z)), -0.7, 0.7) * this.aimW; this.twist = damp(this.twist || 0, (d - (short ? 0 : 0.42) * this.aimW - (short ? 0 : 0.12) * (1 - this.aimW)) * up, 11, dt); this.pitchA = damp(this.pitchA || 0, ap * 0.45 * up, 11, dt); this.r3 = 0; } const T = this.tw, br = Math.sin(this.t * 1.5 + this.sway) * 0.012, bend = cr * 0.30 * up + (G ? 0.07 : 0) * mv + (this.bend || 0), ln = -this.lean * 0.34; for (const [b, k] of TORSO) { const be = bend + br - (this.pitchA || 0), bx = lef[0] * be + fwd[0] * ln + T.x, bz = lef[2] * be + fwd[2] * ln + T.z, by = T.y + (this.twist || 0), a = Math.hypot(bx, by, bz); if (a > 1e-4) { qaxis(q0, bx / a, by / a, bz / a, a * k); P.turn(B[b], q0); } }
    this.headPose(dt, fwd, up, G && !short ? this.aimW * (1 - this.relW) : 0); // before the arms: in this rig the collarbones hang on the neck
    if (G) this.weaponPose(dt, up, short, fwd, lef);
    if (this.style !== 'gun') this.clawPose(dt, fwd, lef);
    // legs last, so that nothing above can lift them
    const kb = 0.25 + cr * 0.6; if (this.mode !== 'up' || up > 0.02) for (let k = 0; k < 2; k++) { const sd = k ? 'R' : 'L', t = B[sd + '_Thigh'], ca = B[sd + '_Calf'], f = B[sd + '_Foot'], o = (k ? -1 : 1) * cr * 0.35; P.reach(t, ca, f, ft[k * 3], ft[k * 3 + 1], ft[k * 3 + 2], fwd[0] * kb + lef[0] * o, 0, fwd[2] * kb + lef[2] * o, up); if (k && cr > 0.02 && mv < 0.9) { qaxis(q0, lef[0], 0, lef[2], cr * 0.75 * (1 - mv)); qmul(q1, 0, q0, 0, fq, 4); P.set(f, q1); } else P.set(f, fq, k * 4); }
    if (this.jaw !== this.jawT || this.jaw > 0.001) { this.jaw = damp(this.jaw, this.jawT, 14, dt); this.jawT = damp(this.jawT, this.jawRest || 0, 3, dt); this.setJaw(this.jaw); }
  }
  setJaw(a) { const P = this.pose, j = B.MJaw; if (j === undefined) return; const h = B.Head * 4; qrot(v0, 0, P.wq, h, this.hf[0], this.hf[1], this.hf[2]); qrot(v1, 0, P.wq, h, this.hu[0], this.hu[1], this.hu[2]); const x = v1[1] * v0[2] - v1[2] * v0[1], y = v1[2] * v0[0] - v1[0] * v0[2], z = v1[0] * v0[1] - v1[1] * v0[0]; qaxis(q0, x, y, z, a * 0.42); P.turn(j, q0); }

  // the weapon goes to the shoulder (or to low ready); both arms are solved to reach it
  weaponPose(dt, up, short, fwd, lef) {
    const P = this.pose, h = this.hold, W = P.wp, s = this.s, g = this.gun, D = g.def, R0 = B.R_UpperArm * 3, L0 = B.L_UpperArm * 3, hd = B.Head * 3, a = this.aimW * (1 - this.relW * 0.72), rl = this.relW; let lx = W[L0] - W[R0], ly = W[L0 + 1] - W[R0 + 1], lz = W[L0 + 2] - W[R0 + 2], n = Math.hypot(lx, ly, lz) || 1; lx /= n; ly /= n; lz /= n; let cx = -lz, cz = lx; n = Math.hypot(cx, cz) || 1; cx /= n; cz /= n; // chest forward
    const mx = (W[R0] + W[L0]) / 2, my = (W[R0 + 1] + W[L0 + 1]) / 2, mz = (W[R0 + 2] + W[L0 + 2]) / 2, k = this.kickS.x, bob = Math.sin(this.ph * 12.57), bs = Math.sin(this.ph * 6.283), mv = this.mv, br = Math.sin(this.t * 1.5 + this.sway) * 0.004;
    // where it points
    const ex = short ? mx : W[R0], ey = short ? W[hd + 1] + 0.02 * s : W[R0 + 1] + 0.05, ez = short ? mz : W[R0 + 2]; let dx = this.aim[0] - ex, dy = this.aim[1] - ey, dz = this.aim[2] - ez; n = Math.hypot(dx, dy, dz) || 1; dx /= n; dy /= n; dz /= n; const side = short ? 0.06 : 0.46; let qx = fwd[0] + lef[0] * side, qy = (short ? -0.95 : -0.72) - this.run * 0.05 + bob * 0.05 * mv, qz = fwd[2] + lef[2] * side; n = Math.hypot(qx, qy, qz); qx /= n; qy /= n; qz /= n; let tx = lerp(qx, dx, a), ty = lerp(qy, dy, a), tz = lerp(qz, dz, a); if (rl > 0) { ty += 0.62 * rl; tx += lef[0] * 0.22 * rl; tz += lef[2] * 0.22 * rl; }
    tx += (fbm1(this.t * 0.9, this.sway) * 0.012 + bs * 0.018 * mv) * lef[0] + this.ar.z * 0.5; ty += fbm1(this.t * 0.8, this.sway + 7) * 0.012 + bob * 0.012 * mv + k * 0.075 + clamp(-Math.hypot(this.ar.x, this.ar.z) * 0.6, -0.6, 0); tz += (fbm1(this.t * 0.9, this.sway) * 0.012 + bs * 0.018 * mv) * lef[2] - this.ar.x * 0.5; n = Math.hypot(tx, ty, tz) || 1; tx /= n; ty /= n; tz /= n;
    // where it sits: gun origin (the muzzle) in world space
    let gx, gy, gz; if (short) { const f = lerp(0.29, 0.475, a) * s - 0.03 * k, o = lerp(0.0, 0.0, a), hy = lerp(my - 0.23 * s, W[hd + 1] - 0.005 * s, a) + bob * 0.012 * mv; gx = mx + lerp(cx, dx, a) * f + lx * o; gy = hy + (dy * f - 0.0) * a; gz = mz + lerp(cz, dz, a) * f + lz * o; const G = D.grip; gx += tx * G[2] * s; gy += ty * G[2] * s + 0.055 * s; gz += tz * G[2] * s; }
    else { const st = (D.stock || g.len) * s, u = lerp(-0.075, 0.075, a) * s, i = lerp(0.035, 0.05, a) * s, f = lerp(0.075, 0.06, a) * s; gx = W[R0] + lx * i + cx * f; gy = W[R0 + 1] + u + br + bob * 0.010 * mv; gz = W[R0 + 2] + lz * i + cz * f; if (rl > 0) { gx += (cx * 0.10 + lx * 0.05) * rl; gy -= 0.11 * rl; gz += (cz * 0.10 + lz * 0.05) * rl; } const b = st - 0.045 * k * s; gx += tx * b; gy += ty * b; gz += tz * b; }
    // orientation: forward along t, upright apart from a cant
    { const cant = lerp(short ? 0.05 : 0.55, 0.03, a) - rl * 0.62 - this.r3; _f.set(-tx, -ty, -tz); _r.set(0, 1, 0).cross(_f).normalize(); _u.crossVectors(_f, _r); _m.makeBasis(_r, _u, _f); _q.setFromRotationMatrix(_m); const c = Math.cos(cant / 2), w = Math.sin(cant / 2); _q2.set(0, 0, w, c); _q.multiply(_q2); const q = this.gunQ; q[0] = _q.x; q[1] = _q.y; q[2] = _q.z; q[3] = _q.w; } this.gunP[0] = gx; this.gunP[1] = gy; this.gunP[2] = gz;
    if (up < 0.999) { // getting up: the weapon stays in the hand that holds it
      this.gunFromHand(q0, v2); nlerp(this.gunQ, 0, q0, 0, this.gunQ, 0, up); for (let j = 0; j < 3; j++) this.gunP[j] = lerp(v2[j], this.gunP[j], up); }
    // hands: the captured grips, carried along with the weapon
    const q = this.gunQ, gp = this.gunP; qmul(q1, 0, q, 0, h.rq, 0); qrot(v0, 0, q, 0, h.rp[0] * s, h.rp[1] * s, h.rp[2] * s); P.reach(B.R_UpperArm, B.R_Forearm, B.R_Hand, gp[0] + v0[0], gp[1] + v0[1], gp[2] + v0[2], -lx * 0.75, -0.9, -lz * 0.75, up); if (up > 0.999) P.set(B.R_Hand, q1); else { nlerp(q2, 0, P.wq, B.R_Hand * 4, q1, 0, up); P.set(B.R_Hand, q2); }
    const loose = clamp(Math.hypot(this.al.x, this.al.y, this.al.z) * 1.6), lw = up * (1 - loose); if (loose > 0.01) { const A = this.al, m = Math.hypot(A.x, A.y, A.z); qaxis(q0, A.x / m, A.y / m, A.z / m, m); P.turn(B.L_UpperArm, q0); }
    if (lw > 0.01) { // off hand: fore-end, magazine, pouch, magazine, bolt, fore-end
      let px = h.lp[0], py = h.lp[1], pz = h.lp[2], hip = 0; if (this.rel) { const u = clamp(this.rel.t / this.rel.d), M = D.mag || [0, -0.15, short ? 0.155 : 0.45], hx = h.lp[0] - D.fore[0], hy = h.lp[1] - D.fore[1], hz = h.lp[2] - D.fore[2], toMag = smooth(0.02, 0.16, u) * (1 - smooth(0.70, 0.80, u)), pull = smooth(0.17, 0.28, u) * (1 - smooth(0.48, 0.60, u)); hip = smooth(0.24, 0.36, u) * (1 - smooth(0.42, 0.55, u)); const bolt = smooth(0.70, 0.80, u) * (1 - smooth(0.88, 0.97, u)), bk = smooth(0.80, 0.84, u) * (1 - smooth(0.85, 0.88, u)); px = lerp(px, M[0] + hx, toMag); py = lerp(py, M[1] - 0.06 + hy, toMag) - pull * 0.16; pz = lerp(pz, M[2] + hz, toMag); if (!short) { px = lerp(px, 0.0 + hx, bolt); py = lerp(py, 0.055 + hy, bolt); pz = lerp(pz, 0.42 + hz + bk * 0.07, bolt); } else { px = lerp(px, hx, bolt); py = lerp(py, 0.03 + hy, bolt); pz = lerp(pz, 0.12 + bk * 0.04 + hz, bolt); } }
      qrot(v0, 0, q, 0, px * s, py * s, pz * s); let wx = gp[0] + v0[0], wy = gp[1] + v0[1], wz = gp[2] + v0[2]; if (hip > 0) { const Pv = B.L_Thigh * 3; wx = lerp(wx, W[Pv] + lef[0] * 0.10 + fwd[0] * 0.13, hip); wy = lerp(wy, W[Pv + 1] + 0.10, hip); wz = lerp(wz, W[Pv + 2] + lef[2] * 0.10 + fwd[2] * 0.13, hip); } P.reach(B.L_UpperArm, B.L_Forearm, B.L_Hand, wx, wy, wz, lx * 0.35, -1, lz * 0.35, lw); qmul(q0, 0, q, 0, h.lq, 0); nlerp(q1, 0, P.wq, B.L_Hand * 4, q0, 0, lw * (1 - hip * 0.7)); P.set(B.L_Hand, q1); }
    this.gunM.compose(_p.set(gp[0], gp[1], gp[2]), _q.set(q[0], q[1], q[2], q[3]), _s.set(s, s, s));
  }
  muzzle(o) { const M = this.gunM.elements; o.x = M[12]; o.y = M[13]; o.z = M[14]; o.dx = -M[8] / this.s; o.dy = -M[9] / this.s; o.dz = -M[10] / this.s; return o; }
  headPose(dt, fwd, up, cheek) {
    const P = this.pose, h = B.Head, hp = h * 3, W = P.wp; let dx = fwd[0], dy = 0, dz = fwd[2]; const L = this.look; if (L) { dx = L[0] - W[hp]; dy = L[1] - W[hp + 1] - 0.08; dz = L[2] - W[hp + 2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; } const D = this.lookD; D[0] = damp(D[0], dx, 8, dt); D[1] = damp(D[1], dy, 8, dt); D[2] = damp(D[2], dz, 8, dt); let l = Math.hypot(D[0], D[1], D[2]) || 1; const tx = D[0] / l, ty = D[1] / l, tz = D[2] / l;
    { const cl = B.L_Clavicle * 4, cr = B.R_Clavicle * 4; for (let k = 0; k < 4; k++) { cq[k] = P.wq[cl + k]; cq[4 + k] = P.wq[cr + k]; } }
    for (let i = 0; i < 2; i++) { qrot(v0, 0, P.wq, h * 4, this.hf[0], this.hf[1], this.hf[2]); qfromto(q0, v0[0], v0[1], v0[2], tx, ty, tz, (i ? 1 : 0.45) * up * (this.headW ?? 1), i ? 0.8 : 0.5); P.turn(i ? h : B.Neck, q0); if (!i) { P.set(B.L_Clavicle, cq, 0); P.set(B.R_Clavicle, cq, 4); } }
    if (cheek > 0.01) { qaxis(q0, this.lefX, 0, this.lefZ, cheek * 0.2); P.turn(B.Neck, q0); P.set(B.L_Clavicle, cq, 0); P.set(B.R_Clavicle, cq, 4); qaxis(q0, this.lefX, 0, this.lefZ, -cheek * 0.2); P.turn(h, q0); }
    // keep it upright, tip it onto the stock, let hits throw it
    qrot(v0, 0, P.wq, h * 4, this.hf[0], this.hf[1], this.hf[2]); qrot(v1, 0, P.wq, h * 4, this.hu[0], this.hu[1], this.hu[2]); const rx = v0[2], rz = -v0[0], rn = Math.hypot(rx, rz) || 1, roll = Math.asin(clamp((v1[0] * rx + v1[2] * rz) / rn, -1, 1)); qaxis(q0, v0[0], v0[1], v0[2], (-roll * 0.85 * (this.headW ?? 1) + cheek * 0.16 + (this.headRoll || 0)) * up); P.turn(h, q0); const H = this.hd, n = Math.hypot(H.x, H.y, H.z); if (n > 0.003) { qaxis(q0, H.x / n, H.y / n, H.z / n, n); P.turn(h, q0); }
  }
  // empty hands that want something
  clawPose(dt, fwd, lef) {
    const P = this.pose, W = P.wp, w = this.reachW; for (const [sp, b] of [[this.ar, B.R_UpperArm], [this.al, B.L_UpperArm]]) { const n = Math.hypot(sp.x, sp.y, sp.z); if (n > 0.003) { qaxis(q0, sp.x / n, sp.y / n, sp.z / n, n); P.turn(b, q0); } }
    if (w > 0.01) for (let k = 0; k < 2; k++) { const sd = k ? 'R' : 'L', o = k ? -1 : 1, sw = this.swipe && this.swipe.side === k ? this.swipe : null, u = this.reachP, n = fbm1(this.t * 1.3 + k * 9, this.sway) * 0.10; let x = u[0] + lef[0] * (o * 0.13 + n * 0.5), y = u[1] + n + (k ? 0.05 : -0.04), z = u[2] + lef[2] * (o * 0.13 + n * 0.5), ww = w; if (sw) { const q = clamp(sw.t / sw.d), up = smooth(0, 0.42, q) * (1 - smooth(0.42, 0.62, q)), hit = smooth(0.42, 0.62, q) * (1 - smooth(0.72, 1, q)); x += lef[0] * (o * 0.42 * up - o * 0.34 * hit) - fwd[0] * 0.28 * up; y += 0.42 * up - 0.30 * hit; z += lef[2] * (o * 0.42 * up - o * 0.34 * hit) - fwd[2] * 0.28 * up; ww = Math.max(w, up, hit); } P.reach(B[sd + '_UpperArm'], B[sd + '_Forearm'], B[sd + '_Hand'], x, y, z, lef[0] * o * 0.5, -0.35, lef[2] * o * 0.5, ww); } void W; if (this.swipe) { this.swipe.t += dt; if (this.swipe.t >= this.swipe.d) this.swipe = null; }
  }

  // ---- being hit ----
  // nearest body part along a ray
  ray(ox, oy, oz, dx, dy, dz, max, out) {
    const W = this.pose.wp, c = B.Spine1 * 3, cx = W[c] - ox, cy = W[c + 1] - oy, cz = W[c + 2] - oz, k = cx * dx + cy * dy + cz * dz, d2 = cx * cx + cy * cy + cz * cz - k * k; if (d2 > 1.5 * this.s * this.s || k < -1.3 || k > max + 1.3) return false; let best = max, hit = null; const s = this.s, G = this.gone;
    for (const z of HITS) { const a = B[z[1]] * 3; if (G && G[B[z[5]]]) continue; let bx, by, bz, ax = W[a], ay = W[a + 1], az = W[a + 2]; if (z[2] === '*') { qrot(v0, 0, this.pose.wq, B.Head * 4, this.hu[0], this.hu[1], this.hu[2]); bx = ax + v0[0] * 0.115 * s; by = ay + v0[1] * 0.115 * s; bz = az + v0[2] * 0.115 * s; ax += v0[0] * 0.035 * s; ay += v0[1] * 0.035 * s; az += v0[2] * 0.035 * s; } else { const b = B[z[2]] * 3; bx = W[b]; by = W[b + 1]; bz = W[b + 2]; } const t = rayCapsule(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, z[3] * s * (this.fat || 1), best); if (t >= 0 && t < best) { best = t; hit = z; } }
    if (!hit) return false; out.t = best; out.zone = hit[0]; out.part = hit[4]; out.bone = B[hit[5]]; return true;
  }
  // paints a wound where the bullet went in; r: how far the blood soaks
  wound(x, y, z, bone, r = 0.07) {
    const P = this.pose, b = bone; qinv(q0, 0, P.wq, b * 4); qrot(v0, 0, q0, 0, (x - P.wp[b * 3]) / this.s, (y - P.wp[b * 3 + 1]) / this.s, (z - P.wp[b * 3 + 2]) / this.s); qrot(v1, 0, this.body.bq, b * 4, v0[0], v0[1], v0[2]); const p = this.body.bp, i = this.wn++ % 8, w = this.wounds[i]; w.set(p[b * 3] + v1[0], p[b * 3 + 1] + v1[1], p[b * 3 + 2] + v1[2], r * 0.35); this.wr[i] = r;
  }
  // the body answers a blow: direction, strength (1 = rifle round), where
  flinch(zone, bone, dx, dy, dz, k, x, y, z) {
    const P = this.pose.wp, c = B.Spine1 * 3, sx = x - P[c], sz = z - P[c + 2], twist = clamp((sz * dx - sx * dz) * 7, -1, 1) * k, q = k / this.tough; const ax = dz, az = -dx; // axis that tips the body along the bullet
    if (zone === 'head' || zone === 'neck') { K(this.hd, 'x', ax * 13 * q); K(this.hd, 'z', az * 13 * q); K(this.hd, 'y', twist * 9); K(this.tw, 'x', ax * 3 * q); K(this.tw, 'z', az * 3 * q); }
    else if (zone === 'chest' || zone === 'abdomen' || zone === 'pelvis') { const f = zone === 'chest' ? 1 : -0.35; K(this.tw, 'x', ax * 4.6 * q * f); K(this.tw, 'z', az * 4.6 * q * f); K(this.tw, 'y', twist * 5.2 / this.tough); K(this.hd, 'x', -ax * 3.4 * q); K(this.hd, 'z', -az * 3.4 * q); if (zone !== 'chest') this.drop.kick(1.5 * q); }
    else if (zone === 'uparm' || zone === 'forearm' || zone === 'hand') { const L = bone === B.L_UpperArm || bone === B.L_Forearm || bone === B.L_Hand, a = L ? this.al : this.ar; K(a, 'x', ax * 9 * q); K(a, 'z', az * 9 * q); K(a, 'y', (L ? 1 : -1) * 3 * q); K(this.tw, 'y', (L ? 1 : -1) * 2.6 * q * Math.sign(dx * P[c] + 0.001 ? 1 : 1)); }
    else { this.drop.kick(3.2 * q); K(this.tw, 'x', -ax * 1.6 * q); K(this.tw, 'z', -az * 1.6 * q); }
  }
  shot(k = 1) { this.kickS.kick(13 * k); }

  // ---- falling, lying, getting up ----
  // hands the body to physics. k: strength left in the muscles, decays over `t` seconds
  ragdoll(k = 0.8, t = 0.55) { if (this.mode === 'rag') return this.rag; if (!this.rag) this.rag = new Ragdoll(this.g.world.phys, this); this.rag.start(this.pose, this.last, this.lastDt || 0, [this.vx, 0, this.vz]); if (this.gone) for (const j of this.rag.j) if (this.gone[B[RP[j.i]]]) this.rag.sever(j.i); this.mode = 'rag'; this.mus = k; this.musT = t; this.ragT = 0; this.quiet = 0; this.rag.muscle(k); this.pose.lq.set(this.pose.lq); this.rag.lq = this.pose.lq.slice(); return this.rag; }
  fall(dt) {
    const R = this.rag; this.ragT += dt; const k = this.ragT < this.musT ? this.mus * (1 - (this.ragT / this.musT) ** 1.5) : 0; R.muscle(k); const on = R.awake(); if (on || this.quiet < 3) { this.quiet = on ? 0 : this.quiet + 1; R.read(this.pose); this.tex.write(this.pose); const p = this.pose.wp, b = B.Spine1 * 3; this.cast.x = p[b]; this.cast.y = p[b + 1]; this.cast.z = p[b + 2]; } else this.tex.still(); this.mesh.visible = this.visible; if (this.gun && !this.gunLoose) this.carryGun();
  }
  gunFromHand(oq, op) { const h = this.hold, P = this.pose, rh = B.R_Hand, s = this.s; qinv(q1, 0, h.rq, 0); qmul(oq, 0, P.wq, rh * 4, q1, 0); qrot(v0, 0, oq, 0, h.rp[0] * s, h.rp[1] * s, h.rp[2] * s); for (let k = 0; k < 3; k++) op[k] = P.wp[rh * 3 + k] - v0[k]; }
  carryGun() { this.gunFromHand(this.gunQ, this.gunP); const q = this.gunQ, g = this.gunP, s = this.s; this.gunM.compose(_p.set(g[0], g[1], g[2]), _q.set(q[0], q[1], q[2], q[3]), _s.set(s, s, s)); this.gun.set(this.gunM); this.gun.show(this.visible, !this.magOut); }
  // the weapon leaves the hand and becomes an object: returns its rigid body
  dropGun(vx = 0, vy = 0, vz = 0) {
    const g = this.gun; if (!g || this.gunLoose) return null; this.gunLoose = true; this.gunM.decompose(_p, _q, _s); const ph = this.g.world.phys, sh = ph.shape('wg' + g.key, () => ph.boxesShape(g.boxes())), body = ph.body(sh, { layer: 2, mass: g.def.short ? 0.9 : 3.4, feel: 'metal', x: _p.x, y: _p.y, z: _p.z, q: [_q.x, _q.y, _q.z, _q.w], obj: { snd: 'gun', debris: true }, damp: 0.1, adamp: 0.3 }); if (body) ph.setVel(body, vx, vy, vz, rand(-4, 4), rand(-4, 4), rand(-4, 4)); this.gun = null; return { gun: g, body };
  }
  // from the floor back onto the feet: picks the clip that fits how the body lies
  async rise(getup) {
    if (this.mode !== 'rag') return false; const P = this.pose, W = P.wp, S = getup; const c = B.Spine1 * 4; qinv(q0, 0, this.body.bq, c); qmul(q1, 0, P.wq, c, q0, 0); qrot(v0, 0, q1, 0, 0, 0, 1); const face = v0[1] > 0 ? 'up' : 'down'; const hx = W[B.Neck * 3] - W[B.Pelvis * 3], hz = W[B.Neck * 3 + 2] - W[B.Pelvis * 3 + 2]; const k = `getup_${face}${1 + (Math.random() * 2 | 0)}${Math.random() < 0.5 ? 'm' : ''}`, C = S[k]; if (!C) return false;
    // align the clip's first frame with the body on the floor
    const T = new Pose(this.body); T.s = this.s; T.begin(); T.add(C, 0, 1, false); T.end(); T.fk(); const cx = T.wp[B.Neck * 3] - T.wp[B.Pelvis * 3], cz = T.wp[B.Neck * 3 + 2] - T.wp[B.Pelvis * 3 + 2], yaw = Math.atan2(hx, hz) - Math.atan2(cx, cz), cs = Math.cos(yaw), sn = Math.sin(yaw), px = T.wp[B.Pelvis * 3], pz = T.wp[B.Pelvis * 3 + 2]; this.yaw = this.lastYaw = wrapAngle(yaw); this.x = W[B.Pelvis * 3] - (px * cs + pz * sn); this.z = W[B.Pelvis * 3 + 2] - (pz * cs - px * sn); this.from = { wq: P.wq.slice(), wp: P.wp.slice() }; this.blend = 1; this.mode = 'up'; this.upC = C; this.upT = 0; this.upD = C.dur; this.vx = this.vz = 0; this.rag.dispose(); this.rag = null; return true;
  }
  // ---- losing parts ----
  sever(part) { // ragdoll part index -> everything beyond the joint disappears
    const b = B[RP[part]]; if (!this.gone) { this.gone = new Uint8Array(NB); this.tex.gone = this.gone; } if (this.gone[b]) return false; const v = b + 1; this.gone[b] = v; for (const i of subtree(b)) if (!this.gone[i]) this.gone[i] = v; if (this.rag) this.rag.sever(part); const p = this.body.bp; for (let n = 0; n < 2; n++) { const i = this.wn++ % 8, w = this.wounds[i]; w.set(p[b * 3], p[b * 3 + 1], p[b * 3 + 2], 0.10); this.wr[i] = 0.17; } return true;
  }
  joint(part, o) { const b = B[RP[part]]; return this.pose.at(b, o); }
  bone(n, o) { return this.pose.at(B[n], o); }
  dispose() { this.R.scene.remove(this.mesh); this.R.shadows.remove(this.cast); if (this.cast.shadow) { this.cast.shadow.parent && this.cast.shadow.parent.remove(this.cast.shadow); } if (this.rag) { this.rag.dispose(); this.rag = null; } if (this.gun) this.gun.dispose(); this.tex.dispose(); }
}
const K = (s, a, v) => { s['v' + a] += v; };
const TORSO = [['Spine1', 0.5], ['Spine2', 0.5]], _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _m = new THREE.Matrix4(), _q2 = new THREE.Quaternion();
import { PARTS } from '../physics/ragdoll.js'; import { parentOf as PARENT } from './skeleton.js';
const RP = PARTS.map((p) => p[1]);
