// One descent: floors, waves, what has to be done on each of them, what it pays, and the way down.
import { clamp, damp, rand, randInt, pick, chance, smooth } from '../core/math.js';
import { settings, store } from '../core/settings.js';
import { ROSTER, TYPES } from '../actors/types.js';
import { Gun } from '../player/arsenal.js';
import { Shop } from './economy.js';
import { MISSIONS } from './missions.js';
import { THEMES } from '../world/themes.js';

export const ORDER = ['lobby', 'hotel', 'pool', 'warehouse', 'pipes', 'office'];
// dmg: what they do to you, hit: what you do to them, agg: how hard they push, heal: [quiet seconds, hp a second, up to], vest: armour at the start
export const DIFF = { easy: { name: 'EXPLORER', dmg: 0.48, hit: 1.45, cash: 1.15, agg: 0.75, heal: [3.5, 7, 1], vest: 75 }, normal: { name: 'WANDERER', dmg: 0.68, hit: 1.25, cash: 1, agg: 0.92, heal: [4.5, 5, 0.75], vest: 50 }, hard: { name: 'LOST', dmg: 1, hit: 1.1, cash: 0.95, agg: 1.15, heal: [6, 3, 0.6], vest: 25 }, nightmare: { name: 'HOLLOWED', dmg: 1.45, hit: 1, cash: 0.9, agg: 1.4, heal: [7, 2.5, 0.5], vest: 0 } };
// the first walk through: damage, spread, reaction time, how many fire at once, how many are about
const EASE = [[0.62, 1.45, 1.55, 1, 2], [0.8, 1.22, 1.28, 2, 3], [0.74, 1.14, 1.18, 2, 4], [0.9, 1.05, 1.08, 2, 6], [0.78, 1.12, 1.12, 2, 5], [0.78, 1.10, 1.10, 3, 5], [0.80, 1.10, 1.08, 3, 5], [0.82, 1.08, 1.07, 3, 6], [0.86, 1.06, 1.05, 3, 6], [0.90, 1.04, 1.04, 3, 7], [0.95, 1.02, 1.02, 4, 7]];
const MODS = { blackout: ['BLACKOUT', 'The power is failing.'], ambush: ['AMBUSH', 'They are already close.'], armored: ['HEAVY ARMOR', 'Plates and helmets. Aim for the gaps.'], snipers: ['OVERWATCH', 'Long lanes are not safe.'], fog: ['THICK AIR', 'You will hear them first.'], hunters: ['HUNTERS', 'Elite operators are tracking you.'] };
export const WAVES = 3;
const fresh = () => ({ kills: 0, heads: 0, best: 0, taken: 0, earned: 0, long: 0, time: 0, hollow: 0, frag: 0 });

export class Run {
  constructor(G) {
    this.g = G; G.run = this; G.systems.push(this); this.shop = new Shop(G); this.state = 'idle'; this.t = 0; this.cash = 0; this.score = 0; this.wave = 0; this.depth = 1; this.next = {}; this.markers = []; this.stats = fresh(); this.streak = 0; this.streakT = 0; this.queue = []; this.hurtW = 0; this.mission = null; this.heat = 0; this.best = store.get('best', { score: 0, wave: 0, depth: 0 });
    G.on('kill', (e) => this.onKill(e)); G.on('player:hurt', (e) => { this.hurtW += e.dmg; this.stats.taken += e.dmg; this.heat = Math.min(1, this.heat + e.dmg / 60); }); G.on('player:death', (e) => { this.killer = this.cause(e.from); this.dead(); }); G.on('exit', () => this.descend()); G.on('shot', () => { this.heat = Math.min(1, this.heat + 0.02); });
  }
  get diff() { return DIFF[settings.difficulty] || DIFF.normal; }
  get kinWave() { return ((this.wave - 1) % WAVES) + 1; }
  banner(title, sub = '', kind = '') { this.g.emit('banner', { title, sub, kind }); }
  changed() { this.g.emit('cash', this.cash); }
  pay(n, why = '') { n = Math.round(n * this.diff.cash); this.cash += n; this.stats.earned += n; if (why) this.g.emit('feed', { text: why, cash: n, kind: 'cash' }); this.changed(); }
  set(s) { this.state = s; this.t = 0; this.g.emit('run', s); }

