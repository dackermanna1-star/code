import * as THREE from 'three';
import { layer } from '../shared/layers';
import { BONES } from '../shared/hand';
import { material, type UniformMap } from '../render/gfx';
import { HEAD, SQUEEZE } from '../render/glsl';
import type { MeshData } from '../render/meshkit';
import { GBUF_OUT, SURFACE } from '../render/surface.glsl';
import { handGeometry, HandRig } from './hands';

const NODES = 16;
const PLACE = /* glsl */ `
uniform mat4 uCamW, uCamWOld; uniform float uZoom;
out vec3 vN, vR, vRn; out vec4 vCur, vOld; out float vDepth;
void place(vec3 v, vec3 old, vec3 n) {
  v.xy *= uZoom; old.xy *= uZoom; vDepth = -v.z; vec3 w = (uCamW * vec4(v * ${SQUEEZE}, 1.0)).xyz, o = (uCamWOld * vec4(old * ${SQUEEZE}, 1.0)).xyz; vN = mat3(uCamW) * n;
  gl_Position = uViewProj * vec4(w, 1.0); vCur = uPrevViewProj * vec4(w, 1.0); vOld = uPrevViewProj * vec4(o, 1.0);
}`;
const MOTION = 'vCur.w > 0.01 && vOld.w > 0.01 ? (vOld.xy / vOld.w - vCur.xy / vCur.w) * 0.5 : vec2(0.0)';

const GUN_VS = /* glsl */ `
${HEAD}
in vec3 aPos, aNrm; in vec2 aUv; in float aLayer, aNode; in vec4 aTint;
uniform mat4 uNode[${NODES}], uNodeOld[${NODES}];
flat out float vLayer; out vec2 vUv; out vec4 vTint;
${PLACE}
void main() { int k = int(aNode + 0.5); vR = aPos; vRn = aNrm; vLayer = aLayer; vUv = aUv; vTint = aTint * 2.0; place((uNode[k] * vec4(aPos, 1.0)).xyz, (uNodeOld[k] * vec4(aPos, 1.0)).xyz, mat3(uNode[k]) * aNrm); }`;
export const GUN_FS = /* glsl */ `
${HEAD}
${SURFACE}
${GBUF_OUT}
#ifndef HELD_CLASS
#define HELD_CLASS CLASS_HANDS
#endif
in vec3 vN, vR, vRn; in vec4 vCur, vOld; in float vDepth; flat in float vLayer; in vec2 vUv; in vec4 vTint;
uniform float uDirt;
#ifdef BLADE
flat in vec2 vCut; /* where the portal ends it, how far it has turned into light */
#endif
void main() {
  vec3 N = normalize(vN), c; float rough, metal = 0.0, ao = 1.0, shine = 0.0;
#ifdef BLADE
  // What is still behind the portal does not exist yet.
  if (vR.z > vCut.x) discard;
  shine = 0.95 * smoothstep(0.05, 0.0, vCut.x - vR.z);
  if (vCut.y > 0.0) { float k = textureLod(uNoise, vR * vec3(2.2, 2.2, 1.1), 0.0).g - mix(0.12, 0.92, vCut.y); if (k < 0.0) discard; shine = max(shine, smoothstep(0.09, 0.0, k)); }
#endif
  // Rounded edges have strongly curved normals: that is where finish wears off.
  float curve = length(fwidth(vRn)) / max(length(fwidth(vR)), 1e-6);
  vec4 n1 = textureLod(uNoise, vR * 1.9, 0.0), n2 = textureLod(uNoise, vR * 11.0, 0.0), n3 = textureLod(uNoise, vR * 37.0 + 0.2, 0.0);
  if (vLayer < 199.5) {
    vec2 uv = vUv * 3.0; Tex t = fetchLayer(vLayer, uv, dFdx(uv), dFdy(uv)); c = t.c * vTint.rgb; rough = clamp(t.rough * vTint.a, 0.05, 1.0); metal = t.metal; ao = t.ao;
    vec3 p1 = dFdx(vR), p2 = dFdy(vR); vec2 u1 = dFdx(uv), u2 = dFdy(uv); vec3 T = normalize(p1 * u2.y - p2 * u1.y + 1e-7), B = normalize(p2 * u1.x - p1 * u2.x + 1e-7), n = normalize(T * t.n.x * 0.6 + B * t.n.y * 0.6 + normalize(vRn)); N = normalize(N + (n - normalize(vRn)) * 0.7);
  } else {
    c = vTint.rgb * vTint.rgb * 0.25; rough = vTint.a; float fine = (n3.g - 0.5) * 0.10 + (n2.g - 0.5) * 0.12;
    // Handling: oily patches, fine scratches along the bore.
    float scratch = smoothstep(0.62, 0.7, textureLod(uNoise, vR * vec3(60.0, 60.0, 3.5), 0.0).b) * smoothstep(0.45, 0.7, n1.r); rough = clamp(rough + fine + (n1.g - 0.5) * 0.16, 0.05, 1.0);
    if (vLayer < 201.5) {
      metal = vLayer > 200.5 ? 1.0 : 0.0; float w = smoothstep(130.0, 420.0, curve + (n2.r - 0.5) * 320.0 + (n1.b - 0.5) * 240.0); w = max(w * 0.85, scratch * 0.5) * smoothstep(0.02, 0.05, vTint.a);
      #ifdef BLADE
      w = 0.0;
      #endif
      c = mix(c * (0.86 + 0.28 * n2.g), metal > 0.5 ? vec3(0.42, 0.41, 0.4) : vec3(0.27, 0.27, 0.265), w); metal = max(metal, w); rough = mix(rough, 0.34, w);
    } else if (rough > 0.25) { c *= 0.85 + 0.3 * n2.g; c += 0.02 * smoothstep(140.0, 420.0, curve + (n2.r - 0.5) * 300.0) * luma(c) / (luma(c) + 0.02); N = normalize(N + (n3.rgb - 0.5) * 0.05); }
  }
  // Dust and powder residue settle in recesses.
  float grime = smoothstep(0.45, 0.8, n1.g + (n2.b - 0.5) * 0.5) * uDirt; c = mix(c, vec3(0.13, 0.11, 0.085), grime * 0.35); rough = mix(rough, 0.85, grime * 0.5); metal *= 1.0 - grime * 0.4;
  if (!gl_FrontFacing) N = -N;
  writeG(c, metal, N, rough, ao, shine, HELD_CLASS, ${MOTION});
}`;

