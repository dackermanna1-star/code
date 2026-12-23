import * as THREE from 'three';
import { BRDF, HEAD, SCREEN, SKY, SQUEEZE } from './glsl';
import { FullscreenPass, setView, target, U, type Gfx, type UniformMap } from './gfx';
import { BLACKBODY, GI, LIGHTS, SUN } from './lighting.glsl';
import {
  AO_BLUR_FS,
  BLOOM_DOWN_FS,
  BLOOM_UP_FS,
  COMPOSITE_FS,
  EXPOSURE_FS,
  FINAL_FS,
  GTAO_FS,
  MOTION_BLUR_FS,
  SSR_FS,
  TAA_FS,
  VOLUME_FS,
} from './post.glsl';
import type { ElementRenderer } from './elements';
import type { LightGrid } from './lights';
import type { Sight } from './sight';
import type { SunShadows } from './sun';

const LIGHTING_FS = /* glsl */ `
${HEAD}
${SCREEN}
${SKY}
${BRDF}
${GI}
${SUN}
${LIGHTS}
${BLACKBODY}
// 16 textures are all that Apple GPUs allow in one shader, and this one uses every slot.
uniform sampler2D tAlbedo, tNormal, tParams, tDepth, tAO, tSSR;
uniform vec4 uHalf; uniform vec2 uHalfScale; uniform float uSunDisc, uLampGlow;
/** Thickness of the air per metre at sea level, how fast it thins with height, and the height of the sea. */
uniform vec3 uHaze;
/** Swimming pool: half size x and z around uPoolAt; w = water level, below -900 = none. */
uniform vec4 uPool; uniform vec2 uPoolAt;
out vec4 o;
float caustic(vec2 p) {
  float t = uTime * 0.55, a = 0.0; mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 3; i++) { p = m * p * 1.31 + vec2(t * 0.31, -t * 0.23); vec2 q = p + 0.55 * sin(p.yx * 1.7 + t * vec2(1.1, 0.9)); a += abs(sin(q.x) + sin(q.y * 1.13)); }
  return pow(saturate(1.0 - a * 0.27), 3.0);
}
int lsb(uint m) { uint b = m & (~m + 1u); return int(log2(float(b)) + 0.5); }

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); vec2 uv = gl_FragCoord.xy * uRes.zw;
  float d = texelFetch(tDepth, px, 0).r;
  if (d >= 1.0) {
    vec3 r = normalize(viewRay(uv)), c = skyColor(r, 0.0);
    c += uSunColor * uSunDisc * smoothstep(0.99994, 0.99998, dot(r, uSunDir)) * 400.0;
    o = vec4(min(c, vec3(600.0)), 1.0); return;
  }
  vec4 g0 = texelFetch(tAlbedo, px, 0), g2 = texelFetch(tParams, px, 0); vec3 n = octDec(texelFetch(tNormal, px, 0).xy);
  vec3 wp = worldAt(uv, d), v = normalize(uCam - wp), albedo = g0.rgb * g0.rgb; float metal = g0.a, rough = g2.r, heat = g2.b, z = linearZ(d); int cls = int(g2.a * 16.0 + 0.5);
  float noise = ign(gl_FragCoord.xy), nv = max(dot(n, v), 0.02);
  float ao = g2.g; vec4 ssr = vec4(0.0);
  #ifdef AO
  {
    ivec2 q = ivec2(floor(uv * uHalf.xy - 0.5)), mx = ivec2(uHalf.xy) - 1; float s = 0.0, w = 0.0;
    for (int i = 0; i < 4; i++) { vec2 a = texelFetch(tAO, clamp(q + ivec2(i & 1, i >> 1), ivec2(0), mx), 0).rg; float k = 1.0 / (abs(a.y - z) / z + 0.004); s += a.x * k; w += k; }
    ao = min(ao, mix(ao, 1.0, 0.35) * s / w);
  }
  #endif
  vec3 f0 = mix(vec3(0.04), albedo, metal), diff = albedo * (1.0 - metal), c = vec3(0.0);

  if (cls == 2) {
    // Stained glass: whatever light arrives on the far side, filtered by the pane.
    vec3 r = -v; Probe far = probeAt(uProbeA, uProbeB, wp + r * 1.9);
    vec3 back = shIrradiance(far.L0, far.V, r) * 1.2 + skyColor(vec3(r.x, abs(r.y) * 0.6 + 0.12, r.z), 5.0) * far.sky * far.sky;
    back += uSunColor * pow(saturate(dot(r, uSunDir)), 6.0) * 1.6 * far.sky;
    c += albedo * back * 1.6; diff *= 0.05; f0 = vec3(0.045);
  }

  if (cls == 6) {
    // The town below: open sky, its own coarse shadows, no lamps.
    vec3 a = vec3(0.9, 0.62, 0.0), E = (skyColor(normalize(vec3(n.x, 0.35 + max(n.y, 0.0), n.z) + a), 7.0) + skyColor(normalize(vec3(n.x, 0.35 + max(n.y, 0.0), n.z) - a.xzz + a.zyz), 7.0) + skyColor(normalize(vec3(n.x, 0.35 + max(n.y, 0.0), n.z) + a.zyx), 7.0) + skyColor(normalize(vec3(n.x, 0.35 + max(n.y, 0.0), n.z) - a.zzx + a.zyz), 7.0)) * 0.25;
    E = mix(E, uHorizon * 1.2, 0.5 - 0.5 * n.y) * (1.15 + 0.1 * n.y); vec3 r = reflect(-v, n), kA = envBrdf(f0, rough, nv); r.y = max(r.y, 0.015);
    c = shade(diff, f0, rough, n, v, uSunDir, 0.4) * uSunColor * heat + diff * E * g2.g * (1.0 - kA) + skyColor(normalize(r), rough * 7.0) * kA * g2.g; heat = 0.0;
  } else {
  // Sun
  float nl = dot(n, uSunDir);
  if (nl > 0.0) c += sunLight(wp, n, noise, SUN_TAPS) * shade(diff, f0, rough, n, v, uSunDir, 1.0);
  else if (cls == 1) c += sunLight(wp, -n, noise, 6) * -nl * diff * 0.5 / PI * vec3(1.15, 1.0, 0.8);

  // Indirect light
  Probe p = probeAt(uProbeA, uProbeB, wp + n * 0.72 + v * 0.18);
  vec3 r = reflect(-v, n), E = shIrradiance(p.L0, p.V, n) + uAmbientFloor, kA = envBrdf(f0, rough, nv);
  if (cls == 1) E = mix(E, shIrradiance(p.L0, p.V, -n) + uAmbientFloor, 0.35);
  // Occlusion with interreflection keeps bright stone from turning grey in the corners.
  vec3 aoC = max(vec3(ao), ((ao * (2.0404 * albedo - 0.3324) + (-4.7951 * albedo + 0.6417)) * ao + (2.7552 * albedo + 0.6903)) * ao);
  c += diff * E * aoC * (1.0 - kA);
  float specOcc = saturate(pow(nv + ao, exp2(-16.0 * rough - 1.0)) - 1.0 + ao);
  vec3 envR = shIrradiance(p.L0, p.V * (1.0 - rough * 0.35), r) + uAmbientFloor;
  float open = smoothstep(0.02, 0.5, p.sky * (0.4 + 0.6 * saturate(r.y * 1.5 + 0.4)));
  envR = mix(envR, skyColor(normalize(vec3(r.x, max(r.y, 0.02), r.z)), rough * 8.0), open * (1.0 - rough * 0.4)) * specOcc;
  #ifdef SSR
  ssr = textureLod(tSSR, min(uv, 1.0 - uHalf.zw) * uHalfScale, 0.0); envR = mix(envR, ssr.rgb, ssr.a);
  #endif
  c += envR * kA;

  // Lamps
  // Held things are drawn shrunk towards the eye; for lamps they are where they seem to be.
  vec3 at = cls == 3 ? uCam + (wp - uCam) / ${SQUEEZE} : wp;
  uvec2 mask = texelFetch(uTileTex, ivec2(gl_FragCoord.xy * uTile.z), 0).rg;
  for (int w = 0; w < 2; w++) {
    uint m = w == 0 ? mask.x : mask.y;
    for (int guard = 0; m != 0u && guard < 32; guard++) {
      int i = lsb(m); m &= m - 1u; Light l = getLight(i + w * 32);
      vec3 q = l.pos - at; float d2 = dot(q, q);
      if (d2 > l.radius * l.radius) continue;
      float dist = sqrt(d2); vec3 L = q / dist; float nl2 = dot(n, L), back = cls == 1 && nl2 < 0.0 ? 1.0 : 0.0; if (back > 0.5) nl2 = -nl2;
      if (nl2 <= 0.0 && l.fill <= 0.0) continue;
      // Test shadows half a voxel off the surface so walls do not shadow themselves.
      vec3 sq = at + n * (back > 0.5 ? -0.45 : 0.45) - l.pos; float s = lightShadow(sq, length(sq), l.radius, l.layer);
      if (s <= 0.0) continue;
      float f = falloff(d2, l.radius, l.size) * s, ra = max(rough, saturate(l.size / dist) * 0.5);
      // Held things sit next to the muzzle; their light is capped so a flash does not bleach them.
      vec3 lc = l.color; if (cls == 3) { float x = luma(lc) * f; if (x > 0.5) lc *= (0.5 + 0.16 * log2(x * 2.0)) / x; }
      c += lc * (f * mix(1.0, ao, 0.35)) * shade(diff, f0, ra, back > 0.5 ? -n : n, v, L, 1.0) * (back > 0.5 ? 0.45 : 1.0);
      c += l.color * diff * (l.fill * ao * s * sq(1.0 - d2 / (l.radius * l.radius)) / (d2 + 9.0));
    }
  }
  if (cls == 5) c += albedo * heat * heat * uLampGlow; else c += glow(heat);
  if (wp.y < uPool.w && all(lessThan(abs(wp.xz - uPoolAt), uPool.xz))) c += diff * E * caustic(wp.xz * 3.1 + wp.y * vec2(0.7, 0.4)) * 3.2;
  }
  if (uHaze.x > 0.0 && z > 60.0) {
    // Air between the tower and the town below.
    vec3 ray = wp - uCam; float L = length(ray), dy = ray.y, h0 = exp(-(uCam.y - uHaze.z) * uHaze.y), h1 = exp(-(wp.y - uHaze.z) * uHaze.y);
    float t = exp(-uHaze.x * L * (abs(dy) > 0.5 ? (h0 - h1) / (dy * uHaze.y) : h0));
    vec3 dir = ray / L; c = mix(skyColor(normalize(vec3(dir.x, 0.035, dir.z)), 4.0) * 0.92 + uSunColor * 0.012 * pow(saturate(dot(dir, uSunDir)), 8.0), c, t);
  }
  o = vec4(min(c, vec3(500.0)), 1.0);
}`
  .replace(/vec3 sq = at/, 'vec3 so = at')
  .replace('lightShadow(sq, length(sq)', 'lightShadow(so, length(so)');

