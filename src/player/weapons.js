// What the trigger does: fire control, recoil, reloads that follow the hands, swapping, throwing,
// healing and kicking. The viewmodel plays along; sounds and effects listen to the events.
import { clamp, lerp, damp, approach, smooth, noise1, gauss, rand } from '../core/math.js';
import { Gun, DEG } from './arsenal.js';
import { RIGS } from './viewmodel.js';
import { settings } from '../core/settings.js';

// view climb per shot, in multiples of def.rec: [up, side]
const PAT = {
  pistol: (n) => [0.9 + 0.2 * Math.random(), (Math.random() - 0.5) * 1.6],
  smg: (n) => [n < 3 ? 1.1 : 0.82, Math.sin(n * 0.62) * 0.7 + (Math.random() - 0.5) * 1.0],
  rifle: (n) => [n === 0 ? 1.25 : n < 6 ? 1.05 : 0.66, (n < 4 ? 0.25 : Math.sin((n - 4) * 0.42) * 0.95) + (Math.random() - 0.5) * 0.8],
  lmg: (n) => [n < 5 ? 1.15 : 0.6, Math.sin(n * 0.33) * 0.9 + (Math.random() - 0.5) * 1.1],
  shotgun: () => [0.9 + 0.2 * Math.random(), (Math.random() - 0.42) * 1.6], sniper: () => [1, (Math.random() - 0.4) * 1.4],
};

export class Weapons {
  constructor(game) {
    this.g = game; this.guns = []; this.cur = null; this.state = 'idle'; this.t = 0; this.adsV = 0; this.scoped = 0; this.cool = 0; this.shotN = 0; this.sinceShot = 9; this.bloom = 0; this.buffer = 0; this.lowered = false; this.wallNear = 0; this.queue = []; this.next = null; this.dry = 0; this.hold = 0; this.frags = 1; this.kits = 1; this.maxFrags = 4; this.maxKits = 3; this.throwT = 0; this.healT = 0; this.kickT = 0; this.wasFire = false; this.rpT = this.ryT = 0; this.light = false; this.swayT = 0; this.breath = 1; this.stats = { shots: 0, hits: 0 };
  }
  reset() { this.guns = [new Gun('p9')]; this.cur = this.guns[0]; this.last = null; this.state = 'idle'; this.queue.length = 0; this.frags = 1; this.kits = 1; this.adsV = 0; this.adsKey = this.keyDown = this.adsHold = false; this.stats = { shots: 0, hits: 0 }; this.rpT = this.ryT = 0; }
  get busy() { return this.state === 'reload' || this.state === 'heal' || this.state === 'throw'; }
  get mains() { return this.guns.filter((g) => g.def.slot === 'main'); }
  get side() { return this.guns.find((g) => g.def.slot === 'side'); }
  emit(t, d) { this.g.emit(t, d); }
  // timed cues inside an action
  at(t, fn) { this.queue.push({ t, fn }); }
  begin(state, dur) { this.state = state; this.t = 0; this.dur = dur; this.queue.length = 0; }
  give(id) { let g = this.guns.find((q) => q.id === id); if (g) { g.reserve = Math.min(g.maxReserve, g.reserve + g.def.reserve); return g; } g = new Gun(id); if (g.def.slot === 'main' && this.mains.length >= 2) { const i = this.guns.indexOf(this.cur.def.slot === 'main' ? this.cur : this.mains[0]); const old = this.guns[i]; this.guns[i] = g; this.dropped = old; } else if (g.def.slot === 'side') { const i = this.guns.indexOf(this.side); if (i >= 0) this.guns[i] = g; else this.guns.push(g); } else this.guns.unshift(g); this.select(g); return g; }
  select(g, quick) { if (!g || (g === this.cur && this.state !== 'holster')) return; if (this.state === 'heal' || this.state === 'throw') return; this.next = g; this.g.vm.stop(); this.begin('holster', quick ? 0.12 : 0.2); this.lowered = true; this.emit('holster', this.cur); }
  async show() { await this.g.vm.load(this.cur.def.rig); this.g.vm.equip(this.cur, true); }
  draw() { const g = this.next || this.cur; if (g !== this.cur) this.last = this.cur; this.cur = g; this.next = null; const go = () => { if (this.cur !== g) return; this.g.vm.equip(g); this.lowered = false; const quickK = this.fast; const d = (this.g.vm.cur.has('draw') ? Math.min(0.62, this.g.vm.cur.dur('draw') / 1.15) : 0.4) / quickK; this.begin('draw', d); this.emit('draw', g); }; if (this.g.vm.rigs[g.def.rig]) go(); else { this.begin('wait', 9); this.g.vm.load(g.def.rig).then(go); } this.shotN = 0; this.cool = 0; }
  get fast() { return (1 + 0.12 * this.g.perk('quick')) * (this.g.boost('adrenaline') ? 1.15 : 1); }

