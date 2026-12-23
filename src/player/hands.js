// One pair of gloved hands for every weapon. A rig only says where its own hands would be; the shared
// pair is put there at true human size, its fingers are closed on the grip again, and both arms hang
// from real shoulders, so that sleeves never end in the air whatever the field of view.
import * as THREE from 'three';
import { assets } from '../core/assets.js';
import { SkinTex, wireSkinned, flipUv } from '../render/skin.js';
import { clamp } from '../core/math.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4;
export const UNIT = 0.300;   // metres per model unit: a middle finger of 10.5 cm in its glove
const UPPER = 0.30;          // shoulder to elbow
const PALM = 0.055;          // from the knuckle line to the palm's skin, model units
const FING = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16]], THUMB = [17, 18, 19], PAR = [-1, 0, 1, 2, 3, 0, 5, 6, 7, 0, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18], KN = [2, 6, 10, 14];
const pad = (n) => String(n).padStart(3, '0'), clean = (n) => THREE.PropertyBinding.sanitizeNodeName(n).replace(/_\d+$/, '');
// the same twenty joints under the names of either skeleton
const NAMES = { a: (s) => ['Hand_' + s, ...Array.from({ length: 19 }, (_, i) => `Bone_${s}${pad(i + 4)}`)], b: (s) => ['Hand_' + s, ...['Index', 'Middle', 'Ring', 'Little'].flatMap((f) => [`${f}01_${s}001`, `${f}01_${s}`, `${f}02_${s}`, `${f}03_${s}`]), 'Thumb00_' + s, 'Thumb01_' + s, 'Thumb02_' + s] };
const basis = (x, y) => new Q4().setFromRotationMatrix(new M4().makeBasis(x, y, new V3().crossVectors(x, y)));
const across = (v, d) => v.clone().addScaledVector(d, -v.dot(d)).normalize();

// bind pose of a hand: joints, their rotations, and the way each segment points and bends
function describe(mats) {
  const P = [], Q = [], s = new V3(); for (const m of mats) { const p = new V3(), q = new Q4(); m.decompose(p, q, s); P.push(p); Q.push(q); } const lat = P[14].clone().sub(P[2]).normalize(), mid = KN.reduce((a, i) => a.add(P[i]), new V3()).multiplyScalar(0.25), fwd = mid.clone().sub(P[0]).normalize(), x = across(lat, fwd); const n = new V3().crossVectors(x, fwd).normalize(); if (n.dot(P[8].clone().sub(P[6])) < 0) n.negate();
  const F = []; F[0] = basis(x, fwd); const dir = (i) => { const nx = PAR.indexOf(i); if (nx > 0 && nx !== i) return P[nx].clone().sub(P[i]).normalize(); const y = new V3(0, 1, 0).applyQuaternion(Q[i]), b = P[i].clone().sub(P[PAR[i]]).normalize(); return y.dot(b) > 0.75 ? y : b; };
  for (const f of FING) for (const i of f) { const d = dir(i); F[i] = basis(across(lat, d), d); } for (const i of THUMB) { const d = dir(i); F[i] = basis(across(n, d), d); } return { P, Q, F, n, mid };
}

