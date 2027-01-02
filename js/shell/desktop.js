// Wallpaper and desktop icons.
import { h, asset, clamp } from '../core/dom.js';
import { bus } from '../core/bus.js';
import { store } from '../core/store.js';
import { icon } from '../core/icons.js';
import { fs } from '../core/fs.js';
import { screen, pt, drag, blurAll } from './wm.js';
import { showMenu, closeMenus } from './menus.js';
import { launch } from '../apps/registry.js';
import { openNode, fileMenu, del, clip } from './open.js';
import { msgbox } from './dialogs.js';
import { closeStart } from './startmenu.js';
import { PROGRAMS, installed } from '../data/programs.js';

const GX = 76, GY = 76; let host, sel = new Set(), els = new Map();
const SYS = [
  { id: 'sys:docs', name: 'My Documents', icon: 'documents', open: () => launch('explorer', { path: '/My Documents' }) },
  { id: 'sys:computer', name: 'My Computer', icon: 'computer', open: () => launch('explorer', { path: '/' }), menu: () => [{ text: '&Open', bold: true, run: () => launch('explorer', { path: '/' }) }, '-', { text: 'P&roperties', run: () => launch('control', { page: 'system' }) }] },
  { id: 'sys:iw', name: 'Internet Wanderer', icon: 'browser', open: () => launch('browser') },
  { id: 'sys:bin', name: 'Recycle Bin', get icon() { return fs.list('/Recycle Bin').length ? 'bin-full' : 'bin-empty'; }, open: () => launch('explorer', { path: '/Recycle Bin' }), menu: () => [{ text: '&Open', bold: true, run: () => launch('explorer', { path: '/Recycle Bin' }) }, { text: 'Empty Recycle &Bin', disabled: !fs.list('/Recycle Bin').length, run: emptyBin }] },
  { id: 'app:blip', prog: 'blip', name: 'Blip Messenger', icon: 'blip' }, { id: 'app:player', prog: 'player', name: 'Tunamp', icon: 'player' }, { id: 'app:irc', prog: 'irc', name: 'zIRC', icon: 'irc' },
  ...['fireferret', 'deskgoat', 'ramdoubler'].map(k => ({ id: 'app:' + k, prog: k, name: PROGRAMS[k].name, icon: PROGRAMS[k].icon })),
];
export async function emptyBin() { const n = fs.list('/Recycle Bin').length; if (!n) return; if (await msgbox({ title: 'Confirm Multiple File Delete', icon: 'question', text: `Are you sure you want to delete ${n === 1 ? 'this item' : 'these ' + n + ' items'}?`, buttons: ['Yes', 'No'], silent: true }) === 0) { fs.empty(); const { sound } = await import('../core/sound.js'); sound.play('recycle'); } }

// ── wallpaper ──
export function setWallpaper(w) { store.set('wallpaper', w); paintWall(); }
export function paintWall() {
  const w = store.get('wallpaper', { src: 'assets/wall/pasture.jpg', name: 'Pasture', mode: 'stretch' }), e = document.getElementById('wallpaper'); const c = store.get('desk.color', '#3a6ea5');
  e.style.backgroundColor = c; if (!w || !w.src) { e.style.backgroundImage = 'none'; return; }
  e.style.backgroundImage = `url("${asset(w.src)}")`; e.style.backgroundRepeat = w.mode === 'tile' ? 'repeat' : 'no-repeat'; e.style.backgroundPosition = w.mode === 'tile' ? '0 0' : 'center'; e.style.backgroundSize = w.mode === 'stretch' ? 'cover' : 'auto';
}

