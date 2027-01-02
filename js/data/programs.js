// Everything that can be on this computer. `pre` = installed when you get it; others arrive through setup programs.
import { store } from '../core/store.js';
import { bus } from '../core/bus.js';
export const PROGRAMS = {
  browser: { name: 'Internet Wanderer', icon: 'browser', app: 'browser', sys: 1 },
  mail: { name: 'Letterbox Express', icon: 'mail', app: 'mail', sys: 1 },
  blip: { name: 'Blip Messenger 6.2', icon: 'blip', app: 'blip', pre: 1, mb: 7.4, pub: 'Blip Networks' },
  irc: { name: 'zIRC', icon: 'irc', app: 'irc', pre: 1, mb: 2.1, pub: 'zIRC Co. Ltd. (shareware, day 812 of 30)' },
  player: { name: 'Tunamp 5', icon: 'player', app: 'player', pre: 1, mb: 5.6, pub: 'Nullfish' },
  notepad: { name: 'Notepad', icon: 'notepad', app: 'notepad', sys: 1, acc: 1 }, paint: { name: 'Paint', icon: 'paint', app: 'paint', sys: 1, acc: 1 },
  calc: { name: 'Calculator', icon: 'calc', app: 'calc', sys: 1, acc: 1 }, cmd: { name: 'Command Prompt', icon: 'cmd', app: 'cmd', sys: 1, acc: 1 },
  mine: { name: 'Minefield', icon: 'mine', app: 'mine', sys: 1, game: 1 }, solitaire: { name: 'Solitaire', icon: 'solitaire', app: 'solitaire', sys: 1, game: 1 },
  fireferret: { name: 'FireFerret 1.0', icon: 'ferret', app: 'browser', opts: { skin: 'ferret' }, mb: 4.7, pub: 'Ferret Foundation', desk: 1,
    eula: 'FireFerret is free and open source. You may use it, copy it, change it and give it to your mother.\n\nThere is no warranty. There is, however, a newsgroup.', done: 'FireFerret blocks pop-ups. Enjoy the quiet.' },
  deskgoat: { name: 'DeskGoat', icon: 'goat', app: 'goat', mb: .8, pub: 'Petter Lund Software', desk: 1, eula: 'DeskGoat is postcardware. If you like the goat, send a postcard of a mountain to:\n\n  Petter Lund, Skolegata 4, Molde, Norway\n\nThe goat does not collect any information. He is a goat.', done: 'The goat will now live on your taskbar. You can pick him up. He does not mind.' },
  searchpal: { name: 'SearchPal Toolbar', icon: 'search', mb: 1.9, pub: 'Synergex Interactive', eula: 'By installing SearchPal(TM) you agree to receive valuable offers from our partners, their partners, and anyone they have met.\n\nSection 14(c): SearchPal may change your home page to help you.\nSection 31: The smiling magnifying glass is a trademark.\nSection 88: You have stopped reading. Everyone does.', done: 'SearchPal is now helping you!' },
  ramdoubler: { name: 'RAM Doubler 2004', icon: 'setup', app: 'ram', mb: 1.2, pub: 'SoftMiracle', desk: 1, eula: 'RAM Doubler 2004 uses patented technology to make the number bigger.\n\nResults may vary. Results will vary. Results.', done: 'Your RAM has been doubled. Please do not check.' },
};
const inst = () => store.get('installed', null) || Object.keys(PROGRAMS).filter(k => PROGRAMS[k].sys || PROGRAMS[k].pre);
export const installed = id => inst().includes(id);
export const installedList = () => inst().filter(k => PROGRAMS[k]).map(k => ({ id: k, ...PROGRAMS[k] }));
export function install(id) { if (!installed(id)) store.set('installed', [...inst(), id]); bus.emit('programs', id); }
export function uninstall(id) { store.set('installed', inst().filter(x => x !== id)); bus.emit('programs', id); }
