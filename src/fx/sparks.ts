import * as THREE from 'three';
import { material, U, type UniformMap } from '../render/gfx';
import { HEAD } from '../render/glsl';
import type { Vec3 } from '../shared/vec';
import type { Air } from './air';
import { dataAttribute } from './instances';

const VS = /* glsl */ `
${HEAD}
in vec2 corner; in vec4 i0; /* position, half width */ in vec4 i1; /* tail vector, kind */ in vec4 i2; /* radiance, seed */
out vec2 q; flat out vec4 c; flat out float kind;
void main() {
  vec3 P = i0.xyz, F = normalize(uCam - P), camU = vec3(uView[0][1], uView[1][1], uView[2][1]); q = corner; c = i2; kind = i1.w; vec3 wp; float w = i0.w;
  if (kind < 0.5 || kind > 3.5) {
    // Streak from the current position back along the path travelled while the shutter was open.
    float px = uTan.y * dot(P - uCam, uCamFwd) * uRes.w * 0.75; float k = max(w, px); c.rgb *= w / k; w = k;
    vec3 t = i1.xyz; float l = length(t); vec3 d = l > 1e-4 ? t / l : camU, s = normalize(cross(d, F) + 1e-5); wp = P + s * corner.x * w - t * (0.5 - corner.y * 0.5) + d * corner.y * w;
  } else if (kind < 2.5) { vec3 R = normalize(cross(camU, F)), V = cross(F, R); wp = P + (R * corner.x + V * corner.y) * w; }
  else { vec3 V = normalize(vec3(0.0, 1.0, 0.0) + i1.xyz), R = normalize(cross(V, F)); wp = P + R * corner.x * w * 0.5 + V * (corner.y * 0.5 + 0.42) * w * 2.0; }
  gl_Position = uViewProj * vec4(wp, 1.0);
}`;
const FS = /* glsl */ `
${HEAD}
in vec2 q; flat in vec4 c; flat in float kind; out vec4 o;
void main() {
  float a;
  if (kind < 0.5) { float x = 1.0 - abs(q.x); a = x * x * (0.35 + 0.65 * smoothstep(-1.0, 0.8, q.y)); }
  // Lightning: a thin white channel in a wide coloured glow.
  else if (kind > 3.5) { float x = 1.0 - abs(q.x); a = x * x * x * 0.16 + smoothstep(0.7, 0.95, x); float w = smoothstep(0.78, 0.97, x); o = vec4(mix(c.rgb, vec3(luma(c.rgb) * 1.6 + c.b * 0.5), w * 0.65) * a, smoothstep(0.02, 0.3, a)); return; }
  else if (kind < 1.5) { float r = dot(q, q); a = saturate(1.0 - r); a *= a; }
  else if (kind < 2.5) { float r = length(q); a = saturate(1.0 - r); a = a * a * (0.35 + 2.0 * a * a * a); }
  else {
    // Candle flame: a teardrop with a dark wick zone and a blue foot.
    float y = q.y * 0.5 + 0.5, w = 0.52 * pow(saturate(y * 1.02), 0.45) * pow(saturate(1.0 - y), 0.72) * 1.9, x = abs(q.x) / max(w, 0.02), body = smoothstep(1.0, 0.45, x) * smoothstep(1.0, 0.9, y) * smoothstep(0.0, 0.06, y);
    float core = mix(0.35, 1.0, smoothstep(0.12, 0.42, y)); o = vec4(c.rgb * body * core + vec3(0.05, 0.12, 0.6) * body * smoothstep(0.3, 0.02, y) * luma(c.rgb) * 0.4, 0.0); return;
  }
  // Alpha does not cover anything: it tells the temporal filter how new this light is.
  o = vec4(c.rgb * a, kind < 0.5 ? smoothstep(0.02, 0.3, a) * 0.8 : kind < 1.5 ? a * 0.5 : a * 0.35);
}`;

