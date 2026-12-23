import type { WorldDef } from '../world/types';
import type { Vec3 } from '../shared/vec';
import type { GiLamp } from './tracer';

/** World position, colour and reach of every lamp the building starts with; ids are indices into world.lights. */
export function startLamps(w: WorldDef, power: number): GiLamp[] {
  const p = w.store.pos;
  return w.lights.map((l, id) => {
    const i = l.elem * 3;
    return {
      id,
      pos: [p[i]! + l.offset[0], p[i + 1]! + l.offset[1], p[i + 2]! + l.offset[2]] as Vec3,
      color: l.color.map((c) => c * l.intensity * power) as Vec3,
      radius: l.radius,
      size: 0.12,
    };
  });
}
