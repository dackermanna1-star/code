// Ties the destruction engine to the neighbourhood: registers what can break, swaps scenery for pieces, feeds effects.
import { gl } from '../core/gl.js';
import { Engine } from './engine.js';
import { loadPhys } from './phys.js';
import { PieceLayer } from './layer.js';
import { fenceThing } from './fences.js';
import { houseThing } from './houses.js';
import { Fx } from './fx.js';
import { Air, AIR } from '../render/air.js';
import { BitLayer } from '../render/bits.js';
import { GR } from './phys.js';
import { Stuff } from './stuff.js';
import { Ropes } from './ropes.js';
import { Trees } from './trees.js';
import { heightAt } from '../world/street.js';
import { Scars } from './scars.js';
import { planOf, finish } from './carplan.js';
import { Cars } from './cars.js';
import { Relight } from './relight.js';
// loose bodies in the solver, splinters of pieces that may still be cut
const LIM = { low: { bodies: 110, frag: 4500 }, medium: { bodies: 190, frag: 7500 }, high: { bodies: 280, frag: 9000 }, ultra: { bodies: 360, frag: 12000 } };
export class Destroy {
  // drv: the Driver, owner of all cars that have left their place
  static async make(R, W, q, drv) { if (!(await loadPhys())) return null; return new Destroy(R, W, q, drv); }
  constructor(R, W, q, drv) { this.bad = 0;
    this.R = R; this.W = W; this.q = q; const X = W.dx; this.X = X; this.fxs = {}; const lim = LIM[q.air || 'medium']; this.E = new Engine({ height: (x, z) => this.height(x, z), lim }); this.most = lim.bodies; this.cost = 0;  this.layer = new PieceLayer(this.E, X.mats.std); R.layers.splice(R.layers.indexOf(X.SL) + 1, 0, this.layer); const E = this.E; R.air = new Air(R, AIR[q.air || 'medium']); this.fx = new Fx(this, R.air); E.fx = new Proxy(this.fx, { get: (t, k) => (typeof t[k] === 'function' ? t[k].bind(t) : t[k] || (() => 0)) });
    const bq = { low: [900, 6000, 500], medium: [2000, 12000, 900], high: [3200, 20000, 1300], ultra: [4200, 28000, 1600] }[q.air || 'medium']; const B = (this.fx.bits = new BitLayer({ fly: bq[0], lie: bq[1], sprites: bq[2], height: (x, z) => this.height(x, z), cast: (o, d, L) => E.phys.cast(o, d, L, GR.ray) })); B.near = (x, y, z) => { for (const s of E.structs) { const b = s.bb, O = s.O; if (x > b[0] + O[0] - 1 && x < b[3] + O[0] + 1 && z > b[2] + O[2] - 1 && z < b[5] + O[2] + 1 && y < b[4] + O[1] + 1) return true; } return false; }; R.layers.push(B);
    for (const [F, chunk] of X.fences) for (const e of F.log) fenceThing(E, F, e, (e) => { this.blank(chunk, e.i[0], e.i[1]); const d = chunk.g.range('detail')[0]; this.blank(chunk, d + e.j[0], d + e.j[1]); });
    for (const H of [...X.houses, ...X.fences.map((q) => q[0])]) { H.a = { age: H.a.age }; H.d = { age: H.d.age }; H.main = null; } /* the finished meshes are on the card; their builders are 80 MB nobody needs again */
    this.stuff = new Stuff(this, X.CL); this.ropes = new Ropes(this, X.CL.WL); R.layers.splice(R.layers.indexOf(X.C.wires) + 1, 0, this.ropes); E.onShelve = (t, s) => { this.stuff.watch = this.stuff.watch.filter((w) => w.st !== s); for (const e of t.H?.hung || []) e.st = e.hang = undefined; }; this.jets = []; this.scars = new Scars(this, q); this.trees = new Trees(this, X.PLT); R.layers.splice(R.layers.indexOf(this.layer) + 1, 0, this.trees.layer);
    this.lit = new Relight(this); for (const H of X.houses) houseThing(E, H, { site: W.site, R, stuff: this.stuff, lit: this.lit }); if (drv) { this.cars = new Cars(this, drv, W.traffic); W.moving.wrecks = this.layer; E.before = (dt) => this.cars.before(dt); } /* the solver's first steps are slow while its code is compiled: take them now */ { const b = E.phys.body({ p: [0, 60, 0] }), c = E.phys.body({ p: [0, 60.9, 0.1] }); for (const x of [b, c]) E.phys.add(E.phys.box(0.5, 0.5, 0.5), x); for (let i = 0; i < 6; i++) E.phys.step(1 / 60, 1); E.phys.kill(b); E.phys.kill(c); }
  }
  carPlan(m) { return finish(planOf(m)); }
  height(x, z) { return heightAt(x, z); }
  scar(at, kg) { this.scars.blast(at, kg); }
  dirt(x, z) { return this.scars.colour(x, z); }
  blank(c, a, b) { if (b <= a) return; gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, c.g.ib); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, a * c.g.is, new Uint8Array((b - a) * c.g.is)); this.R.staticShadow = false; }
  // an electric arc: hard blue-white light, molten metal, a bang. big: a transformer lets go
  zap(p, k = 1) { this.stuff.startle(p, 60); const f = this.fx, r = this.E.r; f.arc(p, k); if (k >= 1) { f.after(0.12, () => f.arc(p, 1.4)); f.after(0.3 + r.f() * 0.3, () => f.arc(p, 0.8)); f.oil(p); } this.snd?.zap?.(p, k); }
  // broken water main under a hydrant
  jet(p, life) { this.jets.push({ p: [p[0], this.height(p[0], p[2]) + 0.05, p[2]], t: 0, life }); this.E.idle = false; this.snd?.jet?.(p, life); }
  // has anything been broken yet?
  get harmed() { return this.E.structs.some((s) => !s.loose) || this.scars.C.length > 0; }
  update(dt, cam) { const t0 = performance.now(); this.work(dt, cam); const c = performance.now() - t0; this.cost += (Math.min(c, 60) - this.cost) * 0.05; /* a slow processor gets fewer loose bodies */ if ((this.tick = (this.tick || 0) + 1) % 30 === 0) { const L = this.E.lim, k = this.cost > 9 ? 0.9 : this.cost < 6 ? 1.04 : 1; L.bodies = Math.round(Math.max(this.most * 0.4, Math.min(this.most, L.bodies * k))); } return c; }
  work(dt, cam) { this.stuff.update(); this.E.update(dt, cam); this.cars?.update(dt); this.trees.update(dt); if (this.ropes.R.length) this.ropes.step(dt); for (const j of this.jets) { j.t += dt; /* the falling water puts out what burns around it */ if (this.fx.fire.on && (j.q = (j.q || 0) + dt) > 0.12) { for (const y of [0.4, 2, 4]) this.fx.fire.quench([j.p[0], j.p[1] + y, j.p[2]], 3.4, j.q * 0.7); j.q = 0; } this.fx.water(j, dt); this.scars.spill(j.p[0], j.p[2], dt); } if (this.jets.length) this.jets = this.jets.filter((j) => j.t < j.life); this.fx.update(dt); this.scars.update(); this.lit.update(dt); }
}
