// Strikes are described by intent (which limb, what it aims at, how the hips and
// ribcage wind and unwind). The controller turns that into muscle torques; there
// are no key-framed poses anywhere.
export type Aim = 'head' | 'chin' | 'body' | 'liver' | 'thigh' | 'calf';
export type Path = 'straight' | 'hook' | 'upper' | 'over' | 'round' | 'push' | 'knee' | 'elbow';
export interface Move {
  id: string; name: string; limb: 'hand' | 'foot'; side: 'lead' | 'rear'; path: Path; aim: Aim;
  t: [number, number, number];            // wind-up, strike, recovery (s)
  yaw: [number, number];                  // pelvis yaw at wind-up / strike (rad, + brings the rear side forward)
  twist: [number, number];                // extra ribcage yaw on top of the pelvis
  lean: [number, number]; roll: [number, number]; dip: [number, number]; shift: [number, number];
  force: number;                          // peak drive on the striking segment (N)
  firm: number;                           // how hard elbow, shoulder and trunk brace behind the strike (1 = an arm punch)
  through: number;                        // how far past the surface the strike aims (m)
  lunge: number; cost: number; range: number;
}
const m = (id: string, name: string, limb: Move['limb'], side: Move['side'], path: Path, aim: Aim, t: Move['t'], o: Partial<Move>): Move =>
  ({ id, name, limb, side, path, aim, t, yaw: [-.6, -.6], twist: [0, 0], lean: [.1, .14], roll: [0, 0], dip: [.02, .03], shift: [0, .06], firm: 1, force: 420, through: .1, lunge: .5, cost: 5, range: 1.0, ...o });

export const MOVES: Record<string, Move> = Object.fromEntries([
  m('jab', 'Jab', 'hand', 'lead', 'straight', 'head', [.05, .11, .2], { yaw: [-.55, -.74], twist: [0, -.3], lean: [.1, .22], shift: [0, .1], firm: .7, force: 240, through: .07, lunge: 1.0, cost: 3, range: 0.81 }),
  m('cross', 'Cross', 'hand', 'rear', 'straight', 'chin', [.09, .12, .27], { yaw: [-.85, .55], twist: [-.18, .42], lean: [.08, .3], shift: [-.04, .15], dip: [.04, .05], firm: 1.5, force: 1300, through: .2, lunge: 1.6, cost: 7, range: 0.78 }),
  m('hook', 'Lead hook', 'hand', 'lead', 'hook', 'chin', [.1, .12, .28], { yaw: [-.15, -1.0], twist: [.28, -.34], roll: [-.08, .04], shift: [.02, .06], dip: [.05, .03], force: 620, through: .16, lunge: .7, cost: 7, range: 0.7 }),
  m('rhook', 'Rear hook', 'hand', 'rear', 'hook', 'head', [.12, .13, .32], { yaw: [-.85, .45], twist: [-.25, .4], roll: [.05, -.1], shift: [-.03, .1], dip: [.05, .05], force: 660, through: .16, lunge: .8, cost: 8, range: 0.72 }),
  m('over', 'Overhand', 'hand', 'rear', 'over', 'head', [.13, .15, .38], { yaw: [-.85, .4], twist: [-.25, .42], lean: [.1, .38], roll: [0, -.24], shift: [-.03, .15], dip: [.07, .13], force: 700, through: .16, lunge: 1.3, cost: 10, range: 0.8 }),
  m('upper', 'Lead uppercut', 'hand', 'lead', 'upper', 'chin', [.12, .12, .3], { yaw: [-.3, -.75], twist: [.2, -.2], lean: [.22, .0], roll: [-.12, 0], dip: [.11, .02], shift: [.03, .08], force: 640, through: .15, lunge: .6, cost: 7, range: 0.64 }),
  m('rupper', 'Rear uppercut', 'hand', 'rear', 'upper', 'chin', [.14, .13, .34], { yaw: [-.8, .3], twist: [-.2, .35], lean: [.25, -.02], roll: [.12, -.06], dip: [.12, .015], shift: [-.02, .12], force: 800, through: .19, lunge: .9, cost: 9, range: 0.63 }),
  m('bjab', 'Body jab', 'hand', 'lead', 'straight', 'body', [.08, .12, .24], { yaw: [-.55, -.78], twist: [0, -.25], lean: [.2, .4], dip: [.16, .2], force: 440, through: .1, lunge: 1.6, cost: 4, range: 0.71 }),
  m('bcross', 'Body cross', 'hand', 'rear', 'straight', 'body', [.11, .13, .3], { yaw: [-.75, .32], twist: [-.15, .4], lean: [.22, .42], dip: [.17, .21], shift: [-.03, .13], force: 700, through: .13, lunge: 1.6, cost: 8, range: 0.69 }),
  m('liver', 'Liver hook', 'hand', 'lead', 'hook', 'liver', [.13, .13, .32], { yaw: [-.1, -.95], twist: [.3, -.3], lean: [.24, .24], roll: [-.24, -.1], dip: [.17, .12], shift: [.04, .08], force: 680, through: .16, lunge: .8, cost: 8, range: 0.66 }),
  m('elbow', 'Lead elbow', 'hand', 'lead', 'elbow', 'head', [.08, .11, .28], { yaw: [-.2, -.9], twist: [.25, -.45], shift: [.03, .13], force: 1050, through: .2, lunge: 1.2, cost: 6, range: 0.52 }),
  m('relbow', 'Rear elbow', 'hand', 'rear', 'elbow', 'head', [.09, .12, .3], { yaw: [-.8, .5], twist: [-.2, .5], shift: [0, .15], force: 1100, through: .22, lunge: 1.2, cost: 7, range: 0.52 }),
  m('teep', 'Push kick', 'foot', 'lead', 'push', 'body', [.16, .15, .34], { yaw: [-.45, -.3], lean: [.0, -.2], dip: [.0, -.01], shift: [-.03, .2], force: 1000, through: .16, lunge: .9, cost: 9, range: 0.92 }),
  m('round', 'Roundhouse', 'foot', 'rear', 'round', 'body', [.17, .19, .42], { yaw: [-.55, 1.25], twist: [.1, -.15], lean: [.05, -.12], roll: [0, -.38], dip: [.02, -.02], shift: [.04, .05], force: 1050, through: .22, lunge: .8, cost: 13, range: 0.96 }),
  m('high', 'Head kick', 'foot', 'rear', 'round', 'head', [.18, .22, .5], { yaw: [-.45, 1.45], twist: [.1, -.2], lean: [.04, -.1], roll: [0, -.42], dip: [.0, -.04], shift: [.04, .02], force: 1150, through: .22, lunge: .9, cost: 17, range: 0.92 }),
  m('low', 'Low kick', 'foot', 'rear', 'round', 'thigh', [.13, .17, .36], { yaw: [-.6, .85], twist: [-.05, 0], lean: [.08, .02], roll: [0, -.16], dip: [.05, .05], shift: [.04, .05], force: 1000, through: .22, lunge: .8, cost: 10, range: 0.95 }),
  m('calf', 'Calf kick', 'foot', 'lead', 'round', 'calf', [.11, .15, .32], { yaw: [-.4, -1.25], twist: [.1, .1], lean: [.05, -.04], roll: [0, .14], dip: [.04, .04], shift: [-.06, -.03], force: 800, through: .2, lunge: .7, cost: 8, range: 0.94 }),
  m('lhigh', 'Lead head kick', 'foot', 'lead', 'round', 'head', [.19, .21, .48], { yaw: [-.1, -1.6], twist: [0, .2], lean: [.04, -.1], roll: [0, .4], dip: [0, -.03], shift: [-.08, -.03], force: 1050, through: .2, lunge: .9, cost: 15, range: 0.9 }),
  m('knee', 'Knee', 'foot', 'rear', 'knee', 'body', [.13, .15, .34], { yaw: [-.5, .55], twist: [0, -.1], lean: [.12, -.26], dip: [.02, -.03], shift: [.05, .16], force: 1150, through: .14, lunge: 1.3, cost: 11, range: 0.56 }),
  m('lknee', 'Lead knee', 'foot', 'lead', 'knee', 'body', [.15, .15, .34], { yaw: [-.4, -.85], twist: [0, .1], lean: [.1, -.24], dip: [.02, -.03], shift: [.02, .16], force: 1050, through: .13, lunge: 1.2, cost: 10, range: 0.55 })
].map(x => [x.id, x]));

