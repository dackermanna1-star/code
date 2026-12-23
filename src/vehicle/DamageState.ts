import { Vector3 } from 'three';
import type { VehicleSim } from './VehicleSim';
import { clamp, saturate } from '../core/math';

export interface WheelDamage { flat: number; toe: number; camber: number; sus: number; grip: number; brake: number; drag: number; off: boolean }
/** 0 attached, 1 loose (hinged / hanging), 2 gone */
export type PartState = 0 | 1 | 2;
export const PARTS = ['hood', 'trunk', 'bumperF', 'bumperR', 'doorL', 'doorR', 'doorRL', 'doorRR', 'fenderL', 'fenderR', 'mirrorL', 'mirrorR'] as const;
export type PartId = (typeof PARTS)[number];
export const PANES = ['windshield', 'rearGlass', 'glassFL', 'glassFR', 'glassRL', 'glassRR'] as const;
export type PaneId = (typeof PANES)[number];
export const LAMPS = ['headL', 'headR', 'tailL', 'tailR'] as const;
export type LampId = (typeof LAMPS)[number];

/**
 * Turns crush depth into consequences: mechanical faults, broken glass and lamps, loose and detached panels.
 * Everything here affects how the car drives, not just how it looks.
 */
export class DamageState {
  wheels: WheelDamage[] = [0, 1, 2, 3].map(() => ({ flat: 0, toe: 0, camber: 0, sus: 0, grip: 1, brake: 1, drag: 0, off: false }));
  parts = Object.fromEntries(PARTS.map(p => [p, 0])) as Record<PartId, PartState>;
  /** 0 intact, 0..1 cracked, 2 shattered */
  glass = Object.fromEntries(PANES.map(p => [p, 0])) as Record<PaneId, number>;
  lamps = Object.fromEntries(LAMPS.map(p => [p, false])) as Record<LampId, boolean>;
  power = 1; misfire = 0; engineDead = false; engineWear = 0;
  coolant = 1; leak = 0; temp = 82; trans = 0; maxGear: number; steerRate = 1; aero = 0; fuelLeak = 0; oil = 0; washer = 0;
  /** Fluid left in each reservoir, 0..1 (coolant has its own field because it drives the temperature). */
  levels = { oil: 1, fuel: 1, washer: 1 };
  /** Paint/metal abrasion per side from scrapes. */
  scrape = { front: 0, rear: 0, left: 0, right: 0, roof: 0 };
  version = 0; private seen = 0; private flatRate = [0, 0, 0, 0];
  /** hinge openness for loose panels, animated here so replay and live agree */
  swing: Partial<Record<PartId, number>> = {}; private swingV: Partial<Record<PartId, number>> = {};
  constructor(private v: VehicleSim) { this.maxGear = v.spec.gears.length; }

  /** Overall condition 1 = new, 0 = wreck. */
  get health() {
    const c = this.v.crush, body = c.total() * 1.5, w = this.wheels.reduce((a, q) => a + (q.off ? 0.25 : q.sus * 0.1 + (q.flat ? 0.08 : 0)), 0);
    return clamp(1 - body * 0.55 - w - (1 - this.power) * 0.35 - (this.engineDead ? 0.3 : 0), 0, 1);
  }
  /** "Totalled": cannot meaningfully move. */
  get disabled() { return this.engineDead || this.wheels.filter(w => w.off).length >= 2; }

