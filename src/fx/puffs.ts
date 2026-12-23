import * as THREE from 'three';
import { dataAttribute } from './instances';
import { material, U, type UniformMap } from '../render/gfx';
import { HEAD, SCREEN } from '../render/glsl';
import { GI, LIGHTS, SUN } from '../render/lighting.glsl';
import { BOOKS, BOOK_WINDOW, type Book } from '../shared/books';
import type { Vec3 } from '../shared/vec';
import type { Air } from './air';

const WINDOWS = BOOKS.map((b) => {
  const w = BOOK_WINDOW[b];
  return w ? `vec2(${w[0].toFixed(3)}, ${w[1].toFixed(1)})` : 'vec2(0.0)';
}).join(', ');
const FLAME = BOOKS.indexOf('flame');

const VS = /* glsl */ `
${HEAD}
${GI}
${SUN}
${LIGHTS}
uniform sampler3D uProbeTA, uProbeTB;
in vec2 corner;
in vec4 i0; // position, size
in vec4 i1; // rotation, frame, book (negative = mirrored), opacity
in vec4 i2; // albedo, heat
in vec4 i3; // stretch direction x length, erosion
flat out vec3 cR, cL, cT, cB, cF, cK;
out vec4 vUv; flat out vec4 vA; flat out vec4 vB;
const vec2 WIN[4] = vec2[4](${WINDOWS});
float win(int b, float f) { vec2 w = WIN[b]; return w.x == 0.0 ? 1.0 : w.x + (0.97 - w.x) * (1.0 - exp(-f / w.y)); }
vec2 cell(int b, float f, vec2 q) { vec2 n = b == ${FLAME} ? vec2(8.0, 4.0) : vec2(8.0); return (vec2(mod(f, 8.0), floor(f / 8.0)) + clamp(q, 0.004, 0.996)) / n; }
void main() {
  bool mirror = i1.z < 0.0; int b = int(abs(i1.z) - 0.5); float f0 = floor(i1.y), last = b == ${FLAME} ? 31.0 : 63.0, f1 = b == ${FLAME} ? mod(f0 + 1.0, 32.0) : min(f0 + 1.0, last), w0 = win(b, f0), w1 = win(b, f1), W = mix(w0, w1, i1.y - f0);
  vec3 P = i0.xyz, F = normalize(uCam - P), camU = vec3(uView[0][1], uView[1][1], uView[2][1]), R, V; vec2 dim = vec2(i0.w * W * 0.5);
  if (b == ${FLAME}) {
    // Flames stand upright and lean with the wind; the origin is at their base.
    V = normalize(vec3(0.0, 1.0, 0.0) + i3.xyz); R = normalize(cross(V, F)); F = cross(R, V); P += V * i0.w; dim = vec2(i0.w * 0.5, i0.w);
  } else {
    R = normalize(cross(camU, F)); V = cross(F, R); float c = cos(i1.x), s = sin(i1.x); vec3 a = R * c + V * s; V = V * c - R * s; R = a;
    vec3 d = i3.xyz - F * dot(i3.xyz, F); float l = length(d); if (l > 0.03) { vec3 u = d / l; R = normalize(cross(u, F)); V = u; dim.y *= 1.0 + l; }
  }
  vec3 wp = P + R * corner.x * dim.x + V * corner.y * dim.y; gl_Position = uViewProj * vec4(wp, 1.0);
  vec2 q = corner * vec2(mirror ? -0.5 : 0.5, -0.5); vUv = vec4(cell(b, f0, 0.5 + q * W / w0), cell(b, f1, 0.5 + q * W / w1));
  vA = vec4(i1.y - f0, i1.w, i2.a, float(b * 2)); vB = vec4(dot(P - uCam, uCamFwd), i0.w * W, i3.w, 0.0);

  // Light from six sides at the centre of the puff.
  Probe g = probeAt(uProbeTA, uProbeTB, P); vec3 amb = uAmbientFloor;
  cR = shIrradiance(g.L0, g.V, R) + amb; cL = shIrradiance(g.L0, g.V, -R) + amb; cT = shIrradiance(g.L0, g.V, V) + amb; cB = shIrradiance(g.L0, g.V, -V) + amb; cF = shIrradiance(g.L0, g.V, F) + amb; cK = shIrradiance(g.L0, g.V, -F) + amb;
  #define ADD(E, D) { vec3 w = vec3(dot(D, R), dot(D, V), dot(D, F)), w2 = w * w; if (w.x > 0.0) cR += E * w2.x; else cL += E * w2.x; if (w.y > 0.0) cT += E * w2.y; else cB += E * w2.y; if (w.z > 0.0) cF += E * w2.z; else cK += E * w2.z; }
  vec3 S = sunFast(P + uSunDir * i0.w * 0.2) * 0.55; ADD(S, uSunDir)
  int n = min(int(uTile.w), 14);
  for (int k = 0; k < n; k++) { Light l = getLight(k); vec3 v = l.pos - P; float d2 = dot(v, v); if (d2 > l.radius * l.radius) continue; float d = sqrt(d2); vec3 D = v / max(d, 1e-3), E = l.color * falloff(d2, l.radius, max(l.size, i0.w * 0.3)) * lightShadow(-v, d, l.radius, l.layer) * 0.4; ADD(E, D) }
  if (mirror) { vec3 t = cR; cR = cL; cL = t; }
}`;

