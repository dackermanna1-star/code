const m = new Map();
export const bus = {
  on(t, f) { (m.get(t) || m.set(t, new Set()).get(t)).add(f); return () => m.get(t).delete(f); },
  emit(t, d) { const s = m.get(t); if (s) for (const f of [...s]) try { f(d); } catch (e) { console.error(e); } },
};