  // ---- a new descent, or back to the last floor ----
  // records are for runs from the top with nothing in the pocket
  keep() { if (this.picked) { this.newDepth = this.newWave = this.newScore = false; return; } store.set('best', this.best); }
  start(depth = 1, cash = null) {
    const G = this.g, W = G.weapons, P = G.player; this.depth = depth; this.wave = (depth - 1) * WAVES; this.cash = 400; this.score = 0; this.stats = fresh(); this.newDepth = this.newWave = this.newScore = false; this.next = {}; G.perks = {}; G.boosts = {}; W.reset(); W.maxFrags = 4; W.maxKits = 3; P.maxHp = P.hp = 100; P.maxArmor = 100; P.armor = this.diff.vest; P.alive = true; this.applyPerks(); this.merc = null; this.seen = new Set(); if (depth > 1) { this.cash += 2600 * (depth - 1); P.armor = Math.max(50, P.armor); } this.picked = cash !== null; if (this.picked) this.cash = cash; this.best = store.get('best', { score: 0, wave: 0, depth: 0 }); return this.enter(depth);
  }
  snapshot() { const G = this.g, W = G.weapons, P = G.player; return { v: 1, picked: this.picked, depth: this.depth, wave: this.wave, cash: this.cash, score: this.score, stats: this.stats, perks: G.perks, next: this.next, guns: W.guns.map((g) => g.save()), cur: W.guns.indexOf(W.cur), frags: W.frags, kits: W.kits, hp: P.hp, armor: P.armor, merc: !!(this.merc || this.hadMerc), diff: settings.difficulty }; }
  resume(s) {
    const G = this.g, W = G.weapons, P = G.player; this.depth = s.depth; this.wave = s.wave; this.cash = s.cash; this.score = s.score; this.stats = { ...fresh(), ...s.stats }; this.picked = !!s.picked; this.next = s.next || {}; G.perks = { ...s.perks }; G.boosts = {}; W.reset(); W.guns = s.guns.map((g) => Gun.load(g)); W.cur = W.guns[clamp(s.cur, 0, W.guns.length - 1)]; W.frags = s.frags; W.kits = s.kits; this.applyPerks(); P.hp = Math.max(s.hp, 60); P.armor = s.armor; P.alive = true; this.seen = new Set(); this.hadMerc = s.merc; settings.difficulty = s.diff || settings.difficulty; return this.enter(s.depth);
  }
  applyPerks(k) { const G = this.g, P = G.player, W = G.weapons, n = (q) => G.perk(q); const a = P.maxHp; P.maxHp = 100 + 20 * n('trauma'); if (k === 'trauma') P.hp += P.maxHp - a; P.maxArmor = 100 + 25 * n('kevlar'); W.maxFrags = 4 + n('bandolier'); W.maxKits = 3 + n('medic'); P.speedK = 1 + 0.08 * n('marathon'); }
  async enter(depth) {
    const G = this.g; this.depth = depth; const have = ORDER.filter((id) => THEMES[id] && !THEMES[id].wip), loop = Math.floor((depth - 1) / ORDER.length), fin = depth === ORDER.length + 1 && !this.won && THEMES.finale; this.theme = fin ? 'finale' : have[(depth - 1 - (depth > ORDER.length && THEMES.finale ? 1 : 0)) % have.length]; this.loop = loop; this.queue = []; this.pending = 0; this.mission = null; this.markers = []; this.streak = 0; this.set('load'); store.set('save', this.snapshot()); const go = () => G.enter(this.theme, (Math.random() * 1e9) | 0, { depth }); try { await go(); } catch (e) { console.error('floor failed, building another', e); await go(); } this.hurtW = 0; this.workers(G.world.level.workers); if (this.merc || this.hadMerc) { this.hadMerc = false; this.merc = null; this.hire(true); }
    store.set('save', this.snapshot()); this.set('arrive'); this.rest = this.wave === 0 ? 11 : 9; const th = G.world.level.theme; this.banner(th.name, th.title, 'floor'); this.plan(); if (depth > (this.best.depth || 0)) { this.newDepth = depth > 1; this.best.depth = depth; this.keep(); }
  }

