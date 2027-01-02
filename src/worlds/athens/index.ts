import type { WorldModule } from '../../core/Stage.ts';
import { content } from './content.ts';
import { MATERIALS, makeCtx } from './ctx.ts';
import { cutting, drains, eponymoi, horoi, oldBouleuterion, peribolos, tholos } from './civic.ts';
import { fabric, simon, yard } from './houses.ts';
import { furniture, goods, market, paintings, shields } from './market.ts';
import { enclosure, eschara, sockets, twelveGods, tyrannicides, zeusPrecinct } from './monuments.ts';
import { terrain } from './site.ts';
import { COURTS, skyline } from './skyline.ts';
import { plants } from './plants.ts';
import { heads, loadStatues } from './statues.ts';
import { poikile, royal, southStoa, zeus } from './stoas.ts';
import { temple } from './temple.ts';
import { akroteria, doors, metopeMaker, mother, placeHerms, templeSculpture } from './sculpture.ts';
import { INTRO, SOUNDS, fires, footing, inside, people, points } from './life.ts';

export const world: WorldModule = {
  content,
  config: {
    materials: MATERIALS, spawn: { pos: [0, 0, 0], yaw: -150 }, time: { lat: 37.98, dayOfYear: 158, hour: 9.25 }, weather: [['clear', 3], ['fair', 1]], startWeather: 'clear', fog: { density: 0.00014 }, wind: [-0.35, 0.94],
    volume: { min: [-128, -3, -46], size: [190, 31, 242], cell: 1, cellY: 1 }, bounds: { min: [-150, -60], max: [150, 250], inside }, sounds: SOUNDS, intro: INTRO,
  },
  async build(s) {
    await loadStatues(); const t0 = performance.now(); s.setTerrain(terrain); const cx = makeCtx(s); const b = s.b; b.cell = 44; b.set({ bevel: 0.012, wobble: 0, ev: 'B' });
    const T = (n: string, f: () => unknown) => { const t = performance.now(), k = b.tris; const r = f(); console.log('[athens]', n, (performance.now() - t).toFixed(0), 'ms', b.tris - k, typeof r === 'number' ? r : ''); };
    console.log('[athens] terrain', (performance.now() - t0).toFixed(0)); T('royal', () => royal(cx)); T('zeus', () => zeus(cx)); T('poikile', () => poikile(cx)); T('south', () => southStoa(cx)); T('temple', () => temple(cx, metopeMaker(cx))); T('sculpt', () => { templeSculpture(cx); mother(cx); akroteria(cx); doors(cx); });
    T('oldB', () => oldBouleuterion(cx)); T('cutting', () => cutting(cx)); T('tholos', () => tholos(cx)); T('drains', () => drains(cx)); T('horoi', () => horoi(cx)); T('eponymoi', () => eponymoi(cx)); T('peribolos', () => peribolos(cx));
    type P3 = readonly [number, number, number]; const got = { shield: null as P3, zeus: null as P3, tyr: null as P3 }; const g = goods(cx), hs = heads(cx); T('shrines', () => { twelveGods(cx); eschara(cx); got.zeus = zeusPrecinct(cx); enclosure(cx, hs, [g.lekythos, g.cup, g.lamp, g.jug]); sockets(cx); got.tyr = tyrannicides(cx); });
    T('herms', () => placeHerms(cx, hs)); T('simon', () => simon(cx)); T('yard', () => yard(cx)); T('fabric', () => fabric(cx)); T('market', () => market(cx, g)); T('furniture', () => furniture(cx, g)); T('paint', () => { paintings(cx); got.shield = shields(cx); });
    T('skyline', () => skyline(cx)); T('plants', () => plants(cx, COURTS)); points(cx, got); footing(cx); fires(cx); await people(cx); T('orn', () => cx.orn.finish(s, 'C')); console.log('[athens] total', (performance.now() - t0).toFixed(0));
  },
};
export default world;
