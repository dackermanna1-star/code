// Weapons, attachments, upgrades and what they cost.
const D = Math.PI / 180;
// vm: how the gun moves in the hands (metres, radians). rec: how the view climbs (radians).
export const GUNS = {
  p9: { name: 'P9 Service Pistol', short: 'P9', cls: 'Sidearm', rig: 'pistol', slot: 'side', price: 0, mag: 15, reserve: 45, max: 120, rpm: 420, auto: false, dmg: 29, fall: [14, 38, 0.55], pen: 0.35, vel: 380, hip: 0.95, ads: 0.10, adsTime: 0.16, move: 1, zoom: 1.12, rec: { up: 0.020, side: 0.007, pat: 'pistol' }, vm: { back: 0.017, up: 0.105, side: 0.016, roll: 0.03, flash: 0.8, heat: 0.03 }, cal: '9mm', snd: 'p9', att: ['suppressor', 'laser', 'reddot'], desc: 'Never jams, never argues. Unlimited patience, limited magazine.' },
  kv9: { name: 'KV-9 Submachine Gun', short: 'KV-9', cls: 'SMG', rig: 'smg', slot: 'main', price: 1400, mag: 30, reserve: 120, max: 300, rpm: 900, auto: true, dmg: 23, fall: [12, 34, 0.5], pen: 0.3, vel: 390, hip: 1.05, ads: 0.24, adsTime: 0.16, move: 1, zoom: 1.18, rec: { up: 0.0080, side: 0.0070, pat: 'smg' }, vm: { back: 0.010, up: 0.022, side: 0.016, roll: 0.022, flash: 0.75, heat: 0.05 }, cal: '9mm', snd: 'kv9', att: ['suppressor', 'laser', 'reddot', 'extmag', 'grip'], desc: 'Fifteen rounds a second. Made for corridors.' },
  mp5: { name: 'MP5 Submachine Gun', short: 'MP5', cls: 'SMG', rig: 'mp5', slot: 'main', price: 1900, mag: 30, reserve: 120, max: 300, rpm: 800, auto: true, dmg: 26, fall: [14, 40, 0.55], pen: 0.32, vel: 400, hip: 0.85, ads: 0.17, adsTime: 0.14, move: 1, zoom: 1.2, rec: { up: 0.0062, side: 0.0046, pat: 'smg' }, vm: { back: 0.009, up: 0.017, side: 0.011, roll: 0.018, flash: 0.7, heat: 0.05 }, cal: '9mm', snd: 'mp5', att: ['suppressor', 'laser', 'reddot', 'extmag', 'grip'], desc: 'Roller-delayed and unhurried. Laser-straight in short bursts.' },
  m870: { name: 'M870 Pump Shotgun', short: 'M870', cls: 'Shotgun', rig: 'remington', slot: 'main', price: 1600, mag: 6, reserve: 30, max: 60, rpm: 75, auto: false, pump: true, shells: true, dmg: 17, pellets: 9, cone: 2.1, fall: [7, 22, 0.25], pen: 0.12, vel: 390, hip: 0.6, ads: 0.1, adsTime: 0.2, move: 0.96, zoom: 1.12, rec: { up: 0.062, side: 0.016, pat: 'shotgun' }, vm: { back: 0.046, up: 0.125, side: 0.022, roll: 0.05, flash: 1.35, heat: 0.12 }, cal: '12ga', snd: 'm870', att: ['suppressor', 'laser', 'grip'], desc: 'Nine pellets of 00 buckshot. Opens doors, walls and arguments.' },
  ak74: { name: 'AK-74M Assault Rifle', short: 'AK-74M', cls: 'Rifle', rig: 'ak74', slot: 'main', price: 2600, mag: 30, reserve: 120, max: 270, rpm: 650, auto: true, dmg: 36, fall: [26, 60, 0.7], pen: 0.72, vel: 880, hip: 1.0, ads: 0.11, adsTime: 0.22, move: 0.95, zoom: 1.28, rec: { up: 0.0118, side: 0.0080, pat: 'rifle' }, vm: { back: 0.018, up: 0.030, side: 0.018, roll: 0.030, flash: 1.0, heat: 0.06 }, cal: '545', snd: 'ak74', att: ['suppressor', 'laser', 'reddot', 'extmag', 'grip'], desc: 'Hits like a door. Climbs like one too.' },
  saiga: { name: 'Saiga-12 Shotgun', short: 'Saiga-12', cls: 'Shotgun', rig: 'saiga', slot: 'main', price: 3000, mag: 8, reserve: 32, max: 64, rpm: 280, auto: false, dmg: 13, pellets: 9, cone: 2.7, fall: [6, 20, 0.22], pen: 0.12, vel: 390, hip: 0.7, ads: 0.14, adsTime: 0.22, move: 0.94, zoom: 1.12, rec: { up: 0.048, side: 0.018, pat: 'shotgun' }, vm: { back: 0.036, up: 0.090, side: 0.024, roll: 0.045, flash: 1.3, heat: 0.12 }, cal: '12ga', snd: 'saiga', att: ['suppressor', 'laser', 'reddot', 'extmag', 'grip'], desc: 'Eight shells as fast as you can stand it.' },
  acr: { name: 'ACR Carbine', short: 'ACR', cls: 'Rifle', rig: 'acr', slot: 'main', price: 3600, mag: 30, reserve: 150, max: 300, rpm: 760, auto: true, dmg: 32, fall: [26, 60, 0.7], pen: 0.66, vel: 900, hip: 0.9, ads: 0.08, adsTime: 0.2, move: 0.96, zoom: 1.3, rec: { up: 0.0090, side: 0.0056, pat: 'rifle' }, vm: { back: 0.014, up: 0.024, side: 0.014, roll: 0.022, flash: 0.95, heat: 0.06 }, cal: '556', snd: 'acr', att: ['suppressor', 'laser', 'reddot', 'extmag', 'grip'], fixed: ['reddot'], desc: 'Holographic sight as standard. The professional choice.' },
  rpk: { name: 'RPK-74 Light Machine Gun', short: 'RPK', cls: 'LMG', rig: 'ak74', slot: 'main', price: 5200, mag: 75, reserve: 150, max: 450, rpm: 600, auto: true, drum: true, reloadK: 1.45, dmg: 37, fall: [30, 70, 0.72], pen: 0.76, vel: 960, hip: 1.35, ads: 0.17, adsTime: 0.32, move: 0.86, zoom: 1.25, rec: { up: 0.0100, side: 0.0092, pat: 'lmg' }, vm: { back: 0.015, up: 0.026, side: 0.020, roll: 0.028, flash: 1.05, heat: 0.05 }, cal: '545', snd: 'rpk', att: ['suppressor', 'laser', 'grip'], desc: 'Seventy-five reasons to stay behind cover.' },
  sr10: { name: 'M24 Bolt-Action Rifle', short: 'M24', cls: 'Marksman', rig: 'acr', mount: 'm24', slot: 'main', price: 4200, mag: 5, reserve: 30, max: 60, rpm: 48, auto: false, bolt: 0.95, dmg: 165, fall: [60, 120, 0.8], pen: 0.92, vel: 850, hip: 4, ads: 0.02, adsTime: 0.3, move: 0.9, zoom: 4, scope: 4, rec: { up: 0.050, side: 0.010, pat: 'sniper' }, vm: { back: 0.050, up: 0.105, side: 0.014, roll: 0.035, flash: 1.3, heat: 0.10 }, cal: '762', snd: 'sr10', att: ['suppressor', 'extmag'], desc: 'One clean shot ends any argument.' },
  whisper: { name: 'Whisper .338', short: 'Whisper', cls: 'Marksman', rig: 'acr', mount: 'm24', slot: 'main', price: 7000, mag: 5, reserve: 25, max: 40, rpm: 52, auto: false, bolt: 0.85, dmg: 330, fall: [80, 160, 0.9], pen: 1.6, vel: 900, hip: 5, ads: 0.015, adsTime: 0.34, move: 0.88, zoom: 5, scope: 5, rec: { up: 0.066, side: 0.013, pat: 'sniper' }, vm: { back: 0.058, up: 0.115, side: 0.018, roll: 0.04, flash: 0.4, heat: 0.10 }, cal: '338', snd: 'whisper', att: ['suppressor', 'extmag'], fixed: ['suppressor'], desc: 'Goes through walls. Nobody hears about it.' },
};
export const ATTACH = {
  suppressor: { name: 'Suppressor', price: 900, desc: 'No flash, a cough instead of a crack. Enemies lose track of you.' },
  laser: { name: 'Laser', price: 750, desc: '-30 % hip-fire spread.' }, extmag: { name: 'Extended Mag', price: 800, desc: '+50 % magazine.' },
  grip: { name: 'Foregrip', price: 700, desc: '-20 % recoil.' }, reddot: { name: 'Red Dot', price: 600, desc: 'Clean sight picture, faster on target.' },
};
export const UPGRADES = {
  damage: { name: 'Hot Loads', base: 700, step: 650, max: 3, desc: '+12 % damage' }, mag: { name: 'Mag Well', base: 500, step: 450, max: 3, desc: '+20 % magazine, +15 % reserve' },
  reload: { name: 'Speed Reload', base: 450, step: 400, max: 3, desc: '+14 % reload speed' }, handling: { name: 'Recoil Control', base: 550, step: 500, max: 3, desc: '-14 % recoil, +12 % aim speed' },
};
export const AMMO_PRICE = { Sidearm: 1.5, SMG: 1.6, Rifle: 2.6, LMG: 2.6, Shotgun: 7, Marksman: 10 };
export const DEG = D;

