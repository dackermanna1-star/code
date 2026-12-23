// Combustion model. Each item carries temperature, fuel, char and wetness; burning items exchange heat with neighbours by
// flame contact (strongly upward), clusters radiate along Monte-Carlo rays, and the hot gas layer from the fluid solver
// preheats whatever it touches, so growth, aisle-jumping and near-ceiling flashover all come out of the same few rules.
import { VOL } from '../config.js';
import { DORMANT, AWAKE, GONE, STATIC } from '../world/items.js';
import { clamp, lerp } from '../util.js';
import { voxelize } from '../world/layout.js';
const AMB = 20,
  SW = 768,
  SH = 576;
const rnd = Math.random;
export const STAGES = ['No fire', 'Ignition', 'Growth', 'Fully developed', 'Decay'];
export class Fire {
  constructor(items, store, pipe, parts, scorch) {
    Object.assign(this, { items, store, pipe, parts, scorch });
    const c = items.cap;
    this.I = new Float32Array(c);
    this.last = new Float32Array(c);
    this.hot = [];
    this.isHot = new Uint8Array(c);
    this.area = new Float32Array(c);
    for (let i = 0; i < items.n; i++) {
      const h = items.half,
        k = i * 3;
      this.area[i] = 8 * (h[k] * h[k + 1] + h[k + 1] * h[k + 2] + h[k] * h[k + 2]);
    }
    this.time = 0;
    this.speed = 1.5;
    this.cells = new Map();
    this.pools = [];
    this.clusters = Array.from({ length: 8 }, () => ({ on: false, x: 0, y: 0, z: 0, p: 0, r: 1, n: 0, blue: 0, seed: rnd() * 99 }));
    this.stats = { hrr: 0, peak: 0, burning: 0, burned: 0, gas: 20, layer: 10.4, cover: 0, stage: 0, maxHrr: 0, water: 0, heads: 0 };
    this.log = [];
    this.gasTex = pipe.smokeData;
    this.vel = null;
    this.hotCells = new Int32Array(4096);
    this.nHotCells = 0;
    this.sprinklers = store.sprinklers.map(([x, y, z]) => ({ x, y, z, on: false, t: 0, heat: 0 }));
    this.autoSprinklers = false;
    this.sound = () => {};
    this.flames = [];
    this.srcT = 0;
    this.radT = 0;
    this.occT = 0;
    this.scT = 0;
    this.collapsedSteel = 0;
    this.k = { contact: 7.1, grow: 0.14, rad: 1, burn: 0.4, gas: 19 };
    this.burners = [];
    this.spills = [];
    this.extra = [];
  }
  note(msg) {
    this.log.unshift({ t: this.time, msg });
    if (this.log.length > 6) this.log.pop();
  }
  def(i) {
    return this.items.types[this.items.type[i]].matDef;
  }
  track(i) {
    if (!this.isHot[i]) {
      this.isHot[i] = 1;
      this.hot.push(i);
      this.last[i] = this.time;
    }
  }
  cap(i) {
    const m = this.def(i);
    return m.cp * (6 + 4.2 * Math.sqrt(this.items.types[this.items.type[i]].mass));
  } // surfaces heat first, so this grows slower than mass
  heat(i, q) {
    // q: kJ-ish. Wet or powder-coated surfaces spend it on evaporation first
    const it = this.items;
    if (it.st[i] === GONE || it.st[i] === STATIC) return;
    if (it.wet[i] > 0.02) {
      const e = Math.min(q * 0.85, it.wet[i] * 260);
      it.wet[i] -= e / 260;
      q -= e;
    }
    const cap = it.burning[i] ? Math.max(it.temp[i], 720) : 1150;
    it.temp[i] = Math.min(cap, it.temp[i] + (q / this.cap(i)) * 14);
    this.track(i);
  }
  ignite(i, force) {
    const it = this.items,
      m = this.def(i);
    if (it.burning[i] || it.fuel[i] <= 0.02 || m.ig > 5000 || it.st[i] === GONE || it.st[i] === STATIC || (it.wet[i] > 0.3 && !force)) return false;
    it.burning[i] = 1;
    it.temp[i] = Math.max(it.temp[i], m.ig + 40);
    this.I[i] = Math.max(this.I[i], 0.06);
    this.track(i);
    if (this.first === undefined) {
      this.first = this.time;
      this.note('Ignition: ' + it.types[it.type[i]].name);
    }
    return true;
  }
  gasAt(x, y, z, ch = 1) {
    const a = clamp(Math.floor((x + 48) / VOL.cx), 0, VOL.nx - 1),
      b = clamp(Math.floor(y / VOL.cy), 0, VOL.ny - 1),
      c = clamp(Math.floor((z + 36) / VOL.cz), 0, VOL.nz - 1);
    return this.gasTex[(a + VOL.nx * (c + VOL.nz * b)) * 4 + ch] / 255;
  }
  windAt(x, y, z, k) {
    if (!this.vel) return 0;
    const a = clamp(Math.floor((x + 48) / VOL.cx), 0, VOL.nx - 1),
      b = clamp(Math.floor(y / VOL.cy), 0, VOL.ny - 1),
      c = clamp(Math.floor((z + 36) / VOL.cz), 0, VOL.nz - 1);
    return this.vel[(a + VOL.nx * (c + VOL.nz * b)) * 3 + k] / 16;
  }
  pool(x, z, r, fuel, blue) {
    for (const p of this.pools)
      if (Math.hypot(p.x - x, p.z - z) < p.r + r * 0.5) {
        p.rt = Math.min(2.4, Math.sqrt(p.rt * p.rt + r * r * 0.5));
        p.fuel = Math.min(1.5, p.fuel + fuel * 0.5);
        return;
      }
    if (this.pools.length < 48) this.pools.push({ x, z, r: 0.12, rt: r, fuel, blue, I: 0.4, t: 0 });
  }
  // one-off contribution to the gas solver at a world position
  emit(x, y, z, heat, smoke, steam) {
    const a = clamp(Math.floor((x + 48) / VOL.cx), 1, VOL.nx - 2),
      b = clamp(Math.floor(y / VOL.cy), 0, VOL.ny - 2),
      c = clamp(Math.floor((z + 36) / VOL.cz), 1, VOL.nz - 2);
    if (this.extra.length < 400) this.extra.push(a + VOL.nx * (c + VOL.nz * b), heat, smoke, steam, 0);
  }
  // liquid on the floor stays put until something hot touches it
  spill(x, z, r, blue) {
    if (this.spills.length > 40) this.spills.shift();
    this.spills.push({ x, z, r, blue, t: 0 });
    this.splat(x, z, r, 2, 0.55);
  }
  touch(x, y, z, r) {
    if (y > 0.7) return;
    for (let q = this.spills.length - 1; q >= 0; q--) {
      const s = this.spills[q];
      if (Math.hypot(s.x - x, s.z - z) < s.r + r) {
        this.spills.splice(q, 1);
        this.pool(s.x, s.z, s.r, 1, s.blue);
        this.sound('whoosh', s.x, 0.2, s.z, 0.8);
        this.note(s.blue ? 'Spilled spirits ignited' : 'Spilled oil ignited');
      }
    }
  }
  // paint the persistent floor map. ch: 0 burn, 1 powder/ash, 2 wet, 3 glow
  splat(x, z, r, ch, a) {
    const d = this.scorch.image.data,
      px = (x + 48) * 8,
      pz = (z + 36) * 8,
      R = r * 8;
    const x0 = Math.max(0, (px - R) | 0),
      x1 = Math.min(SW - 1, (px + R) | 0),
      z0 = Math.max(0, (pz - R) | 0),
      z1 = Math.min(SH - 1, (pz + R) | 0);
    for (let q = z0; q <= z1; q++)
      for (let p = x0; p <= x1; p++) {
        const f = 1 - ((p + 0.5 - px) ** 2 + (q + 0.5 - pz) ** 2) / (R * R);
        if (f <= 0) continue;
        const o = (p + SW * q) * 4 + ch;
        const cap = Math.min(255, f * 330);
        if (d[o] < cap) d[o] = Math.min(cap, d[o] + a * f * 255);
      }
    this.scDirty = true;
  }
  // suppression. kind 'powder' coats and smothers, 'water' cools and soaks
  douse(x, y, z, r, amt, kind) {
    const it = this.items;
    let hit = 0;
    it.query(x, y, z, r, r, r, (i) => {
      if (it.st[i] === STATIC || it.st[i] === GONE) return;
      const k = i * 3,
        d = Math.hypot(it.pos[k] - x, it.pos[k + 1] - y, it.pos[k + 2] - z);
      const f = clamp(1.25 - d / (r + 0.3));
      if (f <= 0) return;
      const cap = kind === 'powder' ? 1 : 0.5;
      it.wet[i] = Math.min(Math.max(cap, it.wet[i]), it.wet[i] + amt * f);
      it.temp[i] = lerp(it.temp[i], kind === 'water' ? 60 : 140, clamp(amt * f * (kind === 'water' ? 1.4 : 0.8)));
      if (it.burning[i]) {
        hit++;
        this.I[i] -= amt * f * 1.7;
        if (this.I[i] < 0.05) {
          it.burning[i] = 0;
          this.I[i] = 0;
          it.temp[i] = Math.min(it.temp[i], 170);
        }
      }
      this.track(i);
      it.writeState(i);
    });
    for (const p of this.pools)
      if (Math.hypot(p.x - x, p.z - z) < p.r + r && y < 1.2) {
        p.I -= amt * (kind === 'powder' ? 1.6 : 0.35);
        hit++;
      }
    if (y < 0.9) this.splat(x, z, r * 0.9, kind === 'powder' ? 1 : 2, amt * 0.35);
    return hit;
  }

