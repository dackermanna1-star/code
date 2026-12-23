import * as THREE from 'three';
import { clamp01, smoothstep } from '../shared/vec';
import { craterProfile, COURT, fbm2, noise2, pathMask, terrainHeight } from '../world/terrain';
import { layer } from '../shared/layers';
import { HEAD } from './glsl';
import { dataTexture, material, type UniformMap } from './gfx';
import { GBUF_OUT, SURFACE } from './surface.glsl';

const N = 160,
  HALF = 48;

const VS = /* glsl */ `
${HEAD}
in vec3 aPos; in vec3 aNrm; in vec4 aMask;
#ifdef SHADOW
uniform mat4 uShadowVP;
void main() { gl_Position = uShadowVP * vec4(aPos, 1.0); gl_Position.z = max(gl_Position.z, -gl_Position.w); }
#else
out vec3 vW, vN; out vec4 vM;
void main() { vW = aPos; vN = aNrm; vM = aMask; gl_Position = uViewProj * vec4(aPos, 1.0); }
#endif`;

const FS = /* glsl */ `
${HEAD}
${SURFACE}
${GBUF_OUT}
in vec3 vW, vN; in vec4 vM; // path, grass, crater, wetness
#define L_GRASS ${layer('grass')}.0
#define L_MUD ${layer('mud')}.0
#define L_COBBLE ${layer('cobble')}.0
#define L_MOSS ${layer('moss')}.0
#define L_BURNT ${layer('burnt')}.0
Tex tile(float code, vec2 p, vec2 dx, vec2 dy, float rot) {
  float s = 1.0 / layerScale(code), c = cos(rot), k = sin(rot); mat2 m = mat2(c, k, -k, c);
  Tex t = fetchLayer(code, m * p * s, m * dx * s, m * dy * s); t.n.xy = t.n.xy * m; return t;
}
void main() {
  vec2 p = vW.xz, dx = dFdx(p), dy = dFdy(p); float dist = length(vW - uCam);
  vec3 n0 = textureLod(uNoise, vW * 0.037, 0.0).rgb, n1 = textureLod(uNoise, vW * 0.31, 0.0).rgb;
  Tex mud = tile(L_MUD, p, dx, dy, 0.0); Tex gr = tile(L_GRASS, p, dx, dy, 0.6);
  // A second, larger tiling breaks up repetition in the distance.
  float far = smoothstep(8.0, 45.0, dist);
  if (far > 0.0) { Tex g2 = tile(L_GRASS, p * 0.21, dx * 0.21, dy * 0.21, 1.7); gr.c = mix(gr.c, g2.c, far * 0.6); gr.n = mix(gr.n, g2.n, far * 0.6); }
  gr.c = mix(gr.c, vec3(luma(gr.c)), 0.35) * mix(vec3(0.5, 0.74, 0.3), vec3(0.86, 0.95, 0.46), n1.r) * (0.75 + n0.g * 0.6);
  mud.c = mix(mud.c, vec3(luma(mud.c)), 0.4) * vec3(0.88, 0.9, 0.93) * (0.65 + 0.6 * n0.r);
  float w = smoothstep(0.35, 0.65, vM.y + (gr.h - mud.h) * 0.35 + (n1.g - 0.5) * 0.75);
  vec3 c = mix(mud.c, gr.c, w), n = mix(mud.n, gr.n, w); float r = mix(mud.rough, gr.rough, w), ao = mix(mud.ao, gr.ao, w), h = mix(mud.h, gr.h, w);
  if (vM.x > 0.01) {
    Tex co = tile(L_COBBLE, p, dx, dy, 0.2);
    float k = smoothstep(0.4, 0.62, vM.x + (co.h - h) * 0.55 + (n1.b - 0.5) * 0.5);
    c = mix(c, co.c * vec3(0.92, 0.95, 1.0) * (0.7 + 0.5 * n0.b), k); n = mix(n, co.n, k); r = mix(r, co.rough, k); ao = mix(ao, co.ao, k); h = mix(h, co.h, k);
    c = mix(c, mud.c * 0.8, k * smoothstep(0.42, 0.2, co.h) * 0.85);
  }
  float crater = saturate(vM.z);
  if (crater > 0.01) { Tex b = tile(L_BURNT, p, dx, dy, 1.1); float k = smoothstep(0.05, 0.6, crater + (b.h - 0.5) * 0.4); c = mix(c, b.c * 0.45, k); n = mix(n, b.n, k); r = mix(r, 0.95, k); }
  // Puddles in worn hollows.
  float wet = smoothstep(0.62, 0.72, vM.w + (n1.r - 0.5) * 0.5 - h * 0.25) * (1.0 - crater);
  c *= 1.0 - wet * 0.55; r = mix(r, 0.12, wet); n = normalize(mix(n, vec3(0.0, 0.0, 1.0), wet * 0.92));
  vec3 N = normalize(vN), T = normalize(vec3(1.0, 0.0, 0.0) - N * N.x), B = cross(N, T);
  // Texture v follows +z here.
  vec3 wn = normalize(T * n.x - B * n.y + N * n.z);
  float metal = 0.0, heat = 0.0, soot = sootAt(vW, N);
  applyFire(c, r, metal, heat, soot, 0.0, 0.0, vW, h);
  writeG(c, 0.0, wn, r, ao, heat, CLASS_SOLID, vec2(0.0));
}`;

