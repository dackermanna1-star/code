// Splinters of glass. A pane comes down as a hundred pieces that are thrown once; how they fly, turn,
// hop and come to lie is worked out in the vertex shader, so they cost nothing afterwards.
import * as THREE from 'three';
import { surface, shared } from '../render/surface.js';
import { V } from '../render/pass.js';
import { rand, gauss, clamp } from '../core/math.js';

const CAP = 3600, RIM = 6;
const DECL = /* glsl */ `in vec4 s0, s1, s2, s3; uniform float uTimeP;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
// corners: slivers, triangles and crooked quads
vec2 cor(float i, float sd) { i = mod(i, 6.0); float a = (i + (h1(sd + i * 3.7) - 0.5) * 0.9) * 1.0472, r = 0.34 + 0.66 * h1(sd * 1.7 + i * 5.3); return vec2(cos(a), sin(a)) * r; }
vec2 rim(float i, float sd) { float m = h1(sd * 2.3 + 9.0); vec2 p = m < 0.55 ? (mod(i, 2.0) > 0.5 ? 0.5 * (cor(i - 1.0, sd) + cor(i + 1.0, sd)) : cor(i, sd)) : m < 0.85 ? (i == 1.0 ? 0.5 * (cor(0.0, sd) + cor(2.0, sd)) : i == 4.0 ? 0.5 * (cor(3.0, sd) + cor(5.0, sd)) : cor(i, sd)) : cor(i, sd); p.x *= 0.45 + 0.55 * h1(sd + 21.0); return p; }
vec3 turn(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
// s0 centre and birth, s1 velocity and size, s2 axis and spin, s3 floor, seed, plane, lift
void shard(float now, out vec3 P, out vec3 U, out vec3 W) {
  float t = max(0.0, now - s0.w), g = 9.8, y0 = s0.y - s3.x, tl = (s1.y + sqrt(max(0.0, s1.y * s1.y + 2.0 * g * y0))) / g, sd = s3.y, vb = 0.35 + 1.25 * h1(sd + 3.0), th = 2.0 * vb / g, u = max(0.0, t - tl), f = min(t, tl);
  P = vec3(s0.x + s1.x * f, s0.y + s1.y * f - 0.5 * g * f * f, s0.z + s1.z * f); if (t > tl) { float u2 = u - th, v2 = vb * 0.4; P.y = s3.x + 0.0025 + s3.w + max(0.0, u < th ? vb * u - 0.5 * g * u * u : v2 * u2 - 0.5 * g * u2 * u2); P.xz += s1.xz * 0.42 * (1.0 - exp(-5.0 * u)) / 5.0 + (vec2(h1(sd), h1(sd + 1.0)) - 0.5) * 0.9 * (1.0 - exp(-4.0 * u)) / 4.0; }
  float a = s2.w * min(t, tl + th), r0 = h1(sd + 5.0) * 6.283, q = h1(sd + 7.0) * 6.283, k = smoothstep(0.0, th * 1.5, u); vec3 e = s3.z > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0), U0 = e * cos(r0) + vec3(0.0, sin(r0), 0.0), W0 = -e * sin(r0) + vec3(0.0, cos(r0), 0.0);
  vec2 tilt = (vec2(h1(sd + 11.0), h1(sd + 13.0)) - 0.5) * 0.16; vec3 U1 = normalize(vec3(cos(q), tilt.x, sin(q))), W1 = normalize(vec3(-sin(q), tilt.y, cos(q))); U = normalize(mix(turn(U0, s2.xyz, a), U1, k) + 1e-4); W = mix(turn(W0, s2.xyz, a), W1, k); W = normalize(W - U * dot(U, W) + 1e-4); }`;
const WORLD = /* glsl */ `{ vec3 P, U, W, P2, U2, W2; shard(uTime, P, U, W); shard(uTimeP, P2, U2, W2); vec2 c = position.z < 0.0 ? vec2(0.0) : rim(position.z, s3.y) * s1.w; if (uTime < s0.w) c = vec2(0.0);
  w = vec4(P + U * c.x + W * c.y, 1.0); wp = vec4(P2 + U2 * c.x + W2 * c.y, 1.0); n = normalize(cross(U, W)); vL = vec3(s3.y, uTime - s0.w, s1.w); }`;

