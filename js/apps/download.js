// File Download → Save As → progress → Open / Open Folder.
import { h, clamp } from '../core/dom.js';
import { fs } from '../core/fs.js';
import { store } from '../core/store.js';
import { icon } from '../core/icons.js';
import { sound } from '../core/sound.js';
import { bus } from '../core/bus.js';
import { openWindow } from '../shell/wm.js';
import { button, fileDialog, msgbox } from '../shell/dialogs.js';
import { openPath, openNode } from '../shell/open.js';
import { net } from '../net/connection.js';
import { launch } from './registry.js';

const SPEED = { dialup: 46, dsl: 7 }; // how many times faster than life the clock in the progress dialog runs
const t2 = s => (s < 1 ? '0 sec' : s < 60 ? `${Math.ceil(s)} sec` : s < 3600 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} sec` : `${Math.floor(s / 3600)} hr ${Math.round(s % 3600 / 60)} min`);
const typeOf = d => fs.typeName({ kind: d.kind, type: 'file' });
const clean = d => { const n = { type: 'file', ...d }; delete n.name; delete n.from; return n; };
export const defaultDir = () => (fs.get('/My Documents/Downloads') ? '/My Documents/Downloads' : '/Desktop');

/** d: {name, size, kind, …payload, host} */
export async function startDownload(d, W) {
  const host = d.from || d.host || 'the Internet'; const exe = /\.(exe|scr)$/i.test(d.name); const size = d.size || 24576; let pick = '';
  await new Promise(res => {
    const w = openWindow({ title: 'File Download' + (exe ? ' - Security Warning' : ''), icon: null, w: 400, modal: null, center: true, minimizable: false, cls: 'dlg', taskbar: false, escClose: true, onClosed: res, content: h('div.mbox', { style: 'max-width:none' }, h('b', exe ? 'Do you want to run or save this file?' : 'Do you want to open or save this file?'),
      h('div.dlq', icon(fs.iconOf({ kind: d.kind }), 32), h('dl', h('dt', 'Name:'), h('dd', d.name), h('dt', 'Type:'), h('dd', `${typeOf(d)}, ${fs.sizeText(size)}`), h('dt', 'From:'), h('dd', host))),
      h('div.mb-btns', { style: 'justify-content:flex-end' }, button(exe ? 'Run' : 'Open', () => { pick = 'open'; w.close(true); }), button('Save', () => { pick = 'save'; w.close(true); }), button('Cancel', () => w.close(true))),
      h('div.dlw', icon('dlg-' + (exe ? 'warning' : 'question'), 32), h('span', exe ? 'While files from the Internet can be useful, this file type can potentially harm your computer. If you do not trust the source, do not run or save this software.' : 'While files from the Internet can be useful, some files can potentially harm your computer. If you do not trust the source, do not open or save this file.'))) });
    w.$icon.remove(); w.body.querySelectorAll('.btn')[1].focus(); sound.play(exe ? 'exclaim' : 'question');
  });
  if (!pick) return; let path = null;
  if (pick === 'save') { const dir = defaultDir(), r = await fileDialog({ mode: 'save', name: fs.unique(dir, d.name), dir, types: typeOf(d) + ' (*.' + d.name.split('.').pop() + ')' }); if (!r) return; path = r.path; }
  transfer({ ...d, size }, path, host);
}
function transfer(d, path, host) {
  const done0 = { ok: false }; const bar = h('i'), est = h('dd', 'Calculating...'), rate = h('dd', ''), title = h('div', { style: 'height:28px' }, h('div', path ? 'Saving:' : 'Getting File Information:'), h('div.ell', `${d.name} from ${host}`)), keep = h('input', { type: 'checkbox', checked: store.get('dl.close', false), onchange: () => store.set('dl.close', keep.checked) });
  const bOpen = button('Open', () => { w.close(true); path ? openPath(path) : openNode({ ...clean(d), name: d.name }); }, { disabled: true }), bDir = button('Open Folder', () => { w.close(true); launch('explorer', { path: fs.parent(path) }); }, { disabled: true }), bC = button('Cancel', () => w.close());
  let got = 0, t = 0, last = performance.now(), R = net.rate(), id = 0, paused = false;
  const w = openWindow({ title: `0% of ${d.name} Completed`, icon: 'globe', w: 380, app: 'download', maximizable: false, onClosed: () => { clearInterval(id); off(); }, onClose: () => done0.ok || (clearInterval(id), true),
    content: h('div.dl', h('div.dl-anim', icon('globe', 32), h('span.fly', icon('file', 16)), icon('folder', 32)), title, h('div.pbar', { style: 'margin:8px 0' }, bar), h('dl', h('dt', 'Estimated time left:'), est, h('dt', 'Download to:'), h('dd', path ? fs.toWin(path) : 'Temporary Folder'), h('dt', 'Transfer rate:'), rate), h('label', keep, 'Close this dialog box when download completes'), h('div.mb-btns', { style: 'justify-content:flex-end' }, bOpen, bDir, bC)) });
  const off = bus.on('net', () => { if (!net.online && !done0.ok) { paused = true; est.textContent = 'Waiting for connection...'; } else if (paused) { paused = false; last = performance.now(); } });
  const k = net.mode === 'instant' ? 1e6 : SPEED[net.mode]; const minT = net.mode === 'instant' ? .35 : 1.4, maxT = net.mode === 'dialup' ? 34 : 9;
  const real = clamp(d.size / 1024 / R / k, minT, maxT), kk = d.size / 1024 / R / real;
  id = setInterval(() => {
    if (paused || w.closed) return; const n = performance.now(), dt = Math.min(2, (n - last) / 1000); last = n; t += dt; const r = net.rate(); R = R * .8 + r * .2; got = Math.min(d.size, got + R * 1024 * kk * dt * (Math.random() < .06 ? .2 : 1.03)); const pc = Math.floor(got / d.size * 100); bar.style.width = pc + '%'; w.setTitle(`${pc}% of ${d.name} Completed`); est.textContent = `${t2((d.size - got) / 1024 / R)} (${fs.sizeText(Math.round(got))} of ${fs.sizeText(d.size)} copied)`; rate.textContent = R > 1000 ? 'Ridiculous' : `${R.toFixed(R < 10 ? 2 : 1)} KB/Sec`;
    if (got >= d.size) finish();
  }, 160);
  function finish() {
    clearInterval(id); done0.ok = true; if (path) fs.write(path, { ...clean(d), from: undefined, src: d.src, size: d.size }); store.update('dl.count', n => n + 1, 0);
    if (!path) { w.close(true); openNode({ ...clean(d), name: d.name }); return; } sound.play('done');
    if (keep.checked) return w.close(true); w.setTitle('Download complete'); w.body.querySelector('.fly').remove(); title.replaceChildren(h('div', { style: 'font-weight:bold' }, 'Download Complete'), h('div.ell', `${d.name} from ${host}`)); est.previousSibling.textContent = 'Downloaded:'; est.textContent = `${fs.sizeText(d.size)} in ${t2(d.size / 1024 / R)}`; bOpen.disabled = bDir.disabled = false; bC.textContent = 'Close'; bOpen.focus(); w.flash();
  }
  sound.play('click'); return w;
}
