// Walls that break. A damaged segment moves from the plain batch to one that carries a hole mask:
// torn paper, white gypsum, studs and insulation behind it. Everything else follows the mask - light
// (voxels, lamps, shadow tiles), sight and bullets (Level.raycast), paths and rigid bodies.
import * as THREE from 'three';
import { Boxes, surface, shared } from '../render/surface.js';
import { assets } from '../core/assets.js';
import { V } from '../render/pass.js';
import { avg } from './themes.js';
import { HOLE, T } from './level.js';
import { clamp, noise1, hash1 } from '../core/math.js';

const LAYERS = 160, MW = 64, BAY = 0.4;
const HOLEV = 'uniform sampler2DArray uHoles; uniform vec2 uHoleN; float holeM(vec3 P, vec4 I) { vec2 q = vec2((I.y > 0.5 ? P.x : P.z) - I.z, P.y - I.w); return texture(uHoles, vec3(q / uHoleN, I.x)).r; }';

export class Walls {
  constructor(world) { this.w = world; this.segs = []; this.jobs = []; this.dirtyL = new Set(); }
  build() {
    const W = this.w, L = W.level, th = W.theme; this.segs.length = 0; this.jobs.length = 0; this.used = 0; const mh = (this.MH = Math.min(256, Math.ceil(L.H / HOLE / 4) * 4)); this.data = new Uint8Array(MW * mh * LAYERS); const t = (this.tex = new THREE.DataArrayTexture(this.data, MW, mh, LAYERS)); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.generateMipmaps = false; t.needsUpdate = true; this.uH = V(t); this.uN = V(new THREE.Vector2(MW * HOLE, mh * HOLE));
    if (th.breakable === false) { this.box = null; return; }
    const inner = th.inner || [0.36, 0.31, 0.25], fresh = th.core || [0.80, 0.78, 0.74];
    // the damaged skin: same material as the wall plus the hole
    const m = (this.mat = W.mat(th.wall, { side: THREE.DoubleSide, uniforms: { uHoles: this.uH, uHoleN: this.uN }, code: { fdecl: 'precision highp sampler2DArray; ' + HOLEV, fuv: `if (!gl_FrontFacing) Ng = -Ng; vec4 hI = vec4(vI.xyz, vI.w); float hm = holeM(vP, hI), hs = (vI.y > 0.5 ? Ng.z : Ng.x) * (gl_FrontFacing ? 1.0 : -1.0) > 0.0 ? 0.5 : 0.53; bool skin = abs(vI.y > 0.5 ? Ng.z : Ng.x) > 0.5; if (skin && hm > hs) discard;`,
      fsurf: `{ float n1 = vnoise(vP.xz * 90.0 + vP.y * 70.0), n2 = vnoise(vP.xy * 23.0 + vP.zz * 19.0); if (!gl_FrontFacing || !skin) { alb = vec3(${inner.join()}) * (0.75 + 0.4 * n2); rough = 0.95; metal = 0.0; nx *= 0.15; ao *= 0.8; }
        else { float torn = smoothstep(0.33 + 0.10 * n2, 0.36 + 0.10 * n2, hm), core = smoothstep(0.43, 0.46, hm + (n1 - 0.5) * 0.04); vec3 paper = vec3(0.50, 0.44, 0.35) * (0.8 + 0.3 * n1); alb = mix(alb, paper, torn); alb = mix(alb, vec3(${fresh.join()}) * (0.72 + 0.4 * n1), core); rough = mix(rough, 0.97, torn); vec2 g = vec2(dFdx(hm), dFdy(hm)); float wd = max(length(g), 1e-4); alb *= 1.0 - 0.5 * smoothstep(hs - wd * 2.5, hs, hm); nx = mix(nx, (vec2(vnoise(vP.xz * 60.0 + vP.yy * 53.0), vnoise(vP.zx * 57.0 - vP.yy * 61.0)) - 0.5) * 1.5, torn);
          float cr = abs(vnoise(vP.xz * 7.0 + vP.yy * 9.0) - 0.5); alb *= 1.0 - 0.55 * (1.0 - smoothstep(0.0, 0.018, cr)) * smoothstep(0.10, 0.2, hm) * (1.0 - torn); } }` } }));
    this.box = new Boxes(m, { data: true, max: LAYERS }); this.mesh = W.mesh(this.box.build());
    const wood = W.mat({ tex: 'planks', tile: 0.9, tint: [3.4, 3.5, 3.2], rough: [0.9, 0.1] }, { defines: { LOCALUV: 1 } }), wool = W.mat({ tex: 'insulation', tile: 0.7, tint: th.wool || [1.0, 0.98, 0.74], rough: [0.6, 0.4], bump: 1.4 }, { defines: { LOCALUV: 1 } }); this.studs = new Boxes(wood, { bevel: 0.002, max: LAYERS * 12 }); this.studMesh = W.mesh(this.studs.build()); this.batts = new Boxes(wool, { bevel: 0.02, max: LAYERS * 5 }); this.battMesh = W.mesh(this.batts.build());
    // depth-only twin for the shadow tiles
    const dm = (this.depth = new THREE.ShaderMaterial({ name: 'depth-holes', glslVersion: THREE.GLSL3, side: THREE.DoubleSide, colorWrite: false, uniforms: { uHoles: this.uH, uHoleN: this.uN }, vertexShader: 'in vec3 aOff; in vec4 iPos, iHalf, iData; out vec3 vP; flat out vec4 vI; void main() { vec3 p = position * iHalf.xyz + aOff + iPos.xyz; vP = p; vI = vec4(iData.xyz, iHalf.w); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }', fragmentShader: 'precision highp float; precision highp sampler2DArray; in vec3 vP; flat in vec4 vI; ' + HOLEV + ' void main() { if (holeM(vP, vI) > 0.5) discard; }' }));
    const S = W.R.shadows; const arch = new THREE.Mesh(this.mesh.geometry, dm); this.arch = arch; S.keep(arch, (l) => { let n = 0; for (const s of this.segs) if (Math.hypot((s.x0 + s.x1) / 2 - l.x, (s.z0 + s.z1) / 2 - l.z) < l.range + 1) n++; return n; });
  }
  // first damage: the segment gets its own layer, studs and batts
  adopt(s) {
    if (s.layer >= 0) return true; if (!this.box || !s.breakable || this.used >= LAYERS || s.mw > MW) return false; const W = this.w, L = W.level, k = this.used++; s.layer = k; s.mask = new Uint8Array(s.mw * s.mh); s.dmg = new Float32Array(Math.ceil(s.mw / 4) * Math.ceil(s.mh / 4)); this.segs.push(s); W.walls.hide(s.box.inst); const b = s.box.b; s.inst = this.box.addAABB(b, s.y0, [k, s.alongX ? 1 : 0, s.alongX ? s.x0 : s.z0, 0]); this.box.refresh();
    const n = Math.max(1, Math.round(s.len / BAY)); s.bays = Array.from({ length: n }, () => null); s.open = new Uint8Array(n); s.studs = []; const w = s.len / n, d = T / 2 - 0.016, H = s.y1 - s.y0; const mk = (B, u0, u1, y0, y1, dd = d) => { const c = (b[s.alongX ? 2 : 0] + b[s.alongX ? 5 : 3]) / 2; return B.addAABB(s.alongX ? [s.x0 + u0, y0, c - dd, s.x0 + u1, y1, c + dd] : [c - dd, y0, s.z0 + u0, c + dd, y1, s.z0 + u1], Math.random()); };
    for (let i = 0; i <= n; i++) { const u = clamp(i * w, 0.022, s.len - 0.022); s.studs.push({ u, lo: mk(this.studs, u - 0.02, u + 0.02, s.y0 + 0.002, s.y1 - 0.002), hi: -1, ya: 0, yb: H }); } mk(this.studs, 0.03, s.len - 0.03, s.y0 + 0.001, s.y0 + 0.042); s.batt = []; for (let i = 0; i < n; i++) if (hash1(s.idx * 13.1 + i * 7.7) < 0.55) { const y1 = s.y0 + H * (0.35 + 0.6 * hash1(s.idx + i * 3.1)); s.batt[i] = { id: mk(this.batts, i * w + 0.024, (i + 1) * w - 0.024, s.y0 + 0.045, y1, d * 0.72), top: y1 }; } this.studs.refresh(); this.batts.refresh(); void L; this.jobs.push(['light', s]); return true;
  }
  // bullets and blows wear a wall down; returns the radius of a hole that opened, or 0
  hit(s, x, y, z, dmg, limit = 95, big = 1) {
    if (!s.breakable || !this.box) return 0; if (s.layer < 0) { if (!s.wear) s.wear = new Map(); const k = Math.floor(s.u(x, z) / 0.1) + 100 * Math.floor(y / 0.1), v = (s.wear.get(k) || 0) + dmg; s.wear.set(k, v); let near = v; for (const o of [1, -1, 100, -100]) near += (s.wear.get(k + o) || 0) * 0.5; if (near < limit) return 0; if (!this.adopt(s)) return 0; const r = (0.05 + Math.min(0.09, dmg / 900) + Math.random() * 0.025) * big; this.carve(s, s.u(x, z), y - s.y0, r, 0.45); return r; }
    const a = clamp(Math.floor(s.u(x, z) / HOLE / 4), 0, Math.ceil(s.mw / 4) - 1), b = clamp(Math.floor((y - s.y0) / HOLE / 4), 0, Math.ceil(s.mh / 4) - 1), q = b * Math.ceil(s.mw / 4) + a; s.dmg[q] += dmg; const edge = this.near(s, s.u(x, z), y - s.y0, 0.14) ? 0.45 : 1; if (s.dmg[q] < limit * edge) return 0; s.dmg[q] = 0; const r = (0.055 + Math.min(0.1, dmg / 800) + Math.random() * 0.03) * big; this.carve(s, s.u(x, z), y - s.y0, r, 0.45); return r;
  }
  near(s, u, v, r) { if (!s.mask) return false; const a = Math.floor(u / HOLE), b = Math.floor(v / HOLE), n = Math.ceil(r / HOLE); for (let j = -n; j <= n; j += 2) for (let i = -n; i <= n; i += 2) { const x = a + i, y = b + j; if (x >= 0 && y >= 0 && x < s.mw && y < s.mh && s.mask[y * s.mw + x] > 127) return true; } return false; }
  // irregular opening around (u, v). jag: 0 round .. 1 very ragged
  carve(s, u, v, r, jag = 0.5) {
    const sd = Math.random() * 100, x = s.alongX ? s.x0 + u : (s.x0 + s.x1) / 2, z = s.alongX ? (s.z0 + s.z1) / 2 : s.z0 + u, y = v + s.y0, R = r * 1.5; let n = this.cut(s, u, v, r, jag, sd);
    // the hole does not stop where the next panel begins
    for (const o of this.w.level.segs) { if (o === s || !o.breakable || o.alongX !== s.alongX || y + R < o.y0 || y - R > o.y1) continue; if (s.alongX ? Math.abs((o.z0 + o.z1) / 2 - z) > 0.08 || o.x1 < x - R || o.x0 > x + R : Math.abs((o.x0 + o.x1) / 2 - x) > 0.08 || o.z1 < z - R || o.z0 > z + R) continue; n += this.cut(o, s.alongX ? x - o.x0 : z - o.z0, y - o.y0, r, jag, sd); }
    return n;
  }
  cut(s, u, v, r, jag, sd) {
    if (!this.adopt(s)) return 0; if (this.w.sight) this.w.sight.open(s); const M = s.mask, n = Math.ceil((r * 1.6 + 0.12) / HOLE), a0 = Math.floor(u / HOLE), b0 = Math.floor(v / HOLE); let opened = 0;
    for (let j = b0 - n; j <= b0 + n; j++) for (let i = a0 - n; i <= a0 + n; i++) { if (i < 0 || j < 0 || i >= s.mw || j >= s.mh) continue; const dx = (i + 0.5) * HOLE - u, dy = (j + 0.5) * HOLE - v, d = Math.hypot(dx, dy), an = Math.atan2(dy, dx); const w = 1 + jag * (0.36 * noise1(an * 1.6 + sd, 1) + 0.22 * noise1(an * 4.3 + sd, 2) + 0.16 * noise1(an * 11 + sd, 3)) + 0.10 * jag * (hash1(i * 3.7 + j * 9.1 + sd) - 0.5), e = r * w - d; const q = clamp(Math.round(127.5 + (e / 0.075) * 127), 0, 255), k = j * s.mw + i; if (q > M[k]) { if (M[k] <= 127 && q > 127) opened++; M[k] = q; } }
    if (!s.dirty) { s.dirty = true; this.jobs.push(['mask', s]); } return opened;
  }
  // which 40 cm bays can be walked, crawled or shot through
  survey(s) {
    const n = s.bays.length, w = s.len / n; let changed = false; for (let k = 0; k < n; k++) { const a = Math.floor(((k + 0.14) * w) / HOLE), b = Math.floor(((k + 0.86) * w) / HOLE); let best = null, y0 = -1; for (let j = 0; j <= s.mh; j++) { let c = 0; if (j < s.mh) for (let i = a; i < b; i++) if (s.mask[j * s.mw + i] > 127) c++; const op = c > (b - a) * 0.62; if (op && y0 < 0) y0 = j; if (!op && y0 >= 0) { if (!best || j - y0 > best[1] - best[0]) best = [y0, j]; y0 = -1; } }
      const o = best && best[1] - best[0] > 10 ? [best[0] * HOLE, best[1] * HOLE] : null, p = s.bays[k]; if (!!o !== !!p || (o && (Math.abs(o[0] - p[0]) > 0.05 || Math.abs(o[1] - p[1]) > 0.05))) { s.bays[k] = o; changed = true; } const walk = o && o[0] < 0.4 && o[1] > 1.62 ? 1 : 0; if (walk !== s.open[k]) { s.open[k] = walk; changed = true; } }
    s.breach = s.open.some((q) => q); return changed;
  }
  apply(s) {
    const W = this.w, L = W.level, mh = this.MH, D = this.data, o0 = s.layer * MW * mh; for (let j = 0; j < Math.min(mh, s.mh); j++) D.set(s.mask.subarray(j * s.mw, j * s.mw + Math.min(MW, s.mw)), o0 + j * MW); this.tex.addLayerUpdate(s.layer); this.tex.needsUpdate = true; s.dirty = false; const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
    // light goes through where most of a voxel is gone
    const vs = 0.2, nu = Math.ceil(s.len / vs), nv = Math.ceil((s.y1 - s.y0) / vs), c = s.box.b; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { let k = 0, t = 0; for (let y = 1; y < 8; y += 2) for (let x = 1; x < 8; x += 2) { const a = Math.floor(i * 8 + x), b = Math.floor(j * 8 + y); if (a >= s.mw || b >= s.mh) continue; t++; if (s.mask[b * s.mw + a] > 127) k++; } if (t && k > t * 0.5) { const u = (i + 0.5) * vs, y = s.y0 + (j + 0.5) * vs; if (s.alongX) W.vox.clear(s.x0 + u, y, c[2] + 0.02, s.x0 + u, y, c[5] - 0.02); else W.vox.clear(c[0] + 0.02, y, s.z0 + u, c[3] - 0.02, y, s.z0 + u); } }
    if (W.gi) W.gi.boost = Math.max(W.gi.boost, 1.2); W.R.shadows.invalidate(cx, cz, s.len);
    this.bands(s); if (!this.survey(s)) return; L.version++;
    // studs between two open bays are gone where both are open
    const n = s.bays.length, H = s.y1 - s.y0; s.studs.forEach((t, i) => { const a = s.bays[Math.max(0, i - 1)], b = s.bays[Math.min(n - 1, i)]; if (i === 0 || i === n || !a || !b) return; const ya = Math.max(a[0], b[0]) + 0.05 + Math.random() * 0.12, yb = Math.min(a[1], b[1]) - 0.04 - Math.random() * 0.1; if (yb - ya < 0.25 || (ya >= t.ya - 0.01 && yb <= t.yb + 0.01 && t.hi >= 0)) return; const box = (id, y0, y1) => { const u = t.u, m = (c[s.alongX ? 2 : 0] + c[s.alongX ? 5 : 3]) / 2, d = T / 2 - 0.016; this.studs.place(id, (s.alongX ? s.x0 + u : m), (y0 + y1) / 2, (s.alongX ? m : s.z0 + u), 0, s.alongX ? 0.02 : d, (y1 - y0) / 2, s.alongX ? d : 0.02); }; t.ya = ya; t.yb = yb; box(t.lo, s.y0 + 0.002, s.y0 + ya); if (t.hi < 0) t.hi = this.studs.add(0, -9, 0, 0, 0.01, 0.01, 0.01, 0.3); box(t.hi, s.y0 + yb, s.y0 + H - 0.002); }); s.batt.forEach((q, i) => { const b = s.bays[i]; if (!q || !b || q.gone) return; if (b[0] < 0.3) { this.batts.hide(q.id); q.gone = true; } }); this.studs.refresh(); this.batts.refresh();
    // rigid bodies: full boxes where the wall stands, sills and headers where it does not
    if (s.box.body) { W.phys.remove(s.box.body); s.box.body = null; } for (const b of s.bodies || []) W.phys.remove(b); s.bodies = []; const w = s.len / n, put = (k0, k1, y0, y1) => { if (y1 - y0 < 0.03) return; s.bodies.push(W.phys.staticBox(s.alongX ? [s.x0 + k0 * w, y0, c[2], s.x0 + k1 * w, y1, c[5]] : [c[0], y0, s.z0 + k0 * w, c[3], y1, s.z0 + k1 * w], s.box)); }; let k = 0; while (k < n) { let e = k + 1; const b = s.bays[k]; while (e < n && !!s.bays[e] === !!b && (!b || (Math.abs(s.bays[e][0] - b[0]) < 0.06 && Math.abs(s.bays[e][1] - b[1]) < 0.06))) e++; if (!b) put(k, e, s.y0, s.y1); else { put(k, e, s.y0, s.y0 + b[0] - 0.02); put(k, e, s.y0 + b[1] + 0.02, s.y1); } k = e; }
    W.nav && W.nav.area(cx, cz, s.len / 2 + 0.6); W.onBreach && s.breach && !s.told && ((s.told = true), W.onBreach(s));
  }
  // skirting and rails break off where the wall behind them is gone
  bands(s) {
    if (!s.box.bands) return; const c = s.box.b, n = s.mw; for (const q of s.box.bands) { const [B, id, d] = q, j0 = clamp(Math.floor((B.y0 - s.y0) / HOLE), 0, s.mh - 1), j1 = clamp(Math.floor((B.y1 - s.y0) / HOLE), j0, s.mh - 1), jm = (j0 + j1) >> 1, gone = (i) => s.mask[jm * n + i] > 110 || (s.mask[j0 * n + i] > 127 && s.mask[j1 * n + i] > 127); let any = false; for (let i = 0; i < n && !any; i++) any = gone(i); if (!any) continue;
      const runs = []; let a = -1; for (let i = 0; i <= n; i++) { const g = i === n || gone(i); if (!g && a < 0) a = i; if (g && a >= 0) { if (i - a > 3) runs.push([a === 0 ? -d : a * HOLE + 0.02 * hash1(a + s.idx), i === n ? s.len + d : i * HOLE - 0.02 * hash1(i * 3 + s.idx)]); a = -1; } }
      const ids = q.ids || (q.ids = [id]), t = (s.alongX ? c[5] - c[2] : c[3] - c[0]) / 2 + d, m = s.alongX ? (c[2] + c[5]) / 2 : (c[0] + c[3]) / 2; while (ids.length < runs.length && B.items.length < B.max) ids.push(B.add(0, -50, 0, 0, 0, 0, 0, 0.5)); B.refresh();
      ids.forEach((k, i) => { const r = runs[i]; if (!r) { B.hide(k); return; } const u = (r[0] + r[1]) / 2, h = (r[1] - r[0]) / 2, y = (B.y0 + B.y1) / 2, hy = (B.y1 - B.y0) / 2; if (s.alongX) B.place(k, s.x0 + u, y, m, 0, h, hy, t); else B.place(k, m, y, s.z0 + u, 0, t, hy, h); }); B.touch(); }
  }
  // a few heavy jobs per frame at most
  update() {
    let n = 0; while (this.jobs.length && n < 2) { const [k, s] = this.jobs.shift(); if (k === 'light') { this.w.lights.rebake((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2, s.len / 2); n += 2; } else { this.apply(s); n++; } }
  }
  // everything the blast can see within r is torn open
  blast(x, y, z, r, k = 1) {
    const L = this.w.level, done = []; for (const s of L.segs) { if (!s.breakable || s.kind === 'lintel' && s.y0 > y + r) continue; const c = s.box.b, px = clamp(x, c[0], c[3]), pz = clamp(z, c[2], c[5]), py = clamp(y, s.y0, s.y1), d = Math.hypot(px - x, pz - z, py - y); if (d > r) continue; const q = this._q || (this._q = {}); const l = Math.max(d, 1e-3); if (d > 0.15 && L.raycast(x, y, z, (px - x) / l, (py - y) / l, (pz - z) / l, d - 0.05, q) && q.box !== s.box) continue; const R = r * Math.sqrt(Math.max(0, 1 - (d / r) ** 2)) * k; if (R < 0.12) continue; this.carve(s, s.u(px, pz), py - s.y0, R, 0.85); done.push([s, px, py, pz, R]); } return done;
  }
}
void avg; void surface; void shared; void assets;
