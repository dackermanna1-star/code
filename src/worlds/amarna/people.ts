/** People and animals at attested tasks (dossier §7). Actor files may still be missing; those are skipped by the engine. */
import type { Stage } from '../../core/Stage.ts';
import { E, T, ER, TR } from './site.ts';

export async function people(s: Stage) {
  const e = (a: number, b: number) => { const [x, z] = E(a, b); return { x, z }; }, t = (u: number, v: number) => { const [x, z] = T(u, v); return { x, z }; }; const eR = (r: number) => r - ER, tR = (r: number) => r - TR; const W = Math.PI / 2; const pe = (p: (number | string)[][]) => p.map(q => [...E(q[0] as number, q[1] as number), ...q.slice(2)]), pt = (p: (number | string)[][]) => p.map(q => [...T(q[0] as number, q[1] as number), ...q.slice(2)]);
  const L = 'amarna_labourer', F = 'amarna_woman', O = 'amarna_official'; const add = s.actors.add.bind(s.actors);
  await Promise.all([
    // yard: two carvers by their blocks, one sorting stone
    add(L, { ...e(41.0, 24.75), ry: eR(-.5), evidence: 'C' }), add(L, { ...e(40.4, 27.9), ry: eR(1.9), evidence: 'C', tint: '#f0e4d6' }), add(L, { ...e(38.0, 42.3), ry: eR(-W), evidence: 'C', tint: '#e6d5c4' }),
    // plaster studio
    add(L, { ...e(2.15, 18.6), y: .01, ry: eR(.5), evidence: 'C', tint: '#f4ebe0' }),
    // grinding at the ovens, water from the well, carrying through the yard
    add(F, { ...e(6.95, 51.75), ry: eR(-1.3), clip: 'grind', evidence: 'B' }), add(F, { ...e(27, 40), clip: 'carry', path: pe([[27.0, 40.6], [24.2, 38.5], [23.6, 31], [23.3, 24], [23.2, 15], [23, 11.2, 5, 'idle'], [23.2, 15], [23.6, 31], [24.6, 39.5], [26.4, 42, 6, 'idle']]), speed: 1, evidence: 'B', tint: '#efe4d2' }),
    // client and steward in the front hall
    add(O, { ...e(14.5, 15.0), y: .35, ry: eR(2.6), clip: 'talk', evidence: 'C' }),
    // temple court: offerings brought along the altar rows
    add(L, { ...t(8, -9), path: pt([[8.6, -8.9], [20, -9, 7, 'idle'], [38.5, -8.9, 4, 'idle'], [20, -9], [8.6, -8.9, 9, 'idle']]), speed: .9, evidence: 'C' }), add(O, { ...t(18.8, 5.9), ry: tR(W * .9), evidence: 'C' }), add(F, { ...t(44, 8), path: pt([[43, 9], [43.6, 22, 5, 'idle'], [43, 9, 8, 'idle']]), clip: 'carry', evidence: 'C' }),
    // street and road
    add(L, { ...t(-24, -20), path: pt([[-26, -70], [-24, -6], [-25, 44], [-25, 118, 3, 'idle']]), speed: 1.25, evidence: 'C', tint: '#e2d0bc' }), add(F, { ...t(40, 62), path: pt([[96, 62.5], [30, 61.5], [-12, 62.5, 4, 'idle']]), speed: 1.05, evidence: 'C' }),
    // bank
    add(L, { ...t(-97.4, 44.6), ry: tR(-W), evidence: 'B' }), add(L, { ...t(-90.5, 10.8), path: pt([[-84.5, 12.6, 4, 'idle'], [-91.5, 9.2], [-104.8, 8.4, 5, 'idle'], [-91.5, 8.8]]), speed: 1, evidence: 'C', tint: '#f3e8da' }),
    // animals
    add('horse', { ...e(-2.05, 35.3), ry: eR(-W), s: .9, radius: .8, evidence: 'B' }), add('horse', { ...e(-2.15, 36.7), ry: eR(-W), s: .88, radius: .8, evidence: 'B', tint: '#cbb6a4' }), add('donkey', { ...t(-12.5, 58.5), ry: tR(.5), radius: .7, evidence: 'B' }), add('donkey', { ...t(-80.5, 15), ry: tR(2.2), radius: .7, evidence: 'B' }),
    add('goat', { ...e(33.0, 62.6), ry: eR(1), radius: .4, evidence: 'B' }), add('goat', { ...e(35.2, 63.4), ry: eR(-1.8), radius: .4, clip: 'graze', evidence: 'B' }), add('goat', { ...e(34.2, 61.6), ry: eR(2.8), radius: .4, evidence: 'B', tint: '#b8a48c' }), add('sheep', { ...e(37.6, 62.2), ry: eR(.3), radius: .4, clip: 'graze', evidence: 'B' }), add('dog', { ...e(18.6, 60.2), ry: eR(.9), radius: .35, evidence: 'B' }),
    add('cow', { ...t(-79, 58), ry: tR(.9), radius: 1, clip: 'graze', evidence: 'B' }), add('cow', { ...t(-83, 62.5), ry: tR(-2), radius: 1, evidence: 'B', tint: '#c9a184' }), add('pig', { ...e(-9.5, 60.5), ry: eR(1), radius: .4, evidence: 'B' }),
  ]);
}
