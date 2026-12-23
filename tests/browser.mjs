// Opens the real game in headless Chromium with the clock under test control. Used by the play tests and for ad-hoc checks:
//   node tests/browser.mjs script.mjs [outDir]     where script.mjs exports default async (h) => {}
import { createRequire } from 'module';
import { spawn, execSync } from 'child_process';
import path from 'path';
import { pathToFileURL } from 'url';

function playwright() {
  for (const base of [process.cwd() + '/', execSync('npm root -g').toString().trim() + '/']) {
    try {
      return createRequire(base)('playwright');
    } catch {
      /* try the next place */
    }
  }
  throw new Error('Playwright is needed for the browser tests: npm i -D playwright');
}

export async function open(o = {}) {
  const { chromium } = playwright(),
    port = 8100 + Math.floor(Math.random() * 800),
    root = new URL('..', import.meta.url).pathname;
  const srv = spawn('node', [root + 'tools/serve.mjs', ...(o.root ? [o.root] : [])], { env: { ...process.env, PORT: port } });
  await new Promise(r => srv.stdout.once('data', r));
  const b = await chromium.launch({
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
      ...(o.args || []),
    ],
  });
  const page = await b.newPage({ viewport: { width: o.w || 960, height: o.h || 540 } }),
    errors = [];
  page.on('console', m => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 1600));
    else if (o.log) console.log('·', m.text());
  });
  page.on('pageerror', e => errors.push('PAGE ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
  const h = {
    page,
    errors,
    port,
    eval: (f, a) => page.evaluate(f, a),
    // advance the simulation without drawing; keys: actions held during these steps, tap: pressed once at the start
    step: (n, o = {}) =>
      page.evaluate(
        ([n, o]) => {
          const g = __game;
          for (const a of o.tap || []) g.input.press(a);
          for (const a of o.keys || []) g.input.press(a);
          for (let i = 0; i < n; i++) {
            if (o.look) {
              g.input.dx = o.look[0];
              g.input.dy = o.look[1];
            }
            g.step(1 / 60);
            if (g.mode === 'play' || g.mode === 'menu') g.hud.update(1 / 60);
            if (i === 0) for (const a of o.tap || []) g.input.release(a);
          }
          for (const a of o.keys || []) g.input.release(a);
        },
        [n, o],
      ),
    shot: async (name, o = {}) => {
      await page.evaluate(
        ([n, w]) => {
          const g = __game;
          g.pl.fx.fade = w.fade ?? 1;
          g.fadeTo = 1;
          if (w.reset !== false) g.pl.reset = true;
          if (w.cam) {
            const c = g.cam.cam,
              p = g.player,
              a = w.cam;
            const r = a.rel ? [p.x, p.y, p.z] : [0, 0, 0];
            c.position.set(...a.p.map((v, i) => v + r[i]));
            c.up.set(0, 1, 0);
            c.lookAt(...a.t.map((v, i) => v + r[i]));
            c.fov = a.fov || 45;
          }
          document.getElementById('ui').style.display = w.ui === false ? 'none' : '';
          for (let i = 0; i < n; i++) g.present(1 / 60);
          const gl = g.r.getContext();
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        },
        [o.n || 5, o],
      );
      if (o.time) console.log('drawn');
      await page.screenshot({
        timeout: 20000,
        animations: 'disabled',
        path: name,
        type: name.endsWith('.png') ? 'png' : 'jpeg',
        ...(name.endsWith('.png') ? {} : { quality: 88 }),
      });
    },
    close: async () => {
      await b.close();
      srv.kill();
    },
  };
  const t = Date.now();
  await page.goto(`http://localhost:${port}/index.html?test`);
  try {
    await page.waitForFunction(() => window.__ready, null, { timeout: o.timeout || 150000 });
  } catch {
    errors.push('did not become ready');
  }
  h.loadMs = Date.now() - t;
  return h;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const s = await import(pathToFileURL(path.resolve(process.argv[2])).href),
    h = await open(s.options || {});
  console.log('ready in', h.loadMs, 'ms');
  try {
    await s.default(h, process.argv[3] || '.');
  } catch (e) {
    console.log('SCRIPT', e.message.slice(0, 1200));
  }
  const u = [...new Set(h.errors)];
  console.log(u.length ? 'console:\n' + u.slice(0, 10).join('\n') : 'console clean');
  await h.close();
  process.exit(0);
}
