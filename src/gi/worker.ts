import { PNX, PNY, PROBE, PROBE_COUNT, WORLD_MIN } from '../shared/grid';
import type { Atmosphere } from '../shared/atmosphere';
import { unpackElements, type ElementPacket } from '../shared/packets';
import { toHalf } from '../shared/half';
import type { Vec3 } from '../shared/vec';
import { buildCastle } from '../world/castle';
import { terrainHeight } from '../world/terrain';
import { GiScene, IND, LAM, unpackProbes, type GiLamp } from './tracer';

/**
 * Light tracing worker. Several of these share the probe lattice; each owns an
 * interleaved half, traces the most urgent probes first and sleeps once converged.
 */
export type GiIn =
  | { t: 'init'; id: number; count: number; seed: number }
  | { t: 'light'; atm: Atmosphere; baked: Uint8Array | null; lamps: GiLamp[] }
  | { t: 'reset'; seed: number }
  | { t: 'cam'; pos: Vec3 }
  | { t: 'damage'; gone: Int32Array; born: ElementPacket | null; at: Float32Array }
  | { t: 'lamps'; set: GiLamp[]; off: number[] }
  | { t: 'shadow'; layer: number; key: number; pos: Vec3; radius: number }
  | { t: 'peer'; idx: Int32Array; ind: Float32Array };
export type GiOut =
  | { t: 'ready' }
  | { t: 'probes'; idx: Int32Array; ind: Float32Array; tex: Uint16Array }
  | { t: 'shadow'; layer: number; key: number; data: Float32Array };

export const SHADOW_SIZE = 64;
const post = (m: GiOut, tr: Transferable[] = []): void => (self as unknown as Worker).postMessage(m, tr);
const MAX_COUNT = 14;

let s: GiScene,
  id = 0,
  count = 1;
const todo = new Uint8Array(PROBE_COUNT),
  score = new Float32Array(PROBE_COUNT),
  relamp = new Uint8Array(PROBE_COUNT);
let cam: Vec3 = [0, 2, 10],
  heat: { p: Vec3; t: number }[] = [],
  order: number[] = [],
  sortedAt = -1e9,
  running = false,
  lightReady = false;
let outIdx: number[] = [],
  sentAt = 0;

const owned = (i: number): boolean => {
  const x = i % PNX,
    y = ((i / PNX) | 0) % PNY,
    z = (i / (PNX * PNY)) | 0;
  return ((x >> 1) + (y >> 1) + (z >> 1)) % count === id;
};

function around(p: ArrayLike<number>, r: number, f: (i: number, d: number) => void): void {
  const lo = [0, 1, 2].map((k) => Math.max(0, Math.floor((p[k]! - r - WORLD_MIN[k]!) / PROBE - 0.5))),
    hi = [PNX, PNY, PROBE_COUNT / PNX / PNY].map((n, k) =>
      Math.min(n - 1, Math.ceil((p[k]! + r - WORLD_MIN[k]!) / PROBE - 0.5)),
    );
  for (let z = lo[2]!; z <= hi[2]!; z++)
    for (let y = lo[1]!; y <= hi[1]!; y++)
      for (let x = lo[0]!; x <= hi[0]!; x++) {
        const d = Math.hypot(
          WORLD_MIN[0] + (x + 0.5) * PROBE - p[0]!,
          WORLD_MIN[1] + (y + 0.5) * PROBE - p[1]!,
          WORLD_MIN[2] + (z + 0.5) * PROBE - p[2]!,
        );
        if (d <= r) f(x + PNX * (y + PNY * z), d);
      }
}
function want(i: number, passes: number, trust: number): void {
  if (s.state[i]) {
    if (todo[i]! < passes) todo[i] = passes;
    const o = i * IND + 7;
    if (s.ind[o]! > trust) s.ind[o] = trust;
  }
}

function build(seed: number): void {
  s = new GiScene(buildCastle(seed).store, terrainHeight);
}

function flush(force: boolean): void {
  const now = performance.now();
  if (!outIdx.length || (!force && now - sentAt < 45)) return;
  sentAt = now;
  const n = outIdx.length,
    idx = Int32Array.from(outIdx),
    ind = new Float32Array(n * IND),
    tex = new Uint16Array(n * 16);
  for (let k = 0; k < n; k++) {
    const i = idx[k]!,
      o = i * IND,
      q = i * LAM,
      d = s.ind,
      l = s.lam,
      w = k * 16;
    for (let c = 0; c < IND; c++) ind[k * IND + c] = d[o + c]!;
    if (!s.state[i]) continue;
    const r = d[o]!,
      g = d[o + 1]!,
      b = d[o + 2]!,
      li = 0.2126 * r + 0.7152 * g + 0.0722 * b,
      R = r + l[q]!,
      G = g + l[q + 1]!,
      B = b + l[q + 2]!,
      lt = 0.2126 * R + 0.7152 * G + 0.0722 * B + 1e-9,
      one = 0x3c00;
    tex[w] = toHalf(r);
    tex[w + 1] = toHalf(g);
    tex[w + 2] = toHalf(b);
    tex[w + 3] = one;
    tex[w + 4] = toHalf(d[o + 4]!);
    tex[w + 5] = toHalf(d[o + 5]!);
    tex[w + 6] = toHalf(d[o + 6]!);
    tex[w + 7] = toHalf(d[o + 3]!);
    tex[w + 8] = toHalf(R);
    tex[w + 9] = toHalf(G);
    tex[w + 10] = toHalf(B);
    tex[w + 11] = one;
    tex[w + 12] = toHalf((d[o + 4]! * li + l[q + 3]!) / lt);
    tex[w + 13] = toHalf((d[o + 5]! * li + l[q + 4]!) / lt);
    tex[w + 14] = toHalf((d[o + 6]! * li + l[q + 5]!) / lt);
    tex[w + 15] = tex[w + 7]!;
  }
  outIdx = [];
  post({ t: 'probes', idx, ind, tex }, [idx.buffer, ind.buffer, tex.buffer]);
}

