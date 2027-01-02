// Power button → POST → boot logo → first-run setup or welcome screen → desktop. And the way back down.
import { h, sleep, asset } from '../core/dom.js';
import { store } from '../core/store.js';
import { sound, startAmbience, setSound, soundCfg, audio } from '../core/sound.js';
import { icon, iconUrl } from '../core/icons.js';
import { fs } from '../core/fs.js';
import { makeDisk } from '../data/disk.js';
import { net } from '../net/connection.js';
import { now, fmt } from '../core/clock.js';
import { windows } from './wm.js';
import { button } from './dialogs.js';

const stage = () => document.getElementById('stage');
const show = (...k) => { const s = stage(); s.style.display = 'block'; s.className = ''; s.replaceChildren(...k); return s; };
const hide = () => { const s = stage(); s.replaceChildren(); s.style.display = 'none'; };
export const PICS = ['daisy', 'pug', 'guitar', 'jellyfish', 'skateboard', 'pineapple', 'fox', 'cactus', 'motorbikes', 'mountain', 'turntable', 'balloon'].map(n => `assets/ui/user/${n}.jpg`);

// ── the room ──
const ROOM = `<svg viewBox="0 0 1200 750" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs><linearGradient id="wl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0e1a"/><stop offset="1" stop-color="#171a2b"/></linearGradient>
<linearGradient id="dk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2a20"/><stop offset=".08" stop-color="#2a1d16"/><stop offset="1" stop-color="#0e0907"/></linearGradient>
<linearGradient id="bz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b8676"/><stop offset=".5" stop-color="#6c6759"/><stop offset="1" stop-color="#3b382f"/></linearGradient>
<linearGradient id="bs" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#77725f"/><stop offset=".7" stop-color="#5b5748"/><stop offset="1" stop-color="#2f2c24"/></linearGradient>
<radialGradient id="gl" cx=".38" cy=".25" r=".95"><stop offset="0" stop-color="#2b3136"/><stop offset=".55" stop-color="#14181b"/><stop offset="1" stop-color="#07090a"/></radialGradient>
<radialGradient id="mn" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#9fb8e8" stop-opacity=".2"/><stop offset="1" stop-color="#9fb8e8" stop-opacity="0"/></radialGradient>
<linearGradient id="wd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16213f"/><stop offset="1" stop-color="#2a3a63"/></linearGradient>
<radialGradient id="pl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#6dff7c" stop-opacity=".95"/><stop offset=".35" stop-color="#35e04a" stop-opacity=".4"/><stop offset="1" stop-color="#35e04a" stop-opacity="0"/></radialGradient></defs>
<rect width="1200" height="750" fill="url(#wl)"/>
<g><rect x="70" y="40" width="250" height="300" fill="url(#wd)"/><circle cx="250" cy="110" r="26" fill="#e8eefc" opacity=".86"/><circle cx="250" cy="110" r="110" fill="url(#mn)"/><g fill="#dbe6ff"><circle cx="110" cy="90" r="1.500"/><circle cx="160" cy="160" r="1.200"/><circle cx="210" cy="70" r="1.400"/><circle cx="130" cy="220" r="1"/><circle cx="290" cy="200" r="1.500"/><circle cx="180" cy="110" r="1"/></g><path d="M70 300 q50-34 96-18 t86 6 68-14 V340 H70z" fill="#0b1122"/><g fill="#ffd98a"><rect x="110" y="312" width="5" height="6"/><rect x="226" y="306" width="5" height="6"/></g><path d="M70 40h250v300H70z M195 40v300 M70 190h250" fill="none" stroke="#2b2622" stroke-width="10"/><path d="M52 346h286v12H52z" fill="#2b2622"/><path d="M40 24c34 60 24 210 14 330h40c14-120 4-240-8-330zM350 24c-34 60-24 210-14 330h-40c-14-120-4-240 8-330z" fill="#241a2c"/></g>
<g transform="translate(860 64) rotate(-2)"><rect width="200" height="262" fill="#1e2434" stroke="#0e1119"/><circle cx="100" cy="98" r="52" fill="none" stroke="#55617f" stroke-width="2"/><ellipse cx="100" cy="98" rx="84" ry="20" fill="none" stroke="#55617f" stroke-width="2" transform="rotate(-18 100 98)"/><path d="M86 92l14-22 14 22-14 30z" fill="#55617f"/><text x="100" y="196" text-anchor="middle" font-family="Courier New" font-size="15" fill="#66728f">the paper satellites</text><text x="100" y="216" text-anchor="middle" font-family="Courier New" font-size="11" fill="#4b5570">static weather / fall 04</text></g>
<rect y="540" width="1200" height="210" fill="url(#dk)"/><path d="M0 540h1200" stroke="#5a4434" stroke-width="2"/>
<ellipse cx="560" cy="566" rx="300" ry="26" fill="#000" opacity=".5"/>
<path d="M455 520h210l20 34H435z" fill="url(#bz)"/><path d="M490 486h140v40H490z" fill="#4f4b3e"/>
<path d="M350 140q0-16 16-17h388q16 1 16 17v330q0 18-16 19H366q-16-1-16-19z" fill="url(#bz)"/><path d="M350 140q0-16 16-17h388q16 1 16 17" fill="none" stroke="#b7b19d" stroke-width="2" opacity=".6"/>
<g id="crtg"><path id="scr" d="M384 160q176-11 352 0 9 140 0 272-176 11-352 0-9-132 0-272z" fill="url(#gl)" stroke="#1a1813" stroke-width="5"/></g><path d="M402 172q110-9 210-6-120 50-196 190-22-90-14-184z" fill="#fff" opacity=".035"/>
<text x="560" y="462" text-anchor="middle" font-family="Trebuchet MS" font-size="12" letter-spacing="2" fill="#3a372d">Viewtronic</text><circle cx="728" cy="461" r="5" fill="#2c2a22"/><circle id="mled" cx="708" cy="461" r="2.500" fill="#333"/>
<path d="M850 236h150q6 0 6 6v298H844V242q0-6 6-6z" fill="url(#bs)"/><path d="M1006 244l34 16v280h-34z" fill="#26241d"/><g stroke="#3e3b30" fill="#6d6856"><rect x="860" y="254" width="130" height="28" rx="2"/><rect x="860" y="288" width="130" height="28" rx="2"/><rect x="872" y="326" width="106" height="20" rx="2"/></g><path d="M870 275h46M870 309h46M884 337h82" stroke="#2f2c24" stroke-width="2"/><text x="978" y="278" text-anchor="end" font-family="Arial" font-size="7" fill="#37342a">52x</text>
<g fill="#35322a"><rect x="866" y="452" width="118" height="3"/><rect x="866" y="460" width="118" height="3"/><rect x="866" y="468" width="118" height="3"/><rect x="866" y="476" width="118" height="3"/><rect x="866" y="484" width="118" height="3"/></g><g transform="rotate(-4 905 510)"><rect x="872" y="500" width="66" height="22" fill="#d9c24a"/><text x="905" y="515" text-anchor="middle" font-family="Comic Sans MS" font-size="10" fill="#3b3208">built by pete</text></g>
<circle id="led" cx="968" cy="392" r="3" fill="#2c3a2c"/><circle id="halo" cx="925" cy="386" r="52" fill="url(#pl)"/>
<path d="M392 584h340l34 44H358z" fill="#5d594c"/><path d="M392 584h340l3 4H389z" fill="#8d8877"/><g fill="#757060"><path d="M402 592h318l4 6H398zM396 601h332l4 7H391zM388 611h350l4 7H383z"/></g><g stroke="#4a4639" stroke-width="1.500"><path d="M420 591l-6 28M446 591l-5 28M472 591l-4 28M498 591l-3 28M524 591l-2 28M550 591v28M576 591v28M602 591l2 28M628 591l3 28M654 591l4 28M680 591l5 28"/></g>
<path d="M806 600q18-16 40 0 6 22-6 34-16 8-30 0-12-12-4-34z" fill="#67624f"/><path d="M826 592q-10-40-60-46" stroke="#2c2a22" stroke-width="3" fill="none"/><path d="M826 593v16" stroke="#3b382e"/>
<g><path d="M232 556q0 40 8 52h48q8-12 8-52z" fill="#7a2f2a"/><path d="M296 566q24-2 22 16-2 16-26 16" fill="none" stroke="#7a2f2a" stroke-width="7"/><ellipse cx="264" cy="556" rx="32" ry="7" fill="#1f120e"/><text x="262" y="590" text-anchor="middle" font-family="Arial Black" font-size="9" fill="#d9a9a0">#1 DAD</text></g>
<g transform="rotate(-9 150 640)"><rect x="96" y="610" width="104" height="100" fill="#0d1017" opacity=".6"/><rect x="92" y="604" width="104" height="100" fill="#a9b2ba" opacity=".34"/><circle cx="144" cy="654" r="42" fill="#c9d4df" opacity=".34"/><circle cx="144" cy="654" r="42" fill="none" stroke="#fff" opacity=".2"/><circle cx="144" cy="654" r="9" fill="#171a22"/><text x="144" y="632" text-anchor="middle" font-family="Comic Sans MS" font-size="9" fill="#dfe6ee" opacity=".8">MIX 4 THE BUS</text></g>
</svg>`;

