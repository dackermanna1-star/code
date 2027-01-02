// The small engine all the Bunker games share: a DPR-aware canvas with a fixed logical size, one rAF loop that only
// runs while the game is awake, scenes, buttons, tweens, particles, screen shake, cached sprites and a pixel font.
import { clamp, rnd } from '../core/dom.js';
import { makeSfx } from './sfx.js';
export { clamp, rnd };
export const TAU = Math.PI * 2;
export const lerp = (a, b, t) => a + (b - a) * t;
export const irnd = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
export const choose = a => a[Math.floor(Math.random() * a.length)];
export const ease = {
  lin: t => t, in: t => t * t * t, out: t => 1 - (1 - t) ** 3, io: t => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, elastic: t => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin((t * 10 - .75) * TAU / 3) + 1),
  bounce: t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; },
};
export const commas = n => Math.round(n).toLocaleString('en-US');
export const mmss = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;

// ── 5×7 pixel font (columns, bit 0 = top) ────────────────────────────────────
const GL = {}; (' 0000000000|!00005F0000|"0007000700|#147F147F14|$242A7F2A12|%2313086462|&3649562050|\'0008070300|(001C224100|)0041221C00|*2A1C7F1C2A|+08083E0808|,0080703000|-0808080808|.0000606000|/2010080402|03E5149453E|100427F4000|27249494946|32141494D33|41814127F10|52745454539|63C4A494931|74121110907|83649494936|9464949291E|:0000140000|;0040340000|<0008142241|=1414141414|>4122140800|?0201590906|@3E415D594E|A7C1211127C|B7F49494936|C3E41414122|D7F4141413E|E7F49494941|F7F09090901|G3E41415173|H7F0808087F|I00417F4100|J2040413F01|K7F08142241|L7F40404040|M7F021C027F|N7F0408107F|O3E4141413E|P7F09090906|Q3E4151215E|R7F09192946|S2649494932|T03017F0103|U3F4040403F|V1F2040201F|W3F4038403F|X6314081463|Y0304780403|Z6159494D43|[007F414100|]0041417F00|_4040404040|~0804080408|^0402010204').split('|').forEach(s => { GL[s[0]] = [0, 1, 2, 3, 4].map(i => parseInt(s.substr(1 + i * 2, 2), 16)); });

