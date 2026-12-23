import * as THREE from 'three';
import { layersOf, type LayerSet } from '../shared/layers';
import type { Gfx } from './gfx';

/**
 * Material texture arrays. Images arrive as small WebP/JPEG files and are transcoded to
 * BC1 / BC5 / BC3 on the GPU, mip by mip, so 64 PBR layers fit in about 100 MB instead
 * of 500 and sampling stays cheap on memory bandwidth. Without S3TC/RGTC the same code
 * writes plain RGBA8 arrays.
 */

export interface MaterialSet {
  albedo: THREE.Texture;
  normal: THREE.Texture;
  orm: THREE.Texture;
}
export interface MaterialTextures {
  hero: MaterialSet;
  detail: MaterialSet;
}

const VS = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const FS_PREP = `#version 300 es
precision highp float; uniform sampler2D uA; out vec4 o;
void main() { vec3 t = texelFetch(uA, ivec2(gl_FragCoord.xy), 0).rgb; vec2 n = t.xy * 2.0 - 1.0;
  o = vec4(normalize(vec3(n, sqrt(max(0.04, 1.0 - dot(n, n))))) * 0.5 + 0.5, t.b); }`;

const LOAD = `
precision highp float; precision highp int;
uniform sampler2D uA, uB; uniform int uLevel;
vec3 toSrgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec4 fetch(ivec2 p) {
  p = min(p, textureSize(uA, uLevel) - 1);
#if KIND == 0
  return vec4(texelFetch(uA, p, uLevel).rgb, 1.0);
#elif KIND == 1
  vec3 n = normalize(texelFetch(uA, p, uLevel).xyz * 2.0 - 1.0); return vec4(n.xy * 0.5 + 0.5, 0.0, 1.0);
#else
  vec4 n = texelFetch(uA, p, uLevel); vec3 h = texelFetch(uB, p, uLevel).rgb;
  // Normal detail lost in this mip becomes roughness (Toksvig).
  float len = min(length(n.xyz * 2.0 - 1.0), 1.0), r = n.w;
  return vec4(h.g, h.b, h.r, sqrt(clamp(r * r + (1.0 - len) * 0.9, 0.0, 1.0)));
#endif
}`;

const FS_RAW = `#version 300 es
${LOAD}
out vec4 o; void main() { o = fetch(ivec2(gl_FragCoord.xy)); }`;