  private wp = new Vector3();
  private detach(p: PartId, x: number, y: number, z: number) {
    if (this.parts[p] === 2) return;
    this.parts[p] = 2; this.version++;
    this.v.toWorld(x, y, z, this.wp);
    this.v.bus.emit('partDetach', { vehicle: this.v, part: p, pos: this.wp.clone(), vel: this.v.vel.clone() });
  }
  private loosen(p: PartId) { if (this.parts[p] === 0) { this.parts[p] = 1; this.version++; this.swing[p] = 0; this.swingV[p] = 0; } }
  shatter(p: PaneId) {
    if (this.glass[p] >= 2) return;
    this.glass[p] = 2; this.version++;
    const d = this.v.spec.dims, y = (d.belt + d.H) / 2, m: Record<PaneId, [number, number, number]> = {
      windshield: [0, y, d.WB * 0.22], rearGlass: [0, y, -d.WB * 0.42], glassFL: [d.W / 2 - 0.15, y, 0.2], glassFR: [-d.W / 2 + 0.15, y, 0.2], glassRL: [d.W / 2 - 0.15, y, -0.7], glassRR: [-d.W / 2 + 0.15, y, -0.7],
    };
    this.v.toWorld(...m[p], this.wp);
    this.v.bus.emit('glassBreak', { vehicle: this.v, pos: this.wp.clone(), vel: this.v.vel.clone(), size: p === 'windshield' || p === 'rearGlass' ? 1 : 0.5, kind: p === 'windshield' ? 'laminated' : 'tempered' });
  }
  crack(p: PaneId, a: number) { if (this.glass[p] < 1 && a > this.glass[p] + 0.02) { this.glass[p] = Math.min(1, a); this.version++; } }
  private lamp(l: LampId) {
    if (this.lamps[l]) return;
    this.lamps[l] = true; this.version++;
    const c = this.v.crush, d = this.v.spec.dims, f = l.startsWith('head'), s = l.endsWith('L') ? 1 : -1;
    this.v.toWorld(s * (d.W / 2 - 0.25), d.hood - 0.25, f ? c.zf - 0.1 : c.zr + 0.1, this.wp);
    this.v.bus.emit('glassBreak', { vehicle: this.v, pos: this.wp.clone(), vel: this.v.vel.clone(), size: 0.18, kind: f ? 'headlamp' : 'taillamp' });
  }
  puncture(i: number, rate = 1.6) { const w = this.wheels[i]; if (w.flat || w.off || this.flatRate[i]) return; this.flatRate[i] = rate; this.version++; this.v.bus.emit('tireBlow', { vehicle: this.v, wheel: i }); }
  /** Suspension bottomed out hard (kerb at speed, pothole, landing a jump). */
  wheelImpact(i: number, f: number) {
    const w = this.wheels[i];
    if (f > 1.5) { w.sus = Math.min(1, w.sus + (f - 1.5) * 0.05); w.toe += (this.v.wheels[i].left ? 1 : -1) * (f - 1.5) * 0.004 * (Math.sin(f * 91) > 0 ? 1 : -1); }
    if (f > 2.6 && Math.sin(f * 1291) > 0.55) this.puncture(i);
  }
  loseWheel(i: number) {
    const w = this.wheels[i]; if (w.off) return; w.off = true; this.version++;
    const q = this.v.wheels[i]; this.v.toWorld(q.x, this.v.spec.dims.R, q.z, this.wp);
    this.v.bus.emit('partDetach', { vehicle: this.v, part: 'wheel' + i, pos: this.wp.clone(), vel: this.v.vel.clone() });
  }

