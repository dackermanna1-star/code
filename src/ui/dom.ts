export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`#${id} is missing from the page`);
  return e as T;
};
type Kid = Node | string | null | undefined;
/** Element with properties and children; strings become text, never markup. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { aria?: Record<string, string> } = {},
  ...kids: Kid[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag),
    { aria, ...rest } = props;
  Object.assign(e, rest);
  if (aria) for (const [k, v] of Object.entries(aria)) e.setAttribute(`aria-${k}`, v);
  for (const k of kids) if (k !== null && k !== undefined) e.append(k);
  return e;
}
