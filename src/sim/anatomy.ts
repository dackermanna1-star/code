// Anthropometry: segment masses follow de Leva's adult proportions, inertias are
// solid-capsule estimates, joint ranges are human ranges of motion.
import { type V3, RAD } from '../core/math.ts';
import { World, Body, Joint, type Shape } from '../core/physics.ts';

export const P = { pelvis: 0, belly: 1, chest: 2, neck: 3, head: 4, uaL: 5, faL: 6, haL: 7, uaR: 8, faR: 9, haR: 10, thL: 11, shL: 12, ftL: 13, thR: 14, shR: 15, ftR: 16 } as const;
export const PART_NAMES = Object.keys(P);
export const NP = 17;

export interface Build {
  name: string; from: string; height: number; mass: number; power: number; speed: number; chin: number; engine: number; southpaw: boolean;
  look: { skin: V3; hair: V3; hairStyle: 'crop' | 'bald' | 'braids' | 'curls'; beard: number; shorts: V3; trim: V3; tape: V3; bulk: number; fat: number; jaw: number; nose: number; brow: number; eyes: V3; tattoo: number };
  blurb: string;
}

/** Joint centres of the neutral, arms-down stance for a 1.83 m body (metres). X = left, Y = up, Z = forward. */
export const REST = {
  waist: [0, 1.075, -0.01] as V3, thorax: [0, 1.225, -0.01] as V3, c7: [0, 1.515, -0.015] as V3, atlas: [0, 1.612, 0.004] as V3,
  shoulder: [0.187, 1.455, -0.012] as V3, elbow: [0.187, 1.155, -0.012] as V3, wrist: [0.187, 0.893, -0.012] as V3,
  hip: [0.093, 0.955, 0] as V3, knee: [0.093, 0.515, 0] as V3, ankle: [0.093, 0.085, 0] as V3
};
export const COM: V3[] = [
  [0, 0.985, 0], [0, 1.15, 0], [0, 1.36, 0], [0, 1.563, -0.004], [0, 1.712, 0.012],
  [0.187, 1.31, -0.012], [0.187, 1.03, -0.012], [0.187, 0.835, -0.012], [-0.187, 1.31, -0.012], [-0.187, 1.03, -0.012], [-0.187, 0.835, -0.012],
  [0.093, 0.75, 0], [0.093, 0.31, 0], [0.093, 0.04, 0.055], [-0.093, 0.75, 0], [-0.093, 0.31, 0], [-0.093, 0.04, 0.055]];
const MASS = [0.135, 0.12, 0.2, 0.018, 0.058, 0.027, 0.0165, 0.0068, 0.027, 0.0165, 0.0068, 0.133, 0.043, 0.0145, 0.133, 0.043, 0.0145];

export interface Rig { bodies: Body[]; joints: Joint[]; j: Record<string, Joint>; k: number; mass: number; shapes: Shape[]; upper: number; fore: number; thigh: number; shin: number }

