// Persistent state. A write-behind cache over localStorage; falls back to memory if storage is unavailable.
const P = 'n04:';
const mem = new Map();
const dirty = new Set();
let timer = 0, ls = null;
try { ls = window.localStorage; ls.setItem(P + '_', '1'); ls.removeItem(P + '_'); } catch { ls = null; }

function flush() {
  clearTimeout(timer); timer = 0;
  if (ls) for (const k of dirty) {
    try { const v = mem.get(k); if (v === undefined) ls.removeItem(P + k); else ls.setItem(P + k, JSON.stringify(v)); }
    catch (e) { console.warn('store: could not save', k, e.name); }
  }
  dirty.clear();
}
const touch = k => { dirty.add(k); if (!timer) timer = setTimeout(flush, 350); };
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => document.hidden && flush());

export const store = {
  get(k, d) {
    if (!mem.has(k)) {
      let v;
      try { const s = ls && ls.getItem(P + k); if (s != null) v = JSON.parse(s); } catch { /* corrupt entry: use default */ }
      mem.set(k, v);
    }
    const v = mem.get(k);
    return v === undefined ? d : v;
  },
  set(k, v) { mem.set(k, v); touch(k); return v; },
  update(k, fn, d) { const cur = this.get(k, d); const r = fn(cur); return this.set(k, r === undefined ? cur : r); },
  del(k) { mem.set(k, undefined); touch(k); },
  wipe() {
    if (ls) Object.keys(ls).filter(k => k.startsWith(P)).forEach(k => ls.removeItem(k));
    mem.clear(); dirty.clear(); clearTimeout(timer); timer = 0;
  },
  persistent: !!ls, flush,
};
