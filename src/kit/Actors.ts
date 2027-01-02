/** People and animals: shared GLBs, cloned per individual, with paths, idles, task loops and distance-throttled animation. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Evidence } from '../data/types.ts';
import { rng } from './noise.ts';

interface Entry { name: string; file: string; height: number; walkSpeed?: number; clips: string[]; note?: string }
let index: Record<string, Entry>; const loader = new GLTFLoader();
export async function actorIndex() { if (!index) { try { const a = await (await fetch('actors/index.json')).json(); index = Object.fromEntries((Array.isArray(a) ? a : a.actors ?? Object.values(a)).map((e: Entry) => [e.name, e])); } catch { index = {}; } } return index; }

export interface ActorOpts {
  /** standing / starting position; y is found automatically when omitted */
  x: number; z: number; y?: number; ry?: number; s?: number;
  /** clip to loop while standing (default idle) */
  clip?: string;
  /** closed or back-and-forth route through [x,z] (or [x,z,pauseSeconds,clip?]) points */
  path?: (number | string)[][]; loop?: boolean; speed?: number;
  evidence?: Evidence; /** fixed altitude path for flyers */ fly?: number;
  /** visible only within this range (default 130 m) */
  range?: number; /** colour multiplier to vary clothes / coats slightly */ tint?: string; /** seconds offset so that groups are out of phase */ phase?: number; /** keep walking even when the visitor is in the way */ bold?: boolean;
  /** solid to the visitor: radius in metres (default .28 people; give ~.8 for a donkey, 1.5 for Triceratops; 0 = none) */
  radius?: number;
}
export class Actor {
  mixer: THREE.AnimationMixer; private act: Record<string, THREE.AnimationAction> = {}; private cur = ''; private seg = 0; private dir = 1; private wait = 0; private acc = 0; private yaw: number; pos = new THREE.Vector3(); visible = true; private blocked = 0;
  constructor(public obj: THREE.Object3D, public e: Entry, clips: THREE.AnimationClip[], public o: ActorOpts, private ground: (x: number, z: number, y: number) => number) {
    this.mixer = new THREE.AnimationMixer(obj); for (const c of clips) this.act[c.name] = this.mixer.clipAction(c); this.yaw = o.ry ?? 0; this.pos.set(o.x, o.y ?? ground(o.x, o.z, 1e3), o.z); obj.position.copy(this.pos); obj.rotation.y = this.yaw; if (o.s) obj.scale.setScalar(o.s); this.play(o.path ? 'walk' : o.clip ?? 'idle', 0); this.mixer.update(o.phase ?? Math.random() * 7); if (o.path) { const p = o.path[0] as number[]; this.pos.set(p[0], o.y ?? ground(p[0], p[1], o.y ?? 1e3), p[1]); }
  }
  play(n: string, fade = 0.35) { if (!this.act[n]) n = this.act.idle ? 'idle' : Object.keys(this.act)[0]; if (!n || n === this.cur) return; const a = this.act[n]; a.reset().play(); if (this.cur) { a.crossFadeFrom(this.act[this.cur], fade, false); } this.cur = n; }
  update(dt: number, cam: THREE.Vector3, frame: number, i: number) {
    const d = this.pos.distanceTo(cam); const vis = d < (this.o.range ?? 130); if (vis !== this.visible) { this.obj.visible = this.visible = vis; } this.acc += dt; const every = d < 18 ? 1 : d < 45 ? 2 : d < 90 ? 4 : 8; if (!vis && !this.o.path) return; if ((frame + i) % every) return; const h = Math.min(this.acc, 0.25); this.acc = 0;
    const P = this.o.path; if (P) {
      if (this.wait > 0) { this.wait -= h; if (this.wait <= 0) this.play('walk'); } else {
        const n = P.length; let to = this.seg + this.dir; if (this.o.loop) to = (to + n) % n; else if (to >= n || to < 0) { this.dir *= -1; to = this.seg + this.dir; } const t = P[to] as number[]; const dx = t[0] - this.pos.x, dz = t[1] - this.pos.z, L = Math.hypot(dx, dz); const sp = (this.o.speed ?? this.e.walkSpeed ?? 1.2) * (this.o.s ?? 1); const ahead = (cam.x - this.pos.x) * Math.sin(this.yaw) + (cam.z - this.pos.z) * Math.cos(this.yaw); const near = Math.hypot(cam.x - this.pos.x, cam.z - this.pos.z) < 1.15 + (this.o.radius ?? 0.28) && Math.abs(cam.y - this.pos.y) < 3;
        if (near && ahead > 0 && !this.o.bold && !this.o.fly) { this.play('idle'); this.blocked = 0.6; } else if (this.blocked > 0) { this.blocked -= h; if (this.blocked <= 0) this.play('walk'); } else {
          const want = Math.atan2(dx, dz); let dy = want - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, h * (this.o.fly ? 0.8 : 3.2)); const st = Math.min(L, sp * h); this.pos.x += (this.o.fly ? Math.sin(this.yaw) : dx / (L || 1)) * st; this.pos.z += (this.o.fly ? Math.cos(this.yaw) : dz / (L || 1)) * st; if (!this.o.fly) { const g = this.ground(this.pos.x, this.pos.z, this.pos.y + 0.7); this.pos.y += (g - this.pos.y) * Math.min(1, h * 9); } else { this.pos.y = this.o.fly; this.obj.rotation.z = THREE.MathUtils.lerp(this.obj.rotation.z, -dy * 0.5, h); } if (L < (this.o.fly ? 9 : 0.16)) { this.seg = to; const pause = Number(t[2] ?? 0); if (pause > 0) { this.wait = pause; this.play(((P[to] as any)[3] as string) ?? 'idle'); } }
        } }
      this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw;
    }
    if (vis) this.mixer.update(h); this.obj.updateMatrixWorld(true);
  }
}
export class Actors {
  readonly group = new THREE.Group(); list: Actor[] = []; private cache = new Map<string, Promise<{ scene: THREE.Group; clips: THREE.AnimationClip[]; e: Entry }>>(); private frame = 0; missing: string[] = []; density = 1;
  constructor(private ground: (x: number, z: number, y: number) => number) { this.group.name = 'actors'; }
  private get(name: string) { let p = this.cache.get(name); if (!p) this.cache.set(name, p = (async () => { const e = (await actorIndex())[name]; if (!e) throw new Error('no actor ' + name); const g = await loader.loadAsync('actors/' + e.file.replace(/^.*\//, '')); return { scene: g.scene, clips: g.animations, e }; })()); return p; }
  /** Add one individual. Missing assets are skipped (and reported) rather than breaking the world. */
  async add(name: string, o: ActorOpts): Promise<Actor | null> {
    try { const a = await this.get(name); const obj = clone(a.scene) as THREE.Object3D; const r = rng(this.list.length * 77 + 5); obj.traverse(c => { const m = c as THREE.SkinnedMesh; if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.layers.enable(2); if (m.isSkinnedMesh) { m.frustumCulled = true; m.geometry.computeBoundingSphere(); m.boundingSphere = m.geometry.boundingSphere.clone(); m.boundingSphere.radius *= 1.6; } let mat = m.material as THREE.MeshStandardMaterial; if (o.tint) { mat = mat.clone(); mat.color.multiply(new THREE.Color(o.tint)); m.material = mat; } mat.userData.evidence = o.evidence ?? 'C'; mat.envMapIntensity = 1; } }); const act = new Actor(obj, a.e, a.clips, { phase: r() * 9, ...o }, this.ground); this.list.push(act); this.group.add(obj); obj.updateMatrixWorld(true); return act; } catch (e) { this.missing.push(name); console.warn('[actors]', (e as Error).message); return null; }
  }
  /** keep the visitor from walking through bodies */
  push(p: THREE.Vector3) { for (const a of this.list) { const R = (a.o.radius ?? 0.28) + 0.25; if (R <= 0.25 || a.o.fly) continue; const dx = p.x - a.pos.x, dz = p.z - a.pos.z, d = Math.hypot(dx, dz); if (d < R && d > 1e-4 && Math.abs(p.y - a.pos.y) < 1.8) { p.x = a.pos.x + dx / d * R; p.z = a.pos.z + dz / d * R; } } }
  update(dt: number, cam: THREE.Vector3) { this.frame++; this.list.forEach((a, i) => a.update(dt, cam, this.frame, i)); }
  async dispose() { for (const p of this.cache.values()) { try { const a = await p; a.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mt = m.material as THREE.MeshStandardMaterial; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'] as const) mt[k]?.dispose(); mt.dispose(); } }); } catch { /* never loaded */ } } for (const a of this.list) a.mixer.stopAllAction(); this.list = []; }
}
