import { World, Body, Joint } from '../src/core/physics.ts';
import { qaxis } from '../src/core/math.ts';
import { ok, near } from './assert.ts';
export function run() {
  { // box settles on the floor
    const w = new World(); w.planes.push({ n: [0, 1, 0], d: 0, mat: 0 });
    const b = w.addBody(new Body(20, [0.8, 0.8, 0.8])); b.p = [0, 1, 0]; b.q = qaxis([1, 0, 0], 0.3); w.addShape({ body: b, p0: [0, 0, 0], r: 0, half: [.25, .25, .25], soft: 60 });
    for (let i = 0; i < 360; i++) w.step(1 / 120); near('crate rests on floor', b.p[1], 0.25, 0.01); near('crate stops', Math.hypot(...b.v), 0, 0.02);
  }
  { // pendulum keeps its joint together and roughly its energy
    const w = new World(), a = w.addBody(new Body(1e9, [1e9, 1e9, 1e9])); a.gravity = 0; const b = w.addBody(new Body(2, [.02, .002, .02])); b.p = [0.3, 0, 0]; b.q = qaxis([0, 0, 1], Math.PI / 2); b.angDamp = b.linDamp = 0;
    w.joints.push(new Joint({ a, b, la: [0, 0, 0], lb: [0, 0.3, 0], name: 'p', min: [-3, -3, -3], max: [3, 3, 3] })); let e = 0;
    for (let i = 0; i < 1200; i++) { w.step(1 / 120); const t = b.toWorld([0, .3, 0]); e = Math.max(e, Math.hypot(...t)); }
    ok('pendulum joint error < 4 mm', e < 0.004, e); 
    const E = 0.5 * 2 * (b.v[0] ** 2 + b.v[1] ** 2 + b.v[2] ** 2) + 0.5 * .02 * b.w[2] ** 2 + 2 * 9.81 * b.p[1]; ok('pendulum energy drift < 2 J in 10 s', Math.abs(E) < 2, E);
  }
  { // elastic-free collision conserves momentum
    const w = new World(); w.g = 0; const a = w.addBody(new Body(3, [.01, .01, .01])), b = w.addBody(new Body(5, [.02, .02, .02])); a.v = [9, 0, 0]; b.p = [.5, 0.02, 0];
    w.addShape({ body: a, p0: [0, 0, 0], r: .05, part: 1, soft: 45 }); w.addShape({ body: b, p0: [0, 0, 0], r: .1, part: 2, soft: 45 }); let J = 0;
    for (let i = 0; i < 40; i++) { w.step(1 / 120); for (const t of w.touches.values()) J = Math.max(J, t.J); }
    near('momentum conserved', a.v[0] * 3 + b.v[0] * 5, 27, 0.4); ok('impulse recorded', J > 10 && J < 40, J);
  }
}