  /** Re-evaluate faults after the shell crushed. `ebs` is the severity of the latest hit. */
  evaluate(ebs: number) {
    const c = this.v.crush; if (c.version === this.seen) return; this.seen = c.version; this.version++;
    const d = this.v.spec.dims, zf = c.zf, zr = c.zr, hw = d.W / 2, f = (a: number, b: number) => c.max('front', a, b), r = (a: number, b: number) => c.max('rear', a, b);
    const fL = f(0.35, 1.01), fR = f(-1.01, -0.35), fC = c.avg('front', -0.55, 0.55), fA = c.avg('front'), rA = c.avg('rear'), rL = r(0.35, 1.01), rR = r(-1.01, -0.35);
    const sL = (a: number, b: number) => c.max('left', a, b), sR = (a: number, b: number) => c.max('right', a, b), roof = c.max('roof');
    // lamps
    if (fL > 0.09) this.lamp('headL'); if (fR > 0.09) this.lamp('headR'); if (rL > 0.09) this.lamp('tailL'); if (rR > 0.09) this.lamp('tailR');
    // glass
    this.crack('windshield', saturate(fA * 1.5 - 0.14) + roof * 2.5); if (fA > 0.5 || roof > 0.2 || (ebs > 21 && fA > 0.3)) this.shatter('windshield');
    this.crack('rearGlass', saturate(rA * 1.8 - 0.2) + roof * 2); if (rA > 0.3 || roof > 0.22) this.shatter('rearGlass');
    if (sL(-0.05, 0.6) > 0.12 || roof > 0.2) this.shatter('glassFL'); if (sR(-0.05, 0.6) > 0.12 || roof > 0.2) this.shatter('glassFR');
    if (sL(-0.7, 0.05) > 0.13 || roof > 0.24) this.shatter('glassRL'); if (sR(-0.7, 0.05) > 0.13 || roof > 0.24) this.shatter('glassRR');
    if (ebs > 13 && Math.max(fA, rA) > 0.36) { const h = (this.v.id * 7 + Math.floor(ebs * 3)) % 4, P: PaneId[] = fA > rA ? ['glassFL', 'glassFR'] : ['glassRL', 'glassRR']; if (h !== 0) this.shatter(P[h & 1]); if (h > 1 || ebs > 18) this.shatter(P[1 - (h & 1)]); } // the shell flexes and side glass goes, wherever the hit was
    // cooling, engine, gearbox
    this.leak = Math.max(this.leak, saturate((fC - 0.13) * 2.6) * 0.09);
    this.engineWear = Math.max(this.engineWear, saturate((fC - 0.3) * 1.7)); this.trans = Math.max(this.trans, saturate((fC - 0.38) * 2.4), saturate((roof - 0.2) * 1.5));
    if (this.trans > 0.35) this.maxGear = Math.max(2, this.v.spec.gears.length - Math.floor(this.trans * 4));
    if (fC > 0.68 && ebs > 17) this.killEngine();
    if (rA > 0.33) this.fuelLeak = Math.max(this.fuelLeak, saturate((rA - 0.33) * 3)); if (fC > 0.34) this.oil = Math.max(this.oil, saturate((fC - 0.34) * 3)); if (Math.max(fR, sR(0.5, 1)) > 0.16) this.washer = 1; if (roof > 0.2) { this.oil = Math.max(this.oil, 0.25); this.fuelLeak = Math.max(this.fuelLeak, 0.2); }
    // corners: bent arms, toed wheels, punctures, collapsed struts
    const corner = [Math.max(fL * 0.9, sL(0.45, 1.01) * 1.55), Math.max(fR * 0.9, sR(0.45, 1.01) * 1.55), Math.max(rL * 0.75, sL(-1.01, -0.45) * 1.55), Math.max(rR * 0.75, sR(-1.01, -0.45) * 1.55)];
    corner.forEach((q, i) => {
      const w = this.wheels[i], s = i % 2 === 0 ? 1 : -1, b = saturate((q - 0.17) * 1.6);
      w.sus = Math.max(w.sus, saturate((q - 0.24) * 1.9)); w.toe = Math.abs(w.toe) > b * 0.2 ? w.toe : -s * b * 0.2 * (i < 2 ? 1 : 0.6); w.camber = Math.max(Math.abs(w.camber), b * 0.32) * -s;
      w.brake = Math.min(w.brake, 1 - 0.75 * w.sus); w.drag = Math.max(w.drag, saturate((q - 0.36) * 2.4));
      if (q > 0.42 && ebs > 9) this.puncture(i, 4); if (q > 0.62 && ebs > 17) this.loseWheel(i);
    });
    this.steerRate = 1 - 0.55 * Math.max(this.wheels[0].sus, this.wheels[1].sus);
    // panels
    if (fA > 0.13) this.loosen('hood'); if (fA > 0.24) this.loosen('bumperF'); if (fA > 0.36 || (f(-1.01, 1.01) > 0.42 && ebs > 12)) this.detach('bumperF', 0, 0.45, zf);
    if (fA > 0.52 && ebs > 17) this.detach('hood', 0, d.hood + 0.2, zf - 0.7);
    if (rA > 0.12) this.loosen('trunk'); if (rA > 0.2) this.loosen('bumperR'); if (rA > 0.33) this.detach('bumperR', 0, 0.5, zr); if (rA > 0.5 && ebs > 15) this.detach('trunk', 0, d.deck + 0.2, zr + 0.4);
    if (sL(-0.1, 0.5) > 0.2) this.loosen('doorL'); if (sR(-0.1, 0.5) > 0.2) this.loosen('doorR'); if (sL(-0.55, -0.05) > 0.2) this.loosen('doorRL'); if (sR(-0.55, -0.05) > 0.2) this.loosen('doorRR');
    if (sL(-0.1, 0.5) > 0.33 && ebs > 12) this.detach('doorL', hw, 0.8, 0.3); if (sR(-0.1, 0.5) > 0.33 && ebs > 12) this.detach('doorR', -hw, 0.8, 0.3);
    if (Math.max(fL, sL(0.5, 1)) > 0.34) this.detach('fenderL', hw, 0.7, d.WB / 2); if (Math.max(fR, sR(0.5, 1)) > 0.34) this.detach('fenderR', -hw, 0.7, d.WB / 2);
    if (sL(0, 0.7) > 0.05 || roof > 0.12) this.detach('mirrorL', hw + 0.1, d.belt + 0.05, d.WB * 0.2); if (sR(0, 0.7) > 0.05 || roof > 0.12) this.detach('mirrorR', -hw - 0.1, d.belt + 0.05, d.WB * 0.2);
    this.aero = saturate(fA * 0.9 + rA * 0.4) * 0.5;
  }
  killEngine() { if (this.engineDead) return; this.engineDead = true; this.v.engineOn = false; this.version++; this.v.bus.emit('engineDead', { vehicle: this.v }); }

