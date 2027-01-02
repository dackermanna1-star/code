import './ui/theme.css';
import { App } from './app/App.ts';
import { h } from './ui/dom.ts';

const canvas = document.getElementById('gl') as HTMLCanvasElement, root = document.getElementById('ui') ?? document.body;
const fail = (title: string, text: string) => { document.getElementById('boot')?.remove(); root.append(h('div.modal', {}, h('div', {}, h('h3', {}, title), h('p', {}, text)))); };
try {
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('webgl2');
  const app = new App(canvas, root); (window as any).app = app; const hot = (window as any).claude?.hot; try { hot?.snapshot?.(() => { app.remember(); return app.save.snapshot(); }); hot?.ready?.((s: any) => { if (typeof s === 'string') app.save.adopt(s); }); } catch { /* not hosted */ }
  document.getElementById('boot')?.remove(); app.boot().catch(e => { console.error(e); app.err = String(e?.stack ?? e); fail('The museum could not open', 'Something failed while loading. Reloading the page usually helps; if not, try Chrome, Edge or Safari with hardware acceleration on.'); });
} catch (e) { console.error(e); fail('This browser cannot show the museum', 'It needs WebGL 2. Current versions of Safari, Chrome, Edge and Firefox have it; check that hardware acceleration is switched on.'); }
