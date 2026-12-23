import { Game } from './game.js';
const g = new Game(document.getElementById('view'), document.getElementById('ui'));
g.manual = new URLSearchParams(location.search).has('test'); // tests drive the clock themselves
if (g.manual) g.input.canLock = false;
window.__game = g;

// When a new version of the page is published it reloads itself: keep the run and come back paused.
const hot = window.claude?.hot;
let resume = false;
hot?.snapshot?.(() => {
  const playing = !['title', 'load', 'dead', 'end'].includes(g.mode);
  if (playing) g.save();
  return { playing };
});
if (hot?.ready)
  hot.ready(d => {
    resume = !!d?.playing;
  });
else resume = !!hot?.data?.playing;

const failed = e => {
  console.error(e);
  const why = /WebGL|context/i.test(e.message)
    ? 'This game needs WebGL 2. Turn on hardware acceleration in your browser settings, then reload.'
    : 'A file failed to load. Check your connection, then reload the page.';
  document.getElementById('ui').innerHTML =
    `<div class="dirboard" style="pointer-events:auto"><h1>The doors would not open</h1><p class="where">${why}</p></div>`;
};
g.load()
  .then(() => {
    window.__ready = true;
    if (!g.manual) g.run();
    if (resume && g.peekSave()) {
      g.start(g.peekSave());
      g.menus.open('pause');
    }
  })
  .catch(failed);
