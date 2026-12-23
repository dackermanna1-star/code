// Procedural packaging art. Every product gets one 512x512 layer:
//   top half 512x256 = front/back face, bottom-left 256² = sides, bottom-right 256² = top face
import { rng, clamp } from '../util.js';

const T = Math.PI * 2;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgb = (c, a = 1) => `rgba(${c.map((v) => Math.round(clamp(v, 0, 255))).join(',')},${a})`;
const shade = (h, k) => {
  const c = hex(h);
  return rgb(c.map((v) => (k > 1 ? v + (255 - v) * (k - 1) : v * k)));
};
const lum = (h) => {
  const c = hex(h);
  return (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
};
const inkOn = (h) => (lum(h) > 0.56 ? '#1d1a17' : '#ffffff');
const F = {
  heavy: '"Helvetica Neue","Arial Black",Impact,Arial,sans-serif',
  cond: '"Avenir Next Condensed","Arial Narrow",Impact,"Liberation Sans Narrow",Arial,sans-serif',
  serif: 'Georgia,"Times New Roman","Liberation Serif",serif',
  sans: '"Helvetica Neue",Arial,"Liberation Sans",sans-serif',
};
function text(g, s, x, y, maxW, size, font, color, o = {}) {
  g.save();
  let px = size;
  g.font = `${o.italic ? 'italic ' : ''}${o.w || 800} ${px}px ${font}`;
  const w = g.measureText(s).width;
  if (w > maxW) {
    px *= maxW / w;
    g.font = `${o.italic ? 'italic ' : ''}${o.w || 800} ${px}px ${font}`;
  }
  g.textAlign = o.align || 'center';
  g.textBaseline = 'middle';
  g.translate(x, y);
  if (o.rot) g.rotate(o.rot);
  if (o.stroke) {
    g.lineJoin = 'round';
    g.lineWidth = px * (o.sw || 0.16);
    g.strokeStyle = o.stroke;
    g.strokeText(s, 0, 0);
  }
  if (o.shadow) {
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillText(s, px * 0.04, px * 0.05);
  }
  g.fillStyle = color;
  g.fillText(s, 0, 0);
  g.restore();
  return px;
}
function vgrad(g, x, y, w, h, stops) {
  const q = g.createLinearGradient(0, y, 0, y + h);
  stops.forEach(([t, c]) => q.addColorStop(t, c));
  g.fillStyle = q;
  g.fillRect(x, y, w, h);
}
function blob(g, x, y, r, c, hi = 1.5, lo = 0.5) {
  const q = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.08, x, y, r);
  q.addColorStop(0, shade(c, hi));
  q.addColorStop(0.55, c);
  q.addColorStop(1, shade(c, lo));
  g.fillStyle = q;
}
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

