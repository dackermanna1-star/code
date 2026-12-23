import { clamp, smoothstep, type Vec3 } from '../shared/vec';
import type { VoxelGrid } from '../shared/voxels';
import type { RoomSound } from './dsp';

/** Reverberation tails from a stair turret to the great hall, by reverberation time, and the open courtyard last. */
export const ROOMS: readonly (RoomSound & { t60: number })[] = [
  {
    t60: 0.45,
    len: 0.55,
    low: 0.5,
    high: 0.32,
    early: [
      [0.004, 0.9],
      [0.007, 0.8],
      [0.011, 0.6],
      [0.016, 0.5],
    ],
    diffuse: 1,
    bright: 0.8,
    pre: 0.002,
  },
  {
    t60: 1.0,
    len: 1.2,
    low: 1.1,
    high: 0.6,
    early: [
      [0.008, 0.9],
      [0.013, 0.7],
      [0.019, 0.6],
      [0.027, 0.45],
    ],
    diffuse: 1,
    bright: 0.7,
    pre: 0.006,
  },
  {
    t60: 1.9,
    len: 2.1,
    low: 2.1,
    high: 1.0,
    early: [
      [0.013, 0.8],
      [0.021, 0.7],
      [0.03, 0.55],
      [0.044, 0.4],
    ],
    diffuse: 1,
    bright: 0.6,
    pre: 0.011,
  },
  {
    t60: 3.2,
    len: 3.4,
    low: 3.5,
    high: 1.5,
    early: [
      [0.021, 0.7],
      [0.034, 0.6],
      [0.05, 0.5],
      [0.072, 0.4],
    ],
    diffuse: 1,
    bright: 0.5,
    pre: 0.018,
  },
  {
    t60: 0,
    len: 2.4,
    low: 1.9,
    high: 0.5,
    early: [
      [0.058, 2.6],
      [0.083, 2.1],
      [0.121, 1.9],
      [0.166, 1.4],
      [0.214, 1.2],
      [0.287, 0.8],
      [0.395, 0.5],
    ],
    diffuse: 0.32,
    bright: 0.25,
    pre: 0.05,
  },
];
export const OPEN_AIR = ROOMS.length - 1;

const RAYS = 48,
  REACH = 70,
  GOLDEN = Math.PI * (3 - Math.sqrt(5)),
  WALL = 0.11;
const DIRS: readonly Vec3[] = Array.from({ length: RAYS }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / RAYS,
    r = Math.sqrt(1 - y * y),
    a = i * GOLDEN;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});

/**
 * Listens to the shape of the space around the player with rays through the voxel castle.
 * Mean free path and the share of rays that escape give reverberation time and loudness
 * after Sabine, so a hall that loses its roof also loses its echo.
 */
export class Acoustics {
  private readonly dist = new Float32Array(RAYS).fill(12);
  private next = 0;
  /** Share of directions that lead outside, 0..1. */
  open = 0.5;
  /** Seconds until sound has died away, and level of the reverberation relative to a source one metre away. */
  t60 = 1;
  level = 0.3;
  /** Weight of every entry of ROOMS. */
  readonly weights = new Float32Array(ROOMS.length);

  /** Trace a few rays; the picture settles within a quarter of a second at 60 calls per second. */
  update(vox: VoxelGrid, p: Vec3, dt: number, all = false): void {
    const n = all ? RAYS : 4;
    for (let i = 0; i < n; i++) {
      const k = this.next,
        d = DIRS[(k * 7) % RAYS]!,
        t = vox.trace(p[0], p[1], p[2], d[0], d[1], d[2], REACH);
      this.dist[k] = t < 0 ? -1 : Math.max(0.3, t);
      this.next = (k + 1) % RAYS;
    }
    let out = 0,
      sum = 0,
      hits = 0;
    for (const d of this.dist)
      if (d < 0) out++;
      else {
        sum += d;
        hits++;
      }
    const esc = out / RAYS,
      path = hits ? sum / hits : REACH,
      a = esc + (1 - esc) * WALL,
      k = all ? 1 : 1 - Math.exp(-dt * 7);
    this.open += (esc - this.open) * k;
    this.t60 += (clamp((0.04 * path) / a, 0.2, 4) - this.t60) * k;
    this.level += (Math.min(1.5, 1.93 / (Math.max(1.4, path) * Math.sqrt(a))) - this.level) * k;
    const outside = smoothstep(0.07, 0.24, this.open),
      w = this.weights;
    w.fill(0);
    w[OPEN_AIR] = outside;
    let i = 0;
    while (i < OPEN_AIR - 2 && this.t60 > ROOMS[i + 1]!.t60) i++;
    const lo = ROOMS[i]!.t60,
      hi = ROOMS[i + 1]!.t60,
      f = clamp(Math.log(this.t60 / lo) / Math.log(hi / lo), 0, 1);
    w[i] = (1 - f) * (1 - outside);
    w[i + 1] = f * (1 - outside);
  }
}
