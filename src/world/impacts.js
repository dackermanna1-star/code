// Turns contact forces into sound, dents and breakage. Glass shatters, water bursts, spirits and oil spill and stay flammable.
import { AWAKE, STATIC, GONE } from './items.js';
import { clamp } from '../util.js';
const rnd = Math.random;

export class Impacts {
  constructor(items, fire, parts, audio) {
    Object.assign(this, { items, fire, parts, audio });
    this.broken = [];
  }
  onForce(e, budget) {
    const it = this.items,
      a = it.h2i.get(e.collider1()),
      b = it.h2i.get(e.collider2());
    let i = a !== undefined && it.st[a] === AWAKE ? a : b;
    if (i === undefined || it.st[i] !== AWAKE) return;
    const other = i === a ? b : a,
      m = it.mass(i),
      dv = (e.totalForceMagnitude() / m) * (1 / 60); // velocity change this step
    if (dv < 0.75) return;
    const k = i * 3,
      x = it.pos[k],
      y = it.pos[k + 1],
      z = it.pos[k + 2],
      d = it.types[it.type[i]];
    if (budget.sounds-- > 0) {
      const v = clamp((dv - 0.5) * 0.085) * clamp(0.35 + m * 0.07, 0.35, 1.25),
        pitch = clamp(1.5 - Math.log2(1 + m) * 0.16, 0.55, 1.45);
      this.audio.impact(d.matDef.snd, x, y, z, v, pitch);
      if (other !== undefined && it.st[other] !== GONE && dv > 2) {
        const o = it.types[it.type[other]];
        if (o.matDef.snd !== d.matDef.snd && o.arch) this.audio.impact(o.matDef.snd, x, y, z, v * 0.6, 0.9);
      }
    }
    this.damage(i, dv);
    if (other !== undefined && it.st[other] !== STATIC && it.st[other] !== GONE) this.damage(other, (dv * m) / (it.mass(other) + m));
  }
  damage(i, dv) {
    const it = this.items,
      d = it.types[it.type[i]],
      mat = d.mat;
    if (dv < 2.2 || it.collapsed[i]) return;
    const soft =
      mat === 'cardboard' || mat === 'snack' || mat === 'electronics' || mat === 'canned' || mat === 'frozen' || mat === 'plastic'
        ? 0.055
        : mat === 'water' || mat === 'oil'
          ? 0.05
          : 0;
    if (soft) {
      it.dent[i] = Math.min(0.62, it.dent[i] + (dv - 2) * soft);
      it.writeState(i);
    }
    const fragile = mat === 'glassfood' ? 4.2 : mat === 'alcohol' ? 3.6 : mat === 'water' ? 8.5 : mat === 'oil' ? 8 : 1e9;
    if (dv > fragile) this.broken.push(i);
  }
  flush() {
    // break things after the physics step, never inside the event callback
    const it = this.items;
    for (const i of this.broken.splice(0)) {
      if (it.collapsed[i] || it.st[i] === GONE) continue;
      const d = it.types[it.type[i]],
        k = i * 3,
        x = it.pos[k],
        y = it.pos[k + 1],
        z = it.pos[k + 2],
        h = it.half;
      const r = clamp(0.3 + Math.sqrt(h[k] * h[k + 2]) * 1.4, 0.35, 1.1),
        low = y < 1.6;
      if (d.mat === 'alcohol' || d.mat === 'glassfood') {
        this.audio.play('glass', x, y, z, 1);
        for (let q = 0; q < 10; q++) this.parts.puff(x, y, z, (rnd() - 0.5) * 3, rnd() * 1.6, (rnd() - 0.5) * 3, 0.04, 0.35, 0.5, 0.3, 1, 0);
      } else this.audio.play('steam', x, y, z, 0.5);
      if (low) {
        if (d.mat === 'alcohol' || d.mat === 'oil') this.fire.spill(x, z, r, d.mat === 'alcohol' ? 1 : 0);
        else this.fire.splat(x, z, r * 1.1, 2, 0.8);
      }
      if (d.mat === 'alcohol' || d.mat === 'oil') it.fuel[i] *= 0.45;
      it.reshape(i, 0.96, d.mat === 'water' ? 0.62 : 0.5, 0.96);
    }
  }
}
