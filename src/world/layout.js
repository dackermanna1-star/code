// Sector generator. Grows a real, non-overlapping floor plan on the 0.6 m lattice,
// closes loops, seals what is left over, then folds in a few connections that no plan
// could contain. Deterministic: (seed, index) always gives the same sector.
import { U, RNG, hash, turnPort } from '../core/math.js';
import { ARCH } from './archetypes/index.js';
import { CLS } from './archetypes/common.js';

const TAGS = {};
const WEIGHT = { corridor: 5, node: 2, threshold: 1, stair: 1, tunnel: 2.4, cell: 3, hall: 4, archive: 1.3, assembly: 1.1, plant: 1.4, atrium: 2, hypostyle: 2, shaft: 1.7, silo: 1.5, cistern: 1.6, chamber: 1.7, court: 1.5 };
for (const k in WEIGHT) (TAGS[ARCH[k].tag] ||= []).push(k);
const NEXT = {
  circ: { circ: 2.4, room: 4, major: 2, thr: 1.6, vert: 1.1, svc: .8 }, room: { circ: 4, room: 1.3, svc: .5, thr: .8, major: .4 },
  major: { circ: 4, thr: 2, room: 1.6, vert: 1, svc: .6 }, thr: { major: 5, circ: 2, room: 1.6 }, vert: { circ: 4, major: 1.6, thr: 1 }, svc: { svc: 2.6, circ: 1.2, vert: .8, room: 1 }, end: { circ: 4, thr: 1 },
};
const THEMES = [
  { wall: 'cast', soft: 'plaster', floor: 'floorlt', white: [1, .985, .94] },
  { wall: 'castwide', soft: 'plaster', floor: 'floor', white: [.95, .99, 1.02] },
  { wall: 'cast', soft: 'plastery', floor: 'floor', white: [.94, 1, .93] },
  { wall: 'castyel', soft: 'plastery', floor: 'floor', white: [1, .95, .84] },
  { wall: 'board', soft: 'plaster', floor: 'floorraw', white: [.95, .99, 1] },
  { wall: 'rib', soft: 'plaster', floor: 'floor', white: [.93, .98, 1.04] },
  { wall: 'castwide', soft: 'tile', floor: 'tile', white: [.94, 1, .95] },
];

const opp = s => (s + 2) & 3;
const turnSlot = (s, w, d, r) => { let { side, c0, c1 } = s; for (let i = 0; i < r; i++) { const a = turnPort(side, c0, w, d), b = turnPort(side, c1, w, d); c0 = Math.min(a.c, b.c); c1 = Math.max(a.c, b.c); side = a.side; [w, d] = [d, w]; } return { ...s, side, c0, c1 }; };
const unturn = (side, c, w, d, r) => { let W = r & 1 ? d : w, D = r & 1 ? w : d; for (let i = 0; i < (4 - r) % 4; i++) { const a = turnPort(side, c, W, D); side = a.side; c = a.c; [W, D] = [D, W]; } return { side, c }; };

export class Sector {
  constructor(seed, index) { this.index = index; this.rooms = []; this.sockets = []; this.count = {}; this.rng = new RNG(seed); this.seed = seed; }

  spec(type, ctx = {}) { const s = ARCH[type].propose(this.rng, ctx); s.type = type; s.slots = ARCH[type].slots(s).filter(t => t.c1 >= t.c0); return s; }

  make(spec, extra = {}) {
    const id = this.rooms.length, th = extra.th || THEMES[0];
    const room = { id, key: `${this.index}:${id}`, type: spec.type, tag: ARCH[spec.type].tag, w: spec.w, d: spec.d, h: spec.h, up: spec.up || 0, below: spec.below || 0, q: spec.q, slots: spec.slots, seed: hash(this.seed, id, 77), ports: [], th, white: th.white, sector: this.index, mut: {}, on: 1, r: 0, x: 0, y: 0, z: 0, ...extra };
    room.W = room.r & 1 ? room.d : room.w; room.D = room.r & 1 ? room.w : room.d;
    this.rooms.push(room); this.count[spec.type] = (this.count[spec.type] || 0) + 1; return room;
  }

