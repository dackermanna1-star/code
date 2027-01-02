// Window manager. Windows are positioned with transforms and isolated with CSS containment, so dragging
// one never lays out or repaints another. Hidden windows are display:none and cost nothing.
import { h, clamp } from '../core/dom.js';
import { bus } from '../core/bus.js';
import { icon } from '../core/icons.js';
import { sound } from '../core/sound.js';
import { store } from '../core/store.js';
import { showMenu, closeMenus } from './menus.js';

const TASK_H = 30;
export const screen = { el: null, layer: null, shield: null, w: 1024, h: 768, scale: 1 };
export const windows = [];
let z = 10, seq = 1, cascade = 0, active = null;

export function initWM(el) {
  screen.el = el;
  screen.layer = el.querySelector('#windows');
  screen.shield = el.querySelector('#shield');
  fitScreen();
  addEventListener('resize', () => { fitScreen(); });
}
export const autoScale = () => clamp(Math.floor(Math.min(innerWidth / 1100, innerHeight / 660) * 8) / 8, 1, 2.5);
export function fitScreen() {
  const pref = store.get('display.scale', 'auto');
  const s = screen.scale = pref === 'auto' ? autoScale() : Number(pref) || 1;
  screen.w = Math.round(innerWidth / s); screen.h = Math.round(innerHeight / s);
  screen.el.style.width = screen.w + 'px'; screen.el.style.height = screen.h + 'px';
  screen.el.style.transform = s === 1 ? '' : `scale(${s})`;
  for (const w of windows) { if (w.max) w._geom(); else { w.x = clamp(w.x, 40 - w.w, screen.w - 60); w.y = clamp(w.y, 0, screen.h - TASK_H - 24); w._geom(); } }
  bus.emit('screen', screen);
}
/** Mouse event → desktop coordinates. */
export const pt = e => ({ x: e.clientX / screen.scale, y: e.clientY / screen.scale });

