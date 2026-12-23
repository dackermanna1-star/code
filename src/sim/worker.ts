import RAPIER from '@dimforge/rapier3d-simd-compat';
import { packetBuffers } from '../shared/packets';
import { chooseMap } from '../world/maps';
import type { SimIn, SimOut, StepMsg } from './protocol';
import { rehearse, Simulation } from './sim';

const post = (m: SimOut, tr: Transferable[] = []): void => (self as unknown as Worker).postMessage(m, tr);
let sim: Simulation | null = null,
  setup: Extract<SimIn, { t: 'init' }> | null = null,
  god = false;
const early: SimIn[] = [];

function buffers(m: StepMsg): Transferable[] {
  const t: Transferable[] = [];
  for (const a of [m.bodies, m.player, m.proj, m.gone, m.lost, m.lostAt, m.look, m.puffs, m.fires, m.cloth])
    if (a) t.push(a.buffer);
  if (m.born) t.push(...packetBuffers(m.born));
  return t;
}
function start(): void {
  const t0 = performance.now();
  sim?.dispose();
  sim = new Simulation(chooseMap(setup!.map), setup!.props, setup!.structure, setup!.quality);
  sim.player.invulnerable = god;
  post({ t: 'ready', ms: performance.now() - t0, cloth: sim.layout });
  const m = sim.message();
  m.cloth = sim.cloths.write(true);
  post(m, buffers(m));
}
self.onmessage = async (ev: MessageEvent<SimIn>): Promise<void> => {
  const m = ev.data;
  if (m.t === 'init') {
    setup = m;
    await RAPIER.init();
    rehearse(chooseMap(m.map), m.props, m.structure, m.quality);
    start();
    for (const x of early.splice(0)) sim!.handle(x);
    return;
  }
  if (!sim) {
    if (m.t !== 'tick') early.push(m);
    return;
  }
  if (m.t === 'reset') {
    start();
    return;
  }
  if (m.t === 'quality') setup!.quality = m.quality;
  if (m.t === 'godmode') god = m.on;
  if (m.t !== 'tick') {
    sim.handle(m);
    return;
  }
  const out = sim.tick(m.dt, m.scale, m.move);
  if (out) post(out, buffers(out));
  else post({ t: 'idle' });
};
