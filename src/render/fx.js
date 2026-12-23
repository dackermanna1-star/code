// Glue between gameplay moments and what is seen and heard: muzzle flash, casings, footsteps, dropped magazines, fires.
import { P, BLOOD } from './effects.js';
import { rng } from '../core/math.js';
import { qrot } from '../anim/quat.js';

const V = [0, 0, 0];
export class Fx {
  constructor(g) {
    this.g = g;
    this.shells = [];
    this.maxShells = 48;
    this.mags = [];
    this.fires = [];
    this.poolMesh();
  }
  poolMesh() {
    const g = this.g;
    this.shellPool = [];
    for (let i = 0; i < 14; i++) {
      const m = g.dyn.group([{ g: shellGeo(g), m: brass(g), n: 's' }], { noShadow: true });
      m.visible = false;
      this.shellPool.push(m);
    }
    this.shellI = 0;
  }
  muzzle(p, d, sup, room) {
    const g = this.g,
      A = o => g.particles.add({ x: p[0], y: p[1], z: p[2], vx: 0, vy: 0, vz: 0, ...o });
    if (!sup) {
      A({ k: P.FLASH, s: 0.2 + rng.next() * 0.1, s1: 0.34, life: 0.055, c: [16, 10, 4.6], a: 1 });
      A({ k: P.FLASH, x: p[0] + d[0] * 0.08, y: p[1] + d[1] * 0.08, z: p[2] + d[2] * 0.08, s: 0.12, s1: 0.22, life: 0.045, c: [20, 13, 7], a: 1 });
      g.lights.add({ x: p[0] + d[0] * 0.15, y: p[1] + d[1] * 0.15 + 0.05, z: p[2] + d[2] * 0.15, r: 13, c: [13, 8.6, 4.4], life: 0.075 });
      for (let i = 0; i < 5; i++)
        A({
          k: P.SPARK,
          vx: d[0] * 9 + rng.gauss() * 3,
          vy: d[1] * 9 + rng.gauss() * 3,
          vz: d[2] * 9 + rng.gauss() * 3,
          s: 0.004,
          life: 0.08 + rng.next() * 0.08,
          c: [9, 5, 2],
          a: 1,
        });
    }
    for (let i = 0; i < (sup ? 2 : 4); i++)
      g.particles.smoke(p[0] + d[0] * 0.06 * i, p[1] + d[1] * 0.06 * i, p[2] + d[2] * 0.06 * i, {
        vx: d[0] * (1.6 - i * 0.3),
        vy: d[1] + 0.1,
        vz: d[2] * (1.6 - i * 0.3),
        s: 0.03,
        s1: 0.22 + i * 0.06,
        life: 0.7 + i * 0.22,
        a: 0.16,
        c: [0.6, 0.6, 0.62],
      });
  }
  tracer(a, b) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2],
      l = Math.hypot(dx, dy, dz);
    if (l < 4) return;
    const t = 0.15 + rng.next() * 0.3;
    this.g.particles.add({
      k: P.SPARK,
      x: a[0] + dx * t,
      y: a[1] + dy * t,
      z: a[2] + dz * t,
      vx: (dx / l) * 90,
      vy: (dy / l) * 90,
      vz: (dz / l) * 90,
      s: 0.006,
      life: 0.035,
      c: [3.2, 2.2, 1.1],
      a: 0.8,
    });
  }
  shell(p, q, who) {
    const g = this.g,
      m = this.shellPool[this.shellI++ % this.shellPool.length];
    qrot(V, 0, q, 0, -0.3, 0.75, 1.0);
    const v = 1.9 + rng.next() * 0.9;
    if (m.body) g.physics.killDebris(m.body);
    m.visible = true;
    m.first = true;
    m.body = g.physics.spawnDebris({
      hx: 0.0095,
      hy: 0.0045,
      hz: 0.0045,
      x: p[0],
      y: p[1],
      z: p[2],
      q: [...q],
      v: [V[0] * v + who.vx, V[1] * v + 0.7, V[2] * v + who.vz],
      w: [rng.gauss() * 25, rng.gauss() * 25, rng.gauss() * 25],
      rest: 0.42,
      onHit: (d, k) => {
        if (d.hits++ < 3) g.audio.play('shell', { x: d.x, y: d.y, z: d.z, vol: Math.min(0.4, k * 0.1) / d.hits, wet: 1.3 });
      },
    });
    m.room = who.room;
  }
  dropMag(p, q, who) {
    const g = this.g,
      m = this.mags.length < 6 ? g.dyn.prop('pistol_mag') : this.mags.shift();
    this.mags.push(m);
    m.first = true;
    m.visible = true;
    if (m.body) g.physics.killDebris(m.body);
    m.off = [0.1, 0, 0];
    m.body = g.physics.spawnDebris({
      hx: 0.02,
      hy: 0.05,
      hz: 0.01,
      x: p[0],
      y: p[1],
      z: p[2],
      q: [...q],
      v: [who.vx, -0.4, who.vz],
      w: [rng.gauss() * 4, rng.gauss() * 4, rng.gauss() * 4],
      onHit: (d, k) => {
        if (d.hits++ < 2) g.audio.play('metalfall', { x: d.x, y: d.y, z: d.z, vol: Math.min(0.35, k * 0.1), rate: 1.6 });
      },
    });
    m.room = who.room;
  }
  onGlass(x, y, z) {
    const S = this.g.glass.shards,
      D = S.data;
    if (this.glassGrid === undefined || S.n !== this.glassN) {
      this.glassGrid = new Set();
      this.glassN = S.n;
      for (let i = 0; i < S.n; i++) this.glassGrid.add(((D[i * 12] * 2) | 0) * 4096 + ((D[i * 12 + 2] * 2) | 0) + (D[i * 12 + 1] > 4 ? 1e7 : 0));
    }
    return this.glassGrid.has(((x * 2) | 0) * 4096 + ((z * 2) | 0) + (y > 4 ? 1e7 : 0));
  }
  footstep(who, f, x, z, k) {
    const g = this.g,
      y = who.y,
      glass = this.onGlass(x, y, z),
      surf = f.surf || 'tile';
    const n = 'step_' + (['tile', 'carpet', 'concrete', 'metal'].includes(surf) ? surf : surf === 'wood' ? 'concrete' : 'tile');
    g.audio.play(who.dragging ? 'step_drag' : n, { x, y, z, vol: k * (who.isPlayer ? 0.55 : 0.5), ref: 1.2, rate: who.isPlayer ? 1 : 0.88 });
    if (glass) g.audio.play('step_glass', { x, y, z, vol: k * 0.7 });
    if (g.decals.inPuddle(x, y, z)) who.wetFeet = 14;
    if (who.wetFeet > 0) {
      who.wetFeet--;
      const yaw = who.yaw;
      g.decals.bloodAt({ x, y: g.world.ground(x, y + 0.1, z, 0.3).y, z, nx: 0, ny: 1, nz: 0 }, 0.3, BLOOD.shoe, {
        rot: Math.PI + yaw,
        alpha: Math.min(1, who.wetFeet / 11),
      });
    }
  }
  update(dt, t) {
    const g = this.g;
    for (const L of [this.shellPool, this.mags])
      for (const m of L)
        if (m.body) {
          const d = m.body,
            q = d.q;
          let { x, y, z } = d;
          if (m.off) {
            qrot(V, 0, q, 0, ...m.off);
            x += V[0];
            y += V[1];
            z += V[2];
          }
          m.set(x, y, z, q, 1, m.room);
          if (d.asleep) m.body = null;
        }
    for (const f of this.fires) {
      f.t -= dt;
      const near = Math.hypot(f.x - g.cam.cam.position.x, f.z - g.cam.cam.position.z) < 20;
      if (near && f.t < 0) {
        f.t = 0.09 + rng.next() * 0.06;
        if (rng.chance(0.5))
          g.particles.add({
            k: P.EMBER,
            x: f.x + rng.gauss() * 0.12,
            y: f.y + 0.15,
            z: f.z + rng.gauss() * 0.12,
            vx: rng.gauss() * 0.25,
            vy: 0.7 + rng.next() * 0.8,
            vz: rng.gauss() * 0.25,
            s: 0.006,
            life: 1 + rng.next(),
            c: [6, 2.2, 0.5],
            a: 1,
            drag: 0.4,
          });
        if (rng.chance(0.4)) g.particles.smoke(f.x, f.y + 0.55, f.z, { s: 0.1, s1: 0.8, life: 2.6, a: 0.1, c: [0.25, 0.24, 0.23], vy: 0.5, fin: 0.2 });
        for (let i = 0; i < 1; i++)
          g.particles.add({
            k: P.FLAME,
            x: f.x + rng.gauss() * 0.07,
            y: f.y + 0.24,
            z: f.z + rng.gauss() * 0.07,
            vx: 0,
            vy: 0.12,
            vz: 0,
            s: 0.55 + rng.next() * 0.2,
            life: 0.5 + rng.next() * 0.25,
            c: [5.5, 5.5, 5.5],
            a: 0.85,
            fin: 0.25,
          });
      }
    }
  }
  clear() {
    for (const m of [...this.shellPool, ...this.mags]) {
      if (m.body) this.g.physics.killDebris(m.body);
      m.body = null;
      m.visible = false;
    }
  }
  addFire(x, y, z, r = 9) {
    const f = { x, y, z, t: 0 };
    this.fires.push(f);
    const s = rng.next() * 100;
    f.light = this.g.lights.add({
      x,
      y: y + 0.45,
      z,
      r,
      c: [3.4, 1.35, 0.42],
      flick: t => 0.72 + 0.16 * Math.sin(t * 9.1 + s) + 0.12 * Math.sin(t * 17.7 + s * 2) + 0.08 * Math.sin(t * 31 + s),
    });
    return f;
  }
}
let SG, BR;
import * as THREE from 'three';
const shellGeo = () =>
  (SG ||= (() => {
    const c = new THREE.CylinderGeometry(0.0049, 0.0049, 0.019, 10);
    c.rotateZ(Math.PI / 2);
    return c;
  })());
const brass = g => {
  BR = g.dyn.matFor('L:brass');
  return BR;
};
