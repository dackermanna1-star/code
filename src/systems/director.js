// Pacing: the clock, day and night, reinforcements, dynamic events, the Chief, and the thread of objectives that ends at the front doors.
import { RADIO } from '../data/story.js';
import { clamp, lerp, rng, smooth } from '../core/math.js';

export const DIFFS = {
  story: { n: 'Survivor', dmg: 0.65, hp: 0.85, loot: 1.35, tokens: 1, speed: 0.94, day: 480 },
  hard: { n: 'Hardened', dmg: 1, hp: 1, loot: 1, tokens: 2, speed: 1, day: 420 },
  grim: { n: 'No tomorrow', dmg: 1.45, hp: 1.15, loot: 0.7, tokens: 3, speed: 1.06, day: 360 },
};
const DAWN = 7.2,
  DUSK = 17.2; // the clock runs from first light to nightfall, then the night is measured in waves

export class Director {
  constructor(g) {
    this.g = g;
    this.day = 1;
    this.clock = DAWN + 1.6;
    this.night = false;
    this.nightT = 0;
    this.threat = 0;
    this.tension = 0;
    this.danger = 0;
    this.nextSpawn = 60;
    this.nextEvent = 150;
    this.obj = 'fuses';
    this.heat = 0;
    this.chief = null;
    this.chiefT = 260;
    this.lightT = 0;
  }
  setObj(o, quiet) {
    this.obj = o;
    if (!quiet) {
      this.g.hud.objective(o, true);
      this.g.audio.play('radio', { vol: 0.12 });
    }
    this.g.hud.dirty = true;
  }
  populate() {
    const g = this.g,
      R = g.view.rooms,
      id = Object.fromEntries(R.map((r, i) => [r.id, i])),
      put = (type, room, n, o = {}) => {
        for (let k = 0; k < n; k++) {
          const r = R[id[room]];
          for (let t = 0; t < 30; t++) {
            const x = rng.range(r.x0 + 1, r.x1 - 1),
              z = rng.range(r.z0 + 1, r.z1 - 1),
              nd = g.nav.node(x, r.y0, z, 2);
            if (
              nd < 0 ||
              g.nav.room[nd] !== id[room] ||
              (Math.hypot(g.nav.x[nd] - g.player.x, g.nav.z[nd] - g.player.z) < 9 && Math.abs(r.y0 - g.player.y) < 2)
            )
              continue;
            const q = g.zombies.spawn(type, g.nav.x[nd], g.nav.y[nd], g.nav.z[nd], { ...o, force: true });
            if (q && o.state) q.set(o.state);
            break;
          }
        }
      };
    for (const c of g.view.L.corpses) g.zombies.placeBody(c);
    put('shambler', 'A2', 1);
    put('drunk', 'FOOD', 1);
    put('shambler', 'A1', 2);
    put('dragger', 'CARE', 1);
    put('shambler', 'LARK', 1, { state: 'mimic', id: 'z_suit' });
    put('shambler', 'LARK', 1);
    put('shambler', 'HART', 2);
    put('runner', 'RIDG', 1);
    put('drunk', 'ARCD', 1);
    put('shambler', 'STOR', 1);
    put('dragger', 'BOOK', 1);
    put('guard', 'GEN', 1);
  }
  // an off-screen place the infected could plausibly have come from
  spawnPoint(min = 13, max = 34) {
    const g = this.g,
      p = g.player,
      n = g.nav;
    for (let i = 0; i < 40; i++) {
      const k = rng.int(n.N),
        d = n.dist[k] * n.cs;
      if (n.cost[k] > 1.5 || d < min || d > max || n.room[k] === PAWN || n.room[k] === DEN) continue;
      const e = Math.hypot(n.x[k] - p.x, n.z[k] - p.z);
      if (e < 8) continue;
      if (g.world.los(n.x[k], n.y[k] + 1.5, n.z[k], g.cam.cam.position.x, g.cam.cam.position.y, g.cam.cam.position.z)) continue;
      return k;
    }
    return -1;
  }
  pickType() {
    const n = this.day + (this.night ? 1 : 0) + (this.g.flags.power ? 1 : 0),
      w = { shambler: 6, drunk: 4, dragger: 3, guard: 0.6, runner: Math.min(4, 0.5 + n * 0.7), screamer: n > 1 ? 0.8 : 0, soldier: n > 1 ? 0.5 + n * 0.35 : 0 };
    if (this.g.zombies.list.some(z => z.type.scream)) w.screamer = 0;
    let s = 0;
    for (const k in w) s += w[k];
    let r = rng.next() * s;
    for (const k in w) {
      r -= w[k];
      if (r <= 0) return k;
    }
    return 'shambler';
  }
  // sends an infected that is already somewhere in the building toward the player
  recruit() {
    const g = this.g,
      p = g.player,
      L = g.zombies.list.filter(z => !z.aware && !z.down && ['idle', 'wander', 'search', 'eat'].includes(z.state) && Math.hypot(z.x - p.x, z.z - p.z) > 9);
    if (!L.length) return false;
    const z = rng.pick(L);
    z.reactT = rng.next();
    z.goal = { x: p.x + rng.gauss() * 3, y: p.y, z: p.z + rng.gauss() * 3 };
    z.path = null;
    z.hurry = true;
    z.set('investigate');
    return true;
  }
  wave(n, hunt = true) {
    const g = this.g,
      p = g.player;
    let made = 0;
    for (let i = 0; i < n; i++) {
      if (hunt && (g.zombies.roaming >= g.zombies.max || rng.chance(0.4)) && this.recruit()) {
        made++;
        continue;
      }
      const k = this.spawnPoint();
      if (k < 0) continue;
      const t = this.pickType();
      if (
        g.zombies.spawn(t, g.nav.x[k], g.nav.y[k], g.nav.z[k], {
          hunt: hunt ? { x: p.x + rng.gauss() * 4, y: p.y, z: p.z + rng.gauss() * 4 } : null,
          hpK: 1 + Math.min(0.4, (this.day - 1) * 0.08),
        })
      )
        made++;
    }
    return made;
  }
  screamed() {
    this.heat = Math.min(1, this.heat + 0.5);
    this.nextSpawn = Math.min(this.nextSpawn, 5);
  }
  noise(r) {
    this.heat = Math.min(1, this.heat + r * 0.0032);
  }

