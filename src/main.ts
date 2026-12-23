import './ui/style.css';
import { createProbe } from './game/probe';
import { Game } from './game/game';
import { $ } from './ui/dom';

const fail = (text: string): void => {
  $('load').classList.remove('done');
  $('fail').hidden = false;
  $('fail').textContent = text;
  $('what').textContent = 'The gate stays shut';
  $('bar').hidden = true;
};

async function main(): Promise<void> {
  const gpu = createProbe();
  if (!gpu) {
    fail(
      'Bastion needs WebGL 2, which this browser has turned off or does not support. A current Chrome, Edge, Firefox or Safari on a computer with graphics acceleration will run it.',
    );
    return;
  }
  const game = new Game($<HTMLCanvasElement>('view'), `${import.meta.env.BASE_URL}assets/`, gpu);
  (window as unknown as { bastion: Game }).bastion = game;
  await game.load();
}
main().catch((e: unknown) => {
  console.error(e);
  fail(`The castle could not be built: ${e instanceof Error ? e.message : String(e)}. Reload the page to try again.`);
});