let uid = 1;
export class Gun {
  constructor(id) { this.id = id; this.uid = uid++; const d = (this.def = GUNS[id]); this.att = new Set(d.fixed || []); this.up = { damage: 0, mag: 0, reload: 0, handling: 0 }; this.ammo = this.magSize; this.reserve = d.reserve; this.chambered = true; }
  get magSize() { return Math.round(this.def.mag * (this.att.has('extmag') ? 1.5 : 1) * (1 + 0.2 * this.up.mag)); }
  get maxReserve() { return Math.round(this.def.max * (1 + 0.15 * this.up.mag)); }
  get dmg() { return this.def.dmg * (1 + 0.12 * this.up.damage); }
  get quiet() { return this.att.has('suppressor'); }
  get recoilK() { return (1 - 0.14 * this.up.handling) * (this.att.has('grip') ? 0.8 : 1) * (this.quiet ? 0.93 : 1); }
  get hipK() { return this.att.has('laser') ? 0.7 : 1; }
  get adsTime() { return this.def.adsTime / (1 + 0.12 * this.up.handling) / (this.att.has('reddot') ? 1.1 : 1); }
  get ammoPrice() { return this.id === 'whisper' ? 22 : AMMO_PRICE[this.def.cls]; }
  save() { return { id: this.id, att: [...this.att], up: this.up, ammo: this.ammo, reserve: this.reserve }; }
  static load(s) { const g = new Gun(s.id); g.att = new Set(s.att); g.up = s.up; g.ammo = s.ammo; g.reserve = s.reserve; return g; }
}
