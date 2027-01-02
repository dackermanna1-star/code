// Tunamp 5 — plays the songs in js/data/songs.js. One window, three drawers (player, equalizer, playlist), skinnable.
import { h, clamp } from '../core/dom.js';
import { store } from '../core/store.js';
import { bus } from '../core/bus.js';
import { fs } from '../core/fs.js';
import { deck, loadSongs, songInfo, EQ_HZ } from '../core/tunes.js';
import { openWindow, drag, pt } from '../shell/wm.js';
import { showMenu } from '../shell/menus.js';
import { msgbox, fileDialog } from '../shell/dialogs.js';
import { launch } from './registry.js';

export const SKINS = { classic: 'Base Tuna', brushed: 'Brushed Steel', walnut: 'Grandpa\'s Hi-Fi', nuclear: 'Nuclear Waste', bubblegum: 'Bubblegum', satellites: 'Paper Satellites (official)', grim: 'Frostbitten', goldfish: 'Goldfish', cow: 'Moo' };
const FREE = ['classic', 'brushed', 'walnut'];
const PRESETS = { Flat: [0, 0, 0, 0, 0, 0, 0, 0], Rock: [6, 4, -1, -3, -1, 3, 6, 7], 'Bass Boost': [10, 8, 4, 0, 0, 0, 0, 0], 'Too Much Bass': [12, 12, 9, 3, -2, -4, -4, -3], Techno: [7, 5, 0, -3, -2, 1, 6, 7], 'Mom\'s Car': [-6, 2, 6, 5, 3, -2, -8, -11], 'AM Radio': [-12, -12, -4, 5, 7, 3, -8, -12], Laptop: [4, 5, 3, 0, 0, 1, 2, 2] };
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };
let P = null; // one player at a time

