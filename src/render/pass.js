// Full-screen passes and render target helpers.
import * as THREE from 'three';
import { COMMON } from './glsl.js';

const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const mesh = new THREE.Mesh(tri); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.matrixWorldAutoUpdate = false;
const scene = new THREE.Scene(); scene.add(mesh); scene.matrixAutoUpdate = false; scene.matrixWorldAutoUpdate = false;
const cam = new THREE.Camera(); cam.matrixAutoUpdate = false; cam.matrixWorldAutoUpdate = false;
const VERT = `in vec3 position; in vec2 uv; out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export class Pass {
  constructor(name, frag, uniforms = {}, { defines = {}, blend = null } = {}) {
    this.mat = new THREE.RawShaderMaterial({ name, glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: COMMON + frag, uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    if (blend) { this.mat.blending = THREE.CustomBlending; Object.assign(this.mat, blend); this.mat.transparent = true; }
    this.u = this.mat.uniforms;
  }
  render(r, target, layer = 0) { mesh.material = this.mat; r.setRenderTarget(target, layer); r.render(scene, cam); }
  define(k, v) { if (this.mat.defines[k] !== v) { this.mat.defines[k] = v; this.mat.needsUpdate = true; } }
}

const T = { half: THREE.HalfFloatType, byte: THREE.UnsignedByteType, float: THREE.FloatType };
const F = { rgba: THREE.RGBAFormat, rg: THREE.RGFormat, r: THREE.RedFormat };
export function setTex(t, { type = 'half', format = 'rgba', filter = 'linear', internal = null, wrap = false } = {}) {
  t.type = T[type] || type; t.format = F[format] || format; t.internalFormat = internal; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false;
  t.minFilter = t.magFilter = filter === 'linear' ? THREE.LinearFilter : THREE.NearestFilter; t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; return t;
}
export function target(w, h, o = {}) { const t = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, stencilBuffer: false }); setTex(t.texture, o); return t; }
export const V = (x) => ({ value: x === undefined ? null : x });
// a second framebuffer over the colour texture of a target, without its depth attachment
export function colorOnly(g, rt) {
  g.initRenderTarget(rt); const gl = g.getContext(), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g.properties.get(rt.texture).__webglTexture, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); g.state.bindFramebuffer(gl.FRAMEBUFFER, null); g.resetState();
  const t = new THREE.WebGLRenderTarget(rt.width, rt.height, { depthBuffer: false }); g.setRenderTargetFramebuffer(t, fb); t.freeFb = () => gl.deleteFramebuffer(fb); return t;
}
