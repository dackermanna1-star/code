import { BEAM, beamRadius, beamTime, beamWidth } from '../shared/arts';
import { clamp, damp, nearest, type Vec3 } from '../shared/vec';
import { terrainHeight } from '../world/terrain';
import type { Bodies } from './bodies';
import type { Destruction } from './destruction';
import type { Hollow } from './hollow';
import type { SimEvent } from './protocol';

/** Where the player stands and looks. */
export interface View {
  eye: Vec3;
  dir: Vec3;
}
export interface Ray {
  /** Front of the beam, and its direction. */
  p: Vec3;
  v: Vec3;
  age: number;
  /** Length so far. */
  travelled: number;
  r: number;
  /** 0..1, how long it was charged. */
  power: number;
  /** Seconds at which it stops. */
  fuse: number;
  armed: boolean;
  /** Time of the last burst at its front. */
  beat: number;
  cut: Vec3;
  /** Material the front is boring into, or -1 in the open. */
  mat: number;
}
/** Axis and four points on the rim that feel for obstacles. */
const FEEL: readonly [number, number][] = [
  [0, 0],
  [0.7, 0],
  [-0.7, 0],
  [0, 0.7],
  [0, -0.7],
];

/**
 * The Kamehameha. Every step the beam is traced again along the view, so it can be swept across
 * a wall. What it hits is not gone at once: the front bores forward a hand's breadth per step,
 * the rim of the hole melts, and loose things are carried away with the flow.
 */
export class Beam {
  events: SimEvent[] = [];
  private count = 0;
  constructor(
    private readonly b: Bodies,
    private readonly d: Destruction,
    private readonly hollow: Hollow,
    private readonly ground: (x: number, z: number) => number,
    /** Make an element glow, by 0..1. */
    private readonly sear: (i: number, f: number) => void,
  ) {}

  begin(s: Ray, power: number): void {
    s.power = clamp(power, 0, 1);
    s.r = beamRadius(s.power);
    s.fuse = beamTime(s.power);
  }