export function openPlayer(o = {}) {
  if (P && !P.win.closed) { P.win.show(); if (o.files) P.load(o.files, o.start || 0); if (o.skin) P.skin(o.skin); return P.win; }
  const st = { vol: .8, shuffle: false, repeat: false, eqOn: true, eq: PRESETS.Laptop, showEq: false, showPl: true, viz: 0, remain: false, ...store.get('player', {}) };
  const save = () => store.set('player', st);
  const shelf = () => fs.list('/My Documents/My Music').filter(f => f.kind === 'song' || f.kind === 'audio').map(f => ({ name: f.name, song: f.song, audio: f.audio }));
  let list = store.get('player.list', null) || shelf(), cur = -1, D = null, sel = 0, token = 0, raf = 0, last = 0, vis = true, order = [];
  const nameOf = t => { const i = songInfo(t.song || t.audio); return i && i.artist !== 'MIDI' ? `${i.artist} - ${i.title}` : t.name.replace(/\.\w{2,4}$/, '').replace(/_/g, ' '); };
  const lenOf = t => { const i = songInfo(t.song || t.audio); return i ? i.len : /^fx:/.test(t.audio || '') ? 2 : 0; };

  // ── pieces ──
  const led = h('canvas.ta-led', { width: 132, height: 36, title: 'Click: elapsed or remaining time', onclick: () => { st.remain = !st.remain; save(); time(); } }), viz = h('canvas.ta-viz', { width: 152, height: 32, title: 'Click to change the visualization', onclick: () => { st.viz = (st.viz + 1) % 3; save(); draw(true); } });
  const mq = h('span'), song = h('div.ta-song', mq), info = h('div.ta-info', h('b', '---'), ' kbps ', h('b', '44'), ' kHz ', h('span.ta-st', 'stereo'));
  const range = (cls, label, v, fn, end) => h('input.' + cls, { type: 'range', min: 0, max: 1000, value: v, 'aria-label': label, title: label, oninput: e => fn(Number(e.target.value) / 1000), onchange: e => end && end(Number(e.target.value) / 1000) });
  let seeking = false; const seek = range('ta-seek', 'Seek', 0, v => { seeking = true; if (D) say(`SEEK TO: ${mmss(v * D.len)}/${mmss(D.len)} (${Math.round(v * 100)}%)`); }, v => { seeking = false; if (D) { D.seek(v * D.len); time(); } });
  const vol = range('ta-vol', 'Volume', st.vol * 1000, v => { st.vol = v; D && D.setVol(v); say(`VOLUME: ${Math.round(v * 100)}%`); save(); });
  const B = (g, label, fn, cls = '') => h('button.ta-b' + cls, { type: 'button', title: label, 'aria-label': label, onclick: fn }, h('i.g-' + g));
  const tog = (t, label, on, fn) => { const b = h('button.ta-t' + (on ? '.on' : ''), { type: 'button', title: label, 'aria-pressed': String(on), onclick: () => { const v = fn(); b.classList.toggle('on', v); b.setAttribute('aria-pressed', String(v)); save(); } }, t); return b; };
  const plist = h('div.ta-list', { tabindex: 0 }), ptime = h('span.ta-pt');
  const eqIn = EQ_HZ.map((f, i) => h('label.ta-eqb', h('input', { type: 'range', min: -12, max: 12, step: 1, value: st.eq[i], 'aria-label': f + ' hertz', oninput: e => { st.eq = [...st.eq]; st.eq[i] = Number(e.target.value); applyEq(); curve(); say(`EQ: ${f >= 1000 ? f / 1000 + 'K' : f} HZ: ${st.eq[i] > 0 ? '+' : ''}${st.eq[i]}.0 DB`); } }), h('span', f >= 1000 ? f / 1000 + 'K' : f)));
  const cv = h('canvas.ta-curve', { width: 108, height: 20 });
  const applyEq = () => { D && D.setEq && D.setEq(st.eqOn ? st.eq : PRESETS.Flat); save(); };
  const curve = () => { const g = cv.getContext('2d'); g.clearRect(0, 0, 108, 20); g.strokeStyle = css('--ta-lit'); g.beginPath(); for (let x = 0; x < 108; x++) { const p = x / 107 * (EQ_HZ.length - 1), i = Math.min(EQ_HZ.length - 2, Math.floor(p)), f = (1 - Math.cos((p - i) * Math.PI)) / 2; const v = st.eq[i] * (1 - f) + st.eq[i + 1] * f; g.lineTo(x, 10 - v * .75); } g.stroke(); };
  const eqBox = h('div.ta-eq', h('div.ta-h', h('i'), 'TUNAMP EQUALIZER', h('i')), h('div.ta-eqr', h('div.ta-eqs', tog('ON', 'Equalizer on/off', st.eqOn, () => { st.eqOn = !st.eqOn; applyEq(); return st.eqOn; }), h('button.ta-t', { type: 'button', onclick: e => menuAt(e, Object.keys(PRESETS).map(k => ({ text: k.replace(/&/g, '&&'), run: () => { st.eq = [...PRESETS[k]]; eqIn.forEach((l, i) => { l.firstChild.value = st.eq[i]; }); applyEq(); curve(); } }))) }, 'PRESETS'), cv), h('div.ta-eqbs', eqIn)));
  const plBox = h('div.ta-pl', h('div.ta-h', h('i'), 'TUNAMP PLAYLIST', h('i')), plist, h('div.ta-plb', h('button.ta-t', { type: 'button', onclick: e => menuAt(e, [{ text: 'Add &File...', run: add }, { text: 'Add everything in My &Music', run: () => { const have = new Set(list.map(x => x.name)); list.push(...shelf().filter(x => !have.has(x.name))); changed(); } }]) }, '+ ADD'), h('button.ta-t', { type: 'button', onclick: () => remove(sel) }, '- REM'), h('button.ta-t', { type: 'button', onclick: e => menuAt(e, [{ text: 'Sort by &title', run: () => { const c = list[cur]; list.sort((a, b) => nameOf(a).localeCompare(nameOf(b))); cur = list.indexOf(c); changed(); } }, { text: '&Randomize', run: () => { const c = list[cur]; for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } cur = list.indexOf(c); changed(); } }, '-', { text: '&Clear playlist', run: () => { stop(); list = []; cur = -1; changed(); } }]) }, 'MISC'), h('span', { style: 'flex:1' }), ptime));
  const tEq = tog('EQ', 'Show or hide the equalizer', st.showEq, () => { st.showEq = !st.showEq; panels(); return st.showEq; }), tPl = tog('PL', 'Show or hide the playlist', st.showPl, () => { st.showPl = !st.showPl; panels(); return st.showPl; });
  const ui = h('div.ta', { oncontextmenu: e => { e.preventDefault(); e.stopPropagation(); menuAt(e, menu()); } },
    h('div.ta-main', h('div.ta-scr', h('div.ta-left', led, viz), h('div.ta-right', song, info, h('div.ta-vr', vol, tEq, tPl))), seek,
      h('div.ta-ctl', B('prev', 'Previous', () => step(-1)), B('play', 'Play', play), B('pause', 'Pause', pause), B('stop', 'Stop', stop), B('next', 'Next', () => step(1)), B('eject', 'Open file', eject), h('span', { style: 'flex:1' }), tog('SHUFFLE', 'Shuffle', st.shuffle, () => { order = []; return (st.shuffle = !st.shuffle); }), tog('↻', 'Repeat', st.repeat, () => (st.repeat = !st.repeat)), h('button.ta-tuna', { type: 'button', title: 'It really dries the llama\'s mouth out', onclick: () => launch('browser', { url: 'http://www.tunamp.com/' }) }))),
    eqBox, plBox);
  const W = openWindow({ app: 'player', cls: 'tunamp', title: 'Tunamp', icon: 'player', w: 352, resizable: false, maximizable: false, content: ui, onVisible: v => { vis = v; v && loop(); }, onClosed: () => { kill(); cancelAnimationFrame(raf); playing(false); P = null; } });
  const css = v => getComputedStyle(W.el).getPropertyValue(v).trim() || '#0f0';
  const menuAt = (e, items) => { const p = pt(e); showMenu(items, p.x, p.y); };
  const panels = () => { eqBox.style.display = st.showEq ? '' : 'none'; plBox.style.display = st.showPl ? '' : 'none'; if (st.showEq) curve(); };
  function playing(on) { window.__playing = on; W.el.classList.toggle('playing', on); bus.emit('nowplaying', on && list[cur] ? nameOf(list[cur]) : null); }
  let sayT = 0; function say(t) { mq.textContent = t; mq.classList.remove('run'); clearTimeout(sayT); sayT = setTimeout(title, 1400); }
  function title() {
    const t = list[cur]; const s = t ? `${cur + 1}. ${nameOf(t)} (${mmss(lenOf(t)).replace(/^0/, '')})` : 'Tunamp 5.04 *** 100% dolphin safe ***'; mq.textContent = s; mq.classList.toggle('run', s.length > 30 && !!(D && D.playing)); if (s.length > 30) { mq.textContent = `${s} *** ${s} *** `; mq.style.animationDuration = s.length * .22 + 's'; }
    W.setTitle(t ? `${cur + 1}. ${nameOf(t)} - Tunamp` : 'Tunamp'); info.firstChild.textContent = !t ? '---' : /\.wav$/i.test(t.name) ? '705' : String([128, 128, 192, 160, 128, 96][t.name.length % 6]);
  }
  function rows() {
    sel = clamp(sel, 0, Math.max(0, list.length - 1)); plist.replaceChildren(...list.map((t, i) => h('div' + (i === cur ? '.cur' : '') + (i === sel ? '.sel' : ''), { onclick: () => { sel = i; rows(); }, ondblclick: () => start(i) }, h('span', `${i + 1}. ${nameOf(t)}`), h('span', mmss(lenOf(t)).replace(/^0/, '')))));
    if (!list.length) plist.append(h('p', 'Nothing here. Press + ADD, or go find some music.')); const tot = list.reduce((a, t) => a + lenOf(t), 0); ptime.textContent = `${list.length} song${list.length === 1 ? '' : 's'} / ${mmss(tot)}`; plist.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
  }
  const changed = () => { store.set('player.list', list); order = []; rows(); title(); };
  function remove(i) { if (!list[i]) return; if (i === cur) stop(); list.splice(i, 1); if (cur >= i) cur--; changed(); }
  async function add() { const r = await fileDialog({ mode: 'open', title: 'Add file(s) to playlist', dir: '/My Documents/My Music', filter: n => n.type === 'dir' || n.kind === 'song' || n.kind === 'audio', types: 'All supported types (*.mp3;*.wav)', parent: W }); if (!r) return; const n = fs.get(r.path); if (!n || !(n.song || n.audio)) { msgbox({ title: 'Tunamp', icon: 'error', text: 'Tunamp cannot play that. It is not a song. It is not even close to a song.', parent: W }); return; } list.push({ name: n.name || r.path.split('/').pop(), song: n.song, audio: n.audio }); changed(); return true; }
  async function eject() { if (await add()) start(list.length - 1); }
  function kill() { token++; if (D) { D.close ? D.close() : D.stop(); D = null; } }
  async function start(i) {
    if (!list[i]) return; kill(); const my = token; cur = sel = i; rows(); title(); time(); await loadSongs(); const d = await deck(list[i].song || list[i].audio, { vol: st.vol, analyse: true, eq: st.eqOn ? st.eq : PRESETS.Flat, onend: () => { if (my === token) ended(); } });
    if (my !== token) { d && d.close && d.close(); return; } if (!d) { msgbox({ title: 'Tunamp', icon: 'error', text: `Error opening ${list[i].name}\n\nThe file may be damaged. Or the sound card is. Or it is a ham radio again.`, parent: W }); return; }
    D = d; D.play(); playing(true); title(); loop();
  }
  function ended() { playing(false); if (st.shuffle || cur < list.length - 1 || st.repeat) step(1, true); else { stop(); } }
  function play() { if (D && !D.playing) { D.play(); playing(true); title(); loop(); } else if (D) { D.seek(0); } else start(cur >= 0 ? cur : sel); }
  function pause() { if (!D || !D.pause) return; if (D.playing) { D.pause(); playing(false); title(); draw(true); } else play(); }
  function stop() { if (D) { D.stop(); playing(false); } seek.value = 0; time(); title(); draw(true); }
  function step(d, auto) {
    if (!list.length) return; let n; if (st.shuffle && list.length > 1) { if (!order.length) order = list.map((_, i) => i).filter(i => i !== cur).sort(() => Math.random() - .5); n = order.pop(); } else n = cur + d;
    if (n >= list.length) { if (!st.repeat && auto) return stop(); n = 0; } if (n < 0) n = list.length - 1; const on = auto || (D && D.playing); if (on) start(n); else { kill(); cur = sel = n; rows(); title(); time(); }
  }
  // ── drawing ──
  function time() {
    const g = led.getContext('2d'); const on = css('--ta-lit'), off = css('--ta-dim'); g.clearRect(0, 0, 132, 36); let t = D ? D.pos() : 0; const neg = st.remain && D; if (neg) t = D.len - t; const s = D || cur >= 0 ? mmss(Math.max(0, t)).replace(':', '') : '';
    const dig = (c, x) => { const S = { a: [3, 0, 14, 3], b: [16, 2, 3, 13], c: [16, 17, 3, 13], d: [3, 29, 14, 3], e: [1, 17, 3, 13], f: [1, 2, 3, 13], g: [3, 14.500, 14, 3] }; for (const k in S) { g.fillStyle = (SEG[c] || '').includes(k) ? on : off; g.fillRect(x + S[k][0], 2 + S[k][1], S[k][2], S[k][3]); } }; g.fillStyle = neg ? on : off; g.fillRect(2, 16.500, 11, 3);
    for (let i = 0; i < 4; i++) dig(s[i], 16 + i * 25 + (i > 1 ? 11 : 0)); g.fillStyle = s ? on : off; g.fillRect(69, 11, 4, 4); g.fillRect(69, 23, 4, 4);
  }
  const fft = new Uint8Array(512), wav = new Uint8Array(512), lev = new Float32Array(19), pk = new Float32Array(19);
  function draw(force) {
    const g = viz.getContext('2d'), w = 152, H = 32; g.clearRect(0, 0, w, H); if (st.viz === 2) return; const on = css('--ta-lit'), hot = css('--ta-hot'), an = D && D.analyser; if (an && D.playing) { st.viz ? an.getByteTimeDomainData(wav) : an.getByteFrequencyData(fft); }
    if (st.viz === 1) { g.strokeStyle = on; g.lineWidth = 2; g.beginPath(); for (let x = 0; x < w; x += 2) { const v = an && D.playing ? (wav[x * 3] - 128) / 128 : 0; g.lineTo(x, H / 2 + clamp(v * 42, -15, 15)); } g.stroke(); return; }
    for (let i = 0; i < 19; i++) { const a = Math.floor(1.6 * 1.33 ** i), b = Math.max(a + 1, Math.floor(1.6 * 1.33 ** (i + 1))); let m = 0; if (an && D.playing) for (let k = a; k < Math.min(b, 512); k++) m = Math.max(m, fft[k]); const v = clamp((m - 70 + i * 2) / 165, 0, 1) * H; lev[i] = force ? 0 : Math.max(v, lev[i] - 2.600); pk[i] = force ? 0 : lev[i] >= pk[i] ? lev[i] + .01 : pk[i] - .55; for (let y = 0; y < lev[i]; y += 2) { g.fillStyle = y > H * .7 ? hot : on; g.globalAlpha = .45 + .55 * (y / H); g.fillRect(i * 8, H - 2 - y, 6, 1.500); } g.globalAlpha = 1; if (pk[i] > 1) { g.fillStyle = '#c8d0d8'; g.fillRect(i * 8, H - 2 - pk[i], 6, 1); } }
  }
  let lastSec = -1; function loop() { cancelAnimationFrame(raf); const f = t => { if (!D || !D.playing || !vis) return; raf = requestAnimationFrame(f); if (t - last < 32) return; last = t; draw(); const p = D.pos(); if (Math.floor(p) !== lastSec) { lastSec = Math.floor(p); time(); if (!seeking) seek.value = p / D.len * 1000; } }; raf = requestAnimationFrame(f); }
  // ── menu, keys, skins ──
  const have = () => [...new Set([...FREE, ...store.get('player.skins', [])])].filter(k => SKINS[k]);
  const skin = id => { if (!SKINS[id]) id = 'classic'; if (!have().includes(id)) store.set('player.skins', [...store.get('player.skins', []), id]); store.set('player.skin', id); W.el.dataset.skin = id; time(); draw(true); curve(); };
  const menu = () => [{ text: 'Tunamp', bold: true, run: about }, '-', { text: '&Play file...', run: eject }, { text: '&Equalizer', checked: st.showEq, run: () => tEq.click() }, { text: 'Play&list', checked: st.showPl, run: () => tPl.click() }, { text: '&Skins', sub: [...have().map(k => ({ text: SKINS[k].replace(/&/g, '&&'), radio: true, checked: store.get('player.skin', 'classic') === k, run: () => skin(k) })), '-', { text: '<< Get more skins! >>', run: () => launch('browser', { url: 'http://www.tunamp.com/skins' }) }] }, { text: '&Visualization', sub: ['Spectrum analyzer', 'Oscilloscope', 'Off'].map((t, i) => ({ text: t, radio: true, checked: st.viz === i, run: () => { st.viz = i; save(); draw(true); } })) }, '-', { text: 'E&xit', run: () => W.close() }];
  const about = () => msgbox({ title: 'About Tunamp', icon: 'info', text: 'Tunamp 5.04\nCopyright (c) 1997-2004 Nullfish, Inc.\n\nNo dolphins were harmed in the decoding of this MP3.\n\nIt really dries the llama\'s mouth out.', parent: W });
  W.el.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' && /Arrow/.test(e.key)) return; const K = { z: () => step(-1), x: play, c: pause, v: stop, b: () => step(1), l: eject, s: () => ui.querySelectorAll('.ta-ctl .ta-t')[0].click(), r: () => ui.querySelectorAll('.ta-ctl .ta-t')[1].click(), ArrowDown: () => { sel++; rows(); }, ArrowUp: () => { sel--; rows(); }, Enter: () => e.target.tagName !== 'BUTTON' && start(sel), Delete: () => remove(sel), ArrowLeft: () => D && D.seek(D.pos() - 5), ArrowRight: () => D && D.seek(D.pos() + 5), ' ': () => e.target.tagName !== 'BUTTON' && pause() }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (K && !e.metaKey && !e.ctrlKey && !e.altKey) { if (!(e.target.tagName === 'BUTTON' && /^( |Enter)$/.test(e.key))) e.preventDefault(); K(); }
  });
  P = { win: W, skin, load(files, i) { list = files.filter(f => f.song || f.audio); changed(); start(i); } };
  panels(); skin(o.skin || store.get('player.skin', 'classic')); loadSongs().then(() => { rows(); title(); }); rows(); title(); time();
  if (o.files) P.load(o.files, o.start || 0); return W;
}
