// Small helpers for GL resources that three.js should use but not manage.
import * as THREE from '../../vendor/three.module.js';

/** Wrap a raw WebGL texture so three materials can sample it. kind: '2d' | '3d' | 'array' */
export function wrapTexture(renderer, glTex, kind) {
  const t = kind === '3d' ? new THREE.Data3DTexture() : kind === 'array' ? new THREE.DataArrayTexture() : new THREE.Texture();
  t.isManual = true; t.version = 0; t.generateMipmaps = false;
  const p = renderer.properties.get(t); p.__webglTexture = glTex; p.__webglInit = true; p.__version = 0;
  t.gl = glTex; return t;
}
export function bind(renderer, kind, tex, unit = 15) {
  const gl = renderer.getContext(), tg = kind === '3d' ? gl.TEXTURE_3D : kind === 'array' ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
  renderer.state.activeTexture(gl.TEXTURE0 + unit); renderer.state.bindTexture(tg, tex.gl || tex); return tg;
}
export function resetUnpack(gl) { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT, 0); gl.pixelStorei(gl.UNPACK_SKIP_IMAGES, 0); }

export function program(gl, vs, fs) {
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p;
}

// full-screen pass
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam = new THREE.Camera(), scene = new THREE.Scene(), mesh = new THREE.Mesh(tri); mesh.frustumCulled = false; scene.add(mesh); scene.matrixWorldAutoUpdate = false;
export const FS_VERT = `in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }`;
export class Pass {
  constructor(frag, uniforms, o = {}) {
    this.m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float;\n' + FS_VERT, fragmentShader: 'precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DArray;\nin vec2 vUv;\n' + (o.out || 'out vec4 o;\n') + frag, uniforms, depthTest: false, depthWrite: false, blending: o.blending ?? THREE.NoBlending, defines: o.defines || {}, transparent: !!o.blending });
    if (o.blend) Object.assign(this.m, o.blend);
    this.u = uniforms;
  }
  render(r, target) { mesh.material = this.m; r.setRenderTarget(target); r.render(scene, cam); }
}
export function rt(w, h, o = {}) {
  return new THREE.WebGLRenderTarget(w, h, { type: o.type ?? THREE.HalfFloatType, format: o.format ?? THREE.RGBAFormat, minFilter: o.filter ?? THREE.LinearFilter, magFilter: o.filter ?? THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, wrapS: o.wrap ?? THREE.ClampToEdgeWrapping, wrapT: o.wrap ?? THREE.ClampToEdgeWrapping, generateMipmaps: false, count: o.count ?? 1 });
}
