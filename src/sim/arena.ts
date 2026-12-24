// Physical layout of the three venues. Rendering dresses the same geometry.
import { type V3, type Q4, qyaw } from '../core/math.ts';
import { World, Body } from '../core/physics.ts';
export type ArenaId = 'cistern' | 'drydock' | 'barn';
export interface Prop { kind: 'crate' | 'barrel' | 'bale' | 'pallet' | 'bucket'; body: Body; size: V3 }
export interface Arena { id: ArenaId; name: string; place: string; half: V3; props: Prop[]; pillars: { p: V3; r: number }[]; reverb: { time: number; wet: number; damp: number; pre: number }; floor: 'stone' | 'steel' | 'wood' }
export const ARENAS: { id: ArenaId; name: string; place: string }[] = [
  { id: 'cistern', name: 'The Cistern', place: 'Flooded brick vault under the old waterworks' },
  { id: 'drydock', name: 'Dry Dock 4', place: 'Between container stacks, rain, two in the morning' },
  { id: 'barn', name: 'Threshing Barn', place: 'Dust, straw and a low sun through the boards' }];

export function buildArena(w: World, id: ArenaId): Arena {
  const half: V3 = id === 'drydock' ? [5.2, 0, 3.3] : id === 'barn' ? [4.8, 0, 3.4] : [4.7, 0, 3.5], props: Prop[] = [], pillars: { p: V3; r: number }[] = [];
  w.planes.push({ n: [0, 1, 0], d: 0, mat: 0 }, { n: [1, 0, 0], d: -half[0], mat: 1 }, { n: [-1, 0, 0], d: -half[0], mat: 1 }, { n: [0, 0, 1], d: -half[2], mat: 1 }, { n: [0, 0, -1], d: -half[2], mat: 1 });
  const prop = (kind: Prop['kind'], x: number, z: number, y: number, size: V3, m: number, yaw: number) => {
    const [a, b, c] = size.map(v => v * 2), B = new Body(m, [m * (b * b + c * c) / 12, m * (a * a + c * c) / 12, m * (a * a + b * b) / 12]); B.tag = 2; B.p = [x, y, z]; B.q = qyaw(yaw) as Q4; B.angDamp = .6; w.addBody(B);
    w.addShape({ body: B, p0: [0, 0, 0], r: 0, half: size, mu: .7, soft: 45 }); props.push({ kind, body: B, size });
  };
  const pillar = (x: number, z: number, r: number) => { pillars.push({ p: [x, 0, z], r }); w.addShape({ body: null, p0: [x, -.5, z], p1: [x, 3.5, z], r, mu: .7, soft: 60 }); };
  if (id === 'cistern') { for (const x of [-3.4, 3.4]) pillar(x, -2.5, .33); prop('crate', -2.4, -2.95, .28, [.3, .28, .3], 16, .3); prop('barrel', 2.35, -2.85, .42, [.26, .42, .26], 22, .1); prop('bucket', -4.1, 1.2, .16, [.14, .16, .14], 2.5, .4); }
  if (id === 'drydock') { prop('pallet', 0, -2.85, .075, [.6, .075, .4], 18, .06); prop('crate', -4.3, -2.5, .3, [.32, .3, .32], 18, .5); prop('barrel', 4.4, -2.6, .44, [.29, .44, .29], 19, .2); prop('barrel', 3.75, -2.85, .44, [.29, .44, .29], 19, .8); }
  if (id === 'barn') { for (const x of [-2.6, 2.6]) pillar(x, -2.75, .13); prop('bale', -4.0, -2.6, .24, [.5, .24, .26], 15, .15); prop('bale', -3.95, -2.55, .73, [.5, .24, .26], 15, .4); prop('bale', 3.9, -2.7, .24, [.5, .24, .26], 15, -.2); prop('bucket', 1.6, -3.0, .16, [.14, .16, .14], 2.5, 0); }
  const def = ARENAS.find(a => a.id === id)!;
  return { ...def, half, props, pillars, floor: id === 'barn' ? 'wood' : id === 'drydock' ? 'steel' : 'stone', reverb: id === 'cistern' ? { time: 2.9, wet: .42, damp: .35, pre: .022 } : id === 'drydock' ? { time: 1.15, wet: .16, damp: .55, pre: .035 } : { time: .75, wet: .2, damp: .72, pre: .012 } };
}
