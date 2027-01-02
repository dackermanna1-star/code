// The Start menu: pinned programs, recently used programs, places, and All Programs.
import { h } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { launch } from '../apps/registry.js';
import { showMenu, closeMenus } from './menus.js';
import { screen } from './wm.js';
import { installedList, PROGRAMS, installed } from '../data/programs.js';
import { openPath } from './open.js';

let el = null, btn = null;
export const closeStart = () => { if (el) { el.remove(); el = null; btn.classList.remove('on'); removeEventListener('pointerdown', away, true); removeEventListener('keydown', key, true); } };
const away = e => { if (el && !e.target.closest('#startmenu,#start,.menu')) { closeStart(); } };
const key = e => { if (e.key === 'Escape') { e.preventDefault(); closeMenus(); closeStart(); btn.focus(); return; } if (!/^Arrow(Up|Down)$/.test(e.key) || document.querySelector('.menu')) return; const a = [...el.querySelectorAll('button')]; let i = a.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1); a[(i + a.length) % a.length].focus(); e.preventDefault(); };
export function track(id) { if (!PROGRAMS[id] || ['browser', 'mail'].includes(id)) return; store.update('recent.apps', r => [id, ...r.filter(x => x !== id)].slice(0, 6), ['blip', 'player', 'irc', 'mine']); }
export function run(p) { closeMenus(); closeStart(); track(p.id); if (p.id === 'searchpal') return launch('browser', { url: 'http://www.synergexglobal.com/' }); launch(p.app, p.opts || {}); }

export function programsMenu() {
  const all = installedList(), it = p => ({ text: p.name.replace('&', '&&'), icon: p.icon, run: () => run(p) });
  const acc = all.filter(p => p.acc), games = all.filter(p => p.game), rest = all.filter(p => !p.acc && !p.game);
  const A = (text, ic, name, o) => ({ text, icon: ic, run: () => { closeStart(); launch(name, o); } });
  return [
    { text: 'Accessories', icon: 'folder', sub: [...acc.map(it), A('Casement Explorer', 'folder', 'explorer', { path: '/My Documents' }), A('Tour / Help and Support', 'help', 'help'), { text: 'System Tools', icon: 'folder', sub: [A('Task Manager', 'taskmgr', 'taskmgr'), A('System Information', 'computer', 'control', { page: 'system' }), A('Disk Defragmenter', 'drive-c', 'defrag')] }] },
    { text: 'Games', icon: 'folder', sub: [...games.map(it), '-', ...[['brickout', 'Brickout'], ['snakepit', 'Snake Pit']].map(([g, n]) => A(n, 'game', 'game', { game: g, title: n })), A('More at Boredom Bunker...', 'file-url', 'browser', { url: 'http://www.boredombunker.com/' })] },
    { text: 'Online Services', icon: 'folder', sub: [A('CompuWave Online', 'modem', 'browser', { url: 'http://www.compuwave.net/' }), A('Zowie! Directory', 'file-url', 'browser', { url: 'http://www.zowie.com/' })] },
    { text: 'Startup', icon: 'folder', sub: installed('blip') ? [it({ id: 'blip', ...PROGRAMS.blip })] : [] }, '-',
    ...rest.map(it),
  ];
}
export function toggleStart(b) {
  btn = b; closeMenus(); if (el) return closeStart(); sound.play('menu');
  const u = store.get('user', { name: 'Owner' });
  const L = (ic, name, sub, fn) => h('button.sm-l', { type: 'button', onclick: fn }, icon(ic, 32), h('span', sub ? h('b', name) : name, sub && h('small', sub)));
  const S = (ic, name, fn, bold) => h('button.sm-r', { type: 'button', onclick: () => { closeStart(); fn(); } }, icon(ic, 24), h('span', bold ? h('b', name) : name));
  const rec = store.get('recent.apps', ['blip', 'player', 'irc', 'mine']).filter(installed).slice(0, 5).map(id => ({ id, ...PROGRAMS[id] }));
  const ferret = installed('fireferret') && store.get('browser.default') === 'ferret';
  const allBtn = h('button.sm-all', { type: 'button' }, h('b', 'All Programs'), h('i', '►'));
  const openAll = () => { const r = allBtn.getBoundingClientRect(), s = screen.scale; showMenu(programsMenu(), r.right / s - 4, r.bottom / s + 2, { up: true }); };
  let t; allBtn.addEventListener('pointerenter', () => { t = setTimeout(openAll, 260); }); allBtn.addEventListener('pointerleave', () => clearTimeout(t)); allBtn.addEventListener('click', e => { e.stopPropagation(); clearTimeout(t); openAll(); });
  el = h('div#startmenu', { role: 'menu' },
    h('div.sm-head', h('span.sm-pic', h('img', { src: u.pic || 'assets/ui/user/daisy.jpg', width: 48, height: 48, alt: '' })), h('b', u.name)),
    h('div.sm-mid',
      h('div.sm-left', L(ferret ? 'ferret' : 'browser', 'Internet', ferret ? 'FireFerret' : 'Internet Wanderer', () => run({ id: 'browser', app: 'browser', opts: ferret ? { skin: 'ferret' } : {} })), L('mail', 'E-mail', 'Letterbox Express', () => run({ id: 'mail', app: 'mail' })), h('hr'),
        rec.map(p => L(p.icon, p.name, '', () => run(p))), h('span.grow'), h('hr'), allBtn),
      h('div.sm-right', S('documents', 'My Documents', () => openPath('/My Documents'), 1), S('pictures', 'My Pictures', () => openPath('/My Documents/My Pictures'), 1), S('music', 'My Music', () => openPath('/My Documents/My Music'), 1), S('computer', 'My Computer', () => launch('explorer', { path: '/' }), 1), h('hr'),
        S('control', 'Control Panel', () => launch('control')), S('modem', 'Connect To', () => launch('dialup')), S('network', 'Network Connections', () => launch('control', { page: 'network' })), h('hr'), S('help', 'Help and Support', () => launch('help')), S('search', 'Search', () => launch('find')), S('run', 'Run...', () => launch('run')))),
    h('div.sm-foot', h('button', { type: 'button', onclick: () => { closeStart(); import('./boot.js').then(m => m.askLogoff()); } }, icon('logoff', 24), 'Log Off'), h('button', { type: 'button', onclick: () => { closeStart(); import('./boot.js').then(m => m.askShutdown()); } }, icon('shutdown', 24), 'Turn Off Computer')));
  document.getElementById('menus').append(el); btn.classList.add('on'); addEventListener('pointerdown', away, true); addEventListener('keydown', key, true);
}