export class Shards {
  constructor(R) {
    this.R = R; const g = (this.geo = new THREE.InstancedBufferGeometry()), P = [0, 0, -1], N = [0, 1, 0], U = [0, 0], I = []; for (let i = 0; i < RIM; i++) { const a = (i / RIM) * 6.2832; P.push(Math.cos(a), Math.sin(a), i); N.push(0, 1, 0); U.push(1, 0); I.push(0, 1 + i, 1 + ((i + 1) % RIM)); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); this.a = ['s0', 's1', 's2', 's3'].map((k) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; }); g.instanceCount = 0; this.n = 0;
    // clear in the middle, bright at the broken edge; a piece turns white for as long as it mirrors the ceiling
    this.mat = surface({ name: 'shards', side: THREE.DoubleSide, rough: [0, 0.05], defines: { VWORLD: 1 }, uniforms: { uTimeP: V(0) }, code: { vdecl: DECL, vworld: WORLD, fsurf: '{ vec3 vw = normalize(cameraPosition - vP), rf = reflect(-vw, Ng); float h = fract(vL.x * 7.31), fw = max(fwidth(vUv.x), 1e-4), bw = clamp(0.0045 / vL.z, 0.03, 0.9), ed = smoothstep(1.0 - bw - fw, 1.0 - bw + fw * 0.2, vUv.x), tiny = step(vL.z, 0.024), gl = smoothstep(0.35 + 0.4 * h, 0.75 + 0.3 * h, abs(rf.y)), cov = max(max(ed * 0.92, tiny), 0.10 + 0.55 * gl * (vL.y > 1.8 ? 0.45 : 1.0)); if (cov < fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(uTime * 7.13) * vec2(47.0, 17.0), vec2(0.06711056, 0.00583715))))) discard; alb = mix(vec3(0.10, 0.125, 0.115), vec3(0.46, 0.60, 0.54), max(ed, tiny * (0.35 + 0.65 * h))); rough = 0.05; nx *= 0.0; metal = 0.0; }' } });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; R.scene.add(this.mesh);
  }
  clear() { this.n = 0; this.geo.instanceCount = 0; }
  put(x, y, z, vx, vy, vz, size, spin, floor, alongX, delay = 0) {
    const i = this.n % CAP, [a, b, c, d] = this.a.map((q) => q.array), k = i * 4; this.n++; const ax = gauss(), ay = gauss() * 0.4, az = gauss(), l = Math.hypot(ax, ay, az) || 1;
    a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = this.R.time + delay; b[k] = vx; b[k + 1] = vy; b[k + 2] = vz; b[k + 3] = size; c[k] = ax / l; c[k + 1] = ay / l; c[k + 2] = az / l; c[k + 3] = spin; d[k] = floor; d[k + 1] = Math.random() * 60; d[k + 2] = alongX ? 1 : 0; d[k + 3] = Math.random() * 0.004; this.dirty = true;
  }
  // a whole pane: q = {x, y, z, hu, hv, alongX}, hit at (hx, hy, hz) by something going dir
  pane(q, hx, hy, hz, dir, force = 1, floor = 0) {
    const area = q.hu * q.hv * 4, n = clamp(Math.round(area * 74), 30, 220), s = Math.sqrt(area / n), m = Math.round(n * 0.8); for (let i = 0; i < n + m; i++) { const u = rand(-q.hu, q.hu), v = rand(-q.hv, q.hv), x = q.x + (q.alongX ? u : 0), z = q.z + (q.alongX ? 0 : u), y = q.y + v, d = Math.hypot(x - hx, y - hy, z - hz), k = force * Math.exp(-d * 1.5), o = rand(-0.35, 0.35); const e = q.alongX ? [gauss() * 0.25, o] : [o, gauss() * 0.25]; this.put(x, y, z, dir[0] * k * rand(1.2, 5) + e[0], dir[1] * k * 2 + rand(-0.4, 0.3) + k * rand(0, 1.2), dir[2] * k * rand(1.2, 5) + e[1], i < n ? s * rand(0.5, 1.5) * (Math.random() < 0.12 ? 1.5 : 1) : rand(0.006, 0.02), rand(-7, 7) * (0.4 + k), floor, q.alongX, Math.min(0.16, d * 0.045) * rand(0.6, 1.2)); }
  }
  burst(x, y, z, n, size, v, floor = 0, dir = null) { for (let i = 0; i < n; i++) { const a = rand(0, 6.283), e = rand(-0.3, 1), k = v * rand(0.3, 1); this.put(x + gauss() * 0.03, y + gauss() * 0.03, z + gauss() * 0.03, Math.cos(a) * k + (dir ? dir[0] * v : 0), e * k + (dir ? dir[1] * v : 0), Math.sin(a) * k + (dir ? dir[2] * v : 0), size * rand(0.4, 1.3), rand(-14, 14), floor, chance2()); } }
  frame() { this.mat.uniforms.uTimeP.value = shared.uTime.value; if (this.dirty) { for (const b of this.a) b.needsUpdate = true; this.geo.instanceCount = Math.min(this.n, CAP); this.dirty = false; } }
}
const chance2 = () => Math.random() < 0.5;
