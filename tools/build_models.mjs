// Convert raw glTF source models + tileable textures into the compact runtime format.
//   node tools/build_models.mjs <cache_dir> <out_dir> [filter-regex]
// Mesh:    assets/models/<name>.bin  ("HIU1", u32 json length, json, binary)
// Texture: <name>_c.webp  albedo (AO folded in); alpha = opacity or 1-metal*0.78
//          <name>_n.jpg   R,G = tangent normal, B = roughness (4:4:4 so normals survive)
import fs from 'fs';
import path from 'path';
import { fork } from 'child_process';
import { createRequire } from 'module';
const require = createRequire(process.env.TOOLS_NODE_MODULES ? process.env.TOOLS_NODE_MODULES + '/' : import.meta.url);
const sharp = require('sharp');
const { MeshoptSimplifier } = require('meshoptimizer');
sharp.concurrency(1);
const [cache, out, filter] = process.argv.slice(2);

// name: [triangle budget, texture size, options]  v = keep each node as a separate variant, centred on its own origin
const M = {};
const add = (tris, tex, names, o = {}) =>
  names
    .trim()
    .split(/\s+/)
    .forEach(n => (M[n] = { tris, tex, ...o }));
add(
  7000,
  1024,
  'sofa_02 sofa_03 modern_arm_chair_01 mid_century_lounge_chair ArmChair_01 modern_wooden_cabinet dining_chair_02 Chandelier_03 covered_car'
);
add(
  4000,
  1024,
  'coffee_table_round_01 modern_coffee_table_01 modern_coffee_table_02 round_wooden_table_01 drawer_cabinet Ottoman_01 wooden_table_02 WoodenTable_01 marble_bust_01 metal_office_desk scandinavian_masonry_heater barrel_stove ornate_mirror_01 metal_tool_chest tool_cart fancy_picture_frame_01 fancy_picture_frame_02 hanging_picture_frame_01 hanging_picture_frame_02'
);
add(
  3000,
  512,
  'side_table_01 side_table_tall_01 bar_chair_round_01 ClassicNightstand_01 wooden_display_shelves_01 steel_frame_shelves_01 small_wooden_table_01 painted_wooden_bench Rockingchair_01 wooden_stool_01 wooden_bookshelf_worn painted_wooden_chair_01 hanging_picture_frame_03 standing_picture_frame_01 standing_picture_frame_02 horse_statue_01 throw_pillows_01 modern_ceiling_lamp_01 hanging_industrial_lamp industrial_wall_sconce wooden_ladder outdoor_table_chair_set_01 cardboard_box_01 wicker_basket_01'
);
add(
  1800,
  512,
  'ceramic_vase_01 ceramic_vase_02 ceramic_vase_03 ceramic_vase_04 antique_ceramic_vase_01 brass_vase_02 brass_vase_03 brass_vase_04 wall_clock mantel_clock_01 wooden_bowl_01 wooden_cutting_board jug_01 pot_enamel_01 brass_pan_01 carrot_cake vintage_electric_kettle desk_lamp_arm_01 classic_laptop boombox alarm_clock_01 Camera_01 old_tyre metal_toolbox Drill_01 plastic_crate_01 korean_fire_extinguisher_01 plastic_broom dustpan all_purpose_cleaner bleach_bottle multi_cleaner_bottle stone_fire_pit watering_can_metal_01 american_football planter_box_01 planter_box_02 Lantern_01 wooden_lantern_01 wooden_bucket_01 wooden_crate_01 wooden_crate_02 vintage_oil_lamp binoculars lifebuoy ocean_buoy Barrel_01 wine_barrel_01 ceramic_pot vintage_spacecraft_instrument lambis_shell utility_box_01 water_manhole_cover trashbag security_camera_01'
);
add(
  700,
  256,
  'food_apple_01 lemon food_lime_01 food_avocado_01 food_pomegranate_01 croissant wooden_spoon rubber_duck_toy round_spectacles wooden_axe picke_dirty_01 gamepad'
);
add(1100, 512, 'football bananas metal_trash_can exterior_aircon_unit office_notepads binder_notebook', { v: 1 });
add(3500, 512, 'brass_candleholders tea_set_01 wine_bottles_01 stationery_supplies chess_set', {});
add(6000, 1024, 'book_encyclopedia_set_01');
add(9000, 1024, 'potted_plant_01 potted_plant_02 pachira_aquatica_01');
add(2500, 512, 'potted_plant_04');
add(
  3500,
  1024,
  'fern_02 anthurium_botany_01 calathea_orbifolia_01 weed_plant_02 nettle_plant shrub_sorrel_01 periwinkle_plant crystalline_iceplant flower_empodium flower_gazania',
  { v: 1 }
);
add(
  6000,
  1024,
  'shrub_01 shrub_02 shrub_03 shrub_04 flower_heliophila flower_stinkkruid flower_ursinia dandelion_01 celandine_01 didelta_spinosa othonna_cerarioides wild_rooibos_bush',
  { v: 1, maxv: 4 }
);
add(1400, 512, 'grass_bermuda_01 grass_medium_01 grass_medium_02 moss_01', { v: 1, maxv: 6 });
add(42000, 1024, 'jacaranda_tree island_tree_02 tree_small_02', { lods: [9000] });
add(16000, 1024, 'quiver_tree_01 quiver_tree_02', { lods: [4000] });
add(16000, 1024, 'fir_sapling_medium', { v: 1, lods: [5000] });
add(9000, 512, 'pine_sapling_small', { v: 1, maxv: 3 });
add(2600, 1024, 'rock_moss_set_01 rock_moss_set_02 namaqualand_boulders_01', { v: 1 });
add(
  5000,
  1024,
  'boulder_01 rock_07 rock_09 stone_01 namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_05 namaqualand_boulder_06',
  { lods: [900] }
);
add(
  14000,
  1024,
  'coast_rocks_01 coast_land_rocks_02 rock_face_01 rock_face_02 namaqualand_cliff_01 namaqualand_cliff_02 mountainside coastal_cliff_01',
  { lods: [2500] }
);
add(
  6000,
  1024,
  'sand_rocks_small_01 root_cluster_01 root_cluster_02 pine_roots tree_stump_01 dead_tree_trunk dead_tree_trunk_02 dead_quiver_trunk'
);
add(2500, 512, 'dry_branches_medium_01', { v: 1 });
add(900, 512, 'moon_rock_01 moon_rock_02 moon_rock_03 moon_rock_04 moon_rock_05 moon_rock_06 moon_rock_07');
add(16000, 1024, 'modular_wooden_pier', { v: 1, share: 1 });
add(7000, 1024, 'bronze_ray_statue bronze_shark_statue bronze_whale_statue dutch_ship_large_01');
add(2500, 512, 'fire_hydrant concrete_road_barrier', { v: 1, maxv: 1 });
add(5000, 512, 'street_lamp_01 street_lamp_02 modular_street_seating');
M.modular_street_seating.v = 1;
M.modular_street_seating.share = 1;
add(60000, 1024, 'modular_urban_apartments_facade modular_factory_facade', { v: 1, share: 1 });
add(9000, 512, 'modular_electricity_poles modular_airduct_circular_01', { v: 1, share: 1 });

