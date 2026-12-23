import * as THREE from 'three';
import { material, type UniformMap } from '../render/gfx';
import { HEAD } from '../render/glsl';
import { GBUF_OUT, SURFACE } from '../render/surface.glsl';
import type { Vec3 } from '../shared/vec';
import type { Air } from './air';
import { dataAttribute } from './instances';

const VS = /* glsl */ `
${HEAD}
in vec3 position; in vec4 i0; /* position, size */ in vec4 i1; /* quaternion */ in vec4 i2; /* albedo, kind */ in vec4 i3; /* velocity x dt, seed */
out vec3 vW, vL; out vec4 vCur, vOld; flat out vec4 vC; flat out float vSeed;
void main() {
  vec3 k = 0.65 + 0.7 * hash31(i3.w * 91.7), p = position * k; if (i2.a > 0.5) p *= i2.a > 1.5 ? vec3(1.0, 0.09, 0.8) : vec3(0.22, 0.16, 2.6);
  vL = p; p = qrot(i1, p) * i0.w; vW = i0.xyz + p; vC = i2; vSeed = i3.w; gl_Position = uViewProj * vec4(vW, 1.0); vCur = uPrevViewProj * vec4(vW, 1.0); vOld = uPrevViewProj * vec4(vW - i3.xyz, 1.0);
}`;
const FS = /* glsl */ `
${HEAD}
${SURFACE}
${GBUF_OUT}
in vec3 vW, vL; in vec4 vCur, vOld; flat in vec4 vC; flat in float vSeed;
void main() {
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, uCam - vW) < 0.0) n = -n;
  float g = textureLod(uNoise, vL * 0.35 + vSeed, 0.0).g, rough = 0.92, cls = CLASS_SOLID; vec3 c = vC.rgb * (0.6 + 0.8 * g); if (vC.a > 1.5) { rough = 0.06; c = vC.rgb; }
  float metal = 0.0, heat = 0.0; applyFire(c, rough, metal, heat, sootAt(vW, vec3(0.0)), 0.0, 0.0, vW, 0.5);
  writeG(c, 0.0, n, rough, 1.0, 0.0, cls, vCur.w > 0.02 && vOld.w > 0.02 ? (vOld.xy / vOld.w - vCur.xy / vCur.w) * 0.5 : vec2(0.0));
}`;

export const Bit = { Stone: 0, Splinter: 1, Shard: 2 } as const;
const STRIDE = 16;