  // the staff of the office never went home
  async workers(W) { if (!W || !W.length) return; const A = this.g.actors, ep = A.epoch, F = ['business_male_01', 'business_male_03', 'male_adult_09', 'male_adult_02'].sort(() => Math.random() - 0.5).slice(0, 3); for (const [i, w] of W.entries()) { if (A.epoch !== ep) return; const a = await A.spawn('hollow', w.x, w.z, w.yaw, { awake: false, extra: true, look: w.id || F[i % 3] }); if (a) { a.sitAt(w); w.actor = a; } } }
  // ---- what comes next ----
  plan() {
    const n = this.wave + 1, k = (n - 1) % WAVES, boss = n % 5 === 0, swarm = !boss && n >= 4 && n % 5 === 4; let m = 'clear', mod = null; if (boss) m = 'boss'; else if (swarm) m = 'swarm'; else if (n > 1) { const pool = ['cases', 'power', 'uplink', 'hunt', 'clear'].filter((q) => q !== this.lastM && (q !== 'hunt' || n >= 6) && (q !== 'uplink' || n >= 4)); m = n === 2 ? 'cases' : n === 3 ? 'power' : pick(pool); if (m === 'clear' && chance(0.75)) mod = pick(Object.keys(MODS)); }
    this.lastM = m; let count = n < 3 ? 2 + n * 2 : Math.round(3 + n * 1.75 + Math.max(0, n - 8) * 0.8), kinds = []; if (swarm) { for (let i = 0; i < count + 6 + Math.ceil(n / 3); i++) kinds.push(chance(0.25 + Math.min(0.15, (n - 4) * 0.02)) ? 'crawler' : 'hollow'); const b = n >= 6 ? Math.min(3, 1 + Math.floor((n - 6) / 5)) : 0; for (let i = 0; i < b; i++) kinds.splice(Math.floor(kinds.length * rand(0.4, 0.9)), 0, 'brute'); }
    else if (n < 3) { const b = n === 1 ? (chance(0.5) ? 1 : 0) : 2; for (let i = 0; i < count; i++) kinds.push(i < b ? 'bandit' : 'scavenger'); }
    else if (m === 'power') { for (let i = 0; i < Math.round(count * 0.9) + (n > 3 ? 3 : 0); i++) kinds.push(chance(0.72) ? 'hollow' : 'crawler'); }
    else { const w = ROSTER.filter(([, a]) => n >= a).map(([t, , f]) => [t, f(n)]); const add = (t, v) => { const e = w.find((q) => q[0] === t); if (e) e[1] = e[1] * (t === 'sniper' ? 4 : 1) + v; else w.push([t, v]); }; if (mod === 'snipers') add('sniper', 1.6); if (mod === 'hunters') add('elite', 1.5 + n * 0.05); const tot = w.reduce((a, b) => a + b[1], 0); if (m === 'boss') count = Math.max(4, Math.round(count * 0.55)); for (let i = 0; i < count; i++) { let r = Math.random() * tot; for (const [t, v] of w) { r -= v; if (r <= 0) { kinds.push(t); break; } } } if (m === 'boss') { kinds.splice(Math.min(3, kinds.length), 0, 'juggernaut'); if (n >= 15) kinds.splice(kinds.length - 1, 0, 'juggernaut'); } if (m === 'hunt') kinds.splice(2, 0, n >= 11 ? 'elite' : 'soldier'); }
    this.spec = { n, k, m, mod, kinds, max: n <= EASE.length ? EASE[n - 1][4] : Math.min(9, 4 + Math.floor(n / 2.5)) + (swarm ? 3 : 0) }; this.casting(); return this.spec;
  }
  // a handful of faces per wave, faces not met yet first
  casting() { const A = this.g.actors, C = (A.castBy = {}), s = this.seen || (this.seen = new Set()); let n = 0; for (const t of new Set(this.spec.kinds)) { const L = TYPES[t].looks.slice().sort(() => Math.random() - 0.5).sort((a, b) => s.has(a) - s.has(b)).slice(0, t === 'juggernaut' ? 1 : ['sniper', 'heavy', 'elite', 'brute'].includes(t) ? 2 : 4); C[t] = L; for (const l of L) s.add(l); n += L.length; } void n; A.warm(C); }
  tune(n) { const A = this.g.actors, D = this.diff, m = this.spec.mod; A.tough = 1 + Math.min(0.9, (n - 1) * 0.045) + (m === 'armored' ? 0.35 : 0); A.speed = 1 + Math.min(0.25, (n - 1) * 0.015); A.spread = Math.max(0.62, 1.15 - (n - 1) * 0.03) / (0.6 + 0.4 * D.agg); A.react = Math.max(0.65, 1.15 - (n - 1) * 0.025) / (0.5 + 0.5 * D.agg); A.dmg = (1 + Math.min(0.35, (n - 1) * 0.02)) * D.dmg; A.shooters = Math.min(5, 2 + Math.floor(n / 4)) + (D.agg > 1.3 ? 1 : 0); A.agg = D.agg; A.fuzz = m === 'ambush' ? 3 : 9; this.g.dmgK = D.hit; A.early = n < 3 && this.diff !== DIFF.nightmare ? n : 0; const E = EASE[n - 1]; if (E) { const q = D.dmg > 1.2 ? 0.4 : 1, w = (v) => 1 + (v - 1) * q; A.dmg *= w(E[0]); A.spread *= w(E[1]); A.react *= w(E[2]); A.shooters = Math.min(A.shooters, E[3] + (q < 1 ? 1 : 0)); } }
  startWave() {
    const G = this.g, S = this.spec; this.wave = S.n; this.tune(S.n); G.boosts = this.next; this.next = {}; if (G.boosts.adrenaline) G.player.speedK *= 1.15; this.queue = S.kinds.slice(); if (!['boss', 'hunt', 'swarm'].includes(S.m)) this.queue.sort(() => Math.random() - 0.5); this.spawnT = S.mod === 'ambush' ? 0.2 : 1.4; this.hurtW = 0; this.lowT = 0; this.mission = new MISSIONS[S.m](this); this.set('wave'); const M = S.mod && MODS[S.mod]; const [a, b] = this.mission.title(); this.banner(M ? M[0] : a, M ? M[1] : b, S.m); this.modOn(S.mod, true); G.audio.score.sting(S.m === 'boss' ? 'boss' : S.m === 'swarm' ? 'horde' : 'wave'); this.mission.start(); this.total = this.queue.length;
  }
  modOn(m, on) { const G = this.g, F = G.R; if (m === 'blackout') { if (on) this.dark(true, 0.45); else this.dark(false); } if (m === 'fog') this.fogK = on ? 3.2 : 1; void F; }
  // the lamps die, or most of them come back
  dark(on, rest = 0) { const G = this.g, L = G.world.lights; if (on) { this.lit = rest; for (const l of L.list) if (!l.exit) l.emergency = chance(rest * 0.3) && l.state === 'on'; this.darkT = 1; G.audio.play('breaker', { g: 0.8, wet: 1.4 }); G.audio.score.sting('dark'); G.emit('hum', 0); } else { this.darkT = 0; for (const l of L.list) if (!l.exit) l.emergency = false; if (L.blackout > 0.5) { G.audio.play('breaker_on', { g: 0.8, wet: 1.4 }); G.emit('hum', 1); } } }

