// Setup wizards, file properties, "Open With", and the printer you do not have.
import { h, hash, clamp, asset } from '../core/dom.js';
import { store } from '../core/store.js';
import { bus } from '../core/bus.js';
import { fs } from '../core/fs.js';
import { now, fmt } from '../core/clock.js';
import { icon } from '../core/icons.js';
import { sound } from '../core/sound.js';
import { openWindow } from '../shell/wm.js';
import { msgbox, button } from '../shell/dialogs.js';
import { launch } from './registry.js';
import { tabs } from './accessories.js';
import { PROGRAMS, install, uninstall, installed, installedList } from '../data/programs.js';

// ── the disk, as numbers ─────────────────────────────────────────────────────
export const CAPACITY = 80023715840;
export function measure(n) { // → {size, files, dirs}
  const t = { size: 0, files: 0, dirs: 0 }; const walk = d => { for (const k of Object.values(d.kids || {})) { if (k.type === 'dir') { t.dirs++; walk(k); } else { t.files++; t.size += k.size || 0; } } };
  if (n && n.kids) walk(n); else if (n) { t.size = n.size || 0; t.files = 1; } return t;
}
export const usedBytes = () => 14631059456 + onDisk(measure({ kids: { ...(fs.get('/') || { kids: {} }).kids, 'D:': { type: 'dir', kids: {} } } }).size);
const comma = n => Math.round(n).toLocaleString('en-US');
const big = b => (b >= 1073741824 ? (b / 1073741824).toFixed(1) + ' GB' : fs.sizeText(b));
const onDisk = b => Math.ceil(b / 4096) * 4096;

// ── wizard frame (the InstallShield look) ────────────────────────────────────
export function wizard({ title, ic = 'setup', parent, quit }) {
  const page = h('div.wz-page'), foot = h('div.wz-foot'); let ok = false;
  const W = openWindow({ title, icon: ic, app: 'setup', w: 503, h: 390, resizable: false, maximizable: false, center: true, modal: parent, cls: 'wz', content: h('div.wz-in', page, foot),
    onClose: () => { if (ok || !quit) return true; quit().then(y => { if (y) { ok = true; W.close(true); } }); return false; }, onClosed: () => W._stop && W._stop() });
  const side = () => h('div.wz-side', h('i'), h('span', icon(ic, 64)), h('b', 'Setup'));
  /** show({big|head, sub, body, back, next:[label, fn], cancel}) */
  W.page = p => {
    W._stop && W._stop(); W._stop = null;
    page.replaceChildren(...(p.big ? [h('div.wz-outer', side(), h('div.wz-r', h('h2', p.big), p.body))] : [h('div.wz-head', h('div', h('b', p.head), h('span', p.sub || '')), icon(ic, 32)), h('div.wz-mid', p.body)]));
    const nx = p.next === undefined ? null : button(p.next[0], p.next[1], { disabled: !!p.next[2] }); W.$next = nx;
    foot.replaceChildren(h('span.wz-brand', 'InstallSheep Wizard'), button('< Back', p.back || (() => {}), { disabled: !p.back }), nx || button('Next >', () => {}, { disabled: true }), h('i'), button('Cancel', p.cancel || (() => W.close()), { disabled: p.cancel === false }));
    if (nx && !nx.disabled) nx.focus(); else W.el.focus();
  };
  W.done = () => { ok = true; W.close(true); };
  return W;
}

// ── program installers ───────────────────────────────────────────────────────
const FILES = {
  fireferret: ['ferret.exe', 'components\\tabs.dll', 'components\\nopopups.dll', 'chrome\\classic.jar', 'searchplugins\\pigeon.src', 'searchplugins\\zowie.src', 'defaults\\profile\\bookmarks.html', 'plugins\\npnull32.dll', 'res\\about_ferrets.html', 'uninstall\\helper.exe'],
  deskgoat: ['goat.exe', 'hooves.dll', 'beard.ocx', 'stubborn.sys', 'grass.dat', 'hay_medium.dat', 'bleat1.wav', 'bleat2.wav', 'bleat_long.wav', 'postcard_address.txt'],
  searchpal: ['spal.exe', 'spalsvc.exe', 'spalsvc2.exe', 'spal_watches_spalsvc.exe', 'helper.dll', 'helperhelper.dll', 'offers.dat', 'partners.dat', 'partners_partners.dat', 'people_they_met.dat', 'smile.gif', 'smile_wider.gif', 'yourhomepage.ini', 'uninstall.exe (0 bytes)'],
  ramdoubler: ['ramdbl.exe', 'bignum.dll', 'biggernum.dll', 'dial.bmp', 'needle.bmp', 'placebo.sys', 'testimonials.txt', 'register.exe', 'remind.exe', 'remind2.exe'],
};
const STOCK = ['msvcrt.dll', 'readme.txt', 'license.txt', 'unins000.dat', 'unins000.exe'];
const EULA = n => `END-USER LICENSE AGREEMENT FOR ${n.toUpperCase()}\n\nIMPORTANT - READ CAREFULLY. This End-User License Agreement ("EULA") is a legal agreement between you (you) and the people who made this (us).\n\n1. GRANT OF LICENSE. You may install one (1) copy of the SOFTWARE on one (1) computer, such as this one.\n\n2. RESTRICTIONS. You may not rent, lease, lend, or sit on the SOFTWARE.\n\n3. NO WARRANTY. The SOFTWARE is provided "as is". If it breaks, it was like that.\n\n4. TERMINATION. You may terminate this agreement by turning off the computer.`;
const bare = s => s.replace(/\s+(\d[\d.]*|Toolbar)$/g, '').trim();

