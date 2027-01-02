// Dial-up Networking: the Connect dialog, the handshake, and the connection status window.
import { h } from '../core/dom.js';
import { store } from '../core/store.js';
import { icon } from '../core/icons.js';
import { bus } from '../core/bus.js';
import { sound, modem } from '../core/sound.js';
import { openWindow } from '../shell/wm.js';
import { button, msgbox } from '../shell/dialogs.js';
import { net } from '../net/connection.js';
import { launch } from './registry.js';
let win = null, stat = null;
const SPLASH = '<svg viewBox="0 0 330 82" width="100%" height="82" preserveAspectRatio="none" style="display:block"><defs><linearGradient id="cwg" x1="0" x2="1"><stop offset="0" stop-color="#0a2a6b"/><stop offset=".6" stop-color="#1f67c9"/><stop offset="1" stop-color="#58b2f2"/></linearGradient></defs><rect width="330" height="82" fill="url(#cwg)"/><g fill="none" stroke="#9fd6ff" stroke-width="2" opacity=".55"><path d="M170 62q20-34 40 0t40 0 40 0 40 0"/><path d="M160 72q22-44 46 0t46 0 46 0 46 0" opacity=".6"/></g><text x="16" y="42" font-family="Trebuchet MS" font-weight="bold" font-style="italic" font-size="28" fill="#fff">CompuWave</text><text x="18" y="62" font-family="Verdana" font-size="11" fill="#bfe2ff">ONLINE 9.0 - ride it.</text></svg>';

