// What money buys between waves.
import { GUNS, ATTACH, UPGRADES, Gun } from '../player/arsenal.js';

export const PERKS = {
  kevlar: { name: 'Kevlar Weave', max: 3, price: [700, 500], desc: '+25 maximum armor' }, trauma: { name: 'Trauma Training', max: 3, price: [800, 600], desc: '+20 maximum health' },
  quick: { name: 'Quick Hands', max: 2, price: [900, 700], desc: '+12 % reload, swap and healing speed' }, marathon: { name: 'Marathon', max: 2, price: [600, 500], desc: '+8 % movement speed' },
  scavenger: { name: 'Scavenger', max: 2, price: [500, 600], desc: '+40 % ammunition found' }, bandolier: { name: 'Bandolier', max: 2, price: [600, 600], desc: '+1 grenade carried' },
  medic: { name: 'Field Medic', max: 2, price: [600, 600], desc: '+1 medkit carried' }, wind: { name: 'Second Wind', max: 2, price: [700, 700], desc: '+3 HP/s when unhurt for 6 s' },
};
export const BOOSTS = { hollow: { name: 'Hollow Points', price: 650, desc: '+25 % damage for the next wave' }, adrenaline: { name: 'Adrenaline', price: 450, desc: '+15 % speed, steadier hands for the next wave' }, overplate: { name: 'Overplate', price: 500, desc: '+50 armor beyond the maximum' } };
export const MERC = { price: 1800, name: 'Contractor', desc: 'A rifleman who fights beside you, takes cover, and can be revived.' };

export class Shop {
  constructor(G) { this.g = G; G.shop = this; }
  get cash() { return this.g.run.cash; }
  get lvl() { return this.g.run ? this.g.run.priceK : 1; }
  perkPrice(k) { const p = PERKS[k], n = this.g.perk(k); return n >= p.max ? 0 : p.price[0] + p.price[1] * n; }
  buy(price, fn) { const R = this.g.run; if (R.cash < price) { this.g.emit('ui', 'ui_no'); return false; } if (fn() === false) { this.g.emit('ui', 'ui_no'); return false; } R.cash -= price; this.g.emit('ui', ['buy', 0.8]); R.changed(); return true; }
  ammoCost(g) { const n = Math.min(g.maxReserve - g.reserve, g.def.mag * (g.def.mag < 10 ? 4 : 3)); return [n, Math.max(0, Math.ceil(n * g.ammoPrice))]; }
  // every line on a page: {id, kind, name, sub, price, state: 'ok'|'own'|'max'|'poor', buy}
  page(tab) {
    const G = this.g, W = G.weapons, P = G.player, R = G.run, out = [], add = (o) => { o.state = o.state || (R.cash < o.price ? 'poor' : 'ok'); out.push(o); };
    if (tab === 'arms') for (const id in GUNS) { const d = GUNS[id], own = W.guns.find((g) => g.id === id); if (own) { const [n, c] = this.ammoCost(own); add({ id, kind: 'gun', icon: id, name: d.name, sub: `${own.ammo} / ${own.reserve} · ${d.cls}`, tag: 'OWNED', price: c, act: n > 0 ? `+${n} ROUNDS` : 'FULL', state: n > 0 ? undefined : 'max', gun: d, buy: () => this.buy(c, () => { own.reserve += n; }) }); } else add({ id, kind: 'gun', icon: id, name: d.name, sub: d.cls, price: d.price, act: 'BUY', gun: d, buy: () => this.buy(d.price, () => { this.replaced = null; W.give(id); if (W.dropped) { const o = W.dropped; W.dropped = null; G.loot.lay(o, P.x, P.z); } }) }); }
    if (tab === 'mods') for (const g of W.guns) {
      for (const k of g.def.att) { const a = ATTACH[k], has = g.att.has(k); add({ id: g.id + k, kind: 'mod', icon: g.id, group: g.def.name, name: a.name, sub: a.desc, price: has ? 0 : a.price, act: has ? 'FITTED' : 'FIT', state: has ? 'max' : undefined, buy: () => this.buy(a.price, () => { g.att.add(k); if (W.cur === g) G.vm.dress(g); }) }); }
      for (const k in UPGRADES) { const u = UPGRADES[k], n = g.up[k], c = u.base + u.step * n, full = n >= u.max; add({ id: g.id + k, kind: 'mod', icon: g.id, group: g.def.name, name: u.name, sub: u.desc, pips: [n, u.max], price: full ? 0 : c, act: full ? 'MAX' : 'UPGRADE', state: full ? 'max' : undefined, buy: () => this.buy(c, () => { g.up[k]++; }) }); }
    }
    if (tab === 'gear') {
      const sup = (id, name, sub, price, ok, fn, act = 'BUY') => add({ id, kind: 'gear', name, sub, price, act: ok ? act : 'FULL', state: ok ? undefined : 'max', buy: () => this.buy(price, fn) }); let n = 0, c = 0; for (const g of W.guns) { const [a, b] = this.ammoCost(g); n += a; c += b; } sup('ammo', 'Resupply', 'Three magazines for every weapon you carry', Math.ceil(c * 0.9), n > 0, () => { for (const g of W.guns) g.reserve += this.ammoCost(g)[0]; });
      sup('frag', 'Fragmentation Grenade', `${W.frags} / ${W.maxFrags} carried`, 250, W.frags < W.maxFrags, () => { W.frags++; }); sup('kit', 'Medkit', `${W.kits} / ${W.maxKits} carried`, 300, W.kits < W.maxKits, () => { W.kits++; }); sup('plate', 'Armor Plate', `+50 armor · ${Math.round(P.armor)} / ${P.maxArmor}`, 300, P.armor < P.maxArmor - 1, () => { P.armor = Math.min(P.maxArmor, P.armor + 50); }); sup('heal', 'Treat Wounds', `Back to full health · ${Math.ceil(P.hp)} / ${P.maxHp}`, 250, P.hp < P.maxHp - 1, () => { P.hp = P.maxHp; });
      for (const k in BOOSTS) { const b = BOOSTS[k], on = R.next[k]; sup(k, b.name, b.desc, b.price, !on, () => { if (k === 'overplate') P.armor = P.maxArmor + 50; R.next[k] = 1; }, on ? 'ACTIVE' : 'BUY'); } const m = R.merc; sup('merc', MERC.name, m ? 'Already on your side' : MERC.desc, MERC.price, !m, () => R.hire(), 'HIRE');
    }
    if (tab === 'perks') for (const k in PERKS) { const p = PERKS[k], n = G.perk(k), full = n >= p.max; add({ id: k, kind: 'perk', name: p.name, sub: p.desc, pips: [n, p.max], price: this.perkPrice(k), act: full ? 'MAX' : 'LEARN', state: full ? 'max' : undefined, buy: () => this.buy(this.perkPrice(k), () => { G.perks[k] = n + 1; R.applyPerks(k); }) }); }
    return out;
  }
}
export { Gun };
