import '@fontsource-variable/overpass';
import './ui/style.css';
import { Game } from './game/Game';
import { UI } from './ui/UI';

const root = document.getElementById('app')!, ui = new UI(root), game = new Game();
function supported() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } }
async function main() {
  if (!supported()) { ui.fail('This browser has WebGL 2 turned off or unavailable. Turn on hardware acceleration in its settings, or open the game in a current version of Chrome, Edge, Safari or Firefox.'); return; }
  await Promise.race([Promise.all([document.fonts.load('900 20px "Overpass Variable"'), document.fonts.load('700 20px "Overpass Variable"')]), new Promise(r => setTimeout(r, 2500))]);
  await game.boot(root, ui, (f, t) => ui.progress(f, t)); ui.ready(); (window as unknown as { game: Game }).game = game;
}
main().catch((e: unknown) => { console.error(e); ui.fail(e instanceof Error ? e.message : 'Something went wrong while loading. Reload the page to try again.'); });
