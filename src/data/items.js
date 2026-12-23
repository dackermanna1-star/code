// Everything that can be carried, crafted, bought or found. Weights in kilograms, prices in relief chits.
export const ITEMS = {
  pistol: { n: 'M9 service pistol', w: 1.0, k: 'weapon', max: 1, d: 'Issued to the guard detail. The finish is worn through where a thumb has been.' },
  ammo: { n: '9 mm rounds', w: 0.012, k: 'ammo', max: 90, price: 3, d: 'Loose rounds. Count them twice.' },
  bandage: { n: 'Bandage', w: 0.08, k: 'med', max: 6, price: 12, d: 'Stops bleeding, closes shallow wounds. Restores 34 health.' },
  medkit: { n: 'Field dressing kit', w: 0.5, k: 'med', max: 3, price: 34, d: 'Used first when badly hurt. Restores 70 health.' },
  pills: { n: 'Painkillers', w: 0.04, k: 'med', max: 5, price: 7, d: 'Restores 15 health quickly. Does not stop bleeding.' },
  food: { n: 'Canned food', w: 0.4, k: 'food', max: 6, price: 8, d: 'Cold beans. Restores 20 health and steadies your stamina for a few minutes.' },
  water: { n: 'Bottled water', w: 0.5, k: 'food', max: 4, price: 6, d: 'Clears fatigue at once.' },
  rag: { n: 'Cloth', w: 0.05, k: 'part', max: 12, price: 2, d: 'Torn from winter stock.' },
  alcohol: { n: 'Rubbing alcohol', w: 0.25, k: 'part', max: 6, price: 6, d: 'Cleans wounds. Burns well.' },
  tape: { n: 'Duct tape', w: 0.1, k: 'part', max: 8, price: 4, d: 'Holds the end of the world together.' },
  scrap: { n: 'Metal parts', w: 0.15, k: 'part', max: 24, price: 3, d: 'Springs, screws, brackets.' },
  elec: { n: 'Electronics', w: 0.1, k: 'part', max: 10, price: 5, d: 'Boards and batteries pulled from display units.' },
  bottle: { n: 'Glass bottle', w: 0.3, k: 'throw', max: 4, price: 1, d: 'Throw it where you want them to look.' },
  molotov: { n: 'Firebomb', w: 0.5, k: 'throw', max: 3, price: 22, d: 'Burns for eight seconds. They do not stop walking.' },
  lure: { n: 'Toy lure', w: 0.3, k: 'throw', max: 3, price: 16, d: 'A singing reindeer with the volume lock removed.' },
  plank: { n: 'Planks', w: 1.4, k: 'part', max: 5, price: 6, d: 'Reinforce the pawn shop shutter.' },
  torch: { n: 'Chest torch', w: 0.2, k: 'tool', max: 1, d: 'Clipped to your vest.' },
  fuse: { n: '200 A cartridge fuse', w: 0.5, k: 'key', max: 3, d: 'The main panel in the generator room takes three.' },
  key_maint: { n: 'Maintenance key', w: 0.02, k: 'key', max: 1, d: 'Brass, on a loop of red yarn.' },
  key_sec: { n: 'Security card', w: 0.01, k: 'key', max: 1, d: 'Harrow Creek Galleria. Night supervisor.' },
  bunny: { n: 'Stuffed rabbit', w: 0.1, k: 'key', max: 1, d: "One ear restitched with red thread. Anna's stitching." },
};
export const RECIPES = [
  { id: 'bandage', out: 'bandage', n: 1, need: { rag: 2, alcohol: 1 }, any: true },
  { id: 'medkit', out: 'medkit', n: 1, need: { bandage: 2, pills: 1, tape: 1 } },
  { id: 'molotov', out: 'molotov', n: 1, need: { bottle: 1, alcohol: 1, rag: 1 }, any: true },
  { id: 'lure', out: 'lure', n: 1, need: { elec: 2, tape: 1 }, any: true },
  { id: 'ammo', out: 'ammo', n: 6, need: { scrap: 4, alcohol: 1 }, note: 'reload spent casings' },
  { id: 'repair', repair: true, need: { tape: 1, scrap: 2 }, name: 'Repair melee weapon', any: true },
];
export const UPGRADES = [
  { id: 'extmag', n: 'Extended magazine', d: 'Holds 20 rounds instead of 15.', need: { scrap: 8, tape: 1 }, price: 60 },
  { id: 'grip', n: 'Rubberised grip', d: 'Less recoil, quicker reloads.', need: { scrap: 4, tape: 2 }, price: 40 },
  {
    id: 'suppressor',
    n: 'Oil-filter suppressor',
    d: 'Muffles 24 shots, then it is done. Fit another when it wears out.',
    need: { scrap: 6, tape: 2 },
    price: 55,
    again: true,
  },
  { id: 'laser', n: 'Laser module', d: 'Tighter grouping from the hip and on the move.', need: { elec: 5, tape: 1 }, price: 50 },
  { id: 'barrel', n: 'Match barrel', d: 'Fifteen per cent more damage.', need: { scrap: 12 }, price: 80 },
  { id: 'pack', n: 'Frame pack', d: 'Carry 10 kg more.', need: { rag: 6, tape: 2, scrap: 4 }, price: 45 },
];
// loot tables: [item, weight, min, max]; rolls = how many picks
export const LOOT = {
  register: {
    rolls: [1, 2],
    t: [
      ['chits', 6, 4, 14],
      ['ammo', 1, 2, 4],
      ['tape', 1, 1, 1],
      [null, 2],
    ],
  },
  drawer: {
    rolls: [1, 2],
    t: [
      ['chits', 3, 3, 9],
      ['tape', 3, 1, 1],
      ['pills', 2, 1, 1],
      ['scrap', 2, 1, 3],
      ['ammo', 1, 2, 5],
    ],
  },
  med: {
    rolls: [2, 3],
    t: [
      ['bandage', 4, 1, 2],
      ['pills', 4, 1, 2],
      ['alcohol', 4, 1, 1],
      ['rag', 2, 1, 2],
      ['medkit', 1, 1, 1],
    ],
  },
  food: {
    rolls: [1, 3],
    t: [
      ['food', 5, 1, 2],
      ['water', 3, 1, 1],
      ['bottle', 2, 1, 1],
      ['rag', 1, 1, 2],
    ],
  },
  drink: {
    rolls: [1, 2],
    t: [
      ['water', 5, 1, 2],
      ['bottle', 4, 1, 2],
      ['alcohol', 1, 1, 1],
    ],
  },
  vend: {
    rolls: [1, 2],
    t: [
      ['food', 3, 1, 1],
      ['water', 4, 1, 1],
      ['chits', 1, 2, 5],
    ],
  },
  snack: {
    rolls: [1, 2],
    t: [
      ['food', 4, 1, 1],
      ['bottle', 2, 1, 1],
      ['rag', 1, 1, 1],
    ],
  },
  tools: {
    rolls: [2, 3],
    t: [
      ['scrap', 6, 2, 5],
      ['tape', 4, 1, 2],
      ['elec', 2, 1, 2],
      ['plank', 2, 1, 1],
    ],
  },
  ammo: {
    rolls: [1, 2],
    t: [
      ['ammo', 7, 5, 11],
      ['scrap', 2, 2, 4],
      ['medkit', 1, 1, 1],
    ],
  },
  guncase: {
    rolls: [2, 2],
    t: [
      ['ammo', 6, 7, 14],
      ['scrap', 3, 3, 6],
      ['tape', 1, 1, 1],
    ],
  },
  trash: {
    rolls: [1, 2],
    t: [
      ['rag', 4, 1, 2],
      ['bottle', 4, 1, 1],
      ['scrap', 2, 1, 2],
      [null, 3],
    ],
  },
  suitcase: {
    rolls: [1, 3],
    t: [
      ['rag', 5, 1, 3],
      ['pills', 2, 1, 1],
      ['chits', 3, 2, 8],
      ['food', 1, 1, 1],
    ],
  },
  body: {
    rolls: [1, 2],
    t: [
      ['chits', 4, 2, 9],
      ['ammo', 3, 2, 6],
      ['pills', 2, 1, 1],
      ['rag', 2, 1, 1],
    ],
  },
  soldier: {
    rolls: [2, 3],
    t: [
      ['ammo', 7, 4, 9],
      ['bandage', 3, 1, 1],
      ['medkit', 1, 1, 1],
      ['chits', 2, 6, 12],
    ],
  },
  elc: {
    rolls: [1, 3],
    t: [
      ['elec', 7, 1, 3],
      ['tape', 2, 1, 1],
      ['scrap', 2, 1, 3],
    ],
  },
  fuel: {
    rolls: [1, 2],
    t: [
      ['alcohol', 5, 1, 2],
      ['bottle', 2, 1, 1],
      ['rag', 2, 1, 2],
    ],
  },
  desk: {
    rolls: [1, 2],
    t: [
      ['chits', 3, 3, 8],
      ['pills', 2, 1, 1],
      ['tape', 3, 1, 1],
      ['ammo', 1, 2, 5],
      ['elec', 1, 1, 1],
    ],
  },
  locker: {
    rolls: [1, 3],
    t: [
      ['rag', 3, 1, 2],
      ['ammo', 2, 3, 7],
      ['tape', 2, 1, 1],
      ['food', 2, 1, 1],
      ['scrap', 2, 1, 3],
      ['bandage', 1, 1, 1],
    ],
  },
  cache: {
    rolls: [4, 5],
    t: [
      ['ammo', 5, 8, 14],
      ['medkit', 3, 1, 1],
      ['molotov', 2, 1, 1],
      ['food', 2, 1, 2],
      ['chits', 2, 14, 30],
    ],
  },
  zombie: {
    rolls: [0, 1],
    t: [
      ['chits', 4, 1, 4],
      ['rag', 3, 1, 1],
      ['ammo', 1, 1, 3],
      ['pills', 1, 1, 1],
    ],
  },
};
// weapons lying in the world: [melee id, x, y, z, yaw, tilt axis pose]
export const PICKUPS = [
  { id: 'bat', x: 6.9, y: 6.44, z: 19.2, lay: 1, yaw: 0.5 },
  { id: 'hatchet', x: 25.2, y: 1.05, z: -5.2, lay: 1, yaw: 1.2 },
  { id: 'crowbar', x: -22.2, y: 0.02, z: -25.2, lay: 1, yaw: 2.1 },
  { id: 'machete', x: 20.4, y: 0.02, z: -11.2, lay: 1, yaw: 0.3 },
  { id: 'wrench', x: 28.9, y: 0.02, z: 9.4, lay: 1, yaw: 1.4 },
  { id: 'sledge', x: 24.6, y: 0.03, z: -16.2, lay: 1, yaw: 0.7 },
];