export async function powerScreen(first) {
  const btn = h('button.pwr', { type: 'button', 'aria-label': 'Turn on the computer', title: 'Power' }, h('i'));
  const room = h('div.room', { html: ROOM }); room.append(btn);
  const hint = h('div.pwr-hint', first ? 'Friday, November 19, 2004. The house is quiet.' : fmt(now(), 'l, F j, Y. g:i a'), h('small', 'press the power button'));
  const s = show(room, hint); s.classList.add('dark');
  const fast = store.get('boot.quick', false); let skip = null;
  await new Promise(r => { const go = () => { removeEventListener('keydown', k); r(); }; const k = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; addEventListener('keydown', k); btn.addEventListener('click', go, { once: true }); requestAnimationFrame(() => s.classList.add('in')); });
  audio(); sound.play('power'); btn.classList.add('on'); hint.classList.add('gone'); startAmbience();
  room.querySelector('#led').setAttribute('fill', '#ffb13b'); room.querySelector('#halo').style.opacity = .25; await sleep(fast ? 120 : 420); sound.play('degauss'); room.querySelector('#scr').classList.add('lit'); room.querySelector('#mled').setAttribute('fill', '#5dff6e');
  const quick = fast || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!quick) { await sleep(620); room.classList.add('zoom'); await sleep(1150); }
  return skip;
}