  /** Whatever is split keeps emptying, engine running or not. Slows as the level drops, like any tank with a hole in it. */
  drain(dt: number, load: number) {
    const L = this.levels, q = (x: number) => Math.sqrt(Math.max(x, 0.02));
    this.coolant = Math.max(0, this.coolant - this.leak * dt * (0.4 + load)); if (this.oil > 0) L.oil = Math.max(0, L.oil - (0.006 + 0.022 * this.oil) * q(L.oil) * dt); if (this.fuelLeak > 0) L.fuel = Math.max(0.3, L.fuel - (0.004 + 0.01 * this.fuelLeak) * dt); if (this.washer > 0) L.washer = Math.max(0, L.washer - 0.07 * q(L.washer) * dt);
  }
  step(dt: number) {
    const v = this.v, load = v.throttleEff * (v.rpm / v.spec.engine.redline), air = Math.min(Math.abs(v.speed) / 25, 1);
    for (let i = 0; i < 4; i++) { const w = this.wheels[i]; if (this.flatRate[i] && w.flat < 1) { w.flat = Math.min(1, w.flat + this.flatRate[i] * dt); } w.grip = (1 - 0.5 * w.flat) * (1 - 0.25 * w.sus); }
    this.drain(dt, load);
    if (this.levels.oil < 0.15 && v.engineOn) this.engineWear = Math.min(1, this.engineWear + 0.0045 * dt * (0.3 + load)); // running dry
    if (v.engineOn || this.temp > 40) {
      const cool = (0.35 + air) * (0.12 + 0.88 * this.coolant), heat = v.engineOn ? 0.55 + load * 5.2 : 0;
      this.temp += (heat - cool * (this.temp - 25) * 0.052) * dt * 1.15; this.temp = Math.max(this.temp, this.coolant > 0.6 && v.engineOn ? Math.min(this.temp, 96) : this.temp);
      if (this.coolant > 0.6) this.temp = Math.min(this.temp, 98);
    }
    if (this.temp > 122) this.engineWear = Math.min(1, this.engineWear + (this.temp - 122) * 0.00115 * dt * (0.4 + load));
    this.power = this.engineDead ? 0 : (1 - 0.72 * this.engineWear) * (1 - 0.35 * saturate((this.temp - 118) / 25)); this.misfire = this.engineWear > 0.25 ? this.engineWear : 0;
    if (this.engineWear >= 0.995) this.killEngine();
    // loose panels flap with airflow and acceleration
    for (const p of ['hood', 'trunk', 'doorL', 'doorR', 'doorRL', 'doorRR', 'bumperF', 'bumperR'] as PartId[]) {
      if (this.parts[p] !== 1) continue;
      let x = this.swing[p] ?? 0, q = this.swingV[p] ?? 0, a = 0, max = 1;
      const wind = v.speed * Math.abs(v.speed) * 0.0011;
      if (p === 'hood') { a = wind * 9 * (0.3 + x) - 7 * x + 0.8 - v.gz * 1.2 + Math.max(0, v.gy) * 1.5; max = 1.25; if (x > 1.15 && v.speed > 24) { this.detach('hood', 0, v.spec.dims.H, 0.6); continue; } }
      else if (p === 'trunk') { a = 3.5 - wind * 6 - x * 5 + v.gz * 3; max = 0.95; }
      else if (p.startsWith('bumper')) { a = 5 - x * 12 + Math.sin(v.wheels[0].angle * 2) * Math.min(v.kmh, 60) * 0.12; max = 0.5; }
      else { const s = p.endsWith('L') ? 1 : -1; a = -s * v.gx * 9 - v.gz * 7 - wind * 5 * x - 1.0 * x; max = 1.15; }
      q += a * dt; q *= Math.exp(-2.4 * dt); x += q * dt;
      if (x < 0) { x = 0; q *= -0.25; } if (x > max) { x = max; q *= -0.3; }
      this.swing[p] = x; this.swingV[p] = q;
    }
  }
  reset() {
    this.wheels.forEach(w => Object.assign(w, { flat: 0, toe: 0, camber: 0, sus: 0, grip: 1, brake: 1, drag: 0, off: false }));
    for (const p of PARTS) this.parts[p] = 0; for (const p of PANES) this.glass[p] = 0; for (const l of LAMPS) this.lamps[l] = false;
    this.flatRate = [0, 0, 0, 0]; this.swing = {}; this.swingV = {}; this.power = 1; this.misfire = 0; this.engineDead = false; this.engineWear = 0; this.coolant = 1; this.leak = 0; this.temp = 82; this.trans = 0;
    this.maxGear = this.v.spec.gears.length; this.steerRate = 1; this.aero = 0; this.fuelLeak = 0; this.oil = 0; this.washer = 0; this.levels = { oil: 1, fuel: 1, washer: 1 }; this.scrape = { front: 0, rear: 0, left: 0, right: 0, roof: 0 };
    this.v.crush.reset(); this.seen = this.v.crush.version; this.v.engineOn = true; this.version++;
  }
}
