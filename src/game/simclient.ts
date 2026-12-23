import type { ElementRenderer } from '../render/elements';
import { U } from '../render/gfx';
import { unpackElements } from '../shared/packets';
import type { ElementStore } from '../shared/elements';
import { qmul, qrotv, type Quat, type Vec3 } from '../shared/vec';
import type { MapId } from '../world/maps';
import { MAX_SLOTS } from '../sim/slots';
import {
  PLAYER,
  type ClothLayout,
  type MoveInput,
  type SimEvent,
  type SimIn,
  type SimOut,
  type SimQuality,
  type StepMsg,
} from '../sim/protocol';

/** Things that want to know what the simulation did. */
export interface SimListener {
  step(m: StepMsg): void;
  event(e: SimEvent): void;
}

/**
 * Main-thread end of the simulation. Steps arrive as messages; the display runs one step
 * behind and blends between the last two, so motion stays smooth at any frame rate and
 * in slow motion.
 */
export class SimClient {
  private readonly w: Worker;
  private readonly queue: StepMsg[] = [];
  readonly listeners: SimListener[] = [];
  private readonly prev = new Float32Array(MAX_SLOTS * 7);
  private readonly cur = new Float32Array(MAX_SLOTS * 7);
  private movers: number[] = [];
  private readonly mark = new Uint32Array(MAX_SLOTS);
  private stamp = 0;
  readonly playerA = new Float32Array(PLAYER);
  readonly playerB = new Float32Array(PLAYER);
  readonly player = new Float32Array(PLAYER);
  private tA = 0;
  private tB = 0;
  private shown = 0;
  private pending = 0;
  alpha = 1;
  last: StepMsg | null = null;
  layout: ClothLayout = [];
  loadMs = 0;
  /** Called with static elements that are about to come loose, while the store still has them. */
  beforeLoss: ((ids: Int32Array) => void) | null = null;
  private onReady: (() => void) | null = null;
  private epoch = 0;

  constructor(
    readonly store: ElementStore,
    private readonly el: ElementRenderer,
  ) {
    this.w = new Worker(new URL('../sim/worker.ts', import.meta.url), { type: 'module' });
    this.w.onmessage = (e: MessageEvent<SimOut>) => {
      const m = e.data;
      if (m.t === 'ready') {
        this.layout = m.cloth;
        this.loadMs = m.ms;
        this.queue.length = 0;
        this.epoch = 1;
        return;
      }
      if (this.epoch === 1 && m.t === 'step') {
        this.epoch = 2;
        this.tA = this.tB = this.shown = m.time;
        this.playerA.set(m.player);
        this.playerB.set(m.player);
        this.pending = 0;
        this.apply(m);
        this.onReady?.();
        this.onReady = null;
        return;
      }
      this.pending = Math.max(0, this.pending - 1);
      if (m.t === 'step') this.queue.push(m);
    };
  }
  send(m: SimIn, tr: Transferable[] = []): void {
    this.w.postMessage(m, tr);
  }
  init(map: MapId, props: ArrayBuffer, structure: ArrayBuffer | null, quality: SimQuality): Promise<void> {
    return new Promise((ok) => {
      this.onReady = ok;
      this.send({ t: 'init', map, props, structure, quality });
    });
  }
  /** Rebuild everything in the worker. The caller resets its own element store first. */
  reset(): Promise<void> {
    return new Promise((ok) => {
      this.queue.length = 0;
      this.epoch = 0;
      this.onReady = ok;
      this.send({ t: 'reset' });
    });
  }

  /** Ask for more simulation and move the display clock forward. */
  update(dt: number, scale: number, move: MoveInput): void {
    if (this.epoch !== 2) return;
    // An overloaded worker gets no further ticks: the world slows down instead of the picture.
    if (this.pending < 3) {
      this.pending++;
      this.send({ t: 'tick', dt, scale, move });
    }
    this.advance(dt * scale);
  }
  private advance(d: number): void {
    this.shown += d;
    // Catch up when the worker delivered several steps at once.
    while (this.queue.length && (this.shown >= this.tB || this.queue.length > 3)) {
      const m = this.queue.shift()!;
      this.tA = this.tB;
      this.tB = m.time;
      this.playerA.set(this.playerB);
      this.playerB.set(m.player);
      this.apply(m);
      if (this.shown < this.tA) this.shown = this.tA;
    }
    if (this.shown > this.tB) this.shown = this.tB;
    if (this.shown < this.tB - 0.12) this.shown = this.tB - 0.05;
    const span = Math.max(1e-4, this.tB - this.tA);
    this.alpha = Math.min(1, Math.max(0, (this.shown - this.tA) / span));
    U.uAlpha.value = this.alpha;
    this.el.uniforms.uStepsPerFrame!.value = Math.min(1.5, d / span);
    for (let i = 0; i < PLAYER; i++)
      this.player[i] = this.playerA[i]! + (this.playerB[i]! - this.playerA[i]!) * this.alpha;
    // Teleports are not blended.
    if (Math.hypot(this.playerB[0]! - this.playerA[0]!, this.playerB[2]! - this.playerA[2]!) > 3)
      this.player.set(this.playerB);
  }

