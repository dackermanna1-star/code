/**
 * Ambient visibility volume, baked on the GPU when a world loads (about a second on integrated graphics).
 * For N directions over the upper hemisphere the whole world is rendered once into an orthographic depth map; every voxel
 * then tests whether it can see the sky that way. Result: a small 3D texture with the mean visible direction and
 * the amount of visible sky. A second volume stores blurred sunlit-ness for one bounce of indirect sunlight.
 */
import * as THREE from 'three';
import { G } from './shaderlib.ts';
import { draw, pass } from './fullscreen.ts';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;
const ACC = /* glsl */ `
precision highp sampler2DShadow;
varying vec2 vUv; uniform sampler2DShadow uD; uniform mat4 uM; uniform vec3 uMin, uSize; uniform float uY, uW; uniform vec3 uDir; uniform vec2 uTexel;
void main() {
  vec3 p = uMin + vec3( vUv.x, uY, vUv.y ) * uSize;
  float vis = 0.0;
  for ( int i = 0; i < 4; i ++ ) {
    vec2 o = vec2( i < 2 ? -0.25 : 0.25, ( i % 2 ) == 0 ? -0.25 : 0.25 ) * uSize.xz * uTexel;
    vec4 q = uM * vec4( p + vec3( o.x, 0.0, o.y ), 1.0 ); vec3 c = q.xyz * 0.5 + 0.5;
    vis += any( lessThan( c.xy, vec2( 0.0 ) ) ) || any( greaterThan( c.xy, vec2( 1.0 ) ) ) ? 1.0 : texture( uD, vec3( c.xy, c.z - 0.0006 ) );
  }
  vis *= 0.25 * uW;
  gl_FragColor = vec4( uDir * vis, vis );
}`;
const RESOLVE = /* glsl */ `
precision highp sampler3D;
varying vec2 vUv; uniform sampler3D uA; uniform float uY; uniform vec3 uTex;
void main() {
  vec3 q = vec3( vUv.x, uY, vUv.y ); vec4 c = texture( uA, q.xzy );
  // voxels buried in walls are dark; borrow from open neighbours so they do not bleed onto surfaces
  vec4 s = vec4( 0.0 ); float w = 0.0;
  for ( int x = -1; x <= 1; x ++ ) for ( int y = -1; y <= 1; y ++ ) for ( int z = -1; z <= 1; z ++ ) {
    vec4 n = texture( uA, ( q + vec3( x, y, z ) * uTex ).xzy ); float k = smoothstep( 0.002, 0.012, n.w ) / ( ( n.w + 0.03 ) * ( n.w + 0.03 ) ); s += n * k; w += k; } // biased to the darker side: walls must not glow indoors
  vec4 blur = w > 0.0 ? s / w : c;
  vec4 r = mix( blur, c, smoothstep( 0.003, 0.02, c.w ) );
  gl_FragColor = vec4( r.xyz * 0.5 + 0.5, r.w );
}`;
const BOUNCE = /* glsl */ `
precision highp sampler3D;
varying vec2 vUv; uniform sampler3D uA; uniform float uY; uniform vec3 uStep;
void main() { vec3 q = vec3( vUv.x, uY, vUv.y ); float s = 0.0, w = 0.0;
  for ( int i = -3; i <= 3; i ++ ) { float k = exp( - float( i * i ) * 0.16 ); s += texture( uA, ( q + uStep * float( i ) ).xzy ).r * k; w += k; }
  gl_FragColor = vec4( s / w ); }`;

export interface AmbientOptions { min: THREE.Vector3; size: THREE.Vector3; cell?: number; cellY?: number; directions?: number; minIndoor?: number; bounce?: number }

export class AmbientVolume {
  private vol: THREE.WebGL3DRenderTarget; private bnc: THREE.WebGL3DRenderTarget; private tmpB: THREE.WebGL3DRenderTarget;
  private depth: THREE.WebGLRenderTarget; private cam = new THREE.OrthographicCamera(); private dm = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  private acc: THREE.ShaderMaterial; private blur: THREE.ShaderMaterial; private lastSun = new THREE.Vector3();
  private nx: number; private ny: number; private nz: number;
  /** zenith depth map: lets rain and snow know what is roofed */
  readonly roofMatrix = new THREE.Matrix4(); roof: THREE.WebGLRenderTarget;

