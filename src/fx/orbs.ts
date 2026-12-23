import * as THREE from 'three';
import { material, type UniformMap } from '../render/gfx';
import { HEAD, SCREEN } from '../render/glsl';
import type { Vec3 } from '../shared/vec';
import { dataAttribute } from './instances';

export const Tone = { Blue: 0, Red: 1, Purple: 2, Cyan: 3, Gold: 4 } as const;

const VS = /* glsl */ `
${HEAD}
in vec2 corner; in vec4 i0; /* centre, radius */ in vec4 i1; /* tone, power, seed, shell */
out vec3 vW; flat out vec4 a0, a1;
void main() {
  vec3 P = i0.xyz, V = uCam - P; float d = length(V), r = i0.w, ext = i1.w > 0.5 ? 1.3 : 4.2; a0 = i0; a1 = i1;
  vec3 R = vec3(uView[0][0], uView[1][0], uView[2][0]), U = vec3(uView[0][1], uView[1][1], uView[2][1]);
  // From close up or inside the sphere covers the whole picture.
  if (d < r * 1.35) vW = uCam + uCamFwd * uNear * 4.0 + (R * corner.x * uTan.x + U * corner.y * uTan.y) * uNear * 4.4;
  else { vec3 F = V / d; U = normalize(U - F * dot(U, F)); R = cross(U, F); vW = P + (R * corner.x + U * corner.y) * r * ext * d / sqrt(d * d - r * r); }
  gl_Position = uViewProj * vec4(vW, 1.0);
}`;
const FS = /* glsl */ `
${HEAD}
uniform sampler3D uNoise; in vec3 vW; flat in vec4 a0, a1; out vec4 o;
const vec3 DEEP[5] = vec3[5](vec3(0.004, 0.05, 0.85), vec3(0.75, 0.004, 0.006), vec3(0.13, 0.004, 0.72), vec3(0.006, 0.16, 0.9), vec3(0.6, 0.2, 0.01));
const vec3 MID[5] = vec3[5](vec3(0.03, 0.36, 1.0), vec3(1.0, 0.06, 0.03), vec3(0.5, 0.05, 1.0), vec3(0.12, 0.66, 1.0), vec3(1.0, 0.56, 0.1));
const vec3 HOT[5] = vec3[5](vec3(0.7, 0.92, 1.0), vec3(1.0, 0.72, 0.55), vec3(0.93, 0.72, 1.0), vec3(0.88, 0.98, 1.0), vec3(1.0, 0.9, 0.62));
vec4 noise(vec3 p) { return textureLod(uNoise, p, 0.0); }
float depthOf(vec3 p) { vec4 c = uViewProj * vec4(p, 1.0); return c.z / c.w * 0.5 + 0.5; }
void main() {
  int k = int(a1.x + 0.5); vec3 deep = DEEP[k], mid = MID[k], hot = HOT[k];
  float power = a1.y, seed = a1.z, t = uTime; vec3 ro = (uCam - a0.xyz) / a0.w, rd = normalize(vW - uCam);
  float tc = -dot(ro, rd); vec3 c = ro + rd * tc; float b = length(c), h2 = 1.0 - b * b; vec3 n = c / max(b, 1e-4);

  if (a1.w > 0.5) {
    // A front racing outwards: only its thin skin shines, brightest where the eye looks along it.
    if (h2 <= 0.0) discard;
    float h = sqrt(h2), near = tc - h, far = tc + h; vec3 c0 = vec3(0.0);
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? near : far; if (s < 0.0) continue; vec3 p = ro + rd * s;
      vec4 q = noise(p * 0.4 + seed + t * 0.1), w = noise(p * 0.7 + q.xyz * 0.9 - t * 0.3); float cell = 1.0 - smoothstep(0.0, 0.3, w.a);
      c0 += mix(deep, mid, q.r) * (0.05 + 0.5 * sq(q.g) + 0.22 * cell * q.r);
    }
    float edge = pow(b, 9.0), torn = noise(n * 0.5 + seed + t * 0.15).g; c0 = c0 * (0.1 + 2.2 * edge) + (mid + hot * 0.8) * pow(b, 60.0) * 3.0 * smoothstep(0.2, 0.75, torn);
    gl_FragDepth = near > 0.0 ? depthOf(uCam + rd * near * a0.w) : 0.0; o = vec4(c0 * power * smoothstep(1.0, 0.985, b), 0.0); return;
  }
  // Tongues of plasma and the glow around it.
  vec3 col = vec3(0.0); float alpha = 0.0, e = max(b - 1.0, 0.0), breathe = 1.0 + 0.12 * sin(t * 23.0 + seed) * sin(t * 7.3);
  if (tc > 0.0 || dot(ro, ro) < 1.0) {
    float flow = k == 0 ? 1.0 : -1.0, out0 = smoothstep(3.1, 1.2, b);
    vec4 q = noise(n * 0.34 + vec3(seed, e * 0.16 + flow * t * 0.35, seed * 1.7)), w = noise(n * 0.42 + q.xyz * 0.3 + vec3(0.0, e * 0.22 + flow * t * 0.5, seed));
    float tongue = pow(saturate(1.0 - abs(w.g * 2.0 - 1.0) * 2.4), 3.0) * exp(-e * 2.6) * smoothstep(0.35, 0.7, q.r);
    col = (mid * (0.42 * exp(-e * 5.0) + 0.05 * exp(-e * 1.6)) + deep * 0.3 * exp(-e * 1.3) + (mid * 2.2 + hot * 1.6) * tongue + hot * 1.3 * exp(-e * 34.0)) * out0 * breathe;
  }
  float z = tc;
  if (h2 > 0.0) {
    float h = sqrt(h2), t0 = max(tc - h, 0.0), t1 = tc + h, dt = (t1 - t0) / 14.0, tr = 1.0; vec3 acc = vec3(0.0); t0 += dt * ign(gl_FragCoord.xy); z = max(tc - h, 0.0);
    for (int i = 0; i < 14 && t1 > 0.0; i++) {
      vec3 p = ro + rd * (t0 + float(i) * dt); float d = length(p), a = (k == 1 ? -1.0 : 1.0) * (t * 2.3 + 2.1 / (0.3 + d)), cs = cos(a), sn = sin(a);
      // Wound into spirals that turn as a whole; a winding that went on for ever would end in noise.
      p.xy = vec2(p.x * 0.94 - p.y * 0.34, p.x * 0.34 + p.y * 0.94); p.xz = vec2(p.x * cs - p.z * sn, p.x * sn + p.z * cs); p.y *= 1.5;
      vec4 q = noise(p * 0.2 + seed), w = noise(p * 0.33 + q.xyz * 0.42 + vec3(0.0, t * 0.09, 0.0));
      float fil = pow(saturate(1.0 - abs(w.g * 2.0 - 1.0) * 3.4), 3.0) * smoothstep(1.02, 0.86, d), core = exp(-d * d * 15.0) * (0.5 + w.r);
      acc += tr * dt * (deep * (0.03 + 1.1 * sq(q.r)) + mid * 13.0 * fil + hot * (22.0 * fil * fil * fil * smoothstep(0.45, 0.8, q.r) + 34.0 * core)); tr *= exp(-dt * (1.7 + 9.0 * fil + 2.0 * core));
    }
    if (k == 3) acc += (hot * 9.0 + mid * 5.0) * (1.0 - tr) * smoothstep(1.0, 0.2, b);
    float rim = pow(b, 7.0), lip = pow(b, 46.0); vec4 skin = noise(n * 0.36 + vec3(t * 0.3, seed, -t * 0.21)); float torn = smoothstep(0.32, 0.72, skin.g);
    acc += deep * rim * 1.2 + mid * 3.4 * rim * torn + (mid * 1.6 + hot * 5.0 * torn) * lip; acc *= breathe;
    float inside = smoothstep(0.0, 0.06, h2); col = mix(col, acc, inside); alpha = (1.0 - tr * 0.3) * inside;
  }
  gl_FragDepth = z > 0.0 ? depthOf(uCam + rd * z * a0.w) : 0.0; o = vec4(min(col * power, vec3(260.0)), alpha * min(1.0, power));
}`;