  box(x, y, z, W, D, s) { return [x, y - (s.below || 0), z, x + W, y + s.h + (s.up || 0), z + D]; }
  clear(b) { for (const q of this.rooms) { if (q.pocket) continue; const a = this.box(q.x, q.y, q.z, q.W, q.D, q); if (a[0] < b[3] && a[3] > b[0] && a[1] < b[4] && a[4] > b[1] && a[2] < b[5] && a[5] > b[2]) return false; } return true; }

  // world-space description of a room's slots
  wslots(room) { return room.slots.map(s => ({ ...turnSlot(s, room.w, room.d, room.r), raw: s })); }
  wpos(room, side, c) { return side === 0 ? [room.x + c, room.z] : side === 1 ? [room.x + room.W, room.z + c] : side === 2 ? [room.x + c, room.z + room.D] : [room.x, room.z + c]; }

  // is a position on one of a room's walls free of other openings?
  vacant(room, side, c, w, sill, h = 5) { return !room.ports.some(p => p.side === side && Math.abs(p.c / U - c) < (p.w / U + w) / 2 + 1.5 && p.sill < (sill + h) * U && p.sill + p.h > sill * U - .3); }

  open(room) { // new sockets along a room's walls
    for (const s of room.slots) {
      const len = s.c1 - s.c0, n = len <= 0 ? 1 : Math.min(3, 1 + Math.floor(len / 18));
      for (let i = 0; i < n; i++) { const c = len <= 0 ? s.c0 : Math.round(s.c0 + len * (i + this.rng.f()) / n); this.sockets.push({ room, s, c, dead: 0 }); }
    }
  }

  port(room, side, c, cls, kind, sill) { const [w, h] = CLS[cls]; const p = { i: room.ports.length, side, c: c * U, w, h, sill: sill * U, kind, cls, link: null }; room.ports.push(p); return p; }
  join(A, a, B, b, door) { a.link = { room: B, port: b }; b.link = { room: A, port: a }; if (a.kind === 'door') a.door = b.door = door || { open: 0, target: 0, lock: null }; }

  kind(A, B, cls) {
    if (cls === 3) return 'open'; const t = [A.tag, B.tag], r = this.rng;
    const p = t.includes('thr') ? .25 : t.includes('svc') ? .7 : t.includes('room') ? .5 : t.includes('major') ? .3 : t.includes('end') ? .4 : .22; return r.chance(p) ? 'door' : 'open';
  }

  // try to grow a room of `type` from a socket
  grow(sock, type, ctx = {}, extra = {}) {
    const A = sock.room, r = this.rng; if (sock.dead) return null;
    const wa = turnSlot({ ...sock.s, c0: sock.c, c1: sock.c }, A.w, A.d, A.r), [px, pz] = this.wpos(A, wa.side, wa.c0);
    for (let t = 0; t < 3; t++) {
      const spec = this.spec(type, ctx), tries = [];
      for (let rot = 0; rot < 4; rot++) for (const s of spec.slots) { const q = turnSlot(s, spec.w, spec.d, rot); if (q.side === opp(wa.side) && Math.min(s.max, sock.s.max) >= Math.max(s.min, sock.s.min)) tries.push([rot, s, q]); }
      r.shuffle(tries);
      for (const [rot, s, q] of tries.slice(0, 6)) {
        const c = r.i(q.c0, q.c1), W = rot & 1 ? spec.d : spec.w, D = rot & 1 ? spec.w : spec.d, y = A.y + sock.s.sill - s.sill;
        const x = q.side === 1 ? px - W : q.side === 3 ? px : px - c, z = q.side === 2 ? pz - D : q.side === 0 ? pz : pz - c;
        if (!this.clear(this.box(x, y, z, W, D, spec))) continue;
        const hi = Math.min(s.max, sock.s.max), lo = Math.max(s.min, sock.s.min), cls = Math.max(lo, hi - (r.chance(.35) ? 1 : 0));
        if (!this.vacant(A, sock.s.side, sock.c, CLS[cls][0] / U, sock.s.sill)) return null;
        const th = extra.th || (r.chance(.78) ? A.th : r.pick(THEMES));
        const B = this.make(spec, { ...extra, th, r: rot, x, y, z, parent: A, depth: (A.depth || 0) + 1 });
        const lc = unturn(q.side, c, spec.w, spec.d, rot), k = ctx.kind || this.kind(A, B, cls);
        const a = this.port(A, sock.s.side, sock.c, cls, k, sock.s.sill), b = this.port(B, lc.side, lc.c, cls, k, s.sill); this.join(A, a, B, b); sock.dead = 1; this.open(B); return B;
      }
    }
    return null;
  }

