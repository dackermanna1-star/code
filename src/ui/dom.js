// Small helpers: elements, and text that only touches the page when it changed.
export const el = (tag, cls = '', html = '', parent = null) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
export const txt = (e, s) => { s = String(s); if (e._t !== s) { e._t = s; e.textContent = s; } };
export const htm = (e, s) => { if (e._h !== s) { e._h = s; e.innerHTML = s; } };
export const sty = (e, k, v) => { const q = '_s' + k; if (e[q] !== v) { e[q] = v; e.style[k] = v; } };
export const cls = (e, k, on) => { const q = '_c' + k; on = !!on; if (e[q] !== on) { e[q] = on; e.classList.toggle(k, on); } };
export const money = (n) => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
