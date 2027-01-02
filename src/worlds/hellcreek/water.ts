/** River (one shared mirror), the abandoned channel and the last puddle in the swale. */
import type { Stage } from '../../core/Stage.ts';
import type { Water, WaterDef } from '../../render/Water.ts';
import { height, offset, OXBOW_Y, PUDDLE_Y, RIVER_Y } from './site.ts';

export function buildWater(s: Stage) {
  const river: Water[] = [];
  const reach = (d: Partial<WaterDef> & { rect: [number, number, number, number] }) => {
    const w = s.addWater({ y: RIVER_Y, color: '#6f5f43', clarity: 0.34, wave: 0.62, scale: 0.024, foam: 0.12, shade: '#27301c', evidence: 'B', bed: (x, z) => Math.abs(offset(x, z)) < 45 ? height(x, z) : 9, ...d, mirror: !river.length });
    if (river.length) { (w as any).wantMirror = (river[0] as any).wantMirror; s.mirrors[0].hide.push(w.mesh); } river.push(w); return w;
  };
  reach({ rect: [-96, -152, 186, -38], step: 1.5, flow: [0.34, 0.03] });
  reach({ rect: [-330, -100, -96, 190], step: 3, flow: [0.22, -0.28], bed: (x, z) => x < -95 && Math.abs(offset(x, z)) < 45 ? height(x, z) : 9 });
  reach({ rect: [186, -110, 460, 60], step: 4, flow: [0.32, 0.1] });
  reach({ rect: [-1900, 120, -330, 680], step: 12, flow: [0.3, -0.1] }); reach({ rect: [460, -40, 2300, 460], step: 12, flow: [0.3, 0.1] });
  // still, tannin-dark; its banks and trees hide most of the sky
  const ox = s.addWater({ y: OXBOW_Y, rect: [-118, 44, 148, 128], step: 1.1, color: '#1d1a10', clarity: 0.42, wave: 0.07, scale: 0.02, foam: 0, shade: '#2a3318', evidence: 'B', bed: (x, z) => z > 46 ? height(x, z) : 9 });
  s.addWater({ y: PUDDLE_Y, rect: [-12, -41, 1, -31.5], step: 0.3, color: '#6b614d', clarity: 0.16, wave: 0.07, scale: 0.05, foam: 0, shade: '#5b6650', evidence: 'B' });
  // behind the scroll ridge the river is a sliver at most: skip its mirror there (it would redraw the whole valley)
  const cull = s.cull.bind(s); let every = 2; s.cull = cam => { cull(cam); const m = s.mirrors[0]?.m; if (!m) return; const near = offset(cam.position.x, cam.position.z) < 72; for (const w of river) w.mat.uniforms.uMirOn.value = near && w.mirror ? 1 : 0; if (!near) { if (m.every < 1e8) every = m.every; m.every = 1e9; } else if (m.every >= 1e8) m.every = every; };
  return { river, ox };
}