const FS_BC = `#version 300 es
${LOAD}
out highp uvec4 o;
uvec4 bc1(vec3 c[16]) {
  vec3 avg = vec3(0.0); for (int i = 0; i < 16; i++) avg += c[i]; avg /= 16.0;
  vec3 d0 = vec3(0.0), d1 = vec3(0.0);
  for (int i = 0; i < 16; i++) { vec3 d = c[i] - avg; d0 += d * d; d1 += d.xyz * d.yzx; }
  mat3 m = mat3(d0.x, d1.x, d1.z, d1.x, d0.y, d1.y, d1.z, d1.y, d0.z);
  vec3 a = d0.x > d0.y ? (d0.x > d0.z ? m[0] : m[2]) : (d0.y > d0.z ? m[1] : m[2]);
  for (int i = 0; i < 5; i++) { a = m * a; a /= max(max(abs(a.x), max(abs(a.y), abs(a.z))), 1e-9); }
  float l = dot(a, a); a = l < 1e-6 ? vec3(0.577) : a / sqrt(l);
  float lo = 1e9, hi = -1e9;
  for (int i = 0; i < 16; i++) { float t = dot(c[i] - avg, a); lo = min(lo, t); hi = max(hi, t); }
  float inset = (hi - lo) / 18.0;
  uvec3 e0 = uvec3(clamp(avg + a * (hi - inset), 0.0, 1.0) * vec3(31.0, 63.0, 31.0) + 0.5), e1 = uvec3(clamp(avg + a * (lo + inset), 0.0, 1.0) * vec3(31.0, 63.0, 31.0) + 0.5);
  uint q0 = (e0.r << 11) | (e0.g << 5) | e0.b, q1 = (e1.r << 11) | (e1.g << 5) | e1.b;
  if (q0 < q1) { uint t = q0; q0 = q1; q1 = t; uvec3 u = e0; e0 = e1; e1 = u; }
  uint idx = 0u;
  if (q0 != q1) {
    vec3 p0 = vec3(e0) / vec3(31.0, 63.0, 31.0), p1 = vec3(e1) / vec3(31.0, 63.0, 31.0), d = p1 - p0; float k = 3.0 / dot(d, d);
    for (int i = 0; i < 16; i++) { int t = int(clamp(dot(c[i] - p0, d) * k + 0.5, 0.0, 3.0)); uint s = t == 0 ? 0u : t == 3 ? 1u : uint(t + 1); idx |= s << (2 * i); }
  }
  return uvec4(q0, q1, idx & 65535u, idx >> 16);
}
uvec2 bc4(float v[16]) {
  float lo = 1.0, hi = 0.0; for (int i = 0; i < 16; i++) { lo = min(lo, v[i]); hi = max(hi, v[i]); }
  uint a = uint(hi * 255.0 + 0.5), b = uint(lo * 255.0 + 0.5);
  if (a == b) return uvec2(a | (b << 8), 0u);
  uvec2 r = uvec2(a | (b << 8), 0u); float k = 7.0 / (hi - lo);
  for (int i = 0; i < 16; i++) {
    int t = int((hi - v[i]) * k + 0.5); uint s = t == 0 ? 0u : t == 7 ? 1u : uint(t + 1); int bit = 16 + 3 * i;
    if (bit < 32) { r.x |= s << bit; if (bit > 29) r.y |= s >> (32 - bit); } else r.y |= s << (bit - 32);
  }
  return r;
}
void main() {
  ivec2 b = ivec2(gl_FragCoord.xy) * 4; vec4 t[16];
  for (int i = 0; i < 16; i++) t[i] = fetch(b + ivec2(i & 3, i >> 2));
#if KIND == 1
  float x[16], y[16]; for (int i = 0; i < 16; i++) { x[i] = t[i].x; y[i] = t[i].y; }
  o = uvec4(bc4(x), bc4(y));
#else
  vec3 c[16]; for (int i = 0; i < 16; i++) c[i] = t[i].rgb;
  #if KIND == 0
  for (int i = 0; i < 16; i++) c[i] = toSrgb(c[i]);
  o = bc1(c);
  #else
  float a[16]; for (int i = 0; i < 16; i++) a[i] = t[i].a;
  uvec4 q = bc1(c); o = uvec4(bc4(a), q.x | (q.y << 16), q.z | (q.w << 16));
  #endif
#endif
}`;