  pickType(A) { const r = this.rng, tag = r.w(NEXT[A.tag] || NEXT.circ), w = {}; for (const k of TAGS[tag]) w[k] = WEIGHT[k] / Math.pow(1 + (this.count[k] || 0), tag === 'major' ? 1.8 : tag === 'circ' ? .5 : .9); return r.w(w); }

  // off-plan rooms: present to anyone inside, absent from any drawing
  pocket(type, ctx, sock, extra = {}) {
    const spec = ctx?.clone ? { ...ctx.clone, slots: ctx.clone.slots } : this.spec(type, ctx || {}); const A = sock.room;
    const fits = spec.slots.filter(s => Math.min(s.max, sock.s.max) >= Math.max(s.min, sock.s.min)); if (!fits.length) return null;
    const s = extra.slot != null ? spec.slots[extra.slot] : this.rng.pick(fits), cls = Math.max(s.min, sock.s.min, Math.min(s.max, sock.s.max) - (this.rng.chance(.5) ? 1 : 0)); if (!fits.includes(s)) return null;
    if (!this.vacant(A, sock.s.side, sock.c, CLS[cls][0] / U, sock.s.sill)) return null;
    const B = this.make(spec, { th: A.th, ...extra, pocket: 1, parent: A, depth: (A.depth || 0) + 1, x: 0, z: 0, y: 0 }), k = extra.kind || (cls === 3 ? 'open' : 'door');
    const a = this.port(A, sock.s.side, sock.c, cls, k, sock.s.sill), b = this.port(B, s.side, this.rng.i(s.c0, s.c1), cls, k, s.sill); this.join(A, a, B, b); sock.dead = 1; B.entry = b; return B;
  }
}

