import * as THREE from 'three';
import type { ClothLayout } from '../sim/protocol';
import { Mat, MATERIALS } from '../shared/materials';
import type { ClothDef } from '../world/types';
import { clothTexture } from './designs';
import { dataTexture, material, type UniformMap } from './gfx';
import { HEAD } from './glsl';
import { GBUF_OUT, SURFACE } from './surface.glsl';

const W = 256;

const VS = /* glsl */ `
${HEAD}
uniform sampler2D uClothA, uClothB;
in vec4 aNode; // column, row, first node, columns
in vec4 aInfo; // rows, design, uv scale, width
in vec2 aUv;
out vec3 vW, vN, vT; out vec2 vUv; out vec2 vFire; flat out vec3 vDesign; out vec4 vCur, vOld;
#ifdef SHADOW
uniform mat4 uShadowVP;
#endif
vec4 node(sampler2D t, float i, float j) { int k = int(aNode.z + j * aNode.w + i + 0.5); return texelFetch(t, ivec2(k % ${W}, k / ${W}), 0); }
void main() {
  vec4 a = node(uClothA, aNode.x, aNode.y), b = node(uClothB, aNode.x, aNode.y); vec3 p = mix(a.xyz, b.xyz, uAlpha);
  float i0 = max(aNode.x - 1.0, 0.0), i1 = min(aNode.x + 1.0, aNode.w - 1.0), j0 = max(aNode.y - 1.0, 0.0), j1 = min(aNode.y + 1.0, aInfo.x - 1.0);
  vT = node(uClothB, i1, aNode.y).xyz - node(uClothB, i0, aNode.y).xyz; vN = cross(vT, node(uClothB, aNode.x, j1).xyz - node(uClothB, aNode.x, j0).xyz);
  vW = p; vUv = aUv; vFire = vec2(b.w, b.w > 0.02 && b.w < 1.0 ? 1.0 : 0.0); vDesign = aInfo.yzw; vCur = uPrevViewProj * vec4(p, 1.0); vOld = uPrevViewProj * vec4(p - (b.xyz - a.xyz), 1.0);
  #ifdef SHADOW
  gl_Position = uShadowVP * vec4(p, 1.0);
  #else
  gl_Position = uViewProj * vec4(p, 1.0);
  #endif
}`;
const FS = /* glsl */ `
${HEAD}
${SURFACE}
uniform sampler2DArray uClothTex;
in vec3 vW, vN, vT; in vec2 vUv; in vec2 vFire; flat in vec3 vDesign; in vec4 vCur, vOld;
#ifndef SHADOW
${GBUF_OUT}
#endif
void main() {
  bool plain = vDesign.x > 7.5; vec4 d = texture(uClothTex, vec3(vUv, plain ? 0.0 : vDesign.x)); if (d.a < 0.5 && !plain) discard;
  float pleat = 0.0, x = vUv.x * vDesign.z;
  if (plain) {
    // Curtains: soft folds, finer towards the rail; sheers let most of the light through.
    x += (textureLod(uNoise, vec3(x * 0.8, vUv.y * 0.35, vDesign.x * 0.3), 0.0).r - 0.5) * 0.09; pleat = x * 6.2832 / 0.115;
    d = vec4(vDesign.x < 8.5 ? vec3(0.9, 0.89, 0.87) : vDesign.x < 9.5 ? vec3(0.1, 0.2, 0.36) : vDesign.x < 10.5 ? vec3(0.6, 0.52, 0.42) : vec3(0.2, 0.03, 0.05), 1.0);
    #ifdef SHADOW
    if (vDesign.x < 8.5 && (int(gl_FragCoord.x) + int(gl_FragCoord.y) * 2) % 5 > 1) discard;
    #else
    if (vDesign.x < 8.5 && ign(gl_FragCoord.xy + 31.0) > 0.42 + 0.34 * sq(sin(pleat * 0.5)) + 0.4 * step(vUv.y, 0.02)) discard;
    #endif
  }
  // Frayed, irregular edges around holes.
  float n = textureLod(uNoise, vec3(vUv * vDesign.y * 0.55, vDesign.x * 0.13), 0.0).g, n2 = textureLod(uNoise, vec3(vUv * vDesign.y * 2.3, 0.4), 0.0).b, burn = vFire.x + (n - 0.5) * 0.9 * step(0.001, vFire.x) + (n2 - 0.5) * 0.35 * step(0.001, vFire.x);
  if (burn > 0.98) discard;
  #ifndef SHADOW
  vec2 uv = vUv * vDesign.y; Tex t = fetchLayer(FABRIC, uv * 1.6, dFdx(uv) * 1.6, dFdy(uv) * 1.6);
  vec3 N = normalize(vN), T = normalize(vT - N * dot(N, vT)), B = cross(N, T); if (!gl_FrontFacing) { N = -N; }
  vec3 nn = normalize(T * t.n.x * 0.7 + B * t.n.y * 0.7 + N * max(t.n.z, 0.3));
  float age = textureLod(uNoise, vec3(uv * 0.09, vDesign.x), 0.0).r, fold = 1.0; vec3 c = d.rgb * (0.62 + 0.5 * t.h) * (0.72 + 0.5 * age); c = mix(c, vec3(luma(c)) * vec3(1.05, 1.0, 0.9), 0.16);
  if (plain) { c = d.rgb * (0.8 + 0.3 * t.h); nn = normalize(nn + T * cos(pleat) * (gl_FrontFacing ? 0.75 : -0.75)); fold = 0.6 + 0.4 * (0.5 + 0.5 * sin(pleat) * (gl_FrontFacing ? 1.0 : -1.0)); }
  float rough = 0.88, metal = 0.0, heat = 0.0, ch = smoothstep(0.05, 0.6, burn) * step(0.001, vFire.x); c = mix(c, vec3(0.016), ch); applyFire(c, rough, metal, heat, sootAt(vW, vec3(0.0)), 0.0, 0.0, vW, t.h);
  heat = max(heat, vFire.y * smoothstep(0.62, 0.95, burn) * (0.6 + 0.4 * n2));
  writeG(c, 0.0, nn, rough, mix(0.75, 1.0, t.ao) * fold, heat, CLASS_THIN, vCur.w > 0.02 && vOld.w > 0.02 ? (vOld.xy / vOld.w - vCur.xy / vCur.w) * 0.5 : vec2(0.0));
  #endif
}`;

