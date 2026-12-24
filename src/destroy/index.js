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
import { heightAt } from '../world/street.js';
export class Destroy {
  static async make(R, W, q) { if (!(await loadPhys())) return null; return new Destroy(R, W, q); }
  constructor(R, W, q) {
    this.R = R; this.W = W; this.q = q; const X = W.dx; this.X = X; this.fxs = {}; this.E = new Engine({ height: (x, z) => this.height(x, z) });  this.layer = new PieceLayer(this.E, X.mats.std); R.layers.splice(R.layers.indexOf(X.SL) + 1, 0, this.layer); const E = this.E; R.air = new Air(R, AIR[q.air || 'medium']); this.fx = new Fx(this, R.air); E.fx = new Proxy(this.fx, { get: (t, k) => (typeof t[k] === 'function' ? t[k].bind(t) : t[k] || (() => 0)) });
    const bq = { low: [900, 6000, 500], medium: [2000, 12000, 900], high: [3200, 20000, 1300], ultra: [4200, 28000, 1600] }[q.air || 'medium']; const B = (this.fx.bits = new BitLayer({ fly: bq[0], lie: bq[1], sprites: bq[2], height: (x, z) => this.height(x, z), cast: (o, d, L) => E.phys.cast(o, d, L, GR.ray) })); B.near = (x, y, z) => { for (const s of E.structs) { const b = s.bb, O = s.O; if (x > b[0] + O[0] - 1 && x < b[3] + O[0] + 1 && z > b[2] + O[2] - 1 && z < b[5] + O[2] + 1 && y < b[4] + O[1] + 1) return true; } return false; }; R.layers.push(B);
    for (const [F, chunk] of X.fences) for (const e of F.log) fenceThing(E, F, e, (e) => { this.blank(chunk, e.i[0], e.i[1]); const d = chunk.g.range('detail')[0]; this.blank(chunk, d + e.j[0], d + e.j[1]); });
    for (const H of X.houses) houseThing(E, H, { site: W.site, R });
  }
  height(x, z) { return heightAt(x, z); }
  blank(c, a, b) { if (b <= a) return; gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, c.g.ib); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, a * c.g.is, new Uint8Array((b - a) * c.g.is)); this.R.staticShadow = false; }
  update(dt, cam) { this.E.update(dt, cam); this.fx.update(dt); }
}