// --- food / object illustrations ------------------------------------------------------------------
const FOOD = {
  cookie(g, x, y, r, R) {
    blob(g, x, y, r, '#c08a4a', 1.35, 0.5);
    g.beginPath();
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * T,
        q = r * (0.95 + R() * 0.07);
      g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    g.fill();
    for (let i = 0; i < 9; i++) {
      const a = R() * T,
        q = Math.sqrt(R()) * r * 0.78,
        s = r * (0.09 + R() * 0.09);
      g.fillStyle = '#2d160c';
      g.beginPath();
      g.ellipse(x + Math.cos(a) * q, y + Math.sin(a) * q, s, s * 0.8, a, 0, T);
      g.fill();
      g.fillStyle = 'rgba(255,220,180,.25)';
      g.beginPath();
      g.arc(x + Math.cos(a) * q - s * 0.3, y + Math.sin(a) * q - s * 0.3, s * 0.3, 0, T);
      g.fill();
    }
  },
  cracker(g, x, y, r, R) {
    g.save();
    g.translate(x, y);
    g.rotate(R() * 0.8 - 0.4);
    const q = g.createLinearGradient(-r, -r, r, r);
    q.addColorStop(0, '#f0cf8c');
    q.addColorStop(1, '#bf8537');
    g.fillStyle = q;
    rr(g, -r * 0.8, -r * 0.8, r * 1.6, r * 1.6, r * 0.16);
    g.fill();
    g.fillStyle = 'rgba(110,60,15,.6)';
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        g.beginPath();
        g.arc(i * r * 0.42, j * r * 0.42, r * 0.06, 0, T);
        g.fill();
      }
    g.restore();
  },
  chip(g, x, y, r, R) {
    g.save();
    g.translate(x, y);
    g.rotate(R() * T);
    const q = g.createLinearGradient(-r, -r * 0.5, r, r * 0.6);
    q.addColorStop(0, '#ffe9a0');
    q.addColorStop(0.5, '#edb63c');
    q.addColorStop(1, '#b87716');
    g.fillStyle = q;
    g.beginPath();
    g.ellipse(0, 0, r, r * 0.68, 0, 0, T);
    g.fill();
    g.strokeStyle = 'rgba(150,85,10,.4)';
    g.lineWidth = r * 0.06;
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(-r * 0.75, i * r * 0.2);
      g.quadraticCurveTo(0, i * r * 0.2 - r * 0.18, r * 0.75, i * r * 0.2);
      g.stroke();
    }
    g.restore();
  },
  nut(g, x, y, r, R) {
    g.save();
    g.translate(x, y);
    g.rotate(R() * T);
    blob(g, 0, 0, r, R() < 0.5 ? '#a4622c' : '#c99252');
    g.beginPath();
    g.ellipse(0, 0, r, r * 0.58, 0, 0, T);
    g.fill();
    g.strokeStyle = 'rgba(60,28,8,.45)';
    g.lineWidth = r * 0.06;
    for (let i = -1; i <= 1; i++) {
      g.beginPath();
      g.moveTo(-r * 0.8, 0);
      g.quadraticCurveTo(0, i * r * 0.55, r * 0.8, 0);
      g.stroke();
    }
    g.restore();
  },
  berry(g, x, y, r, R) {
    const c = R() < 0.5 ? '#3a4a9c' : '#c02447';
    blob(g, x, y, r * 0.7, c, 1.6, 0.4);
    g.beginPath();
    g.arc(x, y, r * 0.7, 0, T);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.5)';
    g.beginPath();
    g.arc(x - r * 0.25, y - r * 0.28, r * 0.12, 0, T);
    g.fill();
  },
  popcorn(g, x, y, r, R) {
    for (let i = 0; i < 6; i++) {
      const a = R() * T,
        q = r * 0.45,
        s = r * (0.4 + R() * 0.2);
      blob(g, x + Math.cos(a) * q, y + Math.sin(a) * q, s, '#f4c04a', 1.8, 0.72);
      g.beginPath();
      g.arc(x + Math.cos(a) * q, y + Math.sin(a) * q, s, 0, T);
      g.fill();
    }
  },
  bean(g, x, y, r, R) {
    g.save();
    g.translate(x, y);
    g.rotate(R() * T);
    blob(g, 0, 0, r * 0.85, '#4a2814', 1.35, 0.35);
    g.beginPath();
    g.ellipse(0, 0, r * 0.85, r * 0.56, 0, 0, T);
    g.fill();
    g.strokeStyle = '#180a04';
    g.lineWidth = r * 0.09;
    g.beginPath();
    g.moveTo(-r * 0.8, 0);
    g.quadraticCurveTo(-r * 0.2, r * 0.22, 0, 0);
    g.quadraticCurveTo(r * 0.2, -r * 0.22, r * 0.8, 0);
    g.stroke();
    g.restore();
  },
  olive(g, x, y, r, R) {
    blob(g, x, y, r * 0.8, '#7d8c33', 1.5, 0.45);
    g.beginPath();
    g.ellipse(x, y, r * 0.8, r * 0.62, R(), 0, T);
    g.fill();
    g.fillStyle = '#c2331f';
    g.beginPath();
    g.arc(x + r * 0.4, y, r * 0.16, 0, T);
    g.fill();
  },
  tomato(g, x, y, r) {
    blob(g, x, y, r * 0.95, '#cf2a1b', 1.5, 0.45);
    g.beginPath();
    g.ellipse(x, y, r * 0.95, r * 0.85, 0, 0, T);
    g.fill();
    g.fillStyle = '#2f6b26';
    for (let i = 0; i < 5; i++) {
      g.save();
      g.translate(x, y - r * 0.62);
      g.rotate((i / 5) * T);
      g.beginPath();
      g.ellipse(0, r * 0.2, r * 0.07, r * 0.24, 0, 0, T);
      g.fill();
      g.restore();
    }
  },
  choc(g, x, y, r, R) {
    g.save();
    g.translate(x, y);
    g.rotate(R() * 0.9 - 0.45);
    g.fillStyle = '#24100a';
    rr(g, -r * 0.85, -r * 0.7, r * 1.7, r * 1.5, r * 0.1);
    g.fill();
    const q = g.createLinearGradient(-r, -r, r, r);
    q.addColorStop(0, '#7a4326');
    q.addColorStop(1, '#371a0f');
    g.fillStyle = q;
    rr(g, -r * 0.85, -r * 0.85, r * 1.7, r * 1.5, r * 0.1);
    g.fill();
    g.strokeStyle = 'rgba(255,210,170,.25)';
    g.lineWidth = r * 0.06;
    rr(g, -r * 0.6, -r * 0.62, r * 1.2, r * 1.04, r * 0.06);
    g.stroke();
    g.restore();
  },
  bar(g, x, y, r, R) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.3);
    g.fillStyle = '#4a2a18';
    rr(g, -r * 1.3, -r * 0.42, r * 2.6, r * 0.95, r * 0.16);
    g.fill();
    g.fillStyle = '#8a5a34';
    rr(g, -r * 1.3, -r * 0.5, r * 2.6, r * 0.82, r * 0.16);
    g.fill();
    for (let i = 0; i < 16; i++) {
      g.fillStyle = R() < 0.5 ? '#d8a765' : '#3a1d10';
      g.beginPath();
      g.arc((R() - 0.5) * r * 2.3, (R() - 0.55) * r * 0.6, r * 0.09, 0, T);
      g.fill();
    }
    g.restore();
  },
  gummy(g, x, y, r, R) {
    const c = ['#d9252f', '#f39a1c', '#5aa52c', '#7a3aa8', '#f1cf2c'][Math.floor(R() * 5)];
    blob(g, x, y, r * 0.75, c, 1.7, 0.6);
    rr(g, x - r * 0.65, y - r * 0.65, r * 1.3, r * 1.3, r * 0.5);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.45)';
    g.beginPath();
    g.ellipse(x - r * 0.25, y - r * 0.32, r * 0.22, r * 0.1, -0.6, 0, T);
    g.fill();
  },
  candy(g, x, y, r, R) {
    g.save();
    g.translate(x, y);
    g.rotate(R() * T);
    const c = ['#d9252f', '#f3b01c', '#2c7fc4', '#5a2d18', '#3a9a4c'][Math.floor(R() * 5)];
    g.fillStyle = shade(c, 0.8);
    g.beginPath();
    g.moveTo(-r * 0.5, 0);
    g.lineTo(-r, -r * 0.38);
    g.lineTo(-r, r * 0.38);
    g.closePath();
    g.moveTo(r * 0.5, 0);
    g.lineTo(r, -r * 0.38);
    g.lineTo(r, r * 0.38);
    g.closePath();
    g.fill();
    blob(g, 0, 0, r * 0.7, c, 1.7, 0.55);
    rr(g, -r * 0.62, -r * 0.4, r * 1.24, r * 0.8, r * 0.2);
    g.fill();
    g.restore();
  },
  pretzel(g, x, y, r, R) {
    g.save();
    g.translate(x, y);
    g.rotate(R() * T);
    for (const [w, c] of [
      [0.34, '#6b3310'],
      [0.24, '#b26a26'],
      [0.09, '#e0a354'],
    ]) {
      g.strokeStyle = c;
      g.lineWidth = r * w;
      g.beginPath();
      g.arc(-r * 0.34, 0, r * 0.42, 0, T);
      g.moveTo(r * 0.76, 0);
      g.arc(r * 0.34, 0, r * 0.42, 0, T);
      g.stroke();
    }
    g.restore();
  },
  pistachio(g, x, y, r, R) {
    g.save();
    g.translate(x, y);
    g.rotate(R() * T);
    blob(g, 0, 0, r * 0.85, '#dcc08e', 1.4, 0.6);
    g.beginPath();
    g.ellipse(0, 0, r * 0.85, r * 0.6, 0, 0, T);
    g.fill();
    g.fillStyle = '#86a53a';
    g.beginPath();
    g.ellipse(r * 0.1, 0, r * 0.66, r * 0.24, 0, 0, T);
    g.fill();
    g.restore();
  },
  ring(g, x, y, r, R) {
    g.save();
    g.translate(x, y);
    g.scale(1, 0.5 + R() * 0.5);
    g.strokeStyle = '#a8681e';
    g.lineWidth = r * 0.5;
    g.beginPath();
    g.arc(0, 0, r * 0.5, 0, T);
    g.stroke();
    g.strokeStyle = '#e0a649';
    g.lineWidth = r * 0.3;
    g.beginPath();
    g.arc(-r * 0.03, -r * 0.05, r * 0.5, 0, T);
    g.stroke();
    g.restore();
  },
  pasta(g, x, y, r, R) {
    g.save();
    g.translate(x, y);
    g.rotate(R() * T);
    const q = g.createLinearGradient(0, -r * 0.3, 0, r * 0.3);
    q.addColorStop(0, '#fbe3a2');
    q.addColorStop(1, '#c8913a');
    g.fillStyle = q;
    g.beginPath();
    g.moveTo(-r, -r * 0.1);
    g.lineTo(r * 0.7, -r * 0.28);
    g.lineTo(r, r * 0.1);
    g.lineTo(-r * 0.7, r * 0.28);
    g.closePath();
    g.fill();
    g.restore();
  },
  drop(g, x, y, r) {
    const q = g.createLinearGradient(x - r, y - r, x + r, y + r);
    q.addColorStop(0, '#e8f8ff');
    q.addColorStop(0.5, '#6fc0ea');
    q.addColorStop(1, '#1b6fb0');
    g.fillStyle = q;
    g.beginPath();
    g.moveTo(x, y - r);
    g.bezierCurveTo(x + r * 0.3, y - r * 0.3, x + r * 0.75, y + r * 0.1, x + r * 0.62, y + r * 0.5);
    g.arc(x, y + r * 0.42, r * 0.62, 0.1, Math.PI - 0.1);
    g.bezierCurveTo(x - r * 0.75, y + r * 0.1, x - r * 0.3, y - r * 0.3, x, y - r);
    g.fill();
  },
  grain(g, x, y, r, R) {
    g.save();
    g.translate(x, y);
    g.rotate(R() * 1.2 - 0.6);
    g.strokeStyle = '#a9782a';
    g.lineWidth = r * 0.06;
    g.beginPath();
    g.moveTo(0, r);
    g.lineTo(0, -r * 0.7);
    g.stroke();
    g.fillStyle = '#d9a441';
    for (let i = 0; i < 5; i++)
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(s * r * 0.16, -r * 0.7 + i * r * 0.26, r * 0.1, r * 0.2, s * 0.5, 0, T);
        g.fill();
      }
    g.restore();
  },
  splash(g, x, y, r, R) {
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * T,
        q = r * (i % 2 ? 0.55 : 0.8 + R() * 0.5);
      g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8);
    }
    g.fill();
  },
  bolt(g, x, y, r) {
    g.fillStyle = '#ffe14a';
    g.beginPath();
    [
      [0.2, -1],
      [-0.55, 0.15],
      [-0.05, 0.15],
      [-0.25, 1],
      [0.55, -0.2],
      [0.05, -0.2],
    ].forEach(([a, b]) => g.lineTo(x + a * r, y + b * r));
    g.fill();
  },
  roll(g, x, y, r) {
    const q = g.createLinearGradient(x - r * 0.7, 0, x + r * 0.7, 0);
    q.addColorStop(0, '#c9d3da');
    q.addColorStop(0.35, '#ffffff');
    q.addColorStop(1, '#b4bfc8');
    g.fillStyle = q;
    g.fillRect(x - r * 0.62, y - r * 0.7, r * 1.24, r * 1.5);
    g.fillStyle = '#eef2f5';
    g.beginPath();
    g.ellipse(x, y - r * 0.7, r * 0.62, r * 0.24, 0, 0, T);
    g.fill();
    g.fillStyle = '#7a6248';
    g.beginPath();
    g.ellipse(x, y - r * 0.7, r * 0.2, r * 0.08, 0, 0, T);
    g.fill();
  },
  pill(g, x, y, r, R) {
    g.save();
    g.translate(x, y);
    g.rotate(R() * T);
    blob(g, 0, 0, r * 0.7, '#e2a52a', 1.7, 0.7);
    g.beginPath();
    g.ellipse(0, 0, r * 0.7, r * 0.38, 0, 0, T);
    g.fill();
    g.restore();
  },
  paw(g, x, y, r) {
    g.fillStyle = 'rgba(255,240,205,.95)';
    g.beginPath();
    g.ellipse(x, y + r * 0.25, r * 0.5, r * 0.42, 0, 0, T);
    g.fill();
    [
      [-0.58, -0.15],
      [-0.22, -0.55],
      [0.22, -0.55],
      [0.58, -0.15],
    ].forEach(([a, b]) => {
      g.beginPath();
      g.ellipse(x + a * r, y + b * r, r * 0.17, r * 0.24, a * 0.4, 0, T);
      g.fill();
    });
  },
  screen(g, x, y, r, R) {
    g.fillStyle = '#1a1d21';
    rr(g, x - r * 1.2, y - r * 0.8, r * 2.4, r * 1.5, r * 0.08);
    g.fill();
    scenery(g, x - r * 1.12, y - r * 0.72, r * 2.24, r * 1.34, R);
    g.fillStyle = '#b7bcc2';
    g.beginPath();
    g.moveTo(x - r * 1.5, y + r * 0.92);
    g.lineTo(x + r * 1.5, y + r * 0.92);
    g.lineTo(x + r * 1.2, y + r * 0.7);
    g.lineTo(x - r * 1.2, y + r * 0.7);
    g.fill();
  },
  pan(g, x, y, r) {
    g.fillStyle = '#15161a';
    rr(g, x + r * 0.6, y - r * 0.1, r * 1.1, r * 0.2, r * 0.1);
    g.fill();
    blob(g, x, y, r * 0.85, '#3d3f46', 1.7, 0.5);
    g.beginPath();
    g.arc(x, y, r * 0.85, 0, T);
    g.fill();
    g.strokeStyle = '#c8a15a';
    g.lineWidth = r * 0.07;
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,.08)';
    g.beginPath();
    g.arc(x, y, r * 0.55, 0, T);
    g.fill();
  },
  blocks(g, x, y, r, R) {
    for (let i = 0; i < 7; i++) {
      const c = ['#d3242b', '#1c6fc0', '#3aa24a', '#f6f6f6'][i % 4],
        X = x + (R() - 0.5) * r * 1.6,
        Y = y + (R() - 0.5) * r * 1.3,
        s = r * 0.5;
      g.fillStyle = shade(c, 0.7);
      g.fillRect(X, Y + s * 0.1, s, s * 0.55);
      g.fillStyle = c;
      g.fillRect(X, Y, s, s * 0.5);
      g.beginPath();
      g.arc(X + s * 0.27, Y - s * 0.02, s * 0.13, 0, T);
      g.arc(X + s * 0.73, Y - s * 0.02, s * 0.13, 0, T);
      g.fill();
    }
  },
  bear(g, x, y, r) {
    const c = '#a9713f';
    for (const [a, b, s] of [
      [-0.5, -0.65, 0.24],
      [0.5, -0.65, 0.24],
      [0, 0.55, 0.62],
      [0, -0.25, 0.62],
    ]) {
      blob(g, x + a * r, y + b * r, s * r, c, 1.4, 0.6);
      g.beginPath();
      g.arc(x + a * r, y + b * r, s * r, 0, T);
      g.fill();
    }
    g.fillStyle = '#ecd2ac';
    g.beginPath();
    g.ellipse(x, y - r * 0.08, r * 0.26, r * 0.2, 0, 0, T);
    g.fill();
    g.fillStyle = '#1b120b';
    for (const [a, b, s] of [
      [-0.22, -0.36, 0.06],
      [0.22, -0.36, 0.06],
      [0, -0.16, 0.08],
    ]) {
      g.beginPath();
      g.arc(x + a * r, y + b * r, s * r, 0, T);
      g.fill();
    }
  },
  pizza(g, x, y, r, R) {
    blob(g, x, y, r, '#c98a3c', 1.3, 0.6);
    g.beginPath();
    g.arc(x, y, r, 0, T);
    g.fill();
    g.fillStyle = '#e9b23e';
    g.beginPath();
    g.arc(x, y, r * 0.86, 0, T);
    g.fill();
    for (let i = 0; i < 26; i++) {
      const a = R() * T,
        q = Math.sqrt(R()) * r * 0.8;
      g.fillStyle = ['#f7dd8a', '#d8791f', '#fbe9b0'][i % 3];
      g.beginPath();
      g.ellipse(x + Math.cos(a) * q, y + Math.sin(a) * q, r * 0.1, r * 0.06, a, 0, T);
      g.fill();
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * T + R(),
        q = r * (i % 3 ? 0.6 : 0.22);
      blob(g, x + Math.cos(a) * q, y + Math.sin(a) * q, r * 0.15, '#b3261a', 1.4, 0.6);
      g.beginPath();
      g.arc(x + Math.cos(a) * q, y + Math.sin(a) * q, r * 0.15, 0, T);
      g.fill();
    }
  },
  leaf(g, x, y, r, R) {
    const c = ['#4d9a34', '#e0612a', '#d8c23c', '#7fb84a'][Math.floor(R() * 4)];
    g.save();
    g.translate(x, y);
    g.rotate(R() * T);
    blob(g, 0, 0, r * 0.9, c, 1.5, 0.55);
    g.beginPath();
    g.ellipse(0, 0, r * 0.9, r * 0.36, 0, 0, T);
    g.fill();
    g.restore();
  },
  nugget(g, x, y, r, R) {
    blob(g, x, y, r * 0.8, '#c9822e', 1.45, 0.55);
    g.beginPath();
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * T,
        q = r * (0.62 + R() * 0.22);
      g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8);
    }
    g.fill();
  },
  orange(g, x, y, r) {
    blob(g, x, y, r * 0.85, '#ee8415', 1.5, 0.6);
    g.beginPath();
    g.arc(x, y, r * 0.85, 0, T);
    g.fill();
    g.fillStyle = '#3c7a26';
    g.beginPath();
    g.ellipse(x + r * 0.25, y - r * 0.82, r * 0.34, r * 0.13, -0.4, 0, T);
    g.fill();
  },
  apple(g, x, y, r, R) {
    blob(g, x, y, r * 0.9, R() < 0.7 ? '#bf2a24' : '#d86a35', 1.55, 0.42);
    g.beginPath();
    g.ellipse(x, y, r * 0.9, r * 0.84, 0, 0, T);
    g.fill();
    g.strokeStyle = '#3a2410';
    g.lineWidth = r * 0.09;
    g.beginPath();
    g.moveTo(x, y - r * 0.6);
    g.lineTo(x + r * 0.1, y - r * 0.98);
    g.stroke();
  },
  egg(g, x, y, r) {
    blob(g, x, y, r * 0.75, '#e8cfae', 1.6, 0.75);
    g.beginPath();
    g.ellipse(x, y, r * 0.6, r * 0.78, 0, 0, T);
    g.fill();
  },
  cheese(g, x, y, r) {
    g.fillStyle = '#f7b733';
    g.beginPath();
    g.moveTo(x - r, y + r * 0.1);
    g.lineTo(x + r * 0.8, y - r * 0.5);
    g.lineTo(x + r, y + r * 0.1);
    g.closePath();
    g.fill();
    g.fillStyle = '#e1931a';
    g.fillRect(x - r, y + r * 0.1, r * 2, r * 0.55);
  },
  muffin(g, x, y, r, R) {
    g.fillStyle = '#d9b98c';
    g.beginPath();
    g.moveTo(x - r * 0.6, y);
    g.lineTo(x + r * 0.6, y);
    g.lineTo(x + r * 0.45, y + r * 0.8);
    g.lineTo(x - r * 0.45, y + r * 0.8);
    g.fill();
    blob(g, x, y - r * 0.1, r * 0.85, '#b9783a', 1.45, 0.6);
    g.beginPath();
    g.ellipse(x, y - r * 0.1, r * 0.82, r * 0.52, 0, 0, T);
    g.fill();
    g.fillStyle = '#2c2352';
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.arc(x + (R() - 0.5) * r * 1.2, y - r * 0.12 + (R() - 0.5) * r * 0.5, r * 0.08, 0, T);
      g.fill();
    }
  },
  star(g, x, y, r) {
    g.fillStyle = '#f2cf6a';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * T - T / 4,
        q = i % 2 ? r * 0.42 : r;
      g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    g.fill();
  },
  ball(g, x, y, r, R) {
    const c = ['#b3121f', '#d9a72e', '#cfd6db', '#1c6b45'][Math.floor(R() * 4)];
    blob(g, x, y, r * 0.8, c, 1.8, 0.4);
    g.beginPath();
    g.arc(x, y, r * 0.8, 0, T);
    g.fill();
    g.fillStyle = '#c8a85a';
    g.fillRect(x - r * 0.14, y - r * 0.98, r * 0.28, r * 0.22);
  },
  none() {},
};
function pile(g, kind, x0, y0, w, h, r, R, n) {
  // overlapping heap, back to front
  const f = FOOD[kind] || FOOD.none,
    k = n || Math.ceil((w * h) / (r * r * 1.5));
  const pts = [];
  for (let i = 0; i < k; i++) pts.push([x0 + R() * w, y0 + R() * h]);
  pts.sort((a, b) => a[1] - b[1]);
  g.save();
  g.shadowColor = 'rgba(0,0,0,.45)';
  g.shadowBlur = r * 0.3;
  g.shadowOffsetY = r * 0.12;
  for (const [x, y] of pts) f(g, x, y, r * (0.85 + R() * 0.3), R);
  g.restore();
}
function scenery(g, x, y, w, h, R) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  vgrad(g, x, y, w, h, [
    [0, '#0f3f9e'],
    [0.45, '#f08a4c'],
    [0.62, '#ffd98a'],
    [1, '#143a5c'],
  ]);
  for (let l = 0; l < 3; l++) {
    g.fillStyle = ['#7a4c86', '#3b3566', '#0e1c33'][l];
    g.beginPath();
    g.moveTo(x, y + h);
    let Y = y + h * (0.5 + l * 0.12);
    for (let i = 0; i <= 12; i++) {
      g.lineTo(x + (w * i) / 12, Y + (R() - 0.5) * h * 0.22);
    }
    g.lineTo(x + w, y + h);
    g.fill();
  }
  g.fillStyle = 'rgba(255,240,200,.95)';
  g.beginPath();
  g.arc(x + w * 0.68, y + h * 0.42, h * 0.07, 0, T);
  g.fill();
  g.restore();
}
// --- small print -----------------------------------------------------------------------------------
function barcode(g, x, y, w, h, R) {
  g.fillStyle = '#fff';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#111';
  let X = x + 4;
  while (X < x + w - 4) {
    const q = 1 + Math.floor(R() * 3);
    g.fillRect(X, y + 3, q, h - 12);
    X += q + 1 + Math.floor(R() * 3);
  }
  g.font = `600 7px ${F.sans}`;
  g.textAlign = 'center';
  g.fillText('0 ' + (10000 + Math.floor(R() * 89999)) + ' ' + (10000 + Math.floor(R() * 89999)), x + w / 2, y + h - 2);
}
function facts(g, x, y, w, h) {
  g.fillStyle = '#fff';
  g.fillRect(x, y, w, h);
  g.strokeStyle = '#111';
  g.lineWidth = 1.5;
  g.strokeRect(x + 1, y + 1, w - 2, h - 2);
  g.fillStyle = '#111';
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.font = `900 ${w * 0.15}px ${F.sans}`;
  g.fillText('Nutrition Facts', x + 4, y + 4, w - 8);
  for (let i = 0; i < 9; i++) {
    const Y = y + h * (0.24 + i * 0.08);
    g.fillRect(x + 4, Y, w - 8, i % 4 ? 0.8 : 2.5);
    g.font = `600 ${h * 0.05}px ${F.sans}`;
    g.fillText(
      ['Calories 210', 'Total Fat 9g', ' Sat. Fat 2g', 'Cholesterol 0mg', 'Sodium 180mg', 'Total Carb 27g', ' Sugars 11g', 'Protein 4g', 'Iron 6%'][
        i
      ],
      x + 5,
      Y + 3,
      w - 10,
    );
  }
}
function wear(g, x, y, w, h, R, a = 1) {
  // print grain, edge scuffs
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  for (let i = 0; i < 90; i++) {
    g.fillStyle = R() < 0.5 ? `rgba(255,255,255,${0.02 * a})` : `rgba(0,0,0,${0.025 * a})`;
    g.fillRect(x + R() * w, y + R() * h, R() * 60, 1 + R() * 2);
  }
  g.strokeStyle = `rgba(255,255,255,${0.16 * a})`;
  g.lineWidth = 2;
  g.strokeRect(x + 1, y + 1, w - 2, h - 2);
  g.restore();
}
// --- unit illustrations used on display trays ---------------------------------------------------------
function unitBag(g, x, y, w, h, p, R) {
  const [c0, c1] = p.c;
  g.save();
  g.shadowColor = 'rgba(0,0,0,.6)';
  g.shadowBlur = 7;
  g.shadowOffsetX = 2;
  g.fillStyle = c0;
  g.beginPath();
  g.moveTo(x + w * 0.05, y);
  for (let i = 0; i <= 8; i++) g.lineTo(x + w * (0.05 + (0.9 * i) / 8), y + (i % 2 ? 2 : 0));
  g.quadraticCurveTo(x + w * 1.02, y + h * 0.5, x + w * 0.97, y + h);
  g.lineTo(x + w * 0.03, y + h);
  g.quadraticCurveTo(x - w * 0.02, y + h * 0.5, x + w * 0.05, y);
  g.fill();
  g.restore();
  g.save();
  g.clip();
  FOODpile(g, p, x + w * 0.06, y + h * 0.6, w * 0.88, h * 0.42, w * 0.16, R);
  text(g, p.b, x + w / 2, y + h * 0.2, w * 0.82, h * 0.12, F.serif, c1, { w: 700 });
  text(g, p.t.split(' ')[0], x + w / 2, y + h * 0.36, w * 0.86, h * 0.19, F.heavy, c1, { w: 900 });
  if (p.t.includes(' ')) text(g, p.t.split(' ').slice(1).join(' '), x + w / 2, y + h * 0.5, w * 0.82, h * 0.13, F.heavy, c1, { w: 800 });
  const q = g.createLinearGradient(x, 0, x + w, 0);
  q.addColorStop(0, 'rgba(0,0,0,.45)');
  q.addColorStop(0.16, 'rgba(255,255,255,.3)');
  q.addColorStop(0.3, 'rgba(255,255,255,0)');
  q.addColorStop(0.72, 'rgba(255,255,255,.05)');
  q.addColorStop(0.86, 'rgba(255,255,255,.22)');
  q.addColorStop(1, 'rgba(0,0,0,.5)');
  g.fillStyle = q;
  g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(0,0,0,.28)';
  g.fillRect(x, y + h * 0.07, w, 1.5);
  for (let i = 0; i < 6; i++) {
    g.strokeStyle = `rgba(255,255,255,${0.1 + R() * 0.16})`;
    g.lineWidth = 1 + R() * 1.5;
    g.beginPath();
    const X = x + R() * w;
    g.moveTo(X, y + h * 0.08);
    g.quadraticCurveTo(X + (R() - 0.5) * 20, y + h * 0.2, X + (R() - 0.5) * 26, y + h * 0.34);
    g.stroke();
  }
  g.restore();
}
const FOODpile = (g, p, x, y, w, h, r, R) => pile(g, p.f, x, y, w, h, r, R);
function unitJar(g, x, y, w, h, p, R, kind) {
  const [c0, c1] = p.c;
  const neck = kind === 'bottle' ? 0.34 : 0;
  g.save();
  g.shadowColor = 'rgba(0,0,0,.6)';
  g.shadowBlur = 6;
  const body = kind === 'can' ? '#b9bdc1' : kind === 'bottle' ? shade(c0, 0.75) : '#6b4a28';
  g.fillStyle = body;
  if (kind === 'bottle') {
    g.beginPath();
    g.moveTo(x + w * 0.36, y);
    g.lineTo(x + w * 0.64, y);
    g.lineTo(x + w * 0.64, y + h * 0.22);
    g.quadraticCurveTo(x + w * 0.96, y + h * 0.32, x + w * 0.95, y + h * 0.46);
    g.lineTo(x + w * 0.95, y + h);
    g.lineTo(x + w * 0.05, y + h);
    g.lineTo(x + w * 0.05, y + h * 0.46);
    g.quadraticCurveTo(x + w * 0.04, y + h * 0.32, x + w * 0.36, y + h * 0.22);
    g.fill();
    g.fillStyle = shade(c1, 0.8);
    g.fillRect(x + w * 0.33, y, w * 0.34, h * 0.1);
  } else {
    rr(g, x + w * 0.04, y + h * 0.1, w * 0.92, h * 0.9, w * 0.1);
    g.fill();
    g.fillStyle = kind === 'can' ? '#d5d8db' : shade(c0, 0.7);
    rr(g, x + w * 0.08, y, w * 0.84, h * 0.15, 3);
    g.fill();
  }
  g.restore();
  const ly = y + h * (neck ? 0.48 : 0.24),
    lh = h * (neck ? 0.46 : 0.66);
  g.fillStyle = kind === 'bottle' ? c1 : c0;
  g.fillRect(x + w * 0.05, ly, w * 0.9, lh);
  const ink = kind === 'bottle' ? c0 : c1;
  text(g, p.b, x + w / 2, ly + lh * 0.18, w * 0.8, lh * 0.16, F.serif, ink, { w: 700 });
  text(g, p.t.split(' ').pop(), x + w / 2, ly + lh * 0.4, w * 0.82, lh * 0.22, F.heavy, ink, { w: 900 });
  g.save();
  g.beginPath();
  g.rect(x + w * 0.05, ly + lh * 0.54, w * 0.9, lh * 0.46);
  g.clip();
  FOODpile(g, p, x + w * 0.1, ly + lh * 0.66, w * 0.8, lh * 0.3, w * 0.16, R);
  g.restore();
  const q = g.createLinearGradient(x, 0, x + w, 0);
  q.addColorStop(0, 'rgba(0,0,0,.62)');
  q.addColorStop(0.2, 'rgba(255,255,255,.34)');
  q.addColorStop(0.34, 'rgba(255,255,255,0)');
  q.addColorStop(0.7, 'rgba(0,0,0,.08)');
  q.addColorStop(1, 'rgba(0,0,0,.66)');
  g.fillStyle = q;
  g.fillRect(x + w * 0.04, y + h * (neck ? 0.3 : 0), w * 0.92, h * (neck ? 0.7 : 1));
}
const UNIT = {
  bag: unitBag,
  jar: (g, x, y, w, h, p, R) => unitJar(g, x, y, w, h, p, R, 'jar'),
  can: (g, x, y, w, h, p, R) => unitJar(g, x, y, w, h, p, R, 'can'),
  bottle: (g, x, y, w, h, p, R) => unitJar(g, x, y, w, h, p, R, 'bottle'),
};
function unitTop(g, x, y, s, p, R) {
  // looking down into a tray
  if (p.u === 'bag') {
    g.save();
    g.shadowColor = 'rgba(0,0,0,.6)';
    g.shadowBlur = 5;
    const q = g.createLinearGradient(x, y, x, y + s);
    q.addColorStop(0, shade(p.c[0], 1.35));
    q.addColorStop(0.45, p.c[0]);
    q.addColorStop(1, shade(p.c[0], 0.5));
    g.fillStyle = q;
    rr(g, x + 2, y + s * 0.12, s - 4, s * 0.76, s * 0.2);
    g.fill();
    g.restore();
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.fillRect(x + s * 0.1, y + s * 0.46, s * 0.8, 2);
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.fillRect(x + s * 0.1, y + s * 0.5, s * 0.8, 1.5);
  } else {
    const c = p.u === 'can' ? '#c3c7ca' : shade(p.c[p.u === 'bottle' ? 1 : 0], 0.85);
    g.save();
    g.shadowColor = 'rgba(0,0,0,.7)';
    g.shadowBlur = 6;
    blob(g, x + s / 2, y + s / 2, s * 0.46, p.u === 'can' ? '#b9bdc1' : p.c[0], 1.5, 0.6);
    g.beginPath();
    g.arc(x + s / 2, y + s / 2, s * 0.46, 0, T);
    g.fill();
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.4)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(x + s / 2, y + s / 2, s * 0.37, 0, T);
    g.stroke();
    void c;
  }
}
function ground(g, x, y, w, h, c0, R) {
  // printed carton backdrop with sweeps
  vgrad(g, x, y, w, h, [
    [0, shade(c0, 1.12)],
    [0.6, c0],
    [1, shade(c0, 0.8)],
  ]);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = 'rgba(255,255,255,.10)';
  g.beginPath();
  g.ellipse(x + w * (0.15 + R() * 0.7), y - h * 0.25, w * 0.7, h * 0.62, R() - 0.5, 0, T);
  g.fill();
  g.fillStyle = 'rgba(0,0,0,.10)';
  g.beginPath();
  g.ellipse(x + w * R(), y + h * 1.2, w * 0.8, h * 0.55, 0, 0, T);
  g.fill();
  g.restore();
}
function kraft(g, x, y, w, h, c, R) {
  vgrad(g, x, y, w, h, [
    [0, shade(c, 1.05)],
    [1, shade(c, 0.94)],
  ]);
  for (let i = 0; i < 240; i++) {
    g.fillStyle = R() < 0.5 ? 'rgba(255,240,210,.06)' : 'rgba(60,35,10,.07)';
    g.fillRect(x + R() * w, y + R() * h, 2 + R() * 26, 1);
  }
  for (let X = 0; X < w; X += 6) {
    g.fillStyle = 'rgba(70,40,10,.045)';
    g.fillRect(x + X, y, 2, h);
  }
}

