// Hit resolution for bullets and melee: what was struck, how hard, and everything that follows from it.
import { B } from '../anim/clips.js';
import { MARK } from '../render/effects.js';
import { wrap, rng } from '../core/math.js';

const RAY = { precise: true, skip: c => c.rail && c.surf !== 'glass' };
const KIND = s => (s === 'metal' ? 'metal' : s === 'wood' || s === 'soft' ? 'wood' : 'wall');

export class Combat {
  constructor(g) {
    this.g = g;
  }
  // distance to whatever is under the crosshair
  look(C, F) {
    let t = 40;
    const h = this.g.world.ray(C.x, C.y, C.z, F[0], F[1], F[2], 40, { skip: c => c.rail });
    if (h) t = h.t;
    for (const z of this.g.zombies.list) {
      if (z.dead) continue;
      const q = z.rayHit(C.x, C.y, C.z, F[0], F[1], F[2], t);
      if (q) t = q.t;
    }
    return Math.max(t, 1.6);
  }
  aimPoint(C, F, spread) {
    const a = rng.next() * 6.283,
      r = Math.sqrt(rng.next()) * spread,
      h = Math.hypot(F[0], F[2]) || 1,
      rx = -F[2] / h,
      rz = F[0] / h,
      ux = -rz * F[1],
      uy = rz * F[0] - rx * F[2],
      uz = rx * F[1];
    const c = Math.cos(a) * r,
      s = Math.sin(a) * r,
      d = [F[0] + rx * c + ux * s, F[1] + uy * s, F[2] + rz * c + uz * s],
      t = this.look(C, d);
    return [C.x + d[0] * t, C.y + d[1] * t, C.z + d[2] * t];
  }

  bullet(o, d, w) {
    const g = this.g;
    let [x, y, z] = o,
      left = 60,
      dmg = w.dmg,
      pierced = 0;
    const skip = new Set();
    if (w.origin) {
      const q = w.origin,
        a = x - q[0],
        b = y - q[1],
        c = z - q[2],
        l = Math.hypot(a, b, c);
      const h = g.world.ray(q[0], q[1], q[2], a / l, b / l, c / l, l, RAY);
      if (h) {
        x = q[0];
        y = q[1];
        z = q[2];
      }
    }
    for (let i = 0; i < 6 && left > 0 && dmg > 6; i++) {
      const wall = g.world.ray(x, y, z, d[0], d[1], d[2], left, { precise: true, skip: c => skip.has(c) || (c.rail && c.surf !== 'glass') });
      let t = wall ? wall.t : left,
        hit = null,
        who = null;
      for (const q of g.zombies.targets()) {
        if (skip.has(q)) continue;
        const h = q.rayHit(x, y, z, d[0], d[1], d[2], t);
        if (h) {
          t = h.t;
          hit = h;
          who = q;
        }
      }
      if (i === 0) g.fx.tracer(o, [x + d[0] * t, y + d[1] * t, z + d[2] * t]);
      if (who) {
        this.shot(who, hit, d, dmg, w);
        skip.add(who);
        dmg *= hit.zone === 'head' ? 0.35 : 0.45;
        pierced++;
        if (pierced > 1) return;
      } else if (wall) {
        const c = wall.c,
          p = g.glass.paneOf(c);
        if (p && !p.broken) {
          skip.add(c);
          if (p.rail) {
            g.decals.mark(wall, 0.22, MARK.glass);
            g.audio.play('glass', { ...at(wall), vol: 0.5, rate: 1.2 });
          } else g.glass.break(p, wall.x, wall.y, wall.z, d[0], d[2], 1);
          dmg *= 0.85;
        } else {
          this.worldHit(wall, d, 0.9);
          if (c.mannequin) g.fx.topple?.(c, d);
          return;
        }
      } else return;
      x += d[0] * (t + 0.02);
      y += d[1] * (t + 0.02);
      z += d[2] * (t + 0.02);
      left -= t;
    }
  }
  worldHit(h, d, k) {
    const g = this.g,
      kind = KIND(h.surf);
    g.decals.mark(h, kind === 'metal' ? 0.055 : kind === 'wood' ? 0.07 : 0.12, kind === 'metal' ? MARK.metal : kind === 'wood' ? MARK.wood : MARK.wall);
    g.particles.impact(h, kind);
    g.audio.play(kind === 'metal' ? 'hitmetal' : kind === 'wood' ? 'hitwood' : 'hitwall', { ...at(h), vol: 0.55 * k });
    g.noise(h.x, h.y, h.z, 9, 'impact');
  }