export interface PipelineOptions {
  /** Largest internal resolution that will be used. */
  maxW: number;
  maxH: number;
  ao: 0 | 1 | 2;
  ssr: boolean;
  volumeSteps: number;
  volumeDiv: number;
  motionBlur: boolean;
  sunTaps: number;
}
const HALTON = Array.from({ length: 32 }, (_, i) => {
  const h = (b: number): number => {
    let f = 1,
      r = 0,
      k = i + 1;
    while (k > 0) {
      f /= b;
      r += f * (k % b);
      k = Math.floor(k / b);
    }
    return r - 0.5;
  };
  return [h(2), h(3)] as const;
});
const NOCAM = new THREE.Camera();

/** Deferred HDR renderer: owns all screen-sized targets and runs the frame. */
export class Pipeline {
  readonly gbuf: THREE.WebGLRenderTarget;
  readonly depth: THREE.DepthTexture;
  readonly shared: UniformMap;
  readonly gExtra = new THREE.Scene();
  /** Soft particles (half resolution, premultiplied), refraction (half resolution), and sparks (full resolution). */
  readonly fx = new THREE.Scene();
  readonly distort = new THREE.Scene();
  readonly sparks = new THREE.Scene();
  /** Volumes of light at full resolution that find out for themselves what stands in front of them. */
  readonly beams = new THREE.Scene();
  /** Water surfaces: they read the depth buffer, so they test it themselves. */
  readonly water = new THREE.Scene();
  readonly look = new THREE.Vector4(1, 0.05, 0.75, 0.012);
  /** Contrast, colourfulness, gain. */
  readonly grade = new THREE.Vector3(1.18, 1.24, 1);
  readonly lens = new THREE.Vector4(0.42, 0, 0, 0.0012);
  readonly flash = new THREE.Vector3();
  /** Light that is left in the world while something swallows it. */
  readonly dusk = new THREE.Vector3(1, 1, 1);
  /** Exposure metering: key, min, max, reset flag. */
  readonly meter = new THREE.Vector4(0.16, 0.3, 6, 1);
  /** Telescope and reflex sight overlays, see weapons/reticle. */
  readonly sight = {
    tReticle: { value: null as THREE.Texture | null },
    uScope: { value: new THREE.Vector4(0, 0.46, 0, 0) },
    uSightO: { value: new THREE.Vector3() },
    uSightX: { value: new THREE.Vector3() },
    uSightY: { value: new THREE.Vector3() },
    uSightA: { value: new THREE.Vector4() },
  };
  readonly shock = [0, 1, 2, 3].map(() => new THREE.Vector4());
  readonly shockK = [0, 0, 0, 0];
  shutter = 0.5;
  width = 1;
  height = 1;
  private cut = true;
  readonly frustum = new THREE.Frustum();