export type Button = 'lp' | 'rp' | 'lk' | 'rk';
/** One-button fighting: each tap throws the next strike a trained fighter would. n counts strikes thrown in a row. */
const STRING = {
  punch: { far: ['jab', 'cross', 'hook', 'cross'], near: ['hook', 'rupper', 'hook', 'cross'], up: ['rupper', 'hook'], down: ['bcross', 'liver'], held: ['rupper', 'liver'] },
  kick: { far: ['round', 'low', 'high'], near: ['knee', 'lknee'], up: ['high', 'lhigh'], down: ['low', 'calf'], held: ['knee', 'lknee'] } } as const;
export function chain(btn: 'punch' | 'kick', dir: { up: boolean; down: boolean; back: boolean }, gap: number, clinched: boolean, n: number): string {
  const S = STRING[btn]; if (btn === 'kick' && dir.back && !clinched && !dir.up && !dir.down) return 'teep'; const l: readonly string[] = clinched ? S.held : dir.up ? S.up : dir.down ? S.down : gap < (btn === 'kick' ? .66 : .7) ? S.near : S.far; return l[n % l.length];
}
/** Button + held direction -> strike. Range decides between a punch and an elbow, a kick and a knee. */
export function resolve(btn: Button, dir: { up: boolean; down: boolean; fwd: boolean; back: boolean }, gap: number, clinched: boolean): string {
  const close = gap < 0.66;
  if (clinched) return btn === 'lp' ? (dir.down ? 'liver' : 'elbow') : btn === 'rp' ? (dir.up ? 'rupper' : 'relbow') : btn === 'lk' ? 'lknee' : 'knee';
  switch (btn) {
    case 'lp': return dir.down ? (dir.fwd || close ? 'liver' : 'bjab') : dir.up ? 'upper' : dir.fwd ? (close ? 'elbow' : 'hook') : 'jab';
    case 'rp': return dir.down ? 'bcross' : dir.up ? 'rupper' : dir.fwd ? (close ? 'relbow' : 'rhook') : dir.back ? 'over' : 'cross';
    case 'lk': return dir.down ? 'calf' : dir.up ? 'lhigh' : close || (dir.fwd && gap < 0.95) ? 'lknee' : 'teep';
    case 'rk': return dir.down ? 'low' : dir.up ? 'high' : close || (dir.fwd && gap < 0.95) ? 'knee' : 'round';
  }
}
