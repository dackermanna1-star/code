import * as THREE from 'three';
import { FullscreenPass, target, U, type UniformMap } from '../render/gfx';
import { HEAD } from '../render/glsl';
import { SNX, SNY, SNZ, WORLD_MIN } from '../shared/grid';
import type { Vec3 } from '../shared/vec';
import { ATLAS_H, ATLAS_W, TILES, type Air } from './air';

const MAX = 24;
/** Access to a 3D grid stored as horizontal slices side by side in a 2D texture. */
const GRID = /* glsl */ `
const ivec3 N = ivec3(${SNX}, ${SNY}, ${SNZ}); const vec2 A = vec2(${ATLAS_W}.0, ${ATLAS_H}.0);
ivec2 at(ivec3 c) { return ivec2((c.y % ${TILES}) * N.x + c.x, (c.y / ${TILES}) * N.z + c.z); }
ivec3 cell() { ivec2 p = ivec2(gl_FragCoord.xy); return ivec3(p.x % N.x, p.x / N.x + (p.y / N.z) * ${TILES}, p.y % N.z); }
bool inside(ivec3 c) { return all(greaterThanEqual(c, ivec3(0))) && all(lessThan(c, N)); }
vec4 get(sampler2D s, ivec3 c) { return texelFetch(s, at(clamp(c, ivec3(0), N - 1)), 0); }
vec4 lerp3(sampler2D s, vec3 p) {
  p = clamp(p, vec3(0.5), vec3(N) - 0.5); float y = p.y - 0.5, k = min(floor(y), float(N.y - 2)); vec2 T = vec2(${SNX}.0, ${SNZ}.0);
  vec2 a = vec2(mod(k, ${TILES}.0), floor(k / ${TILES}.0)), b = vec2(mod(k + 1.0, ${TILES}.0), floor((k + 1.0) / ${TILES}.0));
  return mix(textureLod(s, (a * T + p.xz) / A, 0.0), textureLod(s, (b * T + p.xz) / A, 0.0), y - k);
}
uniform sampler2D uAir, uVel, uDen, uPre; uniform float uH; out vec4 o;
/** Openness of the six faces: xyz = positive side, second = negative side. */
void faces(ivec3 c, out vec3 p, out vec3 n) { p = get(uAir, c).rgb; n = vec3(c.x > 0 ? get(uAir, c - ivec3(1, 0, 0)).r : 1.0, c.y > 0 ? get(uAir, c - ivec3(0, 1, 0)).g : 0.0, c.z > 0 ? get(uAir, c - ivec3(0, 0, 1)).b : 1.0); }
`;
const VELOCITY_FS = /* glsl */ `
${HEAD}
${GRID}
uniform vec4 uS0[${MAX}], uS1[${MAX}]; uniform int uCount; uniform sampler3D uNoise;
void main() {
  ivec3 c = cell(); vec3 x = vec3(c) + 0.5, v = get(uVel, c).xyz; v = lerp3(uVel, x - v * uH).xyz; vec4 d = get(uDen, c), air = get(uAir, c);
  v.y += uH * (d.b * 3.4 - (d.r * 0.12 + d.g * 0.35)); v *= exp(-uH * 0.22);
  // Unresolved eddies stir the smoke.
  float m = min(1.0, d.r + d.g + d.b); vec3 q = x * 0.21; q.y -= uTime * 0.09; vec3 a = textureLod(uNoise, q, 0.0).rgb, b = textureLod(uNoise, q.zxy + 0.37, 0.0).rgb; v += uH * m * (a - b) * 7.0;
  v.xz += (uWind.xz - v.xz) * min(1.0, uH * 0.5 * air.a);
  for (int i = 0; i < uCount; i++) { vec3 r = x - uS0[i].xyz; float l2 = dot(r, r), R = uS0[i].w; v += r * inversesqrt(l2 + 0.05) * uS1[i].w * exp(-l2 / (R * R)); }
  vec3 p, n; faces(c, p, n); v = min(max(v, vec3(-14.0)), vec3(14.0)); v *= mix(n, p, step(vec3(0.0), v)); o = vec4(v, 0.0);
}`;
const DIVERGENCE_FS = /* glsl */ `
${HEAD}
${GRID}
void main() {
  ivec3 c = cell(); vec3 v = get(uVel, c).xyz, p, n; faces(c, p, n); float d = 0.0;
  d += p.x * (v.x + get(uVel, c + ivec3(1, 0, 0)).x) - n.x * (v.x + get(uVel, c - ivec3(1, 0, 0)).x);
  d += p.y * (v.y + get(uVel, c + ivec3(0, 1, 0)).y) - n.y * (v.y + get(uVel, c - ivec3(0, 1, 0)).y);
  d += p.z * (v.z + get(uVel, c + ivec3(0, 0, 1)).z) - n.z * (v.z + get(uVel, c - ivec3(0, 0, 1)).z);
  o = vec4(get(uPre, c).r * 0.7, d * 0.5, 0.0, 0.0);
}`;
const PRESSURE_FS = /* glsl */ `
${HEAD}
${GRID}
float P(ivec3 c) { return inside(c) ? get(uPre, c).r : 0.0; }
void main() {
  ivec3 c = cell(); vec3 p, n; faces(c, p, n); float d = get(uPre, c).g, s = p.x + p.y + p.z + n.x + n.y + n.z;
  float r = p.x * P(c + ivec3(1, 0, 0)) + n.x * P(c - ivec3(1, 0, 0)) + p.y * P(c + ivec3(0, 1, 0)) + n.y * P(c - ivec3(0, 1, 0)) + p.z * P(c + ivec3(0, 0, 1)) + n.z * P(c - ivec3(0, 0, 1));
  o = vec4(s > 0.01 ? (r - d) / s : 0.0, d, 0.0, 0.0);
}`;
const PROJECT_FS = /* glsl */ `
${HEAD}
${GRID}
float P(ivec3 c) { return inside(c) ? get(uPre, c).r : 0.0; }
void main() {
  ivec3 c = cell(); vec3 p, n; faces(c, p, n); float m = P(c); vec3 v = get(uVel, c).xyz;
  vec3 a = vec3(P(c + ivec3(1, 0, 0)), P(c + ivec3(0, 1, 0)), P(c + ivec3(0, 0, 1))) - m, b = m - vec3(P(c - ivec3(1, 0, 0)), P(c - ivec3(0, 1, 0)), P(c - ivec3(0, 0, 1)));
  v -= 0.5 * (p * a + n * b); v *= mix(n, p, step(vec3(0.0), v)); o = vec4(v, 0.0);
}`;
const DENSITY_FS = /* glsl */ `
${HEAD}
${GRID}
uniform vec4 uS0[${MAX}], uS1[${MAX}]; uniform int uCount;
void main() {
  ivec3 c = cell(); vec3 x = vec3(c) + 0.5, v = get(uVel, c).xyz, p, n; faces(c, p, n);
  if (dot(p + n, vec3(1.0)) < 0.2) { o = vec4(0.0); return; }
  vec3 back = x - v * uH; vec4 d = lerp3(uDen, back), s = lerp3(uDen, back + vec3(0.0, uH * 0.35 * p.y, 0.0)); d.g = s.g;
  d *= exp(-uH * vec4(0.045, 0.085, 0.55, 0.0)); d = max(d - uH * vec4(0.0012, 0.0022, 0.012, 0.0), 0.0);
  ivec3 e = min(c, N - 1 - c); if (min(e.x, e.z) == 0 || c.y == N.y - 1) d *= 0.8;
  for (int i = 0; i < uCount; i++) { vec3 r = x - uS0[i].xyz; float R = uS0[i].w; d.rgb += uS1[i].xyz * exp(-dot(r, r) / (R * R)); }
  o = vec4(min(d.rgb, vec3(4.0, 5.0, 2.5)), 0.0);
}`;

