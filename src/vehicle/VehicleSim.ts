import { Quaternion, Vector3 } from 'three';
import { RAPIER, PhysicsWorld, GR, DT } from '../sim/PhysicsWorld';
import { newHit, type GroundHit } from '../world/Ground';
import { SURF_INFO, Surf } from '../world/CityPlan';
import { CrushBody } from './Crush';
import { DamageState } from './DamageState';
import { peakTorque, type VehicleSpec } from './specs';
import type { EventBus } from '../core/events';
import { clamp, damp, lerp, moveTowards, qrot, qrotInv, saturate, noise3, yawOf } from '../core/math';

export interface Controls {
  /** 0..1 */ throttle: number; /** 0..1 */ brake: number; /** -1..1, + = left */ steer: number;
  handbrake: number; /** request reverse gear (automatic) */ reverse: boolean; horn: boolean;
}
export class Wheel {
  /** local position of the contact point at static ride height */
  x = 0; z = 0; front = false; left = false;
  /** suspension compression relative to static (m, + = bump) */
  comp = 0; compV = 0;
  spin = 0; angle = 0; steer = 0;
  load = 0; contact = false; sx = 0; sy = 0;
  /** normalised slip magnitude, 1 = peak grip */
  slip = 0; slideV = 0; fx = 0; fy = 0;
  temp = 45; hit: GroundHit = newHit(); wx = 0; wy = 0; wz = 0;
  staticLoad = 0; k = 0; c = 0; driven = false; bumpHit = 0;
}
const KP = 0.105, AP = 0.142, SLIDE = 0.78, SUB = 4;
/** Normalised tyre curve: 1 at the peak, falling to SLIDE when fully sliding. */
const tyre = (s: number) => { const g = (2 * s) / (1 + s * s); return s < 1 ? g : SLIDE + (1 - SLIDE) * g * g; };
const _v = new Vector3(), _p = new Vector3();

/** Per-step assist activity, read by the dashboard. */
export interface Assists { abs: boolean; tcs: number; esc: number; steerAssist: number; manual: boolean }

export class VehicleSim {
  body: RAPIER.RigidBody;
  colliders: RAPIER.Collider[] = [];
  wheels: Wheel[] = [];
  crush: CrushBody;
  dmg: DamageState;
  ctrl: Controls = { throttle: 0, brake: 0, steer: 0, handbrake: 0, reverse: false, horn: false };
  absOn = false; tcsOn = false; assists: Assists = { abs: true, tcs: 1, esc: 1, steerAssist: 1, manual: false };

  pos = new Vector3(); quat = new Quaternion(); vel = new Vector3(); ang = new Vector3(); com = new Vector3();
  prevPos = new Vector3(); prevQuat = new Quaternion();
  up = new Vector3(0, 1, 0); fwd = new Vector3(0, 0, 1); left = new Vector3(1, 0, 0);
  /** signed forward speed m/s */
  speed = 0;
  /** smoothed local acceleration in g (x lateral, z longitudinal) for camera and body effects */
  gx = 0; gz = 0; gy = 0;
  engineW: number; rpm: number; gear = 1; shiftT = 0; shiftTo = 0; engineOn = true; boost = 0; throttleEff = 0; limiter = false; stallT = 0;
  steerAngle = 0; airTime = 0; beta = 0; grounded = 4; private sinceShift = 1; private lastV = new Vector3();
  driverless = false; siren = false; isPlayer = false; isPolice = false; tag = ''; /** body colour, so debris matches */ paint = '#8a8d90';
  /** cheap flag for solver broad-phase */
  active = true;
  /** parked and asleep: costs nothing until something touches it */
  dormant = false;
  /** set by the crush solver */
  contactT = 9; /** seconds left in which a much heavier car may have thrown this one */ flungT = 0; lastHitSpeed = 0; lastHitT = 9; scrapeT = 0;
  id: number; private static nextId = 1;
  /** Weight multiplier. The car's own forces are scaled to match, so it drives the same and only what it hits can tell. */
  heft = 1; private inertia = { x: 1, y: 1, z: 1 };
  /** velocity handed to the rigid body solver, null when it does not matter */ private handed: { x: number; y: number; z: number } | null = null;
  readonly peakT: number; private noiseSeed = Math.random() * 100;
  lights = { head: false, brake: 0, reverse: false, turnL: false, turnR: false, hazard: false };