const FS = /* glsl */ `
${HEAD}
${SCREEN}
uniform sampler2DArray uBooks; uniform sampler2D tDepth; uniform vec4 uHalf;
flat in vec3 cR, cL, cT, cB, cF, cK; in vec4 vUv; flat in vec4 vA; flat in vec4 vB; out vec4 o;
/** Colour of burning gas; h: 0 cool .. 1 white hot */
vec3 fire(float h) { return vec3(1.0, 0.1 + 0.62 * h, 0.008 + 0.36 * h * h) * (h * h * 34.0 + h * 1.6) * smoothstep(0.0, 0.08, h); }
void main() {
  float zs = linearZ(textureLod(tDepth, toTex(gl_FragCoord.xy * uHalf.zw), 0.0).r), z = vB.x, soft = 0.06 + vB.y * 0.3;
  float fade = saturate((zs - z) / soft + 0.35) * saturate((z - 0.2) / (0.3 + vB.y * 0.25)); if (fade < 0.004) discard;
  vec4 a = mix(texture(uBooks, vec3(vUv.xy, vA.w)), texture(uBooks, vec3(vUv.zw, vA.w)), vA.x); float al = a.a;
  // Thin parts disappear first when a puff dissolves.
  al = saturate((al - vB.z) / max(1.0 - vB.z, 0.05)); if (al < 0.004) discard;
  vec4 b = mix(texture(uBooks, vec3(vUv.xy, vA.w + 1.0)), texture(uBooks, vec3(vUv.zw, vA.w + 1.0)), vA.x);
  vec3 l = cR * a.r + cL * a.g + cT * a.b + cB * b.r + cF * b.g + cK * b.b; l /= 1.0 + luma(l) * 0.14; float A = al * vA.y * fade, h = b.a * b.a * vA.z;
  o = vec4(l * TINT * A + (h > 0.0 ? fire(min(h, 1.25)) * fade * min(vA.y * 1.2, 1.0) : vec3(0.0)), A);
}`
  .replace('flat in vec4 vB;', 'flat in vec4 vB; flat in vec3 vTint;')
  .replace('TINT', 'vTint');

/** What to emit. Lengths in metres, times in seconds. */
export interface PuffSpec {
  book: Book;
  p: Vec3;
  v?: Vec3;
  size: number;
  tint: Vec3;
  life: number;
  /** Extra size at the end of life relative to the start. */
  grow?: number;
  alpha?: number;
  heat?: number;
  drag?: number;
  lift?: number;
  wind?: number;
  /** First and last flipbook frame, and the exponent of playback over life. */
  from?: number;
  to?: number;
  ease?: number;
  stretch?: number;
  fadeIn?: number;
  fadeOut?: number;
  delay?: number;
}
class P {
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  age = 0;
  life = 1;
  size = 1;
  grow = 0;
  rot = 0;
  spin = 0;
  book = 0;
  mirror = 1;
  from = 0;
  to = 63;
  ease = 1;
  alpha = 1;
  heat = 0;
  r = 1;
  g = 1;
  b = 1;
  drag = 1;
  lift = 0;
  wind = 0;
  stretch = 0;
  fadeIn = 0;
  fadeOut = 0.4;
}
const STRIDE = 16;

