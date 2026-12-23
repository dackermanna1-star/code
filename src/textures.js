// Texture arrays: photo-scanned surfaces from assets/tex plus a few drawn ones (windows, doors, signs).
import { T } from './gl.js';
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
async function img(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
export const STRUCT = { SIDING: 0, PAINTWOOD: 1, GREYWOOD: 2, LUMBER: 3, CORRUGATED: 4, RUSTY: 5, PANEL: 6, BRICK: 7, SHINGLE: 8, CONCRETE: 9, SMOOTH: 10, BARK: 11, LEATHER: 12, WINDOW: 13, DOOR: 14, GARAGE: 15, SHOP: 16, INSUL: 17 };

function drawn(k) { // [colour, normal+roughness] for the synthetic layers
  const c = cv(512), g = c.getContext('2d'), n = cv(512), m = n.getContext('2d'); const N = (x, y, r) => `rgb(${x},${y},${r})`; m.fillStyle = N(128, 128, 170); m.fillRect(0, 0, 512, 512);
  const bev = (x, y, w, h, b, out, r = 150) => { const s = out ? 70 : -70; m.fillStyle = N(128 - s, 128, r); m.fillRect(x, y, b, h); m.fillStyle = N(128 + s, 128, r); m.fillRect(x + w - b, y, b, h); m.fillStyle = N(128, 128 + s, r); m.fillRect(x, y, w, b); m.fillStyle = N(128, 128 - s, r); m.fillRect(x, y + h - b, w, b); };
  if (k === 13) { // sash window with curtains
    g.fillStyle = '#d9d6cd'; g.fillRect(0, 0, 512, 512); const gr = g.createLinearGradient(0, 0, 200, 512); gr.addColorStop(0, '#2c353c'); gr.addColorStop(.5, '#181d21'); gr.addColorStop(1, '#0d1012'); g.fillStyle = gr; g.fillRect(44, 36, 424, 440);
    for (const s of [0, 1]) for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(${190 - i * 9},${184 - i * 9},${170 - i * 9},${.55})`; const w = 14; g.fillRect(s ? 462 - (i + 1) * w : 50 + i * w, 40, w - 2, 430); }
    g.fillStyle = '#d9d6cd'; g.fillRect(44, 246, 424, 22); g.fillRect(248, 36, 14, 440); m.fillStyle = N(128, 128, 14); m.fillRect(44, 36, 424, 440); m.fillStyle = N(128, 128, 140); m.fillRect(44, 246, 424, 22); m.fillRect(248, 36, 14, 440); bev(44, 36, 424, 440, 5, false); bev(4, 4, 504, 504, 6, true);
  } else if (k === 14) { g.fillStyle = '#b9b4a8'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#a39d90'; for (const [x, y, w, h] of [[70, 50, 160, 150], [282, 50, 160, 150], [70, 250, 160, 210], [282, 250, 160, 210]]) { g.fillRect(x, y, w, h); bev(x, y, w, h, 9, false); } g.fillStyle = '#8c7a4a'; g.beginPath(); g.arc(470, 268, 14, 0, 7); g.fill(); m.fillStyle = N(128, 128, 70); m.beginPath(); m.arc(470, 268, 14, 0, 7); m.fill();
  } else if (k === 15) { g.fillStyle = '#d4d1c8'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 4; i++) { bev(0, i * 128, 512, 126, 4, true); for (let j = 0; j < 4; j++) { g.fillStyle = i ? '#c8c5bc' : '#20262a'; g.fillRect(16 + j * 124, i * 128 + 24, 104, 78); bev(16 + j * 124, i * 128 + 24, 104, 78, 5, false); } }
  } else if (k === 16) { // shop front glazing
    g.fillStyle = '#5b5f61'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 2; i++) { const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#46433a'); gr.addColorStop(.45, '#26282a'); gr.addColorStop(1, '#0e1011'); g.fillStyle = gr; g.fillRect(12 + i * 250, 12, 238, 488); m.fillStyle = N(128, 128, 10); m.fillRect(12 + i * 250, 12, 238, 488); g.fillStyle = 'rgba(210,196,150,.35)'; for (let j = 0; j < 3; j++) g.fillRect(30 + i * 250 + j * 72, 60 + (j * 37 % 50), 46, 6); g.fillStyle = 'rgba(120,110,96,.4)'; for (let j = 0; j < 7; j++) g.fillRect(24 + i * 250 + j * 32, 250 + (j * 53 % 60), 26, 190); }
  } else { g.fillStyle = '#c9a3a0'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${200 + Math.random() * 50 | 0},${140 + Math.random() * 60 | 0},${140 + Math.random() * 60 | 0},.35)`; g.fillRect(Math.random() * 512, Math.random() * 512, 9, 3); } m.fillStyle = N(128, 128, 245); m.fillRect(0, 0, 512, 512); }
  return [c, n];
}
function arrayTex(size, n, srgb, r) { const t = new T.DataArrayTexture(new Uint8Array(size * size * 4 * n), size, size, n); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); return t; }

export async function loadTextures(renderer, progress) {
  let done = 0; const total = 16 + 26 + 2; const tick = () => progress(++done / total); const base = new URL('../assets/tex/', import.meta.url);
  const S = cv(1024), ctx = S.getContext('2d', { willReadFrequently: true });
  const put = (t, layer, src, size) => { ctx.clearRect(0, 0, size, size); ctx.drawImage(src, 0, 0, size, size); t.image.data.set(ctx.getImageData(0, 0, size, size).data, layer * size * size * 4); };
  const G = arrayTex(1024, 8, true, renderer), GN = arrayTex(1024, 8, false, renderer), B = arrayTex(512, 18, true, renderer), BN = arrayTex(512, 18, false, renderer); const jobs = [];
  for (let i = 0; i < 8; i++) { jobs.push(img(new URL(`g${i}_c.webp`, base)).then(b => { put(G, i, b, 1024); b.close(); tick(); }), img(new URL(`g${i}_n.webp`, base)).then(b => { put(GN, i, b, 1024); b.close(); tick(); })); }
  for (let i = 0; i < 13; i++) { jobs.push(img(new URL(`s${i}_c.webp`, base)).then(b => { put(B, i, b, 512); b.close(); tick(); }), img(new URL(`s${i}_n.webp`, base)).then(b => { put(BN, i, b, 512); b.close(); tick(); })); }
  for (let i = 13; i < 18; i++) { const [a, b] = drawn(i); put(B, i, a, 512); put(BN, i, b, 512); }
  const atlas = async name => { const b = await img(new URL(name, base)); const t = new T.Texture(b); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.premultiplyAlpha = false; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; tick(); return t; };
  const [leaves, grass] = await Promise.all([atlas('leaves.webp'), atlas('grass.webp'), ...jobs]); for (const t of [G, GN, B, BN]) { t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; }; } return { G, GN, B, BN, leaves, grass };
}
export function canvasTex(w, h, draw, o = {}) { const c = cv(w, h), g = c.getContext('2d', { willReadFrequently: true }); draw(g, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; Object.assign(t, o); t.ctx = g; return t; }