  shot(z, h, d, dmg, w) {
    const g = this.g;
    let k = { head: 3.1, neck: 2, torso: 1, larm: 0.55, rarm: 0.55, lleg: 0.7, rleg: 0.7 }[h.zone];
    const armour = z.armour?.(h.zone);
    if (armour) {
      k *= armour;
      if (rng.chance(0.8)) {
        g.particles.impact({ ...h, nx: -d[0], ny: -d[1], nz: -d[2] }, 'metal');
        g.audio.play('hitmetal', { ...at(h), vol: 0.7, rate: 1.3 });
      }
    }
    this.gore(z, h, d, armour ? 0.35 : h.zone === 'head' ? 1.7 : 1);
    if (!armour || armour > 0.3) z.wound(h.bone, h.x, h.y, h.z, ...d, h.zone === 'head' ? 0.021 : 0.015);
    g.audio.play('flesh', { ...at(h), vol: 0.7 });
    if (h.zone === 'head' && !armour) g.audio.play('bone', { ...at(h), vol: 0.55 });
    if (w.from?.isPlayer) {
      g.stats.hits++;
      if (h.zone === 'head') g.stats.heads++;
      g.hud.hit(h.zone === 'head');
    }
    z.damage(dmg * k, { zone: h.zone, bone: h.bone, dir: d, at: h, kind: 'bullet', force: 1.1, from: w.from });
  }
  gore(z, h, d, k) {
    const g = this.g;
    g.particles.blood(h.x, h.y, h.z, d[0] * 0.8, d[1] * 0.5 + 0.12, d[2] * 0.8, k, z.y);
    g.particles.blood(h.x, h.y, h.z, -d[0] * 0.5, 0.1, -d[2] * 0.5, k * 0.3, z.y);
    g.decals.spatter(h.x + d[0] * 0.15, h.y, h.z + d[2] * 0.15, d[0], d[1], d[2], k);
  }

