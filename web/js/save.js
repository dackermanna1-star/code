// The state of the wrecked city, kept in the browser. Only what differs from the survey is stored: the changed cells of each building
// touched, ground scars, holes in decks, wrecks and rubble, missing street furniture, cut track, blocked streets, fires and big events.
// Buildings are written one by one as they change, and a save lands in one transaction, so an interrupted one leaves the last good copy.
import { Struct, HARD } from './wreck.js';
import { Piece } from './piece.js';
const hyp = Math.hypot, r3 = v => Math.round(v * 1000) / 1000, VER = 2;
// key → value in IndexedDB, or in memory where the browser will not allow that
class Box {
  constructor(name) { this.mem = null; this.name = name; }
  open() { return this.o ||= new Promise(ok => { const no = () => { this.mem = new Map(); ok(null); }; try { const q = indexedDB.open(this.name, 1); q.onupgradeneeded = () => q.result.createObjectStore('c'); q.onsuccess = () => { this.db = q.result; this.db.onversionchange = () => this.db.close(); ok(this.db); }; q.onerror = no; q.onblocked = no; } catch { no(); } }); }
  tx(mode, f) { return this.open().then(() => new Promise((ok, no) => { const t = this.db.transaction('c', mode); let out; t.oncomplete = () => ok(out && 'result' in out ? out.result : out); t.onabort = t.onerror = () => no(t.error || Error('The browser refused to store this')); out = f(t.objectStore('c')); })); }
  range(p) { return IDBKeyRange.bound(p, p + '\uffff'); }
  async all(p) { await this.open(); if (this.mem) return [...this.mem].filter(e => e[0].startsWith(p)); const [k, v] = await Promise.all([this.tx('readonly', s => s.getAllKeys(this.range(p))), this.tx('readonly', s => s.getAll(this.range(p)))]); return k.map((q, i) => [q, v[i]]); }
  async get(k) { await this.open(); return this.mem ? this.mem.get(k) : this.tx('readonly', s => s.get(k)); }
  // drop: prefixes to clear first; put: [key, value]; cut: single keys
  async write(put, cut = [], drop = []) { await this.open(); if (this.mem) { for (const p of drop) for (const k of [...this.mem.keys()]) if (k.startsWith(p)) this.mem.delete(k); cut.forEach(k => this.mem.delete(k)); put.forEach(([k, v]) => this.mem.set(k, v)); return; } await this.tx('readwrite', s => { for (const p of drop) s.delete(this.range(p)); for (const k of cut) s.delete(k); for (const [k, v] of put) s.put(v, k); }); }
}
export class Save {
  constructor(D, S) { this.D = D; this.S = S; this.box = new Box('brooklyn'); this.wait = 6; this.done = new Map(); this.q = []; this.busy = false; this.err = null; D.save = this; D.revive = (t, r) => this.q.push([t.k, r]); }
  // ---------------------------------------------------------------- writing
  zip(b, back) { return this.D.W.job('zip', { b, back }); }
  sig(s) { return s instanceof Struct ? `${s.vr | 0}/${s.kind}/${s.glass[3]}/${s.pieces.reduce((a, p) => a + p.p[0] + p.p[1] + p.p[2] * 3, s.pieces.length).toFixed(1)}/${s.zn | 0}` : `p${s.glass ? s.glass[3] : 0}`; }
  async rec(s) {
    const r = { b: s.b, t: s.t.k, g: [...s.glass], zn: s.zn | 0, pre: s.pre | 0 }; if (!s.solid) { r.cut = s.cutH; return r; } const N = s.N, a = new Uint8Array(N * 5); for (let i = 0; i < N; i++) { a[i] = s.m[i] ^ s.m0[i]; a[N + i] = s.dm[i]; a[2 * N + i] = s.so[i]; a[3 * N + i] = s.gl[i]; a[4 * N + i] = s.pid[i]; } r.N = N; r.p = s.pieces.filter(p => !p.dead).map(p => ({ id: p.id, p: p.p.map(r3), q: [...p.q], n: p.n0, s: p.asleep ? 1 : 0 })); r.z = await this.zip(a.buffer); return r;
  }
  meta() {
    const D = this.D, n = D.nuke, body = b => { const o = { k: b.k, x: r3(b.x), y: r3(b.y), z: r3(b.z), hx: b.hx, hy: b.hy, hz: b.hz, m: b.m, q: b.q.map(r3), c: b.c.map(v => v | 0) }; for (const k of ['off', 'sc', 'sz', 'e', 'car', 'keep', 'a', 'snd', 'cd', 'bk']) if (b[k] !== undefined) o[k] = b[k]; return o; }, W = new Set(D.wrecks), sets = m => [...m].map(([k, s]) => [k, Uint16Array.from(s)]);
    return { v: VER, at: Date.now(), hid: sets(D.hid), hidT: sets(D.hidT), zones: D.zones.map(z => ({ ...z, f: 1e5 })), voids: D.voids.map(v => [v.x, v.y, v.z0, v.z1, v.a, v.hx, v.hy]), blk: D.blocks2.map(b => [...b]), wrecks: D.wrecks.filter(b => !b.dead).map(body), bits: D.phys.rest.filter(b => !W.has(b) && !b.dead && b.k !== 'doll').map(body), cut: D.L.tr.map(T => T.cut ? [...T.cut] : 0), heaps: [...D.hq.values()].map(h => [r3(h.x), r3(h.y), r3(h.v)]), fires: D.fires.L.filter(f => !f.s && !f.b).slice(0, 160).map(f => [r3(f.x), r3(f.y), r3(f.z), f.r, r3(Math.max(4, f.life - f.t)), r3(f.h)]), burn: D.fires.L.filter(f => f.s).slice(0, 380).map(f => [f.s.t.k, f.s.b, f.i, r3(f.h)]), out: n.out ? 1 : 0, ev: n.E.filter(e => !e.off).map(e => ({ x: e.x, y: e.y, kt: e.kt, air: e.h > 0, rock: e.rock, t: r3(e.t), seed: e.seed, fires: e.fires.map(f => ({ x: f.x, y: f.y, z: f.z, s: f.s, t0: f.t0, life: f.life, n: 0 })) })), panes: this.panes(), dressed: this.dressed() };
  }
  panes() { const o = []; for (const s of this.D.map.values()) if (s && !s.bad && !(s instanceof Struct)) o.push([s.t.k, s.b, ...s.glass.map(r3)]); if (this.pn) for (const l of this.pn.values()) o.push(...l); return o; }
  dressed() { const o = []; if (this.D.zones.length) for (const t of this.D.W.mid.values()) if (t.bl) for (const q of t.bl) if (q.dr) o.push([t.k, q.b, q.dr]); for (const e of this.dr || []) if (!this.D.W.mid.has(e[0])) o.push(e); return this.dr = o; }
  get size() { return this.D.big.length; }
  // write whatever has changed since the last time
  async flush() {
    if (this.busy || this.loading || !this.D.on) return false; this.busy = true; const D = this.D, gen = this.gen, put = [], cut = [], next = new Map(), have = new Set(); try {
      for (const [k, s] of D.map) if (s instanceof Struct) { have.add(k); const g = this.sig(s); if (this.done.get(k) === g) continue; next.set(k, g); put.push(['auto/s/' + k, await this.rec(s)]); if (put.length % 6 === 0) await new Promise(r => setTimeout(r, 0)); }
      for (const T of D.tiles.values()) if (T.vr && this.done.get('c' + T.k) !== T.vr) { const v = T.vr, a = new Uint8Array(65536 * 8); a.set(T.sc); a.set(new Uint8Array(T.off.buffer), 65536 * 4); next.set('c' + T.k, v); put.push(['auto/c/' + T.k, { x: T.x, y: T.y, any: T.any | 0, z: await this.zip(a.buffer) }]); }
      for (const l of [...D.pend.values()]) for (const r of l) have.add(r.t + ':' + r.b); for (const [, r] of this.q) have.add(r.t + ':' + r.b); if (this.cur) have.add(this.cur); for (const k of this.done.keys()) if (k[0] !== 'c' && !have.has(k)) { cut.push('auto/s/' + k); this.done.delete(k); }
      if (gen !== this.gen) return false; put.push(['auto/m', this.meta()]); await this.box.write(put, cut); if (gen !== this.gen) return false; for (const [k, v] of next) this.done.set(k, v); this.err = null; this.last = Date.now(); return true;
    } catch (e) { this.err = String(e && e.message || e); return false; } finally { this.busy = false; }
  }
  quiet() { const D = this.D; return !D.waves.length && !D.nuke.E.some(e => !e.done) && !D.pieces.some(p => !p.asleep); }
  update(dt) {
    const D = this.D; this.wait -= dt; if (D.on && this.S.keep !== false && this.wait < 0) { this.late = (this.late || 0) + 1; if (this.quiet() || this.late > 6) { this.wait = 12; this.late = 0; if (D.stir !== this.stir || D.sev !== this.sev0) { this.stir = D.stir; this.sev0 = D.sev; this.flush(); } } else this.wait = 3; }
    // put back the damage of streets that have just loaded, nearest first, a building or two a frame
    if (this.q.length && !this.job) { const c = D.W.cam; this.q.sort((a, b) => this.away(b, c) - this.away(a, c)); const [k, r] = this.q.pop(), t = D.W.mid.get(k); if (!t) { const l = D.pend.get(k); if (l) l.push(r); else D.pend.set(k, [r]); return; } this.cur = r.t + ':' + r.b; this.job = (r.z ? this.zip(r.z, true) : Promise.resolve(null)).then(b => { if (this.D.W.mid.get(k) === t) this.build(t, r, b && new Uint8Array(b)); else { const l = D.pend.get(k); if (l) l.push(r); else D.pend.set(k, [r]); } }).catch(e => { this.done.delete(r.t + ':' + r.b); console.warn('A saved building could not be read', e); }).finally(() => { this.job = null; this.cur = null; }); }
  }
  away([k], c) { const t = this.D.W.mid.get(k); return t ? hyp(t.x - c[0], t.y - c[1]) : 1e9; }
  // ---------------------------------------------------------------- reading
  build(t, r, a) {
    const D = this.D, k = t.k + ':' + r.b, was = D.map.get(k); if (was instanceof Struct) return; D.rf(t); const s = D.struct(t, r.b, true); if (!s) return; s.glass = r.g; s.zn = r.zn; s.pre = r.pre; if (r.cut !== undefined || r.N !== s.N) { if (r.cut !== undefined) { D.flatten(s); s.cutH = r.cut; D.row(s); this.done.set(k, this.sig(s)); } else this.done.delete(k); return; }
    const N = s.N, cells = new Map(); let g = 0; for (let i = 0; i < N; i++) { const x = a[i], v = s.m0[i] ^ x; s.m[i] = v; if (s.m0[i] & HARD && !(v & HARD)) g++; s.dm[i] = a[N + i]; s.so[i] = a[2 * N + i]; s.gl[i] = a[3 * N + i]; const id = a[4 * N + i]; if (id && v) { const l = cells.get(id); if (l) l.push(i); else cells.set(id, [i]); } if (x || id) s.touch(i); } s.gone = g; s.tz = [0, s.nz - 1]; s.texD = true;
    for (const p of r.p) { const l = cells.get(p.id); if (!l) continue; cells.delete(p.id); s.freeId = s.freeId.filter(q => q !== p.id); const q = new Piece(D, s, p.id, l, [0, 0, 0]); q.p = [...p.p]; q.q = [...p.q]; q.R = null; q.n0 = p.n; q.asleep = !!p.s; q.slept = D.stir; q.hit = 1; if (q.dead) continue; s.pieces.push(q); D.pieces.push(q); } for (const l of cells.values()) for (const i of l) s.m[i] = 0;
    s.solveAt = D.L.t + 1; s.dirty = false; D.row(s); D.stir++; D.shT = 0; this.stir = D.stir; const f = this.burn && this.burn.get(k); if (f) { this.burn.delete(k); for (const [i, h] of f) D.fires.ignite(s, i, h); } this.done.set(k, this.sig(s));
  }
  // a save from before the outlines were lined up again: some buildings sit in another slot of their tile, or in the next one
  async older(m, S, from) {
    const R = (await (await fetch(this.D.W.base + 'moved.json')).json()).tiles, to = (t, b) => { const l = R[t]; if (!l) return [t, b]; for (const [a, n, T, c] of l) if (b >= a && b < a + n) return [T || t, c + b - a]; return null; }, turn = l => l.map(e => { const n = to(e[0], e[1]); return n && [...n, ...e.slice(2)]; }).filter(Boolean);
    m.panes = turn(m.panes); m.burn = turn(m.burn); m.dressed = turn(m.dressed); m.v = VER; return S.map(([, r]) => { const n = to(r.t, r.b); if (!n) return null; [r.t, r.b] = n; return [from + '/s/' + r.t + ':' + r.b, r]; }).filter(Boolean);
  }
  async load(from = 'auto') {
    const D = this.D, W = D.W; this.gen = (this.gen || 0) + 1; this.loading = true; try {
      const m = await this.box.get(from + '/m'); if (!m || m.v > VER) return false; const old = m.v < VER; let S = await this.box.all(from + '/s/'), C = await this.box.all(from + '/c/'); if (old) S = await this.older(m, S, from); D.clear(); this.reset(); D.start(); if (from !== 'auto' || old) { await this.box.write([['auto/m', m], ...S.map(([k, v]) => ['auto' + k.slice(from.length), v]), ...C.map(([k, v]) => ['auto' + k.slice(from.length), v])], [], ['auto/']); }
      D.zones.push(...m.zones); for (const [f, t] of [[m.hid, D.hid], [m.hidT, D.hidT]]) for (const [k, s] of f) t.set(k, new Set(s)); for (const t of W.mid.values()) { t.hid = D.hid.get(t.k); t.hidT = D.hidT.get(t.k); t.so_ = null; if (t.bl) for (const q of t.bl) q.dr = 0; }
      for (const [, r] of C) { const T = D.tile(r.x, r.y); D.reach(T.x - 128, T.y - 128, T.x + 127, T.y + 127); const a = await this.zip(r.z, true); T.sc.set(new Uint8Array(a, 0, 65536 * 4)); T.off.set(new Float32Array(a, 65536 * 4)); T.any = r.any; T.scD = 1; T.vr = 1; this.done.set('c' + T.k, 1); if (T.any) for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { let on = 0; for (let v = 0; v < 17 && !on; v += 1) for (let u = 0; u < 17; u += 1) if (T.sc[(Math.min(255, j * 16 + v) * 256 + Math.min(255, i * 16 + u)) * 4 + 2] > 90) { on = 1; break; } if (on) D.patchQ.add(T.k + '|' + i + '|' + j); } }
      for (const v of m.voids) D.hole(...v); for (const b of m.blk) D.block(...b); const lay = (b, w) => { const o = { ...b, vx: 0, vy: 0, vz: 0, w: [0, 0, 0], t: 1, s: 1, asleep: 1, n: 0, c: [...b.c], q: [...b.q] }; D.phys.model(b.k); D.phys.rest.push(o); if (w) D.wrecks.push(o); }; D.phys.init(); m.wrecks.forEach(b => lay(b, 1)); m.bits.forEach(b => lay(b)); D.phys.gen++; m.cut.forEach((c, i) => { if (c && D.L.tr[i]) D.L.tr[i].cut = [...c]; }); for (const [x, y, v] of m.heaps) D.heapAdd(x, y, v); for (const [x, y, z, r, l, h] of m.fires) { const f = D.fires.pool(x, y, z, r, l); if (f) { f.h = h; f.life = l; } } this.burn = new Map(); for (const [t, b, i, h] of m.burn) { const k = t + ':' + b, l = this.burn.get(k); if (l) l.push([i, h]); else this.burn.set(k, [[i, h]]); }
      const by = new Map(), at = (k, r) => { const l = by.get(k); if (l) l.push(r); else by.set(k, [r]); }; for (const [, r] of S) at(r.t, r); this.pn = new Map(); for (const p of m.panes) { const l = this.pn.get(p[0]); if (l) l.push(p); else this.pn.set(p[0], [p]); } this.dr = m.dressed; this.dm = new Map(); for (const [k, b, n] of m.dressed) { const l = this.dm.get(k); if (l) l.push([b, n]); else this.dm.set(k, [[b, n]]); } for (const [k, l] of by) { const t = W.mid.get(k); if (t) l.forEach(r => this.q.push([k, r])); else D.pend.set(k, l); for (const r of l) this.done.set(r.t + ':' + r.b, 'saved'); } for (const t of W.mid.values()) this.tile(t);
      D.nuke.out = m.out | 0; if (m.ev.length) { D.nuke.resume(m.ev); } D.nuke.settled++; D.stir++; this.stir = D.stir; this.sev0 = D.sev; W.dirty = true; W.fadeUp(); return true;
    } catch (e) { this.err = String(e && e.message || e); console.warn('The saved city could not be read', e); return false; } finally { this.loading = false; }
  }
  // windows broken and rubble already laid in a tile that has just come in
  tile(t) { const D = this.D, p = this.pn && this.pn.get(t.k), d = this.dm && this.dm.get(t.k); if (p) { this.pn.delete(t.k); const m = new Map(D.blds(t).map(q => [q.b, q])); for (const [, b, ...g] of p) if (m.has(b)) D.glass(t, m.get(b), g); } if (d) { const m = new Map(D.blds(t).map(q => [q.b, q])); for (const [b, n] of d) if (m.has(b)) m.get(b).dr = n; } }
  reset() { this.done.clear(); this.q = []; this.pn = this.dm = this.burn = null; this.dr = []; }
  async wipe() { this.gen = (this.gen || 0) + 1; this.reset(); await this.box.write([], [], ['auto/']).catch(() => { }); }
  // ---------------------------------------------------------------- named copies
  async list() { const m = await this.box.get('names').catch(() => null); return m || []; }
  async keep(name, pos) { while (this.busy) await new Promise(r => setTimeout(r, 40)); if (this.D.on) await this.flush(); if (this.err) throw Error(this.err); const id = 'n' + Date.now(), A = await this.box.all('auto/'), L = await this.list(); if (!A.length) A.push(['auto/m', { ...this.meta() }]); L.unshift({ id, name, at: Date.now(), pos, n: A.filter(e => e[0].startsWith('auto/s/')).length }); await this.box.write([...A.map(([k, v]) => [id + k.slice(4), v]), ['names', L]]); return L; }
  async drop(id) { const L = (await this.list()).filter(e => e.id !== id); await this.box.write([['names', L]], [], [id + '/']); return L; }
}