const HAND_VS = /* glsl */ `
${HEAD}
in vec4 aPos; in vec3 aNrm; in vec4 aSkin;
uniform mat4 uBone[${BONES}], uBoneOld[${BONES}];
flat out float vPart; out float vAo;
${PLACE}
void main() {
  vec3 p = aPos.xyz * (0.5 / 32767.0); int a = int(aSkin.x + 0.5), b = int(aSkin.y + 0.5); float w = aSkin.z / 255.0; mat4 m = uBone[a] * (1.0 - w) + uBone[b] * w, o = uBoneOld[a] * (1.0 - w) + uBoneOld[b] * w;
  vR = p; vRn = aNrm; vPart = aPos.w; vAo = aSkin.w / 255.0; place((m * vec4(p, 1.0)).xyz, (o * vec4(p, 1.0)).xyz, normalize(mat3(m) * aNrm));
}`;
const HAND_FS = /* glsl */ `
${HEAD}
${SURFACE}
${GBUF_OUT}
in vec3 vN, vR, vRn; in vec4 vCur, vOld; in float vDepth, vAo; flat in float vPart;
Tex tri(float code, vec3 p, vec3 n, float s) {
  vec3 w = pow(abs(n), vec3(5.0)); w /= w.x + w.y + w.z; vec3 q = p * s; Tex a = fetchLayer(code, q.zy, dFdx(q.zy), dFdy(q.zy)), b = fetchLayer(code, q.xz, dFdx(q.xz), dFdy(q.xz)), c = fetchLayer(code, q.xy, dFdx(q.xy), dFdy(q.xy)), t;
  t.c = a.c * w.x + b.c * w.y + c.c * w.z; t.h = a.h * w.x + b.h * w.y + c.h * w.z; t.ao = a.ao * w.x + b.ao * w.y + c.ao * w.z; t.rough = a.rough * w.x + b.rough * w.y + c.rough * w.z; t.n = vec3(0.0, a.n.y, a.n.x) * w.x + vec3(b.n.x, 0.0, b.n.y) * w.y + vec3(c.n.x, c.n.y, 0.0) * w.z; return t;
}
void main() {
  vec3 n = normalize(vRn), N = normalize(vN), c, bump; float rough, ao = vAo; vec4 n1 = textureLod(uNoise, vR * 2.1, 0.0), n2 = textureLod(uNoise, vR * 13.0, 0.0);
  if (vPart < 0.5) {
    // Leather palm and fingertips, woven back.
    float tip = smoothstep(-0.158, -0.166, vR.z + abs(vR.x) * 0.25), side = -n.y - 0.12 + tip * 1.2 + (n2.g - 0.5) * 0.04, palm = smoothstep(-0.03, 0.03, side); Tex l = tri(LEATHER, vR, n, 7.0), f = tri(FABRIC, vR, n, 9.0);
    c = mix(f.c / max(luma(f.c), 0.02) * vec3(0.115, 0.104, 0.076) * (0.5 + 0.95 * f.h), vec3(0.155, 0.1, 0.06) * (0.42 + 1.05 * l.h) * (0.72 + 0.5 * n2.g), palm); bump = mix(f.n, l.n * 1.3, palm); rough = mix(0.94, 0.62 + 0.3 * l.rough, palm);
    // Creased and rubbed darker at the fingertips.
    c *= mix(1.0, 0.62, tip * (0.4 + 0.6 * n1.b));
    // Double row of stitches along the seam.
    float along = vR.z * 420.0 + vR.x * 160.0; for (int i = 0; i < 2; i++) { float d = abs(side - 0.075 - float(i) * 0.075); float st = smoothstep(0.018, 0.008, d) * smoothstep(0.25, 0.4, abs(fract(along) - 0.5)); c = mix(c, vec3(0.3, 0.26, 0.18), st * 0.8); }
    ao *= 1.0 - 0.35 * smoothstep(0.035, 0.0, abs(side)); c *= mix(1.0, 0.72, smoothstep(0.55, 0.75, n1.g));
  } else if (vPart < 1.5) { c = vec3(0.017) * (0.8 + 0.5 * n2.g); rough = 0.5 + 0.2 * n2.r; bump = (n2.rgb - 0.5) * 0.12; c += 0.02 * smoothstep(0.6, 0.8, n2.b); }
  else if (vPart < 2.5) { Tex f = tri(FABRIC, vR, n, 14.0); c = vec3(0.022, 0.021, 0.019) * (0.6 + 0.9 * f.h); rough = 0.9; bump = f.n; }
  else {
    // Printed field jacket.
    Tex f = tri(FABRIC, vR, n, 5.0); float a = textureLod(uNoise, vR * vec3(1.3, 1.3, 0.8) + 0.1, 0.0).g, b = textureLod(uNoise, vR * vec3(1.9, 1.9, 1.1) + 0.6, 0.0).g; vec3 p = vec3(0.15, 0.135, 0.086); p = mix(p, vec3(0.078, 0.088, 0.045), smoothstep(0.5, 0.54, a)); p = mix(p, vec3(0.07, 0.05, 0.032), smoothstep(0.6, 0.63, b));
    c = p * (0.55 + 0.9 * f.h); rough = 0.95; bump = f.n; if (vR.z < 0.0655) ao *= 0.8;
  }
  N = normalize(N + bump * 0.35); c = mix(c, vec3(0.13, 0.11, 0.085), smoothstep(0.5, 0.85, n1.r + (n2.b - 0.5) * 0.4) * 0.28);
  writeG(c, 0.0, N, rough, ao, 0.0, CLASS_HANDS, ${MOTION});
}`;

