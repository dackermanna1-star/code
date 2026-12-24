// Procedural anatomy. Each fighter is sculpted from muscles, bones and features
// written as smooth-blended distance primitives, polygonised with surface nets
// and skinned to the physics skeleton. No external art assets.
import { type V3, type Q4, qrot, qirot, qaxis, qmul, qypr, qid, add, sub, mul, norm, clamp, sat } from '../core/math.ts';
import { P, REST, COM, type Build } from '../sim/anatomy.ts';

/** Render bones: the 17 physics segments, then helper bones that keep volume at bent joints, then the jaw. */
export const B_JAW = 17, B_SHL = 18, B_SHR = 19, B_ELL = 20, B_ELR = 21, B_HIL = 22, B_HIR = 23, B_KNL = 24, B_KNR = 25, NB = 26;
export const M = { bicL: 0, triL: 1, forL: 2, delL: 3, pecL: 4, latL: 5, quaL: 6, hamL: 7, calL: 8, gluL: 9, bicR: 10, triR: 11, forR: 12, delR: 13, pecR: 14, latR: 15, quaR: 16, hamR: 17, calR: 18, gluR: 19, abs: 20, trap: 21, neck: 22, none: 23 } as const;
const ARM_BIND = 0.86, LEG_BIND = 0.12, JAW_BIND = 0.085;
export const JAW_PIVOT: V3 = [0, 1.69, -.004];

/** Bind transform of a bone: neutral arms-down space -> sculpting pose. */
export function bindOf(bone: number): { q: Q4; o: V3; pivot: V3 } {
  const L = [5, 6, 7, B_SHL, B_ELL].includes(bone), R = [8, 9, 10, B_SHR, B_ELR].includes(bone), lL = [11, 12, 13, B_HIL, B_KNL].includes(bone), lR = [14, 15, 16, B_HIR, B_KNR].includes(bone), m = (v: V3): V3 => [-v[0], v[1], v[2]];
  if (bone === B_JAW) return { q: qaxis([1, 0, 0], JAW_BIND), o: [0, 0, 0], pivot: JAW_PIVOT };
  if (bone === B_SHL || bone === B_SHR) return { q: qaxis([0, 0, 1], (L ? 1 : -1) * ARM_BIND / 2), o: [0, 0, 0], pivot: L ? REST.shoulder : m(REST.shoulder) };
  if (L || R) return { q: qaxis([0, 0, 1], (L ? 1 : -1) * ARM_BIND), o: [0, 0, 0], pivot: L ? REST.shoulder : m(REST.shoulder) };
  if (lL || lR) return { q: qaxis([0, 0, 1], (lL ? 1 : -1) * LEG_BIND * (bone === B_HIL || bone === B_HIR ? .5 : 1)), o: [0, 0, 0], pivot: lL ? REST.hip : m(REST.hip) };
  return { q: qid(), o: [0, 0, 0], pivot: [0, 0, 0] };
}
const toBind = (b: number, p: V3): V3 => { const t = bindOf(b); return add(qrot(t.q, sub(p, t.pivot)), t.pivot); };
const toRest = (b: number, p: V3): V3 => { const t = bindOf(b); return add(qirot(t.q, sub(p, t.pivot)), t.pivot); };

