import { Flag } from '../shared/elements';
import { clamp, type Vec3 } from '../shared/vec';
import type { PoolDef } from '../world/types';
import type { Bodies, Body } from './bodies';
import type { SimEvent } from './protocol';

const G = 9.81;
interface Wall {
  i: number;
  /** Lowest point water can leave through, and the size of the hole it would leave. */
  y: number;
  area: number;
  at: Vec3;
}
interface Basin {
  def: PoolDef;
  level: number;
  walls: Wall[];
  holes: Wall[];
}

/** Standing water: things float in it, people wade, and it runs out through every hole in its basin. */
export class Water {
  readonly basins: Basin[];
  events: SimEvent[] = [];
  /** True when a level changed since the last message. */
  dirty = false;
  private tick = 0;
  private wet = new WeakSet<Body>();

  constructor(
    defs: readonly PoolDef[],
    private readonly b: Bodies,
  ) {
    const { e } = b;
    this.basins = defs.map((def) => {
      const walls: Wall[] = [];
      for (let i = 0; i < e.n; i++) {
        if (e.body[i] !== 0 || e.group[i] || e.flags[i]! & (Flag.Fixture | Flag.NoVoxel)) continue;
        const [x, y, z] = [e.pos[i * 3]!, e.pos[i * 3 + 1]!, e.pos[i * 3 + 2]!],
          [hx, hy, hz] = [e.half[i * 3]!, e.half[i * 3 + 1]!, e.half[i * 3 + 2]!],
          m = 0.24,
          out =
            x + hx < def.x0 - m ||
            x - hx > def.x1 + m ||
            z + hz < def.z0 - m ||
            z - hz > def.z1 + m ||
            y + hy < def.floor - 0.35 ||
            y - hy > def.level;
        if (out) continue;
        const inside = x > def.x0 + 0.3 && x < def.x1 - 0.3 && z > def.z0 + 0.3 && z < def.z1 - 0.3;
        // What stands in the water holds nothing back.
        if (inside && y - hy > def.floor - 0.1) continue;
        const bed = y < def.floor;
        if (!bed && hy < 0.15) continue;
        walls.push({
          i,
          y: bed ? def.floor : Math.max(def.floor, y - hy),
          area: bed ? 4 * hx * hz : 2 * Math.max(hx, hz) * hy,
          at: [x, bed ? def.floor : Math.max(def.floor, y - hy * 0.5), z],
        });
      }
      return { def, level: def.level, walls, holes: [] };
    });
  }

  /** Depth of water above a point, 0 when dry. */
  depth(p: Vec3 | readonly number[]): number {
    for (const { def: d, level } of this.basins)
      if (p[0]! > d.x0 && p[0]! < d.x1 && p[2]! > d.z0 && p[2]! < d.z1 && p[1]! > d.floor - 0.6 && p[1]! < level)
        return level - p[1]!;
    return 0;
  }
  private find(x: number, z: number, y: number): Basin | null {
    for (const b of this.basins) {
      const d = b.def;
      if (x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1 && y > d.floor - 0.6 && y < b.level + 1) return b;
    }
    return null;
  }
  /** An explosion in or right above the water throws some of it out. */
  blast(p: Vec3, kg: number): void {
    const b = this.find(p[0], p[2], p[1]);
    if (!b || p[1] > b.level + 0.8 || b.level < b.def.floor + 0.05) return;
    const a = (b.def.x1 - b.def.x0) * (b.def.z1 - b.def.z0);
    this.events.push({ k: 'splash', pos: [p[0], b.level, p[2]], power: 4 + Math.cbrt(kg) * 6 });
    b.level = Math.max(b.def.floor, b.level - Math.min(0.5, (kg * 0.55) / a));
    this.dirty = true;
  }

  step(dt: number): void {
    const { e } = this.b;
    this.tick++;
    for (const b of this.basins) {
      if (this.tick % 6 === 0) {
        const gone = b.walls.filter((w) => e.body[w.i] !== 0);
        if (gone.length) {
          b.walls = b.walls.filter((w) => e.body[w.i] === 0);
          b.holes.push(...gone);
        }
        let flow = 0;
        for (const h of b.holes) {
          const head = b.level - h.y;
          if (head < 0.004) continue;
          const q = 0.6 * h.area * Math.min(1, head / 0.4) * Math.sqrt(2 * G * head);
          flow += q;
          if (this.tick % 12 === 0) this.events.push({ k: 'spill', pos: [h.at[0], h.y, h.at[2]], flow: q });
        }
        if (flow > 0) {
          const d = b.def;
          b.level = Math.max(d.floor, b.level - Math.min(0.3, flow / ((d.x1 - d.x0) * (d.z1 - d.z0))) * dt * 6);
          if (b.level < d.floor + 0.02) b.level = d.floor;
          this.dirty = true;
          if (this.tick % 30 === 0) this.stir(b);
        }
      }
    }
    for (const b of this.b.active) if (this.b.all.has(b)) this.carry(b, dt);
  }
  /** Things that rested on or in the water notice that it moves. */
  private stir(b: Basin): void {
    for (const o of this.b.all) {
      const p = o.rb.translation();
      if (this.find(p.x, p.z, p.y) === b && !o.frozen) o.rb.wakeUp();
    }
  }
  private carry(b: Body, dt: number): void {
    const p = b.rb.translation(),
      w = this.find(p.x, p.z, p.y);
    if (!w || w.level <= w.def.floor || b.held) return;
    const { e } = this.b,
      r = b.rb.rotation();
    // Height over the axes of the body: second row of its rotation matrix.
    const rx = 2 * (r.x * r.y + r.w * r.z),
      ry = 1 - 2 * (r.x * r.x + r.z * r.z),
      rz = 2 * (r.y * r.z - r.w * r.x);
    let vol = 0,
      h = 0;
    for (const i of b.elems) {
      const hx = e.half[i * 3]!,
        hy = e.half[i * 3 + 1]!,
        hz = e.half[i * 3 + 2]!;
      vol += 8 * hx * hy * hz;
      if (b.elems.length === 1) h = Math.abs(rx) * hx + Math.abs(ry) * hy + Math.abs(rz) * hz;
      else
        h = Math.max(h, Math.hypot(e.pos[i * 3]!, e.pos[i * 3 + 1]!, e.pos[i * 3 + 2]!) * 0.7 + Math.min(hx, hy, hz));
    }
    h = Math.max(0.02, h);
    const under = clamp((w.level - (p.y - h)) / (2 * h), 0, 1);
    if (under <= 0) {
      this.wet.delete(b);
      return;
    }
    const v = b.rb.linvel(),
      o = b.rb.angvel(),
      lift = Math.min(3.2 * G, ((G * vol * 620) / Math.max(0.05, b.mass)) * under);
    if (!this.wet.has(b)) {
      this.wet.add(b);
      if (v.y < -2 && b.mass > 0.4)
        this.events.push({
          k: 'splash',
          pos: [p.x, w.level, p.z],
          power: Math.min(9, Math.cbrt(b.mass) * -v.y * 0.32),
        });
    }
    const k = Math.exp(-dt * (0.6 + 2.6 * under)),
      s = Math.exp(-dt * 2.2 * under);
    b.rb.setLinvel({ x: v.x * k, y: (v.y + lift * dt) * k, z: v.z * k }, false);
    b.rb.setAngvel({ x: o.x * s, y: o.y * s, z: o.z * s }, false);
  }
  levels(): number[] | null {
    if (!this.dirty) return null;
    this.dirty = false;
    return this.basins.map((b) => b.level);
  }
}
