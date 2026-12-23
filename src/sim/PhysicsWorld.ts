import RAPIER from '@dimforge/rapier3d-compat';
import { CityPlan, XS, ZS, NX, NZ, TUNNEL, RIV0, RIV1, WORLD, type Ribbon } from '../world/CityPlan';
import { Ground } from '../world/Ground';

export { RAPIER };
export const G_GROUND = 1, G_STATIC = 2, G_VEH = 4, G_HULL = 8, G_PROP = 16, G_HEAVY = 32, G_DEBRIS = 64;
export const groups = (member: number, filter: number) => ((member << 16) | filter) >>> 0;
export const GR = {
  ground: groups(G_GROUND, 0xffff),
  fixed: groups(G_STATIC, 0xffff),
  /** Posts and signs. Loose objects pass them, so a meter or fallen pole pinned against a post is not a wall. */
  post: groups(G_STATIC, 0xffff & ~(G_PROP | G_HEAVY)),
  veh: groups(G_VEH, G_GROUND | G_STATIC | G_VEH | G_HEAVY),
  hull: groups(G_HULL, G_PROP | G_DEBRIS),
  prop: groups(G_PROP, G_GROUND | G_STATIC | G_HULL | G_PROP | G_HEAVY),
  heavy: groups(G_HEAVY, G_GROUND | G_STATIC | G_VEH | G_PROP | G_HEAVY),
  debris: groups(G_DEBRIS, G_GROUND | G_STATIC | G_HULL),
  /** a panel trapped under a car is flattened, it does not jack the car up */
  crushed: groups(G_DEBRIS, G_GROUND | G_STATIC),
  /** ray / overlap filters */
  rayCrush: groups(0xffff, G_STATIC | G_HEAVY),
  rayCrushGround: groups(0xffff, G_STATIC | G_HEAVY | G_GROUND),
  raySolid: groups(0xffff, G_STATIC | G_GROUND),
  rayStatic: groups(0xffff, G_STATIC),
};
export const DT = 1 / 120;

/** What a static collider is made of, for sound and particles. */
export type StaticMat = 'concrete' | 'metal' | 'wood' | 'glass' | 'plastic';

export class PhysicsWorld {
  world: RAPIER.World;
  /** collider handle -> prop record index (for breakables). */
  colliderProp = new Map<number, number>();
  colliderMat = new Map<number, StaticMat>();
  constructor(public plan: CityPlan, public ground: Ground) {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = DT;
    this.world.integrationParameters.numSolverIterations = 4;
    this.buildGround();
    this.buildStatics();
  }
  static async init() { await RAPIER.init(); }
  /**
   * World.step() re-scans every collider in JS after each step to pick up soft-body changes. With ~4000 static
   * colliders that costs 0.6 ms per step for a feature we do not use, so drive the pipeline directly.
   */
  step() {
    const w = this.world;
    w.physicsPipeline.step(w.gravity, w.integrationParameters, w.islands, w.broadPhase, w.narrowPhase, w.bodies, w.colliders, w.softBodies, w.impulseJoints, w.multibodyJoints, w.ccdSolver);
  }