  constructor(private r: THREE.WebGLRenderer, private o: AmbientOptions) {
    const cell = o.cell ?? 1, cy = o.cellY ?? cell;
    this.nx = Math.min(256, Math.ceil(o.size.x / cell)); this.nz = Math.min(256, Math.ceil(o.size.z / cell)); this.ny = Math.min(48, Math.ceil(o.size.y / cy));
    const mk = (type: THREE.TextureDataType, fmt: THREE.PixelFormat = THREE.RGBAFormat) => {
      const t = new THREE.WebGL3DRenderTarget(this.nx, this.nz, this.ny, { type, format: fmt, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      t.texture.wrapR = THREE.ClampToEdgeWrapping; return t;
    };
    // the texture is indexed (x, z, y) in memory: slices are horizontal layers
    this.vol = mk(THREE.UnsignedByteType); this.bnc = mk(THREE.UnsignedByteType); this.tmpB = mk(THREE.UnsignedByteType);
    const d = new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.depth = new THREE.WebGLRenderTarget(1024, 1024, { depthTexture: d });
    const u = () => ({ uD: { value: d as THREE.Texture }, uM: { value: new THREE.Matrix4() }, uMin: { value: o.min }, uSize: { value: o.size }, uY: { value: 0 }, uW: { value: 1 }, uDir: { value: new THREE.Vector3() }, uTexel: { value: new THREE.Vector2(1 / this.nx, 1 / this.nz) } });
    this.acc = pass(ACC, u(), { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true });
    this.acc.vertexShader = VERT;
    this.blur = pass(BOUNCE, { uA: { value: null }, uY: { value: 0 }, uStep: { value: new THREE.Vector3() } });
    this.dm.colorWrite = false;
  }

  private renderDepth(scene: THREE.Scene, dir: THREE.Vector3, target = this.depth) {
    const { min, size } = this.o; const c = new THREE.Vector3().copy(size).multiplyScalar(0.5).add(min);
    const rad = Math.hypot(size.x, size.z) * 0.5 * 1.02, R = Math.max(rad, size.y);
    this.cam.left = -rad; this.cam.right = rad; this.cam.top = rad; this.cam.bottom = -rad; this.cam.near = 0; this.cam.far = R * 2 + 160;
    this.cam.up.set(0, Math.abs(dir.y) > 0.95 ? 0 : 1, Math.abs(dir.y) > 0.95 ? 1 : 0);
    this.cam.position.copy(c).addScaledVector(dir, R + 80); this.cam.lookAt(c); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(true);
    const old = scene.overrideMaterial, bg = scene.background; scene.overrideMaterial = this.dm; scene.background = null;
    this.r.setRenderTarget(target); this.r.clear(true, true, false); this.r.render(scene, this.cam);
    scene.overrideMaterial = old; scene.background = bg;
    return new THREE.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse);
  }

  /** `occluders` = scene containing only static shadow casters. */
  bake(occluders: THREE.Scene, yieldFn?: () => Promise<void>) { return this.bakeAsync(occluders, yieldFn); }

  private async bakeAsync(scene: THREE.Scene, y?: () => Promise<void>) {
    const r = this.r, N = this.o.directions ?? 40; const ac = r.autoClear; r.autoClear = false;
    const sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    const acc = new THREE.WebGL3DRenderTarget(this.nx, this.nz, this.ny, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const cc = r.getClearColor(new THREE.Color()).clone(), ca = r.getClearAlpha(); r.setClearColor(0, 0);
    for (let s = 0; s < this.ny; s++) { r.setRenderTarget(acc, s); r.clear(true, false, false); }
    const dir = new THREE.Vector3(); const U = this.acc.uniforms;
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N, phi = i * 2.399963, yy = 1 - t * 0.97, rr = Math.sqrt(1 - yy * yy);
      dir.set(Math.cos(phi) * rr, yy, Math.sin(phi) * rr);
      U.uM.value.copy(this.renderDepth(scene, dir)); U.uW.value = 1 / N; U.uDir.value.copy(dir);
      for (let s = 0; s < this.ny; s++) { U.uY.value = (s + 0.5) / this.ny; draw(r, this.acc, acc, s); }
      if (y && i % 4 === 3) await y();
    }
    const res = pass(RESOLVE, { uA: { value: acc.texture }, uY: { value: 0 }, uTex: { value: new THREE.Vector3(1 / this.nx, 1 / this.ny, 1 / this.nz) } });
    for (let s = 0; s < this.ny; s++) { res.uniforms.uY.value = (s + 0.5) / this.ny; draw(r, res, this.vol, s); }
    res.dispose(); acc.dispose();
    const d = new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter;
    this.roof ??= new THREE.WebGLRenderTarget(1024, 1024, { depthTexture: d });
    this.roofMatrix.copy(this.renderDepth(scene, new THREE.Vector3(0, 1, 0), this.roof));
    r.autoClear = ac; r.shadowMap.autoUpdate = sm; r.setClearColor(cc, ca); r.setRenderTarget(null);
    this.lastSun.set(9, 9, 9); this.bind();
  }

  /** Refresh the sunlight-bounce volume when the sun has moved enough. */
  updateSun(scene: THREE.Scene, sun: THREE.Vector3, force = false) {
    if (!force && this.lastSun.angleTo(sun) < 0.045) return false;
    this.lastSun.copy(sun); const r = this.r; const ac = r.autoClear, sm = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false;
    const d = sun.clone(); d.y = Math.max(d.y, 0.08); d.normalize();
    const U = this.acc.uniforms; U.uM.value.copy(this.renderDepth(scene, d)); U.uW.value = THREE.MathUtils.smoothstep(sun.y, -0.02, 0.06); U.uDir.value.set(1, 1, 1);
    const cc = r.getClearColor(new THREE.Color()).clone(), ca = r.getClearAlpha(); r.setClearColor(0, 0);
    for (let s = 0; s < this.ny; s++) { r.setRenderTarget(this.bnc, s); r.clear(true, false, false); U.uY.value = (s + 0.5) / this.ny; draw(r, this.acc, this.bnc, s); }
    r.setClearColor(cc, ca);
    const B = this.blur;
    const run = (src: THREE.WebGL3DRenderTarget, dst: THREE.WebGL3DRenderTarget, st: [number, number, number]) => {
      B.uniforms.uA.value = src.texture; B.uniforms.uStep.value.set(...st);
      for (let s = 0; s < this.ny; s++) { B.uniforms.uY.value = (s + 0.5) / this.ny; draw(r, B, dst, s); }
    };
    run(this.bnc, this.tmpB, [1 / this.nx, 0, 0]); run(this.tmpB, this.bnc, [0, 0, 1 / this.nz]); run(this.bnc, this.tmpB, [0, 1 / this.ny, 0]);
    [this.bnc, this.tmpB] = [this.tmpB, this.bnc]; G.uBounce.value = this.bnc.texture;
    r.autoClear = ac; r.shadowMap.autoUpdate = sm; r.setRenderTarget(null); return true;
  }

  bind() {
    G.uAmb.value = this.vol.texture; G.uBounce.value = this.bnc.texture; G.uAmbMin.value.copy(this.o.min);
    G.uAmbInv.value.set(1 / this.o.size.x, 1 / this.o.size.y, 1 / this.o.size.z);
    G.uAmbP.value.set(1, (this.o.cell ?? 1) * 0.6, this.o.minIndoor ?? 0.035, this.o.bounce ?? 0.35);
  }
  dispose() {
    G.uAmbP.value.x = 0; for (const t of [this.vol, this.bnc, this.tmpB, this.depth, this.roof]) t?.dispose();
    this.depth.depthTexture?.dispose(); this.acc.dispose(); this.blur.dispose(); this.dm.dispose();
  }
}
