import * as THREE from 'three';
import { material, type UniformMap } from '../render/gfx';
import { HEAD } from '../render/glsl';
import { BLADE, type Rising } from '../shared/arts';
import { aim, clamp01, type Vec3 } from '../shared/vec';
import { add, ball, len, LIGHT, near, R, sub, type HollowFx, type HollowKit } from './hollow';
import { dataAttribute } from './instances';
import { Tone } from './orbs';
import { Hue, Spark } from './sparks';

const VS = /* glsl */ `
${HEAD}
in vec2 corner; in vec4 i0; /* centre, radius */ in vec4 i1; /* facing, how far it is open */ in vec4 i2; /* stir, seed, light */
out vec2 q; out vec3 vW; flat out vec4 a1, a2;
void main() {
  vec3 N = i1.xyz, U = abs(N.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), S = normalize(cross(N, U)); U = cross(S, N);
  q = corner; a1 = i1; a2 = i2; vW = i0.xyz + (S * corner.x + U * corner.y) * i0.w; gl_Position = uViewProj * vec4(vW, 1.0);
}`;
const FS = /* glsl */ `
${HEAD}
uniform sampler3D uNoise; in vec2 q; in vec3 vW; flat in vec4 a1, a2; out vec4 o;
void main() {
  float r = length(q), open = a1.w, R = r / max(open, 0.02); if (R > 1.0) discard;
  float t = uTime, s = a2.y; vec2 n = q / max(r, 1e-3);
  vec4 w = textureLod(uNoise, vec3(q * 0.35 + s, t * 0.16 + s), 0.0), v = textureLod(uNoise, vec3(q * 0.9 - s, t * 0.3), 0.0);
  // Rings run outwards over liquid gold; a blade passing through stirs it up.
  float ph = r * 30.0 - t * 8.5 + (w.r - 0.5) * 5.0, amp = (0.34 + 0.5 * exp(-r * 3.0) + 1.1 * a2.x * exp(-abs(r - 0.15) * 3.0)) * smoothstep(1.0, 0.7, R);
  float slope = cos(ph) * amp + (w.g - 0.5) * 0.7; vec3 N = normalize(vec3(n * slope, 1.0));
  // It mirrors a treasury full of light.
  vec2 m = N.xy * 0.55 + q * 0.22; float g1 = pow(saturate(1.0 - length(m - vec2(0.16, 0.22)) * 1.7), 5.0), g2 = pow(saturate(1.0 - length(m + vec2(0.24, 0.13)) * 1.9), 6.0), vault = textureLod(uNoise, vec3(m * 0.8 + s, s), 0.0).g;
  float crest = pow(0.5 + 0.5 * sin(ph), 5.0), edge = smoothstep(1.0, 0.82, R), rim = exp(-sq((R - 0.9) * 13.0)) * (0.5 + v.r), heart = exp(-R * R * 9.0) * (0.12 + 2.4 * a2.x);
  vec3 deep = vec3(0.5, 0.13, 0.006), gold = vec3(1.0, 0.41, 0.035), pale = vec3(1.0, 0.66, 0.2);
  vec3 c = deep * (0.55 + 1.7 * vault) + gold * (2.1 * crest * (0.25 + amp) + 4.2 * g2 + 2.4 * rim) + pale * (7.0 * g1 + 6.5 * heart + 1.6 * rim * rim);
  c += pale * 14.0 * pow(saturate(v.a * 1.5 - 0.72), 3.0) * a2.x;
  // Fades to nothing at the rim, like a drop on water.
  float a = edge * smoothstep(0.0, 0.25, open); o = vec4(c * a * a2.z, a * (0.46 + 0.34 * crest));
}`;
const CAP = 64;