  private buildGround() {
    const st = 4, w = XS[NX - 1] - XS[0] + 120, d = ZS[NZ - 1] - ZS[0] + 120, nc = Math.round(w / st), nr = Math.round(d / st);
    const cx = (XS[0] + XS[NX - 1]) / 2, cz = (ZS[0] + ZS[NZ - 1]) / 2;
    const h = new Float32Array((nr + 1) * (nc + 1));
    for (let c = 0; c <= nc; c++) for (let r = 0; r <= nr; r++)
    { const x = cx - w / 2 + (c / nc) * w, z = cz - d / 2 + (r / nr) * d; h[c * (nr + 1) + r] = this.plan.baseHeight(x, z) - (Math.abs(x - TUNNEL.x) < 13.6 ? this.plan.parkHill(x, z) : 0); } // the coarse grid must not bulge into the tunnel
    const desc = RAPIER.ColliderDesc.heightfield(nr, nc, h, { x: w, y: 1, z: d }).setTranslation(cx, 0, cz).setCollisionGroups(GR.ground).setFriction(0.55);
    this.world.createCollider(desc);
    for (const r of this.plan.ribbons) this.ribbonCollider(r);
  }
  private ribbonCollider(r: Ribbon) {
    const v: number[] = [], idx: number[] = [];
    r.pts.forEach(([x, y, z], k) => {
      const a = r.pts[Math.max(0, k - 1)], b = r.pts[Math.min(r.pts.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      const nx = (b[2] - a[2]) / l, nz = -(b[0] - a[0]) / l;
      v.push(x + nx * r.hw, y, z + nz * r.hw, x - nx * r.hw, y, z - nz * r.hw);
      if (k) { const o = k * 2; idx.push(o - 2, o - 1, o, o, o - 1, o + 1); }
    });
    this.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(v), new Uint32Array(idx)).setCollisionGroups(GR.ground).setFriction(0.55));
    const wall = (side: 1 | -1, gaps: [number, number][] = [], off = r.hw, hh = 0.5) => {
      let s = 0;
      for (let k = 1; k < r.pts.length; k++) {
        const a = r.pts[k - 1], b = r.pts[k], len = Math.hypot(b[0] - a[0], b[2] - a[2]);
        if (len < 1e-3) continue;
        const m = s + len / 2; s += len;
        if (gaps.some(g => m > g[0] && m < g[1])) continue;
        const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]), pitch = -Math.atan2(b[1] - a[1], len);
        const nx = Math.cos(yaw), nz = -Math.sin(yaw);
        const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2);
        const c = RAPIER.ColliderDesc.cuboid(0.22, hh, len / 2 + 0.12)
          .setTranslation((a[0] + b[0]) / 2 + nx * side * off, (a[1] + b[1]) / 2 + hh - 0.05, (a[2] + b[2]) / 2 + nz * side * off)
          .setRotation({ x: cy * sp, y: sy * cp, z: -sy * sp, w: cy * cp }).setCollisionGroups(GR.fixed).setFriction(0.3);
        this.world.createCollider(c);
      }
    };
    if (r.rail && r.rail !== 'none') { wall(1, r.gapL); wall(-1, r.gapR); }
    if (r.median) wall(1, [], 0, 0.42);
    // skirt walls where a ramp is a solid embankment
    if (r.kind === 'highway' || r.kind === 'ramp') {
      let s = 0;
      for (let k = 1; k < r.pts.length; k++) {
        const a = r.pts[k - 1], b = r.pts[k], g = this.plan.baseHeight((a[0] + b[0]) / 2, (a[2] + b[2]) / 2), hgt = (a[1] + b[1]) / 2 - g, len = Math.hypot(b[0] - a[0], b[2] - a[2]);
        s += len;
        if (hgt < 0.3 || hgt > 4.2 || len < 1e-3) continue;
        const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
        this.box((a[0] + b[0]) / 2, g + hgt / 2 - 0.35, (a[2] + b[2]) / 2, r.hw + 0.15, Math.max(0.05, hgt / 2 - 0.3), len / 2 + 0.1, yaw);
      }
    }
  }
  box(x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw = 0, mat: StaticMat = 'concrete') {
    const c = this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z)
      .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setCollisionGroups(GR.fixed).setFriction(0.35));
    if (mat !== 'concrete') this.colliderMat.set(c.handle, mat);
    return c;
  }
  private buildStatics() {
    const p = this.plan;
    for (const b of p.buildings) {
      const { x, z, w, d, h } = b, y0 = b.y - 4;
      if (b.kind === 'canopy') continue;
      if (b.kind === 'frame') {
        for (let i = 0; i <= 4; i++) for (let k = 0; k <= 4; k++) this.box(x - w / 2 + (i * w) / 4, b.y + h / 2, z - d / 2 + (k * d) / 4, 0.35, h / 2, 0.35);
        continue;
      }
      if (b.kind === 'crane') { this.box(x, b.y + h / 2, z, 1.4, h / 2, 1.4, 0, 'metal'); continue; }
      if (b.store && b.kind !== 'tower') {
        // Ground floor is set back behind the shop windows, so cars can smash into the display area.
        const g = 3.7, i = 1.7;
        const l = b.front & 8 ? i : 0, r = b.front & 2 ? i : 0, n = b.front & 1 ? i : 0, s = b.front & 4 ? i : 0;
        this.box(x + (l - r) / 2, b.y - 2 + (g + 4) / 2 - 2, z + (n - s) / 2, (w - l - r) / 2, (g + 4) / 2, (d - n - s) / 2);
        this.box(x, b.y + g + (h - g) / 2, z, w / 2, (h - g) / 2, d / 2);
        continue;
      }
      const mat: StaticMat = b.kind === 'boxcar' || b.kind === 'container' ? 'metal' : 'concrete';
      this.box(x, y0 + (h + 4) / 2, z, w / 2, (h + 4) / 2, d / 2, 0, mat);
    }
    // expressway piers and tunnel walls
    for (const q of this.pierList()) this.box(q.x, q.y + q.h / 2, q.z, q.hx, q.h / 2, q.hz, q.yaw);
    const T = TUNNEL, zc = (T.z0 + T.z1) / 2, hz = (T.z1 - T.z0) / 2;
    for (const s of [-1, 1]) this.box(T.x + s * (T.half + 0.35), p.baseHeight(T.x, zc) + T.hill / 2 - 0.4, zc, 0.35, T.hill / 2 + 0.2, hz);
    for (const g of p.garages) {
      for (let x = g.x0 + 0.4; x <= g.x0 + g.w; x += (g.w - 0.8) / 6) for (const z of [g.z0 + 0.4, g.z0 + 12, g.z0 + g.d - 8.4, g.z0 + g.d - 0.4]) this.box(x, g.y + g.H, z, 0.3, g.H + 0.5, 0.3);
      for (let l = 1; l <= 2; l++) {
        const y = g.y + g.H * l + 0.45, h = 0.45;
        this.box(g.x0 + g.w / 2, y, g.z0 + 0.15, g.w / 2, h, 0.15); this.box(g.x0 + g.w, y, g.z0 + g.d / 2 - (l === 1 ? 4.2 : 0), 0.15, h, g.d / 2 - (l === 1 ? 4.2 : 0));
        if (l === 2) this.box(g.x0 + g.w / 2, y, g.z0 + g.d - 0.15, g.w / 2, h, 0.15);
        this.box(g.x0 + 14, y, g.z0 + g.d / 2 - 4, 0.15, h, g.d / 2 - 4.2);
      }
    }
    // world limits
    const cx = (WORLD.x0 + WORLD.x1) / 2, cz = (WORLD.z0 + WORLD.z1) / 2, W = (WORLD.x1 - WORLD.x0) / 2, D = (WORLD.z1 - WORLD.z0) / 2;
    this.box(cx, 10, WORLD.z0 + 18, W, 40, 1); this.box(cx, 10, WORLD.z1 - 18, W, 40, 1); this.box(WORLD.x0 + 18, 10, cz, 1, 40, D); this.box(WORLD.x1 - 18, 10, cz, 1, 40, D);
    // quay walls
    for (const z of [RIV0 + 0.5, RIV1 - 0.5]) this.box(cx, -5, z, W, 4.6, 0.5);
  }
  private piers: { x: number; y: number; z: number; h: number; hx: number; hz: number; yaw: number }[] | null = null;
  /** Shared by colliders and meshes so what you see is what you hit. */
  pierList() { return (this.piers ??= pierLayout(this.plan)); }
}