/** Camera-facing smoke, dust and flame sprites lit from six directions. Drawn sorted at half resolution. */
export class Puffs {
  readonly mesh: THREE.Mesh;
  private readonly live: P[] = [];
  private readonly pool: P[] = [];
  private readonly buf: THREE.InstancedInterleavedBuffer;
  private readonly data: Float32Array;
  private readonly geo: THREE.InstancedBufferGeometry;
  private readonly keys: Uint32Array;
  private readonly flames: number[] = [];
  count = 0;

  constructor(
    readonly cap: number,
    uniforms: UniformMap,
    books: THREE.Texture,
    private readonly air: Air,
  ) {
    [this.geo, this.buf] = dataAttribute(cap, ['i0', 'i1', 'i2', 'i3']);
    this.data = this.buf.array as Float32Array;
    this.keys = new Uint32Array(cap);
    const vs = VS.replace('flat out vec4 vB;', 'flat out vec4 vB; flat out vec3 vTint;').replace(
      'void main() {',
      'void main() {\n  vTint = i2.rgb;',
    );
    this.mesh = new THREE.Mesh(
      this.geo,
      material(
        'puffs',
        vs,
        FS,
        { ...uniforms, uBooks: { value: books } },
        {
          transparent: true,
          depthTest: false,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
        },
      ),
    );
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
  }
  emit(s: PuffSpec): void {
    if (this.live.length >= this.cap - 40) return;
    const q = this.pool.pop() ?? new P(),
      v = s.v ?? [0, 0, 0];
    [q.x, q.y, q.z] = s.p;
    [q.vx, q.vy, q.vz] = v;
    [q.r, q.g, q.b] = s.tint;
    q.age = -(s.delay ?? 0);
    q.life = s.life;
    q.size = s.size;
    q.grow = s.grow ?? 0.3;
    q.rot = Math.random() * 6.283;
    q.spin = (Math.random() - 0.5) * 0.35;
    q.book = BOOKS.indexOf(s.book);
    q.mirror = Math.random() < 0.5 ? -1 : 1;
    q.from = s.from ?? 0;
    q.to = s.to ?? 63;
    q.ease = s.ease ?? 0.8;
    q.alpha = s.alpha ?? 1;
    q.heat = s.heat ?? 0;
    q.drag = s.drag ?? 1.5;
    q.lift = s.lift ?? 0;
    q.wind = s.wind ?? 1;
    q.stretch = s.stretch ?? 0;
    q.fadeIn = s.fadeIn ?? 0;
    q.fadeOut = s.fadeOut ?? 0.45;
    this.live.push(q);
  }
  /** A pressure wave drives smoke and dust that already hang in the air away from `p` and thins them out. */
  blow(p: Vec3, radius: number, speed: number): void {
    for (const q of this.live) {
      const dx = q.x - p[0],
        dy = q.y - p[1],
        dz = q.z - p[2],
        l = Math.hypot(dx, dy, dz) + 0.1,
        near = 1 - l / radius;
      if (near <= 0) continue;
      const k = (speed * near) / l;
      q.vx += dx * k;
      q.vy += dy * k;
      q.vz += dz * k;
      q.alpha *= 1 - 0.7 * near;
      q.grow += near;
    }
  }
  /** One flame for this frame; `id` keeps its phase stable. */
  flame(id: number, x: number, y: number, z: number, size: number, alpha: number, heat: number, lean: number): void {
    this.flames.push(id, x, y, z, size, alpha, heat, lean);
  }

  update(dt: number, time: number, budget: number): void {
    const { live, air } = this,
      wind = U.uWind.value;
    for (let i = live.length - 1; i >= 0; i--) {
      const q = live[i]!;
      q.age += dt;
      if (q.age >= q.life) {
        this.pool.push(q);
        live[i] = live[live.length - 1]!;
        live.pop();
        continue;
      }
      if (q.age < 0) continue;
      const k = Math.exp(-q.drag * dt),
        out = air.outdoors(q.x, q.y, q.z) * q.wind;
      q.vx = out * wind.x + (q.vx - out * wind.x) * k;
      q.vz = out * wind.z + (q.vz - out * wind.z) * k;
      q.vy = q.vy * k + q.lift * dt;
      q.rot += q.spin * dt;
      const nx = q.x + q.vx * dt,
        ny = q.y + q.vy * dt,
        nz = q.z + q.vz * dt;
      if (air.solid(nx, ny, nz) && !air.solid(q.x, q.y, q.z)) {
        if (air.solid(nx, q.y, q.z)) q.vx *= -0.2;
        if (air.solid(q.x, ny, q.z)) q.vy *= -0.1;
        if (air.solid(q.x, q.y, nz)) q.vz *= -0.2;
      } else {
        q.x = nx;
        q.y = ny;
        q.z = nz;
      }
    }
    this.write(time, Math.min(budget, this.cap));
  }

