// The stage the drama is performed on: people, paths, light, and the player.
import * as THREE from '../../vendor/three.module.min.js';
import { buildRoom, MARKS, W, D } from './room.js';
import { Actor } from './actor.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const CELL = .2, NX = Math.ceil(W * 2 / CELL), NZ = Math.ceil(D * 2 / CELL);
const LOOK = { basket: [-2.55, .75, -1.35], photos: [.5, 1.6, D], window: [0, 1.7, -6], piano: [2.75, .9, 3.1], heater: [-3.9, .4, -2.7], turntable: [4.0, 1.0, -.55], tapes: [4.1, 1.2, -2.4], phone: [1.85, 1.05, -1.4], door: [-W, 1.4, 1.75], kettle: [-4.2, 1.0, -.95], mic: [-.5, 1.25, -1.6], clock: [0, 2.46, -D] };
const TUNES = { theme: 'theme', organ: 'organ', sofly: 'sofly', rain: 'rain', runout: 'runout' };

export class Stage {
  constructor(canvas, audio, ui) {
    this.audio = audio; this.ui = ui; this.smooth = false; this.tension = 14; this.t = 0; this.state = null; this.keys = {}; this.player = { pos: V(-3.15, 0, 1.75), yaw: -.86, pitch: -.02, bob: 0, sit: 0, vel: V(0, 0, 0) };
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.08;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#0b191c'); this.scene.fog = new THREE.Fog('#16292b', 6, 19);
    this.cam = new THREE.PerspectiveCamera(58, 1, .06, 40); this.scene.add(this.cam); this.fill = new THREE.PointLight('#ffe2bd', 1.15, 4.4, 1.3); this.fill.position.set(.25, .35, .1); this.cam.add(this.fill);
    Object.assign(this, buildRoom(this.scene)); this.grid(); this.actors = { nell: new Actor('nell', this.scene, this), dez: new Actor('dez', this.scene, this) };
    this.actors.nell.pos.set(-.55, 0, -2.3); this.actors.dez.pos.set(1.1, 0, -2.3); this.ray = new THREE.Raycaster(); this.airGlow = 0; this.dawn = 0; this.warm = 0; this.linesLit = 0; this.reel = 0; this.spin = 1; this.doorT = 0; this.resize(); this.rec = 'theme'; this.recs = ['theme', 'organ']; this.lightK = 1;
  }
  resize() { const w = this.r.domElement.clientWidth || innerWidth, h = this.r.domElement.clientHeight || innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.quality || 1.75)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h ? 74 : 58; this.cam.updateProjectionMatrix(); }

  // ---- getting about ----
  grid() { this.walk = new Uint8Array(NX * NZ).fill(1); const pad = .24; for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const x = -W + (i + .5) * CELL, z = -D + (j + .5) * CELL; if (Math.abs(x) > W - .3 || Math.abs(z) > D - .3 || this.solid.some(([a, b, c, d]) => x > a - pad && x < c + pad && z > b - pad && z < d + pad)) this.walk[j * NX + i] = 0; } }
  cell(p) { return [clamp(Math.floor((p.x + W) / CELL), 0, NX - 1), clamp(Math.floor((p.z + D) / CELL), 0, NZ - 1)]; }
  free(i, j) { return i >= 0 && j >= 0 && i < NX && j < NZ && this.walk[j * NX + i] === 1; }
  nearest(p) { const [i, j] = this.cell(p); if (this.free(i, j)) return [i, j]; for (let r = 1; r < 14; r++) { let b = null, bd = 1e9; for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) if (Math.max(Math.abs(a), Math.abs(c)) === r && this.free(i + a, j + c)) { const d = a * a + c * c; if (d < bd) { bd = d; b = [i + a, j + c]; } } if (b) return b; } return [i, j]; }
  clear(a, b) { const n = Math.ceil(a.distanceTo(b) / .08); for (let k = 1; k < n; k++) { const p = a.clone().lerp(b, k / n), [i, j] = this.cell(p); if (!this.free(i, j)) return false; } return true; }
  findPath(from, to) {
    const S = this.nearest(from), G = this.nearest(to), key = (i, j) => j * NX + i, g = new Float32Array(NX * NZ).fill(1e9), prev = new Int32Array(NX * NZ).fill(-1), open = [[0, ...S]]; g[key(...S)] = 0; const done = new Uint8Array(NX * NZ);
    while (open.length) { let m = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[m][0]) m = k; const [, i, j] = open.splice(m, 1)[0], k0 = key(i, j); if (done[k0]) continue; done[k0] = 1; if (i === G[0] && j === G[1]) break; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; if (!this.free(i + a, j + b) || (a && b && (!this.free(i + a, j) || !this.free(i, j + b)))) continue; const k1 = key(i + a, j + b), c = g[k0] + (a && b ? 1.414 : 1); if (c < g[k1]) { g[k1] = c; prev[k1] = k0; open.push([c + Math.hypot(i + a - G[0], j + b - G[1]), i + a, j + b]); } } }
    let k = key(...G); if (prev[k] < 0 && k !== key(...S)) return [to.clone()]; const cells = []; while (k >= 0) { cells.push(V(-W + (k % NX + .5) * CELL, 0, -D + (Math.floor(k / NX) + .5) * CELL)); k = prev[k]; } cells.reverse(); cells[cells.length - 1] = this.free(...this.cell(to)) ? to.clone().setY(0) : cells.at(-1);
    const out = []; let a = from.clone().setY(0), i = 0; while (i < cells.length - 1) { let j = cells.length - 1; while (j > i + 1 && !this.clear(a, cells[j])) j--; out.push(cells[j]); a = cells[j]; i = j; } return out.length ? out : [cells.at(-1)];
  }
  blocked(actor, dx, dz) { const o = actor.name === 'nell' ? this.actors.dez : this.actors.nell; for (const q of [o.offstage ? null : o.pos, this.player.pos]) { if (!q) continue; const x = q.x - actor.pos.x, z = q.z - actor.pos.z, d = Math.hypot(x, z); if (d < .62 && (x * dx + z * dz) / (d || 1) > .55) return true; } return false; }
  onStep(a) { this.audio.sfx('step', [a.pos.x, .1, a.pos.z]); }

  // Spots near the player that are free, in view and not on top of anyone.
  nearPlayer(dist, ang) { const p = this.player; for (const [dd, da] of [[0, 0], [0, .5], [0, -.5], [.25, .3], [.25, -.3], [-.2, .8], [-.2, -.8], [.5, 0], [.4, 1.2], [.4, -1.2]]) { const a = p.yaw + ang + da, d = dist + dd, q = V(p.pos.x - Math.sin(a) * d, 0, p.pos.z - Math.cos(a) * d); if (this.free(...this.cell(q)) && this.clear(p.pos, q)) return q; } return V(-.3, 0, .2); }
  resolve(t, actor) {
    if (t === 'P') return V(this.player.pos.x, this.cam.position.y - .03, this.player.pos.z); if (t === 'N' || t === 'D') { const a = this.actors[t === 'N' ? 'nell' : 'dez']; return a === actor || a.offstage ? null : a.headPos(); }
    if (t === 'away') { const a = actor.yaw + 1.1; return V(actor.pos.x + Math.sin(a) * 3, .7, actor.pos.z + Math.cos(a) * 3); } const l = LOOK[t]; return l ? V(...l) : null;
  }
  // With no direction, people look at whoever matters: the speaker, the listener, then away for a moment.
  socialGaze(a) { const o = this.actors[a.name === 'nell' ? 'dez' : 'nell'], P = this.resolve('P', a), O = o.offstage ? null : o.headPos(); if (this.typing) return P; if (!a.speaking && o.speaking && !o.offstage) return Math.sin(this.t * .31 + a.seed) > .55 ? P : O; const s = Math.sin(this.t * .23 + a.seed) + Math.sin(this.t * .53 + a.seed * 2) * .6; if (a.speaking) return s > .7 && O ? O : s < -1.25 ? this.resolve('away', a) : (this.addr?.[a.name] === 'other' && O ? O : P); return s > .55 && O ? O : s < -1.1 ? this.resolve('window', a) : P; }

  // ---- what the drama asks for ----
  say(who, text, mood, id) {
    const c = this.audio.clip(id), dur = c ? c.d : .5 + text.split(/\s+/).length * .34, a = this.actors[who], air = this.state?.onAir;
    if (a) { a.say(text, mood, dur, c?.e); this.addr ||= {}; this.addr[who] = /\b(Nell|Dez|Desmond)\b/.test(text) ? 'other' : null; } this.audio.speak(who, id, air); this.ui.subtitle(who, text, dur, mood, air); return dur;
  }
  cut(who) { this.actors[who]?.cut(); if (this.audio.ready) this.audio.hush(who); this.ui.cutSubtitle(who); }
  nameClip(who, name) { const id = name && `name_${who}_${name.toLowerCase()}`; return id && this.audio.has(id) ? id : null; }
  nextRecord() { return this.wantRec = this.rec === 'organ' ? 'theme' : 'organ'; }
  ack(r) { for (const a of Object.values(this.actors)) { if (!a.speaking && !a.offstage) { a.look('P', 1.6); if (r.acts.some(x => x.act === 'yes' || x.act === 'comfort') && Math.random() < .5) a.gesture('nod'); } } }
  action(verb, who, args) {
    const a = this.actors[who];
    if (a) {
      if (verb === 'look') return a.look(args[0], args[1] === 'glance' ? 1.8 : 6); if (verb === 'face') return a.setFace(args[0]); if (verb === 'gesture') { a.gesture(args[0]); if (args[0] === 'hug') { const o = this.actors.dez, m = this.actors.nell; m.goto(V(o.pos.x - .42, 0, o.pos.z), Math.PI / 2); m.look('D', 6); o.look('N', 6); setTimeout(() => o.gesture('hug'), 400); } return; }
      if (verb === 'goto') return this.send(a, args[0]);
    }
    if (verb === 'air') { this.audio.sfx('switch', [.3, 1, -1.4]); this.on = args[0] === 'on'; if (this.on) this.audio.duck(true); else this.audio.duck(false); this.ui.air(this.on); return; }
    if (verb === 'music') { let k = args[0]; if (k === 'duck') return this.audio.duck(true); if (k === 'next') k = this.rec === 'organ' ? 'theme' : Math.random() < .3 ? 'organ' : 'theme'; if (k === 'stop') { this.spin = 0; return this.audio.tune(null, { fade: 1.6 }); } if (TUNES[k]) { if (this.recs.includes(k)) { this.rec = k; this.audio.sfx('needle', [4, 1, -.5]); } this.spin = k === 'rain' || k === 'sofly' ? 0 : 1; this.audio.tune(TUNES[k], { vol: { theme: .34, organ: .27, sofly: .30, rain: .8, runout: .55 }[k], fade: k === 'rain' ? .1 : .8 }); if (this.on) this.audio.duck(k !== 'sofly' && k !== 'rain'); } return; }
    if (verb === 'phone') { if (args[0] === 'ring') { this.ringing = true; this.ringT = 0; } if (args[0] === 'stop') this.ringing = false; if (args[0] === 'lights') this.linesLit = 5; return; }
    if (verb === 'sfx') { const at = { door: [-W, 1, 1.75], doorslam: [-W, 1, 1.75], clunk: [-3.9, .5, -2.7], tape: [4.1, 1.1, -2.4], tapeend: [4.1, 1.1, -2.4], heateroff: [-3.9, .4, -2.7] }[args[0]] || [1.8, 1, -1.4]; if (args[0].startsWith('door')) this.doorT = 1.4; if (args[0] === 'tape') this.reel = 1; if (args[0] === 'tapeend') this.reel = 0; if (args[0] === 'heateroff') this.heatOff = true; return this.audio.sfx(args[0], at); }
    if (verb === 'light') { if (args[0] === 'dawn') this.toDawn = 1; if (args[0] === 'warm') this.toWarm = 1; }
  }
  send(a, mark) {
    if (a.offstage && mark !== 'out') { a.offstage = false; a.pos.set(-4.0, 0, 1.75); this.doorT = 1.2; } let m = MARKS[a.name === 'dez' && mark === 'centre' ? 'centreD' : mark], p, face = null; if (mark === 'greet') p = this.nearPlayer(1.45, -.28); else if (mark === 'greetN') p = this.nearPlayer(1.55, .30); else if (mark === 'near') p = this.nearPlayer(1.4, .30); else if (mark === 'near2') p = this.nearPlayer(1.45, -.34); else { p = V(m[0], 0, m[1]); face = m[2]; if (mark === 'coat' && a.name === 'dez') p.z += .55; }
    a.goto(p, face); if (['mic', 'micD', 'board'].includes(mark)) a.goal.pose = 'desk'; if (mark === 'out') { a.goal.then = () => { a.offstage = true; this.doorT = 1.2; }; }
    a.look(mark === 'out' || mark === 'door' || mark === 'coat' ? 'door' : LOOK[mark] ? mark : 'P', 2.5);
  }

  // ---- the player ----
  turn(dx, dy) { const p = this.player; this.sinceLook = 0; p.yaw -= dx; p.pitch = clamp(p.pitch - dy, -1.0, .9); }
  collide(x, z) { const r = .24; if (Math.abs(x) > W - r - .05 || Math.abs(z) > D - r - .05) return true; return this.solid.some(([a, b, c, d]) => x > a - r && x < c + r && z > b - r && z < d + r); }
  walkTo(p) { this.auto = this.findPath(this.player.pos, p); this.player.sitting = false; }
  sit() { this.player.sitting = true; this.auto = null; this.player.pos.set(-1.35, 0, 2.28); this.player.yaw = 0; }
  movePlayer(dt) {
    const p = this.player, k = this.keys; let f = (k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0); const turn = (k.ArrowLeft ? 1 : 0) - (k.ArrowRight ? 1 : 0), s = k.strafe || 0; p.yaw += turn * dt * 1.9; this.sinceLook = turn || f || s || this.auto?.length ? 0 : (this.sinceLook ?? 9) + dt; if (this.assist) this.follow(dt); if (f || s) { this.auto = null; p.sitting = false; } let vx = -Math.sin(p.yaw) * f + Math.cos(p.yaw) * s, vz = -Math.cos(p.yaw) * f - Math.sin(p.yaw) * s;
    if (this.auto?.length) { const q = this.auto[0], dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz); if (d < .12) this.auto.shift(); else { vx = dx / d; vz = dz / d; } }
    const l = Math.hypot(vx, vz) || 1, sp = 1.75; p.vel.x += (vx / l * (vx || vz ? sp : 0) - p.vel.x) * (1 - Math.exp(-dt * 9)); p.vel.z += (vz / l * (vx || vz ? sp : 0) - p.vel.z) * (1 - Math.exp(-dt * 9)); let nx = p.pos.x + p.vel.x * dt, nz = p.pos.z + p.vel.z * dt;
    for (const a of Object.values(this.actors)) if (!a.offstage) { const dx = nx - a.pos.x, dz = nz - a.pos.z, d = Math.hypot(dx, dz); if (d < .52 && d > .001) { nx = a.pos.x + dx / d * .52; nz = a.pos.z + dz / d * .52; } }
    if (!p.sitting) { if (!this.collide(nx, p.pos.z)) p.pos.x = nx; if (!this.collide(p.pos.x, nz)) p.pos.z = nz; } const v = Math.hypot(p.vel.x, p.vel.z); p.bob += v * dt * 5.4; this.pstep = (this.pstep || 0) + v * dt; if (this.pstep > .72) { this.pstep = 0; this.audio.sfx('step', [p.pos.x, .1, p.pos.z]); } p.sit += ((p.sitting ? 1 : 0) - p.sit) * (1 - Math.exp(-dt * 5));
    this.cam.position.set(p.pos.x, 1.56 - p.sit * .44 + Math.sin(p.bob * 2) * .012 * Math.min(1, v), p.pos.z + p.sit * .22); this.cam.rotation.set(p.pitch, p.yaw, Math.sin(p.bob) * .003 * v, 'YXZ');
  }
  // If the player has left the view alone for a few seconds, drift toward the talk.
  follow(dt) {
    const p = this.player; if (this.sinceLook < 3.5) { this.followV = 0; return; } const live = Object.values(this.actors).filter(a => !a.offstage); if (!live.length) return;
    const sp = live.find(a => a.speaking), ang = a => { const d = Math.atan2(-(a.pos.x - p.pos.x), -(a.pos.z - p.pos.z)) - p.yaw; return Math.atan2(Math.sin(d), Math.cos(d)); }; if (sp) this.lastSp = sp; const who = this.lastSp && !this.lastSp.offstage ? this.lastSp : live[0]; let d = ang(who);
    if (live.length === 2) { const o = live.find(a => a !== who), e = ang(o); if (Math.abs(d - e) < .85) d = d * .65 + e * .35; }
    const slack = .16, want = Math.abs(d) > slack ? (d - Math.sign(d) * slack) * 1.5 : 0; this.followV = (this.followV || 0) + (clamp(want, -1.1, 1.1) - (this.followV || 0)) * (1 - Math.exp(-dt * 2.5)); p.yaw += this.followV * dt; p.pitch += (-.03 - p.pitch) * dt * .6;
  }
  // What is under the pointer?
  hit(x, y) {
    this.ray.setFromCamera({ x, y }, this.cam); let best = null; for (const a of Object.values(this.actors)) if (!a.offstage) { const o = this.ray.ray, c = V(a.pos.x, 0, a.pos.z), t = V(c.x - o.origin.x, 0, c.z - o.origin.z).dot(V(o.direction.x, 0, o.direction.z)) / (o.direction.x ** 2 + o.direction.z ** 2); if (t > 0) { const q = o.at(t, V(0, 0, 0)); if (Math.hypot(q.x - c.x, q.z - c.z) < .24 && q.y > .7 && q.y < 1.86 && (!best || t < best.t)) best = { t, id: a.name, text: `Put a hand on ${a.name === 'nell' ? 'Nell' : 'Dez'}’s arm`, dist: Math.hypot(c.x - o.origin.x, c.z - o.origin.z) }; } }
    const h = this.ray.intersectObjects(this.hot, false)[0]; if (h && (!best || h.distance < best.dist)) best = { ...h.object.userData.pick, dist: Math.hypot(h.point.x - this.cam.position.x, h.point.z - this.cam.position.z), point: h.point }; return best;
  }
  floorAt(x, y) { this.ray.setFromCamera({ x, y }, this.cam); const d = this.ray.ray.direction, o = this.ray.ray.origin; if (d.y > -.05) return null; const p = this.ray.ray.at(-o.y / d.y, V(0, 0, 0)); if (Math.abs(p.x) > W - .2 || Math.abs(p.z) > D - .2) return null; const [i, j] = this.nearest(p); return V(-W + (i + .5) * CELL, 0, -D + (j + .5) * CELL); }
  facing() { let b = null, bd = .55; const f = V(-Math.sin(this.player.yaw), 0, -Math.cos(this.player.yaw)); for (const a of Object.values(this.actors)) if (!a.offstage) { const v = V(a.pos.x - this.player.pos.x, 0, a.pos.z - this.player.pos.z), d = v.length(); const ang = Math.acos(clamp(v.dot(f) / (d || 1), -1, 1)); if (ang < bd) { bd = ang; b = a.name; } } return b; }

  update(dt, clock = 22) {
    this.t += dt; const t = this.t, A = this.anim, L = this.L; this.tension = this.state?.tension ?? 14; if (!this.cine) this.movePlayer(dt); for (const a of Object.values(this.actors)) { a.update(dt); if (!a.offstage) this.audio.place(a.name, a.headPos()); else this.audio.place(a.name, V(-6.5, 1, 2)); }
    const f = this.cam.getWorldDirection(V(0, 0, 0)); this.audio.listener(this.cam.position, f);
    this.airGlow += ((this.on ? 1 : 0) - this.airGlow) * (1 - Math.exp(-dt * 14)); A.air.forEach(m => { m.emissiveIntensity = this.airGlow * 2.6; m.color.setRGB(.30 + .7 * this.airGlow, .12 + .1 * this.airGlow, .09); }); L.air.intensity = this.airGlow * 5; A.knob.material.emissiveIntensity = .2 + this.airGlow * 1.8; A.lever.rotation.x = this.on ? .35 : -.25;
    this.dawn += ((this.toDawn || 0) - this.dawn) * dt * .35; this.warm += ((this.toWarm || 0) - this.warm) * dt * .5; const flick = 1 + Math.sin(t * 13) * .02 + (Math.sin(t * 2.1) > .985 ? -.10 : 0); L.key.intensity = 17 * flick * (1 - this.dawn * .5); L.key2.intensity = 15 * flick * (1 - this.dawn * .5); L.hemi.intensity = 1.15 + this.dawn * 1.7; L.hemi.color.setRGB(.62 + this.dawn * .36, .74 + this.dawn * .04, .76 - this.dawn * .14); L.moon.intensity = .55 + this.dawn * 2.2; L.moon.color.setRGB(.5 + .5 * this.dawn, .7, .74 - .2 * this.dawn); A.sky.material.color.setRGB(1 + this.dawn * 1.7, 1 + this.dawn * .95, 1 + this.dawn * .7);
    this.heat = (this.heat ?? 1) + ((this.heatOff ? 0 : 1) - (this.heat ?? 1)) * dt * .8; const hf = this.heat * (1 + Math.sin(t * 9) * .06); L.heat.intensity = 2.4 * hf; A.coils.forEach((c, i) => { c.material.emissiveIntensity = (1.4 + Math.sin(t * 7 + i) * .15) * this.heat; });
    // the light comes round every nine seconds
    const la = t / 9 * Math.PI * 2; A.beam.rotation.y = la; A.lamp.scale.setScalar(1 + 1.6 * Math.max(0, Math.cos(la - Math.PI / 2)) ** 12); const pass = (t % 9) / 9, vis = Math.max(0, 1 - Math.abs(pass - .5) * 9); L.sweep.intensity = 60 * vis; L.sweep.target.position.set(3.5 - pass * 7, 2.3, 3.4);
    const sp = A.snow.geometry.attributes.position; const calm = 1 - this.dawn * .85; for (let i = 0; i < sp.count; i++) { let y = sp.getY(i) - dt * (.5 + (i % 7) * .09) * calm, x = sp.getX(i) + dt * (.55 + Math.sin(t * .4 + i) * .35) * calm; if (y < -.6) y = 5; if (x > 6) x = -6; sp.setXY(i, x, y); } sp.needsUpdate = true; A.snow.material.opacity = .9 * (1 - this.dawn * .7);
    A.platters.forEach((p, i) => { const on = i === (this.rec === 'organ' ? 1 : 0) && this.spin; p.disc.rotation.y -= dt * 3.4 * (on ? 1 : 0); p.arm.rotation.y += ((on ? -.95 : -.05) - p.arm.rotation.y) * dt * 4; }); A.reels.forEach((r, i) => { r.rotation.x += dt * 2.2 * this.reel * (i ? 1.3 : 1); });
    const v = this.audio.vu(); this.vuv = (this.vuv || 0) + (Math.min(1, v * 2.2) - (this.vuv || 0)) * .35; A.needleG.rotation.z = .75 - this.vuv * 1.5;
    if (this.ringing) { this.ringT -= dt; if (this.ringT <= 0) { this.audio.sfx('ring', [1.85, 1, -1.35]); this.ringT = 2.6; } A.handset.position.y = .10 + (Math.sin(t * 60) > 0 ? .003 : 0); } else A.handset.position.y = .10; A.lines.forEach((l, i) => { l.material.emissiveIntensity = (this.ringing && i === 1) || i < this.linesLit ? (Math.sin(t * 9 + i * 1.7) > -.2 ? 2.6 : .2) : .04; });
    this.doorT = Math.max(0, this.doorT - dt); const dop = clamp(this.doorT * 1.6, 0, 1); A.door.rotation.y += (-dop * 1.15 - A.door.rotation.y) * (1 - Math.exp(-dt * 7)); A.pend.forEach((p, i) => { p.rotation.z = Math.sin(t * .9 + i) * .012; });
    const m = clock; A.min.rotation.z = -(m / 60) * Math.PI * 2; A.hour.rotation.z = -((m / 60) / 12) * Math.PI * 2; A.sec.rotation.z = -Math.floor(t % 60) / 60 * Math.PI * 2;
    this.r.render(this.scene, this.cam);
  }
}
