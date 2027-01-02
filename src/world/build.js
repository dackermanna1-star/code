// Room description -> finished geometry, lightmap layout and colliders.
import { Builder } from './builder.js';
import { ARCH } from './archetypes/index.js';
import { colliders } from '../core/collide.js';

export function buildSolids(room) {
  const b = new Builder(room); b.age = room.age ?? .4; ARCH[room.type].build(b, room); b.age = Math.min(1, (b.age + (room.age ?? .4)) * .5);
  if (room.mut.lights === 'out') for (const l of b.lights) { l.k *= l.grp ? 0 : .03; l.show *= .02; }
  b.normalise(); if (room.mut.lights === 'out') for (const l of b.lights) l.L = l.L.map(v => v * .06);
  b.col = colliders(b.solids); return b;
}
export const buildMesh = (b, quality) => b.finish(quality);