/** Small debris without rigid bodies: stones, splinters and glass that bounce once or twice and stay. */
export class Gravel {
  readonly mesh: THREE.Mesh;
  private readonly geo: THREE.InstancedBufferGeometry;
  private readonly buf: THREE.InstancedInterleavedBuffer;
  private readonly d: Float32Array;
  private readonly v: Float32Array;
  private readonly w: Float32Array;
  private readonly moving: Uint8Array;
  private next = 0;
  private used = 0;
  private awake = 0;
  constructor(
    readonly cap: number,
    uniforms: UniformMap,
    private readonly air: Air,
    private readonly ground: (x: number, z: number) => number,
  ) {
    const ico = new THREE.IcosahedronGeometry(1, 0),
      a = ico.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      const h = Math.sin(a.getX(i) * 12.9 + a.getY(i) * 78.2 + a.getZ(i) * 37.7) * 43758.5,
        f = 0.72 + 0.5 * (h - Math.floor(h));
      a.setXYZ(i, a.getX(i) * f, a.getY(i) * f * 0.8, a.getZ(i) * f);
    }
    const base = new THREE.BufferGeometry();
    base.setAttribute('position', a);
    [this.geo, this.buf] = dataAttribute(cap, ['i0', 'i1', 'i2', 'i3'], base);
    this.d = this.buf.array as Float32Array;
    this.v = new Float32Array(cap * 3);
    this.w = new Float32Array(cap * 3);
    this.moving = new Uint8Array(cap);
    this.mesh = new THREE.Mesh(this.geo, material('gravel', VS, FS, uniforms, { side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
  }
  emit(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, c: Vec3): void {
    const i = this.next,
      o = i * STRIDE,
      { d } = this;
    this.next = (i + 1) % this.cap;
    this.used = Math.max(this.used, i + 1);
    if (!this.moving[i]) this.awake++;
    this.moving[i] = 1;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = size;
    const a = Math.random() * 6.28,
      b = Math.random() * 6.28,
      s = Math.sqrt(Math.random()),
      t = Math.sqrt(1 - s * s);
    d[o + 4] = t * Math.sin(a);
    d[o + 5] = t * Math.cos(a);
    d[o + 6] = s * Math.sin(b);
    d[o + 7] = s * Math.cos(b);
    const k = 0.75 + Math.random() * 0.5;
    d[o + 8] = c[0] * k;
    d[o + 9] = c[1] * k;
    d[o + 10] = c[2] * k;
    d[o + 11] = kind;
    d[o + 12] = d[o + 13] = d[o + 14] = 0;
    d[o + 15] = Math.random();
    this.v[i * 3] = vx;
    this.v[i * 3 + 1] = vy;
    this.v[i * 3 + 2] = vz;
    for (let k2 = 0; k2 < 3; k2++) this.w[i * 3 + k2] = (Math.random() - 0.5) * 26;
  }
  /** Push loose bits away from a blast. */
  blow(p: Vec3, r: number, speed: number): void {
    for (let i = 0; i < this.used; i++) {
      const o = i * STRIDE,
        x = this.d[o]! - p[0],
        y = this.d[o + 1]! - p[1],
        z = this.d[o + 2]! - p[2],
        l = Math.hypot(x, y, z);
      if (l > r || this.d[o + 3] === 0) continue;
      const s = (speed * (1 - l / r) ** 2) / (l + 0.2);
      if (!this.moving[i]) {
        this.moving[i] = 1;
        this.awake++;
      }
      this.v[i * 3]! += x * s;
      this.v[i * 3 + 1]! += y * s + speed * 0.3 * (1 - l / r);
      this.v[i * 3 + 2]! += z * s;
    }
  }
  /** Bits resting where a floor vanished fall again. */
  wake(p: Vec3, r: number): void {
    for (let i = 0; i < this.used; i++) {
      const o = i * STRIDE;
      if (
        !this.moving[i] &&
        Math.abs(this.d[o]! - p[0]) < r &&
        Math.abs(this.d[o + 2]! - p[2]) < r &&
        Math.abs(this.d[o + 1]! - p[1]) < r + 1
      ) {
        this.moving[i] = 1;
        this.awake++;
      }
    }
  }

  update(dt: number): void {
    this.mesh.visible = this.used > 0;
    this.geo.instanceCount = this.used;
    if (!this.awake || dt <= 0) return;
    const { d, v, w, moving, air } = this;
    let lo = this.used,
      hi = 0;
    this.awake = 0;
    for (let i = 0; i < this.used; i++) {
      if (!moving[i]) continue;
      const o = i * STRIDE,
        a = i * 3;
      lo = Math.min(lo, i);
      hi = i + 1;
      this.awake++;
      let x = d[o]!,
        y = d[o + 1]!,
        z = d[o + 2]!,
        vx = v[a]! * (1 - 0.25 * dt),
        vy = v[a + 1]! - 9.81 * dt,
        vz = v[a + 2]! * (1 - 0.25 * dt);
      const s = d[o + 3]! * 0.55,
        nx = x + vx * dt,
        ny = y + vy * dt,
        nz = z + vz * dt;
      let hit = false;
      const g = this.ground(nx, nz) + s;
      let floor = ny < g,
        top = g;
      if (!floor && air.solid(nx, ny - s, nz)) {
        const sx = air.solid(nx, y, z),
          sz = air.solid(x, y, nz);
        if (sx) {
          vx *= -0.3;
          hit = true;
        }
        if (sz) {
          vz *= -0.3;
          hit = true;
        }
        if (!sx && !sz) {
          if (vy <= 0) {
            floor = true;
            top = Math.max(ny, Math.ceil((ny - s) * 2 - 1e-4) / 2 + s);
            if (top - ny > 0.45) top = y;
          } else {
            vy = 0;
            hit = true;
          }
        }
      }
      if (floor) {
        hit = true;
        y = top;
        x = nx;
        z = nz;
        const e = Math.abs(vy);
        vy = e > 0.9 ? e * 0.24 : 0;
        vx *= 0.58;
        vz *= 0.58;
        w[a]! *= 0.6;
        w[a + 1]! *= 0.6;
        w[a + 2]! *= 0.6;
        if (e < 0.9 && Math.abs(vx) + Math.abs(vz) < 0.25) {
          moving[i] = 0;
          d[o + 12] = d[o + 13] = d[o + 14] = 0;
          d[o] = x;
          d[o + 1] = y - s * 0.35;
          d[o + 2] = z;
          continue;
        }
      } else if (!hit) {
        x = nx;
        y = ny;
        z = nz;
      }
      d[o + 12] = x - d[o]!;
      d[o + 13] = y - d[o + 1]!;
      d[o + 14] = z - d[o + 2]!;
      d[o] = x;
      d[o + 1] = y;
      d[o + 2] = z;
      v[a] = vx;
      v[a + 1] = vy;
      v[a + 2] = vz;
      // Spin
      const hx = w[a]! * dt * 0.5,
        hy = w[a + 1]! * dt * 0.5,
        hz = w[a + 2]! * dt * 0.5,
        X = d[o + 4]!,
        Y = d[o + 5]!,
        Z = d[o + 6]!,
        W = d[o + 7]!,
        A = X + hx * W + hy * Z - hz * Y,
        B = Y + hy * W + hz * X - hx * Z,
        C = Z + hz * W + hx * Y - hy * X,
        D = W - hx * X - hy * Y - hz * Z,
        l = 1 / Math.hypot(A, B, C, D);
      d[o + 4] = A * l;
      d[o + 5] = B * l;
      d[o + 6] = C * l;
      d[o + 7] = D * l;
    }
    if (hi <= lo) return;
    this.buf.clearUpdateRanges();
    this.buf.addUpdateRange(lo * STRIDE, (hi - lo) * STRIDE);
    this.buf.needsUpdate = true;
  }
  clear(): void {
    this.next = this.used = this.awake = 0;
    this.moving.fill(0);
  }
}
