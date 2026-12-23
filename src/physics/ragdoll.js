// Bodies that fall. Thirteen parts with anatomical joints. For the first moments the muscles still pull
// towards the pose the person was in, then they let go; the same rig carries knock-downs and get-ups.
import { LAYER } from './jolt.js';
import { B, NB, ROOT, qrot, qmul, qinv, subtree } from '../actors/skeleton.js';
import { clamp, rand } from '../core/math.js';

// name, bone, bone at the far end, radius, mass, parent part, [half-length override]
const PARTS = [
  ['pelvis', 'Pelvis', null, 0.12, 13, -1], ['chest', 'Spine1', 'Neck', 0.135, 24, 0], ['head', 'Head', null, 0.098, 5.5, 1],
  ['armR', 'R_UpperArm', 'R_Forearm', 0.047, 2.6, 1], ['armL', 'L_UpperArm', 'L_Forearm', 0.047, 2.6, 1], ['foreR', 'R_Forearm', 'R_Hand', 0.038, 2.2, 3], ['foreL', 'L_Forearm', 'L_Hand', 0.038, 2.2, 4],
  ['thighR', 'R_Thigh', 'R_Calf', 0.072, 9, 0], ['thighL', 'L_Thigh', 'L_Calf', 0.072, 9, 0], ['shinR', 'R_Calf', 'R_Foot', 0.052, 4.2, 7], ['shinL', 'L_Calf', 'L_Foot', 0.052, 4.2, 8], ['footR', 'R_Foot', 'R_Toe0', 0.04, 1.3, 9], ['footL', 'L_Foot', 'L_Toe0', 0.04, 1.3, 10],
];
export const PART = Object.fromEntries(PARTS.map((p, i) => [p[0], i]));
const HOLD = [0, 170, 40, 45, 45, 26, 26, 150, 150, 90, 90, 22, 22]; // peak muscle torque per joint, Nm
const FREE = [[1, 3], [1, 4], [1, 5], [1, 6], [2, 3], [2, 4], [0, 9], [0, 10], [7, 8], [9, 11], [10, 12], [0, 11], [0, 12]];
let filter = null, groupId = 1; const T = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 };