const identity = (n: number): THREE.Matrix4[] => Array.from({ length: n }, () => new THREE.Matrix4());

/** One held object made of rigid parts. */
export class HeldModel {
  readonly mesh: THREE.Mesh;
  readonly nodes = identity(NODES);
  private readonly old = identity(NODES);
  private fresh = true;
  constructor(m: MeshData, uniforms: UniformMap, place: UniformMap) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('aPos', new THREE.BufferAttribute(m.pos, 3));
    g.setAttribute('aNrm', new THREE.BufferAttribute(m.nrm, 3));
    g.setAttribute('aUv', new THREE.BufferAttribute(m.uv, 2));
    g.setAttribute('aLayer', new THREE.BufferAttribute(m.layer, 1));
    g.setAttribute('aTint', new THREE.BufferAttribute(m.tint, 4, true));
    g.setAttribute('aNode', new THREE.BufferAttribute(new Float32Array(m.node!), 1));
    g.setIndex(new THREE.BufferAttribute(m.idx, 1));
    this.mesh = new THREE.Mesh(
      g,
      material(
        'held',
        GUN_VS,
        GUN_FS,
        { ...uniforms, ...place, uNode: { value: this.nodes }, uNodeOld: { value: this.old }, uDirt: { value: 1 } },
        { side: THREE.DoubleSide },
      ),
    );
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
  }
  show(on: boolean): void {
    if (on && !this.mesh.visible) this.fresh = true;
    this.mesh.visible = on;
  }
  /** Call after the nodes were set for this frame. */
  settle(): void {
    if (this.fresh) {
      this.fresh = false;
      this.keep();
    }
  }
  keep(): void {
    this.nodes.forEach((m, i) => this.old[i]!.copy(m));
  }
}

