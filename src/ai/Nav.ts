import type { CityPlan, NavEdge } from '../world/CityPlan';
import { clamp, wrapAngle } from '../core/math';

export interface PathPt { x: number; y: number; z: number; s: number }
/** Centre line of one lane in one direction, trimmed to the stop lines. */
export class Lane {
  pts: PathPt[] = []; len = 0; h0 = 0; h1 = 0;
  constructor(public edge: NavEdge, public dir: 1 | -1, public k: number) {
    const P = dir > 0 ? edge.pts : [...edge.pts].reverse(), off = edge.kind === 'ramp' ? 0 : edge.laneOff[k], trimA = dir > 0 ? edge.setA : edge.setB, trimB = dir > 0 ? edge.setB : edge.setA; let s = 0; const cum = [0]; for (let i = 1; i < P.length; i++) cum.push((s += Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]))); const T = s, a = Math.min(trimA, T * 0.45), b = T - Math.min(trimB, T * 0.45);
    const at = (q: number, i: number) => { const t = (q - cum[i]) / (cum[i + 1] - cum[i] || 1), A = P[i], B = P[i + 1], l = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1, fx = (B[0] - A[0]) / l, fz = (B[2] - A[2]) / l; return { x: A[0] + (B[0] - A[0]) * t - fz * off, y: A[1] + (B[1] - A[1]) * t, z: A[2] + (B[2] - A[2]) * t + fx * off, s: 0 }; };
    const push = (p: PathPt) => { const l = this.pts[this.pts.length - 1]; if (l) { const d = Math.hypot(p.x - l.x, p.z - l.z); if (d < 0.05) return; p.s = l.s + d; } this.pts.push(p); };
    for (let i = 0; i < P.length - 1; i++) { if (a >= cum[i] && a < cum[i + 1]) push(at(a, i)); if (cum[i] > a && cum[i] < b) push(at(cum[i], i)); if (b > cum[i] && b <= cum[i + 1]) push(at(b, i)); }
    const n = this.pts.length; this.len = this.pts[n - 1].s; this.h0 = Math.atan2(this.pts[1].x - this.pts[0].x, this.pts[1].z - this.pts[0].z); this.h1 = Math.atan2(this.pts[n - 1].x - this.pts[n - 2].x, this.pts[n - 1].z - this.pts[n - 2].z);
  }
  get end() { return this.dir > 0 ? this.edge.b : this.edge.a; } get start() { return this.dir > 0 ? this.edge.a : this.edge.b; }
}
export function sample(pts: PathPt[], s: number, out: { x: number; y: number; z: number; h: number; p: number }, hint = 0) { const n = pts.length; let i = clamp(hint, 0, n - 2); while (i > 0 && pts[i].s > s) i--; while (i < n - 2 && pts[i + 1].s < s) i++; const a = pts[i], b = pts[i + 1], t = (s - a.s) / (b.s - a.s || 1); out.x = a.x + (b.x - a.x) * t; out.y = a.y + (b.y - a.y) * t; out.z = a.z + (b.z - a.z) * t; out.h = Math.atan2(b.x - a.x, b.z - a.z); out.p = (b.y - a.y) / (b.s - a.s || 1); return i; }
/** Hermite link across a junction. */
export function linkPts(a: PathPt, h0: number, b: PathPt, h1: number): PathPt[] { const d = Math.hypot(b.x - a.x, b.z - a.z); if (d < 0.5) return [{ ...a, s: 0 }, { ...b, s: Math.max(0.05, d) }]; const turn = Math.abs(wrapAngle(h1 - h0)), k = d * (0.95 + turn * 0.18), t0x = Math.sin(h0) * k, t0z = Math.cos(h0) * k, t1x = Math.sin(h1) * k, t1z = Math.cos(h1) * k, n = Math.max(4, Math.ceil(d / 1.6)), o: PathPt[] = []; for (let i = 0; i <= n; i++) { const t = i / n, t2 = t * t, t3 = t2 * t, A = 2 * t3 - 3 * t2 + 1, B = t3 - 2 * t2 + t, C = -2 * t3 + 3 * t2, D = t3 - t2; const p = { x: A * a.x + B * t0x + C * b.x + D * t1x, y: a.y + (b.y - a.y) * t, z: A * a.z + B * t0z + C * b.z + D * t1z, s: 0 }; const l = o[o.length - 1]; if (l) p.s = l.s + Math.hypot(p.x - l.x, p.z - l.z); o.push(p); } return o; }

