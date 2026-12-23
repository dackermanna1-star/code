// Owns every infected and every body: spawning, level of detail, crowd spacing, shared alerts and attack turns.
import { Zombie } from '../chars/zombie.js';
import { U } from '../render/materials.js';
import { B } from '../anim/clips.js';
import { rng, clamp } from '../core/math.js';

export class Zombies {
  constructor(g) {
    this.g = g;
    this.list = [];
    this.corpses = [];
    this.occ = [];
    this.max = 16;
    this.frame = 0;
    this.kills = 0;
  }
  get alive() {
    return this.list.length;
  }
  get roaming() {
    let n = 0;
    for (const z of this.list) if (z.state !== 'playdead' && z.state !== 'mimic') n++;
    return n;
  }
  targets() {
    return this.corpses.length ? this.list.concat(this.corpses.filter(c => Math.hypot(c.x - this.g.player.x, c.z - this.g.player.z) < 14)) : this.list;
  }
  spawn(type, x, y, z, o = {}) {
    const g = this.g;
    if (this.roaming >= this.max + (o.force ? 8 : 0) || !g.charLib.live.free.length) return null;
    const z_ = new Zombie(g, type, { x, y, z, yaw: o.yaw ?? rng.next() * 6.283, hpK: (g.diff?.hp ?? 1) * (o.hpK || 1), ...o });
    this.list.push(z_);
    if (o.hunt) {
      z_.goal = { ...o.hunt };
      z_.set('investigate');
      z_.hurry = true;
    }
    return z_;
  }
  // a corpse placed by the level: lies in one of the get-up clips' first frames; some of them are not finished
  placeBody(c) {
    const g = this.g,
      id = c.c,
      kind = id === 'z_soldier' ? 'soldier' : id === 'z_fire' ? 'fire' : id === 'z_guard' ? 'guard' : 'shambler',
      z = new Zombie(g, kind, { id, x: c.x, y: c.y, z: c.z, yaw: c.yaw });
    const clip = c.cot ? 'getup_back' : rng.pick(['getup_front', 'getup_back', 'getup_front2']);
    z.anim.play(clip, { rate: 0, hl: 0.001, hold: false });
    z.anim.update(1 / 60, null);
    z.anim.update(1 / 60, null);
    z.ik = 0;
    z.set('playdead');
    z.room = g.view.roomAt(c.x, c.y + 0.5, c.z);
    z.mesh.room(z.room);
    z.pose(1 / 60);
    z.pose(1 / 60);
    z.posed = true;
    if (c.still) {
      z.set('dead');
      z.hp = 0;
      z.pooled = true;
      z.mesh.freeze();
      z.loot = c.loot;
      z.searchable = !!c.loot;
      this.corpses.push(z);
    } else {
      this.list.push(z);
      z.loot = c.loot;
    }
    return z;
  }
  // how much bodies pressing in slow the player down
  crowd(p) {
    let n = 0;
    for (const z of this.list) if (!z.down && !z.dead && Math.abs(z.y - p.y) < 1 && Math.hypot(z.x - p.x, z.z - p.z) < 0.8) n++;
    return clamp(n / 2, 0, 1);
  }
  near(z, r) {
    let n = 0;
    for (const o of this.list) if (o !== z && !o.dead && Math.abs(o.y - z.y) < 1 && Math.hypot(o.x - z.x, o.z - z.z) < r) n++;
    return n;
  }
  // someone else is already standing between this one and where it is heading
  queued(z) {
    const s = Math.sin(z.wantYaw),
      c = Math.cos(z.wantYaw);
    for (const o of this.list) {
      if (o === z || o.down || o.dead || o.dist > z.dist || Math.abs(o.y - z.y) > 1) continue;
      const dx = o.x - z.x,
        dz = o.z - z.z,
        d = Math.hypot(dx, dz);
      if (d < 0.78 && dx * s + dz * c > d * 0.72) return true;
    }
    return false;
  }
  separate(e, dt) {
    const p = this.g.player;
    for (const o of this.list) {
      if (o === e || o.dead || o.down || (o.state === 'grab' && e.isPlayer) || (o.crawler && !e.isPlayer) || o.state === 'playdead') continue;
      const dx = (e.isPlayer ? e.sx : e.x) - o.x,
        dz = (e.isPlayer ? e.sz : e.z) - o.z,
        d = Math.hypot(dx, dz),
        m = e.isPlayer ? 0.46 : 0.54;
      if (d < m && d > 1e-4 && Math.abs(o.y - e.y) < 1.2) {
        const k = (Math.min(1, dt * (e.isPlayer ? 7 : 20)) * (m - d)) / d;
        if (e.isPlayer) {
          e.sx += dx * k;
          e.sz += dz * k;
        } else {
          e.x += dx * k;
          e.z += dz * k;
        }
      }
    }
    if (!e.isPlayer && p.hp > 0) {
      const dx = e.x - p.x,
        dz = e.z - p.z,
        d = Math.hypot(dx, dz),
        m = 0.56;
      if (d < m && d > 1e-4 && Math.abs(p.y - e.y) < 1.2) {
        const k = (Math.min(1, dt * 12) * (m - d)) / d;
        e.x += dx * k;
        e.z += dz * k;
      }
    }
  }
  // at most two attack at once; the rest wait their turn or circle
  tokens(z) {
    let n = 0;
    for (const o of this.list) if (o !== z && (o.state === 'attack' || o.state === 'grab')) n++;
    return n < (this.g.diff?.tokens ?? 2);
  }
  rally(z, r) {
    for (const o of this.list)
      if (o !== z && !o.aware && !o.dead && Math.abs(o.y - z.y) < 2 && Math.hypot(o.x - z.x, o.z - z.z) < r) {
        const p = this.g.player;
        o.hear(p.x, p.y, p.z, 8, 'call', z);
      }
  }
  onNoise(x, y, z, r, kind, src) {
    const w = this.g.world;
    for (const o of this.list) {
      if (o === src || o.dead) continue;
      const dy = Math.abs(o.y - y),
        d = Math.hypot(o.x - x, o.z - z) + (dy > 2 ? 5 : dy);
      if (d > r * 1.35) continue;
      const open = d < 2 || w.los(o.x, o.y + 1.6, o.z, x, y + 1.2, z);
      if (d > (open ? r : r * 0.62)) continue;
      if (o.state !== 'idle' || rng.chance(1.15 - d / r)) o.hear(x, y, z, r, kind, src);
    }
  }
  onDeath(z, i) {
    const k = this.list.indexOf(z);
    if (k >= 0) this.list.splice(k, 1);
    this.corpses.push(z);
    this.kills++;
    this.g.onKill?.(z, i);
    while (this.corpses.length > 60) {
      const c = this.corpses.find(c => !c.onScreen && c.mesh.frozen && !c.loot) || this.corpses.find(c => c.mesh.frozen);
      if (!c) break;
      this.corpses.splice(this.corpses.indexOf(c), 1);
      c.dispose();
    }
  }
  update(dt, frustum) {
    const g = this.g,
      L = this.list,
      vis = g.view.vis,
      cam = g.cam.cam.position;
    this.frame++;
    const test = z => {
      const r = z.mesh.visible;
      const v = (!vis || vis[z.room] || Math.hypot(z.x - cam.x, z.z - cam.z) < 3) && sphere(frustum, z.x, z.y + 0.9, z.z, 1.4);
      z.onScreen = !!v;
      const d = Math.hypot(z.x - cam.x, z.z - cam.z),
        shadow = d < 14;
      if (v !== r || z.shOn !== shadow) {
        z.shOn = shadow;
        for (const p of z.mesh.parts) p.visible = v;
        z.mesh.sh.visible = (v || d < 9) && shadow;
        if (z.mesh.hsh) z.mesh.hsh.visible = z.mesh.sh.visible;
      }
      z.mesh.setLod(d > 9);
      if (z.mesh.hair) z.mesh.hair.visible = v && d < 22;
      return d;
    };
    for (let i = L.length - 1; i >= 0; i--) {
      const z = L[i];
      if (!z) continue;
      const d = test(z);
      let h = dt;
      if (d > 24 && !z.aware && !z.rag) {
        z.acc = (z.acc || 0) + dt;
        if ((this.frame + z.uid) % 3) continue;
        h = Math.min(0.08, z.acc);
        z.acc = 0;
      }
      z.update(h);
    }
    for (const c of this.corpses) {
      test(c);
      if (c.rag || !c.mesh.frozen) c.update(dt);
    }
    // soft contact shadows under everyone nearby
    const O = U.uOcc.value;
    let n = 0;
    const add = (c, b, r) => {
      if (n < 20) {
        O[n++].set(c.rig.P[b * 3], c.rig.P[b * 3 + 1], c.rig.P[b * 3 + 2], r);
      }
    };
    const near = [g.player, ...L, ...this.corpses]
      .filter(c => c.onScreen !== false)
      .map(c => [Math.hypot(c.x - cam.x, c.z - cam.z), c])
      .sort((a, b) => a[0] - b[0]);
    for (const [d, c] of near) {
      if (n > 16 || d > 14) break;
      add(c, B.hips, 0.16);
      add(c, B.lfoot, 0.09);
      add(c, B.rfoot, 0.09);
      if (d < 5) add(c, B.chest, 0.17);
    }
    U.uOccN.value = n;
  }
  clear() {
    for (const z of [...this.list, ...this.corpses]) {
      if (z.rag) this.g.physics.removeRagdoll(z.rag);
      z.dispose();
    }
    this.list.length = this.corpses.length = 0;
  }
}
const sphere = (f, x, y, z, r) => {
  for (const p of f.planes) if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < -r) return false;
  return true;
};