/** Everything drawn attached to the camera: two gloved arms and the current weapon. */
export class ViewModel {
  readonly group = new THREE.Group();
  readonly right = new HandRig();
  readonly left = new HandRig();
  private readonly old = [identity(BONES), identity(BONES)];
  private readonly hands: THREE.Mesh[];
  readonly models: HeldModel[] = [];
  private readonly place = {
    uCamW: { value: new THREE.Matrix4() },
    uCamWOld: { value: new THREE.Matrix4() },
    uZoom: { value: 1 },
  };
  private fresh = true;

  constructor(
    bin: ArrayBuffer,
    private readonly uniforms: UniformMap,
  ) {
    const g = handGeometry(bin),
      code = (id: string): string => `${layer(id)}.0`;
    this.hands = [this.right, this.left].map((rig, i) => {
      const m = new THREE.Mesh(
        g,
        material(
          'hand',
          HAND_VS,
          HAND_FS,
          { ...uniforms, ...this.place, uBone: { value: rig.bones }, uBoneOld: { value: this.old[i] } },
          { side: i ? THREE.BackSide : THREE.FrontSide, defines: { LEATHER: code('leather'), FABRIC: code('cloth') } },
        ),
      );
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      this.group.add(m);
      return m;
    });
  }
  add(m: MeshData): HeldModel {
    const h = new HeldModel(m, this.uniforms, this.place);
    this.models.push(h);
    this.group.add(h.mesh);
    return h;
  }
  showHands(right: boolean, left: boolean): void {
    this.hands[0]!.visible = right;
    this.hands[1]!.visible = left;
  }
  /** Upload camera and matrices. `fov`: vertical field of view the weapon is posed for, degrees. */
  update(cam: THREE.PerspectiveCamera, fov: number): void {
    cam.updateMatrixWorld();
    this.place.uCamW.value.copy(cam.matrixWorld);
    this.place.uZoom.value = Math.tan((cam.fov * Math.PI) / 360) / Math.tan((fov * Math.PI) / 360);
    if (this.fresh) {
      this.fresh = false;
      this.keep(cam);
    }
    for (const m of this.models) if (m.mesh.visible) m.settle();
  }
  /** Remember this frame for motion vectors. Call after rendering. */
  keep(cam: THREE.PerspectiveCamera): void {
    this.place.uCamWOld.value.copy(cam.matrixWorld);
    [this.right, this.left].forEach((r, i) => r.bones.forEach((b, k) => this.old[i]![k]!.copy(b)));
    for (const m of this.models) if (m.mesh.visible) m.keep();
  }
}
