import { store } from './core/store.js';
import { bus } from './core/bus.js';
import { initWM, fitScreen } from './shell/wm.js';
import { initMenus } from './shell/menus.js';
import { net } from './net/connection.js';
import { fs } from './core/fs.js';
import { makeDisk } from './data/disk.js';

const q = new URLSearchParams(location.search), root = document.documentElement;
export function applyDisplay() {
  const t = store.get('display.theme', 'blue'); t === 'blue' ? root.removeAttribute('data-theme') : root.setAttribute('data-theme', t); const b = document.body.classList;
  b.toggle('crt', store.get('display.crt', false)); b.toggle('lite', !store.get('display.anim', true)); b.toggle('smooth', store.get('display.smooth', true)); b.toggle('noaa', !store.get('display.smooth', true)); fitScreen();
}
bus.on('display', applyDisplay);
initWM(document.getElementById('screen')); initMenus(); applyDisplay();
addEventListener('keydown', e => { if (e.key === 'Alt') root.classList.add('kbd'); }); addEventListener('pointerdown', () => root.classList.remove('kbd'));
addEventListener('dragstart', e => e.preventDefault()); document.addEventListener('contextmenu', e => { if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); });
addEventListener('scroll', () => scrollTo(0, 0));

if (q.has('dev')) { // used by tools/*.mjs: one maximised browser window, no boot
  root.classList.add('dev', 'on'); net.mode = 'instant'; net.online = true; store.get('user') || store.set('user', { name: 'Visitor' }); fs.init(() => makeDisk('Visitor'));
  const { openBrowser } = await import('./apps/browser.js'); const inet = await import('./net/internet.js');
  window.__B = openBrowser(q.get('dev'), { maximized: true }); window.__net = inet;
} else {
  const boot = await import('./shell/boot.js'), first = !store.get('setup'), restarting = boot.sessionStorageSafe('n04.restart');
  const start = async () => {
    const [{ initDesktop }, { initTaskbar }, { armSaver }, { initServices }] = await Promise.all([import('./shell/desktop.js'), import('./shell/taskbar.js'), import('./shell/saver.js'), import('./shell/services.js')]);
    initDesktop(); initTaskbar(); armSaver(); return initServices;
  };
  const skip = q.has('skip'); // tests: straight to the desktop
  if (skip && first) { store.set('user', { name: q.get('skip') || 'Visitor', pic: boot.PICS[0], since: Date.now() }); store.set('setup', 1); net.setMode(q.get('net') || 'instant'); }
  if (!skip) { if (!restarting) await boot.powerScreen(first); await boot.post(); if (!store.get('setup')) await boot.setup(); }
  fs.init(() => makeDisk(store.get('user').name)); const services = await start(); if (!skip) await boot.welcome(!!first); boot.reveal(); services(first);
  if (q.has('test')) window.__os = { store, bus, net, fs, launch: (await import('./apps/registry.js')).launch, wm: await import('./shell/wm.js') };
}
