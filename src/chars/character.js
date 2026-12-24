// Shared body for everyone in the mall: pose pipeline (animation → hit reactions → aiming/IK → foot placement → skin), hit volumes and ground contact.
import { NB, B } from '../anim/clips.js';
import { Animator } from '../anim/animator.js';
import { Loco } from '../anim/loco.js';
import { CharMesh } from './charmesh.js';
import { BELOW } from '../anim/rig.js';
import { qrot, fromSAA, axis } from '../anim/quat.js';
import { clamp, damp, wrap, smooth, spring, rng } from '../core/math.js';

const Q = new Float32Array(4),
  T = new Float32Array(4),
  Y2 = 2 * Math.LN2,
  FADE = [
    ['ox', 'vx'],
    ['oz', 'vz'],
    ['oy', 'vy'],
  ];
// joints that can be knocked about, stiffness, damping, and which body region drives them
const FLINCH = [
  { j: B.spine, k: 95, c: 11, b: BELOW.spine },
  { j: B.chest, k: 85, c: 10, b: BELOW.chest },
  { j: B.head, k: 110, c: 11, b: BELOW.head },
  { j: B.larm, k: 70, c: 9, b: BELOW.larm },
  { j: B.rarm, k: 70, c: 9, b: BELOW.rarm },
  { j: B.lthigh, k: 160, c: 16, b: [15, 16, 17] },
  { j: B.rthigh, k: 160, c: 16, b: [19, 20, 21] },
];
// hit capsules: [joint a, joint b, radius, zone]
const CAPS = [
  [B.head, -1, 0.118, 'head'],
  [B.neck, B.head, 0.075, 'neck'],
  [B.chest, B.neck, 0.175, 'torso'],
  [B.spine, B.chest, 0.16, 'torso'],
  [B.hips, B.spine, 0.165, 'torso'],
  [B.larm, B.lfore, 0.062, 'larm'],
  [B.lfore, B.lhand, 0.052, 'larm'],
  [B.rarm, B.rfore, 0.062, 'rarm'],
  [B.rfore, B.rhand, 0.052, 'rarm'],
  [B.lthigh, B.lcalf, 0.092, 'lleg'],
  [B.lcalf, B.lfoot, 0.066, 'lleg'],
  [B.rthigh, B.rcalf, 0.092, 'rleg'],
  [B.rcalf, B.rfoot, 0.066, 'rleg'],
  [B.lfoot, B.ltoe, 0.05, 'lleg'],
  [B.rfoot, B.rtoe, 0.05, 'rleg'],
];