  update(dt, px, py, pz) {
    const it = this.items,
      S = this.speed;
    this.time += dt;
    const now = this.time;
    // --- per item: visit the hot list in slices, integrating each with its own elapsed time
    const n = this.hot.length,
      visits = Math.min(n, Math.max(24, Math.ceil(n / 6)), 520);
    for (let c = 0; c < visits; c++) {
      if (this.cur === undefined || this.cur >= this.hot.length) this.cur = 0;
      if (!this.hot.length) break;
      const i = this.hot[this.cur];
      const keep = this.step(i, Math.min(0.6, now - this.last[i]) * S);
      this.last[i] = now;
      if (keep) this.cur++;
      else {
        this.isHot[i] = 0;
        this.hot[this.cur] = this.hot[this.hot.length - 1];
        this.hot.pop();
      }
    }
    this.stepPools(dt * S);
    this.buildFlames(dt, px, py, pz);
    this.buildLights(dt);
    this.radT -= dt;
    if (this.radT <= 0) {
      this.radT = 0.1;
      this.radiate(0.1 * S);
      this.gasHeat(0.1 * S);
      this.runSprinklers(0.1);
    }
    this.scT -= dt;
    if (this.scT <= 0) {
      this.scT = 0.28;
      const d = this.scorch.image.data;
      if (this.glowing) {
        let any = false;
        for (let o = 3; o < d.length; o += 4)
          if (d[o]) {
            d[o] -= d[o] > 6 ? 5 : d[o];
            any = true;
          }
        this.glowing = any;
        this.scDirty = true;
      }
      if (this.scDirty) {
        this.scorch.needsUpdate = true;
        this.scDirty = false;
      }
    }
    this.occT -= dt;
    if (this.occT <= 0) {
      this.occT = 2.6;
      if (it.changed) {
        it.changed = 0;
        voxelize(it, this.store, VOL, this.pipe.occData);
        this.pipe.occ.needsUpdate = true;
        this.pipe.occVersion = (this.pipe.occVersion || 0) + 1;
      }
    }
  }
  step(i, dt) {
    const it = this.items;
    if (it.st[i] === GONE) return false;
    const m = this.def(i),
      k = i * 3;
    let T = it.temp[i];
    if (it.burning[i]) {
      const y = it.pos[k + 1],
        o2 = 1 - 0.45 * clamp(this.gasAt(it.pos[k], y, it.pos[k + 2], 0) * 1.3 - 0.35);
      const f = it.fuel[i],
        tgt = clamp(f * 3.2 + 0.1) * o2 * (1 - it.wet[i]) * (it.collapsed[i] ? 0.8 : 1);
      this.I[i] += (tgt - this.I[i]) * clamp(dt * this.k.grow * (m.ig < 260 ? 1.5 : 1));
      const I = this.I[i],
        A = this.area[i] * (it.collapsed[i] ? 0.6 : 1);
      it.fuel[i] = Math.max(0, f - (dt / m.burn) * (0.3 + this.k.burn * I));
      it.temp[i] = lerp(T, 560 + 150 * I + (i % 7) * 9, clamp(dt * 0.8));
      it.char[i] = Math.max(it.char[i], clamp((1 - it.fuel[i]) * 1.35));
      it.glow[i] = clamp(0.35 + I * 0.75);
      const fl = m.flame * I,
        reach = 0.16 + 0.34 * fl,
        up = 0.35 + 1.25 * fl;
      if (I > 0.12 && c0++ & 1) {
        const ex = it.half[k],
          ey = it.half[k + 1],
          ez = it.half[k + 2];
        const wx = this.windAt(it.pos[k], y + 0.5, it.pos[k + 2], 0) * 0.12,
          wz = this.windAt(it.pos[k], y + 0.5, it.pos[k + 2], 2) * 0.12;
        const q0 = dt * 2 * Math.sqrt(m.hrr) * Math.min(2.2, 0.35 + A * 0.8) * I * this.k.contact;
        let left = 26;
        it.query(it.pos[k] + wx, y + up * 0.5 - 0.06, it.pos[k + 2] + wz, ex + reach, ey + up * 0.5 + 0.06, ez + reach, (j) => {
          if (j === i || left <= 0 || it.st[j] === STATIC) return;
          const q = j * 3,
            dy = it.pos[q + 1] - it.half[q + 1] - (y + ey);
          const gx = Math.max(0, Math.abs(it.pos[q] - it.pos[k]) - ex - it.half[q]),
            gz = Math.max(0, Math.abs(it.pos[q + 2] - it.pos[k + 2]) - ez - it.half[q + 2]);
          const g = gx * gx + gz * gz;
          const w = dy > -0.06 ? 1.9 / (1 + Math.max(0, dy) * 1.1) : it.pos[q + 1] < y - ey ? 0.22 : 0.85;
          this.heat(j, (q0 * w) / (1 + g * 14));
          left--;
        });
      }
      if (y - it.half[k + 1] < 0.4 && rnd() < dt * 2) {
        this.splat(it.pos[k] + (rnd() - 0.5) * 0.3, it.pos[k + 2] + (rnd() - 0.5) * 0.3, 0.45 + it.half[k], 0, 0.05 * I);
        if (rnd() < 0.3) {
          this.splat(it.pos[k], it.pos[k + 2], 0.4, 3, 0.4 * I);
          this.glowing = true;
        }
      }
      if (m.ember && rnd() < dt * m.ember * I * 0.55) {
        const a = rnd() * 6.28,
          v = 0.5 + rnd() * 1.6;
        this.parts.ember(
          it.pos[k] + (rnd() - 0.5) * it.half[k] * 2,
          y + it.half[k + 1],
          it.pos[k + 2] + (rnd() - 0.5) * it.half[k + 2] * 2,
          Math.cos(a) * v,
          1.6 + rnd() * 3.2 + fl,
          Math.sin(a) * v,
          1.2 + rnd() * 3,
        );
        if (rnd() < 0.035 * m.ember) this.brand(it.pos[k], y + 1, it.pos[k + 2]);
      }
      if (y > 1 && I > 0.5 && rnd() < dt * 0.05 * I) {
        // drop-down: burning scraps and melt carry fire to the shelves below
        const h = it.raycast(
          it.pos[k] + (rnd() - 0.5) * it.half[k] * 2.4,
          y - it.half[k + 1] - 0.03,
          it.pos[k + 2] + (rnd() - 0.5) * it.half[k + 2] * 2.4,
          0,
          -1,
          0,
          9,
          i,
        );
        if (h && h.i >= 0) {
          const steel = this.def(h.i).name === 'Steel';
          const g = steel ? it.raycast(h.x, h.y - 0.2, h.z, 0, -1, 0, 6, h.i) : h;
          if (g && g.i >= 0) this.heat(g.i, 130 + rnd() * 170);
        }
        for (let q = 0; q < 3; q++)
          this.parts.ember(it.pos[k], y - it.half[k + 1], it.pos[k + 2], (rnd() - 0.5) * 0.8, -0.5, (rnd() - 0.5) * 0.8, 1.2, true);
      }
      if (!it.collapsed[i] && it.fuel[i] < 0.42) this.collapse(i, m);
      if (it.fuel[i] <= 0) {
        it.burning[i] = 0;
        this.I[i] = 0;
        this.stats.burned++;
        if (it.half[k + 1] > 0.03 && it.types[it.type[i]].arch !== 'upright') it.reshape(i, 0.94, 0.5, 0.94);
        this.splat(it.pos[k], it.pos[k + 2], 0.3 + it.half[k], 1, 0.12);
        it.changed = 1;
      }
      it.writeState(i);
      return true;
    }
    // heating, cooling, smouldering
    const cool = T > 300 ? 0.05 : 0.022;
    T += (AMB - T) * clamp(dt * cool);
    it.temp[i] = T;
    const wetB = it.wet[i];
    if (wetB > 0 && T > 90) it.wet[i] = Math.max(0, wetB - dt * 0.012);
    if (it.glow[i] > 0) {
      it.glow[i] = Math.max(0, it.glow[i] - dt * (it.wet[i] > 0.1 ? 0.5 : 0.028));
    }
    if (m.ig < 5000) {
      if (T > m.ig * 0.62 && it.char[i] < 0.22) it.char[i] = Math.min(0.22, it.char[i] + dt * 0.05);
      if (T > m.ig && it.wet[i] < 0.12 && it.fuel[i] > 0.02) this.ignite(i);
    } else if (m.fail) {
      it.glow[i] = clamp((T - 430) / 520);
      if (T > m.fail && it.anch[i]) {
        it.anch[i] = 0;
        this.collapsedSteel++;
        this.note('Racking failed at ' + Math.round(T) + ' °C');
        it.wake(i, [0, -0.2, 0], [(rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.4]);
        it.changed = 1;
        this.sound('steel', it.pos[k], it.pos[k + 1], it.pos[k + 2], 1);
      }
    } else if (T > 150 && !it.collapsed[i]) {
      const d = it.types[it.type[i]];
      if (d.mat === 'water') {
        it.reshape(i, 0.95, 0.42, 0.95);
        this.douse(it.pos[k], it.pos[k + 1], it.pos[k + 2], 0.75, 0.4, 'water');
        this.splat(it.pos[k], it.pos[k + 2], 0.9, 2, 0.7);
        for (let q = 0; q < 2; q++)
          this.parts.puff(it.pos[k], it.pos[k + 1] + 0.2, it.pos[k + 2], rnd() - 0.5, 1.2, rnd() - 0.5, 0.5, 0.7, 3, 0.5, 1, 0);
        this.sound('steam', it.pos[k], it.pos[k + 1], it.pos[k + 2], 0.7);
      } else if (d.mat === 'canned' && d.id !== 'flare' && T > 260) {
        it.collapsed[i] = 1;
        it.char[i] = 0.55;
        it.writeState(i);
        if (rnd() < 0.5) {
          it.wake(i, [(rnd() - 0.5) * 2.4, 1.5 + rnd() * 2, (rnd() - 0.5) * 2.4], [rnd() * 6, rnd() * 6, 0]);
          this.sound('pop', it.pos[k], it.pos[k + 1], it.pos[k + 2], 0.9);
        }
      }
    }
    if (m.name === 'Painted steel' && T > 300) it.char[i] = Math.min(0.6, it.char[i] + dt * 0.03);
    it.writeState(i);
    return T > AMB + 9 || it.glow[i] > 0 || (it.wet[i] > 0 && T > 60);
  }
  collapse(i, m) {
    const it = this.items,
      k = i * 3,
      d = it.types[it.type[i]],
      a = d.arch,
      x = it.pos[k],
      y = it.pos[k + 1],
      z = it.pos[k + 2];
    it.changed = 1;
    if (it.anch[i]) {
      it.anch[i] = 0;
      if (it.st[i] === DORMANT) it.wake(i, null, [(rnd() - 0.5) * 0.6, 0, (rnd() - 0.5) * 0.6]);
    }
    if (a === 'pallet') it.reshape(i, 0.95, 0.55, 0.92);
    else if (a === 'tree') it.reshape(i, 0.55, 0.82, 0.55);
    else if (a === 'dtable' || a === 'register' || a === 'foodtable') it.reshape(i, 0.94, 0.32, 0.9);
    else it.reshape(i, 0.93, 0.5 + rnd() * 0.14, 0.93);
    if (it.st[i] === DORMANT && rnd() < 0.3 && it.awake.length < it.maxAwake * 0.7) it.wake(i, [(rnd() - 0.5) * 0.5, 0.1, (rnd() - 0.5) * 0.5]);
    if (d.mat === 'oil' || d.mat === 'alcohol') {
      let fy = 0;
      const h = it.raycast(x, y - it.half[k + 1] - 0.02, z, 0, -1, 0, 9, i);
      if (h) fy = h.y;
      if (fy < 0.3) this.pool(x, z, d.mat === 'oil' ? 0.85 : 0.7, 1, d.mat === 'alcohol' ? 1 : 0);
      else for (let q = 0; q < 3; q++) if (h.i >= 0) this.heat(h.i, 260);
      if (d.mat === 'alcohol') this.sound('glass', x, y, z, 1);
    } else if (d.mat === 'plastic' && y < 1.4) this.pool(x, z, 0.35, 0.35, 0);
    else if (d.mat === 'glassfood') this.sound('glass', x, y, z, 0.7);
    if (rnd() < 0.35) this.sound('fall', x, y, z, 0.5);
    for (let q = 0; q < 5; q++)
      this.parts.ember(
        x + (rnd() - 0.5) * 0.4,
        y,
        z + (rnd() - 0.5) * 0.4,
        (rnd() - 0.5) * 2.4,
        1 + rnd() * 2.4,
        (rnd() - 0.5) * 2.4,
        1 + rnd() * 2.5,
      );
  }
  brand(x, y, z) {
    // a lofted burning fragment lands a few metres away and may start a spot fire
    const a = rnd() * 6.28,
      d = 1.5 + rnd() * 5;
    const X = x + Math.cos(a) * d + this.windAt(x, y + 2, z, 0) * 2,
      Z = z + Math.sin(a) * d + this.windAt(x, y + 2, z, 2) * 2;
    const h = this.items.raycast(X, Math.min(9, y + 2.5), Z, 0, -1, 0, 12);
    if (h && h.i >= 0 && this.items.st[h.i] !== STATIC) this.heat(h.i, 150 + rnd() * 420);
  }
  stepPools(dt) {
    for (let q = this.pools.length - 1; q >= 0; q--) {
      const p = this.pools[q];
      p.t += dt;
      p.r += (p.rt - p.r) * clamp(dt * 0.5);
      p.fuel -= dt * (p.blue ? 0.035 : 0.022);
      p.I = Math.min(p.I + dt * 0.12, clamp(p.fuel * 4));
      if (p.fuel <= 0 || p.I <= 0.02) {
        this.pools.splice(q, 1);
        continue;
      }
      if (rnd() < dt * 4) {
        this.splat(p.x + (rnd() - 0.5) * p.r, p.z + (rnd() - 0.5) * p.r, p.r * 0.8, 0, p.blue ? 0.02 : 0.06);
        this.items.query(p.x, 0.45, p.z, p.r + 0.1, 0.5, p.r + 0.1, (j) => this.heat(j, 42 * p.I));
      }
    }
  }
  radiate(dt) {
    const it = this.items;
    for (const c of this.clusters) {
      if (!c.on || c.p < 3) continue;
      const rays = Math.min(12, (3 + c.p * 0.05) | 0);
      const q = Math.min(900, c.p * 9) * dt;
      for (let r = 0; r < rays; r++) {
        const y = rnd() * 1.5 - 0.75,
          a = rnd() * 6.2832,
          s = Math.sqrt(1 - y * y),
          dx = Math.cos(a) * s,
          dz = Math.sin(a) * s;
        const o = c.r * 0.85 + 0.2;
        const h = it.raycast(c.x + dx * o, clamp(c.y + 0.3 + y * o, 0.05, 9), c.z + dz * o, dx, y, dz, 7 + c.r);
        if (h && h.i >= 0 && it.st[h.i] !== STATIC && !it.burning[h.i]) this.heat(h.i, (q * this.k.rad) / (1 + h.t * 0.55));
      }
    }
  }
  gasHeat(dt) {
    if (!this.nHotCells) return;
    const it = this.items;
    for (let q = 0; q < 46; q++) {
      const v = this.hotCells[(rnd() * this.nHotCells) | 0],
        x = v % VOL.nx,
        z = Math.floor(v / VOL.nx) % VOL.nz,
        y = Math.floor(v / (VOL.nx * VOL.nz));
      const T = this.gasTex[v * 4 + 1] / 130;
      it.query(-48 + (x + 0.5) * VOL.cx, (y + 0.5) * VOL.cy, -36 + (z + 0.5) * VOL.cz, 0.3, 0.3, 0.3, (j) => {
        if (it.st[j] !== STATIC && !it.burning[j]) this.heat(j, T * T * this.k.gas * dt * Math.max(1, (this.nHotCells / 46) * 0.12));
      });
    }
  }
  runSprinklers(dt) {
    let on = 0,
      nh = 0;
    const it = this.items,
      P = this.parts;
    const near = [];
    for (const s of this.sprinklers) {
      if (!s.on && this.autoSprinklers) {
        const T = (this.gasAt(s.x, 9.2, s.z) * 255) / 130;
        s.heat += (T - s.heat) * dt * 0.5;
        if (s.heat > 0.22) {
          s.on = true;
          s.t = 0;
          this.note('Sprinkler head opened (74 °C)');
          this.sound('sprinkler', s.x, s.y, s.z, 1);
        }
      }
      if (!s.on) continue;
      if (!this.autoSprinklers) {
        s.on = false;
        s.heat = 0;
        continue;
      }
      on++;
      s.t += dt;
      this.stats.water += dt * 5.6;
      near.push(s);
      for (let q = 0; q < 3; q++) {
        const a = rnd() * 6.28,
          r = Math.sqrt(rnd()) * 2.7,
          X = s.x + Math.cos(a) * r,
          Z = s.z + Math.sin(a) * r;
        const h = it.raycast(X, 8.4, Z, 0, -1, 0, 9);
        if (!h) continue;
        const hit = this.douse(X, h.y, Z, 0.85, 0.17, 'water');
        if (h.i < 0) this.splat(X, Z, 1.0, 2, 0.16);
        if (hit && rnd() < 0.3) P.puff(X, h.y + 0.3, Z, (rnd() - 0.5) * 0.6, 1.4, (rnd() - 0.5) * 0.6, 0.7, 0.8, 3.5, 0.35, 1, 0);
      }
    }
    this.stats.heads = on;
    const c = this.pipe.cam.position;
    near.sort((a, b) => (a.x - c.x) ** 2 + (a.z - c.z) ** 2 - (b.x - c.x) ** 2 - (b.z - c.z) ** 2);
    for (const s of near.slice(0, 32)) this.parts.heads.value[nh++].set(s.x, s.y, s.z, clamp(s.t * 2));
    this.parts.nHeads.value = nh;
    this.activeHeads = near;
  }

  buildFlames(dt, px, py, pz) {
    const it = this.items,
      cells = this.cells;
    let kW = 0,
      nb = 0,
      peak = 0;
    this.bf = (this.bf || 0) + 1;
    if (this.bf % 3 === 1) {
      for (const c of cells.values()) {
        c.s = 0;
        c.wx = c.wy = c.wz = c.w = 0;
        c.fl = 0;
        c.pu = 0;
        c.sm = 0;
        c.b = 0;
        c.sooty = 0;
      }
      const occ = this.pipe.occData;
      const put = (x, y, z, I, A, m, blue, push = 0) => {
        const a = Math.floor(x / 0.62),
          b = Math.floor(y / 0.62),
          c = Math.floor(z / 0.62),
          key = a + 100 + 256 * (b + 32 * (c + 100));
        let q = cells.get(key);
        if (!q) {
          q = {
            key,
            I: 0,
            s: 0,
            wx: 0,
            wy: 0,
            wz: 0,
            w: 0,
            fl: 0,
            sm: 0,
            b: 0,
            sooty: 0,
            ph: rnd() * 64,
            flip: rnd() < 0.5,
            sd: rnd(),
            pf: rnd(),
            x,
            y,
            z,
          };
          cells.set(key, q);
        }
        const w = I * A;
        q.s += w;
        q.wx += x * w;
        q.wy += y * w;
        q.wz += z * w;
        q.w += w;
        q.fl += m.flame * w;
        q.sm += m.smoke * w;
        q.b += blue * w;
        q.pu = Math.max(q.pu || 0, push);
        q.sooty += (m.tint === 2 ? 1 : 0) * w;
      };
      for (const i of this.hot) {
        if (!it.burning[i]) continue;
        nb++;
        const k = i * 3,
          m = this.def(i),
          I = this.I[i],
          A = Math.min(3, this.area[i]);
        kW += 230 * m.hrr * A * I;
        if (it.temp[i] > peak) peak = it.temp[i];
        const h = it.half;
        const wide = Math.max(h[k], h[k + 2]) > 0.55 || h[k + 1] > 0.5;
        if (wide) {
          const nx = Math.ceil(h[k] / 0.32),
            ny = Math.max(1, Math.ceil(h[k + 1] / 0.45));
          const e = it.aabb(i, _e);
          const mx = Math.ceil(e[0] / 0.32),
            mz = Math.ceil(e[2] / 0.32);
          void nx;
          for (let a = 0; a < mx; a++)
            for (let b = 0; b < ny; b++)
              for (let c = 0; c < mz; c++)
                put(
                  it.pos[k] - e[0] + ((a + 0.5) / mx) * 2 * e[0],
                  it.pos[k + 1] - e[1] + ((b + 0.8) / ny) * 2 * e[1],
                  it.pos[k + 2] - e[2] + ((c + 0.5) / mz) * 2 * e[2],
                  I,
                  (A / (mx * ny * mz)) * 1.4,
                  m,
                  m.tint === 1 ? 1 : 0,
                  m.name === 'Dry evergreen' ? 0.62 : 0.1,
                );
        } else put(it.pos[k], it.pos[k + 1] + h[k + 1] * 0.5, it.pos[k + 2], I, A, m, m.tint === 1 ? 1 : 0);
      }
      for (const p of this.pools) {
        const n = Math.max(2, Math.round(p.r * p.r * 13));
        kW += 900 * p.r * p.r * p.I;
        for (let q = 0; q < n; q++) {
          const a = q * 2.4,
            r = Math.sqrt((q + 0.5) / n) * p.r;
          put(p.x + Math.cos(a) * r, 0.02, p.z + Math.sin(a) * r, p.I, 0.42, p.blue ? ALC : OIL, p.blue);
        }
      }
      for (const b of this.burners) put(b.x, b.y, b.z, b.I, 0.22, FLARE, 0);
      if (this.spills.length) for (const c of cells.values()) if (c.y < 1 && c.I > 0.15) this.touch(c.x, c.y, c.z, 0.35);
      for (const c of cells.values())
        if (c.w > 0) {
          c.x += (c.wx / c.w - c.x) * 0.35;
          c.y += (c.wy / c.w - c.y) * 0.35;
          c.z += (c.wz / c.w - c.z) * 0.35;
          c.flm = c.fl / c.w;
          c.smk = c.sm / c.w;
          c.blu = c.b / c.w;
          c.soo = c.sooty / c.w;
          const vx = Math.floor((c.x + 48) / VOL.cx),
            vy = Math.floor(c.y / VOL.cy),
            vz = Math.floor((c.z + 36) / VOL.cz);
          const o = (a, b, d) => (a < 0 || d < 0 || a >= VOL.nx || d >= VOL.nz || b >= VOL.ny ? 0 : occ[(a + VOL.nx * (d + VOL.nz * b)) * 2]);
          c.bury = clamp((Math.min(o(vx + 1, vy, vz), o(vx - 1, vy, vz), o(vx, vy, vz + 1), o(vx, vy, vz - 1), o(vx, vy + 1, vz)) - 120) / 90);
        }
      const s = this.stats;
      s.hrr = kW * 0.001;
      s.burning = nb;
      s.peak = peak;
      s.maxHrr = Math.max(s.maxHrr, s.hrr);
      s.stage =
        nb + this.pools.length === 0
          ? s.burned > 0 || s.maxHrr > 0
            ? 4
            : 0
          : s.hrr < 0.4
            ? 1
            : s.hrr < s.maxHrr * 0.55 && this.time > 60
              ? 4
              : s.gas > 480
                ? 3
                : 2;
    }
    // sprites
    const F = this.flames;
    F.length = 0;
    const c = this.pipe.cam.position;
    for (const [key, q] of cells) {
      q.I += (Math.min(q.s, 6) - q.I) * clamp(dt * (q.s > q.I ? 2.2 : 1.3));
      if (q.s <= 0 && q.I < 0.03) {
        cells.delete(key);
        continue;
      }
      const vis = q.I * (1 - q.bury * 0.92);
      if (vis < 0.03) continue;
      const sI = Math.sqrt(vis),
        d2 = (q.x - c.x) ** 2 + (q.y - c.y) ** 2 + (q.z - c.z) ** 2;
      const h = Math.min(4.6, (0.34 + 1.02 * sI) * (0.55 + 0.6 * q.flm)) * (0.85 + 0.3 * q.sd),
        w = Math.min(2.6, 0.62 + 0.62 * sI) * (0.9 + 0.25 * q.sd);
      const v = h < 0.85 ? 2 : h > 2.3 && q.sd > 0.45 ? 0 : 1;
      const lx = this.windAt(q.x, q.y + 1, q.z, 0),
        lz = this.windAt(q.x, q.y + 1, q.z, 2),
        L = Math.hypot(lx, lz);
      const pu = q.pu ? Math.min(q.pu, Math.sqrt(d2) * 0.4) / Math.sqrt(d2 + 0.01) : 0,
        jx = (q.sd - 0.5) * 0.42,
        jz = (q.pf - 0.5) * 0.42,
        jy = q.y > 0.3 ? (((q.sd * 7.3) % 1) - 0.5) * 0.4 : 0,
        fx = q.x + (c.x - q.x) * pu + jx,
        fz = q.z + (c.z - q.z) * pu + jz; // pull flames out in front of bulky things like trees
      F.push({
        x: fx,
        y: q.y - 0.1 + jy,
        z: fz,
        w: v === 0 ? w * 1.05 : v === 2 ? w * 1.25 : w * 1.35,
        h: v === 0 ? h * 1.25 : h * 1.18,
        a: clamp(vis * 2.2),
        v,
        tint: q.blu > 0.5 ? 1 : q.soo > 0.5 ? 2 : 0,
        soot: 0.5 + 0.4 * q.smk,
        sp: clamp(33 / Math.sqrt(Math.max(0.35, h)), 14, 44),
        ph: q.ph,
        flip: q.flip,
        lean: clamp(L * 0.16, 0, 0.5),
        dir: Math.atan2(lz, lx),
        pri: vis / (d2 + 2),
        isPuff: false,
      });
      if (vis > 1.1 && d2 < 700)
        F.push({
          x: q.x + (q.sd - 0.5) * 0.5,
          y: q.y + h * 0.28,
          z: q.z + (q.pf - 0.5) * 0.5,
          w: w * 1.15,
          h: h * 1.05,
          a: clamp(vis * 0.5) * 0.8,
          v: 1,
          tint: q.soo > 0.5 ? 2 : 0,
          soot: 0.5,
          sp: 24,
          ph: q.ph + 31,
          flip: !q.flip,
          lean: 0.1,
          dir: q.sd * 6,
          pri: (vis * 0.6) / (d2 + 2),
          isPuff: false,
        });
      const ps = dt * (0.16 + vis * 0.55) * Math.min(1.6, q.smk) * (d2 < 1600 ? 1 : 0.3);
      if (rnd() < ps && q.blu < 0.5)
        this.parts.puff(
          q.x + (rnd() - 0.5) * 0.4,
          q.y + h * 0.75,
          q.z + (rnd() - 0.5) * 0.4,
          lx * 0.4,
          1.5 + sI,
          lz * 0.4,
          0.55 + sI * 0.35,
          0.42 + 0.12 * sI,
          3.2 + rnd() * 2,
          clamp(0.22 + 0.3 * q.smk, 0, 0.8),
          0,
          0.9,
        );
    }
  }
  buildLights(dt) {
    const C = this.clusters,
      cells = this.cells;
    for (const c of C) {
      c.nx = c.ny = c.nz = c.np = c.nb = c.far = 0;
    }
    let far = null,
      fd = 0;
    for (const q of cells.values()) {
      if (q.I < 0.02) continue;
      let b = null,
        bd = 1e9;
      for (const c of C)
        if (c.on) {
          const d = (q.x - c.x) ** 2 + (q.z - c.z) ** 2 + (q.y - c.y) ** 2 * 0.7;
          if (d < bd) {
            bd = d;
            b = c;
          }
        }
      if (!b) {
        b = C[0];
        b.on = true;
        b.x = q.x;
        b.y = q.y + 0.4;
        b.z = q.z;
        b.p = 0;
        bd = 0;
      }
      b.nx += q.x * q.I;
      b.ny += (q.y + 0.35) * q.I;
      b.nz += q.z * q.I;
      b.np += q.I;
      b.nb += (q.blu || 0) * q.I;
      b.far += bd * q.I;
      if (bd * Math.sqrt(q.I) > fd) {
        fd = bd * Math.sqrt(q.I);
        far = q;
      }
    }
    if (far && fd > 5) {
      const f = C.find((c) => !c.on);
      if (f) {
        f.on = true;
        f.x = far.x;
        f.y = far.y + 0.4;
        f.z = far.z;
        f.p = 0;
        f.np = 0.001;
        f.nx = far.x * 0.001;
        f.ny = far.y * 0.001;
        f.nz = far.z * 0.001;
        f.far = 0;
        f.nb = 0;
      }
    }
    for (const c of C) {
      if (!c.on) continue;
      if (c.np > 0) {
        const k = clamp(dt * 1.8);
        c.x += (c.nx / c.np - c.x) * k;
        c.y += (c.ny / c.np - c.y) * k;
        c.z += (c.nz / c.np - c.z) * k;
        c.r += (clamp(Math.sqrt(c.far / c.np) + 0.25, 0.3, 4) - c.r) * k;
        c.blue = c.nb / c.np;
      }
      c.p += (c.np - c.p) * clamp(dt * 2.5);
      if (c.p < 0.015 && c.np <= 0) c.on = false;
    }
    const on = C.filter((c) => c.on).sort((a, b) => b.p - a.p),
      u = this.pipe.u;
    const T = this.time;
    on.forEach((c, i) => {
      const s = c.seed,
        fk = 1 + (0.2 * Math.sin(T * 11.3 + s) + 0.15 * Math.sin(T * 17.9 + s * 2.3) + 0.12 * Math.sin(T * 29.1 + s * 5.1)) / (1 + c.p * 0.1);
      const P = 2.3 * Math.pow(c.p, 0.8) * fk;
      u.uFL.value[i].set(c.x + Math.sin(T * 7 + s) * 0.05, c.y + 0.25 + Math.sin(T * 9.1 + s) * 0.06, c.z, c.r);
      const b = c.blue;
      u.uFC.value[i].set(P * lerp(1, 0.2, b), P * lerp(0.4, 0.26, b), P * lerp(0.115, 0.52, b));
    });
    u.uNFL.value = on.length;
    this.lit = on;
  }
  // combustion products handed to the fluid solver
  sources() {
    const m = new Map();
    for (const q of this.cells.values()) {
      if (q.I < 0.02) continue;
      const x = clamp(Math.floor((q.x + 48) / VOL.cx), 1, VOL.nx - 2),
        y = clamp(Math.floor((q.y + 0.55) / VOL.cy), 0, VOL.ny - 2),
        z = clamp(Math.floor((q.z + 36) / VOL.cz), 1, VOL.nz - 2),
        k = x + VOL.nx * (z + VOL.nz * y);
      const e = m.get(k) || [0, 0];
      e[0] += q.I * 0.55;
      e[1] += q.I * 0.3 * (q.smk || 0.6);
      m.set(k, e);
    }
    const o = [];
    for (const [k, e] of m) o.push(k, Math.min(3.4, e[0]) * this.speed ** 0.4, Math.min(2.4, e[1]) * this.speed ** 0.4, 0, Math.min(5, e[0] * 2.2));
    if (this.extra.length) {
      o.push(...this.extra);
      this.extra = [];
    }
    for (const h of this.activeHeads || []) {
      const x = clamp(Math.floor((h.x + 48) / VOL.cx), 1, VOL.nx - 2),
        z = clamp(Math.floor((h.z + 36) / VOL.cz), 1, VOL.nz - 2);
      for (const y of [12, 8, 4]) {
        const k = x + VOL.nx * (z + VOL.nz * y);
        o.push(k, (-this.gasTex[k * 4 + 1] / 130) * 1.2, 0, 0.05, -2);
      }
    }
    return new Float32Array(o);
  }
  gasResult(tex, vel, st) {
    this.gasTex = tex;
    this.vel = vel;
    let n = 0,
      s = 0,
      c = 0;
    for (let i = 1; i < tex.length; i += 4) {
      const g = tex[i];
      if (g > 52 && n < 4096) this.hotCells[n++] = (i - 1) >> 2;
      if (g > 26) {
        s += g;
        c++;
      }
    }
    this.nHotCells = n;
    const S = this.stats;
    S.gas = 20 + (c ? s / c / 130 : 0) * 390 + (st ? st.hot * 60 : 0);
    S.layer = st ? st.layer : 10.4;
    S.cover = st ? st.cover : 0;
    S.dens = st ? st.max : 0;
  }
}
let c0 = 0;
const _e = [0, 0, 0];
const FLARE = { flame: 0.5, smoke: 0.7, tint: 0 },
  ALC = { flame: 1.3, smoke: 0.1, tint: 1 },
  OIL = { flame: 1.6, smoke: 1.5, tint: 0 };
void AWAKE;
