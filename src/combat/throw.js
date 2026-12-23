// Bottles, firebombs and toy lures: flight through the physics world, impact, and what the noise or fire does afterwards.
import { rng } from '../core/math.js';
import { P } from '../render/effects.js';
import { MARK } from '../render/effects.js';
import { B } from '../anim/clips.js';

export const ORDER = ['bottle', 'molotov', 'lure'];
const PROP = { bottle: 'wine_a', molotov: 'wine_a', lure: 'stick_grenade' };

export class Throwing {
  constructor(g) {
    this.g = g;
    this.live = [];
    this.fires = [];
  }
  cycle() {
    const g = this.g,
      have = ORDER.filter(k => g.inv.has(k));
    if (!have.length) return g.hud.toast('Nothing to throw');
    g.throwSel = have[(have.indexOf(g.throwSel) + 1) % have.length];
    g.hud.t.gun = 3;
  }
  throw(p, cam) {
    const g = this.g;
    if (!g.inv.has(g.throwSel)) {
      const k = ORDER.find(k => g.inv.has(k));
      if (!k) return g.hud.toast('Nothing to throw');
      g.throwSel = k;
    }
    if (this.busy) return;
    const kind = g.throwSel;
    this.busy = true;
    g.inv.take(kind, 1);
    p.aimT = 0.5;
    p.anim.layer('cross_r', {
      from: 8,
      to: 34,
      rate: 1.35,
      in: 0.08,
      out: 0.25,
      w: 1,
      events: [
        [
          18,
          () => {
            this.busy = false;
            this.release(p, cam, kind);
          },
        ],
      ],
      onEnd: () => {
        this.busy = false;
      },
    });
  }
  release(p, cam, kind) {
    const g = this.g,
      h = p.joint(B.rhand),
      F = cam.f,
      up = 0.16,
      l = Math.hypot(F[0], F[1] + up, F[2]),
      s = 13;
    g.audio.play('whoosh', { x: h.x, y: h.y, z: h.z, vol: 0.35, rate: 1.2 });
    const m = g.dyn.prop(PROP[kind]);
    m.sc = 1;
    const it = { kind, m, done: false };
    it.b = g.physics.spawnDebris({
      hx: 0.035,
      hy: 0.1,
      hz: 0.035,
      x: h.x + F[0] * 0.25,
      y: h.y + 0.1,
      z: h.z + F[2] * 0.25,
      q: [1, 0, 0, 0],
      v: [(F[0] / l) * s + p.vx * 0.5, ((F[1] + up) / l) * s, (F[2] / l) * s + p.vz * 0.5],
      w: [rng.gauss() * 9, rng.gauss() * 4, rng.gauss() * 9],
      rest: 0.3,
      fast: 1,
      onHit: () => {
        it.hitSoon = true;
      },
    });
    it.v = [(F[0] / l) * s, 0, (F[2] / l) * s];
    it.px = h.x;
    it.py = h.y;
    it.pz = h.z;
    this.live.push(it);
  }
  update(dt) {
    const g = this.g;
    for (const it of this.live) {
      const d = it.b;
      if (!it.done && d.b) {
        const dx = d.x - it.px,
          dy = d.y - it.py,
          dz = d.z - it.pz,
          l = Math.hypot(dx, dy, dz);
        if (l > 0.02)
          for (const z of g.zombies.list) {
            const h = !z.dead && z.rayHit(it.px, it.py, it.pz, dx / l, dy / l, dz / l, l + 0.1, 0.07);
            if (h) {
              it.who = z;
              it.h = h;
              it.hitSoon = true;
              break;
            }
          }
        const v = d.b.GetLinearVelocity(),
          sp = Math.hypot(v.GetX(), v.GetY(), v.GetZ());
        if (it.sp > 4 && sp < it.sp * 0.72) it.hitSoon = true;
        it.sp = sp;
        it.px = d.x;
        it.py = d.y;
        it.pz = d.z;
        it.m.set(d.x, d.y - 0.02, d.z, d.q, 1, g.view.roomAt(d.x, d.y, d.z));
        if (it.hitSoon || d.t > 5) this.impact(it);
      }
      if (it.lure) this.tickLure(it, dt);
    }
    this.live = this.live.filter(i => !i.done || i.lure);
    for (const f of this.fires) {
      f.t -= dt;
      f.tick -= dt;
      if (f.tick <= 0) {
        f.tick = 0.4;
        for (const z of [...g.zombies.list])
          if (Math.abs(z.y - f.y) < 1 && Math.hypot(z.x - f.x, z.z - f.z) < 1.6 && z.id !== 'z_fire') {
            const c = z.joint(B.spine);
            z.burn = 3;
            z.damage(9, { zone: 'torso', bone: B.spine, dir: [0, 0.1, 0], at: c, kind: 'fire', force: 0.05, from: g.player });
          }
        if (Math.abs(g.player.y - f.y) < 1 && Math.hypot(g.player.x - f.x, g.player.z - f.z) < 1.3) g.player.hurt(5, 0, 0, null, 'fire');
      }
      if (f.t <= 0)
        for (const q of f.parts) {
          g.lights.remove(q.light);
          g.fx.fires.splice(g.fx.fires.indexOf(q), 1);
        }
    }
    this.fires = this.fires.filter(f => f.t > 0);
    for (const z of g.zombies.list)
      if (z.burn > 0) {
        z.burn -= dt;
        if (rng.chance(dt * 22)) {
          const j = z.joint(rng.pick([B.chest, B.spine, B.larm, B.rarm, B.lthigh]));
          g.particles.add({
            k: P.FLAME,
            x: j.x,
            y: j.y + 0.1,
            z: j.z,
            vx: 0,
            vy: 0.5,
            vz: 0,
            s: 0.28 + rng.next() * 0.15,
            life: 0.4,
            c: [5, 5, 5],
            a: 0.8,
            fin: 0.25,
          });
        }
        if (rng.chance(dt * 2))
          z.damage(5, { zone: 'torso', bone: B.spine, dir: [0, 0.1, 0], at: z.joint(B.spine), kind: 'fire', force: 0.05, from: g.player });
      }
  }
  impact(it) {
    const g = this.g,
      d = it.b,
      { x, y, z } = d,
      at = { x, y, z };
    it.done = true;
    if (it.kind !== 'lure') {
      g.physics.killDebris(d);
      it.m.dispose();
    }
    if (it.who) it.who.stagger(it.v[0], it.v[2], 1.8, 0.7);
    if (it.kind === 'bottle') {
      g.audio.play('glass', { ...at, vol: 1, ref: 2.4 });
      for (let i = 0; i < 10; i++)
        g.particles.add({
          k: P.CHIP,
          x,
          y,
          z,
          vx: rng.gauss() * 3,
          vy: 1 + rng.next() * 2,
          vz: rng.gauss() * 3,
          s: 0.012,
          life: 0.8,
          c: [0.12, 0.2, 0.12],
          a: 1,
        });
      g.noise(x, y, z, 21, 'glass', g.player);
      if (it.who) it.who.damage(18, { zone: it.h.zone, bone: it.h.bone, dir: it.v.map(v => v / 13), at: it.h, kind: 'blunt', force: 0.8, from: g.player });
    } else if (it.kind === 'molotov') {
      const gr = g.world.ground(x, y + 0.2, z, 0.3).y;
      g.audio.play('glass', { ...at, vol: 0.9 });
      g.audio.play('whoosh', { ...at, vol: 1, rate: 0.5, ref: 3 });
      g.noise(x, gr, z, 24, 'glass', g.player);
      const parts = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 5) * 6.283,
          r = i ? 0.55 + rng.next() * 0.5 : 0;
        const fx = x + Math.cos(a) * r,
          fz = z + Math.sin(a) * r;
        if (g.world.overlap(fx, gr, fz, 0.05, 0.5)) continue;
        const f = g.fx.addFire(fx, gr - 0.12, fz, i ? 0.01 : 11);
        if (i) {
          g.lights.remove(f.light);
        } else f.light.c = [9, 3.6, 1.1];
        parts.push(f);
      }
      this.fires.push({ x, y: gr, z, t: 8, tick: 0, parts });
      g.decals.mark({ x, y: gr, z, nx: 0, ny: 1, nz: 0 }, 2.4, MARK.scorch);
    } else {
      it.lure = 11;
      it.beat = 0;
      g.physics.killDebris(d);
      const gr = g.world.ground(x, y + 0.2, z, 0.3).y;
      it.y = gr;
      it.m.set(x, gr + 0.04, z, [0.707, 0.707, 0, 0], 1, g.view.roomAt(x, gr + 0.3, z));
      it.light = g.lights.add({ x, y: gr + 0.2, z, r: 3, c: [2.4, 0.3, 0.2], flick: t => ((t * 3) % 1 < 0.5 ? 1 : 0.15) });
    }
  }
  tickLure(it, dt) {
    const g = this.g;
    it.lure -= dt;
    it.beat -= dt;
    if (it.beat <= 0) {
      it.beat = 0.9;
      g.audio.play('radio', { x: it.b.x, y: it.y, z: it.b.z, vol: 0.7, rate: 1.9, ref: 2 });
      g.noise(it.b.x, it.y, it.b.z, 24, 'lure', null);
    }
    if (it.lure <= 0) {
      g.lights.remove(it.light);
      g.audio.play('metalfall', { x: it.b.x, y: it.y, z: it.b.z, vol: 0.4 });
      it.lure = 0;
    }
  }
  clear() {
    for (const i of this.live) {
      if (i.b.b) this.g.physics.killDebris(i.b);
      i.m.dispose();
    }
    for (const f of this.fires)
      for (const q of f.parts) {
        this.g.lights.remove(q.light);
        this.g.fx.fires.splice(this.g.fx.fires.indexOf(q), 1);
      }
    this.live = [];
    this.fires = [];
  }
}
