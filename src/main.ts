import { Engine } from './core/Engine.ts';
import { loadSettings } from './core/settings.ts';
import { loadWorld } from './worlds/registry.ts';
const q = new URLSearchParams(location.search); const s = loadSettings(); const c = document.getElementById('gl') as HTMLCanvasElement; c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; document.body.style.margin = '0';
const e = new Engine(c, s); (window as any).app = { e, ready: false, err: null };
(async () => { await e.load(await loadWorld(q.get('world') ?? '_test'), (l, f) => console.log(l, f.toFixed(2))); e.player.enabled = true; (window as any).app.ready = true; if (!q.has('shot')) e.start(); })().catch(x => { console.error(x); (window as any).app.err = String(x?.stack ?? x); });