  // ---- bringing them in ----
  async bring(type, at = null, o = {}) { const G = this.g, A = G.actors, S = this.spec, close = S && S.mod === 'ambush'; const p = at || A.place(close ? 9 : 14, close ? 20 : 34, true) || A.place(11, 40, true); if (!p) return null; this.pending++; const id = this.depth; try { const a = await A.spawn(type, p.x, p.z, Math.atan2(G.player.x - p.x, G.player.z - p.z), o); if (a && this.depth !== id) { a.dispose && a.dispose(); return null; } return a; } finally { this.pending--; } }
  spawning(dt) {
    const S = this.spec, A = this.g.actors, live = A.count() + this.pending; this.spawnT -= dt; if (this.spawnT > 0 || live >= S.max || !this.queue.length) return; const M = this.mission; if (M.hold && M.hold(live)) { this.spawnT = 0.5; return; } const hol = TYPES[this.queue[0]].kind === 'hollow', n = Math.min(this.queue.length, S.max - live, hol ? randInt(1, 3) : randInt(1, 3)); const p = A.place(S.mod === 'ambush' ? 9 : 14, S.mod === 'ambush' ? 20 : 34, true); if (!p) { this.spawnT = 0.4; return; } const N = this.g.world.nav; for (let i = 0; i < n; i++) { const t = this.queue.shift(); let q = p; for (let j = 0; i && j < 12; j++) { const a = rand(0, 6.28), r = rand(1, 2.4), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (N.open(N.at(x, z)) && N.walk(p.x, p.z, x, z)) { q = { x, z }; break; } } this.g.later(i * 0.12, () => { this.bring(t, q).then((a) => a && this.mission && this.mission.spawned && this.mission.spawned(a, t)); }); } this.spawnT = rand(1.1, 2.6) * (S.m === 'swarm' ? 0.6 : 1) * (live < 2 ? 0.4 : 1);
  }

