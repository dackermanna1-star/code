// Calculator, Task Manager, Run, and Date and Time.
import { h, clamp, hash, rnd } from '../core/dom.js';
import { store } from '../core/store.js';
import { bus } from '../core/bus.js';
import { fs } from '../core/fs.js';
import { now, fmt } from '../core/clock.js';
import { icon } from '../core/icons.js';
import { sound } from '../core/sound.js';
import { net } from '../net/connection.js';
import { openWindow, windows, screen, activeWindow, showDesktop } from '../shell/wm.js';
import { menubar, showMenu } from '../shell/menus.js';
import { msgbox, fileDialog, button } from '../shell/dialogs.js';
import { trayIcon, removeTray } from '../shell/taskbar.js';
import { launch } from './registry.js';
import { PROGRAMS, installed } from '../data/programs.js';

/** tabs([[label, () => node], …]) → {el, show(i), cur}. Pages are built when first shown unless `fresh`. */
export function tabs(defs, { start = 0, onShow, fresh = true } = {}) {
  const pane = h('div.tabpane'), cache = [], T = { cur: -1, show };
  const row = h('div.tabs', { role: 'tablist' }, defs.map(([t], i) => h('div.tab', { role: 'tab', tabindex: 0, onclick: () => show(i), onkeydown: e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { const n = (i + d + defs.length) % defs.length; show(n); row.children[n].focus(); } } }, t)));
  function show(i) { T.cur = i; [...row.children].forEach((x, k) => { x.classList.toggle('on', k === i); x.setAttribute('aria-selected', k === i); }); const n = fresh || !cache[i] ? (cache[i] = defs[i][1]()) : cache[i]; pane.replaceChildren(n); pane.scrollTop = 0; onShow && onShow(i); }
  T.el = h('div.tabwrap', row, pane); show(start); return T;
}
/** Put the keyboard in a window that has no text field of its own (an onFocus handler). */
export const grab = w => setTimeout(() => { if (w() && !w().closed && !w().min && activeWindow() === w() && !w().el.contains(document.activeElement)) w().el.focus({ preventScroll: true }); });
const lazyAbout = (n, i, W) => import('./notepad.js').then(m => m.about(n, i, W));

// ═══ Calculator ══════════════════════════════════════════════════════════════
const PREC = { or: 1, xor: 2, and: 3, '+': 4, '-': 4, '*': 5, '/': 5, mod: 5, lsh: 6, pow: 7, root: 7 };
const tidy = x => { if (!isFinite(x) || x === 0) return x; const r = parseFloat(x.toPrecision(15)); return Math.abs(r) < 1e-300 ? 0 : r; };
const fact = n => { if (n < 0 || n !== Math.floor(n)) { if (n < 0 && n === Math.floor(n)) return NaN; const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]; const z = n; let x = c[0]; for (let i = 1; i < g + 2; i++) x += c[i] / (z + i); const t = z + g + .5; return Math.sqrt(2 * Math.PI) * t ** (z + .5) * Math.exp(-t) * x; } if (n > 170) return Infinity; let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
let calcClip = '';

