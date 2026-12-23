// Plates, notices and stencils: every text of a level is drawn into one texture when it loads.
// {x, y, z, yaw, w, h, text, style}: z faces along yaw, a few millimetres off the wall.
import * as THREE from 'three';
import { surface } from '../render/surface.js';
import { Geo } from './kit.js';
import { dialFace } from './plant.js';

const text = (c, t, x, y, w, h, font, k = 0.8) => { let s = h * k; c.font = font.replace('$', s); const m = c.measureText(t).width; if (m > w * 0.88) { s *= (w * 0.88) / m; c.font = font.replace('$', s); } c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x + w / 2, y + h * 0.54); };
const SERIF = '700 $px "Playfair Display", Didot, Georgia, serif', SANS = '600 $px "Barlow Condensed", "Helvetica Neue", Arial, sans-serif', STEN = '800 $px "Barlow Condensed", Impact, sans-serif';
// px: pixels per metre; metal: which of the two materials
export const STYLES = {
  brass: { px: 760, metal: 1, draw(c, q, x, y, w, h) { c.fillStyle = '#c8973f'; c.fillRect(x, y, w, h); c.strokeStyle = '#6d4a17'; c.lineWidth = Math.max(2, h * 0.03); c.strokeRect(x + h * 0.09, y + h * 0.09, w - h * 0.18, h - h * 0.18); c.fillStyle = '#1c1206'; text(c, q.text, x, y, w, h, SERIF, 0.62); } },
  office: { px: 700, draw(c, q, x, y, w, h) { c.fillStyle = '#23262a'; c.fillRect(x, y, w, h); c.fillStyle = '#d9d8d0'; text(c, q.text, x, y, w, h, SANS, 0.6); } },
  hazard: { px: 420, draw(c, q, x, y, w, h) { c.fillStyle = '#d8a216'; c.fillRect(x, y, w, h); c.fillStyle = '#16130c'; const b = h * 0.2; for (const v of [y, y + h - b]) { c.save(); c.beginPath(); c.rect(x, v, w, b); c.clip(); for (let u = -b; u < w + b; u += b * 1.6) { c.beginPath(); c.moveTo(x + u, v + b); c.lineTo(x + u + b * 0.8, v + b); c.lineTo(x + u + b * 1.6, v); c.lineTo(x + u + b * 0.8, v); c.fill(); } c.restore(); } text(c, q.text, x, y + b, w, h - 2 * b, STEN, 0.86); } },
  dial: { px: 900, cut: 1, draw(c, q, x, y, w) { c.save(); c.translate(x + w / 2, y + w / 2); dialFace(c, w / 2 - 1, Number(q.text)); c.restore(); } },
  // a typed page, pinned to the wall
  sheet: { px: 700, draw(c, q, x, y, w, h) { c.fillStyle = '#d9d5c8'; c.fillRect(x, y, w, h); const L = String(q.text).split('|'), m = w * 0.08, n = L.length + 2.2, k = (h - m) / n, long = Math.max(8, ...L.map((t) => t.length)), f = Math.min(k * 0.72, (w - 2 * m) / (long * 0.605)); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#17161a'; c.font = `700 ${Math.round(Math.min(k * 1.15, (w - 2 * m) / (String(q.head).length * 0.5)))}px "Barlow Condensed", sans-serif`; c.fillText(q.head || '', x + m, y + m + k * 0.7); c.fillRect(x + m, y + m + k * 1.55, w - 2 * m, Math.max(1, h * 0.004)); c.font = `500 ${Math.max(5, Math.round(f))}px "IBM Plex Mono", monospace`; L.forEach((t, i) => c.fillText(t, x + m, y + m + k * (2.35 + i))); c.fillStyle = '#8e1c14'; c.beginPath(); c.arc(x + w / 2, y + h * 0.022 + 2, Math.max(2, w * 0.012), 0, 7); c.fill(); c.textAlign = 'center'; } },
  notice: { px: 520, draw(c, q, x, y, w, h) { c.fillStyle = '#d6d2c4'; c.fillRect(x, y, w, h); c.fillStyle = q.c || '#8e1c14'; c.fillRect(x, y, w, h * 0.3); c.fillStyle = '#efeadd'; text(c, q.head || 'NOTICE', x, y, w, h * 0.3, STEN, 0.8); c.fillStyle = '#1b1a18'; const L = String(q.text).split('|'), k = (h * 0.66) / L.length; L.forEach((t, i) => text(c, t, x, y + h * 0.32 + k * i, w, k, SANS, 0.72)); } },
  stencil: { px: 300, cut: 1, draw(c, q, x, y, w, h) { c.fillStyle = q.c || '#d9d3bf'; text(c, q.text, x, y, w, h, STEN, 0.95); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < w * h * 0.004; i++) { const a = x + Math.random() * w, b = y + Math.random() * h, r = Math.random() ** 3 * h * 0.05 + 0.6; c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); } c.globalCompositeOperation = 'source-over'; } },
  exit: { px: 420, draw(c, q, x, y, w, h) { c.fillStyle = '#0d5a33'; c.fillRect(x, y, w, h); c.fillStyle = '#e8f3ea'; text(c, q.text, x, y, w, h, STEN, 0.72); } },
};
export function signs(W, list) {
  if (!list || !list.length) return; const G = [new Geo(), new Geo()], seen = new Map(), look = (q) => { const st = STYLES[q.style] || STYLES.brass, px = Math.min(st.px, 200 / q.h, 900 / q.w), w = Math.ceil(q.w * px), h = Math.ceil(q.h * px); return { st, w, h, key: [q.style, q.text, w, h, q.c, q.head].join('|') }; };
  // every different text once, the tall ones first; the sheet grows until all of them fit
  const all = new Map(); for (const q of list) { const l = look(q); if (!all.has(l.key)) all.set(l.key, { q, ...l }); } const order = [...all.values()].sort((a, b) => b.h - a.h); let S = 1024, T = 512, x = 0, y = 0, row = 0; const lay = () => { x = y = row = 0; for (const e of order) { if (x + e.w + 4 > S) { x = 0; y += row; row = 0; } if (y + e.h + 4 > T) return false; seen.set(e.key, [x + 2, y + 2, e.w, e.h]); x += e.w + 4; row = Math.max(row, e.h + 4); } return true; }; while (!lay()) { if (T < S) T *= 2; else S *= 2; if (S > 4096) break; }
  const cv = document.createElement('canvas'); cv.width = S; cv.height = T; const c = cv.getContext('2d'); for (const e of order) { const r = seen.get(e.key); if (!r) continue; c.save(); e.st.draw(c, e.q, r[0], r[1], e.w, e.h); c.restore(); }
  for (const q of list) {
    const { st, key } = look(q), r = seen.get(key); if (!r) continue;
    const g = G[st.metal ? 1 : 0], cs = Math.cos(q.yaw), sn = Math.sin(q.yaw), off = q.off ?? (st.cut ? 0.004 : 0.008), P = (u, v, d) => [q.x + cs * u + sn * d, q.y + v, q.z - sn * u + cs * d], a = q.w / 2, b = q.h / 2, n = g.p.length / 3; g.face(P(-a, -b, off), P(a, -b, off), P(a, b, off), P(-a, b, off)); const U = [r[0] / S, (r[0] + r[2]) / S], V = [1 - (r[1] + r[3]) / T, 1 - r[1] / T]; [[U[0], V[0]], [U[1], V[0]], [U[1], V[1]], [U[0], V[1]]].forEach((t, i) => { g.t[(n + i) * 2] = t[0]; g.t[(n + i) * 2 + 1] = t[1]; });
    if (!st.cut) for (const [A, B] of [[[-a, -b], [a, -b]], [[a, -b], [a, b]], [[a, b], [-a, b]], [[-a, b], [-a, -b]]]) { const m = g.p.length / 3; g.face(P(A[0], A[1], 0), P(B[0], B[1], 0), P(B[0], B[1], off), P(A[0], A[1], off)); for (let i = 0; i < 4; i++) { g.t[(m + i) * 2] = (r[0] + 3) / S; g.t[(m + i) * 2 + 1] = 1 - (r[1] + 3) / T; } }
  }
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  G.forEach((g, m) => { if (!g.i.length) return; W.mesh(new THREE.Mesh(g.build(), surface({ name: 'signs', map: t, metal: m ? 0.9 : 0, rough: m ? [0, 0.3] : [0, 0.55], defines: { ALPHATEST: 1 }, code: { fsurf: 'float sk = texture(uMasks, vP.xy * 1.9 + vP.z * 1.9).g; rough += 0.3 * sk; alb *= 1.0 - 0.3 * sk;' } }))); });
}