export class Ragdoll {
  constructor(phys, ch) {
    this.ph = phys; this.ch = ch; const J = phys.J, P = ch.pose, body = P.body, s = P.s, bq = body.bq, bp = body.bp; this.h = []; this.j = []; this.t = 0; this.hold = 0; this.asleep = 0; this.cut = new Uint8Array(PARTS.length); this.at = [];
    if (!filter) { filter = new J.GroupFilterTable(PARTS.length); filter.AddRef && filter.AddRef(); PARTS.forEach((p, i) => { if (p[5] >= 0) filter.DisableCollision(i, p[5]); }); for (const [a, b] of FREE) filter.DisableCollision(a, b); } const gid = groupId++;
    // born in the bind stance (joint frames are exact there), then moved into the current pose
    PARTS.forEach((p, i) => {
      const b = B[p[1]], e = p[2] ? B[p[2]] : -1, o = b * 4; const a = [bp[b * 3], bp[b * 3 + 1], bp[b * 3 + 2]]; let z; if (i === 0) z = [a[0], a[1] + 0.05, a[2]]; else if (i === 2) z = [a[0], a[1] + 0.15, a[2] + 0.025]; else z = [bp[e * 3], bp[e * 3 + 1], bp[e * 3 + 2]]; if (i >= 5 && i <= 6) z = z.map((v, k) => v + (v - a[k]) * 0.45); if (i >= 11) z = z.map((v, k) => v + (v - a[k]) * 0.4);
      // capsule in the bone's own frame
      const q4 = new Float32Array(4), l = new Float32Array(3), m = new Float32Array(3); qinv(q4, 0, bq, o); qrot(l, 0, q4, 0, (z[0] - a[0]) * s, (z[1] - a[1]) * s, (z[2] - a[2]) * s); let len = Math.hypot(l[0], l[1], l[2]) || 0.01, r = p[3] * s * (body.bulk ? body.bulk[b] : 1), wide = 0; if (i === 0 || i === 1) { wide = i === 0 ? 0.075 : 0.085; } const shape = phys.shape(`rd${body.id}|${i}|${s}`, () => {
        const d = [l[0] / len, l[1] / len, l[2] / len], cap = (hx, hr) => new J.CapsuleShape(Math.max(0.012, hx), hr), S = new J.StaticCompoundShapeSettings(), v = new J.Vec3(), q = new J.Quat(0, 0, 0, 1); const put = (sh, dir, c) => { const cx = dir[2], cz = -dir[0], w = 1 + dir[1], n = Math.hypot(cx, 0, cz, w); if (n < 1e-4) q.Set(1, 0, 0, 0); else q.Set(cx / n, 0, cz / n, w / n); v.Set(c[0], c[1], c[2]); S.AddShapeShape(v, q, sh, 0); };
        if (wide) { qrot(m, 0, q4, 0, 1, 0, 0); const side = [m[0], m[1], m[2]]; if (i === 0) { put(cap(wide * s, r), side, [l[0] * 0.3, l[1] * 0.3, l[2] * 0.3]); } else { put(cap(wide * s, r), side, [l[0] * 0.72, l[1] * 0.72, l[2] * 0.72]); put(cap(0.05 * s, r * 0.93), side, [l[0] * 0.2, l[1] * 0.2, l[2] * 0.2]); } } else put(cap(len / 2 - r * 0.6, r), d, [l[0] / 2, l[1] / 2, l[2] / 2]); const R = S.Create().Get(); R.AddRef(); J.destroy(S); J.destroy(v); J.destroy(q); return R; });
      const grp = new J.CollisionGroup(filter, gid, i), h = phys.body(shape, { layer: LAYER.RAGDOLL, mass: p[4] * s * s * (body.bulk ? body.bulk[b] ** 2 : 1), feel: 'flesh', x: a[0], y: a[1] - 60, z: a[2], q: [bq[o], bq[o + 1], bq[o + 2], bq[o + 3]], obj: { rag: this, part: i, ch }, group: grp, damp: 0.10, adamp: 0.45 }); J.destroy(grp); this.h.push(h);
    });
    PARTS.forEach((p, i) => { if (p[5] < 0) return; this.joint(J, i, p[5], bp, s); });
  }
  joint(J, i, pa, bp, s) {
    const b = B[PARTS[i][1]] * 3, A = this.h[pa].b, C = this.h[i].b, x = bp[b], y = bp[b + 1] - 60, z = bp[b + 2]; void s; const far = i === 2 ? null : PARTS[i][2], e = far ? B[far] * 3 : -1; let d = far ? [bp[e] - bp[b], bp[e + 1] - bp[b + 1], bp[e + 2] - bp[b + 2]] : [0, 1, 0]; const l = Math.hypot(...d); d = d.map((v) => v / l); const V = (o, a) => o.Set(a[0], a[1], a[2]);
    const hold = HOLD[i], spring = (m, f) => { const q = m.mSpringSettings; q.mFrequency = f; q.mDamping = 1; m.mMaxTorqueLimit = hold; m.mMinTorqueLimit = -hold; }; let S, c;
    if (i === 5 || i === 6 || i === 9 || i === 10) { // elbows and knees
      S = new J.HingeConstraintSettings(); const knee = i >= 9; let ax; if (knee) ax = [1, 0, 0]; else { const f = [0, 0, 1]; ax = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]]; const n = Math.hypot(...ax); ax = ax.map((v) => v / n); } const no = [ax[1] * d[2] - ax[2] * d[1], ax[2] * d[0] - ax[0] * d[2], ax[0] * d[1] - ax[1] * d[0]], n = Math.hypot(...no); for (let k = 0; k < 3; k++) no[k] /= n;
      S.mSpace = J.EConstraintSpace_WorldSpace; V(S.mPoint1, [x, y, z]); V(S.mPoint2, [x, y, z]); V(S.mHingeAxis1, ax); V(S.mHingeAxis2, ax); V(S.mNormalAxis1, no); V(S.mNormalAxis2, no); if (knee) { S.mLimitsMin = -0.04; S.mLimitsMax = 2.35; } else { S.mLimitsMin = -0.12; S.mLimitsMax = 2.35; } S.mMaxFrictionTorque = knee ? 3 : 1.4; spring(S.mMotorSettings, 9); c = J.castObject(S.Create(A, C), J.HingeConstraint); c.kind = 1;
    } else {
      S = new J.SwingTwistConstraintSettings(); let a1 = d, a2 = d, cone = [0.5, 0.4, 0.5], fr = 2; if (i === 1) { cone = [0.42, 0.5, 0.45]; fr = 9; } if (i === 2) { cone = [0.6, 0.72, 0.9]; fr = 2.2; } if (i === 3 || i === 4) { const sd = i === 3 ? -1 : 1; a1 = [sd * 0.62, -0.45, 0.64]; const n = Math.hypot(...a1); a1 = a1.map((v) => v / n); cone = [1.45, 1.35, 1.1]; fr = 1.6; } if (i === 7 || i === 8) { a1 = [i === 7 ? -0.08 : 0.08, -0.72, 0.69]; const n = Math.hypot(...a1); a1 = a1.map((v) => v / n); cone = [0.55, 1.15, 0.5]; fr = 4; } if (i >= 11) { cone = [0.25, 0.55, 0.2]; fr = 1; }
      // plane axis: roughly sideways, orthogonal to each twist axis
      const pl = (a) => { const r = Math.abs(a[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0], k = r[0] * a[0] + r[1] * a[1] + r[2] * a[2], q = r.map((v, j) => v - a[j] * k), n = Math.hypot(...q); return q.map((v) => v / n); }; S.mSpace = J.EConstraintSpace_WorldSpace; V(S.mPosition1, [x, y, z]); V(S.mPosition2, [x, y, z]); V(S.mTwistAxis1, a1); V(S.mTwistAxis2, a2); V(S.mPlaneAxis1, pl(a1)); V(S.mPlaneAxis2, pl(a2)); S.mNormalHalfConeAngle = cone[1]; S.mPlaneHalfConeAngle = cone[0]; S.mTwistMinAngle = -cone[2]; S.mTwistMaxAngle = cone[2]; S.mMaxFrictionTorque = fr; spring(S.mSwingMotorSettings, 9); spring(S.mTwistMotorSettings, 9); c = J.castObject(S.Create(A, C), J.SwingTwistConstraint); c.kind = 2;
    }
    J.destroy(S); this.ph.sys.AddConstraint(c); this.ph.joints.add(c); const o = { c, i, pa, on: false, t: 0, f: 9 }; this.j.push(o); this.at[i] = o;
  }
  // takes over from the animated pose, with the motion it had
  start(P, prev, dt, vel) {
    const ph = this.ph; this.parked = false; this.h.forEach((h, i) => { const b = B[PARTS[i][1]], o = b * 3, q = b * 4; ph.place(h, P.wp[o], P.wp[o + 1], P.wp[o + 2], [P.wq[q], P.wq[q + 1], P.wq[q + 2], P.wq[q + 3]]); let vx = vel[0], vy = vel[1], vz = vel[2], ax = 0, ay = 0, az = 0; if (prev && dt > 0) { const m = 6; vx = clamp((P.wp[o] - prev.wp[o]) / dt, -m, m); vy = clamp((P.wp[o + 1] - prev.wp[o + 1]) / dt, -m, m); vz = clamp((P.wp[o + 2] - prev.wp[o + 2]) / dt, -m, m); const a = new Float32Array(4), c = new Float32Array(4); qinv(a, 0, prev.wq, q); qmul(c, 0, P.wq, q, a, 0); const s = c[3] < 0 ? -2 / dt : 2 / dt; ax = clamp(c[0] * s, -12, 12); ay = clamp(c[1] * s, -12, 12); az = clamp(c[2] * s, -12, 12); } ph.setVel(h, vx, vy, vz, ax, ay, az); }); this.t = 0; this.lq = P.lq.slice(); this.target(P); return this;
  }
  // joint targets from a pose (relative rotation child in parent)
  target(P) { const J = this.ph.J, q = this.ph.q, a = new Float32Array(4), c = new Float32Array(4); for (const j of this.j) { const b = B[PARTS[j.i][1]] * 4, p = B[PARTS[j.pa][1]] * 4; qinv(a, 0, P.wq, p); qmul(c, 0, a, 0, P.wq, b); q.Set(c[0], c[1], c[2], c[3]); j.c.SetTargetOrientationBS(q); void J; } }
  // k: 0 limp .. 1 full strength
  muscle(k) {
    const J = this.ph.J; if (Math.abs(k - this.hold) < 0.02 && !(k === 0 && this.hold > 0)) return; this.hold = k; for (const j of this.j) { const on = k > 0.01 && !this.cut[j.i], st = on ? J.EMotorState_Position : J.EMotorState_Off, T0 = HOLD[j.i] * k; j.t = T0; if (j.f !== 9) { j.f = 9; for (const m of j.c.kind === 1 ? [j.c.GetMotorSettings()] : [j.c.GetSwingMotorSettings(), j.c.GetTwistMotorSettings()]) m.mSpringSettings.mFrequency = 9; } if (j.c.kind === 1) { if (on) { const m = j.c.GetMotorSettings(); m.mMaxTorqueLimit = T0; m.mMinTorqueLimit = -T0; } if (on !== j.on) j.c.SetMotorState(st); } else { if (on) { const m = j.c.GetSwingMotorSettings(), n = j.c.GetTwistMotorSettings(); m.mMaxTorqueLimit = n.mMaxTorqueLimit = T0; m.mMinTorqueLimit = n.mMinTorqueLimit = -T0; } if (on !== j.on) { j.c.SetSwingMotorState(st); j.c.SetTwistMotorState(st); } } j.on = on; }
  }
  // one joint on its own. k: share of its peak torque, f: how quickly it gets there (Hz)
  flex(i, k, f = 6) {
    const j = this.at[i]; if (!j) return; const J = this.ph.J, on = k > 0.01, t = HOLD[i] * k; if (on === j.on && (!on || (Math.abs(t - j.t) < HOLD[i] * 0.025 && Math.abs(f - j.f) < 0.3))) return; j.t = t; j.f = f; this.hold = -1; const st = on ? J.EMotorState_Position : J.EMotorState_Off, set = (m) => { m.mMaxTorqueLimit = t; m.mMinTorqueLimit = -t; m.mSpringSettings.mFrequency = f; };
    if (j.c.kind === 1) { if (on) set(j.c.GetMotorSettings()); if (on !== j.on) j.c.SetMotorState(st); } else { if (on) { set(j.c.GetSwingMotorSettings()); set(j.c.GetTwistMotorSettings()); } if (on !== j.on) { j.c.SetSwingMotorState(st); j.c.SetTwistMotorState(st); } } j.on = on;
  }
  // where a joint should go: rotation of the part inside its parent, or the bend of a hinge
  aim(i, q) { const j = this.at[i]; if (!j) return; this.ph.q.Set(q[0], q[1], q[2], q[3]); j.c.SetTargetOrientationBS(this.ph.q); }
  bend(i, a) { const j = this.at[i]; if (j) j.c.SetTargetAngle(a); }
  // out of the way until the body is needed again
  park() { this.h.forEach((h, i) => { this.ph.weight(h, 1); this.ph.layer(h, LAYER.RAGDOLL); this.ph.setVel(h, 0, 0, 0, 0, 0, 0); this.ph.place(h, i * 0.6, -60, 0, [0, 0, 0, 1], false); this.ph.sleep(h); }); this.muscle(0); this.parked = true; }
  impulse(part, ix, iy, iz, x, y, z) { const h = this.h[part]; if (!h) return; this.ph.wake(h); this.ph.impulse(h, ix, iy, iz, x, y, z); this.asleep = 0; }
  push(vx, vy, vz) { for (const h of this.h) { const v = this.ph.vel(h, {}); this.ph.wake(h); this.ph.setVel(h, v.x + vx, v.y + vy, v.z + vz); } this.asleep = 0; }
  // a blast at a point: whatever is nearer gets thrown harder, so the body tumbles instead of sailing off upright
  burst(x, y, z, v, lift) {
    const c = this.ph.read(this.h[1], {}), D = Math.max(0.5, Math.hypot(c.x - x, c.y - y, c.z - z)), o = {}, a = rand(-1, 1) * 3; let hx = c.x - x, hz = c.z - z; const hl = Math.hypot(hx, hz) || 1; hx /= hl; hz /= hl;
    for (let i = 0; i < this.h.length; i++) { const h = this.h[i], p = this.ph.read(h, o), dx = p.x - x, dy = p.y - y + 0.12, dz = p.z - z, d = Math.max(0.35, Math.hypot(dx, dy, dz)), s = v * clamp((D / d) ** 1.5, 0.5, 2.1), l = lift * clamp((D / d) ** 0.7, 0.6, 1.5), w = v * 0.45; this.ph.wake(h); this.ph.nudge(h, (dx / d) * s + rand(-0.6, 0.6), (dy / d) * s * 0.5 + l, (dz / d) * s + rand(-0.6, 0.6), -hz * w + rand(-2, 2), a, hx * w + rand(-2, 2)); } this.asleep = 0;
  }
  awake() { return this.ph.awake(this.h[0]) || this.ph.awake(this.h[1]) || this.ph.awake(this.h[9]); }
  // bodies -> world rotations and positions of every bone
  read(P) {
    const { wq, wp } = P, lp = P.body.lp, s = P.s, L = this.lq; for (let i = 0; i < PARTS.length; i++) {
      const b = B[PARTS[i][1]]; this.ph.read(this.h[i], T); const o = b * 4; wq[o] = T.qx; wq[o + 1] = T.qy; wq[o + 2] = T.qz; wq[o + 3] = T.qw; wp[b * 3] = T.x; wp[b * 3 + 1] = T.y; wp[b * 3 + 2] = T.z;
    }
    // bones without a body follow the one they hang on
    for (const i of FOLLOW()) { const p = PAR[i]; qmul(wq, i * 4, wq, p * 4, L, i * 4); qrot(wp, i * 3, wq, p * 4, lp[i * 3] * s, lp[i * 3 + 1] * s, lp[i * 3 + 2] * s); wp[i * 3] += wp[p * 3]; wp[i * 3 + 1] += wp[p * 3 + 1]; wp[i * 3 + 2] += wp[p * 3 + 2]; }
  }
  // shot off: the joint lets go and the loose body is parked out of the way
  sever(part) { this.cut[part] = 1; for (let k = 0; k < this.j.length; k++) if (this.j[k].i === part) { const j = this.j[k]; if (this.ph.joints.delete(j.c)) this.ph.sys.RemoveConstraint(j.c); this.j.splice(k--, 1); this.at[part] = null; } }
  dispose() { for (const j of this.j) { if (this.ph.joints.delete(j.c)) this.ph.sys.RemoveConstraint(j.c); } for (const h of this.h) this.ph.remove(h); this.h.length = this.j.length = this.at.length = 0; }
}
let fl = null, PAR = null;
function FOLLOW() { if (fl) return fl; const has = new Set(PARTS.map((p) => B[p[1]])); PAR = new Int16Array(NB); const list = []; const walk = subtree(ROOT); for (const i of walk) { PAR[i] = PARENT(i); if (!has.has(i)) list.push(i); } fl = list; return fl; }
import { parentOf as PARENT } from '../actors/skeleton.js';
export { PARTS };
