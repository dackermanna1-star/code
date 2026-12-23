// Level construction library: rooms, openings, trims, fixtures, colliders, nav graph and lightmap charts.
import { MATS } from './mats.mjs';
import { PROC } from './proc.mjs';
import fs from 'fs';
const EPS = 1e-4;
export const LM = 2048;
const NOCOL =
  /^(potted_plant_04|cardboard_x|classic_laptop|boombox|security_camera|security_light|hanging|gaming|gamepad|Camera|cassette|fire_alarm|ammo_box|medical_tape|football|american|baseball_0|rubber|clipboard|can_|bananas|food|bleach|multi_|drain|plastic_bottle|croissant|spray|cigarette|wicker|oil_tin|yellow|Megaphone|signal|small_|Drill|adjust|street_rat|stick_|bolt_|medical_box|wall_clock|korean_fire|portable_search|power_box|vintage_crut|old_gas|milk|sardines|fluoro|fern|weed|grass|duct|pipe_v|wine|notepad|paper_stack|pillow|pistol|baseball_bat|crowbar|hatchet|machete|pipe_wrench|sledge|metal_toolbox|WetFloor|trashbag|glasscase_g|troffer|exitsign|downlight|wreath|garment|folded|can|boxp|bottle|ceiltile|monitor|radio|shelter_lamp|mirror|vintage_micro|Television|television|CashReg|fusebox|stalldoor|rebar|plank|propane|metal_jerry|plastic_jerry|suitcase|korean_public|projector|ladder|aircon)/;
