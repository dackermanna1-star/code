// Small life of the street besides people: pigeons, crows, cats, dogs, umbrellas, bicycles and steam from kitchens.
import { L } from './layers.js';
import { hash2 } from './math.js';
import { SPOT } from './clutter.js';
const MARK = [1, 2, 3], rnd = Math.random;
function cycle(m, o) { // town bicycle with basket and child seat
  const b = (x, y, z, hx, hz, h, c) => { m.c = c; m.p = [255, 0, 0, 0]; m.layer = L.p_white; m.box(x, y, z, hx, hz, h, 1, 0, 7); }, v = o.v ? .5 : 0; m.c = [255, 255, 255]; m.p = [255, 0, 0, 0]; m.layer = L.p_bike; m.face([-.95, 0, .01], [.95, 0, .01], [.95, 1.02, .01], [-.95, 1.02, .01], 0, v + .46, 1, v + .04); m.face([.95, 0, -.01], [-.95, 0, -.01], [-.95, 1.02, -.01], [.95, 1.02, -.01], 1, v + .46, 0, v + .04);
  b(.45, .98, 0, .02, .27, .03, [60, 62, 64]); b(.74, .72, 0, .15, .18, .24, o.basket || [120, 122, 122]); b(-.14, .82, 0, .13, .08, .05, [40, 36, 34]); b(.62, .72, 0, .03, .035, .06, [255, 250, 230]); if (o.seat) { b(-.62, .74, 0, .16, .15, .08, [60, 64, 70]); b(-.76, .82, 0, .03, .15, .42, [60, 64, 70]); if (o.kid) { b(-.6, .84, 0, .09, .12, .32, [240, 190, 70]); b(-.58, 1.17, 0, .085, .08, .17, [226, 184, 152]); b(-.59, 1.27, 0, .11, .1, .12, [70, 130, 190]); } }
}
function bird(m, c, s) { const b = (x, y, z, hx, hz, h, col, part = 0) => { m.c = col; m.p = [255, 0, 0, part]; m.layer = L.p_white; m.box(x * s, y * s, z * s, hx * s, hz * s, h * s, 1, 0, 7); }; b(0, .06, 0, .1, .055, .1, c[0]); b(-.13, .1, 0, .07, .035, .03, c[1]); b(.1, .13, 0, .035, .032, .08, c[2]); b(.15, .155, 0, .022, .01, .016, c[3]); for (const z of [-.03, .03]) b(.01, 0, z, .008, .008, .07, c[3]); for (const k of [-1, 1]) { b(-.01, .13, k * .06, .085, .02, .02, c[1]); b(-.02, .135, k * .17, .07, .11, .012, c[1], 3); } }
function quadruped(m, c, s, tail) { const b = (x, y, z, hx, hz, h, col, part = 0) => { m.c = col; m.p = [255, 0, 0, part]; m.layer = L.p_white; m.box(x * s, y * s, z * s, hx * s, hz * s, h * s, 1, 0, 7); }; b(0, .2, 0, .2, .07, .15, c); b(.25, .3, 0, .075, .065, .13, c); b(.33, .31, 0, .035, .035, .06, [236, 226, 214]); for (const z of [-.045, .045]) { b(.24, .43, z, .02, .018, .05, c); for (const x of [-.15, .15]) b(x, 0, z, .025, .022, .2, x > 0 ? [236, 226, 214] : c); } if (tail === 'up') b(-.24, .3, 0, .018, .018, .26, c); else { b(-.23, .3, 0, .05, .03, .09, c); } }