export class Character {
  constructor(g, id, db, o = {}) {
    this.g = g;
    this.id = id;
    this.mesh = new CharMesh(g.charLib, id, g.scene, g.dynShadow, o);
    this.rig = this.mesh.rig;
    this.def = this.rig.d;
    this.anim = new Animator(g.clips, db, { ...o.anim, loco: o.cycles && new Loco(g.loops, this.def.scale) });
    this.x = o.x || 0;
    this.y = o.y || 0;
    this.z = o.z || 0;
    this.yaw = o.yaw || 0;
    this.vy = 0;
    this.surf = 'tile';
    this.room = g.view.roomAt(this.x, this.y + 1, this.z);
    this.radius = o.radius || 0.27;
    this.height = 1.75;
    this.fl = FLINCH.map(f => ({ ...f, r: [0, 0, 0], v: [0, 0, 0] }));
    this.feet = [0, 1].map(i => ({
      i,
      j: i ? B.rfoot : B.lfoot,
      th: i ? B.rthigh : B.lthigh,
      kn: i ? B.rcalf : B.lcalf,
      toe: i ? B.rtoe : B.ltoe,
      // where ankle and toe ended up last frame, and which way the foot points
      ax: 0,
      az: 0,
      tx: 0,
      tz: 0,
      yaw: 0,
      // correction from the animated foot to the planted one, and its speed while it fades
      ox: 0,
      oz: 0,
      oy: 0,
      vx: 0,
      vz: 0,
      vy: 0,
      dy: 0, // floor under the foot, relative to the body
      sole: 0,
      down: false,
      roll: 0, // 1 once the weight is on the ball
      step: 0, // seconds left of a small corrective step
    }));
    this.settle = 0;
    this.bend = this.bendV = 0;
    this.drop = 0;
    this.extraDrop = 0;
    this.ik = 1;
    this.prevP = new Float32Array(NB * 3);
    this.velT = 1 / 60;
    this.lodSkip = 0;
  }
  // knock joint group near bone b; (dx,dy,dz) is the push direction, s the angular speed
  flinch(b, dx, dy, dz, s) {
    const up = [0, 1, 0];
    let i = 0,
      sg = 1;
    if (b === B.head || b === B.neck) i = 2;
    else if (b === B.chest || b === B.lclav || b === B.rclav) i = 1;
    else if (b === B.larm || b === B.lfore || b === B.lhand) {
      i = 3;
      sg = -1;
    } else if (b === B.rarm || b === B.rfore || b === B.rhand) {
      i = 4;
      sg = -1;
    } else if (b >= B.lthigh && b <= B.ltoe) {
      i = 5;
      sg = -1;
    } else if (b >= B.rthigh) {
      i = 6;
      sg = -1;
    }
    const kick = (f, k) => {
      const a = [up[1] * dz * sg, 0, -up[1] * dx * sg];
      f.v[0] += a[0] * k;
      f.v[1] += (rng.next() - 0.5) * k * 0.5;
      f.v[2] += a[2] * k;
    };
    kick(this.fl[i], s);
    if (i === 2) kick(this.fl[1], s * 0.35);
    if (i === 1) {
      kick(this.fl[0], s * 0.4);
      kick(this.fl[2], -s * 0.35);
    }
    if (i === 0) kick(this.fl[1], s * 0.5);
    if (i === 3 || i === 4) {
      kick(this.fl[1], s * 0.25);
      this.fl[1].v[1] += (i === 3 ? 1 : -1) * s * 0.4 * Math.sign(dz * Math.cos(this.yaw) + dx * Math.sin(this.yaw) || 1);
    }
  }
  applyFlinch(dt) {
    const R = this.rig;
    for (const f of this.fl) {
      const m = Math.abs(f.r[0]) + Math.abs(f.r[1]) + Math.abs(f.r[2]) + Math.abs(f.v[0]) + Math.abs(f.v[2]);
      if (m < 0.002) continue;
      const n = Math.max(1, Math.ceil(dt / 0.012)),
        h = dt / n;
      for (let q = 0; q < n; q++)
        for (let k = 0; k < 3; k++) {
          f.v[k] += (-f.k * f.r[k] - f.c * f.v[k]) * h;
          f.r[k] = clamp(f.r[k] + f.v[k] * h, -1.1, 1.1);
        }
      fromSAA(Q, 0, f.r[0], f.r[1], f.r[2]);
      R.turn(f.j, Q, f.b);
    }
  }
  // rotate the head toward a world point within comfortable limits
  lookAt(x, y, z, w = 1, maxYaw = 1.15, maxPitch = 0.6) {
    const R = this.rig,
      P = R.P,
      h = B.head * 3;
    const dx = x - P[h],
      dy = y - P[h + 1] - 0.08,
      dz = z - P[h + 2];
    qrot(T, 0, R.G, B.chest * 4, 0, 0, 1);
    const cy = Math.atan2(T[0], T[2]);
    qrot(T, 0, R.G, B.head * 4, 0, 0, 1);
    const hy = Math.atan2(T[0], T[2]),
      hp = Math.asin(clamp(T[1], -1, 1));
    let ty = clamp(wrap(Math.atan2(dx, dz) - cy), -maxYaw, maxYaw),
      tp = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -maxPitch, maxPitch);
    const a = wrap(cy + ty - hy) * w,
      b = (tp - hp) * w;
    this.headYaw = (this.headYaw || 0) + (a - (this.headYaw || 0)) * 0.14;
    this.headPitch = (this.headPitch || 0) + (b - (this.headPitch || 0)) * 0.14;
    const y2 = hy + this.headYaw;
    for (const [j, k, l] of [
      [B.neck, 0.4, BELOW.neck],
      [B.head, 0.6, BELOW.head],
    ]) {
      R.turn(j, axis(0, 1, 0, this.headYaw * k), l);
      R.turn(j, axis(Math.cos(y2), 0, -Math.sin(y2), -this.headPitch * k), l);
    }
  }
  // Builds the final pose. hooks.upper runs before the feet are planted, hooks.late after.
  pose(dt, hooks = {}) {
    const R = this.rig,
      P = R.P,
      W = this.g.world;
    this.prevP.set(P.subarray(0, NB * 3));
    this.velT = dt;
    R.hipDrop = 0;
    if (this.jump !== false) this.resetFeet();
    R.fkBody(this.anim.pos, this.anim.rot, this.x, this.y, this.z, this.yaw);
    hooks.upper?.(dt);
    this.applyFlinch(dt);
    hooks.arms?.(dt);
    if (this.ik > 0) this.plantFeet(dt, W);
    else this.resetFeet();
    hooks.late?.(dt);
    R.extras();
    hooks.fingers?.(dt);
    this.mesh.commit();
    if (this.jump !== false) {
      this.jump = false;
      this.prevP.set(P.subarray(0, NB * 3));
    } // no usable previous pose: joint speeds start at zero
  }
  // Keeps planted feet where they are. The animation says when a foot carries weight; from then until it lifts, heel or ball stays on its spot and the
  // foot keeps its heading whatever the body above does. The difference fades out while the foot swings. Standing still, a foot that ends up too
  // far from under the body takes a small step.
  plantFeet(dt, W) {
    const R = this.rig,
      P = R.P,
      d = this.def,
      an = this.anim,
      still = an.standing,
      long = an.stride - 1,
      way = this.yaw + (an.loco?.dir || 0),
      wx = Math.sin(way),
      wz = Math.cos(way),
      hx = P[0],
      hz = P[2],
      fade = Y2 / 0.075,
      ease = Math.exp(-fade * dt),
      inv = 1 / Math.max(dt, 1e-3),
      sp = Math.hypot(this.x - (this.bx ?? this.x), this.z - (this.bz ?? this.z)) * inv,
      far = still ? 0.36 : 0.2,
      twist = still ? 1 : 0.7;
    this.bx = this.x;
    this.bz = this.z;
    if (still) this.pickStep(dt);
    let lo = 0;
    for (const f of this.feet) {
      const j = f.j * 3,
        t = f.toe * 3;
      let ax = P[j],
        az = P[j + 2],
        lift = P[j + 1] - this.y - d.ankle;
      const toe = P[t + 1] - this.y - d.toeH,
        hi = Math.min(lift, toe);
      f.x0 = ax;
      f.z0 = az;
      if (long) {
        const e = ((ax - hx) * wx + (az - hz) * wz) * long;
        ax += e * wx;
        az += e * wz;
      }
      const dx = P[t] - P[j],
        dz = P[t + 2] - P[j + 2];
      qrot(T, 0, R.G, f.j * 4, ...d.across[f.i]);
      const yaw = Math.atan2(-T[2], T[0]);
      // a foot only lands once it has stopped travelling, so a blend between two moves cannot nail it to the floor in mid-air
      const slow =
        this.jump !== false || Math.hypot(ax - f.rx, az - f.rz) * inv < 1 + 0.25 * sp || Math.hypot(ax + dx - f.rtx, az + dz - f.rtz) * inv < 1 + 0.25 * sp;
      f.rx = ax;
      f.rz = az;
      f.rtx = ax + dx;
      f.rtz = az + dz;
      const c = an.contact[f.i],
        was = f.down;
      let arc = 0;
      f.down = was ? c > 0.4 : c > 0.6 && slow && hi < 0.08;
      if (f.step > 0) {
        f.step -= dt;
        const k = clamp(1 - f.step / f.dur, 0, 1),
          u = 1 - smooth(0, 1, k);
        f.ox = f.sx * u;
        f.oz = f.sz * u;
        f.oy = f.sy * u;
        arc = Math.sin(Math.PI * k) * f.high;
        f.down = f.step <= 0 && c > 0.4;
        if (c < 0.4) f.step = 0; // it is swinging anyway
      }
      if (f.down && was) {
        f.oy = clamp(wrap(f.yaw - yaw), -twist, twist);
        // weight rolls from the heel to the ball of the foot
        const c = Math.cos(f.oy),
          s = Math.sin(f.oy),
          k = (f.roll = smooth(0.004, 0.04, lift - toe));
        f.ox = f.ax + (f.tx - (dx * c + dz * s) - f.ax) * k - ax;
        f.oz = f.az + (f.tz - (dz * c - dx * s) - f.az) * k - az;
        f.vx = f.vz = f.vy = 0;
        // left behind: catch up with a quick step instead of dragging along the floor
        if (Math.hypot(f.ox, f.oz) > far) this.startStep(f, 0.16, 0.045);
      } else if (!f.down && f.step <= 0)
        for (const [o, v] of FADE) {
          const q = f[v] + f[o] * fade;
          f[o] = ease * (f[o] + q * dt);
          f[v] = ease * (f[v] - q * fade * dt);
        }
      if (f.down && !was && this.jump === false) this.onStep?.(f, ax + f.ox, az + f.oz);
      const cy = Math.cos(f.oy),
        sy = Math.sin(f.oy);
      f.ax = ax + f.ox;
      f.az = az + f.oz;
      f.tx = f.ax + dx * cy + dz * sy;
      f.tz = f.az + dz * cy - dx * sy;
      f.yaw = yaw + f.oy;
      const gr = W.ground(f.ax, this.y + 0.05, f.az, 0.5),
        gy = gr.y < this.y - 0.55 ? this.y : gr.y;
      f.surf = gr.surf;
      f.dy += (clamp(gy - this.y, -0.42, 0.42) - f.dy) * damp(0.045, dt);
      f.sole += ((f.down ? -hi : Math.max(0, -hi)) - f.sole) * damp(0.03, dt);
      f.ty = P[j + 1] + f.dy + clamp(f.sole, -0.09, 0.09) + arc;
      lo = Math.min(lo, f.dy);
    }
    this.drop += (lo - this.extraDrop - this.drop) * damp(0.07, dt);
    // bend the knees when a planted foot would otherwise be out of reach
    let need = 0;
    for (const f of this.feet)
      if (f.down) {
        const a = f.th * 3,
          h = Math.hypot(f.ax - P[a], f.az - P[a + 2]);
        // once the heel has come up the leg may trail: the foot peels off instead of pulling the hips down
        need = Math.max(need, (P[a + 1] + this.drop - f.ty - Math.sqrt(Math.max(0.04, d.reach * d.reach - h * h))) * (1 - f.roll));
      }
    spring(this, 'bend', 'bendV', Math.min(need, 0.14), 0.05, dt);
    const dr = (this.drop - this.bend) * this.ik;
    if (Math.abs(dr) > 1e-4) for (let i = 0; i < NB; i++) P[i * 3 + 1] += dr;
    for (const f of this.feet) {
      const k = f.kn * 3,
        a = f.th * 3,
        c = Math.cos(f.oy * 0.5),
        s = Math.sin(f.oy * 0.5);
      qrot(T, 0, R.G, f.th * 4, 0, 0, 1);
      const tx = f.x0 + (f.ax - f.x0) * this.ik,
        tz = f.z0 + (f.az - f.z0) * this.ik,
        mx = P[k] - (P[a] + tx) / 2 + T[0] * 0.35,
        mz = P[k + 2] - (P[a + 2] + tz) / 2 + T[2] * 0.35;
      R.limb(f.th, f.kn, f.j, tx, Math.max(f.ty, this.y - 0.5), tz, mx * c + mz * s, 0, mz * c - mx * s, this.ik);
      if (Math.abs(f.oy) > 1e-3) R.pre(f.j, axis(0, 1, 0, f.oy * this.ik));
      R.fkSub([f.toe]);
    }
  }
  // Standing: when a foot has been left behind or twisted, lift it back under the body. One foot at a time; the other follows if it needs to.
  pickStep(dt) {
    this.settle -= dt;
    const [l, r] = this.feet;
    if (l.step > 0 || r.step > 0) return;
    const off = f => Math.hypot(f.ox, f.oz) / 0.1 + Math.abs(f.oy) / 0.42,
      a = off(l),
      b = off(r),
      f = a > b ? l : r,
      e = Math.max(a, b);
    if (!f.down || e < (this.settle > 0 ? 0.35 : 1)) return;
    this.startStep(f, clamp(0.34 - 0.07 * e, 0.17, 0.3), clamp(0.02 + 0.02 * e, 0.025, 0.06));
    this.settle = 0.6;
  }
  startStep(f, time, high) {
    f.step = f.dur = time;
    f.high = high;
    f.sx = f.ox;
    f.sz = f.oz;
    f.sy = f.oy;
    f.vx = f.vz = f.vy = 0;
  }
  resetFeet() {
    for (const f of this.feet) {
      f.ox = f.oz = f.oy = f.vx = f.vz = f.vy = f.step = 0;
      f.down = false;
    }
    this.bx = this.bz = undefined;
  }
  // tip the whole body around the point it stands on; x and z are the angles toward +x and +z
  tilt(x, z) {
    const a = Math.hypot(x, z);
    if (a < 1e-3) return;
    const R = this.rig,
      P = R.P,
      q = axis(z / a, 0, -x / a, a);
    for (let i = 0; i < NB; i++) {
      const k = i * 3;
      qrot(T, 0, q, 0, P[k] - this.x, P[k + 1] - this.y, P[k + 2] - this.z);
      P[k] = this.x + T[0];
      P[k + 1] = this.y + T[1];
      P[k + 2] = this.z + T[2];
      R.pre(i, q);
    }
  }
  jointVel(b, out) {
    const i = b * 3,
      k = 1 / Math.max(this.velT, 1 / 120);
    for (let c = 0; c < 3; c++) out[c] = clamp((this.rig.P[i + c] - this.prevP[i + c]) * k, -7, 7);
  }
  // nearest body part hit by a ray → {t, bone, zone, x,y,z} or null
  rayHit(ox, oy, oz, dx, dy, dz, max, grow = 0) {
    const P = this.rig.P,
      cx = P[0] - ox,
      cy = P[1] + 0.1 - oy,
      cz = P[2] - oz,
      t0 = cx * dx + cy * dy + cz * dz,
      px = cx - dx * t0,
      py = cy - dy * t0,
      pz = cz - dz * t0;
    if (px * px + py * py + pz * pz > 1.7 || t0 < -1.4 || t0 > max + 1.4) return null;
    let best = null;
    for (const [a, b, r0, zone] of CAPS) {
      const r = r0 + grow,
        i = a * 3;
      let ax = P[i],
        ay = P[i + 1],
        az = P[i + 2],
        bx,
        by,
        bz;
      if (b < 0) {
        qrot(T, 0, this.rig.G, a * 4, 0, 0.085, 0.02);
        ax += T[0];
        ay += T[1];
        az += T[2];
        bx = ax;
        by = ay + 0.001;
        bz = az;
      } else {
        bx = P[b * 3];
        by = P[b * 3 + 1];
        bz = P[b * 3 + 2];
      }
      const t = rayCapsule(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, r);
      if (t >= 0 && t < max && (!best || t < best.t)) best = { t, bone: a, zone };
    }
    if (best) {
      best.x = ox + dx * best.t;
      best.y = oy + dy * best.t;
      best.z = oz + dz * best.t;
    }
    return best;
  }
  headPos(out) {
    qrot(T, 0, this.rig.G, B.head * 4, 0, 0.08, 0.08);
    const h = B.head * 3;
    out.x = this.rig.P[h] + T[0];
    out.y = this.rig.P[h + 1] + T[1];
    out.z = this.rig.P[h + 2] + T[2];
    return out;
  }
  joint(b, out = {}) {
    out.x = this.rig.P[b * 3];
    out.y = this.rig.P[b * 3 + 1];
    out.z = this.rig.P[b * 3 + 2];
    return out;
  }
  // open wound on the skin at a world point near a bone
  wound(bone, x, y, z, dx, dy, dz, r) {
    const o = [0, 0, 0];
    this.mesh.toBind(bone, x, y, z, o);
    const m = this.mesh.m,
      p = m.pos;
    let bi = -1,
      bd = 0.03;
    for (let i = 0; i < m.j.nv; i++) {
      const a = p[i * 3] - o[0],
        b = p[i * 3 + 1] - o[1],
        c = p[i * 3 + 2] - o[2],
        d = a * a + b * b + c * c;
      if (d < bd) {
        bd = d;
        bi = i;
      }
    }
    if (bi >= 0) this.mesh.wound(p[bi * 3], p[bi * 3 + 1], p[bi * 3 + 2], r);
  }
  dispose() {
    this.mesh.dispose();
  }
}
export function rayCapsule(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, r) {
  const bax = bx - ax,
    bay = by - ay,
    baz = bz - az,
    oax = ox - ax,
    oay = oy - ay,
    oaz = oz - az,
    baba = bax * bax + bay * bay + baz * baz,
    bard = bax * dx + bay * dy + baz * dz,
    baoa = bax * oax + bay * oay + baz * oaz,
    rdoa = dx * oax + dy * oay + dz * oaz,
    oaoa = oax * oax + oay * oay + oaz * oaz;
  const a = baba - bard * bard;
  let b = baba * rdoa - baoa * bard,
    c = baba * oaoa - baoa * baoa - r * r * baba,
    h = b * b - a * c;
  if (h >= 0 && a > 1e-9) {
    const t = (-b - Math.sqrt(h)) / a,
      y = baoa + t * bard;
    if (y > 0 && y < baba) return t;
    const q = y <= 0 ? [oax, oay, oaz] : [ox - bx, oy - by, oz - bz];
    b = dx * q[0] + dy * q[1] + dz * q[2];
    c = q[0] * q[0] + q[1] * q[1] + q[2] * q[2] - r * r;
    h = b * b - c;
    if (h > 0) return -b - Math.sqrt(h);
    return -1;
  }
  if (a <= 1e-9) {
    b = rdoa;
    c = oaoa - r * r;
    h = b * b - c;
    if (h > 0) return -b - Math.sqrt(h);
  }
  return -1;
}
