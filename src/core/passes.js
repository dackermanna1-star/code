import * as THREE from 'three';
import { FSQ_V } from './glsl.js';
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const mesh = new THREE.Mesh(geo); mesh.frustumCulled = false; const scn = new THREE.Scene(); scn.add(mesh);
export function pass(frag, uniforms = {}, o = {}) { const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FSQ_V, fragmentShader: 'precision highp float;precision highp sampler3D;in vec2 vUv;out vec4 O;\n' + frag, uniforms, depthTest: false, depthWrite: false, ...o }); return m; }
export function run(r, m, rt = null, layer = 0) { const old = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; r.setRenderTarget(rt, layer); mesh.material = m; r.render(scn, cam); r.setRenderTarget(old); r.autoClear = ac; }
export function rt(w, h, o = {}) { return new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o }); }
