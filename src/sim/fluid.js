// Main-thread side of the smoke solver: ships heat/smoke sources to the worker and swaps volume buffers with it.
import SRC from './fluid.worker.js';
import { VOL } from '../config.js';
const N = VOL.nx * VOL.ny * VOL.nz;

export class Fluid {
  constructor(pipe, fire) {
    this.pipe = pipe;
    this.fire = fire;
    this.acc = 0;
    this.busy = false;
    this.active = false;
    this.time = 0;
    this.ms = 0;
    this.occV = -1;
    this.worker = new Worker(URL.createObjectURL(new Blob([SRC], { type: 'text/javascript' })));
    this.worker.onmessage = (e) => this.receive(e.data);
    this.spare = { tex: new Uint8Array(N * 4), vel: new Int8Array(N * 3) };
    this.live = { tex: pipe.smokeData, vel: new Int8Array(N * 3) };
  }
  tick(dt) {
    this.acc += dt;
    this.time += dt;
    const v = this.pipe.occVersion || 0;
    if (v !== this.occV) {
      this.occV = v;
      const o = new Uint8Array(N),
        s = this.pipe.occData;
      for (let i = 0; i < N; i++) o[i] = s[i * 2];
      this.worker.postMessage({ occ: o }, [o.buffer]);
    }
    if (this.busy || this.acc < 0.055) return;
    const src = this.fire.sources();
    if (!src.length && !this.active) {
      this.acc = 0;
      return;
    }
    const { tex, vel } = this.spare;
    this.spare = null;
    this.busy = true;
    this.worker.postMessage({ dt: Math.min(this.acc, 0.11), src, time: this.time, tex, vel }, [tex.buffer, vel.buffer, src.buffer]);
    this.acc = 0;
  }
  receive({ tex, vel, st, active, ms }) {
    this.spare = this.live;
    this.live = { tex, vel };
    this.busy = false;
    this.active = active;
    this.ms = ms;
    const p = this.pipe;
    p.smokeData = tex;
    p.smoke.image.data = tex;
    p.smoke.needsUpdate = true;
    p.smokeActive = active ? 1 : 0;
    this.fire.gasResult(tex, vel, st);
    this.waiter?.();
  }
  vent(k) {
    this.worker.postMessage({ vent: k });
  }
}
