// Ties the destruction engine to the neighbourhood: registers what can break, swaps scenery for pieces, feeds effects.
import { gl } from '../core/gl.js';
import { Engine } from './engine.js';
import { loadPhys } from './phys.js';
import { PieceLayer } from './layer.js';
import { fenceThing } from './fences.js';
import { houseThing } from './houses.js';
import { heightAt } from '../world/street.js';
export class Destroy {
  static async make(R, W, q) { if (!(await loadPhys())) return null; return new Destroy(R, W, q); }
  constructor(R, W, q) {
    this.R = R; this.W = W; this.q = q; const X = W.dx; this.X = X; this.fxs = {}; this.E = new Engine({ height: (x, z) => this.height(x, z) }); this.E.fx = new Proxy(this.fxs, { get: (t, k) => t[k] || (() => 0) }); this.layer = new PieceLayer(this.E, X.mats.std); R.layers.splice(R.layers.indexOf(X.SL) + 1, 0, this.layer); const E = this.E;
    for (const [F, chunk] of X.fences) for (const e of F.log) fenceThing(E, F, e, (e) => { this.blank(chunk, e.i[0], e.i[1]); const d = chunk.g.range('detail')[0]; this.blank(chunk, d + e.j[0], d + e.j[1]); });
    for (const H of X.houses) houseThing(E, H, { site: W.site, R });
  }
  height(x, z) { return heightAt(x, z); }
  blank(c, a, b) { if (b <= a) return; gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, c.g.ib); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, a * c.g.is, new Uint8Array((b - a) * c.g.is)); this.R.staticShadow = false; }
  update(dt, cam) { this.E.update(dt, cam); }
}
