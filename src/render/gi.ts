import * as THREE from 'three';
import { PNX, PNY, PNZ, PROBE_COUNT } from '../shared/grid';
import type { Atmosphere } from '../shared/atmosphere';
import { clonePacket, packetBuffers, type ElementPacket } from '../shared/packets';
import type { Vec3 } from '../shared/vec';
import type { GiLamp } from '../gi/tracer';
import type { GiIn, GiOut } from '../gi/worker';
import type { MapId } from '../world/maps';
import type { UniformMap } from './gfx';

const volume = (): THREE.Data3DTexture => {
  const t = new THREE.Data3DTexture(
    new Uint16Array(PROBE_COUNT * 4) as unknown as Uint8Array<ArrayBuffer>,
    PNX,
    PNY,
    PNZ,
  );
  t.format = THREE.RGBAFormat;
  t.type = THREE.HalfFloatType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
};

/** Main-thread side of the light tracer: probe volumes and lamp shadow maps. */
export class Gi {
  /** Indirect light (A, B) for surfaces and total light (C, D) for smoke, fog and glass. */
  private readonly vol = [volume(), volume(), volume(), volume()];
  readonly uniforms: UniformMap;
  private readonly workers: Worker[];
  private dirty = false;
  private uploadedAt = 0;
  private turn = 0;
  private seen = 0;
  private gone: number[] = [];
  private born: ElementPacket[] = [];
  private at: number[] = [];
  private damageAt = 0;
  private camAt = 0;
  private readonly waiting = new Map<number, (d: Float32Array) => void>();
  private key = 0;
  private firstLight: (() => void) | null = null;
  readonly ready: Promise<void>;

  constructor(
    private readonly count: number,
    map: MapId,
  ) {
    const [a, b, c, d] = this.vol;
    this.uniforms = {
      uProbeA: { value: a },
      uProbeB: { value: b },
      uProbeTA: { value: c },
      uProbeTB: { value: d },
      uAmbientFloor: { value: new THREE.Vector3(1.5e-3, 1.5e-3, 2e-3) },
      uProbeSky: { value: 1 },
    };
    this.workers = Array.from(
      { length: count },
      () => new Worker(new URL('../gi/worker.ts', import.meta.url), { type: 'module' }),
    );
    this.ready = Promise.all(
      this.workers.map(
        (w, id) =>
          new Promise<void>((ok) => {
            w.onmessage = (e: MessageEvent<GiOut>) => {
              if (e.data.t === 'ready') ok();
              else this.receive(id, e.data);
            };
            this.send(w, { t: 'init', id, count, map });
          }),
      ),
    ).then(() => {});
  }
  private send(w: Worker, m: GiIn, tr: Transferable[] = []): void {
    w.postMessage(m, tr);
  }

  private receive(from: number, m: GiOut): void {
    if (m.t === 'shadow') {
      const f = this.waiting.get(m.key);
      this.waiting.delete(m.key);
      f?.(m.data);
      return;
    }
    if (m.t !== 'probes') return;
    const data = this.vol.map((v) => v.image.data as unknown as Uint16Array);
    for (let k = 0; k < m.idx.length; k++) {
      const i = m.idx[k]! * 4,
        o = k * 16;
      for (let v = 0; v < 4; v++) for (let c = 0; c < 4; c++) data[v]![i + c] = m.tex[o + v * 4 + c]!;
    }
    this.dirty = true;
    this.workers.forEach((w, id) => {
      if (id !== from) this.send(w, { t: 'peer', idx: m.idx.slice(), ind: m.ind.slice() });
    });
    if (this.firstLight && ++this.seen >= this.count) {
      this.firstLight();
      this.firstLight = null;
    }
  }

  /** Switch to baked light for a time of day. Resolves once the probes are filled. */
  async light(atm: Atmosphere, url: string, lamps: GiLamp[], pristine = true): Promise<void> {
    const r = pristine ? await fetch(url).catch(() => null) : null,
      baked = r?.ok ? new Uint8Array(await r.arrayBuffer()) : null;
    this.seen = 0;
    const done = new Promise<void>((ok) => {
      this.firstLight = ok;
    });
    for (const w of this.workers) this.send(w, { t: 'light', atm, baked: baked ? baked.slice() : null, lamps });
    await done;
  }
  reset(): void {
    this.gone = [];
    this.born = [];
    this.at = [];
    for (const w of this.workers) this.send(w, { t: 'reset' });
  }

  /** Report changed static geometry; messages are batched. */
  damage(gone: ArrayLike<number>, born: ElementPacket | null, p: Vec3, r: number): void {
    for (let k = 0; k < gone.length; k++) this.gone.push(gone[k]!);
    if (born) this.born.push(born);
    for (let k = 0; k < this.at.length; k += 4)
      if (Math.hypot(this.at[k]! - p[0], this.at[k + 1]! - p[1], this.at[k + 2]! - p[2]) < 2.5) {
        this.at[k + 3] = Math.max(this.at[k + 3]!, r + 1);
        return;
      }
    this.at.push(...p, r);
  }
  lamps(set: GiLamp[], off: number[]): void {
    for (const w of this.workers) this.send(w, { t: 'lamps', set, off });
  }
  shadow(pos: Vec3, radius: number, done: (d: Float32Array) => void): void {
    const key = ++this.key;
    this.waiting.set(key, done);
    this.send(this.workers[this.turn++ % this.count]!, { t: 'shadow', layer: 0, key, pos, radius });
  }

  update(now: number, cam: THREE.Vector3): void {
    if (now - this.camAt > 400) {
      this.camAt = now;
      for (const w of this.workers) this.send(w, { t: 'cam', pos: [cam.x, cam.y, cam.z] });
    }
    if (this.at.length && now - this.damageAt > 110) {
      this.damageAt = now;
      const gone = Int32Array.from(this.gone),
        at = Float32Array.from(this.at),
        born = this.born;
      this.gone = [];
      this.at = [];
      this.born = [];
      for (const w of this.workers) {
        born.forEach((b) => {
          const c = clonePacket(b);
          this.send(w, { t: 'damage', gone: new Int32Array(0), born: c, at: new Float32Array(0) }, packetBuffers(c));
        });
        this.send(w, { t: 'damage', gone: gone.slice(), born: null, at: at.slice() });
      }
    }
    if (this.dirty && now - this.uploadedAt > 60) {
      this.dirty = false;
      this.uploadedAt = now;
      for (const v of this.vol) v.needsUpdate = true;
    }
  }
  dispose(): void {
    for (const w of this.workers) w.terminate();
    for (const v of this.vol) v.dispose();
  }
}