function attempt(seed, index) {
  const S = new Sector(seed, index), r = S.rng, want = Math.min(78, 54 + index * 3);
  const first = index === 0, th0 = THEMES[first ? 0 : r.i(0, THEMES.length - 1)];
  let start;
  if (first) {
    // The approach is fixed: small, long, low, then enormous.
    const spec = { ...S.spec('cell'), w: 6, d: 8, h: 6, q: { fit: 'none', light: 'panel' } }; spec.slots = ARCH.cell.slots(spec).filter(s => s.side === 2);
    start = S.make(spec, { th: THEMES[0] }); S.open(start);
    const a = S.grow(S.sockets[0], 'corridor', { mono: false, kind: 'open' }, { th: THEMES[1] }); if (!a) return null;
    Object.assign(a, { q: { ceil: 'beams', wall: 'slots', pitch: 4, side: 1 } }); if (a.w < 6 || a.h < 8 || a.d < 28) return null;
    const ends = S.sockets.filter(k => !k.dead && k.room === a && (k.s.side & 1) === 0); const t = ends.length && S.grow(ends[0], 'threshold', { kind: 'open' }, { th: THEMES[1] }); if (!t) return null;
    const at = S.grow(S.sockets.find(k => !k.dead && k.room === t), 'atrium', { first: true, kind: 'open' }, { th: THEMES[3] }); if (!at) return null;
  } else {
    const c = S.make(S.spec('car'), { th: th0, r: 0 }); c.isCar = true; start = c; const sp = { room: c, s: c.slots[0], c: 2, dead: 0 }; const l = S.grow(sp, 'lobby', { kind: 'door' }, { th: th0 }); if (!l) return null;
  }
  S.start = start;
  // ---- growth
  let guard = 0;
  while (S.rooms.length < want && guard++ < 2600) {
    const live = S.sockets.filter(k => !k.dead); if (!live.length) return null;
    const k = r.chance(.55) ? live[live.length - 1 - Math.floor(Math.pow(r.f(), 2) * Math.min(live.length, 9))] : r.pick(live);
    k.n = (k.n || 0) + 1; if (k.n > 7) { k.dead = 2; continue; }
    S.grow(k, S.pickType(k.room), { grand: r.chance(.3) });
  }
  if (S.rooms.length < want * .8) return null;
  const live = () => r.shuffle(S.sockets.filter(k => k.dead !== 1 && S.vacant(k.room, k.s.side, k.c, 3, k.s.sill)).map(k => (k.dead = 0, k)));
  const must = (type, pred, ctx = {}) => { for (const k of live()) if (pred(k)) { const b = S.grow(k, type, ctx); if (b) return b; } return null; };
  const sw = must('switchroom', k => (k.room.depth || 0) > 5 && k.room.tag !== 'major', { kind: 'door' }) || must('switchroom', k => k.room.depth > 3, { kind: 'door' }); if (!sw) return null; S.switchroom = sw;
  const md = must('model', k => k.room.depth > 3); if (!md) return null;
  if (first) { const l = must('lobby', k => k.room.depth > 4 && k.room.tag !== 'svc') || must('lobby', k => k.room.depth > 3); if (!l) return null; }
  const lob = S.rooms.find(q => q.type === 'lobby'); S.lobby = lob;
  if (first) { const k = { room: lob, s: { side: 0, c0: 6, c1: 6, max: 0, min: 0, sill: 0 }, c: 6, dead: 0 }; const c = S.pocket('car', {}, k, { kind: 'door' }); if (!c) return null; c.isCar = true; S.car = c; } else S.car = start;

  // ---- loops: wherever two rooms happen to stand back to back
  const real = S.rooms.filter(q => !q.pocket), tree = (A, B) => A.ports.some(p => p.link?.room === B); let loops = 0;
  const pairs = []; for (let i = 0; i < real.length; i++) for (let j = i + 1; j < real.length; j++) { const A = real[i], B = real[j]; if (A.x + A.W === B.x || B.x + B.W === A.x || A.z + A.D === B.z || B.z + B.D === A.z) pairs.push([A, B]); }
  for (const [A, B] of r.shuffle(pairs)) {
    if (tree(A, B) || loops > 16) continue;
    const bs = S.wslots(B);
    search: for (const a of S.wslots(A)) for (const b of bs) {
      if (b.side !== opp(a.side) || A.y + a.sill !== B.y + b.sill) continue; const hi = Math.min(a.max, b.max), lo = Math.max(a.min, b.min); if (hi < lo) continue;
      const ax = a.side & 1, pa = S.wpos(A, a.side, 0), pb = S.wpos(B, b.side, 0); if ((ax ? pa[0] : pa[1]) !== (ax ? pb[0] : pb[1])) continue;
      const o = ax ? [A.z, B.z] : [A.x, B.x], m0 = Math.max(a.c0 + o[0], b.c0 + o[1]), m1 = Math.min(a.c1 + o[0], b.c1 + o[1]); if (m1 < m0) continue;
      const c = r.i(m0, m1), cls = Math.max(lo, hi - (r.chance(.5) ? 1 : 0)), la = unturn(a.side, c - o[0], A.w, A.d, A.r), lb = unturn(b.side, c - o[1], B.w, B.d, B.r), ww = CLS[cls][0] / U;
      if (!S.vacant(A, la.side, la.c, ww, a.sill) || !S.vacant(B, lb.side, lb.c, ww, b.sill)) continue;
      const k = r.chance(.16) ? 'bars' : S.kind(A, B, cls); S.join(A, S.port(A, la.side, la.c, cls, k, a.sill), B, S.port(B, lb.side, lb.c, cls, k, b.sill)); loops++; break search;
    }
  }
  S.loops = loops;

  // ---- windows onto the large volumes
  const big = ['atrium', 'shaft', 'hypostyle', 'court', 'cistern', 'chamber', 'plant'];
  for (const [A0, B0] of pairs) for (const [A, B] of [[A0, B0], [B0, A0]]) {
    if (!ARCH[A.type].win || !big.includes(B.type) || r.chance(.25)) continue;
    for (let s = 0; s < 4; s++) {
      const ax = s & 1, pa = S.wpos(A, s, 0), pb = S.wpos(B, opp(s), 0); if ((ax ? pa[0] : pa[1]) !== (ax ? pb[0] : pb[1])) continue;
      const o = ax ? [A.z, B.z] : [A.x, B.x], L = ax ? [A.D, B.D] : [A.W, B.W], m0 = Math.max(o[0], o[1]) + 2, m1 = Math.min(o[0] + L[0], o[1] + L[1]) - 2, y = A.y + 1.5, dy = y - B.y; if (m1 - m0 < 4 || dy < .5 || dy + 3 > B.h - 2) continue;
      const w = Math.min(m1 - m0, r.pick([4, 6, 8])), c = (m0 + m1) / 2, la = unturn(s, c - o[0], A.w, A.d, A.r), lb = unturn(opp(s), c - o[1], B.w, B.d, B.r);
      if (!S.vacant(A, la.side, la.c, w, 1.5, 3) || !S.vacant(B, lb.side, lb.c, w, dy, 3)) continue;
      const mk = (R, l, sill) => { const p = { i: R.ports.length, side: l.side, c: l.c * U, w: w * U, h: 1.2, sill: sill * U, kind: 'window', cls: -1, link: null }; R.ports.push(p); return p; };
      S.join(A, mk(A, la, 1.5), B, mk(B, lb, dy)); S.windows = (S.windows || 0) + 1; break;
    }
  }

  folds(S, live);

  // ---- what remains is sealed. The signs beside sealed openings still describe something.
  for (const k of live()) {
    if (!r.chance(.34) || ['car', 'observation', 'silo'].includes(k.room.type) || k.room === start) continue; const cls = Math.max(k.s.min, Math.min(k.s.max, r.i(1, 2)));
    if (!S.vacant(k.room, k.s.side, k.c, CLS[cls][0] / U, k.s.sill)) continue; const p = S.port(k.room, k.s.side, k.c, cls, 'sealed', k.s.sill); p.style = r.w({ 0: 3, 1: 3, 2: 1.5 }) * 1; p.sign = { w: r.i(6, 40), d: r.i(6, 40), h: r.i(6, 30), ports: [] }; k.dead = 1;
  }
  S.spare = live().filter(k => k.room.tag !== 'major').slice(0, 24).map(k => ({ room: k.room, s: k.s, c: k.c }));

  // ---- power: a wing and the lift wait on the switchroom
  const sub = new Map(), kids = new Map(); for (const q of S.rooms) if (q.parent) (kids.get(q.parent) || kids.set(q.parent, []).get(q.parent)).push(q);
  const size = q => { let n = 1, bad = q === sw || q === lob || q === start || q === md; for (const c of kids.get(q) || []) { const t = size(c); n += t[0]; bad ||= t[1]; } sub.set(q, [n, bad]); return [n, bad]; }; size(start);
  const wings = S.rooms.filter(q => q.parent && !q.pocket && !sub.get(q)[1] && sub.get(q)[0] >= 4 && sub.get(q)[0] <= 14 && q.ports.some(p => p.link?.room === q.parent && p.kind === 'door')); r.shuffle(wings);
  for (const q of wings.slice(0, 2)) q.ports.find(p => p.link?.room === q.parent).door.lock = 'power';
  if (S.car) S.car.ports[0].door.lock = 'power'; if (!first) S.car.ports[0].door.lock = null;
  // some rooms are simply dark until then
  for (const q of r.shuffle(S.rooms.filter(q => ['plant', 'hall', 'tunnel', 'cell'].includes(q.type) && q !== start && q.depth > 4)).slice(0, 3)) q.on = 'power';
  // bare the model room's table
  md.planRooms = S.rooms.filter(q => !q.pocket).map(q => ({ x: q.x, y: q.y - q.below, z: q.z, w: q.W, d: q.D, h: q.h + q.below, me: q === md })); const e = md.planRooms, mx = Math.max(...e.map(p => p.x + p.w)), q0 = r.pick(e); e.push({ x: mx + 6, y: q0.y, z: q0.z, w: 16, d: 16, h: 16 }); // one that is on no other drawing
  for (const q of S.rooms) q.age = Math.min(1, .28 + index * .06 + r.f() * .25);
  // rooms without a working interior connection never happen: prove it
  const seen = reach(S, false); for (const q of S.rooms) if (!seen.has(q) && !q.oneway) return null; if (!reach(S, true).has(sw) || (first && !reach(S, true).has(lob))) return null;
  return S;
}

