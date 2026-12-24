// Everything the hands can do: find what is being looked at, animate hinges/slides/knobs, carry, place, throw, push furniture, fill things.
import * as THREE from 'three';
const V = THREE.Vector3, _o = new V(), _d = new V(), _a = new V(), _b = new V(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _box = new THREE.Box3(), _ray = new THREE.Ray(), X = new V(1, 0, 0), Y = new V(0, 1, 0), Z = new V(0, 0, 1);
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const DUR = { door: .95, drawer: .5, slide: 1.2, curtain: 1.5, knob: .22, faucet: .35, switch: .08, toaster: .12 };
export class Hands {
  constructor(sim) { this.s = sim; this.anim = new Set(); this.target = null; this.carry = null; this.reach = 2.35; this.hold = new V(.26, -.24, -.62); this.spin = 0; this.lag = new V(); }
  find() {
    const S = this.s, w = S.world, p = S.player; p.forward(_d); _o.copy(p.head); let best = null, bt = this.reach; const list = w.nodeList; const vis = w.rooms;
    for (const n of list) {
      if (n === this.carry || n.off || !n.ia.t || n.ia.t === 'static' || !n.room.vis) continue; const c = n.g.position; if (Math.abs(c.x - _o.x) > 4.5 || Math.abs(c.z - _o.z) > 4.5) continue; if (n.box.isEmpty()) continue;
      _m.copy(n.g.matrixWorld).invert(); _ray.origin.copy(_o).applyMatrix4(_m); _ray.direction.copy(_d).transformDirection(_m); const sc = n.g.matrixWorld.getMaxScaleOnAxis(); _box.copy(n.box); const pad = n.ia.pad ?? .012; _box.expandByScalar(pad); _box.getSize(_a); const mn = .05; if (_a.x < mn) _box.expandByVector(_b.set((mn - _a.x) / 2, 0, 0)); if (_a.y < mn) _box.expandByVector(_b.set(0, (mn - _a.y) / 2, 0)); if (_a.z < mn) _box.expandByVector(_b.set(0, 0, (mn - _a.z) / 2));
      if (_box.containsPoint(_ray.origin)) continue; const h = _ray.intersectBox(_box, _b); if (!h) continue; let t = h.applyMatrix4(n.g.matrixWorld).distanceTo(_o); const vol = _a.x * _a.y * _a.z * sc * sc * sc; const eff = t - (vol < .02 ? .12 : 0); if (eff < bt) { best = n; bt = eff; best._t = t; }
    }
    if (best) { const hit = S.phys?.cast(_o, _d, best._t - .02, best); if (hit && hit.t < best._t - .10 && hit.own?.node !== best && !(hit.own?.node && hit.own.node.ia.pair && hit.own.node.ia.pair === best.ia.pair)) { const nn = hit.own?.node; best = nn && nn.ia.t && nn.ia.t !== 'static' ? nn : null; } }
    this.target = best; return best;
  }
  label(n) {
    const S = this.s, t = n.ia.t, L = n.ia.label || n.name; if (n.prompt) { const p = n.prompt(n); if (p) return p; } if (this.carry && ['pick', 'move', 'remote'].includes(t)) return ''; const on = n.goal ?? 0;
    switch (t) { case 'door': return n.ia.locked ? 'Locked' : (on ? 'Close ' : 'Open ') + L.toLowerCase(); case 'drawer': case 'slide': return (on ? 'Close ' : 'Open ') + L.toLowerCase(); case 'curtain': return on ? 'Draw curtain' : 'Pull curtain back'; case 'switch': return L; case 'lamp': return 'Switch ' + L.toLowerCase(); case 'faucet': return (on ? 'Turn off ' : 'Turn on ') + L.toLowerCase(); case 'knob': case 'button': case 'fan': case 'tv': case 'screen': case 'laptop': case 'candle': return L; case 'toaster': return 'Push toaster down'; case 'move': return 'Move ' + L.toLowerCase(); default: return 'Pick up ' + L.toLowerCase(); }
  }
  use() { // left click / E
    const S = this.s, n = this.target; if (this.drag) return this.release(); if (this.carry) { if (n && !['pick', 'move', 'remote', 'spin'].includes(n.ia.t)) return this.act(n); return this.place(); } if (n) this.act(n);
  }
  act(n) {
    const S = this.s, t = n.ia.t; S.lastAct = n; if (n.onUse && n.onUse(n) === true) return; switch (t) {
      case 'door': if (n.ia.locked) { S.audio?.at('locked', n); n.rattle = 1; this.anim.add(n); S.note?.('locked'); return; } { const g = n.goal ? 0 : 1; if (g && S.mayOpen && !S.mayOpen(n)) { n.rattle = .5; this.anim.add(n); return; } this.set(n, g); if (n.ia.pair) for (const o of n.w.nodeList) if (o !== n && o.ia.pair === n.ia.pair) this.set(o, g); } break;
      case 'drawer': case 'slide': case 'curtain': this.set(n, n.goal ? 0 : 1); break;
      case 'faucet': case 'knob': this.set(n, n.goal ? 0 : 1); S.emit('toggle', n); break;
      case 'switch': n.goal = n.goal === undefined ? 0 : n.goal ? 0 : 1; n.from = n.cur ?? 1; n.t = 0; this.anim.add(n); S.audio?.at('switch', n); S.emit('switch', n); break;
      case 'lamp': S.audio?.at('lamp', n); S.emit('switch', n); break;
      case 'pick': case 'remote': case 'spin': this.grab(n); break; case 'move': this.startDrag(n); break;
      default: S.emit('use', n);
    }
  }
  set(n, g, instant) { if ((n.goal ?? 0) === g && !instant) return; n.goal = g; n.from = n.cur || 0; n.t = instant ? 1 : 0; this.anim.add(n); if (!instant) this.s.audio?.motion(n, g); this.s.emit('open', n); n.open = 1; }
  update(dt) {
    const S = this.s; for (const n of [...this.anim]) this._anim(n, dt); if (this.carry) this._carry(dt); if (this.drag) this._drag(dt); for (const n of S.world.nodeList) if (n.spinV) { n.g.quaternion.premultiply(_q.setFromAxisAngle(Y, n.spinV * dt)); n.w.sync(n); }
  }
  _anim(n, dt) {
    const t = n.ia.t, ia = n.ia; if (n.rattle) { n.rattle = Math.max(0, n.rattle - dt * 2.6); n.g.quaternion.copy(n.q0).multiply(_q.setFromAxisAngle(Y, Math.sin(n.rattle * 38) * .006 * n.rattle)); n.w.sync(n); if (!n.rattle) this.anim.delete(n); return; }
    const w = n.w; n.t = Math.min(1, n.t + dt / ((ia.dur || DUR[t] || .6) * (t === 'door' && (ia.w || 0) > .7 ? 1.25 : 1))); const k = ease(n.t); n.cur = n.from + (n.goal - n.from) * k; let c = n.cur;
    if (t === 'door') { let a = (ia.ang || 0) * Math.PI / 180 * c; const ax = ia.axis === 'x' ? X : ia.axis === 'y' ? Z : Y; n.g.quaternion.copy(n.q0).multiply(_q.setFromAxisAngle(ax, a)); if (w === S_(this).world && S_(this).player && n.t < 1 && this._blocks(n)) { n.t = Math.max(0, n.t - dt / 1.2); } }
    else if (t === 'drawer') n.g.position.copy(n.pos0).add(_a.set(0, 0, ia.dist * c).applyQuaternion(n.q0)); else if (t === 'slide') n.g.position.copy(n.pos0).add(_a.set(ia.dist * c, 0, 0).applyQuaternion(n.q0));
    else if (t === 'curtain') n.g.scale.set(1 - .66 * c, 1, 1 + .35 * c); else if (t === 'knob') n.g.quaternion.copy(n.q0).multiply(_q.setFromAxisAngle(Z, -c * 1.9)); else if (t === 'faucet') { const ax = ia.axis === 'x' ? X : ia.axis === 'z' ? Y : Z; n.g.quaternion.copy(n.q0).multiply(_q.setFromAxisAngle(ax, (ia.axis === 'z' ? 1.2 : -.7) * c)); }
    else if (t === 'switch') n.g.quaternion.copy(n.q0).multiply(_q.setFromAxisAngle(X, (c - .5) * .16)); else if (t === 'toaster') { n.g.position.copy(n.pos0); n.g.position.y -= .055 * c; }
    w.sync(n); S_(this).physOf(w)?.kin(n); w.shadowDirty = Math.max(w.shadowDirty, 1); if (n.t >= 1) { this.anim.delete(n); n.open = n.goal ? 1 : 0; n.cur = n.goal; w.shadowDirty = 2; if (t === 'door' || t === 'drawer' || t === 'slide') S_(this).emit(n.goal ? 'opened' : 'closed', n); }
  }
  _blocks(n) { const p = S_(this).player, c = n.w.nodes[n.name]; const L = _a.copy(p.pos).setY(p.pos.y + .9).applyMatrix4(_m.copy(n.g.matrixWorld).invert()); const b = n.box; return L.x > b.min.x - .2 && L.x < b.max.x + .2 && L.z > b.min.z - .22 && L.z < b.max.z + .22 && L.y > b.min.y && L.y < b.max.y && !n.pass; }
  // ---- carrying
  grab(n) { const S = this.s, ph = S.phys; if (n.spinV) n.spinV = 0; ph.wakeNear(n.g.position, .35); ph.wake(n); ph.held(n, true); n.body.setGravityScale(0, true); n.carried = true; this.carry = S.held = n; n.w.markMoved(n); this.qh = _q.copy(S.player.cam.getWorldQuaternion ? quatOf(S.player.cam) : _q).invert().multiply(n.g.quaternion).clone(); n.box.getSize(_a); const r = Math.max(_a.x, _a.y, _a.z) * n.g.scale.x; this.hold.set(.2 + r * .25, -.19 - Math.min(.18, r * .3), -.46 - r * .8); S.audio?.at('pick', n); S.emit('pick', n); }
  _carry(dt) {
    const n = this.carry, S = this.s, cam = S.player.cam; _b.copy(this.hold); _b.x *= S.player.h; _b.applyMatrix4(cam.matrixWorld); const o = S.player.head; _d.subVectors(_b, o); const L = _d.length(); _d.divideScalar(L); const hit = S.phys.cast(o, _d, L + .08, n); if (hit && hit.t < L + .06) _b.copy(o).addScaledVector(_d, Math.max(.22, hit.t - .08)); const k = 1 - Math.exp(-dt * 16); const v0 = _a.copy(n.g.position); n.g.position.lerp(_b.sub(n.box.getCenter(new V()).multiplyScalar(n.g.scale.x).applyQuaternion(n.g.quaternion)), k); const cq = quatOf(cam); const up = n.ia.upright ?? (n.ia.fill !== undefined || n.ia.shape === 'cyl'); if (up) _q.setFromAxisAngle(Y, S.player.yaw + (this.spin || 0)); else _q.copy(cq).multiply(this.qh); n.g.quaternion.slerp(_q, k); n.vel = (n.vel || new V()).lerp(_a.subVectors(n.g.position, v0).divideScalar(Math.max(dt, .004)), .4); n.w.sync(n); n.body.setTranslation(n.g.position, true); n.body.setRotation(n.g.quaternion, true); n.body.setLinvel({ x: 0, y: 0, z: 0 }, true); const r = n.w.roomAt(S.player.head); if (r && r !== n.room) n.w.setRoom(n, r);
  }
  _free(v) { const n = this.carry, S = this.s; n.carried = false; n.live = true; S.phys.held(n, false); n.body.setGravityScale(1, true); n.body.setLinvel(v || { x: 0, y: 0, z: 0 }, true); n.body.setAngvel({ x: 0, y: 0, z: 0 }, true); n.pv = 0; this.carry = S.held = null; S.emit('release', n); }
  place() { // put it on the surface being looked at, standing the right way up
    const S = this.s, n = this.carry, p = S.player; p.forward(_d); const h = S.phys.cast(p.head, _d, 2.4, n); if (h && Math.abs(h.n.y) > .6 && Math.sign(h.n.y) === Math.sign(-S.world.gravity)) { _a.copy(p.head).addScaledVector(_d, h.t); const q = n.placeQ || n.q0; n.g.quaternion.copy(q); if (!n.ia.fill) n.g.quaternion.premultiply(_q.setFromAxisAngle(Y, this.spin || 0)); const s = n.g.scale.x; const b = new THREE.Box3().copy(n.box).applyMatrix4(_m.compose(_b.set(0, 0, 0), n.g.quaternion, n.g.scale)); const c = b.getCenter(_b); n.g.position.set(_a.x - c.x, _a.y - b.min.y + .003, _a.z - c.z); n.w.sync(n); n.body.setTranslation(n.g.position, true); n.body.setRotation(n.g.quaternion, true); this._free(); S.audio?.at('place', n); S.emit('place', n, _a.clone()); } else this.toss(.6);
  }
  toss(v = 5.2) { if (!this.carry) return; const p = this.s.player; p.forward(_d); _d.multiplyScalar(v).add(p.vel); _d.y += v * .12; this._free(_d); }
  startDrag(n) { const S = this.s; S.phys.wakeNear(n.g.position, .3); S.phys.wake(n); n.w.markMoved(n); this.drag = n; n.body.setAngularDamping(6); const p = S.player; this.dq = p.yaw; _a.copy(n.g.position).sub(p.pos); this.dd = Math.max(.75, Math.min(1.5, Math.hypot(_a.x, _a.z))); this.da = Math.atan2(-_a.x, -_a.z) - p.yaw; this.dr = new THREE.Euler().setFromQuaternion(n.g.quaternion, 'YXZ').y - p.yaw; n.body.setEnabledRotations(false, true, false, true); S.audio?.at('scrape', n); S.emit('move', n); }
  _drag(dt) { const n = this.drag, p = this.s.player, a = p.yaw + this.da; const tx = p.pos.x - Math.sin(a) * this.dd, tz = p.pos.z - Math.cos(a) * this.dd, t = n.body.translation(), v = n.body.linvel(); const k = 7; let vx = (tx - t.x) * k, vz = (tz - t.z) * k; const L = Math.hypot(vx, vz); if (L > 2.6) { vx *= 2.6 / L; vz *= 2.6 / L; } n.body.setLinvel({ x: vx, y: Math.min(v.y, .4), z: vz }, true); const y = new THREE.Euler().setFromQuaternion(n.g.quaternion, 'YXZ').y; let e = p.yaw + this.dr - y; e = Math.atan2(Math.sin(e), Math.cos(e)); n.body.setAngvel({ x: 0, y: e * 5, z: 0 }, true); n.live = true; this.s.audio?.scrape(n, Math.hypot(v.x, v.z)); if (Math.hypot(tx - t.x, tz - t.z) > 1.6) this.release(); const r = n.w.roomAt(_a.set(t.x, t.y + .5, t.z)); if (r && r !== n.room) n.w.setRoom(n, r); }
  release() { const n = this.drag; if (!n) return; n.body.setLinvel({ x: 0, y: 0, z: 0 }, true); n.body.setEnabledRotations(true, true, true, true); this.drag = null; this.s.audio?.scrape(n, 0); }
}
const S_ = h => h.s; const _Q = new THREE.Quaternion(); const quatOf = cam => { _m.copy(cam.matrixWorld); if (_m.determinant() < 0) { const e = _m.elements; e[0] *= -1; e[1] *= -1; e[2] *= -1; } return _Q.setFromRotationMatrix(_m); };