export const Spark = { Streak: 0, Ember: 1, Glow: 2, Candle: 3, Bolt: 4 } as const;
/** What a spark glows like while it cools: burning steel, or the colours of the anime attacks. */
export const Hue = { Fire: 0, Blue: 1, Red: 2, Violet: 3, Cyan: 4, Gold: 5 } as const;
/** Radiance of a glowing fragment, h from 1 (white hot) down to 0. */
export function hot(h: number, k = 1): Vec3 {
  const t = Math.max(0, Math.min(1, h)),
    e = k * (t * t * 46 + t * 5);
  return [e, e * (0.14 + 0.62 * t), e * (0.02 + 0.4 * t * t)];
}
/** The same for light that does not come from heat. */
const COLD: readonly Vec3[] = [
  [1, 1, 1],
  [0.05, 0.3, 1],
  [1, 0.05, 0.03],
  [0.42, 0.06, 1],
  [0.1, 0.52, 1],
  [1, 0.5, 0.09],
];
function cold(hue: number, h: number, k: number): Vec3 {
  const t = Math.max(0, Math.min(1, h)),
    e = k * (t * t * 34 + t * 5),
    w = t ** 4 * 0.7,
    c = COLD[hue]!;
  return [e * (c[0] + (1 - c[0]) * w), e * (c[1] + (0.86 - c[1]) * w), e * (c[2] + (0.95 - c[2]) * w)];
}
const F = 14,
  STRIDE = 12,
  /** Room for things that are drawn for one frame only. */
  EXTRA = 1400;

