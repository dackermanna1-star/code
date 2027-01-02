// Casement Picture and Fax Viewer. There are no faxes.
import { h, asset, clamp } from '../core/dom.js';
import { fs } from '../core/fs.js';
import { bus } from '../core/bus.js';
import { icon } from '../core/icons.js';
import { openWindow, screen, pt, drag } from '../shell/wm.js';
import { showMenu } from '../shell/menus.js';
import { msgbox, fileDialog } from '../shell/dialogs.js';
import { launch } from './registry.js';

export const isPic = n => n.kind === 'image' || n.kind === 'wallpaper';
export const srcOf = n => n.data || (n.src ? asset(n.src) : '');
const svg = d => h('span.vw-i', { html: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke-linejoin="round">${d}</svg>` });
const glass = x => `<path d="M11.500 11.500l4.500 4.500" stroke="#8a5a1e" stroke-width="3"/><circle cx="7.500" cy="7.500" r="5.500" fill="#dff0ff" stroke="#3a6ea5" stroke-width="1.500"/>${x}`;
const I = {
  prev: '<circle cx="9" cy="9" r="8" fill="#3b7ded" stroke="#1b4bb0"/><path d="M12 4v10L5 9z" fill="#fff"/>', next: '<circle cx="9" cy="9" r="8" fill="#3b7ded" stroke="#1b4bb0"/><path d="M6 4v10l7-5z" fill="#fff"/>',
  fit: '<rect x="1.500" y="2.500" width="15" height="13" fill="#fff" stroke="#3a6ea5"/><path d="M4 6V5h2M14 6V5h-2M4 12v1h2M14 12v1h-2" stroke="#d0661a" stroke-width="1.500"/><rect x="6.500" y="7.500" width="5" height="3" fill="#8cc46a"/>',
  actual: '<rect x="1.500" y="2.500" width="15" height="13" fill="#fff" stroke="#3a6ea5"/><path d="M4.500 6.500l1.500-1v7M11.500 6.500l1.500-1v7" stroke="#223" stroke-width="1.300"/><path d="M9 7v1M9 10v1" stroke="#223" stroke-width="1.500"/>',
  show: '<rect x="1.500" y="2.500" width="15" height="10" fill="#223d7a" stroke="#556"/><path d="M7 5v5l5-2.500z" fill="#ffd34d"/><path d="M6 16h6M9 13v3" stroke="#556" stroke-width="1.500"/>',
  zin: glass('<path d="M7.500 5v5M5 7.500h5" stroke="#1b4bb0" stroke-width="1.600"/>'), zout: glass('<path d="M5 7.500h5" stroke="#1b4bb0" stroke-width="1.600"/>'),
  cw: '<path d="M2 16L9 16 9 5z" fill="#a8c8f4" stroke="#3a6ea5"/><path d="M6 4a7 7 0 0 1 9 5" stroke="#2f8f35" stroke-width="2"/><path d="M12 9h6l-3 4z" fill="#2f8f35"/>', ccw: '<path d="M16 16L9 16 9 5z" fill="#a8c8f4" stroke="#3a6ea5"/><path d="M12 4a7 7 0 0 0-9 5" stroke="#2f8f35" stroke-width="2"/><path d="M6 9H0l3 4z" fill="#2f8f35"/>',
  wall: '<rect x="1.500" y="2.500" width="15" height="10" rx="1" fill="#3f8be0" stroke="#445"/><path d="M2 12V9q5-3 8-1t6 1v3z" fill="#5fae45"/><path d="M5 15.500h8" stroke="#778" stroke-width="2"/>',
};

export function openViewer({ path, node } = {}) {
  const V = { list: [], i: 0, rot: 0, zoom: 'fit', w: 0, h: 0, x: 0, y: 0 };
  const img = h('img.vw-img', { alt: '', draggable: false }), msg = h('div.vw-msg'), stage = h('div.vw-stage', img, msg);
  const gather = () => { const cur = V.list[V.i]; const d = path && fs.parent(path); V.list = d ? fs.list(d).filter(isPic) : node ? [node] : []; const k = V.list.findIndex(f => f.name === (cur ? cur.name : fs.base(path || ''))); if (k >= 0) V.i = k; else V.i = clamp(V.i, 0, Math.max(0, V.list.length - 1)); if (!V.list.length && node && !cur) V.list = [node]; };
  const cur = () => V.list[V.i], scale = () => { const r = V.rot % 180 !== 0, a = r ? V.h : V.w, b = r ? V.w : V.h; return V.zoom === 'fit' ? Math.min(1, (stage.clientWidth - 16) / a, (stage.clientHeight - 16) / b) : V.zoom; };
  function place() { if (!V.w) return; const s = scale(), r = V.rot % 180 !== 0, a = (r ? V.h : V.w) * s, b = (r ? V.w : V.h) * s, mx = Math.max(0, (a - stage.clientWidth) / 2 + 8), my = Math.max(0, (b - stage.clientHeight) / 2 + 8); V.x = clamp(V.x, -mx, mx); V.y = clamp(V.y, -my, my); V.pan = mx > 0 || my > 0; stage.classList.toggle('pan', V.pan); img.style.width = V.w * s + 'px'; img.style.height = V.h * s + 'px'; img.style.transform = `translate(-50%,-50%) translate(${Math.round(V.x)}px,${Math.round(V.y)}px) rotate(${V.rot}deg)`; img.style.imageRendering = s >= 2 ? 'pixelated' : ''; }
  function show(k) {
    if (k != null) V.i = (k + V.list.length) % V.list.length; const n = cur(); V.rot = 0; V.zoom = 'fit'; V.x = V.y = V.w = 0; img.style.visibility = 'hidden'; buttons();
    if (!n) { msg.textContent = 'No image selected.'; W.setTitle('Casement Picture and Fax Viewer'); return; } W.setTitle(`${n.name} - Casement Picture and Fax Viewer`); const s = srcOf(n); if (!s) { msg.textContent = 'No preview available.'; return; } msg.textContent = 'Generating preview...'; if (img.getAttribute('src') === s && img.complete) img.onload(); else img.src = s;
  }
  img.onload = () => { V.w = img.naturalWidth; V.h = img.naturalHeight; msg.textContent = ''; img.style.visibility = ''; place(); }; img.onerror = () => { msg.textContent = 'Drawing failed.'; };
  const zoom = (f, at) => { if (!V.w) return; const s0 = scale(), s = clamp(s0 * f, .05, 16); if (at) { V.x = at.x - (at.x - V.x) * s / s0; V.y = at.y - (at.y - V.y) * s / s0; } else { V.x *= s / s0; V.y *= s / s0; } V.zoom = Math.abs(s - 1) < .03 ? 1 : s; place(); };
  const turn = d => { V.rot = (V.rot + d + 360) % 360; V.x = V.y = 0; place(); };
  const actual = () => { V.zoom = 1; V.x = V.y = 0; place(); }, fit = () => { V.zoom = 'fit'; V.x = V.y = 0; place(); };
  const wall = mode => import('../shell/desktop.js').then(m => { const n = cur(); m.setWallpaper({ src: n.data || n.src, name: n.name.replace(/\.\w+$/, ''), mode }); }), edit = () => { const n = cur(); launch('paint', { path: n.path, node: n }); };
  async function remove() { const n = cur(); if (!n || !n.path) return msgbox({ title: 'Casement Picture and Fax Viewer', icon: 'info', text: 'This picture is inside another file and cannot be deleted from here.', parent: W }); const m = await import('../shell/open.js'); await m.del([n], W); }
  async function copyTo() { const n = cur(); const f = await fileDialog({ mode: 'save', title: 'Copy To', name: n.name, dir: '/My Documents/My Pictures', filter: isPic, types: 'Picture Files', parent: W }); if (!f) return; const c = JSON.parse(JSON.stringify(n.ref || n)); for (const k of ['name', 'path', 'ref', 'locked']) delete c[k]; delete c.t; fs.write(fs.join(f.dir, /\.\w+$/.test(f.name) ? f.name : f.name + (n.name.match(/\.\w+$/) || ['.jpg'])[0]), c); }
  const print = () => import('./setup.js').then(m => m.noPrinter(W, cur() ? cur().name : 'this picture'));
  const B = (k, t, f, ic) => h('button.tbtn', { title: t, 'aria-label': t, tabindex: -1, onclick: () => { f(); W.el.focus({ preventScroll: true }); } }, ic || svg(I[k]));
  const nav = [B('prev', 'Previous Image (Left Arrow)', () => show(V.i - 1)), B('next', 'Next Image (Right Arrow)', () => show(V.i + 1))], needs = [B('fit', 'Best Fit (Ctrl+B)', fit), B('actual', 'Actual Size (Ctrl+A)', actual), B('show', 'Start Slide Show (F11)', slides), B('zin', 'Zoom In (+)', () => zoom(1.25)), B('zout', 'Zoom Out (-)', () => zoom(.8)), B('cw', 'Rotate Clockwise (Ctrl+K)', () => turn(90)), B('ccw', 'Rotate Counterclockwise (Ctrl+L)', () => turn(-90)), B('', 'Delete (Del)', remove, icon('delete', 16)), B('', 'Print (Ctrl+P)', print, icon('printer', 16)), B('', 'Copy To... (Ctrl+S)', copyTo, icon('copy', 16)), B('', 'Edit in Paint (Ctrl+E)', edit, icon('paint', 16)), B('wall', 'Set as Desktop Background', () => wall(cur().kind === 'wallpaper' || V.w > 700 ? 'stretch' : 'center'))];
  const sep = () => h('i.tsep'), bar = h('div.vw-bar', nav, sep(), needs.slice(0, 3), sep(), needs.slice(3, 5), sep(), needs.slice(5, 7), sep(), needs.slice(7, 12), sep(), B('', 'Help (F1)', () => launch('help', { topic: 'pictures' }), icon('help', 16)));
  const buttons = () => { nav.forEach(b => { b.disabled = V.list.length < 2; }); needs.forEach(b => { b.disabled = !cur(); }); };
  const menu = () => { const n = cur(); return [{ text: '&Next Image', disabled: V.list.length < 2, run: () => show(V.i + 1) }, { text: '&Previous Image', disabled: V.list.length < 2, run: () => show(V.i - 1) }, '-', { text: 'Actual Si&ze', run: actual }, { text: '&Best Fit', run: fit }, { text: 'Slide S&how', run: slides }, '-', { text: 'Set as Desktop &Background', sub: [{ text: '&Centered', run: () => wall('center') }, { text: '&Tiled', run: () => wall('tile') }, { text: '&Stretched', run: () => wall('stretch') }] }, { text: '&Edit', run: edit }, { text: 'Cop&y To...', run: copyTo }, { text: '&Delete', run: remove }, '-', { text: 'P&roperties', run: () => launch('props', { node: n }) }]; };
  const W = openWindow({ title: 'Casement Picture and Fax Viewer', icon: 'file-image', app: 'viewer', w: 540, h: 470, minW: 420, minH: 200, cls: 'vw', content: h('div.vw-in', stage, bar), onResize: () => requestAnimationFrame(() => !W.closed && place()), onFocus: () => setTimeout(() => !W.closed && !W.el.contains(document.activeElement) && W.el.focus({ preventScroll: true })), onClosed: () => { off(); stopShow(); } });
  const off = bus.on('fs', () => { const was = cur(), n = V.list.length, src = was && srcOf(was); gather(); const c = cur(); buttons(); if (!c || !was || c.name !== was.name || srcOf(c) !== src) show(); else if (n !== V.list.length) buttons(); });
  stage.addEventListener('wheel', e => { e.preventDefault(); const r = stage.getBoundingClientRect(), s = screen.scale; zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, { x: (e.clientX - r.left - r.width / 2) / s, y: (e.clientY - r.top - r.height / 2) / s }); }, { passive: false });
  stage.addEventListener('pointerdown', e => { if (e.button || !V.pan) return; const x = V.x, y = V.y; stage.classList.add('grab'); drag(e, (dx, dy) => { V.x = x + dx; V.y = y + dy; place(); }, () => stage.classList.remove('grab'), 'grabbing'); });
  stage.addEventListener('dblclick', () => (V.zoom === 'fit' ? actual() : fit())); stage.addEventListener('contextmenu', e => { e.preventDefault(); if (!cur()) return; const p = pt(e); showMenu(menu(), p.x, p.y); });
  W.el.addEventListener('keydown', e => {
    const k = e.key, c = e.ctrlKey || e.metaKey; const f = c ? { b: fit, a: actual, k: () => turn(90), l: () => turn(-90), p: print, s: copyTo, e: edit }[k.toLowerCase()] : { ArrowLeft: () => V.list.length > 1 && show(V.i - 1), ArrowRight: () => V.list.length > 1 && show(V.i + 1), PageUp: () => V.list.length > 1 && show(V.i - 1), PageDown: () => V.list.length > 1 && show(V.i + 1), ' ': () => V.list.length > 1 && show(V.i + 1), '+': () => zoom(1.25), '=': () => zoom(1.25), '-': () => zoom(.8), Delete: remove, F11: slides, F1: () => launch('help', { topic: 'pictures' }) }[k]; if (f && (cur() || k === 'F1')) { e.preventDefault(); f(); }
  });

  // ── slide show ──
  let stopShow = () => {};
  function slides() {
    if (!cur()) return; let t = 0, play = V.list.length > 1, k = V.i, hide = 0; const pic = h('img', { alt: '' }), bb = (d, t2, f) => h('button', { title: t2, 'aria-label': t2, onclick: e => { e.stopPropagation(); f(); }, html: `<svg width="16" height="16"><path d="${d}" fill="#fff"/></svg>` }), pp = bb('M4 3h3v10H4zM9 3h3v10H9z', 'Pause', () => { play = !play; pp.querySelector('path').setAttribute('d', play ? 'M4 3h3v10H4zM9 3h3v10H9z' : 'M4 2v12l9-6z'); arm(); });
    const bar2 = h('div.vw-sb', pp, bb('M11 3v10L5 8zM3 3h2v10H3z', 'Previous', () => go(-1)), bb('M5 3v10l6-5zM11 3h2v10h-2z', 'Next', () => go(1)), bb('M3 5l2-2 3 3 3-3 2 2-3 3 3 3-2 2-3-3-3 3-2-2 3-3z', 'Close', () => stopShow())), el = h('div.vw-show', { tabindex: -1, onclick: () => go(1), oncontextmenu: e => { e.preventDefault(); e.stopPropagation(); } }, pic, bar2);
    const arm = () => { clearTimeout(t); if (play) t = setTimeout(() => (document.hidden ? arm() : go(1)), 5000); }, go = d => { if (!V.list.length) return stopShow(); k = (k + d + V.list.length) % V.list.length; pic.src = srcOf(V.list[k]) || ''; arm(); }, wake = () => { bar2.classList.remove('off'); clearTimeout(hide); hide = setTimeout(() => bar2.classList.add('off'), 2500); };
    const key = e => { const f = { Escape: () => stopShow(), F11: () => stopShow(), ArrowRight: () => go(1), ArrowDown: () => go(1), ' ': () => go(1), ArrowLeft: () => go(-1), ArrowUp: () => go(-1) }[e.key]; if (f) f(); e.preventDefault(); e.stopPropagation(); };
    stopShow = () => { clearTimeout(t); clearTimeout(hide); el.remove(); removeEventListener('keydown', key, true); stopShow = () => {}; if (!W.closed && V.list.length) { show(k); W.focus(); } };
    addEventListener('keydown', key, true); el.addEventListener('pointermove', wake); document.body.append(el); el.focus(); go(0); wake();
  }
  gather(); show(); W.el.focus({ preventScroll: true }); return W;
}
