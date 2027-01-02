// The (simulated) line to the outside world.
import { store } from '../core/store.js';
import { bus } from '../core/bus.js';
import { rnd } from '../core/dom.js';
export const net = {
  mode: store.get('net.mode', 'dialup'), // dialup | dsl | instant
  online: store.get('net.mode', 'dialup') !== 'dialup', since: 0, bytes: 0,
  setMode(m) { this.mode = store.set('net.mode', m); if (m !== 'dialup' && !this.online) this.connect(); bus.emit('net', this); },
  connect() { this.online = true; this.since = Date.now(); bus.emit('net', this); },
  disconnect() { this.online = false; bus.emit('net', this); },
  latency(k = 1) { return this.mode === 'dialup' ? rnd(260, 620) * k : this.mode === 'dsl' ? rnd(60, 130) * k : 0; },
  /** Apparent KB/s for the download dialog. Sped up, because you have things to do. */
  rate() { return this.mode === 'dialup' ? rnd(4.1, 5.4) : this.mode === 'dsl' ? rnd(88, 132) : 9000; },
};
