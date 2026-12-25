// Owns the renderer: draws a match from packed frames, runs blood, sweat and dust,
// and scales resolution to keep the frame rate up.
import * as THREE from 'three';
import { Venue } from './venue.ts';
import { Fx } from './fx.ts';
import { BodyView } from './body.ts';
import { Post } from './post.ts';
import { CameraRig } from './camera.ts';
import { blankPose, readPose, readProps, frameSize } from './frame.ts';
import { type Match } from '../sim/match.ts';
import { type FightEvent, type Wound } from '../sim/fighter.ts';
import { type Hit } from '../sim/injury.ts';
import { P } from '../sim/anatomy.ts';
import { sat, sub, mul, len, norm, damp, type V3 } from '../core/math.ts';

export class Stage {
  r: THREE.WebGLRenderer; post: Post; rig = new CameraRig(); venue: Venue | null = null; fx: Fx | null = null; views: BodyView[] = []; m: Match | null = null; pose = [blankPose(), blankPose()]; private props: { p: number[]; q: number[] }[] = [];
  private scale = 1; private dprCap = 2; private slow = 0; private fast = 0; private woundT = [0, 0]; private woundN = [-1, -1]; private bleedT = 0; private bleedI = 0; daze = 0; kick = 0; fade = 0; private stains = 0; private aged = [0, 0]; private impactShake = 0; auto = true;
  constructor(public canvas: HTMLCanvasElement, public quality: number) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = quality ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; this.r.toneMapping = THREE.NoToneMapping; this.r.info.autoReset = true; this.post = new Post(this.r, quality); this.dprCap = quality > 1 ? 2 : quality ? 1.35 : 1; this.resize();
  }
  resize() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, this.dprCap) * this.scale; this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.post.size(w * d, h * d); }
  setQuality(q: number) { this.quality = q; this.post.free(); this.post = new Post(this.r, q); this.dprCap = q > 1 ? 2 : q ? 1.35 : 1; this.scale = 1; this.r.shadowMap.type = q ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; this.resize(); }
  private stale: (() => void)[] = [];
  load(m: Match, views?: BodyView[]) {
    // the old set is released only after the new one has been drawn, so shared shader programs survive
    const ov = this.views, on = this.venue; this.stale.push(() => { for (const v of ov) v.dispose(); on?.dispose(); }); this.m = m; this.venue = new Venue(m.arena, this.r, this.quality); this.fx = new Fx(this.venue); this.views = views ?? m.f.map(f => new BodyView(f.build)); for (const v of this.views) this.venue.scene.add(v.group); this.woundN = [-1, -1]; this.aged = [0, 0];
    this.fx.onBody = d => { if (this.stains > 2) return false; for (const i of [0, 1]) { const f = this.m!.f[i]; for (const b of [P.head, P.chest, P.belly, P.uaL, P.uaR, P.thL, P.thR]) { const B = f.b[b], r = b === P.head ? .1 : b <= 2 ? .15 : .06, e = Math.hypot(B.p[0] - d.x, B.p[1] - d.y, B.p[2] - d.z); if (e < r) { this.stains++; const l = B.toLocal([d.x, d.y, d.z]), n = norm(l), R = b === P.head ? .1 : b <= 2 ? .13 : .05; this.views[i].stain(b, mul(n, R), .012 + d.r * 2.5, .55); return true; } } } return false; };
  }
  frameBuf() { return new Float32Array(frameSize(this.m!.arena.props.length)); }

  // ---------------------------------------------------------------- reactions
  hit(h: Hit) {
    const v = this.views[h.to], f = this.m!.f[h.to], B = f.b[partOf(h, f.b)], k = sat(h.J / 34), fx = this.fx!, bloody = f.wounds.some(w => w.kind === 'cut' && w.part === P.head && w.bleed > .05) || f.broken.nose, head = /chin|jaw|mouth|nose|eye|cheek|temple|fore|skull/.test(h.region);
    v.ripple(partOf(h, f.b), B.toLocal(h.p), .004 + .02 * k); this.rig.kick(.14 + .7 * k * (h.blocked ? .5 : 1)); if (!h.blocked) this.rig.shove(h.dir, k); this.impactShake = k; if (h.J > 6) fx.spray(h.p, h.dir, Math.round((6 + 30 * f.sweat) * k * (head ? 1.6 : .8)), 2.6 + 2 * k, .55, .0026, 1); if (head && bloody && !h.blocked && h.J > 4) fx.spray(h.p, h.dir, Math.round(7 + 26 * k), 2.2 + 2.6 * k, .42, .0045); if (h.ko) { this.kick = .7; fx.spray(h.p, h.dir, 34, 3.4, .5, .004, 1); }
    if (head && h.J > 28 && !h.blocked) this.kick = Math.max(this.kick, .3 * k); const by = this.m!.f[h.by]; if (head && bloody && !h.blocked && h.J > 6 && !/kick|teep|round|high|low|calf|knee/.test(h.move)) { const hb = len(sub(by.b[P.haL].p, h.p)) < len(sub(by.b[P.haR].p, h.p)) ? P.haL : P.haR; this.views[h.by].stain(hb, [0, -.06, .02], .035, .5); }
  }
  event(e: FightEvent) {
    const fx = this.fx!, p = e.p; if (!p) return; switch (e.type) { case 'cut': fx.spray(p, e.v ?? [0, 0, 1], 12 + 20 * e.k, 2.4, .5, .0045); break; case 'spray': fx.spray(p, e.v ?? [0, 0, 1], 8 + 26 * e.k, 2.6 + 2 * e.k, .45, .004); break; case 'break': if (e.name === 'nose') fx.spray(p, [0, -.2, 0], 26, 1.6, .8, .005); break;
      case 'slam': if (e.mat === 0) { fx.puff(p, Math.round(2 + 9 * e.k), .5 + e.k); this.rig.kick(.35 * e.k); } else { fx.puff(p, Math.round(5 * e.k), .4); this.rig.kick(.3 * e.k); } break; case 'step': if (e.k > .45) fx.puff([p[0], 0, p[2]], 1, .4 * e.k); break; case 'prop': fx.puff(p, 2, .4 * e.k); break; case 'ko': this.rig.kick(.5); break; }
  }

  // ---------------------------------------------------------------- drawing
  draw(fr: Float32Array, dt: number, sdt: number, now: number, menuX = 0, live = true) {
    const m = this.m!, V = this.venue!, fx = this.fx!, [A, B] = [readPose(fr, 0, this.pose[0]), readPose(fr, 1, this.pose[1])]; this.stains = 0;
    this.pose.forEach((p, i) => { const f = m.f[i], v = this.views[i]; v.update(p, Math.min(.05, sdt)); this.woundT[i] -= dt; this.aged[i] += sdt; const sig = f.wounds.length + f.wounds.reduce((s, w) => s + w.sev, 0); if (live && this.woundT[i] < 0 && (Math.abs(sig - this.woundN[i]) > .01 || this.aged[i] > 2.5)) { v.setWounds(f.wounds as Wound[], now); this.woundN[i] = sig; this.aged[i] = 0; this.woundT[i] = .22; } });
    this.bleedT += sdt; if (this.bleedT > 1 / 40) { const i = this.bleedI ^= 1, p = this.pose[i]; this.views[i].bleed(Math.min(.08, this.bleedT * 2), p.q, (b, bone) => { if (Math.random() < .5) fx.drip(this.views[i].worldOf(b, bone)); }); this.bleedT = 0; }
    V.update(sdt, this.impactShake, readProps(fr, m.arena.props.length, this.props)); this.impactShake = 0; fx.update(Math.min(sdt, .04)); this.rig.update(dt, [mid(A.p), A.p[2][1], midz(A.p)], [mid(B.p), B.p[2][1], midz(B.p)], [A.p[4], B.p[4]], innerWidth / innerHeight, menuX);
    // anything standing between the lens and the fight steps aside
    const cp = this.rig.cam.position, tx = (A.p[2][0] + B.p[2][0]) / 2, tz = (A.p[2][2] + B.p[2][2]) / 2, dx = tx - cp.x, dz = tz - cp.z, L2 = dx * dx + dz * dz; for (const q of V.pillarMeshes) { const u = ((q.position.x - cp.x) * dx + (q.position.z - cp.z) * dz) / L2, ex = cp.x + dx * u - q.position.x, ez = cp.z + dz * u - q.position.z; q.visible = !(u > -.1 && u < .92 && Math.hypot(ex, ez) < 1.15); }
    V.props.forEach(q => { const u = ((q.position.x - cp.x) * dx + (q.position.z - cp.z) * dz) / L2, ex = cp.x + dx * u - q.position.x, ez = cp.z + dz * u - q.position.z; q.visible = !(u < .7 && u > -.2 && Math.hypot(ex, ez) < 1.0); });
    V.clear(cp); V.reflect(this.rig.cam); const U = this.post.comp.uniforms; this.kick = damp(this.kick, 0, 11, dt); U.exposure.value = V.exposure; U.time.value = (U.time.value + dt) % 1000; U.daze.value = this.rig.still ? this.daze * .3 : this.daze; U.kick.value = this.rig.still ? 0 : this.kick; U.fade.value = this.fade; U.sat.value = m.arena.id === 'barn' ? .82 : 1; U.warm.value = m.arena.id === 'drydock' ? 0 : m.arena.id === 'barn' ? 1 : .5; this.post.render(V.scene, this.rig.cam); if (this.stale.length) { for (const f of this.stale) f(); this.stale.length = 0; }
  }
  /** Trades resolution for frame rate, slowly enough not to be noticed. */
  pace(ms: number) { if (!this.auto || document.hidden) return; if (ms > 21) { this.slow++; this.fast = 0; } else if (ms < 13) { this.fast++; this.slow = Math.max(0, this.slow - 1); } else this.slow = Math.max(0, this.slow - 1); if (this.slow > 40 && this.scale > .5) { this.scale = Math.max(.5, this.scale * .85); this.slow = 0; this.resize(); } if (this.fast > 420 && this.scale < 1) { this.scale = Math.min(1, this.scale * 1.12); this.fast = 0; this.resize(); } }
}
const mid = (p: V3[]) => p[0][0] * .5 + p[2][0] * .5, midz = (p: V3[]) => p[0][2] * .5 + p[2][2] * .5;
function partOf(h: Hit, b: { p: V3 }[]) { const r = h.region; if (/chin|jaw|mouth|nose|eye|cheek|temple|fore|skull/.test(r)) return P.head; let best = P.chest as number, d = 9; b.forEach((x, i) => { const e = Math.hypot(x.p[0] - h.p[0], x.p[1] - h.p[1], x.p[2] - h.p[2]); if (i !== P.head && e < d) { d = e; best = i; } }); return best; }
