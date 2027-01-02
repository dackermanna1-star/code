// Drop-down, pop-up and menu-bar menus.
// item: '-' | {text:'&Open', icon, key:'Ctrl+O', run, disabled, checked, radio, bold, sub:[...]|()=>[...]}
import { h } from '../core/dom.js';
import { icon } from '../core/icons.js';
let open = [], owner = null;
const host = () => document.getElementById('menus');
const label = t => { const s = h('span.m-t'); const i = t.indexOf('&'); if (i < 0 || t[i + 1] === ' ') s.textContent = t; else s.append(t.slice(0, i), h('u', t[i + 1]), t.slice(i + 2)); return s; };

export function closeMenus(level = 0) {
  while (open.length > level) open.pop().remove();
  if (!level && owner) { const o = owner; owner = null; o.classList.remove('open'); o.closest('.menubar')?.classList.remove('on'); }
}
function build(items, level) {
  const m = h('div.menu', { role: 'menu' });
  for (const it of items) {
    if (!it) continue;
    if (it === '-') { m.append(h('hr')); continue; }
    const sub = it.sub;
    const row = h('div.mi' + (it.disabled ? '.dis' : '') + (it.bold ? '.bold' : ''), { role: 'menuitem' },
      h('span.m-i', it.checked ? h('b.chk', it.radio ? '●' : '✓') : it.icon ? icon(it.icon, 16) : null), label(it.text), h('span.m-k', it.key || ''), h('span.m-a', sub ? '►' : ''));
    row._it = it;
    let t = 0;
    row.addEventListener('pointerenter', () => {
      m.querySelectorAll('.hot').forEach(x => x.classList.remove('hot')); row.classList.add('hot');
      clearTimeout(t); t = setTimeout(() => { if (!row.isConnected || !row.classList.contains('hot')) return; closeMenus(level + 1); if (sub && !it.disabled) openSub(row, sub, level + 1); }, sub ? 160 : 260);
    });
    row.addEventListener('pointerleave', () => clearTimeout(t));
    row.addEventListener('click', e => { e.stopPropagation(); if (it.disabled) return; if (sub) { closeMenus(level + 1); openSub(row, sub, level + 1); return; } closeMenus(); it.run && it.run(); });
    m.append(row);
  }
  if (!m.children.length) m.append(h('div.mi.dis', h('span.m-i'), h('span.m-t', '(Empty)')));
  m.addEventListener('contextmenu', e => e.preventDefault());
  return m;
}
function openSub(row, sub, level) {
  const S = scale(), r = row.getBoundingClientRect();
  place(build(typeof sub === 'function' ? sub() : sub, level), r.right / S - 3, r.top / S - 3, r.left / S + 3);
}
const scale = () => { const e = document.getElementById('screen'); return e.getBoundingClientRect().width / e.offsetWidth || 1; };
function place(m, x, y, flipX, up) {
  m.style.visibility = 'hidden'; host().append(m); open.push(m);
  const W = host().parentElement.offsetWidth, H = host().parentElement.offsetHeight;
  if (x + m.offsetWidth > W) x = flipX != null ? flipX - m.offsetWidth : W - m.offsetWidth - 1;
  if (up) y -= m.offsetHeight;
  if (y + m.offsetHeight > H) y = Math.max(0, H - m.offsetHeight - 1);
  m.style.left = Math.max(0, x) + 'px'; m.style.top = Math.max(0, y) + 'px';
  if (m.offsetHeight >= H) { m.style.maxHeight = H - 4 + 'px'; m.style.overflowY = 'auto'; }
  m.style.visibility = '';
}
export function showMenu(items, x, y, opts = {}) { closeMenus(); place(build(items, 0), x, y, opts.flipX, opts.up); return open[0]; }
export const menusOpen = () => open.length > 0;

/** menubar([['&File', () => items], …]) */
export function menubar(defs) {
  const bar = h('div.menubar', { role: 'menubar' });
  const show = (b, items) => {
    closeMenus(); const S = scale(), r = b.getBoundingClientRect();
    place(build(typeof items === 'function' ? items() : items, 0), r.left / S, r.bottom / S);
    owner = b; b.classList.add('open'); bar.classList.add('on');
  };
  for (const [text, items] of defs) {
    const b = h('span.mb', { role: 'menuitem' }, label(text));
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.closest('.win')?.dispatchEvent(new PointerEvent('pointerdown')); if (owner === b) closeMenus(); else show(b, items); });
    b.addEventListener('pointerenter', () => { if (owner && owner !== b && bar.contains(owner)) show(b, items); });
    bar.append(b);
  }
  return bar;
}
export function initMenus() {
  addEventListener('pointerdown', e => { if (open.length && !e.target.closest('.menu,.mb')) closeMenus(); }, true);
  addEventListener('blur', () => { if (!document.activeElement || document.activeElement.tagName !== 'IFRAME') closeMenus(); });
  addEventListener('keydown', e => {
    if (!open.length) return;
    const m = open[open.length - 1], rows = [...m.querySelectorAll('.mi:not(.dis)')], i = rows.findIndex(r => r.classList.contains('hot'));
    const hot = n => { rows.forEach(r => r.classList.remove('hot')); rows[(n + rows.length) % rows.length]?.classList.add('hot'); };
    if (e.key === 'Escape') open.length > 1 ? closeMenus(open.length - 1) : closeMenus();
    else if (e.key === 'ArrowDown') hot(i + 1); else if (e.key === 'ArrowUp') hot(i < 0 ? rows.length - 1 : i - 1);
    else if (e.key === 'Enter') rows[i]?.click();
    else if (e.key === 'ArrowRight' && rows[i]?._it.sub) { openSub(rows[i], rows[i]._it.sub, open.length); }
    else if (e.key === 'ArrowLeft' && open.length > 1) closeMenus(open.length - 1);
    else if (e.key.length === 1) { const r = rows.find(r => r.querySelector('u')?.textContent.toLowerCase() === e.key.toLowerCase()); if (r) r.click(); else return; }
    else return;
    e.preventDefault(); e.stopPropagation();
  }, true);
}
