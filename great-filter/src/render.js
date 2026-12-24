'use strict';
// Parallel renderer. The film is cut into two-second chunks; each worker process renders
// chunks to near-lossless intermediates, which are then joined.
//   node src/render.js [from] [to] [--scale 1] [--jobs 4] [--dir build/seg]
const { spawn, fork } = require('child_process'); const fs = require('fs'); const path = require('path');
const film = require('./film'); const CH = 2;
const opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const scale = +opt('scale', 1), jobs = +opt('jobs', 4), dir = path.resolve(opt('dir', path.join(__dirname, '../build/seg')));
const name = (i) => path.join(dir, `seg_${String(i).padStart(3, '0')}.mkv`);

if (process.env.WORKER) {
  const { Stage } = require('./stage'); const S = new Stage(scale);
  process.on('message', async (i) => {
    const tmp = name(i) + '.tmp.mkv';
    const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${S.W}x${S.H}`, '-r', String(film.FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv444p10le', '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '1', '-crf', '9', '-g', '30', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((r) => ff.on('close', r));
    for (let f = i * CH * film.FPS; f < (i + 1) * CH * film.FPS; f++) {
      const t = f / film.FPS; const out = S.frame((u) => film.draw(S, u), t, film.FPS, film.subframes(t), 0.75, f);
      if (!ff.stdin.write(Buffer.from(out))) await new Promise((r) => ff.stdin.once('drain', r));
    }
    ff.stdin.end(); const code = await done; if (code) process.exit(1); fs.renameSync(tmp, name(i)); process.send(i);
  });
  process.send('ready');
} else {
  const pos = process.argv.slice(2).filter((v, i, a) => !v.startsWith('--') && !(a[i - 1] || '').startsWith('--')).map(Number);
  const from = pos[0] ?? 0, to = pos[1] ?? film.DURATION; fs.mkdirSync(dir, { recursive: true });
  const todo = []; for (let i = Math.floor(from / CH); i * CH < to; i++) todo.push(i);
  const total = todo.length, t0 = Date.now(); let n = 0, live = 0;
  for (let j = 0; j < Math.min(jobs, total); j++) {
    const w = fork(__filename, process.argv.slice(2), { env: { ...process.env, WORKER: '1' } }); live++;
    w.on('message', (m) => { if (m !== 'ready') { n++; console.log(`${n}/${total} chunk ${m} (${((Date.now() - t0) / 1000).toFixed(0)}s)`); } if (todo.length) w.send(todo.shift()); else w.disconnect(); });
    w.on('exit', (c) => { live--; if (c) { console.error('worker failed', c); process.exitCode = 1; } if (!live) console.log('done'); });
  }
}