  update(dt) {
    const g = this.g,
      p = g.player,
      Z = g.zombies;
    this.heat = Math.max(0, this.heat - dt * 0.012);
    const near = Z.list.filter(z => z.aware && !z.dead && Math.hypot(z.x - p.x, z.z - p.z) < 16);
    this.danger = clamp(near.length * 0.3 + (p.state === 'grabbed' ? 0.5 : 0), 0, 1);
    this.tension = clamp(
      0.12 +
        (this.night ? 0.3 : 0) +
        this.heat * 0.4 +
        this.danger * 0.4 +
        (this.chief && !this.chief.dead ? clamp(1 - Math.hypot(this.chief.x - p.x, this.chief.z - p.z) / 22, 0, 0.5) : 0),
      0,
      1,
    );
    if (p.hp <= 0) return;
    if (!this.night) {
      this.clock += (dt * (DUSK - DAWN)) / g.diff.day;
      if (this.clock > DUSK - 0.7 && !this.warned) {
        this.warned = true;
        g.hud.banner('Dusk', 'Get behind the shutter');
        g.audio.play('groan', { vol: 0.5 });
      }
      if (this.clock >= DUSK) this.beginNight();
    } else this.updateNight(dt);
    this.nextSpawn -= dt * (1 + this.heat * 2.2);
    const cap = this.night ? 11 + this.day : 8 + this.day;
    if (this.nextSpawn <= 0) {
      this.nextSpawn = lerp(46, 20, clamp(this.day / 6, 0, 1)) * (this.night ? 0.45 : 1) * (0.8 + rng.next() * 0.5);
      if (Z.list.filter(z => z.state !== 'playdead').length < cap) this.wave(this.night ? 2 : 1, this.night || this.heat > 0.3);
    }
    if (this.duskIn > 0 && (this.duskIn -= dt) <= 0 && !this.night) this.clock = Math.max(this.clock, DUSK - 0.75);
    this.nextEvent -= dt;
    if (this.nextEvent <= 0) this.event();
    this.updateChief(dt);
    this.lights(dt);
  }
  event() {
    const g = this.g;
    this.nextEvent = 150 + rng.next() * 140;
    if (this.night || this.g.flags.truck) return;
    const e = rng.pick(['pack', 'cache', 'flicker', 'scream']);
    if (e === 'pack' && this.day + (g.flags.fuses || 0) > 1) {
      let n = 0;
      const k = this.spawnPoint(16, 40);
      if (k >= 0)
        for (let i = 0; i < 3; i++)
          if (
            g.zombies.spawn('runner', g.nav.x[k] + rng.gauss() * 0.6, g.nav.y[k], g.nav.z[k] + rng.gauss() * 0.6, {
              hunt: { x: g.player.x, y: g.player.y, z: g.player.z },
            })
          )
            n++;
      if (n) g.audio.play('far_scream', { vol: 0.5 });
    } else if (e === 'cache') this.dropCache();
    else if (e === 'scream') {
      g.audio.play('far_scream', { vol: 0.35 });
      this.wave(2, false);
    } else {
      this.flickerT = 6;
      g.audio.play('groan', { vol: 0.4 });
    }
  }
  // a relief crate lashed to a parachute comes through the skylight; the beeping draws everyone
  dropCache() {
    const g = this.g;
    if (this.cache && !this.cache.c.empty) return;
    const k = g.nav.node(-2 + rng.gauss() * 3, 0, 7.4 + rng.gauss(), 5);
    if (k < 0) return;
    const x = g.nav.x[k],
      y = g.nav.y[k],
      z = g.nav.z[k],
      m = this.cache?.m || g.dyn.prop('military_crate');
    m.visible = true;
    const c = { x, y: y + 0.4, z, name: 'NEQA airdrop', loot: 'cache', tier: 1 };
    const o = {
      type: 'container',
      id: 'drop',
      x,
      y: y + 0.4,
      z,
      r: 1.6,
      c,
      label: () => c.name,
      verb: () => 'Search',
      hold: 1,
      on: () => !c.empty && this.cache.t > 2,
      run: () => {
        g.interact.openContainer(c);
        g.audio.stop(this.cache.snd);
        this.cache.light && g.lights.remove(this.cache.light);
      },
    };
    g.interact.list.push(o);
    this.cache = { m, c, x, y, z, t: 0, h: 11, o };
    g.hud.banner('Airdrop', 'Atrium, ground floor');
  }
  updateCache(dt) {
    const c = this.cache;
    if (!c) return;
    const g = this.g;
    c.t += dt;
    if (c.h > 0) {
      c.v = (c.v || 0) + 9.8 * dt * 0.5;
      c.h = Math.max(0, c.h - c.v * dt);
      if (c.h === 0) {
        g.audio.play('metalfall', { x: c.x, y: c.y, z: c.z, vol: 1, ref: 4 });
        g.audio.play('thud', { x: c.x, y: c.y, z: c.z, vol: 1, ref: 4 });
        g.noise(c.x, c.y, c.z, 26, 'crash');
        if (Math.hypot(c.x - g.player.x, c.z - g.player.z) < 18) g.cam.shake(0.4);
        for (let i = 0; i < 14; i++) g.particles.smoke(c.x + rng.gauss() * 0.7, c.y + 0.1, c.z + rng.gauss() * 0.7, { s: 0.2, s1: 1.4, a: 0.22, life: 2.4 });
        c.light = g.lights.add({ x: c.x, y: c.y + 0.9, z: c.z, r: 6, c: [3, 0.25, 0.1], flick: t => ((t * 1.4) % 1 < 0.22 ? 1 : 0) });
      }
    }
    c.m.set(c.x, c.y + c.h, c.z, [Math.cos(0.3), 0, Math.sin(0.3), 0], 1, g.view.roomAt(c.x, c.y + c.h + 0.5, c.z));
    if (c.c.empty && c.light) {
      g.lights.remove(c.light);
      c.light = null;
    }
  }

