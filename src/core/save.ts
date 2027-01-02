/** Visit log: progress, favourites and save slots. Falls back to memory when storage is unavailable (private windows, sandboxed frames). */
export interface Place { world: string; pos: [number, number, number]; yaw: number; hour?: number; weather?: string }
export interface Visit {
  place: Place | null;
  /** world id → first visit (ms), last visit (ms), seconds spent */
  visited: Record<string, { first: number; last: number; secs: number }>;
  /** 'world:point' and 'artifact:id' */
  read: string[]; favourites: string[];
  saved: number;
}
export interface Slot { name: string; visit: Visit }
const KEY = 'ttm.visit.v1', SLOTS = 'ttm.slots.v1';
const empty = (): Visit => ({ place: null, visited: {}, read: [], favourites: [], saved: 0 });
const memory: Record<string, string> = {};
const get = (k: string) => { try { return localStorage.getItem(k) ?? memory[k] ?? null; } catch { return memory[k] ?? null; } };
const put = (k: string, v: string) => { memory[k] = v; try { localStorage.setItem(k, v); return true; } catch { return false; } };
const parse = <T,>(s: string | null, d: T): T => { try { return s ? { ...d, ...JSON.parse(s) } : d; } catch { return d; } };

export class Save {
  visit: Visit = parse(get(KEY), empty());
  slots: (Slot | null)[] = [null, null, null];
  private listeners: (() => void)[] = [];
  constructor() { try { const s = JSON.parse(get(SLOTS) ?? '[]'); for (let i = 0; i < 3; i++) this.slots[i] = s[i] ?? null; } catch { /* start fresh */ } }
  onChange(f: () => void) { this.listeners.push(f); }
  private emit() { this.listeners.forEach(f => f()); }
  /** false when the browser refuses storage: progress then lasts only until the page closes */
  autosave(place?: Place) { if (place) this.visit.place = place; this.visit.saved = Date.now(); return put(KEY, JSON.stringify(this.visit)); }
  enter(world: string) { const v = this.visit.visited[world]; const now = Date.now(); this.visit.visited[world] = v ? { ...v, last: now } : { first: now, last: now, secs: 0 }; this.autosave(); this.emit(); return !v; }
  spend(world: string, secs: number) { const v = this.visit.visited[world]; if (v) v.secs += secs; }
  /** returns true the first time */
  read(id: string) { if (this.visit.read.includes(id)) return false; this.visit.read.push(id); this.autosave(); this.emit(); return true; }
  hasRead(id: string) { return this.visit.read.includes(id); }
  toggleFavourite(id: string) { const f = this.visit.favourites; const i = f.indexOf(id); i < 0 ? f.push(id) : f.splice(i, 1); this.autosave(); this.emit(); return i < 0; }
  isFavourite(id: string) { return this.visit.favourites.includes(id); }
  store(i: number, name: string) { this.slots[i] = { name, visit: JSON.parse(JSON.stringify({ ...this.visit, saved: Date.now() })) }; const ok = put(SLOTS, JSON.stringify(this.slots)); this.emit(); return ok; }
  restore(i: number) { const s = this.slots[i]; if (!s) return null; this.visit = { ...empty(), ...JSON.parse(JSON.stringify(s.visit)) }; this.autosave(); this.emit(); return this.visit; }
  clearSlot(i: number) { this.slots[i] = null; put(SLOTS, JSON.stringify(this.slots)); this.emit(); }
  reset() { this.visit = empty(); this.autosave(); this.emit(); }
  /** state handed to the hosting page when it reloads in place */
  snapshot() { return JSON.stringify(this.visit); }
  adopt(s: string) { this.visit = parse(s, empty()); this.emit(); }
}