  // the best thing to swing at: nearest to the facing direction and within arm's reach
  meleeTarget(p, yaw, range) {
    let best = null,
      bs = 1e9;
    for (const z of this.g.zombies.list) {
      if (z.dead) continue;
      const dx = z.x - p.sx,
        dz = z.z - p.sz,
        d = Math.hypot(dx, dz),
        dy = Math.abs(z.y - p.y);
      if (d > range || dy > 1.1) continue;
      const a = Math.abs(wrap(Math.atan2(dx, dz) - yaw));
      if (a > 1.15 && d > 0.8) continue;
      const s = d + a * 1.3 + (z.down ? 0.5 : 0);
      if (s < bs) {
        bs = s;
        best = z;
      }
    }
    if (!best) return null;
    const dx = p.sx - best.x,
      dz = p.sz - best.z,
      d = Math.hypot(dx, dz),
      behind = (dx * Math.sin(best.yaw) + dz * Math.cos(best.yaw)) / (d || 1) < -0.05;
    return {
      z: best,
      d,
      down: best.down || best.crawler,
      stealth: !best.aware && !best.down && !best.crawler && d < 1.55 && (behind || best.state === 'idle') && p.speed < 2.4 && p.crouch && !best.type.armoured,
    };
  }
  melee(z, h, dir, w, o) {
    const g = this.g,
      edge = w?.kind === 'edge';
    let dmg = (w ? w.dmg : 13) * (o.heavy ? 1.75 : 1) * (o.down ? 2.2 : 1) * (0.9 + rng.next() * 0.2) * (o.from.stam < 8 ? 0.7 : 1);
    const zk = { head: 1.75, neck: 1.6, torso: 0.9, larm: 0.7, rarm: 0.7, lleg: 0.8, rleg: 0.8 }[h.zone],
      arm = z.armour?.(h.zone);
    dmg *= zk;
    if (arm) dmg *= edge ? arm : Math.max(arm, 0.55);
    const l = Math.hypot(...dir) || 1,
      d = dir.map(v => v / l);
    this.gore(z, h, d, (edge ? 1.1 : 0.75) * (o.heavy ? 1.3 : 1));
    if (w) z.wound(h.bone, h.x, h.y, h.z, ...d, edge ? 0.034 : -0.045);
    g.audio.play('flesh', { ...at(h), vol: 0.9 });
    g.audio.play(h.zone === 'head' ? 'bone' : w ? w.snd : 'thud', { ...at(h), vol: h.zone === 'head' ? 0.8 : 0.4, rate: 0.9 });
    g.noise(z.x, z.y, z.z, 5.5, 'melee');
    if (w) this.wear(w);
    z.damage(dmg, {
      zone: h.zone,
      bone: h.bone,
      dir: d,
      at: h,
      kind: edge ? 'edge' : 'blunt',
      force: (w ? w.knock : 0.5) * (o.heavy ? 1.8 : 1),
      heavy: o.heavy,
      from: o.from,
    });
    if (o.from.club) this.g.stats.melee++;
  }
  wear(w) {
    const inv = this.g.inv,
      s = inv.meleeState;
    if (!s || s.id !== w.id) return;
    s.hp -= 1;
    if (s.hp <= 0) {
      this.g.audio.play('hitwood', { vol: 0.9, rate: 0.7 });
      this.g.hud.toast(w.name + ' broke');
      inv.breakMelee();
    } else if (s.hp === Math.round(w.dur * 0.2)) this.g.hud.toast(w.name + ' is close to breaking');
  }
  execute(z, p, from) {
    const g = this.g,
      d = [Math.sin(from.yaw) * 0.4, -0.8, Math.cos(from.yaw) * 0.4],
      h = { ...p, bone: B.head, zone: 'head' };
    this.gore(z, h, d, 1.3);
    z.wound(B.head, p.x, p.y + 0.1, p.z, ...d, 0.04);
    g.audio.play('flesh', { ...at(p), vol: 0.7 });
    g.audio.play('bone', { ...at(p), vol: 0.6 });
    g.noise(z.x, z.y, z.z, 2.5, 'melee');
    z.damage(999, { zone: 'head', bone: B.head, dir: d, at: h, kind: 'edge', force: 0.5, silent: true, from });
    g.stats.stealth++;
    if (g.inv.meleeState && from.melee) this.wear({ id: from.melee, name: from.club.d.name, dur: from.club.d.dur });
  }
  strikeWorld(h, w, d, from) {
    const g = this.g,
      p = g.glass.paneOf(h.c);
    if (p && !p.broken && !p.rail) {
      g.glass.break(p, h.x, h.y, h.z, d[0], d[2], 0.8);
      return;
    }
    if (h.c.door) h.c.door.struck?.(w, from);
    const k = KIND(h.surf);
    g.particles.impact(h, w ? k : 'wall');
    g.audio.play(k === 'metal' ? 'hitmetal' : k === 'wood' ? 'hitwood' : 'hitwall', { ...at(h), vol: 0.7 });
    g.noise(h.x, h.y, h.z, 11, 'impact');
  }
}
export const at = h => ({ x: h.x, y: h.y, z: h.z });