export interface EdgeHit { edge: number; s: number; lat: number; d: number }
export class NavGraph {
  lanes: Lane[] = []; private by = new Map<number, Lane>(); private cells = new Map<number, number[]>();
  constructor(public plan: CityPlan) {
    for (const e of plan.edges) { for (const dir of e.oneWay ? [1] as const : [1, -1] as const) for (let k = 0; k < e.lanes; k++) { const l = new Lane(e, dir, k); this.by.set(this.key(e.id, dir, k), l); this.lanes.push(l); } const seen = new Set<number>(); for (let i = 1; i < e.pts.length; i++) { const a = e.pts[i - 1], b = e.pts[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 12) || 1; for (let q = 0; q <= n; q++) { const x = a[0] + ((b[0] - a[0]) * q) / n, z = a[2] + ((b[2] - a[2]) * q) / n; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const c = this.ck(x + u * 16, z + v * 16), kk = c * 1000 + e.id; if (seen.has(kk)) continue; seen.add(kk); const L = this.cells.get(c); if (L) L.push(e.id); else this.cells.set(c, [e.id]); } } } }
  }
  private ck(x: number, z: number) { return (Math.floor(x / 32) + 100) * 1000 + Math.floor(z / 32) + 100; }
  private key(e: number, d: number, k: number) { return e * 8 + (d > 0 ? 4 : 0) + k; }
  lane(e: number, d: 1 | -1, k: number) { return this.by.get(this.key(e, d, k)); }
  /** Nearest road to a point. y separates decks from the streets under them. */
  locate(x: number, y: number, z: number, max = 40): EdgeHit | null {
    const c = this.cells.get(this.ck(x, z)); if (!c) return null; let best: EdgeHit | null = null, bd = max; for (const id of c) { const e = this.plan.edges[id]; let s = 0; for (let i = 1; i < e.pts.length; i++) { const a = e.pts[i - 1], b = e.pts[i], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, t = clamp(((x - a[0]) * dx + (z - a[2]) * dz) / (l * l), 0, 1), px = a[0] + dx * t, pz = a[2] + dz * t, py = a[1] + (b[1] - a[1]) * t, d = Math.hypot(x - px, z - pz) + Math.max(0, Math.abs(y - py) - 2.5) * 6; if (d < bd) { bd = d; best = { edge: id, s: s + l * t, lat: ((x - px) * -dz + (z - pz) * dx) / l, d }; } s += l; } } return best;
  }
  /** Heading of an edge as it leaves / arrives at a node. */
  private turnOK(from: NavEdge, fd: number, to: NavEdge, td: number) { if (from.id === to.id) return false; if (from.kind === 'highway' && to.kind === 'ramp' && fd < 0) return false; if (from.kind === 'ramp' && to.kind === 'highway' && td < 0) return false; return true; }
  exits(l: Lane) { const n = this.plan.nodes[l.end], out: { e: NavEdge; d: 1 | -1; turn: number }[] = []; for (const id of n.edges) { const e = this.plan.edges[id], d: 1 | -1 = e.a === n.id ? 1 : -1; if (e.oneWay && d < 0) continue; if (!this.turnOK(l.edge, l.dir, e, d)) continue; const L = this.lane(id, d, 0)!; const t = wrapAngle(L.h0 - l.h1); if (Math.abs(t) > 2.6) continue; if (l.edge.kind === 'highway' && Math.abs(t) > 1.2 && l.edge.kind === e.kind) continue; out.push({ e, d, turn: Math.abs(t) < 0.5 ? 0 : t > 0 ? 1 : -1 }); } return out; }
  /** A* over junctions, weighted by travel time. avoid = edges to treat as closed. */
  route(from: number, to: number, avoid?: Set<number>, wrongWay = true): number[] | null {
    const N = this.plan.nodes, g = new Map<number, number>([[from, 0]]), prev = new Map<number, number>(), open: [number, number][] = [[0, from]], T = N[to]; const done = new Set<number>(); let guard = 0;
    while (open.length && guard++ < 900) { let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i; const [, n] = open.splice(bi, 1)[0]; if (n === to) { const out: number[] = []; let c = to; while (c !== from) { const e = prev.get(c)!; out.push(e); const E = this.plan.edges[e]; c = E.a === c ? E.b : E.a; } return out.reverse(); } if (done.has(n)) continue; done.add(n); for (const id of N[n].edges) { if (avoid?.has(id)) continue; const e = this.plan.edges[id]; if (e.oneWay && e.a !== n && !wrongWay) continue; const m = e.a === n ? e.b : e.a, c = g.get(n)! + e.len / e.speed + 1.5; if (c < (g.get(m) ?? 1e9)) { g.set(m, c); prev.set(m, id); open.push([c + Math.hypot(N[m].x - T.x, N[m].z - T.z) / 25, m]); } } } return null;
  }
  nodeNear(x: number, z: number) { let b = 0, bd = 1e9; for (const n of this.plan.nodes) { if (!n.edges.length) continue; const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; b = n.id; } } return b; }
}
