/**
 * What hangs in the doorways, in the projection room and on the plan wall.
 * A doorway view is a wide picture taken at the arrival point of the place behind it. The shader looks it up along the
 * visitor's line of sight, so it shifts like a real opening when one walks past.
 */
import * as THREE from 'three';
import type { Stage } from '../core/Stage.ts';
import type { Ctx } from './ctx.ts';
import { DOORS, ROOMS, ROT } from './plan.ts';
import { PORTAL } from './eras.ts';
import { ORDER } from '../data/worlds.ts';

const V = /* glsl */ `varying vec3 vP; varying vec3 vC; uniform mat4 uInv; void main(){ vP = position; vC = ( uInv * vec4( cameraPosition, 1.0 ) ).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`;
const F = /* glsl */ `varying vec3 vP; varying vec3 vC; uniform sampler2D tM; uniform vec4 uK; uniform float uGain, uHas, uTime;
void main(){ vec3 d = vP - vC; d /= max( - d.z, 0.02 ); vec3 p = vP + d * uK.x; vec3 e = p - vec3( 0.0, uK.y, uK.w ); vec2 uv = vec2( e.x, e.y ) / max( - e.z, 0.1 ) * uK.z; uv.y *= 1.6; vec3 c = texture2D( tM, clamp( uv * 0.5 + 0.5, 0.002, 0.998 ) ).rgb; vec2 q = smoothstep( vec2( 1.0 ), vec2( 0.86 ), abs( uv ) ); c *= 0.35 + 0.65 * q.x * q.y; c = mix( vec3( 0.16, 0.2, 0.22 ), c, uHas ); gl_FragColor = vec4( c * uGain, 1.0 ); }`;
/** half the horizontal angle of the doorway pictures (scripts/capture.mjs uses the same value), and width / height */
export const VIEW = { half: 52, aspect: 1.6 };
const tex = new THREE.TextureLoader();
export class Portals {
  readonly group = new THREE.Group(); private items: { id: string; m: THREE.Mesh; at: THREE.Vector3; state: number }[] = []; private screen: THREE.Mesh; private slides: THREE.Texture[] = []; private k = -1; private clock = 0; private plans: THREE.Mesh[] = []; private plansOn = false; private asked = false;
  constructor(private c: Ctx, s: Stage) {
    const g = new THREE.PlaneGeometry(PORTAL.w, PORTAL.h); for (const [id, deg] of DOORS) { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, toneMapped: false, uniforms: { tM: { value: null }, uInv: { value: new THREE.Matrix4() }, uK: { value: new THREE.Vector4(9, 1.7 - PORTAL.h / 2, 1 / Math.tan(VIEW.half * Math.PI / 180), 4.2) }, uGain: { value: 1.1 }, uHas: { value: 0 }, uTime: { value: 0 } } })); m.material.onBeforeCompile = () => {}; const a = deg * Math.PI / 180, r = ROT.a + 1 - PORTAL.z; m.position.set(Math.sin(a) * r, PORTAL.h / 2, ROT.z + Math.cos(a) * r); m.rotation.y = a + Math.PI; m.updateMatrixWorld(); m.matrixAutoUpdate = false; m.updateMatrix(); m.updateMatrixWorld(true); m.material.uniforms.uInv.value.copy(m.matrixWorld).invert(); this.group.add(m); this.items.push({ id, m, at: m.position.clone(), state: 0 }); }
    const sm = new THREE.ShaderMaterial({ toneMapped: false, uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 }, u: { value: new THREE.Vector4(1, 0, 1, 0) }, g: { value: 0 } }, vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`, fragmentShader: `varying vec2 v; uniform sampler2D a, b; uniform float k, g; uniform vec4 u; void main(){ vec3 x = texture2D( a, ( v - 0.5 ) * u.x + 0.5 + vec2( u.y, 0.0 ) ).rgb, y = texture2D( b, ( v - 0.5 ) * u.z + 0.5 + vec2( u.w, 0.0 ) ).rgb; gl_FragColor = vec4( mix( x, y, k ) * g, 1.0 ); }` }); sm.onBeforeCompile = () => {}; this.screen = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 4.275), sm); this.screen.position.set(ROOMS.cinema.x0 + 0.1, 2.8, -14.6); this.screen.rotation.y = Math.PI / 2; this.screen.updateMatrix(); this.screen.updateMatrixWorld(true); this.screen.matrixAutoUpdate = false; this.group.add(this.screen);
    for (const p of c.plans) { const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.w), new THREE.MeshBasicMaterial({ color: '#555' })); m.position.set(...p.at); m.rotation.y = p.ry; m.updateMatrixWorld(true); m.name = p.id; this.plans.push(m); this.group.add(m); } void s;
  }
  private load(u: string, f: (t: THREE.Texture) => void) { tex.load(u, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; f(t); }, undefined, () => {}); }
  update(s: Stage, dt: number, t: number, p: THREE.Vector3) {
    for (const i of this.items) { const d = i.at.distanceTo(p), u = (i.m.material as THREE.ShaderMaterial).uniforms; i.m.visible = d < 60; u.uTime.value = t; if (!i.state && p.z < 2 && d < 46 && p.y > -1) { i.state = 1; this.load(`worlds/${i.id}/portal.webp`, x => { x.wrapS = x.wrapT = THREE.ClampToEdgeWrapping; u.tM.value = x; }); } if (u.tM.value && u.uHas.value < 1) u.uHas.value = Math.min(1, u.uHas.value + dt * 0.8); }
    const inC = p.x < -28 && p.z < -3 && p.y < 3 && p.y > -1; this.screen.visible = p.x < -20 && p.z < 0; if (inC) { const u = (this.screen.material as THREE.ShaderMaterial).uniforms; if (!this.asked) { this.asked = true; for (const id of ORDER) this.load(`worlds/${id}/cover.webp`, x => { this.slides.push(x); }); } if (this.slides.length > 1) { if (this.k < 0) { this.k = 0; u.a.value = this.slides[0]; u.b.value = this.slides[1]; } this.clock += dt; const T = 11, n = this.slides.length, q = this.clock / T; if (Math.floor(q) !== this.k) { this.k = Math.floor(q); u.a.value = this.slides[this.k % n]; u.b.value = this.slides[(this.k + 1) % n]; } const f = q - this.k; u.k.value = THREE.MathUtils.smoothstep(f, 0.86, 1); u.g.value = Math.min(0.9, u.g.value + dt * 0.5); const z = (x: number) => 0.9 - x * 0.05; u.u.value.set(z(f), (f - 0.5) * 0.05, z(f - 1), (f - 1.5) * 0.05); } }
    if (p.y < -2 && !this.plansOn) { this.plansOn = true; for (const m of this.plans) fetch(`worlds/${m.name}/plan.json`).then(r => r.ok ? r.json() : null).then((j: { half: number } | null) => { if (!j) return; this.load(`worlds/${m.name}/plan.webp`, x => { const k = Math.min(1, 50 / j.half); x.repeat.set(k, k); x.offset.set((1 - k) / 2, (1 - k) / 2); const b = m.material as THREE.MeshBasicMaterial; b.map = x; b.color.set('#8a8a8a'); b.needsUpdate = true; }); }).catch(() => {}); }
  }
  export() { return this.items.map(i => ({ id: i.id, p: i.at.toArray(), ry: i.m.rotation.y, w: PORTAL.w, h: PORTAL.h })); }
  dispose() { for (const i of this.items) { const m = i.m.material as THREE.ShaderMaterial; m.uniforms.tM.value?.dispose(); m.dispose(); } this.items[0]?.m.geometry.dispose(); this.slides.forEach(t => t.dispose()); this.screen.geometry.dispose(); (this.screen.material as THREE.Material).dispose(); for (const m of this.plans) { m.geometry.dispose(); const b = m.material as THREE.MeshBasicMaterial; b.map?.dispose(); b.dispose(); } void this.c; }
}