interface Gate {
  p: Vec3;
  /** Direction its blade leaves in, and the point it is meant for. */
  d: Vec3;
  goal: Vec3;
  r: number;
  /** Seat around the player, or -1 for a gate in the sky. */
  seat: number;
  /** Seconds until it opens; share it is open; how far the blade is out; ripples. */
  wait: number;
  open: number;
  out: number;
  stir: number;
  blade: number;
  /** Blades it still has to give. */
  left: number;
  shut: boolean;
  seed: number;
}
/** Seats beside and above the view, near enough for the blades to come into it from the side: right, up, ahead. */
const SEATS: readonly Vec3[] = [
  [1.45, 0.42, 1.5],
  [-1.5, 0.5, 1.55],
  [0.95, 1.12, 1.75],
  [-1.0, 1.2, 1.8],
  [2.15, 1.05, 2.1],
  [-2.2, 1.0, 2.15],
  [0.02, 1.55, 2.2],
  [2.4, 0.08, 2.2],
  [-2.45, 0.12, 2.25],
  [1.75, 1.85, 2.5],
  [-1.8, 1.85, 2.55],
  [3.3, 0.8, 3.0],
  [-3.35, 0.75, 3.0],
  [0.95, 2.25, 3.0],
  [-0.95, 2.3, 3.05],
  [3.3, 1.75, 3.2],
  [-3.35, 1.8, 3.2],
  [1.5, -0.45, 1.6],
  [-1.55, -0.42, 1.6],
];
/** Blades per second out of all gates together, and seconds for one to come out. */
const RATE = 12.5,
  RISE = 0.42;

/** Where the player stands and looks. */
export interface Stand {
  eye: Vec3;
  dir: Vec3;
}

/** The Gate of Babylon: ripples of gold in the air, each with the point of a treasure coming out of it. */
export class Gates {
  private readonly mesh: THREE.Mesh;
  private readonly data: Float32Array;
  private readonly buf: THREE.InstancedInterleavedBuffer;
  private readonly geo: THREE.InstancedBufferGeometry;
  private readonly list: Gate[] = [];
  private wanted = false;
  /** Smoothed heading the seats hang on, and time to the next new gate and the next shot. */
  private face: Vec3 = [0, 0, -1];
  private next = 0;
  private cadence = 0;
  private hum = 0;
  /** Blades to be drawn while they come out. */
  rising: Rising[] = [];
  /** Give a blade its freedom. */
  launch: (p: Vec3, v: Vec3, blade: number) => void = () => {};
  /** Something to hear at a point: a gate opens, a blade leaves. */
  heard: (what: 'ripple' | 'launch', p: Vec3) => void = () => {};