// ── POST + logo ──
export async function post() {
  const fast = store.get('boot.quick', false); let skip = fast; const s = show(); s.classList.add('post'); const k = () => { skip = true; }; addEventListener('keydown', k); s.addEventListener('pointerdown', k);
  const wait = async ms => { for (let t = 0; t < ms && !skip; t += 40) await sleep(40); };
  const pre = h('pre.bios'); s.append(pre, h('div.energy', { html: '<svg width="150" height="92" viewBox="0 0 150 92"><path d="M12 58q50-64 126-34" fill="none" stroke="#ffe44d" stroke-width="5"/><text x="26" y="66" font-family="Brush Script MT,Comic Sans MS" font-style="italic" font-size="32" fill="#5dff6e">energy</text><text x="88" y="86" font-family="Arial" font-size="13" fill="#5dff6e">hog</text></svg>' }));
  const say = (t, nl = true) => { pre.append(t + (nl ? '\n' : '')); };
  if (!fast) sound.play('beep');
  say('Aweird Modular BIOS v6.00PG, An Energy Hog Ally'); say('Copyright (C) 1984-2003, Aweird Software, Inc.\n'); await wait(260); say('COMPUHUT CUSTOM BUILD #114 / "display model"\n'); say('Main Processor : AMD Athlon(tm) XP 3200+ (sort of)'); say('Memory Testing : ', false);
  const mem = document.createTextNode('0K'); pre.append(mem); for (let m = 0; m <= 524288 && !skip; m += 26214) { mem.data = Math.min(524288, m) + 'K'; await sleep(28); } mem.data = '524288K OK'; say('\n'); await wait(160); sound.play('hdd');
  say('  Detecting IDE Primary Master   ... WDC WD800BB-00JHC0'); await wait(210); say('  Detecting IDE Primary Slave    ... None'); await wait(110); say('  Detecting IDE Secondary Master ... LITE-ON 52X CD-RW'); await wait(150); say('  Detecting IDE Secondary Slave  ... None\n'); await wait(150);
  say('  Keyboard ...... OK (F7 sticks)'); say('  Mouse ......... OK'); say('  Case side ..... missing\n'); await wait(420); say('Press DEL to enter SETUP, or don\'t'); say(fmt(now(), 'm/d/Y') + '-nForce2-6A61BPA9C-00'); await wait(620);
  s.replaceChildren(h('div.bootlogo', h('div.bl', h('img', { src: iconUrl('logo'), width: 96, height: 96, alt: '' }), h('div', h('span', 'Casement', h('sup', 'TM')), h('b', 'XP'), h('small', 'Home Edition'))), h('div.bar', h('i'))), h('div.cr1', 'Copyright © Casement Software'), h('div.cr2', 'Casement')); sound.play('hdd');
  await wait(1100); sound.play('hdd'); await wait(900); removeEventListener('keydown', k);
}

