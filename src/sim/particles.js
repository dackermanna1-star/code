// CPU-simulated billboards: dust puffs, smoke, fireballs, flames and sparks. Drawn from two instanced streams
// (lit/soft ones sorted back to front at half resolution, sparks at full resolution).
import { gl } from '../engine/gl.js';
import { Rng, clamp } from '../engine/math.js';
import { G } from '../world/plan.js';
import { floorUnder } from './debris.js';
const MAX = 3072, K = 20, p = new Float32Array(MAX * K); let n = 0; const r = new Rng(31);
// layout: 0-2 pos 3-5 vel 6 size 7 grow 8 rot 9 vrot 10 age 11 life 12 type 13-15 rgb 16 alpha 17 heat 18 drag 19 rise
export const Parts = { vel: null, get count() { return n; }, flames: 0, scale: 1, sparks: 0 };
const buf = new Float32Array((MAX + 800) * 12), sbuf = new Float32Array(MAX * 12); let vao, vb; const key = new Float32Array(MAX + 800), ord = new Uint16Array(MAX + 800), tmp = new Float32Array((MAX + 800) * 12);
export const flame = new Float32Array(800 * 12); let fn_ = 0;
export function initParticles() { vao = gl.createVertexArray(); vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.STREAM_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(2 + i, 1); } gl.bindVertexArray(null); }
export const resetParticles = () => { n = 0; fn_ = 0; };
function add(type, x, y, z, vx, vy, vz, size, grow, life, c, a, heat, drag, rise) {
  let i = n; if (n >= MAX) { i = (r.f() * MAX) | 0; } else n++; const o = i * K; p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = vx; p[o + 4] = vy; p[o + 5] = vz; p[o + 6] = size; p[o + 7] = grow; p[o + 8] = r.r(0, 6.28); p[o + 9] = r.r(-.5, .5); p[o + 10] = 0; p[o + 11] = life; p[o + 12] = type; p[o + 13] = c[0]; p[o + 14] = c[1]; p[o + 15] = c[2]; p[o + 16] = a; p[o + 17] = heat; p[o + 18] = drag; p[o + 19] = rise;
}
/** Burst of lit dust. dir = preferred direction, amt = number of puffs, sz = radius in metres */
export function dust(x, y, z, dir, amt, c, sz, spd = 1.6, a = .55, life = 1) { const m = Math.ceil(amt * Parts.scale); for (let i = 0; i < m; i++) { const q = r.r(.25, 1) * spd; add(1, x + r.r(-.5, .5) * sz * .6, y + r.r(-.5, .5) * sz * .6, z + r.r(-.5, .5) * sz * .6, dir[0] * q + r.r(-.5, .5) * spd, dir[1] * q + r.r(-.3, .5) * spd, dir[2] * q + r.r(-.5, .5) * spd, sz * r.r(.45, 1), sz * r.r(.7, 1.6), r.r(1.3, 3.2) * life, c, a * r.r(.5, 1), 0, 2.6, -.05); } }
export function smoke(x, y, z, sz, dark, a = .5, life = 3, rise = .9) { const g = r.r(.7, 1.2) * dark; add(3, x + r.r(-.1, .1), y, z + r.r(-.1, .1), r.r(-.15, .15), r.r(.5, 1.1) * rise, r.r(-.15, .15), sz * r.r(.7, 1.1), sz * r.r(.7, 1.3), life * r.r(.7, 1.3), [g, g * .97, g * .94], a, 0, .8, rise); }
export function fireball(x, y, z, sz) { const m = Math.ceil(9 * Parts.scale); for (let i = 0; i < m; i++) { const d = [r.r(-1, 1), r.r(-.35, 1), r.r(-1, 1)], l = Math.hypot(...d) || 1, v = r.r(.5, 4) * sz; add(2, x + d[0] / l * sz * .15, y + d[1] / l * sz * .15, z + d[2] / l * sz * .15, d[0] / l * v, d[1] / l * v + .5, d[2] / l * v, sz * r.r(.55, 1), sz * r.r(.5, 1.0), r.r(1.1, 2.3), [.20, .185, .17], .95, r.r(.8, 1.25), 3.6, .7); } }
export function spark(x, y, z, vx, vy, vz, c = [1, .55, .16], e = 14, life = .6, size = .006) { add(4, x, y, z, vx, vy, vz, size, 0, life * r.r(.4, 1.2), c, e, 0, .5, 0); }
export function ember(x, y, z, vx = 0, vy = 1, vz = 0) { add(5, x, y, z, vx + r.r(-.4, .4), vy + r.r(0, .8), vz + r.r(-.4, .4), r.r(.003, .007), 0, r.r(1.5, 5), [1, .36, .07], r.r(5, 14), 0, 1.4, 1); }
export function ash(x, y, z) { add(6, x, y, z, r.r(-.3, .3), r.r(.5, 1.5), r.r(-.3, .3), r.r(.004, .010), 0, r.r(4, 9), [.03, .03, .03], 1, 0, 1.8, .6); }
/** A drop of water: falls, bursts on the floor. */
export function water(x, y, z, vx, vy, vz, s) { add(7, x, y, z, vx, vy, vz, s, 0, 1.7, [.72, .78, .82], .42, 0, .25, 0); }
/** Flames are re-submitted every frame by the fire system. */
export function flameQuad(x, y, z, size, rot, frame, c, a) { if (fn_ >= 800) return; const o = fn_++ * 12; flame[o] = x; flame[o + 1] = y; flame[o + 2] = z; flame[o + 3] = size; flame[o + 4] = rot; flame[o + 5] = frame; flame[o + 6] = frame * .11; flame[o + 7] = 0; flame[o + 8] = c[0]; flame[o + 9] = c[1]; flame[o + 10] = c[2]; flame[o + 11] = a; }
export function beginFlames() { fn_ = 0; }
export function stepParticles(dt) {
  const V = Parts.vel; let sp = 0;
  for (let i = 0; i < n; i++) {
    const o = i * K, ty = p[o + 12]; p[o + 10] += dt; if (p[o + 10] >= p[o + 11]) { n--; if (i !== n) p.copyWithin(o, n * K, n * K + K); i--; continue; } const d = Math.exp(-p[o + 18] * dt); let ax = 0, ay = 0, az = 0;
    if (ty === 7) { p[o + 4] -= 9.81 * dt; const X = p[o], Y = p[o + 1], Z = p[o + 2], f = floorUnder(X, Y, Z); if (Y + p[o + 4] * dt < f + .01) { const s = p[o + 6]; if (s > .004 && n < MAX - 200) { p[o + 1] = f + .015; p[o + 3] = p[o + 3] * .3 + r.r(-.7, .7); p[o + 5] = p[o + 5] * .3 + r.r(-.7, .7); p[o + 4] = r.r(.5, 1.5); p[o + 6] = s * .5; p[o + 7] = 0; p[o + 10] = 0; p[o + 11] = .22; } else p[o + 11] = p[o + 10]; } p[o] += p[o + 3] * dt; p[o + 1] += p[o + 4] * dt; p[o + 2] += p[o + 5] * dt; p[o + 6] += p[o + 7] * dt; continue; }
    if (V && ty !== 4) { const gx = ((p[o] - G.ox) * 2) | 0, gy = ((p[o + 1] - G.oy) / .56) | 0, gz = ((p[o + 2] - G.oz) * 2) | 0; if (gx >= 0 && gy >= 0 && gz >= 0 && gx < G.nx && gy < G.ny && gz < G.nz) { const c = (gx + G.nx * (gy + G.ny * gz)) * 3; ax = V[c] / 24; ay = V[c + 1] / 24; az = V[c + 2] / 24; } }
    p[o + 3] = ax + (p[o + 3] - ax) * d; p[o + 4] = ay + p[o + 19] * .5 + (p[o + 4] - ay - p[o + 19] * .5) * d; p[o + 5] = az + (p[o + 5] - az) * d;
    if (ty === 4) { p[o + 4] -= 9.8 * dt; if (p[o + 4] < 0) { const f = floorUnder(p[o], p[o + 1], p[o + 2]); if (p[o + 1] + p[o + 4] * dt < f) { p[o + 1] = f; p[o + 4] *= -.42; p[o + 3] *= .6; p[o + 5] *= .6; } } } else if (ty >= 5) { p[o + 3] += r.r(-1, 1) * dt * 5; p[o + 5] += r.r(-1, 1) * dt * 5; p[o + 4] += r.r(-1, 1) * dt * 4 - (ty === 6 && p[o + 10] > 2 ? dt * .9 : 0); }
    p[o] += p[o + 3] * dt; p[o + 1] += p[o + 4] * dt; p[o + 2] += p[o + 5] * dt; p[o + 6] += p[o + 7] * dt * Math.exp(-p[o + 10] * 1.3) * 1.6; p[o + 8] += p[o + 9] * dt; if (ty >= 4) sp++;
  } Parts.sparks = sp;
}
/** Fills and uploads the sorted stream; returns number of soft sprites. */
export function drawSoft(cx, cy, cz, fx, fy, fz) {
  let m = 0; const put = (d) => { key[m] = d; ord[m] = m; m++; };
  for (let i = 0; i < n; i++) { const o = i * K, ty = p[o + 12]; if (ty >= 4 && ty !== 7) continue; const q = p[o] - cx, s = p[o + 1] - cy, t = p[o + 2] - cz, d = q * fx + s * fy + t * fz; if (d < -.5) continue; const k = p[o + 10] / p[o + 11], w = m * 12; buf[w] = p[o]; buf[w + 1] = p[o + 1]; buf[w + 2] = p[o + 2]; buf[w + 3] = p[o + 6]; buf[w + 4] = p[o + 8]; buf[w + 5] = ty === 2 ? 2 + 61 * Math.pow(k, .8) : 3 + 60 * Math.pow(k, .55); buf[w + 6] = p[o + 17] * (1 - k * .5); buf[w + 7] = ty; buf[w + 8] = p[o + 13]; buf[w + 9] = p[o + 14]; buf[w + 10] = p[o + 15]; buf[w + 11] = p[o + 16] * Math.min(1, k * 9 + (ty === 2 ? .6 : .15)) * (1 - clamp((k - .35) / .65, 0, 1) ** 1.5); if (ty === 7) { buf[w + 4] = p[o + 4]; buf[w + 5] = p[o + 5]; buf[w + 7] = 8; buf[w + 11] = p[o + 3]; } put(d); }
  for (let i = 0; i < fn_; i++) { const o = i * 12, d = (flame[o] - cx) * fx + (flame[o + 1] - cy) * fy + (flame[o + 2] - cz) * fz; if (d < -.5) continue; buf.set(flame.subarray(o, o + 12), m * 12); put(d); }
  if (!m) return 0; const s = ord.subarray(0, m).sort((a, b) => key[b] - key[a]); for (let i = 0; i < m; i++) tmp.set(buf.subarray(s[i] * 12, s[i] * 12 + 12), i * 12); up(tmp, m); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m); return m;
}
export function drawFlamesOnly() { if (!fn_) return 0; up(flame, fn_); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, fn_); return fn_; }
export function drawSparks() { let m = 0; for (let i = 0; i < n && m < MAX; i++) { const o = i * K; if (p[o + 12] < 4 || p[o + 12] === 7) continue; const k = 1 - p[o + 10] / p[o + 11], w = m++ * 12, e = p[o + 16] * k * (p[o + 12] === 5 ? .6 + .4 * Math.sin(p[o + 10] * 23 + i) : 1); sbuf[w] = p[o]; sbuf[w + 1] = p[o + 1]; sbuf[w + 2] = p[o + 2]; sbuf[w + 3] = p[o + 6]; sbuf[w + 4] = p[o + 4]; sbuf[w + 5] = p[o + 5]; sbuf[w + 6] = 0; sbuf[w + 7] = 4; sbuf[w + 8] = p[o + 13] * e; sbuf[w + 9] = p[o + 14] * e; sbuf[w + 10] = p[o + 15] * e; sbuf[w + 11] = p[o + 3]; } if (!m) return 0; up(sbuf, m); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m); return m; }
function up(d, m) { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.STREAM_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, m * 12); }
