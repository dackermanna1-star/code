// What people carry: phones, coffee, bags that swing, a case on wheels, a cart, a newspaper; and the few belongings of someone living down here.
import * as THREE from '../vendor/three.module.min.js';
import { PVERT, PFRAG } from './shaders.js';
import { J, shade } from './people.js';
import { qrot, clamp, damp, ease, rnd, wrap, vnorm, vsub, vcross, vdot } from './motion.js';
import { hangAt, cupAt, paperAt, pushAt, pullAt } from './hands.js';
const { sin, cos, abs, min, max, hypot, sqrt, atan2, exp, floor } = Math, V3 = THREE.Vector3, V4 = THREE.Vector4, Qt = THREE.Quaternion, UP = new V3(0, 1, 0), X = new V3(), Y = new V3(), Z = new V3(), P = new V3(), M = new THREE.Matrix4(), T4 = new THREE.Matrix4(), q1 = new Qt(), ONE = new V3(1, 1, 1), tv = new Float32Array(3);
const TINT = { kraft: [[1, 1, 1, 0], [1.25, 1.22, 1.2, 1], [.16, .16, .17, 1], [.9, .22, .22, .9], [.25, .42, .62, .9]], plastic: [[1, 1, 1, 0], [1, 1, 1, 0], [.16, .16, .17, 1], [1, .92, .5, .9]], case: [[.5, .52, .56, 1], [.18, .22, .36, 1], [.55, .16, .18, 1], [.7, .72, .72, 1], [.22, .42, .40, 1]], drape: [[1, 1, 1, 0], [1.0, .62, .5, .9], [.62, .78, .62, .9]], tote: [[1, 1, 1, 0]] };
// where a hand is and how it is turned, in the world. o palm centre, f along the fingers, n out of the palm, u toward the thumb
const HF = { o: new V3(), f: new V3(), n: new V3(), u: new V3(), j: new V3() };
function palm(b, s) {
  const m = b.m; let r = (m.hf ||= [])[s]; if (!r) { const sf = s ? '_r' : '_l', R = m.R, at = k => [R[J[k] * 3], R[J[k] * 3 + 1], R[J[k] * 3 + 2]], h = at('hand' + sf), f = vnorm(vsub(at('middle_01' + sf), h)); let n = m.pal[sf[1]]; const d = vdot(n, f); n = vnorm([n[0] - f[0] * d, n[1] - f[1] * d, n[2] - f[2] * d]); let u = vcross(f, n); if (vdot(u, vsub(at('index_01' + sf), at('pinky_01' + sf))) < 0) u = u.map(x => -x); r = m.hf[s] = { f, n, u, l: hypot(...vsub(at('middle_01' + sf), h)) }; }
  const i = s ? J.hand_r : J.hand_l, cy = cos(b.yaw), sy = sin(b.yaw), w = (v, o) => { qrot(tv, 0, b.gq, i * 4, ...v); return o.set(tv[0] * cy + tv[2] * sy, tv[1], -tv[0] * sy + tv[2] * cy); }; w(r.f, HF.f); w(r.n, HF.n); w(r.u, HF.u); const x = b.jw[i * 3], y = b.jw[i * 3 + 1], z = b.jw[i * 3 + 2]; HF.j.set(b.p.x + x * cy + z * sy, b.p.y + y, b.p.z - x * sy + z * cy); HF.o.copy(HF.j).addScaledVector(HF.f, r.l * .85); return HF;
}
class Thing {
  constructor(S, b, kind, geo, o = {}) {
    const C = S.C.cast, d = C.things[geo], u = this.u = { uQ: { value: new V4(...d.c, d.s) }, uRow: { value: 0 }, uFace: { value: new THREE.Vector2() }, uLayer: { value: C.names.length }, uTint: { value: [new V4(), new V4(...(o.tint || [0, 0, 0, 0])), new V4(), new V4(1, 1, 1, 0)] }, uHair: { value: new V4() }, uFur: { value: new V4(9, 9, 9, 9) }, uLmc: b.u.uLmc, uGlow: b.u.uGlow, uGlowC: b.u.uGlowC, uCar: b.u.uCar, uCarInv: b.u.uCarInv };
    if (geo.startsWith('phone')) u.uGlow = { value: new V4() }; this.S = S; this.b = b; this.kind = kind; const x = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PVERT, fragmentShader: PFRAG, defines: geo.startsWith('phone') ? { RIGID: 1, EMIT: 1 } : { RIGID: 1 }, uniforms: { ...C.U, ...u } }); x.side = THREE.DoubleSide; this.mesh = new THREE.Mesh(o.geo || d.g, x); this.mesh.matrixAutoUpdate = false; this.mesh.layers.set(0); this.mesh.visible = b.vis; C.scene.add(this.mesh); b.items.push(this); this.first = true; this.upd = o.upd || (() => { }); this.r = 0; if (o.shade) this.sh = shade(C); this.lod = o.lod || 16;
  }
  update(b, dt, t) { if (this.off) return; this.upd(b, dt, t); this.first = false; }
  put(p, q) { this.mesh.matrix.compose(p, q, ONE); this.mesh.matrixWorldNeedsUpdate = true; }
  basis(p, x, y, z) { this.mesh.matrix.makeBasis(x, y, z).setPosition(p); this.mesh.matrixWorldNeedsUpdate = true; }
  show(v) { this.mesh.visible = v; if (this.sh) this.sh.visible = v && !this.b.car; if (!v) this.first = true; }
  lite(on) { if (on) { this.kv = this.mesh.visible; if (this.kind !== 'case' && this.kind !== 'cart') this.mesh.visible = false; } else this.mesh.visible = this.kv; }
  spheres(L, fy, w = 1.6) { if (!this.sh?.visible) return; const S = this.sh.material.uniforms, Q = S.uS.value; let cx = 0, cz = 0; L.forEach(([x, y, z, r], i) => { Q[i].set(x, y, z, r); cx += x / L.length; cz += z / L.length; }); S.uFy.value = fy + .0035; S.uBox.value.set(cx, cz, w, w); }
  drop() { const i = this.b.items.indexOf(this); if (i >= 0) this.b.items.splice(i, 1); this.dispose(); }
  dispose() { this.S.C.scene.remove(this.mesh); if (this.sh) this.S.C.scene.remove(this.sh); if (this.own) this.mesh.geometry.dispose(); }
}
export class Things {
  constructor(C) { this.C = C; this.n = 0; }
  clear() { }
  update() { }
  give(a, kind, side = 1) {
    const b = a.b, h = b.hand[side], it = { kind, side, both: kind === 'paper' || kind === 'cart' }; if (kind === 'phone') { const t = new Thing(this, b, 'phone', 'phone' + floor(rnd(0, 4)), { upd: phone }); t.side = side; t.tw = .2; t.u.uTint.value[3].x = 0; t.lum = rnd(.55, 1.05); return t; }
    a.item = it; const tint = TINT[kind] && [...TINT[kind][floor(rnd(0, TINT[kind].length))]];
    if (kind === 'cup') { h.to = cupAt; h.tw = 1; h.pose = 'cup'; h.k = 5; it.t = new Thing(this, b, kind, 'cup', { upd: cup, tint: Math.random() < .4 ? [.14, .14, .15, 1] : null }); it.t.nx = rnd(4, 20); }
    else if (kind === 'kraft' || kind === 'plastic') { h.to = hangAt; h.tw = .92; h.pose = 'grip'; b.wide = .045; it.t = new Thing(this, b, kind, kind, { upd: bag, tint }); it.t.len = kind === 'kraft' ? .435 : .44; }
    else if (kind === 'paper') { for (const k of [0, 1]) { const g = b.hand[k]; g.to = paperAt; g.tw = 1; g.pose = 'paper'; } it.t = new Thing(this, b, kind, 'paper', { upd: paper }); }
    else if (kind === 'case') { it.t = new Thing(this, b, kind, 'case', { upd: trolley, tint, shade: 1 }); it.t.w = new V3(); it.t.up = 1; it.t.ca = 0; }
    else if (kind === 'cart') { for (const k of [0, 1]) { const g = b.hand[k]; g.to = pushAt; g.tw = 1; g.pose = 'grip'; } it.t = new Thing(this, b, kind, 'cart', { upd: cart, shade: 1 }); }
    if (it.t) { it.t.a = a; it.t.side = side; } return it;
  }
  // a pitch on the floor: cardboard, a blanket over the legs, a cup, a sign, bags
  camp(a) {
    const b = a.b, fix = (geo, x, y, z, ry, o = {}) => new Thing(this, b, geo, geo, { ...o, upd() { if (this.done && !this.first) return; const c = cos(b.yaw), s = sin(b.yaw); P.set(b.p.x + x * c + z * s, b.p.y + y, b.p.z - x * s + z * c); q1.setFromAxisAngle(UP, b.yaw + ry); if (o.rx) q1.multiply(new Qt().setFromAxisAngle(X.set(1, 0, 0), o.rx)); this.put(P, q1); this.done = 1; if (o.sp) this.spheres(o.sp.map(([u, v, w, r]) => [b.p.x + u * c + w * s, b.p.y + v, b.p.z - u * s + w * c, r]), b.p.y, 2.4); } });
    fix('card', .02, 0, .30, .06, {}); fix('pile', -.98, .004, -.02, .35, { shade: 1, sp: [[-1.1, .12, 0, .2], [-.85, .12, 0, .2], [-.52, .1, -.15, .17], [-.6, .08, .15, .12]] }); fix('mug', .36, .078, .92, .5); fix('sign', .02, .012, 1.02, 0, { rx: -.22 }); this.drape(b, 0);
  }
  // asleep on a bench: a blanket and everything they own beside them
  bundle(a) { const b = a.b; new Thing(this, b, 'pile', 'pile', { shade: 1, upd() { if (this.done && !this.first) return; const c = cos(b.yaw), s = sin(b.yaw), x = .02, z = .74; P.set(b.p.x + x * c + z * s, b.p.y, b.p.z - x * s + z * c); this.put(P, q1.setFromAxisAngle(UP, b.yaw + .3)); this.done = 1; this.spheres([[P.x, P.y + .14, P.z, .2], [P.x + .18, P.y + .12, P.z, .18], [P.x + .4, P.y + .1, P.z, .15]], P.y, 2); } }); this.drape(b, .47); }
  // cloth lying over whatever the legs are doing: a height field that rests on them, falls away at the sides and lies in folds on the ground
  drape(b, seat) {
    const d = this.C.cast.things.drape, [nx, nz] = d.grid, n = nx * nz, g = new THREE.BufferGeometry(), p = new Int16Array(n * 4), N = new Int8Array(n * 4), H = new Float32Array(n), XX = new Float32Array(n), ZZ = new Float32Array(n), K = 16000, uv = d.g.attributes.aUv, pa = new THREE.BufferAttribute(p, 4), na = new THREE.BufferAttribute(N, 4, true); pa.gpuType = THREE.FloatType; pa.usage = na.usage = THREE.DynamicDrawUsage; g.setAttribute('position', pa); g.setAttribute('aN', na); g.setAttribute('aUv', uv); g.setIndex(d.g.index); g.boundingSphere = new THREE.Sphere(new V3(0, .3, .5), 1.7);
    const w = seat ? .92 : 1.24, z0 = seat ? .06 : -.02, len = seat ? 1.0 : 1.22, seed = rnd(0, 9), S = Array.from({ length: 16 }, () => [0, 0, 0, .08]), at = (k, i, j, u, r) => { const a = i * 3, c = j * 3, o = S[k]; o[0] = b.jw[a] * (1 - u) + b.jw[c] * u; o[1] = b.jw[a + 1] * (1 - u) + b.jw[c + 1] * u; o[2] = b.jw[a + 2] * (1 - u) + b.jw[c + 2] * u; o[3] = r; };
    const t = new Thing(this, b, 'drape', 'drape', { geo: g, tint: TINT.drape[seat ? 1 : 2], upd(b, dt) {
      if (!this.first && (this.tk = (this.tk || 0) - dt) > 0 && this.set) return; this.tk = b.lod ? .5 : .12; let k = 0; for (const e of ['_l', '_r']) { const h = J['thigh' + e], c = J['calf' + e], f = J['foot' + e], q = J['ball' + e]; at(k++, h, c, .12, .105); at(k++, h, c, .45, .098); at(k++, h, c, .78, .085); at(k++, c, f, .02, .078); at(k++, c, f, .36, .070); at(k++, c, f, .72, .060); at(k++, f, q, .2, .062); at(k++, f, q, 1, .055); }
      const kk = this.set ? damp(6, .12) : 1; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const o = j * nx + i, u = i / (nx - 1) - .5, v = j / (nz - 1), wob = sin(v * 9 + seed) * .025 + sin(u * 7 + seed * 2) * .02, x = u * w * (1 + .10 * sin(v * 3 + seed)) + wob * .6, z = z0 + v * len + sin(u * 5 + seed) * .035 + wob; const sx = seat ? clamp((.27 - abs(x)) / .1, 0, 1) * clamp((.40 - z) / .1, 0, 1) : 0; let top = .010 + .465 * sx * sx * (3 - 2 * sx), sum = 0;
        for (const q of S) { const dx = x - q[0], dz = z - q[2], r = q[3] + .012, dd = dx * dx + dz * dz; let h; if (dd < r * r * .72) h = q[1] + sqrt(r * r - dd); else { const e = sqrt(dd); h = q[1] + r * .53 - (e - r * .85) * (seat ? 2.5 : 1.5); } if (h > .01) sum += exp(min(40, (h - .2) * 34)); } const h1 = sum > 0 ? Math.log(sum) / 34 + .2 : 0, fl = .012 + .010 * (1 + sin(x * 23 + seed + sin(z * 9) * 1.6)) * (1 + sin(z * 13 + x * 6)) * .5; top = max(top + fl, 0); const y = max(top, h1 + .005 * sin(x * 31 + z * 17 + seed) + .004 * sin(z * 41 - x * 13));
        H[o] += (y - H[o]) * kk; XX[o] = x; ZZ[o] = z; p[o * 4] = x * K; p[o * 4 + 1] = H[o] * K; p[o * 4 + 2] = z * K; p[o * 4 + 3] = 17;
      }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = j * nx + i, l = o - (i ? 1 : 0), r = o + (i < nx - 1 ? 1 : 0), a = o - (j ? nx : 0), c = o + (j < nz - 1 ? nx : 0), gx = (H[r] - H[l]) / (XX[r] - XX[l]), gz = (H[c] - H[a]) / (ZZ[c] - ZZ[a]), m = 1 / hypot(gx, 1, gz), cv = (H[l] + H[r] + H[a] + H[c]) / 4 - H[o]; N[o * 4] = -gx * m * 127; N[o * 4 + 1] = m * 127; N[o * 4 + 2] = -gz * m * 127; N[o * 4 + 3] = 127 * clamp(1 - cv * 9 - .25 * (1 - m), .3, 1); }
      pa.needsUpdate = na.needsUpdate = true; this.set = 1; P.set(b.p.x, b.p.y, b.p.z); this.put(P, q1.setFromAxisAngle(UP, b.yaw));
    } }); t.u.uQ.value.set(0, 0, 0, 1 / K); t.own = true; return t;
  }
}
// ---------------------------------------------------------------- how each thing moves
const ca = new THREE.Vector3(), cb = new THREE.Vector3();
function phone(b, dt) {
  const h = palm(b, this.side), on = b.hand[this.side].w; Z.copy(h.n); Y.copy(h.f).addScaledVector(h.u, .22).addScaledVector(Z, -Y.dot(Z)).normalize(); Y.addScaledVector(Z, -Y.dot(Z)).normalize(); X.crossVectors(Y, Z); P.copy(h.o).addScaledVector(Z, .021).addScaledVector(Y, .034);
  // on a call it lies along the cheek, ear to mouth, screen to the face
  if (b.call) { const k = ease((on - .55) / .4), g = this.side ? -1 : 1, cy = cos(b.yaw), sy = sin(b.yaw), hd = (o, x, y, z) => { qrot(tv, 0, b.D, 20, x, y, z); return o.set(tv[0] * cy + tv[2] * sy, tv[1], -tv[0] * sy + tv[2] * cy); }; if (k > 0) { hd(ca, g * .092, .010, .040).add(b.at('head', cb)); P.lerp(ca, k); Y.lerp(hd(ca, g * .02, .80, -.58), k).normalize(); Z.lerp(hd(ca, -g, .04, .10), k); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); } }
  this.basis(P, X, Y, Z); const l = this.u.uTint.value[3]; l.x += ((on > .5 && !b.call ? this.lum : 0) - l.x) * damp(6, dt); P.addScaledVector(Z, .06); b.u.uGlow.value.set(P.x, P.y, P.z, l.x * .020);
}
function cup(b, dt, t) {
  this.nx -= dt; if (this.nx < 0 && !b.idle) this.nx = 2; if (this.nx < 0) { this.nx = rnd(14, 45); this.s = 0; } if (this.s !== undefined) { this.s += dt / 3.8; b.sip = ease(this.s < .3 ? this.s / .3 : this.s < .62 ? 1 : 1 - (this.s - .62) / .38); if (this.s >= 1) { this.s = undefined; b.sip = 0; } }
  const h = palm(b, this.side); Y.copy(h.u); Z.copy(h.n).addScaledVector(Y, -h.n.dot(Y)).normalize(); X.crossVectors(Y, Z); P.copy(h.o).addScaledVector(h.n, .044).addScaledVector(h.f, -.004).addScaledVector(Y, -.004); this.basis(P, X, Y, Z);
}
function paper(b) {
  const a = palm(b, 0), l = P.copy(a.o).addScaledVector(a.f, .02).clone(), h = palm(b, 1); P.copy(h.o).addScaledVector(h.f, .02); X.subVectors(P, l).normalize(); const c = l.add(P).multiplyScalar(.5), H = b.at('head', new V3()); Z.subVectors(H, c); Z.addScaledVector(X, -Z.dot(X)).normalize(); Z.y *= .6; Z.addScaledVector(X, -Z.dot(X)).normalize(); Y.crossVectors(Z, X); c.addScaledVector(Y, .045).addScaledVector(Z, -.03); this.basis(c, X, Y, Z);
}
// a hanging bag is a pendulum on the fingers; put down when its owner sits
function bag(b, dt) {
  const s = this.side, h = palm(b, s), g = s ? -1 : 1, st = b.seat ? b.seat.w : 0; this.r += ((st > .5 ? 1 : 0) - this.r) * damp(3.5, dt); b.hand[s].tw = st > .5 ? 0 : .92; if (b.hand[s].tw === 0 && !b.asit) { b.asit = 1; } P.copy(h.o).addScaledVector(h.f, .022).addScaledVector(h.n, .018); const L = .30, q = this.q ||= new V3(), o = this.o ||= new V3(); if (this.first || q.distanceTo(P) > 1.2) { q.copy(P); q.y -= L; o.copy(q); this.y = b.yaw + Math.PI / 2; this.pv = P.clone(); }
  const k = dt / max(this.pd || dt, 1e-3); this.pd = dt; const mv = Y.subVectors(P, this.pv); this.pv.copy(P); if (b.car) { q.x += mv.x * .92; q.z += mv.z * .92; o.x += mv.x * .92; o.z += mv.z * .92; }
  const dm = exp(-1.5 * dt), vx = clamp((q.x - o.x) * k * dm, -.08, .08), vy = clamp((q.y - o.y) * k * dm, -.08, .08), vz = clamp((q.z - o.z) * k * dm, -.08, .08); o.copy(q); q.x += vx; q.y += vy - 9.8 * dt * dt; q.z += vz; Z.subVectors(q, P); const l = Z.length() || 1; q.copy(P).addScaledVector(Z, L / l);
  // keep it off the leg
  { const cy = cos(b.yaw), sy = sin(b.yaw), dx = q.x - b.p.x, dz = q.z - b.p.z, lx = (dx * cy - dz * sy) * g, lim = .185 + (b.m.bulk ? .02 : 0); if (lx < lim && !this.r) { const e = (lim - lx) * g; q.x += e * cy; q.z -= e * sy; } }
  this.y += wrap(b.yaw + Math.PI / 2 - this.y) * damp(5, dt); Y.subVectors(P, q).normalize(); X.set(sin(this.y), 0, cos(this.y)); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y);
  if (this.r > .002) { const e = this.r * this.r * (3 - 2 * this.r), cy = cos(b.yaw), sy = sin(b.yaw), wide = max(.27, max(g * b.jw[46 * 3], g * b.jw[50 * 3]) + .21), x = g * (this.wx = (this.wx || wide) + (wide - (this.wx || wide)) * damp(4, dt)), z = .36; P.lerp(tmp.set(b.p.x + x * cy + z * sy, b.p.y + this.len + .004, b.p.z - x * sy + z * cy), e); Y.lerp(UP, e).normalize(); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); } this.basis(P, X, Y, Z);
}
const tmp = new V3(), qa = new Qt(), qb = new Qt(), Pa = new V3(), Pb = new V3(), Hn = 1.0, tl = (o, yaw, tilt) => { qb.setFromAxisAngle(X.set(1, 0, 0), -tilt); return o.setFromAxisAngle(UP, yaw).multiply(qb); };
// a case on wheels: towed at an angle, stood up beside you when you stop, carried on the stairs
function trolley(b, dt) {
  const s = this.side, g = s ? -1 : 1, a = this.a, go = a.spd > .25 && !b.seat, H = b.hand[s], cy = cos(b.yaw), sy = sin(b.yaw), w = this.w; this.id = go ? 0 : (this.id || 0) + dt; const up = this.id > .35 ? 1 : 0, ca = a.stairs && !a.train ? 1 : 0; this.up += (up - this.up) * damp(up ? 5 : 7, dt); this.ca += (ca - this.ca) * damp(5, dt);
  if (this.first || hypot(w.x - b.p.x, w.z - b.p.z) > 1.9) { const x = g * .40, z = -.12; w.set(b.p.x + x * cy + z * sy, b.p.y, b.p.z - x * sy + z * cy); this.y = b.yaw + Math.PI; this.up = 1; this.of = null; }
  H.to = ca ? hangAt : pullAt; b.wide = .12; H.tw = up && !ca ? 0 : 1; H.pose = up && !ca ? 'relax' : 'grip'; H.k = 6; const h = palm(b, s); P.copy(h.o).addScaledVector(h.n, .02);
  const hy = clamp(P.y - b.p.y, .4, .97), reach = sqrt(Hn * Hn - hy * hy); let tilt = atan2(reach, hy);
  if (a.train) { if (!go) { if (!this.of) this.of = [w.x - b.p.x, w.z - b.p.z]; w.x = b.p.x + this.of[0]; w.z = b.p.z + this.of[1]; } else this.of = null; } else this.of = null;
  let dx = P.x - w.x, dz = P.z - w.z, d = hypot(dx, dz) || 1e-3; if (this.up < .97 && !(up && this.up > .3)) { const e = d - reach; if (e > 0) { w.x += dx / d * e; w.z += dz / d * e; } else { w.x += dx / d * e * damp(4, dt); w.z += dz / d * e * damp(4, dt); } dx = P.x - w.x; dz = P.z - w.z; d = hypot(dx, dz) || 1e-3; if (d > .15) this.y += wrap(atan2(dx, dz) + Math.PI - this.y) * damp(12, dt); tilt = atan2(min(d, .95), hy); }
  w.y += (b.p.y - w.y) * damp(10, dt); tilt *= 1 - this.up; tl(qa, this.y, -tilt); Pa.copy(w).sub(tmp.set(0, .021, -.075).applyQuaternion(qa)); Pa.y += .021;
  if (this.ca > .01) { qb.setFromAxisAngle(UP, b.yaw + Math.PI / 2); qa.slerp(qb, this.ca); Pb.copy(P).sub(tmp.set(0, .612, 0)); Pa.lerp(Pb, this.ca); w.set(Pa.x, b.p.y, Pa.z); } this.put(Pa, qa); const c = tmp.set(0, .3, 0).applyQuaternion(qa).add(Pa); this.spheres([[w.x, b.p.y + .05, w.z, .09], [c.x, c.y, c.z, .17], [(c.x + w.x) / 2, b.p.y + .14, (c.z + w.z) / 2, .13]], b.p.y - (this.ca > .3 ? 9 : 0), 1.3);
}
function cart(b, dt) {
  const l = palm(b, 0).o.clone(), r = palm(b, 1).o; P.addVectors(l, r).multiplyScalar(.5); if (this.first) this.y = b.yaw; this.y += wrap(b.yaw - this.y) * damp(7, dt); const f = .30; P.x += sin(this.y) * f; P.z += cos(this.y) * f; P.y = b.p.y; this.put(P, q1.setFromAxisAngle(UP, this.y)); (this.c ||= new V3()).copy(P); this.spheres([[P.x, P.y + .13, P.z, .17], [P.x + sin(this.y) * .1, P.y + .12, P.z + cos(this.y) * .1, .14], [P.x, P.y + .45, P.z, .24]], b.p.y, 1.8);
}
