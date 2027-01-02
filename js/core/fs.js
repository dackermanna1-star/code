// A small virtual disk. Paths look like /My Documents/letter.txt ; users see C:\Documents and Settings\...
import { store } from './store.js';
import { bus } from './bus.js';
import { now } from './clock.js';

let root = null;
const KEY = 'fs.v1';
const t0 = new Date(2004, 2, 14, 19, 22).getTime();
const D = (kids = {}, x = {}) => ({ type: 'dir', kids, t: t0, ...x });
const F = (kind, x = {}) => ({ type: 'file', kind, t: t0, size: 1024, ...x });
const save = p => { store.set(KEY, root); bus.emit('fs', p); };

export const fs = {
  D, F,
  init(make) { root = store.get(KEY); if (!root) { root = make(); save('/'); } return root; },
  parts: p => p.split('/').filter(Boolean),
  join: (...a) => '/' + a.join('/').split('/').filter(Boolean).join('/'),
  parent: p => '/' + p.split('/').filter(Boolean).slice(0, -1).join('/'),
  base: p => p.split('/').filter(Boolean).pop() || '',
  get(p) { let n = root; for (const s of this.parts(p)) { n = n && n.kids && n.kids[s]; if (!n) return null; } return n; },
  exists(p) { return !!this.get(p); },
  list(p) {
    const n = this.get(p); if (!n || !n.kids) return [];
    return Object.entries(n.kids).filter(([, v]) => !v.hidden).map(([name, v]) => ({ ...v, name, path: this.join(p, name), ref: v }))
      .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) : a.type === 'dir' ? -1 : 1));
  },
  mkdir(p, name) { const d = this.get(p); if (!d) return null; d.kids[name] = { type: 'dir', kids: {}, t: now().getTime() }; save(p); return this.join(p, name); },
  write(path, node) { const d = this.get(this.parent(path)); if (!d || !d.kids) return false; const n = this.base(path); d.kids[n] = { type: 'file', t: now().getTime(), ...node }; save(this.parent(path)); return true; },
  rm(path) { const d = this.get(this.parent(path)); if (d && d.kids) { delete d.kids[this.base(path)]; save(this.parent(path)); } },
  unique(dir, name) { const d = this.get(dir); if (!d || !d.kids[name]) return name; const m = name.match(/^(.*?)(\.[^.]+)?$/); let i = 2; while (d.kids[`${m[1]} (${i})${m[2] || ''}`]) i++; return `${m[1]} (${i})${m[2] || ''}`; },
  rename(path, to) { const p = this.parent(path), d = this.get(p), n = this.base(path); if (!d || !to || d.kids[to]) return false; const e = Object.entries(d.kids).map(([k, v]) => [k === n ? to : k, v]); d.kids = Object.fromEntries(e); save(p); return true; },
  move(path, dir) { const n = this.get(path), d = this.get(dir); if (!n || !d || !d.kids || dir === path || dir.startsWith(path + '/') || this.parent(path) === dir) return null; const name = this.unique(dir, this.base(path)); d.kids[name] = n; const pd = this.get(this.parent(path)); delete pd.kids[this.base(path)]; save(this.parent(path)); save(dir); return this.join(dir, name); },
  copy(path, dir) { const n = this.get(path), d = this.get(dir); if (!n || !d || !d.kids) return null; const name = this.unique(dir, (this.parent(path) === dir ? 'Copy of ' : '') + this.base(path)); d.kids[name] = JSON.parse(JSON.stringify(n)); save(dir); return this.join(dir, name); },
  /** Move to the Recycle Bin. */
  trash(path) { const n = this.get(path); if (!n || n.locked) return false; n.from = this.parent(path); n.orig = this.base(path); const bin = this.get('/Recycle Bin'); bin.kids[this.unique('/Recycle Bin', this.base(path))] = n; const pd = this.get(this.parent(path)); delete pd.kids[this.base(path)]; save(n.from); save('/Recycle Bin'); return true; },
  restore(name) { const bin = this.get('/Recycle Bin'), n = bin.kids[name]; if (!n) return; const to = this.get(n.from || '/Desktop') ? n.from || '/Desktop' : '/Desktop'; const d = this.get(to); d.kids[this.unique(to, n.orig || name)] = n; delete bin.kids[name]; delete n.from; delete n.orig; save(to); save('/Recycle Bin'); },
  empty() { this.get('/Recycle Bin').kids = {}; save('/Recycle Bin'); },
  touch(p) { save(p || '/'); },
  toWin(p) { const a = this.parts(p); if (!a.length) return 'My Computer'; if (a[0] === 'Desktop' || a[0] === 'My Documents') return 'C:\\Documents and Settings\\' + (store.get('user', {}).name || 'Owner') + '\\' + a.join('\\'); if (a[0] === 'C:') return 'C:\\' + a.slice(1).join('\\'); return a.join('\\'); },
  iconOf(n) {
    if (n.icon) return n.icon;
    if (n.type === 'dir') return 'folder';
    return { text: 'file-text', song: 'file-audio', audio: 'file-audio', image: 'file-image', wallpaper: 'file-image', zip: 'file-zip', html: 'file-html', saver: 'file-scr', game: 'file-exe', app: 'file-exe', setup: 'setup', link: 'file-url', skin: 'file-skin', log: 'file-text', junk: 'file' }[n.kind] || 'file';
  },
  typeName(n) { if (n.type === 'dir') return 'File Folder'; return { text: 'Text Document', song: 'MP3 Audio File', audio: 'Wave Sound', image: 'JPEG Image', wallpaper: 'JPEG Image', zip: 'Compressed (zipped) Folder', html: 'HTML Document', saver: 'Screen Saver', game: 'Application', app: 'Application', setup: 'Application', link: 'Internet Shortcut', skin: 'Tunamp Skin', log: 'Text Document' }[n.kind] || 'File'; },
  sizeText(b) { return b < 1024 ? `${b} bytes` : b < 1048576 ? `${Math.ceil(b / 1024)} KB` : `${(b / 1048576).toFixed(b < 10485760 ? 2 : 1)} MB`; },
};
