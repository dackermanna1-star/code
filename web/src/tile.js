// Decoder for the 1 km tiles written by pipeline/stage_tiles.py.
// Coordinates become tile-local metres: x = east of the tile origin, z = -(north of the origin).
export async function inflate(u8) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }
class Rd { constructor(b) { this.b = b; this.p = 0; } u() { let r = 0, m = 1, c; const b = this.b; do { c = b[this.p++]; r += (c & 127) * m; m *= 128; } while (c > 127); return r; } s() { const v = this.u(); return v % 2 ? -(v + 1) / 2 : v / 2; } get end() { return this.p >= this.b.length; } }
function ringsR(r, n) { const L = []; let x = 0, y = 0; for (let i = 0; i < n; i++) { const P = [], k = r.u(); for (let j = 0; j < k; j++) { const m = r.u(), a = new Float32Array(m * 2); for (let v = 0; v < m; v++) { x += r.s(); y += r.s(); a[v * 2] = x / 10; a[v * 2 + 1] = -y / 10; } P.push(a); } L.push(P); } return L; }
export function decode(buf, tx, ty) {
  const dv = new DataView(buf.buffer, buf.byteOffset), S = {}, ns = dv.getUint32(0, true); let o = 4 + ns * 12;
  for (let i = 0; i < ns; i++) { const id = dv.getUint32(4 + i * 12, true), n = dv.getUint32(8 + i * 12, true), l = dv.getUint32(12 + i * 12, true); S[id] = { n, b: buf.subarray(o, o + l) }; o += l; }
  const T = { tx, ty }, R = id => new Rd(S[id].b), N = S[60] ? new TextDecoder().decode(S[60].b).split('\n') : ['']; T.names = N;
  { // terrain, 101 x 101 samples every 10 m; H[row * 101 + col], row 0 = south edge
    const r = R(1), H = new Float32Array(10201), I = new Int32Array(102 * 102); for (let y = 1; y < 102; y++) for (let x = 1; x < 102; x++) { I[y * 102 + x] = r.s() + I[y * 102 + x - 1] + I[(y - 1) * 102 + x] - I[(y - 1) * 102 + x - 1]; H[(y - 1) * 101 + x - 1] = I[y * 102 + x] / 10; } T.H = H;
  }
  if (S[2]) { const r = R(2), w = new Float32Array(121); let v = 0; for (let i = 0; i < 121; i++) w[i] = (v += r.s()) / 10; T.WL = w; T.water = ringsR(R(33), S[33].n); }
  if (S[10]) {
    const n = S[10].n, B = T.B = { n, cells: new Uint16Array(S[10].b.slice().buffer), nv: S[11].b, use: S[14].b, sto: S[15].b, rc: S[16].b, rt: S[17].b, h: new Float32Array(n), off: new Uint32Array(n + 1), xy: null, lod2: [], hero: [], name: new Map() };
    let t = 0; for (let i = 0; i < n; i++) { B.off[i] = t; t += B.nv[i]; } B.off[n] = t; const a = B.xy = new Float32Array(t * 2), r = R(12), h = R(13); let px = 0, py = 0;
    for (let i = 0; i < n; i++) { B.h[i] = h.u() / 10; let x = px, y = py; for (let v = B.off[i]; v < B.off[i + 1]; v++) { x += r.s(); y += r.s(); if (v === B.off[i]) { px = x; py = y; } a[v * 2] = x / 10; a[v * 2 + 1] = -y / 10; } }
    const q = S[18] && R(18), g = S[19] && R(19);
    for (let i = 0; i < n; i++) {
      const x0 = a[B.off[i] * 2] * 10, y0 = -a[B.off[i] * 2 + 1] * 10;
      if (B.rt[i] === 4) { let x = Math.round(x0), y = Math.round(y0); const L = [], k = q.u(); for (let j = 0; j < k; j++) { const c = q.u(), m = c >> 1, p = new Float32Array(m * 3); for (let v = 0; v < m; v++) { x += q.s(); y += q.s(); p[v * 3] = x / 10; p[v * 3 + 2] = -y / 10; } if (c & 1) { let z = 0; for (let v = 0; v < m; v++) p[v * 3 + 1] = (z += q.s()) / 10; } else { const z = q.s() / 10; for (let v = 0; v < m; v++) p[v * 3 + 1] = z; } p.sl = c & 1; L.push(p); } B.lod2[i] = L; }
      if (B.rt[i] === 5) { let x = Math.round(x0), y = Math.round(y0), z = 0; const L = [], k = g.u(); for (let j = 0; j < k; j++) { const c = g.u(), m = c >> 2, p = new Float32Array(m * 3); for (let v = 0; v < m; v++) { x += g.s(); y += g.s(); z += g.s(); p[v * 3] = x / 10; p[v * 3 + 1] = z / 10; p[v * 3 + 2] = -y / 10; } p.k = c & 3; L.push(p); } B.hero[i] = L; }
    }
    if (S[20]) { const r = R(20); while (!r.end) { const i = r.u(); B.name.set(i, N[r.u()]); } }
  }
  const poly = id => S[id] ? ringsR(R(id), S[id].n) : []; T.road = poly(30); T.walk = poly(31); T.path = poly(34); T.green = [];
  if (S[32]) { const r = R(32); for (let i = 0; i < S[32].n; i++) { const k = r.u(), n = r.u(); T.green.push({ k, L: ringsR(r, n) }); } }
  const ways = id => { const L = []; if (!S[id]) return L; const r = R(id); for (let i = 0; i < S[id].n; i++) { const c = r.u(), f = r.u(), lanes = r.u(), lay = r.u(), nm = r.u(), n = r.u(), w = { c, one: (f & 3) === 3 ? -1 : f & 3, link: f >> 2 & 1, el: f >> 3 & 1, sw: f >> 4 & 1, s0: f >> 5 & 1, s1: f >> 6 & 1, lanes, lay, name: nm ? N[nm - 1] : '', n, p: new Float32Array(n * 2), h: null, y: null }; let x = 0, y = 0; for (let v = 0; v < n; v++) { x += r.s(); y += r.s(); w.p[v * 2] = x / 10; w.p[v * 2 + 1] = -y / 10; } if (c <= 8 && !w.el) { w.h = new Float32Array(n); for (let v = 0; v < n; v++) w.h[v] = r.u() / 10; } w.deg = new Uint8Array(n); for (let v = 0; v < n; v++) w.deg[v] = r.u(); if (w.el) { w.y = new Float32Array(n); let z = 0; for (let v = 0; v < n; v++) w.y[v] = (z += r.s()) / 10; } L.push(w); } return L; };
  T.ways = ways(40); T.rail = ways(41); T.plat = []; if (S[43]) { const r = R(43); for (let i = 0; i < S[43].n; i++) { const e = r.u(), y = r.s() / 10, n = r.u(); T.plat.push({ y: e ? y : null, L: ringsR(r, n) }); } }
  T.lines = []; if (S[42]) { const r = R(42); for (let i = 0; i < S[42].n; i++) { const k = r.u(), h = r.u() / 10, x = r.s() / 10, y = r.s() / 10, dx = r.s() / 10, dy = r.s() / 10; T.lines.push({ k, h, x0: x, z0: -y, x1: x + dx, z1: -y - dy }); } }
  T.pts = {}; if (S[50]) { const r = R(50); for (let i = 0; i < S[50].n; i++) { const k = r.u(), n = r.u(), a = new Float32Array(n * 4); let x = 0, y = 0; for (let v = 0; v < n; v++) { x += r.s(); y += r.s(); a[v * 4] = x / 10; a[v * 4 + 1] = -y / 10; } for (let v = 0; v < n; v++) a[v * 4 + 2] = r.b[r.p++] / 256 * Math.PI * 2; for (let v = 0; v < n; v++) a[v * 4 + 3] = r.b[r.p++]; T.pts[k] = a; } }
  T.shops = []; if (S[51]) { const r = R(51); let b = 0; for (let i = 0; i < S[51].n; i++) { b += r.u(); const e = r.u(), t = r.u() / 255, k = r.u(), lv = r.u(), m = r.u(); T.shops.push({ b, e, t, k, lv, name: m ? N[m - 1] : '' }); } }
  T.loose = []; if (S[52]) { const r = R(52); for (let i = 0; i < S[52].n; i++) { const x = r.u() / 10, y = r.u() / 10, k = r.u(), m = r.u(); T.loose.push({ x, z: -y, k, name: m ? N[m - 1] : '' }); } }
  T.addr = []; if (S[53]) { const r = R(53); for (let i = 0; i < S[53].n; i++) { const x = r.u() / 10, y = r.u() / 10, n = N[r.u()], b = r.u(); T.addr.push({ x, z: -y, n, b }); } }
  T.parks = []; if (S[54]) { const r = R(54); for (let i = 0; i < S[54].n; i++) { const x = r.u() / 10, y = r.u() / 10; T.parks.push({ x, z: -y, n: N[r.u()] }); } }
  return T;
}
export function ground(H, x, z) { const fx = Math.min(Math.max(x / 10, 0), 99.999), fy = Math.min(Math.max(-z / 10, 0), 99.999), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, k = j * 101 + i, a = H[k], b = H[k + 1], c = H[k + 101], d = H[k + 102]; return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); } // matches the terrain triangles exactly
