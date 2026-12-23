import * as THREE from 'three';
import { material, type UniformMap } from '../render/gfx';
import { HEAD, SCREEN } from '../render/glsl';
import type { Light } from '../shared/arts';
import { clamp01, type Vec3 } from '../shared/vec';
import { add, ball, len, LIGHT, near, R, sub, type HollowFx, type HollowKit } from './hollow';
import { Tone } from './orbs';
import { Hue, Spark } from './sparks';

const VS = /* glsl */ `
${HEAD}
in vec3 position; uniform vec4 uA, uD; out vec3 vW;
void main() {
  // A box around the beam, wide enough for its glow.
  vec3 D = uD.xyz, U = abs(D.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), S = normalize(cross(D, U)); U = cross(S, D); float w = uA.w * 3.2 + 0.2;
  vW = uA.xyz + D * mix(-0.02, uD.w, position.z + 0.5) + (S * position.x + U * position.y) * 2.0 * w; gl_Position = uViewProj * vec4(vW, 1.0);
}`;
const FS = /* glsl */ `
${HEAD}
${SCREEN}
uniform sampler2D tDepth; uniform sampler3D uNoise; uniform vec4 uA, uD, uK; /* start, radius; direction, length; brightness, age, seed */ in vec3 vW; out vec4 o;
float erf(float x) { float a = abs(x), t = 1.0 + a * (0.278393 + a * (0.230389 + a * (0.000972 + a * 0.078108))); t *= t; t *= t; return sign(x) * (1.0 - 1.0 / t); }
/* A narrow jet at the hands that opens out; surges of power run along it. */
float rad(float s) { float x = fract(s / 13.0 - uTime * 3.6) - 0.5; return min(uA.w, 0.055 + 0.165 * s) * (1.0 + 0.2 * exp(-x * x * 90.0) + 0.05 * sin(s * 1.7 - uTime * 61.0)); }
void main() {
  vec2 uv = gl_FragCoord.xy * uRes.zw; float zd = textureLod(tDepth, toTex(uv), 0.0).r;
  vec3 rd = normalize(vW - uCam), D = uD.xyz, ro = uCam - uA.xyz; float T = zd >= 1.0 ? 1e4 : dot(worldAt(uv, zd) - uCam, rd), L = uD.w;
  // Closest approach of the line of sight and the axis.
  float b = dot(rd, D), e = dot(ro, rd), f = dot(ro, D), sn2 = max(1.0 - b * b, 2e-5), sn = sqrt(sn2), t = (f * b - e) / sn2;
  float ib = 1.0 / (abs(b) < 1e-4 ? 1e-4 : b), a0 = -f * ib, a1 = (L - f) * ib, t0 = max(0.0, min(a0, a1)), t1 = min(T, max(a0, a1)); if (t1 <= t0) discard;
  float tc = clamp(t, t0, t1), r = rad(clamp(f + tc * b, 0.0, L)), d = length(ro + rd * t - D * (f + t * b)) / r;
  // Where the eye meets its surface, in coordinates that run with the flow.
  float te = clamp(t - sqrt(max(1.0 - d * d, 0.0)) * r / sn, t0, t1), se = f + te * b; vec3 pe = ro + rd * te - D * se, U = abs(D.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), S = normalize(cross(D, U)); U = cross(S, D);
  vec2 an = vec2(dot(pe, S), dot(pe, U)) / max(length(pe), 1e-4);
  vec4 q = textureLod(uNoise, vec3(an * 0.16, se * 0.035 - uTime * 1.5 + uK.z), 0.0), w = textureLod(uNoise, vec3(an * 0.33, se * 0.075 - uTime * 3.4) + q.xyz * 0.22, 0.0), g = textureLod(uNoise, vec3(an * 0.75 + q.xy * 0.2, se * 0.19 - uTime * 7.0), 0.0);
  float dw = d * (1.0 + 0.55 * (q.r - 0.5) + 0.5 * (w.g - 0.5)), k = sn / r;
  // Light gathered along the line of sight through a round, soft-edged stream.
  #define GATHER(W, X) (0.886 * (W) / max(sn, 0.3) * exp(-sq((X) / (W))) * (erf((t1 - t) * k / (W)) - erf((t0 - t) * k / (W))))
  float core = 1.0 - exp(-2.6 * GATHER(0.3, dw)), body = 1.0 - exp(-1.5 * GATHER(0.66, dw)), halo = 1.0 - exp(-0.2 * GATHER(1.35, d));
  // Share of the stream's width that lies in front of what is behind it.
  float here = 0.5 * (erf((t1 - t) * k) - erf((t0 - t) * k));
  float streak = sq(saturate(1.0 - abs(w.g * 2.0 - 1.0) * 2.8)) * smoothstep(0.35, 0.7, q.g) + 0.7 * sq(saturate(1.0 - abs(g.g * 2.0 - 1.0) * 2.6));
  // Two bands of force wind around the stream.
  float turn = atan(an.y, an.x) * 2.0 + se * 1.15 - uTime * 40.0, band = pow(0.5 + 0.5 * sin(turn + q.r * 3.0), 9.0) * smoothstep(0.25, 0.7, d) * smoothstep(1.25, 0.85, d) * here;
  float tongue = streak * smoothstep(1.75, 0.75, d) * smoothstep(0.3, 0.8, d) * here;
  vec3 col = vec3(0.012, 0.19, 0.95) * (halo * 1.5 + body * 2.6) + vec3(0.09, 0.56, 1.0) * (body * (4.5 + 9.0 * streak) + tongue * 6.0 * (body + 0.25) + band * 9.0) + vec3(0.86, 0.97, 1.0) * core * (20.0 + 16.0 * w.r);
  float mouth = smoothstep(-0.02, 0.35, se); o = vec4(col * uK.x * mix(0.65, 1.0, mouth), min(1.0, core + body * 0.55) * min(1.0, uK.x));
}`;

