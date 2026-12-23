// Turns the store plan into GPU meshes.
import * as THREE from 'three';
import { Items } from './items.js';
import { makeArchetypes, GB } from './geom.js';
import { buildStore, voxelize } from './layout.js';
import { layerOf } from '../render/textures.js';
import { VOL } from '../config.js';
import { rng } from '../util.js';
export function singleInst(gb, layer) {
  // wrap a merged GB as a one-instance item mesh
  const g = gb.build();
  const a = (v, n = 4) => new THREE.InstancedBufferAttribute(new Float32Array(v), n);
  g.setAttribute('iA', a([0, 0, 0, layer]));
  g.setAttribute('iQ', a([0, 0, 0, 1]));
  g.setAttribute('iD', a([1, 1, 1, 0.37]));
  g.setAttribute('iS', a([0, 0, 0, 0]));
  g.instanceCount = 1;
  return g;
}
export function multiInst(gb, list, layer) {
  const g = gb.build(),
    n = list.length,
    A = new Float32Array(n * 4),
    Q = new Float32Array(n * 4),
    D = new Float32Array(n * 4),
    S = new Float32Array(n * 4);
  list.forEach(([x, y, z], i) => {
    A.set([x, y, z, layer], i * 4);
    Q[i * 4 + 3] = 1;
    D.set([1, 1, 1, (i * 0.618) % 1], i * 4);
  });
  for (const [k, v] of [
    ['iA', A],
    ['iQ', Q],
    ['iD', D],
    ['iS', S],
  ])
    g.setAttribute(k, new THREE.InstancedBufferAttribute(v, 4));
  g.instanceCount = n;
  return g;
}
function wrap(name, geo, count = 1) {
  return {
    arch: { name },
    near: geo,
    far: geo,
    count,
    sphere: new THREE.Sphere(new THREE.Vector3(0, 5, 0), 200),
    box: new THREE.Box3(new THREE.Vector3(-99, -9, -99), new THREE.Vector3(99, 99, 99)),
    flush() {},
  };
}
export function buildWorld(pipe) {
  const archs = makeArchetypes(rng(4)),
    items = new Items(76000, archs),
    store = buildStore(items, archs, layerOf),
    plain = layerOf('_plain');
  pipe.init(layerOf('_signs'));
  items.finalize((m) => {
    pipe.addItems(m);
  });
  items.settle();
  items.flush();
  pipe.addItems(wrap('static', singleInst(store.B, plain)), { always: true });
  pipe.addItems(wrap('ceil', singleInst(store.C, plain)), { always: true, noShadow: true, noRefl: true });
  // joists and lamps in 24 m wide groups so frustum culling can drop them
  for (let gx = 0; gx < 4; gx++)
    for (let gz = 0; gz < 3; gz++) {
      const inb = ([x, , z]) => Math.min(3, Math.floor((x + 48) / 24)) === gx && Math.min(2, Math.floor((z + 36) / 24)) === gz;
      for (const [nm, gb, l] of [
        ['joist', store.joist, store.joistAt],
        ['lamp', store.lampGeo, store.lamps],
      ]) {
        const at = l.filter(inb);
        if (!at.length) continue;
        const m = wrap(nm, multiInst(gb, at, plain), at.length);
        m.box = new THREE.Box3(
          new THREE.Vector3(-48 + gx * 24 - 1, 7, -36 + gz * 24 - 6),
          new THREE.Vector3(-24 + gx * 24 + 1, 10.4, -12 + gz * 24 + 6),
        );
        m.box.getBoundingSphere(m.sphere);
        pipe.addItems(m, { noShadow: true, noRefl: true });
      }
    }
  voxelize(items, store, VOL, pipe.occData);
  pipe.occ.needsUpdate = true;
  return { items, archs, store };
}
export { GB };
