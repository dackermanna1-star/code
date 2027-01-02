// Tears a demolished building down to nothing so that a fresh one can be built in the same page.
import { W } from './world.js';
import { AT } from './panels.js';
import { initPhysics, P, marks } from './objects.js';
import { resetInstances } from '../engine/instances.js';
import { resetZones, resetDecals } from './kit.js';
import { doors } from './openings.js';
import { DS, resetDestruction } from '../sim/destruction.js';
import { resetAftermath } from '../sim/aftermath.js';
import { resetBits } from '../sim/debris.js';
import { resetParticles } from '../sim/particles.js';
import { resetFire } from '../sim/fire.js';
import { Rn } from '../engine/renderer.js';
export async function resetWorld() {
  resetFire(); for (const c of DS.chunks) c.mesh?.free(); DS.chunks.clear(); DS.pieces.length = 0; DS.queue.length = 0; DS.slabDirty.clear(); DS.air.length = 0; DS.flash = null; DS.shake = 0; Object.assign(DS.stats, { cells: 0, mass: 0, parts: 0 }); W.dirtyPanels.clear();
  for (const p of W.panels) p.mesh?.free?.(); P.world?.free(); P.ev?.free?.(); doors.length = 0; resetInstances(); resetZones(); resetDecals(); for (const k of ['lamps', 'decals', 'switches', 'ladders']) W[k].length = 0; W.rugs = []; W.cars = []; W.hangers = undefined; resetAftermath(); marks.length = 0; resetDestruction(); AT.x = AT.y = 1; AT.h = 0; AT.data.fill(0); AT.dirty.length = 0; AT.dirty.push([0, 0, AT.N, AT.N]); resetBits(); resetParticles(); Rn.city?.free?.(); Rn.city = Rn.decals = null; await initPhysics();
}