// ── first run ──
export async function setup() {
  let step = 0; const st = { name: '', pic: PICS[0], mode: 'dialup', snd: true, amb: false };
  const body = h('div.oo-body'), foot = h('div.oo-foot'); const s = show(h('div.oobe', h('div.oo-head', icon('logo', 32), h('b', 'Welcome to your computer')), body, foot)); s.classList.add('blue');
  return new Promise(done => {
    const go = n => { step = n; sound.play('click'); draw(); };
    const name = h('input.inp', { type: 'text', maxLength: 18, autocomplete: 'off', spellcheck: false, 'aria-label': 'Your name' }); name.addEventListener('keydown', e => { sound.typing(e); if (e.key === 'Enter') next(); });
    const err = h('p.oo-err'); const next = () => { if (step === 0) { const v = name.value.trim(); if (!v) { err.textContent = 'Type something. A first name, a nickname, a line from a song.'; name.focus(); return; } st.name = v.replace(/[<>&"\\/]/g, ''); } if (step < 2) go(step + 1); else fin(); };
    const radio = (v, t, d) => h('label.oo-r', h('input', { type: 'radio', name: 'sp', checked: st.mode === v, onchange: () => { st.mode = v; } }), h('span', h('b', t), h('small', d)));
    function draw() {
      if (step === 0) { body.replaceChildren(h('h1', 'Who is using this computer?'), h('p', 'This goes on the Start menu, in guestbooks if you like, and nowhere else. Nothing leaves this computer.'), h('div.oo-name', h('label', 'Your name:'), name), err, h('h2', 'Pick a picture'), h('div.pics', PICS.map(p => h('button' + (st.pic === p ? '.on' : ''), { type: 'button', 'aria-label': p.split('/').pop().replace('.png', ''), onclick: e => { st.pic = p; body.querySelectorAll('.pics button').forEach(b => b.classList.remove('on')); e.currentTarget.classList.add('on'); sound.play('click'); } }, h('img', { src: asset(p), width: 48, height: 48, alt: '' }))))); setTimeout(() => name.focus()); }
      if (step === 1) body.replaceChildren(h('h1', 'How do you connect to the Internet?'), h('p', 'You can change your mind later in Control Panel.'),
        radio('dialup', 'Dial-up modem (56K)', 'You dial. It screams. Pictures arrive from the top down, a little faster than they really did.'), radio('dsl', 'DSL or cable', 'Always on. Pages take a moment. Your neighbor is jealous.'), radio('instant', 'Something impossibly fast', 'No waiting at all. Not historically accurate.'));
      if (step === 2) body.replaceChildren(h('h1', 'Speakers'), h('p', 'Everything here makes a noise. You decide how much.'),
        h('label.oo-r', h('input', { type: 'checkbox', checked: st.snd, onchange: e => { st.snd = e.target.checked; } }), h('span', h('b', 'Sounds'), h('small', 'Casement chimes, clicks, doors, keys, the modem.'))), h('label.oo-r', h('input', { type: 'checkbox', checked: st.amb, onchange: e => { st.amb = e.target.checked; } }), h('span', h('b', 'Room tone'), h('small', 'The fan, the monitor, the hard drive thinking. Nice with headphones.'))), h('p.dim', 'The little speaker by the clock mutes everything at once.'));
      foot.replaceChildren(...[h('span.dots', [0, 1, 2].map(i => h('i' + (i === step ? '.on' : '')))), step ? button('< Back', () => go(step - 1)) : null, button(step < 2 ? 'Next >' : 'Finish', next)].filter(Boolean));
    }
    function fin() {
      store.set('user', { name: st.name, pic: st.pic, since: now().getTime() }); setSound({ mute: !st.snd, ambience: st.amb }); net.setMode(st.mode); if (st.mode === 'dialup') net.online = false; fs.init(() => makeDisk(st.name)); store.set('setup', 1); store.flush(); startAmbience(); done();
    }
    draw();
  });
}

// ── welcome ──
export async function welcome(auto) {
  const u = store.get('user', { name: 'Owner' });
  const tile = h('button.wl-u', { type: 'button' }, h('span.sm-pic', h('img', { src: asset(u.pic || PICS[0]), width: 48, height: 48, alt: '' })), h('span', h('b', u.name), h('small', auto ? '' : 'Click to log on')));
  const s = show(h('div.wl', h('div.wl-top'), h('div.wl-mid', h('div.wl-l', h('div.wl-logo', h('img', { src: iconUrl('logo'), width: 64, height: 64, alt: '' }), h('span', 'Casement', h('b', 'XP'))), h('p', auto ? '' : 'To begin, click your user name')), h('div.wl-r', auto ? h('div.wl-big', 'welcome') : tile)), h('div.wl-bot', auto ? null : h('button.wl-off', { type: 'button', onclick: () => shutdown() }, icon('shutdown', 24), 'Turn off computer')))); s.classList.add('blue');
  if (!auto) { await new Promise(r => { tile.onclick = r; setTimeout(() => tile.focus()); }); sound.play('logon'); tile.querySelector('small').textContent = 'Loading your personal settings...'; tile.classList.add('on'); await sleep(store.get('boot.quick') ? 200 : 900); } else await sleep(store.get('boot.quick') ? 250 : 1250);
}
export function reveal() { const s = stage(); s.classList.add('fade'); setTimeout(hide, 420); document.documentElement.classList.add('on'); sound.play('startup'); store.set('session', 1); }

// ── down ──
const dim = on => document.getElementById('screen').classList.toggle('dimmed', on);
function power(title, opts) {
  dim(true); const box = h('div.offbox', { role: 'dialog', 'aria-label': title }, h('div.ob-t', h('b', title), icon('logo', 24)), h('div.ob-m', opts.map(([ic, t, fn]) => h('button', { type: 'button', onclick: () => { end(); fn(); } }, icon(ic, 32), t))), h('div.ob-b', button('Cancel', () => end())));
  const wrap = h('div.offwrap', box); document.getElementById('menus').append(wrap); const end = () => { dim(false); wrap.remove(); removeEventListener('keydown', k, true); }; const k = e => { if (e.key === 'Escape') { e.preventDefault(); end(); } }; addEventListener('keydown', k, true); box.querySelector('button').focus();
}
export const askShutdown = () => power('Turn off computer', [['standby', 'Stand By', standby], ['shutdown', 'Turn Off', () => shutdown()], ['restart', 'Restart', () => shutdown(true)]]);
export const askLogoff = () => power('Log Off Casement', [['users', 'Switch User', () => logoff(true)], ['logoff', 'Log Off', () => logoff()]]);
const closeAll = () => { for (const w of [...windows]) w.close(true); };
async function logoff(keep) { if (!keep) closeAll(); sound.play('shutdown'); document.documentElement.classList.remove('on'); await welcome(false); reveal(); }
async function standby() { const s = show(); s.classList.add('black'); sound.play('click'); await sleep(400); const w = () => { removeEventListener('keydown', w); s.removeEventListener('pointerdown', w); hide(); sound.play('logon'); }; addEventListener('keydown', w); s.addEventListener('pointerdown', w); }
export async function shutdown(restart) {
  closeAll(); net.mode === 'dialup' && net.online && net.disconnect(); const s = show(h('div.wl', h('div.wl-top'), h('div.wl-mid', h('div.wl-l'), h('div.wl-r', h('div.wl-big.sm', h('p', restart ? 'Casement is restarting...' : 'Saving your settings...')))), h('div.wl-bot'))); s.classList.add('blue'); document.documentElement.classList.remove('on'); sound.play('shutdown'); store.flush(); await sleep(1700); s.querySelector('p').textContent = restart ? 'Casement is restarting...' : 'Casement is shutting down...'; await sleep(1000); store.flush();
  if (restart) sessionStorageSafe('n04.restart', '1'); setTimeout(() => location.reload(), 120);
}
export const sessionStorageSafe = (k, v) => { try { if (v === undefined) { const x = sessionStorage.getItem(k); sessionStorage.removeItem(k); return x; } sessionStorage.setItem(k, v); } catch { return null; } };
export function bluescreen(msg = 'PAGE_FAULT_IN_NONPAGED_AREA') {
  const s = show(h('pre.bsod', `A problem has been detected and Casement has been shut down to prevent damage\nto your computer.\n\n${msg}\n\nIf this is the first time you've seen this stop error screen, restart your\ncomputer. If this screen appears again, try turning it off. If that does not\nhelp, call your nephew.\n\nTechnical information:\n\n*** STOP: 0x00000050 (0xFD3094C2, 0x00000001, 0xFBFE7617, 0x00000000)\n\n***    goat.sys - Address FBFE7617 base at FBFE5000, DateStamp 3d6dd67c\n\nBeginning dump of physical memory\nPhysical memory dump complete.\n\nPress any key to restart _`)); s.classList.add('bs');
  setTimeout(() => { const r = () => { sessionStorageSafe('n04.restart', '1'); location.reload(); }; addEventListener('keydown', r, { once: true }); s.addEventListener('pointerdown', r, { once: true }); }, 900);
}
