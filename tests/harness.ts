import { CityPlan } from '../src/world/CityPlan';
import { Ground } from '../src/world/Ground';
import { PhysicsWorld, DT } from '../src/sim/PhysicsWorld';
import { PropSystem } from '../src/sim/PropSystem';
import { CrushSolver } from '../src/sim/CrushSolver';
import { Wreckage } from '../src/sim/Wreckage';
import { EventBus } from '../src/core/events';
import { VehicleSim } from '../src/vehicle/VehicleSim';
import { SPECS } from '../src/vehicle/specs';

export class Sim {
  plan = new CityPlan(); ground = new Ground(this.plan); pw: PhysicsWorld; bus = new EventBus(); props: PropSystem; solver: CrushSolver; wreck: Wreckage; vs: VehicleSim[] = []; t = 0;
  constructor(withProps = true) { this.pw = new PhysicsWorld(this.plan, this.ground); this.props = new PropSystem(this.pw, this.bus, withProps ? this.plan.props : []); this.solver = new CrushSolver(this.pw, this.props, this.bus); this.wreck = new Wreckage(this.ground, this.bus, this.props); }
  static async make(p = true) { await PhysicsWorld.init(); return new Sim(p); }
  car(id: string, x: number, z: number, yaw: number, speed = 0) {
    const v = new VehicleSim(SPECS[id], this.pw, this.bus, x, this.ground.heightAt(x, z) + 0.02, z, yaw); this.vs.push(v); if (speed) v.teleport(x, this.ground.heightAt(x, z) + 0.01, z, yaw, speed); return v;
  }
  step(n = 1) { for (let i = 0; i < n; i++) { for (const v of this.vs) v.step(DT); this.solver.step(this.vs, DT); this.pw.step(); this.props.step(DT, this.vs[0]?.pos.x ?? 0, this.vs[0]?.pos.z ?? 0); this.t += DT; const p = this.vs[0]; if (p) { this.wreck.focus.copy(p.pos); this.wreck.update(DT, this.t, this.vs, p.pos.x, p.pos.z); } } }
}
