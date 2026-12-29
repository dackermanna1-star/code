// Every surface is painted here at load. No image files.
import * as THREE from '../../vendor/three.module.min.js';

let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const R = (a, b) => a + rnd() * (b - a);

export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
export function tex(c, { repeat, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (repeat) t.repeat.set(...repeat); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Thumb-prints and tool marks: what makes clay read as clay.
export const clayBump = () => canvas(512, 512, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 190; i++) {
    const x = R(0, w), y = R(0, h), r = R(14, 60), v = R(0, 1) > .5 ? 255 : 0;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${v},${v},${v},.16)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 26; i++) { // fingerprints
    const x = R(0, w), y = R(0, h), a = R(0, 6.28); g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = 'rgba(40,40,40,.20)'; g.lineWidth = 1.4;
    for (let k = 3; k < 22; k += 3.4) { g.beginPath(); g.ellipse(0, k * .3, k * .8, k * 1.15, 0, 0, 6.28); g.stroke(); }
    g.restore();
  }
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${rnd() > .5 ? 255 : 0},0,0,.07)`; g.fillRect(R(0, w), R(0, h), R(1, 3), R(1, 3)); }
});

export const knit = (base, dark, light, rib = 0) => canvas(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h); const s = 16;
  for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
    const o = R(-1, 1);
    for (const m of [-1, 1]) {
      g.save(); g.translate(x + s / 2 + m * s * .22, y + s / 2 + o); g.rotate(m * .5);
      g.fillStyle = dark; g.beginPath(); g.ellipse(1, 2, s * .25, s * .56, 0, 0, 6.28); g.fill();
      g.fillStyle = rib && (x / s) % rib === 0 ? dark : base; g.beginPath(); g.ellipse(0, 0, s * .24, s * .52, 0, 0, 6.28); g.fill();
      g.strokeStyle = light; g.globalAlpha = .35; g.lineWidth = 1.4; g.beginPath(); g.ellipse(-1, -1, s * .12, s * .4, 0, 0, 6.28); g.stroke(); g.globalAlpha = 1; g.restore();
    }
  }
});
export const felt = (base) => canvas(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 3800; i++) { const x = R(0, w), y = R(0, h), a = R(0, 6.28), l = R(3, 11); g.strokeStyle = rnd() > .5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.11)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
});
export const planks = (cols, n = 8, vertical = true) => canvas(1024, 1024, (g, w, h) => {
  const s = w / n;
  for (let i = 0; i < n; i++) {
    const c = cols[Math.floor(rnd() * cols.length)]; g.fillStyle = c;
    vertical ? g.fillRect(i * s, 0, s, h) : g.fillRect(0, i * s, w, s);
    for (let k = 0; k < 46; k++) {
      g.strokeStyle = `rgba(${rnd() > .6 ? '255,230,190' : '20,8,0'},${R(.03, .11)})`; g.lineWidth = R(.6, 2.6); g.beginPath();
      const o = i * s + R(3, s - 3), wob = R(-7, 7);
      if (vertical) { g.moveTo(o, 0); g.bezierCurveTo(o + wob, h * .3, o - wob, h * .6, o + wob * .5, h); } else { g.moveTo(0, o); g.bezierCurveTo(w * .3, o + wob, w * .6, o - wob, w, o + wob * .5); } g.stroke();
    }
    if (rnd() > .4) { const q = R(80, h - 80), o = i * s + s / 2; g.fillStyle = 'rgba(20,8,0,.35)'; g.beginPath(); vertical ? g.ellipse(o, q, 7, 13, 0, 0, 6.28) : g.ellipse(q, o, 13, 7, 0, 0, 6.28); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,.6)'; vertical ? g.fillRect(i * s, 0, 3, h) : g.fillRect(0, i * s, w, 3);
    const e = R(100, h - 100); g.fillStyle = 'rgba(0,0,0,.45)'; vertical ? g.fillRect(i * s, e, s, 3) : g.fillRect(e, i * s, 3, s);
  }
});
export const plaster = (base) => canvas(512, 512, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) { g.save(); g.translate(R(0, w), R(0, h)); g.rotate(R(-.5, .5)); g.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.028)' : 'rgba(0,0,0,.05)'; g.fillRect(-R(20, 70), 0, R(40, 140), R(6, 22)); g.restore(); }
});
export const rug = () => canvas(512, 320, (g, w, h) => {
  g.fillStyle = '#7d2f26'; g.fillRect(0, 0, w, h);
  const bands = ['#d9a441', '#1f4a4d', '#e9dcc0', '#7d2f26', '#1f4a4d', '#d9a441'];
  bands.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 8; const o = 10 + i * 14; g.strokeRect(o, o, w - o * 2, h - o * 2); });
  for (let x = 120; x < w - 100; x += 46) for (let y = 116; y < h - 100; y += 44) { g.fillStyle = (x + y) % 3 ? '#d9a441' : '#e9dcc0'; g.beginPath(); g.moveTo(x, y - 15); g.lineTo(x + 15, y); g.lineTo(x, y + 15); g.lineTo(x - 15, y); g.fill(); }
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},.07)`; g.fillRect(R(0, w), R(0, h), 1, R(2, 5)); }
});
export const sleeve = i => canvas(128, 128, (g) => {
  const P = [['#e0a93b', '#7d2f26', '#0f3a3d'], ['#b5432e', '#efe6d2', '#22211f'], ['#1f5c5f', '#e9dcc0', '#e0a93b'], ['#efe6d2', '#b5432e', '#1f4a4d'], ['#3b2a4a', '#d98a6a', '#efe6d2'], ['#6b7f4a', '#efe6d2', '#7d2f26']][i % 6];
  g.fillStyle = P[0]; g.fillRect(0, 0, 128, 128); g.fillStyle = P[1];
  const k = i % 5;
  if (k === 0) for (let r = 56; r > 6; r -= 12) { g.fillStyle = P[1 + (r / 12 | 0) % 2]; g.beginPath(); g.arc(64, 70, r, 0, 6.3); g.fill(); }
  if (k === 1) for (let y = 0; y < 8; y++) { g.fillStyle = P[1 + y % 2]; g.fillRect(12, 20 + y * 12, 20 + ((y * 37 + i * 13) % 80), 8); }
  if (k === 2) { g.beginPath(); g.moveTo(10, 118); g.lineTo(64, 26); g.lineTo(118, 118); g.fill(); g.fillStyle = P[2]; g.beginPath(); g.arc(88, 38, 14, 0, 6.3); g.fill(); }
  if (k === 3) for (let q = 0; q < 9; q++) { g.fillStyle = P[1 + q % 2]; g.beginPath(); g.ellipse(24 + q % 3 * 40, 28 + (q / 3 | 0) * 38, 15, 10, q, 0, 6.3); g.fill(); }
  if (k === 4) { g.lineWidth = 9; g.strokeStyle = P[1]; for (let q = 0; q < 5; q++) { g.beginPath(); for (let x = 0; x <= 128; x += 8) g.lineTo(x, 26 + q * 20 + Math.sin(x / 14 + q) * 8); g.stroke(); } }
});
export const photo = i => canvas(200, 150, (g, w, h) => {
  const bg = ['#8c8068', '#7a7468', '#94866d', '#6d6a60', '#887b60', '#7f7867'][i % 6]; g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, h * .68, w, h);
  const person = (x, s, hair, coat) => { g.fillStyle = coat; g.beginPath(); g.ellipse(x, h * .95, 27 * s, 48 * s, 0, 0, 6.3); g.fill(); g.fillStyle = '#c9b291'; g.beginPath(); g.ellipse(x, h * .95 - 58 * s, 14 * s, 18 * s, 0, 0, 6.3); g.fill(); g.fillStyle = hair; g.beginPath(); g.ellipse(x, h * .95 - 68 * s, 16 * s, 12 * s, 0, 0, 6.3); g.fill(); };
  if (i === 0) { person(100, 1.1, '#2e2a24', '#3f3a33'); g.strokeStyle = '#1c1a17'; g.lineWidth = 5; g.beginPath(); g.arc(100, 72, 21, 0, 3.14); g.stroke(); }          // first night, headphones upside down
  if (i === 1) { person(60, .9, '#2a2622', '#50483c'); person(128, .55, '#332c25', '#6a5d49'); person(164, .45, '#1f1c19', '#3d4a4a'); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3; g.strokeRect(108, 40, 82, 104); } // behind the glass
  if (i === 2) { g.fillStyle = '#bdb296'; g.beginPath(); g.moveTo(86, 130); g.lineTo(92, 34); g.lineTo(108, 34); g.lineTo(114, 130); g.fill(); g.fillStyle = '#5a5344'; g.fillRect(88, 24, 24, 14); }
  if (i === 3) { person(74, .8, '#2a2622', '#544a3c'); person(126, .85, '#8a8478', '#443d34'); }
  if (i === 4) { g.fillStyle = '#3c362c'; g.fillRect(24, 76, 152, 40); g.fillStyle = '#d6c7a4'; g.fillRect(24, 100, 152, 12); person(100, .7, '#2a2622', '#6d5f49'); }
  if (i === 5) { person(50, .7, '#2a2622', '#50483c'); person(98, .72, '#3a3229', '#5b5a4c'); person(146, .7, '#1f1c19', '#443d34'); }
  const v = g.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, 130); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(30,18,4,.55)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
});
export const label = (text, { w = 256, h = 64, bg = '#efe6d2', fg = '#22211f', font = '700 34px "Atkinson Hyperlegible", sans-serif' } = {}) => canvas(w, h, g => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2); });