export function kit(canvas, api, W, H, th = {}) {
  const dpr = clamp((devicePixelRatio || 1) * (api.scale || 1), 1, 2), R = Math.round(dpr * 4) / 4;
  canvas.width = Math.round(W * R); canvas.height = Math.round(H * R);
  const g = canvas.getContext('2d', { alpha: false });
  const s = makeSfx(() => (api.soundOn ? api.soundOn() : true)); s.play = n => api.sound(n);
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * R)); c.height = Math.max(1, Math.ceil(h * R)); return c; };
  const k = { canvas, api, W, H, R, g, s, t: 0, real: 0, mx: W / 2, my: H / 2, down: false, inside: false, keys: new Set(), sc: null, paused: false, dead: false, awake: true, sel: -1, parts: [], floats: [], tweens: [], timers: [], shakeT: 0, shakeA: 0, freezeT: 0, speed: 1, wipe: null, th };
  let raf = 0, last = 0, hot = null, press = null, pend = 0;
  const same = (a, b) => !!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h; // button lists may be rebuilt every frame

  // ── loop ──
  const tick = ts => {
    raf = 0; if (k.dead || k.paused || !k.awake) return; raf = requestAnimationFrame(tick);
    const min = k.sc && k.sc.fps ? 1000 / k.sc.fps : 1000 / 62; if (last && ts - last < min - 3) return;
    const dt = last ? Math.min(.05, (ts - last) / 1000) : 1 / 60; last = ts; k.step(dt); k.paint();
  };
  const start = () => { if (!raf && !k.dead && !k.paused && k.awake) { last = 0; raf = requestAnimationFrame(tick); } };
  const halt = () => { cancelAnimationFrame(raf); raf = 0; s.hush(); };
  k.step = dt => {
    k.real += dt; if (k.wipe) { const w = k.wipe; w.t += dt / w.d; if (w.t >= .5 && !w.done) { w.done = true; enter(w.to, w.arg); } if (w.t >= 1) k.wipe = null; if (!w.done) return; }
    if (k.freezeT > 0) { k.freezeT -= dt; return; }
    const d = dt * k.speed; k.t += d; if (k.shakeT > 0) k.shakeT -= dt;
    for (let i = k.timers.length - 1; i >= 0; i--) { const t = k.timers[i]; if ((t.t -= d) <= 0) { k.timers.splice(i, 1); t.fn(); } }
    for (let i = k.tweens.length - 1; i >= 0; i--) { const w = k.tweens[i]; if (!w) continue; if (w.delay > 0) { w.delay -= d; continue; } if (!w.from) { w.from = {}; for (const p in w.to) w.from[p] = w.o[p]; } w.t = Math.min(1, w.t + d / w.dur); const e = w.ease(w.t); for (const p in w.to) w.o[p] = w.from[p] + (w.to[p] - w.from[p]) * e; if (w.t >= 1) { k.tweens.splice(k.tweens.indexOf(w), 1); w.end && w.end(); } }
    const P = k.parts; for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.life -= d; if (p.life <= 0) { P[i] = P[P.length - 1]; P.pop(); continue; } p.vy += p.g * d; if (p.drag) { const f = Math.exp(-p.drag * d); p.vx *= f; p.vy *= f; } p.x += p.vx * d; p.y += p.vy * d; p.r += p.vr * d; }
    const F = k.floats; for (let i = F.length - 1; i >= 0; i--) { const f = F[i]; f.t += d / f.dur; if (f.t >= 1) F.splice(i, 1); }
    k.sc && k.sc.update && k.sc.update(d);
  };
  k.paint = () => {
    const sc = k.sc; if (!sc) return; let ox = 0, oy = 0; if (k.shakeT > 0) { const a = k.shakeA * Math.min(1, k.shakeT * 4); ox = rnd(-a, a); oy = rnd(-a, a); }
    g.setTransform(R, 0, 0, R, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; if (ox || oy) { g.fillStyle = th.bg || '#000'; g.fillRect(0, 0, W, H); g.translate(ox, oy); } sc.draw(g);
    g.setTransform(R, 0, 0, R, 0, 0); g.globalAlpha = 1;
    if (!k.wipe) btns().forEach((b, i) => drawBtn(b, same(b, hot) || k.sel === i, same(b, press) && same(b, hot)));
    if (k.wipe) { const w = k.wipe, q = w.t < .5 ? 1 - w.t * 2 : (w.t - .5) * 2, e = q * q * (3 - 2 * q); g.fillStyle = w.color; if (w.kind === 'iris') { g.beginPath(); g.rect(0, 0, W, H); g.arc(w.x, w.y, Math.max(.01, e * Math.hypot(W, H) * .62), 0, TAU, true); g.fill(); } else { g.globalAlpha = 1 - e; g.fillRect(0, 0, W, H); g.globalAlpha = 1; } }
    if (k.paused && !sc.noPause) { if (th.pause) th.pause(g, k); else { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, 0, W, H); k.text('PAUSED', W / 2, H * .36, { size: 44, color: '#fff' }); } pauseBtns.forEach((b, i) => drawBtn(b, same(b, hot) || k.sel === i, same(b, press) && same(b, hot))); }
    canvas.style.cursor = hot ? 'pointer' : k.paused || !sc.cursor ? 'default' : sc.cursor;
  };
  k.dirty = () => { if (!raf && !pend && !k.dead) pend = requestAnimationFrame(() => { pend = 0; if (!raf && !k.dead) k.paint(); }); };

  // ── scenes ──
  const enter = (sc, arg) => { if (k.sc && k.sc.leave) k.sc.leave(); k.sc = sc; k.timers.length = k.tweens.length = k.parts.length = k.floats.length = 0; k.speed = 1; k.freezeT = k.shakeT = 0; hot = press = null; k.sel = -1; k.keys.clear(); s.hush(); sc.enter && sc.enter(arg); };
  k.go = (sc, o = {}) => { if (o.cut || !k.sc) { k.wipe = null; enter(sc, o.arg); k.dirty(); return; } if (k.wipe && !k.wipe.done) return; k.wipe = { to: sc, arg: o.arg, t: 0, d: o.dur || .7, kind: o.kind || th.wipe || 'fade', color: o.color || th.wipeColor || '#000', x: o.x ?? W / 2, y: o.y ?? H / 2 }; };
  k.after = (t, fn) => { const o = { t, fn }; k.timers.push(o); return o; };
  k.tween = (o, to, dur = .4, e = 'out', delay = 0, end) => { const w = { o, to, dur, ease: typeof e === 'function' ? e : ease[e], delay, t: 0, end }; k.tweens.push(w); return w; };
  k.shake = (a, t = .25) => { k.shakeA = Math.max(a, k.shakeT > 0 ? k.shakeA : 0); k.shakeT = t; };
  k.freeze = t => { k.freezeT = Math.max(k.freezeT, t); };

  // ── buttons ──
  k.btn = (label, x, y, w, h, run, o = {}) => ({ label, x, y, w, h, run, ...o });
  const list = b => (typeof b === 'function' ? b() : b) || [];
  const pauseBtns = [k.btn('CONTINUE', W / 2 - 90, H * .5, 180, 34, () => k.setPaused(false)), k.btn('QUIT TO TITLE', W / 2 - 90, H * .5 + 44, 180, 34, () => { k.setPaused(false); k.toTitle && k.toTitle(); })];
  const btns = () => list(k.sc && k.sc.buttons);
  const active = () => (k.paused && !(k.sc && k.sc.noPause) ? pauseBtns : k.wipe ? [] : btns()).filter(b => !b.off);
  const drawBtn = (b, h, p) => { if (b.off && b.hide) return; g.save(); if (b.draw) b.draw(g, b, h, p); else if (th.btn) th.btn(g, b, h, p); else { g.fillStyle = h ? '#ffd400' : '#444'; g.fillRect(b.x, b.y, b.w, b.h); k.text(b.label, b.x + b.w / 2, b.y + b.h / 2, { size: 14, color: h ? '#000' : '#fff' }); } g.restore(); };
  const at = (x, y) => active().find(b => x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h) || null;
  const fire = b => { k.play(b.snd || 'click'); b.run(b); k.dirty(); };
  k.play = n => api.sound(n);

  // ── input (fed by run.js) ──
  k.input = {
    move(x, y, inside) { k.mx = x; k.my = y; k.inside = inside; const h = at(x, y); if (h ? !same(h, hot) : hot) { hot = h; if (h) k.sel = -1; k.dirty(); } if (!k.paused && !k.wipe && k.sc.move) k.sc.move(x, y); },
    down(x, y, b) { k.mx = x; k.my = y; k.down = true; press = hot = at(x, y); if (press) return k.dirty(); if (k.paused) { k.setPaused(false); return; } if (!k.wipe && k.sc.down) k.sc.down(x, y, b); k.dirty(); },
    up(x, y) { k.down = false; const b = at(x, y); if (same(press, b)) { press = null; fire(b); return; } press = null; if (!k.paused && !k.wipe && k.sc.up) k.sc.up(x, y); k.dirty(); },
    key(n, ch) {
      const bs = active(); k.keys.add(n);
      if (k.paused && !k.sc.noPause || !(k.sc.grab && k.sc.grab(n))) if (bs.length) {
        if (n === 'down' || n === 'right' || n === 'up' || n === 'left') { const d = n === 'down' || n === 'right' ? 1 : -1; k.sel = k.sel < 0 ? (d > 0 ? 0 : bs.length - 1) : (k.sel + d + bs.length) % bs.length; hot = null; k.play('menu'); k.dirty(); if (k.paused || !k.sc.key) return; }
        else if (n === 'enter' || (n === 'space' && !(k.sc.key && !k.paused && k.sel < 0))) { const b = (k.paused || k.sel >= 0 ? null : bs.find(b => b.def)) || bs[Math.max(0, k.sel)]; if (b) { fire(b); return; } }
      }
      if (k.paused || k.wipe) return; if (k.sc.key) k.sc.key(n, ch); k.dirty();
    },
    keyup(n) { k.keys.delete(n); if (!k.paused && !k.wipe && k.sc.keyup) k.sc.keyup(n); },
    get typing() { return !k.paused && !!(k.sc && k.sc.typing); },
  };
  k.held = (...n) => n.some(x => k.keys.has(x));

  // ── pausing ──
  k.setPaused = p => { if (p && k.sc && k.sc.noPause) return; if (p === k.paused) return; k.paused = p; hot = press = null; k.sel = -1; k.keys.clear(); if (p) { halt(); k.dirty(); } else start(); k.onpause && k.onpause(p); };
  k.focus = on => { k.keys.clear(); if (on) { k.awake = true; if (!k.paused) start(); } else { if (!(k.sc && k.sc.noPause)) k.setPaused(true); k.awake = false; halt(); k.dirty(); } };
  k.handle = { kit: k, pause: () => k.setPaused(true), resume: () => { k.awake = true; if (k.paused) k.setPaused(false); else start(); }, focus: k.focus, restart: () => { k.awake = true; k.paused = false; k.onpause && k.onpause(false); k.toTitle && k.toTitle(); start(); }, destroy: () => { k.dead = true; halt(); cancelAnimationFrame(pend); k.onend && k.onend(); canvas.width = canvas.height = 1; } };
  k.begin = sc => { enter(sc); start(); return k.handle; };

  // ── drawing helpers ──
  /** A cached picture: draw(ctx) is called once, in logical units with the origin at the sprite's top left. */
  k.sprite = (w, h, draw) => { const c = mk(w, h), x = c.getContext('2d'); x.scale(R, R); draw(x, w, h); return { c, w, h, redraw(fn) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.scale(R, R); (fn || draw)(x, w, h); }, ctx: x }; };
  /** Draw a sprite centred on x,y. */
  k.put = (sp, x, y, r = 0, sx = 1, sy = sx, a = 1) => { if (a <= 0) return; if (a < 1) g.globalAlpha = a; if (r) { g.save(); g.translate(x, y); g.rotate(r); g.drawImage(sp.c, -sp.w / 2 * sx, -sp.h / 2 * sy, sp.w * sx, sp.h * sy); g.restore(); } else if (sx < 0 || sy < 0) { g.save(); g.translate(x, y); g.scale(Math.sign(sx) || 1, Math.sign(sy) || 1); g.drawImage(sp.c, -sp.w / 2 * Math.abs(sx), -sp.h / 2 * Math.abs(sy), sp.w * Math.abs(sx), sp.h * Math.abs(sy)); g.restore(); } else g.drawImage(sp.c, x - sp.w / 2 * sx, y - sp.h / 2 * sy, sp.w * sx, sp.h * sy); if (a < 1) g.globalAlpha = 1; };
  k.bg = (sp, x = 0, y = 0) => g.drawImage(sp.c, x, y, sp.w, sp.h);
  /** text(str, x, y, {font, size, color, align, base, stroke, sw, bold, x: ctx}) */
  k.text = (str, x, y, { font = th.font || 'Verdana', size = 12, color = '#fff', align = 'center', base = 'middle', stroke, sw = 4, bold, italic, c = g, shadow, a, max } = {}) => { c.font = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${size}px ${/[ ,]/.test(font) && !font.includes('"') && !font.includes(',') ? `"${font}"` : font}`; c.textAlign = align; c.textBaseline = base; if (a != null) c.globalAlpha = a; if (shadow) { c.fillStyle = shadow; c.fillText(str, x + Math.max(1, size / 14), y + Math.max(1, size / 14), max); } if (stroke) { c.lineJoin = 'round'; c.lineWidth = sw; c.strokeStyle = stroke; c.strokeText(str, x, y, max); } c.fillStyle = color; c.fillText(str, x, y, max); if (a != null) c.globalAlpha = 1; };
  k.wrap = (str, x, y, w, lh, o = {}) => { const c = o.c || g; c.font = `${o.italic ? 'italic ' : ''}${o.bold ? 'bold ' : ''}${o.size || 12}px "${o.font || th.font || 'Verdana'}"`; let n = 0; for (const para of String(str).split('\n')) { let line = ''; for (const wd of para.split(' ')) { const t = line ? line + ' ' + wd : wd; if (c.measureText(t).width > w && line) { k.text(line, x, y + n++ * lh, o); line = wd; } else line = t; } k.text(line, x, y + n++ * lh, o); } return n * lh; };
  // pixel font: one atlas per colour
  const AT = new Map(), CH = Object.keys(GL);
  const atlas = color => { let a = AT.get(color); if (!a) { if (AT.size > 40) AT.clear(); a = document.createElement('canvas'); a.width = CH.length * 6; a.height = 8; const x = a.getContext('2d'); x.fillStyle = color; CH.forEach((c, i) => GL[c].forEach((col, cx) => { for (let y = 0; y < 8; y++) if (col >> y & 1) x.fillRect(i * 6 + cx, y, 1, 1); })); AT.set(color, a); } return a; };
  const IX = {}; CH.forEach((c, i) => { IX[c] = i; });
  k.pix = (str, x, y, sc = 2, color = '#fff', align = 'left', shadow, c = g) => { str = String(str).toUpperCase(); const w = str.length * 6 * sc - sc; x = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x); y = Math.round(y); const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false; for (const [col, o] of shadow ? [[shadow, sc], [color, 0]] : [[color, 0]]) { const a = atlas(col); for (let i = 0; i < str.length; i++) { const n = IX[str[i]]; if (n != null) c.drawImage(a, n * 6, 0, 5, 8, x + i * 6 * sc + o, y + o, 5 * sc, 8 * sc); } } c.imageSmoothingEnabled = sm; return w; };
  k.pixw = (str, sc = 2) => String(str).length * 6 * sc - sc;

  // ── particles & score pops ──
  k.emit = (x, y, o = {}) => { if (k.parts.length > 420) return null; const a = o.a ?? rnd(0, TAU), v = o.v ?? 100; const p = { x, y, vx: o.vx ?? Math.cos(a) * v, vy: o.vy ?? Math.sin(a) * v, g: o.g ?? 0, drag: o.drag || 0, life: o.life || .5, max: o.life || .5, size: o.size || 3, color: o.color || '#fff', shape: o.shape || 'sq', r: o.r ?? 0, vr: o.vr || 0, sp: o.sp, grow: o.grow || 0, fade: o.fade !== false }; k.parts.push(p); return p; };
  k.burst = (x, y, n, o = {}) => { for (let i = 0; i < n; i++) k.emit(x, y, { ...o, v: rnd(...(o.vs || [40, 180])), life: rnd(...(o.ls || [.25, .6])), size: rnd(...(o.ss || [2, 4])), color: Array.isArray(o.color) ? choose(o.color) : o.color, vr: rnd(-8, 8), r: rnd(0, 6) }); };
  k.drawParts = (c = g) => { for (const p of k.parts) { const q = p.life / p.max, z = p.size * (p.grow ? 1 + p.grow * (1 - q) : p.fade ? .35 + q * .65 : 1); c.globalAlpha = p.fade ? Math.min(1, q * 1.8) : 1; c.fillStyle = p.color; if (p.sp) { k.put(p.sp, p.x, p.y, p.r, z, z, c.globalAlpha); } else if (p.shape === 'o') { c.beginPath(); c.arc(p.x, p.y, z / 2, 0, TAU); c.fill(); } else if (p.shape === 'ring') { c.strokeStyle = p.color; c.lineWidth = Math.max(.5, 3 * q); c.beginPath(); c.arc(p.x, p.y, z / 2, 0, TAU); c.stroke(); } else if (p.shape === 'rot') { c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillRect(-z / 2, -z / 2, z, z * .7); c.restore(); } else c.fillRect(p.x - z / 2, p.y - z / 2, z, z); } c.globalAlpha = 1; };
  k.pop = (str, x, y, o = {}) => k.floats.push({ str, x, y, t: 0, dur: o.dur || .9, rise: o.rise ?? 34, ...o });
  k.drawPops = () => { for (const f of k.floats) { const sc = f.t < .18 ? ease.back(f.t / .18) : 1, a = f.t > .65 ? 1 - (f.t - .65) / .35 : 1, y = f.y - f.rise * ease.out(f.t); g.globalAlpha = a; if (f.pix) k.pix(f.str, f.x, y, f.pix, f.color || '#fff', 'center', f.shadow); else k.text(f.str, f.x, y, { size: (f.size || 16) * sc, color: f.color || '#fff', stroke: f.stroke, sw: f.sw || 4, font: f.font, bold: f.bold }); } g.globalAlpha = 1; };
  return k;
}
/** rounded rect path */
export function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export const grad = (g, x0, y0, x1, y1, ...cs) => { const r = g.createLinearGradient(x0, y0, x1, y1); cs.forEach((c, i) => r.addColorStop(i / (cs.length - 1), c)); return r; };
export const rgrad = (g, x, y, r0, r1, ...cs) => { const r = g.createRadialGradient(x, y, r0, x, y, r1); cs.forEach((c, i) => r.addColorStop(i / (cs.length - 1), c)); return r; };
/** Seeded random, for backgrounds that must look the same every time. */
export const seeded = n => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
/** hex colour lighten/darken: mix('#f00', '#fff', .3) */
export const mix = (a, b, t) => { const p = c => { c = c.slice(1); if (c.length === 3) c = [...c].map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(c.substr(i, 2), 16)); }; const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
