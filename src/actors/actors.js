// Everybody who is not you. Spawns them, lets them talk to each other, decides who may shoot, and
// answers the bullets.
import * as THREE from 'three';
import { Character } from './character.js';
import { Gunman } from './gunman.js';
import { Hollow } from './hollow.js';
import { Ally } from './ally.js';
import { Smilers } from './smiler.js';
import { gunReady, loadGuns } from './guns.js';
import { loadSet, B } from './skeleton.js';
import { TYPES, EGUNS } from './types.js';
import { clamp, lerp, rand, pick, chance, gauss, smooth } from '../core/math.js';

const h1 = {}, h2 = {}, TT = {}, _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _m = new THREE.Matrix4();
export class Actors {
  constructor(G) {
    this.g = G; new Smilers(G); this.list = []; this.corpses = []; this.drops = []; this.tick = 0; this.epoch = 0; this.reset(); G.actors = this; G.systems.push(this); const P = G.player; this.me = { isPlayer: true, p: P, get x() { return P.x; }, get y() { return P.y; }, get z() { return P.z; }, get vx() { return P.vx; }, get vz() { return P.vz; }, get eye() { return P.y + P.eyeH; }, get alive() { return P.alive; } };
    G.on('shot', ({ gun, quiet }) => { this.flashT = quiet ? 0.12 : 0.5; this.noise(P.x, P.z, quiet ? 7 : 46, 'gun'); }); G.on('player:step', (e) => { const r = e.crouch > 0.5 ? 0.8 : e.v > 4 ? 9.5 : 4; this.noise(P.x, P.z, r, 'step'); }); G.on('player:land', (e) => this.noise(P.x, P.z, 3 + e.v, 'step')); G.on('kickhit', (e) => this.noise(e.x, e.z, 11, 'bang')); G.on('explosion', (e) => this.noise(e.x, e.z, 40, 'boom', true)); G.on('glassbreak', (e) => this.noise(e.x, e.z, 15, 'crash')); G.on('break', (e) => e && e.x !== undefined && this.noise(e.x, e.z, 9, 'bang'));
  }
  reset() { this.fv = -1; this.speed = 1; this.spread = 1; this.react = 1; this.dmg = 1; this.agg = 1; this.track = 1; this.tough = 1; this.pace = 1.55; this.shooters = 3; this.fuzz = 9; this.barkT = 0; this.fragT = 0; this.flowT = 0; this.flowOk = false; this.flashT = 0; this.planB = 1; this.lastShot = -9; this.pushT = 0; this.throes = []; this.cryT = 0; this.clawT = 0; }
  emit(t, d) { this.g.emit(t, d); }
  onLevel() { this.clearAll(); this.flowOk = false; this.fv = -1; this.fx = -99; }
  async preload(looks = [], guns = []) { [this.getup] = await Promise.all([loadSet('getup'), loadSet('armed'), loadGuns()]); await Promise.all(['pistol', ...guns].map((g) => gunReady(EGUNS[g].rig))); void looks; }
  get enemies() { return this.list.filter((a) => a.team !== 'ally'); }
  count() { let n = 0; for (const a of this.list) if (a.team !== 'ally' && !a.crippled && !a.extra) n++; return n; } // whoever is only crawling away is no longer in the fight