type GL = WebGL2RenderingContext;
function program(gl: GL, vs: string, fs: string): WebGLProgram {
  const p = gl.createProgram();
  for (const [t, s] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const sh = gl.createShader(t)!;
    gl.shaderSource(sh, s);
    gl.compileShader(sh);
    gl.attachShader(p, sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(`transcoder shader: ${gl.getShaderInfoLog(sh)}`);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`transcoder link: ${gl.getProgramInfoLog(p)}`);
  return p;
}

/** Array texture plus the way it is encoded. */
interface Slot {
  tex: WebGLTexture;
  kind: 0 | 1 | 2;
  format: number;
  block: 8 | 16;
  bc: boolean;
}

class Transcoder {
  private readonly fbo: WebGLFramebuffer;
  private readonly pbo: WebGLBuffer;
  private readonly vao: WebGLVertexArrayObject;
  private readonly progs = new Map<string, WebGLProgram>();
  private readonly scratch = new Map<string, WebGLTexture>();
  private readonly bc: boolean;
  constructor(
    private readonly g: Gfx,
    private readonly aniso: number,
  ) {
    const { gl } = g;
    this.bc = g.caps.s3tc && g.caps.rgtc;
    this.fbo = gl.createFramebuffer();
    this.pbo = gl.createBuffer();
    this.vao = gl.createVertexArray();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, 1024 * 1024, gl.STREAM_COPY);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  }
  private prog(key: string, fs: string, kind: number): WebGLProgram {
    let p = this.progs.get(key + kind);
    if (!p)
      this.progs.set(
        key + kind,
        (p = program(this.g.gl, VS, fs.replace('#version 300 es', `#version 300 es\n#define KIND ${kind}`))),
      );
    return p;
  }
  createArray(size: number, layers: number, kind: 0 | 1 | 2): Slot {
    const { gl } = this.g,
      levels = Math.log2(size) + 1;
    const raw = kind === 0 ? gl.SRGB8_ALPHA8 : kind === 1 ? gl.RG8 : gl.RGBA8;
    // BC1 sRGB, BC5 (RGTC2), BC3
    const format = this.bc ? [0x8c4c, 0x8dbd, 0x83f3][kind]! : raw,
      tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, format, size, size, layers);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const e = gl.getExtension('EXT_texture_filter_anisotropic');
    if (e) gl.texParameterf(gl.TEXTURE_2D_ARRAY, e.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(this.aniso, this.g.caps.aniso));
    return { tex, kind, format, block: kind === 0 ? 8 : 16, bc: this.bc };
  }
  /** Mip-mapped scratch texture. */
  private scratchTex(key: string, size: number, fmt: number): WebGLTexture {
    const { gl } = this.g,
      k = `${key}:${size}`;
    let t = this.scratch.get(k);
    if (!t) {
      t = gl.createTexture();
      this.scratch.set(k, t);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(
        gl.TEXTURE_2D,
        fmt === gl.RGBA16UI || fmt === gl.RGBA32UI ? 1 : Math.log2(size) + 1,
        fmt,
        size,
        size,
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      if (fmt === gl.RGBA16UI || fmt === gl.RGBA32UI)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    } else gl.bindTexture(gl.TEXTURE_2D, t);
    return t;
  }
  private draw(p: WebGLProgram, a: WebGLTexture, b: WebGLTexture | null, level: number, w: number, h: number): void {
    const { gl } = this.g;
    gl.useProgram(p);
    gl.viewport(0, 0, w, h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, a);
    gl.uniform1i(gl.getUniformLocation(p, 'uA'), 0);
    if (b) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, b);
      gl.uniform1i(gl.getUniformLocation(p, 'uB'), 1);
    }
    gl.uniform1i(gl.getUniformLocation(p, 'uLevel'), level);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  private encode(slot: Slot, layer: number, size: number, a: WebGLTexture, b: WebGLTexture | null): void {
    const { gl } = this.g,
      levels = Math.log2(size) + 1;
    if (!slot.bc) {
      const p = this.prog('raw', FS_RAW, slot.kind);
      for (let l = 0; l < levels; l++) {
        gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, slot.tex, l, layer);
        this.draw(p, a, b, l, size >> l, size >> l);
      }
      return;
    }
    const p = this.prog('bc', FS_BC, slot.kind),
      small = slot.block === 8,
      fmt = small ? gl.RGBA16UI : gl.RGBA32UI;
    const out = this.scratchTex(small ? 'bc8' : 'bc16', size / 4, fmt);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out, 0);
    for (let l = 0; l < levels; l++) {
      const s = Math.max(1, size >> l),
        n = Math.max(1, s >> 2);
      this.draw(p, a, b, l, n, n);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
      gl.readPixels(0, 0, n, n, gl.RGBA_INTEGER, small ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, this.pbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, slot.tex);
      gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, layer, s, s, 1, slot.format, n * n * slot.block, 0);
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    }
  }
  /** Transcode one PBR layer into the three arrays. */
  layer(slots: [Slot, Slot, Slot], index: number, size: number, c: ImageBitmap, n: ImageBitmap, h: ImageBitmap): void {
    const { gl } = this.g;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.bindVertexArray(this.vao);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.colorMask(true, true, true, true);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.activeTexture(gl.TEXTURE0);
    const put = (key: string, fmt: number, img: ImageBitmap): WebGLTexture => {
      const t = this.scratchTex(key, size, fmt);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    };
    const tc = put('c', gl.SRGB8_ALPHA8, c),
      tn = put('n', gl.RGBA8, n),
      th = put('h', gl.RGBA8, h);
    const prep = this.scratchTex('p', size, gl.RGBA8);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, prep, 0);
    this.draw(this.prog('prep', FS_PREP, 0), tn, null, 0, size, size);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, prep);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.encode(slots[0], index, size, tc, null);
    this.encode(slots[1], index, size, prep, null);
    this.encode(slots[2], index, size, prep, th);
  }
  dispose(): void {
    const { gl } = this.g;
    this.scratch.forEach((t) => gl.deleteTexture(t));
    this.progs.forEach((p) => gl.deleteProgram(p));
    gl.deleteFramebuffer(this.fbo);
    gl.deleteBuffer(this.pbo);
    gl.deleteVertexArray(this.vao);
  }
}