export function pierLayout(plan: CityPlan) {
  const out: { x: number; y: number; z: number; h: number; hx: number; hz: number; yaw: number }[] = [];
  for (const r of plan.ribbons) {
    if (r.kind !== 'highway' && r.kind !== 'ramp') continue;
    let acc = 0;
    for (let k = 1; k < r.pts.length; k++) {
      const a = r.pts[k - 1], b = r.pts[k]; acc += Math.hypot(b[0] - a[0], b[2] - a[2]);
      if (acc < (r.kind === 'ramp' ? 20 : 26)) continue;
      const g = plan.baseHeight(b[0], b[2]), h = b[1] - g - 0.9;
      if (h < 3.4) continue;
      // never stand a pier in a crossing street
      const road = XS.some((x, i) => i !== 11 && Math.abs(b[0] - x) < 13) && Math.abs(b[2] - ZS[4]) < 14 || ZS.some(z => Math.abs(b[2] - z) < 13) && Math.abs(b[0] - XS[11]) < 14;
      if (road) continue;
      if (r.kind === 'ramp' && Math.abs(b[2] - ZS[4]) < 14) continue;
      acc = 0;
      const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
      out.push({ x: b[0], y: g, z: b[2], h, hx: r.kind === 'ramp' ? 0.7 : 1.7, hz: 0.75, yaw });
    }
  }
  return out;
}
