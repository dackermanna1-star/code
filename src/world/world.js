// Streams sectors around the player: generation workers, GPU resources, lamps, visibility, relighting, persistence.
import * as THREE from '../../vendor/three.module.js';
import { sectorAt, sectorRect, sectorKey, setSeed, T } from '../gen/layout.js';
import { handle } from '../gen/api.js';
import { STRIDE } from '../gen/mesh.js';
import { lampColor } from '../gen/bake.js';
import { surfaceMaterials } from '../render/surface.js';
import { vnoise, hash, clamp } from '../core/rng.js';

const VC = 1.2, VN = 128; // visibility grid
export class World {
  constructor(g, seed) {
    this.g = g; this.seed = seed; this.sec = new Map(); this.want = new Map(); this.saved = new Map(); this.stamped = new Set(); this.visits = new Map(); this.revs = new Map(); this.matPool = []; this.vis = new Uint32Array(VN * VN); this.stamp = 1; this.lightVer = 0; this.ghosts = []; this.rebake = new Map(); this.carves = []; this.lightState = []; this.loadR = g.q.loadR; setSeed(seed);
    this.workers = []; this.ready = this.startWorkers();
  }
  async startWorkers() {
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)); const mk = () => new Promise(res => { let w; const fail = () => res(null); try { w = new Worker(new URL('../gen/worker.js', import.meta.url), { type: 'module' }); } catch { return fail(); } const to = setTimeout(() => { w.terminate(); fail(); }, 9000); w.onerror = e => { clearTimeout(to); fail(); }; w.onmessage = e => { if (e.data.type === 'ready') { clearTimeout(to); w.busy = 0; w.onmessage = ev => this.receive(w, ev.data); w.onerror = ev => console.error('worker', ev.message); w.postMessage({ type: 'seed', seed: this.seed }); res(w); } }; });
    const first = await mk(); if (first) { this.workers.push(first); for (const w of await Promise.all(Array.from({ length: n - 1 }, mk))) if (w) this.workers.push(w); } else { handle({ type: 'seed', seed: this.seed }); this.local = true; }
  }
  cast(m) { if (this.local) handle(m); else for (const w of this.workers) w.postMessage(m); }
  send(m) { if (this.local) { if (this.localBusy) return false; this.localBusy = true; setTimeout(() => { const r = handle(m); this.localBusy = false; this.receive(null, r); }, 0); return true; } let b = null; for (const w of this.workers) if (w.busy < 1 && (!b || w.busy < b.busy)) b = w; if (!b) return false; b.busy++; m.ver = this.lightVer; b.req = m; b.postMessage(m); return true; }
  receive(w, r) { if (w) { w.busy--; if (r && w.req) r.ver = w.req.ver; } if (!r) return; if (r.type === 'error') { console.error(r.msg); this.want.delete(r.req.i + ',' + r.req.k); return; } (this.inbox ||= []).push(r); }

  sectorOf(x, z) { const [i, k] = sectorAt(Math.floor(x / T), Math.floor(z / T)); return this.sec.get(i + ',' + k); }
  areaOf(x, z) { const s = this.sectorOf(x, z); if (!s) return null; const a = x / T, b = z / T; return s.layout.areas.find(q => a >= q.x0 && a < q.x1 && b >= q.z0 && b < q.z1); }
  rectDist(i, k, x, z) { const r = sectorRect(i, k), dx = Math.max(r.x0 * T - x, 0, x - r.x1 * T), dz = Math.max(r.z0 * T - z, 0, z - r.z1 * T); return Math.hypot(dx, dz); }

  // ------------------------------------------------------------ streaming
  update(px, pz, dt, t) {
    const [ci, ck] = sectorAt(Math.floor(px / T), Math.floor(pz / T)), need = []; for (let k = ck - 3; k <= ck + 3; k++) for (let i = ci - 4; i <= ci + 4; i++) { const d = this.rectDist(i, k, px, pz); if (d < this.loadR) need.push([d, i, k]); } need.sort((a, b) => a[0] - b[0]); this.need = need;
    for (const [, i, k] of need) { const key = i + ',' + k; if (this.sec.has(key) || this.want.has(key)) continue; const [rev, mut] = this.mutation(i, k, key); if (this.send({ type: 'gen', i, k, rev, mut })) this.want.set(key, { rev, mut }); else break; }
    if (this.inbox?.length) { const r = this.inbox.shift(); if (r.type === 'gen') this.integrate(r); else this.applyBake(r); }
    for (const [key, s] of this.sec) if (this.rectDist(s.i, s.k, px, pz) > this.loadR + 22) this.unload(key, s);
    const here = this.sec.get(ci + ',' + ck); if (here && here !== this.here) { this.here = here; this.visits.set(here.key, (this.visits.get(here.key) || 0) + 1); } if (this.here?.gone) this.here = here;
    // relighting
    if (this.rebake.size && !(this.inbox?.length > 3)) for (const [key, at] of [...this.rebake].sort((a, b) => this.dist2(a[0], px, pz) - this.dist2(b[0], px, pz))) { const s = this.sec.get(key); if (!s) { this.rebake.delete(key); continue; } if (at > t || s.baking) continue; if (!this.send({ type: 'bake', i: s.i, k: s.k, rev: s.rev, mut: s.mut })) break; s.baking = true; this.rebake.delete(key); }
    // failing tubes
    for (const s of this.sec.values()) { if (!s.hasFlick) continue; const q = t * 1000 + s.seed * 977, a = vnoise(q / 90, s.seed * 13.7, 3), b = vnoise(q / 1900, s.seed * 5.1, 4), c = vnoise(q / 33, 7.7, 5); let v = b > 0.62 ? 1 : a > 0.45 ? 0.75 + 0.25 * c : a > 0.3 ? 0.12 + c * 0.5 : 0.03; if (b < 0.22) v *= 0.1; s.buzz = Math.abs(v - s.fl); s.fl += (v - s.fl) * Math.min(1, dt * 45); s.per.uFlick.value.set(s.fl, 0); const e = Math.round(s.fl * 255); for (const l of s.lights) if (l.st === 2 && l.o && !l.o.dead) { l.o.glow = s.fl * l.g0; for (const q of l.o.inst) this.g.batch.data(q.i, 3, l.o.glow); if (Math.abs((l.e ?? -99) - e) > 24) { l.e = e; this.tileGlow(l, e); } } }
    if (this.here) this.g.shared.uFlick.value.set(this.here.fl, 0);
    for (const s of this.sec.values()) { if (s.ceilDirty && t > (s.ceilT || 0)) { s.ceilT = t + 0.1; this.g.phys.addCeiling(s); } if (s.fresh > 0) s.fresh -= dt; }
  }
  dist2(key, x, z) { const [i, k] = key.split(',').map(Number); return this.rectDist(i, k, x, z); }
  mutation(i, k, key) { const v = this.visits.get(key) || 0; if (!v || this.saved.has(key)) return [this.revs.get(key) || 0, this.muts?.get(key) || 0]; return this.g.anom ? this.g.anom.mutate(i, k, key) : [0, 0]; }

  integrate(r) {
    const key = r.i + ',' + r.k, w = this.want.get(key); this.want.delete(key); if (this.sec.has(key)) return; const g = this.g, L = r.layout, s = { i: r.i, k: r.k, key, rev: r.rev, mut: w?.mut || 0, layout: L, objs: new Set(), seed: hash(r.i, r.k, this.seed) % 1000, fl: 1, lights: L.lights, ver: r.ver, fresh: 2, x0: L.x0 * T, z0: L.z0 * T, x1: L.x1 * T, z1: L.z1 * T }; this.sec.set(key, s);
    const old = this.saved.get(key); if (old) { L.tiles.set(old.tiles); old.lights.forEach((v, n) => { if (L.lights[n]) Object.assign(L.lights[n], v); }); s.touched = true; }
    // materials (pooled so programs and uniforms are only built once)
    let m = this.matPool.pop(); if (!m) { const per = { uOrg: { value: new THREE.Vector3() }, uLm: { value: null }, uLd: { value: null }, uFlick: { value: new THREE.Vector2(1, 0) } }; m = { per, mats: surfaceMaterials(g.shared, per) }; } s.m = m; s.per = m.per; s.per.uOrg.value.set(s.x0, 0, s.z0); s.per.uFlick.value.set(1, 0);
    const mk = (d, type) => { const t = new THREE.DataTexture(d, r.bake.lmW, r.bake.lmH, THREE.RGBAFormat, type); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }; s.lm = mk(r.bake.lm, THREE.HalfFloatType); s.ld = mk(r.bake.dir, THREE.UnsignedByteType); s.per.uLm.value = s.lm; s.per.uLd.value = s.ld;
    const ib = s.ib = new THREE.InterleavedBuffer(r.mesh.verts, STRIDE), geo = idx => { const q = new THREE.BufferGeometry(); for (const [n, c, o] of [['position', 3, 0], ['normal', 3, 3], ['aUv', 2, 6], ['aLm', 2, 8], ['aMat', 4, 10], ['aWall', 4, 14]]) q.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, c, o)); q.setIndex(new THREE.BufferAttribute(idx, 1)); return q; };
    const mesh = (q, mat) => { const o = new THREE.Mesh(q, mat.main); o.userData.m = mat; o.frustumCulled = false; o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; o.matrixWorld.makeTranslation(s.x0, 0, s.z0); g.pipe.opaque.add(o); return o; };
    s.groups = r.mesh.groups.map(G => { const o = mesh(geo(G.idx), G.ceil ? m.mats.ceil : m.mats.solid); o.box = [G.box[0] + s.x0, G.box[1], G.box[2] + s.z0, G.box[3] + s.x0, G.box[4], G.box[5] + s.z0]; return o; }); s.ranges = r.mesh.ranges; s.geo = geo;
    this.mapTiles(s); g.fields.setSdf(L, r.bake.sdf); g.fields.setProbes(r.bake.probes); g.renderer.resetState();
    g.phys.addSector(s);
    if (!this.stamped.has(key)) { this.stamped.add(key); for (const [x, z, R] of L.puddles) g.fields.stamp(x, 0.05, z, R + 0.3, (d, X, Y, Z, a, o) => { if (Y < 0.35) a[o + 2] = Math.max(a[o + 2], 255 * clamp((R - Math.hypot(X - x, Z - z)) * 1.6 + 0.2)); }); }
    if (old) { for (const q of old.objs) { const o = g.objs.restore(q, s); if (q.lampI !== undefined) { const l = L.lights[q.lampI]; l.o = o; o.lamp = l; } } for (const id of old.walls) g.destroy.refreshWall(s, L.walls[id], true); this.saved.delete(key); }
    else { for (const p of L.props) { if (p.x < s.x0 - 1 || p.z < s.z0 - 1) continue; if (p.t === 'ceilpanel' && p.frag) { const o = g.objs.spawn(p, s); g.objs.shatterStill(o); continue; } g.objs.spawn(p, s); }
      L.lights.forEach((l, n) => { l.g0 = clamp(l.p, 0.75, 1.1); const o = g.objs.spawn({ t: 'lamp' + l.kind, x: l.x, y: l.y, z: l.z, r: l.rot ? Math.PI / 2 : 0, s: hash(n, s.seed), m: 1, glow: l.st === 1 ? l.g0 : 0, aux: l.tint, dust: 0 }, s); o.lampI = n; o.lamp = l; l.o = o; l.sec = s; if (l.gone) { o.att &= ~(o.e.pieces.reduce((a, p, i) => p.cls === 'lens' || (p.cls === 'bulb' && (n & 1)) ? a | 1 << i : a, 0)); g.objs.build(o); } }); }
    for (const l of L.lights) { l.sec = s; l.g0 ??= clamp(l.p, 0.75, 1.1); } s.hasFlick = L.lights.some(l => l.st === 2); g.onSector?.(s);
  }
  mapTiles(s) { const L = s.layout, W = L.W, D = L.D, d = new Uint8Array(W * D * 4); for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const o = z * W + x; d[o * 4] = L.tiles[o]; d[o * 4 + 2] = Math.round(L.H[(z + 1) * (W + 2) + x + 1] * 40); } for (const l of L.lights) for (const [x, z] of this.lampTiles(l)) { const o = ((z - L.z0) * W + x - L.x0) * 4; d[o + 1] = l.st ? 230 : 0; d[o + 3] = l.tint * 255; } this.g.fields.setTiles(L, d); }
  lampTiles(l) { const x = l.x / T, z = l.z / T; if (l.kind === 1) return [[Math.floor(x), Math.floor(z)]]; return l.rot ? [[Math.floor(x), Math.floor(z - 0.5)], [Math.floor(x), Math.floor(z + 0.5)]] : [[Math.floor(x - 0.5), Math.floor(z)], [Math.floor(x + 0.5), Math.floor(z)]]; }
  tileGlow(l, e) { for (const [x, z] of this.lampTiles(l)) this.g.fields.setTile(x, z, null, e, null); }
  applyBake(r) { const s = this.sec.get(r.i + ',' + r.k); if (!s) return; s.baking = false; if (r.rev !== s.rev) return; s.lm.image.data = r.bake.lm; s.ld.image.data = r.bake.dir; s.lm.needsUpdate = s.ld.needsUpdate = true; this.g.fields.setSdf(s.layout, r.bake.sdf); this.g.fields.setProbes(r.bake.probes); this.g.renderer.resetState(); s.ver = r.ver; this.ghosts = this.ghosts.filter(q => q.ver > r.ver || (q.sec !== s)); }
  unload(key, s) {
    const g = this.g; if (s.touched) this.saved.set(key, { tiles: s.layout.tiles.slice(), lights: s.lights.map(l => ({ st: l.st, gone: l.gone, broken: l.broken })), walls: s.layout.walls.filter(w => w.hurt).map(w => w.id), objs: [...s.objs].filter(o => !o.dead).map(o => g.objs.save(o)) });
    for (const o of [...s.objs]) g.objs.kill(o); g.phys.removeSector(s); for (const o of s.groups) { g.pipe.opaque.remove(o); o.geometry.dispose(); } if (s.holes) { g.pipe.opaque.remove(s.holes); s.holes.geometry.dispose(); } s.lm.dispose(); s.ld.dispose(); s.per.uLm.value = s.per.uLd.value = null; this.matPool.push(s.m); this.sec.delete(key); this.rebake.delete(key); s.gone = true;
  }
  // ------------------------------------------------------------ lamps
  /** st: 0 off, 1 on, 2 failing. The bake catches up within a second; until then a ghost light stands in */
  setLamp(l, st, quick) { if (l.st === st || (l.broken && st)) return; const was = l.st; l.st = st; const s = l.sec; s.touched = true; if (l.o && !l.o.dead) { l.o.glow = st ? l.g0 : 0; this.g.objs.look(l.o); } this.tileGlow(l, st ? 230 : 0); s.hasFlick = s.lights.some(q => q.st === 2); this.lightVer++; this.cast({ type: 'state', lights: [[Math.round(l.x * 100) + ',' + Math.round(l.z * 100), st]] }); const c = lampColor(l.tint), k = (st ? 1 : -1) * (was === 2 || st === 2 ? 0.6 : 1) * l.p * 2.7; this.ghosts.push({ x: l.x, y: l.y - 0.1, z: l.z, c: c.map(v => v * k), ver: this.lightVer, sec: s, t: this.g.time }); this.relight(l.x, l.z, 8.5); }
  relight(x, z, r) { for (const s of this.sec.values()) { if (x < s.x0 - r || x > s.x1 + r || z < s.z0 - r || z > s.z1 + r) continue; if (!this.rebake.has(s.key)) this.rebake.set(s.key, this.g.time + 0.12); } }
  carve(v) { this.carves.push(v); this.lightVer++; this.cast({ type: 'state', carves: [v] }); this.relight(v.x, v.z, 9); }
  lampHit(o, out) { const l = o.lamp; if (!l) return; let tube = false; o.e.pieces.forEach((p, i) => { if (out >> i & 1 && (p.cls === 'bulb' || i === 0)) tube = true; }); if (tube && !l.broken) { const on = l.st; l.broken = true; this.setLamp(l, 0); if (on) this.g.fx?.sparks(l.x, l.y - 0.1, l.z, 26, 0, -1, 0); this.g.audio?.lampPop(l); } }
  // ------------------------------------------------------------ visibility: fan of rays through the distance field
  look(cam, planes, fovx, yaw) {
    const F = this.g.fields, x = cam.x, z = cam.z, st = ++this.stamp, V = this.vis; const put = (a, b) => { const i = Math.floor(a / VC), k = Math.floor(b / VC); for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) V[((k + q) & (VN - 1)) * VN + ((i + p) & (VN - 1))] = st; };
    put(x, z); const half = Math.min(Math.PI, fovx / 2 + 0.16), n = 300; for (let i = 0; i < n; i++) { const a = yaw + (i / (n - 1) * 2 - 1) * half, dx = -Math.sin(a), dz = -Math.cos(a); let t = 0.3; for (let c = 0; c < 110 && t < 62; c++) { const X = x + dx * t, Z = z + dz * t; put(X, Z); const d = F.dist(X, Z); if (d < 0.06) break; t += Math.max(0.16, Math.min(d, 1.1)); } }
    this.px = x; this.pz = z; for (const s of this.sec.values()) { const list = s.holes ? [...s.groups, s.holes] : s.groups; for (const o of list) { const b = o.box; let v = true; for (let p = 0; p < 24 && v; p += 4) { const a = planes[p], c = planes[p + 1], d = planes[p + 2]; if (a * (a > 0 ? b[3] : b[0]) + c * (c > 0 ? b[4] : b[1]) + d * (d > 0 ? b[5] : b[2]) + planes[p + 3] < 0) v = false; } o.visible = v && this.rectSeen(b[0], b[2], b[3], b[5]); } }
  }
  rectSeen(x0, z0, x1, z1) { const V = this.vis, st = this.stamp; for (let k = Math.floor(z0 / VC); k <= Math.floor(z1 / VC); k++) for (let i = Math.floor(x0 / VC); i <= Math.floor(x1 / VC); i++) if (V[(k & (VN - 1)) * VN + (i & (VN - 1))] === st) return true; return false; }
  seen = (x, z, r) => { if (r > 1.1) return this.rectSeen(x - r, z - r, x + r, z + r); return this.vis[(Math.floor(z / VC) & (VN - 1)) * VN + (Math.floor(x / VC) & (VN - 1))] === this.stamp; };
  // ------------------------------------------------------------ wall extraction: a damaged wall is drawn by the two-sided, holed material
  extract(s, w) {
    if (w.ex) return; w.ex = true; const r = s.ranges, g = r[w.id * 3], a = r[w.id * 3 + 1], n = r[w.id * 3 + 2], G = s.groups[g], idx = G.geometry.index, cut = idx.array.slice(a, a + n); idx.array.fill(0, a, a + n); idx.needsUpdate = true; if (!s.holes) { const q = s.geo(new Uint32Array(0)); const o = s.holes = new THREE.Mesh(q, s.m.mats.holes.main); o.userData.m = s.m.mats.holes; o.frustumCulled = false; o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; o.matrixWorld.makeTranslation(s.x0, 0, s.z0); o.box = [1e9, 0, 1e9, -1e9, 4, -1e9]; this.g.pipe.opaque.add(o); }
    const o = s.holes, m = new Uint32Array(o.geometry.index.array.length + n); m.set(o.geometry.index.array); m.set(cut, m.length - n); o.geometry.setIndex(new THREE.BufferAttribute(m, 1)); const b = o.box, q = w.th; b[0] = Math.min(b[0], w.ax - q, w.bx - q); b[3] = Math.max(b[3], w.ax + q, w.bx + q); b[2] = Math.min(b[2], w.az - q, w.bz - q); b[5] = Math.max(b[5], w.az + q, w.bz + q); b[4] = Math.max(b[4], w.y1);
  }
}
