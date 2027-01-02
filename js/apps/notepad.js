// Notepad. The only word processor anybody actually needs.
import { h, clamp } from '../core/dom.js';
import { store } from '../core/store.js';
import { fs } from '../core/fs.js';
import { now, fmt } from '../core/clock.js';
import { sound } from '../core/sound.js';
import { openWindow, pt } from '../shell/wm.js';
import { menubar, showMenu } from '../shell/menus.js';
import { msgbox, prompt, fileDialog, button } from '../shell/dialogs.js';
import { launch } from './registry.js';

const FONTS = ['Arial', 'Comic Sans MS', 'Courier New', 'Georgia', 'Impact', 'Lucida Console', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'];
const STYLES = ['Regular', 'Italic', 'Bold', 'Bold Italic'], SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];
const FALLBACK = { 'Lucida Console': '"Lucida Console","Lucida Sans Typewriter",Monaco,"DejaVu Sans Mono",monospace', 'Courier New': '"Courier New",Courier,monospace', 'Comic Sans MS': '"Comic Sans MS","Comic Sans",cursive', 'Times New Roman': '"Times New Roman",Times,serif', Georgia: 'Georgia,serif', Impact: 'Impact,"Arial Black",sans-serif' };
export const fontCss = f => `${/Italic/.test(f.style) ? 'italic ' : ''}${/Bold/.test(f.style) ? 'bold ' : ''}${Math.round(f.size * 4 / 3)}px/1.22 ${FALLBACK[f.face] || `"${f.face}",Tahoma,sans-serif`}`;
const DEF = { wrap: true, status: false, font: { face: 'Lucida Console', style: 'Regular', size: 10 } };
const KINDS = n => ['text', 'log', 'html'].includes(n.kind) || /\.(txt|log|bat|ini|html?)$/i.test(n.name);
const textOf = n => n.text ?? n.html ?? '';
let clipText = '';          // what this program last cut or copied, for browsers that guard the real clipboard
const lastFind = { what: '', rep: '', cs: false, up: false };

