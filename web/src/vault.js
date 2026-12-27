// What has been destroyed stays destroyed: one record in the browser's own database, read back the next time the city opens.
const open = () => new Promise((ok, no) => { const q = indexedDB.open('tokyo', 1); q.onupgradeneeded = () => q.result.createObjectStore('ruin'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const run = async (mode, f) => { const db = await open(); try { return await new Promise((ok, no) => { const t = db.transaction('ruin', mode), q = f(t.objectStore('ruin')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } };
export class Vault {
  constructor(o) { Object.assign(this, o); this.t = 0; this.due = false; this.ok = true; this.was = 0; this.havoc.onSave = m => this.write(m); }
  async read() { try { const d = await run('readonly', s => s.get('now')); return d && d.v === 1 ? d : null; } catch { this.ok = false; return null; } }
  update(dt) { const H = this.havoc; if (H.stir !== this.was) { this.was = H.stir; this.due = true; } this.t += dt; if (!this.due || !this.ok || this.t < 9 || !H.w || !H.ready || H.busy || this.busy) return; this.t = 0; this.due = false; this.busy = true; H.w.postMessage({ t: 'save' }); }
  async write(m) { const H = this.havoc, M = this.may, d = { v: 1, at: Date.now(), s: m.s, pits: m.pits, pile: m.pile, clus: m.clus, ax: H.ax, az: H.az, scars: [...H.scars], litter: [...H.litter].map(([k, b]) => [k, b.a.slice(0, b.n * 12), b.lo, b.hi]), props: [...H.offs].map(([k, s]) => [k, [...s]]), nukes: this.nuke.save(), wrecks: M.wrecks.filter(c => c.T && c.bodyAt).slice(-90).map(c => ({ id: c.id, k: c.k, x: c.x, y: c.y, z: c.z, yaw: c.yaw, bodyAt: c.bodyAt, bodyQ: c.bodyQ, hurt: c.hurt, dm: c.dm, hp: c.hp, col: c.col })) }; try { await run('readwrite', s => s.put(d, 'now')); this.kept = d.at; } catch { this.ok = false; } this.busy = false; }
  load(d) { this.havoc.load(d); this.nuke.load(d.nukes); for (const w of d.wrecks || []) this.may.lay(w); this.was = this.havoc.stir; }
  async wipe() { this.due = false; this.t = 0; this.was = this.havoc.stir; try { await run('readwrite', s => s.delete('now')); } catch { /* nothing kept */ } }
}
