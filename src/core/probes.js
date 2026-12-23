// Octahedral reflection atlas: slot 0 = sky, slots 1.. = rooms (parallax corrected). Also projects the sky slot to SH for ambient light.
import * as THREE from 'three';
import { G, HASH, SKYMAP, ATLAS, NP } from './glsl.js';
import { pass, run, rt } from './passes.js';
const LV = [[0, 0, 256], [256, 0, 128], [256, 128, 64], [256, 192, 32]];
export class Probes {
  constructor(r, faceSize = 160) {
    this.r = r; this.at = rt(ATLAS.cw * ATLAS.cols, ATLAS.ch * ATLAS.rows); this.tmp = rt(256, 256); r.setRenderTarget(this.at); r.setClearColor(0, 1); r.clear(); r.setRenderTarget(null); G.uAtlas.value = this.at.texture;
    this.cube = new THREE.WebGLCubeRenderTarget(faceSize, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: true }); this.cc = new THREE.CubeCamera(.08, 9000, this.cube); this.cc.coordinateSystem = THREE.WebGLCoordinateSystem; this.cc.updateCoordinateSystem();
    this.u = { tC: { value: this.cube.texture }, tP: { value: this.tmp.texture }, uL: { value: 0 }, uR: { value: 0 } }; const v = /* glsl */`uniform samplerCube tC;uniform sampler2D tP;uniform float uL,uR;`;
    this.mCube = pass(HASH + SKYMAP + v + `void main(){vec2 u=(vUv*256.-1.)/254.;vec3 d=octD(clamp(u,0.,1.));O=vec4(min(texture(tC,d).rgb,vec3(80.)),1.);}`, this.u);
    this.mCopy = pass(`uniform sampler2D tP;void main(){O=texture(tP,vUv);}`, this.u);
    this.mBlur = pass(HASH + SKYMAP + v + `void main(){float n=256./exp2(uL);vec3 N=octD(clamp((vUv*n-1.)/(n-2.),0.,1.)),X=normalize(cross(abs(N.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),N)),Y=cross(N,X);vec3 s=vec3(0.);float w=0.;const int K=48;
 for(int i=0;i<K;i++){float f=(float(i)+.5)/float(K),a=float(i)*2.39996323;float r=uR*sqrt(-log(1.-f*.97));vec3 d=normalize(N+(X*cos(a)+Y*sin(a))*r);float k=max(0.,dot(d,N));s+=min(textureLod(tP,octE(d)*(254./256.)+1./256.,0.).rgb,vec3(30.))*k;w+=k;}O=vec4(s/w,1.);}`, this.u);
    this.queue = []; this.face = 0; this.cur = -1; this.buf = new Uint16Array(32 * 32 * 4); this.dirs = [];
    for (let j = 0; j < 32; j++)for (let i = 0; i < 32; i++) { let x = Math.min(1, Math.max(0, ((i + .5) - 1) / 30)) * 2 - 1, z = Math.min(1, Math.max(0, ((j + .5) - 1) / 30)) * 2 - 1, y = 1 - Math.abs(x) - Math.abs(z); if (y < 0) { const t = x; x = (1 - Math.abs(z)) * (x >= 0 ? 1 : -1); z = (1 - Math.abs(t)) * (z >= 0 ? 1 : -1); } const l = Math.hypot(x, y, z); this.dirs.push([x / l, y / l, z / l, (i > 0 && j > 0 && i < 31 && j < 31) ? 1 / (l * l * l) : 0]); }
  }
  set(i, min, max, pos) { G.uPrMin.value[i].set(...min, 0); G.uPrMax.value[i].set(...max, 0); G.uPrPos.value[i].set(...pos, 0); }
  cell(i, l) { const [x, y, s] = LV[l]; return [(i % ATLAS.cols) * ATLAS.cw + x, Math.floor(i / ATLAS.cols) * ATLAS.ch + y, s]; }
  store(slot) { // tmp(256 oct) -> levels
    const put = (m, l) => { const [x, y, s] = this.cell(slot, l); this.at.viewport.set(x, y, s, s); this.at.scissor.set(x, y, s, s); this.at.scissorTest = true; run(this.r, m, this.at); this.at.scissorTest = false; };
    put(this.mCopy, 0);[[1, .10], [2, .30], [3, .75]].forEach(([l, rr]) => { this.u.uL.value = l; this.u.uR.value = rr; put(this.mBlur, l); }); this.at.viewport.set(0, 0, this.at.width, this.at.height);
  }
  sky(m) { run(this.r, m, this.tmp); this.store(0); }
  readSH(cb, sync) { const [x, y, s] = this.cell(0, 3); const done = () => cb(this.project()); if (sync) { this.r.readRenderTargetPixels(this.at, x, y, s, s, this.buf); done(); } else if (!this.busy) { this.busy = true; this.r.readRenderTargetPixelsAsync(this.at, x, y, s, s, this.buf).then(() => { this.busy = false; done(); }).catch(() => { this.busy = false; }); } }
  project() {
    const sh = Array.from({ length: 9 }, () => [0, 0, 0]); let W = 0; const D = THREE.DataUtils.fromHalfFloat; const patch = { top: [0, 0, 0, 0], hs: [0, 0, 0, 0], ho: [0, 0, 0, 0], gr: [0, 0, 0, 0] };
    this.dirs.forEach(([x, y, z, w], i) => {
      if (!w) return; const c = [D(this.buf[i * 4]), D(this.buf[i * 4 + 1]), D(this.buf[i * 4 + 2])]; W += w; const b = [.282095, .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)];
      for (let k = 0; k < 9; k++)for (let j = 0; j < 3; j++)sh[k][j] += c[j] * b[k] * w; const p = y < -.02 ? patch.gr : y > .42 ? patch.top : (x * -.669 + z * .743) > 0 ? patch.hs : patch.ho; for (let j = 0; j < 3; j++)p[j] += c[j] * w; p[3] += w;
    }); const n = 4 * Math.PI / W; for (let k = 0; k < 9; k++)for (let j = 0; j < 3; j++)sh[k][j] *= n;
    // three's shGetIrradianceAt expects L20 basis split; convert our orthonormal coefficients directly
    const o = {}; for (const k in patch) o[k] = new THREE.Vector3(patch[k][0], patch[k][1], patch[k][2]).multiplyScalar(1 / Math.max(1e-6, patch[k][3])); return { sh, patch: o };
  }
  request(slots) { for (const s of slots) if (!this.queue.includes(s) && s !== this.cur) this.queue.push(s); }
  step(scene, n = 1, before, after) { // render n cube faces
    while (n-- > 0) { if (this.cur < 0) { if (!this.queue.length) return false; this.cur = this.queue.shift(); this.face = 0; const p = G.uPrPos.value[this.cur]; this.cc.position.set(p.x, p.y, p.z); this.cc.updateMatrixWorld(true); }
      const c = this.cc.children[this.face]; c.layers.set(0); before?.(); const old = this.r.getRenderTarget(); this.r.setRenderTarget(this.cube, this.face); this.r.setClearColor(0, 1); this.r.clear(); this.r.render(scene, c); this.r.setRenderTarget(old); after?.();
      if (++this.face === 6) { run(this.r, this.mCube, this.tmp); this.store(this.cur); G.uPrPos.value[this.cur].w = 1; this.cur = -1; } } return true;
  }
}