export function openNotepad(o = {}) {
  const pref = { ...DEF, ...store.get('notepad', {}) };
  const S = { path: o.path || null, name: o.name || (o.path ? fs.base(o.path) : o.title ? o.title : 'Untitled'), saved: '', tool: null };
  const keep = p => { Object.assign(pref, p); store.set('notepad', pref); };
  const ta = h('textarea.np-text', { spellcheck: false, 'aria-label': 'Text editor', wrap: 'off', autocomplete: 'off', autocapitalize: 'off' });
  const ln = h('span.np-ln', 'Ln 1, Col 1'), bar = h('div.statusbar', h('span.grow'), ln);
  const W = openWindow({ title: '', icon: 'notepad', app: 'notepad', w: 560, h: 420, minW: 220, minH: 120, cls: 'np', content: h('div.np-in'),
    onClose: () => { if (!dirty()) return true; ask().then(ok => ok && W.close(true)); return false; },
    onClosed: () => S.tool && S.tool.close(true),
    onFocus: () => { if (S.tool && !S.tool.closed) S.tool.el.style.zIndex = W.el.style.zIndex; } });
  const root = W.body.firstChild;

  // ── state ──
  const dirty = () => ta.value !== S.saved;
  const title = () => W.setTitle(`${S.name} - Notepad`);
  const load = (text, name, path) => { ta.value = text.replace(/\r\n?/g, '\n'); S.saved = ta.value; S.name = name; S.path = path; title(); ta.setSelectionRange(0, 0); ta.scrollTop = 0; where(); };
  const ask = async () => {
    const r = await msgbox({ title: 'Notepad', icon: 'warning', text: `The text in the ${S.path ? fs.toWin(S.path) : S.name} file has changed.\n\nDo you want to save the changes?`, buttons: ['Yes', 'No', 'Cancel'], parent: W });
    return r === 0 ? save() : r === 1;
  };
  function put(path) {
    const old = fs.get(path), html = /\.html?$/i.test(path), text = ta.value, size = new Blob([text]).size;
    const node = old && old.type === 'file' && KINDS({ ...old, name: path }) ? { ...old } : {}; delete node.t; if (!html) delete node.html;
    if (!fs.write(path, { ...node, kind: html ? 'html' : node.kind === 'log' ? 'log' : 'text', text, size, ...(html ? { html: text } : {}) })) { msgbox({ title: 'Notepad', icon: 'error', text: `Cannot create the ${fs.toWin(path)} file.\n\nMake sure that the path and file name are correct.`, parent: W }); return false; }
    S.path = path; S.name = fs.base(path); S.saved = text; title(); return true;
  }
  const save = () => (S.path && fs.exists(S.path) ? put(S.path) : saveAs());
  async function saveAs() {
    const f = await fileDialog({ mode: 'save', title: 'Save As', name: S.name === 'Untitled' ? '*.txt' : S.name, dir: S.path ? fs.parent(S.path) : '/My Documents', filter: KINDS, types: 'Text Documents (*.txt)', parent: W });
    if (!f) return false; let name = f.name.replace(/^\*(?=\.)/, 'Untitled'); if (!/\.\w{1,5}$/.test(name)) name += '.txt';
    return put(fs.join(f.dir, name));
  }
  async function fresh() { if (dirty() && !await ask()) return; load('', 'Untitled', null); ta.focus(); }
  async function open() {
    if (dirty() && !await ask()) return;
    const f = await fileDialog({ mode: 'open', filter: KINDS, types: 'Text Documents (*.txt)', dir: S.path ? fs.parent(S.path) : '/My Documents', parent: W });
    if (f) { if (KINDS(f.node)) load(textOf(f.node), f.name, f.path); else launch('openwith', { node: { ...f.node, path: f.path, name: f.name } }); } ta.focus();
  }
  const print = () => import('./setup.js').then(m => m.noPrinter(W, `${S.name}`));

  // ── editing ──
  const ins = t => { ta.focus(); if (!document.execCommand('insertText', false, t)) { ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); } where(); };
  const cmd = c => { ta.focus(); if (c !== 'undo') clipText = ta.value.slice(ta.selectionStart, ta.selectionEnd); document.execCommand(c); where(); };
  const paste = async () => { ta.focus(); let t = clipText; try { t = await navigator.clipboard.readText() || t; } catch { /* not allowed: use our own */ } if (t) ins(t.replace(/\r/g, '')); };
  const stamp = () => ins(fmt(now(), 'g:i A n/j/Y'));
  const sel = () => ta.selectionStart !== ta.selectionEnd;
  function where() {
    if (!pref.status) return; const p = ta.selectionDirection === 'backward' ? ta.selectionStart : ta.selectionEnd, v = ta.value; let l = 1, i = -1, k;
    while ((k = v.indexOf('\n', i + 1)) !== -1 && k < p) { l++; i = k; } const s = `Ln ${l}, Col ${p - i}`; if (ln.textContent !== s) ln.textContent = s;
  }
  function look() { ta.style.font = fontCss(pref.font); ta.setAttribute('wrap', pref.wrap ? 'soft' : 'off'); ta.style.whiteSpace = pref.wrap ? 'pre-wrap' : 'pre'; ta.style.overflowX = pref.wrap ? 'hidden' : 'scroll'; bar.style.display = pref.status ? '' : 'none'; where(); }
  async function goTo() {
    const r = await prompt({ title: 'Goto line', text: 'Line Number:', value: String(ta.value.slice(0, ta.selectionStart).split('\n').length), parent: W, w: 250 }); if (r == null) return ta.focus();
    const lines = ta.value.split('\n'), n = parseInt(r, 10); if (!(n >= 1 && n <= lines.length)) { await msgbox({ title: 'Notepad - Goto Line', icon: 'info', text: 'The line number is beyond the total number of lines', parent: W }); return ta.focus(); }
    const at = lines.slice(0, n - 1).join('\n').length + (n > 1 ? 1 : 0); ta.focus(); reveal(at, at);
  }
  // An unfocused text box hides its selection, so matches are painted over it by a mirror with see-through text.
  const hl = h('div.np-hl'), unmark = () => { if (hl.firstChild) hl.replaceChildren(); };
  function reveal(a, b) { // select and scroll into view
    ta.setSelectionRange(a, b); hl.style.font = ta.style.font; hl.style.whiteSpace = ta.style.whiteSpace; hl.style.width = ta.clientWidth + 'px'; hl.style.height = ta.clientHeight + 'px';
    const m = h('mark', ta.value.slice(a, b) || '\u200b'); hl.replaceChildren(ta.value.slice(0, a), m, ta.value.slice(b)); const y = m.offsetTop, x = m.offsetLeft, H = m.offsetHeight;
    if (y < ta.scrollTop || y + H > ta.scrollTop + ta.clientHeight) ta.scrollTop = Math.max(0, y - ta.clientHeight / 2); if (!pref.wrap && (x < ta.scrollLeft || x + m.offsetWidth > ta.scrollLeft + ta.clientWidth)) ta.scrollLeft = Math.max(0, x - 60);
    hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; if (a === b) unmark(); where();
  }

  // ── find and replace ──
  const eq = (a, b) => (lastFind.cs ? a === b : a.toLowerCase() === b.toLowerCase());
  function next(quiet) {
    const w = lastFind.what; if (!w) { finder(false); return false; }
    const v = lastFind.cs ? ta.value : ta.value.toLowerCase(), q = lastFind.cs ? w : w.toLowerCase();
    const i = lastFind.up ? (ta.selectionStart ? v.lastIndexOf(q, ta.selectionStart - 1) : -1) : v.indexOf(q, ta.selectionEnd);
    if (i < 0) { if (!quiet) msgbox({ title: 'Notepad', icon: 'info', text: `Cannot find "${w}"`, parent: S.tool || W }); return false; }
    reveal(i, i + w.length); return true;
  }
  function finder(rep) {
    if (S.tool) S.tool.close(true);
    if (sel()) { const t = ta.value.slice(ta.selectionStart, ta.selectionEnd); if (!t.includes('\n') && t.length < 90) lastFind.what = t; }
    const what = h('input.inp', { type: 'text', value: lastFind.what, oninput: sync }), by = h('input.inp', { type: 'text', value: lastFind.rep, oninput: sync });
    const cs = h('input', { type: 'checkbox', checked: lastFind.cs, onchange: sync }), up = h('input', { type: 'radio', name: 'npdir', checked: lastFind.up, onchange: sync }), dn = h('input', { type: 'radio', name: 'npdir', checked: !lastFind.up, onchange: sync });
    const bs = [button('Find Next', () => next())];
    if (rep) bs.push(button('Replace', () => { if (sel() && eq(ta.value.slice(ta.selectionStart, ta.selectionEnd), lastFind.what)) { ins(lastFind.rep); by.focus(); } next(); }),
      button('Replace All', () => {
        const a = lastFind.what, v = lastFind.cs ? ta.value : ta.value.toLowerCase(), q = lastFind.cs ? a : a.toLowerCase(); let out = '', i = 0, k, n = 0;
        while ((k = v.indexOf(q, i)) >= 0) { out += ta.value.slice(i, k) + lastFind.rep; i = k + a.length; n++; } if (!n) return next();
        out += ta.value.slice(i); ta.select(); ins(out); ta.setSelectionRange(0, 0); ta.scrollTop = 0; what.focus();
      }));
    bs.push(button('Cancel', () => T.close()));
    function sync() { lastFind.what = what.value; lastFind.rep = by.value; lastFind.cs = cs.checked; lastFind.up = !rep && up.checked; bs.slice(0, -1).forEach(b => { b.disabled = !what.value; }); }
    const T = S.tool = openWindow({ title: rep ? 'Replace' : 'Find', w: 372, minimizable: false, taskbar: false, cls: 'dlg', escClose: true, x: Math.max(0, W.x + 60), y: W.y + 70, onClosed: () => { S.tool = null; unmark(); if (!W.closed) { W.focus(); ta.focus(); } },
      content: h('div.np-find', h('div.np-fl', h('label', h('span', 'Find what:'), what), rep && h('label', h('span', 'Replace with:'), by), h('div.np-fo', h('label', cs, 'Match case'), !rep && h('fieldset', h('legend', 'Direction'), h('label', up, 'Up'), h('label', dn, 'Down')))), h('div.np-fb', bs)) });
    T.$icon.remove(); what.addEventListener('keydown', e => e.key === 'Enter' && next()); sync(); what.focus(); what.select();
  }

  // ── menus ──
  const edit = ctx => [
    { text: '&Undo', key: 'Ctrl+Z', run: () => cmd('undo') }, '-',
    { text: 'Cu&t', key: 'Ctrl+X', disabled: !sel(), run: () => cmd('cut') }, { text: '&Copy', key: 'Ctrl+C', disabled: !sel(), run: () => cmd('copy') }, { text: '&Paste', key: 'Ctrl+V', run: paste }, { text: 'De&lete', key: 'Del', disabled: !sel(), run: () => { ta.focus(); document.execCommand('delete'); } }, '-',
    ...(ctx ? [] : [{ text: '&Find...', key: 'Ctrl+F', disabled: !ta.value, run: () => finder(false) }, { text: 'Find &Next', key: 'F3', disabled: !ta.value, run: () => next() }, { text: '&Replace...', key: 'Ctrl+H', run: () => finder(true) }, { text: '&Go To...', key: 'Ctrl+G', run: goTo }, '-']),
    { text: 'Select &All', key: 'Ctrl+A', run: () => { ta.focus(); ta.select(); where(); } }, ...(ctx ? [] : [{ text: 'Time/&Date', key: 'F5', run: stamp }]),
  ];
  root.append(menubar([
    ['&File', () => [{ text: '&New', run: fresh }, { text: '&Open...', key: 'Ctrl+O', run: open }, { text: '&Save', key: 'Ctrl+S', run: save }, { text: 'Save &As...', run: saveAs }, '-', { text: 'Page Set&up...', run: print }, { text: '&Print...', key: 'Ctrl+P', run: print }, '-', { text: 'E&xit', run: () => W.close() }]],
    ['&Edit', () => edit(false)],
    ['F&ormat', () => [{ text: '&Word Wrap', checked: pref.wrap, run: () => { keep({ wrap: !pref.wrap }); look(); ta.focus(); } }, { text: '&Font...', run: () => fontDialog(pref.font, W).then(f => { if (f) { keep({ font: f }); look(); } ta.focus(); }) }]],
    ['&View', () => [{ text: '&Status Bar', checked: pref.status, run: () => { keep({ status: !pref.status }); look(); ta.focus(); } }]],
    ['&Help', () => [{ text: '&Help Topics', run: () => launch('help', { topic: 'notepad' }) }, '-', { text: '&About Notepad', run: () => about('Notepad', 'notepad', W) }]],
  ]), h('div.np-w', ta, hl), bar);

  ta.addEventListener('keydown', e => {
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey; sound.typing(e);
    if (mod && !e.altKey) { const f = { s: save, o: open, f: () => finder(false), h: () => finder(true), g: goTo, p: print }[k]; if (f) { e.preventDefault(); e.stopPropagation(); f(); } else if (k === 'c' || k === 'x') clipText = ta.value.slice(ta.selectionStart, ta.selectionEnd); return; }
    if (e.key === 'F5') { e.preventDefault(); stamp(); } else if (e.key === 'F3') { e.preventDefault(); if (next()) unmark(); } else if (e.key === 'F1') { e.preventDefault(); launch('help', { topic: 'notepad' }); } else if (e.key === 'Tab' && !e.altKey && !e.shiftKey) { e.preventDefault(); ins('\t'); }
  });
  for (const ev of ['keyup', 'input', 'pointerup', 'focus']) ta.addEventListener(ev, where);
  for (const ev of ['input', 'pointerdown', 'focus']) ta.addEventListener(ev, unmark);
  ta.addEventListener('scroll', () => { if (hl.firstChild) { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; } });
  ta.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); const p = pt(e); showMenu(edit(true), p.x, p.y); });
  W.el.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && e.target !== ta) { e.preventDefault(); save(); } });

  let text = o.text; if (text == null && S.path) { const n = fs.get(S.path); text = n ? textOf(n) : ''; }
  load(text || '', S.name, S.path); look();
  if (/^\.LOG(\n|$)/.test(ta.value)) { ta.setSelectionRange(ta.value.length, ta.value.length); ins((ta.value.endsWith('\n') ? '' : '\n') + fmt(now(), 'g:i A n/j/Y') + '\n'); } // it really did this
  ta.focus({ preventScroll: true }); return W;
}

