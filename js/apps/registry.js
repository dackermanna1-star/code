// App launcher. Every program is a dynamic import, so nothing is loaded until it is first opened.
const apps = {
  browser: () => import('./browser.js').then(m => o => m.openBrowser(o.url, o)),
  explorer: () => import('./explorer.js').then(m => m.openExplorer), notepad: () => import('./notepad.js').then(m => m.openNotepad),
  blip: () => import('./messenger.js').then(m => m.openMessenger), irc: () => import('./irc.js').then(m => m.openIrc), player: () => import('./player.js').then(m => m.openPlayer),
  viewer: () => import('./viewer.js').then(m => m.openViewer), paint: () => import('./paint.js').then(m => m.openPaint), mine: () => import('./minefield.js').then(m => m.openMine), solitaire: () => import('./solitaire.js').then(m => m.openSolitaire),
  calc: () => import('./accessories.js').then(m => m.openCalc), cmd: () => import('./cmd.js').then(m => m.openCmd), taskmgr: () => import('./accessories.js').then(m => m.openTaskMgr), run: () => import('./accessories.js').then(m => m.openRun), clock: () => import('./accessories.js').then(m => m.openClock),
  control: () => import('./control.js').then(m => m.openControl), display: () => import('./control.js').then(m => m.openDisplay), sounds: () => import('./control.js').then(m => m.openSounds), addremove: () => import('./control.js').then(m => m.openAddRemove), users: () => import('./control.js').then(m => m.openUsers),
  dialup: () => import('./dialup.js').then(m => m.openDialup), disconnect: () => import('./dialup.js').then(m => m.openStatus), mail: () => import('./mail.js').then(m => m.openMail), help: () => import('./help.js').then(m => m.openHelp), find: () => import('./explorer.js').then(m => m.openFind), game: () => import('./gamewin.js').then(m => m.openGameWindow),
  setup: () => import('./setup.js').then(m => m.openSetup), props: () => import('./setup.js').then(m => m.openProps), openwith: () => import('./setup.js').then(m => m.openWith),
  goat: () => import('./toys.js').then(m => m.openGoat), ram: () => import('./toys.js').then(m => m.openRam), defrag: () => import('./toys.js').then(m => m.openDefrag),
};
export async function launch(name, opts = {}) {
  const l = apps[name]; if (!l) { console.warn('no such program:', name); return null; }
  document.documentElement.classList.add('busy');
  try { return (await l())(opts); } catch (e) { console.error(e); const { msgbox } = await import('../shell/dialogs.js'); msgbox({ title: name + '.exe - Application Error', icon: 'error', text: 'The application failed to initialize properly (0xc0000142). Click on OK to terminate the application.' }); return null; } finally { document.documentElement.classList.remove('busy'); }
}
