import { RNG, clamp, smoothstep, lerp, hash2 } from '../core/math';

/**
 * The city as pure data. No three.js, no physics: the ground sampler, colliders, meshes,
 * AI road graph and minimap are all derived from this one description.
 *
 * +X = east, +Z = south, +Y = up. Units are metres.
 */
export const XS = [-700, -585, -475, -365, -250, -130, 0, 130, 250, 365, 480, 600, 720];
export const ZS = [-590, -490, -395, -300, -205, -105, 0, 110, 225, 345, 465, 625, 735, 840, 940];
export const NX = XS.length, NZ = ZS.length;
const AVE = 8.2, ST = 6.2, BLVD = 12.5;
/** Road half-widths per grid line. */
export const HWX = [ST, ST, AVE, ST, ST, AVE, AVE, ST, AVE, ST, AVE, BLVD, ST];
export const HWZ = [ST, ST, AVE, ST, BLVD, ST, ST, AVE, ST, ST, AVE, ST, AVE, ST, ST];
export const RIVER_ROW = 10, RIV0 = 483, RIV1 = 607, WATER_Y = -4.2, BED_Y = -9;
export const SIDEWALK = 3.8, CURB = 0.14, CORNER_R = 4.5;
/** Distance from the kerb line of the crossing road back to the painted stop bar. */
export const STOP_SET = CORNER_R + 5.6;
export const WORLD = { x0: XS[0] - 40, x1: XS[NX - 1] + 40, z0: ZS[0] - 40, z1: ZS[NZ - 1] + 40 };

//  D downtown  C commercial  R rowhouses  A apartments  S suburb  I industrial  Y rail yard  P park  K construction
//  G parking garage  M shopping centre  F gas/fast food  X abandoned  L dealership  V plaza  W docks  J interchange
const ZONES = [
  'RRRACFAIIIXI',
  'RRAACCFIIIII',
  'RRPPCACLFIYY',
  'ARPPCCCACIYY',
  'FCACDDCJJXJI',
  'CCCDDDDCKGIX',
  'MMCDVDDDCCII',
  'MMGDDDDDCAWW',
  'ACCCDDGCARWW',
  'RAFCCVCCARWW',
  '~~~~~~~~~~~~',
  'SSSFCSSSPSSS',
  'SSSSMMSSPSSS',
  'SSSSSSSSSSSS',
];
export type Zone = 'D' | 'C' | 'R' | 'A' | 'S' | 'I' | 'Y' | 'P' | 'K' | 'G' | 'M' | 'F' | 'X' | 'L' | 'V' | 'W' | 'J' | '~';
export const ZONE_NAMES: Record<Zone, string> = {
  D: 'Downtown', C: 'Market District', R: 'Northgate Rowhouses', A: 'Mill Hill', S: 'South Shore', I: 'Ironworks',
  Y: 'Calder Rail Yard', P: 'Foundry Park', K: 'Exchange Tower Site', G: 'Central Parking', M: 'Westfield Plaza', F: 'Gateway',
  X: 'The Hollows', L: 'Auto Row', V: 'City Hall', W: 'Pier District', J: 'Interchange', '~': 'Calder River',
};

const G = (dx: number, dz: number, s: number) => Math.exp(-(dx * dx + dz * dz) / (2 * s * s));
function nodeHeight(x: number, z: number) {
  let h = 26 * G(x + 560, z + 520, 185) + 11 * G(x - 440, z + 570, 170) + 6 * G(x + 640, z - 240, 130)
    + 9 * G(x + 330, z - 880, 150) + 12 * G(x - 430, z - 900, 150);
  h *= smoothstep(0, 170, Math.abs(z - 545) - 85);
  return h + 0.0;
}
export const NODE_H: number[][] = XS.map(x => ZS.map(z => nodeHeight(x, z)));

/** hEdge(i,j): road from node (i,j) to (i+1,j).  vEdge(i,j): road from (i,j) to (i,j+1). */
const cutH = new Set(['2,3', '3,3', '0,7', '1,7', '10,3', '11,3', '10,8', '11,8', '0,4']);
const cutV = new Set(['1,6', '1,7', '11,2', '11,3', '5,12', '11,11']);
/** Edges that exist as painted ground but are swallowed by a highway ramp. */
export const RAMP_H = new Set(['0,4']), RAMP_V = new Set(['11,11']);
export const hEdge = (i: number, j: number) => i >= 0 && i < NX - 1 && j >= 0 && j < NZ && !cutH.has(`${i},${j}`);
export const vEdge = (i: number, j: number) => i >= 0 && i < NX && j >= 0 && j < NZ - 1 && j !== RIVER_ROW && !cutV.has(`${i},${j}`);
/** Ground still paved as road (includes ramp footprints). */
const pavedH = (i: number, j: number) => hEdge(i, j) || RAMP_H.has(`${i},${j}`);
const pavedV = (i: number, j: number) => vEdge(i, j) || RAMP_V.has(`${i},${j}`);
export const BRIDGE_LINES = [2, 6, 8];
export const TUNNEL = { i: 3, x: XS[3], z0: -372, z1: -228, hill: 7.2, half: 9.5 };

export interface Block {
  id: number; c0: number; c1: number; r0: number; r1: number;
  x0: number; x1: number; z0: number; z1: number; zone: Zone; surf: Surf; layer: string;
}
export const enum Surf { Asphalt, Concrete, Grass, Dirt, Gravel, Metal, Cobble, Wood }
export const SURF_INFO: Record<Surf, { grip: number; wet: number; roll: number; rough: number; name: string }> = {
  [Surf.Asphalt]: { grip: 1.0, wet: 0.7, roll: 0.012, rough: 0.0035, name: 'asphalt' },
  [Surf.Concrete]: { grip: 0.96, wet: 0.7, roll: 0.012, rough: 0.003, name: 'concrete' },
  [Surf.Grass]: { grip: 0.52, wet: 0.36, roll: 0.055, rough: 0.022, name: 'grass' },
  [Surf.Dirt]: { grip: 0.62, wet: 0.42, roll: 0.045, rough: 0.026, name: 'dirt' },
  [Surf.Gravel]: { grip: 0.6, wet: 0.52, roll: 0.05, rough: 0.02, name: 'gravel' },
  [Surf.Metal]: { grip: 0.75, wet: 0.42, roll: 0.012, rough: 0.003, name: 'metal' },
  [Surf.Cobble]: { grip: 0.86, wet: 0.55, roll: 0.018, rough: 0.011, name: 'cobble' },
  [Surf.Wood]: { grip: 0.75, wet: 0.45, roll: 0.016, rough: 0.006, name: 'wood' },
};

export type BuildingKind = 'tower' | 'mid' | 'row' | 'house' | 'warehouse' | 'strip' | 'shop' | 'canopy' | 'boxcar' | 'container'
  | 'abandoned' | 'hall' | 'shed' | 'frame' | 'crane' | 'monument';
export interface Building {
  x: number; z: number; w: number; d: number; y: number; h: number;
  kind: BuildingKind; style: number; seed: number; tint: number;
  /** Bitmask of street faces: 1=N(-z) 2=E(+x) 4=S(+z) 8=W(-x). */
  front: number; store: boolean; block: number;
}
export interface PropRec { type: string; x: number; z: number; yaw: number; /** height above ground */ y?: number; v?: number; /** absolute base height, overrides ground */ abs?: number }
export interface LotPatch { x0: number; x1: number; z0: number; z1: number; surf: Surf; layer: string; stripes?: number; y?: number }
export interface ParkedCar { x: number; z: number; yaw: number; type: number; seed: number }
export interface Ribbon {
  id: string; kind: 'highway' | 'bridge' | 'ramp' | 'garage' | 'cap' | 'plank';
  pts: [number, number, number][]; hw: number; median?: boolean; lift?: number;
  /** Arc-length ranges with NO edge barrier, per side (left = +lateral). */
  gapL?: [number, number][]; gapR?: [number, number][]; rail?: 'jersey' | 'steel' | 'none' | 'wall';
  surf: Surf;
}
export interface Pothole { x: number; z: number; r: number; d: number }
export interface NavNode { id: number; x: number; y: number; z: number; edges: number[]; signal: boolean; stop: boolean; i: number; j: number }
export interface NavEdge {
  id: number; a: number; b: number; pts: [number, number, number][]; len: number; lanes: number;
  laneOff: number[]; oneWay: boolean; speed: number; hw: number; kind: 'street' | 'avenue' | 'boulevard' | 'highway' | 'ramp' | 'bridge';
  /** Distance from node centre to the stop line at each end. */
  setA: number; setB: number;
}
export interface GarageSpot { x: number; z: number; yaw: number }

