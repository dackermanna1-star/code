// Harrow Creek Galleria: layout and set dressing.
import { Level } from './lib.mjs';
import { kit, qe, norm } from './kit.mjs';
import { signUV } from './proc.mjs';
const PI = Math.PI,
  H = PI / 2;
export const Y1 = 0,
  Y2 = 5.4;
export const L = new Level(20241);
const K = kit(L),
  { D } = K;
const P = (...a) => L.P(...a),
  at = rid => {
    L.curY = L.byId[rid].y0;
    return L.byId[rid];
  };
// ───────────────────────── rooms
const R = (id, name, x0, x1, z0, z1, y0, h, floor, wall, ceil, o = {}) =>
  L.room(id, { lmF: 14, lmW: 11, lmC: 7, name, x0, x1, z0, z1, y0, h, floor, wall, ceil, ...o });
R('A1', 'Atrium, Level 1', -16.5, 16.5, -13.5, 13.5, Y1, 4.9, 'marble', 'plaster', 'drywall', {
  level: 1,
  verb: 'hall',
  base: 'granite',
  baseH: 0.22,
  zones: [
    [-16.5, 16.5, -9.9, -9.3],
    [-16.5, 16.5, 9.3, 9.9],
    [-12.9, -12.3, -13.5, 13.5],
    [12.3, 12.9, -13.5, 13.5],
  ].map(z => ({ x0: z[0], x1: z[1], z0: z[2], z1: z[3], mat: 'granite' })),
});
R('A2', 'Atrium, Level 2', -16.5, 16.5, -13.5, 13.5, Y2, 4.4, 'marble', 'plaster', 'drywall', { level: 2, verb: 'hall', base: 'granite', baseH: 0.22 });
R('LARK', 'Lark & Vale', -16.5, -0.3, -28, -13.8, Y1, 3.6, 'wood', 'plaster', 'drywall', { verb: 'room', wallN: 'plaster_plum' });
R('CARE', 'CarePoint Pharmacy', 0, 16.5, -28, -13.8, Y1, 3.4, 'tile_beige', 'plaster_sage', 'ceil_a', { verb: 'room' });
R('DAYB', 'Daybreak Coffee', -16.5, -6.3, 13.8, 24, Y1, 3.4, 'parquet', 'brick', 'ceil_wood', { verb: 'room', wallE: 'plaster_dark' });
R('ENTR', 'Main Entrance', -6, 5.7, 13.8, 28, Y1, 4.6, 'marble', 'plaster', 'drywall', { verb: 'hall', base: 'granite', baseH: 0.22 });
R('VOLT', 'Voltage Electronics', 6, 16.5, 13.8, 28, Y1, 3.4, 'carpet_blue', 'plaster_navy', 'ceil_dark', { verb: 'room' });
R('HART', 'Hartwell Foods', -34, -16.8, -13.5, 13.5, Y1, 3.8, 'terrazzo', 'brick_paint', 'ceil_b', { verb: 'room' });
R('RIDG', 'Ridgeline Outdoors', 16.8, 34, -13.5, 2, Y1, 3.6, 'concrete', 'panel', 'ceil_dark', { verb: 'room' });
R('RCOR', 'Restroom Corridor', 16.8, 34, 2.3, 4.8, Y1, 2.9, 'tile_worn', 'plaster_old', 'ceil_a', { verb: 'tight' });
R('WASH', 'Restrooms', 16.8, 25, 5.1, 13.5, Y1, 2.9, 'tile_worn', 'tile_white', 'ceil_a', { verb: 'tile' });
R('MAIN', 'Maintenance', 25.3, 34, 5.1, 13.5, Y1, 3.3, 'concrete', 'block', 'drywall', { verb: 'tight', base: null });
R('BOH', 'Service Corridor', -34, 34, -30.8, -28.3, Y1, 3.0, 'concrete', 'block_paint', 'drywall', { verb: 'tight', base: null });
R('STOR', 'Loading Dock', -34, -16.8, -28, -13.8, Y1, 4.8, 'garage', 'block', 'drywall', { verb: 'hall', base: null });
R('GEN', 'Generator Room', 16.8, 27, -28, -13.8, Y1, 4.2, 'garage', 'conc_wall', 'drywall', { verb: 'tight', base: null });
R('STA', 'Service Stairwell', 27.3, 34, -28, -13.8, Y1, 8.6, 'concrete', 'block_paint', 'drywall', { verb: 'tile', base: null });
R('FOOD', 'Food Court', -16.5, 16.5, -30.8, -13.8, Y2, 4.0, 'tile_beige', 'plaster_warm', 'ceil_a', { level: 2, verb: 'hall' });
R('SCOR', 'Service Corridor, Level 2', 16.8, 27, -16.6, -14.1, Y2, 2.9, 'tile_worn', 'plaster_old', 'ceil_a', { level: 2, verb: 'tight' });
R('SECU', 'Mall Security', 16.8, 27, -13.8, -4, Y2, 3.0, 'carpet_grey', 'plaster_grey', 'ceil_a', { level: 2, verb: 'tight' });
R('ARCD', 'Tilt! Arcade', 16.8, 34, -3.7, 13.5, Y2, 3.6, 'carpet_red', 'plaster_plum', 'ceil_dark', { level: 2, verb: 'room' });
R('BOOK', 'Paper Lantern Books', -34, -16.8, -13.5, 13.5, Y2, 3.6, 'carpet_grey', 'plaster_warm', 'ceil_wood', { level: 2, verb: 'soft' });
R('DEN', "Theo's Den", -34, -28.5, 13.8, 19.5, Y2, 2.7, 'concrete', 'ply', 'drywall', { level: 2, verb: 'tight', base: null });
R('STRI', 'Stride Shoes', -16.5, 0, 13.8, 28, Y2, 3.4, 'concrete', 'plaster', 'ceil_dark', { level: 2, verb: 'room', wallS: 'plaster_red' });
R('PAWN', 'Second Chance Pawn', 0.3, 16.5, 13.8, 28, Y2, 3.3, 'wood', 'plaster_old', 'ceil_b', { level: 2, verb: 'room' });
R('OUT', 'Outside', -24, 24, 28.4, 56, -0.05, 14, 'snow', 'conc_wall', null, { verb: 'out', skip: 'SEW', base: null, wallN: 'brick', lmF: 3, lmW: 3 });
// ───────────────────────── structure: void, skylight, openings
L.open('y', -12, 12, 4.9, 5.4, -9, 9, { mat: 'plaster' });
L.open('y', -11, 11, 9.8, 10.9, -8, 8, { mat: 'drywall' });
L.open('z', -5.4, 5.1, 0, 4.2, 13.5, 13.8, { mat: 'plaster' });
for (const [a, b] of [
  [-15, -6.4],
  [-4.4, 4.4],
  [6.4, 15],
])
  L.open('z', a, b, Y2, Y2 + 3.5, -13.8, -13.5, { mat: 'plaster' });