  private write(time: number, budget: number): void {
    const { live, flames, keys, data } = this,
      cam = U.uCam.value,
      f = U.uCamFwd.value,
      nl = live.length,
      nf = flames.length / 8;
    let n = 0;
    const key = (x: number, y: number, z: number, size: number, i: number): void => {
      const d = (x - cam.x) * f.x + (y - cam.y) * f.y + (z - cam.z) * f.z;
      if (d > -size && n < keys.length) keys[n++] = ((65535 - Math.min(65535, Math.max(0, d * 180))) << 16) | i;
    };
    for (let i = 0; i < nl; i++) {
      const q = live[i]!;
      if (q.age >= 0) key(q.x, q.y, q.z, q.size, i);
    }
    for (let i = 0; i < nf; i++)
      key(flames[i * 8 + 1]!, flames[i * 8 + 2]!, flames[i * 8 + 3]!, flames[i * 8 + 4]!, nl + i);
    keys.subarray(0, n).sort();
    const skip = Math.max(0, n - budget);
    let m = 0;
    for (let k = skip; k < n; k++) {
      const i = keys[k]! & 0xffff,
        o = m * STRIDE;
      if (i >= nl) {
        const a = (i - nl) * 8,
          id = flames[a]!,
          lean = flames[a + 7]!;
        data[o] = flames[a + 1]!;
        data[o + 1] = flames[a + 2]!;
        data[o + 2] = flames[a + 3]!;
        data[o + 3] = flames[a + 4]!;
        data[o + 4] = 0;
        data[o + 5] = (time * (22 + (id % 7)) + id * 5.37) % 31.999;
        data[o + 6] = (FLAME + 1) * (id & 1 ? -1 : 1);
        data[o + 7] = flames[a + 5]!;
        data[o + 8] = 0.05;
        data[o + 9] = 0.045;
        data[o + 10] = 0.04;
        data[o + 11] = flames[a + 6]!;
        data[o + 12] = U.uWind.value.x * lean;
        data[o + 13] = 0;
        data[o + 14] = U.uWind.value.z * lean;
        data[o + 15] = 0;
        m++;
        continue;
      }
      const q = live[i]!,
        t = q.age / q.life,
        late = q.fadeOut > 0 ? Math.max(0, (t - 1 + q.fadeOut) / q.fadeOut) : 0,
        al = q.alpha * (q.fadeIn > 0 ? Math.min(1, t / q.fadeIn) : 1) * (1 - late * late),
        sp = Math.hypot(q.vx, q.vy, q.vz),
        st = q.stretch > 0 && sp > 0.5 ? Math.min(1.6, sp * q.stretch) / sp : 0;
      data[o] = q.x;
      data[o + 1] = q.y;
      data[o + 2] = q.z;
      data[o + 3] = q.size * (1 + q.grow * (1 - (1 - t) * (1 - t)));
      data[o + 4] = q.rot;
      data[o + 5] = Math.min(63, q.from + (q.to - q.from) * Math.pow(t, q.ease));
      data[o + 6] = (q.book + 1) * q.mirror;
      data[o + 7] = al;
      data[o + 8] = q.r;
      data[o + 9] = q.g;
      data[o + 10] = q.b;
      data[o + 11] = q.heat;
      data[o + 12] = q.vx * st;
      data[o + 13] = q.vy * st;
      data[o + 14] = q.vz * st;
      data[o + 15] = late * 0.45;
      m++;
    }
    flames.length = 0;
    this.count = m;
    this.geo.instanceCount = m;
    this.mesh.visible = m > 0;
    this.buf.clearUpdateRanges();
    this.buf.addUpdateRange(0, m * STRIDE);
    this.buf.needsUpdate = true;
  }
  clear(): void {
    this.pool.push(...this.live);
    this.live.length = 0;
    this.flames.length = 0;
  }
}
