import { Flag, Shape } from '../shared/elements';
import { MATERIALS } from '../shared/materials';
import type { Rng } from '../shared/rng';
import type { Vec3 } from '../shared/vec';
import type { Destruction } from './destruction';

/** What a blade does where it strikes. */
export const Strike = { Stick: 0, Through: 1 } as const;

/**
 * Gate of Babylon: treasures thrown like arrows. Each one carries the punch of a cannon ball on
 * the tip of a blade. Light things burst and let it pass; masonry cracks, and a stone that was
 * already cracked goes to pieces.
 */
export class Treasury {
  constructor(
    private readonly d: Destruction,
    private readonly rng: Rng,
  ) {}

  hit(i: number, at: Vec3, dir: Vec3, passed: number): number {
    const { d, rng } = this,
      { e } = d;
    if (i < 0 || e.body[i] === -1) return Strike.Stick;
    const m = d.bodies.mass[i]!,
      mat = MATERIALS[e.mat[i]!]!,
      wall = d.structural[i]!,
      push: Vec3 = [dir[0] * 7, dir[1] * 7 + 1.2, dir[2] * 7];
    if (e.flags[i]! & Flag.Explosive) {
      d.onExplosive(i, 0.05);
      return Strike.Stick;
    }
    const b = d.bodies.bodyOf[i];
    if (!wall) {
      // Furniture, doors and rubble: whatever is light is smashed on the way.
      if (b?.joint) d.letGo(b);
      if (b?.frozen) d.rubble.wake(b);
      if (b && !b.frozen && !b.held) {
        const k = Math.min(9, 380 / (b.mass + 30)),
          v = b.rb.linvel();
        b.vx = v.x + dir[0] * k;
        b.vy = v.y + dir[1] * k + k * 0.15;
        b.vz = v.z + dir[2] * k;
        b.rb.setLinvel({ x: b.vx, y: b.vy, z: b.vz }, true);
        b.shield = Math.max(b.shield, 0.03);
        if (b.elems.length > 1) d.shake(b, i, 0.7);
      }
      if (m < 190 && (mat.sound !== 'metal' || e.shape[i] === Shape.Prop) && passed < 3) {
        d.shatter(i, at, 1.5, push);
        return e.body[i] === -1 ? Strike.Through : Strike.Stick;
      }
      return Strike.Stick;
    }
    const worn = d.damage[i]! / 255,
      wood = mat.sound === 'wood',
      thin = Math.min(e.half[i * 3]!, e.half[i * 3 + 1]!, e.half[i * 3 + 2]!) < 0.07;
    let n = 3;
    d.grid.sphere(at[0], at[1], at[2], 0.7, (j, l) => {
      if (j === i || n <= 0 || !d.structural[j]) return;
      n--;
      if (rng.chance(0.2 + 0.4 * worn)) d.unbond(j);
      else d.weaken(j, 0.22 * (1.2 - l));
    });
    const chance = (wood || thin ? 0.75 : 0.26) + worn * 1.1;
    if (m < 900 && d.canSpawn(200) && rng.chance(chance)) {
      d.shatter(i, at, 1.25, push);
      if (e.body[i] !== -1) return Strike.Stick;
      return passed < 2 && (wood || thin || rng.chance(0.35)) ? Strike.Through : Strike.Stick;
    }
    d.weaken(i, 0.45);
    d.mark(i, 95);
    return Strike.Stick;
  }
}
