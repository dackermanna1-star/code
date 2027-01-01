// Gas solver on the building lattice: staggered velocities, buoyancy, pressure projection and conservative transport
// of smoke, dust and heat. Every face flux is scaled by how open that face is, so smoke pools under ceilings,
// pours through doorways, climbs the stairwell and escapes through broken windows and walls.
let nx, ny, nz, N, O, S, D, T, P, DV, U, Vv, Ww, ST, act = false, src = [], cont = [], last = 0, pool = [], idle = 0; const GN = 53 * 36 * 31; const gi = (i, j, k) => i + 53 * (j + 36 * k);
onmessage = e => {
  const m = e.data; if (m.t === 'init') { ({ nx, ny, nz } = m.g); N = GN; [S, D, T, P, DV, U, Vv, Ww, ST] = Array.from({ length: 9 }, () => new Float32Array(N)); }
  if (m.t === 'grid') { O = m.air.map(a => { const f = new Float32Array(N); for (let i = 0; i < N; i++) f[i] = a[i] / 255 < .01 ? 0 : a[i] / 255; return f; }); idle = 0; }
  if (m.t === 'src') { src.push(...m.s); idle = 0; } if (m.t === 'cont') { cont = m.s; if (cont.length) idle = 0; } if (m.t === 'free') pool.push(m.b); if (m.t === 'reset') { for (const a of [S, D, T, P, U, Vv, Ww, ST]) a.fill(0); idle = 0; }
  if (!act && O) { act = true; last = performance.now(); tick(); }
};
const H = .5, IH = 2;
function add(q, dt) { // q: [x,y,z,r,smoke,dust,heat,push]
  const gx = (q[0] + 2) / .5, gy = (q[1] + 2.8) / .56, gz = (q[2] + 2) / .5, r = Math.max(.6, q[3] * 2); let w = 0; const L = []; for (let k = Math.max(0, Math.floor(gz - r)); k <= Math.min(nz - 1, gz + r); k++) for (let j = Math.max(0, Math.floor(gy - r)); j <= Math.min(ny - 1, gy + r); j++) for (let i = Math.max(0, Math.floor(gx - r)); i <= Math.min(nx - 1, gx + r); i++) { const d = Math.hypot(i + .5 - gx, j + .5 - gy, k + .5 - gz) / (r + .3); if (d < 1) { const f = 1 - d * d; L.push(gi(i, j, k), f); w += f; } }
  if (!w) return; for (let i = 0; i < L.length; i += 2) { const c = L[i], f = L[i + 1] / w; S[c] = Math.min(4, S[c] + q[4] * f * dt); D[c] = Math.min(4, D[c] + q[5] * f * dt); T[c] = Math.min(12, T[c] + q[6] * f * dt); DV[c] += q[7] * L[i + 1]; }
}
function step(dt) {
  DV.fill(0); for (const q of src) add(q, 1); src.length = 0; for (const q of cont) add(q, dt); const [Ox, Oy, Oz] = O;
  const dmp = Math.exp(-dt * .55);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const f = gi(i, j, k); U[f] *= i ? (Ox[f] > 0 ? dmp : 0) : .9; Ww[f] *= k ? (Oz[f] > 0 ? dmp : 0) : .9; if (j && Oy[f] > 0) { const b = f - 53; Vv[f] = Vv[f] * dmp + dt * (1.9 * (T[f] + T[b]) * .5 - .10 * (D[f] + D[b])); } else if (j) Vv[f] = 0; }
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = gi(i, j, k); DV[c] = DV[c] - (U[c + 1] * Ox[c + 1] - U[c] * Ox[c] + Vv[c + 53] * Oy[c + 53] - Vv[c] * Oy[c] + Ww[c + 1908] * Oz[c + 1908] - Ww[c] * Oz[c]); }
  for (let it = 0; it < 14; it++) for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = (j + k + it) & 1; i < nx; i += 2) { const c = gi(i, j, k), a = Ox[c], b = Ox[c + 1], d = Oy[c], e = Oy[c + 53], f = Oz[c], g = Oz[c + 1908], s = a + b + d + e + f + g; if (s < .02) { P[c] = 0; continue; } const p = (DV[c] + (i ? a * P[c - 1] : 0) + (i < nx - 1 ? b * P[c + 1] : 0) + (j ? d * P[c - 53] : 0) + (j < ny - 1 ? e * P[c + 53] : 0) + (k ? f * P[c - 1908] : 0) + (k < nz - 1 ? g * P[c + 1908] : 0)) / s; P[c] += (p - P[c]) * 1.55; }
  const lim = .92 * H / dt; const cl = v => v > lim ? lim : v < -lim ? -lim : v;
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const c = gi(i, j, k), p = i < nx && j < ny && k < nz ? P[c] : 0; if (j < ny && k < nz && Ox[c] > 0) U[c] = cl(U[c] - (p - (i ? P[c - 1] : 0))); if (i < nx && k < nz && Oy[c] > 0) Vv[c] = cl(Vv[c] - (p - (j ? P[c - 53] : 0))); if (i < nx && j < ny && Oz[c] > 0) Ww[c] = cl(Ww[c] - (p - (k ? P[c - 1908] : 0))); }
  const q = dt * IH * .34, df = .018; let tot = 0;
  for (const A of [S, D, T]) { const B = DV; B.set(A); const fl = (a, b, v) => { const f = v * q * (v > 0 ? A[a] : A[b]); B[a] -= f; B[b] += f; };
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = gi(i, j, k); const ox = Ox[c], oy = Oy[c], oz = Oz[c]; if (i) { if (ox > 0) { fl(c - 1, c, U[c] * ox); const f = (A[c - 1] - A[c]) * df * ox; B[c - 1] -= f; B[c] += f; } } else B[c] *= .8; if (j) { if (oy > 0) { fl(c - 53, c, Vv[c] * oy); const f = (A[c - 53] - A[c]) * df * oy; B[c - 53] -= f; B[c] += f; } } if (k) { if (oz > 0) { fl(c - 1908, c, Ww[c] * oz); const f = (A[c - 1908] - A[c]) * df * oz; B[c - 1908] -= f; B[c] += f; } } else B[c] *= .8; if (i === nx - 1 || k === nz - 1 || j === ny - 1) B[c] *= .8; }
    A.set(B); }
  const sk = Math.exp(-dt * .012), dk = Math.exp(-dt * .075), tk = Math.exp(-dt * .42), vs = dt * .10 / .56;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = gi(i, j, k); let s = S[c], d = D[c]; if (s < 0) s = 0; if (d < 0) d = 0; S[c] = s * sk; T[c] = Math.max(0, T[c]) * tk; if (d > 1e-4) { const f = d * vs; if (Oy[c] > .5 && j) { D[c - 53] += f; } else ST[c] = Math.min(1, ST[c] + f * 1.5); d -= f; ST[c] = Math.min(1, ST[c] + d * dt * .010); } D[c] = d * dk; tot += s + d; }
  return tot;
}
function tick() {
  const now = performance.now(), dt = Math.min(.066, Math.max(.03, (now - last) / 1000)); last = now; let tot = 0; for (let i = 0; i < 2; i++) tot = step(dt * .5); idle = tot < .25 && !cont.length ? idle + 1 : 0;
  const b = pool.pop() || { c: new Uint8Array(nx * ny * nz * 4), v: new Int8Array(nx * ny * nz * 3) }; let o = 0, w = 0; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = gi(i, j, k); b.c[o++] = Math.min(255, Math.sqrt(S[c] / 3) * 255); b.c[o++] = Math.min(255, Math.sqrt(D[c] / 3) * 255); b.c[o++] = Math.min(255, T[c] * 50); b.c[o++] = ST[c] * 255; const e = v => v > 127 ? 127 : v < -127 ? -127 : v; b.v[w++] = e((U[c] + U[c + 1]) * 12); b.v[w++] = e((Vv[c] + Vv[c + 53]) * 12); b.v[w++] = e((Ww[c] + Ww[c + 1908]) * 12); }
  postMessage({ t: 'air', b, tot, ms: performance.now() - now }, [b.c.buffer, b.v.buffer]); if (idle > 8) { act = false; return; } setTimeout(tick, Math.max(8, 48 - (performance.now() - now)));
}