  constructor(public spec: VehicleSpec, public pw: PhysicsWorld, public bus: EventBus, x: number, y: number, z: number, yaw: number) {
    this.id = VehicleSim.nextId++;
    const d = spec.dims, m = spec.mass;
    this.peakT = peakTorque(spec);
    this.crush = new CrushBody(d, spec.stiff, m);
    this.dmg = new DamageState(this);
    const I = this.inertia = { x: (m / 12) * (d.H * d.H + d.L * d.L) * 0.86, y: (m / 12) * (d.L * d.L + d.W * d.W) * 0.92, z: (m / 12) * (d.W * d.W + d.H * d.H) * 1.05 };
    const desc = RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
      .setAdditionalMassProperties(m, { x: 0, y: spec.cgH, z: spec.cgZ }, I, { x: 0, y: 0, z: 0, w: 1 }).setAngularDamping(0.04).setLinearDamping(0);
    this.body = pw.world.createRigidBody(desc);
    this.buildColliders();
    this.engineW = (spec.engine.idle * Math.PI) / 30; this.rpm = spec.engine.idle;
    const fShare = (spec.cgZ + d.WB / 2) / d.WB;
    for (let i = 0; i < 4; i++) {
      const w = new Wheel(); w.front = i < 2; w.left = i % 2 === 0;
      w.x = (w.left ? 1 : -1) * d.track / 2; w.z = w.front ? d.WB / 2 : -d.WB / 2;
      w.staticLoad = m * 9.81 * (w.front ? fShare : 1 - fShare) / 2;
      const mc = w.staticLoad / 9.81, om = 2 * Math.PI * (w.front ? spec.freqF : spec.freqR);
      w.k = mc * om * om; w.c = 2 * spec.damp * mc * om;
      w.driven = spec.drive === 'AWD' || (spec.drive === 'FWD') === w.front;
      this.wheels.push(w);
    }
    this.readBody(); this.prevPos.copy(this.pos); this.prevQuat.copy(this.quat);
  }
  private buildColliders() {
    const d = this.spec.dims, w = this.pw.world, zf = this.crush.zf, zr = this.crush.zr;
    const box = (hx: number, y0: number, y1: number, z0: number, z1: number, grp: number, fr: number) => {
      const c = w.createCollider(RAPIER.ColliderDesc.cuboid(hx, (y1 - y0) / 2, (z1 - z0) / 2).setTranslation(0, (y0 + y1) / 2, (z0 + z1) / 2)
        .setDensity(0).setCollisionGroups(grp).setFriction(fr).setRestitution(0.02), this.body);
      this.colliders.push(c);
    };
    // rigid passenger cell, only reached once the crush zones are used up
    const inF = Math.min(0.8, d.FO + 0.1), inR = Math.min(0.72, d.L - d.WB - d.FO + 0.06);
    box(d.W / 2 - 0.36, d.clear + 0.03, d.belt - 0.06, zr + inR, zf - inF, GR.veh, 0.45);
    if (this.spec.body === 'box' || this.spec.body === 'van') box(d.W / 2 - 0.4, d.belt - 0.1, d.H - 0.45, zr + inR, zf - inF - 0.6, GR.veh, 0.45);
    else box(d.W / 2 - 0.46, d.belt - 0.1, d.H - 0.42, -d.WB * 0.3, d.WB * 0.12, GR.veh, 0.45);
    // outer hull pushes light props through the normal solver
    box(d.W / 2, d.clear, d.hood, zr + 0.03, zf - 0.03, GR.hull, 0.4);
    if (d.H - d.hood > 0.25) box(d.W / 2 - 0.22, d.hood, d.H - 0.05, -d.WB * 0.42, d.WB * 0.22, GR.hull, 0.4);
  }
  destroy() { this.pw.world.removeRigidBody(this.body); }
  /** What the rest of the world feels when this car runs into it, kg. */
  get mass() { return this.spec.mass * this.heft; }
  setHeft(k: number) {
    if (k === this.heft) return; this.heft = k; const I = this.inertia;
    this.body.setAdditionalMassProperties(this.mass, { x: 0, y: this.spec.cgH, z: this.spec.cgZ }, { x: I.x * k, y: I.y * k, z: I.z * k }, { x: 0, y: 0, z: 0, w: 1 }, !this.dormant);
    this.body.recomputeMassPropertiesFromColliders(); // otherwise the new mass only counts one step late, and the car hops
  }

