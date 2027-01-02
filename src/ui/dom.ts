/** Tiny DOM helper: h('button.primary', { onclick }, 'Travel'). */
type Child = Node | string | number | null | undefined | false | Child[];
export function h<K extends HTMLElement = HTMLElement>(sel: string, props: Record<string, any> = {}, ...kids: Child[]): K {
  const [tag, ...cls] = sel.split('.'); const e = document.createElement(tag || 'div') as unknown as K; if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) (e as any)[k.toLowerCase()] = v; else if (k === 'style' && typeof v === 'object') for (const [p, q] of Object.entries(v)) e.style.setProperty(p, String(q)); else if (k === 'html') e.innerHTML = v; else if (k in e && !k.startsWith('aria') && k !== 'list' && k !== 'role') (e as any)[k] = v; else e.setAttribute(k, v === true ? '' : String(v)); }
  append(e, kids); return e;
}
function append(e: HTMLElement, kids: Child[]) { for (const k of kids) { if (k === null || k === undefined || k === false) continue; if (Array.isArray(k)) append(e, k); else e.append(k instanceof Node ? k : String(k)); } }
export const clear = (e: HTMLElement) => { e.replaceChildren(); return e; };
const I: Record<string, string> = {
  atlas: 'M3 12h18M6 12v-4M11 12v-6M15 12v-3M18.5 12V5M4 17h16', collection: 'M5 20h14M7 20V9h10v11M9.5 9V6.5a2.5 2.5 0 0 1 5 0V9', journal: 'M6 4h11a1 1 0 0 1 1 1v15H7a1 1 0 0 1-1-1zM9 8h6M9 12h6', menu: 'M5 7h14M5 12h14M5 17h14', close: 'M6 6l12 12M18 6L6 18', star: 'M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z', lens: 'M10.5 16a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11zM15 15l5 5', guide: 'M12 21s6-5.6 6-10.5A6 6 0 0 0 6 10.5C6 15.400 12 21 12 21zM12 12.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', sky: 'M12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400', back: 'M14 6l-6 6 6 6', home: 'M4 20h16M6 20V10l6-5 6 5v10M10 20v-5h4v5',
};
export const icon = (n: string, fill = false) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'icon'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', I[n]); p.setAttribute('fill', fill ? 'currentColor' : 'none'); s.append(p); return s; };
export const fmtYears = (y: number) => y >= 1e6 ? `${(y / 1e6).toLocaleString('en-GB', { maximumFractionDigits: y < 1e8 ? 1 : 0 })} million years ago` : `${(Math.round(y / 10) * 10).toLocaleString('en-GB')} years ago`;
/** calendar style label for the travel counter */
export function eraLabel(y: number) { if (y > 20000) return y >= 1e6 ? `${(y / 1e6).toFixed(y < 1e7 ? 2 : 1)} million years ago` : `${Math.round(y / 1000).toLocaleString('en-GB')},000 years ago`; const c = 2000 - y; return c > 0 ? `${Math.round(c)} CE` : `${Math.round(1 - c)} BCE`; }