  constructor(
    private readonly k: HollowKit,
    private readonly hollow: HollowFx,
    uniforms: UniformMap,
  ) {
    [this.geo, this.buf] = dataAttribute(CAP, ['i0', 'i1', 'i2']);
    this.data = this.buf.array as Float32Array;
    this.mesh = new THREE.Mesh(
      this.geo,
      material('gates', VS, FS, uniforms, {
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ConstantAlphaFactor,
        blendDstAlpha: THREE.OneFactor,
        blendAlpha: 0.3,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    k.pipe.sparks.add(this.mesh);
  }
  /** Gates open around the player for as long as this is on. */
  set on(v: boolean) {
    if (v && !this.wanted) {
      this.next = 0.05;
      this.cadence = 0.25;
    }
    this.wanted = v;
  }
  /** How many are open, 0..1, for the sound. */
  get presence(): number {
    return this.hum;
  }

  private pick(): number {
    return R() < 0.15 ? BLADE.noble + Math.floor(R() * (BLADE.kinds - BLADE.noble)) : Math.floor(R() * BLADE.noble);
  }
  private make(p: Vec3, goal: Vec3, r: number, seat: number, wait: number, left: number): void {
    if (this.list.length >= CAP) return;
    this.list.push({
      p,
      d: [0, 0, -1],
      goal,
      r,
      seat,
      wait,
      open: 0,
      out: 0,
      stir: 0,
      blade: this.pick(),
      left,
      shut: false,
      seed: R() * 9,
    });
  }

  /** What the player looks at. */
  private target(s: Stand): Vec3 {
    const { eye: e, dir: d } = s,
      { vox } = this.k.air,
      h = vox.trace(e[0], e[1], e[2], d[0], d[1], d[2], 90);
    let t = h < 0 ? 70 : h;
    // The land beyond the castle.
    for (let x = 2; x < t; x += 1.5)
      if (e[1] + d[1] * x < this.k.terrain.height(e[0] + d[0] * x, e[2] + d[2] * x)) t = x;
    return add(e, d, t);
  }

  /** The sky, or the vault of the room, opens over what the player looks at. */
  rain(s: Stand): void {
    const { vox } = this.k.air,
      e = s.eye,
      g = this.target(s),
      far = len(sub(g, e)),
      l = Math.hypot(s.dir[0], s.dir[2]) || 1,
      wide = Math.max(2.4, Math.min(9, far * 0.34)),
      n = 28;
    // Over the target and a little towards the player; closer still if walls would hide it from view.
    let best: Vec3[] = [];
    for (const share of [0.2, 0.36, 0.52, 0.68]) {
      const back = Math.min(20, far * share) + 0.6,
        c: Vec3 = [g[0] - (s.dir[0] / l) * back, g[1] + 0.3, g[2] - (s.dir[2] / l) * back],
        reach = Math.max(3.2, Math.min(15, (far - back * 0.6) * 0.46)),
        up = vox.trace(c[0], c[1], c[2], 0, 1, 0, reach + 0.6),
        high = up < 0 ? reach : Math.max(1.8, up - 0.6),
        seen: Vec3[] = [];
      for (let i = 0; i < n; i++) {
        // Spread like seeds in a sunflower, from the middle outwards.
        const a = i * 2.39996 + 0.7,
          q = Math.sqrt((i + 0.6) / n) * wide,
          y = c[1] + high + (up < 0 ? near(-0.12, 0.12) * high : near(-0.5, 0)),
          p: Vec3 = [c[0] + Math.cos(a) * q, y, c[2] + Math.sin(a) * q],
          w = sub(p, e),
          d = len(w);
        if (vox.trace(e[0], e[1], e[2], w[0] / d, w[1] / d, w[2] / d, d + 0.3) < 0) seen.push(p);
      }
      if (seen.length > best.length) best = seen;
      if (best.length > n * 0.6) break;
    }
    best.forEach((p, i) => {
      const a = i * 2.39996 + 0.7,
        q = Math.sqrt((i + 0.6) / n) * wide * 0.7,
        land: Vec3 = [g[0] + Math.cos(a) * q, g[1] - 0.6, g[2] + Math.sin(a) * q],
        size = Math.max(1, Math.min(1.9, far / 14));
      this.make(p, land, near(0.72, 1.02) * size, -1, 0.05 + i * 0.024 + near(0, 0.05), 2);
    });
  }

  private seatAt(i: number, s: Stand): Vec3 {
    const f = this.face,
      l = Math.hypot(f[0], f[2]) || 1,
      F: Vec3 = [f[0] / l, 0, f[2] / l],
      S: Vec3 = [-F[2], 0, F[0]],
      [x, y, z] = SEATS[i]!,
      // Looking up or down tips the whole arrangement a little.
      tip = f[1] * 1.6,
      w: Vec3 = [S[0] * x + F[0] * z, y + tip, S[2] * x + F[2] * z],
      d = len(w),
      h = this.k.air.vox.trace(s.eye[0], s.eye[1], s.eye[2], w[0] / d, w[1] / d, w[2] / d, d + 0.35),
      k = h < 0 ? 1 : Math.max(0.35, (h - 0.35) / d);
    return add(s.eye, w, k);
  }

  update(dt: number, s: Stand): void {
    const { sparks, haze, lamps } = this.k,
      glare = this.hollow.glare,
      goal = this.target(s),
      turn = 1 - Math.exp(-dt * 6);
    for (let i = 0; i < 3; i++) this.face[i]! += (s.dir[i]! - this.face[i]!) * turn;
    this.rising = [];
    if (this.wanted && (this.next -= dt) <= 0) {
      const free = SEATS.findIndex((_, i) => !this.list.some((g) => g.seat === i));
      if (free >= 0) {
        this.make(this.seatAt(free, s), goal, near(0.4, 0.54), free, 0, 1e9);
        this.next = free < 6 ? 0.045 : 0.11;
      }
    }
    this.cadence -= dt;
    let ready: Gate | null = null,
      open = 0;
    const light: Vec3[] = [];
    for (let i = this.list.length - 1; i >= 0; i--) {
      const g = this.list[i]!;
      if ((g.wait -= dt) > 0) continue;
      if (g.open === 0) {
        this.heard('ripple', g.p);
        g.stir = 0.8;
      }
      if (g.seat >= 0) {
        // The seat follows the player; a gate that is about to close stays behind.
        if (!g.shut) {
          const to = this.seatAt(g.seat, s),
            k = 1 - Math.exp(-dt * 9);
          for (let c = 0; c < 3; c++) g.p[c]! += (to[c]! - g.p[c]!) * k;
          g.goal = goal;
        }
        if (!this.wanted && g.out < 0.55) g.shut = true;
      } else if (g.left <= 0) g.shut = true;
      g.open += ((g.shut ? 0 : 1) - g.open) * (1 - Math.exp(-dt * (g.shut ? 8 : 10)));
      g.stir *= Math.exp(-dt * 3.6);
      if (g.shut && g.open < 0.03) {
        this.list.splice(i, 1);
        continue;
      }
      const to = sub(g.goal, g.p),
        l = len(to) || 1,
        k = g.out ? 1 - Math.exp(-dt * 14) : 1;
      for (let c = 0; c < 3; c++) g.d[c]! += (to[c]! / l - g.d[c]!) * k;
      const dl = len(g.d) || 1;
      for (let c = 0; c < 3; c++) g.d[c]! /= dl;
      if (!g.shut && g.open > 0.62) g.out = Math.min(1, g.out + dt / RISE);
      open += g.open;
      light.push(g.p);
      if (g.out > 0) {
        const e = 1 - (1 - g.out) ** 2.2,
          off = -BLADE.tip + 1.02 * e;
        this.rising.push({ p: add(g.p, g.d, off), q: aim(g.d), blade: g.blade, cut: off });
        sparks.once(Spark.Glow, ...g.p, g.r * near(0.7, 0.85), [0.16 * glare, 0.07 * glare, 0.012 * glare]);
        if (g.out >= 1 && (!ready || g.seed < ready.seed)) ready = g;
      }
      if (R() < dt * 9) {
        const a = R() * 6.283,
          q = g.r * near(0.3, 1);
        sparks.emit(
          Spark.Ember,
          g.p[0] + Math.cos(a) * q,
          g.p[1] + Math.sin(a) * q,
          g.p[2] + near(-0.2, 0.2),
          near(-0.3, 0.3),
          near(-0.2, 0.7),
          near(-0.3, 0.3),
          near(0.003, 0.008),
          near(0.5, 1.6),
          near(0.45, 0.85),
          0.8,
          -0.03,
          1,
          Hue.Gold,
        );
      }
    }
    if (ready && this.cadence <= 0) {
      this.shoot(ready);
      this.cadence = near(0.75, 1.25) / (ready.seat < 0 ? RATE * 2.2 : RATE);
    }
    this.hum += (clamp01(open / 10) - this.hum) * (1 - Math.exp(-dt * 6));

    // A few lights stand for all of them.
    const groups = Math.min(3, light.length);
    for (let i = 0; i < groups; i++) {
      const m: Vec3 = [0, 0, 0];
      let n = 0;
      for (let j = i; j < light.length; j += groups) {
        for (let c = 0; c < 3; c++) m[c]! += light[j]![c]!;
        n++;
      }
      lamps.glow(
        `gate${i}`,
        [m[0] / n, m[1] / n, m[2] / n],
        LIGHT[Tone.Gold]!,
        (20 + 22 * n) * near(0.9, 1.1) * Math.min(1, open),
        20,
        // As wide as the portals themselves, so that nothing next to one burns out.
        1.9,
        0.26,
        i === 0,
      );
    }
    let n = 0;
    for (const g of this.list) {
      if (g.open <= 0) continue;
      this.data.set([...g.p, g.r * 1.15, ...g.d, g.open, g.stir, g.seed, 0.23 * glare, 0], n++ * 12);
      if (g.stir > 0.3) haze.once(...g.p, g.r * 1.5, 0.5 * g.stir, g.seed);
    }
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    this.buf.clearUpdateRanges();
    this.buf.addUpdateRange(0, n * 12);
    this.buf.needsUpdate = true;
  }

  private shoot(g: Gate): void {
    const { sparks, haze } = this.k,
      p = add(g.p, g.d, -BLADE.tip + 1.02),
      far = len(sub(g.goal, p)),
      // The storm covers a patch that grows with the distance.
      wide = g.seat < 0 ? 0.9 : Math.min(3.2, 0.45 + far * 0.055),
      b = ball(),
      k = wide * Math.sqrt(R()),
      v = sub(add(g.goal, b, k), p),
      l = len(v) || 1,
      u: Vec3 = [v[0] / l, v[1] / l, v[2] / l];
    this.launch(p, [u[0] * BLADE.speed, u[1] * BLADE.speed, u[2] * BLADE.speed], g.blade);
    this.heard('launch', g.p);
    g.stir = 1.3;
    g.out = 0;
    g.left--;
    g.blade = this.pick();
    g.seed = R() * 9;
    sparks.emit(Spark.Glow, ...g.p, 0, 0, 0, 0.95, 0.12, 0.55, 0, 0, 0, Hue.Gold);
    haze.burst(g.p, 0.9, 0.9, 0.25);
    for (let i = this.k.n(16); i > 0; i--) {
      const e = ball(),
        s = near(2, 13);
      sparks.emit(
        Spark.Streak,
        ...g.p,
        (e[0] * 0.8 + u[0]) * s,
        (e[1] * 0.8 + u[1]) * s,
        (e[2] * 0.8 + u[2]) * s,
        near(0.002, 0.006),
        near(0.12, 0.5),
        near(0.5, 1),
        2,
        0.4,
        0,
        Hue.Gold,
      );
    }
  }

  /** A blade struck home. */
  strike(p: Vec3, d: Vec3, n: Vec3, tint: Vec3, stone: boolean, noble: boolean): void {
    const { sparks, puffs, lamps, gravel } = this.k;
    sparks.emit(Spark.Glow, ...add(p, n, 0.1), 0, 0, 0, noble ? 3.4 : 1.15, 0.1, noble ? 0.9 : 0.6, 0, 0, 0, Hue.Gold);
    lamps.muzzle(add(p, n, 0.35), noble ? 420 : 120, 0.16);
    for (let i = this.k.n(noble ? 90 : 34); i > 0; i--) {
      const b = ball(),
        v = near(3, noble ? 30 : 17),
        steel = R() < 0.45;
      sparks.emit(
        Spark.Streak,
        ...add(p, n, 0.05),
        (b[0] * 0.8 + n[0] * 0.9 - d[0] * 0.2) * v,
        (b[1] * 0.8 + n[1] * 0.9 - d[1] * 0.2) * v + 1,
        (b[2] * 0.8 + n[2] * 0.9 - d[2] * 0.2) * v,
        near(0.003, 0.009),
        near(0.15, 0.8),
        near(0.55, 1),
        1.2,
        1,
        0,
        steel ? Hue.Fire : Hue.Gold,
      );
    }
    for (let i = this.k.n(stone ? 7 : 3); i > 0; i--) {
      const b = ball(),
        v = near(2, 9);
      puffs.emit({
        book: 'dust',
        p: add(p, n, 0.15),
        v: [(b[0] * 0.7 + n[0]) * v, (b[1] * 0.7 + n[1]) * v + 0.5, (b[2] * 0.7 + n[2]) * v],
        size: near(0.5, 1.4),
        tint,
        life: near(0.9, 2.3),
        alpha: near(0.25, 0.5),
        drag: 3.4,
        lift: -0.05,
        grow: 1.1,
        ease: 0.6,
        stretch: 0.05,
        fadeIn: 0.06,
        fadeOut: 0.66,
      });
    }
    gravel.blow(p, 1.4, 2.5);
  }
  clear(): void {
    this.list.length = 0;
    this.rising = [];
    this.wanted = false;
    this.hum = 0;
    this.mesh.visible = false;
  }
}