  // ---- money ----
  onKill({ a, type, by, head, dist, blast, melee, gun, b }) {
    if (this.state === 'idle' || this.state === 'dead') return; const T = a.T, tags = []; let k = 1; this.stats.kills++; if (a.team === 'hollow') this.stats.hollow++; if (by === 'player') { this.streak = this.streakT > 0 ? this.streak + 1 : 1; this.streakT = 4.5; if (head) { k += 0.5; this.stats.heads++; tags.push('HEADSHOT'); } if (dist > 20) { k += 0.25; tags.push('LONG SHOT'); } if (blast) { k += 0.25; this.stats.frag++; tags.push('EXPLOSIVE'); } if (melee) { k += 0.4; tags.push('BOOT'); } if (b && b.bled) tags.push('BLED OUT'); if (b && b.walls) { k += 0.25; tags.push('WALLBANG'); } if (this.streak > 1) { k += Math.min(0.6, 0.12 * (this.streak - 1)); if (this.streak > 2) tags.push(`×${this.streak}`); } if (this.g.player.hp < 25) { k += 0.2; tags.push('CLOSE CALL'); } this.stats.long = Math.max(this.stats.long, dist); this.stats.best = Math.max(this.stats.best, this.streak); } else if (by === 'ally') { k = 0.5; tags.push('ASSIST'); } else if (by === 'other') k = 0.4;
    const n = Math.round(T.cash * k * (1 + 0.04 * (this.wave - 1)) * this.diff.cash); this.cash += n; this.stats.earned += n; this.score += Math.round(T.score * k); this.g.emit('feed', { text: T.name.toUpperCase(), tags, cash: n, kind: head ? 'head' : 'kill', gun: gun && gun.id }); this.changed(); if (T.boss && by === 'player') { this.g.slow = 0.35; this.g.slowT = 0.9; } this.heat = Math.min(1, this.heat + 0.12);
  }
  hire(free) { const G = this.g, P = G.player; if (this.merc && this.merc.alive) return false; const N = G.world.nav; let p = null; for (let i = 0; i < 40 && !p; i++) { const a = P.yaw + rand(-1, 1) * 1.5, r = rand(1.4, 3), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; if (N.open(N.at(x, z)) && N.walk(P.x, P.z, x, z)) p = { x, z }; } if (!p) p = { x: P.x, z: P.z }; this.merc = { alive: true, pending: true }; G.actors.hire(p.x, p.z).then((a) => { this.merc = a; if (a && !free) G.actors.bark(a, 'ack', 1); }); return true; }

  // ---- the floor goes quiet ----
  clearWave() {
    const G = this.g, n = this.wave, S = this.spec; this.mission.end && this.mission.end(); this.modOn(S.mod, false); this.dark(false); this.markers = []; G.boosts = {}; this.applyPerks(); const base = 150 + 60 * n + (S.m === 'boss' ? 600 : 0) + (this.mission.bonus || 0), clean = this.hurtW < 1 ? 250 : this.hurtW < 25 ? 100 : 0; this.score += 500 + n * 100; G.player.heal(20); const last = n % WAVES === 0; this.pay(base, 'WAVE ' + n + ' CLEAR'); if (clean) this.pay(clean, clean > 200 ? 'UNTOUCHED' : 'CLEAN'); if (n > (this.best.wave || 0)) { this.best.wave = n; this.newWave = true; } if (this.score > (this.best.score || 0)) { this.best.score = this.score; this.newScore = true; } this.keep(); G.audio.score.sting('clear'); this.mission = null;
    if (last) { this.set('exit'); this.exitT = 5; this.banner('FLOOR CLEAR', 'Something opened that was not there before.', 'clear'); } else { this.set('rest'); this.rest = 45; this.banner('WAVE ' + n + ' CLEAR', 'Resupply. Press B for the quartermaster.', 'clear'); } this.plan();
  }
  // one line on how it ended
  cause(f) {
    const P = this.g.player; if (f === 'fall') return 'The floor was further down than it looked.'; const o = f && (f.owner || f.a || f); if (!o) return ''; if (o === P) return 'Your own grenade. It happens to better people.'; if (f.smiler || f.grin) return 'Something in the dark was smiling.'; if (!o.T) return ''; const d = Math.round(Math.hypot(o.x - P.x, o.z - P.z)), n = o.T.name.toLowerCase(), an = /^[aeiou]/.test(n) ? 'An' : 'A'; return o.team === 'hollow' ? `${an} ${n} got its hands on you.` : f.blast ? `${an} ${n} and a grenade.` : `${an} ${n} with ${o.gd ? (/^[AEFHILMNORSX]/.test(o.gd.name) ? 'an ' : 'a ') + o.gd.name : 'a weapon'}, ${d < 2 ? 'close enough to touch' : d + ' metres away'}.`;
  }
  dead() { if (this.state === 'dead' || this.state === 'idle') return; this.set('dead'); const G = this.g; G.slow = 0.3; G.slowT = 1.6; G.audio.score.sting('dead'); if (this.score > (this.best.score || 0)) this.best.score = this.score; this.keep(); }
  descend() { if (this.state === 'fall') return; const G = this.g; this.set('fall'); G.frozen = true; G.audio.score.sting('descend'); G.audio.play('whoosh', { g: 0.9, r: 0.45, wet: 2 }); G.R.fxState.glitch = 1.6; G.R.fxState.blind = 1; G.fade(1, 1.1); this.pay(200 + 100 * this.depth, 'DESCENT'); }