function readGltf(name) {
  const dir = `${cache}/models/${name}`,
    g = JSON.parse(fs.readFileSync(`${dir}/${name}.gltf`));
  const bufs = g.buffers.map(b => fs.readFileSync(`${dir}/${decodeURIComponent(b.uri)}`));
  const acc = i => {
    const a = g.accessors[i],
      bv = g.bufferViews[a.bufferView],
      n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType];
    const off = (bv.byteOffset || 0) + (a.byteOffset || 0),
      b = bufs[bv.buffer],
      st = bv.byteStride || n * T.BYTES_PER_ELEMENT;
    if (st === n * T.BYTES_PER_ELEMENT) return new T(b.buffer.slice(b.byteOffset + off, b.byteOffset + off + a.count * st));
    const o = new T(a.count * n);
    for (let k = 0; k < a.count; k++)
      o.set(new T(b.buffer.slice(b.byteOffset + off + k * st, b.byteOffset + off + k * st + n * T.BYTES_PER_ELEMENT)), k * n);
    return o;
  };
  const nodes = [];
  const mul = (a, b) => {
    const r = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let q = 0; q < 4; q++) for (let k = 0; k < 4; k++) r[c * 4 + q] += a[k * 4 + q] * b[c * 4 + k];
    return r;
  };
  const local = n => {
    if (n.matrix) return n.matrix;
    const [x, y, z, w] = n.rotation || [0, 0, 0, 1],
      [sx, sy, sz] = n.scale || [1, 1, 1],
      t = n.translation || [0, 0, 0];
    return [
      (1 - 2 * (y * y + z * z)) * sx,
      2 * (x * y + z * w) * sx,
      2 * (x * z - y * w) * sx,
      0,
      2 * (x * y - z * w) * sy,
      (1 - 2 * (x * x + z * z)) * sy,
      2 * (y * z + x * w) * sy,
      0,
      2 * (x * z + y * w) * sz,
      2 * (y * z - x * w) * sz,
      (1 - 2 * (x * x + y * y)) * sz,
      0,
      t[0],
      t[1],
      t[2],
      1,
    ];
  };
  const walk = (i, m) => {
    const n = g.nodes[i],
      w = m ? mul(m, local(n)) : local(n);
    if (n.mesh != null)
      nodes.push({
        name: n.name,
        m: w,
        prims: g.meshes[n.mesh].primitives.map(p => ({
          mat: p.material ?? 0,
          pos: acc(p.attributes.POSITION),
          nrm: acc(p.attributes.NORMAL),
          uv: p.attributes.TEXCOORD_0 != null ? acc(p.attributes.TEXCOORD_0) : null,
          idx: p.indices != null ? acc(p.indices) : null,
        })),
      });
    (n.children || []).forEach(c => walk(c, w));
  };
  g.scenes[g.scene || 0].nodes.forEach(i => walk(i, null));
  return { g, dir, nodes };
}
function xform(p, m) {
  const P = p.pos,
    N = p.nrm,
    o = new Float32Array(P.length),
    q = new Float32Array(N.length);
  for (let i = 0; i < P.length; i += 3)
    for (let r = 0; r < 3; r++) o[i + r] = P[i] * m[r] + P[i + 1] * m[4 + r] + P[i + 2] * m[8 + r] + m[12 + r];
  const s = [0, 1, 2].map(c => m[c * 4] ** 2 + m[c * 4 + 1] ** 2 + m[c * 4 + 2] ** 2);
  for (let i = 0; i < N.length; i += 3) {
    const v = [0, 1, 2].map(r => (N[i] * m[r]) / s[0] + (N[i + 1] * m[4 + r]) / s[1] + (N[i + 2] * m[8 + r]) / s[2]),
      l = Math.hypot(...v) || 1;
    for (let r = 0; r < 3; r++) q[i + r] = v[r] / l;
  }
  return {
    ...p,
    pos: o,
    nrm: q,
    uv: p.uv || new Float32Array((P.length / 3) * 2),
    idx: p.idx ? Uint32Array.from(p.idx) : Uint32Array.from({ length: P.length / 3 }, (_, i) => i),
  };
}
function simplify(p, target) {
  if (p.idx.length <= target) return p.idx;
  const nv = p.pos.length / 3,
    at = new Float32Array(nv * 5);
  for (let i = 0; i < nv; i++) {
    at.set(p.nrm.subarray(i * 3, i * 3 + 3), i * 5);
    at[i * 5 + 3] = p.uv[i * 2];
    at[i * 5 + 4] = p.uv[i * 2 + 1];
  }
  let [r] = MeshoptSimplifier.simplifyWithAttributes(
    p.idx,
    p.pos,
    3,
    at,
    5,
    [0.35, 0.35, 0.35, 0.6, 0.6],
    null,
    target - (target % 3),
    1,
    []
  );
  if (r.length > target * 1.35) {
    const [q] = MeshoptSimplifier.simplifyWithAttributes(r, p.pos, 3, at, 5, [0.2, 0.2, 0.2, 0.3, 0.3], null, target - (target % 3), 1, [
      'Permissive',
      'Prune',
    ]);
    r = q;
  }
  if (r.length > target * 2) {
    const [q] = MeshoptSimplifier.simplifySloppy(r, p.pos, 3, null, target - (target % 3), 1);
    if (q.length > 30) r = q;
  }
  return r;
}
let seed = 7;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
// Foliage: thin out whole leaves/twigs and grow the survivors, which keeps the silhouette dense.
function pruneFoliage(p, idx, target) {
  if (idx.length <= target) return { pos: p.pos, idx };
  const nv = p.pos.length / 3,
    par = new Int32Array(nv).map((_, i) => i),
    find = a => {
      while (par[a] !== a) a = par[a] = par[par[a]];
      return a;
    };
  const key = new Map();
  for (const i of new Set(idx)) {
    const k = Math.round(p.pos[i * 3] * 5e3) + '_' + Math.round(p.pos[i * 3 + 1] * 5e3) + '_' + Math.round(p.pos[i * 3 + 2] * 5e3);
    const j = key.get(k);
    if (j == null) key.set(k, i);
    else par[find(i)] = find(j);
  }
  for (let i = 0; i < idx.length; i += 3) {
    par[find(idx[i])] = find(idx[i + 1]);
    par[find(idx[i + 1])] = find(idx[i + 2]);
  }
  const f = target / idx.length,
    keep = new Map(),
    c = new Map(),
    out = [];
  for (let i = 0; i < idx.length; i += 3) {
    const r = find(idx[i]);
    if (!keep.has(r)) keep.set(r, rnd() < f);
    if (keep.get(r)) out.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  const s = Math.min(2.4, Math.pow(f, -0.5) * 0.86),
    pos = p.pos.slice();
  for (const i of new Set(out)) {
    const r = find(i),
      a = c.get(r) || [0, 0, 0, 0];
    a[0] += pos[i * 3];
    a[1] += pos[i * 3 + 1];
    a[2] += pos[i * 3 + 2];
    a[3]++;
    c.set(r, a);
  }
  for (const i of new Set(out)) {
    const a = c.get(find(i));
    for (let k = 0; k < 3; k++) {
      const m = a[k] / a[3];
      pos[i * 3 + k] = m + (pos[i * 3 + k] - m) * s;
    }
  }
  return { pos, idx: Uint32Array.from(out) };
}
function pack(file, variants, mats, extra = {}) {
  const chunks = [];
  let off = 0;
  const push = a => {
    const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength),
      o = off;
    chunks.push(b);
    off += b.length;
    const pad = (4 - (off % 4)) % 4;
    if (pad) {
      chunks.push(Buffer.alloc(pad));
      off += pad;
    }
    return o;
  };
  const vs = variants.map(v => ({
    name: v.name,
    prims: v.prims.map(p => {
      const map = new Int32Array(p.pos.length / 3).fill(-1);
      let n = 0;
      const idx = new Uint32Array(p.idx.length);
      for (let i = 0; i < idx.length; i++) {
        const k = p.idx[i];
        if (map[k] < 0) map[k] = n++;
        idx[i] = map[k];
      }
      const mn = [1e9, 1e9, 1e9],
        mx = [-1e9, -1e9, -1e9],
        um = [1e9, 1e9],
        ux = [-1e9, -1e9];
      for (let i = 0; i < map.length; i++)
        if (map[i] >= 0) {
          for (let k = 0; k < 3; k++) {
            mn[k] = Math.min(mn[k], p.pos[i * 3 + k]);
            mx[k] = Math.max(mx[k], p.pos[i * 3 + k]);
          }
          for (let k = 0; k < 2; k++) {
            um[k] = Math.min(um[k], p.uv[i * 2 + k]);
            ux[k] = Math.max(ux[k], p.uv[i * 2 + k]);
          }
        }
      const P = new Uint16Array(n * 3),
        N = new Int8Array(n * 3),
        U = new Uint16Array(n * 2),
        q = (v, a, b) => Math.round(((v - a) / (b - a || 1)) * 65535);
      for (let i = 0; i < map.length; i++) {
        const j = map[i];
        if (j < 0) continue;
        for (let k = 0; k < 3; k++) {
          P[j * 3 + k] = q(p.pos[i * 3 + k], mn[k], mx[k]);
          N[j * 3 + k] = Math.round(p.nrm[i * 3 + k] * 127);
        }
        for (let k = 0; k < 2; k++) U[j * 2 + k] = q(p.uv[i * 2 + k], um[k], ux[k]);
      }
      return {
        mat: p.mat,
        nv: n,
        ni: idx.length,
        big: n > 65535 ? 1 : 0,
        p: push(P),
        n: push(N),
        u: push(U),
        i: push(n > 65535 ? idx : Uint16Array.from(idx)),
        mn,
        mx,
        um,
        ux,
      };
    }),
  }));
  const js = Buffer.from(JSON.stringify({ variants: vs, mats, ...extra })),
    pad = (4 - (js.length % 4)) % 4,
    head = Buffer.alloc(8);
  head.write('HIU1');
  head.writeUInt32LE(js.length + pad, 4);
  fs.writeFileSync(file, Buffer.concat([head, js, Buffer.alloc(pad, 32), ...chunks]));
  return vs.map(v => v.prims.reduce((a, p) => a + p.ni / 3, 0));
}
async function rgb(f, w, h, ch = 3) {
  let s = sharp(f).resize(w, h, { fit: 'fill' });
  s = ch === 1 ? s.greyscale().toColourspace('b-w') : s.removeAlpha().toColourspace('srgb');
  const { data, info } = await s.raw().toBuffer({ resolveWithObject: true });
  if (info.channels === ch) return data;
  const o = Buffer.alloc(w * h * ch);
  for (let i = 0; i < w * h; i++) for (let c = 0; c < ch; c++) o[i * ch + c] = data[i * info.channels + Math.min(c, info.channels - 1)];
  return o;
}
async function bleed(rgbBuf, a, w, h) {
  // grow leaf colour into transparent texels so mips do not pick up the background
  const src = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const k = a[i] > 110 ? 1 : 0;
    for (let c = 0; c < 3; c++) src[i * 4 + c] = rgbBuf[i * 3 + c] * k;
    src[i * 4 + 3] = k * 255;
  }
  const acc = new Float32Array(w * h * 4);
  for (const r of [3, 10, 40, 160]) {
    const b = await sharp(src, { raw: { width: w, height: h, channels: 4 } })
      .removeAlpha()
      .blur(r)
      .raw()
      .toBuffer();
    const m = await sharp(Buffer.from(Uint8Array.from({ length: w * h }, (_, i) => src[i * 4 + 3])), {
      raw: { width: w, height: h, channels: 1 },
    })
      .blur(r)
      .toColourspace('b-w')
      .raw()
      .toBuffer();
    for (let i = 0; i < w * h; i++)
      if (!acc[i * 4 + 3] && m[i] > 6) {
        for (let c = 0; c < 3; c++) acc[i * 4 + c] = Math.min(255, (b[i * 3 + c] * 255) / m[i]);
        acc[i * 4 + 3] = 1;
      }
  }
  for (let i = 0; i < w * h; i++) if (a[i] <= 110 && acc[i * 4 + 3]) for (let c = 0; c < 3; c++) rgbBuf[i * 3 + c] = acc[i * 4 + c];
}
async function packTex(o, dst, size) {
  const md = await sharp(o.diff).metadata(),
    w = Math.min(size, md.width),
    h = Math.round((w * md.height) / md.width),
    N = w * h;
  const c = Buffer.from(await rgb(o.diff, w, h)),
    res = { w, h };
  const ao = o.ao
    ? await rgb(o.ao, w, h, 1)
    : o.arm
      ? (o._a = await rgb(o.arm, w, h)) && Buffer.from(Uint8Array.from({ length: N }, (_, i) => o._a[i * 3]))
      : null;
  const rough = o.rough
    ? await rgb(o.rough, w, h, 1)
    : o.arm
      ? Buffer.from(Uint8Array.from({ length: N }, (_, i) => o._a[i * 3 + 1]))
      : null;
  const metal = o.metal
    ? await rgb(o.metal, w, h, 1)
    : o.arm
      ? Buffer.from(Uint8Array.from({ length: N }, (_, i) => o._a[i * 3 + 2]))
      : null;
  const alpha = o.alpha ? await rgb(o.alpha, w, h, 1) : null;
  if (alpha) await bleed(c, alpha, w, h);
  if (ao)
    for (let i = 0; i < N; i++) {
      const k = 1 - 0.55 * (1 - ao[i] / 255);
      for (let j = 0; j < 3; j++) c[i * 3 + j] *= k;
    }
  let a = null,
    mm = 0,
    sd = 0;
  if (metal) {
    for (let i = 0; i < N; i++) mm += metal[i];
    mm /= N * 255;
    for (let i = 0; i < N; i++) sd += (metal[i] / 255 - mm) ** 2;
    sd = Math.sqrt(sd / N);
  }
  if (alpha) {
    a = Buffer.alloc(N);
    for (let i = 0; i < N; i++) a[i] = Math.max(2, alpha[i]);
    res.op = 1;
    res.metal = 0;
  } else if (metal && sd > 0.08) {
    a = Buffer.alloc(N);
    for (let i = 0; i < N; i++) a[i] = 255 - Math.round(metal[i] * 0.78);
    res.ma = 1;
    res.metal = 1;
  } else res.metal = +mm.toFixed(2);
  let s = [0, 0, 0];
  for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) s[j] += c[i * 3 + j];
  res.avg = s.map(v => +(v / N / 255).toFixed(3));
  let img = sharp(c, { raw: { width: w, height: h, channels: 3 } });
  if (a) img = img.joinChannel(a, { raw: { width: w, height: h, channels: 1 } });
  await img.webp({ quality: 82, alphaQuality: 90, effort: 4 }).toFile(dst + '_c.webp');
  const n = o.nor ? await rgb(o.nor, w, h) : Buffer.alloc(N * 3, 128),
    nb = Buffer.alloc(N * 3);
  let rs = 0;
  for (let i = 0; i < N; i++) {
    nb[i * 3] = n[i * 3];
    nb[i * 3 + 1] = n[i * 3 + 1];
    nb[i * 3 + 2] = rough ? rough[i] : 170;
    rs += nb[i * 3 + 2];
  }
  res.rough = +(rs / N / 255).toFixed(2);
  await sharp(nb, { raw: { width: w, height: h, channels: 3 } })
    .jpeg({ quality: 84, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toFile(dst + '_n.jpg');
  return res;
}
async function model(name) {
  const o = M[name],
    { g, dir, nodes } = readGltf(name),
    mats = {},
    alphas = fs.readdirSync(dir + '/textures').filter(f => f.startsWith('ALPHA_'));
  const uri = t => (t == null ? null : `${dir}/${decodeURIComponent(g.images[g.textures[t.index].source].uri)}`),
    done = {};
  for (const [i, m] of (g.materials || []).entries()) {
    const p = m.pbrMetallicRoughness || {},
      short = m.name.replace(name, '').replace(/^_/, '') || 'm',
      diff = uri(p.baseColorTexture);
    const e = (mats[i] = {
      name: m.name,
      color: p.baseColorFactor,
      metal: p.metallicFactor ?? 1,
      rough: p.roughnessFactor ?? 1,
      two: m.doubleSided ? 1 : 0,
    });
    if (m.emissiveFactor) e.emissive = m.emissiveFactor;
    if (/glass/i.test(m.name) && m.alphaMode) {
      e.glass = 1;
      continue;
    }
    if (!diff) continue;
    let al = null;
    if (m.alphaMode) {
      const c = alphas.map(f => [f, f.replace(/^ALPHA_|_?[aA]lpha\.jpg$/g, '')]);
      al = (c.find(x => x[1] && m.name.toLowerCase().includes(x[1].toLowerCase())) || (c.length === 1 ? c[0] : null))?.[0];
    }
    const k = diff + (al || '');
    e.tex = done[k]?.[0] || `${name}__${short}`;
    if (!done[k])
      done[k] = [
        e.tex,
        await packTex(
          { diff, nor: uri(m.normalTexture), arm: uri(p.metallicRoughnessTexture), alpha: al && `${dir}/textures/${al}` },
          `${out}/models/${e.tex}`,
          o.tex
        ),
      ];
    Object.assign(e, done[k][1]);
  }
  let vs = [];
  for (const n of nodes) {
    const prims = n.prims.map(p => xform(p, n.m));
    if (o.v) vs.push({ name: n.name, prims });
    else (vs[0] ||= { name, prims: [] }).prims.push(...prims);
  }
  if (o.maxv) vs = vs.slice(0, o.maxv);
  if (!o.v) {
    const by = {};
    for (const p of vs[0].prims) (by[p.mat] ||= []).push(p);
    vs[0].prims = Object.values(by).map(ps => {
      if (ps.length === 1) return ps[0];
      const cat = (k, T) => {
        const r = new T(ps.reduce((a, p) => a + p[k].length, 0));
        let q = 0;
        for (const p of ps) {
          r.set(p[k], q);
          q += p[k].length;
        }
        return r;
      };
      const idx = cat('idx', Uint32Array);
      let q = 0,
        b = 0;
      for (const p of ps) {
        for (let i = 0; i < p.idx.length; i++) idx[q++] += b;
        b += p.pos.length / 3;
      }
      return { mat: ps[0].mat, pos: cat('pos', Float32Array), nrm: cat('nrm', Float32Array), uv: cat('uv', Float32Array), idx };
    });
  } else if (!o.share)
    for (const v of vs) {
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (const p of v.prims)
        for (let i = 0; i < p.pos.length; i += 3)
          if (p.pos[i + 1] < 0.15 || 1) {
            x0 = Math.min(x0, p.pos[i]);
            x1 = Math.max(x1, p.pos[i]);
            z0 = Math.min(z0, p.pos[i + 2]);
            z1 = Math.max(z1, p.pos[i + 2]);
          }
      const cx = (x0 + x1) / 2,
        cz = (z0 + z1) / 2;
      for (const p of v.prims)
        for (let i = 0; i < p.pos.length; i += 3) {
          p.pos[i] -= cx;
          p.pos[i + 2] -= cz;
        }
    }
  const reduce = budget =>
    vs.map(v => {
      const total = o.share
          ? vs.reduce((a, w) => a + w.prims.reduce((b, p) => b + p.idx.length, 0), 0)
          : v.prims.reduce((a, p) => a + p.idx.length, 0),
        k = Math.min(1, (budget * 3) / total);
      const fol = p => mats[p.mat]?.op && v.prims.length > 0 && p.idx.length > 3000;
      const nf = v.prims.filter(p => !fol(p)).reduce((a, p) => a + p.idx.length, 0),
        ff = v.prims.filter(fol).reduce((a, p) => a + p.idx.length, 0);
      const bN = ff ? Math.min(nf, budget * 3 * (nf ? 0.3 : 0)) : Math.min(nf, budget * 3),
        bF = budget * 3 - bN;
      return {
        name: v.name,
        prims: v.prims
          .map(p => {
            if (fol(p)) {
              const s = simplify(p, Math.max((bF * p.idx.length) / ff, p.idx.length * 0.12));
              return { ...p, ...pruneFoliage(p, s, (bF * p.idx.length) / ff) };
            }
            return { ...p, idx: simplify(p, Math.max(36, o.share ? p.idx.length * k : (bN * p.idx.length) / nf)) };
          })
          .filter(p => p.idx.length),
      };
    });
  const tris = pack(`${out}/models/${name}.bin`, reduce(o.tris), mats);
  const l = [];
  for (const [i, t] of (o.lods || []).entries()) l.push(pack(`${out}/models/${name}_lod${i + 1}.bin`, reduce(t), mats));
  return `${name}: ${tris.map(Math.round)} ${l.length ? 'lod ' + l : ''}`;
}
async function texture(name) {
  const d = `${cache}/textures/${name}`,
    f = k => (fs.existsSync(`${d}/${k}.jpg`) ? `${d}/${k}.jpg` : null);
  const r = await packTex(
    { diff: f('diff'), nor: f('nor'), rough: f('rough'), ao: f('ao'), metal: f('metal'), alpha: f('alpha') },
    `${out}/tex/${name}`,
    1024
  );
  fs.writeFileSync(`${cache}/textures/${name}/meta.json`, JSON.stringify(r));
  return `tex ${name}`;
}
if (process.env.WORKER) {
  await MeshoptSimplifier.ready;
  process.on('message', async j => {
    if (!j) process.exit(0);
    let r;
    try {
      r = j[0] === 't' ? await texture(j[1]) : await model(j[1]);
    } catch (e) {
      r = 'FAIL ' + j[1] + ' ' + e.stack.split('\n').slice(0, 3).join(' | ');
    }
    process.send(r);
  });
} else {
  fs.mkdirSync(out + '/models', { recursive: true });
  fs.mkdirSync(out + '/tex', { recursive: true });
  const re = filter && new RegExp(filter),
    force = !!process.env.FORCE;
  const size = n => {
    try {
      return fs.statSync(`${cache}/models/${n}/${n}.bin`).size;
    } catch {
      return 0;
    }
  };
  const jobs = [
    ...Object.keys(M)
      .filter(n => fs.existsSync(`${cache}/models/${n}/ok`) && (force || !fs.existsSync(`${out}/models/${n}.bin`)))
      .sort((a, b) => size(b) - size(a))
      .map(n => ['m', n]),
    ...fs
      .readdirSync(cache + '/textures')
      .filter(n => force || !fs.existsSync(`${out}/tex/${n}_n.jpg`))
      .map(n => ['t', n]),
  ].filter(j => !re || re.test(j[1]));
  await Promise.all(
    [0, 1, 2, 3].map(
      () =>
        new Promise(res => {
          const w = fork(process.argv[1], process.argv.slice(2), { env: { ...process.env, WORKER: 1, UV_THREADPOOL_SIZE: 2 } });
          const next = () => w.send(jobs.shift() || null);
          w.on('message', r => {
            console.log(r);
            next();
          });
          w.on('exit', res);
          next();
        })
    )
  );
  const meta = {};
  for (const n of fs.readdirSync(cache + '/textures')) {
    const p = `${cache}/textures/${n}/meta.json`;
    if (fs.existsSync(p)) meta[n] = JSON.parse(fs.readFileSync(p));
  }
  fs.writeFileSync(out + '/tex/meta.json', JSON.stringify(meta));
}
