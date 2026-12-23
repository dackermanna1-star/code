import { Game } from './game.js';
const g = new Game(document.getElementById('view'), document.getElementById('ui'));
g.manual = new URLSearchParams(location.search).has('test'); // tests drive the clock themselves
if (g.manual) g.input.canLock = false;
window.__game = g;
g.load().then(() => { window.__ready = true; if (!g.manual) g.run(); }).catch(e => { console.error(e); document.getElementById('ui').innerHTML = `<div class="dirboard" style="pointer-events:auto"><h1>The doors would not open</h1><p class="where">${/WebGL|context/i.test(e.message) ? 'This game needs WebGL 2. Turn on hardware acceleration in your browser settings, then reload.' : 'A file failed to load. Check your connection, then reload the page.'}</p></div>`; });
