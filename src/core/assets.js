// Access to files embedded in the page as base64 <script data-a="name"> blocks.
const nodes = new Map();
export function initAssets() { for (const n of document.querySelectorAll('script[data-a]')) nodes.set(n.dataset.a, n); }
export const assetNames = (re) => [...nodes.keys()].filter((n) => !re || re.test(n));
export const hasAsset = (n) => nodes.has(n);
export function bytes(name, keep) {
  const n = nodes.get(name); if (!n) throw new Error('missing asset ' + name); const s = n.textContent; let u;
  if (Uint8Array.fromBase64) u = Uint8Array.fromBase64(s); else { const b = atob(s); u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); }
  if (!keep) { n.textContent = ''; } return u;
}
const MIME = { avif: 'image/avif', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' };
export async function image(name, size) { // decoded without colour management or premultiplication: texel values stay exact
  const b = new Blob([bytes(name, true)], { type: MIME[name.split('.').pop()] }); const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; if (size) Object.assign(o, { resizeWidth: size[0], resizeHeight: size[1], resizeQuality: 'medium' }); return createImageBitmap(b, o);
}
export const json = (name) => JSON.parse(new TextDecoder().decode(bytes(name, true)));
