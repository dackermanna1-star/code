// Moving on foot. Speed is something you build and keep: sprinting ramps up, and vaults, wall runs, slides and rolls carry it on.
// One held key (Space) means "over it" and another (C) means "under it"; what happens depends on what is in front of you and how fast you are.
import { Solid } from './solid.js';
const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, sm = t => t * t * (3 - 2 * t), G0 = 10.6, STAND = 1.68;
export class Runner {
  constructor(P) {
    this.P = P; this.S = new Solid(P.W); this.S.P = P; this.st = 'run'; this.flow = 0; this.jb = 0; this.cb = 0; this.coy = 0; this.mv = null; this.lad = null; this.wn = null; this.wt = 0; this.wl = null; this.cool = 0; this.turn = 0; this.stun = 0; this.fall = 0; this.rt = 0; this.air = 0; this.t = 0;
    this.roll = 0; this.dip = 0; this.dv = 0; this.spin = 0; this.fov = 0; this.sway = 0; this.hand = { l: [-.3, -.75, .3, 0, 0], r: [.3, -.75, .3, 0, 0], leg: 0 }; this.ev = []; this.calm = false;
  }
  reset() { this.st = 'run'; this.mv = this.lad = this.wn = null; this.flow = 0; this.spin = 0; this.turn = 0; this.fall = 0; this.P.eye = STAND; this.dip = this.dv = 0; this.wl = null; }
  get speed() { return hyp(this.P.v[0], this.P.v[1]); }
  say(n, g = .5, rate = 1) { this.ev.push([n, g, rate]); }
  press(k) { if (k === 'up') this.jb = .16; else if (k === 'down') this.cb = .4; else if (k === 'turn' && !this.turn && this.st !== 'mv') this.turn = Math.PI; }
  // ---- once a frame. f, s: forward and sideways from keys or stick; hold: Space, low: C
  update(dt, f, s, run, hold, low) { this.t += dt; const n = Math.min(5, Math.max(1, Math.ceil(dt / .021))); for (let i = 0; i < n; i++) this.step(dt / n, f, s, run, hold, low); this.feel(dt, f, s, low); }
  step(h, f, s, run, hold, low) {
    const P = this.P, p = P.p, v = P.v, S = this.S; this.jb = Math.max(0, this.jb - h); this.cb = Math.max(0, this.cb - h); this.coy = Math.max(0, this.coy - h); this.cool = Math.max(0, this.cool - h); this.stun = Math.max(0, this.stun - h);
    if (this.turn) { const d = Math.min(this.turn, h * 17); P.yaw += d; this.turn -= d; if (this.turn < 1e-3) this.turn = 0; }
    if (this.st === 'mv') return this.script(h); let zf = p[2] - P.eye; const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw), il = hyp(f, s), l = Math.max(1, il), ix = (sy * f + cy * s) / l, iy = (cy * f - sy * s) / l; let sp = hyp(v[0], v[1]); const dx = sp > 1.4 ? v[0] / sp : sy, dy = sp > 1.4 ? v[1] / sp : cy;
    if (this.st === 'lad') return this.climbLadder(h, f, hold, run, low);
    // ---- wall run
    if (this.st === 'wall') {
      this.wt += h; const n = S.normal(p[0], p[1], zf, -this.wn[0], -this.wn[1]), c = n && S.column(p[0] - n[0] * .62, p[1] - n[1] * .62, zf); if (this.jb && this.wt > .12) { const k = Math.max(sp, 5.5) * .82; v[0] = this.wd[0] * k + this.wn[0] * 4.4; v[1] = this.wd[1] * k + this.wn[1] * 4.4; v[2] = 4.7; this.jb = 0; this.leave(.25); this.say('step1', .5, .85); }
      else if (!c || c.z < zf + 1.1 || this.wt > 1.75 || f < .2 || low || n[0] * this.wn[0] + n[1] * this.wn[1] < .8) { v[0] += this.wn[0] * .8; v[1] += this.wn[1] * .8; if (c && c.z < zf + 1.1 && c.z > zf) v[2] = Math.max(v[2], 3); this.leave(.3); }
      else { this.wn = [n[0], n[1]]; const k = Math.max(5.2, sp - h * .9), pull = clamp((n[2] - .46) * 6, -2, 2); this.wd = this.along(n, this.wd); v[0] = this.wd[0] * k - n[0] * pull; v[1] = this.wd[1] * k - n[1] * pull; v[2] -= h * (2.2 + this.wt * 3.4); P.bob += k * h * 1.25; }
    }
    // ---- straight up a wall
    if (this.st === 'up') {
      this.wt += h; v[0] *= .8; v[1] *= .8; v[2] -= h * 7.2; const d = S.ledge(p[0], p[1], zf, -this.wn[0], -this.wn[1], .95, true); if (this.jb && this.wt > .1) { v[0] = this.wn[0] * 4.8; v[1] = this.wn[1] * 4.8; v[2] = 4.5; this.jb = 0; if (Math.cos(P.yaw - Math.atan2(this.wn[0], this.wn[1])) < 0) this.turn = Math.PI; this.leave(.2); this.say('step1', .5, .85); }
      else if (d && d.room && d.z < zf + 2.35 && d.z > zf + .3) return this.climb(d, -this.wn[0], -this.wn[1], zf); else if (!d || v[2] < -.6) this.leave(.35); else P.bob += 5.4 * h * 1.3;
    }
    const slide = this.st === 'slide', air = this.st === 'air', gr = this.st === 'run' || slide;
    // ---- the ground under you
    if (gr) {
      if (slide) { const k = sp - h * (low ? 3.1 : 5.5), q = 1 - Math.exp(-h * 1.6); this.rt += h; if (k < 2.6 || this.rt > 1.9 || !low && this.rt > .28) { this.st = 'run'; } if (il > .1) { v[0] += (ix * k - v[0]) * q; v[1] += (iy * k - v[1]) * q; } const m = Math.max(0, k) / (hyp(v[0], v[1]) || 1); v[0] *= m; v[1] *= m; }
      else {
        const duck = low && sp < 4.2 && !run, go = run && f > .3 && !this.stun; this.flow = go && sp > 4 ? Math.min(1, this.flow + h / 2.3) : Math.max(0, this.flow - h * 1.8); const T = (duck ? 1.35 : run ? (f < -.2 ? 3.4 : 5.4 + this.flow * 3.1) : 2.5) * (this.stun ? .3 : 1), a = 1 - Math.exp(-h * (run && sp > 3 ? 5.4 : 11)), was = sp > 1 ? (v[0] * ix + v[1] * iy) / sp : 1; if (il > .1 && was < .55) this.flow *= Math.exp(-h * 7); v[0] += (ix * T - v[0]) * a; v[1] += (iy * T - v[1]) * a; this.duck = duck;
        if (this.cb && low && sp > 4.4 && f > 0) { this.cb = 0; this.st = 'slide'; this.rt = 0; const m = Math.max(sp + .7, 7) / sp; v[0] *= m; v[1] *= m; this.say('whoosh', .25, .8); this.say('step2', .4, .7); }
      }
      sp = hyp(v[0], v[1]); this.coy = .12; if (hold || this.jb) { if (this.over(zf, dx, dy, sp, f, false)) return; }
      if (this.jb) { this.jb = 0; const L = S.ladder(p[0] + sy * .3, p[1] + cy * .3, zf + 1); if (L && L.nx * sy + L.ny * cy < -.2) return this.grab(L, zf); v[2] = run && sp > 4 ? 4.75 : 4.2; if (sp > 4) { const m = 1 + .05 * this.flow; v[0] *= m; v[1] *= m; } this.st = 'air'; this.air = 0; P.onG = false; this.coy = 0; this.say('step0', .35, 1.15); }
    } else if (air) {
      this.air += h; const a = 1 - Math.exp(-h * 1.1), T = Math.max(sp, 3.2); if (il > .1) { v[0] += (ix * T - v[0]) * a; v[1] += (iy * T - v[1]) * a; } v[2] -= h * (v[2] > 0 && hold ? G0 * .94 : G0 * 1.18);
      if (this.jb && this.coy > 0) { v[2] = 4.5; this.coy = 0; this.jb = 0; this.say('step0', .35, 1.15); }
      if (!this.cool && f > .1 && (this.air > .06 || this.jb)) {
        const L = S.ladder(p[0] + dx * .2, p[1] + dy * .2, zf + 1.2, .6); if (L && L.nx * dx + L.ny * dy < 0) return this.grab(L, zf); if (this.over(zf, dx, dy, sp, f, true)) return;
        if (sp > 4.2 && (hold || this.jb)) for (const q of [1, -1]) { const ex = dy * q, ey = -dx * q, c = S.column(p[0] + ex * .7 + dx * .15, p[1] + ey * .7 + dy * .15, zf); if (!c || c.z < zf + 1.6 || c.k === 'post' || c.k === 'thing' || c.k === 'car') continue; const n = S.normal(p[0], p[1], zf, ex, ey); if (!n) continue; const into = v[0] * n[0] + v[1] * n[1]; if (into > 1 || into < -.78 * sp || this.wl && this.wl[0] * n[0] + this.wl[1] * n[1] > .9) continue; this.st = 'wall'; this.wt = 0; this.wn = [n[0], n[1]]; this.wl = this.wn; this.ws = q; this.wd = this.along(n, [v[0], v[1]]); v[2] = clamp(v[2] * .4 + 1.9, 1.5, 3.4); this.jb = 0; this.say('step0', .4, 1.05); break; }
      }
    }
    // ---- take the step
    const x0 = p[0], y0 = p[1]; let x = x0 + v[0] * h, y = y0 + v[1] * h; zf += v[2] * h * (this.st === 'run' || this.st === 'slide' ? 0 : 1); [x, y] = P.collide(x, y, zf); [x, y] = S.push(x, y, zf, this.st === 'slide' || this.duck ? .9 : 1.6); p[0] = x; p[1] = y;
    { const vx = (x - x0) / h, vy = (y - y0) / h, r = hyp(vx, vy), w = hyp(v[0], v[1]); if (w > .5 && r < w * .97) { v[0] = vx; v[1] = vy; if (r < w * .6) this.flow *= .85; } }
    const g = P.ground(x, y, zf + (this.st === 'run' ? 0 : -.3)), car = S.on && S.on.car && Math.abs(S.on.z - g) < .01 ? S.on.car : null;
    if (this.st === 'run' || this.st === 'slide') {
      const d = zf - g; if (d > .55) { this.st = 'air'; this.air = 0; P.onG = false; v[2] = 0; this.fall = zf; } else { zf += (g - zf) * (1 - Math.exp(-h * (d < 0 ? 16 : 13))); if (zf < g - .5) zf = g; v[2] = 0; P.onG = true; this.wl = null; this.fall = zf; P.bob += this.st === 'slide' ? 0 : sp * h * (run ? 1.24 : 2.05); this.carry(car); }
    } else { this.carry(null); this.fall = Math.max(this.fall, zf); if (zf <= g && v[2] <= .5) { zf = g; this.land(v[2], low); } }
    p[2] = zf + P.eye;
  }
  leave(c = .2) { this.st = 'air'; this.air = 0; this.cool = c; this.fall = this.P.p[2] - this.P.eye; this.P.onG = false; }
  along(n, d) { const k = d[0] * n[0] + d[1] * n[1], x = d[0] - n[0] * k, y = d[1] - n[1] * k, l = hyp(x, y) || 1; return [x / l, y / l]; }
  // standing on something that drives off takes you with it
  carry(c) { const P = this.P, o = this.ride; if (c && o && o.c === c) { const a = Math.atan2(c.hy, c.hx), d = a - o.a, x = P.p[0] - o.x, y = P.p[1] - o.y, s = Math.sin(d), k = Math.cos(d); P.p[0] = c.x + x * k - y * s; P.p[1] = c.y + x * s + y * k; P.yaw -= d; o.x = c.x; o.y = c.y; o.a = a; } else this.ride = c ? { c, x: c.x, y: c.y, a: Math.atan2(c.hy, c.hx) } : null; }
  land(vz, low) {
    const P = this.P, v = P.v, sp = this.speed, drop = this.fall - (P.p[2] - P.eye); this.st = 'run'; P.onG = true; v[2] = 0; this.wl = null; const hit = -vz; if (hit > 6.3 && (this.cb || low && hit < 13)) { this.cb = 0; const k = Math.max(sp, 5) / (sp || 1), c = Math.sin(P.yaw), s = Math.cos(P.yaw); if (sp > .8) { v[0] *= k; v[1] *= k; } else { v[0] = c * 5; v[1] = s * 5; } this.spin = this.calm ? 0 : 1e-3; this.rollT = .58; this.dv -= 1.6; this.say('step2', .7, .7); this.say('whoosh', .3, .9); return; }
    this.dv -= Math.min(3.4, hit * .3); this.say(hit > 7.5 ? 'thud' : 'step0', clamp(hit * .09, .25, 1), hit > 7.5 ? 1.1 : .85); if (hit > 7.8) { this.flow = 0; const k = hit > 11 ? .15 : .45; v[0] *= k; v[1] *= k; this.stun = clamp((hit - 7) * .1, .15, .9); this.shake = clamp((hit - 7) * .05, 0, .6); }
  }
  // ---- something in the way: over it, onto it, or up it
  over(zf, dx, dy, sp, f, air) {
    const P = this.P, p = P.p, S = this.S; if (f < .1) return false; const reach = air ? clamp(.5 + sp * .05, .55, .95) : clamp(.5 + sp * .15, .75, 1.75), d = S.ledge(p[0], p[1], zf, dx, dy, reach, air); if (!d) return false; const h = d.z - zf;
    if (h > .45 && h <= (air ? 1.1 : 1.36) && d.thick < 3.1 && sp > 2.2 && d.k !== 'deck') { const to = d.s + d.thick + .45, ex = p[0] + dx * to, ey = p[1] + dy * to; if (!S.column(ex, ey, Math.min(zf + .3, d.z - .4))) { const g = P.ground(ex, ey, d.z), z1 = Math.max(g, d.z - .85); return this.go({ k: 'vault', T: clamp((to + .35) / Math.max(sp, 4.6), .26, .66), a: [p[0], p[1], zf], b: [ex, ey, z1], h: d.z + .06, v: [dx * Math.max(sp, 4.6), dy * Math.max(sp, 4.6)], c: [p[0] + dx * (d.s + .12), p[1] + dy * (d.s + .12), d.z], sd: (this.vs = -(this.vs || -1)), drop: g < z1 - .3 }); } }
    if (!d.room) { if (h > 1.4 && sp > 3 && !air && d.k === 'wall') return this.upWall(dx, dy, zf, d); return false; }
    if (h > .45 && h <= (air ? 2.35 : 2.25)) { this.climb(d, dx, dy, zf); return true; }
    if (h > 2.2 && d.s < .95 && (d.k === 'wall' || d.k === 'box' && d.thick > .5)) return this.upWall(dx, dy, zf, d); return false;
  }
  upWall(dx, dy, zf, d) { const P = this.P, n = this.S.normal(P.p[0], P.p[1], zf, dx, dy); if (!n || n[0] * dx + n[1] * dy > -.72 || this.cool || this.wl && this.wl[0] * n[0] + this.wl[1] * n[1] > .9) return false; this.st = 'up'; this.wt = 0; this.wn = [n[0], n[1]]; this.wl = this.wn; const sp = this.speed; P.v[2] = clamp(4.3 + sp * .22, 4.5, 6.1); P.onG = false; this.fall = zf; this.jb = 0; this.say('step0', .45, 1); return true; }
  climb(d, dx, dy, zf) { const p = this.P.p, h = d.z - zf, k = d.thick < .5 && d.k !== 'deck' ? d.s + d.thick + .4 : d.s + .5, ex = p[0] + dx * k, ey = p[1] + dy * k, g = this.P.ground(ex, ey, d.z + .1), sp = this.speed; this.go({ k: 'climb', T: clamp(.2 + h * .2 - this.flow * .1, .22, .72), a: [p[0], p[1], zf], b: [ex, ey, Math.max(g, d.z - 1)], h: d.z, v: [dx * clamp(sp * .7, 1.5, 5), dy * clamp(sp * .7, 1.5, 5)], c: [p[0] + dx * (d.s + .08), p[1] + dy * (d.s + .08), d.z], n: [dx, dy] }); return true; }
  go(m) { this.mv = m; m.t = 0; this.st = 'mv'; this.jb = 0; this.P.onG = false; this.say(m.k === 'vault' ? 'whoosh' : 'step2', m.k === 'vault' ? .2 : .4, m.k === 'vault' ? 1.2 : .8); this.say('body', .16, 1.5); return true; }
  script(h) {
    const m = this.mv, P = this.P, p = P.p; m.t += h; const u = clamp(m.t / m.T, 0, 1); let x, y, z; if (m.k === 'vault') { x = m.a[0] + (m.b[0] - m.a[0]) * u; y = m.a[1] + (m.b[1] - m.a[1]) * u; z = u < .42 ? m.a[2] + (m.h - m.a[2]) * Math.sin(u / .42 * 1.5708) : u < .62 ? m.h : m.h + (m.b[2] - m.h) * (1 - Math.cos((u - .62) / .38 * 1.5708)); } else { const r = sm(clamp(u / .72, 0, 1)), q = sm(clamp((u - .5) / .5, 0, 1)); z = m.a[2] + (m.h - m.a[2]) * r + (m.b[2] - m.h) * clamp((u - .8) / .2, 0, 1); const e = m.a, w = [m.c[0] - m.n[0] * .42, m.c[1] - m.n[1] * .42], j = Math.min(1, u * 5); x = e[0] + (w[0] - e[0]) * j * (1 - q) + (m.b[0] - e[0]) * q; y = e[1] + (w[1] - e[1]) * j * (1 - q) + (m.b[1] - e[1]) * q; }
    p[0] = x; p[1] = y; p[2] = z + P.eye; if (u < 1) return; P.v[0] = m.v[0]; P.v[1] = m.v[1]; P.v[2] = m.drop ? -1.2 : 0; this.mv = null; this.st = m.drop ? 'air' : 'run'; this.air = 0; this.cool = .08; this.fall = z; P.onG = !m.drop; if (!m.drop) { this.dv -= .8; this.say('step0', .35, .95); }
  }
  // ---- ladders
  grab(L, zf) { const P = this.P; this.st = 'lad'; this.lad = L; this.jb = 0; P.onG = false; P.v[0] = P.v[1] = P.v[2] = 0; this.lz = Math.max(zf, L.z0 - 1.25); this.wl = null; this.say('metal0', .16, 1.3); }
  climbLadder(h, f, hold, run, low) {
    const P = this.P, p = P.p, L = this.lad, v = run ? 4.2 : 2.9; let zf = p[2] - P.eye; const tx = L.x + L.nx * .42, ty = L.y + L.ny * .42, a = 1 - Math.exp(-h * 14); p[0] += (tx - p[0]) * a; p[1] += (ty - p[1]) * a; const up = f > .1 || hold && !this.jb ? 1 : f < -.1 || low ? -1 : 0; if (zf < this.lz) zf = Math.min(this.lz, zf + h * 5); this.lz = Math.max(zf, this.lz); zf += up * v * h; this.lz = zf; P.bob += Math.abs(up) * v * h * .9; const k = Math.floor(zf / .62); if (up && k !== this.lk) this.say('metal0', .07, 1.5 + (k & 1) * .2); this.lk = k;
    if (this.jb) { this.jb = 0; P.v[0] = L.nx * 3.6; P.v[1] = L.ny * 3.6; P.v[2] = 3.2; p[2] = zf + P.eye; this.lad = null; this.leave(.4); return; }
    if (up > 0 && zf > L.z1 - 1.05) { for (const q of [.75, .55, 1.0]) { const ex = L.x - L.nx * q, ey = L.y - L.ny * q, g = P.ground(ex, ey, L.z1 + .3); if (g > zf - .6 && g < L.z1 + .3) { this.lad = null; p[2] = zf + P.eye; this.go({ k: 'climb', T: .42, a: [p[0], p[1], zf], b: [ex, ey, g], h: Math.max(g, L.z1 - .1), v: [-L.nx * 1.5, -L.ny * 1.5], c: [L.x, L.y, Math.max(g, L.z1)], n: [-L.nx, -L.ny] }); return; } } zf = Math.min(zf, L.z1 - 1.0); this.lz = zf; }
    const g = P.ground(p[0], p[1], zf + .1); if (up < 0 && zf <= g + .04) { zf = g; this.lad = null; this.st = 'run'; } else if (up < 0 && zf < L.z0 - 1.5) { this.lad = null; p[2] = zf + P.eye; this.leave(.5); return; } p[2] = zf + P.eye;
  }
  // ---- eyes and hands: head height, lean, landing dip, field of view
  feel(dt, f, s, low) {
    const P = this.P, v = P.v, sp = hyp(v[0], v[1]), e = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r)), c = this.calm ? .35 : 1, z = p => p[2] - P.eye, zf = z(P.p); const want = this.st === 'slide' ? .66 : this.rollT > 0 ? .8 : this.duck && this.st === 'run' && low ? 1.02 : this.st === 'mv' ? (this.mv.k === 'vault' ? 1.24 : 1.3) : STAND; P.eye = e(P.eye, want, this.st === 'mv' ? 13 : 11); P.p[2] = zf + P.eye;
    const side = v[0] * Math.cos(P.yaw) - v[1] * Math.sin(P.yaw); let r = clamp(side * .011, -.05, .05); if (this.st === 'wall') r = -this.ws * .23; else if (this.st === 'slide') r = .07; else if (this.st === 'mv' && this.mv.k === 'vault') r = this.mv.sd * -.12 * Math.sin(clamp(this.mv.t / this.mv.T, 0, 1) * 3.14); this.roll = e(this.roll, r * c, 9);
    this.dv += (-this.dip * 190 - this.dv * 19) * Math.min(dt, .03); this.dip = clamp(this.dip + this.dv * Math.min(dt, .03) * c, -.6, .12); if (this.rollT > 0) { this.rollT -= dt; if (this.spin) this.spin = this.rollT > 0 ? sm(1 - this.rollT / .58) * 6.2832 : 0; } this.fov = e(this.fov, (clamp((sp - 5) / 4, 0, 1) * .16 + (this.st === 'wall' ? .03 : 0)) * c, 3.5); this.pose(dt, f, sp);
  }
  get bob() { const P = this.P, sp = this.speed; if (this.st === 'wall' || this.st === 'up') return Math.sin(P.bob * 2) * .035; return this.st === 'run' ? Math.sin(P.bob * 2) * (sp > 3 ? .026 + sp * .0024 : .022) * (this.calm ? .5 : 1) : 0; }
  get lat() { return this.st === 'run' && this.speed > 3 && !this.calm ? Math.cos(this.P.bob) * .006 * this.speed : 0; }
  // hands in eye space: right, up, forward, pitch, roll
  pose(dt, f, sp) {
    const P = this.P, H = this.hand, ph = P.bob, k = clamp((sp - 3.6) / 2.4, 0, 1); let l = [-.32, -.78, .26, 0, 0], r = [.32, -.78, .26, 0, 0], q = 11; const local = c => { const d = [c[0] - P.p[0], c[1] - P.p[1], c[2] - P.p[2]], a = Math.sin(P.yaw), b = Math.cos(P.yaw), u = Math.sin(P.pitch), w = Math.cos(P.pitch), fw = d[0] * a + d[1] * b; return [d[0] * b - d[1] * a, d[2] * w - fw * u, fw * w + d[2] * u]; };
    if (this.st === 'run' && k > 0) { const a = Math.sin(ph), lo = -.78 + k * .4; l = [-.25 + .05 * a, lo + .11 * a, .34 + .17 * a, .75 + .5 * a, .25]; r = [.25 + .05 * a, lo - .11 * a, .34 - .17 * a, .75 - .5 * a, -.25]; q = 24; }
    else if (this.st === 'mv') { const c = local(this.mv.c), u = this.mv.t / this.mv.T, on = u < .72; q = 26; if (this.mv.k === 'vault') { const h = this.mv.sd > 0 ? r : l, o = this.mv.sd > 0 ? l : r, g = this.mv.sd > 0 ? 1 : -1; if (on) { h[0] = c[0] + g * .22; h[1] = c[1] + .05; h[2] = Math.max(.24, c[2] + .06); h[3] = -.25; } o[0] = -g * .42; o[1] = -.34; o[2] = .4; o[3] = .5; } else if (on) for (const [h, g] of [[l, -1], [r, 1]]) { h[0] = c[0] + g * .24; h[1] = c[1] + .04; h[2] = Math.max(.26, c[2]); h[3] = c[1] > -.2 ? .9 : -.1; } }
    else if (this.st === 'lad') { const L = this.lad, a = P.p[2] + .28, s = .32; for (const [h, g] of [[l, 0], [r, 1]]) { const z = Math.floor(a / (2 * s) + g * .5) * 2 * s - g * s + s, c = local([L.x, L.y, z]); h[0] = c[0] + (g ? .17 : -.17); h[1] = c[1]; h[2] = Math.max(.25, c[2]); h[3] = .8; } q = 18; }
    else if (this.st === 'wall') { const h = this.ws > 0 ? r : l, o = this.ws > 0 ? l : r, a = Math.sin(ph) * .06, c = local([P.p[0] - this.wn[0] * .44 + this.wd[0] * .42, P.p[1] - this.wn[1] * .44 + this.wd[1] * .42, P.p[2] - .1]); h[0] = c[0]; h[1] = c[1] + a; h[2] = Math.max(.3, c[2]); h[3] = .7; o[0] = -this.ws * .4; o[1] = -.36 + a; o[2] = .38; o[3] = .6; q = 16; }
    else if (this.st === 'up') { const a = Math.sin(ph) * .16; l = [-.22, .02 + a, .4, 1.1, .1]; r = [.22, .02 - a, .4, 1.1, -.1]; q = 18; } else if (this.st === 'slide') { l = [-.46, -.36, .3, .1, .5]; r = [.36, -.3, .42, .7, -.2]; } else if (this.st === 'air' && sp > 3) { const a = clamp(P.v[2] * .03, -.14, .14); l = [-.42, -.36 + a, .42, .5, .5]; r = [.42, -.32 + a, .44, .55, -.5]; q = 9; }
    const e = 1 - Math.exp(-dt * q); for (let i = 0; i < 5; i++) { H.l[i] += (l[i] - H.l[i]) * e; H.r[i] += (r[i] - H.r[i]) * e; } H.leg += ((this.st === 'slide' ? 1 : this.st === 'mv' && this.mv.k === 'vault' ? .7 : 0) - H.leg) * (1 - Math.exp(-dt * 13));
  }
  // joints for the body seen from outside
  joints(a) { const t = this.t, s = this.st, set = o => { for (const k in o) a[k] = o[k]; }; if (s === 'air') set({ 0: .75, 1: -.25, 2: .9, 3: .7, 4: .6, 5: -.3, 6: .9, 7: .9, 8: .2 }); else if (s === 'slide') set({ 0: 1.35, 1: 1.0, 2: .15, 3: .9, 4: -.9, 5: .2, 6: .3, 7: .9, 8: -.55 }); else if (s === 'lad' || s === 'up') { const b = Math.sin(this.P.bob * (s === 'up' ? 1 : 2)); set({ 0: .8 + b * .5, 1: .8 - b * .5, 2: 1.1 + b * .5, 3: 1.1 - b * .5, 4: 2 - b * .4, 5: 2 + b * .4, 6: .5, 7: .5, 8: .05 }); } else if (s === 'mv') set({ 0: 1.5, 1: 1.1, 2: 1.6, 3: 1.5, 4: 1.1, 5: .9, 6: .3, 7: .4, 8: .6 }); else if (this.rollT > 0) set({ 0: 1.9, 1: 1.9, 2: 2, 3: 2, 4: 1.2, 5: 1.2, 6: 1.7, 7: 1.7, 8: .9 }); else if (this.duck) set({ 0: 1.2, 1: .8, 2: 1.5, 3: 1.3, 8: .5 }); return s === 'slide' ? -.62 : this.rollT > 0 ? -.5 : this.duck && s === 'run' ? -.34 : 0; }
}
