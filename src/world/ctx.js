// Shared world state: what can be touched, what moves, what blocks, what is lit.
import * as THREE from 'three';
export const W = { scene: null, inter: [], upd: [], cull: [], lamps: {}, doors: {}, col: null, sfx: null, env: null, player: null, gi: null, probes: null, phys: null, flags: {}, night: 0 };
// Register something usable. at: Object3D (moves with it) or null; box: [x,y,z,hx,hy,hz] in that object's space.
export function act(o) { const e = { range: 2.6, ...o }; e.b = o.box; W.inter.push(e); return e; }
const inv = new THREE.Matrix4(), o = new THREE.Vector3(), d = new THREE.Vector3();
export function rayBox(e, ro, rd) { let O = ro, D = rd; if (e.at) { inv.copy(e.at.matrixWorld).invert(); O = o.copy(ro).applyMatrix4(inv); D = d.copy(rd).transformDirection(inv); } const b = e.b; let t0 = 0, t1 = 1e9; for (let i = 0; i < 3; i++) { const p = i === 0 ? O.x : i === 1 ? O.y : O.z, v = i === 0 ? D.x : i === 1 ? D.y : D.z, c = b[i], h = b[i + 3]; if (Math.abs(v) < 1e-7) { if (Math.abs(p - c) > h) return -1; continue; } let a = (c - h - p) / v, z = (c + h - p) / v; if (a > z) [a, z] = [z, a]; if (a > t0) t0 = a; if (z < t1) t1 = z; if (t0 > t1) return -1; } return t0 * (e.at ? e.at.matrixWorld.getMaxScaleOnAxis() : 1); }
export const ease = (v, t, k, dt) => v + (t - v) * (1 - Math.exp(-k * dt));
export const toward = (v, t, s) => v < t ? Math.min(t, v + s) : Math.max(t, v - s);
export const onUpdate = f => { W.upd.push(f); return f; };