  /** Put a stationary, unattended car to sleep. */
  rest() { if (this.dormant) return; this.dormant = true; this.vel.set(0, 0, 0); this.ang.set(0, 0, 0); this.speed = 0; this.gx = this.gy = this.gz = 0; for (const w of this.wheels) { w.spin = 0; w.slideV = 0; w.slip = 0; } this.body.setLinvel({ x: 0, y: 0, z: 0 }, false); this.body.setAngvel({ x: 0, y: 0, z: 0 }, false); this.body.sleep(); }
  readBody() {
    const t = this.body.translation(), q = this.body.rotation(), v = this.body.linvel(), a = this.body.angvel();
    this.pos.set(t.x, t.y, t.z); this.quat.set(q.x, q.y, q.z, q.w); this.vel.set(v.x, v.y, v.z); this.ang.set(a.x, a.y, a.z);
    qrot(q, 0, 1, 0, this.up); qrot(q, 0, 0, 1, this.fwd); qrot(q, 1, 0, 0, this.left);
    qrot(q, 0, this.spec.cgH, this.spec.cgZ, this.com).add(this.pos);
    this.speed = this.vel.dot(this.fwd);
  }
  get yaw() { return yawOf(this.quat); }
  /** Largest road-wheel angle the steering will ask for at this speed. */
  maxSteer() { const s = this.spec, V = Math.abs(this.speed); return clamp(Math.atan((s.dims.WB * s.mu * 9.81 * 1.15) / Math.max(V * V, 1)) + 0.1, 0.05, (s.steerMax * Math.PI) / 180); }
  get kmh() { return Math.abs(this.speed) * 3.6; }
  velAt(x: number, y: number, z: number, out: Vector3) {
    const rx = x - this.com.x, ry = y - this.com.y, rz = z - this.com.z, a = this.ang;
    return out.set(this.vel.x + a.y * rz - a.z * ry, this.vel.y + a.z * rx - a.x * rz, this.vel.z + a.x * ry - a.y * rx);
  }
  toWorld(x: number, y: number, z: number, out: Vector3) { return qrot(this.quat, x, y, z, out).add(this.pos); }
  toLocal(x: number, y: number, z: number, out: Vector3) { return qrotInv(this.quat, x - this.pos.x, y - this.pos.y, z - this.pos.z, out); }
  teleport(x: number, y: number, z: number, yaw: number, speed = 0) {
    this.body.setTranslation({ x, y, z }, true); this.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);
    this.body.setLinvel({ x: Math.sin(yaw) * speed, y: 0, z: Math.cos(yaw) * speed }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.handed = null; for (const w of this.wheels) { w.spin = speed / this.spec.dims.R; w.sx = w.sy = w.comp = 0; }
    this.readBody(); this.prevPos.copy(this.pos); this.prevQuat.copy(this.quat); this.lastV.copy(this.vel);
    this.steerAngle = 0; this.gear = 1; if (speed > 5) this.autoPick(speed);
  }
  private autoPick(v: number) {
    const s = this.spec; for (let g = 1; g <= s.gears.length; g++) { this.gear = g; if ((v / s.dims.R) * s.gears[g - 1] * s.final * 9.55 < s.engine.redline * 0.62) break; }
    this.engineW = Math.max((v / s.dims.R) * s.gears[this.gear - 1] * s.final, (s.engine.idle * Math.PI) / 30);
  }
  torqueAt(rpm: number) {
    const c = this.spec.engine.curve; if (rpm <= c[0][0]) return c[0][1] * saturate(rpm / c[0][0]);
    for (let i = 1; i < c.length; i++) if (rpm < c[i][0]) return lerp(c[i - 1][1], c[i][1], (rpm - c[i - 1][0]) / (c[i][0] - c[i - 1][0]));
    return 0;
  }
  ratio() { const s = this.spec; return this.gear === 0 ? 0 : this.gear < 0 ? -s.reverse * s.final : s.gears[this.gear - 1] * s.final; }
  requestShift(dir: 1 | -1) {
    if (this.shiftT > 0) return;
    const g = clamp(this.gear + dir, -1, this.dmg.maxGear);
    if (g === this.gear || (g < 0 && this.speed > 3)) return;
    // refuse a money shift
    if (dir < 0 && g > 0 && Math.abs(this.speed / this.spec.dims.R) * this.spec.gears[g - 1] * this.spec.final * 9.55 > this.spec.engine.redline * 1.06) return;
    this.shiftTo = g; this.shiftT = this.spec.shiftTime * (1 + this.dmg.trans); this.sinceShift = 0;
  }
  private autobox(dt: number, thr: number) {
    this.sinceShift += dt;
    const s = this.spec, e = s.engine, v = this.speed;
    if (this.shiftT > 0) return;
    if (this.ctrl.reverse) { if (this.gear > 0 && v < 1.5) this.requestShift(-1), (this.shiftTo = -1); return; }
    if (this.gear <= 0) { if (v > -1.5) { this.shiftTo = 1; this.shiftT = s.shiftTime * 0.7; } return; }
    if (this.assists.manual) return;
    const road = (Math.max(v, 0) / s.dims.R) * s.final * 9.55, up = lerp(e.idle + (e.redline - e.idle) * 0.27, e.redline * 0.945, Math.pow(thr, 1.4));
    const now = road * s.gears[this.gear - 1];
    if (this.gear < Math.min(s.gears.length, this.dmg.maxGear) && Math.min(now, this.rpm * 1.02) > up && this.sinceShift > 0.45) { this.requestShift(1); return; }
    if (this.gear > 1 && this.sinceShift > 0.4) {
      const lower = road * s.gears[this.gear - 2], kick = lerp(e.idle + (e.redline - e.idle) * 0.13, e.redline * 0.6, Math.pow(thr, 1.6));
      if (now < kick && lower < e.redline * 0.88) this.requestShift(-1);
    }
  }

