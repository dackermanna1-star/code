// node render.mjs still 12.5,14 out/x   |   node render.mjs video out/rickie.mp4 [fps] [workers]
import { createRequire } from 'module'; import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [, , mode, a1, a2, a3, audio] = process.argv, root = path.dirname(new URL(import.meta.url).pathname), song = JSON.parse(fs.readFileSync(root + '/song/song.json'));
const page = async b => { const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.on('pageerror', e => { console.error('PAGE', e.stack); process.exitCode = 1; }); await p.goto('file://' + root + '/render.html'); await p.addScriptTag({ path: root + '/song/song.js' }); await p.evaluate(() => { setup(window.SONG, document.getElementById('out')); }); return p; };
const shot = (p, t, q) => p.evaluate(([t, q]) => { frame(t); return document.getElementById('out').toDataURL('image/jpeg', q).slice(23); }, [t, q]).then(s => Buffer.from(s, 'base64'));
const open = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
if (mode === 'still') {
  const ts = a1.split(',').map(Number), n = Math.min(4, ts.length); fs.mkdirSync(a2, { recursive: true });
  await Promise.all([...Array(n)].map(async (_, w) => { const b = await open(), p = await page(b); for (let i = w; i < ts.length; i += n) { const s = Date.now(); fs.writeFileSync(`${a2}/${String(i).padStart(3, '0')}.jpg`, await shot(p, ts[i], .9)); if (i < n * 2) console.log(ts[i], Date.now() - s, 'ms'); } await b.close(); }));
} else {
  const fps = +(a2 || 60), n = +(a3 || 4), N = Math.floor(song.dur * fps), dir = path.dirname(a1); fs.mkdirSync(dir, { recursive: true }); const from = +(process.env.FROM || 0), to = +(process.env.TO || N), t0 = Date.now(); let done = 0;
  const step = Math.ceil((to - from) / n), parts = await Promise.all([...Array(n)].map(async (_, w) => { const f = `${a1}.part${w}.mkv`, b = await open(), p = await page(b);
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-threads', '1', '-pix_fmt', 'yuv420p', f], { stdio: ['pipe', 'inherit', 'inherit'] }), end = new Promise(r => ff.on('close', r));
    for (let i = from + w * step; i < Math.min(to, from + (w + 1) * step); i++) { if (!ff.stdin.write(await shot(p, i / fps, .95))) await new Promise(r => ff.stdin.once('drain', r)); if (++done % 300 === 0) console.log(done, '/', to - from, Math.round((Date.now() - t0) / 1000) + 's'); }
    ff.stdin.end(); await end; await b.close(); return f; }));
  fs.writeFileSync(a1 + '.txt', parts.map(f => `file '${path.resolve(f)}'`).join('\n')); console.log('parts done', Math.round((Date.now() - t0) / 1000) + 's');
  const code = await new Promise(r => spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', a1 + '.txt', ...(audio ? ['-i', audio, '-c:a', 'aac', '-b:a', '320k'] : []), '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-maxrate', '32M', '-bufsize', '64M', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', a1], { stdio: 'inherit' }).on('close', r));
  if (!code) { for (const f of [...parts, a1 + '.txt']) fs.unlinkSync(f); console.log('ALL DONE', a1); } else process.exitCode = 1;
}
