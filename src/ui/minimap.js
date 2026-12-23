// The survey map: walls appear once they have been seen, people only while they give themselves away.
import { clamp, TAU } from '../core/math.js';

const K = 10; // map pixels per metre
export class Minimap {
  constructor(G, canvas) { this.g = G; this.cv = canvas; this.cx = canvas.getContext('2d'); this.t = 0; this.rt = 0; this.range = 13; G.on('npcshot', (e) => this.ping(e.a, 2.6)); G.on('bark', (e) => this.ping(e.a, 1.6)); G.on('hollow', (e) => e.kind !== 'groan' && this.ping(e.a, 1.4)); G.on('fleshhit', (e) => this.ping(e.a, 1.6)); }
  ping(a, t) { if (!a || a.team === 'ally') return; a.blipT = this.g.time; a.blipD = t; a.bx = a.x; a.bz = a.z; }
  onLevel(L) {
    const o = this.off || (this.off = document.createElement('canvas')); o.width = Math.ceil(L.W * K); o.height = Math.ceil(L.D * K); this.ox = o.getContext('2d'); this.L = L; this.seen = new Uint8Array(L.boxes.length); this.cells = new Uint8Array(L.nx * L.nz); this.kit = new Set(); this.rt = 0;
    this.walls = []; L.boxes.forEach((b, i) => { const q = b.b; if (b.kind === 'lintel' || q[4] < 0.5 || q[1] > 1.2) return; this.walls.push([i, q[0], q[2], q[3], q[5], q[4] < 1.6 ? 0.42 : 0.95]); });
  }
  reveal() {
    const P = this.g.player, L = this.L, x = P.x, z = P.z, y = Math.min(1.5, P.y + P.eyeH), c = this.ox, R = 11; if (!L) return; c.fillStyle = 'rgba(243,236,219,0.095)'; const cs = L.cs, n = Math.ceil(R / cs), ci = Math.floor(x / cs), cj = Math.floor(z / cs);
    for (let j = Math.max(0, cj - n); j <= Math.min(L.nz - 1, cj + n); j++) for (let i = Math.max(0, ci - n); i <= Math.min(L.nx - 1, ci + n); i++) { const k = j * L.nx + i; if (this.cells[k]) continue; const px = (i + 0.5) * cs, pz = (j + 0.5) * cs; if (Math.hypot(px - x, pz - z) > R || !L.los(x, y, z, px, 1.4, pz)) continue; this.cells[k] = 1; c.fillRect(i * cs * K, j * cs * K, cs * K + 0.6, cs * K + 0.6); }
    for (const w of this.walls) { if (this.seen[w[0]]) continue; const qx = clamp(x, w[1], w[3]), qz = clamp(z, w[2], w[4]), d = Math.hypot(qx - x, qz - z); if (d > R) continue; const f = Math.max(0, 1 - 0.07 / Math.max(d, 0.08)); let ok = d < 0.5 || L.los(x, y, z, x + (qx - x) * f, 1.4, z + (qz - z) * f); if (!ok) { const mx = (w[1] + w[3]) / 2, mz = (w[2] + w[4]) / 2, g = Math.max(0, 1 - 0.16 / Math.hypot(mx - x, mz - z)); ok = L.los(x, y, z, x + (mx - x) * g, 1.4, z + (mz - z) * g); } if (!ok) continue; this.seen[w[0]] = 1; c.fillStyle = `rgba(243,236,219,${w[5]})`; const a = Math.max(1.6, (w[3] - w[1]) * K), b = Math.max(1.6, (w[4] - w[2]) * K); c.fillRect(((w[1] + w[3]) / 2) * K - a / 2, ((w[2] + w[4]) / 2) * K - b / 2, a, b); }
    for (const i of this.g.use.items) if (i.kind && !this.kit.has(i) && Math.hypot(i.x - x, i.z - z) < 12 && L.los(x, y, z, i.x, 0.9, i.z)) this.kit.add(i);
  }
  frame(dt) {
    const G = this.g, P = G.player, L = this.L; if (!L || G.world.level !== L) return; this.rt -= dt; if (this.rt <= 0) { this.rt = 0.16; this.reveal(); for (const a of G.actors.enemies) if (a.dist(P) < 26 && G.actors.clear(P.x, P.y + P.eyeH, P.z, a.x, a.eye - 0.2, a.z)) this.ping(a, 0.9); }
    this.t -= dt; if (this.t > 0) return; this.t = 1 / 20; const cv = this.cv, w = Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1)); if (!w) return; if (cv.width !== w) cv.width = cv.height = w; const c = this.cx, h = w / 2, r = h - 2, s = r / this.range, dark = G.world.lights ? G.world.lights.blackout : 0;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, w); c.save(); c.beginPath(); c.arc(h, h, r, 0, TAU); c.clip(); c.fillStyle = 'rgba(10,9,7,0.46)'; c.fillRect(0, 0, w, w);
    c.translate(h, h); c.fillStyle = 'rgba(243,236,219,0.055)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, -Math.PI / 2 - 0.78, -Math.PI / 2 + 0.78); c.fill(); c.rotate(P.yaw); c.globalAlpha = 0.86 - 0.4 * dark * (0.6 + 0.4 * Math.random()); c.imageSmoothingEnabled = true; c.drawImage(this.off, (-P.x * s), (-P.z * s), (this.off.width / K) * s, (this.off.height / K) * s); c.globalAlpha = 1;
    const at = (x, z) => [(x - P.x) * s, (z - P.z) * s], dot = (x, z, q, col, al = 1) => { const [a, b] = at(x, z); c.globalAlpha = al; c.fillStyle = col; c.beginPath(); c.arc(a, b, q * (w / 190), 0, TAU); c.fill(); };
    for (const i of this.kit) { if (!G.use.items.has(i)) { this.kit.delete(i); continue; } const [a, b] = at(i.x, i.z), q = w / 95; c.globalAlpha = 0.9; c.strokeStyle = '#a9e08c'; c.lineWidth = w / 190; c.strokeRect(a - q / 2, b - q / 2, q, q); }
    for (const a of G.actors.list) { if (a.team === 'ally') { dot(a.x, a.z, 3.4, '#a9e08c'); continue; } const age = G.time - (a.blipT ?? -99), D = a.blipD || 1; if (age < D) dot(a.bx, a.bz, a.T.boss ? 5 : 3.5, '#ff4b38', clamp(1.6 - (age / D) * 1.6)); }
    if (G.run) for (const m of G.run.markers) { let [a, b] = at(m.x, m.z); const d = Math.hypot(a, b), lim = r - w / 26; if (d > lim) { a *= lim / d; b *= lim / d; } const q = w / 42; c.globalAlpha = 1; c.fillStyle = m.kind === 'foe' ? '#ff4b38' : m.kind === 'exit' ? '#c4e8ff' : '#ffcf5c'; c.save(); c.translate(a, b); c.rotate(-P.yaw + Math.PI / 4); c.fillRect(-q / 2, -q / 2, q, q); c.restore(); }
    c.restore(); c.save(); c.translate(h, h); const q = w / 26; c.fillStyle = '#f3ecdb'; c.beginPath(); c.moveTo(0, -q); c.lineTo(q * 0.7, q * 0.8); c.lineTo(0, q * 0.42); c.lineTo(-q * 0.7, q * 0.8); c.closePath(); c.fill(); c.strokeStyle = 'rgba(243,236,219,0.34)'; c.lineWidth = w / 170; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.rotate(P.yaw); c.fillStyle = '#ffcf5c'; c.fillRect(-w / 170, -r, w / 85, w / 30); c.restore();
  }
}
