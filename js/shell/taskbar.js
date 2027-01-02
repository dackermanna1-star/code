// Start button, window buttons, notification area, clock and balloon tips.
import { h } from '../core/dom.js';
import { bus } from '../core/bus.js';
import { icon } from '../core/icons.js';
import { store } from '../core/store.js';
import { now, fmt } from '../core/clock.js';
import { sound, soundCfg, setSound } from '../core/sound.js';
import { windows, activeWindow, winMenu, pt, screen, showDesktop } from './wm.js';
import { showMenu, closeMenus } from './menus.js';
import { net } from '../net/connection.js';
import { launch } from '../apps/registry.js';
import { toggleStart, closeStart } from './startmenu.js';

let bar, tasks, tray, clock, icons = {};
export const trayMenus = {};
export function initTaskbar() {
  bar = document.getElementById('taskbar'); tasks = h('div.tasks'); clock = h('button.clock', { type: 'button', ondblclick: () => launch('clock'), title: '' });
  const start = h('button#start', { type: 'button', 'aria-label': 'Start', onclick: e => { e.stopPropagation(); toggleStart(start); }, onpointerdown: e => e.stopPropagation() }, icon('logo', 20), h('i', 'start'));
  const q = (ic, t, fn) => h('button.ql', { type: 'button', title: t, 'aria-label': t, onclick: fn }, icon(ic, 16));
  const quick = h('div.quick', q('desktop', 'Show Desktop', showDesktop), q('browser', 'Launch Internet Wanderer', () => launch('browser')), q('player', 'Tunamp', () => launch('player')));
  tray = h('div.tray'); bar.replaceChildren(start, quick, tasks, tray); tray.append(clock);
  trayIcon('vol', 'speaker', 'Volume', e => volume(e), () => [{ text: '&Open Volume Control', bold: true, run: () => launch('sounds') }, { text: soundCfg().mute ? 'Un&mute' : '&Mute', run: () => setSound({ mute: !soundCfg().mute }) }, { text: '&Adjust Audio Properties', run: () => launch('sounds') }]);
  trayIcon('net', 'net-off', '', () => launch(net.online && net.mode === 'dialup' ? 'disconnect' : 'dialup'), () => [net.online ? { text: '&Disconnect', disabled: net.mode !== 'dialup', run: () => { net.disconnect(); sound.play('click'); } } : { text: '&Connect', bold: true, run: () => launch('dialup') }, { text: '&Status', disabled: !net.online, run: () => launch('disconnect') }]);
  const un = () => { const c = soundCfg(); icons.vol.img.replaceWith(icons.vol.img = icon(c.mute || !c.vol ? 'speaker-off' : 'speaker', 16)); }; bus.on('sound', un); un();
  const nn = () => { icons.net.img.replaceWith(icons.net.img = icon(net.online ? 'net-on' : 'net-off', 16)); icons.net.el.title = net.online ? `CompuWave Online\nSpeed: ${net.mode === 'dialup' ? '49.3 Kbps' : net.mode === 'dsl' ? '1.5 Mbps' : 'very fast'}\nConnected` : 'Not connected'; }; bus.on('net', nn); nn();
  bus.on('win:open', render); bus.on('win:close', render); bus.on('win:focus', mark); bus.on('win:title', render); bus.on('screen', render);
  bar.addEventListener('contextmenu', e => { e.preventDefault(); if (e.target.closest('.task,.tray,#start')) return; const p = pt(e); showMenu([{ text: '&Show the Desktop', run: showDesktop }, { text: 'Casc&ade Windows', run: cascade }, { text: 'Tile Windows Verticall&y', run: tile }, '-', { text: 'Tas&k Manager', run: () => launch('taskmgr') }, '-', { text: 'P&roperties', run: () => launch('display') }], p.x, p.y, { up: true }); });
  bar.addEventListener('pointerdown', () => closeStart());
  tick(); render();
}
function tick() { const d = now(); const t = fmt(d, 'g:i A'); if (clock.textContent !== t) { clock.textContent = t; clock.title = fmt(d, 'l, F d, Y'); } setTimeout(tick, 60200 - (Date.now() % 60000)); }
const list = () => windows.filter(w => w.onTaskbar);
let raf = 0; function render() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }
function draw() {
  const ws = list(), have = new Map([...tasks.children].map(e => [Number(e.dataset.win), e]));
  for (const w of ws) {
    let b = have.get(w.id); have.delete(w.id);
    if (!b) { b = h('button.task', { type: 'button', 'data-win': w.id, onclick: () => { closeStart(); if (w.min) w.show(); else if (w._was) w.minimize(); else w.focus(); }, onpointerdown: e => { w._was = activeWindow() === w; e.stopPropagation(); closeMenus(); }, oncontextmenu: e => { e.preventDefault(); e.stopPropagation(); const p = pt(e); showMenu(winMenu(w), p.x, p.y, { up: true }); } }, h('span.t-i'), h('span.t-t')); tasks.append(b); }
    if (b._ic !== w.iconName) { b._ic = w.iconName; b.firstChild.replaceChildren(icon(w.iconName, 16)); } if (b._t !== w.title) { b._t = w.title; b.lastChild.textContent = w.title; b.title = w.title; } b.classList.toggle('flash', !!w.flashing);
  }
  for (const e of have.values()) e.remove(); mark();
}
function mark() { const a = activeWindow(); for (const b of tasks.children) b.classList.toggle('on', !!a && (Number(b.dataset.win) === a.id || (a.parent && Number(b.dataset.win) === a.parent.id))); }
function cascade() { let i = 0; for (const w of list()) { if (w.min) w.show(); if (w.max) w.toggleMax(); w.x = 20 + i * 26; w.y = 8 + i * 26; w._geom(); w.focus(); i++; } }
function tile() { const ws = list().filter(w => w.opts.h); const n = ws.length; if (!n) return; const c = Math.ceil(Math.sqrt(n)), r = Math.ceil(n / c), W = Math.floor(screen.w / c), H = Math.floor((screen.h - 30) / r); ws.forEach((w, i) => { if (w.min) w.show(); if (w.max) w.toggleMax(); w.x = (i % c) * W; w.y = Math.floor(i / c) * H; w.w = Math.max(w.minW, W); w.h = Math.max(w.minH, H); w._geom(); }); }

