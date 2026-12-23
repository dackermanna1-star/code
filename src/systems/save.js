// One saved shift in local storage, written at every story beat; endings are remembered separately.
import { bus } from '../core/events.js';
const K = 'nightshift.save', E = 'nightshift.endings';
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
let mem = null;
export class Save {
  constructor(g) { this.g = g; this.stamp = ''; }
  peek() { const s = mem || get(K); return s?.v === 1 ? s : null; }
  endings() { return get(E) || []; }
  ending(n) { const l = this.endings(); if (!l.includes(n)) put(E, [...l, n]); mem = null; try { localStorage.removeItem(K); } catch { /* blocked */ } }
  write(manual) { const g = this.g; if (g.ending || g.failing || !g.flags.punched) return; const s = this.last; if (manual && s) { put(K, s); mem = s; this.stamp = s.time; return; } const d = { v: 1, time: g.clock.text(), i: g.story.i, min: g.clock.min, flags: { ...g.flags }, evidence: [...g.evidence], read: [...g.docs.read], pocket: [...g.inv.pocket.values()], tasks: g.tasks.save(), thoughts: g.story.thoughts, stock: g.stock.slots.map(q => q.count).join(''), coffee: { ...g.coffee }, cans: g.chores.cans.map(c => +c.full), till: g.checkout.till, stats: g.stats, weather: g.weather.name, wet: g.weather.wet, back: g.world.doors.door_back.locked, used: g.horror.used, radio: g.radio.on, key: !g.world.doors.deskdrawer.locked }; this.last = JSON.parse(JSON.stringify(d)); mem = this.last; put(K, this.last); this.stamp = d.time; bus.emit('saved'); }
  apply(s) {
    const g = this.g; Object.assign(g.flags, s.flags); s.evidence.forEach(e => g.evidence.add(e)); s.read.forEach(e => g.docs.read.add(e)); s.pocket.forEach(p => g.inv.pocket.set(p.id, p)); g.story.i = s.i; g.story.thoughts = [...s.thoughts]; g.clock.min = s.min; g.stock.slots.forEach((q, i) => g.stock.setCount(q, +s.stock[i])); Object.assign(g.coffee, s.coffee, { brewing: 0 }); g.chores.cans.forEach((c, i) => { c.full = !!s.cans[i]; c.bag.visible = c.full; }); g.checkout.till = { ...s.till }; Object.assign(g.stats, s.stats); g.weather.set(s.weather, true); g.weather.wet = s.wet; g.world.doors.door_back.locked = s.back; g.horror.used = { ...s.used }; g.radio.on = s.radio; g.chores.radio = s.radio ? 1 : 0; if (s.key) { g.world.doors.deskdrawer.locked = false; g.world.setDoor('deskdrawer', true, { silent: true }); }
    const keep = s.tasks; g.tasks.load(keep.filter(t => t.done)); for (const t of keep.filter(t => !t.done)) { if (['mop', 'mop2', 'windows', 'litter', 'trash'].includes(t.id)) g.story.job(t.id, true); else g.tasks.list.push({ ...t }); } bus.emit('tasks'); this.last = s; mem = s;
  }
}