/** Ground mesh: a fine deformable grid under the castle and coarse rings out to the hills. */
export class Terrain {
  readonly main: THREE.Mesh;
  readonly shadow: THREE.Mesh;
  private readonly shadowGeo = new THREE.BufferGeometry();
  private readonly pos: Float32Array;
  private readonly nrm: Float32Array;
  private readonly mask: Float32Array;
  private readonly geo = new THREE.BufferGeometry();
  /** Height and (path, grass, crater, open sky) of the fine grid for grass. */
  readonly heightMap: THREE.DataTexture;
  readonly maskMap: THREE.DataTexture;
  private readonly hm = new Float32Array((N + 1) * (N + 1));
  private readonly mm = new Uint8Array((N + 1) * (N + 1) * 4);
  /** Depth dug by explosions, metres. */
  readonly dig = new Float32Array((N + 1) * (N + 1));

  constructor(
    uniforms: UniformMap,
    shadowVP: { value: THREE.Matrix4 },
    private readonly open: (x: number, y: number, z: number) => number = () => 1,
  ) {
    const xs: number[] = [],
      cell = (2 * HALF) / N;
    for (let i = 0; i <= N; i++) xs.push(-HALF + i * cell);
    const rings: number[] = [];
    for (let r = HALF; r < 420;) {
      r *= 1.13;
      rings.push(r);
    }
    const verts: [number, number][] = [],
      idx: number[] = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) verts.push([xs[i]!, xs[j]!]);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const a = j * (N + 1) + i;
        idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2);
      }
    // Skirt of square rings; the first one reuses every 4th border vertex.
    const side = N / 4,
      loop = side * 4;
    const border = (k: number): number => {
      const s = Math.floor(k / side),
        t = (k % side) * 4;
      return s === 0 ? t : s === 1 ? t * (N + 1) + N : s === 2 ? N * (N + 1) + N - t : (N - t) * (N + 1);
    };
    let prev = Array.from({ length: loop }, (_, k) => border(k));
    for (const r of rings) {
      const cur: number[] = [];
      for (let k = 0; k < loop; k++) {
        const [x, z] = verts[border(k)]!,
          q = r / HALF,
          a = Math.hypot(x, z),
          m = Math.min(1, (r - HALF) / 200),
          f = q * (1 + (HALF / a - 1) * m);
        cur.push(verts.length);
        verts.push([x * f, z * f]);
      }
      for (let k = 0; k < loop; k++) {
        const l = (k + 1) % loop;
        idx.push(prev[k]!, prev[l]!, cur[k]!, prev[l]!, cur[l]!, cur[k]!);
      }
      prev = cur;
    }
    const n = verts.length;
    this.pos = new Float32Array(n * 3);
    this.nrm = new Float32Array(n * 3);
    this.mask = new Float32Array(n * 4);
    verts.forEach(([x, z], i) => {
      this.pos[i * 3] = x;
      this.pos[i * 3 + 2] = z;
      this.vertex(i, x, z, 0);
    });
    this.heightMap = dataTexture(this.hm, N + 1, N + 1, 'r32f', 'linear');
    this.maskMap = dataTexture(this.mm, N + 1, N + 1, 'rgba8', 'linear');
    this.maps();
    this.geo.setAttribute('aPos', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('aNrm', new THREE.BufferAttribute(this.nrm, 3));
    this.geo.setAttribute('aMask', new THREE.BufferAttribute(this.mask, 4));
    this.geo.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    this.shadowGeo.setAttribute('aPos', this.geo.attributes.aPos!);
    this.shadowGeo.setIndex(this.geo.index);
    this.main = new THREE.Mesh(this.geo, material('terrain', VS, FS, uniforms));
    this.shadow = new THREE.Mesh(
      this.shadowGeo,
      material(
        'terrain-shadow',
        VS,
        'precision mediump float; void main() {}',
        { uShadowVP: shadowVP },
        { defines: { SHADOW: 1 }, colorWrite: false, side: THREE.DoubleSide },
      ),
    );
    for (const m of [this.main, this.shadow]) {
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
    }
  }

  /** Limit the shadow caster to rows of the fine grid between two z coordinates. */
  strip(z0: number, z1: number): void {
    const cell = (2 * HALF) / N,
      a = Math.max(0, Math.min(N, Math.floor((z0 + HALF) / cell))),
      b = Math.max(a, Math.min(N, Math.ceil((z1 + HALF) / cell)));
    this.shadowGeo.setDrawRange(a * N * 6, (b - a) * N * 6);
  }

  private vertex(i: number, x: number, z: number, crater: number): void {
    const e = 0.35,
      y = terrainHeight(x, z) - this.digAt(x, z);
    this.pos[i * 3 + 1] = y;
    const hx = terrainHeight(x + e, z) - this.digAt(x + e, z) - terrainHeight(x - e, z) + this.digAt(x - e, z),
      hz = terrainHeight(x, z + e) - this.digAt(x, z + e) - terrainHeight(x, z - e) + this.digAt(x, z - e);
    const l = Math.hypot(hx, 2 * e, hz);
    this.nrm[i * 3] = -hx / l;
    this.nrm[i * 3 + 1] = (2 * e) / l;
    this.nrm[i * 3 + 2] = -hz / l;
    const out = Math.max(Math.abs(x) - COURT.x, COURT.z0 - z, z - COURT.z1),
      inside = out < 0,
      p = inside
        ? pathMask(x, z)
        : z > 20
          ? 1 - smoothstep(1.8, 4.2, Math.abs(x) + (fbm2(x * 0.4, z * 0.4) - 0.5) * 2)
          : 0;
    // Grass survives along the walls and in corners, the middle is trodden to mud.
    const edge = inside ? smoothstep(9, 1.5, Math.min(COURT.x - Math.abs(x), z - COURT.z0, COURT.z1 - z)) : 1;
    const grass = inside
      ? clamp01(0.12 + edge * 0.72 + (noise2(x * 0.17 + 3, z * 0.17) - 0.5) * 0.9)
      : clamp01(0.86 + (noise2(x * 0.06, z * 0.06) - 0.5) * 0.7);
    this.mask[i * 4] = p;
    this.mask[i * 4 + 1] = grass * (1 - p);
    this.mask[i * 4 + 2] = Math.max(crater, this.mask[i * 4 + 2]!);
    this.mask[i * 4 + 3] = inside ? clamp01(noise2(x * 0.23 + 9, z * 0.23 + 4) * 1.15 - 0.12) * (1 - edge * 0.6) : 0;
  }
  private maps(): void {
    for (let i = 0; i < this.hm.length; i++) {
      const x = this.pos[i * 3]!,
        y = this.pos[i * 3 + 1]!,
        z = this.pos[i * 3 + 2]!;
      this.hm[i] = y;
      for (let c = 0; c < 3; c++) this.mm[i * 4 + c] = clamp01(this.mask[i * 4 + c]!) * 255;
      this.mm[i * 4 + 3] = this.open(x, y + 0.6, z) * 255;
    }
    this.heightMap.needsUpdate = this.maskMap.needsUpdate = true;
  }
  private digAt(x: number, z: number): number {
    const c = (2 * HALF) / N,
      u = (x + HALF) / c,
      v = (z + HALF) / c,
      i = Math.floor(u),
      j = Math.floor(v);
    if (i < 0 || j < 0 || i >= N || j >= N) return 0;
    const f = u - i,
      g = v - j,
      a = j * (N + 1) + i,
      d = this.dig;
    return (d[a]! * (1 - f) + d[a + 1]! * f) * (1 - g) + (d[a + N + 1]! * (1 - f) + d[a + N + 2]! * f) * g;
  }
  height(x: number, z: number): number {
    return terrainHeight(x, z) - this.digAt(x, z);
  }

  /** Fill every crater. */
  reset(): void {
    this.dig.fill(0);
    for (let i = 0; i < (N + 1) * (N + 1); i++) {
      this.mask[i * 4 + 2] = 0;
      this.vertex(i, this.pos[i * 3]!, this.pos[i * 3 + 2]!, 0);
    }
    for (const a of Object.values(this.geo.attributes)) (a as THREE.BufferAttribute).needsUpdate = true;
    this.maps();
  }

  /** Dig a crater with a raised rim. */
  crater(x: number, z: number, r: number, depth: number): void {
    const c = (2 * HALF) / N,
      R = r * 1.9,
      i0 = Math.max(0, Math.floor((x - R + HALF) / c)),
      i1 = Math.min(N, Math.ceil((x + R + HALF) / c)),
      j0 = Math.max(0, Math.floor((z - R + HALF) / c)),
      j1 = Math.min(N, Math.ceil((z + R + HALF) / c));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d = Math.hypot(-HALF + i * c - x, -HALF + j * c - z) / r;
        if (d < 1.9) this.dig[j * (N + 1) + i]! += craterProfile(d, depth);
      }
    for (let j = Math.max(0, j0 - 1); j <= Math.min(N, j1 + 1); j++)
      for (let i = Math.max(0, i0 - 1); i <= Math.min(N, i1 + 1); i++) {
        const px = -HALF + i * c,
          pz = -HALF + j * c;
        this.vertex(j * (N + 1) + i, px, pz, clamp01(1.5 - Math.hypot(px - x, pz - z) / r));
      }
    for (const a of Object.values(this.geo.attributes)) (a as THREE.BufferAttribute).needsUpdate = true;
    this.maps();
  }
}