/** Balls of coloured plasma, and the shells they burst into. Drawn for one frame at a time. */
export class Orbs {
  readonly mesh: THREE.Mesh;
  private readonly d: Float32Array;
  private readonly buf: THREE.InstancedInterleavedBuffer;
  private readonly geo: THREE.InstancedBufferGeometry;
  private n = 0;
  constructor(
    uniforms: UniformMap,
    private readonly cap = 40,
  ) {
    [this.geo, this.buf] = dataAttribute(cap, ['i0', 'i1']);
    this.d = this.buf.array as Float32Array;
    this.mesh = new THREE.Mesh(
      this.geo,
      material('orbs', VS, FS, uniforms, {
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        // The target's alpha tells the temporal filter that this moves on its own.
        blendSrcAlpha: THREE.ConstantAlphaFactor,
        blendDstAlpha: THREE.OneFactor,
        blendAlpha: 0.35,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
  }
  add(p: Vec3, r: number, tone: number, power: number, seed: number, shell = false): void {
    if (this.n >= this.cap) return;
    this.d.set([p[0], p[1], p[2], r, tone, power, seed, shell ? 1 : 0], this.n++ * 8);
  }
  flush(): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    this.buf.clearUpdateRanges();
    this.buf.addUpdateRange(0, this.n * 8);
    this.buf.needsUpdate = true;
    this.n = 0;
  }
}

const SCAR_VS = /* glsl */ `
${HEAD}
in vec3 position; in vec4 i0; /* start, radius */ in vec4 i1; /* direction, length */ in vec4 i2; /* age, seed */
flat out vec4 a0, a1, a2;
void main() {
  a0 = i0; a1 = i1; a2 = i2; vec3 D = i1.xyz, U = abs(D.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), S = normalize(cross(D, U)); U = cross(S, D);
  float w = i0.w + 1.6; gl_Position = uViewProj * vec4(i0.xyz + D * mix(-1.0, i1.w + 1.6, position.z + 0.5) + S * position.x * 2.0 * w + U * position.y * 2.0 * w, 1.0);
}`;
const SCAR_FS = /* glsl */ `
${HEAD}
${SCREEN}
uniform sampler2D tDepth; uniform sampler3D uNoise; uniform vec4 uHalf; uniform vec4 uGrow; /* v1, (v1 - v0) / rate, rate, distance of growth */ uniform vec2 uRadii;
flat in vec4 a0, a1, a2; out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * uHalf.zw; float z = textureLod(tDepth, toTex(uv), 0.0).r; if (z >= 1.0) discard;
  vec3 p = worldAt(uv, z), q = p - a0.xyz; float s = dot(q, a1.xyz); if (s < -0.5 || s > a1.w + 1.2) discard;
  float d = length(q - a1.xyz * s), r = uRadii.x + (uRadii.y - uRadii.x) * smoothstep(0.0, uGrow.w, s), rim = d - r; if (rim > 1.5) discard;
  // When the sphere came past here.
  float t = max(s, 0.0) / uGrow.x; for (int i = 0; i < 4; i++) t = (max(s, 0.0) + uGrow.y * (1.0 - exp(-uGrow.z * t))) / uGrow.x;
  float age = a2.x - t; if (age < 0.0 || age > 5.0) discard;
  vec4 n = textureLod(uNoise, p * 0.21 + a2.y, 0.0), m = textureLod(uNoise, p * 0.17 + n.xyz * 0.22, 0.0), f = textureLod(uNoise, p * 0.52 + n.yzx * 0.3, 0.0);
  float near = smoothstep(0.85, 0.0, max(rim, 0.0)) * smoothstep(-r, -r * 0.3, rim), heat = exp(-age * 1.15) * smoothstep(5.0, 3.0, age) * smoothstep(0.25, 0.62, n.r + 0.12);
  // Cut faces burn along cracks that close as they cool.
  float wide = 0.03 + 0.13 * heat * near, vein = max(1.0 - smoothstep(0.0, wide, m.a), 0.6 * (1.0 - smoothstep(0.0, wide * 1.3, f.a))), fresh = exp(-age * 9.0);
  vec3 c = vec3(0.34, 0.03, 1.0) * (vein * 4.2 * heat + 0.35 * heat * heat) + vec3(0.92, 0.66, 1.0) * (vein * vein * 3.4 * heat * heat + 1.6 * fresh * n.g);
  o = vec4(c * near * near, 0.0);
}`;

/** Violet embers on every face the sphere cut, fading behind it. */
export class Scars {
  readonly mesh: THREE.Mesh;
  private readonly d: Float32Array;
  private readonly buf: THREE.InstancedInterleavedBuffer;
  private readonly geo: THREE.InstancedBufferGeometry;
  private readonly list: { a: Vec3; r: number; d: Vec3; len: number; t: number; seed: number; id: number }[] = [];
  constructor(uniforms: UniformMap, grow: THREE.Vector4, radii: THREE.Vector2) {
    [this.geo, this.buf] = dataAttribute(4, ['i0', 'i1', 'i2'], new THREE.BoxGeometry(1, 1, 1));
    this.d = this.buf.array as Float32Array;
    this.mesh = new THREE.Mesh(
      this.geo,
      material(
        'scars',
        SCAR_VS,
        SCAR_FS,
        { ...uniforms, uGrow: { value: grow }, uRadii: { value: radii } },
        {
          transparent: true,
          depthTest: false,
          depthWrite: false,
          side: THREE.BackSide,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
        },
      ),
    );
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
  }
  /** The path of sphere `id` now reaches `len` metres from `a`. */
  follow(id: number, a: Vec3, dir: Vec3, len: number, r: number): void {
    let s = this.list.find((x) => x.id === id);
    if (!s) {
      s = { id, a: [...a], d: [...dir], len, r, t: 0, seed: Math.random() * 7 };
      this.list.push(s);
      if (this.list.length > 4) this.list.shift();
    }
    s.len = Math.max(s.len, Math.min(len, 90));
    s.r = Math.max(s.r, r);
  }
  update(dt: number): void {
    for (const s of this.list) s.t += dt;
    while (this.list[0] && this.list[0].t > 9) this.list.shift();
    this.list.forEach((s, i) => this.d.set([...s.a, s.r, ...s.d, s.len, s.t, s.seed, 0, 0], i * 12));
    this.geo.instanceCount = this.list.length;
    this.mesh.visible = this.list.length > 0;
    this.buf.clearUpdateRanges();
    this.buf.addUpdateRange(0, this.list.length * 12);
    this.buf.needsUpdate = true;
  }
  clear(): void {
    this.list.length = 0;
  }
}