/** Facade style ids understood by the facade shader (see render/facade.ts). */
export const STYLE = {
  brickOld: 0, brickApt: 1, brickTan: 2, brownstone: 3, paintedBrick: 4, stucco: 5, glassTower: 6, glassDark: 7,
  concreteGrid: 8, limestone: 9, ribbon: 10, warehouse: 11, metalShed: 12, siding: 13, abandoned: 14, blank: 15,
} as const;

/** Signal cycle, shared by the lens shader, traffic and police. */
export const SIGNAL_CYCLE = 26;
export const signalOffset = (i: number, j: number) => ((i * 7 + j * 11) % 13) * 0.9;
/** 0 green, 1 amber, 2 red for traffic on an axis (0 = north/south, 1 = east/west). */
export function signalState(time: number, i: number, j: number, axis: 0 | 1) { const t = (time + signalOffset(i, j) + (axis ? 13 : 0)) % SIGNAL_CYCLE; return t < 10 ? 0 : t < 12.6 ? 1 : 2; }

export class CityPlan {
  blocks: Block[] = [];
  /** cell -> block index */
  cellBlock: Int16Array = new Int16Array((NX - 1) * (NZ - 1)).fill(-1);
  buildings: Building[] = [];
  props: PropRec[] = [];
  lots: LotPatch[] = [];
  parked: ParkedCar[] = [];
  ribbons: Ribbon[] = [];
  potholes: Pothole[] = [];
  nodes: NavNode[] = [];
  edges: NavEdge[] = [];
  repair: GarageSpot[] = [];
  spawns: { name: string; x: number; z: number; yaw: number }[] = [];
  private ix = new Int8Array(0); private iz = new Int8Array(0);
  private rng = new RNG(90210);
  private potCells = new Map<number, Pothole[]>();
  private occupied: { x0: number; x1: number; z0: number; z1: number }[] = [];

  constructor() {
    this.buildLUT();
    this.buildBlocks();
    this.buildRibbons();
    this.buildNav();
    for (const b of this.blocks) this.fillBlock(b);
    this.glaze();
    this.streetFurniture();
    this.buildPotholes();
    this.spawns = [
      { name: 'Downtown', x: XS[5] + 5.2, z: 60, yaw: 0 },
      { name: 'Northgate Hill', x: XS[1] + 2, z: -440, yaw: 0 },
      { name: 'Expressway', x: -60, z: ZS[4] + 5, yaw: Math.PI / 2 },
      { name: 'Pier District', x: XS[10] - 5.2, z: 300, yaw: Math.PI },
      { name: 'South Shore', x: 60, z: ZS[12] + 5, yaw: Math.PI / 2 },
    ];
  }

  // ---------------------------------------------------------------- terrain
  private buildLUT() {
    const mk = (a: number[]) => {
      const o = a[0], n = Math.ceil(a[a.length - 1] - o) + 1, t = new Int8Array(n);
      for (let k = 0, c = 0; k < n; k++) { while (c < a.length - 2 && o + k >= a[c + 1]) c++; t[k] = c; }
      return t;
    };
    this.ix = mk(XS); this.iz = mk(ZS);
  }
  cellX(x: number) { const k = Math.floor(x - XS[0]); return this.ix[k < 0 ? 0 : k >= this.ix.length ? this.ix.length - 1 : k]; }
  cellZ(z: number) { const k = Math.floor(z - ZS[0]); return this.iz[k < 0 ? 0 : k >= this.iz.length ? this.iz.length - 1 : k]; }

  /** Smooth terrain without curbs. Roads are level across their width and intersections are flat, so crests launch cars. */
  baseHeight(x: number, z: number) {
    const c = this.cellX(x), r = this.cellZ(z), P = 5;
    const xa = XS[c] + HWX[c] + P, xb = XS[c + 1] - HWX[c + 1] - P, za = ZS[r] + HWZ[r] + P, zb = ZS[r + 1] - HWZ[r + 1] - P;
    let u = clamp((x - xa) / (xb - xa), 0, 1), v = clamp((z - za) / (zb - za), 0, 1);
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = NODE_H[c], b = NODE_H[c + 1];
    let h = lerp(lerp(a[r], b[r], u), lerp(a[r + 1], b[r + 1], u), v);
    if (r === RIVER_ROW) {
      const q = Math.min(z - RIV0, RIV1 - z);
      if (q > 0) h = lerp(h, BED_Y, clamp(q / 0.6, 0, 1));
    } else if (r >= 2 && r <= 3 && c >= 2 && c <= 3) h += this.parkHill(x, z);
    else {
      for (const m of this.mounds) {
        const dx = x - m.x, dz = z - m.z, q = (dx * dx) / (m.rx * m.rx) + (dz * dz) / (m.rz * m.rz);
        if (q < 1) { const k = 1 - q; h += m.h * k * k * (3 - 2 * k); }
      }
    }
    return h;
  }
  private mounds: { x: number; z: number; rx: number; rz: number; h: number }[] = [];
  parkHill(x: number, z: number) {
    const dx = Math.abs(x - TUNNEL.x), T = TUNNEL;
    if (dx < T.half || z < T.z0 || z > T.z1) return 0;
    return T.hill * (1 - smoothstep(T.half + 8, T.half + 52, dx)) * smoothstep(0, 1.2, Math.min(z - T.z0, T.z1 - z) / 1);
  }