  private readonly lit: THREE.WebGLRenderTarget;
  private readonly litZ: THREE.WebGLRenderTarget;
  private readonly color: THREE.WebGLRenderTarget;
  private readonly aoRaw: THREE.WebGLRenderTarget | null;
  private readonly ao: THREE.WebGLRenderTarget | null;
  private readonly ssr: THREE.WebGLRenderTarget | null;
  private readonly vol: THREE.WebGLRenderTarget;
  private readonly half: THREE.WebGLRenderTarget;
  private readonly bend: THREE.WebGLRenderTarget;
  private hist: THREE.WebGLRenderTarget[] = [];
  private blur: THREE.WebGLRenderTarget | null = null;
  private mips: THREE.WebGLRenderTarget[] = [];
  private readonly expo = [
    target(1, 1, ['r32f'], { filter: 'nearest' }),
    target(1, 1, ['r32f'], { filter: 'nearest' }),
  ];
  private readonly p: Record<string, FullscreenPass> = {};
  private readonly uHalf = { value: new THREE.Vector4() };
  private readonly uHalfScale = { value: new THREE.Vector2() };
  private readonly uVol = { value: new THREE.Vector4() };
  private flip = 0;
  private outW = 0;
  private outH = 0;

  constructor(
    private readonly g: Gfx,
    private readonly el: ElementRenderer,
    private readonly sun: SunShadows,
    private readonly vision: Sight,
    readonly lights: LightGrid,
    uniforms: UniformMap,
    readonly opt: PipelineOptions,
  ) {
    const W = opt.maxW + (opt.maxW & 1),
      H = opt.maxH + (opt.maxH & 1),
      hw = W / 2,
      hh = H / 2;
    this.gbuf = target(W, H, ['rgba8', 'rg16f', 'rgba8', 'rg16f'], { depth: true, filter: 'nearest' });
    this.depth = this.gbuf.depthTexture!;
    this.lit = target(W, H, ['rgba16f']);
    this.litZ = target(W, H, ['rgba16f'], { depth: this.depth });
    this.litZ.texture = this.lit.texture;
    this.color = target(W, H, ['rgba16f'], { filter: 'nearest' });
    this.aoRaw = opt.ao ? target(hw, hh, ['rg16f'], { filter: 'nearest' }) : null;
    this.ao = opt.ao ? target(hw, hh, ['rg16f'], { filter: 'nearest' }) : null;
    this.ssr = opt.ssr ? target(hw, hh, ['rgba16f']) : null;
    this.half = target(hw, hh, ['rgba16f']);
    this.bend = target(hw >> 1, hh >> 1, ['rg16f']);
    this.vol = target(Math.ceil(W / opt.volumeDiv), Math.ceil(H / opt.volumeDiv), ['rgba16f']);
    const [a, n, prm, mot] = this.gbuf.textures as THREE.Texture[];
    const S: UniformMap = (this.shared = {
      ...uniforms,
      ...sun.uniforms,
      ...lights.uniforms,
      tAlbedo: { value: a },
      tNormal: { value: n },
      tParams: { value: prm },
      tMotion: { value: mot },
      tDepth: { value: this.depth },
      tAO: { value: this.ao?.texture ?? null },
      tAORaw: { value: this.aoRaw?.texture ?? null },
      tSSR: { value: this.ssr?.texture ?? null },
      tLit: { value: this.lit.texture },
      tVolume: { value: this.vol.texture },
      tParticles: { value: this.half.texture },
      tDistort: { value: this.bend.texture },
      tHistory: { value: null },
      uHalf: this.uHalf,
      uHalfScale: this.uHalfScale,
      uVol: this.uVol,
      uVolScale: { value: new THREE.Vector2(1, 1) },
      uSunDisc: { value: 1 },
      uLampGlow: { value: 0 },
      uHaze: { value: new THREE.Vector3(0, 0.001, 0) },
      uPool: { value: new THREE.Vector4(1, 1, 1, -1e3) },
      uPoolAt: { value: new THREE.Vector2() },
      uRadius: { value: 0.75 },
      uShock: { value: this.shock },
      uShockK: { value: this.shockK },
      uDusk: { value: this.dusk },
      uReset: { value: 1 },
      uExposureHint: { value: 1 },
    });
    el.lend(S);
    const add = (
      name: string,
      fs: string,
      defines: Record<string, unknown> = {},
      extra: UniformMap = {},
      o: Partial<THREE.ShaderMaterialParameters> = {},
    ): void => {
      this.p[name] = new FullscreenPass(name, fs, { ...S, ...extra }, { defines, ...o });
    };
    add('lighting', LIGHTING_FS, {
      ...(opt.ao ? { AO: 1 } : {}),
      ...(opt.ssr ? { SSR: 1 } : {}),
      SUN_TAPS: opt.sunTaps,
    });
    if (opt.ao) {
      add('gtao', GTAO_FS, { SLICES: opt.ao, STEPS: opt.ao === 2 ? 5 : 4 });
      add('aoblur', AO_BLUR_FS);
    }
    if (opt.ssr) add('ssr', SSR_FS);
    add('volume', VOLUME_FS, { VSTEPS: opt.volumeSteps });
    add('composite', COMPOSITE_FS);
    add('taa', TAA_FS, {}, { tColor: { value: this.color.texture } });
    if (opt.motionBlur)
      add('mblur', MOTION_BLUR_FS, {}, { tColor: { value: null }, tVel: { value: null }, uShutter: { value: 0.5 } });
    add(
      'down',
      BLOOM_DOWN_FS,
      {},
      { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uKaris: { value: 0 } },
    );
    add(
      'up',
      BLOOM_UP_FS,
      {},
      { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uGain: { value: 0.6 } },
      {
        transparent: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      },
    );
    add('exposure', EXPOSURE_FS, {}, { tSrc: { value: null }, tPrev: { value: null }, uMeter: { value: this.meter } });
    add(
      'final',
      FINAL_FS,
      {},
      {
        tColor: { value: null },
        tBloom: { value: null },
        tExposure: { value: null },
        uLook: { value: this.look },
        uGrade: { value: this.grade },
        uLens: { value: this.lens },
        uFlash: { value: this.flash },
        ...this.sight,
      },
    );
  }