/**
 * Smoke and dust that fill rooms, pour through breaches and drift with the wind:
 * an incompressible flow on a 96 x 32 x 96 m grid solved on the GPU.
 */
export class SmokeVolume {
  private readonly vel = [0, 1].map(() => target(ATLAS_W, ATLAS_H, ['rgba16f']));
  private readonly den = [0, 1].map(() => target(ATLAS_W, ATLAS_H, ['rgba16f']));
  private readonly pre = [0, 1].map(() => target(ATLAS_W, ATLAS_H, ['rg16f'], { filter: 'nearest' }));
  private readonly pass: Record<'velocity' | 'divergence' | 'pressure' | 'project' | 'density', FullscreenPass>;
  private v = 0;
  private d = 0;
  private p = 0;
  private debt = 0;
  private readonly s0 = Array.from({ length: MAX }, () => new THREE.Vector4());
  private readonly s1 = Array.from({ length: MAX }, () => new THREE.Vector4());
  private readonly count = { value: 0 };
  private readonly queue: number[][] = [];
  /** Rough amount of smoke left; the solver sleeps when it is gone. */
  private mass = 0;
  iterations = 10;
  enabled = true;

  constructor(
    private readonly r: THREE.WebGLRenderer,
    private readonly shared: UniformMap,
    air: Air,
  ) {
    const u = {
      uAir: { value: air.texture },
      uVel: { value: null },
      uDen: { value: null },
      uPre: { value: null },
      uH: { value: 1 / 30 },
      uS0: { value: this.s0 },
      uS1: { value: this.s1 },
      uCount: this.count,
      uNoise: shared.uNoise!,
    };
    const mk = (n: string, fs: string): FullscreenPass =>
      new FullscreenPass(`smoke-${n}`, fs, {
        ...u,
        uVel: { value: null },
        uDen: { value: null },
        uPre: { value: null },
      });
    this.pass = {
      velocity: mk('velocity', VELOCITY_FS),
      divergence: mk('divergence', DIVERGENCE_FS),
      pressure: mk('pressure', PRESSURE_FS),
      project: mk('project', PROJECT_FS),
      density: mk('density', DENSITY_FS),
    };
    this.clear();
  }
  /** Add smoke. `push`: outward speed in m/s given to the air. */
  add(p: Vec3, r: number, soot: number, dust: number, heat: number, push = 0): void {
    if (this.queue.length > 90 && push === 0) return;
    this.queue.push([
      p[0] - WORLD_MIN[0],
      p[1] - WORLD_MIN[1],
      p[2] - WORLD_MIN[2],
      Math.max(0.75, r),
      soot,
      dust,
      heat,
      push,
    ]);
    this.mass = Math.min(4000, this.mass + (soot + dust + heat) * r * r * r * 5.6);
  }
  get active(): boolean {
    return this.enabled && (this.mass > 1.5 || this.queue.length > 0);
  }