/** Pointer-drag helper. An invisible shield covers iframes so they can't swallow the pointer. */
export function drag(e, move, end, cursor = '') {
  const s = screen.shield, st = pt(e); let raf = 0, last = null;
  s.style.display = 'block'; s.style.cursor = cursor;
  try { s.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
  const flush = () => { raf = 0; if (last) move(last.x - st.x, last.y - st.y, last); };
  const mv = ev => { last = pt(ev); if (!raf) raf = requestAnimationFrame(flush); };
  const up = ev => {
    s.removeEventListener('pointermove', mv); s.removeEventListener('pointerup', up); s.removeEventListener('pointercancel', up);
    if (raf) { cancelAnimationFrame(raf); flush(); }
    s.style.display = 'none'; end && end(pt(ev));
  };
  s.addEventListener('pointermove', mv); s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
}

/**
 * openWindow({title, icon, w, h, x, y, content, app, menu, resizable, minimizable, maximizable, modal (parent win),
 *             onClose (return false to veto), onFocus, onBlur, onResize, onVisible, cls, taskbar, center, minW, minH})
 */
export function openWindow(o) {
  const w = {
    id: seq++, app: o.app || '', opts: o, title: '', iconName: o.icon || 'app', min: false, max: false, closed: false,
    w: Math.min(o.w || 480, screen.w), h: o.h ? Math.min(o.h, screen.h - TASK_H) : 0, minW: o.minW || 160, minH: o.minH || 80, parent: o.modal || null,
  };
  const resizable = o.resizable !== false && !!o.h;
  const btn = (c, label, fn) => h('button.tb.' + c, { type: 'button', title: label, 'aria-label': label, tabindex: -1, onclick: e => { e.stopPropagation(); fn(); } });
  w.$icon = h('span.w-ico'); w.$title = h('span.w-title');
  w.$bar = h('div.w-bar', w.$icon, w.$title,
    o.help && btn('b-help', 'Help', o.help),
    o.minimizable !== false && !o.modal && btn('b-min', 'Minimize', () => w.minimize()),
    o.minimizable !== false && !o.modal && (w.$maxb = btn('b-max' + (resizable && o.maximizable !== false ? '' : '.off'), 'Maximize', () => resizable && o.maximizable !== false && w.toggleMax())),
    o.closable !== false && btn('b-close', 'Close', () => w.close()));
  w.body = h('div.w-body');
  w.el = h('div.win' + (o.cls ? '.' + o.cls : ''), { role: 'dialog', tabindex: -1 }, w.$bar, w.body);
  w.el.style.zIndex = ++z;
  if (resizable) for (const d of ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se']) w.el.append(h('i.rz.rz-' + d, { onpointerdown: e => startResize(e, d) }));

  w._geom = () => {
    if (w.max) { w.el.style.transform = 'translate(-4px,-4px)'; w.el.style.width = screen.w + 8 + 'px'; w.el.style.height = screen.h - TASK_H + 8 + 'px'; }
    else { w.el.style.transform = `translate(${Math.round(w.x)}px,${Math.round(w.y)}px)`; w.el.style.width = w.w + 'px'; w.el.style.height = w.h ? w.h + 'px' : 'auto'; }
    o.onResize && o.onResize(w);
  };
  function startResize(e, d) {
    if (w.max) return; e.preventDefault(); e.stopPropagation(); w.focus();
    const g = { x: w.x, y: w.y, w: w.w, h: w.h };
    w.el.classList.add('moving');
    drag(e, (dx, dy) => {
      if (d.includes('e')) w.w = Math.max(w.minW, g.w + dx);
      if (d.includes('s')) w.h = Math.max(w.minH, g.h + dy);
      if (d.includes('w')) { w.w = Math.max(w.minW, g.w - dx); w.x = g.x + g.w - w.w; }
      if (d.includes('n')) { w.h = Math.max(w.minH, g.h - dy); w.y = Math.max(0, g.y + g.h - w.h); }
      w._geom();
    }, () => w.el.classList.remove('moving'), d + '-resize');
  }
  w.setTitle = t => { w.title = t; w.$title.textContent = t; w.el.setAttribute('aria-label', t); bus.emit('win:title', w); };
  w.setIcon = i => { w.iconName = i; w.$icon.replaceChildren(icon(i, 16)); bus.emit('win:title', w); };
  w.show = () => { if (w.min) { w.min = false; w.el.style.display = ''; sound.play('restore'); o.onVisible && o.onVisible(true); } w.focus(); };
  w.minimize = () => {
    if (w.min || o.modal) return; w.min = true; sound.play('minimize'); animTo(w, () => { w.el.style.display = 'none'; });
    o.onVisible && o.onVisible(false); w.el.classList.remove('active'); if (active === w) { active = null; o.onBlur && o.onBlur(); } focusTop(); bus.emit('win:focus', active);
  };
  w.toggleMax = () => { w.max = !w.max; w.el.classList.toggle('max', w.max); if (w.$maxb) { w.$maxb.classList.toggle('b-rest', w.max); w.$maxb.title = w.max ? 'Restore Down' : 'Maximize'; } sound.play(w.max ? 'maximize' : 'minimize'); w._geom(); w.focus(); };
  w.focus = () => {
    if (w.closed) return;
    const child = windows.find(c => c.parent === w && !c.closed);
    if (child) { child.el.style.zIndex = z + 2; z += 2; w.el.style.zIndex = z - 1; if (active !== child) child.focus(); else if (document.activeElement && w.el.contains(document.activeElement)) child.el.focus(); return; }
    if (w.min) return w.show();
    if (active !== w) {
      const prev = active; if (prev) { prev.el.classList.remove('active'); prev.opts.onBlur && prev.opts.onBlur(); }
      active = w; w.el.classList.add('active'); w.el.style.zIndex = ++z; w.flashing = false;
      bus.emit('win:focus', w); o.onFocus && o.onFocus();
    }
  };
  w.flash = () => { if (active !== w) { w.flashing = true; bus.emit('win:title', w); } };
  w.close = force => {
    if (w.closed) return; if (!force && o.onClose && o.onClose() === false) return;
    for (const c of windows.filter(c => c.parent === w)) c.close(true);
    w.closed = true; w.el.remove(); windows.splice(windows.indexOf(w), 1);
    o.onClosed && o.onClosed(); bus.emit('win:close', w);
    if (active === w) { active = null; if (w.parent && !w.parent.closed) w.parent.focus(); else focusTop(); bus.emit('win:focus', active); }
  };
  w.$bar.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('button')) return; e.preventDefault(); w.focus(); closeMenus();
    if (w.max) return;
    const g = { x: w.x, y: w.y };
    w.el.classList.add('moving');
    drag(e, (dx, dy) => { w.x = clamp(g.x + dx, 60 - w.w, screen.w - 60); w.y = clamp(g.y + dy, 0, screen.h - TASK_H - 20); w.el.style.transform = `translate(${Math.round(w.x)}px,${Math.round(w.y)}px)`; }, () => w.el.classList.remove('moving'));
  });
  w.$bar.addEventListener('dblclick', e => { if (e.target.closest('button')) return; if (e.target.closest('.w-ico')) return w.close(); if (resizable && o.maximizable !== false && !o.modal) w.toggleMax(); });
  const sysMenu = e => { e.preventDefault(); e.stopPropagation(); const p = pt(e); showMenu(winMenu(w), p.x, p.y); };
  w.$bar.addEventListener('contextmenu', sysMenu);
  w.el.addEventListener('pointerdown', () => w.focus(), true);
  w.el.addEventListener('keydown', e => { if (e.key === 'Escape' && o.escClose) { e.stopPropagation(); w.close(); } if (e.key === 'F4' && e.altKey) { e.preventDefault(); w.close(); } });

  w.setIcon(w.iconName); w.setTitle(o.title || '');
  if (o.content) w.body.append(o.content);
  w.el.style.visibility = 'hidden';
  screen.layer.append(w.el); windows.push(w);
  if (!w.h) { w.el.style.width = o.w ? w.w + 'px' : 'auto'; w.w = w.el.offsetWidth; }
  const H = w.h || w.el.offsetHeight;
  if (o.x != null) { w.x = o.x; w.y = o.y; }
  else if (o.modal && !o.modal.max) { w.x = o.modal.x + (o.modal.w - w.w) / 2; w.y = o.modal.y + Math.max(30, ((o.modal.h || o.modal.el.offsetHeight) - H) / 2.6); }
  else if (o.center || o.modal) { w.x = (screen.w - w.w) / 2; w.y = (screen.h - TASK_H - H) / 2.3; }
  else { cascade = (cascade + 1) % 7; w.x = Math.min(74 + cascade * 24, Math.max(0, screen.w - w.w - 8)); w.y = Math.min(8 + cascade * 20, Math.max(0, screen.h - TASK_H - H - 4)); }
  w.x = clamp(w.x, 0, Math.max(0, screen.w - w.w)); w.y = clamp(w.y, 0, Math.max(0, screen.h - TASK_H - Math.min(H, screen.h - TASK_H)));
  if (o.maximized) { w.max = true; w.el.classList.add('max'); w.$maxb && w.$maxb.classList.add('b-rest'); }
  w._geom(); w.el.style.visibility = '';
  w.onTaskbar = o.taskbar !== false && !o.modal;
  bus.emit('win:open', w); w.focus();
  return w;
}
function animTo(w, done) {
  if (!store.get('display.anim', true) || !w.el.animate) return done();
  const t = document.querySelector(`.task[data-win="${w.id}"]`); if (!t) return done();
  const r = t.getBoundingClientRect(), x = r.left / screen.scale, y = r.top / screen.scale, W = w.el.offsetWidth, H = w.el.offsetHeight;
  const from = w.el.style.transform;
  w.el.animate([{ transform: from, transformOrigin: '0 0', opacity: 1 }, { transform: `translate(${x}px,${y}px) scale(${r.width / screen.scale / W},${30 / H})`, transformOrigin: '0 0', opacity: .35 }], { duration: 170, easing: 'ease-in' }).finished.then(done, done);
}
export function focusTop() {
  const t = windows.filter(w => !w.min).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0];
  if (t) t.focus(); else active = null;
}
export const activeWindow = () => active;
export const blurAll = () => { if (active) { active.el.classList.remove('active'); active.opts.onBlur && active.opts.onBlur(); active = null; bus.emit('win:focus', null); } };
export function showDesktop() { const open = windows.filter(w => !w.min && !w.parent && w.onTaskbar); if (open.length) open.forEach(w => w.minimize()); else windows.forEach(w => w.min && w.show()); }
export const winMenu = w => [
  { text: '&Restore', icon: 'sys-restore', disabled: !w.max && !w.min, run: () => (w.min ? w.show() : w.toggleMax()) },
  { text: '&Minimize', icon: 'sys-min', disabled: w.min || w.opts.minimizable === false || !!w.parent, run: () => w.minimize() },
  { text: 'Ma&ximize', icon: 'sys-max', disabled: w.max || w.opts.resizable === false || !w.opts.h, run: () => { if (w.min) w.show(); w.toggleMax(); } },
  '-', { text: '&Close', icon: 'sys-close', key: 'Alt+F4', bold: true, disabled: w.opts.closable === false, run: () => w.close() },
];
