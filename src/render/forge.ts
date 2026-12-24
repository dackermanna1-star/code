// Sculpts the fighters off the main thread, with a plain fallback where workers
// are not allowed.
import source from 'worker:src/render/sculpt.worker.ts';
import { sculpt, type Sculpted } from './sculpt.ts';
import { haveBody, storeBody } from './body.ts';
import { ROSTER } from '../sim/anatomy.ts';
export class Forge {
  prog = ROSTER.map(() => 0); private wait = new Map<number, (() => void)[]>(); private started = new Set<number>(); private url = ''; private noWorker = false; onProgress = () => { };
  /** Resolves once that fighter can be drawn. */
  need(i: number): Promise<void> { if (haveBody(ROSTER[i])) return Promise.resolve(); return new Promise(r => { const l = this.wait.get(i) ?? []; l.push(r); this.wait.set(i, l); this.start(i); }); }
  start(i: number) {
    if (this.started.has(i)) return; this.started.add(i); if (this.noWorker) { this.local(i); return; }
    try {
      this.url ||= URL.createObjectURL(new Blob([source], { type: 'text/javascript' })); const w = new Worker(this.url); let dog = 0; const fail = () => { clearTimeout(dog); w.terminate(); if (!haveBody(ROSTER[i])) { this.noWorker = true; this.local(i); } }, feed = () => { clearTimeout(dog); dog = window.setTimeout(fail, 30000); };
      w.onmessage = (e: MessageEvent<{ i: number; f?: number; s?: Sculpted }>) => { feed(); if (e.data.s) { clearTimeout(dog); this.done(i, e.data.s); w.terminate(); } else { this.prog[i] = e.data.f!; this.onProgress(); } }; w.onerror = e => { e.preventDefault(); fail(); }; feed(); w.postMessage(i);
    } catch { this.noWorker = true; this.local(i); }
  }
  private queue = Promise.resolve();
  private local(i: number) { this.queue = this.queue.then(() => new Promise<void>(r => setTimeout(() => { if (!haveBody(ROSTER[i])) this.done(i, sculpt(ROSTER[i])); r(); }, 60))); }
  private done(i: number, s: Sculpted) { storeBody(ROSTER[i], s); this.prog[i] = 1; this.onProgress(); for (const f of this.wait.get(i) ?? []) f(); this.wait.delete(i); }
}