/** The stream of the Kamehameha. */
class Stream {
  readonly mesh: THREE.Mesh;
  private readonly a = new THREE.Vector4();
  private readonly d = new THREE.Vector4();
  private readonly k = new THREE.Vector4();
  constructor(uniforms: UniformMap) {
    const box = new THREE.BoxGeometry(1, 1, 1);
    this.mesh = new THREE.Mesh(
      box,
      material(
        'stream',
        VS,
        FS,
        { ...uniforms, uA: { value: this.a }, uD: { value: this.d }, uK: { value: this.k } },
        {
          transparent: true,
          depthTest: false,
          depthWrite: false,
          side: THREE.BackSide,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
          // The target's alpha tells the temporal filter that this moves on its own.
          blendSrcAlpha: THREE.ConstantAlphaFactor,
          blendDstAlpha: THREE.OneFactor,
          blendAlpha: 0.45,
        },
      ),
    );
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
  }
  set(a: Vec3, d: Vec3, l: number, r: number, light: number, seed: number): void {
    this.a.set(a[0], a[1], a[2], r);
    this.d.set(d[0], d[1], d[2], l);
    this.k.set(light, 0, seed, 0);
    this.mesh.visible = true;
  }
}

interface Flow {
  /** Radius before it began to end. */
  r: number;
  mouth: Vec3;
  t: number;
  /** Time since the front last sent out a ring, and since it left a mark. */
  ring: number;
  mark: number;
  seed: number;
  rings: { p: Vec3; t: number }[];
}

/** What is seen of the Kamehameha besides the ball in the hands. */
export class KameFx {
  private readonly stream: Stream;
  private readonly flows = new Map<number, Flow>();
  private beams: Light[] = [];
  private mouth: Vec3 = [0, 0, 0];
  private charge = 0;
  private feet: Vec3 = [0, 0, 0];
  private debt = 0;

  constructor(
    private readonly k: HollowKit,
    private readonly hollow: HollowFx,
    uniforms: UniformMap,
    /** Blacken surfaces around a point. */
    private readonly char: (p: Vec3, r: number, amount: number) => void,
  ) {
    this.stream = new Stream(uniforms);
    k.pipe.beams.add(this.stream.mesh);
  }
  /** Beams of this frame, and where they leave the hands. */
  draw(beams: Light[], mouth: Vec3): void {
    this.beams = beams;
    this.mouth = mouth;
  }
  /** Power gathering in the hands, 0..1, with the feet of who gathers it. */
  gather(charge: number, feet: Vec3): void {
    this.charge = charge;
    this.feet = feet;
  }