  // ---- casting ----
  async spawn(type, x, z, yaw = rand(0, 6.28), o = {}) {
    const T0 = TYPES[type], T = { ...T0, id: type, ...(o.T || {}) }, hol = T.kind === 'hollow', gun = hol ? null : o.gun || pick(this.early && !o.team ? T.guns.filter((g) => g === 'pistol' || (this.early > 1 && g !== 'shotgun')) : T.guns), ep = this.epoch; T.hp = Math.round(T.hp * this.tough); if (!this.getup) this.getup = await loadSet('getup'); const v = rand(0.82, 1.12), w = rand(-0.05, 0.05); const looks = this.castBy && this.castBy[type] ? this.castBy[type] : this.cast ? T.looks.filter((l) => this.cast.has(l)) : T.looks;
    const ch = await Character.make(this.g, o.look || pick(looks.length ? looks : T.looks), { gun: gun && EGUNS[gun].rig, set: T.sets ? pick(T.sets) : 'armed', warp: T.warp, scale: (T.scale || 1) * rand(0.965, 1.03), tough: T.tough || 1, sick: hol ? 1 : 0, dirt: T.dirt, tone: T.tone.map((c, i) => clamp(c * v + (i - 1) * w, 0.03, 1.1)), style: hol ? (T.quad ? 'quad' : 'claw') : 'gun' }); if (this.epoch !== ep) { ch.dispose(); return null; }
    const a = hol ? new Hollow(this, T, ch) : new (o.cls || Gunman)(this, T, ch, gun); if (o.team) a.team = o.team; a.extra = !!o.extra; a.spawn(x, z, yaw); if (hol && o.awake !== false) a.state = 'chase'; this.list.push(a); this.emit('spawn', a); return a;
  }
  // models of the next wave are fetched while it is quiet, one after another
  async warm(C) { const ep = this.epoch, L = []; for (const t in C) for (const l of C[t]) L.push([l, TYPES[t].warp]); const G = new Set(); for (const t in C) for (const g of TYPES[t].guns || []) G.add(EGUNS[g].rig); this.warming = (async () => { for (const g of G) await gunReady(g); for (const [l, w] of L) { if (this.epoch !== ep) return; await Character.warm(this.g, l, w); await new Promise((r) => setTimeout(r, 30)); } })(); return this.warming; }
  async hire(x, z) { const a = await this.spawn('contractor', x, z, this.g.player.yaw + Math.PI, { team: 'ally', cls: Ally }); if (a) { a.tough = 1; a.hp = a.max = 230; } return a; }
  smile() { return this.g.smilers.spawn(); }
  // somewhere he is not looking
  place(min = 13, max = 34, hidden = true) {
    const N = this.g.world.nav, P = this.g.player, L = this.g.world.level; let best = null, bs = -1e9; for (let i = 0; i < 160; i++) { const c = (Math.random() * N.n) | 0; if (!N.open(c) || N.cost[c] > 3) continue; const x = N.x(c), z = N.z(c), d = Math.hypot(x - P.x, z - P.z); if (d < min || d > max * 1.6) continue; const see = L.los(P.x, P.y + P.eyeH, P.z, x, 1.5, z) || L.los(P.x, P.y + P.eyeH, P.z, x, 0.6, z); if (hidden && see) continue; if (this.list.some((a) => Math.hypot(a.x - x, a.z - z) < 1.1)) continue; const w = N.flow[c]; const s = -Math.abs(d - (min + max) / 2) * 0.3 + rand(0, 6) - (this.flowOk && w > 60000 ? 50 : 0); if (s > bs) { bs = s; best = { x, z }; } } return best;
  }

