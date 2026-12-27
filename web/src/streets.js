// Rule-placed street furniture that several tiers must agree on: street lamps, utility poles, wires, night light map.
// Surveyed lamps and poles (OSM / PLATEAU city furniture) are used as they are; the rest follows Japanese street practice:
// a pole every ~30 m on narrow streets with an LED lamp on it, tall lamps every ~35 m on streets that have sidewalks.
import { ground } from './tile.js';
import { raster, at, prep } from './build.js';
import { net, along, under } from './net.js';
import { hash2, rng, clamp } from './math.js';

// neighbourhoods whose cables run underground
const BURIED = /^(丸の内|大手町|有楽町|日比谷|内幸町|霞|永田町|千代田|皇居|銀座|西新宿[一二六]|歌舞伎町一|東新橋|台場|青海|有明|東雲|豊洲|晴海|汐留|海岸一|港南二|六本木六|赤坂九|恵比寿四|みなとみらい|日本橋|八重洲|京橋|大崎一|大崎二|東池袋三|道玄坂|宇田川町|神宮前[一四六]|桜丘|渋谷二|外神田四|押上一|霞が関|虎ノ門|麻布台|元赤坂|北青山|南青山)/;
export function streets(T) {
  if (T.st) return T.st; prep(T); raster(T); const lamps = [], poles = [], wires = [], H = T.H; const g = (x, z) => ground(H, x, z);
  // address blocks on a 125 m hash for the buried-cable rule
  const blocks = new Map(); for (const a of T.addr) { const k = (a.x / 125 | 0) * 16 + (-a.z / 125 | 0); (blocks.get(k) || blocks.set(k, []).get(k)).push(a); }
  const buried = (x, z) => { let b = null, d = 1e9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const a of blocks.get(((x / 125 | 0) + i) * 16 + (-z / 125 | 0) + j) || []) { const q = (a.x - x) ** 2 + (a.z - z) ** 2; if (q < d) { d = q; b = a; } } return b ? BURIED.test(b.n.replace(/^.*?[区市]\s*/, '')) : false; };
  const sp = T.pts[7] || [], lampGrid = new Map(), key = (x, z) => (x / 24 | 0) * 64 + (-z / 24 | 0); for (let i = 0; i < sp.length; i += 4) { const x = sp[i], z = sp[i + 1], h = sp[i + 3] ? clamp(sp[i + 3] / 10, 3, 12) : 5.5; if (at(T, x, z) & 4 || (at(T, x, z) & 3) === 1 && [2, -2].every(k => (at(T, x + k, z) & 3) === 1 && (at(T, x, z + k) & 3) === 1)) continue; lamps.push({ x, z, y: g(x, z), h, a: sp[i + 2], k: 0, real: 1 }); lampGrid.set(key(x, z), 1); }
  const near = (x, z) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (lampGrid.has(key(x, z) + i * 64 + j)) return true; return false; };
  const ends = [], NT = net(T), X = NT.X, taken = (x, z, r) => NT.posts.some(q => Math.hypot(q.x - x, q.z - z) < r) || NT.peds.some(q => Math.hypot(q.x - x, q.z - z) < r) || X.some(q => { const dx = x - q.x, dz = z - q.z; return Math.abs(dx * q.tx + dz * q.tz) < q.d / 2 + .6 && Math.abs(-dx * q.tz + dz * q.tx) < q.h + 1.6; });
  const ok = (x, z) => { const b = at(T, x, z); return !(b & 12) && !taken(x, z, 1.4) && !under(T, x, z, .5); }, onRoad = (x, z) => (at(T, x, z) & 3) === 1;
  for (const l of NT.links) { // from kerb to kerb, clear of junction mouths and crossings
    const w = l.w, wi = T.ways.indexOf(w); if (l.inner) continue; const a0 = l.s0 + Math.max(l.m0, 1.5) + 1, a1 = l.s1 - Math.max(l.m1, 1.5) - 1, L = a1 - a0; if (L < 3) continue; const mid = along(w, (l.s0 + l.s1) / 2), cable = !w.el && w.c >= 3 && !w.sw && !w.laid && !buried(mid.x, mid.z), tall = w.el ? w.c <= 4 : w.c <= 3 || w.sw || w.laid; if (w.c === 8 && (L < 26 || !cable)) continue;
    const gap = tall ? (w.c <= 2 ? 34 : 30) : cable ? 30 : 26, n = Math.max(1, Math.round(L / gap)); let prev = null;
    for (let k = 0; k <= n; k++) { if (n === 1 && k === 1 && L < 18) break; const d = a0 + L * k / n, q = along(w, d), side0 = q.nx + q.nz * .37 > 0 ? 1 : -1, put = (s, o) => [q.x + q.nx * s * o, q.z + q.nz * s * o], pv = s => w.el ? 0 : (s > 0 ? w.pr : w.pl)[q.i], face = s => Math.atan2(-q.nz * s, -q.nx * s);
      if (w.el) { if (w.c > 5) break; const [x, z] = put(side0, (w.dk || q.h) - .1); lamps.push({ x, z, y: q.y, h: 9, a: face(side0), k: 1, el: 1 }); continue; }
      if (q.h > 26) continue;
      if (tall && !cable) { const both = w.c <= 2 && !w.one, S0 = both ? [1, -1] : w.one ? [pv(1) > pv(-1) ? 1 : -1] : [w.c <= 3 || w.ln > 2 ? (k & 1 ? 1 : -1) : side0]; for (const s0 of S0) for (const s of [s0, -s0]) { const [x, z] = put(s, pv(s) > .9 ? q.h + .45 : q.h - .15); if (!ok(x, z) || onRoad(x, z) && pv(s) > .9 || near(x, z) && !both) continue; lampGrid.set(key(x, z), 1); lamps.push({ x, z, y: g(x, z), h: w.c <= 2 ? 9 : 7, a: face(s), k: 0 }); break; } continue; }
      if (!cable) { const [x, z] = put(side0, q.h - .15); if (!ok(x, z) || near(x, z)) continue; lampGrid.set(key(x, z), 1); lamps.push({ x, z, y: g(x, z), h: 5, a: face(side0), k: 2 }); continue; }
      let P = null; for (const [s, o] of [[side0, q.h - .2], [side0, q.h + .3], [-side0, q.h - .2], [side0, q.h - .6]]) { const [x, z] = put(s, o); if (o < 1.2 || !ok(x, z)) continue; P = { x, z, s }; break; } if (!P) { prev = null; continue; }
      const h2 = hash2(P.x * 4 | 0, P.z * 4 | 0); let dup = null; for (const o of poles) if (Math.abs(o.x - P.x) < 9 && Math.abs(o.z - P.z) < 9 && Math.hypot(o.x - P.x, o.z - P.z) < 9) { dup = o; break; }
      if (!dup) { dup = { x: P.x, z: P.z, y: g(P.x, P.z), h: 10 + (h2 % 5) * .5, ax: q.nx * P.s, az: q.nz * P.s, hw: q.h, tr: h2 % 3 === 0, w: wi, seed: h2 }; poles.push(dup); if (!near(P.x, P.z)) { lampGrid.set(key(P.x, P.z), 1); lamps.push({ x: P.x - dup.ax * 1.1, z: P.z - dup.az * 1.1, y: dup.y, h: 5.2, a: Math.atan2(-dup.az, -dup.ax), k: h2 % 7 === 0 ? 1 : 2, pole: 1 }); } }
      if (prev && prev !== dup) wires.push([prev, dup]); prev = dup; if (k === 0 || k === n) ends.push(dup);
    }
  }
  const linked = new Set(wires.map(([a, b]) => poles.indexOf(a) * 65536 + poles.indexOf(b))); for (let i = 0; i < ends.length; i++) { let b = null, d = 34; for (const q of ends) { if (q === ends[i] || q.w === ends[i].w) continue; const e = Math.hypot(q.x - ends[i].x, q.z - ends[i].z); if (e > 5 && e < d) { d = e; b = q; } } if (b) { const p = poles.indexOf(ends[i]), q = poles.indexOf(b), k = Math.min(p, q) * 65536 + Math.max(p, q); if (!linked.has(k)) { linked.add(k); wires.push([ends[i], b]); } } }
  for (const q of [T.pts[6] || []]) for (let i = 0; i < q.length; i += 4) { const x = q[i], z = q[i + 1]; if (at(T, x, z) & 12) continue; if (!poles.some(p => Math.hypot(p.x - x, p.z - z) < 7)) poles.push({ x, z, y: g(x, z), h: q[i + 3] ? clamp(q[i + 3] / 10, 6, 16) : 11, ax: 1, az: 0, hw: 2, tr: 0, w: -1, seed: hash2(x, z), real: 1 }); }
  return T.st = { lamps, poles, wires };
}
const SHOPCOL = { 1: [214, 238, 255], 5: [255, 214, 160], 6: [255, 170, 120], 9: [255, 130, 190], 15: [200, 150, 255], 45: [255, 140, 235], 8: [255, 226, 160], 10: [255, 252, 214], 16: [226, 242, 255], 36: [255, 176, 130], 4: [255, 206, 140], 20: [200, 226, 255], 53: [150, 255, 214], 14: [255, 220, 240] };
export const shopPos = (T, s) => { const B = T.B, o = B.off[s.b], n = B.nv[s.b], a = o + s.e % n, b = o + (s.e + 1) % n, x = B.xy[a * 2], z = B.xy[a * 2 + 1], X = B.xy[b * 2], Z = B.xy[b * 2 + 1], l = Math.hypot(X - x, Z - z) || 1; return { x: x + (X - x) * s.t, z: z + (Z - z) * s.t, nx: -(Z - z) / l, nz: (X - x) / l, l }; };
export function nightLights(T) { // light map (256 x 256, 4 m per texel) and light sprites
  const S = streets(T), N = 256, c = new OffscreenCanvas(N, N).getContext('2d', { willReadFrequently: true }), k = N / 1000; c.fillStyle = '#000'; c.fillRect(0, 0, N, N); c.globalCompositeOperation = 'lighter';
  const spr = {}, sprite = (r, g, b) => { const key = r << 16 | g << 8 | b; if (spr[key]) return spr[key]; const s = new OffscreenCanvas(32, 32), q = s.getContext('2d'), G = q.createRadialGradient(16, 16, 0, 16, 16, 16); G.addColorStop(0, `rgba(${r},${g},${b},1)`); G.addColorStop(.35, `rgba(${r},${g},${b},.5)`); G.addColorStop(1, `rgba(${r},${g},${b},0)`); q.fillStyle = G; q.fillRect(0, 0, 32, 32); return spr[key] = s; };
  const put = (x, z, R, col, a) => { c.globalAlpha = a; const r = R * k; c.drawImage(sprite(...col), x * k - r, (z + 1000) * k - r, r * 2, r * 2); }, L = [], sp = (x, y, z, kd, sd) => L.push([x, y, z, kd, sd]);
  for (const l of S.lamps) { const ax = Math.cos(l.a), az = Math.sin(l.a); if (!l.el) put(l.x + ax * 2, l.z + az * 2, l.h * 3.3, l.k === 1 ? [255, 190, 110] : l.k === 0 ? [255, 236, 205] : [215, 232, 255], l.h > 6 ? .72 : .6); sp(l.x + (l.pole ? 0 : ax * (l.h > 6 ? 1.6 : .4)), l.y + l.h, l.z + (l.pole ? 0 : az * (l.h > 6 ? 1.6 : .4)), l.k, hash2(l.x, l.z) & 255); }
  for (const s of T.shops) { if (s.lv > 1 && s.lv !== 99) continue; const p = shopPos(T, s); put(p.x + p.nx * 2, p.z + p.nz * 2, 13, SHOPCOL[s.k] || [255, 236, 206], .4); if ((s.b * 7 + s.e) % 3 === 0) { const col = [9, 15, 45].includes(s.k) ? 4 : [1, 16, 12].includes(s.k) ? 2 : 1; sp(p.x + p.nx * .5, ground(T.H, p.x, p.z) + 3, p.z + p.nz * .5, col, s.b & 255); } }
  const B = T.B, P = T.pre; if (B) for (let i = 0; i < B.n; i++) if (B.h[i] >= 60) { const b = P.box[i], y = P.base[i] + B.h[i] + 1; const q = B.h[i] > 140 ? 4 : 2; for (let j = 0; j < q; j++) { const u = (j & 1 ? 1 : -1) * b.hx * .85, v = (q === 2 ? (j ? 1 : -1) : j & 2 ? 1 : -1) * b.hz * .85; sp(b.x + u * b.c - v * b.s, y, b.z + u * b.s + v * b.c, 3, P.seed[i] & 255); } }
  for (const w of T.rail) if (w.el || w.c === 20) for (let i = 0; i < w.n; i += 6) put(w.p[i * 2], w.p[i * 2 + 1], 9, [90, 100, 120], .25); for (const p of T.plat) for (const r of p.L.slice(0, 1)) for (let i = 0; i < r.length; i += 4) put(r[i], r[i + 1], 12, [225, 238, 255], .5);
  const d = c.getImageData(0, 0, N, N).data, tex = new Uint16Array(N * N); for (let i = 0; i < N * N; i++) tex[i] = d[i * 4] >> 3 << 11 | d[i * 4 + 1] >> 2 << 5 | d[i * 4 + 2] >> 3;
  const b = new ArrayBuffer(L.length * 8), u16 = new Uint16Array(b), u8 = new Uint8Array(b); L.forEach(([x, y, z, kd, sd], i) => { u16[i * 4] = clamp((x + 4) * 60, 0, 65535); u16[i * 4 + 1] = clamp((z + 1004) * 60, 0, 65535); u16[i * 4 + 2] = clamp((y - T.y0) * 32, 0, 65535); u8[i * 8 + 6] = kd; u8[i * 8 + 7] = sd; }); return { tex, b, n: L.length };
}

