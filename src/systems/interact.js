// Finds the thing the player is most plausibly reaching for, and runs it: containers, bodies, doors, notes, fixtures, pickups.
import { rollLoot } from './inventory.js';
import { PICKUPS, ITEMS } from '../data/items.js';
import { NOTES } from '../data/story.js';
import { MELEE } from '../combat/arms.js';
import { B } from '../anim/clips.js';
import { rng, wrap } from '../core/math.js';
import { axis, qmul } from '../anim/quat.js';

const HOLD = { container: 0.7, body: 0.8 };
export class Interact {
  constructor(g) {
    this.g = g;
    const L = g.view.L;
    this.list = [];
    this.hold = 0;
    this.cur = null;
    const add = o => {
      this.list.push(o);
      return o;
    };
    L.containers.forEach((c, i) =>
      add({
        type: 'container',
        id: 'c' + i,
        x: c.x,
        y: c.y,
        z: c.z,
        r: 1.35,
        c,
        label: () => c.name,
        verb: () => (c.opened ? 'Look again' : 'Search'),
        hold: HOLD.container,
        on: () => !c.empty,
        run: () => this.openContainer(c),
      }),
    );
    for (const d of g.doors.list)
      add({
        type: 'door',
        x: d.x,
        y: d.y + 1.05,
        z: d.z,
        r: d.shutter ? 1.9 : 1.5,
        label: () => d.label,
        verb: () => d.verb,
        on: () => !d.moving && !(d.secret && d.to),
        run: () => d.use(g.player),
      });
    L.notes.forEach(n => {
      if (!NOTES[n.id]) return;
      const m = g.dyn.prop('notepad');
      m.set(n.x, n.y, n.z, axis(0, 1, 0, rng.next() * 6), 0.8, g.view.roomAt(n.x, n.y + 0.2, n.z));
      add({
        type: 'note',
        id: n.id,
        x: n.x,
        y: n.y,
        z: n.z,
        r: 1.4,
        m,
        label: () => NOTES[n.id].t,
        verb: () => 'Read',
        on: () => true,
        run: () => this.readNote(n.id),
      });
    });
    PICKUPS.forEach((p, i) => this.addPickup({ key: 'p' + i, ...p }));
    const P = L.pois;
    add({
      type: 'use',
      x: P.trader.cx,
      y: P.trader.y + 1.1,
      z: P.trader.cz - 0.4,
      r: 1.7,
      label: () => 'Marsh',
      verb: () => 'Trade',
      on: () => true,
      run: () => g.menus.open('trade'),
    });
    add({
      type: 'use',
      x: P.bench.x,
      y: P.bench.y,
      z: P.bench.z,
      r: 1.6,
      label: () => 'Workbench',
      verb: () => 'Use',
      on: () => true,
      run: () => g.menus.open('bench'),
    });
    add({
      type: 'use',
      x: P.stash.x,
      y: P.stash.y,
      z: P.stash.z,
      r: 1.4,
      label: () => 'Stash',
      verb: () => 'Open',
      on: () => true,
      run: () => g.menus.open('stash'),
    });
    add({
      type: 'use',
      x: P.bed.x,
      y: P.bed.y,
      z: P.bed.z,
      r: 1.6,
      label: () => 'Cot',
      verb: () => 'Rest until dusk or dawn',
      hold: 0.8,
      on: () => true,
      run: () => g.director.rest(),
    });
    add({
      type: 'use',
      x: P.fusebox.x,
      y: P.fusebox.y,
      z: P.fusebox.z,
      r: 1.6,
      label: () => 'Main panel',
      verb: () =>
        g.flags.power
          ? 'Mains on'
          : g.inv.count('fuse') + (g.flags.fitted || 0) >= 3
            ? 'Fit fuses, throw the breaker'
            : `Needs three fuses (${g.inv.count('fuse')})`,
      hold: 1.6,
      on: () => !g.flags.power,
      run: () => g.director.powerUp(),
    });
    add({
      type: 'use',
      x: P.radio.x,
      y: P.radio.y,
      z: P.radio.z,
      r: 1.7,
      label: () => 'Radio, channel 6',
      verb: () => (g.flags.power ? (g.flags.called ? 'Listening' : 'Call Ashford') : 'No power'),
      hold: 1.2,
      on: () => !g.flags.called,
      run: () => g.director.callRadio(),
    });
    add({
      type: 'use',
      x: P.exit.x,
      y: P.exit.y + 1,
      z: P.exit.z,
      r: 2.6,
      label: () => 'Relief truck',
      verb: () => 'Leave Harrow Creek',
      hold: 1,
      on: () => !!g.flags.truck,
      run: () => g.director.leave(),
    });
    this.fuses = [];
  }
  placeFuses(ids) {
    for (const f of this.fuses) f.m.dispose();
    this.list = this.list.filter(o => o.type !== 'fuse');
    this.fuses = [];
    const F = this.g.view.L.pois.fuses;
    for (const i of ids) {
      const p = F[i],
        m = this.g.dyn.group([{ g: fuseGeo(), m: this.g.dyn.matFor('L:brass'), n: 'f' }]);
      m.set(p.x, p.y, p.z, axis(0, 1, 0, i), 1, this.g.view.roomAt(p.x, p.y + 0.2, p.z));
      this.fuses.push({ m });
      const o = {
        type: 'fuse',
        id: i,
        x: p.x,
        y: p.y,
        z: p.z,
        r: 1.5,
        m,
        label: () => ITEMS.fuse.n,
        verb: () => 'Take',
        on: () => !o.taken,
        run: () => {
          o.taken = true;
          m.visible = false;
          const g = this.g;
          g.inv.add('fuse', 1);
          g.flags.fuses = (g.flags.fuses || 0) + 1;
          g.audio.play('equip', { vol: 0.6 });
          g.director.onFuse(i);
        },
      };
      this.list.push(o);
    }
  }
  addPickup(p) {
    const g = this.g,
      m = g.dyn.prop(MELEE[p.id].prop),
      q = new Float32Array(4);
    qmul(q, 0, axis(0, 1, 0, p.yaw), 0, axis(1, 0, 0, Math.PI / 2), 0);
    const y = p.y + 0.035;
    m.set(p.x, y, p.z, q, 1, g.view.roomAt(p.x, p.y + 0.4, p.z));
    const o = {
      type: 'pickup',
      key: p.key,
      p,
      x: p.x,
      y: p.y + 0.1,
      z: p.z,
      r: 1.5,
      m,
      label: () => MELEE[p.id].name,
      verb: () => (g.inv.meleeState ? 'Swap for' : 'Take'),
      on: () => !o.taken,
      run: () => {
        o.taken = true;
        m.visible = false;
        const old = g.inv.giveMelee(p.id, p.hp);
        g.player.weapon = 'melee';
        g.audio.play('equip', { vol: 0.6 });
        if (old)
          this.addPickup({
            id: old.id,
            hp: old.hp,
            x: g.player.x,
            y: g.world.ground(g.player.x, g.player.y, g.player.z).y,
            z: g.player.z,
            yaw: rng.next() * 6,
          });
      },
    };
    this.list.push(o);
    return o;
  }
  readNote(id) {
    const g = this.g;
    g.flags.notes ||= {};
    const first = !g.flags.notes[id];
    g.flags.notes[id] = 1;
    g.audio.play('step_carpet', { vol: 0.15, rate: 1.6 });
    g.menus.open('note', id);
    if (first && id === 'mom1' && !g.inv.has('key_maint')) {
      g.inv.add('key_maint');
    }
    if (first && id === 'theo3') {
      g.inv.add('bunny');
      g.flags.theo = true;
    }
  }
  openContainer(c) {
    const g = this.g;
    if (!c.items) {
      c.items = rollLoot(g, c.loot, c.tier || 0);
      c.opened = true;
    }
    g.audio.play('equip', { x: c.x, y: c.y, z: c.z, vol: 0.4 });
    this.takeAll(c);
  }
  // takes what fits; the rest stays and the container can be searched again
  takeAll(c) {
    const g = this.g;
    let left = 0,
      got = 0;
    for (const k in c.items) {
      const n = g.inv.add(k, c.items[k]);
      got += n;
      c.items[k] -= n;
      if (c.items[k] <= 0) delete c.items[k];
      else left += c.items[k];
    }
    if (!got && !left) g.hud.toast('Empty');
    else if (left) g.hud.toast(got ? 'No room for the rest' : 'Carrying too much');
    c.empty = !left;
    g.stats.looted++;
  }
  searchBody(z) {
    const g = this.g;
    if (!z.items) {
      z.items = rollLoot(g, z.loot || 'zombie');
      if (z.id === 'z_guard' && !g.inv.has('key_sec') && !g.flags.cardFound) {
        z.items.key_sec = 1;
        g.flags.cardFound = true;
      }
    }
    this.takeAll(z);
    if (z.empty) z.searchable = false;
    g.audio.play('cloth', { vol: 0.5 });
  }
  update(dt, inp) {
    const g = this.g,
      p = g.player;
    if (g.mode !== 'play' || p.hp <= 0 || p.state !== 'move') {
      this.cur = null;
      this.hold = 0;
      g.hud.prompt(null);
      return;
    }
    const cy = g.cam.yaw;
    let best = null,
      bs = 1e9;
    const consider = (o, x, y, z, r) => {
      const dx = x - p.x,
        dz = z - p.z,
        d = Math.hypot(dx, dz);
      if (d > r || y < p.y - 0.6 || y > p.y + 2.3) return;
      const a = Math.abs(wrap(Math.atan2(dx, dz) - cy));
      if (a > 1.25 && d > 0.55) return;
      const s = d + a * 0.8 - (o.type === 'fuse' || o.type === 'pickup' || o.type === 'note' ? 0.35 : 0);
      if (s < bs) {
        bs = s;
        best = o;
      }
    };
    for (const o of this.list) if (Math.abs(o.x - p.x) < 3 && Math.abs(o.z - p.z) < 3 && o.on()) consider(o, o.x, o.y, o.z, o.r);
    for (const z of g.zombies.corpses)
      if (z.searchable && !z.empty && Math.abs(z.x - p.x) < 2 && Math.abs(z.z - p.z) < 2) {
        const h = z.joint(B.hips);
        consider((z.act ||= {}), h.x, Math.max(h.y, p.y), h.z, 1.25);
        if (best === z.act)
          Object.assign(z.act, {
            type: 'body',
            x: h.x,
            y: h.y + 0.15,
            z: h.z,
            label: () => (z.id === 'z_soldier' ? 'Soldier' : z.id === 'z_guard' ? 'Security guard' : 'Body'),
            verb: () => 'Search',
            hold: HOLD.body,
            run: () => this.searchBody(z),
          });
      }
    if (best !== this.cur) {
      this.cur = best;
      this.hold = 0;
    }
    const c = this.cur;
    if (!c) {
      g.hud.prompt(null);
      return;
    }
    const T = c.hold || 0;
    if (inp.held('use')) {
      if (T) {
        if (inp.pressed('use')) {
          this.armed = true;
          if (c.type === 'container' || c.type === 'body') g.audio.play('cloth', { vol: 0.3 });
        }
        if (this.armed) {
          this.hold += dt;
          if (this.hold >= T) {
            this.hold = 0;
            this.armed = false;
            c.run();
          }
        }
      } else if (inp.pressed('use')) c.run();
    } else {
      this.hold = Math.max(0, this.hold - dt * 4);
      this.armed = false;
    }
    p.searching = this.hold > 0;
    g.hud.prompt(c, T ? this.hold / T : 0);
  }
  reset() {
    this.placeFuses([]);
    for (const o of this.list.filter(o => o.type === 'pickup' && !o.key)) o.m.dispose();
    this.list = this.list.filter(o => o.id !== 'drop' && (o.type !== 'pickup' || o.key));
    for (const o of this.list) {
      if (o.type === 'container') Object.assign(o.c, { items: null, opened: false, empty: false });
      if (o.type === 'pickup') {
        o.taken = false;
        o.m.visible = true;
      }
    }
    this.cur = null;
    this.g.hud.prompt(null);
  }
  save() {
    return {
      c: this.list.filter(o => o.type === 'container' && o.c.opened).map(o => [o.id, o.c.items, o.c.empty]),
      p: this.list.filter(o => o.type === 'pickup' && o.key && o.taken).map(o => o.key),
      d: this.list.filter(o => o.type === 'pickup' && !o.key && !o.taken).map(o => o.p),
    };
  }
  load(s) {
    const by = Object.fromEntries(this.list.filter(o => o.type === 'container').map(o => [o.id, o.c]));
    for (const [id, items, empty] of s.c) if (by[id]) Object.assign(by[id], { items, empty, opened: true });
    for (const o of this.list)
      if (o.type === 'pickup' && s.p.includes(o.key)) {
        o.taken = true;
        o.m.visible = false;
      }
    for (const p of s.d || []) this.addPickup(p);
  }
}
let FG;
import * as THREE from 'three';
const fuseGeo = () =>
  (FG ||= (() => {
    const a = new THREE.CylinderGeometry(0.035, 0.035, 0.17, 18);
    a.rotateZ(Math.PI / 2);
    a.translate(0, 0.036, 0);
    return a;
  })());