async function grab(url: string): Promise<Blob> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.blob();
}
async function bitmap(blob: Blob, size: number): Promise<ImageBitmap> {
  // Pixel-store flags do not apply to ImageBitmaps, so orientation is fixed while decoding (v up).
  const opt: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  const b = await createImageBitmap(blob, { ...opt, imageOrientation: 'flipY' });
  return b.width === size
    ? b
    : createImageBitmap(b, { ...opt, resizeWidth: size, resizeHeight: size, resizeQuality: 'high' });
}

/** Loads every layer of a map; `heroSize`/`detailSize` allow half-resolution textures on small GPUs. */
export async function loadMaterials(
  g: Gfx,
  base: string,
  set: LayerSet,
  opt: { heroSize: number; detailSize: number; aniso: number },
  progress: (f: number) => void,
): Promise<MaterialTextures> {
  const tc = new Transcoder(g, opt.aniso);
  const { hero, detail } = layersOf(set);
  const groups = [
    { list: hero, size: opt.heroSize },
    { list: detail, size: opt.detailSize },
  ].map((s) => ({
    ...s,
    slots: [
      tc.createArray(s.size, s.list.length, 0),
      tc.createArray(s.size, s.list.length, 1),
      tc.createArray(s.size, s.list.length, 2),
    ] as [Slot, Slot, Slot],
  }));
  const jobs = groups.flatMap((s) => s.list.map((l, i) => ({ ...s, id: l.id, i })));
  // Layers of later maps come in one file, see tools/assets/pack.mjs.
  const pack = set === 'castle' ? null : await grab(`${base}${set}/materials.bin`),
    size = pack ? new Uint32Array(await pack.slice(0, 4).arrayBuffer())[0]! : 0,
    index = pack ? (JSON.parse(await pack.slice(4, 4 + size).text()) as Record<string, number[]>) : {};
  const images = (id: string): Promise<Blob>[] => {
    const at = index[id];
    return ['_c.webp', '_n.jpg', '_h.webp'].map((f, k) =>
      at
        ? Promise.resolve(pack!.slice(4 + size + at[k]!, 4 + size + at[k + 1]!, k === 1 ? 'image/jpeg' : 'image/webp'))
        : grab(`${base}materials/${id}${f}`),
    );
  };
  let next = 0,
    done = 0;
  // A few downloads/decodes in flight; GPU work happens in order of arrival.
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (next < jobs.length) {
        const j = jobs[next++]!;
        const [c, n, h] = (await Promise.all(images(j.id).map(async (b) => bitmap(await b, j.size)))) as [
          ImageBitmap,
          ImageBitmap,
          ImageBitmap,
        ];
        tc.layer(j.slots, j.i, j.size, c, n, h);
        g.renderer.resetState();
        c.close();
        n.close();
        h.close();
        progress(++done / jobs.length);
      }
    }),
  );
  tc.dispose();
  g.renderer.resetState();
  const [a, d] = groups.map((s): MaterialSet => ({
    albedo: new THREE.ExternalTexture(s.slots[0].tex),
    normal: new THREE.ExternalTexture(s.slots[1].tex),
    orm: new THREE.ExternalTexture(s.slots[2].tex),
  }));
  return { hero: a!, detail: d! };
}