  /** `scale`: internal resolution relative to the output. */
  setSize(outW: number, outH: number, scale: number): void {
    const { maxW, maxH } = this.opt,
      w = Math.max(64, Math.min(maxW, Math.round((outW * scale) / 2) * 2)),
      h = Math.max(64, Math.min(maxH, Math.round((outH * scale) / 2) * 2)),
      W = this.gbuf.width,
      H = this.gbuf.height;
    if (outW !== this.outW || outH !== this.outH) {
      this.outW = outW;
      this.outH = outH;
      this.cut = true;
      for (const t of [...this.hist, ...this.mips, ...(this.blur ? [this.blur] : [])]) t.dispose();
      this.hist = [0, 1].map(() => target(outW, outH, ['rgba16f', 'rg16f']));
      this.blur = this.opt.motionBlur ? target(outW, outH, ['rgba16f']) : null;
      this.mips = [];
      for (let k = 1; k <= 6; k++) {
        const mw = Math.max(2, outW >> k),
          mh = Math.max(2, outH >> k);
        this.mips.push(target(mw, mh, ['rg11b10f']));
      }
      this.g.renderer.setSize(outW, outH, false);
    }
    this.width = w;
    this.height = h;
    U.uRes.value.set(w, h, 1 / w, 1 / h);
    U.uOut.value.set(outW, outH, 1 / outW, 1 / outH);
    U.uUvScale.value.set(w / W, h / H);
    this.uHalf.value.set(w / 2, h / 2, 2 / w, 2 / h);
    this.uHalfScale.value.set(w / W, h / H);
    const vw = Math.ceil(w / this.opt.volumeDiv),
      vh = Math.ceil(h / this.opt.volumeDiv);
    this.uVol.value.set(vw, vh, 1 / vw, 1 / vh);
    for (const t of [this.gbuf, this.lit, this.litZ, this.color]) setView(t, w, h);
    for (const t of [this.aoRaw, this.ao, this.ssr, this.half]) if (t) setView(t, w / 2, h / 2);
    setView(this.bend, Math.ceil(w / 4), Math.ceil(h / 4));
    setView(this.vol, vw, vh);
  }
  /** Forget history after a teleport or cut. */
  reset(): void {
    this.cut = true;
    this.vision.reset();
  }
  /** Leave out what the voxel castle hides. Off only for comparisons. */
  cull = true;

