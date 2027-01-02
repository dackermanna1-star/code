import { store } from './core/store.js';
import { initWM } from './shell/wm.js';
import { initMenus } from './shell/menus.js';
import { net } from './net/connection.js';
const q = new URLSearchParams(location.search);
initWM(document.getElementById('screen')); initMenus();
if (q.has('dev')) {
  net.mode = 'instant'; net.online = true; store.get('user') || store.set('user', { name: 'Visitor' });
  const { openBrowser } = await import('./apps/browser.js'); const inet = await import('./net/internet.js');
  window.__B = openBrowser(q.get('dev'), { maximized: true }); window.__net = inet;
}
