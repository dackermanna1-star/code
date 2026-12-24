'use strict';
// Contact sheet: node src/sheet.js out.png from to step [cols] [scale] [sub]
const fs = require('fs'); const { createCanvas, ImageData } = require('@napi-rs/canvas');
// or a list of ranges: node src/sheet.js out.png 47.5:48.3:0.1,88:89:0.1 _ _ [cols] [scale] [sub]
const av = process.argv.slice(2), num = (i, d) => (av[i] === undefined ? d : Number(av[i]));
const out = av[0], from = num(1), to = num(2), step = num(3), cols = num(4, 4), scale = num(5, 0.33), sub = num(6, 3);
const { Stage } = require('./stage'); const film = require('./film');
const S = new Stage(scale), times = [];
const ranges = av[1].includes(':') ? av[1].split(',').map((r) => r.split(':').map(Number)) : [[from, to, step]];
for (const [a, b, d] of ranges) for (let t = a; t <= b + 1e-6; t += d) times.push(t);
const rows = Math.ceil(times.length / cols), gap = 6, cv = createCanvas(cols * (S.W + gap), rows * (S.H + gap)), c = cv.getContext('2d');
c.fillStyle = '#444'; c.fillRect(0, 0, cv.width, cv.height); const t0 = performance.now();
times.forEach((t, i) => {
  const o = S.frame((u) => film.draw(S, u), t, film.FPS, sub, 0.7, i); const id = new ImageData(S.W, S.H);
  for (let k = 0, j = 0; k < o.length; k += 3, j += 4) { id.data[j] = o[k]; id.data[j + 1] = o[k + 1]; id.data[j + 2] = o[k + 2]; id.data[j + 3] = 255; }
  const x = (i % cols) * (S.W + gap), y = ((i / cols) | 0) * (S.H + gap); c.putImageData(id, x, y);
  if (times.length > 1) { c.fillStyle = '#0f0'; c.font = '16px monospace'; c.fillText(t.toFixed(2), x + 6, y + 18); }
});
console.log(((performance.now() - t0) / times.length).toFixed(0) + ' ms/frame'); fs.writeFileSync(out, cv.toBuffer('image/png'));