// surveyed street trees, moved to the nearest pavement where the survey dot falls on the carriageway or in a wall
export function trunks(T) {
  if (T.trees) return T.trees; raster(T); const S = T.pts[1] || [], N = net(T), bad = (X, Z) => { const b = at(T, X, Z); return b & 12 || (b & 3) === 1; }, o = T.trees = [];
  for (let i = 0; i < S.length; i += 4) { let q = [S[i], S[i + 1]]; if (bad(...q)) { q = null; for (let r = .6; r < 5 && !q; r += .6) for (let k = 0; k < 12; k++) { const X = S[i] + Math.cos(k * .5236) * r, Z = S[i + 1] + Math.sin(k * .5236) * r; if (![[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5]].some(([a, b]) => bad(X + a, Z + b))) { q = [X, Z]; break; } } } if (!q || under(T, q[0], q[1], 1) || N.posts.some(p => Math.hypot(p.x - q[0], p.z - q[1]) < 2.4) || N.X.some(p => Math.hypot(p.x - q[0], p.z - q[1]) < p.h + 1.2 && Math.abs((q[0] - p.x) * p.tx + (q[1] - p.z) * p.tz) < p.d / 2 + .5)) continue; o.push([q[0], q[1], S[i + 3] ? clamp(S[i + 3] / 10, 2.5, 25) : 7, S[i], S[i + 1]]); }
  return o;
}
