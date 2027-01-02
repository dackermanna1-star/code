// Generator entry points, used by the worker and (as a fallback) directly on the main thread.
import { layout, setSeed, setRev } from './layout.js';
import { buildMesh } from './mesh.js';
import { bake } from './bake.js';
const st = { lights: new Map(), carves: [] }, built = new Map();
export function handle(m) {
  if (m.type === 'seed') { setSeed(m.seed); st.lights.clear(); st.carves.length = 0; built.clear(); return null; }
  if (m.type === 'state') { for (const [k, v] of m.lights || []) st.lights.set(k, v); if (m.carves) st.carves.push(...m.carves); return null; }
  const key = m.i + ',' + m.k;
  if (m.type === 'gen') {
    setRev(m.i, m.k, m.rev | 0);
    const s = layout(m.i, m.k, m.mut | 0), mesh = buildMesh(s); built.set(key, { s, mesh, rev: m.rev | 0 }); if (built.size > 24) built.delete(built.keys().next().value);
    const b = bake(s, mesh, st);
    return { type: 'gen', i: m.i, k: m.k, rev: m.rev | 0, layout: s, mesh: { verts: mesh.verts, groups: mesh.groups, ranges: mesh.ranges }, bake: b };
  }
  if (m.type === 'bake') {
    let e = built.get(key); if (!e || e.rev !== (m.rev | 0)) { setRev(m.i, m.k, m.rev | 0); const s = layout(m.i, m.k, m.mut | 0); e = { s, mesh: buildMesh(s), rev: m.rev | 0 }; built.set(key, e); }
    return { type: 'bake', i: m.i, k: m.k, rev: m.rev | 0, bake: bake(e.s, e.mesh, st) };
  }
}
export function transfers(r) { const t = []; if (!r) return t; const b = r.bake; t.push(b.lm.buffer, b.dir.buffer, b.sdf.buffer, b.probes.a.buffer, b.probes.b.buffer); return t; }