  // ---- reload ----
  reload() {
    const g = this.cur; if (this.state !== 'idle' || !g || g.reserve <= 0 || g.ammo >= g.magSize + (g.def.shells ? 0 : 1) || (g.def.shells && g.ammo >= g.magSize)) return; const V = this.g.vm, r = V.cur, k = (1 + 0.14 * g.up.reload) * this.fast; this.emit('reload', g);
    if (g.def.shells) { this.shellReload(g, r, k * 1.32); return; }
    const empty = g.ammo === 0; let c = empty && r.has('reloadEmpty') ? 'reloadEmpty' : r.has('reloadAlt') && Math.random() < 0.4 ? 'reloadAlt' : 'reload'; const ev = RIGS[g.def.rig].ev[c], sp = (g.def.rig === 'smg' ? 1.55 : g.def.rig === 'mp5' ? 1.25 : g.def.rig === 'acr' ? (g.def.mount ? 0.72 : 0.92) : g.def.rig === 'ak74' ? 1.12 : 1) * k / (g.def.reloadK || 1); const dur = V.playAction(c, { speed: sp, fade: 0.14 });
    this.begin('reload', dur); this.at(ev.out / sp, () => { this.emit('magout', g); if (g.ammo > 1 && !g.def.shells) { g.reserve += g.ammo - 1; g.ammo = 1; } else if (g.ammo === 0) this.emit('magdrop', g); });
    this.at(ev.in / sp, () => { this.emit('magin', g); const n = Math.min(g.magSize, g.reserve); g.reserve -= n; g.ammo += n; V.bump(-0.006, 0.02); }); if (ev.bolt && (empty || c === 'reload' && !r.has('reloadEmpty') && empty)) this.at(ev.bolt / sp, () => { this.emit('bolt', g); V.bump(0.006, 0.012); });
  }
  shellReload(g, r, k) {
    const E = RIGS.remington.ev.shells, V = this.g.vm, empty = g.ammo === 0; V.playAction('reload', { speed: k, fade: 0.16 }); this.begin('reload', 99); const put = () => { if (g.reserve > 0 && g.ammo < g.magSize) { g.ammo++; g.reserve--; this.emit('shellin', g); V.bump(-0.004, 0.012); } };
    const more = () => { if (g.reserve > 0 && g.ammo < g.magSize && !this.stopLoad) { V.playAction('reload', { speed: k, fade: 0.08, from: E.loop[0] + 0.03 }); const n = (E.loop[1] - E.loop[0]) / k; this.at(this.t + n - 0.1 / k, () => { put(); }); this.at(this.t + n, more); } else end(); };
    const end = () => { this.stopLoad = false; const from = empty ? E.end[0] : E.end[0]; V.playAction('reload', { speed: k * 1.1, fade: 0.12, from }); const s = k * 1.1, t = this.t; if (empty) { this.at(t + (E.back - from) / s, () => this.emit('pumpback', g)); this.at(t + (E.fwd - from) / s, () => this.emit('pumpfwd', g)); this.at(t + (E.end[1] - from - 0.25) / s, () => this.done()); } else this.at(t + (E.pump - from) / s, () => { V.stop(); this.done(); }); };
    this.stopLoad = false; this.at((E.first - 0.1) / k, put); this.at(E.first / k, more);
  }
  done() { this.state = 'idle'; this.queue.length = 0; }