// ── icons ──
function items() {
  const hide = store.get('desk.hide', []);
  const sys = SYS.filter(s => !hide.includes(s.id) && (!s.prog || installed(s.prog))).map(s => ({ ...s, icon: s.icon, sys: 1, open: s.open || (() => { const p = PROGRAMS[s.prog]; launch(p.app, p.opts || {}); }) }));
  return [...sys, ...fs.list('/Desktop').map(f => ({ id: 'f:' + f.name, name: f.name.replace(/\.(url|lnk)$/i, ''), icon: fs.iconOf(f), f, short: f.kind === 'link' || f.shortcut, open: () => openNode(f) }))];
}
function slot(used) { const rows = Math.max(1, Math.floor((screen.h - 30 - 6) / GY)); for (let i = 0; ; i++) { const k = `${Math.floor(i / rows)},${i % rows}`; if (!used.has(k)) return k; } }
export function render() {
  const pos = store.get('desk.pos', {}), its = items(), used = new Set(); const cols = Math.floor(screen.w / GX), rows = Math.max(1, Math.floor((screen.h - 36) / GY));
  for (const i of its) { const p = pos[i.id]; if (p) { const [c, r] = p.split(',').map(Number); if (c < cols && r < rows && !used.has(p)) { used.add(p); i.p = p; } } }
  for (const i of its) if (!i.p) { i.p = slot(used); used.add(i.p); }
  sel = new Set([...sel].filter(id => its.some(i => i.id === id))); els.clear();
  host.replaceChildren(...its.map(i => { const [c, r] = i.p.split(',').map(Number); const e = h('div.dicon' + (sel.has(i.id) ? '.sel' : ''), { tabindex: 0, role: 'button', 'aria-label': i.name, style: `left:${c * GX + 2}px;top:${r * GY + 4}px` }, h('span.di', icon(i.icon, 32), i.short || i.prog ? h('b.sc') : null), h('span.dn', i.name)); e._i = i; els.set(i.id, e); return e; }));
}
const setSel = (ids, add) => { if (!add) sel.clear(); ids.forEach(i => sel.add(i)); for (const [id, e] of els) e.classList.toggle('sel', sel.has(id)); };
function rename(e) {
  const i = e._i; if (!i.f) return; const n = e.querySelector('.dn'), old = i.f.name, inp = h('input.ren', { type: 'text', value: old }); n.replaceWith(inp); inp.focus(); const dot = old.lastIndexOf('.'); inp.setSelectionRange(0, dot > 0 ? dot : old.length);
  let done = false; const fin = ok => { if (done) return; done = true; const v = inp.value.trim(); if (ok && v && v !== old) { if (/[\\/:*?"<>|]/.test(v)) msgbox({ title: 'Rename', icon: 'error', text: 'A file name cannot contain any of the following characters:\n\\ / : * ? " < > |' }); else if (fs.exists('/Desktop/' + v)) msgbox({ title: 'Error Renaming File or Folder', icon: 'error', text: `Cannot rename ${old}: A file with the name you specified already exists. Specify a different file name.` }); else { const p = store.get('desk.pos', {}); if (p['f:' + old]) { p['f:' + v] = p['f:' + old]; store.set('desk.pos', p); } fs.rename('/Desktop/' + old, v); return; } } render(); };
  inp.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Enter') fin(true); if (ev.key === 'Escape') fin(false); }; inp.onblur = () => fin(true); inp.onpointerdown = ev => ev.stopPropagation();
}
export function newItem(dir, kind) { const n = fs.unique(dir, kind === 'dir' ? 'New Folder' : kind === 'image' ? 'New Bitmap Image.bmp' : 'New Text Document.txt'); if (kind === 'dir') fs.mkdir(dir, n); else fs.write(fs.join(dir, n), kind === 'image' ? { kind: 'image', src: '', size: 0 } : { kind: 'text', text: '', size: 0 }); return n; }

export function initDesktop() {
  host = document.getElementById('icons'); paintWall(); render();
  bus.on('fs', p => { if (p === '/' || p.startsWith('/Desktop') || p.startsWith('/Recycle')) render(); }); bus.on('screen', render); bus.on('programs', render); bus.on('wallpaper', setWallpaper); bus.on('desk', render);
  host.addEventListener('pointerdown', e => {
    if (e.target.closest('.ren')) return; closeStart(); closeMenus(); blurAll(); const t = e.target.closest('.dicon'); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (!t) { if (!e.ctrlKey && !e.metaKey) setSel([]); if (e.button === 0) lasso(e); return; }
    e.preventDefault(); t.focus({ preventScroll: true }); const id = t._i.id; if (e.ctrlKey || e.metaKey) { sel.has(id) ? sel.delete(id) : sel.add(id); setSel([...sel]); } else if (!sel.has(id)) setSel([id]);
    if (e.button) return; let moved = false; const mine = [...sel].map(x => els.get(x)).filter(Boolean), st = mine.map(m => [m.offsetLeft, m.offsetTop]);
    drag(e, (dx, dy) => { if (!moved && Math.hypot(dx, dy) < 5) return; if (!moved) { moved = true; mine.forEach(m => m.classList.add('drag')); } mine.forEach(m => { m.style.transform = `translate(${dx}px,${dy}px)`; }); }, end => {
      if (!moved) return; const bin = els.get('sys:bin'), b = bin && bin.getBoundingClientRect(), S = screen.scale;
      const over = !mine.includes(bin) && b && end.x * S > b.left && end.x * S < b.right && end.y * S > b.top && end.y * S < b.bottom; if (over) { render(); del(mine.map(m => m._i.f).filter(Boolean)); return; }
      const dir = [...els.values()].find(x => !mine.includes(x) && x._i.f && x._i.f.type === 'dir' && (r => end.x * S > r.left && end.x * S < r.right && end.y * S > r.top && end.y * S < r.bottom)(x.getBoundingClientRect())); if (dir) { mine.forEach(m => m._i.f && fs.move(m._i.f.path, dir._i.f.path)); render(); return; }
      const pos = {}; for (const [k, v] of els) pos[k] = v._i.p; const used = new Set([...els.values()].filter(x => !mine.includes(x)).map(x => x._i.p)); const cols = Math.floor(screen.w / GX), rows = Math.floor((screen.h - 36) / GY);
      mine.forEach((m, i) => { const r = m.getBoundingClientRect(); let c = clamp(Math.round((r.left / S - 2) / GX), 0, cols - 1), q = clamp(Math.round((r.top / S - 4) / GY), 0, rows - 1); let n = 0; while (used.has(`${c},${q}`) && n++ < 400) { q++; if (q >= rows) { q = 0; c = (c + 1) % cols; } } used.add(`${c},${q}`); pos[m._i.id] = `${c},${q}`; }); store.set('desk.pos', pos); render();
    });
  });
  host.addEventListener('dblclick', e => { const t = e.target.closest('.dicon'); if (t && !e.target.closest('.ren')) t._i.open(); });
  host.addEventListener('keydown', e => { const t = e.target.closest('.dicon'); if (!t || e.target.closest('.ren')) return; if (e.key === 'Enter') t._i.open(); else if (e.key === 'F2') rename(t); else if (e.key === 'Delete' || e.key === 'Backspace') del([...sel].map(x => els.get(x)?._i.f).filter(Boolean)); else if (/^Arrow/.test(e.key)) { const [c, r] = t._i.p.split(',').map(Number); const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; const b = [...els.values()].filter(x => x !== t).map(x => { const [a, q] = x._i.p.split(',').map(Number); const dx = a - c, dy = q - r, along = dx * d[0] + dy * d[1], off = Math.abs(dx * d[1]) + Math.abs(dy * d[0]); return [x, along, off]; }).filter(x => x[1] > 0).sort((a, b) => a[1] + a[2] * 3 - b[1] - b[2] * 3)[0]; if (b) { b[0].focus(); setSel([b[0]._i.id]); } } else return; e.preventDefault(); });
  host.addEventListener('contextmenu', e => {
    e.preventDefault(); const t = e.target.closest('.dicon'), p = pt(e); if (e.target.closest('.ren')) return;
    if (t) { const i = t._i; const m = i.f ? (sel.size > 1 ? [{ text: '&Delete', run: () => del([...sel].map(x => els.get(x)?._i.f).filter(Boolean)) }] : fileMenu(i.f, { rename: () => rename(els.get(i.id)) })) : i.menu ? i.menu() : [{ text: '&Open', bold: true, run: i.open }, i.prog && { text: '&Delete', run: () => { store.update('desk.hide', a => [...a, i.id], []); render(); } }].filter(Boolean); return showMenu(m, p.x, p.y); }
    showMenu([
      { text: 'Arrange &Icons By', sub: [{ text: '&Name', run: () => arrange('name') }, { text: '&Type', run: () => arrange('icon') }, '-', { text: 'Show &Hidden Shortcuts', disabled: !store.get('desk.hide', []).length, run: () => { store.set('desk.hide', []); render(); } }] },
      { text: 'R&efresh', run: () => { host.style.visibility = 'hidden'; setTimeout(() => { host.style.visibility = ''; render(); }, 90); } }, '-',
      { text: '&Paste', disabled: !clip.items.length, run: () => clip.paste('/Desktop') }, '-',
      { text: 'Ne&w', sub: [{ text: '&Folder', icon: 'folder', run: () => named(newItem('/Desktop', 'dir')) }, '-', { text: '&Bitmap Image', icon: 'file-image', run: () => named(newItem('/Desktop', 'image')) }, { text: '&Text Document', icon: 'file-text', run: () => named(newItem('/Desktop', 'text')) }] }, '-',
      { text: 'P&roperties', run: () => launch('display') }], p.x, p.y);
  });
}
const named = n => { const e = els.get('f:' + n); if (e) { setSel(['f:' + n]); rename(e); } };
function arrange(k) { const its = items(), pos = {}, rows = Math.floor((screen.h - 36) / GY); const s = its.filter(i => i.sys), f = its.filter(i => !i.sys).sort((a, b) => String(a[k]).localeCompare(b[k])); [...s, ...f].forEach((i, n) => { pos[i.id] = `${Math.floor(n / rows)},${n % rows}`; }); store.set('desk.pos', pos); render(); }
function lasso(e) {
  const a = pt(e), box = h('div.lasso'); host.append(box); const rects = [...els].map(([id, el]) => [id, el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight]);
  drag(e, (dx, dy) => { const x = Math.min(a.x, a.x + dx), y = Math.min(a.y, a.y + dy), w = Math.abs(dx), H = Math.abs(dy); box.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${H}px`; setSel(rects.filter(([, l, t, rw, rh]) => l < x + w && l + rw > x && t < y + H && t + rh > y).map(r => r[0])); }, () => box.remove());
}
