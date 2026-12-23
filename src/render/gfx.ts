import * as THREE from 'three';

/** Uniforms shared by every material. Values are mutated once per frame. */
export const U = {
  uTime: { value: 0 },
  uDt: { value: 0.016 },
  uFrame: { value: 0 },
  /** Internal resolution: width, height, 1/width, 1/height. */
  uRes: { value: new THREE.Vector4(1, 1, 1, 1) },
  /** Used fraction of the (maximum sized) internal targets. */
  uUvScale: { value: new THREE.Vector2(1, 1) },
  /** Output resolution. */
  uOut: { value: new THREE.Vector4(1, 1, 1, 1) },
  uView: { value: new THREE.Matrix4() },
  uProj: { value: new THREE.Matrix4() },
  /** Jittered matrices used for rasterisation and reconstruction. */
  uViewProj: { value: new THREE.Matrix4() },
  uInvViewProj: { value: new THREE.Matrix4() },
  /** Unjittered matrices for motion. */
  uCleanViewProj: { value: new THREE.Matrix4() },
  uPrevViewProj: { value: new THREE.Matrix4() },
  uCam: { value: new THREE.Vector3() },
  uCamFwd: { value: new THREE.Vector3(0, 0, -1) },
  uNear: { value: 0.05 },
  uFar: { value: 900 },
  /** tan(half fov) x, y */
  uTan: { value: new THREE.Vector2(1, 1) },
  uJitter: { value: new THREE.Vector2() },
  uSunDir: { value: new THREE.Vector3(0.4, 0.4, 0.5).normalize() },
  uSunColor: { value: new THREE.Vector3(3, 2.6, 2.1) },
  /** Interpolation between the last two physics snapshots. */
  uAlpha: { value: 1 },
  uWind: { value: new THREE.Vector3(1.2, 0, 0.5) },
};
export type UniformMap = Record<string, { value: unknown }>;

export interface Caps {
  s3tc: boolean;
  rgtc: boolean;
  aniso: number;
  timer: boolean;
  maxSamples: number;
  name: string;
}

export interface Gfx {
  renderer: THREE.WebGLRenderer;
  gl: WebGL2RenderingContext;
  caps: Caps;
}

export function createGfx(canvas: HTMLCanvasElement): Gfx {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    depth: false,
    stencil: false,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  renderer.autoClear = false;
  renderer.sortObjects = false;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  renderer.setPixelRatio(1);
  const gl = renderer.getContext() as WebGL2RenderingContext;
  for (const e of [
    'EXT_color_buffer_float',
    'EXT_color_buffer_half_float',
    'OES_texture_float_linear',
    'EXT_float_blend',
  ])
    gl.getExtension(e);
  // Metal has no "last vertex" convention; asking for the first avoids index rewriting in ANGLE.
  const pv = gl.getExtension('WEBGL_provoking_vertex') as {
    FIRST_VERTEX_CONVENTION_WEBGL: number;
    provokingVertexWEBGL(m: number): void;
  } | null;
  pv?.provokingVertexWEBGL(pv.FIRST_VERTEX_CONVENTION_WEBGL);
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    renderer,
    gl,
    caps: {
      s3tc:
        !!gl.getExtension('WEBGL_compressed_texture_s3tc') && !!gl.getExtension('WEBGL_compressed_texture_s3tc_srgb'),
      rgtc: !!gl.getExtension('EXT_texture_compression_rgtc'),
      aniso: renderer.capabilities.getMaxAnisotropy(),
      timer: !!gl.getExtension('EXT_disjoint_timer_query_webgl2'),
      maxSamples: renderer.capabilities.maxSamples,
      name: dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : 'unknown',
    },
  };
}

const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
tri.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
const flatCam = new THREE.Camera();