  /** It leaves the hands. */
  release(p: Vec3, d: Vec3): void {
    const { sparks, puffs, terrain, gravel, haze } = this.k;
    sparks.emit(Spark.Glow, ...p, 0, 0, 0, 1.6, 0.16, 0.5, 0, 0, 0, Hue.Cyan);
    for (let i = this.k.n(150); i > 0; i--) {
      const b = ball(),
        s = near(4, 30);
      sparks.emit(
        Spark.Streak,
        ...add(p, d, 0.4),
        (d[0] * 0.9 + b[0]) * s,
        (d[1] * 0.9 + b[1]) * s,
        (d[2] * 0.9 + b[2]) * s,
        near(0.002, 0.007),
        near(0.15, 0.7),
        near(0.55, 1),
        1.6,
        0.3,
        0,
        Hue.Cyan,
      );
    }
    const g = terrain.height(p[0], p[2]),
      floor = p[1] - g < 2.6 ? g : p[1] - 1.55;
    for (let i = this.k.n(40); i > 0; i--) {
      const a = R() * 6.283,
        s = near(5, 15),
        c = Math.cos(a),
        t = Math.sin(a);
      puffs.emit({
        book: 'dust',
        p: [p[0] + c * 0.8, floor + 0.15, p[2] + t * 0.8],
        v: [c * s, near(0, 0.9), t * s],
        size: near(0.9, 2),
        tint: [0.34, 0.3, 0.26],
        life: near(0.9, 2.4),
        alpha: near(0.18, 0.38),
        drag: 3.2,
        lift: 0.12,
        grow: 1.2,
        ease: 0.6,
        stretch: 0.04,
        fadeIn: 0.05,
        fadeOut: 0.7,
      });
    }
    gravel.blow([p[0], floor, p[2]], 7, 8);
    haze.burst(p, 2.4, 1.6, 0.4);
  }

  update(dt: number): void {
    this.stream.mesh.visible = false;
    if (this.charge > 0.02) this.aura(dt, this.charge);
    for (const b of this.beams) this.flow(b, dt);
    for (const id of this.flows.keys()) if (!this.beams.some((b) => b.id === id)) this.flows.delete(id);
    this.beams = [];
    this.charge = 0;
  }

  /** While power gathers, the air around the body streams upwards and grit lifts off the floor. */
  private aura(dt: number, c: number): void {
    const { sparks, puffs, gravel, lamps } = this.k,
      f = this.feet;
    for (let i = this.k.n(dt * (30 + 260 * c)); i > 0; i--) {
      const a = R() * 6.283,
        r = near(0.55, 2.1 + c),
        v = near(1.5, 4 + 6 * c);
      sparks.emit(
        Spark.Streak,
        f[0] + Math.cos(a) * r,
        f[1] + near(0, 1.4),
        f[2] + Math.sin(a) * r,
        -Math.sin(a) * 0.8,
        v,
        Math.cos(a) * 0.8,
        near(0.001, 0.0032),
        near(0.18, 0.5),
        near(0.3, 0.85),
        0,
        0,
        0,
        Hue.Cyan,
      );
    }
    this.debt += dt * (3 + 22 * c);
    while (this.debt > 1) {
      this.debt--;
      if (this.k.n(1) < 1) continue;
      const a = R() * 6.283,
        r = near(1, 2.6),
        v = near(0.8, 3.4) * (0.4 + c);
      puffs.emit({
        book: 'dust',
        p: [f[0] + Math.cos(a) * r, f[1] + 0.1, f[2] + Math.sin(a) * r],
        v: [Math.cos(a) * v - Math.sin(a) * 1.6, near(0.1, 1.2) * c, Math.sin(a) * v + Math.cos(a) * 1.6],
        size: near(0.5, 1.2),
        tint: [0.33, 0.3, 0.27],
        life: near(0.8, 1.7),
        alpha: near(0.08, 0.2) * (0.4 + c),
        drag: 1.5,
        lift: 0.3 * c,
        grow: 1.3,
        ease: 0.7,
        fadeIn: 0.2,
        fadeOut: 0.6,
      });
    }
    if (c > 0.3 && R() < dt * 7) gravel.blow([f[0] + near(-2, 2), f[1] - 0.5, f[2] + near(-2, 2)], 1.6, 1.5 + 2.4 * c);
    if (c > 0.55 && R() < dt * 14 * c)
      this.hollow.arc(
        [f[0] + near(-0.5, 0.5), f[1] + near(0.6, 1.6), f[2] + near(-0.5, 0.5)],
        -2,
        3.4,
        0.4,
        Tone.Cyan,
        0.3,
      );
    lamps.glow('aura', [f[0], f[1] + 0.35, f[2]], LIGHT[Tone.Cyan]!, 24 * c * near(0.8, 1.2), 9, 0.5, 0.2);
  }