  // ── the Chief: heavy, patient, follows the player's trail and comes back every night ──
  updateChief(dt) {
    const g = this.g,
      p = g.player;
    this.updateCache(dt);
    if (this.chief && (this.chief.dead || !g.zombies.list.includes(this.chief))) {
      if (!this.chief.counted) {
        this.chief.counted = true;
        this.chief.loot = 'cache';
        this.chief.searchable = true;
        this.chiefT = 420;
        g.hud.banner('The Chief is down', 'For now');
      }
      this.chief = null;
    }
    if (!this.chief) {
      this.chiefT -= dt * (this.night ? 1.6 : 1);
      if (this.chiefT <= 0 && this.day + (g.flags.fuses || 0) >= 2) {
        const k = this.spawnPoint(18, 46);
        if (k >= 0) {
          this.chief = g.zombies.spawn('fire', g.nav.x[k], g.nav.y[k], g.nav.z[k], {
            force: true,
            hpK: 1.7 + this.day * 0.15,
            hunt: { x: p.x, y: p.y, z: p.z },
          });
          if (this.chief) {
            this.chief.chief = true;
            this.trackT = 0;
            g.audio.play('groan', { vol: 0.6, rate: 0.7 });
          }
        } else this.chiefT = 20;
      }
      return;
    }
    const c = this.chief;
    this.trackT -= dt;
    if (this.trackT <= 0) {
      this.trackT = 9;
      if (!c.aware && c.state !== 'investigate' && p.room !== PAWN) c.hear(p.x, p.y, p.z, 10, 'trail');
    }
    c.hissT = (c.hissT || 0) - dt;
    if (c.hissT <= 0) {
      c.hissT = 3.4;
      g.audio.play('breath', { x: c.x, y: c.y + 1.6, z: c.z, vol: 0.9, rate: 0.55, ref: 3 });
    }
  }

