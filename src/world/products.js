// Every product on the shelves is a real instanced mesh. Shapes are unit-sized and scaled per item; art comes from one label atlas.
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/jsm/BufferGeometryUtils.js';
import { assets } from '../core/assets.js';
import { patch, reg } from '../render/materials.js';
import { PRODUCTS, BY_ID } from '../data/products.js';
const SW = { side: .125, cap: .375, metal: .625, inner: .875 }, V0 = 34 / 512; // swatch strip lives under the art
function finish(g, mr, uvFn) { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const r = uvFn(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), uv.getX(i), uv.getY(i)); uv.setXY(i, r[0], r[1]); a[i * 2] = mr[0]; a[i * 2 + 1] = mr[1]; } g.setAttribute('aMR', new THREE.BufferAttribute(a, 2)); return g; }
const sw = k => () => [SW[k], .03], art = (u, v) => [u, V0 + v * (1 - V0)];
function lathe(pts, seg = 12) { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg); g.rotateY(Math.PI / seg); return g; }
// lathe whose texture shows the art on the front half and again on the back, using its own angular coordinate so the seam never smears
const label = (y0, y1, r, seg, mr) => {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, seg, 1, true).translate(0, (y0 + y1) / 2, 0).toNonIndexed(), p = g.attributes.position, uv = g.attributes.uv; finish(g, mr, (x, y, z, nx, ny, nz, u, v) => art(0, v));
  for (let t = 0; t < p.count; t += 3) { const front = p.getZ(t) + p.getZ(t + 1) + p.getZ(t + 2) >= 0, sg = front ? 1 : -1; for (let k = t; k < t + 3; k++) uv.setX(k, Math.min(1, Math.max(0, Math.atan2(p.getX(k) * sg, p.getZ(k) * sg) / Math.PI + .5))); } return g;
};
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const ni = g => (g.index ? g.toNonIndexed() : g);
const merge = a => { const g = mergeGeometries(a.map(ni)); g.computeBoundingSphere(); return g; };
const SHAPES = { // all: width 1 (x), height 1 (y from 0), depth 1 (z centred), front +Z
  bag() { const g = new THREE.BoxGeometry(1, 1, 1, 4, 6, 1).translate(0, .5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), s = Math.sign(p.getZ(i)); const f = Math.sqrt(Math.max(0, 1 - (y * 2 - 1) ** 6)) * Math.sqrt(Math.max(0, 1 - Math.abs(x * 2) ** 4 * .85)); const wr = .04 * Math.sin(x * 17 + y * 9) * Math.sin(y * 23); p.setZ(i, s * (.03 + .47 * f + wr * f)); if (y < .02 || y > .98) p.setX(i, x * .98); else p.setX(i, x * (.93 + .05 * Math.abs(y - .5) * 2)); } g.computeVertexNormals(); return finish(g, [.25, .32], (x, y, z, nx, ny, nz, u, v) => Math.abs(z) > .02 ? art(z > 0 ? x + .5 : .5 - x, y) : art(x + .5, y)); },
  pouch() { const g = new THREE.BoxGeometry(1, 1, 1, 2, 4, 1).translate(0, .5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i); p.setZ(i, Math.sign(p.getZ(i)) * (.08 + .42 * (1 - (y * 2 - 1) ** 4) * (1 - Math.abs(x * 2) ** 4 * .7))); } g.computeVertexNormals(); return finish(g, [.15, .35], (x, y, z) => art(z >= 0 ? x + .5 : .5 - x, y)); },
  box() { const g = box(1, 1, 1, 0, .5, 0); return finish(g, [0, .45], (x, y, z, nx, ny, nz) => Math.abs(nz) > .5 ? art(nz > 0 ? x + .5 : .5 - x, y) : ny > .5 ? art(x + .5, .5 - z) : [SW.side, .03]); },
  flat() { const g = box(1, 1, 1, 0, .5, 0); return finish(g, [.1, .32], (x, y, z, nx, ny, nz) => ny > .5 ? art(x + .5, .5 - z) : nz > .5 ? art(x + .5, .38 + y * .24) : [SW.side, .03]); },
  can() { return merge([label(.03, .97, .492, 14, [0, .5]), finish(lathe([[0, .94], [.45, .94], [.47, 1], [.5, 1], [.5, .965], [.488, .95]].reverse(), 14), [.9, .3], sw('metal')), finish(lathe([[.488, .05], [.5, .035], [.5, 0], [0, .01]].reverse(), 14), [.9, .3], sw('metal'))]); },
  drinkcan() { return merge([label(.08, .88, .5, 14, [.75, .28]), finish(lathe([[.5, .88], [.41, .97], [.41, 1], [.37, .965], [0, .965]].reverse(), 14), [.95, .25], sw('metal')), finish(lathe([[0, .02], [.38, 0], [.5, .08]], 14), [.95, .25], sw('metal'))]); },
  bottle() { return merge([label(.3, .62, .502, 12, [0, .4]), finish(lathe([[0, .01], [.4, 0], [.49, .04], [.49, .3], [.47, .31], [.47, .61], [.49, .62], [.48, .68], [.36, .8], [.21, .9], [.2, .93]], 12), [.05, .12], sw('inner')), finish(lathe([[.23, .92], [.23, .995], [0, 1]], 10), [0, .4], sw('cap'))]); },
  glass() { return merge([label(.28, .52, .502, 12, [0, .5]), finish(lathe([[0, .01], [.46, 0], [.5, .03], [.49, .56], [.4, .66], [.24, .78], [.21, .93]], 12), [.05, .1], sw('inner')), finish(lathe([[.24, .93], [.25, .98], [.2, 1], [0, 1]], 10), [.9, .3], sw('cap'))]); },
  carton() { const a = finish(box(1, .76, 1, 0, .38, 0), [0, .5], (x, y, z, nx, ny, nz) => Math.abs(nz) > .5 ? art(nz > 0 ? x + .5 : .5 - x, y / .76) : Math.abs(nx) > .5 ? art(.5 + z * Math.sign(-nx), y / .76) : [SW.side, .03]); const r = new THREE.BufferGeometry(); const P = [[-.5, .76, .5], [.5, .76, .5], [.5, .94, .04], [-.5, .94, .04], [.5, .76, -.5], [-.5, .76, -.5], [-.5, .94, -.04], [.5, .94, -.04]], T = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 1, 4, 7, 1, 7, 2, 5, 0, 3, 5, 3, 6], v = []; for (const i of T) v.push(...P[i]); r.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(T.length * 2).fill(0), 2)); r.computeVertexNormals(); return merge([a, finish(r, [0, .5], sw('side')), finish(box(1, .09, .06, 0, .955, 0), [0, .5], sw('cap'))]); },
  cup() { return merge([(() => { const g = label(.02, .95, .5, 12, [0, .55]), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = .74 + .26 * p.getY(i); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; })(), finish(lathe([[.5, .95], [.52, .97], [.5, 1], [0, .985]], 12), [0, .4], sw('cap'))]); },
  coffee() { return SHAPES.cup(); },
  jug() { return merge([finish(box(1, .8, 1, 0, .4, 0), [0, .35], (x, y, z, nx, ny, nz) => Math.abs(nz) > .5 && y < .81 ? art(nz > 0 ? x + .5 : .5 - x, y / .8) : [SW.side, .03]), finish(new THREE.CylinderGeometry(.12, .3, .1, 8).translate(-.18, .85, 0), [0, .35], sw('side')), finish(new THREE.CylinderGeometry(.16, .16, .1, 10).scale(1, 1, 1.4).translate(-.18, .95, 0), [0, .45], sw('cap')), finish(box(.3, .1, .3, .3, .86, 0), [0, .4], sw('side'))]); },
  pack() { return finish(box(1, 1, 1, 0, .5, 0), [.05, .28], (x, y, z, nx, ny, nz) => Math.abs(nz) > .5 ? art(nz > 0 ? x + .5 : .5 - x, y) : ny > .5 ? [SW.cap, .03] : [SW.side, .03]); },
  hotdog() { const cap = (r, l, y, z, mr, s) => finish(new THREE.CapsuleGeometry(r, l, 3, 8).rotateZ(Math.PI / 2).scale(1, 1, 1).translate(0, y, z), mr, sw(s)); const g = merge([cap(.055, .84, .3, .035, [0, .75], 'side'), cap(.055, .84, .3, -.035, [0, .75], 'side'), cap(.04, .9, .36, 0, [0, .3], 'cap'), finish(box(1.02, .02, .2, 0, .2, 0), [0, .6], sw('metal'))]); g.scale(1, 2.4, 6); g.translate(0, -.45, 0); return g; },
};
const CELL = PRODUCTS.map((p, i) => new THREE.Vector4((i % 8) / 8, 1 - (((i / 8) | 0) + 1) / 6, 1 / 8, 1 / 6));
export const shapeOf = p => (p.shape === 'box' && p.size[1] < .035 ? 'flat' : p.shape);
const geos = {}; const geo = s => geos[s] ??= SHAPES[s]();
let mat; const material = () => mat ??= reg(patch(new THREE.MeshStandardMaterial({ map: assets.tex.labels }), { gi: 'probe', product: true }), false);
/** a single product as its own mesh (held items, counter goods, customers' hands) */
export function productMesh(id) {
  const p = BY_ID[id], g = geo(shapeOf(p)).clone(), c = CELL[PRODUCTS.indexOf(p)], a = new Float32Array(g.attributes.position.count * 4); for (let i = 0; i < a.length; i += 4) c.toArray(a, i); g.setAttribute('iCell', new THREE.BufferAttribute(a, 4)); const m = new THREE.Mesh(g, material()); m.scale.set(...p.size); m.castShadow = true; m.receiveShadow = true; const o = new THREE.Group(); o.add(m); o.userData.product = id; o.userData.h = p.size[1]; return o;
}
export class Stock {
  constructor(world) { this.world = world; this.slots = []; this.group = new THREE.Group(); world.root.add(this.group); }
  build() {
    const by = {}, rnd = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
    this.world.data.slots.forEach(([id, x, y, z, dx, dz, n, shelf], i) => { const s = { i, id, x, y, z, dx, dz, n, count: n, shelf, inst: [] }; this.slots.push(s); const k = shapeOf(BY_ID[id]); (by[k] ??= []).push(s); }); this.mesh = {};
    for (const k in by) { const g = geo(k).clone(); let N = 0; for (const s of by[k]) { s.first = N; N += s.n; } const cells = new Float32Array(N * 4); const im = new THREE.InstancedMesh(g, material(), N); im.receiveShadow = true; im.castShadow = false; this.mesh[k] = im; for (const s of by[k]) { s.im = im; for (let q = 0; q < s.n; q++) { CELL[PRODUCTS.indexOf(BY_ID[s.id])].toArray(cells, (s.first + q) * 4); s.inst.push([(rnd(s.i, q) - .5) * .2, (rnd(s.i, q + 9) - .5) * .012]); } this.place(s); } g.setAttribute('iCell', new THREE.InstancedBufferAttribute(cells, 4)); im.computeBoundingSphere(); this.group.add(im); }
    return this;
  }
  /** items sit from the back of the shelf forward, so a sold item leaves a visible gap at the front */
  place(s) { const p = BY_ID[s.id], [w, h, d] = p.size, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), r = Math.atan2(s.dx, s.dz); for (let q = 0; q < s.n; q++) { const on = q >= s.n - s.count, back = d / 2 + q * (d + .006), j = s.inst[q]; Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r + j[0] * (p.shape === 'can' || p.shape === 'bottle' ? 2.4 : .5)); s.im.setMatrixAt(s.first + q, M.compose(new THREE.Vector3(s.x - s.dx * back + s.dz * j[1], s.y, s.z - s.dz * back + s.dx * j[1]), Q, on ? new THREE.Vector3(w, h, d) : new THREE.Vector3(0, 0, 0))); } s.im.instanceMatrix.needsUpdate = true; }
  setCount(s, c) { c = Math.max(0, Math.min(s.n, c)); if (c === s.count) return; s.count = c; this.place(s); }
  slotsFor(id) { return this.slots.filter(s => s.id === id); }
  take(id, near) { const l = this.slotsFor(id).filter(s => s.count > 0); if (!l.length) return null; if (near) l.sort((a, b) => Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z)); this.setCount(l[0], l[0].count - 1); return l[0]; }
  /** station-changes horror: every label on these shelves becomes one product */
  relabel(id) { const c = id && CELL[PRODUCTS.indexOf(BY_ID[id])]; for (const s of this.slots) { const a = s.im.geometry.attributes.iCell; for (let q = 0; q < s.n; q++) (c || CELL[PRODUCTS.indexOf(BY_ID[s.id])]).toArray(a.array, (s.first + q) * 4); a.needsUpdate = true; } }
}