  private flow(b: Light, dt: number): void {
    const { sparks, lamps, puffs, terrain, gravel, air } = this.k,
      ending = b.r < 0;
    let f = this.flows.get(b.id);
    if (!f)
      this.flows.set(b.id, (f = { r: 0.6, mouth: [...this.mouth], t: 0, ring: 0, mark: 0, seed: R() * 7, rings: [] }));
    f.t += dt;
    if (!ending) {
      f.r = b.r;
      f.mouth = [...this.mouth];
    }
    const front = b.p,
      whole = sub(front, f.mouth),
      gone = ending ? 1 + b.r : 0,
      start = add(f.mouth, whole, gone),
      way = sub(front, start),
      l = len(way);
    if (l < 0.4) return;
    const d: Vec3 = [way[0] / l, way[1] / l, way[2] / l],
      swell = clamp01(f.t * 7),
      r = f.r * (0.25 + 0.75 * swell) * (ending ? 0.35 + 0.65 * (1 - gone) : 1),
      glare = this.hollow.glare,
      power = clamp01((f.r - 0.62) / 0.53),
      blocked = b.extra >= 0,
      at = (s: number): Vec3 => add(start, d, s);
    this.stream.set(start, d, l, r, (0.85 + 0.35 * power) * (0.6 + 0.4 * swell) * glare * near(0.94, 1.06), f.seed);

    // Head of the stream, and the glare at the palms.
    const head = Math.min(r, 0.055 + 0.165 * l);
    this.hollow.orbs.add(
      front,
      head * (blocked ? near(1.5, 1.85) : 1.15),
      Tone.Cyan,
      (blocked ? 1.7 : 1.4) * glare,
      f.seed,
    );
    const q = this.hollow.near(this.mouth);
    // The hands are only drawn from the player's own eyes.
    if (!ending && len(sub(q, this.mouth)) < 0.9) {
      this.hollow.orbs.add(q, near(0.02, 0.024), Tone.Cyan, 1.2 * glare, f.seed + 3);
      sparks.once(Spark.Glow, ...q, 0.17 * near(0.9, 1.1), [0.5, 2.6, 6]);
      for (let i = this.k.n(dt * 240); i > 0; i--) {
        const e = ball(),
          v = near(0.6, 3.4);
        sparks.emit(
          Spark.Streak,
          ...q,
          e[0] * v - d[0] * v * 0.4,
          e[1] * v - d[1] * v * 0.4,
          e[2] * v - d[2] * v * 0.4,
          near(0.0005, 0.0014),
          near(0.06, 0.22),
          near(0.5, 1),
          3,
          0,
          0,
          Hue.Cyan,
        );
      }
      lamps.glow('kame0', at(0.9), LIGHT[Tone.Cyan]!, (120 + 160 * power) * near(0.85, 1.15) * glare, 17, 0.5, 0.26);
    }
    // Light along its way.
    if (l > 7)
      lamps.glow('kame1', at(l * 0.36), LIGHT[Tone.Cyan]!, (320 + 260 * power) * near(0.9, 1.1), 22, 0.9, 0.26);
    if (l > 16)
      lamps.glow('kame2', at(l * 0.7), LIGHT[Tone.Cyan]!, (320 + 260 * power) * near(0.9, 1.1), 22, 0.9, 0.26);
    const back = at(Math.max(0, l - (blocked ? 1.3 : 0)));
    lamps.glow(
      'kame3',
      back,
      LIGHT[Tone.Cyan]!,
      (blocked ? 1500 + 900 * power : 700) * near(0.8, 1.2),
      blocked ? 34 : 24,
      1,
      0.3,
      true,
    );

    // Splinters of light race along with it and peel off.
    const run = Math.min(l, 45);
    for (let i = this.k.n(dt * run * 26); i > 0; i--) {
      const s = R() * run,
        e = ball(),
        w = Math.min(r, 0.055 + 0.165 * s),
        q = add(at(s), e, w * near(0.6, 1.15)),
        v = near(30, 95),
        out = near(0.5, 7);
      sparks.emit(
        Spark.Streak,
        ...q,
        d[0] * v + e[0] * out,
        d[1] * v + e[1] * out,
        d[2] * v + e[2] * out,
        near(0.003, 0.011) * (0.3 + w),
        near(0.05, 0.28),
        near(0.45, 1),
        0.6,
        0,
        0,
        Hue.Cyan,
      );
    }
    // Lightning jumps from it to what it passes.
    if (R() < dt * 26) this.hollow.arc(at(near(2, Math.min(l, 40))), -2, 5.5, r * 0.9, Tone.Cyan, 0.9);
    // The floor under it is swept clean.
    for (let i = this.k.n(dt * Math.min(run, 30) * 2.6); i > 0; i--) {
      const s = near(1, Math.min(run, 32)),
        p = at(s),
        down = air.vox.trace(p[0], p[1], p[2], 0, -1, 0, 3.4),
        g = terrain.height(p[0], p[2]),
        floor = down > 0 ? p[1] - down : p[1] - g < 3.4 ? g : null;
      if (floor === null) continue;
      const side = R() < 0.5 ? 1 : -1,
        v = near(4, 13),
        sx = -d[2] * side,
        sz = d[0] * side;
      puffs.emit({
        book: 'dust',
        p: [p[0] + sx * r * 0.6, floor + 0.2, p[2] + sz * r * 0.6],
        v: [sx * v + d[0] * 9, near(0.3, 2.6), sz * v + d[2] * 9],
        size: near(0.9, 2.2),
        tint: down > 0 && floor > g + 0.4 ? [0.38, 0.35, 0.31] : [0.25, 0.2, 0.15],
        life: near(1, 2.6),
        alpha: near(0.18, 0.4),
        drag: 2.7,
        lift: 0.06,
        grow: 1.1,
        ease: 0.62,
        stretch: 0.05,
        fadeIn: 0.06,
        fadeOut: 0.66,
      });
      if (R() < 0.2) gravel.blow([p[0], floor, p[2]], 1.8, 4);
    }
    if (blocked) this.impact(f, front, d, r, dt, glare, power);
    f.rings = f.rings.filter((x) => (x.t += dt) < 0.42);
    for (const x of f.rings) {
      const u = x.t / 0.42;
      this.hollow.orbs.add(
        x.p,
        r * (1.3 + 3.6 * (1 - (1 - u) ** 2)),
        Tone.Cyan,
        1.5 * (1 - u) ** 2 * glare,
        f.seed + x.t,
        true,
      );
    }
  }

