// Store plan. Builds static architecture into a few merged meshes and fills the Items system.
//   z=+36 entrance / checkouts / food court,  z=-36 deli wall,  x<-19 grocery + freezers,  x>17 tall racking
import { W } from '../config.js';
import { rng } from '../util.js';
import { GB } from './geom.js';
import { PRODUCTS } from './products.js';

export const LAMP = { sx: 6, sz: 6, y: 8.35 };
export function buildStore(items, archs, layerOf) {
  const R = rng(20260),
    S = { doors: [], hums: [], vents: [], coolLights: [], emit: [], lamps: [], sheets: [], columns: [], sprinklers: [], glass: [] };
  const plain = layerOf('_plain'),
    wood = layerOf('_wood');
  for (const p of PRODUCTS)
    items.defType(p.id, { arch: p.arch, mat: p.mat, dims: p.dims, mass: p.mass, layer: layerOf(p.id), tags: p.tags, name: p.art.t || p.id });
  const fix = (id, arch, mat, mass, layer, dims, name) =>
    items.defType(id, { arch, mat, dims: dims || archs[arch].dims, mass, layer, tags: [], name });
  items.defType('static', { arch: null, mat: 'steelsoft', dims: [1, 1, 1], mass: 1e4, layer: plain, tags: [], name: 'Fixture' });
  fix('pallet', 'pallet', 'wood', 19, wood, null, 'Wood pallet');
  fix('palletblue', 'pallet', 'wood', 22, layerOf('_blue'), null, 'Blue pallet');
  fix('palletred', 'pallet', 'wood', 22, layerOf('_red'), null, 'Red pallet');
  fix('shelf', 'shelf', 'steel', 46, plain, null, 'Rack beam');
  fix('upright', 'upright', 'steel', 60, plain, null, 'Rack upright');
  fix('sign', 'sign', 'plastic', 0.5, layerOf('_cards'), null, 'Price sign');
  fix('dtable', 'dtable', 'wood', 28, plain, null, 'Display table');
  fix('foodtable', 'foodtable', 'plastic', 46, plain, null, 'Food court table');
  fix('umbrella', 'umbrella', 'textile', 7, plain, null, 'Umbrella');
  fix('register', 'register', 'plastic', 160, plain, null, 'Checkout lane');
  fix('cart', 'cart', 'steelsoft', 24, plain, null, 'Shopping cart');
  fix('flatcart', 'flatcart', 'steelsoft', 34, plain, null, 'Flatbed cart');
  fix('tree', 'tree', 'tree', 14, plain, null, 'Pre-lit tree');
  fix('tvset', 'tvset', 'electronics', 21, layerOf('_screen'), null, 'Display TV');
  fix('extinguisher', 'extinguisher', 'steelsoft', 7, plain, null, 'Fire extinguisher');
  fix('banner0', 'banner', 'plastic', 14, layerOf('_banner0'), [4.4, 0.95, 0.08], 'Department sign');
  fix('board', 'board', 'plastic', 2, layerOf('_signs'), [0.9, 0.45, 0.02], 'Sign');
  fix('aisleno', 'board', 'plastic', 1, layerOf('_aisle'), [0.46, 0.46, 0.02], 'Aisle sign');
  fix('flare', 'flare', 'canned', 0.35, plain, [0.04, 0.26, 0.04], 'Road flare');
  const byTag = (t) => PRODUCTS.filter((p) => p.tags.includes(t)).map((p) => p.id);

  // --- helpers -------------------------------------------------------------------------------------------
  const cosy = (yaw, x, z) => [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)];
  // fill a footprint (w along local x, d along local z) with one product; returns the top height
  function fill(id, cx, y0, cz, w, d, hmax, yaw, o = {}) {
    const p = items.types[items.typeId[id]],
      [a, h, b] = p.dims,
      g = 0.005;
    const nx = Math.max(1, Math.floor((w + g) / (a + g))),
      nz = Math.max(1, Math.floor((d + g) / (b + g))),
      ny = Math.max(1, Math.min(o.layers || 99, Math.floor(hmax / (h + 0.001))));
    let top = y0;
    const gone = o.gone ?? 0.25,
      seedRow = R();
    const sx = o.spread ? Math.min(0.09, (w - nx * a) / nx) : g,
      sz = o.spread ? Math.min(0.05, (d - nz * b) / nz) : g;
    for (let j = 0; j < ny; j++)
      for (let k = 0; k < nz; k++)
        for (let i = 0; i < nx; i++) {
          if (j === ny - 1 && ny > 1) {
            const front = k / Math.max(1, nz - 1);
            if (R() < gone * (0.3 + front)) continue;
          }
          if (j > 0 && j === ny - 2 && R() < gone * 0.0) continue;
          const lx = (i - (nx - 1) / 2) * (a + sx) + (R() - 0.5) * 0.005,
            lz = (k - (nz - 1) / 2) * (b + sz) + (R() - 0.5) * 0.006;
          const [X, Z] = cosy(yaw, lx, lz);
          const face = k === 0 && nz > 1 && !o.oneway ? Math.PI : 0;
          items.add(id, cx + X, y0 + h / 2 + j * (h + 0.0005), cz + Z, yaw + face + (R() - 0.5) * 0.022, {});
          top = Math.max(top, y0 + (j + 1) * h);
        }
    void seedRow;
    return top;
  }
  const pcol = ['pallet', 'palletblue', 'pallet', 'palletred', 'palletblue'];
  const onCol = (x, z, a, b) => {
    const cx = Math.round(x / 12) * 12,
      cz = Math.round(z / 12) * 12;
    return Math.abs(cx) <= 36 && Math.abs(cz) <= 24 && Math.abs(x - cx) < a + 0.2 && Math.abs(z - cz) < b + 0.2;
  };
  function palletLoad(id, x, z, yaw, h, o = {}) {
    const y = o.y || 0;
    if (onCol(x, z, 0.62, 0.52)) return 0;
    items.add(o.pallet || pcol[Math.floor(R() * pcol.length)], x, y + 0.07, z, yaw + (R() - 0.5) * 0.02);
    const top = fill(id, x, y + 0.14, z, 1.22, 1.02, h, yaw, o);
    if (o.sign !== undefined) {
      const p = items.types[items.typeId[id]];
      void p;
      items.add('sign', x + (R() - 0.5) * 0.2, top + 0.4, z, yaw + (R() - 0.5) * 0.1, { cell: o.sign % 16 });
    }
    return top;
  }

  // --- static mesh buckets -----------------------------------------------------------------------------------
  const B = new GB(),
    C = new GB(),
    L = new GB(); // building, ceiling, lamps
  const solid = (x, y, z, hx, hy, hz, col, rough = 0.5, metal = 0, emis = 0, g = B, skip) => {
    g.mat(col, rough, metal, emis);
    g.box(x, y, z, hx, hy, hz, { skip });
    return items.addStatic(x, y, z, hx, hy, hz);
  };
  const deco = (x, y, z, hx, hy, hz, col, rough = 0.5, metal = 0, emis = 0, g = B, o = {}) => {
    g.mat(col, rough, metal, emis);
    g.box(x, y, z, hx, hy, hz, o);
  };

  // shell: insulated metal panel walls with a block wainscot
  const wall = (x, z, hx, hz) => {
    solid(x, 1.4, z, hx, 1.4, hz, '#b9bcb8', 0.8);
    solid(x, 6.6, z, hx, 3.8, hz, '#dcdedb', 0.7);
    deco(x, 2.86, z, hx + 0.02, 0.07, hz + 0.02, '#a51821', 0.5);
  };
  wall(0, W.z0 - 0.2, 48.4, 0.2);
  wall(0, W.z1 + 0.2, 48.4, 0.2);
  wall(W.x0 - 0.2, 0, 0.2, 36.4);
  wall(W.x1 + 0.2, 0, 0.2, 36.4);
  for (let x = -47; x < 48; x += 1.0) {
    for (const s of [-1, 1]) deco(x, 6.6, s * 35.98, 0.03, 3.75, 0.02, '#c9ccc8', 0.7);
  }
  for (let z = -35; z < 36; z += 1) for (const s of [-1, 1]) deco(s * 47.98, 6.6, z, 0.02, 3.75, 0.03, '#c9ccc8', 0.7);
  // front: rolling doors and the glazed entry
  for (const x of [-39, -30]) {
    deco(x, 2.1, 35.9, 3.2, 2.1, 0.06, '#8f979c', 0.4, 0.6);
    for (let i = 0; i < 26; i++) deco(x, 0.1 + i * 0.16, 35.83, 3.15, 0.05, 0.02, '#a7afb3', 0.35, 0.7);
    deco(x, 4.3, 35.85, 3.5, 0.14, 0.12, '#3a3f43', 0.5);
    items.add('board', x, 4.85, 35.8, Math.PI, { anchored: true, cell: 6, half: [0.9, 0.32, 0.02] });
  }
  // big wordmark over the entrance (inside face of the front wall)
  B.mat('#c8102e', 0.4);
  const word = (s, x0, y, h, col) => {
    const G = {
      C: ['11110', '10000', '10000', '10000', '11110'],
      O: ['11110', '10010', '10010', '10010', '11110'],
      S: ['11110', '10000', '11110', '00010', '11110'],
      T: ['11111', '00100', '00100', '00100', '00100'],
    };
    let x = x0;
    for (const c of s) {
      const g = G[c];
      g.forEach((r, j) => {
        let run = 0;
        for (let i = 0; i <= 5; i++) {
          if (r[i] === '1') run++;
          else if (run) {
            deco(x - (i - run / 2) * h * 0.2, y + (2 - j) * h * 0.2, 35.86, run * h * 0.1, h * 0.1, 0.06, col, 0.35);
            run = 0;
          }
        }
      });
      x -= h * 1.06;
    }
  };
  word('COSTCO', 9.2, 6.9, 2.6, '#c8102e');
  for (let i = 0; i < 3; i++) deco(12.6, 6.4 + i * 0.5, 35.88, 1.5 - i * 0.25, 0.13, 0.04, '#1c5fa8', 0.35);

  // columns every 12 m, painted safety grey at the base
  for (let x = -36; x <= 36; x += 12)
    for (let z = -24; z <= 24; z += 12) {
      solid(x + 0.001, 4.9, z, 0.14, 4.9, 0.14, '#eceeec', 0.45);
      deco(x, 0.95, z, 0.16, 0.95, 0.16, '#6d7479', 0.5);
      deco(x, 0.03, z, 0.24, 0.03, 0.24, '#50565a', 0.6);
      S.columns.push([x, z]);
      if ((x / 12 + z / 12) % 2 === 0) {
        items.add('extinguisher', x + 0.0, 1.25, z + 0.25, Math.PI / 2, { anchored: true });
        deco(x, 1.95, z + 0.145, 0.11, 0.14, 0.006, '#c4161c', 0.4);
      }
    }

  // ceiling: white deck, girders, open-web joists, lamps, sprinkler mains, ducts
  deco(0, W.H - 0.02, 0, 48, 0.03, 36, '#d6dad9', 0.8, 0, 0, C, { skip: [0, 1, 2, 3, 4] });
  for (let x = -47.7; x < 48; x += 0.6) deco(x, W.H - 0.08, 0, 0.1, 0.035, 36, '#dfe2e1', 0.75, 0, 0, C, { skip: [0, 1, 4] });
  for (let z = -24; z <= 24; z += 12) {
    deco(0, 9.42, z, 48, 0.3, 0.012, '#e8eae9', 0.5, 0, 0, C);
    deco(0, 9.72, z, 48, 0.014, 0.11, '#e8eae9', 0.5, 0, 0, C);
    deco(0, 9.12, z, 48, 0.014, 0.11, '#e8eae9', 0.5, 0, 0, C);
  }
  S.joist = (() => {
    const g = new GB();
    g.mat('#e4e7e6', 0.5);
    g.box(0, 0.27, 0, 0.045, 0.02, 6);
    g.box(0, -0.27, 0, 0.045, 0.02, 6);
    for (let i = 0; i < 20; i++) {
      const z0 = -6 + i * 0.6,
        s = i % 2 ? 1 : -1;
      g.cyl([0, -0.26 * s, z0], [0, 0.26 * s, z0 + 0.6], 0.013, 0.013, 3, false);
    }
    return g;
  })();
  S.joistAt = [];
  for (let x = -46.8; x < 48; x += 1.8) for (let z = -30; z <= 30; z += 12) S.joistAt.push([x, 9.95, z]);
  for (let x = W.x0 + 3; x < W.x1; x += LAMP.sx) for (let z = W.z0 + 3; z < W.z1; z += LAMP.sz) S.lamps.push([x, LAMP.y, z]);
  S.lampGeo = (() => {
    const g = new GB();
    g.mat('#ffffff', 0.3, 0, 1);
    g.lathe(
      [
        [0.0, -0.17],
        [0.2, -0.17],
        [0.27, -0.12],
        [0.275, -0.06],
        [0.22, 0.02],
        [0.15, 0.1],
        [0.12, 0.16],
      ],
      14,
      () => [0.5, 0.5],
    );
    g.mat('#f4f5f3', 0.3, 0, 0.66);
    g.cyl([0, 0.14, 0], [0, 0.42, 0], 0.105, 0.09, 10);
    g.mat('#cfd3d2', 0.4, 0.5);
    g.cyl([0, 0.42, 0], [0, 0.52, 0], 0.06, 0.06, 8);
    g.cyl([0, 0.52, 0], [0, 1.4, 0], 0.008, 0.008, 4, false);
    return g;
  })();
  for (let z = -33; z <= 33; z += 6) {
    C.mat('#b2b6b5', 0.5, 0.3);
    C.cyl([-48, 9.0, z + 1.4], [48, 9.0, z + 1.4], 0.03, 0.03, 6, false);
    for (let x = -46; x < 48; x += 4) {
      C.mat('#b08a3c', 0.35, 0.8);
      C.cyl([x, 8.99, z + 1.4], [x, 8.88, z + 1.4], 0.016, 0.022, 5);
      S.sprinklers.push([x, 8.86, z + 1.4]);
    }
  }
  C.mat('#a3221f', 0.45, 0.2);
  C.cyl([-41, 9.15, -36], [-41, 9.15, 36], 0.075, 0.075, 10, false);
  for (const x of [-27, 27]) {
    C.mat('#c4c9ca', 0.35, 0.7);
    C.cyl([x, 8.9, -34], [x, 8.9, 30], 0.42, 0.42, 18, true);
    for (let z = -30; z < 30; z += 4) {
      C.mat('#aab0b1', 0.35, 0.7);
      C.cyl([x, 8.9, z], [x, 8.9, z + 0.06], 0.44, 0.44, 18, false);
    }
  }
  for (const [x, z] of [
    [-20, 8],
    [16, 26],
    [-8, -12],
    [32, -10],
    [32, 14],
    [-33, 14],
    [4, 6],
  ]) {
    deco(x, 8.2, z, 1.0, 0.5, 1.0, '#d9dcdc', 0.4, 0.1, 0, C);
    for (const [a, b, r] of [
      [0, 1, 0],
      [0, -1, 0],
      [1, 0, 1],
      [-1, 0, 1],
    ])
      for (let i = 0; i < 5; i++) deco(x + a * 1.02, 7.95 + i * 0.13, z + b * 1.02, r ? 0.02 : 0.8, 0.022, r ? 0.8 : 0.02, '#4b5052', 0.5, 0.2, 0, C);
    deco(x, 9.3, z, 0.5, 0.7, 0.5, '#c4c9ca', 0.4, 0.5, 0, C);
    S.vents.push([x, 8, z]);
  }

  // --- back wall departments --------------------------------------------------------------------------------
  const bz = -31.5;
  solid(0, 5.0, bz - 0.3, 21, 1.6, 0.2, '#eef0ee', 0.6);
  solid(0, 0.55, bz - 0.2, 21, 0.55, 0.3, '#e8ebea', 0.35);
  solid(0, 3.2, bz - 0.3, 21, 0.35, 0.2, '#e8ebea', 0.5);
  deco(0, 3.0, -35.7, 21, 3, 0.1, '#f4f5f2', 0.4, 0, 0);
  deco(0, 3.35, -33.5, 21, 0.05, 2, '#f7f7f4', 0.5, 0, 0.3);
  solid(-21, 3.3, -33.8, 0.15, 3.3, 2.2, '#eef0ee', 0.6);
  solid(21, 3.3, -33.8, 0.15, 3.3, 2.2, '#eef0ee', 0.6);
  for (let i = 0; i < 9; i++) solid(-21 + i * 5.25, 1.95, bz - 0.2, 0.09, 0.95, 0.16, '#e4e7e5', 0.4);
  for (let i = 0; i < 8; i++) {
    const x = -18.4 + i * 5.25;
    S.glass.push([x, 2.0, bz - 0.1, 2.53, 0.9]);
    solid(x, 0.95, -34.2, 1.9, 0.05, 0.5, '#cfd4d6', 0.25, 0.9);
    deco(x, 0.45, -34.2, 1.7, 0.4, 0.4, '#aeb4b7', 0.3, 0.85);
    solid(x + (i % 2 ? -0.8 : 0.9), 1.9, -35.2, 0.7, 0.9, 0.4, '#c3c8cb', 0.28, 0.9);
    deco(x + (i % 2 ? -0.8 : 0.9), 2.1, -34.79, 0.5, 0.5, 0.01, '#ffb765', 0.3, 0, 0.24);
    S.emit.push([x, 2.2, -34, 2.6, 1.0, 1.6, 1.0]);
    const y = 4.12;
    const k = i;
    items.add('banner0', x, y, bz - 0.04, 0, {
      anchored: true,
      layer: layerOf('_banner' + (k >> 1)),
      cell: undefined,
      half: [2.62, 0.5, 0.04],
      seed: k % 2 ? 0.75 : 0.25,
    });
  }
  // fresh bunkers in two rows
  const fresh = byTag('fresh'),
    bakery = byTag('bakery');
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 8; i++) {
      const x = -18.4 + i * 5.25,
        z = -28.6 + r * 3.0;
      solid(x, 0.3, z, 2.3, 0.3, 0.75, '#e9ebea', 0.3);
      solid(x, 0.62, z, 2.3, 0.02, 0.75, '#8f979b', 0.3, 0.8);
      for (const s of [-1, 1]) {
        solid(x, 0.74, z + s * 0.75, 2.34, 0.2, 0.045, '#f3f4f3', 0.25);
        deco(x, 0.95, z + s * 0.75, 2.36, 0.02, 0.06, '#1d2022', 0.4);
      }
      for (const s of [-1, 1]) solid(x + s * 2.32, 0.74, z, 0.04, 0.2, 0.75, '#f3f4f3', 0.25);
      S.hums.push([x, 0.5, z]);
      if (r === 0) S.coolLights.push([x, z]);
      const list = r ? [...bakery, ...bakery, 'cheese'] : fresh;
      for (let k = 0; k < 4; k++)
        fill(list[(i * 3 + k) % list.length], x - 1.72 + k * 1.15, 0.641, z, 1.08, 1.32, 0.26, 0, { gone: 0.3, spread: true });
    }
  // produce island between bunkers and tables
  for (let i = 0; i < 7; i++) palletLoad(i % 2 ? 'produce' : 'oranges', -9 + i * 3, -21.7, 0, 0.8, { pallet: 'pallet', sign: 3 + i });

  // --- snack floor: double rows of merchandised pallets ----------------------------------------------------------
  const snack = PRODUCTS.filter((p) => p.tags.includes('snack')).map((p) => p.id),
    mixed = [...snack, ...byTag('grocery'), 'towels', 'vitamins', 'dishpods', 'candle'];
  const rowsZ = [16.6, 12.0, 7.4, 2.8, -1.8];
  let k = 0;
  const front = [
    'pretzelbag',
    'olives',
    'blackcoffee',
    'peanutjar',
    'purplemix',
    'choc',
    'peanutjar',
    'orangepop',
    'bluecrisp',
    'kettle',
    'candybag',
    'greenbag',
  ];
  rowsZ.forEach((z, r) => {
    for (let i = 0; i < 20; i++) {
      const x = -15.2 + i * 1.29;
      if (x > 8 && r < 2) continue;
      for (const s of [1, -1]) {
        const list = r < 2 ? snack : mixed;
        let id = r === 0 && s === 1 ? front[i % front.length] : list[(k * 7 + r * 3 + (s > 0 ? 0 : 5)) % list.length];
        k++;
        const bag = items.types[items.typeId[id]].arch === 'bag';
        palletLoad(id, x, z + s * 0.535, s > 0 ? 0 : Math.PI, bag ? 0.8 + R() * 0.3 : 1.05 + R() * 0.5, {
          sign: R() < 0.42 ? k : undefined,
          gone: 0.12 + R() * 0.35,
        });
      }
    }
  });

  // --- seasonal corner -------------------------------------------------------------------------------------------
  for (const [x, z] of [
    [9.0, 17.0],
    [15.2, 17.3],
    [11.2, 13.6],
    [15.6, 12.2],
    [9.3, 10.4],
    [15.3, 8.6],
  ])
    items.add('tree', x, 1.15, z, R() * 6);
  for (const [x, z, id] of [
    [10.6, 16.9, 'treebox'],
    [12.1, 16.9, 'treebox'],
    [13.6, 16.9, 'treebox'],
    [13.4, 13.4, 'giftwrap'],
    [13.4, 12.2, 'ornaments'],
    [9.4, 13.6, 'nutcrack'],
    [11.2, 10.4, 'plushbox'],
    [12.6, 10.4, 'toybox'],
    [13.95, 10.4, 'giftwrap'],
    [9.4, 12.2, 'toybox'],
  ])
    palletLoad(id, x, z, 0, 1.15, { sign: 7 + (x | 0), gone: 0.3 });

  // --- apparel, books and hard goods on tables ----------------------------------------------------------------------
  const clothes = byTag('cloth'),
    books = byTag('book');
  for (let r = 0; r < 5; r++)
    for (let i = 0; i < 9; i++) {
      const x = -14.2 + i * 3.35,
        z = -5.8 - r * 3.05;
      if (onCol(x, z, 1.2, 0.6)) continue;
      items.add('dtable', x, 0.39, z, 0);
      const y = 0.782;
      if (r === 1 && i > 4) {
        for (let q = 0; q < 6; q++) fill(books[(q + i) % 2], x - 0.95 + q * 0.38, y, z, 0.36, 1.1, 0.16 + R() * 0.2, 0, { gone: 0.5, oneway: true });
      } else if (r === 3 && i < 4) {
        fill(['laptop', 'batteries', 'cookware', 'toolset'][i], x, y, z, 2.2, 1.1, 0.5, 0, { gone: 0.35 });
      } else
        for (let q = 0; q < 7; q++)
          fill(clothes[(q + i + r * 2) % clothes.length], x - 1.0 + q * 0.334, y, z, 0.32, 1.1, 0.16 + R() * 0.32, 0, { gone: 0.45, oneway: true });
      if (i % 2 === 0) items.add('sign', x, y + 0.4 + 0.33, z, 0, { cell: (i * 3 + r) % 16, anchored: true });
    }

  // --- racking ---------------------------------------------------------------------------------------------------------
  const lvl = [1.78, 3.42, 5.06],
    over = byTag('over');
  let bay = 0;
  function rack(x, zs, face, themes, o = {}) {
    // face: +1 opens toward +x, -1 toward -x
    const yaw = face > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (let b = 0; b < zs.length; b++) {
      const z = zs[b],
        th = themes(b, bay++);
      if (b === 0 || zs[b] - zs[b - 1] > 2.9) items.add('upright', x, 2.9, z - 1.4, 0 + (Math.PI / 2) * 1, { anchored: true });
      items.add('upright', x, 2.9, z + 1.4, Math.PI / 2, { anchored: true });
      for (const y of lvl) items.add('shelf', x, y, z, yaw, { anchored: true, seed: (bay * 0.37) % 1 });
      for (const s of [-1, 1]) {
        const zz = z + s * 0.67,
          id = th[0][(s > 0 ? 0 : 1) % th[0].length];
        if (id === 'tire') {
          for (let q = 0; q < 2; q++)
            for (let j = 0; j < 6; j++)
              for (const e of [0]) items.add('tire', x + e, 0.141 + j * 0.221 + 0.11, zz + (q ? 0.335 : -0.335) * 0.98, R() * 6);
          items.add('pallet', x, 0.07, zz, yaw);
        } else palletLoad(id, x, zz, yaw, 1.32, { gone: 0.2 + R() * 0.3 });
        const id2 = th[1][(s > 0 ? 0 : 1) % th[1].length];
        items.add(pcol[(bay + s + 1) % 5], x, lvl[0] + 0.065 + 0.071, zz, yaw);
        fill(id2, x, lvl[0] + 0.066 + 0.14, zz, 1.22, 1.02, 1.22, yaw, { gone: 0.3 });
        for (const q of [1, 2]) {
          if (R() < 0.06) continue;
          const id3 = R() < 0.7 ? over[Math.floor(R() * over.length)] : th[1][Math.floor(R() * th[1].length)];
          const big = items.types[items.typeId[id3]].dims[0] > 0.5;
          items.add('pallet', x, lvl[q] + 0.065 + 0.071, zz, yaw);
          fill(id3, x, lvl[q] + 0.066 + 0.14, zz, 1.22, 1.02, big ? 1.2 : 0.9, yaw, { gone: 0.25, layers: big ? 3 : 4 });
        }
      }
      if (o.no !== undefined && b === zs.length - 1) items.add('aisleno', x + face * 0.3, 5.4, z + 1.5, 0, { anchored: true, cell: o.no % 16 });
    }
  }
  const zsR = [];
  for (let i = 0; i < 9; i++) zsR.push(15.6 - i * 2.82);
  for (let i = 0; i < 4; i++) zsR.push(-13.6 - i * 2.82);
  zsR.reverse();
  const two = (a) => [a[Math.floor(R() * a.length)], a[Math.floor(R() * a.length)]];
  const T = {
    tech: () => [two(['tv55', 'tv65', 'microwave', 'laptop']), two(['tv55', 'laptop', 'batteries', 'microwave'])],
    hard: () => [
      two(['vacuum', 'cookware', 'toolset', 'chairbox', 'storage', 'microwave']),
      two(['cookware', 'toolset', 'toybox', 'batteries', 'plushbox']),
    ],
    home: () => [
      two(['detergent', 'bluedeterg', 'dishpods', 'trashbags', 'dogfood', 'storage', 'diapers']),
      two(['dishpods', 'trashbags', 'protein', 'vitamins', 'candle', 'detergent']),
    ],
    paper: () => [two(['towels', 'bathtissue', 'diapers']), two(['towels', 'bathtissue', 'trashbags'])],
    tire: () => [['tire', 'tire'], two(['tire' && 'toolset', 'batteries', 'kraftA'])],
    toy: () => [two(['toybox', 'plushbox', 'giftwrap', 'ornaments']), two(['toybox', 'ornaments', 'candle', 'nutcrack'])],
    groc: () => [two(byTag('grocery')), two(byTag('grocery'))],
    drink: () => [two(['water40', 'sparkling', 'cola', 'lemonade', 'energy']), two(['cola', 'energy', 'lemonade', 'sparkling'])],
    sack: () => [two(['rice', 'flour', 'sugar', 'dogfood']), two(['pasta', 'cereal', 'fryoil', 'oliveoil'])],
    liquor: () => [two(['wine', 'vodka']), two(['wine', 'vodka', 'energy'])],
  };
  const right = [
    [20.2, -1, 'tech'],
    [21.45, 1, 'tech'],
    [26.2, -1, 'hard'],
    [27.45, 1, 'hard'],
    [32.2, -1, 'home'],
    [33.45, 1, 'home'],
    [38.2, -1, 'paper'],
    [39.45, 1, 'paper'],
    [46.9, -1, 'tire'],
  ];
  right.forEach(([x, f, t], q) =>
    rack(x, zsR, f, (b) => (T[t] === T.hard && b > 8 ? T.toy() : t === 'tire' && b < 6 ? T.hard() : T[t]()), { no: q }),
  );
  const zsL = [];
  for (let i = 0; i < 9; i++) zsL.push(15.6 - i * 2.82);
  zsL.reverse();
  [
    [-20.4, 1, 'groc'],
    [-21.65, -1, 'groc'],
    [-26.4, 1, 'sack'],
    [-27.65, -1, 'liquor'],
    [-32.4, 1, 'drink'],
    [-33.65, -1, 'drink'],
    [-38.4, 1, 'home'],
    [-39.65, -1, 'groc'],
    [-46.9, 1, 'drink'],
  ].forEach(([x, f, t], q) => rack(x, zsL, f, () => T[t](), { no: 9 + q }));

  // --- freezer aisles: glass-door reach-ins, back left ---------------------------------------------------------------------
  const frozen = byTag('frozen'),
    dairy = byTag('dairy');
  function cooler(x, z, face, n, list, warm) {
    // along z, opening toward ±x
    const len = n * 0.8,
      d = 0.95,
      zc = z;
    solid(x, 0.12, zc, d / 2, 0.12, len / 2, '#3b4044', 0.5);
    solid(x, 2.32, zc, d / 2, 0.18, len / 2, '#e7e9e8', 0.35);
    solid(x - face * (d / 2 - 0.03), 1.2, zc, 0.03, 0.98, len / 2, '#f3f5f5', 0.3);
    for (const s of [-1, 1]) solid(x, 1.2, zc + s * (len / 2 + 0.02), d / 2, 1.3, 0.03, '#dfe2e2', 0.35);
    deco(x + face * (d / 2 + 0.003), 2.33, zc, 0.004, 0.13, len / 2 - 0.05, '#c4161c', 0.4);
    for (let y = 0; y < 4; y++) {
      const Y = 0.27 + y * 0.47;
      if (y) solid(x - face * 0.04, Y - 0.012, zc, 0.36, 0.008, len / 2 - 0.02, '#d3d7d9', 0.35, 0.6);
      for (let i = 0; i < n; i++) {
        const id = list[(i + (y >> 1) + Math.abs(Math.round(z + x))) % list.length];
        fill(id, x - face * 0.04, Y, zc - len / 2 + 0.4 + i * 0.8, 0.74, 0.68, 0.42, face > 0 ? Math.PI / 2 : -Math.PI / 2, {
          gone: 0.25,
          spread: true,
          oneway: true,
        });
      }
    }
    for (let i = 0; i <= n; i++) {
      const zz = zc - len / 2 + i * 0.8;
      deco(x + face * (d / 2 - 0.045), 1.2, zz, 0.012, 0.95, 0.014, '#ffffff', 0.3, 0, 0.4);
      deco(x + face * (d / 2 - 0.02), 1.2, zz, 0.015, 0.98, 0.022, '#c3c8ca', 0.3, 0.7);
    }
    for (let i = 0; i < n; i++)
      S.doors.push({ x: x + face * (d / 2 + 0.01), y: 1.2, z: zc - len / 2 + i * 0.8 + 0.4, face, side: i % 2 ? 1 : -1, warm });
    S.emit.push([x, 1.2, zc, d / 2, 0.95, len / 2, 0.85]);
    S.hums.push([x, 1, zc]);
  }
  for (const x of [-27.2, -32.7, -39.4]) {
    cooler(x + 0.5, -20.6, 1, 14, x === -27.2 ? dairy : frozen);
    cooler(x - 0.5, -20.6, -1, 14, frozen);
    solid(x, 2.7, -20.6, 1.0, 0.18, 5.6, '#dfe2e2', 0.4);
  }
  cooler(-47.2, -20.6, 1, 16, dairy);
  cooler(-47.2, -4.6 - 6.0, 1, 2, dairy);

  // --- TV wall facing the entry aisle -------------------------------------------------------------------------------------
  solid(-17.55, 1.15, 26.3, 0.12, 1.15, 0.01, '#23272b', 0.5);
  for (let i = 0; i < 6; i++) {
    const x = 21.9 + (i % 3) * 1.62,
      z = 19.1;
    if (i < 3) {
      solid(x, 0.45, z, 0.8, 0.45, 0.3, '#24282c', 0.45);
      deco(x, 0.92, z, 0.81, 0.02, 0.32, '#c4161c', 0.4);
    }
    items.add('tvset', x, i < 3 ? 1.41 : 2.55, z + (i < 3 ? 0 : 0.02), 0, { cell: undefined, seed: (i % 4) / 4 + 0.1, anchored: i >= 3 });
    if (i >= 3) solid(x, 2.05, z, 0.8, 0.02, 0.16, '#24282c', 0.4);
  }
  solid(23.5, 1.7, 18.86, 2.45, 1.7, 0.03, '#1d2023', 0.5);
  items.add('board', 23.5, 3.7, 18.95, 0, { anchored: true, cell: 1, half: [2.2, 0.3, 0.03] });
  S.emit.push([23.5, 1.9, 19.6, 2.4, 0.9, 0.5, 0.35]);

  // --- checkouts & food court -------------------------------------------------------------------------------------------------
  for (let i = 0; i < 9; i++) {
    const x = -15 + i * 2.75;
    items.add('register', x, 0.62, 28.6, 0);
    items.add('board', x + 0.02, 0.97, 28.9, (R() - 0.5) * 0.2, { cell: 0, half: [0.3, 0.15, 0.008], anchored: false });
    solid(x + 0.45, 1.25, 30.2, 0.025, 1.25, 0.025, '#c9cdcf', 0.3, 0.8);
    deco(x + 0.45, 2.62, 30.2, 0.16, 0.14, 0.16, '#ffffff', 0.3, 0, i % 3 ? 0.0 : 0.42);
    if (i % 2 === 0) S.sheets.push([x, 1.36, 28.7, 0.56, 1.9]);
  }
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const x = 21.5 + i * 4.2 + (j % 2) * 0.8,
        z = 25.2 + j * 3.1,
        y = (R() - 0.5) * 0.3;
      items.add('foodtable', x, 0.38, z, y + Math.PI / 2);
      if ((i + j) % 2 === 0) items.add('umbrella', x, 0.76 + 1.05, z, R() * 6, { anchored: false });
    }
  solid(42.5, 0.55, 29, 0.45, 0.55, 5, '#e6e8e7', 0.3);
  deco(42.5, 1.12, 29, 0.5, 0.03, 5.05, '#b9bec1', 0.22, 0.9);
  solid(46.4, 1.6, 29, 1.2, 1.6, 5.4, '#dfe2e0', 0.5);
  deco(45.15, 2.8, 29, 0.03, 0.45, 5, '#c4161c', 0.35);
  for (let i = 0; i < 4; i++)
    items.add('board', 45.08, 2.8, 25.8 + i * 2.15, -Math.PI / 2, { anchored: true, cell: i % 2 ? 3 : 2, half: [0.95, 0.34, 0.02] });
  S.emit.push([44, 2.4, 29, 1, 0.6, 4.6, 0.4]);
  // membership desk + carts
  solid(-24, 0.55, 26, 2.6, 0.55, 0.4, '#1b4f9c', 0.4);
  deco(-24, 1.12, 26, 2.7, 0.025, 0.5, '#e8e9e7', 0.25);
  items.add('board', -24, 1.45, 26.1, 0, { anchored: false, cell: 7, half: [0.7, 0.3, 0.02] });
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) items.add('cart', -45.6 + r * 0.72, 0.52, 33.6 - i * 1.02, 0);
  for (const [x, z, a] of [
    [-3.2, 21.6, 0.5],
    [6.4, 20.6, -1.9],
    [-18.2, 9.4, 0.1],
    [17.4, 2.2, 3.0],
    [30.0, 3.2, 0.2],
    [-24.0, 5.1, 2.9],
    [-9.4, 24.2, 1.3],
    [12.8, 22.8, 2.3],
  ])
    items.add('cart', x, 0.52, z, a);
  for (let i = 0; i < 4; i++) items.add('flatcart', -36 + i * 0.95, 0.52, 33.6, 0);
  items.add('flatcart', 17.6, 0.52, -9.6, 0.3);
  // a few abandoned singles so aisles do not look computer-neat
  for (const [id, x, z, y] of [
    ['kraftA', -17.6, 13.2, 0.3],
    ['towels', 17.8, 7.6, 1.1],
    ['water40', -23.9, 1.2, 0.8],
    ['tv55', 24.0, -2.2, 0],
    ['cereal', -8.0, 21.4, 0.7],
    ['cola', -30.2, 10.5, 2.0],
  ])
    items.add(id, x, items.types[items.typeId[id]].dims[1] / 2, z, y);
  S.B = B;
  S.C = C;
  S.L = L;
  return S;
}
// voxel occupancy + self-lit cells for GI and shadowing
export function voxelize(items, S, VOL, out, from = 0) {
  const { nx, ny, nz, cx, cy, cz } = VOL,
    N = nx * ny * nz,
    occ = new Float32Array(N),
    e = [0, 0, 0];
  for (let i = from; i < items.n; i++) {
    if (items.st[i] === 2) continue;
    const d = items.types[items.type[i]],
      k = i * 3,
      a = d.arch;
    const f =
      a === 'cart' || a === 'flatcart' || a === 'upright' || a === 'shelf' || a === 'foodtable' || a === 'umbrella'
        ? 0.12
        : a === 'dtable'
          ? 0.1
          : a === 'tree'
            ? 0.4
            : a === 'sign'
              ? 0
              : 1;
    if (!f) continue;
    items.aabb(i, e);
    const p = items.pos;
    const x0 = (p[k] - e[0] + 48) / cx,
      x1 = (p[k] + e[0] + 48) / cx,
      y0 = (p[k + 1] - e[1]) / cy,
      y1 = (p[k + 1] + e[1]) / cy,
      z0 = (p[k + 2] - e[2] + 36) / cz,
      z1 = (p[k + 2] + e[2] + 36) / cz;
    for (let z = Math.max(0, z0 | 0); z < Math.min(nz, z1); z++)
      for (let y = Math.max(0, y0 | 0); y < Math.min(ny, y1); y++)
        for (let x = Math.max(0, x0 | 0); x < Math.min(nx, x1); x++) {
          const v = (Math.min(x + 1, x1) - Math.max(x, x0)) * (Math.min(y + 1, y1) - Math.max(y, y0)) * (Math.min(z + 1, z1) - Math.max(z, z0));
          occ[x + nx * (z + nz * y)] += v * f;
        }
  }
  for (let i = 0; i < N; i++) out[i * 2] = Math.min(255, occ[i] * 1.1 * 255);
  if (!voxelize.em) {
    const em = (voxelize.em = new Uint8Array(N));
    for (const [x, y, z, a, b, c, s] of S.emit)
      for (let k = 0; k < nz; k++) {
        const Z = -36 + (k + 0.5) * cz;
        if (Math.abs(Z - z) > c + 0.1) continue;
        for (let j = 0; j < ny; j++) {
          const Y = (j + 0.5) * cy;
          if (Math.abs(Y - y) > b + 0.1) continue;
          for (let i = 0; i < nx; i++) {
            const X = -48 + (i + 0.5) * cx;
            if (Math.abs(X - x) <= a + 0.2) em[i + nx * (k + nz * j)] = s * 255;
          }
        }
      }
  }
  for (let i = 0; i < N; i++) out[i * 2 + 1] = voxelize.em[i];
  return out;
}
