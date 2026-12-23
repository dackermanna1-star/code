import * as THREE from 'three';
import { material, type UniformMap } from './gfx';
import { HEAD } from './glsl';
import { GBUF_OUT, SURFACE } from './surface.glsl';

const VS = /* glsl */ `
${HEAD}
uniform sampler2D uGroundH, uGroundM; uniform float uCell; uniform vec4 uShock[4]; uniform float uShockK[4];
uniform sampler3D uNoise;
in vec3 aBlade; // across, height 0..1, blade number
out vec3 vW, vN, vC;
void main() {
  vec2 id = vec2(float(gl_InstanceID % ROW), float(gl_InstanceID / ROW)) - float(ROW / 2) + floor(uCam.xz / uCell); vec3 r = hash31(dot(id, vec2(1.0, 317.0)) + 1000.0), q = hash31(dot(id, vec2(53.0, 1.0)) + aBlade.z * 7.7 + 400.0);
  vec2 xz = (id + r.xy) * uCell, uv = (xz + 48.0) / 96.0; vec4 m = textureLod(uGroundM, uv, 0.0); float d = distance(xz, uCam.xz), R = uCell * float(ROW / 2);
  float clump = textureLod(uNoise, vec3(xz * 0.13, 0.7), 0.0).r, grow = smoothstep(0.32, 0.7, m.g + (clump - 0.5) * 0.7 + (r.z - 0.5) * 0.3) * (1.0 - smoothstep(0.0, 0.2, m.b)) * (1.0 - smoothstep(0.1, 0.4, m.r)) * m.a, keep = smoothstep(R, R * 0.62, d + r.z * R * 0.2);
  if (grow * keep < 0.06 || abs(uv.x - 0.5) > 0.499 || abs(uv.y - 0.5) > 0.499) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float h = mix(0.07, 0.3, q.x * q.x) * (0.5 + 0.8 * clump) * grow * keep, a = q.y * 6.2832, w = 0.0075 * (0.7 + q.z) * (1.0 + d * 0.12), t = aBlade.y; vec2 dir = vec2(cos(a), sin(a)), side = vec2(-dir.y, dir.x);
  vec3 p = vec3(xz.x, 0.0, xz.y) + vec3(q.x - 0.5, 0.0, q.z - 0.5) * uCell; p.y = textureLod(uGroundH, (p.xz + 48.0) / 96.0, 0.0).r - 0.01;
  float s = uTime * 1.7 + p.x * 0.35 + p.z * 0.27, gust = 0.5 + 0.5 * sin(s) * sin(s * 0.37 + 1.3); vec2 lean = dir * (0.25 + 0.5 * q.z) + uWind.xz * 0.24 * (gust + 0.25 * sin(s * 3.7 + q.x * 6.0));
  // Blast fronts flatten the blades as they pass.
  for (int i = 0; i < 4; i++) if (uShockK[i] > 0.0) { vec2 e = p.xz - uShock[i].xz; float l = length(e) + 0.1; lean += e / l * 5.0 * smoothstep(16.0, 0.0, l) * smoothstep(0.0, 1.5, uShock[i].w - l) * exp(-max(uShock[i].w - l, 0.0) * 0.02); }
  lean *= min(1.0, 1.4 / max(length(lean), 0.01)); float up = 1.0 / sqrt(1.0 + dot(lean, lean) * t * t);
  vec3 o = vec3(lean.x * t * t * up, t * up, lean.y * t * t * up) * h; p += o + vec3(side.x, 0.0, side.y) * aBlade.x * w * (1.0 - t * t * 0.9);
  vW = p; vN = normalize(vec3(lean.x * 0.5 + side.x * aBlade.x * 0.6, 1.2, lean.y * 0.5 + side.y * aBlade.x * 0.6)); vec3 dry = vec3(0.23, 0.19, 0.075), green = vec3(0.07, 0.115, 0.024);
  vC = mix(green, dry, saturate(q.z * 0.6 + (clump - 0.5) * 1.1)) * mix(0.35, 1.3, t); gl_Position = uViewProj * vec4(p, 1.0);
}`;
const FS = /* glsl */ `
${HEAD}
${SURFACE}
${GBUF_OUT}
in vec3 vW, vN, vC;
void main() { vec3 c = vC; float rough = 0.75, metal = 0.0, heat = 0.0; applyFire(c, rough, metal, heat, sootAt(vW, vec3(0.0)), 0.0, 0.0, vW, 0.5); writeG(c, 0.0, normalize(vN), rough, 0.85, 0.0, CLASS_THIN, vec2(0.0)); }`;

/** Instanced grass blades that follow the camera; position, height and colour come from hashes and the ground maps. */
export class Grass {
  readonly mesh: THREE.Mesh;
  constructor(uniforms: UniformMap, height: THREE.Texture, mask: THREE.Texture, row: number, cell: number) {
    const v: number[] = [],
      idx: number[] = [],
      blades = 4,
      seg = 3;
    for (let b = 0; b < blades; b++)
      for (let s = 0; s <= seg; s++) {
        const t = s / seg,
          o = v.length / 3;
        if (s < seg) {
          v.push(-1, t, b, 1, t, b);
          if (s < seg - 1) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
          else idx.push(o, o + 1, o + 2);
        } else v.push(0, 1, b);
      }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('aBlade', new THREE.BufferAttribute(new Float32Array(v), 3));
    g.setIndex(idx);
    g.instanceCount = row * row;
    this.mesh = new THREE.Mesh(
      g,
      material(
        'grass',
        VS,
        FS,
        { ...uniforms, uGroundH: { value: height }, uGroundM: { value: mask }, uCell: { value: cell } },
        { side: THREE.DoubleSide, defines: { ROW: row } },
      ),
    );
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
  }
}