  /** Call once all impulses for a step are in, just before the rigid bodies are solved. */
  handOver() { this.handed = this.heft > 1 ? this.body.linvel() : null; }
  /** A light car squeezed between a very heavy one and a wall makes the rigid solver push back far too hard. Let the heavy car stop, not bounce. */
  private noRebound() {
    const a = this.handed; if (!a) return; this.handed = null; const b = this.body.linvel(), x = b.x - a.x, y = b.y - a.y + 9.81 * DT, z = b.z - a.z, l = Math.hypot(x, y, z); if (l < 0.15) return;
    const out = (b.x * x + b.y * y + b.z * z) / l - 0.6; if (out > 0) { const q = Math.min(out, l) / l; this.body.setLinvel({ x: b.x - x * q, y: b.y - y * q, z: b.z - z * q }, true); }
  }
  /** Cars hit by something enormous may leave the ground and spin, but not reach orbit. */
  private tame(dt: number) {
    this.flungT -= dt; const v = this.body.linvel(), a = this.body.angvel(), s = Math.hypot(a.x, a.y, a.z); if (v.y > 7) this.body.setLinvel({ x: v.x, y: 7, z: v.z }, true); if (s > 11) { const q = 11 / s; this.body.setAngvel({ x: a.x * q, y: a.y * q, z: a.z * q }, true); }
  }
  /** Suspension, tyres and drivetrain for one fixed step. Applies one linear and one angular impulse to the body. */
  step(dt = DT) {
    if (this.dormant) { if (this.body.isSleeping()) { this.prevPos.copy(this.pos); this.prevQuat.copy(this.quat); this.contactT += dt; this.lastHitT += dt; return; } this.dormant = false; }
    this.prevPos.copy(this.pos); this.prevQuat.copy(this.quat);
    this.noRebound(); if (this.flungT > 0) this.tame(dt); this.readBody();
    const s = this.spec, d = s.dims, dm = this.dmg, c = this.ctrl, A = this.assists, V = Math.abs(this.speed);
    const latV = this.vel.dot(this.left);
    this.beta = V > 3 ? Math.atan2(latV, Math.max(V, 1)) : 0;
    this.contactT += dt; this.lastHitT += dt; this.scrapeT += dt;

    // --- controls
    let thr = this.engineOn ? c.throttle : 0;
    const maxA = this.maxSteer();
    let target = c.steer * maxA;
    if (A.steerAssist > 0 && V > 7) target += clamp(this.beta, -0.6, 0.6) * 0.55 * A.steerAssist * (1 - Math.min(1, Math.abs(c.steer)) * 0.35); // counter-steer into slides
    target = clamp(target, -(s.steerMax * Math.PI) / 180, (s.steerMax * Math.PI) / 180);
    this.steerAngle = moveTowards(this.steerAngle, target, lerp(2.7, 1.5, saturate(V / 45)) * (Math.abs(target) < Math.abs(this.steerAngle) ? 1.5 : 1) * dm.steerRate * dt);

    // --- wheels: ground contact and vertical load
    const n = this.wheels.length; let contacts = 0;
    const fTot = _acc.set(0, 0, 0), tTot = _tor.set(0, 0, 0);
    for (let i = 0; i < n; i++) {
      const w = this.wheels[i], wd = dm.wheels[i];
      w.bumpHit = 0;
      if (wd.off) { w.contact = false; w.load = 0; w.slip = 0; w.comp = -s.droop; continue; }
      const flat = wd.flat ? 0.055 * Math.min(1, wd.flat) : 0;
      this.toWorld(w.x, 0, w.z, _p);
      const px = _p.x, py = _p.y, pz = _p.z;
      this.pw.ground.sample(px, py + d.R, pz, w.hit);
      const h = w.hit, info = SURF_INFO[h.surf];
      let gy = h.h;
      if (V > 0.5) gy += noise3(px * 1.7, this.noiseSeed + i, pz * 1.7) * info.rough;
      const und = this.up.x * h.nx + this.up.y * h.ny + this.up.z * h.nz;
      const prev = w.comp;
      let x = und > 0.35 ? ((gy - py) * h.ny) / und : -9;
      x -= flat;
      if (x < -s.droop || x > 1.2) {
        w.contact = false; w.comp = moveTowards(w.comp, -s.droop, 2.2 * dt); w.compV = 0; w.load = 0;
      } else {
        w.contact = true; contacts++;
        const lim = s.travel * (1 - 0.6 * wd.sus);
        w.compV = clamp((x - prev) / dt, -4, 4);
        w.comp = x;
        let F = w.staticLoad * (1 - 0.3 * wd.sus) + w.k * x + (w.compV > 0 ? 0.75 : 1.25) * w.c * (1 - 0.65 * wd.sus) * w.compV;
        if (x > lim) { const o = x - lim; F += o * w.k * 9 + o * o * w.k * 90; w.bumpHit = o * 10; }
        w.load = clamp(F, 0, w.staticLoad * 9);
      }
      w.wx = px; w.wy = gy; w.wz = pz;
    }
    // anti-roll bars
    for (const [a, b, k] of [[0, 1, s.arbF], [2, 3, s.arbR]] as const) {
      const l = this.wheels[a], r = this.wheels[b];
      if (l.contact && r.contact) { const f = k * (l.comp - r.comp); l.load = Math.max(0, l.load + f); r.load = Math.max(0, r.load - f); }
    }
    if (contacts === 0) this.airTime += dt; else { if (this.airTime > 0.35) { let q = 0; for (const w of this.wheels) q = Math.max(q, w.compV); this.bus.emit('land', { vehicle: this, force: Math.max(q, 1) * Math.min(this.airTime, 2) }); } this.airTime = 0; }
    this.grounded = contacts;

    // --- stability control targets
    const L = d.WB, wantYaw = (this.speed * Math.tan(this.steerAngle)) / (L * (1 + (V / 26) ** 2)), yawErr = this.ang.dot(this.up) - clamp(wantYaw, -(9 / Math.max(V, 3)), 9 / Math.max(V, 3));
    let escCut = 1; const escBrake = [0, 0, 0, 0];
    if (A.esc > 0 && V > 8 && contacts > 2 && c.handbrake < 0.1) {
      const over = Math.max(0, Math.abs(this.beta) - lerp(0.42, 0.1, A.esc)), e = Math.abs(yawErr);
      if (over > 0) escCut = 1 - saturate(over * 5) * A.esc * 0.8;
      if (e > 0.22 && this.speed > 0) { const b = saturate((e - 0.22) * 1.4) * A.esc * 0.32; escBrake[yawErr > 0 ? 1 : 0] = b; }
    }

    // --- drivetrain + tyre substeps
    const h = dt / SUB, r = d.R, Iw = 1.1 * (d.R / 0.34) ** 2 * 1.15, e = s.engine;
    const brakeT = s.brakeG * s.mass * 9.81 * r * 0.5 * c.brake;
    const fxS = [0, 0, 0, 0], fyS = [0, 0, 0, 0];
    const vx = [0, 0, 0, 0], vy = [0, 0, 0, 0], mu = [0, 0, 0, 0];
    const dirs = _dirs;
    let spinMax = 0;
    for (let i = 0; i < n; i++) {
      const w = this.wheels[i], wd = dm.wheels[i], t = Math.tan(this.steerAngle);
      let st = 0;
      if (w.front) st = Math.atan(t / (1 - (w.left ? 1 : -1) * t * (d.track / (2 * L)))); // Ackermann
      w.steer = st + wd.toe;
      const cs = Math.cos(w.steer), sn = Math.sin(w.steer), N = w.hit, D = dirs[i];
      let fx = this.fwd.x * cs + this.left.x * sn, fy = this.fwd.y * cs + this.left.y * sn, fz = this.fwd.z * cs + this.left.z * sn;
      const dn = fx * N.nx + fy * N.ny + fz * N.nz; fx -= N.nx * dn; fy -= N.ny * dn; fz -= N.nz * dn;
      const il = 1 / (Math.hypot(fx, fy, fz) || 1); D.fx = fx * il; D.fy = fy * il; D.fz = fz * il;
      D.lx = N.ny * D.fz - N.nz * D.fy; D.ly = N.nz * D.fx - N.nx * D.fz; D.lz = N.nx * D.fy - N.ny * D.fx;
      if (w.contact) {
        this.velAt(w.wx, w.wy, w.wz, _v);
        vx[i] = _v.x * D.fx + _v.y * D.fy + _v.z * D.fz; vy[i] = _v.x * D.lx + _v.y * D.ly + _v.z * D.lz;
        const q = w.load / w.staticLoad, tT = 1 - 0.07 * saturate((60 - w.temp) / 40) - 0.14 * saturate((w.temp - 115) / 60);
        // standing water: grip collapses with speed as the tyre planes
        const aqua = w.hit.puddle > 0 ? 1 - 0.55 * w.hit.puddle * saturate((V - 14) / 18) : 1;
        mu[i] = (w.front ? s.mu : s.muRear) * this.pw.ground.gripAt(w.hit) * (1 - this.pw.ground.slickAt(w.wx, w.wy, w.wz)) * clamp(1 - 0.11 * (q - 1), 0.62, 1.1) * tT * wd.grip * aqua;
      }
      if (w.driven) spinMax = Math.max(spinMax, w.sx / KP);
    }
    // traction control
    this.absOn = false; this.tcsOn = A.tcs > 0 && spinMax > 1.15 && thr > 0.1; if (A.tcs > 0 && spinMax > 1.15) thr *= 1 - saturate((spinMax - 1.15) * 0.65) * 0.92 * A.tcs;
    thr *= escCut;
    // shifting
    this.autobox(dt, c.throttle);
    let clutchOpen = false;
    if (this.shiftT > 0) { clutchOpen = true; thr *= 0.1; this.shiftT -= dt; if (this.shiftT <= 0) { this.gear = this.shiftTo; this.bus.emit('shift', { vehicle: this, gear: this.gear }); } }
    this.throttleEff = damp(this.throttleEff, thr, 25, dt);
    if (e.boost === 'turbo') this.boost = damp(this.boost, this.throttleEff * saturate((this.rpm - 1300) / 1500), this.throttleEff > this.boost ? 3.2 : 7, dt);
    else this.boost = e.boost ? this.throttleEff * saturate(this.rpm / e.redline + 0.2) : 0;
    const boostK = e.boost === 'turbo' ? 0.62 + 0.38 * this.boost : 1;
    const ratio = this.ratio(), idleW = (e.idle * Math.PI) / 30, redW = (e.redline * Math.PI) / 30, nDrv = s.drive === 'AWD' ? 4 : 2;
    const Iref = ratio ? (nDrv * Iw) / (ratio * ratio) : 1e9, rearShare = s.drive === 'AWD' ? s.awdRear : s.drive === 'RWD' ? 1 : 0;
    const W = this.wheels;
    for (let k = 0; k < SUB; k++) {
      // engine
      const rpm = this.engineW * 9.5493;
      if (this.engineW > redW) this.limiter = true; else if (this.engineW < redW - 22) this.limiter = false;
      let Te = 0;
      if (this.engineOn) {
        const idleAdd = saturate((idleW - this.engineW) / 22) * 0.55, a = Math.max(this.limiter ? 0 : this.throttleEff, idleAdd);
        Te = a * this.torqueAt(rpm) * boostK * dm.power * (dm.misfire > 0 && noise3(W[0].angle * 0.7, this.engineW * 0.02, this.noiseSeed) < dm.misfire * 0.8 - 0.9 ? 0.1 : 1) - (1 - a) * this.peakT * 0.11 * (0.35 + rpm / e.redline);
      } else Te = -this.peakT * 0.25 * saturate(this.engineW / 20);
      // driven shaft speed
      const wf = (W[0].spin + W[1].spin) / 2, wr = (W[2].spin + W[3].spin) / 2, wd = s.drive === 'AWD' ? wf * (1 - rearShare) + wr * rearShare : s.drive === 'RWD' ? wr : wf;
      const wg = wd * ratio;
      let Tc = 0, mult = 1;
      if (ratio && !clutchOpen) {
        const lockT = (this.engineW - wg) / (h * (1 / e.inertia + 1 / Iref)) * 0.85 + Te * (Iref / (Iref + e.inertia));
        let cap = this.peakT * 2.6;
        if (wg < idleW * 1.35) {
          const bite = saturate((this.engineW - idleW * 0.93) / (2300 / 9.55 - idleW)); // converter stall behaviour
          cap = this.peakT * (0.05 + 1.9 * bite * bite);
          mult = 1 + 0.85 * saturate(1 - wg / Math.max(this.engineW, 1)) * (this.throttleEff > 0.05 ? 1 : 0);
        }
        Tc = clamp(lockT, -cap, cap);
      }
      this.engineW = Math.max(0, this.engineW + (h * (Te - Tc)) / e.inertia);
      const Tw = Tc * ratio * 0.92 * mult;
      const Tax = [Tw * (1 - rearShare), Tw * rearShare];
      if (s.drive === 'AWD') { const q = clamp((wf - wr) * 90, -700, 700); Tax[0] -= q; Tax[1] += q; }
      for (let i = 0; i < 4; i++) {
        const w = W[i], wdg = dm.wheels[i];
        if (wdg.off) { fxS[i] = 0; fyS[i] = 0; w.spin *= 0.99; continue; }
        let T = 0;
        if (w.driven) {
          const o = W[i ^ 1], ax = w.front ? 0 : 1;
          const lock = 60 + s.lsd * Math.abs(Tax[ax]) * 0.5;
          T = Tax[ax] / 2 + clamp((o.spin - w.spin) * 70, -lock, lock);
        }
        let Fx = 0, Fy = 0;
        if (w.contact) {
          const wr2 = w.spin * r, lv = Math.max(Math.abs(vx[i]), Math.abs(wr2) * 0.6);
          w.sx = clamp((w.sx + (h * (wr2 - vx[i])) / 0.16) / (1 + (h * lv) / 0.16), -4, 4);
          w.sy = clamp((w.sy - (h * vy[i]) / 0.32) / (1 + (h * Math.abs(vx[i])) / 0.32), -1.4, 1.4);
          const lo = 0.13 * saturate(1 - V / 5), nx = (w.sx + lo * (wr2 - vx[i])) / KP, ny = (w.sy - lo * vy[i]) / AP, q = Math.hypot(nx, ny);
          w.slip = q;
          if (q > 1e-6) { const f = (mu[i] * w.load * tyre(q)) / q; Fx = f * nx; Fy = f * ny; }
          w.slideV = Math.hypot(wr2 - vx[i], vy[i]);
        } else { w.sx *= 0.9; w.sy *= 0.9; w.slip = 0; w.slideV = 0; }
        // brakes
        let Tb = brakeT * (w.front ? s.brakeBias : 1 - s.brakeBias) * 2 * 0.5 * wdg.brake * 1.0;
        if (A.abs && V > 2.5 && -w.sx / KP > 1.05 && Tb > 0) this.absOn = true; if (A.abs && V > 2.5 && -w.sx / KP > 1.05) Tb *= clamp(1 - (-w.sx / KP - 1.05) * 1.6, 0.06, 1);
        Tb += escBrake[i] * s.mass * 9.81 * r * 0.5;
        if (!w.front) Tb += c.handbrake * s.mass * 9.81 * r * 0.55;
        Tb += Math.abs(w.load) * r * (SURF_INFO[w.hit.surf].roll + (wdg.flat ? 0.045 : 0) + wdg.drag * 0.08);
        w.spin += (h * (T - Fx * r)) / Iw;
        const db = (h * Tb) / Iw; w.spin = Math.abs(w.spin) <= db ? 0 : w.spin - Math.sign(w.spin) * db;
        fxS[i] += Fx / SUB; fyS[i] += Fy / SUB;
      }
    }
    this.rpm = this.engineW * 9.5493;
    // stall / restart
    if (this.engineOn && this.rpm < e.idle * 0.45) { this.engineOn = false; this.stallT = 1.1; }
    if (!this.engineOn && !dm.engineDead) { this.stallT -= dt; if (this.stallT <= 0) { this.engineOn = true; this.engineW = idleW; } }

    for (let i = 0; i < 4; i++) {
      const w = W[i]; w.angle += w.spin * dt; w.fx = fxS[i]; w.fy = fyS[i];
      const heat = w.slideV * Math.hypot(fxS[i], fyS[i]) * 0.00022;
      w.temp += (heat - (w.temp - 25) * (0.018 + V * 0.0012) * (1 + this.pw.ground.wet * 2)) * dt;
      if (!w.contact) continue;
      const D = dirs[i], N = w.hit;
      const X = N.nx * w.load + D.fx * fxS[i] + D.lx * fyS[i], Y = N.ny * w.load + D.fy * fxS[i] + D.ly * fyS[i], Z = N.nz * w.load + D.fz * fxS[i] + D.lz * fyS[i];
      fTot.x += X; fTot.y += Y; fTot.z += Z;
      const rx = w.wx - this.com.x, ry = w.wy - this.com.y, rz = w.wz - this.com.z;
      tTot.x += ry * Z - rz * Y; tTot.y += rz * X - rx * Z; tTot.z += rx * Y - ry * X;
      if (w.bumpHit > 0.9 && w.compV > 1.2) dm.wheelImpact(i, w.bumpHit);
    }
    // aero
    const sp = this.vel.length(), dragF = 0.6 * s.cdA * (1 + dm.aero) * sp;
    fTot.x -= this.vel.x * dragF; fTot.y -= this.vel.y * dragF; fTot.z -= this.vel.z * dragF;
    const J = dt * this.heft;
    this.body.applyImpulse({ x: fTot.x * J, y: fTot.y * J, z: fTot.z * J }, true);
    this.body.applyTorqueImpulse({ x: tTot.x * J, y: tTot.y * J, z: tTot.z * J }, true);

    // felt acceleration
    const ax = (this.vel.x - this.lastV.x) / dt, ay = (this.vel.y - this.lastV.y) / dt, az = (this.vel.z - this.lastV.z) / dt; this.lastV.copy(this.vel);
    this.gx = damp(this.gx, clamp((ax * this.left.x + ay * this.left.y + az * this.left.z) / 9.81, -6, 6), 9, dt);
    this.gz = damp(this.gz, clamp((ax * this.fwd.x + ay * this.fwd.y + az * this.fwd.z) / 9.81, -9, 6), 9, dt);
    this.gy = damp(this.gy, clamp(ay / 9.81, -6, 6), 12, dt);
    this.lights.brake = c.brake > 0.05 ? 1 : 0; this.lights.reverse = this.gear < 0;
    dm.step(dt);
  }
  surface(): Surf { return this.wheels[3].hit.surf; }
}
const _acc = new Vector3(), _tor = new Vector3();
const _dirs = [0, 1, 2, 3].map(() => ({ fx: 0, fy: 0, fz: 1, lx: 1, ly: 0, lz: 0 }));
