// Message boxes, prompts, and the open/save dialogs.
import { h, esc } from '../core/dom.js';
import { openWindow } from './wm.js';
import { icon } from '../core/icons.js';
import { sound } from '../core/sound.js';
import { fs } from '../core/fs.js';

export const button = (text, run, props = {}) => h('button.btn', { type: 'button', onclick: run, ...props }, text);

/** msgbox({title, text, icon:'error|warning|info|question', buttons:['OK'], def:0, parent}) → Promise<index|-1> */
export function msgbox({ title = 'Casement', text = '', icon: ic = 'info', buttons = ['OK'], def = 0, parent, html, silent }) {
  return new Promise(res => {
    let done = -1;
    const bs = buttons.map((b, i) => button(b, () => { done = i; w.close(true); }));
    const w = openWindow({ title, icon: null, w: 0, modal: parent, center: true, minimizable: false, cls: 'dlg', taskbar: false, escClose: true, onClosed: () => res(done),
      content: h('div.mbox', h('div.mb-row', icon('dlg-' + ic, 32), h('div.mb-text', { html: html || esc(text).replace(/\n/g, '<br>') })), h('div.mb-btns', bs)) });
    w.$icon.remove(); (bs[def] || bs[0]).focus();
    if (!silent) sound.play({ error: 'error', warning: 'exclaim', question: 'question', info: 'info' }[ic] || 'info');
  });
}
export function prompt({ title, text, value = '', parent, ok = 'OK', w: width = 360 }) {
  return new Promise(res => {
    let out = null; const inp = h('input.inp', { type: 'text', value, style: 'width:100%' });
    const go = () => { out = inp.value; w.close(true); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    const w = openWindow({ title, icon: null, w: width, modal: parent, center: true, minimizable: false, cls: 'dlg', taskbar: false, escClose: true, onClosed: () => res(out),
      content: h('div.mbox', h('div', { style: 'margin-bottom:8px;white-space:pre-line' }, text), inp, h('div.mb-btns', { style: 'justify-content:flex-end;margin-top:12px' }, button(ok, go), button('Cancel', () => w.close(true)))) });
    w.$icon.remove(); inp.focus(); inp.select();
  });
}

/** fileDialog({mode:'open'|'save', title, name, dir, ext:['txt'], types:'Text Documents (*.txt)'}) → Promise<{dir, name, node}|null> */
export function fileDialog({ mode = 'open', title, name = '', dir = '/My Documents', filter, types = 'All Files (*.*)', parent }) {
  return new Promise(res => {
    let out = null, cur = fs.get(dir) ? dir : '/My Documents', sel = null;
    const list = h('div.fd-list.sunken', { tabindex: 0 });
    const look = h('span.fd-look.inp'); const fname = h('input.inp', { type: 'text', value: name, style: 'flex:1' });
    const go = async () => {
      const n = fname.value.trim(); if (!n) return;
      const hit = fs.list(cur).find(f => f.name.toLowerCase() === n.toLowerCase());
      if (hit && hit.type === 'dir') { nav(fs.join(cur, hit.name)); fname.value = name; return; }
      if (mode === 'open') { if (!hit) { await msgbox({ title: title || 'Open', icon: 'warning', text: `${n}\nFile not found.\nPlease verify the correct file name was given.`, parent: w }); return; } out = { dir: cur, name: hit.name, node: hit, path: fs.join(cur, hit.name) }; }
      else {
        if (/[\\/:*?"<>|]/.test(n)) { await msgbox({ title: title || 'Save As', icon: 'error', text: 'A file name cannot contain any of the following characters:\n\\ / : * ? " < > |', parent: w }); return; }
        if (hit && await msgbox({ title: 'Save As', icon: 'warning', text: `${fs.toWin(fs.join(cur, n))} already exists.\nDo you want to replace it?`, buttons: ['Yes', 'No'], def: 1, parent: w }) !== 0) return;
        out = { dir: cur, name: n, path: fs.join(cur, n) };
      }
      w.close(true);
    };
    function nav(p) {
      cur = p; sel = null; look.replaceChildren(icon(fs.iconOf(fs.get(p) || { type: 'dir' }), 16), ' ' + (p === '/' ? 'My Computer' : p.split('/').pop()));
      list.replaceChildren(...fs.list(p).filter(f => f.type === 'dir' || !filter || filter(f)).map(f => {
        const it = h('div.fd-it', icon(fs.iconOf(f), 16), h('span', f.name));
        it.onclick = () => { list.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); it.classList.add('sel'); sel = f; if (f.type !== 'dir') fname.value = f.name; };
        it.ondblclick = () => { if (f.type === 'dir') nav(fs.join(cur, f.name)); else { fname.value = f.name; go(); } };
        return it;
      }));
    }
    const place = (ic, text, p) => h('div.fd-place', { onclick: () => nav(p) }, icon(ic, 32), h('span', text));
    fname.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    const w = openWindow({ title: title || (mode === 'open' ? 'Open' : 'Save As'), icon: null, w: 560, h: 376, modal: parent, center: true, minimizable: false, cls: 'dlg', taskbar: false, escClose: true, onClosed: () => res(out),
      content: h('div.fd', h('div.fd-top', h('label', mode === 'open' ? 'Look in:' : 'Save in:'), look,
        h('button.tbtn', { title: 'Up One Level', onclick: () => cur !== '/' && nav(fs.parent(cur)) }, icon('up', 16)),
        h('button.tbtn', { title: 'Create New Folder', onclick: () => { fs.mkdir(cur, fs.unique(cur, 'New Folder')); nav(cur); } }, icon('folder-new', 16))),
      h('div.fd-mid', h('div.fd-places', place('desktop', 'Desktop', '/Desktop'), place('documents', 'My Documents', '/My Documents'), place('pictures', 'My Pictures', '/My Documents/My Pictures'), place('computer', 'My Computer', '/')), list),
      h('div.fd-bot', h('div.fd-row', h('label', 'File name:'), fname, button(mode === 'open' ? 'Open' : 'Save', go)), h('div.fd-row', h('label', mode === 'open' ? 'Files of type:' : 'Save as type:'), h('span.inp.fd-type', types), button('Cancel', () => w.close(true))))) });
    w.$icon.remove(); nav(cur); fname.focus(); fname.select();
  });
}
