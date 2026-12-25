// Ringside camera. Stays square to the fight, never swaps sides on you, leans in
// when it gets close and shakes with what the bodies are actually doing.
import * as THREE from 'three';
import { damp, clamp, sat, lerp, wrapPi, type V3 } from '../core/math.ts';
export type Shot = 'fight' | 'menu' | 'intro' | 'face' | 'replay' | 'over';
export class CameraRig {
  cam = new THREE.PerspectiveCamera(33, 16 / 9, .06, 60); az = 0; private d = 4.2; private h = 1.18; private c = new THREE.Vector3(0, 1, .2); private look = new THREE.Vector3(0, 1, .2); shake = 0; private t = 0; shot: Shot = 'fight'; shotT = 0; private side = 1; focus = 0; still = false; right: V3 = [1, 0, 0]; private far = 4.2;
  cut(s: Shot, focus = 0) { this.shot = s; this.shotT = 0; this.focus = focus; }
  kick(k: number) { this.shake = Math.min(1, this.shake + k); }
  /** The camera rides the blow: a short shove along it and a snap closer. */
  private sh: V3 = [0, 0, 0]; private shv: V3 = [0, 0, 0]; private zoom = 0;
  shove(d: V3, k: number) { if (this.still) return; this.shv = [this.shv[0] + d[0] * k * 1.5, this.shv[1] + d[1] * k * .8, this.shv[2] + d[2] * k * 1.5]; this.zoom = Math.max(this.zoom, k); }
  update(dt: number, a: V3, b: V3, heads: [V3, V3], aspect: number, menuX = 0) {
    this.t += dt; this.shotT += dt; const mid = new THREE.Vector3((a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2), gap = Math.hypot(a[0] - b[0], a[2] - b[2]), cam = this.cam, narrow = aspect < 1; cam.aspect = aspect;
    const base = Math.atan2(-(b[2] - a[2]), b[0] - a[0]), alt = wrapPi(base + Math.PI), near = Math.abs(wrapPi(base - this.az)) <= Math.abs(wrapPi(alt - this.az)) + (this.side > 0 ? .5 : -.5); this.side = near ? 1 : -1; const sq = near ? base : alt; let instant = false;
    let az = sq + .13 * Math.sin(this.t * .21), fov = 33, hy = 1.24, ty = Math.min(1.02, .55 + .5 * Math.max(a[1], b[1])), low = Math.min(a[1], b[1]), dist: number; const top = Math.max(heads[0][1], heads[1][1]); if (low < .6) ty = clamp(top - .62, .5, 1.02); // one down: keep the other's head clear of the bars
    const tan = Math.tan(fov * Math.PI / 360), half = gap / 2 + .74, fit = (g: number, v: number) => Math.max(g / (tan * aspect), v / tan); dist = clamp(fit(half, low < .6 ? 1.18 : 1.06), 3.3, narrow ? 7.8 : 6); let rate = 5, look = mid.clone().setY(ty);
    if (this.shot === 'menu') { az = .16 * Math.sin(this.t * .16) + .12; dist = narrow ? Math.max(5.6, 1.2 / (tan * aspect)) : 3.75; hy = 1.3; look.y = narrow ? .95 - dist * tan * .62 : 1.08; look.x -= menuX * dist * tan * aspect; rate = 2.2; }
    if (this.shot === 'intro') { const u = sat(this.shotT / 2.1), e = 1 - (1 - u) ** 3; az = sq + lerp(1.05, 0, e); dist = lerp(2.5, dist, e); hy = lerp(1.62, hy, e); look.y = lerp(1.45, look.y, e); instant = this.shotT < .05; rate = 9; }
    if (this.shot === 'face') { const h = heads[this.focus], o = heads[1 - this.focus], toward = Math.atan2(o[0] - h[0], o[2] - h[2]), sg = Math.sign(wrapPi(sq - toward)) || 1; az = toward + sg * (.62 - .1 * this.shotT); dist = 1.12; fov = 27; hy = h[1] + .02; look.set(h[0], h[1] - .03, h[2]); instant = this.shotT < .05; rate = 6; }
    if (this.shot === 'replay') { const h = heads[this.focus], o = heads[1 - this.focus], sub = this.focus ? b : a; az = this.replayAz + .3 * this.shotT; dist = narrow ? 3.9 : 2.75; fov = 32; look.set(lerp(lerp(h[0], sub[0], .4), o[0], .22), clamp(lerp(h[1], sub[1], .4) - .02, .38, 1.35), lerp(lerp(h[2], sub[2], .4), o[2], .22)); hy = Math.max(.42, look.y * .82); instant = this.shotT < .03; rate = 9; }
    if (this.shot === 'over') { const h = heads[this.focus]; az = this.az + dt * .13; dist = narrow ? 3.8 : 2.7; hy = 1.35; look.set(h[0], Math.max(.95, h[1] - .42), h[2]); if (!narrow) { look.x += Math.cos(az) * .42; look.z -= Math.sin(az) * .42; } rate = 1.8; }
    if (this.still) az = this.shot === 'fight' ? sq : az; if (instant) { this.az = az; this.d = dist; this.h = hy; this.c.copy(look); cam.fov = fov; }
    this.az = wrapPi(this.az + wrapPi(az - this.az) * (1 - Math.exp(-(this.shot === 'fight' ? 2.4 : rate) * dt))); this.far = damp(this.far, dist, 3, dt); this.d = damp(this.d, dist, dist > this.d ? 5 : 2.2, dt); this.h = damp(this.h, hy, 4, dt); this.c.x = damp(this.c.x, look.x, rate, dt); this.c.y = damp(this.c.y, look.y, 4, dt); this.c.z = damp(this.c.z, look.z, rate, dt); cam.fov = damp(cam.fov, fov, 6, dt);
    this.shake = Math.max(0, this.shake - dt * 2.1); const s = this.still ? 0 : this.shake * this.shake, n = (f: number, o: number) => Math.sin(this.t * f + o) * .6 + Math.sin(this.t * f * 2.17 + o * 3) * .4, hand = this.still ? 0 : .0045 * this.d;
    const sx = Math.sin(this.az), cz = Math.cos(this.az); for (const i of [0, 1, 2]) { this.shv[i] += (-420 * this.sh[i] - 26 * this.shv[i]) * Math.min(dt, .02); this.sh[i] += this.shv[i] * Math.min(dt, .02); } this.zoom = damp(this.zoom, 0, 9, dt); const D = this.d * (1 - .045 * this.zoom); this.look.copy(this.c); this.look.x += this.sh[0]; this.look.y += this.sh[1]; this.look.z += this.sh[2]; cam.position.set(this.c.x + sx * D + this.sh[0] * .6 + n(.9, 1) * hand + n(37, 2) * s * .05, Math.max(.16, this.h + n(1.1, 4) * hand + n(41, 5) * s * .05), this.c.z + cz * D + this.sh[2] * .6 + n(.8, 7) * hand); this.look.x += n(33, 1) * s * .035; this.look.y += n(39, 2) * s * .035; cam.up.set(Math.sin(n(29, 3) * s * .02), 1, 0); cam.lookAt(this.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.right = [cz, 0, -sx];
  }
  replayAz = 0;
}