/** All fabric in one draw call; node positions live in two textures (previous and current step). */
export class ClothRenderer {
  readonly main: THREE.Mesh;
  readonly shadow: THREE.Mesh;
  private readonly a: Float32Array;
  private readonly b: Float32Array;
  private readonly ta: THREE.DataTexture;
  private readonly tb: THREE.DataTexture;
  private readonly first: number[] = [];
  private moved: number[] = [];
  private fresh = true;

  constructor(
    defs: readonly ClothDef[],
    private readonly layout: ClothLayout,
    uniforms: UniformMap,
    shadowVP: { value: THREE.Matrix4 },
  ) {
    let nodes = 0;
    for (const l of layout) {
      this.first.push(nodes);
      nodes += l.nx * l.ny;
    }
    const h = Math.max(1, Math.ceil(nodes / W));
    this.a = new Float32Array(W * h * 4);
    this.b = new Float32Array(W * h * 4);
    this.ta = dataTexture(this.a, W, h, 'rgba32f');
    this.tb = dataTexture(this.b, W, h, 'rgba32f');
    const node: number[] = [],
      info: number[] = [],
      uv: number[] = [],
      idx: number[] = [];
    layout.forEach(({ nx, ny }, k) => {
      const base = this.first[k]!,
        d = defs[k]!;
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          node.push(i, j, base, nx);
          info.push(ny, d.design, Math.max(d.w, d.h), d.w);
          const u = i / (nx - 1);
          uv.push(d.kind === 'flag' ? u : 1 - u, 1 - j / (ny - 1));
        }
      for (let j = 0; j < ny - 1; j++)
        for (let i = 0; i < nx - 1; i++) {
          const q = base + j * nx + i;
          idx.push(q, q + 1, q + nx, q + 1, q + nx + 1, q + nx);
        }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('aNode', new THREE.BufferAttribute(new Float32Array(node), 4));
    g.setAttribute('aInfo', new THREE.BufferAttribute(new Float32Array(info), 4));
    g.setAttribute('aUv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(idx);
    const u: UniformMap = {
        ...uniforms,
        uClothA: { value: this.ta },
        uClothB: { value: this.tb },
        uClothTex: { value: clothTexture() },
        uShadowVP: shadowVP,
      },
      FABRIC = `${MATERIALS[Mat.Cloth]!.side}.0`;
    this.main = new THREE.Mesh(g, material('cloth', VS, FS, u, { side: THREE.DoubleSide, defines: { FABRIC } }));
    this.shadow = new THREE.Mesh(
      g,
      material('cloth-shadow', VS, FS, u, {
        side: THREE.DoubleSide,
        colorWrite: false,
        defines: { FABRIC, SHADOW: 1 },
      }),
    );
    for (const m of [this.main, this.shadow]) {
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
    }
  }
  /** Take over positions from a simulation step: index, then x y z burn per node. */
  step(d: Float32Array | null): void {
    if (!d && !this.moved.length) return;
    const { a, b, first, layout } = this;
    for (const k of this.moved) {
      const o = first[k]! * 4,
        n = layout[k]!.nx * layout[k]!.ny * 4;
      a.set(b.subarray(o, o + n), o);
    }
    this.moved = [];
    if (d)
      for (let o = 0; o < d.length;) {
        const k = d[o++]!,
          n = layout[k]!.nx * layout[k]!.ny * 4,
          t = first[k]! * 4;
        a.set(b.subarray(t, t + n), t);
        b.set(d.subarray(o, o + n), t);
        o += n;
        this.moved.push(k);
      }
    this.ta.needsUpdate = this.tb.needsUpdate = this.fresh = true;
  }
  /** True when fabric moved since the last call. */
  stirred(): boolean {
    const f = this.fresh;
    this.fresh = false;
    return f;
  }
  /** Show the current positions without blending from older ones. */
  snap(): void {
    this.a.set(this.b);
    this.ta.needsUpdate = true;
  }
}