  /** Signed distance to a block's rounded curb line (<0 inside the block). */
  static curbSdf(b: Block, x: number, z: number) {
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    const qx = Math.abs(x - cx) - (b.x1 - b.x0) / 2 + CORNER_R, qz = Math.abs(z - cz) - (b.z1 - b.z0) / 2 + CORNER_R;
    return Math.min(Math.max(qx, qz), 0) + Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - CORNER_R;
  }
  blockAt(x: number, z: number): Block | null {
    const k = this.cellBlock[this.cellZ(z) * (NX - 1) + this.cellX(x)];
    return k < 0 ? null : this.blocks[k];
  }
  zoneAt(x: number, z: number): Zone { return this.blockAt(x, z)?.zone ?? 'D'; }
  potholeAt(x: number, z: number) {
    const l = this.potCells.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16));
    let d = 0;
    if (l) for (const p of l) { const q = Math.hypot(x - p.x, z - p.z) / p.r; if (q < 1) d = Math.max(d, p.d * Math.min(1, (1 - q) * 3)); }
    return d;
  }

  // ---------------------------------------------------------------- blocks
  private buildBlocks() {
    const cols = NX - 1, rows = NZ - 1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (this.cellBlock[r * cols + c] >= 0) continue;
      let c1 = c, r1 = r;
      while (c1 + 1 < cols && !pavedV(c1 + 1, r)) c1++;
      while (r1 + 1 < rows && !pavedH(c, r1 + 1)) r1++;
      const id = this.blocks.length;
      for (let rr = r; rr <= r1; rr++) for (let cc = c; cc <= c1; cc++) this.cellBlock[rr * cols + cc] = id;
      const zone = ZONES[r][c] as Zone;
      const S: Partial<Record<Zone, [Surf, string]>> = {
        R: [Surf.Grass, 'dryGrass'], S: [Surf.Grass, 'grass'], P: [Surf.Grass, 'grass'], J: [Surf.Grass, 'dryGrass'], X: [Surf.Dirt, 'gravel'],
        I: [Surf.Concrete, 'concreteFloor'], Y: [Surf.Gravel, 'gravel'], K: [Surf.Dirt, 'dryGrass'], V: [Surf.Cobble, 'cobble'],
        W: [Surf.Concrete, 'concreteFloor'], D: [Surf.Concrete, 'concreteFloor'],
      };
      const [surf, layer] = S[zone] ?? [Surf.Asphalt, 'asphaltCrack'];
      this.blocks.push({
        id, c0: c, c1, r0: r, r1, zone, surf, layer,
        x0: XS[c] + HWX[c], x1: XS[c1 + 1] - HWX[c1 + 1], z0: ZS[r] + HWZ[r], z1: ZS[r1 + 1] - HWZ[r1 + 1],
      });
    }
  }

  // ---------------------------------------------------------------- elevated roads
  private hwY(x: number, z: number) {
    let s = 0, n = 0;
    for (let k = -4; k <= 4; k++) { s += this.baseHeight(clamp(x + k * 30, XS[0], XS[NX - 1]), z); n++; }
    return s / n + 8.0;
  }
  private buildRibbons() {
    const zH = ZS[4], xV = XS[11], R = 85;
    // main expressway: west ramp, straight, sweeping right-hander, river crossing, south ramp
    const p: [number, number, number][] = [];
    const push = (x: number, z: number, y: number) => p.push([x, y, z]);
    const west0 = XS[0] + 10;
    for (let x = west0; x < xV - R; x += 6) {
      const top = this.hwY(x, zH), t = smoothstep(0, 1, clamp((x - west0) / 128, 0, 1));
      push(x, zH, lerp(this.baseHeight(x, zH) + 0.02, top, t));
    }
    const yc = this.hwY(xV - R, zH);
    for (let a = 0; a <= 16; a++) {
      const th = (a / 16) * Math.PI / 2;
      push(xV - R + Math.sin(th) * R, zH + R - Math.cos(th) * R, lerp(yc, 8, a / 16));
    }
    const zEnd = ZS[12] - 9;
    for (let z = zH + R + 6; z < zEnd; z += 6) push(xV, z, z < 640 ? 8 : lerp(8, this.baseHeight(xV, z) + 0.02, smoothstep(0, 1, clamp((z - 640) / (zEnd - 646), 0, 1))));
    push(xV, zEnd, this.baseHeight(xV, zEnd) + 0.02);
    const hwYAt = (x: number) => { for (let i = 1; i < p.length; i++) if (p[i][0] >= x) { const q = (x - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return lerp(p[i - 1][1], p[i][1], q); } return 8; };
    const s0 = (x: number) => x - west0;
    this.ribbons.push({ id: 'expressway', kind: 'highway', pts: p, hw: 10.4, median: true, rail: 'jersey', surf: Surf.Concrete, gapR: [[s0(118), s0(168)], [s0(330), s0(384)]] });

    const curve = (c: [number, number][], y: (t: number, x: number, z: number) => number) => {
      const out: [number, number, number][] = [], N = 34;
      for (let k = 0; k <= N; k++) {
        const t = (k / N) * (c.length - 1), i = Math.min(Math.floor(t), c.length - 2), f = t - i;
        const g = (j: number) => c[clamp(j, 0, c.length - 1)];
        const cr = (a: number, b: number, cc: number, d: number) => 0.5 * (2 * b + (cc - a) * f + (2 * a - 5 * b + 4 * cc - d) * f * f + (3 * b - a - 3 * cc + d) * f * f * f);
        const x = cr(g(i - 1)[0], g(i)[0], g(i + 1)[0], g(i + 2)[0]), z = cr(g(i - 1)[1], g(i)[1], g(i + 1)[1], g(i + 2)[1]);
        out.push([x, y(k / N, x, z), z]);
      }
      return out;
    };
    const zS = ZS[5] - HWZ[5];
    this.ribbons.push({
      id: 'offramp', kind: 'ramp', hw: 4, rail: 'jersey', surf: Surf.Concrete, gapL: [[0, 52]], gapR: [[0, 8]],
      pts: curve([[108, zH + 6.5], [140, zH + 7.6], [172, zH + 17], [191, zH + 40], [195, zH + 65], [195, zS]],
        (t, x, z) => { const top = hwYAt(Math.min(x, 200)); return lerp(top, this.baseHeight(195, zS) + 0.02, smoothstep(0.24, 1.0, t)); }),
    });
    this.ribbons.push({
      id: 'onramp', kind: 'ramp', hw: 4, rail: 'jersey', surf: Surf.Concrete, gapR: [[0, 1]], gapL: [[96, 200]],
      pts: curve([[305, zS], [305, zH + 65], [309, zH + 40], [328, zH + 17], [360, zH + 7.6], [392, zH + 6.5]],
        (t, x) => lerp(this.baseHeight(305, zS) + 0.02, hwYAt(Math.max(x, 300)), smoothstep(0.0, 0.76, t))),
    });
    for (const i of BRIDGE_LINES) {
      const b: [number, number, number][] = [], za = ZS[10] + HWZ[10] - 1, zb = ZS[11] - HWZ[11] + 1;
      for (let k = 0; k <= 26; k++) {
        const t = k / 26, z = lerp(za, zb, t);
        b.push([XS[i], lerp(this.baseHeight(XS[i], za), this.baseHeight(XS[i], zb), t) + 0.02 + 3.6 * Math.sin(Math.PI * t) ** 1.5, z]);
      }
      this.ribbons.push({ id: `bridge${i}`, kind: 'bridge', pts: b, hw: 9.6, rail: i === 2 ? 'steel' : 'wall', surf: i === 2 ? Surf.Metal : Surf.Asphalt });
    }
    const T = TUNNEL, hy = this.baseHeight(T.x, (T.z0 + T.z1) / 2);
    this.ribbons.push({
      id: 'parkcap', kind: 'cap', hw: (T.z1 - T.z0) / 2, rail: 'none', surf: Surf.Grass,
      pts: [-1, -0.5, 0, 0.5, 1].map(k => [T.x + k * (T.half + 0.4), hy + T.hill, (T.z0 + T.z1) / 2] as [number, number, number]),
    });
  }

  // ---------------------------------------------------------------- nav graph
  nodeId(i: number, j: number) { return i * NZ + j; }
  private buildNav() {
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++)
      this.nodes.push({ id: this.nodeId(i, j), x: XS[i], z: ZS[j], y: NODE_H[i][j], edges: [], signal: false, stop: false, i, j });
    const extra = (x: number, z: number, y: number) => { const n = { id: this.nodes.length, x, z, y, edges: [], signal: false, stop: false, i: -1, j: -1 }; this.nodes.push(n); return n.id; };
    const add = (a: number, b: number, pts: [number, number, number][], kind: NavEdge['kind'], hw: number, oneWay = false, setA = 0, setB = 0) => {
      let len = 0; for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][2] - pts[k - 1][2]);
      const laneOff = kind === 'highway' ? [3.0, 6.6] : kind === 'ramp' ? [0] : kind === 'boulevard' ? [5.0, 8.7] : (kind === 'avenue' || kind === 'bridge') ? [2.0, 5.5] : [1.9];
      const speed = { highway: 25, ramp: 13, boulevard: 16, avenue: 15, bridge: 15, street: 11.5 }[kind];
      const e: NavEdge = { id: this.edges.length, a, b, pts, len, lanes: laneOff.length, laneOff, oneWay, speed, hw, kind, setA, setB };
      this.edges.push(e); this.nodes[a].edges.push(e.id); this.nodes[b].edges.push(e.id);
    };
    const kindOf = (hw: number) => (hw === AVE ? 'avenue' : hw === BLVD ? 'boulevard' : 'street') as NavEdge['kind'];
    const line = (x0: number, z0: number, x1: number, z1: number) => {
      const out: [number, number, number][] = [], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 8));
      for (let k = 0; k <= n; k++) { const x = lerp(x0, x1, k / n), z = lerp(z0, z1, k / n); out.push([x, this.baseHeight(x, z), z]); }
      return out;
    };
    const RA = extra(195, ZS[5], this.baseHeight(195, ZS[5])), RB = extra(305, ZS[5], this.baseHeight(305, ZS[5]));
    const pad = STOP_SET;
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      const n = this.nodeId(i, j);
      if (hEdge(i, j)) {
        const m = this.nodeId(i + 1, j), sa = HWX[i] + pad, sb = HWX[i + 1] + pad, mid = j === 5 && i === 7 ? RA : j === 5 && i === 8 ? RB : -1;
        if (mid >= 0) {
          const mx = this.nodes[mid].x;
          add(n, mid, line(XS[i], ZS[j], mx, ZS[j]), kindOf(HWZ[j]), HWZ[j], false, sa, 6);
          add(mid, m, line(mx, ZS[j], XS[i + 1], ZS[j]), kindOf(HWZ[j]), HWZ[j], false, 6, sb);
        } else add(n, m, line(XS[i], ZS[j], XS[i + 1], ZS[j]), kindOf(HWZ[j]), HWZ[j], false, sa, sb);
      }
      if (vEdge(i, j)) add(n, this.nodeId(i, j + 1), line(XS[i], ZS[j], XS[i], ZS[j + 1]), kindOf(HWX[i]), HWX[i], false, HWZ[j] + pad, HWZ[j + 1] + pad);
    }
    for (const i of BRIDGE_LINES) {
      const r = this.ribbons.find(q => q.id === `bridge${i}`)!;
      add(this.nodeId(i, 10), this.nodeId(i, 11), [[XS[i], NODE_H[i][10], ZS[10]], ...r.pts, [XS[i], NODE_H[i][11], ZS[11]]], 'bridge', AVE, false, HWZ[10] + pad, HWZ[11] + pad);
    }
    const hw = this.ribbons[0].pts, near = (x: number) => hw.findIndex(q => q[0] >= x);
    const ia = near(110), ib = near(390);
    const HA = extra(hw[ia][0], hw[ia][2], hw[ia][1]), HB = extra(hw[ib][0], hw[ib][2], hw[ib][1]);
    const n04 = this.nodeId(0, 4), n1112 = this.nodeId(11, 12);
    add(n04, HA, [[XS[0], NODE_H[0][4], ZS[4]], ...hw.slice(0, ia + 1)], 'highway', 10.4, false, 14, 0);
    add(HA, HB, hw.slice(ia, ib + 1), 'highway', 10.4);
    add(HB, n1112, [...hw.slice(ib), [XS[11], NODE_H[11][12], ZS[12]]], 'highway', 10.4, false, 0, 14);
    const off = this.ribbons[1].pts, on = this.ribbons[2].pts;
    add(HA, RA, [...off, [195, NODE_H[7][5], ZS[5]]], 'ramp', 4, true, 0, 7);
    add(RB, HB, [[305, NODE_H[8][5], ZS[5]], ...on], 'ramp', 4, true, 7, 0);
    for (const n of this.nodes) {
      if (n.edges.length < 3) continue;
      const big = n.edges.some(e => this.edges[e].kind !== 'street' && this.edges[e].kind !== 'ramp');
      const z = n.j >= 0 ? n.j : 5;
      if (n.i >= 0 && (big || (z >= 4 && z <= 9 && n.i >= 3 && n.i <= 9))) n.signal = true; else if (n.i >= 0) n.stop = true;
    }
  }

  // ---------------------------------------------------------------- block contents
  private prop(type: string, x: number, z: number, yaw = 0, v = 0, y?: number) { this.props.push({ type, x, z, yaw, v, y }); }
  private bld(b: Block, kind: BuildingKind, x0: number, x1: number, z0: number, z1: number, h: number, style: number, front: number, store = false, tint?: number) {
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, seed = this.rng.next();
    let y = 1e9;
    for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [x, z]]) y = Math.min(y, this.baseHeight(px, pz));
    let yf = -1e9; for (const [px, pz] of [[x, z0], [x, z1], [x0, z], [x1, z]]) yf = Math.max(yf, this.baseHeight(px, pz));
    // Sit at the mean so storefront sills stay near the pavement on hills.
    y = lerp(y, yf, 0.6) + CURB;
    this.buildings.push({ x, z, w: x1 - x0, d: z1 - z0, y, h, kind, style, seed, tint: tint ?? this.rng.next(), front, store, block: b.id });
    return this.buildings[this.buildings.length - 1];
  }
  /** Glazing for set-back shopfronts: every pane is an individual breakable. */
  private glaze() {
    for (const b of this.buildings) {
      if (!b.store || b.kind === 'tower') continue;
      const { x, z, w, d } = b;
      const run = (len: number, f: (s: number) => [number, number], yaw: number) => { const n = Math.max(1, Math.round((len - 0.9) / 2.3)), st = (len - 0.9) / n; for (let k = 0; k < n; k++) { const [px, pz] = f(-len / 2 + 0.45 + st * (k + 0.5)); this.props.push({ type: 'storeGlass', x: px, z: pz, yaw, v: st / 2.2, abs: b.y + 0.42 }); } };
      if (b.front & 1) run(w, s => [x + s, z - d / 2 + 0.12], Math.PI); if (b.front & 4) run(w, s => [x + s, z + d / 2 - 0.12], 0);
      if (b.front & 2) run(d, s => [x + w / 2 - 0.12, z + s], Math.PI / 2); if (b.front & 8) run(d, s => [x - w / 2 + 0.12, z + s], -Math.PI / 2);
    }
    // loading doors
    for (const b of this.buildings) if (b.kind === 'warehouse' && b.block >= 0 && this.blocks[b.block].zone !== 'Y') for (let q = b.x - b.w / 2 + 5; q < b.x + b.w / 2 - 4; q += 7) this.props.push({ type: 'rollDoor', x: q, z: b.z + b.d / 2 + 0.06, yaw: 0, v: hash2(q, b.z), abs: b.y - 0.1 });
  }
  private lot(x0: number, x1: number, z0: number, z1: number, surf: Surf, layer: string, stripes = 0) { this.lots.push({ x0, x1, z0, z1, surf, layer, stripes }); }
  private park(x: number, z: number, yaw: number, p = 0.7) {
    if (this.rng.chance(p)) this.parked.push({ x: x + this.rng.range(-0.15, 0.15), z: z + this.rng.range(-0.15, 0.15), yaw: yaw + this.rng.range(-0.03, 0.03), type: this.rng.next(), seed: Math.floor(this.rng.next() * 1e6) });
  }

  /** Rows of buildings around the block edge with a through-alley in the middle. */
  private perimeter(b: Block, o: { depth: number; w: [number, number]; sw: number; alley: number; sides: boolean },
    make: (x0: number, x1: number, z0: number, z1: number, front: number) => void) {
    const R = this.rng, zx = (a: number, c: number, f: (p: number, q: number) => void) => {
      let p = a; while (p < c - 0.1) { let w = R.range(o.w[0], o.w[1]); if (c - p - w < o.w[0] * 0.8) w = c - p; w = Math.min(w, c - p); f(p, p + w); p += w; }
    };
    const X0 = b.x0 + o.sw, X1 = b.x1 - o.sw, Z0 = b.z0 + o.sw, Z1 = b.z1 - o.sw, zm = (Z0 + Z1) / 2;
    const corner = (p: number, q: number, f: number) => f | (p <= X0 + 0.01 ? 8 : 0) | (q >= X1 - 0.01 ? 2 : 0);
    zx(X0, X1, (p, q) => make(p, q, Z0, Z0 + o.depth, corner(p, q, 1)));
    zx(X0, X1, (p, q) => make(p, q, Z1 - o.depth, Z1, corner(p, q, 4)));
    if (o.sides) {
      const za = Z0 + o.depth, zb = Z1 - o.depth;
      for (const [a, c] of [[za, zm - o.alley / 2], [zm + o.alley / 2, zb]]) {
        if (c - a < 7) continue;
        zx(a, c, (p, q) => { make(X0, X0 + o.depth * 0.9, p, q, 8); make(X1 - o.depth * 0.9, X1, p, q, 2); });
      }
    }
    this.lot(X0, X1, zm - o.alley / 2, zm + o.alley / 2, Surf.Asphalt, 'asphaltCrack');
    return { X0, X1, Z0, Z1, zm };
  }
  private alleyClutter(x0: number, x1: number, zm: number, a: number, density = 1) {
    const R = this.rng;
    for (let x = x0 + 6; x < x1 - 6; x += R.range(5, 11) / density) {
      const s = R.chance(0.5) ? 1 : -1, z = zm + s * (a / 2 - 0.65), t = R.next();
      if (t < 0.24) this.prop('dumpster', x, z, s > 0 ? Math.PI : 0, R.next());
      else if (t < 0.55) { this.prop('trashcan', x, z, R.range(0, 6)); if (R.chance(0.6)) this.prop('trashcan', x + 0.8, z, R.range(0, 6)); }
      else if (t < 0.8) { for (let k = 0; k < R.int(2, 5); k++) this.prop('cardbox', x + R.range(-1, 1), z + R.range(-0.3, 0.3) * s, R.range(0, 6), R.next(), k > 2 ? 0.55 : 0); }
      else if (t < 0.88) this.prop('pallet', x, z, R.range(0, 6));
      else if (t < 0.94) this.prop('cart', x, z, R.range(0, 6));
    }
  }

  private fillBlock(b: Block) {
    const R = this.rng, w = b.x1 - b.x0, d = b.z1 - b.z0, sw = SIDEWALK;
    const X0 = b.x0 + sw, X1 = b.x1 - sw, Z0 = b.z0 + sw, Z1 = b.z1 - sw, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    const S = STYLE;
    switch (b.zone) {
      case 'D': {
        const nx = w > 95 ? R.int(2, 3) : 2, al = 6.5, lw = (X1 - X0 - al * (nx - 1)) / nx;
        const core = 1 - Math.min(1, Math.hypot(cx + 65, cz - 60) / 380);
        for (let i = 0; i < nx; i++) {
          const x0 = X0 + i * (lw + al), x1 = x0 + lw, one = R.chance(0.3), zs = one ? [[Z0, Z1]] : [[Z0, cz - al / 2], [cz + al / 2, Z1]];
          zs.forEach(([z0, z1], k) => {
            const h = R.range(26, 60) + core * core * R.range(40, 190), st = R.pick([S.glassTower, S.glassTower, S.glassDark, S.concreteGrid, S.limestone, S.ribbon, S.ribbon]);
            const front = (one ? 5 : k ? 4 : 1) | (i === 0 ? 8 : 0) | (i === nx - 1 ? 2 : 0);
            this.bld(b, 'tower', x0, x1, z0, z1, h, st, front, R.chance(0.75));
          });
        }
        this.lot(X0, X1, cz - al / 2, cz + al / 2, Surf.Asphalt, 'asphaltCrack');
        this.alleyClutter(X0, X1, cz, al, 0.8);
        break;
      }
      case 'C': case 'A': case 'R': case 'X': {
        const row = b.zone === 'R', ab = b.zone === 'X', apt = b.zone === 'A';
        const p = this.perimeter(b, { depth: row ? 12 : ab ? 15 : R.range(16, 21), w: row ? [5.4, 6.8] : apt ? [16, 26] : [11, 22], sw: row ? sw + 1.6 : sw, alley: 6.2, sides: true },
          (x0, x1, z0, z1, f) => {
            if (R.chance(ab ? 0.32 : row ? 0.03 : 0.07) && !(f & (f - 1))) { // vacant lot
              this.lot(x0, x1, z0, z1, Surf.Gravel, 'gravel');
              if (R.chance(0.7)) for (let q = x0 + 1.5; q < x1 - 1; q += 2.4) this.prop('fenceWood', q, f & 1 ? z0 + 0.4 : f & 4 ? z1 - 0.4 : (z0 + z1) / 2, 0);
              return;
            }
            if (row) this.bld(b, 'row', x0, x1, z0, z1, R.int(2, 3) * 3.1 + 1.1, R.pick([S.brickOld, S.brickOld, S.brownstone, S.paintedBrick, S.brickTan]), f);
            else if (ab) this.bld(b, 'abandoned', x0, x1, z0, z1, R.int(2, 4) * 3.4 + 1, S.abandoned, f);
            else if (apt) this.bld(b, 'mid', x0, x1, z0, z1, R.int(4, 7) * 3.2 + 1.5, R.pick([S.brickApt, S.brickApt, S.brickTan, S.brownstone]), f, R.chance(0.2));
            else this.bld(b, 'mid', x0, x1, z0, z1, R.int(2, 7) * 3.5 + 2, R.pick([S.brickOld, S.brickApt, S.limestone, S.brickTan, S.stucco, S.paintedBrick, S.ribbon]), f, R.chance(0.85));
          });
        this.alleyClutter(p.X0, p.X1, p.zm, 6.2);
        if (row) for (const s of [-1, 1]) for (let x = p.X0 + 13; x < p.X1 - 12; x += 2.4) if (R.chance(0.86)) this.prop('fenceWood', x, p.zm + s * 4.4, 0);
        if (row) for (let x = p.X0 + 20; x < p.X1 - 14; x += R.range(14, 24)) this.prop('tree', x, p.zm + R.pick([-9, 9]), 0, R.next());
        if (ab) for (let k = 0; k < 14; k++) this.prop(R.pick(['cardbox', 'tireStack', 'pallet', 'barrel', 'trashcan', 'chair']), R.range(X0 + 18, X1 - 18), R.range(Z0 + 18, Z1 - 18), R.range(0, 6), R.next());
        break;
      }
      case 'S': {
        for (const side of [0, 1]) {
          const zc = side ? b.z1 : b.z0, s = side ? -1 : 1;
          for (let x = X0 + 1; x + 19 < X1 + 2;) {
            const lw = R.range(19, 24), xm = x + lw / 2, hw = R.range(10, 13), hd = R.range(9, 11.5), z0 = zc + s * (sw + R.range(6, 8.5));
            if (x + lw > X1 + 1) break;
            const gx = R.chance(0.5) ? 1 : -1, hx = xm - gx * 2.4;
            const za = Math.min(z0, z0 + s * hd), zb = Math.max(z0, z0 + s * hd);
            this.bld(b, 'house', hx - hw / 2, hx + hw / 2, za, zb, R.pick([3.2, 5.9, 5.9]), R.pick([S.siding, S.siding, S.brickTan, S.stucco]), side ? 4 : 1);
            const dx = xm + gx * (lw / 2 - 2.6);
            this.lot(dx - 1.6, dx + 1.6, Math.min(zc, z0 + s * hd * 0.7), Math.max(zc, z0 + s * hd * 0.7), Surf.Concrete, 'concreteFloor');
            this.park(dx, z0 + s * 1.5, side ? 0 : Math.PI, 0.6);
            this.prop('mailbox', dx - 2.4, zc + s * 0.7, side ? 0 : Math.PI);
            if (R.chance(0.7)) this.prop('tree', hx + R.range(-4, 4), zc + s * (sw + 2.4), 0, R.next());
            if (R.chance(0.5)) this.prop('trashcan', dx + 2.1, zc + s * 1.0, 0);
            if (R.chance(0.35)) for (let q = 0; q < 3; q++) this.prop('chair', hx + q * 0.9 - 1, zc + s * (sw + 4.6), R.range(0, 6));
            for (let q = x + 1.2; q < x + lw; q += 2.4) this.prop('fenceWood', q, zc + s * Math.min(d / 2 - 0.6, 27), 0);
            x += lw;
          }
        }
        break;
      }
      case 'I': {
        const nx = w > 90 ? 2 : 1, lw = (X1 - X0 - 14) / nx;
        for (let i = 0; i < nx; i++) {
          const x0 = X0 + 3 + i * (lw + 8), x1 = x0 + lw - 4, z0 = Z0 + R.range(4, 8), z1 = z0 + R.range(30, Math.min(46, d - 30)), h = R.range(7.5, 12);
          this.bld(b, 'warehouse', x0, x1, z0, z1, h, R.pick([S.warehouse, S.metalShed, S.warehouse]), 5);
          for (let x = x0 + 5; x < x1 - 5; x += 7) if (R.chance(0.4)) this.prop('trailer', x, z1 + 8.4, 0, R.next());
          for (let k = 0; k < 7; k++) this.prop(R.pick(['pallet', 'barrel', 'barrel', 'crate', 'cardbox', 'tireStack']), R.range(x0, x1), z1 + R.range(16, 22), R.range(0, 6), R.next());
        }
        this.lot(X0 + 1, X1 - 1, Z0 + 1, Z1 - 1, Surf.Asphalt, 'asphaltCrack');
        const gx = R.range(X0 + 18, X1 - 18);
        for (let x = X0 + 1.5; x < X1 - 1; x += 3) if (Math.abs(x - gx) > 5.5) this.prop('fenceChain', x, Z1 - 0.3, 0); else if (Math.abs(x - gx) < 1.6) this.prop('gateMetal', x, Z1 - 0.3, 0);
        if (R.chance(0.5)) for (let k = 0; k < 3; k++) this.bld(b, 'container', X1 - 16, X1 - 4, Z1 - 9 - k * 3, Z1 - 6.5 - k * 3, R.pick([2.6, 5.2]), S.blank, 0);
        break;
      }
      case 'Y': {
        const n = 6;
        for (let t = 0; t < n; t++) {
          const z = lerp(Z0 + 22, Z1 - 14, t / (n - 1));
          let x = X0 + R.range(8, 60);
          while (x < X1 - 20) { if (R.chance(0.62)) this.bld(b, 'boxcar', x, x + 15.5, z - 1.5, z + 1.5, 4.3, S.blank, 0); x += 17; if (R.chance(0.15)) x += R.range(20, 50); }
        }
        this.bld(b, 'warehouse', X0 + 10, X0 + 70, Z0 + 1, Z0 + 13, 8, S.warehouse, 5);
        this.bld(b, 'shed', X1 - 30, X1 - 22, Z0 + 3, Z0 + 11, 9, S.brickOld, 5);
        for (let x = X0 + 1.5; x < X1; x += 3) if (R.chance(0.93)) this.prop('fenceChain', x, Z1 - 0.2, 0);
        for (let k = 0; k < 26; k++) this.prop(R.pick(['barrel', 'crate', 'pallet', 'tireStack']), R.range(X0 + 5, X1 - 5), Z0 + R.range(14.5, 18), R.range(0, 6), R.next());
        break;
      }
      case 'P': {
        const tun = b.r0 === 2;
        this.lot(cx - 2, cx + 2, Z0, Z1, Surf.Concrete, 'sidewalk');
        this.lot(X0, X1, cz - 2, cz + 2, Surf.Concrete, 'sidewalk');
        this.occupied.push({ x0: cx - 3, x1: cx + 3, z0: Z0, z1: Z1 }, { x0: X0, x1: X1, z0: cz - 3, z1: cz + 3 });
        const n = Math.floor((w * d) / 260);
        for (let k = 0; k < n; k++) {
          const x = R.range(X0 + 2, X1 - 2), z = R.range(Z0 + 2, Z1 - 2);
          if (Math.abs(x - cx) < 5 || Math.abs(z - cz) < 5 || (tun && Math.abs(x - TUNNEL.x) < 15)) continue;
          this.prop('tree', x, z, 0, R.next());
        }
        for (let z = Z0 + 8; z < Z1 - 8; z += 14) { this.prop('bench', cx + 2.7, z, -Math.PI / 2); if (R.chance(0.5)) this.prop('trashcan', cx - 2.8, z + 2, 0); this.prop('parkLamp', cx - 2.8, z, 0); }
        break;
      }
      case 'K': {
        this.bld(b, 'frame', cx - 22, cx + 14, cz - 20, cz + 12, 26, S.blank, 0);
        this.bld(b, 'crane', cx + 26, cx + 30, cz - 6, cz - 2, 58, S.blank, 0);
        this.bld(b, 'container', X0 + 3, X0 + 15, Z1 - 7, Z1 - 4.4, 2.6, S.blank, 0);
        for (let x = X0 + 1.5; x < X1 - 1; x += 3) if (Math.abs(x - cx) > 7) { this.prop('fenceChain', x, Z0 + 0.3, 0); this.prop('fenceChain', x, Z1 - 0.3, 0); }
        for (let z = cz - 19; z < cz + 12; z += 2.6) for (let q = 0; q < 3; q++) this.prop('scaffold', cx - 23.4, z, Math.PI / 2, 0, q * 2.0);
        for (let k = 0; k < 34; k++) this.prop(R.pick(['cone', 'cone', 'barrel', 'drum', 'drum', 'pallet', 'crate', 'barricade', 'pipe', 'cementbag']), R.range(X0 + 5, X1 - 5), R.pick([R.range(Z0 + 4, cz - 23), R.range(cz + 15, Z1 - 4)]), R.range(0, 6), R.next());
        this.mounds.push({ x: cx + 24, z: cz + 22, rx: 9, rz: 8, h: 2.6 }, { x: X0 + 14, z: Z0 + 12, rx: 8, rz: 7, h: 2.1 });
        // plank ramp over the site: the obligatory jump
        this.ribbons.push({ id: 'plank', kind: 'plank', hw: 2.4, rail: 'none', surf: Surf.Wood, pts: [0, 1, 2, 3, 4].map(k => [X0 + 24 + k * 3.4, this.baseHeight(X0 + 24, cz + 22) + 0.14 + 0.030 * (k * k) * 3.4, cz + 22] as [number, number, number]) });
        break;
      }
      case 'G': {
        const gw = Math.min(62, w - 24), gd = Math.min(46, d - 20), x0 = cx - gw / 2, z0 = cz - gd / 2, y = this.baseHeight(cx, cz) + CURB, H = 3.5;
        this.lot(X0, X1, Z0, Z1, Surf.Asphalt, 'asphalt');
        // Two decks joined by straight ramps along alternating sides. All drivable.
        for (let l = 1; l <= 2; l++) {
          this.ribbons.push({ id: `gar${b.id}_${l}`, kind: 'garage', hw: gd / 2 - (l === 1 ? 4.2 : 0) , rail: 'none', surf: Surf.Concrete, lift: l, pts: [0, 0.25, 0.5, 0.75, 1].map(t => [x0 + 14 + t * (gw - 14), y + H * l, cz + (l === 1 ? -4.2 : 0)] as [number, number, number]) });
        }
        const rampAt = (z: number, ya: number, yb: number, id: string) => this.ribbons.push({
          id, kind: 'garage', hw: 3.7, rail: 'none', surf: Surf.Concrete, lift: 0,
          pts: Array.from({ length: 15 }, (_, k) => { const t = k / 14; return [x0 + 14 - 13 + t * (gw - 20), lerp(ya, yb, smoothstep(0, 1, clamp(t * 1.25 - 0.1, 0, 1))), z] as [number, number, number]; }),
        });
        rampAt(z0 + gd - 4, y + 0.01, y + H, `gar${b.id}_r1`);
        this.garages.push({ x0, z0, w: gw, d: gd, y, H, block: b.id });
        for (let k = 0; k < 10; k++) for (const lev of [0]) { this.park(x0 + 18 + k * 2.9, z0 + 3.2, 0, 0.55); this.park(x0 + 18 + k * 2.9, z0 + 18, Math.PI, 0.45 + lev); }
        break;
      }
      case 'M': {
        const along = w > d, bd = 22;
        this.lot(X0, X1, Z0, Z1, Surf.Asphalt, 'asphalt');
        let n = 0;
        for (let x = X0 + 4; x < X1 - 14;) { const lw = Math.min(R.range(16, 32), X1 - 4 - x); this.bld(b, 'strip', x, x + lw, Z0 + 1, Z0 + 1 + bd, R.range(5.4, 8), R.pick([S.stucco, S.brickTan, S.blank]), 4, true); x += lw; n++; }
        for (let z = Z0 + bd + 16; z < Z1 - 10; z += 17.5) {
          this.lot(X0 + 8, X1 - 8, z - 5.4, z + 5.4, Surf.Asphalt, 'asphalt', 1);
          for (let x = X0 + 9.4; x < X1 - 9; x += 2.8) { this.park(x, z - 2.7, 0, 0.34); this.park(x, z + 2.7, Math.PI, 0.34); }
          for (let x = X0 + 20; x < X1 - 10; x += 34) this.prop('lotLamp', x, z, 0);
        }
        for (let k = 0; k < 16; k++) this.prop('cart', R.range(X0 + 8, X1 - 8), Z0 + bd + R.range(4, 26), R.range(0, 6));
        for (let x = X0 + 10; x < X1 - 6; x += 9) this.prop('planter', x, Z0 + bd + 4, 0);
        this.prop('pylonSign', along ? cx : X0 + 3, Z1 - 2.4, 0, R.next());
        break;
      }
      case 'F': {
        this.lot(X0 - 1.5, X1 + 1.5, Z0 - 1.5, Z1 + 1.5, Surf.Asphalt, 'asphalt');
        // gas station
        const gx = X0 + 24, gz = Z0 + 18;
        this.bld(b, 'canopy', gx - 13, gx + 13, gz - 6.5, gz + 6.5, 5.4, S.blank, 0);
        for (const dx of [-7, 7]) for (const dz of [-3, 3]) this.prop('gasPump', gx + dx, gz + dz, 0);
        this.bld(b, 'shop', gx - 12, gx + 12, gz + 17, gz + 28, 4.6, S.stucco, 1, true);
        this.prop('pylonSign', X0 + 1.6, Z0 + 1.6, 0, 0.1);
        // fast food
        const fx = X1 - 22;
        this.bld(b, 'shop', fx - 9, fx + 9, cz - 9, cz + 9, 5.2, R.pick([S.brickTan, S.stucco]), 15, true);
        for (let x = fx - 14; x < fx + 14; x += 2.9) this.park(x, cz + 17, 0, 0.35);
        this.lot(fx - 15.5, fx + 14, cz + 14, cz + 20, Surf.Asphalt, 'asphalt', 1);
        for (let k = 0; k < 8; k++) this.prop('chair', fx - 12 + R.range(-1.5, 1.5), cz + R.range(-7, 7), R.range(0, 6));
        this.prop('pylonSign', X1 - 1.6, Z0 + 1.6, 0, 0.9);
        this.bld(b, 'shop', X0 + 4, X0 + 40, Z1 - 15, Z1 - 1, 5.2, S.brickTan, 4, true);
        this.prop('dumpster', fx + 12, cz + 2, Math.PI / 2, 0.4);
        this.prop('billboard', cx + 6, Z1 - 5, R.pick([0, Math.PI / 2]), R.next());
        break;
      }
      case 'L': {
        this.lot(X0, X1, Z0, Z1, Surf.Asphalt, 'asphaltNew');
        this.bld(b, 'shop', cx - 20, cx + 20, cz - 4, cz + 16, 7, S.glassTower, 15, true);
        for (let z = Z0 + 4; z < cz - 12; z += 7) for (let x = X0 + 5; x < X1 - 4; x += 3.1) this.park(x, z, 0, 0.72);
        for (let x = X0 + 5; x < X1; x += 15) this.prop('lotLamp', x, Z0 + 1, 0);
        this.prop('pylonSign', X1 - 2, Z0 + 2, 0, 0.5);
        this.repair.push({ x: cx + 30, z: cz + 8, yaw: 0 });
        break;
      }
      case 'V': {
        this.bld(b, 'hall', cx - 24, cx + 24, Z0 + 8, Z0 + 34, 17, S.limestone, 4);
        this.bld(b, 'monument', cx - 3, cx + 3, cz + 14, cz + 20, 9, S.blank, 0);
        for (let x = X0 + 3; x < X1; x += 3) { this.prop('bollard', x, Z1 + 1.4, 0); }
        for (let k = 0; k < 12; k++) this.prop('planter', X0 + 8 + (k % 6) * ((X1 - X0 - 16) / 5), k < 6 ? cz + 6 : cz + 28, 0);
        for (let k = 0; k < 8; k++) this.prop('bench', X0 + 12 + k * 10, cz + 9, Math.PI);
        for (let k = 0; k < 10; k++) this.prop('tree', X0 + 6 + (k % 5) * ((X1 - X0 - 12) / 4), k < 5 ? Z0 + 4 : Z1 - 5, 0, R.next());
        break;
      }
      case 'W': {
        const rows = Math.floor((Z1 - Z0 - 30) / 14);
        for (let r = 0; r < rows; r++) for (let x = X0 + 6; x < X1 - 18; x += 13) {
          if (R.chance(0.3)) continue; const z = Z0 + 24 + r * 14;
          for (let q = 0; q < 2; q++) if (R.chance(0.86)) this.bld(b, 'container', x, x + 12.2, z + q * 2.7, z + q * 2.7 + 2.45, 2.6 * R.int(1, 4), S.blank, 0);
        }
        this.bld(b, 'warehouse', X0 + 4, X1 - 4, Z0 + 1, Z0 + 15, 9, S.metalShed, 5);
        for (let k = 0; k < 14; k++) this.prop(R.pick(['barrel', 'crate', 'pallet', 'tireStack', 'drum']), R.range(X0 + 3, X1 - 3), Z0 + R.range(16.5, 21), R.range(0, 6), R.next());
        break;
      }
      case 'J': {
        for (let k = 0; k < 9; k++) { const x = R.range(X0 + 4, X1 - 4), z = R.range(Z1 - 34, Z1 - 4); if (Math.abs(x - 195) > 8 && Math.abs(x - 305) > 8) this.prop('tree', x, z, 0, R.next()); }
        for (let k = 0; k < 6; k++) this.prop('drum', cx + k * 2.2 - 6, Z0 + 14, 0);
        break;
      }
      case '~': {
        for (let x = b.x0 + 4; x < b.x1; x += 3) {
          if (BRIDGE_LINES.some(i => Math.abs(x - XS[i]) < 11.5)) continue;
          this.prop('railing', x, RIV0 - 0.35, 0); this.prop('railing', x, RIV1 + 0.35, 0);
        }
        for (let x = b.x0 + 15; x < b.x1; x += 22) { if (BRIDGE_LINES.some(i => Math.abs(x - XS[i]) < 14)) continue; this.prop('bench', x, RIV0 - 2.2, 0); this.prop('parkLamp', x + 9, RIV0 - 1.4, 0); this.prop('tree', x + 5, RIV1 + 5.5, 0, R.next()); }
        break;
      }
    }
    if ((b.zone === 'I' || b.zone === 'C') && b.r0 % 3 === 1 && this.repair.length < 5) this.repair.push({ x: cx, z: b.zone === 'I' ? Z1 - 12 : cz, yaw: Math.PI / 2 });
  }
  garages: { x0: number; z0: number; w: number; d: number; y: number; H: number; block: number }[] = [];

  // ---------------------------------------------------------------- kerbside furniture
  private streetFurniture() {
    const R = this.rng;
    for (const b of this.blocks) {
      if (b.zone === '~') continue;
      const urban = 'DCAVGM'.includes(b.zone), res = 'RSA'.includes(b.zone), poles = 'RSAIXFYJK'.includes(b.zone);
      const sides: [number, number, number, number, number, number, number][] = [ // x0,z0 -> dir, len, inward normal, yaw facing road
        [b.x0, b.z0, 1, 0, 0, 1, Math.PI], [b.x0, b.z1, 1, 0, 0, -1, 0], [b.x0, b.z0, 0, 1, 1, 0, -Math.PI / 2], [b.x1, b.z0, 0, 1, -1, 0, Math.PI / 2],
      ];
      sides.forEach(([ox, oz, dx, dz, nx, nz, yaw], si) => {
        const L = dx ? b.x1 - b.x0 : b.z1 - b.z0;
        const at = (s: number, inset: number): [number, number] => [ox + dx * s + nx * inset, oz + dz * s + nz * inset];
        const clear = (x: number, z: number) => !(b.zone === 'J' && (Math.abs(x - 195) < 7 || Math.abs(x - 305) < 7));
        const put = (t: string, s: number, inset: number, y = yaw, v = R.next()) => { const [x, z] = at(s, inset); if (clear(x, z)) this.prop(t, x, z, y, v); };
        const n = Math.max(1, Math.round((L - 24) / 31));
        for (let k = 0; k <= n; k++) put('lamp', 12 + (k * (L - 24)) / n + (si % 2 ? 0 : 0), 0.55);
        if (urban && b.zone !== 'M') for (let s = 16; s < L - 14; s += 6.2) if (R.chance(0.72)) put('meter', s + 2.2, 0.5);
        if (urban) {
          put('trashcan', R.range(14, L - 14), 0.8); put('newsbox', R.range(14, L - 14), 0.75); if (R.chance(0.6)) put('newsbox', R.range(14, L - 14), 0.75);
          if (R.chance(0.5)) put('postbox', 9, 0.9); if (R.chance(0.5)) put('bench', R.range(20, L - 20), 2.9, yaw + Math.PI);
        }
        put('hydrant', R.range(12, L - 12), 0.6);
        if ('DCAR'.includes(b.zone)) for (let s = 19; s < L - 16; s += R.range(9, 16)) if (R.chance(b.zone === 'D' ? 0.35 : 0.55)) put('treeSmall', s, 1.0);
        if (poles && si % 2 === 0) { const m = Math.max(1, Math.round((L - 10) / 34)); for (let k = 0; k <= m; k++) put('utility', 5 + (k * (L - 10)) / m, 1.1, dx ? 0 : Math.PI / 2); }
        if (R.chance(urban ? 0.42 : 0.12) && b.zone !== 'V') put('busShelter', L * 0.36, 2.1);
        if (R.chance(0.2) && !res) for (let k = 0; k < 5; k++) put('cone', L * 0.62 + k * 1.6, -1.1 - k * 0.1, 0);
        // kerb parking on streets that have a parking lane
        const line = si === 0 ? HWZ[b.r0] : si === 1 ? HWZ[b.r1 + 1] : si === 2 ? HWX[b.c0] : HWX[b.c1 + 1];
        if (line === ST && 'DCARSX'.includes(b.zone)) for (let s = 18; s < L - 18; s += 6.2) {
          const [x, z] = at(s, -1.2);
          const dirYaw = si === 0 ? Math.PI / 2 : si === 1 ? -Math.PI / 2 : si === 2 ? Math.PI : 0; // heads the same way as the adjacent lane
          this.park(x, z, dirYaw + 0, b.zone === 'S' ? 0.14 : 0.42);
        }
      });
    }
    // junction control
    for (const n of this.nodes) {
      if (n.i < 0 || (!n.signal && !n.stop)) continue;
      const hx = HWX[n.i], hz = HWZ[n.j];
      for (const eid of n.edges) {
        const e = this.edges[eid]; if (e.kind === 'highway' || e.kind === 'ramp') continue;
        const o = e.a === n.id ? this.nodes[e.b] : this.nodes[e.a], dx = Math.sign(Math.round(o.x - n.x)), dz = Math.sign(Math.round(o.z - n.z));
        // Drivers approach from (dx,dz); their right-hand far corner carries the mast arm.
        const rx = dz, rz = -dx; // approach heading is (-dx,-dz); right of it is (dz... )
        const yaw = Math.atan2(dx, dz);
        if (n.signal) {
          const x = n.x + (dx ? -dx * (hx + 1.1) : rx * (hx + 1.1)), z = n.z + (dz ? -dz * (hz + 1.1) : rz * (hz + 1.1));
          this.prop('signal', x, z, yaw, dx ? 1 : 0);
        } else this.prop('stopSign', n.x + (dx ? dx * (hx + 2.6) : rx * (hx + 0.7)), n.z + (dz ? dz * (hz + 2.6) : rz * (hz + 0.7)), yaw);
      }
      if ((n.i + n.j) % 2 === 0) this.prop('streetSign', n.x + hx + 1.6, n.z + hz + 1.6, 0, hash2(n.i, n.j));
    }
    // roadworks
    for (const [x, z, along] of [[XS[5] - 5.5, -60, 0], [XS[8] + 5.4, 160, 0], [-300, ZS[7] - 5.4, 1], [60, ZS[2] + 5.4, 1]] as const) {
      for (let k = 0; k < 9; k++) this.prop(k % 4 === 3 ? 'barricade' : 'drum', x + (along ? k * 2.6 : (k % 2) * 0.3), z + (along ? (k % 2) * 0.3 : k * 2.6), along ? Math.PI / 2 : 0);
      for (let k = 0; k < 3; k++) this.prop('jersey', x + (along ? 26 + k * 3.2 : 0), z + (along ? 0 : 26 + k * 3.2), along ? 0 : Math.PI / 2);
    }
    // keep furniture off ramps
    this.props = this.props.filter(p => {
      if (Math.abs(p.z - ZS[4]) < 11 && p.x < XS[1] - 14 && p.x > XS[0]) return false;
      if (Math.abs(p.x - XS[11]) < 11 && p.z > 640 && p.z < 728) return false;
      return true;
    });
  }
  private buildPotholes() {
    const R = new RNG(777);
    for (const e of this.edges) {
      if (e.kind === 'highway' || e.kind === 'ramp' || e.kind === 'bridge') continue;
      const z = this.zoneAt(e.pts[1][0] + 9, e.pts[1][2] + 9), n = 'IXY'.includes(z) ? 5 : 'RA'.includes(z) ? 3 : 1;
      for (let k = 0; k < n; k++) if (R.chance(0.65)) {
        const p = e.pts[R.int(2, e.pts.length - 3)] ?? e.pts[0], o = R.range(-e.hw + 1.5, e.hw - 1.5), horiz = e.pts[0][2] === e.pts[1][2];
        const h: Pothole = { x: p[0] + (horiz ? R.range(-3, 3) : o), z: p[2] + (horiz ? o : R.range(-3, 3)), r: R.range(0.35, 0.75), d: R.range(0.035, 0.075) };
        this.potholes.push(h);
        for (const gx of [-1, 1]) for (const gz of [-1, 1]) {
          const key = Math.floor((h.x + gx * h.r) / 16) * 4096 + Math.floor((h.z + gz * h.r) / 16);
          const l = this.potCells.get(key) ?? []; if (!l.includes(h)) l.push(h); this.potCells.set(key, l);
        }
      }
    }
  }
}