  // ---- who sees and hears what ----
  foes(a) { const o = this._f || (this._f = []); o.length = 0; if (a.team === 'ally') { for (const e of this.list) if (e.alive && e.team !== 'ally' && !e.crippled) o.push(e); } else { if (this.me.alive) o.push(this.me); for (const e of this.list) if (e.alive && !(e.wounded > 0) && (e.team === 'ally' || (this.feud && e.team !== a.team))) o.push(e); } return o; }
  nearFoe(a) { let b = null, bd = 1e9; for (const f of this.foes(a)) { const d = Math.hypot(f.x - a.x, f.z - a.z) * (f.isPlayer ? 0.8 : 1); if (d < bd) { bd = d; b = f; } } return b; }
  playerLit() { const G = this.g; return clamp(G.lightHere * 0.95 + (G.weapons.light ? 0.45 : 0) + (this.flashT > 0 ? 0.9 : 0), 0.05, 1.6); }
  playerSeen(a, hot) { const l = clamp(this.playerLit()), P = this.g.player, r = lerp(4.5, 38, l ** 1.2) * (P.crouch > 0.5 ? 0.75 : 1); return hot ? Math.max(r, 16) : a.wary > 0 ? r * 1.2 : r; }
  // nothing solid between two points: architecture and heavy furniture
  clear(ax, ay, az, bx, by, bz) { const W = this.g.world; let dx = bx - ax, dy = by - ay, dz = bz - az; const d = Math.hypot(dx, dy, dz); if (d < 0.05) return true; dx /= d; dy /= d; dz /= d; if (W.level.raycast(ax, ay, az, dx, dy, dz, d - 0.02, h1, 2)) return false; if (this.g.steam && this.g.steam.jets.length && this.g.steam.fogged(ax, ay, az, bx, by, bz)) return false; if (this.g.wet.veiled(ax, ay, az, bx, by, bz)) return false; return !(W.props.raycast(ax, ay, az, dx, dy, dz, d - 0.02, h2) && h2.prop.def.m > 5); }
  clearAll() { this.epoch++; for (const a of this.list) a.dispose(); for (const a of this.corpses) a.dispose(); this.throes = []; for (const d of this.drops) { d.gun.dispose(); this.g.world.phys.remove(d.body); } this.list.length = this.corpses.length = this.drops.length = 0; }
  noise(x, z, r, how, all) { for (const a of this.list) { if (!a.hear || a.team === 'ally' || a.down > 0) continue; const d = Math.hypot(a.x - x, a.z - z); if (d > r) continue; if (d > r * 0.55 && !this.g.world.level.los(a.x, 1.5, a.z, x, 1.5, z) && chance(0.5)) continue; const nx = x, nz = z; this.g.later(0.05 + d * 0.012, () => a.alive && a.hear(nx, nz, how)); } void all; }
  share(a) { const now = this.g.time; if (now - (this.shareT || -9) < 0.45) return; this.shareT = now; const K = a.know, x = K.x, z = K.z, t = K.tgt; for (const o of this.list) if (o !== a && o.team === a.team && o.learn && !o.vis && o.alive && o.dist(a) < 26) this.g.later(rand(0.35, 0.9), () => { if (o.alive && !o.vis && (!o.know || this.g.time - o.know.t > 0.5)) o.learn(t, x, 1.3, z, 0, 0, rand(0.2, 1.2)); }); }
  torchOn(a) { const G = this.g; if (!G.weapons.light) return false; const e = G.R.camera.matrixWorld.elements, dx = a.x - e[12], dy = 1.3 - e[13], dz = a.z - e[14], d = Math.hypot(dx, dy, dz); return d < 14 && (-dx * e[8] - dy * e[9] - dz * e[10]) / d > 0.93 && this.g.world.level.los(e[12], e[13], e[14], a.x, 1.3, a.z); }

