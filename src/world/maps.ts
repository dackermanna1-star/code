import { TIMES, type TimeOfDay } from '../shared/atmosphere';
import { PROP_TABLES, useProps } from '../shared/props';
import type { Vec3 } from '../shared/vec';
import type { Shot } from '../sim/protocol';
import { buildCastle } from './castle';
import { CASTLE_GROUND, useGround, type Ground } from './ground';
import { buildPenthouse, PENTHOUSE_GROUND } from './penthouse';
import type { WorldDef } from './types';

export type MapId = 'castle' | 'penthouse';

/** One thing that happens in the short battle that warms up the physics. */
export type Act =
  { at: number; shot: Shot; pos: Vec3; vel: Vec3; fuse?: number } | { at: number; boom: number; pos: Vec3 };

/** A place to take apart: what every thread needs to build and light it. */
export interface MapDef {
  id: MapId;
  build(seed?: number): WorldDef;
  ground: Ground;
  /** Folder below `assets/` with its baked light and load distribution. */
  files: string;
  times: readonly TimeOfDay[];
  /** How far the eye reaches, metres. */
  far: number;
  /** Contrast, colourfulness and gain of the picture. */
  grade: Vec3;
  /** Strength of flashes: pale rooms throw more of the light back. */
  dazzle: number;
  /** Colour and thickness of the dust of broken walls. */
  dust: readonly [number, number, number, number];
  /** Middle and half width of all that casts shadows. */
  shade: { at: Vec3; r: number };
  rehearsal: readonly Act[];
}

const adjust = (o: Partial<Record<string, Partial<TimeOfDay>>>): TimeOfDay[] =>
  TIMES.map((t) => ({ ...t, ...(o[t.id] ?? {}) }));

export const MAPS: Record<MapId, MapDef> = {
  castle: {
    id: 'castle',
    build: buildCastle,
    ground: CASTLE_GROUND,
    files: '',
    times: TIMES,
    far: 900,
    grade: [1.18, 1.24, 1],
    dazzle: 1,
    dust: [0.72, 0.62, 0.5, 1],
    shade: { at: [0, 6, -5], r: 56 },
    rehearsal: [
      { at: 0, shot: 'rocket', pos: [0, 2.2, -2], vel: [0, 2, -85] },
      { at: 0, shot: 'sticky', pos: [0, 2.2, 2], vel: [0, 2, -15] },
      { at: 0, shot: 'frag', pos: [0, 2.2, 2], vel: [3, 4, -6], fuse: 0.2 },
      { at: 0, boom: 13, pos: [-6.6, 2, -14] },
      { at: 0, shot: 'purple', pos: [-12, 2.2, 4], vel: [-1, 0, 0] },
      { at: 0, shot: 'beam', pos: [0, 0, 0], vel: [0, 0, -1], fuse: 0.5 },
      { at: 0, shot: 'blue', pos: [0, 2, -4], vel: [0, 0, -1] },
      { at: 0, shot: 'sword', pos: [6, 2.2, 0], vel: [82, 0, 0] },
      { at: 8, shot: 'red', pos: [0, 2.2, 8], vel: [62, 0, 0] },
    ],
  },
  penthouse: {
    id: 'penthouse',
    build: buildPenthouse,
    ground: PENTHOUSE_GROUND,
    files: 'penthouse/',
    times: adjust({
      golden: {
        sky: 'bay',
        key: 0.33,
        el: 13,
        sun: [10, 7.3, 4.9],
        torch: 0.85,
        fog: 0.0008,
        exposure: 0.95,
        glow: 3.2,
        below: [0.42, 0.55, 0.66],
      },
      noon: {
        torch: 0.45,
        key: 0.36,
        az: -38,
        el: 52,
        sun: [14, 13.2, 11.8],
        fog: 0.0006,
        glow: 4,
        below: [0.36, 0.62, 0.74],
      },
      overcast: { torch: 0.8, key: 0.3, fog: 0.003, glow: 3.4, below: [0.5, 0.58, 0.62] },
      dusk: { key: 0.2, sky: 'pink', fog: 0.0015, torch: 1.1, glow: 2.2, below: [0.4, 0.46, 0.6] },
      night: { key: 0.12, fog: 0.0012, torch: 0.9, glow: 1.1, below: [0.5, 0.55, 0.7] },
    }),
    far: 20000,
    grade: [1.36, 1.36, 1.14],
    dazzle: 0.5,
    dust: [0.8, 0.79, 0.77, 0.42],
    shade: { at: [0, 7, 0], r: 32 },
    rehearsal: [
      { at: 0, shot: 'rocket', pos: [0, 6.2, 8], vel: [-85, 2, 0] },
      { at: 0, shot: 'sticky', pos: [0, 6.2, 8], vel: [-15, 2, 0] },
      { at: 0, shot: 'frag', pos: [0, 6.2, 8], vel: [3, 4, -6], fuse: 0.2 },
      { at: 0, boom: 9, pos: [-12, 6, 4] },
      { at: 0, shot: 'purple', pos: [2, 6.2, 8], vel: [-1, 0, 0] },
      { at: 0, shot: 'beam', pos: [0, 0, 0], vel: [0, 0, -1], fuse: 0.5 },
      { at: 0, shot: 'blue', pos: [0, 6, 6], vel: [0, 0, -1] },
      { at: 0, shot: 'sword', pos: [4, 6.2, 4], vel: [82, 0, 0] },
      { at: 8, shot: 'red', pos: [0, 6.2, 8], vel: [62, 0, 0] },
    ],
  },
};

/** Make this map the one the current thread works with. */
export function chooseMap(id: MapId): MapDef {
  const m = MAPS[id];
  useGround(m.ground);
  useProps(PROP_TABLES[id]);
  return m;
}
