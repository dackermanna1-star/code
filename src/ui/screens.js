// Everything around the game: first screen, menus, settings, loading, the quartermaster, the end of a run.
import CREDITS from '../../CREDITS.md';
import { settings, saveSettings, store } from '../core/settings.js';
import { assets } from '../core/assets.js';
import { clamp } from '../core/math.js';
import { DIFF, ORDER } from '../game/run.js';
import { GUNS } from '../player/arsenal.js';
import { THEMES } from '../world/themes.js';
import { el, txt, money, esc } from './dom.js';

const LORE = {
  lobby: 'Do not count the rooms. Somebody always comes up one short.', hotel: 'The radio in the ballroom has no cord. Do not dance.', pool: 'The water is clean, warm and knee-deep almost everywhere. Remember the word almost.',
  warehouse: 'Deliveries arrive at night. Nobody has ever met a driver.', pipes: 'If the steam stops, so should you. Something is holding the valve.', office: 'Your desk is ready. Your name is already on it.', finale: 'When the siren starts, do not stop to look behind you.',
};
const DIFFS = { easy: 'More money, softer hits. For the first walk through.', normal: 'The way it was meant to be survived.', hard: 'They shoot straighter and push harder.', nightmare: 'Two mistakes. Perhaps.' };
const SET = [
  ['PICTURE', [['Quality', 'quality', ['low', 'medium', 'high', 'ultra']], ['Dynamic resolution', 'dynamic', 'bool'], ['Limit to 60 frames', 'cap', 'bool'], ['Field of view', 'fov', [70, 110, 1], (v) => v + '°'], ['Body camera effect', 'bodycam', [0, 1, 0.05], (v) => Math.round(v * 100) + ' %'], ['Blood and wounds', 'gore', 'bool'], ['Frame counter', 'fps', 'bool']]],
  ['CONTROLS', [['Mouse sensitivity', 'sens', [0.1, 4, 0.05], (v) => (+v).toFixed(2)], ['Invert vertical look', 'invert', 'bool'], ['Aim', 'toggleAds', [['Hold', false], ['Toggle', true]]], ['Crouch', 'toggleCrouch', [['Hold', false], ['Toggle', true]]], ['Lean', 'toggleLean', [['Hold', false], ['Toggle', true]]]]],
  ['SOUND', [['Volume', 'volume', [0, 1, 0.05], (v) => Math.round(v * 100) + ' %'], ['Music', 'music', [0, 1, 0.05], (v) => Math.round(v * 100) + ' %'], ['Voices', 'voice', [0, 1, 0.05], (v) => Math.round(v * 100) + ' %'], ['Subtitles', 'subtitles', 'bool']]],
  ['DISPLAY', [['Crosshair', 'crosshair', 'bool'], ['Map', 'minimap', 'bool'], ['Head movement', 'bob', [0, 1.5, 0.1], (v) => Math.round(v * 100) + ' %'], ['Camera shake', 'shake', [0, 1.5, 0.1], (v) => Math.round(v * 100) + ' %']]],
];
const KEYS = [['Move', 'W A S D'], ['Sprint, hold breath', 'SHIFT'], ['Crouch, slide', 'C|CTRL'], ['Jump, climb', 'SPACE'], ['Lean', 'Q|E'], ['Aim', 'RIGHT MOUSE|Z'], ['Fire', 'LEFT MOUSE'], ['Reload', 'R'], ['Weapons', '1|2|3'], ['Last weapon', 'X'], ['Next weapon', 'WHEEL'], ['Inspect weapon', 'V'], ['Weapon light', 'T'], ['Grenade', 'G'], ['Medkit', 'H'], ['Use, kick, revive', 'F'], ['Quartermaster', 'B'], ['Next wave now', 'N'], ['Pause', 'ESC']];
const FLOORS = { lobby: 'Yellow rooms, buzzing light. Scavengers with bad aim.', hotel: 'Long corridors, locked rooms, thin walls.', pool: 'Warm water, white tile, nowhere to be dry.', warehouse: 'Racks to the ceiling and long lines of fire.', pipes: 'Steam, dark and very little room.', office: 'The staff never went home.' };
const CASH = [0, 1000, 5000, 10000, 25000, 50000, 100000];
const TABS = [['arms', 'Weapons'], ['mods', 'Fittings'], ['gear', 'Supplies'], ['perks', 'Training']];
const md = (s) => { let out = ''; for (let l of s.split('\n')) { l = esc(l.trim()).replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').replace(/`(.+?)`/g, '$1'); if (l.startsWith('# ') || !l) out += '\n'; else if (l.startsWith('## ')) out += `\n<h4>${l.slice(3)}</h4>\n`; else if (l.startsWith('- ')) out += `\n${l.slice(2)} `; else out += l + ' '; } return out.split('\n').map((p) => p.trim()).filter(Boolean).map((p) => (p.startsWith('<h4>') ? p : `<p>${p}</p>`)).join(''); };

export class Screens {
  constructor(G, root, app) {
    this.g = G; this.app = app; this.root = el('div', '', '', root); this.root.id = 'ui'; this.name = ''; this.sel = 0; this.back = null; this.tab = 'arms'; const s = document.createElement('canvas'); s.width = s.height = 128; const c = s.getContext('2d'), d = c.createImageData(128, 128); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); this.snow = s.toDataURL();
    addEventListener('keydown', (e) => this.key(e)); this.root.addEventListener('mousemove', (e) => { const b = e.target.closest('button'); if (b && this.items) { const i = this.items.indexOf(b); if (i >= 0 && i !== this.sel) this.pick(i, false); } }); this.icons = {};
  }
  get open() { return !!this.name; }
  sound(n, g = 0.6) { this.g.emit('ui', [n, g]); }
  show(name, html, cls = '') { this.name = name; this.root.className = 'on ' + cls; this.root.innerHTML = `<div class="veil"></div>${html}`; this.items = null; }
  close() { this.name = ''; this.root.className = ''; this.root.innerHTML = ''; this.items = null; this.back = null; }
  // buttons answer to the mouse, the arrow keys and Enter alike
  bind(list, start = 0) { this.items = list.map(([b, fn]) => { b.onclick = (e) => { e.stopPropagation(); this.sound('ui_ok', 0.55); fn(b); }; return b; }); this.pick(clamp(start, 0, this.items.length - 1), false, true); }
  pick(i, scroll = true, quiet = false) { const L = this.items; if (!L || !L.length) return; const o = L[this.sel]; if (o) o.classList.remove('sel'); this.sel = (i + L.length) % L.length; const n = L[this.sel]; n.classList.add('sel'); if (scroll) n.scrollIntoView({ block: 'nearest' }); if (!quiet) this.sound('ui_tick', 0.35); this.onPick && this.onPick(n); }
  key(e) {
    if (!this.open) return; const k = e.code; if (this.name === 'any') { if (k !== 'Escape') this.app.wake(); return; } if (e.target && e.target.type === 'range' && k.startsWith('Arrow')) return; if (e.target && e.target.type === 'number') { if (k === 'Enter' || k === 'Escape') e.target.blur(); return; }
    if (k === 'ArrowDown' || k === 'KeyS') { this.pick(this.sel + 1); e.preventDefault(); } else if (k === 'ArrowUp' || k === 'KeyW') { this.pick(this.sel - 1); e.preventDefault(); } else if (k === 'Enter') { const b = this.items && this.items[this.sel]; if (b) b.click(); e.preventDefault(); } else if ((k === 'Escape' || k === 'Backspace') && this.back) { this.sound('ui_tick', 0.5); this.back(); } else if (this.name === 'shop' && k === 'KeyB' && !e.repeat) { e.preventDefault(); this.app.shop(false); } else if (this.name === 'shop' && (k === 'Tab' || k === 'KeyQ' || k === 'KeyE')) { e.preventDefault(); const i = TABS.findIndex((t) => t[0] === this.tab); this.tab = TABS[(i + (k === 'KeyQ' ? TABS.length - 1 : 1)) % TABS.length][0]; this.sound('ui_tick'); this.shop(); }
  }
  list(defs, cls = '') { const m = el('div', 'menu ' + cls); const L = defs.filter(Boolean).map(([t, fn, note]) => { const b = el('button', '', esc(t) + (note ? `<small>${esc(note)}</small>` : ''), m); return [b, fn]; }); this.root.appendChild(m); this.bind(L); return m; }

  // ---- first contact ----
  boot() { this.show('boot', `<div class="snow" style="background-image:url(${this.snow})"></div><div class="load"><h1>THE BACKROOMS II</h1><h2>WHEN THE HUM STOPS</h2><div class="ln"><u></u></div><p><span class="m">recovering footage</span><span class="n">0 %</span></p></div>`, 'black'); this.bar(); }
  bar() { this.lnU = this.root.querySelector('.ln u'); this.lnM = this.root.querySelector('.m'); this.lnN = this.root.querySelector('.n'); this.lnK = 0; }
  progress(k, msg) { if (!this.lnU) return; if (k < this.lnK - 0.5) this.lnK = 0; this.lnK = Math.max(this.lnK, k); this.lnU.style.transform = `scaleX(${this.lnK.toFixed(3)})`; if (msg) txt(this.lnM, msg); txt(this.lnN, Math.round(this.lnK * 100) + ' %'); }
  loading(id, depth) { const t = THEMES[id] || { name: 'LEVEL ?', title: '' }; this.show('load', `<div class="snow" style="background-image:url(${this.snow})"></div><div class="load"><h1>${esc(t.name)}</h1><h2>${esc(t.title)}</h2><q>${esc(LORE[id] || '')}</q><div class="ln"><u></u></div><p><span class="m">signal lost</span><span class="n">0 %</span></p></div>`, 'black'); void depth; this.bar(); }
  any() { this.show('any', `${this.logo()}<div class="any">PRESS ANY KEY</div>`, 'title'); this.root.onmousedown = () => { if (this.name === 'any') this.app.wake(); }; }
  logo() { return '<div class="pg"><div class="logo"><small>THE</small><b>BACKROOMS II</b><em>WHEN THE HUM STOPS</em></div></div>'; }
  dim(on) { const l = this.root.querySelector('.logo'); if (l) l.classList.toggle('out', on); }
  main() {
    const s = store.get('save', null), b = store.get('best', null); this.show('main', this.logo() + `<div class="foot">${b && b.score ? `BEST RUN   DEPTH ${b.depth}   WAVE ${b.wave}   ${b.score.toLocaleString('en-US')} POINTS` : 'BEST WITH HEADPHONES'}</div>`, 'title');
    this.list([s && ['Continue', () => this.app.resume(), `depth ${s.depth}, wave ${s.wave + 1}`], ['New descent', () => this.difficulty()], ['Choose level', () => this.levels(), 'any floor, any amount of cash'], ['Settings', () => this.settings(() => this.main())], ['Controls', () => this.controls(() => this.main())], ['Credits', () => this.credits(() => this.main())]]); this.back = null;
  }
  difficulty() {
    this.show('dif', '<div class="pg"><h1 class="h">NEW DESCENT</h1><p class="lead">Six floors, three waves on each, and a door that opens when the floor is quiet.</p><div class="dif"></div></div>', 'full'); const d = this.root.querySelector('.dif'), ks = Object.keys(DIFF); this.bind(ks.map((k) => [el('button', '', `<b>${DIFF[k].name}</b><span>${DIFFS[k]}</span>`, d), () => { settings.difficulty = k; saveSettings(); this.app.start(); }]), ks.indexOf(settings.difficulty)); this.back = () => this.main();
  }
  // any floor, any amount of money
  levels() {
    const o = { floor: 1, cash: 10000, ...store.get('pick', {}) }, go = (i) => { o.floor = i + 1; store.set('pick', o); this.app.start(i + 1, o.cash); };
    this.show('pick', '<div class="pg"><h1 class="h">CHOOSE LEVEL</h1><p class="lead">Set your money and the difficulty, then pick a floor to start there. Enemies get tougher with every floor.</p><div class="dif lv"></div><div class="set side"><section><h3>STARTING CASH</h3><div class="amt"><span>$</span><input type="number" min="0" max="9999999" step="100"></div><div class="seg wrap"></div></section><section><h3>DIFFICULTY</h3><div class="seg wrap"></div></section></div></div>', 'full');
    const d = this.root.querySelector('.dif'), [sc, sd] = this.root.querySelectorAll('.seg'), inp = this.root.querySelector('.amt input'); inp.value = o.cash; const mark = () => { for (const [i, b] of [...sc.children].entries()) b.classList.toggle('sel', CASH[i] === o.cash); };
    for (const c of CASH) el('button', '', money(c), sc).onclick = () => { o.cash = c; inp.value = c; mark(); store.set('pick', o); this.sound('ui_tick', 0.45); }; mark();
    inp.oninput = () => { o.cash = clamp(Math.round(+inp.value || 0), 0, 9999999); mark(); store.set('pick', o); }; inp.onblur = () => { inp.value = o.cash; };
    for (const k of Object.keys(DIFF)) { const b = el('button', settings.difficulty === k ? 'sel' : '', DIFF[k].name, sd); b.onclick = () => { settings.difficulty = k; saveSettings(); for (const q of sd.children) q.classList.toggle('sel', q === b); this.sound('ui_tick', 0.45); }; }
    this.bind(ORDER.map((id, i) => [el('button', '', `<b>${esc(THEMES[id].title)}</b><span><small>${esc(THEMES[id].name)}</small>${FLOORS[id]}</span>`, d), () => go(i)]), clamp(o.floor - 1, 0, ORDER.length - 1)); this.back = () => this.main();
    const m = el('div', 'menu low', '', this.root), b = el('button', '', 'Back', m); b.onclick = () => { this.sound('ui_ok', 0.55); this.main(); };
  }
  broken() { this.show('broken', '<div class="pg"><h1 class="h">SIGNAL LOST</h1><p class="lead">This floor could not be opened. Your run is saved at its door with your money and weapons. Reload, then press Continue.</p></div>', 'full'); this.list([['Reload the game', () => location.reload()]]); this.back = null; }
  settings(back) {
    this.show('set', '<div class="pg"><h1 class="h">SETTINGS</h1><div class="set"><div></div><div></div></div></div>', 'full'); const cols = this.root.querySelectorAll('.set>div');
    SET.forEach(([head, rows], i) => { const s = el('section', '', `<h3>${head}</h3>`, cols[i === 1 || i === 3 ? 1 : 0]); for (const [name, key, kind, fmt] of rows) { const r = el('div', 'opt', `<span>${name}</span>`, s); if (Array.isArray(kind) && typeof kind[0] === 'number') { const [a, b, st] = kind, v = el('div', 'v', fmt(settings[key])), inp = el('input'); inp.type = 'range'; inp.min = a; inp.max = b; inp.step = st; inp.value = settings[key]; const f = () => inp.style.setProperty('--k', ((inp.value - a) / (b - a)) * 100 + '%'); f(); inp.oninput = () => { settings[key] = +inp.value; v.textContent = fmt(+inp.value); f(); saveSettings(); this.app.applied(key); }; inp.onchange = () => { inp.blur(); this.sound('ui_tick', 0.4); }; r.append(inp, v); } else { const L = kind === 'bool' ? [['Off', false], ['On', true]] : kind.map((q) => (Array.isArray(q) ? q : [q[0].toUpperCase() + q.slice(1), q])), g = el('div', 'seg', '', r); for (const [t, v] of L) { const b = el('button', settings[key] === v ? 'sel' : '', t, g); b.onclick = () => { settings[key] = v; for (const q of g.children) q.classList.toggle('sel', q === b); saveSettings(); this.sound('ui_tick', 0.45); this.app.applied(key); }; } } } });
    this.list([['Back', back]], 'low'); this.back = back;
  }
  controls(back) { this.show('keys', `<div class="pg"><h1 class="h">CONTROLS</h1><p class="lead">Everything is on the keyboard and the mouse.</p><div class="keys">${KEYS.map(([a, b]) => `<div><span>${a}</span><span>${b.split('|').map((k) => `<kbd>${k}</kbd>`).join('')}</span></div>`).join('')}</div></div>`, 'full'); this.list([['Back', back]], 'low'); this.back = back; }
  credits(back) { this.show('cred', `<div class="pg"><h1 class="h">CREDITS</h1><div class="cred scroll">${md(CREDITS)}</div></div>`, 'full'); this.list([['Back', back]], 'low'); this.back = back; }
  pause() {
    const R = this.g.run; this.show('pause', `<div class="pg"><h1 class="h">SIGNAL HELD</h1><p class="lead">${esc(this.g.world.theme.name)}, ${esc(this.g.world.theme.title.toLowerCase())}. Depth ${R.depth}, wave ${Math.max(1, R.wave)}.</p></div>`, 'full');
    this.list([['Resume', () => this.app.unpause()], ['Settings', () => this.settings(() => this.pause())], ['Controls', () => this.controls(() => this.pause())], ['Leave the run', () => this.app.menu(), 'progress is kept from the start of this floor']]); this.back = null;
  }
  // ---- the quartermaster ----
  icon(id) { if (this.icons[id]) return this.icons[id]; const k = `icon/${id}.webp`; if (!assets.has(k)) return ''; assets.bytes(k).then((b) => { this.icons[id] = URL.createObjectURL(new Blob([b], { type: 'image/webp' })); for (const i of this.root.querySelectorAll(`img[data-i="${id}"]`)) i.src = this.icons[id]; }, () => {}); return ''; }
  img(id) { const s = this.icon(id); return `<img data-i="${id}" ${s ? `src="${s}"` : ''} alt="">`; }
  shop() {
    const G = this.g, S = G.shop, keep = this.name === 'shop' ? this.root.querySelector('.list')?.scrollTop : 0, sel = this.name === 'shop' && this.lastTab === this.tab ? this.sel : 0; this.lastTab = this.tab; const L = S.page(this.tab), R = G.run; this.show('shop', `<div class="shop"><header><div><h1 class="h">QUARTERMASTER</h1><p class="lead">Next: wave ${R.wave + 1}. The clock is stopped while you shop.</p></div><div class="cash">${money(R.cash)}</div></header><div class="tabs">${TABS.map(([k, n]) => `<button class="${k === this.tab ? 'sel' : ''}" data-t="${k}">${n}</button>`).join('')}</div><div class="list scroll ${this.tab === 'arms' ? 'arms' : 'two'}"></div><footer><span><kbd>B</kbd>back to the floor</span><span><kbd>Q</kbd><kbd>E</kbd>pages</span></footer></div>`, 'full');
    const box = this.root.querySelector('.list'), items = []; let grp = null; for (const o of L) {
      if (o.group && o.group !== grp) { grp = o.group; el('div', 'grp', `${this.img(o.icon)}<span>${esc(grp)}</span>`, box); } const st = o.state === 'max' ? 'max' : o.state === 'poor' ? 'poor' : '', pr = `<span class="pr">${o.price ? money(o.price) : o.state === 'max' ? o.act : 'FREE'}<small>${o.state === 'max' ? '' : o.act}</small></span>`; let b;
      if (o.kind === 'gun') { const d = o.gun, v = (x) => `<u style="--v:${clamp(x, 0.04, 1).toFixed(2)}"></u>`; b = el('button', `card ${st} ${o.tag ? 'own' : ''}`, `${this.img(o.icon)}<b>${esc(o.name)}</b><i>${esc(o.sub)}</i>${pr}<div class="st"><span>Damage</span>${v((d.dmg * (d.pellets || 1)) / 200)}<span>Rate</span>${v(d.rpm / 900)}<span>Range</span>${v(d.fall[1] / 90)}<span>Control</span>${v(1.05 - (d.rec.up * Math.sqrt(d.rpm)) / 0.62)}</div>`, box); }
      else b = el('button', `line ${st}`, `<span><b>${esc(o.name)}</b>${o.pips ? `<span class="pips">${Array.from({ length: o.pips[1] }, (_, i) => `<u class="${i < o.pips[0] ? 'on' : ''}"></u>`).join('')}</span>` : ''}<i>${esc(o.sub)}</i></span>${pr}`, box); items.push([b, () => { if (o.state === 'max') return; o.buy(); this.shop(); }]);
    }
    this.bind(items, sel); for (const [i, b] of this.items.entries()) { const f = items[i][1]; b.onclick = (e) => { e.stopPropagation(); f(); }; } for (const t of this.root.querySelectorAll('.tabs button')) t.onclick = () => { this.tab = t.dataset.t; this.sound('ui_tick'); this.shop(); }; box.scrollTop = keep || 0; this.back = () => this.app.shop(false);
  }
  // ---- the end ----
  over(won) {
    const R = this.g.run, s = R.stats, W = this.g.weapons.stats, b = R.best, t = Math.round(s.time), cell = (n, l, fresh) => `<div class="${fresh ? 'new' : ''}"><b>${n}</b>${l}</div>`, k = R.killer; const save = store.get('save', null);
    this.show('over', `${won ? '' : `<div class="snow" style="background-image:url(${this.snow})"></div>`}<div class="pg"><h1 class="h" style="font-size:9rem">${won ? 'YOU GOT OUT' : 'SIGNAL LOST'}</h1><p class="lead">${won ? 'Daylight. Traffic. A sky with weather in it. You keep listening for the hum.' : esc(k || 'Nobody is coming to look for the camera.')}</p><div class="tab">${cell(R.depth, 'DEPTH', R.newDepth)}${cell(R.wave, 'WAVE', R.newWave)}${cell(R.score.toLocaleString('en-US'), 'SCORE', R.newScore)}${cell(`${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, 'TIME ALIVE')}${cell(s.kills, 'PUT DOWN')}${cell(s.heads, 'HEADSHOTS')}${cell((W.shots ? Math.round((100 * W.hits) / W.shots) : 0) + ' %', 'ROUNDS ON TARGET')}${cell(Math.round(s.long) + ' m', 'LONGEST SHOT')}</div></div>`, 'full'); void b;
    this.list([won && ['Keep going down', () => this.app.deeper()], !won && save && ['Try this floor again', () => this.app.resume()], ['New descent', () => this.difficulty()], ['Main menu', () => this.app.menu()]]); this.back = null;
  }
}
void GUNS; void ORDER;