  private apply(m: StepMsg): void {
    const { prev, cur, el, store, mark } = this,
      t = ++this.stamp;
    this.last = m;
    if (m.lost) this.beforeLoss?.(m.lost);
    if (m.gone)
      for (const i of m.gone) {
        store.body[i] = -1;
        el.remove(i);
      }
    const fresh = new Set<number>();
    if (m.born) {
      unpackElements(store, m.born);
      const { ids, u } = m.born;
      for (let k = 0; k < ids.length; k++) {
        const s = u[k * 8 + 6]!;
        if (s > 0 && s < 32768) fresh.add(s);
        el.soot[ids[k]!] = el.damage[ids[k]!] = el.burn[ids[k]!] = el.heat[ids[k]!] = 0;
      }
    }
    if (m.look)
      for (let k = 0; k < m.look.length; k += 5) {
        const i = m.look[k]!;
        el.soot[i] = m.look[k + 1]!;
        el.damage[i] = m.look[k + 2]!;
        el.burn[i] = m.look[k + 3]!;
        el.heat[i] = m.look[k + 4]!;
        if (!m.born) el.write(i);
      }
    if (m.born) {
      for (const i of m.born.ids) el.place(i);
      if (m.look) for (let k = 0; k < m.look.length; k += 5) el.write(m.look[k]!);
    }
    const now: number[] = [],
      b = m.bodies;
    for (let k = 0; k < b.length; k += 8) {
      const s = b[k]!,
        o = s * 7;
      mark[s] = t;
      now.push(s);
      for (let c = 0; c < 7; c++) {
        prev[o + c] = fresh.has(s) ? b[k + 1 + c]! : cur[o + c]!;
        cur[o + c] = b[k + 1 + c]!;
      }
      // Take the short way round.
      if (
        prev[o + 3]! * cur[o + 3]! +
          prev[o + 4]! * cur[o + 4]! +
          prev[o + 5]! * cur[o + 5]! +
          prev[o + 6]! * cur[o + 6]! <
        0
      )
        for (let c = 3; c < 7; c++) prev[o + c] = -prev[o + c]!;
      el.setBody(s, prev, o, cur, o);
    }
    for (const s of this.movers)
      if (mark[s] !== t) {
        const o = s * 7;
        for (let c = 0; c < 7; c++) prev[o + c] = cur[o + c]!;
        el.setBody(s, cur, o, cur, o);
      }
    if (now.length || this.movers.length) el.bodies.needsUpdate = true;
    this.movers = now;
    if (m.born || m.gone || m.look) el.flush();
    for (const l of this.listeners) {
      l.step(m);
      for (const e of m.events) l.event(e);
    }
  }

  /** Blended pose of a body. */
  bodyPose(slot: number): { T: Vec3; R: Quat } {
    const { prev: a, cur: b, alpha: t } = this,
      o = slot * 7,
      m = (c: number): number => a[o + c]! + (b[o + c]! - a[o + c]!) * t,
      q: Quat = [m(3), m(4), m(5), m(6)],
      l = Math.hypot(...q) || 1;
    return { T: [m(0), m(1), m(2)], R: [q[0] / l, q[1] / l, q[2] / l, q[3] / l] };
  }
  /** World pose of an element, or null when it is gone. */
  elemPose(i: number): { p: Vec3; q: Quat } | null {
    const s = this.store,
      k = s.body[i]!;
    if (k < 0) return null;
    const l: Vec3 = [s.pos[i * 3]!, s.pos[i * 3 + 1]!, s.pos[i * 3 + 2]!],
      q: Quat = [s.quat[i * 4]!, s.quat[i * 4 + 1]!, s.quat[i * 4 + 2]!, s.quat[i * 4 + 3]!];
    if (!k) return { p: l, q };
    const { T, R } = this.bodyPose(k),
      r = qrotv(R, l);
    return { p: [T[0] + r[0], T[1] + r[1], T[2] + r[2]], q: qmul(R, q) };
  }
  get backlog(): number {
    return this.queue.length;
  }
  dispose(): void {
    this.w.terminate();
  }
}