export function buildRig(world: World, b: Build, owner: number): Rig {
  const k = b.height / 1.83, bodies: Body[] = [], shapes: Shape[] = [], girth = Math.sqrt(b.mass / 84 / k);
  const caps = (part: number, p0: V3, p1: V3, r: number, soft: number, mu = 0.55) => {
    const c = COM[part], l = (p: V3): V3 => [(p[0] - c[0]) * k, (p[1] - c[1]) * k, (p[2] - c[2]) * k];
    shapes.push(world.addShape({ body: bodies[part], p0: l(p0), p1: l(p1), r: r * k * (part === P.head || part >= 13 && part % 3 === 1 ? 1 : girth), soft, mu, part }));
  };
  const total = MASS.reduce((a, c) => a + c, 0);
  for (let i = 0; i < NP; i++) {
    const m = b.mass * MASS[i] / total; let I: V3;
    const box = (x: number, y: number, z: number): V3 => [m * (y * y + z * z) / 12 * k * k, m * (x * x + z * z) / 12 * k * k, m * (x * x + y * y) / 12 * k * k];
    if (i === P.pelvis) I = box(.36, .24, .24); else if (i === P.belly) I = box(.33, .2, .22); else if (i === P.chest) I = box(.4, .36, .25);
    else if (i === P.neck) I = box(.16, .16, .16); else if (i === P.head) I = box(.19, .25, .22);
    else if (i === 5 || i === 8) I = box(.12, .31, .12); else if (i === 6 || i === 9) I = box(.1, .28, .1); else if (i === 7 || i === 10) I = box(.12, .13, .12);
    else if (i === 11 || i === 14) I = box(.17, .44, .17); else if (i === 12 || i === 15) I = box(.12, .44, .12); else I = box(.12, .1, .28);
    const B = new Body(m, I); B.tag = owner; B.p = [COM[i][0] * k, COM[i][1] * k, COM[i][2] * k]; world.addBody(B); bodies.push(B);
  }
  // collision hull
  caps(P.pelvis, [.07, .975, 0], [-.07, .975, 0], .112, 40); caps(P.belly, [.055, 1.14, .012], [-.055, 1.14, .012], .108, 24);
  caps(P.chest, [.075, 1.41, .005], [-.075, 1.41, .005], .118, 42); caps(P.chest, [.055, 1.285, .012], [-.055, 1.285, .012], .122, 38);
  caps(P.neck, [0, 1.52, -.005], [0, 1.6, 0], .056, 30);
  caps(P.head, [0, 1.748, .008], [0, 1.728, .0], .092, 62, .4); caps(P.head, [0, 1.655, .05], [0, 1.69, .045], .057, 55, .4);
  for (const s of [1, -1]) {
    const o = s > 0 ? 0 : 3; const X = (v: V3): V3 => [v[0] * s, v[1], v[2]];
    caps(P.uaL + o, X([.19, 1.44, -.012]), X([.187, 1.175, -.012]), .05, 34); caps(P.faL + o, X([.187, 1.14, -.012]), X([.187, .915, -.012]), .04, 48);
    caps(P.haL + o, X([.187, .85, -.005]), X([.187, .82, .0]), .045, 70, .45);
    caps(P.thL + o, X([.093, .9, 0]), X([.093, .56, 0]), .076, 30); caps(P.shL + o, X([.093, .49, 0]), X([.093, .13, 0]), .051, 52);
    for (const dx of [-.026, .026]) caps(P.ftL + o, X([.093 + dx, .03, -.05]), X([.093 + dx * 1.35, .03, .165]), .03, 90, 1.05);
  }
  const rel = (p: V3, part: number): V3 => [(p[0] - COM[part][0]) * k, (p[1] - COM[part][1]) * k, (p[2] - COM[part][2]) * k];
  const joints: Joint[] = [], j: Record<string, Joint> = {};
  const join = (name: string, a: number, c: number, at: V3, min: V3, max: V3, hinge = false) => {
    const J = new Joint({ a: bodies[a], b: bodies[c], la: rel(at, a), lb: rel(at, c), name, hinge, min: min.map(x => x * RAD) as V3, max: max.map(x => x * RAD) as V3 });
    joints.push(J); j[name] = J; world.joints.push(J);
  };
  join('waist', P.pelvis, P.belly, REST.waist, [-18, -28, -20], [38, 28, 20]); join('thorax', P.belly, P.chest, REST.thorax, [-18, -34, -20], [36, 34, 20]);
  join('neck', P.chest, P.neck, REST.c7, [-32, -38, -26], [32, 38, 26]); join('head', P.neck, P.head, REST.atlas, [-30, -42, -22], [30, 42, 22]);
  for (const s of [1, -1]) {
    const o = s > 0 ? 0 : 3, L = s > 0 ? 'L' : 'R', X = (v: V3): V3 => [v[0] * s, v[1], v[2]];
    const side = (lo: number, hi: number): [number, number] => s > 0 ? [lo, hi] : [-hi, -lo];
    let z = side(-48, 165), y = side(-95, 95);
    join('sh' + L, P.chest, P.uaL + o, X(REST.shoulder), [-170, y[0], z[0]], [55, y[1], z[1]]);
    join('el' + L, P.uaL + o, P.faL + o, X(REST.elbow), [-148, 0, 0], [0, 0, 0], true);
    join('wr' + L, P.faL + o, P.haL + o, X(REST.wrist), [-50, -95, -25], [50, 95, 25]);
    z = side(-35, 72); y = side(-55, 65);
    join('hip' + L, P.pelvis, P.thL + o, X(REST.hip), [-130, y[0], z[0]], [32, y[1], z[1]]);
    join('kn' + L, P.thL + o, P.shL + o, X(REST.knee), [0, 0, 0], [148, 0, 0], true);
    z = side(-28, 24); join('an' + L, P.shL + o, P.ftL + o, X(REST.ankle), [-28, -28, z[0]], [52, 28, z[1]]);
  }
  return { bodies, joints, j, k, mass: b.mass, shapes, upper: 0.3 * k, fore: 0.262 * k, thigh: 0.44 * k, shin: 0.43 * k };
}

