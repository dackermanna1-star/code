// Blood, sweat, spit, dust and splashes: ballistic droplets that land on the
// floor (and on the other fighter) and stay there.
import * as THREE from 'three';
import { type V3 } from '../core/math.ts';
import { type Venue } from './venue.ts';

interface Drop { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; t: number; kind: number }
const N = 900;
export class Fx {
  mesh: THREE.InstancedMesh; dust: THREE.InstancedMesh; private d: Drop[] = []; private puffs: { x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; t: number; life: number }[] = []; gore = 1;
  onBody: ((d: Drop) => boolean) | null = null;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private s = new THREE.Vector3(); private c = new THREE.Color();
  constructor(private venue: Venue) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .12, clearcoat: .5 }), N); this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.castShadow = false; venue.scene.add(this.mesh);
    this.dust = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { col: { value: new THREE.Color(venue.arena.id === 'barn' ? 0xb8935c : venue.arena.id === 'cistern' ? 0x9fb0b4 : 0x9fb0c4) } }, vertexShader: 'varying vec2 u; varying float a; void main(){u=uv-.5; vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float s=length(instanceMatrix[0].xyz); a=length(instanceMatrix[1].xyz)/max(s,1e-4); c.xy+=position.xy*s; gl_Position=projectionMatrix*c;}', fragmentShader: 'uniform vec3 col; varying vec2 u; varying float a; void main(){float d=length(u)*2.; gl_FragColor=vec4(col,a*.3*smoothstep(1.,.0,d));}' }), 120); this.dust.frustumCulled = false; this.dust.count = 0; venue.scene.add(this.dust);
  }
  spray(p: V3, dir: V3, n: number, speed: number, spread: number, r: number, kind = 0) {
    if (kind === 0) n = Math.round(n * this.gore); for (let i = 0; i < n && this.d.length < N; i++) { const k = .3 + Math.random() * .9, g = () => (Math.random() - .5) * 2 * spread; this.d.push({ x: p[0], y: p[1], z: p[2], vx: (dir[0] + g()) * speed * k, vy: (dir[1] + g() + .25) * speed * k, vz: (dir[2] + g()) * speed * k, r: r * (.35 + Math.random() * Math.random() * 1.1), t: 0, kind }); }
  }
  drip(p: V3) { if (this.gore > 0 && this.d.length < N) this.d.push({ x: p[0], y: p[1], z: p[2], vx: 0, vy: 0, vz: 0, r: .0038, t: 0, kind: 0 }); }
  puff(p: V3, n: number, s: number) { for (let i = 0; i < n && this.puffs.length < 120; i++) { const a = Math.random() * 6.28; this.puffs.push({ x: p[0], y: Math.max(.03, p[1]), z: p[2], vx: Math.cos(a) * s * 1.4, vy: .12 + Math.random() * .3 * s, vz: Math.sin(a) * s * 1.4, s: .1 + Math.random() * .16, t: 0, life: .5 + Math.random() * .7 }); } if (this.venue.arena.id !== 'barn') this.spray([p[0], .02, p[2]], [0, .8, 0], Math.round(n * 2.5 * s), 1.1, .8, .0035, 1); }
  update(dt: number) {
    let n = 0; const L = this.d; for (let i = L.length - 1; i >= 0; i--) {
      const d = L[i]; d.t += dt; d.vy -= 9.81 * dt; const k = 1 - dt * .5; d.vx *= k; d.vz *= k; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y < d.r * .5 || d.t > 3) { if (d.kind === 0 && d.y < .2) this.venue.splat(d.x, d.z, d.r * 2.6, d.vx, d.vz); L[i] = L[L.length - 1]; L.pop(); continue; }
      if (d.kind === 0 && d.t > .05 && this.onBody && this.onBody(d)) { L[i] = L[L.length - 1]; L.pop(); }
    }
    for (const d of L) { const sp = Math.hypot(d.vx, d.vy, d.vz); this.v.set(d.vx, d.vy, d.vz).normalize(); this.q.setFromUnitVectors(Y, this.v); this.m.compose(this.s.set(d.x, d.y, d.z), this.q, new THREE.Vector3(d.r * .8, d.r * (1 + Math.min(4, sp * .5)), d.r * .8)); this.mesh.setMatrixAt(n, this.m); this.mesh.setColorAt(n++, d.kind ? this.c.setRGB(.75, .8, .85) : this.c.setRGB(.19, .004, .008)); }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
    n = 0; for (let i = this.puffs.length - 1; i >= 0; i--) { const p = this.puffs[i]; p.t += dt; if (p.t > p.life) { this.puffs.splice(i, 1); continue; } p.vx *= 1 - dt * 3; p.vz *= 1 - dt * 3; p.vy *= 1 - dt * 2; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const s = p.s * (1 + p.t * 2.4), a = Math.sin(Math.PI * p.t / p.life); this.m.makeScale(s, s * a, s); this.m.setPosition(p.x, p.y, p.z); this.dust.setMatrixAt(n++, this.m); } this.dust.count = n; this.dust.instanceMatrix.needsUpdate = true;
  }
  clear() { this.d.length = 0; this.puffs.length = 0; }
}
const Y = new THREE.Vector3(0, 1, 0);
