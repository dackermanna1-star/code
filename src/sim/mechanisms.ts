import type { Vec3 } from '../shared/vec';
import type { DoorDef, WorldDef } from '../world/types';
import { RAPIER, type Bodies, type Body } from './bodies';
import { buildBonds, ElementGrid } from './bonds';
import type { Destruction } from './destruction';
import type { SimEvent } from './protocol';

/** Loose furniture, hinged doors and everything that hangs from a chain. */
export class Mechanisms {
  readonly doors: {
    def: DoorDef;
    body: Body;
    joint: RAPIER.RevoluteImpulseJoint;
    open: boolean;
    at: number;
    still: number;
  }[] = [];
  events: SimEvent[] = [];

  constructor(
    private readonly w: WorldDef,
    private readonly b: Bodies,
    private readonly d: Destruction,
  ) {
    const e = d.e,
      doorOf = new Map(w.doors.map((x) => [x.group, x]));
    for (const g of w.groups) {
      const ids: number[] = [];
      for (let i = g.first; i < g.first + g.count; i++) ids.push(i);
      if (!ids.length) continue;
      const T: Vec3 = [0, 0, 0];
      let m = 0;
      for (const i of ids) {
        b.newElementMass(i);
        const k = b.mass[i]!;
        m += k;
        for (let c = 0; c < 3; c++) T[c]! += e.pos[i * 3 + c]! * k;
      }
      T[0] /= m;
      T[1] /= m;
      T[2] /= m;
      const door = doorOf.get(g.id);
      if (door) T.splice(0, 3, ...door.hinge);
      for (const i of ids) for (let c = 0; c < 3; c++) e.pos[i * 3 + c]! -= T[c]!;
      if (ids.length > 1) {
        const grid = new ElementGrid(e);
        for (const i of ids) grid.add(i);
        buildBonds(e, d.graph, grid, ids);
      }
      const body = b.create(ids, T, [0, 0, 0, 1], g.kind, [0, 0, 0], [0, 0, 0], true);
      if (!body) continue;
      body.group = g.id;
      if (door) this.hinge(door, body);
      else if (g.hang) this.hang(body, g.hang.anchor, ids, T);
    }
    for (const x of b.all) x.rb.sleep();
  }

  /** Let the body go when the masonry or timber holding it is destroyed. */
  private holdBy(body: Body, p: Vec3, r: number): void {
    const near: { i: number; d: number }[] = [];
    this.d.grid.sphere(p[0], p[1], p[2], r, (i, d) => {
      if (this.d.structural[i]) near.push({ i, d });
    });
    near.sort((x, y) => x.d - y.d);
    for (const { i } of near.slice(0, 1)) {
      const l = this.d.holders.get(i);
      if (l) l.push(body);
      else this.d.holders.set(i, [body]);
    }
  }
  private hang(body: Body, a: Vec3, ids: number[], T: Vec3): void {
    const j = RAPIER.JointData.spherical(
      { x: a[0], y: a[1], z: a[2] },
      { x: a[0] - T[0], y: a[1] - T[1], z: a[2] - T[2] },
    );
    body.joint = this.b.world.createImpulseJoint(j, this.b.ground, body.rb, false);
    this.holdBy(body, a, 0.6);
    const e = this.d.e;
    let top = ids[0]!;
    for (const i of ids) if (e.pos[i * 3 + 1]! > e.pos[top * 3 + 1]!) top = i;
    body.pins = [top];
  }
  private hinge(def: DoorDef, body: Body): void {
    const h = def.hinge,
      j = RAPIER.JointData.revolute({ x: h[0], y: h[1], z: h[2] }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }),
      joint = this.b.world.createImpulseJoint(j, this.b.ground, body.rb, false) as RAPIER.RevoluteImpulseJoint;
    joint.setLimits(def.min - 0.01, def.max + 0.01);
    joint.configureMotorPosition(0, body.mass * 5, body.mass * 1.6);
    body.joint = joint;
    // The leaf must not catch on its own frame.
    joint.setContactsEnabled(false);
    const e = this.d.e,
      r = body.elems.map((i) => Math.hypot(e.pos[i * 3]!, e.pos[i * 3 + 2]!) - Math.max(e.half[i * 3]!, 0)),
      min = Math.min(...r);
    body.pins = body.elems.filter((_, k) => r[k]! < min + 0.2);
    this.holdBy(body, [h[0], h[1] + 1, h[2]], 0.7);
    this.doors.push({ def, body, joint, open: false, at: 0, still: 0 });
  }

  /** Open or close the door this body belongs to, away from the player. */
  use(body: Body, from: Vec3): boolean {
    const x = this.doors.find((d) => d.body === body);
    if (!x || !body.joint) return false;
    const partner = this.doors.filter(
      (d) =>
        d.def.name === x.def.name &&
        d.body.joint &&
        Math.hypot(d.def.hinge[0] - x.def.hinge[0], d.def.hinge[2] - x.def.hinge[2]) < 2.6,
    );
    void from;
    const open = !x.open;
    for (const d of partner) this.swing(d, open);
    return true;
  }
  private swing(x: Mechanisms['doors'][number], open: boolean): void {
    x.open = open;
    const { min, max } = x.def,
      a = open ? (Math.abs(min) > Math.abs(max) ? min * 0.86 : max * 0.86) : 0;
    x.joint.configureMotorPosition(a, x.body.mass * 5, x.body.mass * 2.1);
    x.body.rb.wakeUp();
    const T = x.def.centre;
    this.events.push({ k: 'door', pos: T, open, elems: x.body.elems, shut: !open });
  }
  get world(): WorldDef {
    return this.w;
  }
}