  // cone of the next shot, radians
  spreadNow() { const g = this.cur, d = g.def, P = this.g.player, mv = clamp(P.speed / 3.05) * (P.ground ? 1 : 1.8), hip = d.hip * g.hipK * (1 + mv * 0.75 + (P.ground ? 0 : 0.8)) * (1 - 0.22 * P.crouch) + this.bloom; return lerp(hip, d.ads * (1 + mv * 0.6), smooth(0.35, 0.95, this.adsV)) * DEG; }
  // ---- one shot ----
  shoot() {
    const g = this.cur, d = g.def, G = this.g, P = G.player, cam = G.R.camera.matrixWorld.elements; g.ammo--; this.stats.shots++; this.cool = 60 / d.rpm; const ads = this.adsV; const quiet = g.quiet;
    const spread = this.spreadNow();
    const fx = -cam[8], fy = -cam[9], fz = -cam[10], rx = cam[0], ry = cam[1], rz = cam[2], ux = cam[4], uy = cam[5], uz = cam[6]; const n = d.pellets || 1, hits = []; const boost = G.boost('hollow') ? 1.25 : 1;
    const a0 = Math.random() * 6.28, r0 = Math.sqrt(Math.random()) * spread, ox = Math.cos(a0) * r0, oy = Math.sin(a0) * r0;
    for (let i = 0; i < n; i++) { let sx = ox, sy = oy; if (n > 1) { const a = (i / n) * 6.28 + Math.random() * 0.7, q = (i === 0 ? 0.1 : 0.55 + 0.45 * Math.random()) * d.cone * DEG * lerp(1, 0.82, ads); sx += Math.cos(a) * q; sy += Math.sin(a) * q; } const dx = fx + rx * sx + ux * sy, dy = fy + ry * sx + uy * sy, dz = fz + rz * sx + uz * sy, l = Math.hypot(dx, dy, dz); hits.push(G.bal.shoot({ x: cam[12], y: cam[13], z: cam[14], dx: dx / l, dy: dy / l, dz: dz / l, vel: d.vel, dmg: g.dmg * boost, fall: d.fall, pen: d.pen * (quiet ? 0.95 : 1), team: 'player', owner: P, gun: g, from: G.vm.mz, pellet: n > 1, tracer: n > 1 ? i < 3 : this.shotN % 3 === 0 && !quiet, first: i === 0 })); }
    // view climb
    const [pu, ps] = PAT[d.rec.pat](this.shotN), k = g.recoilK * (G.boost('adrenaline') ? 0.75 : 1) * lerp(1, 0.74, ads) * (1 - 0.16 * P.crouch); this.rpT += d.rec.up * pu * k; this.ryT += d.rec.side * ps * k; this.shotN++; this.sinceShot = 0; this.bloom = Math.min(this.bloom + d.hip * (n > 1 ? 0.2 : 0.16), d.hip * 1.5);
    P.punch(0, 0, gauss() * d.vm.roll * 34 * lerp(1, 0.5, ads)); P.shake(clamp(d.rec.up * 4.2, 0.03, 0.3) * lerp(1, 0.6, ads)); G.vm.fire(d.vm, !d.auto); this.emit('shot', { gun: g, quiet, ads, mz: G.vm.mz, dir: G.vm.mzDir });
    if (d.pump) { const e = RIGS.remington.ev.fire; this.begin('cycle', 60 / d.rpm); if (g.ammo > 0 || true) { this.at(e.back, () => { this.emit('pumpback', g); this.emit('eject', g); }); this.at(e.fwd, () => this.emit('pumpfwd', g)); } }
    else if (d.bolt) { this.begin('cycle', d.bolt); if (g.ammo > 0) { this.at(0.22, () => { G.vm.boltAction(d.bolt - 0.22); this.emit('boltup', g); }); this.at(0.46, () => { this.emit('eject', g); }); this.at(d.bolt - 0.16, () => this.emit('boltdown', g)); } }
    else this.emit('eject', g);
  }
  // Z aims without the right mouse button, for trackpads: a tap keeps the sights up until the next tap, a long press aims while it lasts
  aimKey(inp, press, dt) {
    const run = inp.sprint && inp.mz < 0 && !this.cur.def.scope; this.keyT = (this.keyT || 0) + dt; if (press('KeyZ')) { this.adsKey = !this.adsKey; this.keyT = 0; this.keyDown = this.adsKey; this.adsHold = false; }
    if (this.keyDown && !inp.aimKey) { this.keyDown = false; if (this.keyT > 0.28) this.adsKey = false; } if (this.adsKey && (press('Mouse2') || (run && !this.keyDown))) this.adsKey = this.keyDown = this.adsHold = false;
  }
  step(dt, inp) {
    const G = this.g, P = G.player, g = this.cur; if (!g) return; this.t += dt; this.cool -= dt; this.sinceShot += dt; const press = (k) => inp.pressed.includes(k), alive = P.alive;
    // cues
    for (let i = 0; i < this.queue.length; i++) { const q = this.queue[i]; if (this.t >= q.t) { this.queue.splice(i--, 1); q.fn(); if (!this.queue.length && i >= this.queue.length) break; } }
    switch (this.state) { case 'holster': if (this.t >= this.dur) this.draw(); break; case 'draw': case 'cycle': if (this.t >= this.dur) { this.state = 'idle'; } break; case 'reload': if (this.t >= this.dur) this.done(); break; case 'inspect': if (this.t >= this.dur) this.done(); break; }
    // aim
    const block = this.state === 'reload' || this.state === 'holster' || this.state === 'draw' && this.t < this.dur * 0.6 || this.state === 'heal' || this.state === 'throw' || P.mantle || this.state === 'inspect'; if (settings.toggleAds) { if (press('Mouse2')) this.adsHold = !this.adsHold; if (P.sprinting && this.adsHold && !inp.aim) this.adsHold = false; } this.aimKey(inp, press, dt); const want = alive && ((settings.toggleAds ? this.adsHold : inp.aim) || this.adsKey) && !block && !(this.wallNear > 0.75);
    if (want && this.state === 'inspect') this.done(); this.adsV = approach(this.adsV, want ? 1 : 0, dt / (want ? g.adsTime : g.adsTime * 0.85)); const e = smooth(0, 1, this.adsV); this.scoped = g.def.scope ? smooth(0.72, 1, this.adsV) : 0; const cyc = g.def.bolt && this.state === 'cycle' ? 1 - 0.0 : 1; G.zoom = lerp(1, g.def.zoom, g.def.scope ? this.scoped * cyc : e); G.adsK = this.adsV; inp.ads = this.adsV;
    // recoil returns to where the player was pointing
    if (this.sinceShot > 0.05 + Math.min(0.12, 30 / g.def.rpm)) { const r = Math.exp(-dt * lerp(4.6, 6.4, this.adsV)); this.rpT *= r; this.ryT *= r; } P.rp = damp(P.rp || 0, this.rpT, 46, dt); P.ry = damp(P.ry || 0, this.ryT, 46, dt); if (this.sinceShot > 0.28) this.shotN = 0; this.bloom = Math.max(0, this.bloom - dt * g.def.hip * (this.sinceShot > 0.12 ? 4.5 : 1.2));
    // scope sway, steadied by holding the breath
    if (this.scoped > 0.5) { const steady = inp.sprint && this.breath > 0; this.breath = clamp(this.breath + (steady ? -dt / 3.2 : dt / 4)); this.steadyK = damp(this.steadyK || 0, steady ? 1 : 0, 6, dt); this.swayT += dt * lerp(1, 0.3, this.steadyK); const a = lerp(0.0052, 0.0005, this.steadyK) * (1 + P.exert) * (P.crouch > 0.5 ? 0.62 : 1) * (this.breath <= 0.02 ? 1.7 : 1); P.swx = noise1(this.swayT * 0.55, 21) * a + Math.sin(this.swayT * 1.4) * a * 0.3; P.swy = noise1(this.swayT * 0.5, 22) * a + Math.sin(this.swayT * 2.1) * a * 0.35; } else { P.swx = damp(P.swx || 0, 0, 12, dt); P.swy = damp(P.swy || 0, 0, 12, dt); this.breath = Math.min(1, this.breath + dt / 4); }
    // a wall right in front of the barrel
    const el = G.R.camera.matrixWorld.elements, q = this._q || (this._q = {}), len = g.def.slot === 'side' ? 0.5 : 0.72; let wn = 0; if (G.world.level.raycast(P.x, P.y + P.eyeH, P.z, -el[8], -el[9], -el[10], len, q) && q.kind !== 'floor' && q.kind !== 'ceil') wn = clamp((len - q.t) / (len - 0.3)); this.wallNear = wn;
    inp.moveK = g.def.move; inp.noSprint = this.state === 'heal'; if (!alive) { this.wasFire = false; return; }
    // actions
    if (this.state === 'throw') { this.throwT += dt; if (this.throwT > 0.34 && !this.thrown) { this.thrown = true; this.frags--; G.throwFrag(); } if (this.throwT > 0.62) { this.lowered = false; this.done(); } return; }
    if (this.state === 'heal') { this.healT += dt; const dur = 1.9 / this.fast; if (this.healT > dur * 0.62 && !this.healed) { this.healed = true; this.kits--; P.heal(75); this.emit('healed'); } if (this.healT > dur) { this.lowered = false; this.done(); } return; }
    this.kickT = Math.max(0, this.kickT - dt);
    if (press('KeyT')) { this.light = !this.light; this.emit('lighttoggle', this.light); }
    if (press('KeyR')) this.reload(); if (press('KeyV') && this.state === 'idle' && this.adsV < 0.1) { G.vm.inspect(); this.begin('inspect', G.vm.action ? G.vm.actT : 2.6); this.emit('inspect', g); }
    if (press('KeyG') && this.frags > 0 && (this.state === 'idle' || this.state === 'inspect' || this.state === 'reload')) { G.vm.stop(); this.begin('throw', 9); this.throwT = 0; this.thrown = false; this.lowered = true; this.emit('pin'); return; }
    if (press('KeyH') && this.kits > 0 && P.hp < P.maxHp - 1 && (this.state === 'idle' || this.state === 'inspect')) { G.vm.stop(); this.begin('heal', 9); this.healT = 0; this.healed = false; this.lowered = true; this.emit('heal'); return; }
    if (press('KeyF') && this.kickT <= 0 && !G.interact()) { this.kickT = 0.62; P.punch(-2.2, 0, 3); G.vm.low.kick(7); this.emit('kick'); G.later(0.13, () => G.kick()); }
    // swapping
    const ms = this.mains; if (press('Digit1') && ms[0]) this.select(ms[0]); if (press('Digit2')) { if (ms[1]) this.select(ms[1]); else if (this.side) this.select(this.side); } if (press('Digit3') && this.side) this.select(this.side); if (press('KeyX') && this.last && this.guns.includes(this.last)) this.select(this.last); else if (press('KeyX')) { const o = this.guns.find((k) => k !== this.cur); o && this.select(o); } if (inp.wheel && this.state !== 'holster' && this.guns.length > 1) { const i = this.guns.indexOf(this.cur), n = this.guns.length; this.select(this.guns[(i + (inp.wheel > 0 ? 1 : n - 1)) % n]); }
    // trigger
    const fresh = press('Mouse0'); this.buffer = fresh ? 0.16 : this.buffer - dt; const trig = g.def.auto ? inp.fire : this.buffer > 0;
    if (trig && this.state === 'inspect') { G.vm.stop(); this.done(); }
    if (trig && this.state === 'reload' && g.def.shells && g.ammo > 0) this.stopLoad = true;
    if (trig && P.sprinting) { this.holdFire = 0.09; P.sprinting = false; } this.holdFire = Math.max(0, (this.holdFire || 0) - dt); if (inp.fire) inp.noSprint = true;
    if (trig && this.state === 'idle' && this.cool <= 0 && this.holdFire <= 0 && !P.mantle) { if (g.ammo > 0) { let n = 0; do { this.buffer = 0; const c = this.cool; this.shoot(); this.cool += Math.max(c, -dt); n++; } while (g.def.auto && this.cool <= 0 && g.ammo > 0 && n < 3 && this.state === 'idle'); } else if (fresh || !this.wasFire) { this.emit('dry', g); this.buffer = 0; this.cool = 0.2; if (g.reserve > 0) this.reload(); } }
    if (g.ammo === 0 && this.state === 'idle' && g.reserve > 0 && this.sinceShot > 0.35 && !inp.fire && !this.wasFire) this.reload(); this.wasFire = !!inp.fire;
  }
}
export { rand };