  // ── night ──
  beginNight() {
    const g = this.g;
    this.night = true;
    this.nightT = 0;
    this.waves = 2 + Math.min(4, this.day) + (g.flags.called ? 2 : 0);
    this.waveI = 0;
    this.waveT = 12;
    g.hud.banner(`Night ${this.day}`, 'They wake up hungry');
    g.audio.sting(0.9);
    g.audio.play('far_scream', { vol: 0.6 });
    this.nextSpawn = 8;
  }
  updateNight(dt) {
    const g = this.g;
    this.nightT += dt;
    this.waveT -= dt;
    const len = this.waves * 42 + 20;
    this.nightLen = len;
    if (this.waveT <= 0 && this.waveI < this.waves) {
      this.waveI++;
      this.waveT = 42;
      const n = this.wave(2 + Math.ceil(this.day * 0.7) + (this.waveI === this.waves ? 2 : 0));
      if (n) g.audio.play('z_scream', { vol: 0.25, rate: 0.8 });
    }
    if (this.nightT > len) this.endNight();
  }
  endNight() {
    const g = this.g;
    this.night = false;
    this.warned = false;
    this.day++;
    this.clock = DAWN;
    g.stats.nights++;
    if (g.flags.called && !g.flags.truck) {
      g.flags.truck = true;
      this.setObj('exit');
      g.hud.banner('Headlights', 'The truck is at the main entrance');
      g.audio.play('gen_loop', { x: 0, y: 1, z: 30, vol: 0.8, ref: 5, loop: 1 });
      g.openFront?.();
    } else g.hud.banner(`Day ${this.day}`, 'You made it to morning');
    for (const z of g.zombies.list)
      if (!z.onScreen && Math.hypot(z.x - g.player.x, z.z - g.player.z) > 14 && rng.chance(0.5)) {
        z.aware = false;
        z.set('wander');
      }
    this.restock();
    g.save();
  }
  restock() {
    let n = 0;
    for (const o of this.g.interact.list)
      if (o.type === 'container' && o.c.empty && rng.chance(0.16)) {
        o.c.empty = false;
        o.c.items = null;
        o.c.opened = false;
        n++;
      }
    return n;
  }
  rest() {
    const g = this.g;
    if (g.zombies.list.some(z => z.aware && Math.hypot(z.x - g.player.x, z.z - g.player.z) < 18)) return g.hud.toast('Not while they are this close');
    if (this.night) return g.hud.toast('Nobody sleeps through this');
    g.fade(() => {
      this.clock = this.clock < DUSK - 1 ? DUSK - 0.72 : this.clock;
      g.player.hp = Math.min(100, g.player.hp + 35);
      g.player.stam = 100;
      g.player.exert = 0;
      g.player.bleed = 0;
      g.save();
      g.hud.toast('Rested. It will be dark soon.');
    });
  }

