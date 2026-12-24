// The visitor's body where the world is broken: a capsule that climbs rubble, walks through holes in walls, drops into craters and pushes light wreckage aside.
// Everywhere else the walker keeps to the cheap map of obstacles.
import { grp, FIX, STR, BIG, CAR, MAN, V3, RP } from './phys.js';
import { heightAt } from '../world/street.js';
const R = 0.24, HH = 0.60, UP = R + HH, OFF = 0.02, WHO = grp(MAN, FIX | STR | BIG | CAR), HARD = grp(MAN, FIX | STR | CAR), NEAR = grp(0xffff, STR | BIG | CAR);
export class Foot {
  constructor(D) { this.D = D; this.E = D.E; this.vy = 0; this.stuck = 0; this.air = 0; this.cc = null; this.push = [0, 0, 0]; }
  // is there anything broken within reach?
  near(x, y, z) {
    const E = this.E; for (const s of E.structs) { const b = s.bb, O = s.O, m = 1.1; if (!s.car && x > b[0] + O[0] - m && x < b[3] + O[0] + m && z > b[2] + O[2] - m && z < b[5] + O[2] + m && y < b[4] + O[1] + 1 && y > b[1] + O[1] - 3) return true; }
    if (!E.chunks.size && !E.still?.size) return this.vy < -0.5; let n = false; E.phys.near([x, y + 0.9, z], 1.7, (o) => { if (o && o !== 'ground' && !o.thing) n = true; }, NEAR); return n || this.vy < -0.5;
  }
  make() { const P = this.E.phys, c = (this.cc = P.W.createCharacterController(OFF)); c.setUp(V3(0, 1, 0)); c.enableAutostep(0.40, 0.10, true); c.enableSnapToGround(0.36); c.setMaxSlopeClimbAngle(0.92); c.setMinSlopeSlideAngle(1.05); c.setApplyImpulsesToDynamicBodies(true); c.setCharacterMass(78); this.b = P.W.createRigidBody(RP.RigidBodyDesc.kinematicPositionBased()); this.c = P.add(RP.ColliderDesc.capsule(HH, R).setCollisionGroups(grp(MAN, 0)), this.b); }
  // from where the feet are to where they want to go -> where they get
  go(x, y, z, tx, tz, dt) {
    const E = this.E, P = E.phys; if (!this.cc) this.make(); E.ground([x, 0, z], 2.5); P.sync(); this.b.setTranslation(V3(x, y + UP + OFF, z), false); this.c.setTranslation(V3(x, y + UP + OFF, z)); this.vy = Math.max(-30, this.vy - 9.81 * dt); const p = this.push; const dx = tx - x + p[0] * dt, dz = tz - z + p[2] * dt; if (p[1]) { this.vy = Math.max(this.vy, p[1]); p[1] = 0; } for (const k of [0, 2]) p[k] *= Math.exp(-dt * 4);
    const loose = this.stuck < 0.9; this.cc.computeColliderMovement(this.c, V3(dx, this.vy * dt, dz), undefined, loose ? WHO : HARD); const m = this.cc.computedMovement(), g = this.cc.computedGrounded(), want = Math.hypot(dx, dz), got = Math.hypot(m.x, m.z); let nx = x + m.x, ny = y + m.y, nz = z + m.z; const was = this.vy;
    /* buried or wedged: let go of the loose things after a moment */ if (want > 0.004 && got < want * 0.12) this.stuck += dt; else if (got > want * 0.5) this.stuck = Math.max(0, this.stuck - dt * (loose ? 3 : 0.8)); if (this.stuck > 2.2) { ny += 0.02; this.stuck = 1.6; }
    const h = heightAt(nx, nz); if (ny < h) { ny = h; } const on = g || ny <= h + 0.005; if (on) { if (this.air > 0.25 && was < -3) this.D.land?.(-was); this.vy = 0; this.air = 0; } else { this.air += dt; if (m.y > this.vy * dt * 0.3 && this.vy < 0) this.vy *= 0.5; }
    for (let i = 0, n = Math.min(6, this.cc.numComputedCollisions()); i < n; i++) { const c = this.cc.computedCollision(i)?.collider, o = c && P.of.get(c.handle), b = o?.body; if (!b || b.lite) continue; if (b.frozen && b.m < 45 && want > 0.004) E.thaw(b); if (!b.frozen) { E.idle = false; } if (o.mt === 'glass' && want > 0.02) E.strike(o, 6, E.at(o, o.c), [dx / want, 0, dz / want]); }
    this.on = on; return [nx, ny, nz];
  }
}
