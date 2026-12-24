import { ok as check } from './assert.ts';
import { Match } from '../src/sim/match.ts'; import { emptyPad, type Pad } from '../src/sim/fighter.ts'; import { MOVES, resolve } from '../src/sim/moves.ts';
import { type Hit } from '../src/sim/injury.ts';
export function run() {
  const go = (id: string, foe: () => Pad, back = 0, n = 220) => { const M = MOVES[id], m = new Match({ a: 0, b: 1, arena: 'cistern', practice: true, seed: 3 }), d = M.range + back - .06; m.f[0].place([-d / 2, 0, 0], Math.PI / 2); m.f[1].place([d / 2, 0, 0], -Math.PI / 2); const hits: Hit[] = []; let fell = false; for (let i = 0; i < n; i++) { if (i === 90) (m.f[0] as unknown as { startAttack(i: string): void }).startAttack(id); m.step([emptyPad(), i > 60 ? foe() : emptyPad()]); hits.push(...m.hits.map(h => ({ ...h }))); fell ||= m.f[0].mode !== 'stand'; } return { hits, fell, m }; };
  // every strike reaches a standing opponent from its own range and leaves the striker on their feet
  for (const id of Object.keys(MOVES)) { const r = go(id, emptyPad); check(`${id} lands`, r.hits.length > 0, `${r.hits.length} contacts`); check(`${id} keeps balance`, !r.fell); }
  // aim is honoured
  const at = (id: string, re: RegExp) => { const r = go(id, emptyPad).hits.filter(h => h.J > 3); check(`${id} finds its target`, r.some(h => re.test(h.region)), r.map(h => h.region).join()); };
  at('cross', /chin|jaw|mouth|nose|cheek|eye/); at('low', /thigh|shin/); at('liver', /liver|ribs|solar|belly|arm|kidney/); at('bcross', /solar|belly|sternum|ribs|liver/);
  // a guard saves the head
  const sum = (h: Hit[]) => h.reduce((a, x) => a + x.dmg, 0), open = sum(go('cross', emptyPad).hits), shut = sum(go('cross', () => ({ ...emptyPad(), block: true })).hits); check('blocking cuts the damage of a cross', shut < open * .5, `${open.toFixed(2)} open, ${shut.toFixed(2)} blocked`);
  // over a spread of ranges, a clean cross carries clearly more than a clean jab, and no kick topples its owner
  const clean = (id: string) => { const J = [-.06, .02, .1].map(b => Math.max(0, ...go(id, emptyPad, b).hits.filter(h => h.by === 0 && !/hand|arm/.test(h.region)).map(h => h.J))); return J.reduce((a, b) => a + b, 0) / J.length; };
  const jab = clean('jab'), cross = clean('cross'); check('cross hits harder than jab', cross > jab * 1.15, `${cross.toFixed(1)} vs ${jab.toFixed(1)} N·s`);
  for (const id of ['round', 'high', 'lhigh', 'low']) check(`${id} is steady at every range`, [0, .04, .14].every(b => !go(id, emptyPad, b).fell));
  // buttons
  const D = { up: false, down: false, fwd: false, back: false }; check('neutral lead punch is a jab', resolve('lp', D, 1, false) === 'jab'); check('forward lead punch is a hook', resolve('lp', { ...D, fwd: true }, 1, false) === 'hook'); check('close forward lead punch is an elbow', resolve('lp', { ...D, fwd: true }, .5, false) === 'elbow'); check('low rear kick is a low kick', resolve('rk', { ...D, down: true }, 1, false) === 'low'); check('clinched rear kick is a knee', resolve('rk', D, .5, true) === 'knee');
}