export function openCalc() {
  const C = { mode: store.get('calc.mode', 'std'), group: store.get('calc.group', false), base: 10, word: 64, ang: 'deg', cur: 0, txt: '0', typing: false, stack: [], mem: 0, err: '', inv: false, hyp: false, last: null, fe: false, stats: null };
  const lcd = h('div.ca-lcd', { role: 'status', 'aria-label': 'Display' }), memo = h('div.ca-m'), par = h('div.ca-m'), body = h('div.ca-body');
  const W = openWindow({ title: 'Calculator', icon: 'calc', app: 'calc', w: 0, maximizable: false, cls: 'ca', content: h('div', menubar([
    ['&Edit', () => [{ text: '&Copy', key: 'Ctrl+C', run: copy }, { text: '&Paste', key: 'Ctrl+V', run: paste }]],
    ['&View', () => [{ text: 'S&tandard', radio: true, checked: C.mode === 'std', run: () => setMode('std') }, { text: '&Scientific', radio: true, checked: C.mode === 'sci', run: () => setMode('sci') }, '-',
      ...(C.mode === 'sci' ? [['&Hex', 16, 'F5'], ['&Decimal', 10, 'F6'], ['&Octal', 8, 'F7'], ['&Binary', 2, 'F8']].map(([t, b, k]) => ({ text: t, key: k, radio: true, checked: C.base === b, run: () => setBase(b) })).concat('-') : []), { text: 'D&igit grouping', checked: C.group, run: () => { C.group = !C.group; store.set('calc.group', C.group); show(); } }]],
    ['&Help', () => [{ text: '&Help Topics', run: () => launch('help', { topic: 'calculator' }) }, '-', { text: '&About Calculator', run: () => lazyAbout('Calculator', 'calc', W) }]],
  ]), h('div.ca-in', lcd, body)), onFocus: () => grab(() => W), onClosed: () => C.stats && C.stats.close(true) });

  // ── values: numbers in decimal, BigInt in the other bases ──
  const big = () => C.base !== 10;
  const wrap = v => BigInt.asUintN(C.word, v), zero = () => (big() ? 0n : 0);
  const str = v => {
    if (big()) return v.toString(C.base).toUpperCase(); if (C.fe && v) return v.toExponential().replace(/^(-?\d)e/, '$1.e');
    if (v !== 0 && (Math.abs(v) >= 1e32 || Math.abs(v) < 1e-9)) return v.toExponential().replace(/^(-?\d)e/, '$1.e');
    let s = Math.abs(v) >= 1e21 ? BigInt(v).toString() : Math.abs(v) < 1e-6 && v ? v.toFixed(20).replace(/0+$/, '') : String(v); return s;
  };
  function show() {
    let s = C.err || (C.typing ? C.txt : str(C.cur)); if (!C.err) { if (!big() && !/[.e]/.test(s)) s += '.'; if (C.group) { const g = { 10: [3, ','], 16: [4, ' '], 8: [3, ' '], 2: [4, ' '] }[C.base]; s = s.replace(/^(-?)([0-9A-F]+)/, (_, m, d) => m + d.replace(new RegExp(`\\B(?=(.{${g[0]}})+$)`, 'g'), g[1])); } }
    lcd.textContent = s; lcd.classList.toggle('long', s.length > 34); lcd.classList.toggle('huge', s.length > 56); memo.textContent = C.mem ? 'M' : ''; const n = C.stack.filter(x => x === '(').length; par.textContent = n ? '(=' + n : '';
  }
  const fail = m => { C.err = m; C.typing = false; C.stack = []; sound.play('beep'); show(); };
  const set = v => { C.typing = false; if (!big()) { v = tidy(Number(v)); if (Number.isNaN(v)) return fail('Invalid input for function.'); if (!isFinite(v)) return fail('Overflow'); } else v = wrap(v); C.cur = v; C.fresh = true; show(); };
  const val = () => C.cur;
  const sync = () => { if (big()) { let v = 0n; for (const d of C.txt) v = v * BigInt(C.base) + BigInt(parseInt(d, C.base)); C.cur = wrap(v); } else C.cur = parseFloat(C.txt) || 0; };
  function digit(d) {
    if (C.err) return; if (big() ? parseInt(d, 16) >= C.base : d > '9') return; if (!C.typing) { C.txt = ''; C.typing = true; C.exp = false; }
    if (C.exp) { const m = C.txt.match(/^(.*e[+-])(\d+)$/); const e = (m[2] + d).replace(/^0+(?=\d)/, ''); if (e.length > 3) return sound.play('beep'); C.txt = m[1] + e; sync(); return show(); }
    const t = (C.txt === '0' ? '' : C.txt === '-0' ? '-' : C.txt) + d; if (big() ? BigInt((C.base === 16 ? '0x' : C.base === 8 ? '0o' : '0b') + t) >= 1n << BigInt(C.word) : t.replace(/[-.]/g, '').length > 32) { sound.play('beep'); return; } C.txt = t; sync(); C.fresh = true; show();
  }
  const dot = () => { if (C.err || big()) return; if (!C.typing) { C.txt = '0'; C.typing = true; C.exp = false; } if (C.exp || C.txt.includes('.')) return sound.play('beep'); C.txt += '.'; C.fresh = true; show(); };
  const apply = (a, op, b) => {
    if (big()) { switch (op) { case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': if (!b) throw 'Cannot divide by zero.'; return a / b; case 'mod': if (!b) throw 'Cannot divide by zero.'; return a % b; case 'and': return a & b; case 'or': return a | b; case 'xor': return a ^ b; case 'lsh': return C.shr ? a >> b : b > 64n ? 0n : a << b; case 'pow': { let r = 1n; for (let i = 0n; i < b && i < 4096n; i++) r = wrap(r * a); return r; } default: return b; } }
    const B = f => { const r = f(BigInt(Math.trunc(a)), BigInt(Math.trunc(b))); return Number(BigInt.asIntN(64, r)); };
    switch (op) { case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': if (!b) throw a ? 'Cannot divide by zero.' : 'Result of function is undefined.'; return a / b; case 'mod': if (!b) throw 'Cannot divide by zero.'; return a % b; case 'pow': return a ** b; case 'root': return a < 0 && b % 2 ? -((-a) ** (1 / b)) : a ** (1 / b); case 'and': return B((x, y) => x & y); case 'or': return B((x, y) => x | y); case 'xor': return B((x, y) => x ^ y); case 'lsh': return C.shr ? Math.trunc(a / 2 ** b) : Math.trunc(a) * 2 ** b; default: return b; }
  };
  const reduce = min => { while (C.stack.length > 1) { const op = C.stack[C.stack.length - 1]; if (op === '(' || (C.mode === 'sci' ? PREC[op] : 9) < min) break; C.stack.pop(); const a = C.stack.pop(); set(apply(a, op, C.cur)); if (C.err) return false; } return true; };
  const guard = f => { if (C.err) return; try { f(); } catch (e) { if (typeof e === 'string') fail(e); else fail('Invalid input for function.'); } };
  const op = o => guard(() => {
    if (o === 'pow' && C.inv) { o = 'root'; } C.shr = o === 'lsh' && C.inv; unInv();
    if (C.stack.length && C.stack[C.stack.length - 1] !== '(' && !C.fresh) { C.stack[C.stack.length - 1] = o; return; } // change of heart
    if (!reduce(C.mode === 'sci' ? PREC[o] : 0)) return; C.stack.push(val(), o); C.typing = false; C.fresh = false; C.last = null; show();
  });
  const equals = () => guard(() => {
    if (!C.stack.length && C.last) { set(apply(C.cur, C.last[0], C.last[1])); return; }
    if (C.stack.length > 1) { const t = C.stack[C.stack.length - 1]; if (t !== '(') C.last = [t, C.cur]; } while (C.stack.length) { if (!reduce(0)) return; if (C.stack[C.stack.length - 1] === '(') C.stack.pop(); } C.typing = false; C.fresh = true; show();
  });
  const paren = o => guard(() => { if (C.mode !== 'sci') return; if (o === '(') { if (C.stack.filter(x => x === '(').length > 24) return; C.stack.push('('); C.typing = false; C.cur = zero(); C.fresh = true; } else { if (!C.stack.includes('(')) return; if (!reduce(0)) return; C.stack.pop(); C.typing = false; C.fresh = true; } show(); });
  const fn = f => () => guard(() => { const v = val(); set(f(v)); });
  const unInv = () => { if (!C.inv && !C.hyp) return; C.inv = C.hyp = false; body.querySelectorAll('.ca-ih input').forEach(x => { x.checked = false; }); };
  const iv = (a, b) => () => guard(() => { const i = C.inv, v = val(); unInv(); set((i ? b : a)(v)); });
  const A = () => ({ deg: Math.PI / 180, rad: 1, grad: Math.PI / 200 }[C.ang]);
  const trig = n => () => guard(() => { const i = C.inv, y = C.hyp, v = val(); unInv(); if (y) return set(Math[i ? 'a' + n + 'h' : n + 'h'](v)); if (i) return set(Math['a' + n](v) / A()); const x = v * A(); if (n === 'tan' && Math.abs(Math.cos(x)) < 1e-15) throw 'Invalid input for function.'; const r = Math[n](x); set(Math.abs(r) < 1e-15 ? 0 : r); });
  const neg = () => { if (C.err) return; if (C.typing && !big()) { if (C.exp) C.txt = C.txt.replace(/e([+-])/, (_, s) => 'e' + (s === '+' ? '-' : '+')); else C.txt = C.txt.startsWith('-') ? C.txt.slice(1) : '-' + C.txt; sync(); show(); } else set(-C.cur); };
  const back = () => { if (C.err || !C.typing) return sound.play('beep'); C.txt = C.exp ? C.txt.replace(/e[+-]\d$/, '').replace(/(e[+-]\d+)\d$/, '$1') : C.txt.slice(0, -1); if (!C.txt.includes('e')) C.exp = false; if (!C.txt || C.txt === '-') C.txt = '0'; sync(); show(); };
  const clear = () => { Object.assign(C, { cur: zero(), txt: '0', typing: false, stack: [], err: '', last: null, fresh: false }); show(); };
  const ce = () => { if (C.err) return clear(); C.cur = zero(); C.txt = '0'; C.typing = false; C.fresh = true; show(); };
  const pct = () => guard(() => { if (C.stack.length < 2) return set(0); set(C.stack[C.stack.length - 2] * C.cur / 100); });
  const M = { MC: () => { C.mem = 0; show(); }, MR: () => { if (!C.err) { const m = C.mem; set(big() ? BigInt(Math.trunc(Number(m))) : Number(m)); } }, MS: () => { if (!C.err) { C.mem = Number(C.cur); C.typing = false; show(); } }, 'M+': () => { if (!C.err) { C.mem = tidy(Number(C.mem) + Number(C.cur)); C.typing = false; show(); } } };
  const dms = iv(v => { const s = Math.sign(v), a = Math.abs(v), d = Math.trunc(a + 1e-12), m = Math.trunc((a - d) * 60 + 1e-9), x = ((a - d) * 60 - m) * 60; return s * (d + m / 100 + Math.max(0, x) / 10000); }, v => { const s = Math.sign(v), a = Math.abs(v), d = Math.trunc(a + 1e-12), m = Math.trunc((a - d) * 100 + 1e-9), x = ((a - d) * 100 - m) * 100; return s * (d + m / 60 + x / 3600); });
  const exp = () => { if (C.err || big()) return; if (!C.typing) { C.txt = C.cur ? str(C.cur) : '1'; C.typing = true; } if (C.exp || C.txt.includes('e')) return; C.exp = true; if (!C.txt.includes('.')) C.txt += '.'; C.txt += 'e+0'; sync(); show(); };
  const not = () => guard(() => { if (big()) set(wrap(~C.cur)); else set(Number(~BigInt(Math.trunc(C.cur)))); });

  // ── statistics box ──
  function sta() {
    if (C.stats) return C.stats.focus(); const data = [], box = h('div.sunken.ca-sl'), n = h('span', 'n=0'); let sel = -1;
    const draw = () => { box.replaceChildren(...data.map((v, i) => h('div' + (i === sel ? '.on' : ''), { onclick: () => { sel = i; draw(); } }, String(v)))); n.textContent = 'n=' + data.length; };
    C.stats = openWindow({ title: 'Statistics Box', icon: 'calc', w: 214, minimizable: false, taskbar: false, x: Math.max(0, W.x - 222), y: W.y + 40, cls: 'dlg', onClosed: () => { C.stats = null; }, content: h('div.fo', box, h('div.ca-sb', button('RET', () => W.focus()), button('LOAD', () => { if (sel >= 0) set(data[sel]); }), button('CD', () => { if (sel >= 0) { data.splice(sel, 1); sel = -1; draw(); } }), button('CAD', () => { data.length = 0; sel = -1; draw(); })), n) });
    C.stats.$icon.remove(); C.stats.data = data; C.stats.draw = draw; W.focus();
  }
  const stat = f => () => { if (!C.stats) return sta(); const d = C.stats.data, i = C.inv; unInv(); guard(() => { if (!d.length && f !== 'dat') throw 'Invalid input for function.'; const sum = d.reduce((a, b) => a + b, 0), s2 = d.reduce((a, b) => a + b * b, 0), k = d.length; if (f === 'dat') { d.push(Number(C.cur)); C.typing = false; C.stats.draw(); show(); } else if (f === 'sum') set(i ? s2 : sum); else if (f === 'ave') set(i ? s2 / k : sum / k); else set(Math.sqrt((s2 - sum * sum / k) / (i ? k : k - 1))); }); };

  // ── keypads ──
  const K = {}; const key = (t, f, c = 'b', tip) => { const b = h('button.ca-k.' + c, { type: 'button', tabindex: -1, title: tip || null, onpointerdown: e => e.preventDefault(), onclick: () => { f(); } }); b.append(typeof t === 'string' ? t : t); if (typeof t === 'string') K[t] = b; return b; };
  const D = d => key(d, () => digit(d)), O = (t, o, tip) => key(t, () => op(o), 'r', tip); const sup = (a, b) => h('span', a, h('sup', b));
  function build() {
    for (const k of Object.keys(K)) delete K[k]; const top = h('div.ca-top', C.mode === 'sci' ? par : null, memo, key('Backspace', back, 'r.w'), key('CE', ce, 'r.w'), key('C', clear, 'r.w')); K.Clear = K.C;
    if (C.mode === 'std') body.replaceChildren(top, h('div.ca-std', [key('MC', M.MC, 'r.m'), D('7'), D('8'), D('9'), O('/', '/'), key('sqrt', fn(v => { if (v < 0) throw 'Invalid input for function.'; return Math.sqrt(v); })), key('MR', M.MR, 'r.m'), D('4'), D('5'), D('6'), O('*', '*'), key('%', pct), key('MS', M.MS, 'r.m'), D('1'), D('2'), D('3'), O('-', '-'), key('1/x', fn(v => { if (!v) throw 'Cannot divide by zero.'; return 1 / v; })), key('M+', M['M+'], 'r.m'), D('0'), key('+/-', neg), key('.', dot), O('+', '+'), key('=', equals, 'r')]));
    else {
      const R = (g, v, t, get, f) => h('label', h('input', { type: 'radio', name: g + W.id, tabindex: -1, checked: get === v, onchange: () => f(v) }), t);
      const bases = h('fieldset', [['Hex', 16], ['Dec', 10], ['Oct', 8], ['Bin', 2]].map(([t, b]) => R('cb', b, t, C.base, setBase)));
      const ang = h('fieldset', big() ? [['Qword', 64], ['Dword', 32], ['Word', 16], ['Byte', 8]].map(([t, b]) => R('cw', b, t, C.word, v => { C.word = v; set(wrap(C.cur)); })) : [['Degrees', 'deg'], ['Radians', 'rad'], ['Grads', 'grad']].map(([t, b]) => R('ca', b, t, C.ang, v => { C.ang = v; })));
      const ih = h('fieldset.ca-ih', h('label', h('input', { type: 'checkbox', tabindex: -1, onchange: e => { C.inv = e.target.checked; } }), 'Inv'), h('label', h('input', { type: 'checkbox', tabindex: -1, onchange: e => { C.hyp = e.target.checked; } }), 'Hyp'));
      const b = (t, f, tip) => key(t, f, 'b.p', tip), X = h('div.ca-sci', [
        key('Sta', sta, 'b.s'), b('F-E', () => { C.fe = !C.fe; C.typing = false; show(); }), key('(', () => paren('('), 'b.p'), key(')', () => paren(')'), 'b.p'), key('MC', M.MC, 'r.m'), D('7'), D('8'), D('9'), O('/', '/'), O('Mod', 'mod'), O('And', 'and'),
        key('Ave', stat('ave'), 'b.s'), b('dms', dms), b('Exp', exp), b('ln', iv(Math.log, Math.exp)), key('MR', M.MR, 'r.m'), D('4'), D('5'), D('6'), O('*', '*'), O('Or', 'or'), O('Xor', 'xor'),
        key('Sum', stat('sum'), 'b.s'), b('sin', trig('sin')), key('x^y', () => op('pow'), 'b.p'), b('log', iv(Math.log10, v => 10 ** v)), key('MS', M.MS, 'r.m'), D('1'), D('2'), D('3'), O('-', '-'), O('Lsh', 'lsh', 'Use Inv for a right shift'), key('Not', not, 'r'),
        key('s', stat('s'), 'b.s'), b('cos', trig('cos')), b('x^3', iv(v => v ** (big() ? 3n : 3), Math.cbrt)), b('n!', fn(v => fact(v))), key('M+', M['M+'], 'r.m'), D('0'), key('+/-', neg), key('.', dot), O('+', '+'), key('=', equals, 'r'), key('Int', iv(v => (big() ? v : Math.trunc(v)), v => (big() ? 0n : v - Math.trunc(v))), 'r'),
        key('Dat', stat('dat'), 'b.s'), b('tan', trig('tan')), b('x^2', iv(v => v * v, Math.sqrt)), b('1/x', fn(v => { if (!v) throw 'Cannot divide by zero.'; return 1 / v; })), key('pi', iv(() => Math.PI, () => 2 * Math.PI), 'b.pi'), D('A'), D('B'), D('C'), D('D'), D('E'), D('F')]);
      body.replaceChildren(h('div.ca-opts', bases, ang), h('div.ca-opts', ih, top), X);
      for (const d of '0123456789ABCDEF') X.querySelectorAll('.ca-k').forEach(k => { if (k.textContent === d && parseInt(d, 16) >= C.base) k.disabled = true; });
      if (big()) X.querySelectorAll('.ca-k').forEach(k => { if (['.', 'F-E', 'dms', 'Exp', 'ln', 'log', 'sin', 'cos', 'tan', 'n!', '1/x', 'pi', 'Sta', 'Ave', 'Sum', 's', 'Dat'].includes(k.textContent)) k.disabled = true; });
    }
    W.w = 0; W.el.style.width = 'auto'; W.w = W.el.offsetWidth; W._geom(); show();
  }
  function setBase(b) { if (b === C.base) return; if (C.err) clear(); const v = C.base === 10 ? BigInt(Math.trunc(C.cur)) : Number(BigInt.asIntN(C.word, C.cur)); C.stack = []; C.last = null; C.typing = false; C.base = b; C.cur = b === 10 ? Number(v) : wrap(BigInt(v)); build(); }
  function setMode(m) { if (m === C.mode) return; if (C.base !== 10) setBase(10); C.mode = m; store.set('calc.mode', m); clear(); build(); }
  function copy() { calcClip = C.err ? '' : str(C.cur); navigator.clipboard?.writeText(calcClip).catch(() => {}); }
  async function paste() { let t = calcClip; try { t = await navigator.clipboard.readText() || t; } catch { /* ours then */ } const m = String(t).replace(/,/g, '').match(/-?[\d.]+(e[+-]?\d+)?/i); if (big()) { for (const c of String(t).toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, 16)) digit(c); } else if (m) set(parseFloat(m[0])); }
  const press = n => { const b = K[n]; if (!b || b.disabled) return; b.classList.add('ca-dn'); setTimeout(() => b.classList.remove('ca-dn'), 90); b.click(); };
  W.el.addEventListener('keydown', e => {
    if (e.altKey) return; const k = e.key; if (e.ctrlKey || e.metaKey) { const q = k.toLowerCase(); if (q === 'c') copy(); else if (q === 'v') paste(); else if (q === 'm') press('MS'); else if (q === 'r') press('MR'); else if (q === 'p') press('M+'); else if (q === 'l') press('MC'); else return; e.preventDefault(); return; }
    const sci = C.mode === 'sci', m = { Enter: '=', '=': '=', Backspace: 'Backspace', Delete: 'CE', Escape: 'Clear', ',': '.', F9: '+/-', r: '1/x', '@': sci ? 'x^2' : 'sqrt', '%': sci ? 'Mod' : '%', ...(sci ? { '(': '(', ')': ')', '&': 'And', '|': 'Or', '^': 'Xor', '<': 'Lsh', '~': 'Not', '!': 'n!', ';': 'Int', p: 'pi', y: 'x^y', '#': 'x^3', s: 'sin', o: 'cos', t: 'tan', n: 'ln', l: 'log', m: 'dms', x: 'Exp', v: 'F-E' } : {}) }[k];
    if (sci && { F5: 1, F6: 1, F7: 1, F8: 1 }[k]) { e.preventDefault(); return setBase({ F5: 16, F6: 10, F7: 8, F8: 2 }[k]); }
    if (/^[0-9]$/.test(k) || (C.base === 16 && /^[a-f]$/i.test(k))) { e.preventDefault(); if (/[a-f]/i.test(k)) digit(k.toUpperCase()); else press(k); } else if (m || '+-*/.'.includes(k) && k.length === 1) { e.preventDefault(); press(m || k); }
  });
  build(); clear(); return W;
}

// ═══ Task Manager ════════════════════════════════════════════════════════════
const EXE = { browser: 'iwander.exe', explorer: 'explorer.exe', notepad: 'notepad.exe', paint: 'mspaint.exe', blip: 'blip.exe', irc: 'zirc.exe', player: 'tunamp.exe', mine: 'winmine.exe', solitaire: 'sol.exe', calc: 'calc.exe', cmd: 'cmd.exe', taskmgr: 'taskmgr.exe', mail: 'letterbox.exe', help: 'helpctr.exe', viewer: 'rundll32.exe', control: 'rundll32.exe', setup: 'setup.exe', ram: 'ramdbl.exe', defrag: 'dfrgntfs.exe', game: 'flash_thing.exe', clock: 'rundll32.exe', props: 'explorer.exe' };
const MEM = { browser: 21400, explorer: 8200, notepad: 2316, paint: 6100, blip: 11800, irc: 7400, player: 9020, calc: 2240, cmd: 1900, taskmgr: 3800, mail: 9900, help: 13200, game: 15600, ram: 262144 };
const exeOf = w => EXE[w.app] || (w.app ? w.app + '.exe' : 'app.exe');
// name, user, memory K, cpu weight, what happens if you end it: 'sys' refuses; text is said; nothing just ends
const BASE = [
  ['System', 'SYSTEM', 236, .2, 'sys'], ['smss.exe', 'SYSTEM', 388, 0, 'sys'], ['csrss.exe', 'SYSTEM', 3912, .6, 'sys'], ['winlogon.exe', 'SYSTEM', 4420, .1, 'sys'], ['services.exe', 'SYSTEM', 3344, .1, 'sys'], ['lsass.exe', 'SYSTEM', 1204, .1, 'sys'],
  ['svchost.exe', 'SYSTEM', 4860, .1, 'sys'], ['svchost.exe', 'NETWORK SERVICE', 4128, .1, 'sys'], ['svchost.exe', 'SYSTEM', 19204, .4, 'sys'], ['svchost.exe', 'LOCAL SERVICE', 3320, .05, 'sys'], ['svchost.exe', 'SYSTEM', 2980, .05, 'sys'],
  ['spoolsv.exe', 'SYSTEM', 4684, 0, 'The print spooler has been waiting for a printer since March. It will keep waiting.'], ['explorer.exe', '', 18432, .5, 'shell'], ['ctfmon.exe', '', 2940, .02, 'back'], ['realsched.exe', '', 164, .05, 'back'],
  ['soundman.exe', '', 2804, 0, ''], ['ati2evxx.exe', 'SYSTEM', 2412, .05, ''], ['hl2_preload_98pct.exe', '', 31337, .3, 'It was at 98%. It is now at 0%.'], ['compuhut_demo.exe', '', 8812, .1, ''], ['darryl_remote.exe', 'Darryl', 1140, .05, 'back'], ['pete_fan_control.exe', 'pete', 1532, .1, 'The fan gets louder. You start it again yourself, out of respect.'], ['alg.exe', 'LOCAL SERVICE', 3192, 0, ''], ['wuauclt.exe', 'SYSTEM', 5320, .05, 'back'],
];
const killed = new Set(); // ended this session
export const processes = () => {
  const me = (store.get('user', {}) || {}).name || 'Owner', out = BASE.map((p, i) => ({ key: 'b' + i, pid: i ? 300 + i * 84 + Math.floor(hash(p[0] + i) * 20) * 4 : 4, name: p[0], user: p[1] || me, mem: p[2], w: p[3], end: p[4] })).filter(p => !killed.has(p.key));
  const seen = {}; for (const w of windows) { if (w.parent || w.taskbarless) continue; const x = exeOf(w); if (x === 'explorer.exe') continue; const q = seen[x]; if (q && x !== 'notepad.exe' && x !== 'setup.exe') { q.mem += 1400; q.wins.push(w); continue; } out.push(seen[x] = { key: 'w' + w.id, pid: 1500 + w.id * 28, name: x, user: me, mem: (MEM[w.app] || 4200) + Math.floor(hash(x + w.id) * 900), w: w.min ? .05 : w === activeWindow() ? 1.4 : .4, wins: [w] }); }
  if (installed('searchpal')) ['spal.exe', 'spalsvc.exe', 'spalsvc2.exe', 'spal_watches_spalsvc.exe'].forEach((n, i) => out.push({ key: 's' + i, pid: 2400 + i * 4, name: n, user: 'SearchPal', mem: 14200 + i * 3011, w: 2.2, end: 'pal' }));
  if (document.querySelector('.goat')) out.push({ key: 'goat', pid: 1312, name: 'goat.exe', user: 'goat', mem: 1024, w: .3, end: 'goat' });
  return out;
};
/** End a process by key. Returns text to show, or '' if it simply went. */
export async function endProcess(p) {
  if (p.wins) { for (const w of [...p.wins]) w.close(true); return ''; }
  if (p.end === 'sys') return `Unable to Terminate Process\n\nThis is a critical system process. Task Manager cannot end this process.`;
  if (p.end === 'goat') { const m = await import('./toys.js'); m.goatHome(); return ''; }
  if (p.end === 'pal') return `${p.name} has been ended.\n\n${p.name} has been started.`;
  if (p.end === 'shell') { const k = ['taskbar', 'icons'].map(i => document.getElementById(i)); k.forEach(e => { e.style.visibility = 'hidden'; }); setTimeout(() => k.forEach(e => { e.style.visibility = ''; }), 2600); return ''; }
  killed.add(p.key); if (p.end === 'back') { setTimeout(() => killed.delete(p.key), 7000); return ''; } if (p.end) { if (/printer|yourself/.test(p.end)) killed.delete(p.key); return p.end; } return '';
}

export function openTaskMgr() {
  const ex = windows.find(w => w.app === 'taskmgr'); if (ex) { ex.show(); return ex; }
  const o = { top: false, minUse: store.get('tm.minuse', true), speed: store.get('tm.speed', 1000), sort: ['name', 1], sel: null, psel: null, all: true }, N = 62;
  const hist = { cpu: [], pf: [], net: [] }; let t = 0, busy = 0, last = performance.now(), cpu = 3, pf = 187, nb = net.bytes, nu = 0, po = null, rows = [], frames = 0;
  try { po = new PerformanceObserver(l => { for (const e of l.getEntries()) busy += e.duration; }); po.observe({ entryTypes: ['longtask'] }); } catch { po = null; }
  const st = [h('span', 'Processes: 0'), h('span', 'CPU Usage: 0%'), h('span.grow', 'Commit Charge: 0M / 1250M')];
  const apps = h('div.tm-list.sunken', { tabindex: 0 }), procs = h('div.tm-list.sunken', { tabindex: 0 });
  const end = button('End Task', endTask), sw = button('Switch To', () => { const w = selW(); if (w) { w.show(); if (o.minUse) W.minimize(); } }), endP = button('End Process', killSel);
  const cv = (w, hh) => h('canvas', { width: w, height: hh }); const P = { cpuM: cv(58, 64), cpuH: cv(262, 64), pfM: cv(58, 64), pfH: cv(262, 64), net: cv(342, 210) }; const num = {};
  const n$ = k => (num[k] = h('b', '0')), box = (t2, r) => h('fieldset', h('legend', t2), r.map(([a, k]) => h('div', h('span', a), n$(k))));
  const perf = h('div.tm-perf', h('fieldset', h('legend', 'CPU Usage'), P.cpuM), h('fieldset', h('legend', 'CPU Usage History'), P.cpuH), h('fieldset', h('legend', 'PF Usage'), P.pfM), h('fieldset', h('legend', 'Page File Usage History'), P.pfH),
    h('div.tm-tot', box('Totals', [['Handles', 'hd'], ['Threads', 'th'], ['Processes', 'pr']]), box('Physical Memory (K)', [['Total', 'pt'], ['Available', 'pa'], ['System Cache', 'pc']]), box('Commit Charge (K)', [['Total', 'ct'], ['Limit', 'cl'], ['Peak', 'cp']]), box('Kernel Memory (K)', [['Total', 'kt'], ['Paged', 'kp'], ['Nonpaged', 'kn']])));
  const nt = h('div.tm-net-t'), netp = h('div.tm-net', P.net, nt);
  const T = tabs([['Applications', () => h('div.tm-p', apps, h('div.tm-b', end, sw, button('New Task...', () => openRun({ title: 'Create New Task', parent: null }))))], ['Processes', () => h('div.tm-p', procs, h('div.tm-b', h('label', h('input', { type: 'checkbox', checked: o.all, onchange: e => { o.all = e.target.checked; drawP(); } }), 'Show processes from all users'), h('i'), endP))], ['Performance', () => perf], ['Networking', () => netp]], { fresh: false, onShow: () => setTimeout(() => W && draw()) });
  let W = null; W = openWindow({ title: 'Casement Task Manager', icon: 'taskmgr', app: 'taskmgr', w: 412, h: 482, minW: 380, minH: 360, cls: 'tm', onFocus: () => grab(() => W), onVisible: v => (v ? run() : stop()), onClosed: () => { stop(); po && po.disconnect(); removeTray('taskmgr'); off.forEach(f => f()); document.removeEventListener('visibilitychange', vis); },
    content: h('div.tm-in', menubar([
      ['&File', () => [{ text: '&New Task (Run...)', run: () => openRun({ title: 'Create New Task' }) }, '-', { text: 'E&xit Task Manager', run: () => W.close() }]],
      ['&Options', () => [{ text: '&Always On Top', checked: o.top, run: () => { o.top = !o.top; W.el.style.zIndex = o.top ? 99999 : ''; W.focus(); lift(); } }, { text: '&Minimize On Use', checked: o.minUse, run: () => { store.set('tm.minuse', o.minUse = !o.minUse); } }]],
      ['&View', () => [{ text: '&Refresh Now', key: 'F5', run: tick }, { text: '&Update Speed', sub: [['&High', 500], ['&Normal', 1000], ['&Low', 4000], ['&Paused', 0]].map(([a, v]) => ({ text: a, radio: true, checked: o.speed === v, run: () => { store.set('tm.speed', o.speed = v); stop(); run(); } })) }]],
      ['&Windows', () => { const w = T.cur === 0 && selW(); return [{ text: '&Minimize', disabled: !w || w.min, run: () => w.minimize() }, { text: 'Ma&ximize', disabled: !w || w.max || !w.opts.h || w.opts.resizable === false, run: () => { if (w.min) w.show(); w.toggleMax(); } }, { text: '&Bring To Front', disabled: !w, run: () => w.show() }, '-', { text: 'Minimize &All', run: showDesktop }]; }],
      ['Sh&ut Down', () => { const B = f => () => import('../shell/boot.js').then(m => m[f]()); return [{ text: 'Turn &Off...', run: B('askShutdown') }, { text: '&Log Off...', run: B('askLogoff') }]; }],
      ['&Help', () => [{ text: 'Task Manager &Help Topics', run: () => launch('help', { topic: 'taskmgr' }) }, '-', { text: '&About Task Manager', run: () => lazyAbout('Task Manager', 'taskmgr', W) }]],
    ]), h('div.tm-body', T.el), h('div.statusbar', st)) });
  const lift = () => { if (o.top) W.el.style.zIndex = 99999; };
  const tasks = () => windows.filter(w => w.onTaskbar && w !== W), selW = () => tasks().find(w => w.id === o.sel);
  function drawA() { const l = tasks(); if (!l.some(w => w.id === o.sel)) o.sel = null; apps.replaceChildren(h('div.tm-h', h('span', { style: 'flex:1' }, 'Task'), h('span', { style: 'width:110px' }, 'Status')), ...l.map(w => h('div.tm-r' + (w.id === o.sel ? '.on' : ''), { onpointerdown: () => { o.sel = w.id; drawA(); }, ondblclick: () => { w.show(); if (o.minUse) W.minimize(); } }, icon(w.iconName, 16), h('span', { style: 'flex:1' }, w.title), h('span', { style: 'width:106px' }, 'Running')))); end.disabled = sw.disabled = !o.sel; }
  async function endTask() {
    const w = selW(); if (!w) return; w.close(); drawA(); if (w.closed) return; await new Promise(r => setTimeout(r, 350)); if (w.closed) return;
    const r = await msgbox({ title: `End Program - ${w.title}`, icon: 'warning', text: 'This program is waiting for a response from you.\n\nTo return to Casement and check the status of the program, click Cancel.\n\nIf you choose to end the program immediately, you will lose any unsaved data. To end the program now, click End Now.', buttons: ['End Now', 'Cancel'], def: 1, parent: windows.some(c => c.parent === W) ? null : W }); if (r === 0) w.close(true);
  }
  async function killSel() {
    const p = rows.find(x => x.key === o.psel); if (!p) return;
    if (await msgbox({ title: 'Task Manager Warning', icon: 'warning', text: 'WARNING: Terminating a process can cause undesired results including loss of data and system instability. The process will not be given the chance to save its state or data before it is terminated. Are you sure you want to terminate the process?', buttons: ['Yes', 'No'], def: 1, parent: W }) !== 0) return;
    const m = await endProcess(p); if (!W.closed) drawP(); if (m) msgbox({ title: 'Unable to Terminate Process', icon: p.end === 'sys' ? 'error' : 'info', text: m.replace(/^Unable to Terminate Process\n\n/, ''), parent: W.closed ? null : W });
  }
  function calcP() {
    const l = processes(); let sum = 0; const act = l.filter(p => p.w); const tot = act.reduce((a, p) => a + p.w, 0) || 1; for (const p of l) { p.cpu = p.w ? Math.round(cpu * p.w / tot * rnd(.5, 1.5)) : 0; sum += p.cpu; } l.unshift({ key: 'idle', pid: 0, name: 'System Idle Process', user: 'SYSTEM', mem: 16, cpu: Math.max(0, 100 - sum), end: 'sys' }); rows = l; return l;
  }
  function drawP() {
    const [k, d] = o.sort, me = (store.get('user', {}) || {}).name || 'Owner', l = [...rows].filter(p => o.all || p.user === me).sort((a, b) => (typeof a[k] === 'number' ? a[k] - b[k] : a[k].localeCompare(b[k])) * d || a.pid - b.pid), y = procs.scrollTop;
    const H = (t2, key, w, r) => h('span', { style: w ? `width:${w}px` + (r ? ';text-align:right' : '') : 'flex:1', onclick: () => { o.sort = [key, k === key ? -d : typeof rows[0][key] === 'number' ? -1 : 1]; drawP(); } }, t2);
    procs.replaceChildren(h('div.tm-h', H('Image Name', 'name'), H('User Name', 'user', 104), H('CPU', 'cpu', 34), H('Mem Usage', 'mem', 76)), ...l.map(p => h('div.tm-r' + (p.key === o.psel ? '.on' : ''), { onpointerdown: () => { o.psel = p.key; drawP(); } }, h('span', { style: 'flex:1' }, p.name), h('span', { style: 'width:104px' }, p.user), h('span', { style: 'width:34px' }, String(p.cpu).padStart(2, '0')), h('span', { style: 'width:72px;text-align:right' }, p.mem.toLocaleString('en-US') + ' K')))); procs.scrollTop = y; endP.disabled = !l.some(p => p.key === o.psel);
  }
  function graph(c, list, max, col, off2) { const g = c.getContext('2d'), w = c.width, H = c.height; g.fillStyle = '#000'; g.fillRect(0, 0, w, H); g.fillStyle = '#008040'; for (let y = H - 12; y > 0; y -= 12) g.fillRect(0, y, w, 1); for (let x = w - (off2 * 4 % 12); x > 0; x -= 12) g.fillRect(x, 0, 1, H); g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); list.forEach((v, i) => { const x = w - (list.length - 1 - i) * (w / N) - .5, y = H - 1.5 - clamp(v / max, 0, 1) * (H - 4); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); }
  function meter(c, f, label) { const g = c.getContext('2d'), w = c.width, H = c.height; g.fillStyle = '#000'; g.fillRect(0, 0, w, H); const n = 14, lit = Math.round(f * n); for (let i = 0; i < n; i++) { g.fillStyle = i < lit ? '#00ff00' : '#006400'; const y = H - 20 - i * 3; g.fillRect(12, y, 16, 2); g.fillRect(30, y, 16, 2); } g.fillStyle = '#00ff00'; g.font = '11px Tahoma,sans-serif'; g.textAlign = 'center'; g.fillText(label, w / 2, H - 4); }
  const T0 = { hd: 0 }; const K = v => Math.round(v).toLocaleString('en-US');
  function draw() {
    if (T.cur === 0) drawA(); else if (T.cur === 1) { if (!rows.length) calcP(); drawP(); } else if (T.cur === 2) {
      meter(P.cpuM, cpu / 100, Math.round(cpu) + ' %'); meter(P.pfM, pf / 1250, Math.round(pf) + ' MB'); graph(P.cpuH, hist.cpu, 100, '#00ff00', frames); graph(P.pfH, hist.pf, 1250, '#ffff00', frames);
      const c = rows.length, use = rows.reduce((a, p) => a + p.mem, 0), av = Math.max(4200, 523760 - use * .9 - 90000); T0.pk = Math.max(T0.pk || 0, pf * 1024); const v = { hd: 5200 + c * 74 + windows.length * 31, th: 180 + c * 6, pr: c, pt: 523760, pa: av, pc: av * .78 + 21000, ct: pf * 1024, cl: 1280048, cp: T0.pk, kt: 41208, kp: 31004, kn: 10204 }; for (const k in v) num[k].textContent = K(v[k]);
    } else { graph(P.net, hist.net, 100, '#00ff00', frames); nt.replaceChildren(h('div.tm-h', [['Adapter Name', 0], ['Network Utilization', 104], ['Link Speed', 64], ['State', 78]].map(([a, w]) => h('span', { style: w ? `width:${w}px` : 'flex:1' }, a))), h('div.tm-r', h('span', { style: 'flex:1' }, net.mode === 'dialup' ? 'Dial-up Connection' : 'Local Area Connection'), h('span', { style: 'width:104px' }, net.online ? nu.toFixed(2) + ' %' : '-'), h('span', { style: 'width:64px' }, net.mode === 'dialup' ? '49.3 Kbps' : net.mode === 'dsl' ? '1.5 Mbps' : 'Very fast'), h('span', { style: 'width:74px' }, net.online ? 'Operational' : 'Disconnected'))); }
    st[0].textContent = `Processes: ${rows.length}`; st[1].textContent = `CPU Usage: ${Math.round(cpu)}%`; st[2].textContent = `Commit Charge: ${Math.round(pf)}M / 1250M`;
  }
  function tick() {
    const n = performance.now(), d = Math.max(1, n - last), late = o.speed ? clamp((d - o.speed) / o.speed, 0, 1) : 0; last = n; // how late we were, plus long tasks since last time
    const load = clamp(busy / d * 100 + late * 60 + 1 + windows.filter(w => !w.min).length * .9 + (installed('searchpal') ? 9 : 0) + rnd(0, 3.5), 0, 100); busy = 0; cpu = clamp(cpu * .25 + load * .75, 0, 100);
    calcP(); const heap = performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 20; pf = 92 + rows.reduce((a, p) => a + p.mem, 0) / 1024 * .55 + heap * .6; const b = net.bytes - nb; nb = net.bytes; nu = net.online ? clamp(b > 0 ? b / (net.mode === 'dialup' ? 60 : 1600) : rnd(0, 1.2), 0, 100) : 0;
    for (const [k, v] of [['cpu', cpu], ['pf', pf], ['net', nu]]) { hist[k].push(v); if (hist[k].length > N + 1) hist[k].shift(); } frames++; draw(); trayIcon('taskmgr', null, `CPU Usage: ${Math.round(cpu)}%`);
  }
  const run = () => { if (t || W.closed || W.min || document.hidden) return; last = performance.now(); busy = 0; if (o.speed) t = setInterval(tick, o.speed); }, stop = () => { clearInterval(t); t = 0; }, vis = () => (document.hidden ? stop() : run()); document.addEventListener('visibilitychange', vis);
  const off = [bus.on('win:open', () => T.cur === 0 && setTimeout(() => !W.closed && !W.min && drawA())), bus.on('win:close', () => T.cur === 0 && !W.closed && !W.min && drawA()), bus.on('win:focus', lift)];
  W.el.addEventListener('keydown', e => { if (e.key === 'F5') { e.preventDefault(); tick(); } else if (e.key === 'Delete') T.cur === 0 ? endTask() : T.cur === 1 && killSel(); else if (/^Arrow(Up|Down)$/.test(e.key) && T.cur < 2) { const c = T.cur ? procs : apps, r = [...c.querySelectorAll('.tm-r')], i = r.findIndex(x => x.classList.contains('on')), x = r[clamp(i + (e.key === 'ArrowDown' ? 1 : -1), 0, r.length - 1)]; if (x) { const k = r.indexOf(x); x.dispatchEvent(new PointerEvent('pointerdown')); c.querySelectorAll('.tm-r')[k]?.scrollIntoView({ block: 'nearest' }); e.preventDefault(); } } });
  trayIcon('taskmgr', 'taskmgr', 'CPU Usage', () => W.show(), () => [{ text: '&Restore', bold: true, run: () => W.show() }, { text: '&Close', run: () => W.close() }]);
  tick(); run(); return W;
}

// ═══ Run ═════════════════════════════════════════════════════════════════════
const say = (title, text, ic = 'info') => () => msgbox({ title, text, icon: ic });
const RUN = {
  notepad: ['notepad'], calc: ['calc'], cmd: ['cmd'], command: ['cmd'], mspaint: ['paint'], pbrush: ['paint'], paint: ['paint'], iexplore: ['browser'], iwander: ['browser'], wanderer: ['browser'], browser: ['browser'], firefox: ['ferret'], ferret: ['ferret'], winmine: ['mine'], minefield: ['mine'], sol: ['solitaire'], solitaire: ['solitaire'], freecell: ['solitaire'],
  control: ['control'], explorer: ['explorer', { path: '/' }], taskmgr: ['taskmgr'], dfrg: ['defrag'], defrag: ['defrag'], 'dfrg.msc': ['defrag'], tunamp: ['player'], winamp: ['player'], wmplayer: ['player'], blip: ['blip'], msnmsgr: ['blip'], aim: ['blip'], zirc: ['irc'], mirc: ['irc'], irc: ['irc'], helpctr: ['help'], winhelp: ['help'], msimn: ['mail'], letterbox: ['mail'], outlook: ['mail'], goat: ['goat'], ramdbl: ['ram'],
  'desk.cpl': ['display'], 'mmsys.cpl': ['sounds'], 'appwiz.cpl': ['addremove'], 'timedate.cpl': ['clock'], 'ncpa.cpl': ['control', { page: 'network' }], 'sysdm.cpl': ['control', { page: 'system' }], 'nusrmgr.cpl': ['users'], sndvol32: ['sounds'], rasphone: ['dialup'], find: ['find'],
  dxdiag: () => openDx(), winver: () => lazyAbout('Casement', 'logo'), write: ['notepad'], wordpad: ['notepad'], cleanmgr: () => launch('props', { node: { path: '/C:', name: 'C:', type: 'dir' } }), shutdown: () => import('../shell/boot.js').then(m => m.askShutdown()), logoff: () => import('../shell/boot.js').then(m => m.askLogoff()), cellar: ['cmd', { run: 'cellar' }],
  msconfig: say('System Configuration Utility', 'You must be logged on with administrator privileges in order to use the System Configuration Utility.\n\nPete says: "no you dont"', 'warning'), regedit: say('Registry Editor', 'Registry editing has been disabled by your administrator.\n\nHis note reads: "last time you did this i had to drive over"', 'error'), winword: say('winword', "Casement cannot find 'winword'. It costs $399 and comes in a box. Use Notepad.", 'error'), excel: say('excel', "Casement cannot find 'excel'. Use the back of an envelope.", 'error'), telnet: ['cmd', { run: 'telnet' }], ftp: ['cmd', { run: 'telnet' }], charmap: say('Character Map', 'The characters are: A through Z, 0 through 9, and some others.'), scandisk: ['cmd', { run: 'chkdsk' }], chkdsk: ['cmd', { run: 'chkdsk' }],
};
const SHELL = { desktop: '/Desktop', 'my documents': '/My Documents', documents: '/My Documents', 'my pictures': '/My Documents/My Pictures', 'my music': '/My Documents/My Music', downloads: '/My Documents/Downloads', 'recycle bin': '/Recycle Bin', 'my computer': '/', '%windir%': '/C:/CASEMENT', '%temp%': '/C:/CASEMENT', '%userprofile%': '/My Documents' };
/** C:\… → fs path, or null if nothing is there. */
export function fromWin(s) {
  const u = ((store.get('user', {}) || {}).name || 'Owner').toLowerCase(); let p = s.trim().replace(/^"|"$/g, '').replace(/\//g, '\\').replace(/\\+$/, '').split('\\'); if (/^c:$/i.test(p[0]) && /^documents and settings$/i.test(p[1] || '') && (p[2] || '').toLowerCase() === u && p[3]) p = p.slice(3); else if (!/^[a-z]:$/i.test(p[0])) return null;
  let at = ''; for (const s2 of p) { const d = fs.get(at || '/'), hit = d && d.kids && Object.keys(d.kids).find(k => k.toLowerCase() === s2.toLowerCase()); if (!hit) return null; at += '/' + hit; } return at || null;
}
/** Run a command line the way the Run box does. Resolves false (after an error message) if it cannot. */
export async function runCommand(line, parent) {
  const raw = line.trim(); if (!raw) return false; const low = raw.toLowerCase(), [, head, rest] = low.match(/^"?(.*?)"?(?:\s+(.*))?$/), exe = (low.split(/\s+/)[0]).replace(/\.exe$/, ''), args = raw.slice(raw.split(/\s+/)[0].length).trim();
  if (/^format\b/.test(low) || /^deltree\b/.test(low)) { launch('cmd', { run: raw }); return true; }
  const r = RUN[low.replace(/\.exe$/, '')] || RUN[exe];
  if (r) {
    if (typeof r === 'function') { r(); return true; } const [app, o = {}] = r; if (app === 'ferret') { if (!installed('fireferret')) { msgbox({ title: raw, icon: 'info', text: 'FireFerret is not installed on this computer.\n\nYou can download it from www.filebarn.com.', parent }); return false; } launch('browser', { skin: 'ferret', url: args || undefined }); return true; }
    const need = { goat: 'deskgoat', ram: 'ramdoubler', blip: 'blip', irc: 'irc', player: 'player' }[app]; if (need && !installed(need)) { notFound(raw, parent); return false; }
    if (args && app === 'browser') { launch('browser', { url: args }); return true; } if (args && app === 'explorer') { const p = fromWin(args); if (p) { launch('explorer', { path: p }); return true; } } if (args && ['notepad', 'paint'].includes(app)) { const p = fromWin(args) || args.split('\\').pop() && ['/Desktop/', '/My Documents/'].map(d => d + args).find(x => fs.exists(x)); if (p) { const n = fs.get(p); launch(app, { path: p, text: app === 'notepad' ? n.text : undefined, name: fs.base(p), node: { ...n, path: p, name: fs.base(p) } }); return true; } notFound(args, parent); return false; }
    launch(app, { ...o }); return true;
  }
  if (SHELL[low]) { launch('explorer', { path: SHELL[low] }); return true; }
  const p = fromWin(raw); if (p) { const { openPath } = await import('../shell/open.js'); openPath(p); return true; }
  if (/^(https?:\/\/|www\.|about:)/i.test(raw) || /^[\w-]+(\.[\w-]+)*\.(com|net|org|nu|biz|edu|info)([/?#].*)?$/i.test(raw)) { launch('browser', { url: raw }); return true; }
  for (const d of ['/Desktop', '/My Documents', '/My Documents/Downloads']) { const hit = fs.list(d).find(f => f.name.toLowerCase() === low); if (hit) { const { openNode } = await import('../shell/open.js'); openNode(hit); return true; } }
  notFound(raw, parent); return false;
}
const notFound = (n, parent) => msgbox({ title: n, icon: 'error', text: `Casement cannot find '${n}'. Make sure you typed the name correctly, and then try again. To search for a file, click the Start button, and then click Search.`, parent });

export function openRun({ title = 'Run', parent } = {}) {
  const ex = windows.find(w => w.app === 'run' && !w.closed); if (ex) { ex.focus(); return ex; } const hist = store.get('run.hist', []); let hi = -1;
  const inp = h('input', { type: 'text', value: hist[0] || '', 'aria-label': 'Open', spellcheck: false }), dd = h('button.cb-d', { type: 'button', tabindex: -1, 'aria-label': 'History', onclick: () => { const r = dd.parentNode.getBoundingClientRect(), s = screen.scale; showMenu(store.get('run.hist', []).map(x => ({ text: x.replace(/&/g, '&&'), run: () => { inp.value = x; inp.focus(); inp.select(); } })), r.left / s, r.bottom / s); } }, '▼');
  const go = async () => { const v = inp.value.trim(); if (!v) return; W.el.style.display = 'none'; if (await runCommand(v)) { store.set('run.hist', [v, ...hist.filter(x => x.toLowerCase() !== v.toLowerCase())].slice(0, 12)); W.close(true); } else if (!W.closed) { W.el.style.display = ''; setTimeout(() => inp.focus()); } };
  const ok = button('OK', go), sync = () => { ok.disabled = !inp.value.trim(); };
  const W = openWindow({ title, icon: 'run', app: 'run', w: 350, minimizable: false, taskbar: false, modal: parent, cls: 'dlg', escClose: true, x: 4, y: Math.max(0, screen.h - 30 - 176), content: h('div.rn', h('div.mb-row', icon('run', 32), h('p', 'Type the name of a program, folder, document, or Internet resource, and Casement will open it for you.')), h('div.rn-o', h('label', 'Open:'), h('div.cb.inp', inp, dd)), h('div.rn-b', ok, button('Cancel', () => W.close()), button('Browse...', async () => { const f = await fileDialog({ mode: 'open', title: 'Browse', dir: '/C:/Program Files', types: 'Programs', parent: W }); if (f) { inp.value = `"${fs.toWin(f.path)}"`; sync(); } inp.focus(); }))) });
  W.$icon.remove(); inp.addEventListener('input', sync); inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!hist.length) return; e.preventDefault(); hi = clamp(hi + (e.key === 'ArrowDown' ? 1 : -1), 0, hist.length - 1); inp.value = hist[hi]; inp.select(); sync(); } });
  sync(); inp.focus(); inp.select(); return W;
}

// ── dxdiag ──
function openDx() {
  const ex = windows.find(w => w.app === 'dxdiag'); if (ex) { ex.show(); return ex; } let raf = 0; const u = (store.get('user', {}) || {}).name || 'OWNER';
  const note = (...t) => h('fieldset', h('legend', 'Notes'), h('div.sunken.dx-n', t.map(x => h('p', '• ' + x)))), rows = r => h('dl.pr', r.map(([a, b]) => [h('dt', a), h('dd', b)]));
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const spin = () => { const c = h('canvas', { width: 200, height: 130, style: 'background:#000;border:1px solid #808080' }), g = c.getContext('2d'), t0 = performance.now(); let n = 0; stage.replaceChildren(c); stop(); const V = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], F = [[0, 1, 2, 3, '#c33'], [4, 5, 6, 7, '#3a3'], [0, 1, 5, 4, '#36c'], [2, 3, 7, 6, '#cc3'], [1, 2, 6, 5, '#c3c'], [0, 3, 7, 4, '#3cc']];
    const f = t => { const a = (t - t0) / 700; if (t - t0 > 5000 || W.closed || W.min) { stop(); if (!W.closed) stage.replaceChildren(h('p', `${Math.round(n / ((t - t0) / 1000))} frames per second. The cube was fine.`)); return; } raf = requestAnimationFrame(f); n++; g.fillStyle = '#000'; g.fillRect(0, 0, 200, 130); const p = V.map(([x, y, z]) => { const x1 = x * Math.cos(a) - z * Math.sin(a), z1 = x * Math.sin(a) + z * Math.cos(a), y1 = y * Math.cos(a * .7) - z1 * Math.sin(a * .7), z2 = y * Math.sin(a * .7) + z1 * Math.cos(a * .7), k = 110 / (z2 + 4.2); return [100 + x1 * k, 65 + y1 * k, z2]; }); for (const q of F.map(q => [q, p[q[0]][2] + p[q[1]][2] + p[q[2]][2] + p[q[3]][2]]).sort((m, o) => o[1] - m[1])) { g.fillStyle = q[0][4]; g.beginPath(); for (let i = 0; i < 4; i++) g[i ? 'lineTo' : 'moveTo'](p[q[0][i]][0], p[q[0][i]][1]); g.closePath(); g.fill(); g.strokeStyle = '#000'; g.stroke(); } }; raf = requestAnimationFrame(f); };
  const stage = h('div.dx-s');
  const T = tabs([['System', () => h('div', h('p', 'This tool reports detailed information about the DirectCasement components and drivers installed on your system.'), h('p', 'If you know what area is causing the problem, click the appropriate tab above. Otherwise, you can use the "Next Page" button below to visit each page in sequence.'), h('fieldset', h('legend', 'System Information'), rows([['Current Date/Time:', fmt(now(), 'l, F d, Y, H:i:s')], ['Computer Name:', u.toUpperCase().replace(/\W/g, '') + '-PC'], ['Operating System:', 'Casement XP Home Edition (5.1, Build 2600)'], ['System Manufacturer:', 'Pete'], ['System Model:', 'Display Model'], ['BIOS:', 'Found it in a drawer'], ['Processor:', 'AMD Athlon(tm) XP 2500+, ~2.2GHz (shh)'], ['Memory:', '512MB RAM'], ['DirectCasement Version:', 'DirectCasement 9.0c']])))],
    ['Display', () => h('div', h('fieldset', h('legend', 'Device'), rows([['Name:', 'RADEON 9800 PRO (DISPLAY MODEL)'], ['Approx. Total Memory:', '128.0 MB'], ['Current Display Mode:', `${screen.w} x ${screen.h} (32 bit)`], ['Monitor:', '17 inches, 16 viewable']])), h('fieldset', h('legend', 'DirectCasement Features'), h('div', { style: 'margin-bottom:6px' }, 'Direct3D Acceleration: Enabled ', button('Test Direct3D', spin)), stage), note('No problems found.', 'Do not tell Darryl about this video card.'))],
    ['Sound', () => h('div', h('fieldset', h('legend', 'Device'), rows([['Name:', 'Onboard. Sorry.'], ['Driver:', 'sorry.sys']])), h('div', { style: 'margin:0 0 9px' }, button('Test DirectSound', () => ['signin', 'win', 'tada'].forEach((s, i) => setTimeout(() => sound.play(s), i * 900)))), note('The sound test plays three sounds. If you heard three sounds, you have sound.'))],
    ['Input', () => h('div', note('Keyboard: present. The H key sticks.', 'Mouse: ball type. Please clean the ball.', 'Joystick: none. That was the other computer.'))]]);
  const W = openWindow({ title: 'DirectCasement Diagnostic Tool', icon: 'display', app: 'dxdiag', w: 480, h: 440, resizable: false, maximizable: false, onVisible: v => !v && stop(), onClosed: stop, content: h('div.pd', T.el, h('div.pd-b', button('Help', () => launch('help', { topic: 'slow' })), button('Next Page', () => T.show((T.cur + 1) % 4)), button('Save All Information...', async () => { const f = await fileDialog({ mode: 'save', name: 'DxDiag.txt', parent: W }); if (f) { const t = 'Time of this report: ' + fmt(now(), 'n/j/Y, H:i:s') + '\nMachine name: ' + u + '\nCard: RADEON 9800 PRO (do not tell Darryl)\nDxDiag Previously: Fine\nCube: fine\n'; fs.write(f.path, { kind: 'text', text: t, size: t.length }); } }), h('i'), button('Exit', () => W.close()))) }); return W;
}

// ═══ Date and Time ═══════════════════════════════════════════════════════════
// 72×30 land mask, one character per 5°×5°-ish cell.
const LAND = ['                                                                        ', '             ..#####  ########                 ##   ## ####  ##         ', '  ###### ##########  #######             ###  ###################### ## ', ' ####################  ####   ##     ##############################  #  ', '  ## #############  #   ##         #  # ########################## #    ', '        ##########  ###         ## # ##########################  ##     ', '         ###########  ##        ################################ #      ', '          ############          ## ## ## ##################### #        ', '          ##########           ##  #  #### ################## # #       ', '           ########             ######  ####################  ##        ', '            ####  ##           ######## ##### ############ #            ', '             ###  #            ############ ####  ########              ', '              ####  ##        ############# ###   ### ### #             ', '                ###           ##############       ##  ## ##            ', '                 ## ####       ##############      #   #  #             ', '                   #######       #### ######         #  ##              ', '                   ##########        ######          ## ## ##           ', '                   ###########       ######           ##    # ###       ', '                    #########        #####              ##   ####       ', '                     #######         ##### #              ### ###       ', '                     #######         ####  #             ##########     ', '                     #####           ####                ###########    ', '                    #####             ##                 ########## #   ', '                    ###                                       ###    #  ', '                    ##                                          #   #   ', '                   ##                                                   ', '                    #                                                   ', '                                                                        ', '        #############           ###################################     ', '   #################################################################### '];
const ZONES = [[-11, 'Midway Island, Samoa'], [-10, 'Hawaii'], [-9, 'Alaska'], [-8, 'Pacific Time (US & Canada); Tijuana'], [-7, 'Mountain Time (US & Canada)'], [-6, 'Central Time (US & Canada)'], [-5, 'Eastern Time (US & Canada)'], [-4, 'Atlantic Time (Canada)'], [-3.5, 'Newfoundland'], [-3, 'Brasilia'], [-2, 'Mid-Atlantic'], [-1, 'Azores'], [0, 'Greenwich Mean Time : Dublin, Edinburgh, Lisbon, London'], [1, 'Amsterdam, Berlin, Rome, Stockholm, Vienna'], [2, 'Athens, Istanbul, Helsinki'], [3, 'Moscow, St. Petersburg, Nairobi'], [3.5, 'Tehran'], [4, 'Abu Dhabi, Muscat'], [4.5, 'Kabul'], [5, 'Islamabad, Karachi, Tashkent'], [5.5, 'Chennai, Kolkata, Mumbai, New Delhi'], [6, 'Astana, Dhaka'], [7, 'Bangkok, Hanoi, Jakarta'], [8, 'Beijing, Hong Kong, Perth, Singapore'], [9, 'Osaka, Sapporo, Tokyo'], [9.5, 'Adelaide, Darwin'], [10, 'Brisbane, Canberra, Melbourne, Sydney'], [11, 'Magadan, Solomon Is.'], [12, 'Auckland, Wellington, Fiji']];
const gmt = o => `(GMT${o ? (o < 0 ? '-' : '+') + String(Math.floor(Math.abs(o))).padStart(2, '0') + ':' + String(Math.round(Math.abs(o) % 1 * 60)).padStart(2, '0') : ''})`;
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function openClock() {
  const ex = windows.find(w => w.app === 'clock'); if (ex) { ex.show(); return ex; }
  const d0 = now(), S = { y: d0.getFullYear(), m: d0.getMonth(), d: d0.getDate(), moved: false }; let t = 0;
  const cal = h('div.cl-cal.sunken', { tabindex: 0 }), face = h('canvas', { width: 292, height: 292, style: 'width:146px;height:146px' }), tm = h('input.inp.cl-t', { type: 'text', 'aria-label': 'Time', onfocus: () => { S.edit = true; }, oninput: () => touch() }), zn = h('div.cl-z');
  const mon = h('select.inp', { onchange: () => { S.m = mon.selectedIndex; fix(); } }, MON.map(m => h('option', m))), yr = h('input.inp', { type: 'number', min: 1980, max: 2099, onchange: () => { S.y = clamp(parseInt(yr.value, 10) || S.y, 1980, 2099); fix(); } });
  const touch = () => { S.moved = true; ap.disabled = false; }, fix = () => { S.d = Math.min(S.d, new Date(S.y, S.m + 1, 0).getDate()); touch(); drawCal(); };
  function drawCal() { mon.selectedIndex = S.m; yr.value = S.y; const f = new Date(S.y, S.m, 1).getDay(), n = new Date(S.y, S.m + 1, 0).getDate(); cal.replaceChildren(...[...'SMTWTFS'].map(x => h('b', x)), ...Array.from({ length: f }, () => h('span')), ...Array.from({ length: n }, (_, i) => h('span' + (i + 1 === S.d ? '.on' : ''), { onclick: () => { S.d = i + 1; touch(); drawCal(); } }, String(i + 1)))); }
  function drawFace() {
    const g = face.getContext('2d'), d = now(), R = 146; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 292, 292); g.translate(R, R); for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30, x = Math.sin(a) * 130, y = -Math.cos(a) * 130; if (i % 5) { g.fillStyle = '#8a8a80'; g.fillRect(x - 1.5, y - 1.5, 3, 3); } else { g.fillStyle = '#00807f'; g.fillRect(x - 5, y - 5, 10, 10); g.fillStyle = '#7fe0df'; g.fillRect(x - 5, y - 5, 9, 2); g.fillRect(x - 5, y - 5, 2, 9); } }
    const hand = (a, len, w, c, e) => { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, -len); g.lineTo(w, 0); g.lineTo(0, len * .18); g.lineTo(-w, 0); g.closePath(); g.fillStyle = c; g.fill(); if (e) { g.strokeStyle = e; g.lineWidth = 1.5; g.stroke(); } g.restore(); }; const s = d.getSeconds(), m = d.getMinutes() + s / 60, H = d.getHours() % 12 + m / 60;
    hand(H * Math.PI / 6, 78, 9, '#00807f', '#004040'); hand(m * Math.PI / 30, 112, 7, '#00807f', '#004040'); g.save(); g.rotate(s * Math.PI / 30); g.fillStyle = '#000'; g.fillRect(-1, -116, 2, 138); g.restore();
  }
  // time zone
  const off = -new Date().getTimezoneOffset() / 60, tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, ' '); } catch { return ''; } })(), std = (() => { const y = new Date().getFullYear(); return -Math.max(new Date(y, 0, 1).getTimezoneOffset(), new Date(y, 6, 1).getTimezoneOffset()) / 60; })(); let zi = ZONES.reduce((b, z, i) => (Math.abs(z[0] - std) < Math.abs(ZONES[b][0] - std) ? i : b), 0);
  const map = h('canvas', { width: 360, height: 180 }), there = h('p.cl-th');
  function drawMap() { const g = map.getContext('2d'); g.fillStyle = '#1f4f9e'; g.fillRect(0, 0, 360, 180); const c = Math.round((ZONES[zi][0] + 12) * 15) - 7; LAND.forEach((r, y) => { for (let x = 0; x < 72; x++) if (r[x] === '#' || r[x] === '.') { const lit = x * 5 + 5 > c && x * 5 < c + 15; g.fillStyle = lit ? '#b8f07a' : '#4f9a3a'; g.fillRect(x * 5, y * 6, 5, 6); } }); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(c, 0, 15, 180); const k = new Date(Date.now() + ZONES[zi][0] * 36e5 + (off - std) * 36e5), d = new Date(k.getUTCFullYear(), 0, 1, k.getUTCHours(), k.getUTCMinutes()); there.textContent = `It is now ${fmt(d, 'g:i A')} there.${ZONES[zi][0] === std ? ' (That is here.)' : ''}`; }
  const sync = h('p', 'Next synchronization: when you click Update Now.');
  const T = tabs([
    ['Date & Time', () => { const n = h('div', h('div.cl-g', h('fieldset', h('legend', 'Date'), h('div.cl-m', mon, yr), cal), h('fieldset', h('legend', 'Time'), h('div.cl-f', face), tm)), zn); zn.textContent = `Current time zone:  ${tz || gmt(off)}`; drawCal(); drawFace(); return n; }],
    ['Time Zone', () => { const s = h('select.inp', { style: 'width:100%', onchange: () => { zi = s.selectedIndex; ap.disabled = false; S.zone = true; drawMap(); } }, ZONES.map(z => h('option', `${gmt(z[0])} ${z[1]}`))); s.selectedIndex = zi; drawMap(); return h('div.cl-tz', s, map, there, h('p', 'This clock follows the real one, so it already knows your time zone' + (tz ? ` (${tz})` : '') + '. You can look at the others.')); }],
    ['Internet Time', () => h('div', h('fieldset', h('legend', 'Automatic synchronization'), h('label', h('input', { type: 'checkbox', checked: true, disabled: true }), 'Automatically synchronize with an Internet time server'), h('p', h('span', 'Server:  '), h('select.inp', h('option', 'time.casement-software.com'), h('option', 'tick.cs.northfield-state.edu'), h('option', 'time.nist.gov')), ' ', button('Update Now', e => { const s = e.target.previousElementSibling || e.target.parentNode.querySelector('select'), v = e.target.parentNode.querySelector('select').value; e.target.disabled = true; sync.textContent = `Please wait while Casement synchronizes with ${v}...`; setTimeout(() => { e.target.disabled = false; sync.textContent = net.online ? `The time has been successfully synchronized with ${v} on ${fmt(now(), 'n/j/Y')} at ${fmt(now(), 'g:i A')}. It was already right.` : `An error occurred while Casement was synchronizing with ${v}. You are not connected to the Internet.`; }, 1100); })), sync), h('p', 'Synchronization can occur only when your computer is connected to the Internet. The year is not negotiable.'))],
  ]);
  async function apply() { if (S.moved) { await msgbox({ title: 'Date and Time', icon: 'warning', text: 'You do not have the proper privilege level to change the System Time.\n\nThe clock follows the real one. The calendar moves on one day for every real day, starting from November 19, 2004.', parent: W }); const d = now(); Object.assign(S, { y: d.getFullYear(), m: d.getMonth(), d: d.getDate(), moved: false, edit: false }); drawCal(); } ap.disabled = true; }
  const ap = button('Apply', apply, { disabled: true });
  const tick = () => { if (!S.edit) tm.value = fmt(now(), 'g:i:s A'); if (T.cur === 0) drawFace(); }, run = () => { if (!t && !document.hidden) { tick(); t = setInterval(tick, 1000); } }, stop = () => { clearInterval(t); t = 0; }, vis = () => (document.hidden ? stop() : run());
  const W = openWindow({ title: 'Date and Time Properties', icon: 'clock', app: 'clock', w: 420, h: 380, resizable: false, maximizable: false, minimizable: false, escClose: true, center: true, cls: 'dlg', onFocus: () => grab(() => W), onClosed: () => { stop(); document.removeEventListener('visibilitychange', vis); }, content: h('div.pd', T.el, h('div.pd-b', button('OK', async () => { await apply(); W.close(); }), button('Cancel', () => W.close()), ap)) });
  W.$icon.remove(); document.addEventListener('visibilitychange', vis); run(); return W;
}