/** Additive sparks, embers and glows with bouncing on the voxel castle. */
export class Sparks {
  readonly mesh: THREE.Mesh;
  private readonly p: Float32Array;
  private n = 0;
  private readonly data: Float32Array;
  private readonly buf: THREE.InstancedInterleavedBuffer;
  private readonly geo: THREE.InstancedBufferGeometry;
  private readonly extra: number[] = [];
  constructor(
    readonly cap: number,
    uniforms: UniformMap,
    private readonly air: Air,
  ) {
    this.p = new Float32Array(cap * F);
    [this.geo, this.buf] = dataAttribute(cap + EXTRA, ['i0', 'i1', 'i2']);
    this.data = this.buf.array as Float32Array;
    this.mesh = new THREE.Mesh(
      this.geo,
      material('sparks', VS, FS, uniforms, {
        transparent: true,
        depthTest: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
  }
  /** `drag` 1/s, `grav` multiples of gravity (negative rises), `flow` how much air movement carries it. */
  emit(
    kind: number,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    life: number,
    heat: number,
    drag = 0.9,
    grav = 1,
    flow = 0,
    hue = 0,
  ): void {
    let o = this.n * F;
    if (this.n >= this.cap) {
      o = Math.floor(Math.random() * this.cap) * F;
    } else this.n++;
    const p = this.p;
    p[o] = x;
    p[o + 1] = y;
    p[o + 2] = z;
    p[o + 3] = vx;
    p[o + 4] = vy;
    p[o + 5] = vz;
    p[o + 6] = 0;
    p[o + 7] = life;
    p[o + 8] = size;
    p[o + 9] = heat;
    p[o + 10] = drag;
    p[o + 11] = grav;
    p[o + 12] = kind + flow * 0.25;
    p[o + 13] = hue;
  }
  /** Drawn for this frame only. */
  once(kind: number, x: number, y: number, z: number, size: number, c: Vec3, lx = 0, lz = 0): void {
    if (this.extra.length < EXTRA * STRIDE) this.extra.push(x, y, z, size, lx, 0, lz, kind, c[0], c[1], c[2], 0);
  }
  /** Straight piece of lightning for this frame. */
  segment(a: Vec3, b: Vec3, width: number, c: Vec3): void {
    if (this.extra.length < EXTRA * STRIDE)
      this.extra.push(b[0], b[1], b[2], width, b[0] - a[0], b[1] - a[1], b[2] - a[2], Spark.Bolt, c[0], c[1], c[2], 0);
  }

  update(dt: number, time: number): void {
    const { p, data, air } = this,
      wind = U.uWind.value,
      shutter = Math.min(0.03, Math.max(0.008, dt * 0.7));
    let m = 0;
    for (let i = this.n - 1; i >= 0; i--) {
      const o = i * F;
      p[o + 6]! += dt;
      const t = p[o + 6]! / p[o + 7]!;
      if (t >= 1) {
        this.n--;
        p.copyWithin(o, this.n * F, this.n * F + F);
        continue;
      }
      const kf = p[o + 12]!,
        kind = Math.floor(kf),
        flow = (kf - kind) * 4,
        k = Math.exp(-p[o + 10]! * dt);
      let x = p[o]!,
        y = p[o + 1]!,
        z = p[o + 2]!,
        vx = p[o + 3]! * k,
        vy = p[o + 4]! * k - 9.81 * p[o + 11]! * dt,
        vz = p[o + 5]! * k;
      if (flow > 0) {
        const s = time * 1.3 + i * 0.37,
          w = air.outdoors(x, y, z);
        vx += dt * flow * (Math.sin(y * 1.7 + s) * 3 + Math.sin(z * 2.9 - s * 1.7) * 2 + wind.x * w * 1.6);
        vz += dt * flow * (Math.cos(x * 1.9 - s) * 3 + Math.sin(y * 2.3 + s * 1.3) * 2 + wind.z * w * 1.6);
        vy += dt * flow * Math.sin(x * 1.3 + z * 1.1 + s) * 2.2;
      }
      const nx = x + vx * dt,
        ny = y + vy * dt,
        nz = z + vz * dt;
      if (air.solid(nx, ny, nz)) {
        const sx = air.solid(nx, y, z),
          sy = air.solid(x, ny, z),
          sz = air.solid(x, y, nz);
        if (sx) vx *= -0.35;
        if (sz) vz *= -0.35;
        if (sy || (!sx && !sz)) {
          vy *= -0.32;
          vx *= 0.6;
          vz *= 0.6;
        }
      } else {
        x = nx;
        y = ny;
        z = nz;
      }
      p[o] = x;
      p[o + 1] = y;
      p[o + 2] = z;
      p[o + 3] = vx;
      p[o + 4] = vy;
      p[o + 5] = vz;
      const q = m * STRIDE,
        u = 1 - t,
        h =
          p[o + 9]! *
          (kind === 2 ? u * u : Math.sqrt(u)) *
          (kind === 1 ? 0.75 + 0.25 * Math.sin(time * 17 + i * 1.7) : 1),
        hue = p[o + 13]!,
        c = hue ? cold(hue, h, kind === 2 ? 1 : 1.4) : hot(h, kind === 2 ? 1 : 1.4);
      m++;
      data[q] = x;
      data[q + 1] = y;
      data[q + 2] = z;
      data[q + 3] = p[o + 8]! * (kind === 1 ? 0.4 + 0.6 * u : 1);
      data[q + 4] = vx * shutter;
      data[q + 5] = vy * shutter;
      data[q + 6] = vz * shutter;
      data[q + 7] = kind;
      data[q + 8] = c[0];
      data[q + 9] = c[1];
      data[q + 10] = c[2];
      data[q + 11] = 0;
    }
    data.set(this.extra, m * STRIDE);
    m += this.extra.length / STRIDE;
    this.extra.length = 0;
    this.geo.instanceCount = m;
    this.mesh.visible = m > 0;
    this.buf.clearUpdateRanges();
    this.buf.addUpdateRange(0, m * STRIDE);
    this.buf.needsUpdate = true;
  }
  clear(): void {
    this.n = 0;
    this.extra.length = 0;
  }
}