  // ── objectives ──
  onFuse() {
    const g = this.g,
      n = g.flags.fuses;
    g.hud.objective('fuses', true);
    this.heat = Math.min(1, this.heat + 0.15);
    if (n >= 3) this.setObj('power');
    g.save();
  }
  powerUp() {
    const g = this.g,
      i = g.inv;
    if (i.count('fuse') + (g.flags.fitted || 0) < 3) return g.hud.toast('It needs three fuses');
    i.take('fuse', 3);
    g.flags.fitted = 3;
    g.flags.power = true;
    g.audio.play('click', { vol: 1, rate: 0.6 });
    g.audio.play('gen_loop', { x: 21.6, y: 1, z: -20.4, vol: 1, ref: 3.4, loop: 1 });
    g.noise(21.6, 1, -20.4, 60, 'power', null);
    this.powerT = 0;
    this.heat = 1;
    this.setObj('radio');
    g.hud.banner('Mains on', 'Everything in the building heard that');
    this.wave(4);
    this.nextSpawn = 14;
    g.save();
  }
  callRadio() {
    const g = this.g;
    if (!g.flags.power) return g.hud.toast('Dead. It needs mains power.');
    g.flags.called = true;
    g.audio.play('radio', { vol: 0.5 });
    RADIO.forEach((l, i) => g.hud.say('Ashford', l, i * 4.4, 4.2));
    this.setObj('hold');
    this.duskIn = 17;
    g.save();
  }
  truckText() {
    return this.night ? `${Math.max(0, Math.ceil((this.nightLen || 0) - this.nightT))} s to first light` : 'It will come at first light';
  }
  leave() {
    this.g.ending();
  }

  // ── light: sun angle colour, storm cloud, night, mains with failing tubes ──
  sky() {
    const g = this.g;
    let day = this.night ? 0 : smooth(DAWN - 0.4, DAWN + 1.4, this.clock) * (1 - smooth(DUSK - 1.5, DUSK, this.clock));
    if (this.night) day = Math.max(0, 1 - this.nightT / 6) * 0.02;
    const warm = this.night ? 0 : 1 - smooth(DAWN + 0.5, DAWN + 3.2, this.clock) * (1 - smooth(DUSK - 3.4, DUSK - 0.8, this.clock));
    const sky = lerp(0.035, 1, day),
      sun = day * lerp(1, 0.8, warm);
    const P = this.powerT !== undefined ? ((this.powerT += 0), this.powerT) : 0;
    let pw = g.flags.power ? smooth(0.2, 1.6, P) : 0;
    if (pw > 0 && pw < 1) pw *= 0.55 + 0.45 * Math.sign(Math.sin(P * 43));
    return {
      gain: { sky, sun, emerg: g.flags.power ? 0.55 : 1, power: pw },
      skyCol: this.night ? [0.55, 0.72, 1.25] : [lerp(1, 1.12, warm), 1, lerp(1, 0.84, warm)],
      sunCol: [lerp(1, 1.25, warm), lerp(1, 0.82, warm), lerp(1, 0.52, warm)],
      direct: sun,
    };
  }
  lights(dt) {
    if (this.powerT !== undefined) this.powerT += dt;
    this.lightT -= dt;
    const key = this.g.flags.power && this.powerT < 2 ? 'boot' : '';
    if (this.lightT > 0 && !key) return;
    this.lightT = this.night ? 5 : 3;
    if (key) this.lightT = 0.1;
    this.g.setLight(this.sky());
  }
  hour() {
    if (this.night) {
      const f = this.nightT / (this.nightLen || 200),
        h = (17.2 + f * 14) % 24;
      return h;
    }
    return this.clock;
  }
  save() {
    return { day: this.day, clock: this.night ? DUSK - 0.3 : this.clock, obj: this.obj, chiefT: this.chief ? 60 : this.chiefT };
  }
  load(s) {
    Object.assign(this, { day: s.day, clock: s.clock, obj: s.obj, chiefT: s.chiefT, night: false });
    if (this.g.flags.power) this.powerT = 5;
  }
}
const PAWN = 23,
  DEN = 21;
