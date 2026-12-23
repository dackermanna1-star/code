type Child = Node | string | number | null | undefined | false | Child[];
/** Tiny element helper. on* props are listeners, everything else is an attribute. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, p: Record<string, unknown> = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); for (const k in p) { const v = p[k]; if (v === undefined || v === false || v === null) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener); else if (k === 'class') e.className = String(v); else if (k === 'style') e.setAttribute('style', String(v)); else e.setAttribute(k, v === true ? '' : String(v)); } add(e, kids); return e;
}
export function add(e: Element, kids: Child[]) { for (const c of kids) { if (c === null || c === undefined || c === false) continue; if (Array.isArray(c)) add(e, c); else e.append(c instanceof Node ? c : String(c)); } }
export function svg(tag: string, p: Record<string, string | number> = {}, ...kids: SVGElement[]) { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in p) e.setAttribute(k, String(p[k])); e.append(...kids); return e; }
/** Only touches the DOM when the text really changed. */
export const setText = (e: Element, t: string) => { if (e.textContent !== t) e.textContent = t; };