export class Crowd {
  constructor(build) {
    this.pigeon = build(m => bird(m, [[132, 138, 148], [96, 102, 112], [70, 96, 92], [210, 140, 120]], 1.15), 1600); this.crow = build(m => bird(m, [[24, 24, 28], [18, 18, 22], [26, 26, 30], [34, 34, 36]], 2), 1200); this.cat = build(m => quadruped(m, MARK, .85, 'up'), 1200); this.dog = build(m => quadruped(m, MARK, 1.15, 'curl'), 1000); this.bike = build(m => cycle(m, { v: 0 }), 400);
    this.umbrella = build(m => { m.p = [255, 0, 0, 0]; m.layer = L.p_white; m.c = MARK; m.cyl(.1, 1.86, 0, .56, .03, .24, 8); m.cyl(.1, 1.855, 0, .03, .56, .001, 8); m.c = [70, 72, 76]; m.tube([.1, 1.05, 0], [.1, 2.12, 0], .012, 3); }, 400);
    this.cats = []; this.flocks = new Map(); this.steam = []; this.next = 0; this.t = 0; this.flap = 0;
  }
  gather(W, px, pz, hour, crowd, rain) { // the marked places near the player that belong to animals and kitchens
    this.cats.length = 0; this.steam.length = 0; const day = hour > 5.5 && hour < 18.6, open = hour > 9.5 && hour < 23.2, keep = new Set();
    for (const t of W.tiles.values()) { if (!t.cells) continue; for (const c of t.cells.values()) { const s = c.d && c.d.spots; if (!s || c.dist > 85) continue; for (let i = 0; i < s.length; i += 5) { const kind = s[i + 4]; if (kind < 5 || kind > 8) continue; const x = t.X + s[i], z = t.Z + s[i + 2], d = Math.hypot(x - px, z - pz); if (d > 85) continue; const h = hash2(Math.round(s[i] * 20), Math.round(s[i + 2] * 20)), q = (h % 1000) / 1000, y = s[i + 1], yaw = s[i + 3];
      if (kind === SPOT.steam) { if (open && d < 70) this.steam.push([x, y, z, q]); continue; } if (kind === SPOT.pigeon || kind === SPOT.crow) { if (!day || rain > .3 || q > (kind === SPOT.pigeon ? .8 : .5)) continue; const k = c.k + t.k + i; keep.add(k); if (!this.flocks.has(k)) this.flocks.set(k, { x, y, z, crow: kind === SPOT.crow, fly: 0, birds: Array.from({ length: kind === SPOT.crow ? 1 + (h >>> 4 & 1) : 4 + h % 5 }, (_, j) => { const a = rnd() * 6.28, r = kind === SPOT.crow ? j * .5 : .3 + rnd() * 1.3, bx = Math.cos(a) * r, bz = Math.sin(a) * r; return { x: bx, z: bz, tx: bx, tz: bz, y: 0, yaw: rnd() * 6.28, w: rnd() * 4, v: null }; }) }); continue; }
      if (q < .55 && rain < .3) this.cats.push([x, y, z, yaw, pick2(h, [[214, 142, 70], [40, 38, 40], [232, 228, 220], [140, 134, 126]]), 0, d]); } } }
    for (const k of this.flocks.keys()) if (!keep.has(k)) this.flocks.delete(k);
  }
  update(dt, W, px, py, pz, hour, crowd, rain) {
    this.t += dt; if ((this.next -= dt) <= 0) { this.next = .6; this.gather(W, px, pz, hour, crowd, rain); }
    for (const f of this.flocks.values()) { const d = Math.hypot(f.x - px, f.z - pz), dy = Math.abs(f.y - py); if (!f.fly && d < (f.crow ? 3.5 : 2.9) && dy < 4) { f.fly = .001; this.flap = 1; for (const b of f.birds) { const a = Math.atan2(f.z + b.z - pz, f.x + b.x - px) + (rnd() - .5) * 1.2; b.v = [Math.cos(a) * (3 + rnd() * 2), 2.2 + rnd() * 2, Math.sin(a) * (3 + rnd() * 2)]; b.yaw = a; } }
      if (f.fly) { f.fly += dt; for (const b of f.birds) { b.x += b.v[0] * dt; b.y += b.v[1] * dt; b.z += b.v[2] * dt; b.v[1] = Math.max(.4, b.v[1] - dt * .5); } if (f.fly > 50 && d > 22) { f.fly = 0; for (const b of f.birds) { b.x = b.tx = (rnd() - .5) * 2; b.z = b.tz = (rnd() - .5) * 2; b.y = 0; } } continue; }
      if (f.crow) continue; for (const b of f.birds) { b.w -= dt; const dx = b.tx - b.x, dz = b.tz - b.z, l = Math.hypot(dx, dz); if (l > .04) { b.yaw = Math.atan2(dz, dx); b.x += dx / l * .32 * dt; b.z += dz / l * .32 * dt; } else if (b.w < 0) { b.w = 1 + rnd() * 4; const a = rnd() * 6.28, r = rnd() * 1.5; b.tx = Math.cos(a) * r; b.tz = Math.sin(a) * r; } } }
  }
  // go(mesh, scale, instances, mode, idle): mode 3 = wings beating
  draw(go, X) {
    if (X.umb.length) go(this.umbrella, 400, X.umb, 0, 0); if (X.bikes.length) go(this.bike, 400, X.bikes, 0, 0); if (X.dogs.length) go(this.dog, 1000, X.dogs, 0, 0); const cats = this.cats.filter(o => o[6] > 1.5).map(o => o.slice(0, 6)); if (cats.length) go(this.cat, 1200, cats, 0, 0);
    const G = [], A = [], C = [], D = []; for (const f of this.flocks.values()) { if (f.fly > 9) continue; for (const b of f.birds) { const a = f.crow ? 0 : Math.max(0, Math.sin(this.t * 5 + b.w * 9)) * (b.w > 1 ? .5 : 0); (f.crow ? f.fly ? D : C : f.fly ? A : G).push([f.x + b.x, f.y + b.y, f.z + b.z, b.yaw, [200, 200, 200], f.fly ? .2 : -a]); } } if (G.length) go(this.pigeon, 1600, G, 0, 0); if (A.length) go(this.pigeon, 1600, A, 3, 0); if (C.length) go(this.crow, 1200, C, 0, 0); if (D.length) go(this.crow, 1200, D, 3, 0);
  }
  ears(px, pz) { const flap = this.flap; this.flap = 0; let st = 0, pg = false; for (const q of this.steam) st = Math.max(st, 1 - Math.hypot(q[0] - px, q[2] - pz) / 16); for (const f of this.flocks.values()) if (!f.crow && !f.fly && Math.hypot(f.x - px, f.z - pz) < 14) pg = true; return { flap, steam: Math.max(0, st), pigeon: pg }; }
  puffs(cam) { const o = []; for (const [x, y, z, q] of this.steam) for (let k = 0; k < 7; k++) { const a = (this.t * .34 + k / 7 + q) % 1, s = .22 + a * 1.1, w = Math.sin(this.t * .8 + k * 2 + q * 9) * .25; o.push(x - cam[0] + a * (.5 + w), y - cam[1] + a * 2.1, z - cam[2] + a * (.25 - w), s, Math.min(1, a * 5) * (1 - a) * .34, 0); } return new Float32Array(o); }
}
const pick2 = (h, a) => a[h % a.length];
