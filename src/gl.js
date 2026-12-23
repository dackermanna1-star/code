// Thin full-screen-pass helpers over three.js
import * as T from '../vendor/three.module.js';
const tri = new T.BufferGeometry();
tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
tri.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new T.Scene(), quad = new T.Mesh(tri);
quad.frustumCulled = false; scene.add(quad);
export const VERT = `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
export function pass(frag, uniforms, opts = {}) {
  return new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, blending: T.NoBlending, toneMapped: false, ...opts });
}
export function blit(renderer, mat, target, layer = 0) {
  quad.material = mat; const ac = renderer.autoClear; renderer.autoClear = false;
  renderer.setRenderTarget(target, layer); renderer.render(scene, cam); renderer.autoClear = ac;
}
export const half = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o });
export { T };