export function trayIcon(id, ic, title, run, menu, dbl) {
  if (icons[id]) { const o = icons[id]; if (ic) o.img.replaceWith(o.img = icon(ic, 16)); if (title) o.el.title = title; return o; }
  const img = icon(ic, 16), o = { img }; o.el = h('button.ti', { type: 'button', title, 'aria-label': title || id, [dbl ? 'ondblclick' : 'onclick']: e => { e.stopPropagation(); closeStart(); run(e); }, oncontextmenu: e => { e.preventDefault(); e.stopPropagation(); closeStart(); const p = pt(e); if (menu) showMenu(menu(), p.x, p.y, { up: true }); } }, img);
  icons[id] = o; tray.insertBefore(o.el, clock); return o;
}
export function removeTray(id) { if (icons[id]) { icons[id].el.remove(); delete icons[id]; } }

function volume(e) {
  document.querySelector('.volpop')?.remove(); const r = icons.vol.el.getBoundingClientRect(), S = screen.scale, c = soundCfg();
  const s = h('input', { type: 'range', min: '0', max: '100', value: String(Math.round(c.vol * 100)), 'aria-label': 'Volume', oninput: () => setSound({ vol: s.value / 100, mute: false }), onchange: () => sound.play('ding') });
  const m = h('input', { type: 'checkbox', checked: c.mute, onchange: () => setSound({ mute: m.checked }) });
  const p = h('div.volpop', h('div', 'Volume'), h('div.vs', s), h('label', m, 'Mute')); document.getElementById('menus').append(p); p.style.left = Math.min(screen.w - 84, r.left / S - 30) + 'px';
  const off = ev => { if (!p.contains(ev.target)) { p.remove(); removeEventListener('pointerdown', off, true); } }; setTimeout(() => addEventListener('pointerdown', off, true));
}

let q = [], cur = null;
/** Yellow balloon tip from the notification area. */
export function balloon({ title, text, icon: ic = 'dlg-info', at = 'net', run, ms = 9000 }) { q.push({ title, text, ic, at, run, ms }); if (!cur) next(); }
function next() {
  const b = q.shift(); if (!b) { cur = null; return; }
  const host = icons[b.at] ? icons[b.at].el : clock, S = screen.scale, r = host.getBoundingClientRect(), x = r.left / S + r.width / S / 2;
  const kill = () => { if (!cur || cur.el !== el) return; clearTimeout(cur.t); el.classList.add('bye'); setTimeout(() => { el.remove(); next(); }, 220); };
  const el = h('div.balloon', { role: 'status', onclick: e => { const x = e.target.closest('.bx'); kill(); if (!x && b.run) b.run(); } }, h('button.bx', { type: 'button', 'aria-label': 'Close' }, '×'), h('div.bt', icon(b.ic, 16), h('b', b.title)), h('div', b.text), h('i.tip'));
  document.getElementById('menus').append(el); el.style.right = Math.max(6, screen.w - x - 24) + 'px'; el.querySelector('.tip').style.right = Math.min(260, Math.max(14, screen.w - x - Math.max(6, screen.w - x - 24) - 2)) + 'px';
  sound.play('balloon'); cur = { el, t: setTimeout(kill, b.ms) };
}