  /** One step while it flows. */
  step(s: Ray, view: View, dt: number): void {
    // A river of force is heavy: it follows the eye with a little delay.
    const k = damp(15, dt),
      d = s.v;
    let l = 0;
    for (let i = 0; i < 3; i++) {
      d[i]! += (view.dir[i]! - d[i]!) * k;
      l += d[i]! ** 2;
    }
    l = Math.sqrt(l) || 1;
    for (let i = 0; i < 3; i++) d[i]! /= l;
    const o: Vec3 = [view.eye[0] + d[0] * 0.7, view.eye[1] - 0.12 + d[1] * 0.7, view.eye[2] + d[2] * 0.7],
      at = (t: number): Vec3 => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t],
      r = s.r * clamp(0.35 + s.age * 5, 0, 1),
      want = Math.min(BEAM.range, s.travelled + BEAM.speed * dt),
      up: Vec3 = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0],
      sx = cross(d, up),
      sl = Math.hypot(...sx),
      S: Vec3 = [sx[0] / sl, sx[1] / sl, sx[2] / sl],
      U = cross(S, d),
      stops: number[] = [];
    let axis = want,
      blocked = 0,
      first = want;
    FEEL.forEach(([a, b], i) => {
      const q: Vec3 = [
          o[0] + (S[0] * a + U[0] * b) * r,
          o[1] + (S[1] * a + U[1] * b) * r,
          o[2] + (S[2] * a + U[2] * b) * r,
        ],
        t = this.reach(q, d, want);
      if (i === 0) axis = t;
      // The rays along the rim run outside of the jet near the hands.
      if (t >= want || (i > 0 && beamWidth(r, t) < r * 0.7)) return;
      blocked++;
      first = Math.min(first, t);
      if (stops.length < 3 && !stops.some((x) => Math.abs(x - t) < 0.55)) stops.push(t);
    });
    const front = blocked >= 3 ? Math.min(axis, first + 1.2) : axis;
    s.mat = -1;
    for (const t of stops.sort((x, y) => x - y)) {
      if (t > front + 0.5) break;
      const a = at(Math.max(0, t - 0.25)),
        b = at(t + BEAM.bite);
      if (!this.hollow.inside(b)) continue;
      this.hollow.erase(a, b, beamWidth(r, t), d, this.sear);
      s.mat = 0;
    }
    // What it cut loose falls a moment later: looking for it is expensive.
    if (++this.count % 3 === 0) this.d.detach();
    s.travelled = Math.min(want, front + (front < want ? BEAM.bite * 0.5 : 0));
    s.p = at(s.travelled);
    this.carry(o, s.p, r, d);
    this.furrow(s, r);
  }

  /** Distance to the first thing in the way: masonry, or the ground as it is by now. */
  private reach(q: Vec3, d: Vec3, max: number): number {
    const { vox } = this.d;
    let from = 0;
    for (let n = 0; n < 6 && from < max; n++) {
      const h = vox.trace(q[0] + d[0] * from, q[1] + d[1] * from, q[2] + d[2] * from, d[0], d[1], d[2], max - from);
      if (h < 0) break;
      const t = from + h,
        x = q[0] + d[0] * t,
        y = q[1] + d[1] * t,
        z = q[2] + d[2] * t;
      // The voxels do not know what was dug away: ask the ground itself and look on behind the gap.
      if (y > terrainHeight(x, z) + 0.12) return Math.min(t, this.soil(q, d, t));
      from = t + 0.5;
    }
    return this.soil(q, d, max);
  }
  private soil(q: Vec3, d: Vec3, max: number): number {
    if (d[1] > 0.05 && q[1] > this.ground(q[0], q[2])) return max;
    let t = 0;
    while (t < max) {
      const h = q[1] + d[1] * t - this.ground(q[0] + d[0] * t, q[2] + d[2] * t);
      if (h < 0.02) return t;
      t += Math.max(0.2, h * 0.7);
    }
    return max;
  }

  /** Loose things in the flow burn up or are swept along. */
  private carry(a: Vec3, b: Vec3, r: number, dir: Vec3): void {
    const { d, b: B } = this,
      out = r * 3.4;
    let burn = Math.round(8 + 14 * clamp(d.load.busy, 0, 1)),
      wake = 6;
    for (const x of B.all) {
      const T = x.rb.translation(),
        c: Vec3 = [T.x, T.y, T.z],
        q = nearest(a, b, c),
        l = Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]);
      if (l > out || x.held) continue;
      if (x.frozen && (l > r * 1.3 || wake-- <= 0 || !d.rubble.wake(x))) continue;
      if (x.joint) {
        if (l < r + 0.9) d.letGo(x);
        continue;
      }
      if (l < r * (0.8 + 0.5 * clamp(d.load.busy, 0, 1)) && x.mass < 300 && burn > 0) {
        burn--;
        for (const i of [...x.elems]) d.crumble(i);
        continue;
      }
      const f = (1 - l / out) ** 1.3 / (1 + x.mass / 1500),
        n: Vec3 = [(c[0] - q[0]) / (l + 0.2), (c[1] - q[1]) / (l + 0.2), (c[2] - q[2]) / (l + 0.2)],
        v = x.rb.linvel(),
        u: Vec3 = [
          v.x + (dir[0] * 3 + n[0] * 1.1) * f,
          v.y + (dir[1] * 3 + n[1] * 1.1 + 0.35) * f,
          v.z + (dir[2] * 3 + n[2] * 1.1) * f,
        ],
        s = Math.hypot(...u),
        m = s > 27 ? 27 / s : 1;
      x.vx = u[0] * m;
      x.vy = u[1] * m;
      x.vz = u[2] * m;
      x.rb.setLinvel({ x: x.vx, y: x.vy, z: x.vz }, true);
      x.shield = Math.max(x.shield, 0.04);
    }
  }

  /** The front ploughs through the soil. */
  private furrow(s: Ray, r: number): void {
    const { p, cut } = s,
      low = p[1] - r * 0.7 < this.ground(p[0], p[2]) && this.hollow.inside(p);
    if (!low) {
      s.cut = [...p];
      return;
    }
    if (s.mat < 0) s.mat = 0;
    if (s.age - s.beat < 0.07 && Math.hypot(p[0] - cut[0], p[2] - cut[2]) < 0.8) return;
    // A jump to another place is a new furrow.
    const far = Math.hypot(p[0] - cut[0], p[1] - cut[1], p[2] - cut[2]) > 9;
    this.events.push({ k: 'cut', pos: far ? [...p] : cut, to: [...p], r: r * 0.85 });
    s.cut = [...p];
  }
}
function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