export function openDialup(o = {}) {
  if (net.online && net.mode === 'dialup') return openStatus(); if (net.mode !== 'dialup') { net.connect(); return openStatus(); }
  if (win && !win.closed) { win.focus(); return win; }
  const u = store.get('user', { name: 'Owner' }); const user = h('input.inp', { type: 'text', value: (u.name || 'owner').toLowerCase().replace(/[^a-z0-9]+/g, '.') + '@compuwave.net', readOnly: true }), pw = h('input.inp', { type: 'password', value: '••••••••' }), num = h('select.inp', { onchange: () => store.set('dial.num', num.value) }, ['555-0142', '555-0188 (busier)', '1-800-555-0199 (please do not)'].map(n => h('option', { selected: store.get('dial.num') === n }, n))), st = h('div.du-log'), bar = h('i'), lights = ['HS', 'AA', 'CD', 'OH', 'RD', 'SD', 'TR', 'MR'].map(n => h('span', h('i'), n)), L = (n, on) => lights.find(x => x.textContent === n).classList.toggle('on', on);
  const auto = h('input', { type: 'checkbox', checked: store.get('dial.auto', true), onchange: () => store.set('dial.auto', auto.checked) }), quick = h('input', { type: 'checkbox', checked: store.get('dial.quick', false), onchange: () => store.set('dial.quick', quick.checked) });
  let M = null, timers = [], rd = 0; const stop = () => { M && M.stop(); M = null; timers.forEach(clearTimeout); timers = []; clearInterval(rd); };
  const form = h('div.du-form', h('label', 'User name:'), user, h('label', 'Password:'), pw, h('label', 'Dial:'), num, h('span'), h('label', auto, 'Redial automatically'), h('span'), h('label', quick, 'Short handshake (4 seconds of screaming instead of 13)'));
  const go = button('Dial', dial), can = button('Cancel', () => w.close()), prop = button('Properties', () => launch('control', { page: 'network' })), modemBox = h('div.du-modem', h('b', 'V.Everything 56K'), h('div.du-l', lights)), body = h('div.du', h('div', { html: SPLASH }), form, st, h('div.pbar', { style: 'display:none' }, bar), modemBox, h('div.mb-btns', { style: 'justify-content:flex-end' }, go, can, prop));
  const w = win = openWindow({ title: 'Connect CompuWave Online', icon: 'modem', w: 348, app: 'dialup', center: true, maximizable: false, onClosed: () => { stop(); win = null; if (!net.online && o.cancel) o.cancel(); }, content: body }); L('MR', true); L('TR', true); go.focus();
  function say(t) { st.textContent = t; }
  function dial() {
    stop(); form.classList.add('off'); go.disabled = true; body.querySelector('.pbar').style.display = ''; bar.style.width = '4%';
    if (/please do not/.test(num.value)) { say('Dialing 1-800-555-0199...'); M = modem(true); timers.push(setTimeout(() => { stop(); reset(); msgbox({ title: 'Error Connecting to CompuWave Online', icon: 'error', text: 'Error 678: A recorded voice answered. It said, "Please do not."', parent: w }); }, 3600)); return; }
    const busy = (store.get('dial.count', 0) > 0 && Math.random() < (/busier/.test(num.value) ? .55 : .07)); store.update('dial.count', n => n + 1, 0);
    M = modem(quick.checked); const k = M.marks, at = (s, f) => timers.push(setTimeout(f, s * 1000)); L('OH', true); say(`Dialing ${num.value.split(' ')[0]}...`); at(k[1], () => { say('Ringing...'); bar.style.width = '22%'; });
    if (busy) { at(k[2], () => { stop(); L('OH', false); say('The line is busy.'); if (auto.checked) { say('The line is busy. Redialing in 2 seconds...'); timers.push(setTimeout(dial, 2000)); } else { reset(); msgbox({ title: 'Error Connecting to CompuWave Online', icon: 'error', text: 'Error 676: The phone line is busy.\n\nIt is Friday night. Everybody is on.', parent: w }); } }); return; }
    at(k[2], () => { say('Waiting for the other modem to say something...'); L('CD', true); bar.style.width = '38%'; }); at(k[3], () => { say('Negotiating...'); L('HS', true); bar.style.width = '56%'; rd = setInterval(() => { L('RD', Math.random() < .6); L('SD', Math.random() < .5); }, 90); }); at((k[3] + k[4]) / 2, () => { bar.style.width = '74%'; say('Negotiating at 49,333 bps...'); });
    at(k[4], () => { say('Verifying user name and password...'); bar.style.width = '88%'; }); at(k[4] + .7, () => { say('Registering your computer on the network...'); bar.style.width = '96%'; }); at(k[4] + 1.3, () => { clearInterval(rd); net.connect(); sound.play('logon'); w.close(true); if (o.then) o.then(); else if (store.get('dial.home', true) && o.home !== false) { /* stay put */ } });
  }
  function reset() { form.classList.remove('off'); go.disabled = false; body.querySelector('.pbar').style.display = 'none'; say(''); ['OH', 'CD', 'HS', 'RD', 'SD'].forEach(n => L(n, false)); }
  if (o.dial) dial(); return w;
}
export function openStatus() {
  if (!net.online) return openDialup(); if (stat && !stat.closed) { stat.focus(); return stat; }
  const D = h('dd'), S = h('dd'), R = h('dd'); let sent = 0, rec = 0; const t = () => { if (!net.online) return stat && stat.close(true); const s = Math.floor((Date.now() - (net.since || Date.now())) / 1000), z = n => String(n).padStart(2, '0'); D.textContent = `${z(s / 3600 | 0)}:${z((s / 60 | 0) % 60)}:${z(s % 60)}`; sent += 40 + Math.random() * 300 | 0; rec = Math.max(rec, (net.bytes || 0)) + (Math.random() * 900 | 0); S.textContent = sent.toLocaleString(); R.textContent = rec.toLocaleString(); }; const id = setInterval(t, 1000), off = bus.on('net', t);
  stat = openWindow({ title: net.mode === 'dialup' ? 'CompuWave Online Status' : 'Local Area Connection Status', icon: 'net-on', w: 330, app: 'netstatus', center: true, maximizable: false, onClosed: () => { clearInterval(id); off(); stat = null; }, content: h('div', { style: 'padding:10px;display:flex;flex-direction:column' }, h('div.tabs', h('span.tab.on', 'General')), h('div.tabpane', h('fieldset', h('legend', 'Connection'), h('dl.kv', h('dt', 'Status:'), h('dd', 'Connected'), h('dt', 'Duration:'), D, h('dt', 'Speed:'), h('dd', net.mode === 'dialup' ? '49.3 Kbps' : net.mode === 'dsl' ? '1.5 Mbps' : 'yes'))), h('fieldset', h('legend', 'Activity'), h('div.nact', h('span', 'Sent', S), icon('network', 32), h('span', 'Received', R))), h('div.mb-btns', { style: 'justify-content:flex-start;margin-top:4px' }, button('Properties', () => launch('control', { page: 'network' })), net.mode === 'dialup' ? button('Disconnect', () => { net.disconnect(); sound.play('click'); }) : null)), h('div.mb-btns', { style: 'justify-content:flex-end;margin-top:9px' }, button('Close', () => stat.close()))) }); t(); return stat;
}
