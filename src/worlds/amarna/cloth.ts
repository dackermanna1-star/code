/** Streamers on the flagstaffs, drying linen. Attached along their first edge. */
import type { Stage } from '../../core/Stage.ts';
import { inT, inE } from './site.ts';
import { MASTS } from './temple.ts';
export function cloths(s: Stage) {
  const b = s.b; inT(b, () => { b.set({ ev: 'C' }); for (const [u, v] of MASTS) for (const [i, t] of ['#a8392a', '#efe6d2'].entries()) { const y = 16.7 - i * .75, L = 4.6 - i * .5; s.cloth([u + .02, y - .6, v + .1], [u + .02, y, v + .1], [u - .35, y - .25, v + L], [u - .35, y - .75, v + L], 'linen', { tint: t, sag: .0 }); } });
  inE(b, () => { b.with({ s: 'wood', wobble: 0, collide: false, ev: 'C' }, () => { b.tube([[23.2, 1.95, 60.9], [28.4, 1.9, 60.95]], .012, 4); for (const x of [23.1, 28.5]) b.tube([[x, -.1, 60.9], [x, 2.05, 60.92]], .035, 6); }); for (const [i, w] of [1.5, 1.2, 1.7].entries()) { const x = 23.5 + i * 1.75; s.cloth([x, 1.93, 60.92], [x + w, 1.92, 60.93], [x + w, .75, 60.98], [x, .7, 60.96], 'linen', { tint: ['#ffffff', '#efe2c8', '#f8f0e0'][i], sag: .02, ev: 'C' }); } });
}