function resort(): void {
  const now = performance.now();
  sortedAt = now;
  heat = heat.filter((h) => now - h.t < 4000);
  order = [];
  for (let i = 0; i < PROBE_COUNT; i++) {
    if (!todo[i] || !owned(i)) continue;
    const p = s.probePos(i);
    let d =
      Math.hypot(p[0] - cam[0], p[1] - cam[1], p[2] - cam[2]) +
      (s.state[i] === 2 ? 14 : 0) +
      (MAX_COUNT - todo[i]!) * 0.4;
    for (const h of heat)
      d = Math.min(d, Math.hypot(p[0] - h.p[0], p[1] - h.p[1], p[2] - h.p[2]) * 0.8 + (s.state[i] === 2 ? 8 : 0));
    score[i] = d;
    order.push(i);
  }
  order.sort((a, b) => score[b]! - score[a]!);
}

const chan = new MessageChannel();
chan.port1.onmessage = (): void => {
  const t0 = performance.now();
  if (t0 - sortedAt > 160) resort();
  while (order.length && performance.now() - t0 < 7) {
    const i = order.pop()!,
      o = i * IND + 7,
      n = s.ind[o]!;
    if (!todo[i]) continue;
    if (relamp[i]) {
      relamp[i] = 0;
      s.gatherLamps(i);
    }
    s.trace(i, 64, n / (n + 1));
    s.ind[o] = Math.min(MAX_COUNT, n + 1);
    if (--todo[i]!) order.unshift(i);
    outIdx.push(i);
  }
  flush(!order.length);
  if (order.length || todo.some((x, i) => x > 0 && owned(i))) chan.port2.postMessage(0);
  else running = false;
};
const kick = (): void => {
  if (!running && lightReady) {
    running = true;
    sortedAt = -1e9;
    chan.port2.postMessage(0);
  }
};

self.onmessage = (ev: MessageEvent<GiIn>): void => {
  const m = ev.data;
  switch (m.t) {
    case 'init':
      id = m.id;
      count = m.count;
      build(m.seed);
      post({ t: 'ready' });
      break;
    case 'reset':
      build(m.seed);
      todo.fill(0);
      heat = [];
      lightReady = false;
      break;
    case 'light': {
      s.atm = m.atm;
      s.invalidateSun();
      s.lamps.clear();
      for (const l of m.lamps) s.lamps.set(l.id, l);
      for (let i = 0; i < PROBE_COUNT; i++) s.gatherLamps(i);
      const ok = m.baked ? unpackProbes(s, m.baked) : false;
      lightReady = true;
      if (!ok) for (let i = 0; i < PROBE_COUNT; i++) want(i, s.state[i] === 1 ? 8 : 3, 0);
      for (let i = 0; i < PROBE_COUNT; i++) if (owned(i)) outIdx.push(i);
      flush(true);
      kick();
      break;
    }
    case 'cam':
      cam = m.pos;
      break;
    case 'peer':
      for (let k = 0; k < m.idx.length; k++)
        for (let c = 0; c < IND; c++) s.ind[m.idx[k]! * IND + c] = m.ind[k * IND + c]!;
      break;
    case 'damage': {
      if (m.born) {
        const ids = m.born.ids;
        unpackElements(s.store, m.born);
        for (const i of ids) if (s.store.body[i] === 0) s.stamp(i, 1);
      }
      for (const i of m.gone) s.stamp(i, -1);
      s.invalidateSun();
      const now = performance.now();
      for (let k = 0; k < m.at.length; k += 4) {
        const p = [m.at[k]!, m.at[k + 1]!, m.at[k + 2]!] as Vec3,
          r = m.at[k + 3]!;
        heat.push({ p, t: now });
        around(p, r + 3, (i) => {
          const was = s.state[i];
          s.classify(i);
          if (!was && s.state[i]) s.ind[i * IND + 7] = 0;
          if (owned(i)) outIdx.push(i);
        });
        around(p, r + 26, (i, d) => {
          if (d < r + 11) {
            relamp[i] = 1;
            want(i, d < r + 5 ? 10 : 7, d < r + 3 ? 1 : 3);
          } else want(i, 3, 6);
        });
      }
      if (heat.length > 24) heat = heat.slice(-24);
      kick();
      break;
    }
    case 'lamps': {
      const touch: GiLamp[] = [...m.set];
      for (const l of m.set) {
        const old = s.lamps.get(l.id);
        if (old) touch.push(old);
        s.lamps.set(l.id, l);
      }
      for (const k of m.off) {
        const old = s.lamps.get(k);
        if (old) {
          touch.push(old);
          s.lamps.delete(k);
        }
      }
      for (const l of touch)
        around(l.pos, l.radius, (i) => {
          relamp[i] = 1;
          want(i, 4, 4);
        });
      // Lamp light itself is cheap, so apply it straight away.
      for (let i = 0; i < PROBE_COUNT; i++)
        if (relamp[i]) {
          relamp[i] = 0;
          s.gatherLamps(i);
          if (owned(i)) outIdx.push(i);
        }
      flush(true);
      kick();
      break;
    }
    case 'shadow': {
      const data = s.lampShadow(m.pos, m.radius, SHADOW_SIZE);
      post({ t: 'shadow', layer: m.layer, key: m.key, data }, [data.buffer]);
      break;
    }
  }
};