/** openSetup({id, path}) */
export function openSetup({ id, path } = {}) {
  const P = PROGRAMS[id];
  if (!P) { msgbox({ title: path ? fs.base(path) : 'Setup', icon: 'error', text: 'Setup cannot find the file SETUP.INF.\n\nThe download may be incomplete. Try downloading the program again.' }); return null; }
  const pal = id === 'searchpal', name = P.name, S = { agree: false, dir: 'C:\\Program Files\\' + bare(name), desk: true, run: true, pal: null };
  const mb = P.mb || 2, W = wizard({ title: name + ' Setup', ic: P.icon === 'run' ? 'setup' : P.icon,
    quit: async () => (await msgbox({ title: 'Exit Setup', icon: 'question', text: pal ? 'Are you sure you want to quit? SearchPal was really looking forward to this.' : 'Setup is not complete. If you quit now, the program will not be installed.\n\nYou may run Setup at another time to complete the installation.\n\nExit Setup?', buttons: pal ? ['Quit', 'No, Help Me'] : ['Yes', 'No'], def: 1, parent: W })) === 0 });

  const welcome = () => W.page({ big: `Welcome to the ${name} Setup Wizard`, next: ['Next >', licence], body: h('div', h('p', `This will install ${name}${P.pub ? ' by ' + P.pub.replace(/ \(.*/, '') : ''} on your computer.`), h('p', 'It is recommended that you close all other applications before continuing. Nobody ever does.'), h('p', 'Click Next to continue, or Cancel to exit Setup.')) });
  function licence() {
    const y = h('input', { type: 'radio', name: 'eula' + W.id, checked: S.agree, onchange: () => set(true) }), n = h('input', { type: 'radio', name: 'eula' + W.id, checked: !S.agree, onchange: () => set(false) });
    const set = v => { S.agree = v; W.$next.disabled = !v; };
    W.page({ head: 'License Agreement', sub: 'Please read the following important information before continuing.', back: welcome, next: ['Next >', dest, !S.agree], body: h('div.wz-eula', h('p', 'Please read the following License Agreement. You must accept the terms of this agreement before continuing.'), h('div.sunken.sel-text', { tabindex: 0 }, P.eula || EULA(name)), h('label', y, 'I accept the agreement'), h('label', n, 'I do not accept the agreement')) });
  }
  function dest() {
    const inp = h('input.inp', { type: 'text', value: S.dir, style: 'flex:1' });
    const go = async () => {
      const v = inp.value.trim().replace(/\\+$/, ''); if (!/^c:\\[^/:*?"<>|]+$/i.test(v)) { await msgbox({ title: 'Setup', icon: 'error', text: /^[abd-z]:/i.test(v) ? 'Setup cannot write to that drive. Please choose a folder on drive C:.' : 'You must enter a full path with drive letter; for example:\n\nC:\\APP', parent: W }); return; }
      S.dir = v; pal ? palOptions() : tasks();
    };
    W.page({ head: 'Select Destination Location', sub: `Where should ${name} be installed?`, back: licence, next: ['Next >', go], body: h('div', h('p', `Setup will install ${name} into the following folder.`), h('p', 'To continue, click Next. If you would like to select a different folder, click Browse.'), h('div.wz-row', inp, button('Browse...', async () => { const d = await folderDialog({ text: 'Select a folder in the list below, then click OK.', dir: '/C:/Program Files', parent: W }); if (d) inp.value = fs.toWin(d).replace(/\\$/, '') + '\\' + bare(name); })), h('div.wz-space', h('p', `At least ${mb} MB of free disk space is required.`), h('p', `Space available: ${big(CAPACITY - usedBytes())}`))) });
    inp.addEventListener('keydown', e => e.key === 'Enter' && go());
  }
  function tasks() {
    const d = h('input', { type: 'checkbox', checked: S.desk, onchange: () => { S.desk = d.checked; } }), q = P.app && h('input', { type: 'checkbox', checked: S.run, onchange: () => { S.run = q.checked; } });
    W.page({ head: 'Select Additional Tasks', sub: 'Which additional tasks should be performed?', back: dest, next: ['Install', copy], body: h('div', h('p', `Select the additional tasks you would like Setup to perform while installing ${name}, then click Install.`), h('b.wz-g', 'Additional icons:'), h('label', d, 'Create a desktop icon'), q && h('b.wz-g', 'When Setup is done:'), q && h('label', q, `Launch ${name}`)) });
  }
  // SearchPal is very excited about its options page.
  function palOptions() {
    const O = S.pal = S.pal || [
      { k: 'home', t: 'Make SearchPal my home page (recommended)', on: 1 }, { k: 'desk', t: 'Put helpful shortcuts on my desktop', on: 1 }, { k: 'favs', t: 'Improve my Favorites', on: 1 },
      { k: 'smile', t: 'Install SmileyBuddy(TM)', on: 1 }, { k: 'weather', t: 'Install WeatherPal(TM) even though I have a window', on: 1 }, { k: 'offers', t: 'Send me valuable offers', on: 1 },
      { k: 'offers2', t: 'Do not not send me valuable offers', on: 1 }, { k: 'start', t: 'Start SearchPal when the computer starts, or sooner', on: 1 }, { k: 'friends', t: 'Tell my friends about SearchPal', on: 1 },
      { k: 'again', t: 'Turn these boxes back on for me if I turn them off by mistake', on: 1 }, { k: 'sure', t: 'I have read these boxes', on: 1 },
    ];
    const note = h('div.wz-note'); let helped = 0;
    const box = h('div.sunken.wz-pal', O.map(o => { const c = o.el = h('input', { type: 'checkbox', checked: !!o.on, onchange: () => flip(o) }); return h('label', c, o.t); }));
    function flip(o) {
      o.on = o.el.checked ? 1 : 0; note.textContent = ''; if (o.on) return;
      if (o.k === 'offers') { const p = O.find(x => x.k === 'offers2'); if (!p.on) { p.on = 1; p.el.checked = true; note.textContent = 'We noticed you turned off offers, so we turned on offers.'; } }
      const again = O.find(x => x.k === 'again');
      if (again.on && o !== again && helped < 4) { helped++; setTimeout(() => { if (W.closed || o.on || !o.el.isConnected) return; o.on = 1; o.el.checked = true; sound.play('ding'); note.textContent = `SearchPal turned "${o.t.slice(0, 34)}${o.t.length > 34 ? '...' : ''}" back on for you.`; }, 900); }
    }
    W.page({ head: 'Customize Your SearchPal Experience', sub: 'These settings have been chosen for you by people who care.', back: dest, next: ['I Agree', copy], body: h('div', h('p', 'Uncheck anything you do not want. (Most people want everything.)'), box, note) });
  }

  function copy() {
    const list = [...(FILES[id] || [id + '.exe', id + '.dll', id + '.hlp', 'skins\\default.zip', 'sounds\\hello.wav']), ...STOCK], bar = h('i'), what = h('div.wz-file'), pct = h('span');
    W.page({ head: 'Installing', sub: `Please wait while Setup installs ${name} on your computer.`, back: null, body: h('div', h('p', 'Extracting files...'), what, h('div.pbar', bar), pct), cancel: async () => { paused = true; const q = await msgbox({ title: 'Exit Setup', icon: 'question', text: 'Setup is copying files. Are you sure you want to cancel?', buttons: ['Yes', 'No'], def: 1, parent: W }); paused = false; if (q === 0) { W._stop(); W.done(); } } });
    let t = 0, last = Date.now(), paused = false; const total = clamp(2300 + mb * 420, 2800, 6400);
    const id2 = setInterval(() => {
      const d = Date.now() - last; last = Date.now(); if (paused) return; t += Math.min(d, 400) * (Math.random() < .12 ? .1 : 1);
      const p = Math.min(1, t / total), i = Math.min(list.length - 1, Math.floor(p * list.length)); bar.style.width = p * 100 + '%'; what.textContent = `${S.dir}\\${list[i]}`; if (pal) pct.textContent = p > .8 ? 'Settling in...' : p > .5 ? 'Meeting your other programs...' : ''; if (p >= 1) { W._stop(); finish(); }
    }, 90);
    W._stop = () => { clearInterval(id2); W._stop = null; };
  }
  function finish() {
    const dir = makeDir(S.dir), did = []; if (dir) {
      if (P.app) fs.write(fs.join(dir, (FILES[id] || [id + '.exe'])[0]), { kind: 'app', app: P.app, opts: P.opts, icon: P.icon, size: Math.round(mb * 340000) });
      fs.write(fs.join(dir, 'license.txt'), { kind: 'text', text: P.eula || EULA(name), size: (P.eula || EULA(name)).length });
      fs.write(fs.join(dir, 'readme.txt'), { kind: 'text', text: `${name}\n${'='.repeat(name.length)}\n\n${P.done || 'Thank you for installing ' + name + '.'}\n\nInstalled ${fmt(now(), 'n/j/Y g:i A')} by ${(store.get('user', {}) || {}).name || 'you'}.\nTo remove it, use Add or Remove Programs in Control Panel.\n`, size: 300 });
      if (pal) fs.write(fs.join(dir, 'uninstall.exe'), { kind: 'junk', size: 0 });
    }
    if (S.pal) {
      const on = k => S.pal.find(o => o.k === k).on;
      if (on('home')) { store.set('browser.home', 'http://www.synergexglobal.com/'); did.push('Your home page is better now.'); }
      if (on('desk')) { for (const [n, u] of [['FREE SMILEYS.url', 'http://www.synergexglobal.com/'], ['You May Have Won.url', 'http://www.winner-winner.biz/']]) if (!fs.exists('/Desktop/' + n)) fs.write('/Desktop/' + n, { kind: 'link', url: u, size: 212 }); did.push('There are 2 new things on your desktop.'); }
      if (on('favs')) { import('./browser.js').then(m => { const f = m.favs(); if (!f.some(x => x.u === 'http://www.synergexglobal.com/')) store.set('favs', [{ t: '*** SearchPal Recommends ***', u: 'http://www.synergexglobal.com/' }, ...f]); bus.emit('favs'); }).catch(() => {}); did.push('Your Favorites have a new favorite.'); }
      if (on('friends')) did.push('We looked for your friends. We will keep looking.');
      if (on('weather')) did.push('WeatherPal says: look outside.');
      if (!did.length) did.push('You turned everything off. SearchPal respects that and will remember it.');
    } else { store.update('desk.hide', a => { a = a.filter(x => x !== 'app:' + id); return S.desk ? a : [...a, 'app:' + id]; }, []); bus.emit('desk'); }
    install(id); sound.play('tada');
    W.page({ big: pal ? 'SearchPal is now helping you!' : `Completing the ${name} Setup Wizard`, back: null, cancel: false, next: ['Finish', () => { W.done(); if (S.run && P.app) launch(P.app, P.opts || {}); }], body: h('div', pal ? null : h('p', `Setup has finished installing ${name} on your computer.`), P.done && !pal && h('p', P.done), did.length ? h('ul', did.map(x => h('li', x))) : null, P.app && h('p', h('label', h('input', { type: 'checkbox', checked: S.run, onchange: e => { S.run = e.target.checked; } }), `Launch ${name}`)), h('p', pal ? 'To remove SearchPal, please reconsider.' : 'Click Finish to exit Setup.')) });
    W.$title.textContent = name + ' Setup';
  }

  function maintain() {
    let m = 'repair'; const R = (v, t, s) => h('label.wz-big', h('input', { type: 'radio', name: 'mt' + W.id, checked: m === v, onchange: () => { m = v; } }), h('b', t), h('small', s));
    W.page({ head: 'Program Maintenance', sub: `${name} is already installed on this computer.`, back: null, next: ['Next >', () => (m === 'repair' ? copy() : gone())], body: h('div', h('p', 'Select the operation you want to perform.'), R('repair', 'Repair', 'Install the same files again, in case that helps.'), R('remove', 'Remove', pal ? 'Make SearchPal sad.' : `Remove ${name} from this computer.`)) });
  }
  async function gone() {
    if (await msgbox({ title: 'Confirm Uninstall', icon: 'question', text: `Are you sure you want to completely remove ${name} and all of its components?`, buttons: ['Yes', 'No'], def: 1, parent: W }) !== 0) return;
    uninstall(id); const d = '/C:/Program Files/' + bare(name); if (fs.exists(d)) fs.rm(d); if (pal) { if (store.get('browser.home') === 'http://www.synergexglobal.com/') store.del('browser.home'); }
    W.page({ big: 'Uninstall Complete', back: null, cancel: false, next: ['Finish', () => W.done()], body: h('div', h('p', `${name} was removed from your computer.`), pal && h('p', 'Your home page has been put back. We have kept the shortcuts on your desktop as a memento.')) });
  }
  S.desk = !store.get('desk.hide', []).includes('app:' + id); installed(id) ? maintain() : welcome(); return W;
}
function makeDir(win) { let p = '/C:'; for (const s of win.split('\\').slice(1)) { const d = fs.get(p); if (!d || !d.kids) return null; const hit = Object.keys(d.kids).find(k => k.toLowerCase() === s.toLowerCase()); p = hit ? fs.join(p, hit) : fs.mkdir(p, s); } return p; }

/** Browse For Folder. Resolves to an fs path or null. */
export function folderDialog({ text = 'Select a folder', dir = '/My Documents', parent }) {
  return new Promise(res => {
    let cur = dir, out = null; const open = new Set(['/C:']); for (let p = dir; p !== '/'; p = fs.parent(p)) open.add(p);
    const box = h('div.sunken.ft', { tabindex: 0 });
    const row = (p, name, ic, d) => { const kids = fs.list(p).filter(k => k.type === 'dir'), has = kids.length > 0; return [h('div.ft-r' + (p === cur ? '.on' : ''), { style: `padding-left:${d * 16 + 2}px`, onclick: e => { if (e.target.closest('.ft-x')) { open.has(p) ? open.delete(p) : open.add(p); } else cur = p; draw(); }, ondblclick: () => { open.has(p) ? open.delete(p) : open.add(p); draw(); } }, h('i.ft-x' + (has ? '' : '.no'), has ? (open.has(p) ? '-' : '+') : ''), icon(ic, 16), h('span', name)), has && open.has(p) ? kids.map(k => row(k.path, k.name, 'folder', d + 1)) : null]; };
    const draw = () => box.replaceChildren(...[row('/Desktop', 'Desktop', 'desktop', 0), row('/My Documents', 'My Documents', 'documents', 0), row('/C:', 'Local Disk (C:)', 'drive-c', 0)].flat(9).filter(Boolean));
    const W = openWindow({ title: 'Browse For Folder', w: 318, modal: parent, center: true, minimizable: false, cls: 'dlg', escClose: true, onClosed: () => res(out), content: h('div.fo', h('p', text), box, h('div.ab-b', button('Make New Folder', () => { const p = fs.mkdir(cur, fs.unique(cur, 'New Folder')); open.add(cur); cur = p; draw(); }), button('OK', () => { out = cur; W.close(true); }), button('Cancel', () => W.close(true)))) });
    W.$icon.remove(); draw(); box.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  });
}

// ── there is no printer ──────────────────────────────────────────────────────
export async function noPrinter(parent, doc = 'this document') {
  const r = await msgbox({ title: 'Print', icon: 'info', text: 'Before you can perform printer-related tasks such as page setup or printing a document, you need to install a printer.\n\nDo you want to install a printer now?', buttons: ['Yes', 'No'], parent });
  if (r === 0) addPrinter(parent, doc);
}
export function addPrinter(parent, doc) {
  const W = wizard({ title: 'Add Printer Wizard', ic: 'printer', parent: parent && !parent.closed ? parent : undefined }); let kind = 'local';
  const R = (v, t) => h('label.wz-opt', h('input', { type: 'radio', name: 'pr' + W.id, checked: kind === v, onchange: () => { kind = v; } }), t);
  const start = () => W.page({ big: 'Welcome to the Add Printer Wizard', next: ['Next >', which], body: h('div', h('p', 'This wizard helps you install a printer or make printer connections.'), h('p', 'If you have a Plug and Play printer that connects through a USB port, you do not need to use this wizard. You would also have a printer.'), h('p', 'To continue, click Next.')) });
  const which = () => W.page({ head: 'Local or Network Printer', sub: 'The wizard needs to know which type of printer to set up.', back: start, next: ['Next >', look], body: h('div', h('p', 'Select the option that describes the printer you want to use:'), R('local', 'Local printer attached to this computer'), R('net', 'A network printer, or a printer attached to another computer')) });
  function look() {
    const bar = h('i'), say = h('p', ''); const L = kind === 'net' ? ['Looking for a network...', 'There is a modem. That is a kind of network...', 'Asking the modem about printers...'] : ['Checking LPT1...', 'Checking USB...', 'Checking behind the desk...']; let n = 0;
    W.page({ head: 'New Printer Detection', sub: 'The wizard automatically detects and installs new Plug and Play printers.', back: which, body: h('div', say, h('div.pbar', bar)) });
    const t = setInterval(() => { n++; bar.style.width = n * 4 + '%'; say.textContent = L[Math.min(2, Math.floor(n / 9))]; if (n >= 25) { W._stop(); none(); } }, 120); W._stop = () => { clearInterval(t); W._stop = null; };
  }
  const none = () => W.page({ big: 'Completing the Add Printer Wizard', back: which, cancel: false, next: ['Finish', () => W.done()], body: h('div', h('p', kind === 'net' ? 'The wizard was unable to find a printer on the network. The network is a phone line.' : 'The wizard was unable to detect any Plug and Play printers.'), h('p', doc ? `"${doc}" was not printed. It is still safe on your computer.` : ''), h('p', 'The nearest working printer is at the Mapleton Public Library. It is 10 cents a page and you have to ask.')) });
  start(); return W;
}

// ── Properties ───────────────────────────────────────────────────────────────
const OPENS = { text: 'Notepad', log: 'Notepad', image: 'Picture and Fax Viewer', wallpaper: 'Picture and Fax Viewer', song: 'Tunamp', audio: 'Tunamp', html: 'Internet Wanderer', link: 'Internet Wanderer', zip: 'Compressed (zipped) Folders', skin: 'Tunamp' };
const grid = rows => h('dl.pr', rows.filter(Boolean).map(r => (r === '-' ? h('hr') : [h('dt', r[0]), h('dd', { title: typeof r[1] === 'string' ? r[1] : null }, r[1])])));
const stampOf = t => fmt(t, 'l, F d, Y, g:i:s A');

/** openProps({node}) — node is an fs entry with name and path. */
export function openProps({ node } = {}) {
  if (!node) return launch('control', { page: 'system' });
  if (/^\/[A-Z]:$/i.test(node.path || '')) return driveProps(node.path.slice(1).toUpperCase());
  const ref = (node.path && fs.get(node.path)) || node, name = node.name || fs.base(node.path || ''), dir = ref.type === 'dir', m = measure(ref), A = { ro: !!ref.ro, hidden: !!ref.hidden, name };
  const fixed = ref.locked || !node.path || node.path.startsWith('/Recycle Bin/') || /^\/[^/]+$/.test(node.path);
  const nm = h('input.inp', { type: 'text', value: name, disabled: fixed, oninput: () => { A.name = nm.value.trim(); ap.disabled = false; } });
  const ck = (k, t) => h('label', h('input', { type: 'checkbox', checked: A[k], disabled: !node.path, onchange: e => { A[k] = e.target.checked; ap.disabled = false; } }), t);
  const ap = button('Apply', () => apply(), { disabled: true }), made = Math.min(ref.t, ref.t - Math.floor(hash(name) * 5e6));
  const general = () => h('div', h('div.pr-n', icon(fs.iconOf(ref), 32), nm), h('hr'), grid(dir
    ? [['Type:', 'File Folder'], ['Location:', fs.toWin(fs.parent(node.path || '/'))], ['Size:', `${big(m.size)} (${comma(m.size)} bytes)`], ['Size on disk:', `${big(onDisk(m.size))} (${comma(onDisk(m.size))} bytes)`], ['Contains:', `${comma(m.files)} Files, ${comma(m.dirs)} Folders`], '-', ['Created:', stampOf(ref.t)], '-', ['Attributes:', h('span.pr-a', ck('ro', 'Read-only'), ck('hidden', 'Hidden'))]]
    : [['Type of file:', `${fs.typeName(ref)}${/\.\w+$/.test(name) ? ` (.${name.split('.').pop()})` : ''}`], ['app', 'game', 'setup', 'saver'].includes(ref.kind) ? ['Description:', (PROGRAMS[ref.setup || ref.app] || { name: name.replace(/\.\w+$/, '') }).name] : ['Opens with:', h('span.pr-o', OPENS[ref.kind] || 'Unknown application', button('Change...', () => openWith({ node: { ...node, ...ref, name, path: node.path }, choose: true, parent: W })))], '-',
      ['Location:', node.path ? fs.toWin(fs.parent(node.path)) : 'Inside a compressed folder'], ['Size:', `${big(m.size)} (${comma(m.size)} bytes)`], ['Size on disk:', `${big(onDisk(m.size))} (${comma(onDisk(m.size))} bytes)`], '-', ['Created:', stampOf(made)], ['Modified:', stampOf(ref.t)], ['Accessed:', fmt(now(), 'l, F d, Y')], ref.from && ['Origin:', fs.toWin(ref.from)], '-', ['Attributes:', h('span.pr-a', ck('ro', 'Read-only'), ck('hidden', 'Hidden'))]]));
  function summary() {
    if (ref.kind === 'song') { const q = name.replace(/\.\w+$/, '').split(' - '), t = q.length > 1 ? q.slice(1).join(' - ') : q[0], by = q.length > 1 ? q[0] : 'Unknown Artist', s = Math.round(ref.size * 8 / 128000); return h('div', h('b', 'Music'), grid([['Artist:', by], ['Album Title:', /Paper Satellites/i.test(by) ? 'Static Weather' : by === 'Unknown Artist' ? '' : 'mp3s off the internet'], ['Title:', t], ['Year:', /Paper Satellites/i.test(by) ? '2003' : '2004'], ['Genre:', 'Other']]), h('b', 'Audio'), grid([['Duration:', `0:${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`], ['Bit Rate:', '128kbps'], ['Channels:', '2 (stereo)'], ['Audio sample rate:', '44 kHz'], ['Protected:', 'No']])); }
    const w = h('span', '...'), hh = h('span', '...'), src = ref.data || (ref.src && asset(ref.src)), pv = src && h('img.pr-pv', { src, alt: '', onload: () => { w.textContent = pv.naturalWidth + ' pixels'; hh.textContent = pv.naturalHeight + ' pixels'; } }); if (!src) w.textContent = hh.textContent = '0 pixels';
    return h('div', h('b', 'Image'), grid([['Width:', w], ['Height:', hh], ['Horizontal Resolution:', '72 dpi'], ['Vertical Resolution:', '72 dpi'], ['Bit Depth:', '24'], ['Color:', 'sRGB']]), h('b', 'Preview'), h('div.pr-pw', pv || '(This picture is empty.)'));
  }
  async function apply() {
    if (A.name !== name && !fixed) {
      if (!A.name || /[\\/:*?"<>|]/.test(A.name)) { await msgbox({ title: 'Rename', icon: 'error', text: 'A file name cannot contain any of the following characters:\n\\ / : * ? " < > |', parent: W }); return false; }
      if (/\.\w+$/.test(name) && name.split('.').pop() !== A.name.split('.').pop() && await msgbox({ title: 'Rename', icon: 'warning', text: 'If you change a file name extension, the file may become unusable.\n\nAre you sure you want to change it?', buttons: ['Yes', 'No'], parent: W }) !== 0) { nm.value = A.name = name; return false; }
      if (!fs.rename(node.path, A.name)) { await msgbox({ title: 'Error Renaming File or Folder', icon: 'error', text: `Cannot rename ${name}: A file with the name you specified already exists. Specify a different file name.`, parent: W }); return false; }
      node = { ...node, path: fs.join(fs.parent(node.path), A.name), name: A.name };
    }
    const n = node.path && fs.get(node.path); if (n) { for (const k of ['ro', 'hidden']) { if (A[k]) n[k] = 1; else delete n[k]; } fs.touch(fs.parent(node.path)); } ap.disabled = true; W.setTitle((A.name || name) + ' Properties'); return true;
  }
  const T = tabs([['General', general], ...(['song', 'image', 'wallpaper'].includes(ref.kind) ? [['Summary', summary]] : [])]);
  const W = openWindow({ title: name + ' Properties', w: 367, h: 440, resizable: false, maximizable: false, minimizable: false, center: true, cls: 'dlg', escClose: true, app: 'props', content: h('div.pd', T.el, h('div.pd-b', button('OK', async () => { if (ap.disabled || await apply()) W.close(true); }), button('Cancel', () => W.close(true)), ap)) });
  W.$icon.remove(); W.el.querySelector('.pd-b button').focus(); return W;
}

function driveProps(d) {
  const C = d === 'C:', cap = C ? CAPACITY : d === 'D:' ? 24117248 : 0, used = C ? usedBytes() : cap, free = cap - used;
  const general = () => h('div', h('div.pr-n', icon(d === 'C:' ? 'drive-c' : d === 'D:' ? 'drive-d' : 'drive-a', 32), h('input.inp', { type: 'text', value: C ? 'PETES_BUILD' : d === 'D:' ? 'CWO90' : '', disabled: true })), h('hr'),
    grid([['Type:', C ? 'Local Disk' : d === 'D:' ? 'CD Drive' : '3½-Inch Floppy Disk'], ['File system:', C ? 'NTFS' : d === 'D:' ? 'CDFS' : 'Unknown']]), h('hr'),
    h('div.dr', h('i', { style: 'background:#00f' }), h('span', 'Used space:'), h('b', comma(used) + ' bytes'), h('b', big(used)), h('i', { style: 'background:#f0f' }), h('span', 'Free space:'), h('b', comma(free) + ' bytes'), h('b', big(free)), h('hr'), h('i'), h('span', 'Capacity:'), h('b', comma(cap) + ' bytes'), h('b', big(cap))),
    h('div.dr-p', h('div', { html: pie(cap ? used / cap : 0) }), h('div.dr-c', `Drive ${d[0]}`, C && button('Disk Cleanup', () => cleanup(W)))));
  const tools = () => h('div', h('fieldset', h('legend', 'Error-checking'), h('p', 'This option will check the volume for errors.'), h('div.r', button('Check Now...', () => checkDisk(W)))), h('fieldset', h('legend', 'Defragmentation'), h('p', 'This option will defragment files on the volume.'), h('div.r', button('Defragment Now...', () => launch('defrag')))), h('fieldset', h('legend', 'Backup'), h('p', 'This option will back up files on the volume.'), h('div.r', button('Backup Now...', () => msgbox({ title: 'Backup', icon: 'info', text: `Your files will need ${comma(Math.ceil(used / 1457664))} floppy disks.\n\nPlease insert disk 1.`, buttons: ['Cancel'], parent: W })))));
  const T = tabs([['General', general], ...(C ? [['Tools', tools]] : [])]);
  const W = openWindow({ title: `${C ? 'Local Disk' : d === 'D:' ? 'CWO90' : '3½ Floppy'} (${d}) Properties`, w: 367, h: 440, resizable: false, maximizable: false, minimizable: false, center: true, cls: 'dlg', escClose: true, app: 'props', content: h('div.pd', T.el, h('div.pd-b', button('OK', () => W.close(true)), button('Cancel', () => W.close(true)))) });
  W.$icon.remove(); return W;
}
function pie(f) { // used share → the two-tone 3D pie
  const cx = 90, cy = 34, rx = 78, ry = 28, dp = 12, a = -Math.PI * 2 * f, at = t => `${(cx + rx * Math.cos(t)).toFixed(1)} ${(cy + ry * Math.sin(t)).toFixed(1)}`, U = '#0000ff', F = '#ff00ff', L = .3;
  if (f <= .001 || f >= .999) return `<svg width="180" height="80"><path d="M12 34v12a78 28 0 0 0 156 0V34" fill="${f > .5 ? '#000080' : '#800080'}" stroke="#000"/><ellipse cx="90" cy="34" rx="78" ry="28" fill="${f > .5 ? U : F}" stroke="#000"/></svg>`;
  const s = L, e = L + a, big2 = f > .5 ? 1 : 0; // the front rim shows free space except where the used slice faces us
  const rim = (p, q, c) => `<path d="M${at(p)}A${rx} ${ry} 0 0 1 ${at(q)}v${dp}A${rx} ${ry} 0 0 0 ${at(p).split(' ')[0]} ${(cy + ry * Math.sin(p) + dp).toFixed(1)}z" fill="${c}" stroke="#000"/>`;
  return `<svg width="180" height="80">${rim(0, L, '#000080')}${rim(L, Math.PI, '#800080')}<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${F}" stroke="#000"/><path d="M${cx} ${cy}L${at(s)}A${rx} ${ry} 0 ${big2} 0 ${at(e)}z" fill="${U}" stroke="#000"/></svg>`;
}
function cleanup(parent) {
  const bin = () => measure(fs.get('/Recycle Bin')).size;
  const L = [{ t: 'Downloaded Program Files', s: 0, d: 'Downloaded Program Files are ActiveX controls and Java applets downloaded automatically from the Internet. Nobody remembers saying yes to them.' }, { t: 'Temporary Internet Files', s: 1843 * 1024, on: 1, d: 'The Temporary Internet Files folder contains Web pages stored on your hard disk for quick viewing.' }, { t: 'Recycle Bin', get s() { return bin(); }, on: 1, bin: 1, d: 'The Recycle Bin contains files you have deleted from your computer. These files are not permanently removed until you empty the Recycle Bin.' }, { t: 'CompuHut Demo Videos', s: 41 * 1048576, d: 'Three videos of a family being delighted by a scanner. They play on a loop if you leave the computer alone.' }];
  if (store.get('clean.demo')) L.pop(); const tot = h('b'), desc = h('div', L[1].d), sum = () => { tot.textContent = fs.sizeText(L.filter(x => x.on).reduce((a, x) => a + x.s, 0)); };
  const W = openWindow({ title: 'Disk Cleanup for (C:)', icon: 'drive-c', w: 350, modal: parent, center: true, minimizable: false, escClose: true, content: h('div.fo', h('p', 'You can use Disk Cleanup to free up space on (C:).'), h('b', 'Files to delete:'), h('div.sunken.dc', L.map(x => h('label', { onclick: () => { desc.textContent = x.d; } }, h('input', { type: 'checkbox', checked: !!x.on, onchange: e => { x.on = e.target.checked; sum(); } }), h('span', x.t), h('em', fs.sizeText(x.s))))), h('p', 'Total amount of disk space you gain: ', tot), h('fieldset', { style: 'min-height:74px' }, h('legend', 'Description'), desc),
    h('div.ab-b', button('OK', async () => { if (!L.some(x => x.on)) return W.close(); if (await msgbox({ title: 'Disk Cleanup for (C:)', icon: 'question', text: 'Are you sure you want to perform these actions?', buttons: ['Yes', 'No'], parent: W }) !== 0) return; if (L.find(x => x.bin).on && bin()) { fs.empty(); sound.play('recycle'); } const v = L.find(x => /Demo/.test(x.t)); if (v && v.on) store.set('clean.demo', 1); W.close(); }), button('Cancel', () => W.close()))) }); sum(); return W;
}
function checkDisk(parent) {
  const bar = h('i'), say = h('p', 'This will check the disk for errors. It is mostly fine.'); let t = 0;
  const go = button('Start', () => { go.disabled = true; let n = 0; t = setInterval(() => { n += 2; bar.style.width = n + '%'; say.textContent = `Phase ${Math.min(3, Math.floor(n / 34) + 1)} of 3 - ${['Checking files', 'Checking folders', 'Checking on Pete\'s soldering'][Math.min(2, Math.floor(n / 34))]}...`; if (n >= 100) { clearInterval(t); t = 0; W.close(); msgbox({ title: 'Checking Disk Local Disk (C:)', icon: 'info', text: 'Disk Check Complete\n\n78,148,160 KB total disk space.\n0 KB in bad sectors.\n1 thumbprint.', parent }); } }, 60); });
  const W = openWindow({ title: 'Checking Disk Local Disk (C:)', w: 330, modal: parent, minimizable: false, cls: 'dlg', escClose: true, onClosed: () => clearInterval(t), content: h('div.fo', say, h('div.pbar', bar), h('div.ab-b', go, button('Cancel', () => W.close()))) }); W.$icon.remove(); go.focus();
}

// ── Open With ────────────────────────────────────────────────────────────────
function guts(n) { // what a program looks like in Notepad
  let s = Math.floor(hash(n.name) * 4294967296) >>> 0; const r = () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0; return s / 4294967296; };
  const ch = 'ÿþ‹ìƒÄ‰ÈÀuèÐ¤…÷ÆÇ‡éŠ¼½¾†‚ƒÌÍÎÏ»¿¡¢£¥¦§¨©ª«¬®°±²³´µ¶·¸¹º@$^`~|{}][<>?=+*%#!'; const words = /kernel/i.test(n.name) ? ['GetTickCount', 'CreateProcessA', 'GetLastError', 'GetLastWord', 'HeapAlloc', 'Sleep', 'SleepEx', 'WakeUp', 'WakeUpPlease', 'Beep'] : /shell/i.test(n.name) ? ['ShellExecuteA', 'SHBrowseForFolder', 'DragAcceptFiles', 'DragFinish', 'ExtractIconA', 'RestoreIconA', 'SorryA'] : ['__vbaFreeVar', '__vbaStrCopy', '__vbaOnError', '__vbaOnErrorShrug', 'MSVBVM60.DLL', 'rtcMsgBox', 'rtcBeep'];
  let o = `MZ${String.fromCharCode(144)}   \u0003   \u0004   ÿÿ  ¸       @                                   Ø   \u000e\u001fº\u000e ´\tÍ!¸\u0001LÍ!This program cannot be run in DOS mode.\n\n$       `;
  for (let i = 0; i < 2600; i++) { const x = r(); o += x < .2 ? ' ' : x < .205 ? '\n' : x < .2115 ? ` ${words[Math.floor(r() * words.length)]} ` : ch[Math.floor(r() * ch.length)]; } return o + '\n\n\nif you can read this you opened the wrong thing. close it, its fine. -pete\n';
}
const text = n => n.text ?? n.html ?? (n.data ? n.data.slice(0, 6000) : n.url ? `[InternetShortcut]\nURL=${n.url}\n` : guts(n));
function runWith(id, n) {
  if (id === 'notepad') return launch('notepad', ['text', 'log', 'html'].includes(n.kind) ? { path: n.path, name: n.name, text: text(n) } : { name: n.name, text: text(n) });
  if (id === 'viewer') return launch('viewer', { path: n.path, node: n }); if (id === 'paint') return launch('paint', { path: n.path, node: n });
  if (id === 'browser') return launch('browser', { url: n.url || 'about:blank', html: n.url ? undefined : n.html || `<title>${n.name}</title><pre>${text(n).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>`, fileName: n.name });
  if (id === 'player') return n.song || n.audio ? launch('player', { files: [{ name: n.name, song: n.song, audio: n.audio }], start: 0 }) : msgbox({ title: 'Tunamp', icon: 'error', text: `${n.name} is not a song. Tunamp listened to it anyway. It is mostly a hum.` });
  return launch(id);
}
/** openWith({node}) — "Casement cannot open this file". */
export function openWith({ node: n, choose = false, parent } = {}) {
  if (!n) return null; const ext = (n.name.match(/\.(\w+)$/) || [, ''])[1].toLowerCase(), set = store.get('assoc', {})[ext]; if (set && !choose) return runWith(set, n); if (choose) return pick();
  let how = 'list'; const R = (v, t) => h('label.wz-opt', h('input', { type: 'radio', name: 'ow', checked: how === v, onchange: () => { how = v; } }), t);
  const W = openWindow({ title: 'Casement', w: 396, center: true, minimizable: false, cls: 'dlg', escClose: true, app: 'openwith', content: h('div.fo', h('div.mb-row', icon('dlg-error', 32), h('div', h('p', 'Casement cannot open this file:'), h('p.ow-f', h('span', 'File:'), icon(fs.iconOf(n), 16), h('b', n.name)))), h('p', 'To open this file, Casement needs to know what program created it. Casement can go online to look it up automatically, or you can manually select from a list of programs on your computer.'), h('p', h('b', 'What do you want to do?')), R('web', 'Use the Web service to find the appropriate program'), R('list', 'Select the program from a list'), h('div.ab-b', button('OK', () => { W.close(); how === 'web' ? launch('browser', { url: 'http://www.pigeonsearch.com/search?q=' + encodeURIComponent('.' + (ext || 'unknown') + ' file') }) : pick(); }), button('Cancel', () => W.close()))) });
  W.$icon.remove(); W.el.querySelector('.ab-b button').focus(); sound.play('error'); return W;
  function pick() {
    const list = [['notepad', 'Notepad', 'notepad'], ['viewer', 'Casement Picture and Fax Viewer', 'file-image'], ['paint', 'Paint', 'paint'], ['browser', 'Internet Wanderer', 'browser'], ...installedList().filter(p => p.id === 'player').map(p => [p.id, p.name, p.icon])]; let cur = set || 'notepad';
    const box = h('div.sunken.ow-l', { tabindex: 0 }, h('div.ow-g', 'Recommended Programs:'), list.slice(0, 1).map(row), h('div.ow-g', 'Other Programs:'), list.slice(1).map(row)), always = h('input', { type: 'checkbox', checked: !!set });
    function row([id, name, ic]) { return h('div.ow-r' + (id === cur ? '.on' : ''), { 'data-id': id, onclick: e => { cur = id; box.querySelectorAll('.on').forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); }, ondblclick: go }, icon(ic, 16), h('span', name)); }
    function go() { const a = { ...store.get('assoc', {}) }; if (ext) { if (always.checked) a[ext] = cur; else delete a[ext]; store.set('assoc', a); } L.close(); runWith(cur, n); }
    box.addEventListener('keydown', e => { const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (d) { e.preventDefault(); box.querySelectorAll('.ow-r')[clamp(list.findIndex(x => x[0] === cur) + d, 0, list.length - 1)].click(); } else if (e.key === 'Enter') go(); });
    const L = openWindow({ title: 'Open With', w: 380, center: true, modal: parent, minimizable: false, cls: 'dlg', escClose: true, app: 'openwith', content: h('div.fo', h('div.mb-row', icon(fs.iconOf(n), 32), h('div', h('p', 'Choose the program you want to use to open this file:'), h('p', 'File: ', h('b', n.name)))), h('fieldset', h('legend', 'Programs'), box, ext && !['txt', 'mp3', 'jpg', 'url'].includes(ext) && !OPENS[n.kind] ? h('label', { style: 'display:block;margin-top:7px' }, always, 'Always use the selected program to open this kind of file') : null), h('div.ow-w', 'If the program you want is not in the list or on your computer, you can ', h('a', { onclick: () => { L.close(); launch('browser', { url: 'http://www.filebarn.com/' }); } }, 'look for the appropriate program on the Web'), '.'), h('div.ab-b', button('OK', go), button('Cancel', () => L.close()))) });
    L.$icon.remove(); box.focus(); return L;
  }
}
