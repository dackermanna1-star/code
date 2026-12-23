import * as THREE from 'three';
import { U, noiseTexture } from './shared';
import { SIGNS } from './surface';
import { RNG } from '../core/math';

/** Loads the photo-scanned material layers into two sampler2DArrays. */
export async function loadSurfaceTextures(base: string, size: number, aniso: number, onProgress: (f: number) => void) {
  const man = await (await fetch(`${base}tex/manifest.json`)).json() as { layers: { tile: number }[] };
  const n = man.layers.length, C = new Uint8Array(size * size * 4 * n), N = new Uint8Array(size * size * 4 * n);
  let done = 0;
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const cx = cv.getContext('2d', { willReadFrequently: true })!;
  const one = async (url: string) => { const b = await (await fetch(url)).blob(); return createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); };
  await Promise.all(man.layers.flatMap((_, i) => ([['c', C], ['n', N]] as const).map(async ([s, arr]) => {
    const im = await one(`${base}tex/${i}_${s}.webp`);
    cx.drawImage(im, 0, 0, size, size); arr.set(cx.getImageData(0, 0, size, size).data, i * size * size * 4); im.close();
    onProgress(++done / (n * 2));
  })));
  const mk = (d: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataArrayTexture(d as Uint8Array<ArrayBuffer>, size, size, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  U.uTexC.value = mk(C, true); U.uTexN.value = mk(N, false); U.uNoise.value = noiseTexture();
  man.layers.forEach((l, i) => (U.uTile.value[i] = l.tile));
  SIGNS.value = signAtlas(aniso);
}

export const SIGN_NAMES = ['CALDER DELI', 'PAWN & LOAN', 'LUCKY 7 LIQUOR', 'TONY’S PIZZERIA', 'WASH N FOLD', 'KOWALSKI BROS', 'NAILS • SPA', 'CITY MARKET', 'ELM ST. DINER', 'CHECKS CASHED', 'BARBER SHOP', 'PHARMACY',
  'NOODLE HOUSE', 'IRON & OAK', 'GOLD COAST BANK', 'VINYL REVIVAL', 'HARDWARE', 'BLUE NOTE BAR', 'CAFÉ MERIDIAN', 'PHO 88', 'TATTOO', 'JEWELERS', 'DOLLAR DEPOT', 'MATTRESS KING', 'QUICKMART', 'BURGER BARN', 'FUEL STOP', 'AUTO PARTS', 'CALDER MOTORS', 'FURNITURE', 'BOOKS', 'FOR LEASE'];
/** uv rects in the 2048 atlas: [u0,v0,u1,v1] */
const R = (x: number, y: number, w: number, h: number): [number, number, number, number] => [x / 2048 + 0.0005, 1 - (y + h) / 2048 + 0.0005, (x + w) / 2048 - 0.0005, 1 - y / 2048 - 0.0005];
export const ATLAS = {
  sign: (i: number) => R((i % 4) * 512, Math.floor((i % 32) / 4) * 128, 512, 128),
  billboard: (i: number) => R((i % 4) * 512, 1024 + Math.floor((i % 8) / 4) * 200, 512, 200),
  graffiti: (i: number) => R((i % 8) * 256, 1424, 256, 200),
  poster: (i: number) => R((i % 10) * 128, 1624, 128, 176),
  street: (i: number) => R(1280 + (i % 3) * 256, 1624 + Math.floor((i % 6) / 3) * 64, 256, 64),
  stop: R(1280, 1752, 128, 128), noPark: R(1408, 1752, 96, 128), manhole: R(1504, 1752, 128, 128), grate: R(1632, 1752, 128, 128), arrow: R(1760, 1752, 128, 128), warn: R(1888, 1752, 128, 128),
  highway: (i: number) => R((i % 3) * 420, 1800, 420, 180), shopfront: (i: number) => R(1280 + (i % 3) * 256, 1880, 256, 168), stripes: R(0, 1984, 512, 60), oneway: R(512, 1984, 256, 60),
};
function signAtlas(aniso: number) {
  const S = 2048, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d')!, g = new RNG(4242);
  c.clearRect(0, 0, S, S); c.textAlign = 'center'; c.textBaseline = 'middle';
  const fonts = ['900 {s}px Overpass Variable, Arial Narrow, sans-serif', '700 {s}px Georgia, serif', '800 {s}px Overpass Variable, sans-serif', 'italic 900 {s}px Overpass Variable, sans-serif'];
  const text = (t: string, x: number, y: number, w: number, s: number, f: string) => { let z = s; do { c.font = f.replace('{s}', String(z)); z -= 2; } while (c.measureText(t).width > w && z > 8); c.fillText(t, x, y); };
  const pal = [['#7d1111', '#f6ead2'], ['#0f3d2b', '#f2e2b0'], ['#13233f', '#f7f4ea'], ['#e9e2cf', '#1c1a17'], ['#d9a514', '#1c1a17'], ['#1b1b1d', '#ff5348'], ['#1b1b1d', '#5ad1ff'], ['#c43b1a', '#fff4dd'], ['#f2f1ec', '#b3201c'], ['#25504f', '#f2f1ec']];
  SIGN_NAMES.forEach((n, i) => {
    const x = (i % 4) * 512, y = Math.floor(i / 4) * 128, [bg, fg] = pal[(i * 7 + 3) % pal.length];
    c.fillStyle = bg; c.fillRect(x, y, 512, 128); c.strokeStyle = fg; c.globalAlpha = 0.55; c.lineWidth = 4; if (i % 3) c.strokeRect(x + 9, y + 9, 494, 110); c.globalAlpha = 1;
    c.fillStyle = fg; text(n, x + 256, y + (i % 2 ? 58 : 68), 450, 76, fonts[i % 4]); if (i % 2) { c.globalAlpha = 0.85; text(['EST. 1948', 'OPEN LATE', 'SINCE 1971', 'WALK-INS WELCOME', '24 HOURS', 'FAMILY OWNED'][i % 6], x + 256, y + 104, 400, 22, fonts[2]); c.globalAlpha = 1; }
    for (let k = 0; k < 26; k++) { c.fillStyle = `rgba(30,22,14,${g.range(0.03, 0.12)})`; c.fillRect(x + g.range(0, 512), y, g.range(1, 5), g.range(10, 128)); }
  });
  const ads: [string, string, string, string][] = [['INJURED IN A WRECK?', 'CALL VANCE & DORSEY', '#15151a', '#f5c518'], ['BRANNOCK', 'THE NEW VANDAL. ANSWERS TO NO ONE.', '#6e0f10', '#ffffff'], ['COLD. DARK. LOCAL.', 'IRONWORKS STOUT', '#20160f', '#e8c890'], ['WKLD 98.7', 'THE SOUND OF CALDER', '#123a63', '#ffffff'],
    ['SEATBELTS SAVE LIVES', 'CALDER DEPT. OF TRANSPORTATION', '#e8e6df', '#123a63'], ['SLOW DOWN.', 'SOMEONE’S KID WALKS HERE', '#f1b51c', '#141414'], ['BAIL BONDS 24/7', 'WE GET YOU OUT', '#0f3d2b', '#f7f4ea'], ['PIER 9 SEAFOOD', 'NEXT EXIT', '#0b5a6e', '#ffffff']];
  ads.forEach(([a, b, bg, fg], i) => {
    const x = (i % 4) * 512, y = 1024 + Math.floor(i / 4) * 200; const gr = c.createLinearGradient(x, y, x + 512, y + 200); gr.addColorStop(0, bg); gr.addColorStop(1, new THREE.Color(bg).multiplyScalar(0.55).getStyle()); c.fillStyle = gr; c.fillRect(x, y, 512, 200);
    c.fillStyle = fg; text(a, x + 256, y + 82, 470, 84, fonts[0]); c.globalAlpha = 0.9; text(b, x + 256, y + 150, 460, 30, fonts[2]); c.globalAlpha = 1;
  });
  const tags = ['VOID', 'KRASH', 'NTH', 'SMOG', 'ZERO', 'RIOT', 'EKO', '215']; const cols = ['#e63e6d', '#2fb8ff', '#f4f4f4', '#7ae04a', '#ffb01f', '#c45bff', '#101010', '#ff5a1f'];
  tags.forEach((t, i) => { const x = i * 256 + 128, y = 1524; c.save(); c.translate(x, y); c.rotate(g.range(-0.12, 0.1)); c.transform(1, 0, -0.25, 1, 0, 0); c.lineJoin = 'round'; c.font = `900 ${t.length > 4 ? 76 : 100}px Overpass Variable, sans-serif`; c.lineWidth = 16; c.strokeStyle = '#141414'; c.strokeText(t, 0, 0, 220); c.lineWidth = 8; c.strokeStyle = '#f4f4f4'; c.strokeText(t, 0, 0, 220); c.fillStyle = cols[i]; c.fillText(t, 0, 0, 220); for (let k = 0; k < 5; k++) { c.fillRect(g.range(-90, 90), 20, 3, g.range(10, 50)); } c.restore(); });
  for (let i = 0; i < 10; i++) { const x = i * 128, y = 1624; c.fillStyle = pal[i % pal.length][0]; c.fillRect(x + 6, y + 6, 116, 164); c.fillStyle = pal[i % pal.length][1]; text(['LIVE', 'MISSING', 'VOTE', 'RAVE', 'FIGHT NIGHT', 'SALE', 'ROOMS', 'JAZZ', 'WE BUY CARS', 'LOST CAT'][i], x + 64, y + 50, 100, 34, fonts[0]); for (let k = 0; k < 5; k++) { c.globalAlpha = 0.6; c.fillRect(x + 20, y + 86 + k * 14, g.range(40, 88), 5); } c.globalAlpha = 1; }
  ['FOUNDRY ST', 'CALDER AVE', 'EXCHANGE BLVD', 'MILL ST', 'HARBOR RD', 'UNION AVE'].forEach((t, i) => { const x = 1280 + (i % 3) * 256, y = 1624 + Math.floor(i / 3) * 64; c.fillStyle = '#00573f'; c.fillRect(x, y, 256, 64); c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(x + 5, y + 5, 246, 54); c.fillStyle = '#fff'; text(t, x + 128, y + 35, 226, 40, fonts[2]); });
  // regulatory signs and ironwork
  const oct = (x: number, y: number, r: number) => { c.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + (k * Math.PI) / 4; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); };
  c.fillStyle = '#fff'; oct(1344, 1816, 64); c.fill(); c.fillStyle = '#b01219'; oct(1344, 1816, 58); c.fill(); c.fillStyle = '#fff'; text('STOP', 1344, 1820, 96, 46, fonts[0]);
  c.fillStyle = '#f5f5f0'; c.fillRect(1410, 1754, 92, 124); c.fillStyle = '#b01219'; text('NO', 1456, 1786, 80, 34, fonts[0]); text('PARKING', 1456, 1822, 80, 24, fonts[0]);
  c.fillStyle = '#2b2a28'; c.beginPath(); c.arc(1568, 1816, 62, 0, 7); c.fill(); c.strokeStyle = '#57534d'; c.lineWidth = 4; for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(1568 + k * 15, 1770); c.lineTo(1568 + k * 15, 1862); c.moveTo(1522, 1816 + k * 15); c.lineTo(1614, 1816 + k * 15); c.stroke(); } c.beginPath(); c.arc(1568, 1816, 56, 0, 7); c.stroke();
  c.fillStyle = '#3a3835'; c.fillRect(1634, 1754, 124, 124); c.fillStyle = '#0a0a0a'; for (let k = 0; k < 7; k++) c.fillRect(1642 + k * 16.5, 1762, 9, 108);
  c.fillStyle = '#e8a20c'; c.save(); c.translate(1952, 1816); c.rotate(Math.PI / 4); c.fillRect(-44, -44, 88, 88); c.restore(); c.fillStyle = '#111'; text('ROAD', 1952, 1804, 70, 24, fonts[0]); text('WORK', 1952, 1830, 70, 24, fonts[0]);
  [['EXIT 7', 'Downtown', '1/4 MILE'], ['EXPRESSWAY', 'River Crossing', 'South Shore'], ['EXIT 9', 'Pier District', 'KEEP RIGHT']].forEach(([a, b, d], i) => { const x = i * 420, y = 1800; c.fillStyle = '#006747'; c.fillRect(x + 4, y + 4, 412, 172); c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(x + 12, y + 12, 396, 156); c.fillStyle = '#fff'; text(a, x + 210, y + 44, 370, 34, fonts[2]); text(b, x + 210, y + 92, 370, 54, fonts[2]); text(d, x + 210, y + 142, 370, 34, fonts[2]); });
  for (let i = 0; i < 3; i++) { // shop display backdrops
    const x = 1280 + i * 256, y = 1880; const gr = c.createLinearGradient(0, y, 0, y + 168); gr.addColorStop(0, ['#caa777', '#c9d0d4', '#d8b0a0'][i]); gr.addColorStop(1, '#4b3a2a'); c.fillStyle = gr; c.fillRect(x, y, 256, 168);
    for (let r = 0; r < 3; r++) { c.fillStyle = '#3a2c20'; c.fillRect(x, y + 48 + r * 42, 256, 5); for (let k = 0; k < 20; k++) { const h = g.range(12, 34); c.fillStyle = `hsl(${g.int(0, 360)},${g.int(15, 60)}%,${g.int(25, 65)}%)`; c.fillRect(x + 4 + k * 12.6, y + 48 + r * 42 - h, g.range(6, 11), h); } }
  }
  for (let k = 0; k < 12; k++) { c.fillStyle = k % 2 ? '#e9e9e6' : '#d65a12'; c.beginPath(); c.moveTo(k * 44, 1984); c.lineTo(k * 44 + 44, 1984); c.lineTo(k * 44 + 14, 2044); c.lineTo(k * 44 - 30, 2044); c.fill(); }
  c.fillStyle = '#111'; c.fillRect(512, 1984, 256, 60); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(520, 2014); c.lineTo(556, 1990); c.lineTo(556, 2004); c.lineTo(760, 2004); c.lineTo(760, 2024); c.lineTo(556, 2024); c.lineTo(556, 2038); c.fill(); c.fillStyle = '#111'; text('ONE WAY', 660, 2015, 160, 22, fonts[0]);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