export class Hands {
  async load(material) {
    const g = await assets.glb('rig/arms.glb'); let src = null; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isSkinnedMesh) src = o; }); const geo = src.geometry, sk = src.skeleton; flipUv(geo);
    // only the bones that move skin
    const J = geo.attributes.skinIndex, W = geo.attributes.skinWeight, used = new Map(), idx = new Uint8Array(J.count * 4); for (let i = 0; i < J.count; i++) for (let k = 0; k < 4; k++) { if (W.getComponent(i, k) <= 0) continue; const b = J.getComponent(i, k); if (!used.has(b)) used.set(b, used.size); idx[i * 4 + k] = used.get(b); } geo.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
    const bones = [], inv = [], names = {}; for (const [b, i] of used) { const o = new THREE.Bone(); o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; o.name = clean(sk.bones[b].name); bones[i] = o; inv[i] = sk.boneInverses[b].clone(); names[o.name] = i; } this.sk = new THREE.Skeleton(bones, inv); this.sig = new V3().setFromMatrixScale(inv[0]).x;
    const m = this.mesh = new THREE.SkinnedMesh(geo, material); m.bind(this.sk, src.bindMatrix); this.tex = new SkinTex(this.sk); wireSkinned(m, this.tex); m.matrixWorldAutoUpdate = false; const bind = (n) => { const i = names[n]; if (i === undefined) return null; return inv[i].clone().invert(); };
    // reach of every fingertip along its last bone
    const reach = new Float32Array(bones.length), v = new V3(); for (let i = 0; i < J.count; i++) for (let k = 0; k < 4; k++) if (W.getComponent(i, k) > 0.55) { const b = idx[i * 4 + k]; v.fromBufferAttribute(geo.attributes.position, i).applyMatrix4(src.bindMatrix).applyMatrix4(inv[b]); reach[b] = Math.max(reach[b], v.y / this.sig); }
    this.side = {}; for (const s of ['L', 'R']) {
      const nm = NAMES.a(s), D = describe(nm.map((n) => bind(n) || new M4())), iq = D.Q.map((q) => q.clone().invert()), h = (this.side[s] = { s, D, id: nm.map((n) => names[n]), P: nm.map(() => new V3()), Q: nm.map(() => new Q4()), Q0: nm.map(() => new Q4()), off: [], tip: nm.map((n) => (names[n] === undefined ? 0 : reach[names[n]])), bend: [], open: 0 });
      for (let i = 0; i < 20; i++) { h.off[i] = i ? D.P[i].clone().sub(D.P[PAR[i]]).applyQuaternion(iq[PAR[i]]) : null; h.bend[i] = i ? new V3(1, 0, 0).applyQuaternion(D.F[i]).applyQuaternion(iq[i]) : null; if (i && i % 4 && i < 17) { const c = new Q4().setFromAxisAngle(new V3(1, 0, 0).applyQuaternion(D.F[i]), 0.2), d = new V3(0, 1, 0).applyQuaternion(D.F[i]).applyQuaternion(c); if (d.dot(D.n) < 0) h.bend[i].negate(); } }
      h.anchor = D.mid.clone().addScaledVector(D.n, PALM).sub(D.P[0]).applyQuaternion(iq[0]); h.palm = D.n.clone().applyQuaternion(iq[0]);
      // the arm: upper arm, three sleeves that share the turn of the wrist
      const up = bind('UpArm_' + s), tw = ['03', '02', '01'].map((k) => bind('BoneTwist_' + k + s)), q = (M) => new Q4().setFromRotationMatrix(new M4().extractRotation(M)), p = (M) => new V3().setFromMatrixPosition(M), E = p(tw[0]), U = p(up), H = D.P[0]; const u = E.clone().sub(U).normalize(), f = H.clone().sub(E).normalize(), hx = new V3().crossVectors(u, f).normalize(); h.arm = { up: names['UpArm_' + s], upLen: E.distanceTo(U), upQ: basis(hx, u).invert().multiply(q(up)), fore: E.distanceTo(H) * UNIT, tw: tw.map((M, i) => ({ id: names['BoneTwist_' + ['03', '02', '01'][i] + s], d: p(M).distanceTo(E), w: [0.10, 0.48, 0.84][i], q: basis(hx, f).invert().multiply(q(M)) })), fq: basis(hx, f), f, hq: D.Q[0].clone().invert(), rest: [] };
      // whatever else is skinned (the collar of the sleeve) stays with the upper arm
      const own = new Set([h.arm.up, ...h.id, ...h.arm.tw.map((w) => w.id)]), iu = up.clone().invert(); for (const n in names) if (!own.has(names[n]) && new RegExp('_' + s + '(\\d|$)').test(n)) h.arm.rest.push([names[n], iu.clone().multiply(bind(n))]);
    }
    return this;
  }
  // finds the hands of a rig and works out how far its fingers have to close
  adopt(r, info) {
    const N = {}; r.root.traverse((o) => { const n = clean(o.name); if (!N[n]) N[n] = o; }); r.hold.updateMatrixWorld(true); r.hands2 = {}; for (const s of ['L', 'R']) {
      const T = this.side[s], shared = info.shared, nm = shared ? NAMES.a(s) : N['Bone_L004'] ? NAMES.a(s) : NAMES.b(s), src = nm.map((n) => N[n]); if (src.some((b) => !b)) { console.warn('hands: joint missing', r.key, nm.filter((n) => !N[n]).join()); continue; } const h = (r.hands2[s] = { src, C: null, d: new Float32Array(20), side: 0 });
      if (!shared) { const by = {}; for (const k in info.bind) by[clean(k)] = new M4().fromArray(info.bind[k]).invert(); const D = describe(nm.map((n) => by[n])); h.C = D.Q.map((q, i) => q.clone().invert().multiply(D.F[i]).multiply(T.D.F[i].clone().invert()).multiply(T.D.Q[i])); h.rigid = true; h.n = D.n.clone().applyQuaternion(D.Q[0].clone().invert()); }
      this.close(r, s);
    }
  }
  // rotations wanted by the rig, and the point where its palm sits
  read(h, T, A) {
    const p = _p, q = _q, sc = _s; let k = 0; A.set(0, 0, 0); for (let i = 0; i < 20; i++) { h.src[i].matrixWorld.decompose(p, q, sc); T.S[i].copy(p); T.Q0[i].copy(q); if (h.C) T.Q0[i].multiply(h.C[i]); } if (h.rigid) for (const f of FING) T.Q0[f[0]].copy(T.Q0[0]).multiply(T.metaQ[f[0]]);
    for (const i of KN) A.add(T.S[i]); A.multiplyScalar(0.25); for (const f of FING) k += T.S[f[2]].distanceTo(T.S[f[1]]) / T.D.P[f[2]].distanceTo(T.D.P[f[1]]) / 4; A.addScaledVector(_p.copy(T.palm).applyQuaternion(T.Q0[0]), PALM * k); return k;
  }
  // joints from rotations: `d` closes each joint a little further than the rig does
  pose(T, A, d, side = 0) {
    const Q = T.Q, P = T.P; Q[0].copy(T.Q0[0]); P[0].copy(T.anchor).multiplyScalar(-UNIT).applyQuaternion(Q[0]).add(A); for (let i = 1; i < 20; i++) { const j = PAR[i]; P[i].copy(T.off[i]).multiplyScalar(UNIT).applyQuaternion(Q[j]).add(P[j]); if (j === 0) Q[i].copy(T.Q0[i]); else { _q.copy(T.Q0[j]).invert().multiply(T.Q0[i]); Q[i].copy(Q[j]).multiply(_q); } const a = d[i]; if (a) Q[i].multiply(_q.setFromAxisAngle(T.bend[i], a)); if (side && i === 17) Q[i].multiply(_q.setFromAxisAngle(T.D.side17, side)); }
  }
  tipOf(T, i, o) { return o.set(0, T.tip[i] * UNIT * 0.9, 0).applyQuaternion(T.Q[i]).add(T.P[i]); }
  close(r, s) {
    const T = this.side[s], h = r.hands2[s]; if (!T.S) { T.S = T.P.map(() => new V3()); T.metaQ = {}; const iq = T.D.Q[0].clone().invert(); for (const f of FING) T.metaQ[f[0]] = iq.clone().multiply(T.D.Q[f[0]]); T.D.side17 = new V3(0, 0, 1).applyQuaternion(T.D.F[17]).applyQuaternion(T.D.Q[17].clone().invert()); }
    r.root.updateMatrixWorld(true); const A = new V3(), k = this.read(h, T, A), S = r.S, z = new Float32Array(20); T.scale = k; h.k = k / (UNIT * S); // rig in its own units: work in metres
    const inv = new M4().copy(r.F0inv), sp = T.S.map((p) => p.clone().applyMatrix4(inv)), Rq = new Q4().setFromRotationMatrix(new M4().extractRotation(inv)); for (const q of T.Q0) q.premultiply(Rq); A.applyMatrix4(inv); const want = {}; for (const f of [...FING, THUMB]) { const t = f[f.length - 1], L = T.D.P[t].distanceTo(T.D.P[PAR[t]]), rat = (T.tip[t] * 0.9) / L; const dir = new V3(0, 1, 0).applyQuaternion(T.Q0[t]); want[t] = sp[t].clone().addScaledVector(dir, rat * sp[t].distanceTo(sp[PAR[t]])); }
    const d = h.d; const cost = (f) => { this.pose(T, A, d); const t = f[f.length - 1], m = f[f.length - 2]; let c = this.tipOf(T, t, _p).distanceToSquared(want[t]) + 0.6 * T.P[t].distanceToSquared(sp[t]) + 0.25 * T.P[m].distanceToSquared(sp[m]); for (const i of f) c += 0.0004 * d[i] * d[i]; return c; };
    for (const f of [...FING, THUMB]) { const js = f.length === 4 ? f.slice(1) : f; let st = 0.16, c = cost(f); for (let n = 0; n < 60 && st > 0.004; n++) { let hit = false; for (const i of js) for (const g of [st, -st]) { const o = d[i], v = clamp(o + g, -0.3, 0.8); if (v === o) continue; d[i] = v; const e = cost(f); if (e < c - 1e-9) { c = e; hit = true; break; } d[i] = o; } if (!hit) st *= 0.55; } h.err = Math.max(h.err || 0, Math.sqrt(c)); } void z;
  }
  // every rendered frame, once the rig stands where the camera wants it. o: { L, R: extra offsets in world space }
  update(r, cam, cut, o = {}) {
    const E = cam.matrixWorld.elements, cx = _x.set(E[0], E[1], E[2]), cy = _y.set(E[4], E[5], E[6]), cz = _z.set(E[8], E[9], E[10]); for (const s of ['L', 'R']) {
      const T = this.side[s], h = r.hands2[s]; if (!h) continue; const A = _A, sg = s === 'R' ? 1 : -1; this.read(h, T, A); const ng = r.def.nudge && r.def.nudge[s]; if (ng) A.add(_v.fromArray(ng).applyMatrix4(_m.extractRotation(r.hold.matrixWorld))); if (o[s]) A.add(o[s]); this.pose(T, A, h.d); const B = this.sk.bones, k = UNIT / this.sig; for (let i = 0; i < 20; i++) { const id = T.id[i]; if (id !== undefined) B[id].matrixWorld.compose(T.P[i], T.Q[i], _s.set(k, k, k)); }
      // two bones from the shoulder to the wrist, elbow down and out
      const a = T.arm, W = T.P[0], S = _S.setFromMatrixPosition(cam.matrixWorld).addScaledVector(cx, sg * 0.175).addScaledVector(cy, -0.215).addScaledVector(cz, 0.045), n = _n.copy(W).sub(S), full = (UPPER + a.fore) * 0.985; let l = n.length(); n.divideScalar(l); if (l > full) { S.copy(W).addScaledVector(n, -full); l = full; } l = Math.max(l, 0.12); const ca = clamp((UPPER * UPPER + l * l - a.fore * a.fore) / (2 * UPPER * l), -1, 1), sa = Math.sqrt(1 - ca * ca); const pole = _pl.copy(cy).multiplyScalar(-1).addScaledVector(cx, sg * 0.62).addScaledVector(cz, 0.12); pole.addScaledVector(n, -pole.dot(n)).normalize(); const L = _L.copy(S).addScaledVector(n, UPPER * ca).addScaledVector(pole, UPPER * sa);
      const u = _u.copy(L).sub(S).normalize(), f = _f.copy(W).sub(L).normalize(), hx = _h.crossVectors(pole, n).normalize(); this.put(a.up, _p.copy(L).addScaledVector(u, -a.upLen * UNIT), _q1.setFromRotationMatrix(_m.makeBasis(hx, u, _v.crossVectors(hx, u))).multiply(a.upQ), k); for (const [i, M] of a.rest) B[i].matrixWorld.multiplyMatrices(B[a.up].matrixWorld, M); const FQ = _q2.setFromRotationMatrix(_m.makeBasis(hx, f, _v.crossVectors(hx, f)));
      // what the wrist turns beyond the elbow is shared out along the sleeve
      const rel = _q3.copy(FQ).multiply(_q4.copy(a.fq).invert()).invert().multiply(_q4.copy(T.Q[0]).multiply(a.hq)); let t = 2 * Math.atan2(rel.x * a.f.x + rel.y * a.f.y + rel.z * a.f.z, rel.w); if (t > Math.PI) t -= 2 * Math.PI; if (t < -Math.PI) t += 2 * Math.PI; T.turn = t; for (const w of a.tw) this.put(w.id, _p.copy(L).addScaledVector(f, w.d * UNIT), _q1.copy(FQ).multiply(_q4.setFromAxisAngle(_v.set(0, 1, 0), t * w.w)).multiply(w.q), k);
    }
    this.tex.update(cut);
  }
  put(i, p, q, k) { if (i !== undefined) this.sk.bones[i].matrixWorld.compose(p, q, _s.set(k, k, k)); }
}
const _p = new V3(), _s = new V3(), _q = new Q4(), _x = new V3(), _y = new V3(), _z = new V3(), _A = new V3(), _S = new V3(), _n = new V3(), _pl = new V3(), _L = new V3(), _u = new V3(), _f = new V3(), _h = new V3(), _v = new V3(), _m = new M4(), _q1 = new Q4(), _q2 = new Q4(), _q3 = new Q4(), _q4 = new Q4();
