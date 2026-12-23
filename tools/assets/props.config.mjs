// Scanned props shipped with the game. `cells` > 0 pre-fractures the mesh with a
// Voronoi pattern; `stretch` elongates cells along an axis so timber splits along
// its grain. `inner` is the material layer used on broken faces.
export const PROPS = [
  // timber
  { id: 'barrel', src: 'wine_barrel_01', tris: 3200, tex: 512, cells: 14, stretch: [1, 4.5, 1], shell: 0.3, inner: 'beam', mat: 'oak', density: 220, collider: 'cylinder' },
  { id: 'chest', src: 'treasure_chest', tris: 5200, tex: 512, cells: 9, stretch: [2, 1, 1], inner: 'beam', mat: 'oak', density: 420, collider: 'box' },
  { id: 'bed', src: 'GothicBed_01', tris: 6500, tex: 1024, cells: 16, stretch: [1, 1.8, 1], inner: 'furniture', mat: 'oak', density: 260, collider: 'box', boxes: [[0, 0.32, 0, 0.74, 0.32, 1.0], [0, 0.76, -0.98, 0.74, 0.76, 0.08], [0, 0.5, 0.92, 0.74, 0.5, 0.08]] },
  { id: 'cabinet', src: 'GothicCabinet_01', tris: 5200, tex: 1024, cells: 14, stretch: [1, 2.2, 1], inner: 'furniture', mat: 'oak', density: 240, collider: 'box' },
  { id: 'commode', src: 'GothicCommode_01', tris: 2600, tex: 512, cells: 9, stretch: [2, 1, 1], inner: 'furniture', mat: 'oak', density: 260, collider: 'box' },
  { id: 'stool', src: 'wooden_stool_01', tris: 1700, tex: 512, cells: 5, stretch: [1, 2, 1], inner: 'furniture', mat: 'oak', density: 420, collider: 'hull' },
  { id: 'bucket', src: 'wooden_bucket_01', tris: 1700, tex: 512, cells: 7, stretch: [1, 3, 1], inner: 'beam', mat: 'oak', density: 260, collider: 'cylinder' },
  { id: 'tub', src: 'wooden_bucket_02', tris: 1900, tex: 512, cells: 8, stretch: [1, 3, 1], inner: 'beam', mat: 'oak', density: 260, collider: 'cylinder' },
  { id: 'spinningwheel', src: 'spinning_wheel_01', tris: 5000, tex: 512, cells: 8, stretch: [1, 1, 1], inner: 'furniture', mat: 'oak', density: 160, collider: 'hull' },
  { id: 'doorL', src: 'large_castle_door', nodes: ['large_castle_door_left'], tris: 2600, tex: 1024, cells: 9, stretch: [1, 3.5, 1], inner: 'beam', mat: 'oak', density: 620, collider: 'box' },
  { id: 'doorR', src: 'large_castle_door', nodes: ['large_castle_door_right'], tris: 2800, tex: 1024, cells: 9, stretch: [1, 3.5, 1], inner: 'beam', mat: 'oak', density: 620, collider: 'box' },
  { id: 'painting', src: 'fancy_picture_frame_01', tris: 700, tex: 512, cells: 4, stretch: [1, 1, 1], inner: 'furniture', mat: 'oak', density: 400, collider: 'box' },
  { id: 'portrait', src: 'fancy_picture_frame_02', tris: 3200, tex: 512, cells: 4, stretch: [1, 1, 1], inner: 'furniture', mat: 'oak', density: 400, collider: 'box' },
  { id: 'basket', src: 'wicker_basket_01', tris: 2600, tex: 512, cells: 0, mat: 'wicker', density: 120, collider: 'box' },
  // stone and ceramic
  { id: 'statue', src: 'gothic_statue', tris: 9000, tex: 1024, cells: 14, stretch: [1, 1, 1], inner: 'freshstone', mat: 'marble', density: 2300, collider: 'hull' },
  { id: 'bust', src: 'marble_bust_01', tris: 4800, tex: 512, cells: 8, stretch: [1, 1, 1], inner: 'freshstone', mat: 'marble', density: 2500, collider: 'hull' },
  { id: 'vaseA', src: 'ceramic_vase_01', tris: 1900, tex: 512, cells: 11, stretch: [1, 1, 1], inner: 'clay', mat: 'ceramic', density: 900, collider: 'hull' },
  { id: 'vaseB', src: 'ceramic_vase_02', tris: 1900, tex: 512, cells: 11, stretch: [1, 1, 1], inner: 'clay', mat: 'ceramic', density: 900, collider: 'hull' },
  { id: 'jug', src: 'ceramic_vase_04', tris: 1800, tex: 512, cells: 10, stretch: [1, 1, 1], inner: 'clay', mat: 'ceramic', density: 900, collider: 'hull' },
  { id: 'urn', src: 'antique_ceramic_vase_01', tris: 2000, tex: 512, cells: 11, stretch: [1, 1, 1], inner: 'clay', mat: 'ceramic', density: 900, collider: 'hull' },
  // metal: never fractures, so one rigid hull is enough
  { id: 'candelabra', src: 'brass_candleholders', nodes: ['brass_candleholder_03'], skip: ['flame'], tris: 5200, tex: 512, cells: 0, mat: 'brass', density: 1100, collider: 'hull' },
  { id: 'candleholder', src: 'brass_candleholders', nodes: ['brass_candleholder_02'], skip: ['flame'], tris: 2200, tex: 512, cells: 0, mat: 'brass', density: 1400, collider: 'hull' },
  { id: 'candlestick', src: 'brass_candleholders', nodes: ['brass_candleholder_01'], skip: ['flame'], tris: 1000, tex: 512, cells: 0, mat: 'brass', density: 1800, collider: 'hull' },
  { id: 'gobletA', src: 'brass_goblets', nodes: ['brass_goblet_01'], tris: 900, tex: 256, cells: 0, mat: 'brass', density: 1500, collider: 'hull' },
  { id: 'gobletB', src: 'brass_goblets', nodes: ['brass_goblet_02'], tris: 900, tex: 256, cells: 0, mat: 'brass', density: 1500, collider: 'hull' },
  { id: 'ewer', src: 'brass_vase_02', tris: 1500, tex: 512, cells: 0, mat: 'brass', density: 1500, collider: 'hull' },
  { id: 'pot', src: 'brass_pot_01', tris: 1300, tex: 512, cells: 0, mat: 'brass', density: 900, collider: 'cylinder' },
  { id: 'pan', src: 'brass_pot_02', tris: 1200, tex: 512, cells: 0, mat: 'brass', density: 900, collider: 'hull' },
  { id: 'shield', src: 'kite_shield', tris: 2600, tex: 512, cells: 0, mat: 'iron', density: 900, collider: 'hull' },
  { id: 'sword', src: 'antique_estoc', tris: 1900, tex: 512, cells: 0, mat: 'iron', density: 2500, collider: 'hull' },
  { id: 'mace', src: 'ornate_medieval_mace', tris: 1900, tex: 512, cells: 0, mat: 'iron', density: 3000, collider: 'hull' },
  { id: 'warhammer', src: 'ornate_war_hammer', tris: 1600, tex: 512, cells: 0, mat: 'iron', density: 3000, collider: 'hull' },
  { id: 'lion', src: 'lion_head', tris: 4600, tex: 512, cells: 0, mat: 'brass', density: 3000, collider: 'hull' },
  { id: 'cannon', src: 'cannon_01', skip: ['ball'], tris: 7000, tex: 1024, cells: 0, mat: 'iron', density: 2600, collider: 'hull' },
];
