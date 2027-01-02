// Runs a game inside an element: the same code drives a game on the Boredom Bunker page (inside the browser's iframe)
// and one in its own desktop window. Handles keyboard and mouse, pausing when the window loses focus, sound and scores.
import { store } from '../core/store.js';
import { bus } from '../core/bus.js';
import { sound } from '../core/sound.js';
import { activeWindow, screen } from '../shell/wm.js';
import { showMenu } from '../shell/menus.js';

export const GAMES = {
  brickout: () => import('./brickout.js'), snakepit: () => import('./snakepit.js'), lunarpost: () => import('./lunarpost.js'), squidtype: () => import('./squidtype.js'),
  fishbowl: () => import('./fishbowl.js'), bubbletown: () => import('./bubbletown.js'), pitstop: () => import('./pitstop.js'),
};
export const loadGame = id => (GAMES[id] ? GAMES[id]().then(m => m.default) : Promise.resolve(null));
const key = id => 'game:' + id;
export const saved = id => store.get(key(id), {}) || {};
export const bestOf = id => { const b = saved(id).best; return b == null ? null : b; };
export const soundOn = () => store.get('game.sound', true);
export const setSoundOn = on => { store.set('game.sound', on); bus.emit('game:sound', on); };

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', ' ': 'space', Enter: 'enter', Escape: 'esc', Backspace: 'backspace', Shift: 'shift', Spacebar: 'space' };
const FIELD = /^(INPUT|TEXTAREA|SELECT)$/;

/**
 * mountGame(def, {host: element, win: desktop window, desktop: bool, onPause(p)}) → {canvas, kit, pause, resume, restart, destroy}
 * On a web page the game only listens once it has been clicked, and lets go again when something else is.
 */
export function mountGame(def, { host, win, desktop = false, onPause, width, height } = {}) {
  const doc = host.ownerDocument, vw = doc.defaultView, canvas = doc.createElement('canvas'), id = def.id;
  canvas.tabIndex = 0; canvas.className = 'bgame'; canvas.style.cssText = `display:block;width:${width || def.w}px;height:${height || def.h}px;outline:none;touch-action:none;user-select:none;-webkit-user-select:none`;
  host.append(canvas);
  let armed = desktop, dead = false, was = null;
  const focused = () => !dead && armed && !document.hidden && activeWindow() === win && !(win && win.min);
  const api = {
    sound: n => { if (soundOn()) sound.play(n); }, soundOn, scale: screen.scale || 1, focused,
    best(v) { const s = saved(id); if (v === undefined) return s.best ?? 0; const better = s.best == null || (def.lower ? v < s.best : v > s.best); if (better && (def.lower || v > 0)) { store.set(key(id), { ...s, best: v, bestAt: Date.now() }); bus.emit('game:best', { id, best: v }); } return better; },
    save(k, v) { store.update(key(id), s => ({ ...s, ['_' + k]: v }), {}); }, load(k, d) { const v = saved(id)['_' + k]; return v === undefined ? d : v; },
  };
  const game = def.create(canvas, api), k = game.kit; canvas._k = k;
  k.onpause = p => onPause && onPause(p);
  const check = () => { const f = focused(); if (f === was) return; was = f; game.focus(f); };
  const off = []; const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); off.push(() => t.removeEventListener(ev, fn, o)); };
  const xy = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * def.w / r.width, (e.clientY - r.top) * def.h / r.height]; };
  const arm = a => { if (desktop) a = true; if (a !== armed) { armed = a; } check(); };

  on(canvas, 'pointerdown', e => { window.__poke && window.__poke(); canvas.focus({ preventScroll: true }); const wasOn = armed && was; arm(true); if (e.button === 2) return; e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ } if (!wasOn && k.paused) { k.input.move(...xy(e), true); } k.input.down(...xy(e), e.button); });
  on(canvas, 'pointerup', e => { if (e.button !== 2) k.input.up(...xy(e)); });
  on(canvas, 'pointercancel', e => k.input.up(...xy(e)));
  on(doc, 'pointermove', e => { if (!armed && e.target !== canvas) return; const p = xy(e); k.input.move(p[0], p[1], p[0] >= 0 && p[1] >= 0 && p[0] < def.w && p[1] < def.h); });
  on(doc, 'pointerdown', e => { if (e.target !== canvas && !desktop) arm(false); }, true);
  on(doc, 'focusin', e => { if (!desktop && FIELD.test(e.target.tagName)) arm(false); });
  on(vw, 'blur', () => { k.keys.clear(); if (!desktop) arm(false); else if (focused() && !doc.hasFocus()) game.focus(was = false); });
  on(vw, 'focus', () => check());
  on(document, 'visibilitychange', check);
  on(doc, 'keydown', e => {
    if (!focused() || e.ctrlKey || e.metaKey || e.altKey || FIELD.test(e.target.tagName)) return;
    if (desktop && e.target !== canvas && win && e.target !== win.el && win.el.contains(e.target) && e.target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return;
    const n = KEYS[e.key] || (e.key.length === 1 ? e.key.toLowerCase() : null); if (!n) return;
    window.__poke && window.__poke(); e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat && !k.input.repeat) return;
    if (n === 'esc' || (n === 'p' && !k.input.typing)) { k.setPaused(!k.paused); return; }
    if (n === 'm' && !k.input.typing && !(k.sc && k.sc.noPause && k.sc.wantsM)) { setSoundOn(!soundOn()); return; }
    k.input.key(n, e.key);
  }, true);
  on(doc, 'keyup', e => { const n = KEYS[e.key] || (e.key.length === 1 ? e.key.toLowerCase() : null); if (n) k.input.keyup(n); }, true);
  const menu = e => {
    e.preventDefault(); e.stopPropagation(); k.setPaused(true);
    let x = e.clientX, y = e.clientY; const fr = vw.frameElement, S = screen.scale || 1; if (fr) { const r = fr.getBoundingClientRect(), q = r.width / fr.offsetWidth || 1; x = r.left + x * q; y = r.top + y * q; }
    showMenu([{ text: k.paused ? '&Play' : 'P&ause', disabled: !k.sc || k.sc.noPause, run: () => { arm(true); canvas.focus({ preventScroll: true }); k.setPaused(false); } }, { text: '&Rewind', run: () => { arm(true); game.restart(); } }, '-', { text: '&Sound', checked: soundOn(), run: () => setSoundOn(!soundOn()) }, '-', { text: 'About Splash Player 7...', run: () => import('../shell/dialogs.js').then(m => m.msgbox({ title: 'Splash Player', icon: 'info', text: `Splash Player 7,0,19,0\n\nMovie: ${id}.spl\nFrame rate: as fast as it can\n\nRight-clicking does not make the game easier. Everybody tries.`, parent: win })) }], x / S, y / S);
  };
  on(canvas, 'contextmenu', menu);
  off.push(bus.on('win:focus', () => setTimeout(check, 0)), bus.on('game:sound', v => { if (!v) k.s.hush(); k.dirty(); }));
  store.update(key(id), s => ({ ...s, plays: (s.plays || 0) + 1 }), {});
  check(); if (!focused()) { was = false; game.focus(false); }
  if (desktop) canvas.focus({ preventScroll: true });
  return {
    canvas, kit: k, def, pause: () => k.setPaused(true), resume: () => { arm(true); k.setPaused(false); }, toggle: () => k.setPaused(!k.paused), restart: () => { arm(true); game.restart(); canvas.focus({ preventScroll: true }); },
    get paused() { return k.paused; }, check,
    destroy() { if (dead) return; dead = true; off.splice(0).forEach(f => f()); game.destroy(); canvas.remove(); },
  };
}
