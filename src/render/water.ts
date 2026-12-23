import * as THREE from 'three';
import type { Vec3 } from '../shared/vec';
import type { PoolDef } from '../world/types';
import { material, U, type UniformMap } from './gfx';
import { BRDF, HEAD, SCREEN, SKY } from './glsl';
import { GI, LIGHTS, SUN } from './lighting.glsl';

const VS = /* glsl */ `
${HEAD}
in vec3 position; in vec4 aKind; /* 0 surface, 1 falling sheet, 2 before the eye; pool; along; across */
uniform vec4 uLevels, uFall; uniform float uDive;
out vec3 vW; flat out float vKind; out vec2 vUv; flat out float vLevel;
void main() {
  vec3 p = position; int k = int(aKind.y + 0.5); vLevel = uLevels[k]; vKind = aKind.x; vUv = aKind.zw;
  if (aKind.x < 0.5) p.y = vLevel; else if (aKind.x < 1.5) { p.y = mix(uFall.y, uFall.x, aKind.w); if (uFall.z < 0.01) p = vec3(0.0); }
  vW = p; gl_Position = aKind.x > 1.5 ? vec4(uDive > 0.5 ? position.xy : vec2(2.0), 0.0, 1.0) : uViewProj * vec4(p, 1.0);
  if (aKind.x < 0.5 && uLevels[k] < -900.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

const COMMON = /* glsl */ `
uniform sampler2D tDepth; uniform vec4 uFall, uRing[4]; uniform float uDive;
in vec3 vW; flat in float vKind; in vec2 vUv; flat in float vLevel;
/** Slope of the surface: slow swell, ripples from the waterfall and from what fell in. */
vec2 slope(vec2 p) {
  float t = uTime; vec2 a = textureLod(uNoise, vec3(p * 0.17 + t * vec2(0.02, 0.013), t * 0.03), 0.0).rg - 0.5, b = textureLod(uNoise, vec3(p * 0.53 - t * vec2(0.03, 0.045), t * 0.06 + 0.4), 0.0).rg - 0.5;
  vec2 s = a * 0.10 + b * 0.075;
  for (int i = 0; i < 4; i++) { vec4 r = uRing[i]; if (r.w <= 0.0) continue; vec2 q = p - r.xy; float d = length(q) + 1e-3; float front = r.z; s += q / d * sin((d - front) * 14.0) * exp(-sq((d - front) * 1.6)) * r.w * 0.30 / (1.0 + d * 0.35); }
  if (uFall.z > 0.01) { vec2 q = p - vec2(clamp(p.x, 11.3, 13.5), 0.75); float d = length(q); s += (q / max(d, 0.05) * sin(d * 13.0 - t * 9.0) * 0.12 + (textureLod(uNoise, vec3(p * 1.7, t * 0.9), 0.0).rg - 0.5) * 0.7) * exp(-d * 1.5) * uFall.z; }
  return s;
}
float seen() { ivec2 px = ivec2(gl_FragCoord.xy); return texelFetch(tDepth, px, 0).r; }
`;

/** What the water swallows, multiplied onto the picture behind it. */
const TAKE_FS = /* glsl */ `
${HEAD}
${SCREEN}
uniform sampler3D uNoise;
${COMMON}
out vec4 o;
const vec3 ABSORB = vec3(0.42, 0.062, 0.045);
void main() {
  float d = seen(); vec2 uv = gl_FragCoord.xy * uRes.zw; vec3 far = worldAt(uv, d); float L = length(far - uCam);
  if (vKind > 1.5) { vec3 r = (far - uCam) / L; float t = r.y > 0.001 ? min(L, (vLevel - uCam.y) / r.y) : L; o = vec4(exp(-ABSORB * 2.2 * min(t, 30.0)), 1.0); return; }
  if (d < gl_FragCoord.z) discard;
  if (vKind > 0.5) { o = vec4(vec3(0.82, 0.88, 0.9), 1.0); return; }
  // Path through the water; rays bend, so it is shorter than the straight line.
  vec3 v = normalize(vW - uCam); float path = max(0.0, L - length(vW - uCam)) * (uCam.y > vLevel ? max(0.35, -v.y) / 0.62 : 0.0);
  o = vec4(exp(-ABSORB * 1.35 * min(path, 6.0)) * (1.0 - 0.04), 1.0);
}`;

/** What the water adds: mirror images, glints and the light it scatters. */
const GIVE_FS = /* glsl */ `
${HEAD}
${SCREEN}
${SKY}
${BRDF}
${GI}
${SUN}
${LIGHTS}
uniform sampler3D uNoise; uniform sampler2D tHistory;
${COMMON}
out vec4 o;
int lsb(uint m) { uint b = m & (~m + 1u); return int(log2(float(b)) + 0.5); }
/** Short march through the depth buffer for the room above the water. */
vec4 mirror(vec3 P, vec3 R) {
  vec4 A = uViewProj * vec4(P + R * 0.03, 1.0), B = uViewProj * vec4(P + R * 16.0, 1.0); if (B.w < uNear) B = mix(A, B, (A.w - uNear * 1.5) / (A.w - B.w));
  vec2 s0 = A.xy / A.w * 0.5 + 0.5, s1 = B.xy / B.w * 0.5 + 0.5; float k0 = 1.0 / A.w, k1 = 1.0 / B.w, prev = 0.0, j = ign(gl_FragCoord.xy); vec2 dl = s1 - s0;
  float clip = 1.0; clip = min(clip, abs(dl.x) > 1e-5 ? ((dl.x > 0.0 ? 1.0 : 0.0) - s0.x) / dl.x : 1.0); clip = min(clip, abs(dl.y) > 1e-5 ? ((dl.y > 0.0 ? 1.0 : 0.0) - s0.y) / dl.y : 1.0);
  for (int i = 0; i < 18; i++) {
    float t = clip * pow((float(i) + j + 0.1) / 18.0, 1.5), z = 1.0 / mix(k0, k1, t), s = linearZ(textureLod(tDepth, toTex(s0 + dl * t), 0.0).r), gap = z - s;
    if (gap > 0.0 && gap < 0.15 + z * 0.07 + abs(z - 1.0 / mix(k0, k1, prev)) * 1.3) {
      vec2 huv = s0 + dl * t; float hd = textureLod(tDepth, toTex(huv), 0.0).r; if (hd >= 1.0) return vec4(0.0);
      vec4 q = uPrevViewProj * vec4(worldAt(huv, hd), 1.0); vec2 h = q.xy / q.w * 0.5 + 0.5, e = smoothstep(vec2(0.0), vec2(0.1), h) * smoothstep(vec2(0.0), vec2(0.1), 1.0 - h);
      if (any(lessThan(h, vec2(0.0))) || any(greaterThan(h, vec2(1.0)))) return vec4(0.0);
      return vec4(min(textureLod(tHistory, h, 0.0).rgb, vec3(40.0)), e.x * e.y);
    }
    prev = t;
  }
  return vec4(0.0);
}
void main() {
  float d = seen(); vec3 tint = vec3(0.035, 0.24, 0.27);
  if (vKind > 1.5) { Probe p = probeAt(uProbeA, uProbeB, uCam); float L = min(linearZ(d), 12.0); o = vec4(tint * (shIrradiance(p.L0, p.V, vec3(0.0, 1.0, 0.0)) + uAmbientFloor) * (1.0 - exp(-L * 0.22)), 1.0); return; }
  if (d < gl_FragCoord.z) discard;
  vec3 v = normalize(uCam - vW), c = vec3(0.0); Probe p = probeAt(uProbeA, uProbeB, vW + vec3(0.0, 0.5, 0.0));
  vec3 E = shIrradiance(p.L0, p.V, vec3(0.0, 1.0, 0.0)) + uAmbientFloor;
  if (vKind > 0.5) {
    // Falling sheet: streaks that stretch and tear on their way down.
    float x = vUv.x * 2.3, y = vUv.y; vec3 n = textureLod(uNoise, vec3(x * 1.9, y * 0.35 + uTime * 0.9, 0.2), 0.0).rgb, n2 = textureLod(uNoise, vec3(x * 6.0, y * 0.7 + uTime * 1.5, 0.7), 0.0).rgb;
    float s = smoothstep(0.42, 0.8, n.r * 0.6 + n2.g * 0.5 + (1.0 - y) * 0.16); c = (E * 0.75 + skyColor(vec3(0.7, 0.2, 0.7), 6.0) * p.sky * 0.4) * (0.08 + 0.8 * s) * uFall.z; o = vec4(c, 1.0); return;
  }
  bool below = uCam.y < vLevel; vec2 s = slope(vW.xz); vec3 n = normalize(vec3(-s.x, 1.0, -s.y)); if (below) n = -n;
  float nv = max(dot(n, v), 0.02), F = 0.02 + 0.98 * pow(1.0 - nv, 5.0); if (below) F = nv < 0.66 ? 1.0 : mix(0.3, 0.02, (nv - 0.66) / 0.34);
  vec3 r = reflect(-v, n); if (!below) r.y = abs(r.y);
  vec3 env = shIrradiance(p.L0, p.V * 0.9, r) + uAmbientFloor; float open = smoothstep(0.03, 0.5, p.sky * (0.4 + 0.6 * saturate(r.y * 1.5 + 0.4)));
  env = mix(env, skyColor(normalize(vec3(r.x, max(r.y, 0.02), r.z)), 1.0), open); vec4 m = mirror(vW, r); env = mix(env, m.rgb, m.a); c += env * F;
  float nl = dot(n, uSunDir); if (nl > 0.0 && !below) { vec3 h = normalize(v + uSunDir); c += sunFast(vW + vec3(0.0, 0.05, 0.0)) * min(D_GGX(saturate(dot(n, h)), 0.006) * V_Smith(nv, nl, 0.006) * F_Schlick(vec3(0.02), saturate(dot(v, h))).x * nl, 60.0); }
  uvec2 mask = texelFetch(uTileTex, ivec2(gl_FragCoord.xy * uTile.z), 0).rg;
  for (int w = 0; w < 2; w++) { uint q = w == 0 ? mask.x : mask.y; for (int g = 0; q != 0u && g < 24; g++) { int i = lsb(q); q &= q - 1u; Light l = getLight(i + w * 32); vec3 e = l.pos - vW; float d2 = dot(e, e), nl2 = dot(n, e); if (d2 > l.radius * l.radius || nl2 <= 0.0) continue; float dist = sqrt(d2); vec3 L = e / dist, h = normalize(v + L); float a = 0.004 + sq(saturate(l.size / dist)) * 0.2; c += l.color * falloff(d2, l.radius, l.size) * min(D_GGX(saturate(dot(n, h)), a) * V_Smith(nv, nl2 / dist, a) * F_Schlick(vec3(0.02), saturate(dot(v, h))).x * nl2 / dist, 30.0); } }
  // Scattered light, and foam where the sheet falls in.
  if (!below) { float path = max(0.0, linearZ(d) - linearZ(gl_FragCoord.z)); c += tint * E * 0.55 * (1.0 - exp(-path * 0.5)); }
  if (uFall.z > 0.01 && !below) { float q = length(vW.xz - vec2(clamp(vW.x, 11.3, 13.5), 0.75)); c += E * 0.8 * uFall.z * smoothstep(0.45, 0.75, textureLod(uNoise, vec3(vW.xz * 2.4, uTime * 1.1), 0.0).r + exp(-q * 3.0) * 0.5 - 0.12) * exp(-q * 1.7); }
  for (int i = 0; i < 4; i++) { vec4 k = uRing[i]; if (k.w > 0.0) { float q = length(vW.xz - k.xy); c += E * 0.7 * saturate(k.w) * smoothstep(0.5, 0.8, textureLod(uNoise, vec3(vW.xz * 1.9, uTime * 0.6), 0.0).r + 0.3 * exp(-sq(q - k.z) * 3.0)) * exp(-q / (0.4 + k.z)); } }
  o = vec4(min(c, vec3(200.0)), 1.0);
}`;

/** Draws the pools: absorbs, mirrors, glitters, falls from one into the other. */
export class WaterRenderer {
  readonly group: THREE.Object3D[] = [];
  private readonly levels = new THREE.Vector4(-1e3, -1e3, -1e3, -1e3);
  private readonly shown: number[];
  /** Upper and lower edge of the falling sheet and its strength. */
  private readonly fall = new THREE.Vector4(0, 0, 0, 0);
  private readonly dive = { value: 0 };
  private readonly rings = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0));
  private next = 0;

  constructor(
    private readonly defs: readonly PoolDef[],
    uniforms: UniformMap,
    private readonly shared: UniformMap,
  ) {
    this.shown = defs.map((d) => d.level);
    if (!defs.length) return;
    const p: number[] = [],
      k: number[] = [],
      ix: number[] = [];
    const quad = (v: number[][], kind: number, pool: number): void => {
      const o = p.length / 3;
      v.forEach((q, i) => {
        p.push(...q);
        k.push(kind, pool, i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0);
      });
      ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    quad(
      [
        [-1, -1, 0],
        [1, -1, 0],
        [1, 1, 0],
        [-1, 1, 0],
      ],
      2,
      0,
    );
    defs.forEach((d, i) =>
      quad(
        [
          [d.x0, 0, d.z0],
          [d.x1, 0, d.z0],
          [d.x1, 0, d.z1],
          [d.x0, 0, d.z1],
        ],
        0,
        i,
      ),
    );
    const f = defs.find((d) => d.fall)?.fall;
    if (f)
      quad(
        [
          [f.x0, 0, f.z],
          [f.x1, 0, f.z],
          [f.x1, 0, f.z],
          [f.x0, 0, f.z],
        ],
        1,
        0,
      );
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
    g.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(k), 4));
    g.setIndex(ix);
    const own: UniformMap = {
        ...uniforms,
        ...shared,
        uLevels: { value: this.levels },
        uFall: { value: this.fall },
        uDive: this.dive,
        uRing: { value: this.rings },
      },
      o: Partial<THREE.ShaderMaterialParameters> = {
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        blending: THREE.CustomBlending,
      };
    for (const m of [
      material('waterTake', VS, TAKE_FS, own, { ...o, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor }),
      material('waterGive', VS, GIVE_FS, own, { ...o, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }),
    ]) {
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = this.group.length;
      this.group.push(mesh);
    }
    const [d] = defs;
    (shared.uPool!.value as THREE.Vector4).set((d!.x1 - d!.x0) / 2, 0, (d!.z1 - d!.z0) / 2, d!.level);
    (shared.uPoolAt!.value as THREE.Vector2).set((d!.x0 + d!.x1) / 2, (d!.z0 + d!.z1) / 2);
  }
  /** Levels from the simulation. */
  set(l: readonly number[]): void {
    l.forEach((v, i) => (this.shown[i] = v));
  }
  reset(): void {
    this.set(this.defs.map((d) => d.level));
    this.rings.forEach((r) => (r.w = 0));
  }
  splash(x: number, z: number, power: number): void {
    const r = this.rings[this.next]!;
    this.next = (this.next + 1) % 4;
    r.set(x, z, 0.1, Math.min(1.6, power * 0.16));
  }
  /** Middle of the waterfall and its strength, 0 to 1. */
  sheet(): { at: Vec3; flow: number } | null {
    const f = this.defs.find((d) => d.fall)?.fall;
    return f ? { at: [(f.x0 + f.x1) / 2, (this.fall.x + this.fall.y) / 2, f.z], flow: this.fall.z } : null;
  }
  update(dt: number): void {
    if (!this.defs.length) return;
    const c = U.uCam.value,
      s = [this.levels.x, this.levels.y, this.levels.z, this.levels.w];
    let dive = 0,
      any = false;
    this.defs.forEach((d, i) => {
      const dry = this.shown[i]! < d.floor + 0.015;
      s[i] = dry ? -1e3 : this.shown[i]!;
      any ||= !dry;
      if (!dry && c.x > d.x0 && c.x < d.x1 && c.z > d.z0 && c.z < d.z1 && c.y < this.shown[i]! && c.y > d.floor)
        dive = 1;
    });
    this.levels.fromArray(s);
    this.dive.value = dive;
    for (const m of this.group) m.visible = any;
    const up = this.defs.findIndex((d) => d.fall),
      f = this.defs[up]?.fall;
    if (f) {
      const flow = Math.min(1, Math.max(0, (this.shown[up]! - (f.lip - 0.03)) / 0.03));
      this.fall.set(f.lip + 0.02, Math.max(this.shown[0]!, this.defs[0]!.floor), flow, 0);
    }
    (this.shared.uPool!.value as THREE.Vector4).w = s[0]!;
    for (const r of this.rings)
      if (r.w > 0) {
        r.z += dt * 1.7;
        r.w *= Math.exp(-dt * 0.8);
        if (r.w < 0.01) r.w = 0;
      }
  }
}