// service network
K.door('z', -20.5, -28.3, -28, 0, { double: 1, w: 2, label: 'Loading dock' });
K.door('z', -8, -28.3, -28, 0, { label: 'Lark & Vale stockroom' });
K.door('z', 14.6, -28.3, -28, 0, { label: 'Pharmacy rear', lock: 'pry' });
K.door('z', 21, -28.3, -28, 0, { label: 'Generator room', w: 1.5, double: 1 });
K.door('z', 30.6, -28.3, -28, 0, { label: 'Stairwell' });
K.door('z', -30, -13.8, -13.5, 0, { double: 1, w: 1.9, label: 'Hartwell stockroom' });
K.door('x', 3.55, 16.5, 16.8, 0, { none: 1, w: 2.2, h: 2.5, mat: 'plaster' });
K.door('z', 20.5, 4.8, 5.1, 0, { label: 'Restrooms', w: 1.2, panel: 'laminate' });
K.door('z', 30, 4.8, 5.1, 0, { label: 'Maintenance', lock: 'key_maint' });
K.door('z', 32.4, 2, 2.3, 0, { label: 'Ridgeline stockroom' });
K.door('x', -15.35, 16.5, 16.8, Y2, { none: 1, w: 2.2, h: 2.5, mat: 'plaster' });
K.door('z', 24.6, -14.1, -13.8, Y2, { label: 'Mall Security', lock: 'key_sec', id: 'sec' });
K.door('x', -15.35, 27, 27.3, Y2, { label: 'Stairwell' });
L.open('z', -31.6, -30.4, Y2, Y2 + 2.1, 13.5, 13.8, { mat: 'ply' });
// storefronts
K.front({
  room: 'LARK',
  axis: 'z',
  d0: -13.8,
  d1: -13.5,
  out: 1,
  y0: 0,
  h: 3.0,
  a0: -15.2,
  a1: -1.6,
  gap: [-9.6, -7.0],
  sign: 'lark',
  broken: 0.25,
  signBack: 'plastic_black',
});
K.front({
  room: 'CARE',
  axis: 'z',
  d0: -13.8,
  d1: -13.5,
  out: 1,
  y0: 0,
  h: 2.8,
  a0: 2,
  a1: 14.8,
  gap: [6.6, 9.2],
  sign: 'carepoint',
  broken: 0.35,
  frame: 'alu',
  signBack: 'laminate_teal',
});
K.front({
  room: 'DAYB',
  axis: 'z',
  d0: 13.5,
  d1: 13.8,
  out: -1,
  y0: 0,
  h: 2.8,
  a0: -15.6,
  a1: -7,
  gap: [-10.4, -8.2],
  sign: 'daybreak',
  broken: 0.3,
  frame: 'steel_dark',
});
K.front({
  room: 'VOLT',
  axis: 'z',
  d0: 13.5,
  d1: 13.8,
  out: -1,
  y0: 0,
  h: 2.8,
  a0: 6.6,
  a1: 15.8,
  gap: [9.8, 12.4],
  sign: 'voltage',
  broken: 0.5,
  closed: 1.15,
});
K.front({
  room: 'HART',
  axis: 'x',
  d0: -16.8,
  d1: -16.5,
  out: 1,
  y0: 0,
  h: 2.9,
  a0: -10,
  a1: 10,
  gap: [-3.4, 3.4],
  sign: 'hartwell',
  signW: 8.5,
  broken: 0.2,
  frame: 'alu',
  signBack: 'laminate_red',
});
K.front({
  room: 'RIDG',
  axis: 'x',
  d0: 16.5,
  d1: 16.8,
  out: -1,
  y0: 0,
  h: 2.9,
  a0: -11.6,
  a1: -0.6,
  gap: [-7.4, -4.8],
  sign: 'ridgeline',
  broken: 0.3,
  closed: 1.0,
});
K.front({
  room: 'BOOK',
  axis: 'x',
  d0: -16.8,
  d1: -16.5,
  out: 1,
  y0: Y2,
  h: 2.8,
  a0: -9,
  a1: 9,
  gap: [-1.6, 1.6],
  sign: 'paper',
  broken: 0.15,
  frame: 'kwood',
  signBack: 'plaster_plum',
});
K.front({ room: 'ARCD', axis: 'x', d0: 16.5, d1: 16.8, out: -1, y0: Y2, h: 2.9, a0: -2.8, a1: 12.6, gap: [2.4, 7.4], sign: 'arcade', signW: 3.2, broken: 0.1 });
K.front({
  room: 'STRI',
  axis: 'z',
  d0: 13.5,
  d1: 13.8,
  out: -1,
  y0: Y2,
  h: 2.8,
  a0: -15.6,
  a1: -1.2,
  gap: [-9.6, -7.2],
  sign: 'stride',
  broken: 0.3,
  signBack: 'laminate',
});
K.front({ room: 'PAWN', axis: 'z', d0: 13.5, d1: 13.8, out: -1, y0: Y2, h: 2.7, a0: 5.6, a1: 11.2, gap: [6.9, 9.9], sign: 'pawn', signW: 5, broken: 0 });
L.pois.shutter = { x: 8.4, z: 13.64, y: Y2, w: 3.0, h: 2.7, axis: 'z' };
// entrance: glazed doors, boarded up
{
  at('ENTR');
  L.open('z', -5, 4.7, 0, 3.4, 28, 28.4, { mat: 'steel_dark', floor: 'concrete' });
  const n = 6;
  for (let i = 0; i <= n; i++) L.abox('ENTR', 'alu', -5 + (i * 9.7) / n, 0, 28.2, 0.08, 3.4, 0.1);
  L.abox('ENTR', 'alu', -0.15, 2.35, 28.2, 9.7, 0.08, 0.1);
  for (let i = 0; i < n; i++) {
    const x = -5 + ((i + 0.5) * 9.7) / n;
    L.glass.push({ x, y: 0.08, z: 28.2, yaw: 0, w: 1.52, h: 2.26, broken: i == 2 ? 1 : 0, room: L.byId.ENTR.i, keep: 1 });
    L.glass.push({ x, y: 2.44, z: 28.2, yaw: 0, w: 1.52, h: 0.9, broken: 0, room: L.byId.ENTR.i, keep: 1 });
  }
  L.addCol(-0.15, 28.2, 4.9, 0.12, 0, 0, 3.4, 'glass');
  for (let i = 0; i < 17; i++) {
    const x = L.rr(-4.6, 4.3),
      y = L.rr(0.2, 2.3),
      r = L.rr(-0.22, 0.22) + (L.chance(0.25) ? H : 0);
    P('plank', x, 27.93 - (i % 3) * 0.036, 0, { y, q: qe(0, 0, r), s: L.rr(0.9, 1.25), room: 'ENTR' });
  }
  for (const x of [-4.1, -2.4, -0.7, 1.0, 2.7]) P('concrete_road_barrier', x, 22.4 + L.rr(-0.3, 0.3), L.rr(-0.12, 0.12));
  P('concrete_road_barrier_02', 4.4, 21.2, 1.3);
  P('concrete_road_barrier_02', -5.0, 19.6, 1.8);
  for (const [x, z] of [
    [-3.1, 26.9],
    [-1.2, 27.2],
    [0.8, 26.9],
    [2.8, 27.2],
  ])
    P('sofa_02', x, z, L.rr(-0.3, 0.3) + PI);
  P('metal_office_desk', 3.9, 25.0, 0.4);
  P('drawer_cabinet', -4.9, 25.2, H + 0.1);
  P('portable_searchlight', -0.6, 22.4, 0, { y: 0.84 });
  K.poster('quarantine', -5.99, 1.75, 17.5, [1, 0, 0], 1.15);
  K.poster('evac', -5.99, 1.75, 18.6, [1, 0, 0], 1.15);
  K.poster('signs', 5.69, 1.75, 17.5, [-1, 0, 0], 1.15);
  K.poster('missing', 5.69, 1.65, 18.7, [-1, 0, 0], 0.55, 'poster', 0.06);
  L.decal('decals', D.no_room, -5.985, 2.2, 21.5, [1, 0, 0], 3.2, 3.2);
  P('kiosk', 2.6, 16.4, 0.5);
  K.exit(-0.15, 3.65, 27.6, 0);
  for (const x of [-3, 0, 3])
    K.downlights('ENTR', [
      [x, 16.5],
      [x, 20],
      [x, 23.5],
    ]);
  K.emlamp(-5.4, 3.4, 13.8, [0, 0, 1]);
  L.dyn.push({ t: 'fire', x: 1.2, y: 0.95, z: 19.3 });
  P('barrel_03', 1.2, 19.3, 0);
  P('cot', -3.2, 18.2, 0.3);
  P('cardboard_box_01', -2.2, 19.4, 0.8, { loot: 'food', name: 'Relief carton' });
  P('military_crate', 3.9, 18.6, 1.4, { loot: 'ammo', name: 'NEQA crate', tier: 1 });
  K.hull('ENTR', 6);
  L.notes.push({ id: 'neqa', x: -0.6, y: 0.8, z: 22.1 });
  at('OUT');
  for (const [x, z, y] of [
    [-9, 34, 0.1],
    [-3.5, 35.5, -0.12],
    [6, 33.5, 0.08],
    [12, 36, 2.9],
    [2, 42, 0.2],
    [-13, 43, 0.05],
  ])
    P('covered_car', x, z, y, { col: 0 });
  L.pois.exit = { x: -0.2, z: 25.6, y: 0 };
}
// skylight structure: ridge along x, one bay broken open
{
  const A = L.byId.A2,
    y0 = 10.9,
    yr = 13.3,
    z1 = 8,
    bays = 11;

  for (let i = 0; i <= bays; i++) {
    const x = -11 + i * 2;
    const br = x > -5 && x < 1;
    for (const s of [1, -1]) {
      if (br && s < 0 && x !== -3) {
        L.abox(A, 'steel_dark', x, y0 + 0.55, s * 7.1, 0.09, 0.16, 2.4, { yaw: 0 });
        continue;
      }
      beam(A, [x, y0, s * z1], [x, yr, 0], 0.1, 0.18, 'steel_dark');
    }
    beam(A, [x, y0 + 0.05, -z1], [x, y0 + 0.05, z1], 0.07, 0.07, 'steel_dark');
    if (!br) beam(A, [x, y0, 0], [x, yr, 0], 0.06, 0.06, 'steel_dark');
  }
  for (let k = 0; k <= 4; k++)
    for (const s of [1, -1]) {
      if (k === 4 && s < 0) continue;
      const t = k / 4,
        z = s * z1 * (1 - t),
        y = y0 + (yr - y0) * t;
      if (s < 0 && k > 0 && k < 4) {
        beam(A, [-11, y, z], [-5, y, z], 0.06, 0.1, 'steel_dark');
        beam(A, [1, y, z], [11, y, z], 0.06, 0.1, 'steel_dark');
      } else beam(A, [-11, y, z], [11, y, z], 0.07, 0.12, 'steel_dark');
    }
  L.pois.sky = { x0: -11, x1: 11, z1, y0, yr, hole: [-5, 1, -8, 0] };
  for (const s of [1, -1]) {
    L.plane(A, 'drywall', [s * 11, y0, s * z1], [0, 0, -s], [0, 1, 0], 2 * z1, 0.02, {});
  }
}
function beam(room, a, b, w, h, m) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    l = Math.hypot(...d),
    yaw = Math.atan2(-d[2], d[0]),
    pitch = Math.asin(d[1] / l),
    mid = a.map((v, i) => (v + b[i]) / 2);
  L.abox(room, m, mid[0], mid[1] - h / 2, mid[2], l, h, w, { yaw, pitch });
}
// ───────────────────────── atrium
{
  const r = at('A1'); // columns
  for (const x of [-12.5, 12.5])
    for (const z of [-9.45, 9.45]) {
      L.abox('A1', 'plaster', x, 0, z, 0.7, 4.9, 0.7, { lm: 8, solid: 1, skip: 'tb' });
      L.abox('A1', 'granite', x, 0, z, 0.76, 0.9, 0.76, { lm: 8 });
      L.abox('A2', 'plaster', x, Y2, z, 0.6, 4.4, 0.6, { lm: 8, solid: 1, skip: 'tb' });
    }
  for (const x of [-4.2, 4.2])
    for (const z of [-9.45, 9.45]) {
      L.abox('A1', 'plaster', x, 0, z, 0.7, 4.9, 0.7, { lm: 8, solid: 1, skip: 'tb' });
      L.abox('A1', 'granite', x, 0, z, 0.76, 0.9, 0.76, { lm: 8 });
    }
  // glass balustrade around the void
  const rail = (x0, z0, x1, z1, skipGlass) => {
    const len = Math.hypot(x1 - x0, z1 - z0),
      n = Math.max(1, Math.round(len / 1.5)),
      yaw = Math.atan2(-(z1 - z0), x1 - x0),
      cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2;
    L.abox('A2', 'alu', cx, Y2 + 1.04, cz, len, 0.055, 0.075, { yaw });
    L.abox('A2', 'steel_dark', cx, Y2, cz, len, 0.1, 0.09, { yaw });
    for (let i = 0; i <= n; i++) L.abox('A2', 'alu', x0 + ((x1 - x0) * i) / n, Y2 + 0.1, z0 + ((z1 - z0) * i) / n, 0.035, 0.95, 0.06, { yaw });
    L.addCol(cx, cz, len / 2, 0.06, yaw, Y2, Y2 + 1.1, 'metal', { rail: 1 });
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const br = skipGlass?.includes(i);
      L.glass.push({
        x: x0 + (x1 - x0) * t,
        y: Y2 + 0.1,
        z: z0 + (z1 - z0) * t,
        yaw,
        w: len / n - 0.05,
        h: 0.92,
        broken: br ? 1 : 0,
        room: L.byId.A2.i,
        rail: 1,
      });
    }
  };
  rail(-12.05, -9.05, 12.05, -9.05, [5, 6]);
  rail(-12.05, 9.05, 12.05, 9.05, [11]);
  rail(-12.05, -9.05, -12.05, 3.3);
  rail(-12.05, 6, -12.05, 9.05);
  rail(12.05, -9.05, 12.05, -1.85, [2]);
  rail(12.05, 1.85, 12.05, 9.05);
  // escalators, rising east
  const esc = (zc, w) => {
    const xb = 1.4,
      xt = 10.75,
      xe = 12.05;
    const slope = Y2 / (xt - xb);
    const n = 23,
      dx = (xt - xb) / n,
      dy = Y2 / n;
    L.abox('A1', 'steel', xb - 0.75, 0, zc, 1.5, 0.015, w + 0.5, { skip: 'b' });
    L.abox('A1', 'tread', (xt + xe) / 2, Y2 - 0.02, zc, xe - xt, 0.022, w, {});
    const g = L.sub(r, 'tread');
    for (let i = 0; i < n; i++) {
      const x = xb + i * dx,
        y = i * dy;
      quadRaw(g, [x, y, zc + w / 2], [x, y, zc - w / 2], [x, y + dy, zc - w / 2], [x, y + dy, zc + w / 2], [-1, 0, 0]);
      quadRaw(g, [x, y + dy, zc + w / 2], [x, y + dy, zc - w / 2], [x + dx, y + dy, zc - w / 2], [x + dx, y + dy, zc + w / 2], [0, 1, 0]);
    }
    for (const s of [1, -1]) {
      const z = zc + s * (w / 2 + 0.13);
      beam(r, [xb, -0.1, z], [xt, Y2 - 0.1, z], 0.26, 0.55, 'steel');
      beam(r, [xt - 0.1, Y2 - 0.17, z], [xe, Y2 - 0.17, z], 0.26, 0.55, 'steel');
      beam(r, [xb - 0.9, 0.22, z], [xb + 0.3, 0.22, z], 0.26, 0.44, 'steel');
      beam(r, [xb, 1.0, z], [xt, Y2 + 1.0, z], 0.09, 0.07, 'rubber');
      beam(r, [xb - 0.8, 1.0, z], [xb, 1.0, z], 0.09, 0.07, 'rubber');
      beam(r, [xt, Y2 + 1.0, z], [xe + 0.5, Y2 + 1.0, z], 0.09, 0.07, 'rubber');
      L.abox('A1', 'rubber', xb - 0.82, 0.42, z, 0.07, 0.6, 0.09);
      L.abox('A2', 'rubber', xe + 0.5, Y2 + 0.1, z, 0.07, 0.9, 0.09);
      L.abox('A2', 'steel', xe + 0.25, Y2, z, 0.6, 0.28, 0.2);
      L.glass.push({ x: (xb + xt) / 2, y: 0.22, z, yaw: 0, w: xt - xb, h: 0.74, shear: slope, broken: 0, room: r.i, keep: 1 });
      L.addCol(xb - 0.4, z, 0.5, 0.13, 0, 0, 1.0, 'metal');
      L.addCol(xe + 0.2, z, 0.32, 0.13, 0, Y2, Y2 + 1.0, 'metal');
      for (let i = 0; i < 12; i++) {
        const x = xb + ((i + 0.5) * (xt - xb)) / 12,
          y = ((i + 0.5) * Y2) / 12;
        L.addCol(x, z, (xt - xb) / 24, 0.13, 0, y - 0.8, y + 1.25, 'metal');
      }
      L.addCol((xt + xe) / 2, z, (xe - xt) / 2, 0.13, 0, Y2 - 0.5, Y2 + 1, 'metal');
    }
    // underside truss
    beam(r, [xb + 0.3, -0.32, zc], [xt, Y2 - 0.42, zc], w + 0.3, 0.1, 'steel');
    for (let i = 0; i < 8; i++) {
      const x = xb + ((i + 0.5) * (xt - xb)) / 8,
        y = (i * Y2) / 8;
      L.addCol(x, zc, (xt - xb) / 16, w / 2 + 0.1, 0, Math.max(0, y - 0.5), Math.max(0.05, y + 0.25), 'metal', { slab: i > 2 ? 0 : 0, under: 1 });
    }
    L.addCol((xt + xe) / 2, zc, (xe - xt) / 2, w / 2 + 0.1, 0, Y2 - 0.55, Y2 - 0.02, 'metal', { slab: 1 });
    L.ramps.push({ x0: xb, x1: xt, z0: zc - w / 2, z1: zc + w / 2, axis: 'x', ya: 0, yb: Y2, surf: 'metal' });
    L.ground.push?.(0);
  };
  function quadRaw(g, a, b, c, d, n) {
    const k = g.p.length / 3;
    for (const p of [a, b, c, d]) {
      g.p.push(...p);
      g.n.push(...n);
      g.u.push(n[1] > 0.5 ? p[0] : p[1], p[2]);
      g.l.push(null, 0, 0);
    }
    g.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  L.ground = [];
  esc(-1.15, 1.05);
  esc(1.15, 1.05);
  L.ground = undefined;
  L.preGround = [
    { x0: 10.7, x1: 12.05, z0: -1.7, z1: -0.6, y: Y2 },
    { x0: 10.7, x1: 12.05, z0: 0.6, z1: 1.7, y: Y2 },
  ];
  L.abox('A1', 'steel', 6.5, 0, 0, 10.6, 0.02, 1.2, { skip: 'b' });
  // glass lift, cab wedged between floors
  {
    const x0 = -12,
      x1 = -9.7,
      z0 = 3.5,
      z1 = 5.8;
    for (const x of [x0 + 0.06, x1 - 0.06]) for (const z of [z0 + 0.06, z1 - 0.06]) L.abox('A1', 'steel_dark', x, 0, z, 0.12, 9.6, 0.12);
    for (const y of [2.7, Y2 - 0.3, Y2 + 2.5, 9.5])
      for (const [cx, cz, sx, sz] of [
        [(x0 + x1) / 2, z0 + 0.06, x1 - x0, 0.08],
        [(x0 + x1) / 2, z1 - 0.06, x1 - x0, 0.08],
        [x1 - 0.06, (z0 + z1) / 2, 0.08, z1 - z0],
        [x0 + 0.06, (z0 + z1) / 2, 0.08, z1 - z0],
      ])
        L.abox('A1', 'steel_dark', cx, y, cz, sx, 0.1, sz);
    const cy = 2.9,
      cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2;
    L.abox('A1', 'steel', cx, cy, cz, 1.9, 0.16, 1.9);
    L.abox('A1', 'steel', cx, cy + 2.35, cz, 1.9, 0.14, 1.9);
    for (const x of [-0.92, 0.92]) for (const z of [-0.92, 0.92]) L.abox('A1', 'brass', cx + x, cy + 0.16, cz + z, 0.05, 2.2, 0.05);
    L.abox('A1', 'chrome', cx, cy + 1.05, cz - 0.9, 1.8, 0.05, 0.04);
    L.addCol(cx, cz, (x1 - x0) / 2, (z1 - z0) / 2, 0, 0, 9.6, 'glass');
    for (const [gx, gz, yaw, w] of [
      [cx, z0, 0, x1 - x0 - 0.2],
      [cx, z1, 0, x1 - x0 - 0.2],
      [x1, cz, H, z1 - z0 - 0.2],
    ])
      for (const [y, h] of [
        [0.05, 2.6],
        [2.85, 2.2],
        [Y2 + 0.1, 2.35],
      ])
        L.glass.push({ x: gx, y, z: gz, yaw, w, h, broken: 0, room: r.i, keep: 1 });
    L.corpses.push({ c: 'z_pink', x: cx + 0.2, y: cy + 0.17, z: cz, yaw: 2.2, still: 1 });
    K.blood(cx, cy + 0.175, cz, [0, 1, 0], 1.5, 10);
    L.dyn.push({ t: 'flick', x: cx, y: cy + 2.2, z: cz, c: [1, 0.85, 0.55], k: 1.6, r: 6 });
    L.abox('A1', 'emlamp', cx, cy + 2.32, cz, 0.3, 0.02, 0.3, {});
  }
  // the tree and Santa's booth
  P('firtree', -5.4, 0, 0.4, { col: 0 });
  L.addCol(-5.4, 0, 0.55, 0.55, 0.4, 0, 6, 'wood');
  L.addCol(-5.4, 0, 1.15, 1.15, 0.78, 0.4, 1.6, 'soft', { soft: 1 });
  L.abox('A1', 'fabric_red', -5.4, 0, 0, 4.4, 0.16, 4.4, { yaw: 0.2, lm: 10 });
  for (let i = 0; i < 46; i++) {
    const a = L.R() * 6.28,
      q = L.rr(1.0, 2.6);
    L.prod(
      'boxp',
      -5.4 + Math.cos(a) * q,
      q < 2 ? 0.165 : 0.004,
      Math.sin(a) * q,
      L.R() * 6.28,
      L.rr(0.22, 0.55),
      L.rr(0.14, 0.42),
      L.rr(0.2, 0.5),
      L.pick(K.T.gift),
    );
  }
  P('ArmChair_01', -5.6, 4.6, PI + 0.15, { s: 1.12 });
  L.abox('A1', 'fabric_red', -5.4, 0, 4.7, 3.6, 0.14, 2.4, { lm: 10 });
  L.abox('A1', 'kwood', -5.6, 0.0, 5.98, 3.4, 2.5, 0.08, { lm: 8, solid: 1 });
  L.plane(r, 'poster', [-4.6, 0.55, 5.93], [-1, 0, 0], [0, 1, 0], 1.25, 1.85, { rect: signUV('santa') });
  P('Camera_01', -5.3, 2.75, 0, { y: 1.15 });
  L.abox('A1', 'steel_dark', -5.3, 0, 2.75, 0.05, 1.15, 0.05);
  for (const [x, z] of [
    [-7.6, 3],
    [-7.6, 4.2],
    [-7.6, 5.4],
    [-3.2, 3],
    [-3.2, 4.2],
    [-3.2, 5.4],
  ])
    P('fencepost', x, z, 0, { col: 0 });
  for (const x of [-7.6, -3.2]) {
    beam(r, [x, 0.62, 3], [x, 0.5, 4.2], 0.025, 0.025, 'fabric_red');
    beam(r, [x, 0.5, 4.2], [x, 0.62, 5.4], 0.025, 0.025, 'fabric_red');
  }
  P('rubber_duck_toy', -4.6, 3.6, 1, { col: 0 });
  P('pillow_a', -7, 2.6, 1);
  L.notes.push({ id: 'santa', x: -4.4, y: 0.4, z: 4.2 });
  // snow drift and collapsed frame below the broken bay
  L.pois.snow = { x: -2, z: -4.6, r: 3.4 };
  {
    const g = L.sub(r, 'snow'),
      n = 26,
      cx = -2,
      cz = -4.8,
      h = (x, z) => {
        const d = Math.hypot((x - cx) / 3.5, (z - cz) / 2.7);
        return (
          Math.max(0, 0.34 * Math.pow(Math.max(0, 1 - d * d), 1.4) * (1 + 0.5 * Math.sin(x * 1.9 + z * 2.3) * 0.6)) - 0.015 + 0.02 * Math.sin(x * 5 + z * 3)
        );
      };
    const k = g.p.length / 3;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const x = cx - 3.6 + (i / n) * 7.2,
          z = cz - 2.8 + (j / n) * 5.6,
          e = 0.05,
          nx = h(x - e, z) - h(x + e, z),
          nz = h(x, z - e) - h(x, z + e),
          l = Math.hypot(nx, 2 * e, nz);
        g.p.push(x, h(x, z), z);
        g.n.push(nx / l, (2 * e) / l, nz / l);
        g.u.push(x, z);
        g.l.push(null, 0, 0);
      }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = k + j * (n + 1) + i;
        g.i.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
      }
  }
  beam(r, [-3.6, 0.1, -6.6], [0.6, 1.25, -4.4], 0.1, 0.18, 'steel_dark');
  beam(r, [-4.2, 0.08, -3.4], [-0.4, 0.1, -6.2], 0.08, 0.12, 'steel_dark');
  L.addCol(-0.6, -5.0, 1.0, 0.12, 0.48, 0, 1.2, 'metal');
  // benches, planters, bins
  for (const [x, z, y] of [
    [-9.2, -6.5, 0],
    [8.4, -6.4, 0],
    [7.2, 6.6, PI],
    [14.6, -3, -H],
    [-14.7, -11.6, H],
    [14.6, 8, -H],
  ])
    P('bench', x, z, y);
  for (const [x, z] of [
    [-10.6, -6.6],
    [6.4, -6.6],
    [9.2, 6.7],
    [14.8, -1],
    [1.2, 8.2],
    [-2.2, 8.4],
    [-14.8, 10.6],
  ]) {
    L.abox('A1', 'granite', x, 0, z, 0.95, 0.55, 0.95, { lm: 10, solid: 1 });
    L.abox('A1', 'debris', x, 0.5, z, 0.85, 0.06, 0.85);
    P(L.pick(['shrub_a', 'shrub_b', 'shrub_d']), x, z, L.R() * 6, { y: 0.5, s: L.rr(0.55, 0.8), col: 0, tint: [0.55, 0.45, 0.32] });
  }
  for (const [x, z] of [
    [-13.4, 8],
    [13.6, -8.2],
    [4.9, -8.6],
  ])
    P('trash_can', x, z, L.R() * 6, { loot: 'trash', name: 'Trash can' });
  P('kiosk', 3.9, 5.4, -0.7);
  P('vending', 15.95, 5.8, -H, { loot: 'vend', name: 'Vending machine' });
  P('vending', 15.95, 6.9, -H, { loot: 'vend', name: 'Vending machine' });
  P('korean_public_payphone_01', 16.33, 0.6, -H, { y: 1.0 });
  P('CoffeeCart_01', 8.8, -10.9, 0.25, { loot: 'snack', name: 'Coffee cart' });
  P('wheelchair_01', 5.6, 4, 2.2);
  P('suitcase', 0.3, 6.1, 1.2, { loot: 'suitcase', name: 'Suitcase' });
  P('suitcase_b', -0.5, 6.6, 0.3, { loot: 'suitcase', name: 'Suitcase' });
  P('WetFloorSign_01', -1.2, -1.5, 0.5, { col: 0 });
  P('trashbag', -13.5, 8.9, 1);
  P('trashbag', -14, 8.3, 2);
  for (const [x, z, y] of [
    [2.2, -10.8, 0.2],
    [3.8, -11.0, -0.1],
    [-15.2, 6.2, 1.4],
  ])
    P('concrete_road_barrier', x, z, y);
  P('military_crate', 1.0, -11.2, 0.3, { loot: 'ammo', name: 'NEQA crate' });
  K.poster('directory', -16.49, 1.8, -11.9, [1, 0, 0], 1.4, 'signw');
  K.poster('missing', 5.55, 1.6, 13.49, [0, 0, -1], 0.5);
  K.poster('sale', -5.9, 2.4, 13.49, [0, 0, -1], 1.7);
  K.poster('banner', 16.49, 2.6, 9.4, [-1, 0, 0], 2.6);
  K.poster('missing', -0.7, 1.65, -13.49, [0, 0, 1], 0.5, 'poster', -0.05);
  K.poster('evac', 0.6, 1.8, -13.49, [0, 0, 1], 1.1);
  L.decal('decals', D.theo, 16.485, 1.6, -13.0 + 1.6, [-1, 0, 0], 1.2, 1.2);
  for (const x of [-9, 0, 9])
    for (const s of [1, -1]) {
      L.abox('A2', 'steel_dark', x, 4.78, s * 9.02, 0.05, 0.05, 0.05, {});
    }
  for (let i = 0; i < 6; i++)
    K.downlights('A1', [
      [-14.4, -11 + i * 4.4],
      [14.4, -11 + i * 4.4],
    ]);
  for (let i = 0; i < 5; i++)
    K.downlights('A1', [
      [-9 + i * 4.5, -11.4],
      [-9 + i * 4.5, 11.4],
    ]);
  K.emlamp(-16.5, 3.9, -12.4, [1, 0, 0]);
  K.emlamp(16.5, 3.6, 12.2, [-1, 0, 0]);
  K.emlamp(5.6, 3.7, 13.5, [0, 0, -1]);
  K.emlamp(1, 3.8, -13.5, [0, 0, 1], 0);
  K.exit(16.2, 3.0, 3.55, H);
  K.exit(-0.2, 4.35, 13.2, 0);
  K.blood(-1.8, 0.004, 3.6, [0, 1, 0], 2.2, 10);
  K.blood(0.4, 0.004, 3.2, [0, 1, 0], 1.6, 14, 0.3);
  K.blood(9.5, 0.004, -9.4, [0, 1, 0], 1.7, 11);
  K.blood(-13, 0.004, -7.2, [0, 1, 0], 1.5, 0);
  L.decal('blood', 12, 6.35, 1.5, -13.44, [0, 0, 1], 0.28, 0.28, 0.2);
  K.hull('A1', 16);
  L.corpses.push(
    { c: 'z_guard', x: -1.7, y: 0, z: 3.5, yaw: 0.8, still: 1, loot: 'body' },
    { c: 'z_red', x: 9.4, y: 0, z: -9.2, yaw: 2.8 },
    { c: 'z_f8', x: -13.1, y: 0, z: -7.0, yaw: 4.2, still: 1, loot: 'body' },
  );
}
{
  at('A2');
  for (const [x, z, y] of [
    [-14.6, -6.5, H],
    [14.8, -6, -H],
    [-3, 11.6, 0],
    [4.4, -11.9, PI],
  ])
    P('bench', x, z, y);
  for (const [x, z] of [
    [-14.8, -4.5],
    [14.8, -8.2],
    [-0.6, 11.7],
    [1.8, -12],
    [15.4, 4.6],
  ]) {
    P('potted_plant_02', x, z, L.R() * 6, { s: 1.2, tint: [0.7, 0.62, 0.45] });
  }
  for (let i = 0; i < 6; i++)
    K.downlights('A2', [
      [-14.4, -11 + i * 4.4],
      [14.4, -11 + i * 4.4],
    ]);
  for (let i = 0; i < 5; i++)
    K.downlights('A2', [
      [-9 + i * 4.5, -11.4],
      [-9 + i * 4.5, 11.4],
    ]);
  K.emlamp(4.2, Y2 + 3.0, 13.5, [0, 0, -1]);
  K.emlamp(-16.5, Y2 + 3.4, 11.5, [1, 0, 0]);
  K.emlamp(16.5, Y2 + 3.4, -11, [-1, 0, 0]);
  P('trash_can', 15.7, 13, 0, { loot: 'trash', name: 'Trash can' });
  for (let i = 0; i < 8; i++) P(L.pick(['cardboard_box_01', 'suitcase', 'plastic_crate_02']), L.rr(1.5, 5), L.rr(12.2, 13.1), L.R() * 3);
  P('concrete_road_barrier_02', 12.7, 10.8, 0.4);
  P('hand_truck', 13.6, 11.8, 2);
  P('wheelchair_01', -10, -11.4, 0.8);
  for (const [x, z] of [
    [-13.6, 2],
    [-14.6, 8.4],
  ])
    P('trashbag', x, z, L.R() * 6);
  L.decal('decals', D.they_hear, 5.35 - 0.0, Y2 + 2.0, -13.485, [0, 0, 1], 1.7, 1.7, 0.03);
  L.decal('decals', D.safe, 3.6, Y2 + 1.7, 13.485, [0, 0, -1], 2.2, 2.2, 0);
  K.poster('quarantine', -5.4, Y2 + 1.8, -13.49, [0, 0, 1], 1.2);
  K.poster('banner', -16.49, Y2 + 2.6, -11.6, [1, 0, 0], 2.2);
  K.poster('missing', 12.6, Y2 + 1.6, 13.49, [0, 0, -1], 0.5);
  K.exit(16.2, Y2 + 2.75, -13.2, H);
  K.hull('A2', 9);
  K.blood(13.7, Y2 + 0.004, 0, [0, 1, 0], 1.4, 1);
  K.blood(-6, Y2 + 0.004, 10.6, [0, 1, 0], 1.6, 10);
  L.corpses.push({ c: 'z_f5', x: -5.8, y: Y2, z: 10.6, yaw: 1.2, loot: 'body' });
  for (const x of [-10, -5, 0, 5, 10]) (P('wreath', x, 9.16, 0, { y: Y2 + 0.55, s: 0.9 }), P('wreath', x, -9.16, PI, { y: Y2 + 0.55, s: 0.9 }));
}
// ───────────────────────── Lark & Vale
{
  at('LARK');
  K.downlights(
    'LARK',
    [-14, -11, -8, -5, -2].flatMap(x => [-16, -19, -22, -25.5].map(z => [x, z])),
  );
  for (const [x0, x1] of [
    [-15, -9.8],
    [-6.8, -1.8],
  ])
    L.abox('LARK', 'kwood', (x0 + x1) / 2, 0, -14.75, x1 - x0, 0.22, 1.4, { lm: 10, solid: 1 });
  let k = 0;
  for (const x of [-14.2, -12.6, -11, -5.9, -4.4, -2.6]) P(['mann_a', 'mann_b', 'mann_c'][k++ % 3], x, -14.7, L.rr(-0.4, 0.4), { y: 0.22, col: 1 });
  for (const [x, z, y] of [
    [-14.2, -17.6, 0.1],
    [-11.4, -17.4, -0.05],
    [-14.1, -20.2, 0],
    [-11.3, -20.4, 0.1],
    [-5.2, -17.5, 0],
    [-2.5, -17.8, 0.2],
    [-5.1, -20.3, -0.1],
    [-2.4, -20.6, H],
    [-14, -23, 0.1],
    [-11.2, -23.2, 0],
  ])
    K.garments(x, z, y, L.rr(0.35, 0.85));
  K.folds(-8.2, -17.8, H, 0.6);
  K.folds(-8.3, -20.8, H, 0.75);
  P('mann_b', -8.2, -22.9, 0.4, { col: 1 });
  P('mann_a', -7.2, -23.2, -0.5, { col: 1 });
  P('mann_c', -9.4, -23.3, 0.9, { col: 1 });
  for (let i = 0; i < 3; i++) P('counter', -4.9 + i * 2.0, -24.2, PI, {});
  P('CashRegister_01', -3.4, -24.2, PI, { y: 0.995, loot: 'register', name: 'Register' });
  P('CashRegister_01', -1.7, -24.25, PI, { y: 0.995, loot: 'register', name: 'Register' });
  L.containers.push({ x: -4.9, y: 0.6, z: -24.6, loot: 'drawer', name: 'Counter drawer', yaw: 0 });
  for (let i = 0; i < 4; i++) {
    L.abox('LARK', 'kwood', -16.0 + i * 1.5, 0, -26.9, 0.06, 2.3, 2.1, { lm: 8, solid: 1 });
  }
  for (let i = 0; i < 3; i++) if (i !== 1) L.abox('LARK', 'fabric_red', -15.25 + i * 1.5, 0.15, -25.9, 1.25, 2.0, 0.05, { lm: 8 });
  P('mann_c', -13.75, -27, 0.1, { col: 1 });
  for (const [x, y] of [
    [-15.25, 0],
    [-13.75, 0],
    [-12.25, 0],
  ])
    P('mirror', x, -27.98, 0, { y: 0.7 });
  L.containers.push({ x: -12.3, y: 0.4, z: -27, loot: 'suitcase', name: 'Abandoned bag', yaw: 0 });
  P('suitcase', -12.3, -27.2, 0.4);
  L.notes.push({ id: 'fitting', x: -13.6, y: 0.3, z: -26.6 });
  K.garments(-16.0, -21, H, 0.6);
  K.garments(-0.85, -22, H, 0.5);
  K.garments(-0.85, -19.6, H, 0.5);
  K.clothesFloor(-10, -21, 4, 26);
  K.clothesFloor(-4, -19, 3, 18);
  K.poster('sale', -16.49, 2, -16.4, [1, 0, 0], 1.3);
  K.poster('sale', -0.31, 2, -16.4, [-1, 0, 0], 1.3);
  K.emlamp(-8, 2.95, -28, [0, 0, 1]);
  K.exit(-8, 2.6, -27.6, 0);
  K.blood(-10.4, 0.004, -24.6, [0, 1, 0], 1.6, 10);
  K.blood(-9.2, 0.004, -26.2, [0, 1, 0], 1.8, 14, H);
  K.hull('LARK', 6);
  L.corpses.push({ c: 'z_argyle', x: -10.3, y: 0, z: -24.4, yaw: 5 });
  P('ladder_sectioned_01', -0.6, -26.5, H, { q: qe(-0.2, H, 0) });
}
// ───────────────────────── CarePoint
{
  at('CARE');
  K.troffers('CARE', 5, 5, { dead: 0.22 });
  K.ceilHoles('CARE', 7);
  for (const [x, n] of [
    [3, 4],
    [6, 4],
    [9.8, 4],
    [13, 4],
  ])
    K.gondolas(x, -18.4, H, n, x < 7 ? ['med', 'med', 'bot', 'box'] : ['bot', 'med', 'box'], x < 7 ? 0.34 : 0.5);
  K.wallshelves(0.03, -18.6, H, 4, ['bot', 'med'], 0.4);
  K.wallshelves(16.47, -18.6, -H, 4, ['box', 'can', 'med'], 0.45);
  for (let i = 0; i < 5; i++) P('counter_w', 2.2 + i * 2.04, -22.9, 0);
  P('counter_w', 12.85, -23.9, H);
  P('CashRegister_01', 4.2, -22.95, 0, { y: 1.04, loot: 'register', name: 'Register' });
  P('CashRegister_01', 8.2, -22.95, 0, { y: 1.04, loot: 'register', name: 'Register' });
  for (let i = 0; i < 9; i++) K.wallshelves(1.4 + i * 1.25, -27.97, 0, 1, ['med'], 0.42);
  K.gondolas(5, -25.6, 0, 4, ['med'], 0.35);
  L.abox('CARE', 'laminate_teal', 6.4, 2.35, -22.9, 12.8, 0.55, 0.12, { lm: 8 });
  P('medical_box', 6.2, -22.95, 0.2, { y: 1.04, loot: 'med', name: 'First-aid case', tier: 1 });
  P('drawer_cabinet', 15.9, -24.6, -H, { loot: 'med', name: 'Drug cabinet', tier: 2 });
  P('drawer_cabinet', 15.9, -26, -H, { loot: 'med', name: 'Drug cabinet', tier: 1 });
  P('vintage_crutches_01', 11.4, -27.6, 0.2, { q: qe(-0.12, 0.2, 0) });
  P('wheelchair_01', 14.8, -21.4, 2.2);
  P('checkout', 4.2, -15.9, H, {});
  P('CashRegister_01', 3.2, -15.9, H, { y: 0.92, loot: 'register', name: 'Register' });
  L.notes.push({ id: 'pharm', x: 10.4, y: 1.08, z: -22.9 });
  P('clipboard', 10.4, -22.9, 0.3, { y: 1.05 });
  K.spill(5, -20, 3.5, ['med', 'bot', 'box'], 46);
  K.spill(11.5, -18, 3, ['bot', 'med'], 30);
  K.spill(6, -26.8, 3, ['med'], 40);
  K.exit(14.6, 2.5, -27.6, 0);
  K.emlamp(12.6, 2.75, -28, [0, 0, 1]);
  K.emlamp(1.2, 2.8, -13.8, [0, 0, -1]);
  K.blood(7.9, 0.004, -21.2, [0, 1, 0], 1.7, 11);
  K.blood(7.9, 0.9, -22.58, [0, 0, 1], 1.1, 8);
  K.hull('CARE', 7);
  L.corpses.push({ c: 'z_scrubs', x: 8, y: 0, z: -21.3, yaw: 3.6 });
}
// ───────────────────────── Daybreak
{
  at('DAYB');
  K.downlights(
    'DAYB',
    [-15, -12.6, -10.2, -7.8].flatMap(x => [15.4, 18, 20.6].map(z => [x, z])),
  );
  for (let i = 0; i < 3; i++) {
    P('counter', -15.0 + i * 2.0 + 0.1, 21.4, PI);
  }
  P('counter', -9.95, 22.5, -H);
  P('CashRegister_01', -11.4, 21.4, PI, { y: 0.995, loot: 'register', name: 'Register' });
  P('vintage_microwave', -14.8, 23.55, PI, { y: 0.95 });
  for (let i = 0; i < 3; i++) P('counter_m', -15.2 + i * 2.05, 23.6, PI);
  for (let i = 0; i < 3; i++) K.stock(K.loc(-14.6 + i * 2.1, 23.98, PI), PI, 1.75, -0.9, 0.9, 0.25, ['box', 'bot'], 0.7);
  for (let i = 0; i < 3; i++) L.abox('DAYB', 'kwood', -14.6 + i * 2.1, 1.71, 23.85, 1.9, 0.04, 0.28);
  K.poster('menu', -13.5, 2.75, 23.985, [0, 0, -1], 0.95, 'signw');
  K.poster('menu', -11.8, 2.75, 23.985, [0, 0, -1], 0.95, 'signw');
  L.containers.push({ x: -13.2, y: 0.5, z: 23.2, loot: 'food', name: 'Under-counter fridge', yaw: PI });
  for (const [x, z] of [
    [-14.6, 15.6],
    [-12.2, 16.6],
    [-14.7, 18.4],
    [-8, 16.4],
    [-7.8, 19.4],
  ]) {
    P('coffee_table_round_01', x, z, L.R() * 6, { s: 0.72, q: undefined });
    P('dining_chair_02', x + 0.85, z + L.rr(-0.3, 0.3), -H + L.rr(-0.5, 0.5));
    P('dining_chair_02', x - 0.85, z + L.rr(-0.3, 0.3), H + L.rr(-0.5, 0.5));
    if (L.chance(0.6)) L.prod('can', x + 0.1, 0.36, z, 0, 0.085, 0.12, 0.085, 23);
  }
  P('sofa_03', -7.3, 22.2, -H);
  P('croissant', -13.2, 21.4, 1, { y: 1.0 });
  P('wicker_basket_01', -13.4, 21.4, 0, { y: 0.995 });
  P('potted_plant_01', -15.9, 14.5, 1, { tint: [0.7, 0.6, 0.4] });
  K.hull('DAYB', 4);
  K.emlamp(-6.3, 2.7, 15.4, [-1, 0, 0]);
  L.notes.push({ id: 'barista', x: -11.9, y: 1.02, z: 21.3 });
  K.blood(-10.5, 0.004, 18.8, [0, 1, 0], 1.4, 0);
}
// ───────────────────────── Voltage
{
  at('VOLT');
  K.troffers('VOLT', 3, 4, { dead: 0.3, c: [2.6, 3.4, 4.6] });
  K.wallshelves(6.03, 20.5, H, 6, ['elc'], 0.4);
  K.wallshelves(16.47, 19, -H, 5, ['elc', 'elc', 'toy'], 0.4);
  K.gondolas(9.6, 22, H, 3, ['elc'], 0.3);
  K.gondolas(12.9, 22, H, 3, ['elc', 'toy'], 0.35);
  for (const [x, z] of [
    [8.4, 16.6],
    [11.2, 17.0],
    [13.8, 16.6],
  ]) {
    P('dtable', x, z, 0);
    P('classic_laptop', x - 0.35, z, 0.1, { y: 0.79 });
    if (L.chance(0.6)) P('classic_laptop', x + 0.4, z, -0.2, { y: 0.79, s: 0.8 });
    P('gaming_console', x + 0.1, z + 0.2, 0.4, { y: 0.79 });
  }
  for (let i = 0; i < 4; i++) {
    P('Television_01', 8.2 + i * 1.4, 27.6, PI, { y: 0.62, s: 1.2 });
    P('television_02', 8.4 + i * 1.4, 27.65, PI, { y: 1.5 });
  }
  L.abox('VOLT', 'laminate_dark', 10.6, 0, 27.6, 7, 0.6, 0.6, { lm: 8, solid: 1 });
  L.abox('VOLT', 'laminate_dark', 10.6, 1.44, 27.7, 7, 0.05, 0.45, { lm: 8 });
  for (let i = 0; i < 2; i++) P('counter', 14.6, 25 - i * 2, -H);
  P('CashRegister_01', 14.6, 24.6, -H, { y: 0.995, loot: 'register', name: 'Register' });
  P('metal_tool_chest', 15.8, 27.3, -H, { loot: 'elc', name: 'Repair chest', tier: 1 });
  P('Drill_01', 15.6, 26, 1, { y: 0.01 });
  L.containers.push({ x: 15.1, y: 0.6, z: 23.4, loot: 'elc', name: 'Counter drawer', yaw: H });
  K.ceilHoles('VOLT', 4);
  K.spill(10, 20, 3, ['elc'], 26);
  K.hull('VOLT', 5);
  K.emlamp(11, 2.8, 28, [0, 0, -1]);
  L.dyn.push({ t: 'tv', x: 9.6, y: 1.0, z: 27.0 });
  P('boombox', 13.1, 27.6, PI, { y: 0.62 });
  K.blood(12.4, 0.004, 19.4, [0, 1, 0], 1.6, 2);
  L.corpses.push({ c: 'z_tee', x: 12.2, y: 0, z: 19.6, yaw: 1.9 });
}
// ───────────────────────── Hartwell Foods
{
  at('HART');
  K.troffers('HART', 5, 7, { rot: 1, dead: 0.25 });
  K.ceilHoles('HART', 14);
  for (const [i, x] of [-31, -28.2, -25.4, -22.6].entries()) {
    const c = [
      ['can', 'can', 'box'],
      ['box', 'box', 'can'],
      ['bot', 'can'],
      ['bot', 'box', 'med'],
    ][i];
    K.gondolas(x, -5.4, 0 + H, 6, c, 0.36);
    K.gondolas(x + (i === 1 ? 0.25 : 0), 5.2, H + (i === 1 ? 0.12 : 0), 5, c, 0.42);
  }
  for (let i = 0; i < 6; i++) {
    P('fridge', -33.55, -9.5 + i * 1.55, H, { loot: i % 3 === 1 ? 'drink' : undefined, name: 'Drinks cooler' });
    const f = K.loc(-33.55, -9.5 + i * 1.55, H);
    for (const y of [0.32, 0.76, 1.2, 1.64]) K.stock(f, H, y, -0.7, 0.7, 0.27, ['bot', 'can'], 0.22, 0.36);
  }
  K.wallshelves(-25, 13.47, PI, 10, ['box', 'can', 'toy'], 0.45);
  K.wallshelves(-24.4, -13.47, 0, 6, ['box', 'bot'], 0.4);
  for (const z of [-6.4, -4.6, 4.6, 6.4]) {
    P('checkout', -18.6, z, PI, {});
    P('CashRegister_01', -18.6, z - 0.85, H, { y: 0.92, loot: 'register', name: 'Register' });
  }
  for (const [x, z] of [
    [-20.6, 10.4],
    [-20.4, 8.9],
    [-32, 10.6],
  ]) {
    L.abox('HART', 'kwood', x, 0, z, 1.5, 0.8, 1.1, { lm: 10, solid: 1, yaw: 0.05 });
    for (let i = 0; i < 9; i++)
      P(L.pick(['food_apple_01', 'yellow_onion', 'bananas']), x + L.rr(-0.6, 0.6), z + L.rr(-0.4, 0.4), L.R() * 6, { y: 0.81, tint: [0.35, 0.26, 0.16] });
  }
  for (const [x, z, y] of [
    [-19.4, -1, 0.6],
    [-29.8, 0.3, 2.1],
    [-24.1, 0.2, 1.2],
  ])
    P('industrial_storage_cart', x, z, y, { s: 0.72 });
  K.spill(-29.6, -5, 2.6, ['can', 'box'], 40);
  K.spill(-24, 4.6, 2.6, ['box', 'bot', 'can'], 44);
  K.spill(-26.8, 0, 3, ['can', 'bot'], 30);
  for (const [x, z, l] of [
    [-31.2, -9.7, 'food'],
    [-22.2, 0.1, 'food'],
    [-28.4, 9.6, 'food'],
    [-25.7, -9.6, 'food'],
  ])
    P('cardboard_box_01', x, z, L.R() * 3, { loot: l, name: 'Unopened carton' });
  K.emlamp(-34, 3.0, 2, [1, 0, 0]);
  K.emlamp(-22, 3.0, 13.5, [0, 0, -1]);
  K.exit(-30, 2.9, -13.1, 0);
  K.blood(-26.8, 0.004, -5.2, [0, 1, 0], 1.9, 10);
  K.blood(-26.8, 0.004, -3.2, [0, 1, 0], 1.7, 14, 0);
  K.blood(-19.8, 0.004, 1.8, [0, 1, 0], 1.3, 3);
  K.hull('HART', 12);
  L.corpses.push({ c: 'z_pink', x: -26.7, y: 0, z: -5.4, yaw: 0.4 }, { c: 'z_suit', x: -32.2, y: 0, z: 5.6, yaw: 1.7, still: 1, loot: 'body' });
  L.notes.push({ id: 'hart', x: -18.6, y: 0.95, z: 4.1 });
  P('bleach_bottle', -21, 13.1, 0, { y: 0.01 });
}
// ───────────────────────── Ridgeline
{
  at('RIDG');
  K.downlights(
    'RIDG',
    [18.5, 21.5, 24.5, 27.5, 30.5].flatMap(x => [-11.5, -8, -4.5, -1].map(z => [x, z])),
  );
  for (const [x, z] of [
    [20, -11],
    [20, -2.2],
    [23.6, -11.2],
  ])
    K.garments(x, z, L.rr(-0.2, 0.2), 0.6);
  K.folds(20.2, -6.2, 0, 0.5);
  for (let i = 0; i < 3; i++) (P('glasscase', 28.6 + i * 1.62, -9.6, 0, {}), P('glasscase_g', 28.6 + i * 1.62, -9.6, 0));
  L.containers.push(
    { x: 28.6, y: 0.8, z: -9.4, loot: 'guncase', name: 'Display case', yaw: 0, tier: 1 },
    { x: 31.8, y: 0.8, z: -9.4, loot: 'ammo', name: 'Display case', yaw: 0, tier: 1 },
  );
  L.abox('RIDG', 'kwood', 30.2, 0.9, -13.42, 6, 1.9, 0.12, { lm: 8 });
  for (let i = 0; i < 5; i++) L.abox('RIDG', 'steel_dark', 30.2, 1.1 + i * 0.36, -13.33, 5.8, 0.03, 0.06);
  P('CashRegister_01', 32.9, -9.6, 0, { y: 0.99, loot: 'register', name: 'Register' });
  K.gondolas(24.4, -5.2, 0, 3, ['box', 'elc'], 0.35);
  K.gondolas(24.4, -2.2, 0, 3, ['box', 'bot'], 0.3);
  K.wallshelves(33.97, -4, -H, 5, ['box', 'toy'], 0.35);
  L.abox('RIDG', 'fabric_green', 29.6, 0.02, -2.5, 2.3, 0.03, 2.0, {});
  beam(L.byId.RIDG, [28.5, 1.3, -3.6], [28.5, 1.3, -1.4], 0.03, 0.03, 'alu');
  for (const s of [1, -1]) {
    L.plane(L.byId.RIDG, 'fabric_green', [28.5 + 0, 1.3, -2.5 + s * 1.1], [s > 0 ? 0 : 0, 0, -s], [(s * 1.1) / 1.7, -1.3 / 1.7, 0], 2.2, 1.7, {});
    L.plane(L.byId.RIDG, 'fabric_green', [28.5, 1.3, -2.5 - s * 1.1], [0, 0, s], [(s * 1.1) / 1.7, -1.3 / 1.7, 0], 2.2, 1.7, {});
  }
  L.addCol(28.5, -2.5, 1.0, 1.1, 0, 0, 1.0, 'soft');
  P('metal_tool_chest', 33.5, -8, -H, { loot: 'tools', name: 'Gunsmith chest', tier: 1 });
  P('suitcase_b', 26.8, -0.4, 1, { loot: 'suitcase', name: 'Pack' });
  P('propane_tank', 26.9, -9.8, 0);
  P('mann_b', 18, -9.6, -H, { col: 1 });
  P('mann_a', 18, -2.4, -H + 0.3, { col: 1 });
  K.emlamp(25.4, 2.9, 2, [0, 0, -1]);
  K.hull('RIDG', 5);
  L.corpses.push({ c: 'z_fire', x: 30.6, y: 0, z: -6.6, yaw: 2.6, still: 1, loot: 'body' });
  K.blood(30.4, 0.004, -6.4, [0, 1, 0], 1.7, 11);
  L.notes.push({ id: 'ridge', x: 31.2, y: 1.0, z: -9.6 });
}
// ───────────────────────── restrooms, maintenance
{
  at('RCOR');
  for (const x of [19.5, 24.5, 29.5]) {
    P('troffer', x, 3.55, 0, { y: 2.9 });
    L.light(3, [x, 2.84, 3.55], [0, -1, 0], [0.56, 0, 0], [0, 0, 0.27], [3.4, 3.6, 3.7]);
  }
  K.ceilHoles('RCOR', 3);
  K.emlamp(34, 2.3, 3.5, [-1, 0, 0]);
  K.hull('RCOR', 4);
  K.poster('restroom', 18.4, 2.35, 4.79, [0, 0, -1], 0.28, 'signw');
  K.poster('staff', 30, 2.45, 4.79, [0, 0, -1], 0.13);
  K.poster('missing', 23.4, 1.6, 2.31, [0, 0, 1], 0.5);
  L.decal('decals', D.leak_a, 26.5, 2.0, 2.305, [0, 0, 1], 1.6, 1.8);
  K.blood(24, 0.004, 3.5, [0, 1, 0], 2, 14, H);
  K.blood(20.5, 0.004, 3.9, [0, 1, 0], 1.3, 14, 0);
  P('trash_can', 17.5, 2.75, 0, { loot: 'trash', name: 'Trash can' });
  L.notes.push({ id: 'mom1', x: 23.3, y: 1.3, z: 2.45 });
  at('WASH');
  for (const x of [18.5, 22, 24]) {
    P('troffer', x, 9, H, { y: 2.9 });
    L.light(3, [x, 2.84, 9], [0, -1, 0], [0, 0, 0.56], [0.27, 0, 0], [3.4, 3.7, 3.5]);
  }
  for (let i = 0; i < 5; i++) {
    P('sink', 17.12, 6.6 + i * 1.15, H, {});
    P('mirror', 16.82, 6.6 + i * 1.15, H, { y: 1.12 });
  }
  for (let i = 0; i < 6; i++) {
    P('stall', 24.25, 5.9 + i * 1.25 - 0.0, H, { col: 0 });
    L.addCol(24.25, 5.9 + i * 1.25, 0.75, 0.03, 0, 0, 2.0, 'metal');
    if (i < 5) {
      P('toilet', 24.55, 6.52 + i * 1.25, -H, {});
      if (i !== 2) {
        P('stalldoor', 23.5, 5.95 + i * 1.25, -H + (i % 2 ? -0.9 : -0.15), { col: 0 });
        if (i % 2 === 0) L.addCol(23.5, 6.5 + i * 1.25, 0.03, 0.5, 0, 0, 2, 'metal');
      }
    }
  }
  L.corpses.push({ c: 'z_scrubs', x: 24.0, y: 0, z: 9.0, yaw: H, still: 1, loot: 'body' });
  K.blood(23.2, 0.004, 9.0, [0, 1, 0], 2.0, 11);
  L.decal('decals', D.dont_wake, 20.8, 1.7, 13.485, [0, 0, -1], 2.0, 2.0);
  K.blood(21, 0.004, 7.4, [0, 1, 0], 1.8, 14, 0.2);
  K.emlamp(22.5, 2.3, 5.1, [0, 0, 1]);
  L.decal('decals', D.leak_b, 16.815, 1.9, 12.4, [1, 0, 0], 1.8, 2.0);
  K.hull('WASH', 3);
  L.containers.push({ x: 17.1, y: 0.5, z: 12.4, loot: 'med', name: 'Under-sink cupboard', yaw: H });
  at('MAIN');
  P('fluoro', 28, 9.4, 0, { y: 3.2, s: 1.4 });
  P('fluoro', 31.4, 9.4, 0, { y: 3.2, s: 1.4 });
  L.light(3, [28, 3.15, 9.4], [0, -1, 0], [0.6, 0, 0], [0, 0, 0.06], [14, 15, 15]);
  L.light(3, [31.4, 3.15, 9.4], [0, -1, 0], [0.6, 0, 0], [0, 0, 0.06], [14, 15, 15]);
  P('steel_frame_shelves_03', 33.4, 8.5, -H, { loot: 'tools', name: 'Parts shelf', tier: 1 });
  P('steel_frame_shelves_03', 33.4, 11.3, -H, { loot: 'elc', name: 'Parts shelf' });
  P('tool_cart', 28.6, 10.6, 0.4, { loot: 'tools', name: 'Tool cart', tier: 1 });
  P('utility_box_02', 27, 5.4, 0);
  P('locker', 26.4, 13.2, PI, { loot: 'locker', name: 'Locker' });
  P('locker', 27.45, 13.2, PI, { loot: 'locker', name: 'Locker' });
  P('metal_toolbox', 28.7, 10.6, 1, { y: 0.97 });
  P('duct_long', 30, 7, H, { y: 2.6 });
  P('duct_long', 31.8, 7, H, { y: 2.6 });
  P('duct_long', 28.2, 7, H, { y: 2.6 });
  P('pipe_v', 25.5, 6.4, 0, { y: 0 });
  P('pipe_v', 25.5, 6.8, 0, { y: 0 });
  P('pipe_v', 25.5, 6.4, 0, { y: 1.6 });
  P('hand_truck', 31.8, 12.8, 0.3);
  K.emlamp(34, 2.6, 6.2, [-1, 0, 0]);
  K.hull('MAIN', 3);
  L.notes.push({ id: 'maint', x: 28.4, y: 1.0, z: 10.4 });
}
// ───────────────────────── back of house
{
  at('BOH');
  for (let x = -31; x < 33; x += 5.4) {
    P('fluoro', x, -29.55, 0, { y: 2.93, s: 1.3 });
    if (L.chance(0.8)) L.light(3, [x, 2.88, -29.55], [0, -1, 0], [0.55, 0, 0], [0, 0, 0.05], [13, 14, 14]);
  }
  for (let x = -33; x < 33; x += 1.8) if (L.chance(0.85)) P('duct_long', x, -30.35, H, { y: 2.42, s: 1 });
  K.emlamp(-27, 2.4, -28.3, [0, 0, -1]);
  K.emlamp(-2.6, 2.4, -28.3, [0, 0, -1]);
  K.emlamp(26, 2.4, -28.3, [0, 0, -1]);
  K.exit(33.2, 2.5, -29.55, H);
  K.exit(-14, 2.5, -29.55, H);
  for (const [x, z, n, o] of [
    [-24, -30.3, 'plastic_container', {}],
    [-15.6, -30.4, 'trashbag', {}],
    [-15, -30.2, 'trashbag', {}],
    [-4, -30.35, 'industrial_storage_cart', { s: 0.8, loot: 'food', name: 'Stock cart' }],
    [3.4, -30.4, 'steel_frame_shelves_02', { loot: 'tools', name: 'Shelf' }],
    [9.6, -30.4, 'cardboard_box_01', { loot: 'med', name: 'Pharmacy delivery' }],
    [10.2, -30.4, 'cardboard_box_01', {}],
    [25.4, -30.3, 'worn_metal_rack', { loot: 'fuel', name: 'Rack' }],
    [-30, -30.3, 'plastic_crate_01', {}],
  ])
    P(n, x, z, n.includes('cart') ? 0 : L.rr(-0.2, 0.2), o);
  K.blood(-6.4, 0.004, -29.5, [0, 1, 0], 2.2, 14, H);
  K.blood(-3.8, 0.004, -29.4, [0, 1, 0], 2, 14, H + 0.1);
  K.blood(-1.6, 0.004, -29.5, [0, 1, 0], 1.5, 10);
  L.corpses.push({ c: 'z_red', x: -1.5, y: 0, z: -29.5, yaw: 1.4 });
  L.decal('decals', D.they_hear, 6.4, 1.7, -30.785, [0, 0, 1], 1.8, 1.8);
  L.decal('decals', D.leak_a, -11, 1.9, -30.785, [0, 0, 1], 1.6, 2);
  L.decal('decals', D.crack, 18, 1.6, -30.785, [0, 0, 1], 2, 2);
  K.hull('BOH', 10);
  at('STOR');
  for (const [x, z] of [
    [-30, -17.4],
    [-30, -20.8],
    [-26.4, -17.4],
    [-26.4, -20.8],
  ]) {
    P('steel_frame_shelves_03', x, z, 0, { loot: L.pick(['food', 'tools', 'food']), name: 'Pallet rack' });
    for (let i = 0; i < 4; i++) P('cardboard_box_01', x + L.rr(-0.9, 0.9), z, L.rr(-0.2, 0.2), { y: L.pick([0.62, 1.28, 1.9]), col: 0, s: 0.9 });
  }
  for (const [x, z] of [
    [-22, -16],
    [-20.2, -16.2],
    [-22.4, -24.6],
  ]) {
    P('pallet', x, z, L.rr(-0.2, 0.2), { col: 0 });
    for (let i = 0; i < 6; i++)
      P('cardboard_box_01', x + (i % 2 ? 0.28 : -0.28), z + (i % 4 < 2 ? 0.28 : -0.28), L.rr(-0.1, 0.1), { y: 0.13 + Math.floor(i / 4) * 0.34, col: 0 });
    L.addCol(x, z, 0.58, 0.55, 0, 0, 0.85, 'wood');
  }
  for (let i = 0; i < 3; i++) {
    L.abox('STOR', 'corr', -33.96, 0.9, -25.6 + i * 3.9, 0.05, 3.0, 3.2, { lm: 8 });
    L.abox('STOR', 'plastic_yellow', -33.7, 0.55, -25.6 + i * 3.9, 0.3, 0.3, 3.3, { lm: 0, solid: 1 });
  }
  P('hand_truck', -24.4, -24.8, 1);
  P('barrel_03', -17.6, -27.2, 0);
  P('barrel_03', -17.7, -26.4, 1);
  P('propane_tank', -18.4, -27.4, 0);
  P('metal_jerrycan', -18.5, -26.7, 1, { loot: 'fuel', name: 'Jerrycan' });
  P('utility_box_01', -17.1, -20, -H);
  for (const [x, z] of [
    [-28, -16],
    [-21, -16],
    [-28, -24],
    [-21, -24],
  ]) {
    P('hanging_industrial_lamp', x, z, 0, { y: 3.4 });
    L.light(3, [x, 3.5, z], [0, -1, 0], [0.2, 0, 0], [0, 0, 0.2], [46, 40, 30]);
  }
  K.emlamp(-20.5, 2.7, -28, [0, 0, 1]);
  K.emlamp(-17, 3, -16, [-1, 0, 0]);
  K.exit(-20.5, 2.45, -27.7, 0);
  K.hull('STOR', 7);
  L.notes.push({ id: 'dock', x: -22, y: 0.9, z: -15.7 });
  K.blood(-25, 0.004, -23, [0, 1, 0], 2, 10);
  L.corpses.push({ c: 'z_soldier', x: -25, y: 0, z: -23.1, yaw: 2.2, loot: 'soldier' });
  at('GEN');
  P('portable_generator', 21.6, -21.4, 0, { s: 2.3, id: 'gen', loot: undefined });
  L.pois.gen = { x: 21.6, y: 0.7, z: -20.4 };
  L.abox('GEN', 'conc_wall', 21.6, 0, -21.4, 2.6, 0.12, 2.0, { lm: 10 });
  P('fusebox', 21.6, -14.0, PI, { y: 1.0 });
  L.pois.fusebox = { x: 21.6, y: 1.45, z: -14.4 };
  P('utility_box_02', 18.4, -14.3, PI);
  P('utility_box_01', 24.2, -14.3, PI);
  P('power_box_01', 26.7, -19, -H, { y: 1.0 });
  for (let i = 0; i < 3; i++) P('duct_long', 21.6, -23.2 - i * 1.8, 0, { y: 3.4, s: 1.2 });
  for (const x of [17.2, 17.6]) for (const y of [0, 1.9]) P('pipe_v', x, -27.6, 0, { y });
  P('metal_jerrycan', 24, -20.4, 0.4, { loot: 'fuel', name: 'Jerrycan' });
  P('metal_jerrycan', 24.4, -20.8, 1.4);
  P('barrel_03', 26, -26.8, 1);
  P('metal_tool_chest', 17.4, -18, H, { loot: 'tools', name: 'Tool chest', tier: 1 });
  P('hanging_industrial_lamp', 21.6, -18, 0, { y: 2.8 });
  L.light(3, [21.6, 2.9, -18], [0, -1, 0], [0.2, 0, 0], [0, 0, 0.2], [52, 44, 32]);
  K.emlamp(23.5, 2.8, -28, [0, 0, 1]);
  K.emlamp(27, 2.8, -16, [-1, 0, 0]);
  K.hull('GEN', 4);
  L.notes.push({ id: 'gen', x: 21.0, y: 1.4, z: -14.2 });
  // stairs: two flights up the east wall and back
  at('STA');
  const S = L.byId.STA;
  const flight = (x0, x1, za, zb, ya, yb) => {
    const n = 16;
    for (let i = 0; i < n; i++) {
      const z = za + ((zb - za) * (i + 0.5)) / n,
        y = ya + ((yb - ya) * (i + 1)) / n;
      L.abox(S, 'conc_wall', (x0 + x1) / 2, y - 0.19, z, x1 - x0, 0.19, Math.abs(zb - za) / n + 0.02, {});
      L.abox(S, 'plastic_yellow', (x0 + x1) / 2, y - 0.001, z - Math.sign(zb - za) * (Math.abs(zb - za) / n / 2 - 0.02), x1 - x0 - 0.1, 0.004, 0.04, {});
      if (y - 0.3 > ya + 0.0) L.addCol((x0 + x1) / 2, z, (x1 - x0) / 2, Math.abs(zb - za) / n / 2, 0, Math.max(ya, y - 0.75), y - 0.24, 'wall', { under: 1 });
    }
    L.ramps.push({ x0, x1, z0: Math.min(za, zb), z1: Math.max(za, zb), axis: 'z', ya: za < zb ? ya : yb, yb: za < zb ? yb : ya, surf: 'concrete' });
  };
  flight(31.6, 33.9, -26.2, -20.6, 0, 2.7);
  L.abox(S, 'conc_wall', 30.65, 2.45, -19.4, 6.6, 0.25, 2.4, { lm: 8 });
  L.preGround.push({ x0: 27.35, x1: 33.95, z0: -20.6, z1: -18.2, y: 2.7 });
  L.addCol(30.65, -19.4, 3.3, 1.2, 0, 2.3, 2.65, 'wall', { under: 1 });
  flight(28.9, 31.3, -20.6, -26.0 + 0, 2.7, 5.4);
  L.abox(S, 'conc_wall', 30.65, 5.15, -26.95, 6.6, 0.25, 1.95, { lm: 8 });
  L.preGround.push({ x0: 27.35, x1: 33.95, z0: -27.95, z1: -26.0, y: 5.4 });
  L.addCol(30.65, -26.95, 3.3, 0.97, 0, 5.0, 5.35, 'wall', { slab: 1 });
  L.abox(S, 'conc_wall', 28.1, 5.15, -21.0, 1.5, 0.25, 10.2, { lm: 8 });
  L.preGround.push({ x0: 27.35, x1: 28.85, z0: -26.1, z1: -14.0, y: 5.4 });
  L.abox(S, 'conc_wall', 28.1, 5.15, -14.95, 1.5, 0.25, 1.95, { lm: 8 });
  L.addCol(28.1, -20, 0.75, 6, 0, 5.0, 5.35, 'wall', { slab: 1 });
  const hr = (x0, z0, y0, x1, z1, y1) => {
    beam(S, [x0, y0 + 1, z0], [x1, y1 + 1, z1], 0.05, 0.05, 'steel_dark');
    beam(S, [x0, y0 + 0.55, z0], [x1, y1 + 0.55, z1], 0.03, 0.03, 'steel_dark');
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.2);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      L.abox(S, 'steel_dark', x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t, 0.035, 1, 0.035, {});
    }
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      L.addCol(
        x0 + (x1 - x0) * t,
        z0 + (z1 - z0) * t,
        Math.max(0.05, Math.abs(x1 - x0) / 12),
        Math.max(0.05, Math.abs(z1 - z0) / 12),
        0,
        y0 + (y1 - y0) * t - 0.35,
        y0 + (y1 - y0) * t + 1.1,
        'metal',
      );
    }
  };
  hr(31.5, -26.2, 0, 31.5, -20.6, 2.7);
  hr(31.38, -20.6, 2.7, 31.38, -26.0, 5.4);
  hr(28.8, -20.6, 5.4, 28.8, -14.1, 5.4);
  hr(28.82, -20.6, 5.4, 28.82, -25.9, 5.4);
  hr(27.4, -18.25, 2.7, 33.9, -18.25, 2.7);
  hr(31.4, -26.02, 5.4, 33.9, -26.02, 5.4);
  L.light(3, [30.6, 8.3, -21], [0, -1, 0], [0.6, 0, 0], [0, 0, 0.1], [22, 22, 21]);
  P('fluoro', 30.6, -21, 0, { y: 8.4, s: 1.4 });
  K.emlamp(30.6, 2.7, -28, [0, 0, 1]);
  K.emlamp(27.3, 7.7, -17.4, [1, 0, 0]);
  K.exit(28.4, 7.95, -15.35, H);
  L.decal('decals', D.theo, 33.985, 4.3, -19.4, [-1, 0, 0], 1.4, 1.4);
  K.hull('STA', 2);
  L.notes.push({ id: 'theo1', x: 33.6, y: 3.6, z: -19.4 });
  P('trash_can', 28, -18, 0, { loot: 'trash', name: 'Trash can' });
}
// ───────────────────────── food court / triage
{
  const r = at('FOOD');
  K.troffers('FOOD', 9, 4, { dead: 0.3 });
  K.ceilHoles('FOOD', 16);
  for (const x of [-10.7, 10.7]) for (const z of [-19.5, -25]) L.abox('FOOD', 'tile_long', x, Y2, z, 0.7, 4, 0.7, { lm: 8, solid: 1, skip: 'tb' });
  const stall = (x0, x1, sign, wall, col) => {
    const cx = (x0 + x1) / 2,
      w = x1 - x0;
    L.abox('FOOD', 'plaster_dark', x0, Y2, -29.3, 0.16, 4, 3, { lm: 8, solid: 1 });
    L.abox('FOOD', 'plaster_dark', x1, Y2, -29.3, 0.16, 4, 3, { lm: 8, solid: 1 });
    L.abox('FOOD', wall, cx, Y2 + 2.65, -27.9, w, 1.35, 0.16, { lm: 8 });
    const rr = signUV(sign),
      sw = Math.min(5, w * 0.8),
      sh = sw * 0.172 * 0.7;
    L.plane(r, 'sign', [cx - sw / 2, Y2 + 2.95, -27.8], [1, 0, 0], [0, 1, 0], sw, sh, {
      rect: [rr[0] + 0.005, rr[1] + rr[3] * 0.1, rr[2] - 0.01, rr[3] * 0.8],
    });
    L.light(3, [cx, Y2 + 3.3, -27.72], [0, 0, 1], [sw / 2, 0, 0], [0, sh / 2, 0], col);
    const n = Math.floor(w / 2.05);
    for (let i = 0; i < n; i++)
      P('counter_m', x0 + 0.35 + ((w - 0.7) * (i + 0.5)) / n, -27.9, 0, {
        col: i === (sign === 'rosalita' ? 0 : n - 1) ? 0 : 1,
        tint: undefined,
        ...((i === n - 1 && sign !== 'rosalita') || (i === 0 && sign === 'rosalita') ? { s: 0.001, col: 0 } : {}),
      });
    P('CashRegister_01', x0 + 1.6 + (sign === 'rosalita' ? 2.2 : 0), -27.9, 0, { y: Y2 + 0.94, loot: 'register', name: 'Register' });
    P('electric_stove', cx - 1.2, -30.4, 0);
    P('electric_stove', cx - 0.6, -30.4, 0);
    P('counter_m', cx + 1, -30.4, 0);
    P('plastic_crate_01', x1 - 0.7, -30.3, 0.2, { loot: 'food', name: 'Kitchen crate' });
    P('vintage_microwave', cx + 1.2, -30.4, 0, { y: Y2 + 0.94, s: 0.7 });
  };
  stall(-16.4, -6, 'noodle', 'plaster_red', [2.2, 1.2, 0.6]);
  stall(-5.4, 5.4, 'rosalita', 'laminate_teal', [1.8, 1.5, 0.6]);
  stall(6, 16.4, 'slice', 'plaster_sage', [1.8, 0.7, 0.5]);
  L.abox('FOOD', 'plaster_dark', -5.7, Y2, -29.3, 0.6, 4, 3, { lm: 8 });
  L.abox('FOOD', 'plaster_dark', 5.7, Y2, -29.3, 0.6, 4, 3, { lm: 8 });
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 2; j++) {
      const x = -15 + i * 1.75,
        z = -17.4 - j * 2.7;
      P('cot', x, z, L.rr(-0.08, 0.08), { colH: 0.5 });
    }
  for (const [x, z, y] of [
    [-8.6, -24.2, 0.2],
    [-13.6, -24, 1.2],
  ])
    P('metal_office_desk', x, z, y);
  P('medical_box', -8.4, -24.2, 0.3, { y: Y2 + 0.8, loot: 'med', name: 'Triage kit', tier: 1 });
  P('vintage_radio_transceiver', -13.6, -24, 1.2, { y: Y2 + 0.8 });
  P('wheelchair_01', -6.6, -20, 2);
  for (let i = 0; i < 9; i++) {
    const x = L.rr(-3.6, 14.6),
      z = L.rr(-25.6, -16);
    if (Math.hypot(x - 10.7, z + 19.5) < 1.6 || Math.hypot(x - 10.7, z + 25) < 1.6 || Math.abs(x) < 1.4) continue;
    const up = L.chance(0.3);
    if (up) {
      P('table_metal', x, z, L.R() * 6, { q: qe(H * 0.98, L.R() * 6, 0), y: Y2 + 0.36 });
      L.addCol(x, z, 0.4, 0.4, 0, Y2, Y2 + 0.7, 'metal');
    } else P('table_metal', x, z, L.R() * 6);
    for (let k = 0; k < 3; k++) {
      const a = L.R() * 6.28;
      const cx = x + Math.cos(a) * 0.85,
        cz = z + Math.sin(a) * 0.85;
      if (L.chance(0.3)) P('chair_metal', cx, cz, 0, { y: Y2 + 0.28, q: qe(-H * 0.95, L.R() * 6, 0) });
      else P('chair_metal', cx, cz, -a - H + L.rr(-0.6, 0.6));
    }
  }
  for (const [x, z, y] of [
    [-15.8, -22.6, H],
    [-15.8, -26, H],
  ])
    P('locker', x, z, y, { loot: 'locker', name: 'Triage locker' });
  for (const [x, z] of [
    [-10.6, -22.4],
    [-10.0, -22.9],
  ])
    P('military_crate', x, z, L.rr(-0.3, 0.3), { loot: 'med', name: 'NEQA crate', tier: 1 });
  P('trash_can_rust', -5.0, -15, 1, { loot: 'trash', name: 'Biohazard bin' });
  P('barrel_03', 1.4, -20.6, 0);
  L.dyn.push({ t: 'fire', x: 1.4, y: Y2 + 0.95, z: -20.6 });
  for (const [x, z, y] of [
    [-3.6, -15.4, 0.1],
    [-1.9, -15.2, -0.2],
    [4.8, -15.6, 0.3],
  ])
    P('concrete_road_barrier_02', x, z, y);
  K.poster('signs', -16.49, Y2 + 1.8, -20, [1, 0, 0], 1.2);
  K.poster('quarantine', -16.49, Y2 + 1.8, -18.6, [1, 0, 0], 1.2);
  K.poster('evac', 16.49, Y2 + 1.8, -20, [-1, 0, 0], 1.2);
  L.decal('decals', D.no_room, 16.485, Y2 + 2, -23.4, [-1, 0, 0], 2.6, 2.6);
  K.emlamp(-16.5, Y2 + 3, -16, [1, 0, 0]);
  K.emlamp(16.5, Y2 + 3, -18.2, [-1, 0, 0]);
  K.exit(16.2, Y2 + 2.75, -15.35, H);
  for (const [x, z, w, t] of [
    [-11.6, -18.6, 1.9, 10],
    [-15, -20.2, 1.4, 11],
    [-8.4, -22.4, 1.6, 1],
    [3, -22, 1.8, 10],
    [12.4, -22.4, 1.5, 2],
  ])
    K.blood(x, Y2 + 0.004, z, [0, 1, 0], w, t);
  K.blood(-9.4, Y2 + 0.004, -20.4, [0, 1, 0], 2, 14, 0.5);
  K.hull('FOOD', 13);
  L.corpses.push(
    { c: 'z_scrubs', x: -11.5, y: Y2, z: -18.7, yaw: 0.2 },
    { c: 'z_f5', x: -15, y: Y2 + 0.47, z: -20.1, yaw: 0, still: 1, cot: 1 },
    { c: 'z_red', x: -9.75, y: Y2 + 0.47, z: -17.4, yaw: 0, still: 1, cot: 1 },
    { c: 'z_soldier', x: 3.2, y: Y2, z: -22, yaw: 3.8, loot: 'soldier' },
    { c: 'z_f8', x: 12.5, y: Y2, z: -22.6, yaw: 2 },
  );
  L.notes.push({ id: 'triage', x: -8.8, y: Y2 + 0.85, z: -24.1 });
}
// ───────────────────────── L2 services, security
{
  at('SCOR');
  for (const x of [19, 24]) {
    P('troffer', x, -15.35, 0, { y: Y2 + 2.9 });
    L.light(3, [x, Y2 + 2.84, -15.35], [0, -1, 0], [0.56, 0, 0], [0, 0, 0.27], [3.4, 3.6, 3.7]);
  }
  K.emlamp(20.4, Y2 + 2.3, -16.6, [0, 0, 1]);
  K.poster('security', 24.6, Y2 + 2.5, -14.11, [0, 0, -1], 0.3, 'signw');
  K.hull('SCOR', 3);
  K.blood(23.6, Y2 + 0.004, -15.2, [0, 1, 0], 1.5, 3);
  K.blood(24.2, Y2 + 1.2, -14.115, [0, 0, -1], 0.9, 8);
  P('plastic_monobloc_chair_01', 26, -16.1, 2.4);
  P('trashbag', 18, -16.2, 1);
  K.ceilHoles('SCOR', 2);
  at('SECU');
  K.troffers('SECU', 2, 2, { dead: 0 });
  for (let i = 0; i < 2; i++) {
    P('metal_office_desk', 18.0, -8.2 + i * 2.05, H, {});
    for (let k = 0; k < 2; k++) P('monitor', 17.8, -8.7 + i * 2.05 + k * 0.9, H + L.rr(-0.1, 0.1), { y: Y2 + 0.79 });
  }
  for (let i = 0; i < 3; i++) P('television_02', 16.98, -9 + i * 1.4, H, { y: Y2 + 1.6 });
  L.abox('SECU', 'laminate_dark', 17.0, Y2 + 1.55, -7.6, 0.4, 0.04, 4.4, { lm: 8 });
  P('radio', 18.1, -10.6, H, { y: Y2 + 0.8 });
  P('wooden_table_02', 18.0, -10.6, H);
  L.pois.radio = { x: 18.6, y: Y2 + 1, z: -10.6 };
  P('SchoolChair_01', 19.2, -8.1, -H - 0.4);
  P('SchoolChair_01', 19.4, -6.2, -1.2);
  for (let i = 0; i < 3; i++)
    P('locker', 26.72, -6 - i * 1.0, -H, { loot: i === 1 ? 'ammo' : 'locker', name: i === 1 ? 'Armory locker' : 'Locker', tier: i === 1 ? 2 : 0 });
  P('drawer_cabinet', 22, -4.3, PI, { loot: 'desk', name: 'Filing cabinet' });
  P('military_crate', 24.6, -4.6, 0.2, { loot: 'guncase', name: 'Evidence crate', tier: 2 });
  L.containers.push({ x: 18.6, y: Y2 + 0.6, z: -6.2, loot: 'desk', name: 'Desk drawer', yaw: H });
  P('sofa_02', 23.2, -13.2, 0);
  K.emlamp(27, Y2 + 2.4, -11, [-1, 0, 0]);
  K.poster('missing', 21, Y2 + 1.6, -4.01, [0, 0, -1], 0.5);
  L.notes.push({ id: 'secu', x: 18.1, y: Y2 + 0.85, z: -7.4 });
  K.blood(21, Y2 + 0.004, -8.6, [0, 1, 0], 1.8, 10);
  L.corpses.push({ c: 'z_guard', x: 21, y: Y2, z: -8.7, yaw: 5.2, still: 1, loot: 'body' });
  K.hull('SECU', 2);
}
// ───────────────────────── arcade
{
  at('ARCD');
  for (let i = 0; i < 6; i++) {
    P('arcade', 19.4 + i * 1.05, 12.95, PI);
    if (i !== 2) P('arcade', 20 + i * 1.05, 5.35, 0);
    if (i !== 4) P('arcade', 20 + i * 1.05, 4.6, PI);
  }
  for (let i = 0; i < 8; i++) if (i !== 3) P('arcade', 33.4, -2.6 + i * 1.02, -H);
  for (let i = 0; i < 5; i++) P('arcade', 21.5 + i * 1.05, -3.1, 0);
  P('arcade', 24.4, 8.9, 0.8);
  P('arcade', 28.6, 9.2, 2.3);
  for (const [x, z, y] of [
    [30.2, 12.8, PI],
    [31.8, 12.8, PI],
    [30.2, 10.9, 0],
    [31.8, 10.9, 0],
  ])
    P('booth', x, z, y);
  P('table_metal', 31, 11.85, 0, { s: 0.9 });
  for (let i = 0; i < 2; i++) P('counter', 18.0 + i * 2, 8.9, 0);
  P('CashRegister_01', 18.6, 8.9, 0, { y: Y2 + 0.995, loot: 'register', name: 'Token register' });
  K.wallshelves(16.84, 11.2, H, 2, ['toy'], 0.5);
  K.gondolas(19.2, 11.1, 0, 1, ['toy'], 0.5);
  L.containers.push({ x: 19.8, y: Y2 + 0.6, z: 9.3, loot: 'elc', name: 'Prize drawer', yaw: 0 });
  for (const [x0, z0, x1, z1, m] of [
    [17, -3.65, 33.8, -3.65, 'neon_pink'],
    [33.95, -3.5, 33.95, 13.3, 'neon_cyan'],
    [17, 13.45, 33.8, 13.45, 'neon_pink'],
  ]) {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = i / n + 0.01,
        b = (i + 1) / n - 0.01,
        p = [x0 + (x1 - x0) * a, Y2 + 2.9, z0 + (z1 - z0) * a],
        q = [x0 + (x1 - x0) * b, Y2 + 2.9, z0 + (z1 - z0) * b];
      beam(L.byId.ARCD, p, q, 0.04, 0.04, m);
      const c = m === 'neon_pink' ? [9, 0.9, 4.5] : [0.6, 6.2, 8];
      const nr = x0 === x1 ? [-1, -0.3, 0] : [0, -0.3, z0 < 0 ? 1 : -1];
      L.light(
        3,
        [(p[0] + q[0]) / 2 + nr[0] * 0.08, p[1], (p[2] + q[2]) / 2 + nr[2] * 0.08],
        norm(nr),
        [(q[0] - p[0]) / 2, 0, (q[2] - p[2]) / 2],
        [0, 0.03, 0],
        c,
      );
    }
  }
  K.emlamp(16.8, Y2 + 2.8, 10.9, [1, 0, 0]);
  K.hull('ARCD', 5);
  K.blood(23.4, Y2 + 0.004, 1, [0, 1, 0], 1.8, 10);
  K.blood(26, Y2 + 0.004, 7.4, [0, 1, 0], 1.6, 4);
  L.corpses.push({ c: 'z_tee', x: 23.2, y: Y2, z: 1, yaw: 1 });
  L.notes.push({ id: 'theo2', x: 31, y: Y2 + 0.75, z: 11.8 });
  P('football', 25.5, 2.5, 1);
  L.dyn.push({ t: 'flick', x: 24.4, y: Y2 + 1.4, z: 9.5, c: [1, 0.2, 0.7], k: 0.9, r: 5 });
}
// ───────────────────────── bookshop and the hidden den
{
  at('BOOK');
  K.downlights(
    'BOOK',
    [-32, -29, -26, -23, -20].flatMap(x => [-11, -7, -3, 1, 5, 9].map(z => [x, z])),
    [22, 15, 8],
  );
  for (const [x, z, n, y] of [
    [-23, -7.6, 4, H],
    [-26.2, -7.6, 4, H],
    [-29.4, -7.6, 4, H],
    [-23, 6.8, 4, H],
    [-26.2, 6.8, 4, H],
    [-29.4, 7, 3, H],
  ])
    K.books(x, z, y, n, 0.72);
  for (let i = 0; i < 10; i++) if (i !== 5) K.books(-33.7, -12 + i * 1.21, H, 1, 0.7);
  for (let i = 0; i < 10; i++) K.books(-31 + i * 1.21, -13.2, 0, 1, 0.7);
  for (const [x, z, y] of [
    [-25.4, -1, 2.6],
    [-28.2, -0.4, 0.6],
    [-26.8, 1.6, 3.4],
  ])
    P('modern_arm_chair_01', x, z, y);
  P('modern_coffee_table_01', -26.8, -0.2, 0.2);
  P('sofa_03', -30.6, 0.2, H);
  L.abox('BOOK', 'carpet_red', -27, Y2 + 0.006, 0, 5.4, 0.008, 4.2, { lm: 10, skip: 'b' });
  for (let i = 0; i < 2; i++) P('counter', -18.6, 5.4 + i * 2, H);
  P('CashRegister_01', -18.6, 5.6, H, { y: Y2 + 0.995, loot: 'register', name: 'Register' });
  L.containers.push({ x: -19.2, y: Y2 + 0.5, z: 7.6, loot: 'drawer', name: 'Counter drawer', yaw: H });
  for (const [x, z] of [
    [-20, -5],
    [-20.2, -9.6],
  ]) {
    P('dtable', x, z, L.rr(-0.1, 0.1));
    for (let i = 0; i < 14; i++)
      L.prod('boxp', x + L.rr(-0.65, 0.65), Y2 + 0.79 + (i % 3) * 0.035, z + L.rr(-0.3, 0.3), L.R() * 6, 0.16, 0.034, 0.23, L.pick(K.T.book), [
        L.rr(0.3, 1.3),
        L.rr(0.3, 1.2),
        L.rr(0.3, 1.2),
      ]);
  }
  for (let i = 0; i < 60; i++) {
    const a = L.R() * 6.28,
      q = Math.sqrt(L.R()) * 5;
    L.prod('boxp', -26 + Math.cos(a) * q, Y2 + 0.004, 4 + Math.sin(a) * q, L.R() * 6, 0.16, 0.03, 0.23, L.pick(K.T.book), [
      L.rr(0.3, 1.3),
      L.rr(0.3, 1.2),
      L.rr(0.3, 1.2),
    ]);
  }
  K.emlamp(-34, Y2 + 2.9, 11.8, [1, 0, 0]);
  K.emlamp(-20, Y2 + 2.9, -13.5, [0, 0, 1]);
  L.decal('decals', D.theo, -28.9, Y2 + 0.95, 13.485, [0, 0, -1], 0.9, 0.9);
  P('drawer_cabinet', -22.4, 13.1, PI, { loot: 'desk', name: 'Cabinet' });
  P('potted_plant_01', -17.6, -11.8, 1);
  P('potted_plant_01', -17.6, 11.8, 2);
  K.hull('BOOK', 7);
  K.blood(-24.6, Y2 + 0.004, 2.8, [0, 1, 0], 1.8, 11);
  L.corpses.push({ c: 'z_argyle', x: -24.4, y: Y2, z: 2.6, yaw: 3.1 }, { c: 'z_suit', x: -30.4, y: Y2 + 0.1, z: -10.8, yaw: 0.3, still: 1, loot: 'body' });
  L.notes.push({ id: 'book', x: -26.8, y: Y2 + 0.42, z: -0.1 });
  L.pois.secret = { x: -31.0, z: 13.2, y: Y2, slide: 1.35 };
  P('bookshelf', -31.0, 13.2, 0, { dyn: 1, id: 'secret', col: 0 });
  for (const x of [-32.3, -29.7, -28.5, -27.3]) K.books(x, 13.2, 0, 1, 0.6);
  at('DEN');
  P('cot', -33.2, 15.4, 0, { colH: 0.5 });
  P('plastic_crate_02', -32.2, 14.6, 0.2, { loot: 'food', name: "Theo's stash", tier: 1 });
  P('suitcase', -29.2, 18.8, 0.6, { loot: 'cache', name: "Mom's suitcase", tier: 2 });
  P('ammo_box', -29.0, 17.4, 0.3, { loot: 'ammo', name: 'Ammo box', tier: 2 });
  P('small_plastic_torch', -32.2, 15.2, 1);
  L.decal('decals', D.theo, -31.2, Y2 + 1.4, 19.485, [0, 0, -1], 1.6, 1.6);
  K.poster('missing', -33.99, Y2 + 1.3, 17.2, [1, 0, 0], 0.5);
  for (let i = 0; i < 6; i++) P(L.pick(['can_beans', 'can_tomato', 'can_rusted', 'milk']), -30 + L.rr(-1, 1), 15 + L.rr(-0.5, 2), L.R() * 6);
  P('rubber_duck_toy', -32.6, 16.4, 0.4);
  P('pillow_a', -31.4, 18.7, 0.5);
  P('pillow_a', -30.6, 18.9, 1.5);
  L.dyn.push({ t: 'candle', x: -31, y: Y2 + 0.5, z: 17 });
  P('plastic_crate_01', -31, 17, 0.2);
  L.prod('can', -31, Y2 + 0.27, 17, 0, 0.06, 0.1, 0.06, 20);
  L.notes.push({ id: 'theo3', x: -32.8, y: Y2 + 0.55, z: 14.9 });
}
// ───────────────────────── Stride
{
  at('STRI');
  K.troffers('STRI', 4, 3, { dead: 0.15, c: [4.2, 4.1, 3.8] });
  K.wallshelves(-16.47, 21, H, 8, ['shoe'], 0.55);
  K.wallshelves(-8.2, 27.97, PI, 11, ['shoe'], 0.5);
  K.wallshelves(-0.03, 21.4, -H, 6, ['shoe'], 0.5);
  K.gondolas(-11.6, 20.8, H, 3, ['shoe'], 0.5);
  K.gondolas(-5, 20.8, H, 3, ['shoe'], 0.45);
  for (const [x, z] of [
    [-8.3, 18.4],
    [-8.3, 20.4],
    [-8.3, 22.4],
  ])
    P('bench', x, z, L.rr(-0.1, 0.1));
  P('counter', -4.4, 25.2, 0);
  P('CashRegister_01', -4.4, 25.2, 0, { y: Y2 + 0.995, loot: 'register', name: 'Register' });
  L.containers.push({ x: -3.6, y: Y2 + 0.5, z: 25.6, loot: 'drawer', name: 'Counter drawer', yaw: 0 });
  K.spill(-8, 21, 5, ['shoe'], 34);
  P('mann_b', -13.6, 14.8, PI, { col: 1 });
  P('mann_a', -4, 14.9, PI, { col: 1 });
  K.hull('STRI', 5);
  K.ceilHoles('STRI', 4);
  K.emlamp(-8, Y2 + 2.9, 28, [0, 0, -1]);
  K.blood(-9.6, Y2 + 0.004, 24.4, [0, 1, 0], 1.7, 0);
  L.corpses.push({ c: 'z_f8', x: -9.5, y: Y2, z: 24.3, yaw: 0.6 });
  P('suitcase_b', -1.4, 26.6, 0.7, { loot: 'suitcase', name: 'Backpack' });
}
// ───────────────────────── pawn shop: safehouse
{
  at('PAWN');
  K.troffers('PAWN', 3, 3, { dead: 0.2 });
  for (const [i, x] of [2, 3.65].entries()) {
    P('glasscase', x, 19.2, 0);
    P('glasscase_g', x, 19.2, 0);
  }
  P('counter', 6, 19.2, 0);
  P('CashRegister_01', 6.3, 19.2, 0, { y: Y2 + 0.995 });
  L.pois.trader = { x: 4.8, y: Y2, z: 20.4, yaw: PI, cx: 5.0, cz: 18.6 };
  for (const z of [21.4, 23.8, 26.2]) P('steel_frame_shelves_02', 0.75, z, H);
  P('Shelf_01', 3, 27.7, PI);
  P('painted_wooden_shelves', 4.6, 27.6, PI);
  for (const [n, x, y, z] of [
    ['boombox', 0.75, Y2 + 0.78, 21.4],
    ['Camera_01', 0.7, Y2 + 1.3, 21.2],
    ['cassette_player', 0.7, Y2 + 1.3, 23.8],
    ['Megaphone_01', 0.75, Y2 + 0.78, 23.7],
    ['old_gas_mask', 1, Y2 + 0.01, 27.2],
    ['Television_01', 0.8, Y2 + 0.78, 26.2],
    ['gaming_console', 0.7, Y2 + 1.3, 26.2],
  ])
    P(n, x, z, H, { y });
  P('metal_office_desk', 14.4, 27.3, PI, {});
  P('metal_toolbox', 15, 27.4, PI + 0.2, { y: Y2 + 0.8 });
  P('Drill_01', 14.2, 27.3, 1, { y: Y2 + 0.8 });
  P('adjustable_wrench', 13.8, 27.1, 1, { y: Y2 + 0.8, q: qe(H, 1, 0) });
  L.abox('PAWN', 'ply', 14.4, Y2 + 1.2, 27.95, 2.2, 1.1, 0.04, { lm: 8 });
  P('pipe_wrench', 13.9, 27.9, 0, { y: Y2 + 1.55 });
  P('hatchet', 14.5, 27.9, H, { y: Y2 + 1.6 });
  L.pois.bench = { x: 14.4, y: Y2 + 0.9, z: 26.4 };
  P('old_bed_frame', 15.6, 18.6, 0, { colH: 0.6 });
  L.abox('PAWN', 'fabric_white', 15.6, Y2 + 0.42, 18.65, 0.82, 0.16, 1.8, { lm: 10 });
  L.abox('PAWN', 'fabric_green', 15.6, Y2 + 0.58, 18.95, 0.86, 0.05, 1.2, { lm: 10 });
  P('pillow_a', 15.6, 17.95, 0, { y: Y2 + 0.52, s: 0.9 });
  L.pois.bed = { x: 14.8, y: Y2 + 0.6, z: 18.8 };
  P('military_crate', 15.7, 21.6, H, { s: 1.2 });
  P('military_crate', 15.7, 21.6, H + 0.05, { s: 1.2, y: Y2 + 0.36, col: 0 });
  L.pois.stash = { x: 15.2, y: Y2 + 0.5, z: 21.6 };
  P('sofa_02', 10.4, 23.4, PI);
  P('modern_coffee_table_01', 10.4, 22, H);
  P('shelter_lamp', 10.3, 22, 0, { y: Y2 + 0.39 });
  L.light(2, [10.3, Y2 + 0.72, 22], [0, 1, 0], [0.05, 0, 0], [0, 0, 0.05], [230, 150, 70]);
  L.dyn.push({ t: 'lantern', x: 10.3, y: Y2 + 0.75, z: 22 });
  P('can_beans', 10.8, 22.1, 1, { y: Y2 + 0.39 });
  P('plastic_bottle_gallon', 12.4, 21.2, 0);
  P('plastic_crate_02', 12.6, 23.6, 0.4);
  P('wooden_table_02', 12.9, 15.2, 0.1, {});
  P('portable_searchlight', 13.1, 15.2, PI, { y: Y2 + 0.8 });
  K.emlamp(0.3, Y2 + 2.6, 20.8, [1, 0, 0]);
  K.emlamp(16.5, Y2 + 2.6, 24.6, [-1, 0, 0]);
  L.light(2, [4, Y2 + 2.4, 21], [0, -1, 0], [0.05, 0, 0], [0, 0, 0.05], [620, 430, 225]);
  P('hanging_industrial_lamp', 4, 21, 0, { y: Y2 + 1.95, s: 1 });
  P('shelter_lamp', 5.45, 19.25, PI + 0.35, { y: Y2 + 0.995 });
  L.light(2, [5.45, Y2 + 1.34, 19.25], [0, 1, 0], [0.05, 0, 0], [0, 0, 0.05], [150, 98, 46]);
  L.dyn.push({ t: 'lantern', x: 5.45, y: Y2 + 1.36, z: 19.25 });
  K.poster('missing', 16.49, Y2 + 1.6, 16.4, [-1, 0, 0], 0.55);
  K.poster('missing', 11.9, Y2 + 1.6, 13.81, [0, 0, 1], 0.5);
  L.decal('decals', D.dont_wake, 2.6, Y2 + 1.7, 13.815, [0, 0, 1], 1.8, 1.8);
  L.abox('PAWN', 'carpet_red', 10.4, Y2 + 0.006, 21.9, 3.4, 0.008, 2.6, { lm: 10, skip: 'b' });
  L.notes.push({ id: 'start', x: 10.7, y: Y2 + 0.42, z: 21.8 });
  L.pois.start = { x: 11.4, y: Y2, z: 20.4, yaw: PI };
  P('bolt_cutters_01', 16.2, 23.4, 0, { q: qe(-0.15, -H, 0) });
  P('plastic_jerrycan', 16, 26.2, 0.4);
  P('wall_clock', 8.6, 27.98, PI, { y: Y2 + 2.1 });
}
L.pois.fuses = [
  [-24.4, 0.9, -13.1],
  [31.8, 1.0, -9.6],
  [33.2, 0.9, 11.2],
  [-10.6, Y2 + 0.9, -24.2],
  [-22.4, Y2 + 0.9, 12.8],
  [15.6, 0.75, 27.0],
  [-15.2, 0.98, 21.4],
  [-26.4, 0.95, -20.8],
].map(p => ({ x: p[0], y: p[1], z: p[2] }));
