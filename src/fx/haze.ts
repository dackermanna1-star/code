import * as THREE from 'three';
import { material, type UniformMap } from '../render/gfx';
import { HEAD, SCREEN } from '../render/glsl';
import type { Vec3 } from '../shared/vec';
import { dataAttribute } from './instances';

const VS = /* glsl */ `
${HEAD}
in vec2 corner; in vec4 i0; /* position, radius */ in vec4 i1; /* strength, seed, height scale, 1 = lens with a core of relative size seed */
out vec2 q; flat out vec4 c; out float vZ;
void main() {
  vec3 P = i0.xyz, F = normalize(uCam - P), U = normalize(mix(vec3(uView[0][1], uView[1][1], uView[2][1]), vec3(0.0, 1.0, 0.0), i1.w > 0.5 ? 0.0 : 0.5)), R = normalize(cross(U, F)); U = cross(F, R);
  vec3 wp = P + R * corner.x * i0.w + U * corner.y * i0.w * i1.z; q = corner; c = i1; c.z = i0.w; gl_Position = uViewProj * vec4(wp, 1.0); vZ = dot(wp - uCam, uCamFwd);
}`;
const FS = /* glsl */ `
${HEAD}
${SCREEN}
uniform sampler2D tDepth; uniform sampler3D uNoise; uniform vec4 uHalf; in vec2 q; flat in vec4 c; in float vZ; out vec4 o;
void main() {
  float r = saturate(1.0 - dot(q, q)); if (r <= 0.0 || linearZ(textureLod(tDepth, toTex(gl_FragCoord.xy * uHalf.zw * 2.0), 0.0).r) < vZ) discard;
  if (c.w > 0.5) {
    // Light bends around a heavy point: the picture behind is drawn in, or pushed away where the strength is negative.
    // The rim of the core itself stays where it is.
    float b = length(q), x = b / c.y, e = clamp(c.x * 0.46, -0.6, 0.66) * c.y * smoothstep(1.15, 2.4, x) * smoothstep(1.0, 0.35, b);
    o = vec4(-q / max(b, 1e-3) * e * c.z / (max(vZ, 0.05) * uTan) * 0.5 / 0.05, 0.0, 0.0); return;
  }
  vec3 p = vec3(q * vec2(0.35, 0.22) + vec2(c.y, c.y * 1.7 - uTime * 0.33), uTime * 0.13 + c.y); vec2 n = textureLod(uNoise, p, 0.0).rg - textureLod(uNoise, p + 0.41, 0.0).gr;
  o = vec4(n * c.x * r * r * min(1.0, 5.0 / vZ), 0.0, 0.0);
}`;

/** Refraction above fires and inside fresh explosions. */
export class Haze {
  readonly mesh: THREE.Mesh;
  private readonly d: Float32Array;
  private readonly buf: THREE.InstancedInterleavedBuffer;
  private readonly geo: THREE.InstancedBufferGeometry;
  private n = 0;
  private readonly live: { p: Vec3; r: number; k: number; t: number; life: number; seed: number }[] = [];
  constructor(
    uniforms: UniformMap,
    private readonly cap = 64,
  ) {
    [this.geo, this.buf] = dataAttribute(cap, ['i0', 'i1']);
    this.d = this.buf.array as Float32Array;
    this.mesh = new THREE.Mesh(
      this.geo,
      material('haze', VS, FS, uniforms, {
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
  }
  burst(p: Vec3, r: number, k: number, life: number): void {
    this.live.push({ p: [...p], r, k, t: 0, life, seed: Math.random() * 10 });
  }
  /** Bend space around a sphere of radius `core`, noticeable up to `r`. Negative `k` pushes outwards. */
  lens(p: Vec3, r: number, core: number, k: number): void {
    this.once(p[0], p[1], p[2], r, k, core / r, 1, 1);
  }
  once(x: number, y: number, z: number, r: number, k: number, seed: number, tall = 1, lens = 0): void {
    if (this.n >= this.cap) return;
    const o = this.n++ * 8,
      d = this.d;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = r;
    d[o + 4] = k;
    d[o + 5] = seed;
    d[o + 6] = tall;
    d[o + 7] = lens;
  }
  update(dt: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const h = this.live[i]!;
      h.t += dt;
      const u = h.t / h.life;
      if (u >= 1) {
        this.live.splice(i, 1);
        continue;
      }
      this.once(h.p[0], h.p[1] + h.t * 1.4, h.p[2], h.r * (0.6 + 0.9 * u), h.k * (1 - u) ** 1.5, h.seed);
    }
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    this.buf.clearUpdateRanges();
    this.buf.addUpdateRange(0, this.n * 8);
    this.buf.needsUpdate = true;
    this.n = 0;
  }
  clear(): void {
    this.live.length = 0;
    this.n = 0;
  }
}