/** Peak voluntary joint torque (N*m), stiffness (N*m/rad), damping (N*m*s/rad) for an 84 kg athlete. */
export const MUSCLE: Record<string, [number, number, number]> = {
  waist: [380, 1300, 120], thorax: [360, 1200, 105], neck: [46, 130, 7], head: [34, 95, 4.2],
  sh: [135, 270, 17], el: [95, 170, 7], wr: [60, 130, 2.6], hip: [310, 900, 70], kn: [270, 650, 30], an: [150, 330, 12]
};
export const muscleOf = (name: string) => MUSCLE[name] ?? MUSCLE[name.slice(0, -1)];

export const ROSTER: Build[] = [
  { name: 'Marek Voss', from: 'Gdynia shipyards', height: 1.86, mass: 88, power: 0.96, speed: 0.95, chin: 0.95, engine: 0.96, southpaw: false, blurb: 'Heavy right hand, patient feet.',
    look: { skin: [.80, .585, .47], hair: [.17, .11, .07], hairStyle: 'crop', beard: .55, shorts: [.075, .085, .10], trim: [.62, .09, .07], tape: [.80, .77, .70], bulk: 1.05, fat: .25, jaw: 1.08, nose: 1.05, brow: 1.1, eyes: [.25, .38, .45], tattoo: 0 } },
  { name: 'Idris Okonjo', from: 'Port Harcourt', height: 1.83, mass: 82, power: 1.0, speed: 1.06, chin: 1.07, engine: 1.05, southpaw: false, blurb: 'Fast hands, better legs.',
    look: { skin: [.40, .245, .175], hair: [.03, .025, .025], hairStyle: 'curls', beard: .12, shorts: [.42, .27, .06], trim: [.86, .80, .66], tape: [.82, .78, .70], bulk: 1.0, fat: .08, jaw: 1.0, nose: 1.12, brow: 1.0, eyes: [.13, .07, .04], tattoo: 0 } },
  { name: 'Tane Rauhina', from: 'Whanganui', height: 1.80, mass: 97, power: 0.98, speed: 0.9, chin: 1.01, engine: 0.88, southpaw: false, blurb: 'Clinches, throws, walks through shots.',
    look: { skin: [.55, .345, .235], hair: [.03, .025, .02], hairStyle: 'bald', beard: .9, shorts: [.055, .16, .135], trim: [.72, .62, .42], tape: [.16, .15, .15], bulk: 1.18, fat: .75, jaw: 1.15, nose: 1.1, brow: 1.15, eyes: [.16, .09, .05], tattoo: 0 } },
  { name: 'Sean Quill', from: 'Limerick', height: 1.78, mass: 76, power: 1.13, speed: 1.12, chin: 1.27, engine: 1.12, southpaw: true, blurb: 'Southpaw. Never stops moving.',
    look: { skin: [.86, .645, .56], hair: [.42, .16, .06], hairStyle: 'crop', beard: .3, shorts: [.06, .16, .30], trim: [.84, .82, .78], tape: [.85, .82, .76], bulk: .93, fat: .05, jaw: .95, nose: .95, brow: .95, eyes: [.22, .42, .30], tattoo: 0 } }
];