  // ---- time ----
  step(dt, inp) {
    const G = this.g, P = G.player; this.t += dt; if (this.state === 'idle') return; if ((this.state === 'rest' || this.state === 'arrive') && inp && inp.pressed.includes('KeyN')) this.skip = true; this.stats.time += dt; this.heat = Math.max(0, this.heat - dt * 0.09); if (this.streakT > 0) { this.streakT -= dt; if (this.streakT <= 0) this.streak = 0; } { const [q, h, u] = this.diff.heal; if (P.alive && P.time - P.lastHurt > q && P.hp < P.maxHp * (G.perk('wind') ? 1 : u)) P.heal((h + 3 * G.perk('wind')) * dt); }
    const L = G.world.lights; if (L) { const b = this.darkT || 0; L.blackout = b ? Math.min(1, L.blackout + dt * 0.9) : Math.max(0, L.blackout - dt * 1.1); } this.fogV = damp(this.fogV || 1, this.fogK || 1, 0.7, dt); G.R.fogK = this.fogV;
    switch (this.state) {
      case 'arrive': case 'rest': if (!this.skip) this.rest -= dt; if (this.rest <= 0 || this.skip) { this.skip = false; this.startWave(); } break;
      case 'wave': { this.spawning(dt); const M = this.mission; M.step(dt); this.markers = M.markers; const live = G.actors.count() + this.pending; if (live <= 2 && !this.queue.length) { G.actors.fuzz = 2; this.lowT += dt; } if (M.done && !live && !this.queue.length) this.clearWave(); break; }
      case 'exit': if (this.exitT > 0) { this.exitT -= dt; if (this.exitT <= 0) { if (!G.door.appear()) this.descend(); else this.g.emit('note', 'FIND THE DOOR'); } } else if (G.door.on) this.markers = [{ x: G.door.e.x, y: 1.5, z: G.door.e.z, label: 'DOOR', kind: 'exit' }]; break;
      case 'fall': if (this.t > 1.5) { this.state = 'load'; this.enter(this.depth + 1).finally(() => { G.frozen = false; }); } break;
      case 'dead': if (this.t > 2.4 && !this.shown) { this.shown = true; G.emit('gameover'); } break;
    } if (this.state !== 'dead') this.shown = false;
  }
  get safe() { return this.state === 'rest' || this.state === 'arrive' || this.state === 'exit'; }
  frame(dt) {
    const S = this.g.audio.score, A = this.g.actors; if (!S || !this.spec || this.state === 'idle') return; let m = 'off', k = 0.4; if (this.state === 'wave') { let hot = 0; for (const a of A.list) if (a.team !== 'ally' && (a.state === 'fight' || a.state === 'chase' || a.state === 'charge')) hot++; this.hotK = damp(this.hotK || 0, clamp(hot / 4 + this.heat * 0.6), hot ? 1.5 : 0.25, dt); k = this.hotK; m = this.spec.m === 'boss' ? 'boss' : this.spec.m === 'swarm' || this.spec.m === 'power' ? (k > 0.15 ? 'horde' : 'hunt') : k > 0.14 ? 'fight' : 'hunt'; if (m === 'boss') k = Math.max(k, 0.45); } else if (this.safe) m = 'calm'; else if (this.state === 'dead') m = 'hunt'; if (this.theme === 'finale' && this.state === 'wave') { m = 'finale'; k = 1; } S.set(m, k); this.g.audio.tension = k;
  }
}
void smooth;
