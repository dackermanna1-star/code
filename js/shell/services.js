// Things that happen by themselves once you are logged on: mail arriving, balloons, the occasional pop-up.
import { bus } from '../core/bus.js';
import { store } from '../core/store.js';
import { balloon } from './taskbar.js';
import { net } from '../net/connection.js';
import { launch } from '../apps/registry.js';
import { installed } from '../data/programs.js';
import { rnd } from '../core/dom.js';

export async function initServices(first) {
  const { startMail } = await import('../net/mailbox.js').catch(e => (console.error(e), {})); startMail && startMail();
  bus.on('net', () => { if (net.online && net.mode === 'dialup') balloon({ title: 'CompuWave Online is now connected', text: 'Speed: 49.3 Kbps. Do not pick up the phone.', at: 'net', ms: 6000 }); });
  if (first) setTimeout(() => balloon({ title: 'Take a look around', text: net.online ? 'Pete left you a note on the desktop. Or just open Internet Wanderer and start clicking.' : 'Pete left you a note on the desktop. Click here to connect to the Internet.', at: 'net', ms: 20000, run: () => launch(net.online ? 'browser' : 'dialup') }), 2600);
  else if (net.mode === 'dialup' && !net.online) setTimeout(() => balloon({ title: 'Not connected', text: 'Click here to dial CompuWave Online.', at: 'net', run: () => launch('dialup') }), 2500);
  if (installed('blip') && store.get('blip.auto', true)) setTimeout(() => launch('blip', { tray: true }), first ? 30000 : 4000);
  if (installed('deskgoat')) setTimeout(() => launch('goat'), 3000);
  const pal = () => { if (installed('searchpal') && net.online && !document.hidden) launch('browser', { url: 'http://www.winner-winner.biz/popup' + (1 + Math.floor(Math.random() * 4)), w: 420, h: 340, popup: true }); setTimeout(pal, rnd(70, 200) * 1000); }; setTimeout(pal, 45000);
}