const STYLES = {
  tray(g, p, R) {
    const faces = [
      [0, 0, 512, 256, p.n],
      [0, 256, 256, 256, Math.max(2, Math.round(p.n * 0.62))],
    ];
    for (const [x, y, w, h, n] of faces) {
      g.save();
      g.beginPath();
      g.rect(x, y, w, h);
      g.clip();
      g.fillStyle = '#0d0b09';
      g.fillRect(x, y, w, h);
      const uw = (w - 12) / n;
      for (let i = 0; i < n; i++) UNIT[p.u](g, x + 6 + i * uw + uw * 0.02, y + 5 + R() * 5, uw * 0.96, h * 0.92, p, R);
      // back panel lip + printed front tray
      const ty = y + h * 0.66,
        c = p.tr;
      g.save();
      g.shadowColor = 'rgba(0,0,0,.7)';
      g.shadowBlur = 8;
      g.shadowOffsetY = -3;
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x, y + h * 0.5);
      g.lineTo(x + w * 0.06, ty);
      g.lineTo(x + w * 0.94, ty);
      g.lineTo(x + w, y + h * 0.5);
      g.lineTo(x + w, y + h);
      g.lineTo(x, y + h);
      g.fill();
      g.restore();
      vgrad(g, x, ty, w, h * 0.34, [
        [0, shade(c, 1.12)],
        [1, shade(c, 0.84)],
      ]);
      g.fillStyle = 'rgba(255,255,255,.35)';
      g.fillRect(x + w * 0.06, ty, w * 0.88, 1.5);
      const ink = inkOn(p.tr);
      text(g, p.b, x + w * 0.5, ty + h * 0.1, w * 0.6, h * 0.1, F.serif, ink, { w: 700 });
      text(g, p.t, x + w * 0.5, ty + h * 0.235, w * 0.84, h * 0.145, F.heavy, ink, { w: 900 });
      wear(g, x, y, w, h, R);
      g.restore();
    }
    g.fillStyle = '#0b0907';
    g.fillRect(256, 256, 256, 256);
    const nx = Math.min(p.n, 5),
      s = 244 / nx;
    for (let j = 0; j < Math.ceil(244 / s); j++) for (let i = 0; i < nx; i++) unitTop(g, 262 + i * s, 262 + j * s, s, p, R);
    g.strokeStyle = p.tr;
    g.lineWidth = 9;
    g.strokeRect(260, 260, 248, 248);
  },
  carton(g, p, R) {
    const [c0, c1] = p.c,
      big = lum(c0) > 0.6;
    ground(g, 0, 0, 512, 256, c0, R);
    g.save();
    g.beginPath();
    g.rect(0, 0, 512, 256);
    g.clip();
    if (p.f && p.f !== 'none') {
      const solo = ['screen', 'pan', 'pizza', 'bear', 'bolt', 'blocks', 'cheese', 'splash'].includes(p.f);
      if (solo) FOOD[p.f](g, 392, 134, 86, R);
      else {
        g.fillStyle = 'rgba(0,0,0,.12)';
        g.beginPath();
        g.ellipse(395, 230, 130, 26, 0, 0, T);
        g.fill();
        pile(g, p.f, 300, 120, 190, 120, 34, R);
      }
    } else {
      g.fillStyle = c1;
      g.globalAlpha = 0.9;
      g.beginPath();
      g.moveTo(330, 0);
      g.lineTo(512, 0);
      g.lineTo(512, 256);
      g.lineTo(400, 256);
      g.fill();
      g.globalAlpha = 1;
    }
    g.restore();
    text(g, p.b, 26, 44, 260, 34, F.serif, c1, { align: 'left', w: 700, italic: R() < 0.4 });
    g.fillStyle = c1;
    g.fillRect(26, 66, 120, 3);
    const w = p.t.split(' ');
    if (w.length > 1 && p.t.length > 9) {
      text(g, w[0], 24, 108, 270, 62, F.heavy, c1, { align: 'left', w: 900, stroke: big ? undefined : 'rgba(0,0,0,.18)' });
      text(g, w.slice(1).join(' '), 24, 164, 270, 56, F.heavy, c1, { align: 'left', w: 900 });
    } else text(g, p.t, 24, 132, 280, 74, F.heavy, c1, { align: 'left', w: 900 });
    if (p.sub) {
      g.fillStyle = c1;
      rr(g, 24, 200, 168, 30, 15);
      g.fill();
      text(g, p.sub, 108, 216, 150, 18, F.sans, c0, { w: 800 });
    }
    text(g, 'NET WT ' + (12 + Math.floor(R() * 70)) + ' OZ', 500, 246, 110, 10, F.sans, c1, { align: 'right', w: 600 });
    wear(g, 0, 0, 512, 256, R);
    ground(g, 0, 256, 256, 256, shade2(c0, 0.93), R);
    text(g, p.b, 128, 292, 210, 26, F.serif, c1, { w: 700 });
    text(g, p.t, 128, 326, 224, 34, F.heavy, c1, { w: 900 });
    facts(g, 20, 356, 104, 140);
    barcode(g, 146, 452, 92, 44, R);
    g.fillStyle = c1;
    for (let i = 0; i < 7; i++) g.fillRect(146, 364 + i * 11, 60 + R() * 32, 3);
    wear(g, 0, 256, 256, 256, R);
    ground(g, 256, 256, 256, 256, c0, R);
    text(g, p.t, 384, 372, 226, 40, F.heavy, c1, { w: 900 });
    text(g, p.b, 384, 326, 200, 26, F.serif, c1, { w: 700 });
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.fillRect(256, 382 + 24, 256, 2);
    g.fillStyle = 'rgba(255,250,235,.32)';
    g.fillRect(256, 392 + 22, 256, 26);
    wear(g, 256, 256, 256, 256, R);
  },
  kraft(g, p, R) {
    const [c0, c1] = p.c;
    for (const [x, y, w, h] of [
      [0, 0, 512, 256],
      [0, 256, 256, 256],
      [256, 256, 256, 256],
    ]) {
      kraft(g, x, y, w, h, c0, R);
      wear(g, x, y, w, h, R, 0.8);
    }
    text(g, p.b, 26, 52, 300, 38, F.serif, c1, { align: 'left', w: 700 });
    text(g, p.t, 26, 104, 440, 46, F.heavy, c1, { align: 'left', w: 900 });
    g.strokeStyle = c1;
    g.lineWidth = 3;
    g.strokeRect(26, 146, 160, 82);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = c1;
      g.fillRect(36, 158 + i * 16, 90 + R() * 50, 5);
    }
    for (const X of [330, 400]) {
      g.fillStyle = c1;
      g.beginPath();
      g.moveTo(X, 214);
      g.lineTo(X, 180);
      g.lineTo(X - 14, 180);
      g.lineTo(X + 8, 150);
      g.lineTo(X + 30, 180);
      g.lineTo(X + 16, 180);
      g.lineTo(X + 16, 214);
      g.fill();
    }
    barcode(g, 440, 190, 62, 40, R);
    text(g, p.t, 128, 330, 210, 30, F.heavy, c1, { w: 900 });
    barcode(g, 70, 420, 116, 56, R);
    g.fillStyle = 'rgba(70,40,12,.55)';
    g.fillRect(256, 382, 256, 2);
    g.fillStyle = 'rgba(232,205,150,.5)';
    g.fillRect(256, 366, 256, 34);
    g.fillStyle = 'rgba(255,255,255,.18)';
    g.fillRect(256, 368, 256, 3);
  },
  tvbox(g, p, R) {
    const [c0, c1] = p.c;
    for (const [x, y, w, h] of [
      [0, 0, 512, 256],
      [0, 256, 256, 256],
      [256, 256, 256, 256],
    ])
      ground(g, x, y, w, h, c0, R);
    g.fillStyle = '#050608';
    g.fillRect(136, 24, 346, 200);
    scenery(g, 141, 29, 336, 190, R);
    const ink = inkOn(c0);
    text(g, p.b, 20, 50, 104, 34, F.sans, c1, { align: 'left', w: 900 });
    text(g, p.t.split(' ')[0], 20, 104, 108, 58, F.heavy, ink, { align: 'left', w: 900 });
    text(g, p.t.split(' ').slice(1).join(' '), 20, 146, 108, 22, F.sans, ink, { align: 'left', w: 700 });
    for (let i = 0; i < 4; i++) {
      g.strokeStyle = ink;
      g.lineWidth = 1.5;
      rr(g, 20 + i * 27, 190, 23, 23, 4);
      g.stroke();
    }
    text(g, p.t, 128, 380, 220, 34, F.heavy, ink, { w: 900, rot: 0 });
    text(g, p.b, 128, 330, 160, 34, F.sans, c1, { w: 900 });
    text(g, p.b + '  ' + p.t, 384, 384, 236, 30, F.heavy, ink, { w: 900 });
    wear(g, 0, 0, 512, 512, R);
  },
  treebox(g, p, R) {
    const [c0, c1] = p.c;
    for (const [x, y, w, h] of [
      [0, 0, 512, 256],
      [0, 256, 256, 256],
      [256, 256, 256, 256],
    ])
      kraft(g, x, y, w, h, c0, R);
    g.fillStyle = c1;
    g.fillRect(150, 26, 336, 204);
    for (let t = 0; t < 3; t++) {
      const X = 240 + t * 90,
        s = t === 1 ? 1 : 0.8;
      for (let i = 0; i < 700; i++) {
        const v = R(),
          hw = v * 44 * s;
        g.strokeStyle = ['#0c3a1f', '#145c31', '#2b8a4c'][Math.floor(R() * 3)];
        g.lineWidth = 1.5;
        const a = X + (R() - 0.5) * 2 * hw,
          b = 226 - (1 - v) * 180 * s;
        g.beginPath();
        g.moveTo(a, b);
        g.lineTo(a + (a - X) * 0.2, b + 6);
        g.stroke();
      }
      for (let i = 0; i < 46; i++) {
        const v = R();
        g.fillStyle = '#fff2b8';
        g.beginPath();
        g.arc(X + (R() - 0.5) * 2 * v * 40 * s, 226 - (1 - v) * 176 * s, 1.8, 0, T);
        g.fill();
      }
    }
    text(g, p.b, 72, 52, 122, 26, F.serif, '#26180b', { w: 700 });
    text(g, "7.5'", 72, 116, 118, 64, F.heavy, '#a3161c', { w: 900 });
    text(g, 'PRE-LIT', 72, 164, 118, 30, F.heavy, '#26180b', { w: 900 });
    barcode(g, 24, 194, 96, 40, R);
    text(g, p.t, 128, 384, 224, 32, F.heavy, '#26180b', { w: 900 });
    g.fillStyle = 'rgba(235,210,160,.5)';
    g.fillRect(256, 366, 256, 34);
  },
  bag(g, p, R) {
    // pillow bag: front covers top half, sides reuse flat foil colour
    const [c0, c1] = p.c,
      paper = p.f === 'grain' || p.f === 'paw';
    ground(g, 0, 0, 512, 256, c0, R);
    g.save();
    g.beginPath();
    g.rect(0, 0, 512, 256);
    g.clip();
    if (p.f === 'grain' || p.f === 'paw') FOOD[p.f](g, 404, 130, 78, R);
    else {
      g.fillStyle = 'rgba(255,255,255,.16)';
      g.beginPath();
      g.ellipse(390, 150, 130, 96, 0, 0, T);
      g.fill();
      pile(g, p.f, 290, 90, 200, 140, 30, R);
    }
    g.restore();
    text(g, p.b, 160, 52, 250, 40, F.serif, c1, { w: 700, italic: true });
    const w = p.t.split(' ');
    text(g, w[0], 160, 118, 270, 66, F.heavy, c1, { w: 900, shadow: !paper });
    if (w[1]) text(g, w.slice(1).join(' '), 160, 178, 270, 54, F.heavy, c1, { w: 900, shadow: !paper });
    text(g, 'NET WT ' + (1 + Math.floor(R() * 5)) + ' LB', 160, 226, 200, 18, F.sans, c1, { w: 700 });
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = R() < 0.6 ? `rgba(255,255,255,${(paper ? 0.05 : 0.14) * R() + 0.03})` : 'rgba(0,0,0,.10)';
      g.lineWidth = 1 + R() * 4;
      const e = R() < 0.5;
      const X = R() * 512,
        Y = e ? 4 : 252,
        d = e ? 1 : -1;
      g.beginPath();
      g.moveTo(X, Y);
      g.quadraticCurveTo(X + (R() - 0.5) * 60, Y + d * 26, X + (R() - 0.5) * 90, Y + d * (30 + R() * 60));
      g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,.22)';
    for (let X = 0; X < 512; X += 6) {
      g.fillRect(X, 0, 2, 9);
      g.fillRect(X, 247, 2, 9);
    }
    ground(g, 0, 256, 512, 256, c0, R);
    facts(g, 30, 300, 100, 150);
    barcode(g, 156, 400, 90, 48, R);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(255,255,255,${R() * 0.14})`;
      g.lineWidth = 1 + R() * 3;
      g.beginPath();
      g.moveTo(R() * 512, 256 + R() * 256);
      g.lineTo(R() * 512, 256 + R() * 256);
      g.stroke();
    }
  },
  pack(g, p, R) {
    // shrink-wrapped bottles
    const [c0, c1] = p.c;
    const row = (x, y, w, h, n) => {
      g.fillStyle = '#6d8fa6';
      g.fillRect(x, y, w, h);
      const u = w / n;
      for (let i = 0; i < n; i++) {
        const X = x + i * u;
        const q = g.createLinearGradient(X, 0, X + u, 0);
        q.addColorStop(0, '#4d6f86');
        q.addColorStop(0.22, '#e9f5fb');
        q.addColorStop(0.5, '#b5d4e4');
        q.addColorStop(0.8, '#dcecf4');
        q.addColorStop(1, '#44657b');
        g.fillStyle = q;
        g.beginPath();
        g.moveTo(X + u * 0.36, y + h * 0.02);
        g.lineTo(X + u * 0.64, y + h * 0.02);
        g.lineTo(X + u * 0.66, y + h * 0.1);
        g.quadraticCurveTo(X + u * 0.97, y + h * 0.2, X + u * 0.97, y + h * 0.32);
        g.lineTo(X + u * 0.97, y + h);
        g.lineTo(X + u * 0.03, y + h);
        g.lineTo(X + u * 0.03, y + h * 0.32);
        g.quadraticCurveTo(X + u * 0.03, y + h * 0.2, X + u * 0.34, y + h * 0.1);
        g.fill();
        g.fillStyle = c0;
        g.fillRect(X + u * 0.34, y, u * 0.32, h * 0.07);
        g.globalAlpha = 0.82;
        g.fillStyle = c0;
        g.fillRect(X + u * 0.04, y + h * 0.4, u * 0.92, h * 0.24);
        g.globalAlpha = 1;
        for (let k = 0; k < 4; k++) {
          g.fillStyle = 'rgba(30,70,95,.35)';
          g.fillRect(X + u * 0.05, y + h * (0.7 + k * 0.07), u * 0.9, 2);
        }
      }
    };
    row(0, 0, 512, 256, 8);
    row(0, 256, 256, 256, 5);
    rr(g, 96, 88, 320, 92, 10);
    g.globalAlpha = 0.93;
    g.fillStyle = c0;
    g.fill();
    g.globalAlpha = 1;
    text(g, p.b, 256, 112, 260, 28, F.serif, c1, { w: 700 });
    text(g, p.t, 256, 150, 296, 40, F.heavy, c1, { w: 900 });
    g.fillStyle = '#5c7c91';
    g.fillRect(256, 256, 256, 256);
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 6; i++) {
        const X = 256 + (i + 0.5) * 42.6,
          Y = 256 + (j + 0.5) * 51;
        blob(g, X, Y, 20, '#b8d6e5', 1.5, 0.6);
        g.beginPath();
        g.arc(X, Y, 20, 0, T);
        g.fill();
        blob(g, X, Y, 9, c0, 1.4, 0.7);
        g.beginPath();
        g.arc(X, Y, 9, 0, T);
        g.fill();
      }
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = `rgba(255,255,255,${R() * 0.35})`;
      g.lineWidth = 0.5 + R() * 2;
      const X = R() * 512,
        Y = R() * 512;
      g.beginPath();
      g.moveTo(X, Y);
      g.quadraticCurveTo(X + 40, Y + (R() - 0.5) * 60, X + 40 + R() * 70, Y + (R() - 0.5) * 40);
      g.stroke();
    }
  },
  wrap(g, p, R) {
    // rolls bundle
    const [c0, c1] = p.c;
    ground(g, 0, 0, 512, 256, c0, R);
    for (let i = 0; i < 6; i++) {
      const x = i * 85.3;
      const q = g.createLinearGradient(x, 0, x + 85, 0);
      q.addColorStop(0, 'rgba(60,80,110,.34)');
      q.addColorStop(0.3, 'rgba(255,255,255,.5)');
      q.addColorStop(0.8, 'rgba(255,255,255,.1)');
      q.addColorStop(1, 'rgba(50,70,100,.4)');
      g.fillStyle = q;
      g.fillRect(x, 0, 85.3, 256);
    }
    g.fillStyle = 'rgba(40,60,90,.22)';
    g.fillRect(0, 126, 512, 5);
    g.fillStyle = c1;
    g.beginPath();
    g.moveTo(0, 60);
    g.bezierCurveTo(170, 20, 340, 110, 512, 54);
    g.lineTo(512, 196);
    g.bezierCurveTo(340, 236, 170, 150, 0, 204);
    g.fill();
    text(g, p.b, 256, 96, 300, 34, F.serif, c0, { w: 700 });
    text(g, p.t, 256, 150, 430, 60, F.heavy, '#ffffff', { w: 900 });
    ground(g, 0, 256, 256, 256, c0, R);
    g.fillStyle = c1;
    g.fillRect(0, 326, 256, 116);
    text(g, p.t, 128, 384, 230, 36, F.heavy, '#fff', { w: 900 });
    g.fillStyle = '#dfe6ec';
    g.fillRect(256, 256, 256, 256);
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 3; i++) {
        const X = 256 + (i + 0.5) * 85,
          Y = 256 + (j + 0.5) * 128;
        blob(g, X, Y, 46, '#eef1f4', 1.4, 0.8);
        g.beginPath();
        g.ellipse(X, Y, 42, 60, 0, 0, T);
        g.fill();
        g.fillStyle = '#8b7355';
        g.beginPath();
        g.ellipse(X, Y, 11, 16, 0, 0, T);
        g.fill();
      }
    for (let i = 0; i < 50; i++) {
      g.strokeStyle = `rgba(255,255,255,${R() * 0.4})`;
      g.lineWidth = 0.5 + R() * 2.4;
      const X = R() * 512,
        Y = R() * 512;
      g.beginPath();
      g.moveTo(X, Y);
      g.lineTo(X + (R() - 0.5) * 80, Y + (R() - 0.5) * 60);
      g.stroke();
    }
  },
  jug(g, p, R) {
    const [c0, c1] = p.c;
    g.fillStyle = c0;
    g.fillRect(0, 0, 512, 512);
    const q = lum(c0) > 0.8 ? '#ffffff' : shade(c0, 1.3);
    vgrad(g, 0, 0, 512, 256, [
      [0, q],
      [0.5, c0],
      [1, shade(c0, 0.86)],
    ]);
    for (const X of [128, 384]) {
      g.fillStyle = c1;
      g.beginPath();
      g.ellipse(X, 146, 104, 88, 0, 0, T);
      g.fill();
      g.strokeStyle = shade(c0, 0.7);
      g.lineWidth = 5;
      g.stroke();
      if (p.f !== 'none') FOOD[p.f](g, X, 196, 34, R);
      text(g, p.b, X, 104, 150, 26, F.serif, inkOn(c1) === '#ffffff' ? '#fff' : shade(c0, 0.6), { w: 700 });
      text(g, p.t, X, 142, 178, 38, F.heavy, inkOn(c1) === '#ffffff' ? '#fff' : shade(c0, 0.55), { w: 900 });
    }
    g.fillStyle = c1;
    g.fillRect(256, 256, 256, 256);
    for (let i = 0; i < 24; i++) {
      g.fillStyle = 'rgba(0,0,0,.14)';
      g.fillRect(256 + i * 10.6, 256, 4, 256);
    }
  },
  tub(g, p, R) {
    const [c0, c1] = p.c;
    ground(g, 0, 0, 512, 256, c0, R);
    for (const X of [128, 384]) {
      g.save();
      g.beginPath();
      g.rect(X - 126, 0, 252, 256);
      g.clip();
      if (p.f && p.f !== 'none') pile(g, p.f, X - 90, 176, 180, 60, 26, R);
      g.restore();
      text(g, p.b, X, 52, 220, 34, F.serif, c1, { w: 700 });
      text(g, p.t.split(' ')[0], X, 98, 220, 50, F.heavy, c1, { w: 900 });
      text(g, p.t.split(' ').slice(1).join(' '), X, 142, 220, 38, F.heavy, c1, { w: 900 });
    }
    g.fillStyle = shade(c1, 0.92);
    g.fillRect(0, 256, 512, 256);
    for (let i = 0; i < 64; i++) {
      g.fillStyle = 'rgba(0,0,0,.16)';
      g.fillRect(i * 4, 256, 1.6, 256);
    }
    g.strokeStyle = 'rgba(0,0,0,.2)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(384, 384, 100, 0, T);
    g.stroke();
  },
  tire(g, p, R) {
    g.fillStyle = '#1a1b1d';
    g.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 16) {
      g.fillStyle = '#0a0a0b';
      g.save();
      g.translate(x, 0);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(6, 0);
      g.lineTo(14, 128);
      g.lineTo(6, 256);
      g.lineTo(0, 256);
      g.lineTo(8, 128);
      g.fill();
      g.restore();
    }
    g.fillStyle = '#0a0a0b';
    for (const y of [58, 104, 146, 192]) g.fillRect(0, y, 512, 7);
    g.fillStyle = 'rgba(232,206,120,.9)';
    rr(g, 20, 86, 120, 84, 4);
    g.fill();
    text(g, p.b, 80, 112, 104, 22, F.heavy, '#111', { w: 900 });
    text(g, p.t, 80, 140, 104, 16, F.sans, '#111', { w: 700 });
    g.save();
    g.beginPath();
    g.rect(256, 256, 256, 256);
    g.clip();
    for (let r = 128; r > 60; r -= 7) {
      g.strokeStyle = r % 2 ? '#26282b' : '#141517';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(384, 384, r, 0, T);
      g.stroke();
    }
    for (let i = 0; i < 2; i++) {
      g.save();
      g.translate(384, 384);
      g.rotate(i * Math.PI);
      const s = p.b;
      for (let k = 0; k < s.length; k++) {
        g.save();
        g.rotate((k - s.length / 2) * 0.2);
        g.font = `900 24px ${F.heavy}`;
        g.fillStyle = '#7d8288';
        g.textAlign = 'center';
        g.fillText(s[k], 0, -92);
        g.restore();
      }
      g.restore();
    }
    g.restore();
  },
  cloth(g, p, R) {
    const [c0, c1] = p.c;
    g.fillStyle = c0;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.055)' : 'rgba(0,0,0,.075)';
      const X = R() * 512,
        Y = R() * 512;
      R() < 0.5 ? g.fillRect(X, Y, 7, 1) : g.fillRect(X, Y, 1, 7);
    }
    for (let i = 0; i < 4; i++) {
      g.fillStyle = 'rgba(0,0,0,.34)';
      g.fillRect(0, 60 + i * 60, 512, 5);
      g.fillStyle = 'rgba(255,255,255,.12)';
      g.fillRect(0, 66 + i * 60, 512, 6);
    }
    g.strokeStyle = 'rgba(0,0,0,.25)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(300, 256);
    g.quadraticCurveTo(384, 330, 470, 256);
    g.stroke();
    g.strokeStyle = shade(c1, 1.25);
    g.setLineDash([5, 4]);
    g.beginPath();
    g.moveTo(292, 256);
    g.quadraticCurveTo(384, 344, 478, 256);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#f2f0ea';
    g.fillRect(362, 278, 44, 22);
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.fillRect(256, 440, 256, 3);
  },
  book(g, p, R) {
    const [c0, c1] = p.c;
    for (const [x, y, w, h] of [
      [0, 0, 512, 256],
      [0, 256, 256, 256],
    ]) {
      g.fillStyle = '#efe9da';
      g.fillRect(x, y, w, h);
      for (let i = 0; i < h; i += 5) {
        g.fillStyle = 'rgba(120,100,60,.24)';
        g.fillRect(x, y + i, w, 1.4);
      }
      g.fillStyle = c0;
      g.fillRect(x, y, w, 22);
      g.fillRect(x, y + h - 22, w, 22);
    }
    ground(g, 256, 256, 256, 256, c0, R);
    g.fillStyle = 'rgba(255,255,255,.14)';
    g.beginPath();
    g.arc(384, 400, 62, 0, T);
    g.fill();
    text(g, p.t.split(' ').slice(0, -1).join(' '), 384, 304, 220, 40, F.serif, c1, { w: 700 });
    text(g, p.t.split(' ').pop(), 384, 350, 220, 46, F.serif, c1, { w: 700 });
    text(g, p.b, 384, 488, 200, 20, F.sans, c1, { w: 600 });
  },
  meat(g, p, R) {
    const [c0] = p.c;
    g.fillStyle = '#efeeea';
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = c0;
    g.fillRect(8, 40, 496, 120);
    g.fillRect(8, 300, 240, 110);
    g.save();
    rr(g, 266, 266, 236, 236, 16);
    g.clip();
    g.fillStyle = shade(c0, 0.8);
    g.fillRect(256, 256, 256, 256);
    for (let i = 0; i < 2; i++) {
      const Y = 322 + i * 116;
      blob(g, 384, Y, 120, c0, 1.25, 0.72);
      g.beginPath();
      g.ellipse(384, Y, 112, 50, 0.08, 0, T);
      g.fill();
      for (let k = 0; k < 24; k++) {
        g.strokeStyle = `rgba(255,236,226,${0.25 + R() * 0.45})`;
        g.lineWidth = 0.8 + R() * 2.6;
        const X = 290 + R() * 180,
          y = Y + (R() - 0.5) * 70;
        g.beginPath();
        g.moveTo(X, y);
        g.quadraticCurveTo(X + 12, y + (R() - 0.5) * 18, X + 14 + R() * 26, y + (R() - 0.5) * 20);
        g.stroke();
      }
    }
    g.fillStyle = 'rgba(255,255,255,.10)';
    g.beginPath();
    g.moveTo(256, 256);
    g.lineTo(360, 256);
    g.lineTo(290, 512);
    g.lineTo(256, 512);
    g.fill();
    g.restore();
    g.fillStyle = '#fff';
    g.fillRect(392, 396, 104, 86);
    text(g, p.b, 444, 408, 90, 12, F.serif, '#b61f1f', { w: 700 });
    text(g, p.t, 444, 424, 96, 11, F.sans, '#111', { w: 800 });
    text(g, '$' + (11 + Math.floor(R() * 30)) + '.99', 444, 444, 90, 20, F.sans, '#111', { w: 900 });
    barcode(g, 400, 456, 88, 24, R);
  },
  bakery(g, p, R) {
    g.fillStyle = '#2a211a';
    g.fillRect(0, 0, 512, 512);
    pile(g, p.f, 10, 50, 490, 160, 58, R, 16);
    pile(g, p.f, 10, 320, 230, 150, 52, R, 9);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) FOOD[p.f](g, 300 + i * 84, 300 + j * 84, 42, R);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(255,255,255,${R() * 0.4})`;
      g.lineWidth = 1 + R() * 3;
      const X = R() * 512,
        Y = R() * 512;
      g.beginPath();
      g.moveTo(X, Y);
      g.lineTo(X + (R() - 0.5) * 120, Y + 20);
      g.stroke();
    }
    g.fillStyle = '#fff';
    g.fillRect(180, 160, 152, 76);
    text(g, p.b, 256, 178, 130, 16, F.serif, '#b61f1f', { w: 700 });
    text(g, p.t, 256, 202, 140, 18, F.sans, '#111', { w: 800 });
  },
  produce(g, p, R) {
    const [c0, c1] = p.c,
      f = p.id === 'oranges' ? 'orange' : 'apple';
    ground(g, 0, 0, 512, 512, c1, R);
    text(g, p.b, 256, 74, 420, 48, F.serif, '#fff', { w: 700, italic: true });
    text(g, p.t, 256, 140, 440, 62, F.heavy, '#ffe9a8', { w: 900 });
    for (let i = 0; i < 7; i++) FOOD[f](g, 60 + i * 66, 218, 32, R);
    for (const X of [90, 422]) {
      g.fillStyle = '#0c0a08';
      rr(g, X - 36, 28, 72, 22, 11);
      g.fill();
    }
    text(g, p.t, 128, 384, 220, 32, F.heavy, '#ffe9a8', { w: 900 });
    g.fillStyle = '#17100a';
    g.fillRect(256, 256, 256, 256);
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 5; i++) {
        g.save();
        g.shadowColor = 'rgba(0,0,0,.8)';
        g.shadowBlur = 8;
        FOOD[f](g, 284 + i * 50, 284 + j * 50, 29, R);
        g.restore();
      }
    g.strokeStyle = shade(c1, 0.9);
    g.lineWidth = 8;
    g.strokeRect(260, 260, 248, 248);
  },
};
const shade2 = (h, k) => {
  const c = hex(h).map((v) => Math.round(v * k));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
};