export function reach(S, locked, from = S.start) {
  const seen = new Set([from]), st = [from];
  while (st.length) { const q = st.pop(); for (const p of q.ports) { if (!p.link || p.kind === 'window' || p.kind === 'bars' || (locked && p.door?.lock)) continue; if (!seen.has(p.link.room)) { seen.add(p.link.room); st.push(p.link.room); } } } return seen;
}

// Connections that could not exist. Each is exact: nothing flickers, nothing is announced.
function folds(S, live) {
  const r = S.rng, notes = S.folds = [], sock = (pred = () => true, cls = 1) => live().find(k => !k.room.pocket && k.s.max >= cls && k.s.min <= cls && !['car', 'silo', 'switchroom', 'threshold'].includes(k.room.type) && k.room !== S.start && (k.room.depth || 0) > 2 && pred(k));
  // 1. rooms far larger than the wall they are behind
  for (const t of r.shuffle(['cistern', 'hypostyle', 'silo', 'chamber', 'court']).slice(0, 2)) { const k = sock(k => ['room', 'circ'].includes(k.room.tag)); const b = k && S.pocket(t, {}, k); if (b) { notes.push(['larger', b.key]); S.open(b); } }
  // 2. rooms that watch the large volumes, reached from somewhere else entirely
  for (const M of r.shuffle(S.rooms.filter(q => ['atrium', 'shaft', 'chamber', 'court', 'cistern'].includes(q.type))).slice(0, 3)) {
    const k = sock(k => k.room !== M); const b = k && S.pocket('observation', {}, k); if (!b) continue; const s = (b.entry.side + 2) & 3, side = r.i(0, 3), L = side & 1 ? M.d : M.w, hs = Math.min(M.h - 7, r.i(9, 15)), c = Math.round(L * r.r(.35, .65)); if (hs < 6 || !S.vacant(M, side, c, 5, hs, 3)) continue;
    const mk = (R, sd, c, sill) => { const p = { i: R.ports.length, side: sd, c: c * U, w: 2.4, h: 1.2, sill: sill * U, kind: 'window', cls: -1, link: null }; R.ports.push(p); return p; };
    S.join(b, mk(b, s, (s & 1 ? b.d : b.w) / 2, 1.5), M, mk(M, side, c, hs)); notes.push(['watch', b.key, M.key]);
  }
  // 3. a stair that arrives where it began
  { const k = sock(k => k.room.tag !== 'major'); if (k) { const sp = S.spec('stair'); Object.assign(sp, { w: 4, d: 24, h: 15, q: { R: 8, mid: 0, lid: true, light: 'steps' } }); sp.slots = ARCH.stair.slots(sp); const b = S.pocket('stair', { clone: sp }, k, { slot: 1 }); if (b) { const top = b.entry, kd = top.kind; top.kind = kd; const c = top.cls, p = S.port(b, 0, 2, c, 'open', 0); p.link = { room: b, port: top }; b.loop = { port: p, n: 0 }; notes.push(['stair', b.key]); } } }
  // 4. a corridor with two lengths, depending on who is asking
  const cs = S.rooms.filter(q => q.type === 'corridor' && !q.pocket && q.ports.filter(p => p.link && p.kind === 'open' && !(p.side & 1)).length === 2 && q.depth > 2); r.shuffle(cs);
  for (const C of cs.slice(0, 2)) {
    const p0 = C.ports.find(p => p.side === 0), p1 = C.ports.find(p => p.side === 2), A = p0.link, B = p1.link;
    const E = S.make({ type: 'corridor', w: C.w, d: Math.max(20, Math.round(C.d * (r.chance(.5) ? .55 : 1.7))), h: C.h, up: C.up, q: C.q, slots: [] }, { th: C.th, seed: C.seed, pocket: 1, parent: C, depth: C.depth, no: C.w * C.d * C.h, x: 0, y: 0, z: 0 }); E.seed = C.seed;
    for (const p of [p0, p1]) { const q = S.port(E, p.side, p.c / U, p.cls, 'open', 0); q.link = { room: p.link.room, port: p.link.port }; }
    B.port.link = { room: E, port: E.ports[1] }; notes.push(['length', C.key, E.key]); // back the way you came is a different distance
  }
  // 5. the room you have just left, again
  { const src = r.shuffle(S.rooms.filter(q => ['cell', 'hall'].includes(q.type) && !q.pocket && q.depth > 2 && q.ports.length >= 1)).find(q => live().some(k => k.room.parent === q || q.parent === k.room || q.ports.some(p => p.link?.room === k.room))); const k = src && sock(k => q2(src, k.room)); if (k) {
    const e = src.ports.find(p => p.link && p.sill === 0 && p.cls <= 1 && p.kind !== 'window'); if (e) { const E = S.make({ type: src.type, w: src.w, d: src.d, h: src.h, up: src.up, below: src.below, q: src.q, slots: [] }, { th: src.th, pocket: 1, parent: k.room, depth: src.depth + 1, no: src.w * src.d * src.h, mut: { missing: 3, bare: 1 }, x: 0, y: 0, z: 0 }); E.seed = src.seed; const cls = Math.max(e.cls, k.s.min); if (S.vacant(k.room, k.s.side, k.c, 2, k.s.sill)) { const a = S.port(k.room, k.s.side, k.c, cls, 'open', k.s.sill), b = S.port(E, e.side, e.c / U, cls, 'open', 0); S.join(k.room, a, E, b); k.dead = 1; notes.push(['twin', src.key, E.key]); } else S.rooms.pop(); } } }
  // 6. the null room, behind an ordinary door
  { const k = sock(k => k.room.depth > 5); const b = k && S.pocket('nullroom', {}, k, { kind: 'door' }); if (b) { S.nullroom = b; notes.push(['null', b.key]); } }
  // 7. a run of turns that should have brought you back
  { const a = sock(k => k.room.tag !== 'major'); let cur = a; for (let i = 0; cur && i < 5; i++) { const t = i % 2 ? 'node' : 'corridor'; const b = S.pocket(t, { mono: false }, cur, { kind: 'open' }); if (!b) break; if (!i) notes.push(['turns', b.key]); if (t === 'corridor') { b.d = 24; const e = b.entry; if (e.side & 1) { e.side = 0; e.c = b.w / 2 * U; } const cls = Math.min(1, b.slots[0].max); cur = { room: b, s: { side: (e.side + 2) & 3, c0: 0, c1: 0, max: cls, min: 0, sill: 0 }, c: b.w / 2, dead: 0 }; } else { const s = (b.entry.side + 1) & 3; cur = { room: b, s: { side: s, c0: 0, c1: 0, max: 1, min: 0, sill: 0 }, c: b.w / 2, dead: 0 }; } }
    if (cur && cur !== a) { const z = sock(k => k.room !== a.room && Math.abs(k.room.depth - a.room.depth) > 3) || sock(k => k.room !== a.room); if (z && S.vacant(z.room, z.s.side, z.c, 2, z.s.sill)) { const p = S.port(cur.room, cur.s.side, cur.c, 1, 'open', 0), q = S.port(z.room, z.s.side, z.c, 1, 'open', z.s.sill); S.join(cur.room, p, z.room, q); z.dead = 1; } } }
}
const q2 = (src, room) => room === src.parent || src.ports.some(p => p.link?.room === room) || room.parent === src;

export function generate(seed, index) {
  for (let a = 0; a < 200; a++) { const S = attempt(hash(seed, index, a, 'sector'), index); if (S) { S.attempts = a + 1; S.worldSeed = seed; return S; } }
  throw new Error(`sector ${index} failed for seed ${seed}`);
}
