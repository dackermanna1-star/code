// "Bits": thousands of tiny fragments (plaster flakes, grit, splinters, glass crumbs). They use a compact CPU
// integrator that collides with the world lattice, then freeze in place and stay until their support is destroyed.
import { gl } from '../engine/gl.js';
import { W, slabSolid, roomAt } from '../world/world.js';
import { H, LEVELS, BX, BZ, GROUND, gi } from '../world/plan.js';
import { Rng } from '../engine/math.js';

export const BMAX = 16384; const STR = 28;
const buf = new ArrayBuffer(BMAX * STR), F = new Float32Array(buf), S16 = new Int16Array(buf), U8 = new Uint8Array(buf);
const V = new Float32Array(BMAX * 3), A = new Float32Array(BMAX * 4), Qt = new Float32Array(BMAX * 4), st = new Uint8Array(BMAX), age = new Float32Array(BMAX), bl = new Uint8Array(BMAX / 256);
let head = 0, count = 0, vb = null, vao = null; const active = []; const r = new Rng(9);
export const Bits = { get active() { return active.length; }, get count() { return count; }, limit: 2600, stairs: null, tops: null };
export function initBits() {
  vao = gl.createVertexArray(); gl.bindVertexArray(vao); vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  for (const [l, n, t, no, o] of [[2, 4, gl.FLOAT, false, 0], [3, 4, gl.SHORT, true, 16], [4, 4, gl.UNSIGNED_BYTE, true, 24]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, no, STR, o); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null);
}
export function resetBits() { head = count = 0; active.length = 0; st.fill(0); bl.fill(1); new Uint8Array(buf).fill(0); }
/** shape: 0 chunk 1 flake 2 splinter 3 glass 4 metal/misc */
export function bit(x, y, z, vx, vy, vz, size, c, shape) {
  const i = head; head = (head + 1) % BMAX; if (count < BMAX) count++; // ring: oldest settled crumbs are recycled only after 16k newer ones
  const o = i * 7; F[o] = x; F[o + 1] = y; F[o + 2] = z; F[o + 3] = size; const q = i * 4; Qt[q] = r.r(-1, 1); Qt[q + 1] = r.r(-1, 1); Qt[q + 2] = r.r(-1, 1); Qt[q + 3] = r.r(-1, 1); const n = 1 / (Math.hypot(Qt[q], Qt[q + 1], Qt[q + 2], Qt[q + 3]) || 1); for (let k = 0; k < 4; k++) S16[i * 14 + 8 + k] = (Qt[q + k] *= n) * 32767;
  V[i * 3] = vx; V[i * 3 + 1] = vy; V[i * 3 + 2] = vz; const w = 14; A[q] = r.r(-w, w); A[q + 1] = r.r(-w, w); A[q + 2] = r.r(-w, w); const b = i * STR + 24, t = .8 + r.f() * .4; U8[b] = Math.sqrt(Math.min(1, c[0] * t)) * 255; U8[b + 1] = Math.sqrt(Math.min(1, c[1] * t)) * 255; U8[b + 2] = Math.sqrt(Math.min(1, c[2] * t)) * 255; U8[b + 3] = shape;
  age[i] = 0; bl[i >> 8] = 1; if (!st[i]) active.push(i); st[i] = 1;
}
/** Re-activates settled bits inside a box (their support may be gone). */
export function wakeBits(x0, y0, z0, x1, y1, z1, kick = 0) { for (let i = 0, o = 0; i < count; i++, o += 7) { if (st[i]) continue; const x = F[o], y = F[o + 1], z = F[o + 2]; if (x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1) { st[i] = 1; age[i] = 0; active.push(i); if (kick) { V[i * 3] += r.r(-1, 1) * kick; V[i * 3 + 1] += r.r(0, 1) * kick; V[i * 3 + 2] += r.r(-1, 1) * kick; } } } }
/** [settled crumbs, glass crumbs] around a foot position. */
Bits.near = (x, y, z, R) => { let n = 0, g = 0; for (let i = 0, o = 0; i < count; i++, o += 7) { const a = F[o] - x, b = F[o + 2] - z; if (a * a + b * b < R * R && Math.abs(F[o + 1] - y) < .14) { n++; if (U8[i * STR + 27] === 3) g++; } } return [n, g]; };
const wallHit = (x, y, z, ax) => { const g = ax ? gi(Math.floor(x * 2) + 4, Math.floor((y + 2.8) / .56), Math.round(z * 2) + 4) : gi(Math.round(x * 2) + 4, Math.floor((y + 2.8) / .56), Math.floor(z * 2) + 4); const p = W.wallAt[ax][g]; if (!(p >= 0)) return null; const q = W.panels[p]; const u = (ax ? x : z) - q.a0; return q.solid(u, y - q.y0) ? q : null; };
export const floorUnder = (x, y, z) => { // highest support at or below y
  if (x < 0 || z < 0 || x > BX || z > BZ) return GROUND; let best = -99; const l0 = Math.min(LEVELS, Math.floor((y + .05) / H));
  if (x > 9.6 && x < 12.4 && z > 7 && Bits.stairs) { const s = Bits.stairs(x, y, z); if (s > best) best = s; }
  for (let l = l0; l >= -1; l--) if (l === -1 || slabSolid(l, x, z)) { best = Math.max(best, l * H); break; } return best;
};
export function stepBits(dt, hit) {
  const g = -9.81 * dt; let n = 0;
  for (let a = 0; a < active.length; a++) {
    const i = active[a], o = i * 7, v = i * 3, q = i * 4; if (!st[i]) continue; let x = F[o], y = F[o + 1], z = F[o + 2]; const s = F[o + 3], sh = U8[i * STR + 27]; age[i] += dt; const dr = 1 / (1 + dt * (sh === 1 ? 1.6 : sh === 3 ? .4 : .25) * (1 + .01 / s)); V[v] *= dr; V[v + 1] = V[v + 1] * dr + g; V[v + 2] *= dr;
    let nx = x + V[v] * dt, ny = y + V[v + 1] * dt, nz = z + V[v + 2] * dt, ground = false; const rad = s * (sh === 1 || sh === 3 ? .2 : .55);
    if (nx > -.3 && nx < BX + .3 && nz > -.3 && nz < BZ + .3 && ny < 14.6) {
      const Lx = Math.round(nx * 2) / 2, dx = nx - Lx, p = (x - Lx) * V[v] < 0 && Math.abs(dx) < .2 + rad ? wallHit(Lx, ny, nz, 0) : null; if (p) { const h = p.T / 2 + rad; if (Math.abs(dx) < h) { nx = Lx + Math.sign(x - Lx || 1) * h; V[v] *= -.28; V[v + 2] *= .8; } }
      const Lz = Math.round(nz * 2) / 2, dz = nz - Lz, p2 = (z - Lz) * V[v + 2] < 0 && Math.abs(dz) < .2 + rad ? wallHit(nx, ny, Lz, 1) : null; if (p2) { const h = p2.T / 2 + rad; if (Math.abs(dz) < h) { nz = Lz + Math.sign(z - Lz || 1) * h; V[v + 2] *= -.28; V[v] *= .8; } }
      const l = Math.ceil((ny - .01) / H), cy = l * H - .2 - rad; if (V[v + 1] > 0 && ny > cy && y <= cy && slabSolid(l, nx, nz)) { ny = cy; V[v + 1] *= -.2; }
    }
    if (V[v + 1] < 0) { let f = floorUnder(nx, y + .02, nz) + rad; if (Bits.tops) { const t = Bits.tops(nx, y + .03, nz) + rad; if (t > f) f = t; } if (ny < f) { ny = f; const imp = -V[v + 1]; if (imp > 1.1 && hit) hit(nx, ny, nz, imp, s, sh); V[v + 1] = imp > .55 ? imp * (sh === 3 ? .22 : .18 + r.f() * .14) : 0; const fr = imp > .55 ? .62 : .78; V[v] *= fr; V[v + 2] *= fr; A[q] *= .6; A[q + 1] *= .7; A[q + 2] *= .6; ground = true; } }
    F[o] = nx; F[o + 1] = ny; F[o + 2] = nz; const wx = A[q] * dt * .5, wy = A[q + 1] * dt * .5, wz = A[q + 2] * dt * .5; let a0 = Qt[q], b0 = Qt[q + 1], c0 = Qt[q + 2], d0 = Qt[q + 3]; let a1 = a0 + wx * d0 + wy * c0 - wz * b0, b1 = b0 + wy * d0 + wz * a0 - wx * c0, c1 = c0 + wz * d0 + wx * b0 - wy * a0, d1 = d0 - wx * a0 - wy * b0 - wz * c0;
    if (ground && V[v + 1] === 0) { const k = .25; a1 *= 1 - k; c1 *= 1 - k; } // settle flat
    const m = 1 / (Math.sqrt(a1 * a1 + b1 * b1 + c1 * c1 + d1 * d1) || 1); S16[i * 14 + 8] = (Qt[q] = a1 * m) * 32767; S16[i * 14 + 9] = (Qt[q + 1] = b1 * m) * 32767; S16[i * 14 + 10] = (Qt[q + 2] = c1 * m) * 32767; S16[i * 14 + 11] = (Qt[q + 3] = d1 * m) * 32767; bl[i >> 8] = 1;
    if ((ground && V[v] * V[v] + V[v + 2] * V[v + 2] < .0025 && V[v + 1] === 0 && Math.abs(a1) + Math.abs(c1) < .12) || ny < -6 || age[i] > 14) st[i] = 0; else active[n++] = i;
  }
  active.length = n;
}
export function drawBits(prog) { if (!count) return; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); for (let b = 0; b < bl.length; b++) if (bl[b]) { let e = b + 1; while (e < bl.length && bl[e]) e++; gl.bufferSubData(gl.ARRAY_BUFFER, b * 256 * STR, U8, b * 256 * STR, (e - b) * 256 * STR); bl.fill(0, b, e); b = e; } prog.use(); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, count); }
