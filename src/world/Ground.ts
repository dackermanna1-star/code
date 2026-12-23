import { CityPlan, XS, ZS, HWX, HWZ, Surf, SURF_INFO, CURB, SIDEWALK, RIVER_ROW, RIV0, RIV1, TUNNEL, WATER_Y, type Ribbon } from './CityPlan';
import { clamp, sampleNoise, smoothstep } from '../core/math';

export interface GroundHit {
  h: number; nx: number; ny: number; nz: number; surf: Surf;
  /** 0..1 depth of standing water at this point. */
  puddle: number;
  /** Index of the ribbon being driven on, or -1. */
  deck: number;
}
export const newHit = (): GroundHit => ({ h: 0, nx: 0, ny: 1, nz: 0, surf: Surf.Asphalt, puddle: 0, deck: -1 });

interface Seg { rib: number; ax: number; ay: number; az: number; dx: number; dy: number; dz: number; len: number; hw: number; s0: number; last: boolean }

/**
 * Analytic ground: terrain + kerbs + potholes + elevated decks. Wheels query this instead of ray casting,
 * which is both far cheaper and smoother than colliding with a triangulated road.
 */
export class Ground {
  /** 0..1 how full the puddles are (driven by the weather system). */
  puddles = 0;
  /** 0..1 surface water film. */
  wet = 0;
  /** Crash-sandbox override for road grip. */
  gripScale = 1;
  segs: Seg[] = [];
  /** 0..1 grip lost to spilled fluid; the fluid system plugs in here. */
  slickAt: (x: number, y: number, z: number) => number = () => 0;
  private cells = new Map<number, Seg[]>();
  constructor(public plan: CityPlan) {
    plan.ribbons.forEach((r, i) => this.addRibbon(r, i));
  }
  /** Temporary ramps for the crash sandbox. */
  addTemp(r: Ribbon) { this.temps ??= this.plan.ribbons.length; this.plan.ribbons.push(r); this.addRibbon(r, this.plan.ribbons.length - 1); }
  clearTemp() { if (this.temps === null) return; const n = this.temps; this.temps = null; this.plan.ribbons.length = n; this.segs = this.segs.filter(s => s.rib < n); for (const [k, l] of this.cells) this.cells.set(k, l.filter(s => s.rib < n)); }
  private temps: number | null = null;
  private addRibbon(r: Ribbon, idx: number) {
    let s = 0;
    for (let k = 1; k < r.pts.length; k++) {
      const [ax, ay, az] = r.pts[k - 1], [bx, by, bz] = r.pts[k], len = Math.hypot(bx - ax, bz - az);
      if (len < 1e-4) continue;
      const g: Seg = { rib: idx, ax, ay, az, dx: (bx - ax) / len, dy: (by - ay) / len, dz: (bz - az) / len, len, hw: r.hw, s0: s, last: k === r.pts.length - 1 };
      s += len; this.segs.push(g);
      const m = r.hw + 1, x0 = Math.floor((Math.min(ax, bx) - m) / 16), x1 = Math.floor((Math.max(ax, bx) + m) / 16);
      const z0 = Math.floor((Math.min(az, bz) - m) / 16), z1 = Math.floor((Math.max(az, bz) + m) / 16);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        const key = x * 4096 + z, l = this.cells.get(key);
        if (l) l.push(g); else this.cells.set(key, [g]);
      }
    }
  }
  /** Highest deck surface at (x,z) that lies below y. Returns index into segs or null. */
  private deck(x: number, y: number, z: number, out: GroundHit) {
    const l = this.cells.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16));
    if (!l) return false;
    let best = -1e9, bs: Seg | null = null;
    for (const g of l) {
      const px = x - g.ax, pz = z - g.az;
      const t = px * g.dx + pz * g.dz, lat = Math.abs(px * g.dz - pz * g.dx);
      if (lat > g.hw || t < -0.6 || t > g.len + 0.6) continue;
      const h = g.ay + clamp(t, 0, g.len) * g.dy;
      if (h <= y && h > best) { best = h; bs = g; }
    }
    if (!bs) return false;
    const n = Math.hypot(1, bs.dy);
    out.h = best; out.nx = (-bs.dy * bs.dx) / n; out.ny = 1 / n; out.nz = (-bs.dy * bs.dz) / n;
    out.surf = this.plan.ribbons[bs.rib].surf; out.deck = bs.rib;
    return true;
  }

  /** Fall from the centre line to the gutter. Too slight to feel in the car, but it decides where spilled fluid goes. */
  crown(x: number, z: number) {
    const near = (L: readonly number[], v: number) => { let b = 1e9, i = 0; for (let k = 0; k < L.length; k++) { const d = Math.abs(v - L[k]); if (d < b) { b = d; i = k; } } return [b, i]; };
    const [dx, i] = near(XS, x), [dz, j] = near(ZS, z), a = dx < HWX[i], b = dz < HWZ[j];
    return 0.014 * (a && b ? Math.min(dx, dz) : a ? dx : b ? dz : 0);
  }
  /** Height only, no decks: used by meshes and spawning. */
  heightAt(x: number, z: number) { return this.plan.baseHeight(x, z) + this.kerb(x, z); }
  private kerb(x: number, z: number) {
    const b = this.plan.blockAt(x, z);
    if (!b) return 0;
    if (b.r0 === RIVER_ROW && (z > RIV0 && z < RIV1)) return 0;
    return CURB * smoothstep(0.02, -0.1, CityPlan.curbSdf(b, x, z));
  }

  /**
   * Sample the drivable surface under a point. `y` is the height of the query (wheel hub);
   * decks above it are ignored so you can drive underneath the expressway.
   */
  sample(x: number, y: number, z: number, out: GroundHit): GroundHit {
    const p = this.plan;
    out.puddle = 0; out.deck = -1;
    const gh = p.baseHeight(x, z);
    if (this.deck(x, y + 0.35, z, out) && out.h > gh - 0.25) {
      if (out.h >= gh - 0.02) {
        const k = p.ribbons[out.deck].kind;
        if (k !== 'garage' && k !== 'cap') out.puddle = this.puddleAt(x, z, 0) * 0.55;
        return out;
      }
    }
    out.deck = -1;
    const e = 0.7;
    const sx = (p.baseHeight(x + e, z) - gh) / e, sz = (p.baseHeight(x, z + e) - gh) / e, il = 1 / Math.sqrt(1 + sx * sx + sz * sz);
    out.nx = -sx * il; out.ny = il; out.nz = -sz * il;
    let h = gh;
    const b = p.blockAt(x, z);
    out.surf = Surf.Asphalt;
    let gutter = 0;
    if (b) {
      const d = CityPlan.curbSdf(b, x, z);
      if (d < 0) {
        if (b.r0 === RIVER_ROW) { if (z > RIV0 && z < RIV1) { out.h = h; out.surf = Surf.Dirt; return out; } h += CURB; out.surf = Surf.Concrete; }
        else {
          h += CURB * smoothstep(0.02, -0.1, d);
          out.surf = Surf.Concrete;
          if (d < -SIDEWALK) { out.surf = b.surf; const l = this.lotAt(x, z); if (l) out.surf = l; }
        }
      } else gutter = Math.exp(-d / 0.45) * 0.55;
    }
    if (out.surf === Surf.Asphalt || out.surf === Surf.Concrete) {
      h -= p.potholeAt(x, z);
      out.puddle = this.puddleAt(x, z, gutter);
    }
    if (Math.abs(x - TUNNEL.x) < TUNNEL.half && z > TUNNEL.z0 && z < TUNNEL.z1) out.puddle = 0;
    out.h = h;
    return out;
  }
  puddleAt(x: number, z: number, gutter: number) {
    if (this.puddles < 0.02) return 0;
    const n = sampleNoise(x / 46, z / 46, 0) * 0.65 + sampleNoise(x / 13, z / 13, 1) * 0.35 + gutter * 0.4;
    return smoothstep(0, 0.12, n - (1 - this.puddles * 0.52));
  }

  // lot lookup, bucketed
  private lotCells: Map<number, number[]> | null = null;
  private lotAt(x: number, z: number): Surf | null {
    if (!this.lotCells) {
      this.lotCells = new Map();
      this.plan.lots.forEach((l, i) => {
        for (let a = Math.floor(l.x0 / 24); a <= Math.floor(l.x1 / 24); a++) for (let c = Math.floor(l.z0 / 24); c <= Math.floor(l.z1 / 24); c++) {
          const k = a * 4096 + c, q = this.lotCells!.get(k); if (q) q.push(i); else this.lotCells!.set(k, [i]);
        }
      });
    }
    const q = this.lotCells.get(Math.floor(x / 24) * 4096 + Math.floor(z / 24));
    if (!q) return null;
    for (let i = q.length - 1; i >= 0; i--) { const l = this.plan.lots[q[i]]; if (x >= l.x0 && x <= l.x1 && z >= l.z0 && z <= l.z1) return l.surf; }
    return null;
  }
  gripAt(hit: GroundHit) {
    const s = SURF_INFO[hit.surf];
    let g = s.grip + (s.wet - s.grip) * this.wet;
    g *= 1 - 0.3 * hit.puddle;
    return g * this.gripScale;
  }
  underwater(x: number, y: number, z: number) { return z > RIV0 && z < RIV1 && y < WATER_Y; }
}