interface Prim { e: boolean; bone: number; c: V3; r: V3; m: number[]; b: V3; rb: number; k: number; s: number; mus: number; amt: number; soft: boolean; bound: number }
const hash = (x: number, y: number, z: number) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function vnoise(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), L = (a: number, b: number, t: number) => a + (b - a) * t;
  return L(L(L(hash(X, Y, Z), hash(X + 1, Y, Z), u), L(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v), L(L(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), L(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w);
}

class Sculpt {
  prims: Prim[] = []; bone = 0; k = .02; mus: number = M.none; amt = 0;
  at(bone: number, k = .02, mus: number = M.none, amt = 0) { this.bone = bone; this.k = k; this.mus = mus; this.amt = amt; return this; }
  private push(p: Partial<Prim> & { c: V3 }) { const o = { e: true, bone: this.bone, r: [1, 1, 1] as V3, m: [1, 0, 0, 0, 1, 0, 0, 0, 1], b: [0, 0, 0] as V3, rb: 0, k: this.k, s: 1, mus: this.mus, amt: this.amt, soft: false, bound: 0, ...p }; this.prims.push(o); return this; }
  private rot(q: Q4) { const t = qmul(bindOf(this.bone).q, q), x = qrot(t, [1, 0, 0]), y = qrot(t, [0, 1, 0]), z = qrot(t, [0, 0, 1]); return [...x, ...y, ...z]; }
  /** Ellipsoid. */
  e(x: number, y: number, z: number, rx: number, ry: number, rz: number, pitch = 0, yaw = 0, roll = 0, s = 1) { return this.push({ c: toBind(this.bone, [x, y, z]), r: [rx, ry, rz], m: this.rot(qypr(yaw, pitch, roll)), s, bound: Math.max(rx, ry, rz) }); }
  /** Tapered capsule. */
  c(a: V3, b: V3, ra: number, rb: number, s = 1) { const A = toBind(this.bone, a), Bb = toBind(this.bone, b); return this.push({ e: false, c: A, b: Bb, r: [ra, ra, ra], rb, s }); }
}
function primDist(p: Prim, x: number, y: number, z: number) {
  const dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2];
  if (p.e) {
    const m = p.m, u = m[0] * dx + m[1] * dy + m[2] * dz, v = m[3] * dx + m[4] * dy + m[5] * dz, w = m[6] * dx + m[7] * dy + m[8] * dz, [a, b, c] = p.r;
    const k0 = Math.sqrt(u * u / (a * a) + v * v / (b * b) + w * w / (c * c)), k1 = Math.sqrt(u * u / (a * a * a * a) + v * v / (b * b * b * b) + w * w / (c * c * c * c)); return k1 < 1e-9 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1;
  }
  const bx = p.b[0] - p.c[0], by = p.b[1] - p.c[1], bz = p.b[2] - p.c[2], t = clamp((dx * bx + dy * by + dz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(dx - bx * t, dy - by * t, dz - bz * t) - (p.r[0] + (p.rb - p.r[0]) * t);
}

function anatomy(b: Build): Prim[] {
  const S = new Sculpt(), L = b.look, g = L.bulk, F = L.fat, lean = 1 - F * .75;
  // --- trunk
  S.at(P.chest, .03).e(0, 1.335, -.004, .148 * g, .178, .106 * g).e(0, 1.425, -.016, .158 * g, .082, .09 * g);
  S.at(P.belly, .045).e(0, 1.14, -.002, (.122 + .02 * F) * g, .135, (.088 + .012 * F) * g).e(0, 1.09, .03 + .012 * F, .1 + .025 * F, .115, .066 + .035 * F);
  S.at(P.pelvis, .045).e(0, .99, -.006, .14, .1, .097);
  for (const s of [1, -1]) {
    const R = s < 0 ? 10 : 0;
    S.at(P.chest, .022, M.pecL + R, .006).e(s * .073, 1.374, .07 + .004 * g, .082 * g, .054 * g, .037 * g, -.12, s * .3, s * .16);
    S.at(P.chest, .03, M.latL + R, .005).e(s * .122 * g, 1.29, -.035, .046 * g, .125, .062 * g, 0, 0, s * -.12); S.at(P.chest, .028, M.trap, .004).e(s * .082, 1.4, -.076, .062 * g, .078, .034 * g, 0, 0, s * .25);
    S.at(P.chest, .012).c([s * .022, 1.478, .04], [s * .165, 1.492, -.002], .0085, .0085); if (lean > .5) for (let i = 0; i < 4; i++) S.at(P.chest, .017).e(s * (.1255 - i * .004) * g, 1.313 - i * .03, .042 + i * .003, .0125, .0088, .028, 0, s * -.6, s * -.5);
    S.at(P.chest, .03, M.trap, .006).c([s * .032, 1.592, -.04], [s * .152, 1.488, -.03], .03 * g, .026 * g);
    for (let i = 0; i < 3; i++) S.at(P.belly, .015 + .02 * F, M.abs, .003).e(s * .034, 1.232 - i * .058, .085 + .02 * F, .033, .0275, .0165 * lean + .004); S.at(P.belly, .02 + .02 * F, M.abs, .0035).e(s * .03, 1.055, .076 + .02 * F, .034, .05, .02 * lean + .004);
    S.at(P.belly, .035).e(s * (.1 + .012 * F), 1.1, .008, .036 + .012 * F, .07, .058);
    S.at(P.pelvis, .035, M.gluL + R, .006).e(s * .068, .948, -.058, .074, .08, .062);
  }
  S.at(P.chest, .02).c([0, 1.46, -.125 * g], [0, 1.24, -.118 * g], .012, .012, -1); S.at(P.belly, .02).c([0, 1.24, -.118 * g], [0, 1.06, -.106], .012, .012, -1).at(P.chest, .012).c([0, 1.42, .118 * g], [0, 1.3, .121 * g], .006, .006, -1);
  // --- neck
  S.at(P.neck, .03, M.neck, .004).c([0, 1.49, -.02], [0, 1.65, -.012], .062 * g, .055 * g); S.at(P.neck, .012).e(0, 1.57, .043, .01, .015, .012);
  for (const s of [1, -1]) S.at(P.neck, .014, M.neck, .004).c([s * .058, 1.678, -.022], [s * .019, 1.484, .036], .0135 * g, .0105 * g);
  // --- arms and legs
  for (const s of [1, -1]) {
    const o = s > 0 ? 0 : 3, R = s < 0 ? 10 : 0, u = P.uaL + o, f = P.faL + o, h = P.haL + o, t = P.thL + o, n = P.shL + o, q = P.ftL + o, X = (v: V3): V3 => [v[0] * s, v[1], v[2]], a = g;
    S.at(u, .028, M.delL + R, .006).e(s * .2, 1.437, -.012, .055 * a, .074, .06 * a, 0, 0, s * .12); S.at(u, .02).c(X([.187, 1.42, -.012]), X([.187, 1.17, -.012]), .042 * a, .037 * a);
    S.at(u, .016, M.bicL + R, .011).e(s * .184, 1.298, .02, .033 * a, .083, .03 * a); S.at(u, .016, M.triL + R, .008).e(s * .195, 1.318, -.044, .037 * a, .092, .031 * a, .05);
    S.at(f, .02).c(X([.187, 1.165, -.012]), X([.187, .905, -.01]), .037 * a, .0255); S.at(f, .016, M.forL + R, .006).e(s * .206, 1.092, .004, .025 * a, .082, .031 * a, 0, 0, s * .06).e(s * .17, 1.08, -.012, .026 * a, .088, .032 * a); S.at(f, .012).e(s * .187, 1.158, -.041, .016, .022, .014);
    // fist
    S.at(h, .012).e(s * .183, .85, 0, .021, .037, .038).c(X([.187, .9, -.004]), X([.186, .87, 0]), .0265, .026); for (let i = 0; i < 4; i++) { const z = .0285 - i * .0188, r = i === 3 ? .92 : 1, dy = i === 0 ? .001 : i === 3 ? .006 : 0; S.at(h, .006).c(X([.193, .866, z * .8]), X([.2, .82 + dy, z]), .0105 * r, .0122 * r); S.at(h, .0032).c(X([.2, .816 + dy, z]), X([.164, .804 + dy, z]), .0116 * r, .0104 * r).c(X([.1595, .807 + dy, z]), X([.158, .838, z]), .0102 * r, .0098 * r); }
    S.at(h, .007).c(X([.178, .872, .03]), X([.163, .838, .044]), .0145, .0125).c(X([.16, .834, .043]), X([.149, .815, .018]), .0118, .0105);
    // leg
    S.at(t, .035).c(X([.093, .92, -.002]), X([.093, .52, 0]), .077 * a, .047); S.at(t, .024, M.quaL + R, .007).e(s * .096, .745, .04, .046 * a, .17, .037 * a).e(s * .131, .725, .01, .036 * a, .165, .048 * a).e(s * .068, .607, .028, .031, .068, .032); S.at(t, .024, M.hamL + R, .007).e(s * .093, .725, -.044, .052 * a, .165, .039 * a); S.at(t, .03).e(s * .064, .84, -.004, .046 * a, .12, .056 * a);
    S.at(n, .014).e(s * .093, .518, .041, .025, .03, .018).c(X([.093, .505, -.002]), X([.093, .1, -.006]), .045, .0275); S.at(n, .018, M.calL + R, .008).e(s * .074, .372, -.036, .031 * a, .097, .035 * a).e(s * .113, .385, -.034, .028 * a, .087, .032 * a); S.at(n, .014).e(s * .106, .36, .016, .021, .13, .021).c(X([.093, .25, -.038]), X([.093, .06, -.05]), .013, .0115).e(s * .06, .092, -.004, .013, .017, .014).e(s * .127, .084, -.012, .012, .017, .014);
    S.at(q, .02).e(s * .093, .034, -.05, .031, .034, .032).c(X([.093, .07, -.012]), X([.096, .034, .1]), .034, .021).e(s * .098, .026, .07, .043, .021, .068); const tx = [.074, .0955, .1105, .1235, .1345], tz = [.172, .168, .16, .149, .136]; for (let i = 0; i < 5; i++) S.at(q, .006).c(X([tx[i], .02, tz[i] - .05]), X([tx[i] + (i ? .001 : -.001), i ? .0125 : .016, tz[i]]), i ? .0105 : .0155, i ? .0088 : .0128);
  }
  // --- head
  const J = L.jaw, N = L.nose, W = L.brow; S.at(P.head, .03).e(0, 1.752, -.01, .0755, .081, .093).e(0, 1.762, .034, .063, .052, .058).e(0, 1.697, .032, .054, .055, .058);
  S.at(B_JAW, .024).e(0, 1.647, .026, .049 * J, .032, .056); for (const s of [1, -1]) S.at(B_JAW, .02).c([s * .055 * J, 1.668, -.002], [s * .022 * J, 1.623, .068], .0155 * J, .0155 * J); S.at(B_JAW, .014).e(0, 1.6225, .0785, .0225 * J, .0165 * J, .0165);
  for (const s of [1, -1]) {
    S.at(P.head, .018).c([s * .046, 1.6975, .064], [s * .069, 1.7, .012], .0135, .0085); S.at(P.head, .014).c([s * .01, 1.7375, .0905], [s * .051, 1.738, .066], .0104 * W, .0092 * W);
    S.at(P.head, .012).e(s * .0315, 1.72, .0985, .0175, .0088, .0165, 0, s * .28, 0, -1); S.at(P.head, .012).e(s * .032, 1.706, .0815, .018, .0075, .0105, 0, s * .3);
    S.at(P.head, .02).e(s * .0535 * (.5 + .5 * J), 1.673, .02, .0155, .031, .027); S.at(P.head, .009).e(s * .0765, 1.706, -.012, .0062, .0255, .0155, -.15, s * .35); S.at(P.head, .005).e(s * .0865, 1.709, -.0065, .0072, .0165, .0098, -.1, s * .4, 0, -1); S.at(P.head, .004).e(s * .0775, 1.7, .0005, .0038, .006, .004);
    S.at(P.head, .02).e(s * .037, 1.672, .064, .024, .03, .021);
  }
  S.at(P.head, .012).c([0, 1.729, .0925], [0, 1.696, .1095], .0078 * N, .0086 * N); S.at(P.head, .008).e(0, 1.689, .1115, .0102 * N, .0092, .0108 * N); for (const s of [1, -1]) S.at(P.head, .006).e(s * .0115 * N, 1.6858, .1025, .0072 * N, .0072, .0095); for (const s of [1, -1]) S.at(P.head, .003).e(s * .0062 * N, 1.6795, .1065, .0036, .0042, .0052, 0, 0, 0, -1);
  for (const s of [1, -1]) { S.at(P.head, .009).e(s * .012, 1.668, .088, .017, .011, .012); S.at(P.head, .006).c([s * .0045, 1.6622, .0985], [s * .0245, 1.6558, .0835], .0052, .0034); S.at(B_JAW, .008).e(0, 1.64, .083, .024, .012, .012); S.at(B_JAW, .006).c([0, 1.6492, .0965], [s * .022, 1.6545, .0835], .0062, .0036); }
  S.at(P.head, .004).e(0, 1.6535, .082, .0235, .0032, .026, 0, 0, 0, -1);
  return S.prims;
}

/** Hair and beard volume, added to the field on the head. */
function hairDepth(b: Build, x: number, y: number, z: number) {
  const L = b.look; let h = 0; const line = 1.778 - .35 * Math.max(0, -z + .04) - .1 * Math.abs(x) + .01 * Math.cos(x * 70);
  const m = sat((y - line) / .012); if (L.hairStyle === 'crop') h = m * (.0008 + .0012 * vnoise(x * 420, y * 300, z * 160)) + .0085 * sat((y - 1.768) / .062) * sat(m * 2) * (.86 + .28 * vnoise(x * 230, y * 120, z * 60)); if (L.hairStyle === 'curls') h = m * sat((y - line) / .05 + .25) * (.009 + .009 * vnoise(x * 130, y * 130, z * 130) + .004 * vnoise(x * 260, y * 260, z * 260));
  if (L.beard > .3) { const cy = sat((1.668 - y) / .012) * sat((z + .01) / .02) * sat((y - 1.6) / .012), lip = sat((Math.hypot(x / .026, (y - 1.6555) / .0125) - .85) / .25), st = z > .075 && Math.abs(x) < .03 && y > 1.664 && y < 1.675 ? sat((L.beard - .3) * 2) : 0; h = Math.max(h, Math.max(cy * lip, st * .35) * (L.beard - .3) * (.0125 + .009 * vnoise(x * 170, y * 80, z * 170)) * (1 + sat((1.63 - y) / .02))); }
  return h;
}

export interface MeshData { pos: Float32Array; nrm: Float32Array; rest: Float32Array; skinI: Uint16Array; skinW: Float32Array; mus: Float32Array; ao: Float32Array; idx: Uint32Array; part: Uint8Array }
type Field = (x: number, y: number, z: number, ids: Int32Array | null, n: number) => number;

function polygonise(field: Field, prims: Prim[], lo: V3, hi: V3, h: number, keep: (x: number, y: number, z: number) => boolean) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, BS = 8, val = new Float32Array(nx * ny * nz).fill(1), ids = new Int32Array(prims.length), at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const lists: (Int32Array | null)[] = [], bx = Math.ceil(nx / BS), by = Math.ceil(ny / BS), bz = Math.ceil(nz / BS), rad = BS * h * .5 * 1.7321 + h;
  for (let K = 0; K < bz; K++) for (let J = 0; J < by; J++) for (let I = 0; I < bx; I++) {
    const cx = lo[0] + (I + .5) * BS * h, cy = lo[1] + (J + .5) * BS * h, cz = lo[2] + (K + .5) * BS * h; let n = 0; for (let q = 0; q < prims.length; q++) if (primDist(prims[q], cx, cy, cz) < rad + .035) ids[n++] = q;
    if (!n || Math.abs(field(cx, cy, cz, ids, n)) > rad * 1.35 + .02) { lists.push(null); if (n) { const s = field(cx, cy, cz, ids, n) < 0 ? -1 : 1; for (let k = K * BS; k < Math.min(nz, K * BS + BS); k++) for (let j = J * BS; j < Math.min(ny, J * BS + BS); j++) for (let i = I * BS; i < Math.min(nx, I * BS + BS); i++) val[at(i, j, k)] = s; } continue; }
    const mine = ids.slice(0, n); lists.push(mine); for (let k = K * BS; k < Math.min(nz, K * BS + BS); k++) for (let j = J * BS; j < Math.min(ny, J * BS + BS); j++) for (let i = I * BS; i < Math.min(nx, I * BS + BS); i++) val[at(i, j, k)] = field(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h, mine, n);
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1), P_: number[] = [], C: number[] = [], idx: number[] = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0; const v: number[] = []; for (let c = 0; c < 8; c++) { const q = val[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(q); if (q < 0) mask |= 1 << c; } if (mask === 0 || mask === 255) continue; if (!keep(lo[0] + (i + .5) * h, lo[1] + (j + .5) * h, lo[2] + (k + .5) * h)) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of EDGES) if ((mask >> a & 1) !== (mask >> b & 1)) { const t = v[a] / (v[a] - v[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    cell[at(i, j, k)] = P_.length / 3; P_.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h); C.push(Math.floor(i / BS) + bx * (Math.floor(j / BS) + by * Math.floor(k / BS)));
  }
  const quad = (a: number, b: number, c: number, d: number, f: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = val[at(i, j, k)] < 0;
    if (s !== val[at(i + 1, j, k)] < 0) quad(cell[at(i, j - 1, k - 1)], cell[at(i, j, k - 1)], cell[at(i, j, k)], cell[at(i, j - 1, k)], s); if (s !== val[at(i, j + 1, k)] < 0) quad(cell[at(i - 1, j, k - 1)], cell[at(i - 1, j, k)], cell[at(i, j, k)], cell[at(i, j, k - 1)], s); if (s !== val[at(i, j, k + 1)] < 0) quad(cell[at(i - 1, j - 1, k)], cell[at(i, j - 1, k)], cell[at(i, j, k)], cell[at(i - 1, j, k)], s); }
  return { pos: P_, blk: C, idx, lists };
}
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
const PARENT: Record<number, number> = { [P.pelvis]: -1, [P.belly]: 0, [P.chest]: 1, [P.neck]: 2, [P.head]: 3, 5: 2, 6: 5, 7: 6, 8: 2, 9: 8, 10: 9, 11: 0, 12: 11, 13: 12, 14: 0, 15: 14, 16: 15, [B_JAW]: P.head };
const HELP: Record<string, number> = { '2-5': B_SHL, '2-8': B_SHR, '5-6': B_ELL, '8-9': B_ELR, '0-11': B_HIL, '0-14': B_HIR, '11-12': B_KNL, '14-15': B_KNR };

function finish(b: Build, prims: Prim[], field: Field, m: ReturnType<typeof polygonise>, sigma: number, onlyBones?: number[]): MeshData {
  const n = m.pos.length / 3, pos = new Float32Array(m.pos), nrm = new Float32Array(n * 3), rest = new Float32Array(n * 3), skinI = new Uint16Array(n * 4), skinW = new Float32Array(n * 4), mus = new Float32Array(n * 2), ao = new Float32Array(n), part = new Uint8Array(n), E = .0012, w = new Float64Array(18);
  const all = Int32Array.from(prims.keys());
  for (let i = 0; i < n; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; const L = m.lists[m.blk[i]] ?? all, c = L.length, F = (x: number, y: number, z: number) => field(x, y, z, L, c); let gx = 0, gy = 0, gz = 0;
    for (let s = 0; s < 3; s++) { gx = F(x + E, y, z) - F(x - E, y, z); gy = F(x, y + E, z) - F(x, y - E, z); gz = F(x, y, z + E) - F(x, y, z - E); const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (s < 2) { const d = clamp(F(x, y, z), -.003, .003); x -= gx * d; y -= gy * d; z -= gz * d; } }
    pos.set([x, y, z], i * 3); nrm.set([gx, gy, gz], i * 3); let occ = 0; for (const [r, k] of [[.006, .5], [.014, .3], [.03, .2]]) occ += k * sat(1 - F(x + gx * r, y + gy * r, z + gz * r) / r); ao[i] = 1 - .85 * occ;
    // skin weights: how close each bone's flesh comes to this vertex
    w.fill(0); let bm = 0, bw = 0, md = 1e9; for (let q = 0; q < c; q++) { const p = prims[L[q]]; if (p.s < 0 || onlyBones && !onlyBones.includes(p.bone)) continue; const d = primDist(p, x, y, z); w[p.bone] = Math.max(w[p.bone], Math.exp(-Math.max(d, -.004) / sigma)); if (p.mus !== M.none) { const a = Math.exp(-Math.max(d, 0) / .008) * p.amt; if (a > bw) { bw = a; bm = p.mus; } } md = Math.min(md, d); }
    let A = 0; for (let q = 1; q < 18; q++) if (w[q] > w[A]) A = q; let Bn = -1; for (let q = 0; q < 18; q++) if (q !== A && w[q] > .001 && (PARENT[q] === A || PARENT[A] === q) && (Bn < 0 || w[q] > w[Bn])) Bn = q; part[i] = A; mus[i * 2] = bm; mus[i * 2 + 1] = bw;
    let wa = 1, wb = 0; if (Bn >= 0) { const p = Math.pow(w[A], 1.6), q = Math.pow(w[Bn], 1.6); wb = q / (p + q); wa = 1 - wb; } const key = Bn >= 0 ? `${Math.min(A, Bn)}-${Math.max(A, Bn)}` : '', H = HELP[key];
    if (H !== undefined) { const lo = Math.min(A, Bn), hi = Math.max(A, Bn), t = A === hi ? wa : wb; if (t < .5) { skinI.set([lo, H, 0, 0], i * 4); skinW.set([1 - 2 * t, 2 * t, 0, 0], i * 4); } else { skinI.set([hi, H, 0, 0], i * 4); skinW.set([2 * t - 1, 2 - 2 * t, 0, 0], i * 4); } } else { skinI.set([A, Math.max(0, Bn), 0, 0], i * 4); skinW.set([wa, wb, 0, 0], i * 4); }
    // position in neutral space, with the arms moved out of the way so decals on a hand never touch a thigh
    const r = toRest(A, [x, y, z]); if (A >= 5 && A <= 7) r[0] += 10; if (A >= 8 && A <= 10) r[0] -= 10; rest.set(r, i * 3);
  }
  void b; return { pos, nrm, rest, skinI, skinW, mus, ao, idx: new Uint32Array(m.idx), part };
}
export const restOf = (part: number, local: V3, k: number): V3 => { const c = COM[part], r: V3 = [c[0] + local[0] / k, c[1] + local[1] / k, c[2] + local[2] / k]; if (part >= 5 && part <= 7) r[0] += 10; if (part >= 8 && part <= 10) r[0] -= 10; return r; };

export interface Sculpted { head: MeshData; body: MeshData; hands: MeshData; feet: MeshData; shorts: MeshData }
export function sculpt(b: Build, progress: (f: number) => void = () => { }): Sculpted {
  const prims = anatomy(b);
  const field: Field = (x, y, z, ids, n) => {
    let d = 1; for (let q = 0; q < n; q++) { const p = prims[ids ? ids[q] : q], e = primDist(p, x, y, z), k = p.k; if (p.s > 0) { const h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * .25; } else { const h = Math.max(k - Math.abs(d + e), 0) / k; d = Math.max(d, -e) + h * h * k * .25; } }
    if (y > 1.58 && d < .04) d -= hairDepth(b, x, y, z); return d;
  };
  const arm = (x: number, y: number, z: number) => { const s = x > 0 ? P.haL : P.haR, r = toRest(s, [x, y, z]); return Math.abs(Math.abs(r[0]) - .187) < .1 && Math.abs(r[2]) < .1 ? r[1] : 9; }, leg = (x: number, y: number, z: number) => toRest(x > 0 ? P.ftL : P.ftR, [x, y, z])[1];
  const out: Partial<Sculpted> = {};
  out.head = finish(b, prims, field, polygonise(field, prims, [-.11, 1.535, -.13], [.11, 1.87, .15], .0036, (x, y) => y > 1.546 && Math.abs(x) < .1), .012); progress(.35);
  out.body = finish(b, prims, field, polygonise(field, prims, [-.68, .1, -.19], [.68, 1.64, .19], .0098, (x, y, z) => (y < 1.566 || Math.abs(x) > .084) && y < 1.62 && arm(x, y, z) > .911 && (y > .3 || leg(x, y, z) > .12)), .016); progress(.7);
  const hb = toBind(P.haL, [.187, .845, 0]), box = (c: V3, r: number, s: number): [V3, V3] => [[(s > 0 ? c[0] : -c[0]) - r, c[1] - r, c[2] - r], [(s > 0 ? c[0] : -c[0]) + r, c[1] + r, c[2] + r]];
  const join = (l: MeshData[]): MeshData => { const n = l.reduce((a, m) => a + m.ao.length, 0), cat = <T extends Float32Array | Uint16Array | Uint8Array>(T: { new(n: number): T }, k: keyof MeshData, w: number) => { const o = new T(n * w); let i = 0; for (const m of l) { o.set(m[k] as never, i); i += (m[k] as T).length; } return o; }; const idx = new Uint32Array(l.reduce((a, m) => a + m.idx.length, 0)); let i = 0, v = 0; for (const m of l) { for (const q of m.idx) idx[i++] = q + v; v += m.ao.length; } return { pos: cat(Float32Array, 'pos', 3), nrm: cat(Float32Array, 'nrm', 3), rest: cat(Float32Array, 'rest', 3), skinI: cat(Uint16Array, 'skinI', 4), skinW: cat(Float32Array, 'skinW', 4), mus: cat(Float32Array, 'mus', 2), ao: cat(Float32Array, 'ao', 1), part: cat(Uint8Array, 'part', 1), idx }; };
  out.hands = join([1, -1].map(s => { const [l, h] = box(hb, .092, s); return finish(b, prims, field, polygonise(field, prims, l, h, .0036, (x, y, z) => arm(x, y, z) < .93), .012); })); progress(.85);
  const fb = toBind(P.ftL, [.095, .06, .06]); out.feet = join([1, -1].map(s => { const [l, h] = box(fb, .135, s); l[1] = -.02; return finish(b, prims, field, polygonise(field, prims, l, h, .0052, (x, y, z) => leg(x, y, z) < .141), .014); })); progress(.93);
  // shorts: their own solid over hips and thighs, with folds
  const C = new Sculpt(); C.at(P.pelvis, .04).e(0, 1.0, -.008, .163 + .012 * b.look.fat, .13, .124 + .012 * b.look.fat).e(0, .95, -.02, .16, .09, .115); for (const s of [1, -1]) C.at(s > 0 ? P.thL : P.thR, .035).c([s * .098, .93, -.004], [s * .112, .69, -.002], .1, .124);
  const cf: Field = (x, y, z, ids, n) => { let d = 1; for (let q = 0; q < n; q++) { const p = C.prims[ids ? ids[q] : q], e = primDist(p, x, y, z), k = p.k, h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * .25; } const a = Math.atan2(z, Math.abs(x) - .11), t = sat((1.02 - y) / .3); d += t * (.0065 * Math.sin(a * 7 + 2.2 * Math.sin(y * 13) + (x > 0 ? 0 : 1.7)) + .004 * Math.sin(a * 13 + y * 31)); d = Math.max(d, y - 1.052, .682 - y); return d; };
  out.shorts = finish(b, C.prims, cf, polygonise(cf, C.prims, [-.33, .66, -.2], [.33, 1.08, .2], .0098, () => true), .03); progress(1); return out as Sculpted;
}
export { norm, mul };