const FULL = JSON.parse(fs.readFileSync(new URL('../../assets/props/props.json', import.meta.url)));
const PB = {};
for (const [k, v] of Object.entries(FULL)) PB[k] = v.b;
for (const [k, v] of Object.entries(PROC)) PB[k] = v.bounds();
export const propBounds = PB;
export class Level {
  constructor(seed = 1337) {
    Object.assign(this, {
      rooms: [],
      byId: {},
      opens: [],
      geo: {},
      charts: [],
      props: [],
      prods: [],
      col: [],
      ramps: [],
      glass: [],
      lights: [],
      dyn: [],
      containers: [],
      doors: [],
      decals: [],
      notes: [],
      corpses: [],
      spawns: [],
      pois: {},
      planes: [],
    });
    this.seed = seed;
  }
  R() {
    this.seed = (this.seed * 48271) % 2147483647;
    return this.seed / 2147483647;
  }
  rr(a, b) {
    return a + (b - a) * this.R();
  }
  pick(a) {
    return a[Math.floor(this.R() * a.length)];
  }
  chance(p) {
    return this.R() < p;
  }
  room(id, o) {
    const r = { id, i: this.rooms.length, base: 'laminate_dark', baseH: 0.12, lmF: 10, lmW: 8, lmC: 5, level: 0, zones: [], ...o };
    r.y1 = r.y0 + r.h;
    this.rooms.push(r);
    this.byId[id] = r;
    return r;
  }
  open(axis, x0, x1, y0, y1, z0, z1, o = {}) {
    this.opens.push({ axis, x0, x1, y0, y1, z0, z1, ...o });
  }
  roomAt(x, y, z) {
    let best = null,
      bd = 1e9;
    for (const r of this.rooms) {
      const dx = Math.max(r.x0 - x, 0, x - r.x1),
        dz = Math.max(r.z0 - z, 0, z - r.z1),
        dy = Math.max(r.y0 - 0.3 - y, 0, y - r.y1 - 0.3),
        d = dx + dz + dy * 3;
      if (d < bd - 1e-6) {
        bd = d;
        best = r;
      }
    }
    return best;
  }
  sub(room, mat) {
    if (!MATS[mat]) throw new Error('no material ' + mat);
    const k = room.i + '|' + mat;
    return (this.geo[k] ||= { room: room.i, mat, p: [], n: [], u: [], l: [], i: [] });
  }
  chart(w, h, dens) {
    const c = { w: Math.max(2, Math.ceil(w * dens)), h: Math.max(2, Math.ceil(h * dens)), dens, W: w, H: h };
    this.charts.push(c);
    return c;
  }
  // Planar rectangle with holes and material zones. O origin, U/V unit axes (normal = U x V).
  plane(room, mat, O, U, V, W, H, o = {}) {
    const holes = o.holes || [],
      zones = o.zones || [];
    const A = new Set([0, W]),
      B = new Set([0, H]);
    for (const h of [...holes, ...zones]) {
      for (const a of [h.a0, h.a1]) if (a > EPS && a < W - EPS) A.add(+a.toFixed(4));
      for (const b of [h.b0, h.b1]) if (b > EPS && b < H - EPS) B.add(+b.toFixed(4));
    }
    const as = [...A].sort((x, y) => x - y),
      bs = [...B].sort((x, y) => x - y);
    const ch = o.lm ? this.chart(W, H, o.lm) : null;
    const n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
    const solid = [];
    for (let i = 0; i < as.length - 1; i++)
      for (let j = 0; j < bs.length - 1; j++) {
        const a0 = as[i],
          a1 = as[i + 1],
          b0 = bs[j],
          b1 = bs[j + 1],
          ca = (a0 + a1) / 2,
          cb = (b0 + b1) / 2;
        if (holes.some(h => ca > h.a0 && ca < h.a1 && cb > h.b0 && cb < h.b1)) continue;
        let m = mat;
        for (const z of zones) if (ca > z.a0 && ca < z.a1 && cb > z.b0 && cb < z.b1) m = z.mat;
        solid.push([a0, a1, b0, b1]);
        const g = this.sub(room, m),
          k = g.p.length / 3,
          s = 1 / (MATS[m].s || 1);
        for (const [a, b] of [
          [a0, b0],
          [a1, b0],
          [a1, b1],
          [a0, b1],
        ]) {
          const p = [0, 1, 2].map(q => O[q] + U[q] * a + V[q] * b);
          g.p.push(...p);
          g.n.push(...n);
          let u, v;
          if (o.rect) {
            u = o.rect[0] + (o.rect[2] * a) / W;
            v = o.rect[1] + o.rect[3] * (1 - b / H);
          } else if (Math.abs(n[1]) > 0.7) {
            u = p[0] * s;
            v = p[2] * s;
          } else {
            const du = Math.abs(U[0]) > Math.abs(U[2]) ? p[0] * Math.sign(U[0]) : p[2] * Math.sign(U[2]);
            u = (Math.abs(U[0]) > 0.99 || Math.abs(U[2]) > 0.99 ? du : a) * s;
            v = Math.abs(V[1]) > 0.5 ? p[1] * s : b * s;
          }
          g.u.push(u, v);
          g.l.push(ch, a, b);
        }
        g.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    return solid;
  }
  // Axis or yaw rotated box, base at y.
  abox(room, mat, x, y, z, sx, sy, sz, o = {}) {
    if (typeof room === 'string') room = this.byId[room];
    room ||= this.roomAt(x, y + sy / 2, z);
    const c = Math.cos(o.yaw || 0),
      s = Math.sin(o.yaw || 0),
      sk = o.skip || '',
      X = sx / 2,
      Z = sz / 2;
    const pi = o.pitch || 0,
      cp = Math.cos(pi),
      sp = Math.sin(pi);
    const R = v => {
        const x1 = v[0] * cp - v[1] * sp,
          y1 = v[0] * sp + v[1] * cp;
        return [x1 * c + v[2] * s, y1, -x1 * s + v[2] * c];
      },
      P = v => {
        const r = R(v);
        return [r[0] + x, r[1] + y, r[2] + z];
      };
    const lm = (w, h) => (o.lm && w * h > 0.04 ? o.lm : 0);
    const f = (k, O, U, V, w, h) => {
      if (!sk.includes(k)) this.plane(room, mat, P(O), R(U), R(V), w, h, { lm: lm(w, h) });
    };
    f('f', [-X, 0, Z], [1, 0, 0], [0, 1, 0], sx, sy);
    f('k', [X, 0, -Z], [-1, 0, 0], [0, 1, 0], sx, sy);
    f('r', [X, 0, Z], [0, 0, -1], [0, 1, 0], sz, sy);
    f('l', [-X, 0, -Z], [0, 0, 1], [0, 1, 0], sz, sy);
    f('t', [-X, sy, Z], [1, 0, 0], [0, 0, -1], sx, sz);
    if (!sk.includes('b') && y > room.y0 + 0.02) f('b', [-X, 0, -Z], [1, 0, 0], [0, 0, 1], sx, sz);
    if ((o.col !== 0 && o.col !== undefined) || (o.col === undefined && o.solid)) this.addCol(x, z, X, Z, o.yaw || 0, y, y + sy, o.surf || surfOf(mat));
    return this;
  }
  addCol(x, z, hx, hz, yaw, y0, y1, surf = 'wall', o = {}) {
    const c = { x, z, hx, hz, yaw, y0, y1, surf, ...o };
    this.col.push(c);
    return c;
  }
  P(n, x, z, yaw = 0, o = {}) {
    const b = PB[n];
    if (!b) throw new Error('no prop ' + n);
    const s = o.s || 1;
    const r = o.room ? this.byId[o.room] : this.roomAt(x, (o.y ?? this.curY ?? 0) + 0.2, z);
    const y = o.y ?? r.y0;
    const p = { n, x: +x.toFixed(3), y: +y.toFixed(3), z: +z.toFixed(3), yaw: +yaw.toFixed(3), s, r: r.i };
    if (o.q) p.q = o.q;
    if (o.tint) p.tint = o.tint;
    if (o.dyn) p.dyn = 1;
    if (o.id) p.id = o.id;
    this.props.push(p);
    const col = o.col ?? (!NOCOL.test(n) && !o.q);
    if (col) {
      const k = o.shrink || 0.94,
        cx = ((b[0] + b[3]) / 2) * s,
        cz = ((b[2] + b[5]) / 2) * s,
        c = Math.cos(yaw),
        sn = Math.sin(yaw);
      p.col = this.col.length;
      this.addCol(
        x + cx * c + cz * sn,
        z - cx * sn + cz * c,
        ((b[3] - b[0]) / 2) * s * k,
        ((b[5] - b[2]) / 2) * s * k,
        yaw,
        y + b[1] * s,
        y + (o.colH || b[4] * s),
        o.surf || propSurf(n),
        { prop: this.props.length - 1 },
      );
    }
    if (o.loot)
      this.containers.push({
        x,
        y: y + Math.min(1.1, b[4] * s * 0.7),
        z,
        loot: o.loot,
        name: o.name || n,
        prop: this.props.length - 1,
        yaw,
        tier: o.tier || 0,
        lock: o.lock,
      });
    return p;
  }
  prod(shape, x, y, z, yaw, sx, sy, sz, tile = 0, tint = [1, 1, 1]) {
    this.prods.push([shape, x, y, z, yaw, sx, sy, sz, tile, ...tint]);
  }
  decal(a, t, x, y, z, n, w, h, rot = 0, o = {}) {
    this.decals.push({ a, t, p: [x, y, z].map(v => +v.toFixed(3)), n, w, h, rot, ...o });
  }
  light(g, p, n, u, v, c, o = {}) {
    this.lights.push({ g, p, n, u, v, c, ...o });
  }
  finish() {
    const gap = (r, pl, o, ax) =>
      ax === 'z'
        ? o.z0 - 0.011 <= pl && pl <= o.z1 + 0.011 && o.x1 > r.x0 && o.x0 < r.x1 && o.y1 > r.y0 && o.y0 < r.y1
        : ax === 'x'
          ? o.x0 - 0.011 <= pl && pl <= o.x1 + 0.011 && o.z1 > r.z0 && o.z0 < r.z1 && o.y1 > r.y0 && o.y0 < r.y1
          : o.y0 - 0.011 <= pl && pl <= o.y1 + 0.011 && o.x1 > r.x0 && o.x0 < r.x1 && o.z1 > r.z0 && o.z0 < r.z1;
    this.ground = [];
    const holesFor = (r, ax, pl, f) => this.opens.filter(o => o.axis === ax && gap(r, pl, o, ax)).map(f);
    for (const r of this.rooms) {
      const W = r.x1 - r.x0,
        D = r.z1 - r.z0,
        H = r.h;
      const wall = (O, U, w, holes, nrm, sk) => {
        if (r.skip?.includes(sk)) return;
        const mat = r['wall' + sk] || r.wall;
        const zones = [];
        if (r.wains) zones.push({ a0: -1, a1: w + 1, b0: -1, b1: r.wains[1], mat: r.wains[0] });
        const solid = this.plane(r, mat, O, U, [0, 1, 0], w, H, { holes, zones, lm: r.lmW });
        // colliders per column of solid cells
        const cols = new Map();
        for (const [a0, a1, b0, b1] of solid) {
          const k = a0 + '_' + a1;
          (cols.get(k) || cols.set(k, []).get(k)).push([b0, b1, a0, a1]);
        }
        let run = [];
        for (const v of [...cols.values()].sort((p, q) => p[0][2] - q[0][2])) {
          v.sort((p, q) => p[0] - q[0]);
          const sp = [];
          for (const s of v) {
            const l = sp[sp.length - 1];
            if (l && Math.abs(l[1] - s[0]) < EPS) l[1] = s[1];
            else sp.push([s[0], s[1]]);
          }
          const key = JSON.stringify(sp),
            l = run[run.length - 1];
          if (l && l.key === key && Math.abs(l.a1 - v[0][2]) < EPS) l.a1 = v[0][3];
          else run.push({ key, sp, a0: v[0][2], a1: v[0][3] });
        }
        for (const q of run)
          for (const [b0, b1] of q.sp) {
            const m = (q.a0 + q.a1) / 2,
              h = (q.a1 - q.a0) / 2,
              t = 0.07;
            const cx = O[0] + U[0] * m - nrm[0] * t,
              cz = O[2] + U[2] * m - nrm[2] * t;
            this.addCol(cx, cz, Math.abs(U[0]) > 0.5 ? h + 0.001 : t, Math.abs(U[0]) > 0.5 ? t : h + 0.001, 0, r.y0 + b0, r.y0 + b1, surfOf(mat));
            if (b0 < 0.02 && r.base && b1 > 0.2)
              this.abox(
                r,
                r.base,
                O[0] + U[0] * m + nrm[0] * 0.008,
                r.y0,
                O[2] + U[2] * m + nrm[2] * 0.008,
                Math.abs(U[0]) > 0.5 ? 2 * h : 0.016,
                r.baseH,
                Math.abs(U[0]) > 0.5 ? 0.016 : 2 * h,
                { skip: 'b' },
              );
          }
      };

      wall(
        [r.x0, r.y0, r.z0],
        [1, 0, 0],
        W,
        holesFor(r, 'z', r.z0, o => ({ a0: o.x0 - r.x0, a1: o.x1 - r.x0, b0: o.y0 - r.y0, b1: o.y1 - r.y0 })),
        [0, 0, 1],
        'N',
      );
      wall(
        [r.x1, r.y0, r.z1],
        [-1, 0, 0],
        W,
        holesFor(r, 'z', r.z1, o => ({ a0: r.x1 - o.x1, a1: r.x1 - o.x0, b0: o.y0 - r.y0, b1: o.y1 - r.y0 })),
        [0, 0, -1],
        'S',
      );
      wall(
        [r.x0, r.y0, r.z1],
        [0, 0, -1],
        D,
        holesFor(r, 'x', r.x0, o => ({ a0: r.z1 - o.z1, a1: r.z1 - o.z0, b0: o.y0 - r.y0, b1: o.y1 - r.y0 })),
        [1, 0, 0],
        'W',
      );
      wall(
        [r.x1, r.y0, r.z0],
        [0, 0, 1],
        D,
        holesFor(r, 'x', r.x1, o => ({ a0: o.z0 - r.z0, a1: o.z1 - r.z0, b0: o.y0 - r.y0, b1: o.y1 - r.y0 })),
        [-1, 0, 0],
        'E',
      );
      const rect = o => ({ a0: o.x0 - r.x0, a1: o.x1 - r.x0, b0: r.z1 - o.z1, b1: r.z1 - o.z0 }),
        rectC = o => ({ a0: o.x0 - r.x0, a1: o.x1 - r.x0, b0: o.z0 - r.z0, b1: o.z1 - r.z0 });
      if (r.floor) {
        const solid = this.plane(r, r.floor, [r.x0, r.y0, r.z1], [1, 0, 0], [0, 0, -1], W, D, {
          holes: holesFor(r, 'y', r.y0, rect),
          zones: r.zones.map(z => ({ ...rect(z), mat: z.mat })),
          lm: r.lmF,
        });
        for (const s of mergeRects(solid)) {
          const g = { x0: r.x0 + s[0], x1: r.x0 + s[1], z0: r.z1 - s[3], z1: r.z1 - s[2], y: r.y0, room: r.i };
          this.ground.push(g);
          this.addCol((g.x0 + g.x1) / 2, (g.z0 + g.z1) / 2, (g.x1 - g.x0) / 2, (g.z1 - g.z0) / 2, 0, r.y0 - 0.25, r.y0, 'floor', { slab: 1 });
        }
      }
      if (r.ceil) {
        const holes = [...holesFor(r, 'y', r.y1, rectC), ...(r.ceilHoles || []).map(rectC)];
        const solid = this.plane(r, r.ceil, [r.x0, r.y1, r.z0], [1, 0, 0], [0, 0, 1], W, D, {
          holes,
          zones: (r.ceilZones || []).map(z => ({ ...rectC(z), mat: z.mat })),
          lm: r.lmC,
        });
        for (const s of mergeRects(solid))
          this.addCol(r.x0 + (s[0] + s[1]) / 2, r.z0 + (s[2] + s[3]) / 2, (s[1] - s[0]) / 2, (s[3] - s[2]) / 2, 0, r.y1, r.y1 + 0.12, 'wall', { slab: 1 });
        for (const h of r.ceilHoles || []) {
          const d = 0.45,
            w = h.x1 - h.x0,
            dd = h.z1 - h.z0;
          this.plane(r, 'ceil_dark', [h.x0, r.y1 + d, h.z0], [1, 0, 0], [0, 0, 1], w, dd, {});
          this.plane(r, 'ceil_dark', [h.x0, r.y1, h.z0], [1, 0, 0], [0, 1, 0], w, d, {});
          this.plane(r, 'ceil_dark', [h.x1, r.y1, h.z1], [-1, 0, 0], [0, 1, 0], w, d, {});
          this.plane(r, 'ceil_dark', [h.x0, r.y1, h.z1], [0, 0, -1], [0, 1, 0], dd, d, {});
          this.plane(r, 'ceil_dark', [h.x1, r.y1, h.z0], [0, 0, 1], [0, 1, 0], dd, d, {});
        }
      }
    }
    for (const o of this.opens) {
      if (o.noReveal) continue;
      const w = o.x1 - o.x0,
        h = o.y1 - o.y0,
        d = o.z1 - o.z0;
      const r = this.roomAt((o.x0 + o.x1) / 2, o.y0 + 0.5, (o.z0 + o.z1) / 2),
        m = o.mat || r.wall || 'drywall',
        lm = 8;
      const L = () => this.plane(r, m, [o.x0, o.y0, o.z1], [0, 0, -1], [0, 1, 0], d, h, { lm }),
        Ri = () => this.plane(r, m, [o.x1, o.y0, o.z0], [0, 0, 1], [0, 1, 0], d, h, { lm }),
        F = () => this.plane(r, m, [o.x0, o.y0, o.z0], [1, 0, 0], [0, 1, 0], w, h, { lm }),
        K = () => this.plane(r, m, [o.x1, o.y0, o.z1], [-1, 0, 0], [0, 1, 0], w, h, { lm }),
        T = () => this.plane(r, m, [o.x0, o.y1, o.z0], [1, 0, 0], [0, 0, 1], w, d, { lm });
      if (o.axis === 'z') {
        L();
        Ri();
      } else if (o.axis === 'x') {
        F();
        K();
      } else {
        L();
        Ri();
        F();
        K();
      }
      if (o.axis !== 'y') {
        if (!o.noTop) T();
        const fr = this.rooms.find(
          q => Math.abs(q.y0 - o.y0) < 0.02 && q.floor && o.x1 > q.x0 - 0.4 && o.x0 < q.x1 + 0.4 && o.z1 > q.z0 - 0.4 && o.z0 < q.z1 + 0.4,
        );
        if (fr && !o.sill) {
          this.plane(r, o.floor || fr.floor, [o.x0, o.y0, o.z1], [1, 0, 0], [0, 0, -1], w, d, { lm: 10 });
          this.ground.push({ x0: o.x0, x1: o.x1, z0: o.z0, z1: o.z1, y: o.y0, room: r.i });
          this.addCol((o.x0 + o.x1) / 2, (o.z0 + o.z1) / 2, w / 2, d / 2, 0, o.y0 - 0.25, o.y0, 'floor', { slab: 1 });
        } else if (o.sill) {
          this.plane(r, o.sill, [o.x0, o.y0, o.z1], [1, 0, 0], [0, 0, -1], w, d, { lm: 8 });
        }
      }
    }
  }
  pack() {
    // skyline-ish shelf packer for lightmap charts
    const pad = 2,
      list = [...this.charts].sort((a, b) => b.h - a.h);
    let best;
    for (let scale = 1; scale > 0.3; scale -= 0.04) {
      let x = 0,
        y = 0,
        sh = 0,
        ok = true;
      for (const c of list) {
        const w = Math.max(2, Math.ceil(c.W * c.dens * scale)) + 1,
          h = Math.max(2, Math.ceil(c.H * c.dens * scale)) + 1;
        if (x + w + pad * 2 > LM) {
          x = 0;
          y += sh;
          sh = 0;
        }
        if (y + h + pad * 2 > LM) {
          ok = false;
          break;
        }
        c.x = x + pad;
        c.y = y + pad;
        c.w = w;
        c.h = h;
        x += w + pad * 2;
        sh = Math.max(sh, h + pad * 2);
      }
      if (ok) {
        best = scale;
        this.lmUsed = (y + sh) / LM;
        break;
      }
    }
    this.lmScale = best;
    return best;
  }
  luv(ch, a, b) {
    return [(ch.x + 0.5 + (a / ch.W) * (ch.w - 1)) / LM, (ch.y + 0.5 + (b / ch.H) * (ch.h - 1)) / LM];
  }
}
export function mergeRects(cells) {
  // merge along b then a
  const by = new Map();
  for (const [a0, a1, b0, b1] of cells) {
    const k = a0 + '_' + a1;
    (by.get(k) || by.set(k, []).get(k)).push([a0, a1, b0, b1]);
  }
  const strips = [];
  for (const v of by.values()) {
    v.sort((p, q) => p[2] - q[2]);
    for (const s of v) {
      const l = strips[strips.length - 1];
      if (l && l[0] === s[0] && l[1] === s[1] && Math.abs(l[3] - s[2]) < EPS) l[3] = s[3];
      else strips.push([...s]);
    }
  }
  strips.sort((p, q) => p[2] - q[2] || p[3] - q[3] || p[0] - q[0]);
  const out = [];
  for (const s of strips) {
    const l = out[out.length - 1];
    if (l && l[2] === s[2] && l[3] === s[3] && Math.abs(l[1] - s[0]) < EPS) l[1] = s[1];
    else out.push([...s]);
  }
  return out;
}
export function surfOf(m) {
  return /steel|alu|chrome|shutter|metal|corr|tread|rust|brass/.test(m)
    ? 'metal'
    : /wood|ply|rose|panel|parquet/.test(m)
      ? 'wood'
      : /fabric|carpet|leather|denim|card|snow|fir/.test(m)
        ? 'soft'
        : /glass/.test(m)
          ? 'glass'
          : 'wall';
}
export function propSurf(n) {
  return /sofa|chair|bed|pillow|bag|cot|booth|rail$/.test(n) && !/metal/.test(n)
    ? 'soft'
    : /wood|table|shelves_01|cabinet|panel|bookshelf|dtable|counter$|bench|crate_0|pallet|Shelf|cardboard/.test(n)
      ? 'wood'
      : /metal|steel|barrel|cart|trash_can|utility|generator|stove|locker|gondola|wallshelf|covered|rack|fusebox|arcade|vending|fridge|tool|shutter|aircon/.test(
            n,
          )
        ? 'metal'
        : 'wall';
}