/** About box in the house style. Shared by the small programs. */
export function about(name, ic, parent) {
  import('../core/icons.js').then(({ icon }) => {
    const u = store.get('user', { name: 'Owner' }).name || 'Owner';
    const A = openWindow({ title: 'About ' + name, w: 414, modal: parent, center: true, cls: 'dlg', escClose: true, minimizable: false, content: h('div.ab',
      h('div.ab-top', icon('logo', 48), h('div', h('b', 'Casement', h('sup', '®')), h('i', 'XP'), h('small', 'Home Edition'))),
      h('div.ab-mid', icon(ic, 32), h('div', h('p', `Casement ® ${name}`), h('p', 'Version 5.1 (Build 2600.xpsp_sp2_rtm.040803-2158 : Service Pack 2)'), h('p', 'Copyright © 1981-2001 Casement Software Corp.'), h('br'), h('p', 'This product is licensed under the terms of the End-User License Agreement to:'), h('p.ab-in', u), h('p.ab-in', 'CompuHut display model #114-0027'), h('hr'), h('p', 'Physical memory available to Casement: ', h('b', '523,760 KB')))),
      h('div.ab-b', button('OK', () => A.close()))) });
    A.$icon.remove(); A.el.querySelector('.ab-b button').focus();
  });
}

/** The Font dialog. Resolves to {face, style, size} or null. */
export function fontDialog(cur, parent) {
  return new Promise(res => {
    let f = { ...cur }, out = null; const sample = h('div.fo-s', h('span', 'AaBbYyZz'));
    const col = (label, list, key, w) => {
      const inp = h('input.inp', { type: 'text', value: String(f[key]), 'aria-label': label }), box = h('div.sunken.fo-l', { tabindex: 0 });
      const mark = () => { for (const r of box.children) r.classList.toggle('on', r.textContent === String(f[key])); };
      for (const v of list) box.append(h('div', { style: key === 'style' ? `font-weight:${/Bold/.test(v) ? 'bold' : 'normal'};font-style:${/Italic/.test(v) ? 'italic' : 'normal'}` : '', onclick: () => { f[key] = v; inp.value = v; mark(); show(); } }, String(v)));
      inp.addEventListener('input', () => { const v = key === 'size' ? clamp(parseInt(inp.value, 10) || 0, 0, 200) : list.find(x => x.toLowerCase() === inp.value.trim().toLowerCase()); if (v) { f[key] = v; mark(); show(); } });
      box.addEventListener('keydown', e => { const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (!d) return; e.preventDefault(); const i = clamp(list.indexOf(f[key]) + d, 0, list.length - 1); box.children[i].click(); box.children[i].scrollIntoView({ block: 'nearest' }); });
      mark(); setTimeout(() => box.querySelector('.on')?.scrollIntoView({ block: 'nearest' })); return h('div.fo-k', { style: `width:${w}px` }, label, inp, box);
    };
    const show = () => { sample.firstChild.style.font = fontCss(f); };
    const D = openWindow({ title: 'Font', w: 424, modal: parent, center: true, minimizable: false, cls: 'dlg', escClose: true, onClosed: () => res(out), content: h('div.fo', h('div.fo-c', col('Font:', FONTS, 'face', 156), col('Font style:', STYLES, 'style', 104), col('Size:', SIZES, 'size', 56), h('div.fo-b', button('OK', () => { out = f; D.close(true); }), button('Cancel', () => D.close(true)))), h('fieldset', h('legend', 'Sample'), sample), h('div.fo-n', 'This is a TrueType font. This font will be used on both the screen and the printer, if you ever get one.')) });
    D.$icon.remove(); show();
  });
}