  render(cam: THREE.PerspectiveCamera, dt: number): void {
    const { renderer: r } = this.g,
      P = this.p,
      frame = U.uFrame.value;
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    U.uDt.value = dt;
    U.uPrevViewProj.value.copy(U.uCleanViewProj.value);
    U.uView.value.copy(cam.matrixWorldInverse);
    U.uProj.value.copy(cam.projectionMatrix);
    U.uCleanViewProj.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (this.cut) U.uPrevViewProj.value.copy(U.uCleanViewProj.value);
    const j = HALTON[frame % (this.width < this.outW * 0.7 ? 32 : 16)]!;
    U.uJitter.value.set((j[0] * 2) / this.width, (j[1] * 2) / this.height);
    const e = U.uViewProj.value.copy(U.uCleanViewProj.value).elements;
    for (let c = 0; c < 4; c++) {
      e[c * 4]! += U.uJitter.value.x * e[c * 4 + 3]!;
      e[c * 4 + 1]! += U.uJitter.value.y * e[c * 4 + 3]!;
    }
    U.uInvViewProj.value.copy(U.uViewProj.value).invert();
    U.uCam.value.copy(cam.position);
    cam.getWorldDirection(U.uCamFwd.value);
    const t = Math.tan((cam.fov * Math.PI) / 360);
    U.uTan.value.set(t * cam.aspect, t);
    U.uNear.value = cam.near;
    U.uFar.value = cam.far;
    r.info.reset();
    this.el.begin();
    this.sun.render(this.el, cam.position, U.uCamFwd.value);
    this.frustum.setFromProjectionMatrix(U.uCleanViewProj.value);
    this.lights.update(this.width, this.height, this.frustum);

    const x = cam.matrixWorld.elements,
      p = cam.position;
    this.vision.update(
      [p.x, p.y, p.z],
      [x[0]!, x[1]!, x[2]!],
      [x[4]!, x[5]!, x[6]!],
      [-x[8]!, -x[9]!, -x[10]!],
      t * cam.aspect,
      t,
    );
    this.el.prepare({
      id: 'g',
      vp: U.uViewProj.value,
      eye: p,
      texel: 0,
      pixel: (2 * t) / this.outH,
      least: 0.6,
      sight: this.cull ? this.vision : null,
    });
    r.setRenderTarget(this.gbuf);
    r.state.buffers.depth.setMask(true);
    r.clear(true, true, false);
    r.render(this.gExtra, NOCAM);
    r.render(this.el.gScene, NOCAM);

    const prev = this.hist[this.flip]!,
      next = this.hist[1 - this.flip]!;
    this.shared.tHistory!.value = prev.textures[0];
    if (this.ao) {
      P.gtao!.render(r, this.aoRaw);
      P.aoblur!.render(r, this.ao);
    }
    if (this.ssr) {
      P.ssr!.render(r, this.ssr);
    }
    P.lighting!.render(r, this.lit);
    if (this.sparks.children.length) {
      r.setRenderTarget(this.litZ);
      r.render(this.sparks, NOCAM);
    }
    if (this.water.children.some((x) => x.visible)) {
      r.setRenderTarget(this.lit);
      r.render(this.water, NOCAM);
    }
    if (this.el.clearScene.children.some((x) => x.visible)) {
      r.setRenderTarget(this.litZ);
      r.render(this.el.clearScene, NOCAM);
    }
    if (this.beams.children.some((x) => x.visible)) {
      r.setRenderTarget(this.lit);
      r.render(this.beams, NOCAM);
    }
    P.volume!.render(r, this.vol);
    r.setClearColor(0, 0);
    r.setRenderTarget(this.half);
    r.clear(true, false, false);
    if (this.fx.children.length) r.render(this.fx, NOCAM);
    r.setRenderTarget(this.bend);
    r.clear(true, false, false);
    if (this.distort.children.length) r.render(this.distort, NOCAM);
    r.setClearColor(0, 1);
    P.composite!.render(r, this.color);

    this.shared.uReset!.value = this.cut ? 1 : 0;
    P.taa!.render(r, next);
    let out = next.textures[0]!;
    if (this.blur && this.shutter > 0) {
      const m = P.mblur!;
      m.u('tColor').value = out;
      m.u('tVel').value = next.textures[1];
      m.u('uShutter').value = this.shutter;
      m.render(r, this.blur);
      out = this.blur.texture;
    }

    const D = P.down!,
      Up = P.up!;
    let src = out,
      sw = this.outW,
      sh = this.outH;
    this.mips.forEach((m, k) => {
      D.u('tSrc').value = src;
      D.u('uTexel').value.set(1 / sw, 1 / sh);
      D.u('uKaris').value = k === 0 ? 1 : 0;
      D.render(r, m);
      src = m.texture;
      sw = m.width;
      sh = m.height;
    });
    const cur = this.expo[frame & 1]!,
      old = this.expo[1 - (frame & 1)]!,
      X = P.exposure!;
    this.meter.w = this.cut ? 1 : 0;
    X.u('tSrc').value = this.mips[4]!.texture;
    X.u('tPrev').value = old.texture;
    X.render(r, cur);
    for (let k = this.mips.length - 1; k > 0; k--) {
      const m = this.mips[k]!;
      Up.u('tSrc').value = m.texture;
      Up.u('uTexel').value.set(1 / m.width, 1 / m.height);
      Up.render(r, this.mips[k - 1]!, 0, true);
    }

    const F = P.final!;
    F.u('tColor').value = out;
    F.u('tBloom').value = this.mips[0]!.texture;
    F.u('tExposure').value = cur.texture;
    F.render(r, null);
    this.flip = 1 - this.flip;
    this.cut = false;
    U.uFrame.value++;
  }

  dispose(): void {
    for (const t of [
      this.gbuf,
      this.lit,
      this.litZ,
      this.color,
      this.aoRaw,
      this.ao,
      this.ssr,
      this.vol,
      this.half,
      this.bend,
      ...this.hist,
      ...this.mips,
      ...this.expo,
      this.blur,
    ])
      t?.dispose();
    for (const k of Object.values(this.p)) k.mat.dispose();
  }
}