  // ---- squad rules ----
  budget() { if (this.planB <= 0) return false; this.planB--; return true; }
  token(a) { const now = this.g.time; if (now - (a.tokT ?? -9) < 0.8) { a.tokT = now; return true; } let n = 0; for (const o of this.list) if (o !== a && o.team === a.team && now - (o.tokT ?? -9) < 0.8) n++; const near = a.know && a.dist(a.know) < 5; if (a.team === 'enemy' && n >= this.shooters && !near) return false; a.tokT = now; return true; }
  plans(k, a) { let n = 0; for (const o of this.list) if (o !== a && o.alive && o.plan && !o.plan.done && (k === 'flank' ? o.plan.flank : o.plan.kind === k)) n++; return n; }
  mates(a) { let n = 0; for (const o of this.list) if (o.team === a.team && o.alive) n++; return n; }
  mayPush(a) { const n = this.mates(a); return this.plans('close', a) < (n < 3 ? n : n < 7 ? 2 : 3); }
  mayFlank(a) { const n = this.mates(a); if (this.early === 1 || n < 3 || this.g.time - (a.flankT || -99) < 11) return false; if (this.plans('flank', a) >= Math.ceil(n / 4)) return false; a.flankT = this.g.time; return true; }
  mayFrag(a) { const now = this.g.time; if (this.early || now < this.fragT || a.team !== 'enemy') return false; const K = a.know; for (const o of this.list) if (o.team === a.team && o !== a && Math.hypot(o.x - K.x, o.z - K.z) < 4.2) return false; this.fragT = now + rand(9, 15); return true; }
  lob(a, K) { const b = a.ch.bone('L_Hand', TT), x0 = b.x, y0 = 1.55, z0 = b.z, dx = K.x + gauss() * 0.5 - x0, dz = K.z + gauss() * 0.5 - z0, d = Math.hypot(dx, dz), H = this.g.world.level.H; for (const T of [d / 11 + 0.28, d / 14 + 0.16, d / 17 + 0.1]) { const vy = (0.05 - y0 + 4.905 * T * T) / T, top = y0 + Math.max(0, vy) ** 2 / 19.62; if (top > H - 0.18) continue; const vx = dx / T, vz = dz / T; let ok = true, px = x0, py = y0, pz = z0; for (let i = 1; i <= 7 && ok; i++) { const t = (T * i) / 7.6, x = x0 + vx * t, y = y0 + vy * t - 4.905 * t * t, z = z0 + vz * t; if (!this.g.world.level.los(px, py, pz, x, Math.max(0.1, y), z)) ok = false; px = x; py = Math.max(0.1, y); pz = z; } if (ok) return [vx, vy, vz]; } return null; }
  // cells he looks at cost extra
  avoid(K) { const N = this.g.world.nav, P = this.g.player, L = this.g.world.level, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), memo = new Map(); return (c) => { const x = N.x(c), z = N.z(c), dx = x - K.x, dz = z - K.z, d = Math.hypot(dx, dz); if (d > 15) return 0; if (d < 2.5) return 70; const key = ((x / 1.2) | 0) * 4096 + ((z / 1.2) | 0); let v = memo.get(key); if (v === undefined) { v = (dx * fx + dz * fz) / d > 0.2 && L.los(K.x, 1.5, K.z, x, 1.3, z) ? 34 : 0; memo.set(key, v); } return v; }; }
  findSpot(a, K, o) {
    const W = this.g.world, N = W.nav, P = this.g.player, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); let best = null, bs = -1e9; const ty = 1.42; for (let i = 0; i < 54; i++) {
      let x, z; if (i < 30) { const r = 0.6 + Math.sqrt(Math.random()) * o.reach, q = rand(0, 6.283); x = a.x + Math.cos(q) * r; z = a.z + Math.sin(q) * r; } else { const r = o.ideal + rand(-3.5, 3.5), q = rand(0, 6.283); x = K.x + Math.cos(q) * r; z = K.z + Math.sin(q) * r; } const c = N.at(x, z); if (!N.open(c) || N.cost[c] < 1) continue; x = N.x(c); z = N.z(c); const dT = Math.hypot(x - K.x, z - K.z); if (dT < o.min || dT > o.max) continue; const dS = Math.hypot(x - a.x, z - a.z); let s = -Math.abs(dT - o.ideal) * 0.20 - dS * (o.flank ? 0.06 : 0.20) + rand(0, 0.9); if (s + 5 < bs) continue;
      let bad = false; for (const m of this.list) { if (m === a || !m.alive) continue; const q = m.plan && m.plan.kind === 'cover' ? m.plan : m; if (Math.hypot(q.x - x, q.z - z) < 1.8) { bad = true; break; } } if (bad) continue; const ux = (K.x - x) / dT, uz = (K.z - z) / dT; if (this.clear(x, 0.95, z, K.x, ty, K.z)) continue; let pk = null;
      if (this.clear(x, 1.5, z, K.x, ty, K.z)) pk = { px: x, pz: z, low: true, side: 0 }; else for (const q of [0.5, 0.85, 1.2]) { for (const sd of chance(0.5) ? [1, -1] : [-1, 1]) { const qx = x + uz * sd * q, qz = z - ux * sd * q; if (!N.open(N.at(qx, qz)) || !N.walk(x, z, qx, qz)) continue; if (this.clear(qx, 1.45, qz, K.x, ty, K.z)) { pk = { px: qx, pz: qz, side: sd, low: false, duck: chance(0.35) }; break; } } if (pk) break; }
      if (!pk && !o.hide) continue; s += pk ? (o.hide ? 0.5 : 2.4) : 0.8; const face = -(ux * fx + uz * fz); if (o.flank) s -= face * 3.2; let near = 0; for (const m of this.list) if (m !== a && m.alive && m.team === a.team) { const e = Math.hypot(m.x - K.x, m.z - K.z) || 1; near = Math.max(near, ((m.x - K.x) * -ux + (m.z - K.z) * -uz) / e); } s += (1 - near) * 0.9; if (s > bs) { bs = s; best = { x, z, ...(pk || { px: x, pz: z, low: false, side: 0 }) }; } }
    return best;
  }
  perch(a, K) { const N = this.g.world.nav; let best = null, bs = -1e9; for (let i = 0; i < 60; i++) { const c = (Math.random() * N.n) | 0; if (!N.open(c)) continue; const x = N.x(c), z = N.z(c), d = Math.hypot(x - K.x, z - K.z); if (d < 9 || d > 40) continue; if (!this.clear(x, 1.15, z, K.x, 1.4, K.z)) continue; const s = Math.min(d, 26) * 0.12 - Math.hypot(x - a.x, z - a.z) * 0.07 + N.cost[c] * 0.12 + rand(0, 1); if (s > bs) { bs = s; best = { x, z, px: x, pz: z }; } } return best; }
  huntGoal(a) { const P = this.g.player, N = this.g.world.nav; for (let i = 0; i < 12; i++) { const r = this.fuzz * Math.sqrt(Math.random()), q = rand(0, 6.283), x = P.x + Math.cos(q) * r, z = P.z + Math.sin(q) * r; if (N.open(N.at(x, z))) return { x, z }; } return { x: P.x, z: P.z }; }
  searchPoint(a, K) { const N = this.g.world.nav; let b = null, bs = -1e9; for (let i = 0; i < 14; i++) { const r = rand(3, 10), q = rand(0, 6.283), x = K.x + Math.cos(q) * r, z = K.z + Math.sin(q) * r; if (!N.open(N.at(x, z))) continue; const s = rand(0, 2) - (this.g.world.level.los(a.x, 1.5, a.z, x, 1.2, z) ? 2 : 0) - Math.hypot(x - a.x, z - a.z) * 0.08; if (s > bs) { bs = s; b = { x, z }; } } return b; }
  wander(a, r) { const N = this.g.world.nav; for (let i = 0; i < 10; i++) { const q = rand(0, 6.283), d = rand(2, r), x = a.x + Math.cos(q) * d, z = a.z + Math.sin(q) * d; if (N.open(N.at(x, z))) return { x, z }; } return null; }
  bark(a, kind, p = 1, d = 0) { const now = this.g.time, pain = kind === 'pain'; if (!chance(p) || now - (a.barkT ?? -9) < (pain ? 0.5 : 2.2) || (!pain && now < this.barkT)) return; a.barkT = now; if (!pain) this.barkT = now + 0.9; a.ch.jawT = 0.6; this.emit('bark', { a, kind, x: a.x, y: a.eye, z: a.z, d }); }

  // ---- what happens to people ----
  onHurt() {}
  onDeath(a, b, C, head) {
    const i = this.list.indexOf(a); if (i >= 0) this.list.splice(i, 1); this.corpses.push(a); const P = this.g.player; this.emit('kill', { a, type: a.T.id, by: b.owner === P ? 'player' : b.owner && b.owner.team === 'ally' ? 'ally' : 'other', head, zone: C.zone, dist: Math.hypot(a.x - P.x, a.z - P.z), blast: !!b.blast, melee: !!b.blade, gun: b.gun, b }); if (a.team === 'enemy') { this.bark(a, 'death', head ? 0.25 : 1); let m = null; for (const o of this.list) if (o.team === 'enemy' && o.dist(a) < 11 && o.state !== 'hunt') m = o; if (m) this.g.later(rand(0.5, 1.1), () => m.alive && this.bark(m, 'mandown', 0.8)); for (const o of this.list) if (o.team === 'enemy' && !o.vis && o.dist(a) < 14 && b.owner === P && o.learn) this.g.later(rand(0.3, 0.8), () => o.alive && !o.vis && o.learn(this.me, P.x, 1.3, P.z, 0, 0, 3)); } else this.emit('hollow', { a, kind: 'death', x: a.x, y: 1.2, z: a.z });
  }
  dropped(d, a) { if (!d.body) { d.gun.dispose(); return; } this.drops.push({ gun: d.gun, body: d.body, key: a.gk, def: EGUNS[a.gk], n: Math.max(3, a.mag || 0), t: this.g.time, x: 0, y: 0, z: 0 }); if (this.drops.length > 14) this.undrop(this.drops[0]); }
  undrop(d) { const i = this.drops.indexOf(d); if (i < 0) return; this.drops.splice(i, 1); d.gun.dispose(); this.g.world.phys.remove(d.body); }

  // ---- bullets, blasts, boots ----
  raycast(b, max, out) {
    let best = max, hit = false; const mine = b.owner === this.g.player || b.team === 'ally'; for (const a of this.list) { if (a === b.owner || a === b.thru || (a.team === b.team && !this.feud) || (mine && a.team === 'ally')) continue; if (a.ch.ray(b.x, b.y, b.z, b.dx, b.dy, b.dz, best, out)) { best = out.t; out.who = a; hit = true; } else if (mine && a.nm !== b) { const ex = a.x - b.x, ey = a.y + 1.2 - b.y, ez = a.z - b.z, u = ex * b.dx + ey * b.dy + ez * b.dz; if (u > 0 && u < best) { const d = Math.hypot(ex - b.dx * u, ey - b.dy * u, ez - b.dz * u); if (d < 1.4) { a.nm = b; a.shotAt && a.shotAt(clamp(1.5 - d)); } } } }
    for (const a of this.corpses) { if (a === b.thru || !a.ch.rag || a.ch.cast.y > 1.4 + b.y + Math.abs(b.dy) * best) continue; if (a.ch.ray(b.x, b.y, b.z, b.dx, b.dy, b.dz, best, out)) { best = out.t; out.who = a; hit = true; } } return hit;
  }
  hit(b, C, dmg) { const a = C.who; if (!a) return; let k = 1; if (b.owner === this.g.player) { k = this.g.dmgK || 1; } b.thru = a; a.struck(b, C, dmg * k * (C.thru ? 1.25 : 1)); }
  blast(x, y, z, k, owner) {
    const R = 5.4 * k, L = this.g.world.level; for (const a of [...this.list, ...this.corpses]) { const c = a.ch.bone('Spine1', TT), dx = c.x - x, dy = c.y - y + 0.1, dz = c.z - z, d = Math.hypot(dx, dy, dz); if (d > R) continue; const see = L.los(x, y + 0.35, z, c.x, c.y, c.z) || L.los(x, y + 0.7, z, a.x, 1.5, a.z); if (!see && d > 1) continue; const f = clamp(1 - d / R), l = d || 1; if (!a.alive) { if (a.ch.rag) a.ch.rag.burst(x, y, z, 7 * f * k, 3 * f * k); continue; }
      const b = { x: c.x - (dx / l) * 0.15, y: c.y, z: c.z - (dz / l) * 0.15, dx: dx / l, dy: dy / l, dz: dz / l, blast: true, ox: x, oy: y, oz: z, near: f * f, push: 6.5 * f * k, pen: 0.8, owner, gone: d, frag: true }; const dmg = 240 * k * f ** 1.35; if (a.team === 'ally' && owner === this.g.player) continue; a.struck(b, { zone: 'chest', part: 1, bone: B.Spine2, t: d }, dmg / 1.2); if (a.alive && f > 0.3 && a.knock && (a.T.tough || 1) < 3) a.knock(b.dx * 7 * f, 3 * f, b.dz * 7 * f, null, rand(1.2, 2), { x, y, z }); }
  }
  melee(x, y, z, fx, fz, max) { let best = null, bd = max + 0.35; for (const a of this.list) { if (a.team === 'ally') continue; const dx = a.x - x, dz = a.z - z, d = Math.hypot(dx, dz); if (d > bd || (dx * fx + dz * fz) / (d || 1) < 0.55 || Math.abs(a.y) > 1) continue; bd = d; best = a; } if (!best) return false; const a = best, b = { x: a.x - fx * 0.16, y: a.y + (a.ch.style === 'quad' ? 0.5 : 1.05), z: a.z - fz * 0.16, dx: fx, dy: 0.1, dz: fz, blade: true, owner: this.g.player, gone: bd }; a.struck(b, { zone: 'abdomen', part: 1, bone: B.Spine1, t: bd }, 42); if (a.alive) { if ((a.T.tough || 1) < 1.6) { if (chance(0.45) || a.stun > 0) a.knock(fx * 5, 1.4, fz * 5, null, rand(1, 1.6)); else if (a.vit.phys) a.ch.motor.hit(1, fx, 0, fz, 1.7, b.x, b.y, b.z); else { a.stun = 0.8; a.vx += fx * 3.4; a.vz += fz * 3.4; } } else { a.stun = Math.max(a.stun, 0.2); } } return true; }

  // ---- time ----
  // distances to the player along the floor, for the horde and for sound
  flow() { if (this.flowT > 0) return; const P = this.g.player, N = this.g.world.nav; if (!N) return; if (Math.hypot(P.x - (this.fx ?? -99), P.z - (this.fz ?? -99)) > 0.5 || N.version !== this.fv) { N.field(P.x, P.z, 1400); this.fx = P.x; this.fz = P.z; this.fv = N.version; this.flowOk = true; this.flowT = 0.3; } }
  step(dt) {
    this.tick++; this.planB = 1; if (this.flashT > 0) this.flashT -= dt; let hol = 0; for (const a of this.list) if (a.team === 'hollow') hol++; this.flowT -= dt; if (hol) this.flow();
    for (let i = this.list.length - 1; i >= 0; i--) { const a = this.list[i]; if (a) a.step(dt); } for (const a of this.corpses) a.deadStep(dt); if (this.corpses.length > 11 && this.tick % 30 === 0) this.sweep();
  }
  // the halls take their dead, but never while you watch
  sweep() { const e = this.g.R.camera.matrixWorld.elements; for (let i = 0; i < this.corpses.length; i++) { const a = this.corpses[i], c = a.ch.cast, dx = c.x - e[12], dz = c.z - e[14], d = Math.hypot(dx, dz); if (this.g.time - a.dead < 6 || (a.vit.agony && this.corpses.length < 19)) continue; const front = (-dx * e[8] - dz * e[10]) / d > 0.2; if (this.corpses.length > 18 || !front || d > 22) { a.dispose(); this.corpses.splice(i, 1); return; } } }
  // a marksman's laser: thin while it searches, bright when it has you
  beam(l, dt) { const G = this.g, d = Math.hypot(l.dx, l.dy, l.dz) || 1, ux = l.dx / d, uy = l.dy / d, uz = l.dz / d, q = this._b || (this._b = {}); const t = G.world.level.raycast(l.x, l.y, l.z, ux, uy, uz, 70, q) ? q.t : 70, x = l.x + ux * t, y = l.y + uy * t, z = l.z + uz * t, f = 0.35 + 0.65 * l.k, bl = l.k > 0.8 && Math.sin(G.time * 60) > 0 ? 1.8 : 1; G.fx.pt.add({ t: 1, x, y, z, vx: ux, vy: uy, vz: uz, len: t, life: Math.max(dt, 0.001) * 0.9, s: 0.0016, c: [5 * bl, 0.12, 0.06], a: 0.32 * f, fade: 0 }); G.fx.pt.add({ t: 2, x: x - ux * 0.02, y: y - uy * 0.02, z: z - uz * 0.02, life: Math.max(dt, 0.001) * 0.9, s: 0.05, c: [6, 0.2, 0.1], a: f, fade: 0 }); }
  // people behind walls are not drawn (they still move, hear and can be hit)
  cull(S) { for (const l of [this.list, this.corpses]) for (const a of l) { const c = a.ch, p = c.cast; if (!c.visible) continue; const v = S.sees(p.x, p.y, p.z, 1.6); c.mesh.visible = v; if (!v && c.gun && !c.gunLoose) c.gun.show(false); } }
  frame(dt, k) {
    for (const a of this.list) { a.frame(dt, k); if (a.laser) this.beam(a.laser, dt); } for (const a of this.corpses) a.frame(dt, k); for (const d of this.drops) { const ph = this.g.world.phys; if (ph.awake(d.body) || !d.set) { ph.read(d.body, TT); d.x = TT.x; d.y = TT.y; d.z = TT.z; _m.compose(_p.set(TT.x, TT.y, TT.z), _q.set(TT.qx, TT.qy, TT.qz, TT.qw), _s); d.gun.set(_m); d.set = 2; } else if (d.set === 2) { d.gun.set(d.gun.m); d.set = 1; } }
  }
}
void smooth;