export function drawProduct(canvas, prod, seed) {
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.clearRect(0, 0, 512, 512);
  const p = { ...prod.art, id: prod.id };
  STYLES[p.s](g, p, rng(seed * 7919 + 13));
}

// --- utility layers -----------------------------------------------------------------------------------
export function drawPlain(canvas) {
  const g = canvas.getContext('2d', { willReadFrequently: true }),
    R = rng(5);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.03)' : 'rgba(255,255,255,.05)';
    g.fillRect(R() * 512, R() * 512, 1 + R() * 40, 1);
  }
}
export function drawWood(canvas) {
  const g = canvas.getContext('2d', { willReadFrequently: true }),
    R = rng(8);
  g.fillStyle = '#c6a273';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1500; i++) {
    const y = R() * 512;
    g.strokeStyle = R() < 0.6 ? `rgba(92,58,24,${R() * 0.22})` : `rgba(255,232,190,${R() * 0.2})`;
    g.lineWidth = 0.5 + R() * 1.8;
    const x = R() * 512;
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x + 60, y + (R() - 0.5) * 8, x + 130, y + (R() - 0.5) * 8, x + 90 + R() * 200, y + (R() - 0.5) * 6);
    g.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const x = R() * 512,
      y = R() * 512;
    for (let r = 10; r > 1; r -= 2) {
      g.strokeStyle = 'rgba(70,38,12,.4)';
      g.beginPath();
      g.ellipse(x, y, r * 1.7, r, 0, 0, T);
      g.stroke();
    }
  }
}
const CARDS = [
  ['CHOCOLATE CHIP', '9.99'],
  ['KETTLE CHIPS', '6.49'],
  ['TRAIL MIX', '13.99'],
  ['DARK ROAST 3LB', '15.79'],
  ['PAPER TOWELS', '21.99'],
  ['CASHEWS 2.5LB', '17.89'],
  ['OLIVE OIL 2L', '18.99'],
  ['PRE-LIT TREE', '299.99'],
  ['PURIFIED WATER', '3.99'],
  ['LAUNDRY 194OZ', '14.99'],
  ['STICK VACUUM', '249.99'],
  ['65" QLED TV', '679.99'],
  ['ALL SEASON TIRE', '119.99'],
  ['DOG FOOD 40LB', '31.99'],
  ['JASMINE RICE', '22.49'],
  ['GIFT WRAP', '12.99'],
];
export function drawCards(canvas) {
  // 4x4 grid of white warehouse price cards
  const g = canvas.getContext('2d', { willReadFrequently: true }),
    R = rng(21);
  CARDS.forEach(([n, p], i) => {
    const x = (i % 4) * 128,
      y = Math.floor(i / 4) * 128;
    g.fillStyle = '#fbfaf6';
    g.fillRect(x, y, 128, 128);
    g.fillStyle = '#c4161c';
    g.fillRect(x, y, 128, 7);
    text(g, n, x + 64, y + 26, 116, 19, F.sans, '#111', { w: 800 });
    const [a, b] = p.split('.');
    text(g, a, x + 56, y + 68, 78, 52, F.heavy, '#111', { w: 900 });
    text(g, b, x + 108, y + 56, 26, 22, F.heavy, '#111', { w: 900 });
    g.fillStyle = '#444';
    for (let k = 0; k < 2; k++) g.fillRect(x + 10, y + 100 + k * 8, 50 + R() * 40, 2.5);
    text(g, 'ITEM ' + (100000 + Math.floor(R() * 899999)), x + 92, y + 118, 64, 9, F.sans, '#444', { w: 600 });
  });
}
export const BANNERS = ['DELI', 'POULTRY', 'PORK', 'SEAFOOD', 'CHOICE BEEF', 'CAKES', 'BAKERY', 'PASTRIES'];
export function drawBanner(canvas, k) {
  // two department banners per layer
  const g = canvas.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < 2; i++) {
    const y = i * 256,
      s = BANNERS[k * 2 + i];
    vgrad(g, 0, y, 512, 256, [
      [0, '#c5202b'],
      [1, '#a5151f'],
    ]);
    g.fillStyle = '#fff';
    g.fillRect(0, y + 14, 512, 5);
    g.fillRect(0, y + 237, 512, 5);
    if (i === 0) {
      g.fillStyle = '#17181a';
      g.fillRect(26, y + 62, 196, 132);
      text(g, 'KINGSLAND', 124, y + 112, 176, 38, F.serif, '#fff', { w: 700 });
      text(g, 'Signature', 124, y + 156, 150, 34, F.serif, '#e33b42', { w: 700, italic: true });
      text(g, s, 362, y + 130, 250, 96, F.heavy, '#fff', { w: 900 });
    } else text(g, s, 256, y + 130, 440, 104, F.heavy, '#fff', { w: 900 });
  }
}
export function drawSigns(canvas) {
  // misc signs: 2 columns x 4 rows (256x128)
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const S = [
    ['CLOSED', '#fdfdfb', '#c4161c'],
    ['WIRELESS CENTER', '#c4161c', '#fff'],
    ['HOT DOG + SODA', '#c4161c', '#fff'],
    ['FOOD COURT', '#1b4f9c', '#fff'],
    ['TIRE CENTER', '#c4161c', '#fff'],
    ['PHARMACY', '#1b4f9c', '#fff'],
    ['EXIT', '#0c5a2c', '#fff'],
    ['MEMBERS ONLY', '#fdfdfb', '#1b4f9c'],
  ];
  S.forEach(([t, bg, fg], i) => {
    const x = (i % 2) * 256,
      y = Math.floor(i / 2) * 128;
    g.fillStyle = bg;
    g.fillRect(x, y, 256, 128);
    if (i === 0) {
      text(g, 'Sorry, this lane is', x + 128, y + 26, 200, 19, F.serif, '#222', { w: 600, italic: true });
      text(g, t, x + 128, y + 78, 226, 66, F.heavy, fg, { w: 900 });
      g.strokeStyle = fg;
      g.lineWidth = 5;
      g.strokeRect(x + 6, y + 6, 244, 116);
    } else text(g, t, x + 128, y + 66, 220, 62, F.heavy, fg, { w: 900 });
  });
}
export function drawAisle(canvas) {
  const g = canvas.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < 16; i++) {
    const x = (i % 4) * 128,
      y = Math.floor(i / 4) * 128;
    g.fillStyle = '#fcfcfa';
    g.fillRect(x, y, 128, 128);
    g.strokeStyle = '#c4161c';
    g.lineWidth = 7;
    g.strokeRect(x + 5, y + 5, 118, 118);
    text(g, String(100 + i * 2), x + 64, y + 68, 104, 62, F.heavy, '#c4161c', { w: 900 });
  }
}
export function drawScreen(canvas) {
  const g = canvas.getContext('2d', { willReadFrequently: true }),
    R = rng(77);
  for (let i = 0; i < 4; i++) {
    const x = (i % 2) * 256,
      y = Math.floor(i / 2) * 256;
    scenery(g, x, y, 256, 256, R);
    if (i === 1) {
      vgrad(g, x, y, 256, 256, [
        [0, '#04152e'],
        [0.5, '#0b5fa5'],
        [1, '#02101f'],
      ]);
      for (let k = 0; k < 26; k++) {
        blob(g, x + R() * 256, y + R() * 256, 8 + R() * 20, ['#19c0d8', '#e8456b', '#f3b83c'][k % 3], 1.8, 0.5);
        g.beginPath();
        g.arc(x + R() * 256, y + R() * 256, 6 + R() * 16, 0, T);
        g.fill();
      }
    }
    if (i === 3) {
      g.fillStyle = '#0a1c0c';
      g.fillRect(x, y, 256, 256);
      for (let k = 0; k < 300; k++) {
        FOOD.leaf(g, x + R() * 256, y + R() * 256, 9 + R() * 14, R);
      }
    }
  }
  g.clearRect;
}
export const _test = { STYLES, MAT: null };
