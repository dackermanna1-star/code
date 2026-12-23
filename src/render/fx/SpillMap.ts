import * as THREE from 'three';
import { U } from '../shared';
import { MARK_W, MAX_CELLS, MAX_MARKS, type Fluids } from '../../sim/Fluids';

/** Height is stored as (y + 24) / 128 so spills on a bridge do not show on the street below. */
const VERT = /* glsl */ `
attribute vec4 a0,a1,a2,a3; uniform vec4 uR; uniform float uT; varying vec2 vQ; varying vec4 vF; varying vec3 vG; flat varying float vS;
void main(){
  float g=a1.w>0.?clamp((uT-a1.z)/a1.w,0.,1.):1.; g=g*(2.-g); float on=step(a1.z,uT)*step(.001,a1.x); if(a3.w>0.) on*=1.-smoothstep(a3.w-25.,a3.w,uT);
  vQ=position.xy*2.; vS=a2.w; vF=vec4(a2.xyz*g*on,(a0.z+24.)/128.); vG=vec3(a3.xy*g*on,0.);
  float c=cos(a0.w), s=sin(a0.w); vec2 q=vQ*a1.xy*mix(.5,1.,g), w=a0.xy+vec2(c,-s)*q.x+vec2(s,c)*q.y, n=((w-uR.xy)*uR.z)*2.-1.;
  gl_Position=on>0.?vec4(n,0.,1.):vec4(3.,3.,0.,1.); }`;
const FRAG = /* glsl */ `
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; varying vec2 vQ; varying vec4 vF; varying vec3 vG; flat varying float vS;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float blob(vec2 p,float r){ float d=dot(p,p)/(r*r); return d<1.?(1.-d)*(1.-d):0.; }
void main(){
  float k=floor(vS), sd=fract(vS), f=0.; float r=length(vQ);
  if(k<.5){ float a=atan(vQ.y,vQ.x); f=blob(vQ,1.-.13*(1.+sin(a*3.+sd*40.))*.5-.09*(1.+sin(a*7.+sd*91.))*.5); }
  else if(k<1.5){ f=blob(vQ,.5); for(int i=0;i<9;i++){ float fi=float(i), a=(fi+h1(sd*77.+fi))*.698, d=.5+.42*h1(sd*31.+fi*3.), q=.09+.13*h1(sd*13.+fi*7.); f=max(f,blob(vQ-vec2(cos(a),sin(a))*d,q)); vec2 e=vec2(cos(a),sin(a)); float t=clamp(dot(vQ,e),0.,d); f=max(f,.75*blob(vQ-e*t,q*.55)*step(.2,h1(sd*5.+fi))); } }
  else if(k<2.5){ float x=abs(vQ.x); f=.62*smoothstep(1.,.82,x)*smoothstep(1.,.55,abs(vQ.y))*(.62+.38*smoothstep(.1,.24,abs(fract(vQ.x*2.+.5)-.5))); }
  else f=blob(vQ,1.)*(.55+.9*h1(floor(vQ.x*5.)+floor(vQ.y*5.)*7.+sd*100.));
  if(f<=.002) discard; oA=vec4(vF.rgb*f,vF.a); oB=vec4(vG.xy*f,0.,0.); }`;

/**
 * A top-down picture of everything spilled near the camera, redrawn only when something changes.
 * The road shader reads it, so pools hug kerbs, slopes and potholes and share the road's own lighting and reflections.
 */
export class SpillMap {
  rt: THREE.WebGLRenderTarget | null = null; private scene = new THREE.Scene(); private cam = new THREE.Camera(); private mat: THREE.RawShaderMaterial | THREE.ShaderMaterial; private bufs: { b: THREE.InstancedInterleavedBuffer; g: THREE.InstancedBufferGeometry }[] = []; private range = 80; private px = 0; private cx = 1e9; private cz = 1e9; private ver = -1; private lastT = -1; private wait = 0; private empty = true;
  constructor(private f: Fluids) {
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT.replace(/attribute /g, 'in ').replace(/flat varying/g, 'flat out').replace(/varying/g, 'out'), fragmentShader: FRAG.replace(/flat varying/g, 'flat in').replace(/varying/g, 'in'), uniforms: { uR: { value: new THREE.Vector4() }, uT: { value: 0 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide });
    for (const [arr, n] of [[f.marks, MAX_MARKS], [f.cellMarks, MAX_CELLS]] as const) { const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.getAttribute('position')); const b = new THREE.InstancedInterleavedBuffer(arr, MARK_W, 1); b.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 4; i++) g.setAttribute('a' + i, new THREE.InterleavedBufferAttribute(b, 4, i * 4)); g.instanceCount = 0; const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.scene.add(m); this.bufs.push({ b, g }); void n; }
  }
  setQuality(px: number, range: number) { if (px === this.px) return; this.px = px; this.range = range; this.rt?.dispose(); const rt = (this.rt = new THREE.WebGLRenderTarget(px, px, { count: 2, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })); for (const t of rt.textures) { t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; } U.uSpA.value = rt.textures[0]; U.uSpB.value = rt.textures[1]; this.cx = 1e9; }
  /** x, z = the spot to centre on; t = world time being shown (earlier than now during a replay). */
  update(r: THREE.WebGLRenderer, x: number, z: number, t: number, rdt: number) {
    const f = this.f; if (!this.rt) return; if (!f.count && !f.cells) { U.uSpR.value.w = 0; if (!this.empty) { this.empty = true; this.ver = -1; } return; }
    const snap = (this.range / this.px) * 128, cx = Math.round(x / snap) * snap, cz = Math.round(z / snap) * snap; this.wait -= rdt; const moved = cx !== this.cx || cz !== this.cz, changed = f.version !== this.ver || t < this.lastT || (t !== this.lastT && this.lastT < f.growing); if (!moved && !(changed && this.wait <= 0)) return;
    this.wait = 1 / 24; this.cx = cx; this.cz = cz; this.ver = f.version; this.lastT = t; this.empty = false; const [A, B] = this.bufs; const up = (q: { b: THREE.InstancedInterleavedBuffer }, lo: number, hi: number) => { if (hi < lo) return; q.b.clearUpdateRanges(); q.b.addUpdateRange(lo * MARK_W, (hi - lo + 1) * MARK_W); q.b.needsUpdate = true; }; up(A, f.markLo, f.markHi); up(B, f.cellLo, f.cellHi); f.markLo = MAX_MARKS; f.markHi = -1; f.cellLo = MAX_CELLS; f.cellHi = -1; A.g.instanceCount = f.count; B.g.instanceCount = f.cellTop;
    const u = (this.mat as THREE.ShaderMaterial).uniforms; u.uR.value.set(cx - this.range / 2, cz - this.range / 2, 1 / this.range, 1); u.uT.value = t; const old = r.getRenderTarget(), auto = r.autoClear, sh = r.shadowMap.autoUpdate, ca = r.getClearAlpha(), cc = r.getClearColor(new THREE.Color()).clone(); r.shadowMap.autoUpdate = false; r.autoClear = false; r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(true, false, false); r.render(this.scene, this.cam); r.setRenderTarget(old); r.setClearColor(cc, ca); r.autoClear = auto; r.shadowMap.autoUpdate = sh; U.uSpR.value.copy(u.uR.value);
  }
}
