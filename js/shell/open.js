// What happens when you double-click something.
import { fs } from '../core/fs.js';
import { store } from '../core/store.js';
import { launch } from '../apps/registry.js';
import { msgbox } from './dialogs.js';
import { sound } from '../core/sound.js';

export async function openPath(path, W) {
  const n = fs.get(path); if (!n) return msgbox({ title: fs.base(path), icon: 'error', text: `Casement cannot find '${fs.base(path)}'. Make sure you typed the name correctly, and then try again.` });
  return openNode({ ...n, name: fs.base(path), path }, W);
}
export async function openNode(n, W) {
  if (n.type === 'dir') return launch('explorer', { path: n.path, W });
  const dir = n.path && fs.parent(n.path);
  switch (n.kind) {
    case 'text': case 'log': return launch('notepad', { path: n.path, text: n.text, name: n.name });
    case 'song': case 'audio': {
      if (!store.get('installed', ['player']).includes('player')) return msgbox({ title: n.name, icon: 'error', text: 'Casement cannot open this file because no program is installed that can play it.\n\nYou can download Tunamp from www.tunamp.com.' });
      const list = dir ? fs.list(dir).filter(f => f.kind === 'song' || f.kind === 'audio') : [n]; return launch('player', { files: list.map(f => ({ name: f.name, song: f.song, audio: f.audio })), start: Math.max(0, list.findIndex(f => f.name === n.name)) });
    }
    case 'image': case 'wallpaper': return launch('viewer', { path: n.path, node: n });
    case 'html': return launch('browser', { url: n.url || 'about:blank', html: n.html, fileName: n.name });
    case 'link': return launch('browser', { url: n.url });
    case 'app': return launch(n.app, n.opts || {});
    case 'game': return launch(n.game === 'minefield' ? 'mine' : 'game', { game: n.game, title: n.name.replace(/\.exe$/i, '') });
    case 'saver': { const { runSaver } = await import('./saver.js'); return runSaver(n.saver); }
    case 'setup': return launch('setup', { id: n.setup, path: n.path });
    case 'skin': store.set('player.skin', n.skin); sound.play('tada'); return launch('player', { skin: n.skin });
    case 'zip': return launch('explorer', { zip: n.path });
    default: return launch('openwith', { node: n });
  }
}
/** Right-click menu for a file, shared by the desktop and Explorer. */
export function fileMenu(n, { rename, refresh, W } = {}) {
  const inBin = n.path.startsWith('/Recycle Bin/');
  if (inBin) return [{ text: 'R&estore', bold: true, run: () => fs.restore(n.name) }, '-', { text: '&Delete', run: async () => { if (await msgbox({ title: 'Confirm File Delete', icon: 'question', text: `Are you sure you want to delete '${n.name}'?`, buttons: ['Yes', 'No'], parent: W }) === 0) { fs.rm(n.path); sound.play('recycle'); } } }, '-', { text: 'P&roperties', run: () => props(n) }];
  const wall = n.kind === 'image' || n.kind === 'wallpaper', edit = n.kind === 'text' || n.kind === 'image';
  return [
    { text: '&Open', bold: true, run: () => openNode(n) },
    n.type === 'dir' && { text: '&Search...', run: () => launch('find', { path: n.path }) },
    wall && { text: '&Edit', run: () => launch('paint', { path: n.path, node: n }) },
    wall && { text: 'Set as Desktop &Background', run: () => import('./desktop.js').then(m => m.setWallpaper({ src: n.src, name: n.name.replace(/\.\w+$/, ''), mode: n.kind === 'wallpaper' ? 'stretch' : 'center' })) },
    n.kind === 'saver' && { text: 'Insta&ll', run: () => { store.set('saver', { ...store.get('saver', { wait: 5 }), id: n.saver }); launch('display', { tab: 'Screen Saver' }); } },
    n.kind === 'zip' && { text: 'E&xtract All...', run: () => launch('explorer', { zip: n.path, extract: true }) },
    edit && n.kind === 'text' ? { text: '&Edit', run: () => openNode(n) } : null, '-',
    { text: 'Cu&t', disabled: n.locked, run: () => clip.set('cut', [n.path]) }, { text: '&Copy', run: () => clip.set('copy', [n.path]) }, n.type === 'dir' && { text: '&Paste', disabled: !clip.items.length, run: () => clip.paste(n.path) }, '-',
    !n.path.startsWith('/Desktop/') && { text: 'Create &Shortcut on Desktop', run: () => { fs.write(fs.join('/Desktop', fs.unique('/Desktop', 'Shortcut to ' + n.name)), { ...JSON.parse(JSON.stringify(n.ref || fs.get(n.path))), shortcut: 1 }); } },
    { text: '&Delete', disabled: n.locked, run: () => del([n], W) }, { text: 'Rena&me', disabled: n.locked || !rename, run: rename }, '-', { text: 'P&roperties', run: () => props(n) },
  ].filter(x => x);
}
export async function del(list, W) {
  list = list.filter(n => !n.locked); if (!list.length) return;
  const t = list.length === 1 ? `Are you sure you want to send '${list[0].name}' to the Recycle Bin?` : `Are you sure you want to send these ${list.length} items to the Recycle Bin?`;
  if (await msgbox({ title: 'Confirm File Delete', icon: 'question', text: t, buttons: ['Yes', 'No'], parent: W, silent: true }) !== 0) return;
  sound.play('recycle'); for (const n of list) fs.trash(n.path);
}
export const clip = { mode: '', items: [], set(mode, items) { this.mode = mode; this.items = items; }, paste(dir) { for (const p of this.items) this.mode === 'cut' ? fs.move(p, dir) : fs.copy(p, dir); if (this.mode === 'cut') this.items = []; } };
export const props = n => launch('props', { node: n });