  /** The front eats into something: molten stone, dust and light burst back out of the hole. */
  private impact(f: Flow, p: Vec3, d: Vec3, r: number, dt: number, glare: number, power: number): void {
    const { sparks, haze, puffs, smoke, gravel } = this.k,
      out = add(p, d, -0.8 * r);
    f.ring += dt;
    if (f.ring > 0.15) {
      f.ring = 0;
      f.rings.push({ p: [...out], t: 0 });
      haze.burst(out, 3.4 * r + 1.2, 1.5, 0.35);
      gravel.blow(out, 4.5, 5);
      smoke.add(out, 1.1 + r, 0.12, 0.32, 0.25, 5);
    }
    sparks.once(Spark.Glow, ...out, r * near(3.4, 4.4), [2.2 * glare, 8 * glare, 15 * glare]);
    for (let i = this.k.n(dt * (520 + 420 * power)); i > 0; i--) {
      const e = ball(),
        v = near(5, 34),
        hot = R() < 0.45;
      sparks.emit(
        Spark.Streak,
        ...add(out, e, r * near(0.3, 1)),
        (e[0] * 1.1 - d[0] * 0.75) * v,
        (e[1] * 1.1 - d[1] * 0.75) * v + 2,
        (e[2] * 1.1 - d[2] * 0.75) * v,
        near(0.005, 0.02),
        near(0.2, 1.3),
        near(0.55, 1),
        near(0.6, 1.8),
        hot ? 1 : 0.4,
        0.3,
        hot ? Hue.Fire : Hue.Cyan,
      );
    }
    // Drops of molten stone that go on glowing where they fall.
    for (let i = this.k.n(dt * 90); i > 0; i--) {
      const e = ball(),
        v = near(2, 12);
      sparks.emit(
        Spark.Ember,
        ...add(out, e, r * 0.9),
        (e[0] - d[0]) * v,
        Math.abs(e[1]) * v,
        (e[2] - d[2]) * v,
        near(0.012, 0.034),
        near(1.4, 4.2),
        near(0.5, 0.95),
        0.7,
        1,
        0,
        Hue.Fire,
      );
    }
    for (let i = this.k.n(dt * 48); i > 0; i--) {
      const e = ball(),
        v = near(6, 19);
      puffs.emit({
        book: R() < 0.3 ? 'smoke' : 'dust',
        p: add(out, e, r * near(0.6, 1.3)),
        v: [(e[0] - d[0] * 0.8) * v, (e[1] - d[1] * 0.8) * v + 1.5, (e[2] - d[2] * 0.8) * v],
        size: near(1.4, 3.2),
        tint: [0.36, 0.33, 0.3],
        life: near(1.3, 3.4),
        alpha: near(0.28, 0.55),
        drag: 3.2,
        lift: 0.2,
        grow: 1,
        ease: 0.62,
        stretch: 0.05,
        delay: near(0, 0.04),
        fadeIn: 0.06,
        fadeOut: 0.66,
      });
    }
    f.mark += dt;
    if (f.mark > 0.1) {
      f.mark = 0;
      this.char(add(p, d, 0.2), r * 2.1, 0.24);
    }
  }
  clear(): void {
    this.flows.clear();
    this.beams = [];
    this.charge = 0;
    this.stream.mesh.visible = false;
  }
}