  update(dt: number): void {
    const on = this.shared.uSmokeOn as { value: number };
    if (!this.active) {
      on.value = 0;
      this.queue.length = 0;
      return;
    }
    this.debt = Math.min(2 / 30, this.debt + dt);
    if (this.debt < 1 / 30) return;
    this.debt -= 1 / 30;
    this.step(1 / 30);
    on.value = 1;
    (this.shared.uSmoke as { value: unknown }).value = this.den[this.d]!.texture;
    this.mass *= Math.exp(-0.05 / 30);
    this.mass -= 0.25 / 30;
  }
  private run(p: FullscreenPass, to: THREE.WebGLRenderTarget): void {
    p.u('uVel').value = this.vel[this.v]!.texture;
    p.u('uDen').value = this.den[this.d]!.texture;
    p.u('uPre').value = this.pre[this.p]!.texture;
    p.render(this.r, to);
  }
  private step(h: number): void {
    const P = this.pass,
      n = Math.min(MAX, this.queue.length);
    this.count.value = n;
    for (let i = 0; i < n; i++) {
      const q = this.queue[i]!;
      this.s0[i]!.set(q[0]!, q[1]!, q[2]!, q[3]!);
      this.s1[i]!.set(q[4]!, q[5]!, q[6]!, q[7]!);
    }
    this.queue.splice(0, n);
    for (const x of Object.values(P)) x.u('uH').value = h;
    this.run(P.velocity, this.vel[1 - this.v]!);
    this.v = 1 - this.v;
    this.run(P.divergence, this.pre[1 - this.p]!);
    this.p = 1 - this.p;
    for (let i = 0; i < this.iterations; i++) {
      this.run(P.pressure, this.pre[1 - this.p]!);
      this.p = 1 - this.p;
    }
    this.run(P.project, this.vel[1 - this.v]!);
    this.v = 1 - this.v;
    this.run(P.density, this.den[1 - this.d]!);
    this.d = 1 - this.d;
  }
  clear(): void {
    this.r.setClearColor(0, 0);
    for (const t of [...this.vel, ...this.den, ...this.pre]) {
      this.r.setRenderTarget(t);
      this.r.clear(true, false, false);
    }
    this.r.setClearColor(0, 1);
    this.r.setRenderTarget(null);
    this.queue.length = 0;
    this.mass = 0;
  }
  dispose(): void {
    for (const t of [...this.vel, ...this.den, ...this.pre]) t.dispose();
    for (const p of Object.values(this.pass)) p.mat.dispose();
  }
}
void U;