export const FULLSCREEN_VS = /* glsl */ `
in vec3 position;
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** RawShaderMaterial with the shared uniforms and GLSL ES 3 headers. */
export function material(
  name: string,
  vs: string,
  fs: string,
  uniforms: UniformMap = {},
  opt: Partial<THREE.ShaderMaterialParameters> = {},
): THREE.RawShaderMaterial {
  const m = new THREE.RawShaderMaterial({
    name,
    glslVersion: THREE.GLSL3,
    vertexShader: vs,
    fragmentShader: fs,
    uniforms: { ...U, ...uniforms } as THREE.ShaderMaterialParameters['uniforms'],
    ...opt,
  });
  m.toneMapped = false;
  return m;
}

/** Same shader with some uniforms replaced; everything else stays shared by reference. */
export const variant = (m: THREE.RawShaderMaterial, uniforms: UniformMap): THREE.RawShaderMaterial =>
  material(
    m.name,
    m.vertexShader,
    m.fragmentShader,
    { ...m.uniforms, ...uniforms },
    {
      defines: { ...m.defines },
      side: m.side,
      colorWrite: m.colorWrite,
      transparent: m.transparent,
      depthWrite: m.depthWrite,
      blending: m.blending,
      blendSrc: m.blendSrc,
      blendDst: m.blendDst,
      blendSrcAlpha: m.blendSrcAlpha,
      blendDstAlpha: m.blendDstAlpha,
    },
  );

export class FullscreenPass {
  readonly mat: THREE.RawShaderMaterial;
  private readonly mesh: THREE.Mesh;
  constructor(
    name: string,
    fs: string,
    uniforms: UniformMap = {},
    opt: Partial<THREE.ShaderMaterialParameters> = {},
    vs = FULLSCREEN_VS,
  ) {
    this.mat = material(name, vs, fs, uniforms, { depthTest: false, depthWrite: false, ...opt });
    this.mesh = new THREE.Mesh(tri, this.mat);
    this.mesh.frustumCulled = false;
  }
  u(name: string): { value: any } {
    return this.mat.uniforms[name]!;
  }
  render(r: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null, layer = 0, keep = false): void {
    r.setRenderTarget(target, layer);
    if (target && !keep) discard(r, target.textures.length, false);
    r.render(this.mesh, flatCam);
  }
}

const COLOR = [0x8ce0, 0x8ce1, 0x8ce2, 0x8ce3, 0x8ce4, 0x8ce5];
/** Tells tile-based GPUs that the bound target's old contents are not needed. */
export function discard(r: THREE.WebGLRenderer, colors: number, depth: boolean): void {
  const gl = r.getContext() as WebGL2RenderingContext;
  const a = COLOR.slice(0, colors);
  if (depth) a.push(gl.DEPTH_ATTACHMENT);
  gl.invalidateFramebuffer(gl.FRAMEBUFFER, a);
}

export type Fmt = 'rgba8' | 'rg8' | 'r8' | 'rgba16f' | 'rg16f' | 'r16f' | 'rg11b10f' | 'rgba32f' | 'r32f';
const FMT: Record<Fmt, [THREE.PixelFormat, THREE.TextureDataType]> = {
  rgba8: [THREE.RGBAFormat, THREE.UnsignedByteType],
  rg8: [THREE.RGFormat, THREE.UnsignedByteType],
  r8: [THREE.RedFormat, THREE.UnsignedByteType],
  rgba16f: [THREE.RGBAFormat, THREE.HalfFloatType],
  rg16f: [THREE.RGFormat, THREE.HalfFloatType],
  r16f: [THREE.RedFormat, THREE.HalfFloatType],
  rg11b10f: [THREE.RGBFormat, THREE.UnsignedInt101111Type],
  rgba32f: [THREE.RGBAFormat, THREE.FloatType],
  r32f: [THREE.RedFormat, THREE.FloatType],
};

export function setFormat(t: THREE.Texture, f: Fmt, filter: 'nearest' | 'linear' = 'linear'): void {
  [t.format, t.type] = FMT[f] as [THREE.PixelFormat & THREE.AnyPixelFormat, THREE.TextureDataType];
  t.minFilter = t.magFilter = filter === 'nearest' ? THREE.NearestFilter : THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
}

/** Render target with one texture per format. `depth`: 24-bit depth texture. */
export function target(
  w: number,
  h: number,
  formats: Fmt[],
  opt: { depth?: boolean | THREE.DepthTexture; filter?: 'nearest' | 'linear' } = {},
): THREE.WebGLRenderTarget {
  const t = new THREE.WebGLRenderTarget(w, h, {
    count: formats.length,
    depthBuffer: !!opt.depth,
    stencilBuffer: false,
    generateMipmaps: false,
  });
  formats.forEach((f, i) => setFormat(t.textures[i]!, f, opt.filter));
  if (opt.depth) t.depthTexture = opt.depth === true ? depthTexture(w, h) : opt.depth;
  return t;
}
export function depthTexture(
  w: number,
  h: number,
  type: THREE.TextureDataType = THREE.UnsignedIntType,
): THREE.DepthTexture {
  const d = new THREE.DepthTexture(w, h, type);
  d.minFilter = d.magFilter = THREE.NearestFilter;
  return d;
}

/** Limit rendering to the lower-left w x h pixels of a larger target. */
export function setView(t: THREE.WebGLRenderTarget, w: number, h: number): void {
  t.viewport.set(0, 0, w, h);
  t.scissor.set(0, 0, w, h);
  t.scissorTest = false;
}

export function dataTexture(
  data: Float32Array | Uint8Array | Uint32Array | Uint16Array,
  w: number,
  h: number,
  f: Fmt,
  filter: 'nearest' | 'linear' = 'nearest',
): THREE.DataTexture {
  const t = new THREE.DataTexture(data as Float32Array<ArrayBuffer>, w, h);
  setFormat(t, f, filter);
  t.needsUpdate = true;
  return t;
}
export function data3D(
  data: Float32Array | Uint8Array | Uint16Array,
  w: number,
  h: number,
  d: number,
  f: Fmt,
  filter: 'nearest' | 'linear' = 'linear',
): THREE.Data3DTexture {
  const t = new THREE.Data3DTexture(data as Float32Array<ArrayBuffer>, w, h, d);
  setFormat(t, f, filter);
  t.wrapR = THREE.ClampToEdgeWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
