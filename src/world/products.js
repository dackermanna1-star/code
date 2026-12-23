// Product catalogue. dims are full extents in metres [w,h,d]; mass in kg.
// arch: geometry archetype, mat: combustion material, art: packaging recipe (see packaging.js)
export const MATS = {
  //            ignition °C, heat (thermal inertia), burn seconds, flame size, heat release, smoke, embers, tint (0 orange, 1 blue, 2 deep red/sooty), impact sound
  cardboard: { ig: 230, cp: 0.72, burn: 56, flame: 1.0, hrr: 1.0, smoke: 0.55, ember: 1.0, tint: 0, snd: 'card', name: 'Cardboard' },
  paper: { ig: 215, cp: 0.6, burn: 34, flame: 1.15, hrr: 1.1, smoke: 0.5, ember: 1.5, tint: 0, snd: 'soft', name: 'Paper' },
  snack: { ig: 250, cp: 0.7, burn: 36, flame: 1.25, hrr: 1.4, smoke: 0.7, ember: 0.6, tint: 0, snd: 'bag', name: 'Snack food in film' },
  plastic: { ig: 340, cp: 1.3, burn: 60, flame: 1.35, hrr: 1.9, smoke: 1.5, ember: 0.3, tint: 2, snd: 'plast', name: 'Plastic' },
  textile: { ig: 260, cp: 0.8, burn: 38, flame: 1.0, hrr: 1.0, smoke: 0.8, ember: 0.7, tint: 0, snd: 'soft', name: 'Textile' },
  wood: { ig: 290, cp: 1.8, burn: 95, flame: 0.95, hrr: 1.2, smoke: 0.5, ember: 1.4, tint: 0, snd: 'wood', name: 'Wood' },
  tree: { ig: 210, cp: 0.35, burn: 20, flame: 2.6, hrr: 6.0, smoke: 0.9, ember: 3.5, tint: 0, snd: 'soft', name: 'Dry evergreen' },
  rubber: { ig: 370, cp: 2.0, burn: 150, flame: 1.7, hrr: 3.0, smoke: 3.2, ember: 0.2, tint: 2, snd: 'rubber', name: 'Rubber' },
  oil: { ig: 330, cp: 1.5, burn: 48, flame: 1.9, hrr: 3.4, smoke: 1.6, ember: 0.2, tint: 0, snd: 'jug', name: 'Cooking oil' },
  alcohol: { ig: 190, cp: 0.9, burn: 26, flame: 1.5, hrr: 2.6, smoke: 0.12, ember: 0.0, tint: 1, snd: 'glass', name: 'Spirits' },
  glassfood: { ig: 420, cp: 2.4, burn: 40, flame: 0.6, hrr: 0.5, smoke: 0.7, ember: 0.1, tint: 0, snd: 'glass', name: 'Food in glass' },
  canned: { ig: 9e9, cp: 3.0, burn: 1, flame: 0, hrr: 0, smoke: 0, ember: 0, tint: 0, snd: 'can', name: 'Steel cans' },
  water: { ig: 9e9, cp: 5.0, burn: 1, flame: 0, hrr: 0, smoke: 0, ember: 0, tint: 0, snd: 'jug', name: 'Bottled water' },
  electronics: { ig: 360, cp: 1.6, burn: 70, flame: 1.2, hrr: 1.6, smoke: 1.9, ember: 0.4, tint: 2, snd: 'card', name: 'Electronics' },
  frozen: { ig: 330, cp: 4.5, burn: 40, flame: 0.8, hrr: 0.7, smoke: 0.7, ember: 0.3, tint: 0, snd: 'card', name: 'Frozen food' },
  meat: { ig: 380, cp: 4.0, burn: 60, flame: 0.8, hrr: 0.9, smoke: 1.0, ember: 0.1, tint: 0, snd: 'soft', name: 'Fresh food' },
  steel: { ig: 9e9, cp: 4.0, burn: 1, flame: 0, hrr: 0, smoke: 0, ember: 0, tint: 0, snd: 'metal', name: 'Steel', fail: 560 },
  steelsoft: { ig: 9e9, cp: 3.0, burn: 1, flame: 0, hrr: 0, smoke: 0, ember: 0, tint: 0, snd: 'metal', name: 'Painted steel' },
};
export const MAT_LIST = Object.keys(MATS);

const P = [];
const add = (id, arch, mat, dims, mass, art, tags = '') => P.push({ id, arch, mat, dims, mass, art, tags: tags.split(' ') });
// --- snack floor: printed trays, cartons and display bags -------------------------------------
add(
  'cookies',
  'box',
  'snack',
  [0.39, 0.26, 0.29],
  3.2,
  { s: 'tray', u: 'bag', n: 5, c: ['#5c2417', '#f2dcae'], tr: '#7a2d1a', b: 'Golden Mill', t: 'CHOCOLATE CHIP', f: 'cookie' },
  'snack',
);
add(
  'kettle',
  'box',
  'snack',
  [0.58, 0.29, 0.39],
  2.6,
  { s: 'tray', u: 'bag', n: 5, c: ['#e8b321', '#fff2c4'], tr: '#1f4f94', b: 'CRUNCHWELL', t: 'KETTLE CHIPS', f: 'chip' },
  'snack',
);
add(
  'purplemix',
  'box',
  'snack',
  [0.39, 0.25, 0.39],
  3.8,
  { s: 'tray', u: 'bag', n: 4, c: ['#8a2b9c', '#f3d5f7'], tr: '#a334b5', b: 'Berry & Co', t: 'YOGURT CLUSTERS', f: 'berry' },
  'snack',
);
add(
  'trail',
  'box',
  'snack',
  [0.39, 0.22, 0.29],
  4.1,
  { s: 'tray', u: 'bag', n: 4, c: ['#2e6b2a', '#f3e6bd'], tr: '#3c8a2f', b: 'Harvest Peak', t: 'TRAIL MIX', f: 'nut' },
  'snack',
);
add(
  'orangepop',
  'box',
  'snack',
  [0.39, 0.3, 0.29],
  1.9,
  { s: 'tray', u: 'bag', n: 4, c: ['#ef7d14', '#fff0cf'], tr: '#4f9a2c', b: 'POPWELL', t: 'CHEDDAR POPCORN', f: 'popcorn' },
  'snack',
);
add(
  'blackcoffee',
  'box',
  'snack',
  [0.39, 0.27, 0.29],
  5.0,
  { s: 'tray', u: 'bag', n: 4, c: ['#16130f', '#c69a4d'], tr: '#1e1a15', b: 'Night Harbor', t: 'DARK ROAST', f: 'bean' },
  'snack grocery',
);
add(
  'olives',
  'box',
  'glassfood',
  [0.39, 0.2, 0.29],
  6.4,
  { s: 'tray', u: 'jar', n: 6, c: ['#2f3a17', '#e9dfb2'], tr: '#25301a', b: 'Casa Verde', t: 'STUFFED OLIVES', f: 'olive' },
  'snack grocery',
);
add(
  'salsa',
  'box',
  'glassfood',
  [0.39, 0.17, 0.29],
  6.8,
  { s: 'tray', u: 'jar', n: 6, c: ['#a81a14', '#ffe9b0'], tr: '#8d1712', b: 'Zesta', t: 'CHUNKY SALSA', f: 'tomato' },
  'snack grocery',
);
add(
  'choc',
  'box',
  'snack',
  [0.39, 0.2, 0.29],
  4.6,
  { s: 'carton', c: ['#3a1b4e', '#e8c25a'], b: 'Valmont', t: 'DARK CHOCOLATE', f: 'choc', sub: 'SQUARES' },
  'snack',
);
add(
  'bluecrisp',
  'box',
  'snack',
  [0.39, 0.29, 0.39],
  2.4,
  { s: 'tray', u: 'bag', n: 4, c: ['#1c68b3', '#ffffff'], tr: '#2b86cf', b: 'TIDEWATER', t: 'SEA SALT CRISPS', f: 'chip' },
  'snack',
);
add(
  'peanutjar',
  'box',
  'snack',
  [0.39, 0.22, 0.29],
  6.2,
  { s: 'tray', u: 'jar', n: 5, c: ['#b8321c', '#f7dc9a'], tr: '#c43a1e', b: 'Red Barn', t: 'ROASTED PEANUTS', f: 'nut' },
  'snack',
);
add(
  'whitebar',
  'box',
  'snack',
  [0.39, 0.19, 0.29],
  3.0,
  { s: 'carton', c: ['#f1eee6', '#5a3a86'], b: 'Fieldstone', t: 'PROTEIN BARS', f: 'bar', sub: '24 COUNT' },
  'snack',
);
add(
  'yellowwaf',
  'box',
  'snack',
  [0.39, 0.19, 0.29],
  2.8,
  { s: 'carton', c: ['#e2b22c', '#7a3510'], b: 'Hollander', t: 'BUTTER WAFERS', f: 'cookie', sub: 'BAKED CRISP' },
  'snack',
);
add(
  'crackers',
  'box',
  'snack',
  [0.29, 0.24, 0.24],
  1.8,
  { s: 'carton', c: ['#c8202a', '#fff3d6'], b: 'Golden Mill', t: 'CLASSIC CRACKERS', f: 'cracker', sub: '8 SLEEVES' },
  'snack',
);
add(
  'granola',
  'box',
  'snack',
  [0.29, 0.28, 0.19],
  1.7,
  { s: 'carton', c: ['#6a8f3a', '#fffbe6'], b: 'Harvest Peak', t: 'OAT GRANOLA', f: 'berry', sub: 'WHOLE GRAIN' },
  'snack grocery',
);
add(
  'fruitsnk',
  'box',
  'snack',
  [0.39, 0.22, 0.24],
  3.6,
  { s: 'carton', c: ['#df4f86', '#fff7d9'], b: 'Orchard & Oak', t: 'FRUIT SNACKS', f: 'gummy', sub: '90 POUCHES' },
  'snack',
);
add(
  'candybag',
  'bag',
  'snack',
  [0.3, 0.13, 0.38],
  1.8,
  { s: 'bag', c: ['#cf1f2e', '#ffe08a'], b: 'SWEETLINE', t: 'ASSORTED MINIS', f: 'candy' },
  'snack bags',
);
add(
  'pretzelbag',
  'bag',
  'snack',
  [0.32, 0.13, 0.4],
  1.4,
  { s: 'bag', c: ['#e08a1e', '#fff3cf'], b: 'Hollander', t: 'PRETZEL TWISTS', f: 'pretzel' },
  'snack bags',
);
add(
  'greenbag',
  'bag',
  'snack',
  [0.3, 0.12, 0.38],
  1.3,
  { s: 'bag', c: ['#5c9a24', '#fdf6d0'], b: 'Harvest Peak', t: 'VEGGIE STRAWS', f: 'chip' },
  'snack bags',
);
add(
  'pistachio',
  'bag',
  'snack',
  [0.28, 0.12, 0.36],
  1.5,
  { s: 'bag', c: ['#174a2a', '#e3cf74'], b: 'KINGSLAND', t: 'PISTACHIOS', f: 'pistachio' },
  'snack bags',
);
// --- grocery -----------------------------------------------------------------------------------
add(
  'cereal',
  'box',
  'cardboard',
  [0.29, 0.3, 0.19],
  1.5,
  { s: 'carton', c: ['#e9a11f', '#a8161c'], b: 'Sunnydale', t: 'HONEY OATS', f: 'ring', sub: 'FAMILY SIZE' },
  'grocery',
);
add(
  'pasta',
  'box',
  'cardboard',
  [0.39, 0.18, 0.29],
  4.2,
  { s: 'carton', c: ['#1b3f8f', '#ffffff'], b: 'Bellafonte', t: 'PENNE RIGATE', f: 'pasta', sub: '6 PACK' },
  'grocery',
);
add(
  'tomatocan',
  'box',
  'canned',
  [0.39, 0.23, 0.29],
  9.5,
  { s: 'tray', u: 'can', n: 4, c: ['#b3201c', '#fbf0d8'], tr: '#c9b28a', b: 'Bellafonte', t: 'SAN MARZANO', f: 'tomato' },
  'grocery heavy',
);
add(
  'beancan',
  'box',
  'canned',
  [0.39, 0.22, 0.29],
  9.0,
  { s: 'tray', u: 'can', n: 4, c: ['#2d5a34', '#f6e9c0'], tr: '#bfa67c', b: 'Casa Verde', t: 'BLACK BEANS', f: 'bean' },
  'grocery heavy',
);
add(
  'soup',
  'box',
  'canned',
  [0.29, 0.23, 0.29],
  7.2,
  { s: 'tray', u: 'can', n: 3, c: ['#d8621a', '#fff1d0'], tr: '#cbb48c', b: 'Hearthside', t: 'CHICKEN NOODLE', f: 'pasta' },
  'grocery heavy',
);
add(
  'oliveoil',
  'box',
  'oil',
  [0.29, 0.3, 0.24],
  6.0,
  { s: 'tray', u: 'bottle', n: 4, c: ['#75801f', '#fdf6d0'], tr: '#5b6618', b: 'Casa Verde', t: 'OLIVE OIL', f: 'olive' },
  'grocery',
);
add('fryoil', 'jug', 'oil', [0.24, 0.35, 0.24], 8.0, { s: 'jug', c: ['#e3b93a', '#c2271b'], b: 'Red Barn', t: 'FRYING OIL', f: 'drop' }, 'grocery');
add(
  'rice',
  'bag',
  'paper',
  [0.42, 0.15, 0.62],
  11,
  { s: 'bag', c: ['#efe9da', '#a3241c'], b: 'Lotus Field', t: 'JASMINE RICE', f: 'grain' },
  'grocery sack',
);
add(
  'flour',
  'bag',
  'paper',
  [0.4, 0.14, 0.56],
  10,
  { s: 'bag', c: ['#f3efe4', '#1e4c8a'], b: 'Golden Mill', t: 'ALL PURPOSE FLOUR', f: 'grain' },
  'grocery sack',
);
add(
  'sugar',
  'bag',
  'paper',
  [0.36, 0.13, 0.5],
  9,
  { s: 'bag', c: ['#fafafa', '#d0407a'], b: 'KINGSLAND', t: 'CANE SUGAR', f: 'grain' },
  'grocery sack',
);
add(
  'water40',
  'pack',
  'water',
  [0.41, 0.22, 0.27],
  8.5,
  { s: 'pack', c: ['#2f7fc4', '#ffffff'], b: 'KINGSLAND', t: 'PURIFIED WATER', f: 'drop' },
  'drink',
);
add(
  'sparkling',
  'pack',
  'water',
  [0.4, 0.21, 0.27],
  8.0,
  { s: 'pack', c: ['#3f9e63', '#ffffff'], b: 'Glacier Bay', t: 'SPARKLING LIME', f: 'drop' },
  'drink',
);
add(
  'cola',
  'box',
  'canned',
  [0.4, 0.13, 0.27],
  9.0,
  { s: 'carton', c: ['#b3121b', '#ffffff'], b: 'FIZZTOWN', t: 'COLA', f: 'splash', sub: '36 CANS' },
  'drink heavy',
);
add(
  'lemonade',
  'box',
  'canned',
  [0.4, 0.13, 0.27],
  9.0,
  { s: 'carton', c: ['#f0d02c', '#1d6c36'], b: 'FIZZTOWN', t: 'LEMON LIME', f: 'splash', sub: '36 CANS' },
  'drink heavy',
);
add(
  'energy',
  'box',
  'canned',
  [0.4, 0.17, 0.27],
  7.5,
  { s: 'carton', c: ['#14181c', '#62d62f'], b: 'VOLTEK', t: 'ENERGY', f: 'bolt', sub: '24 CANS' },
  'drink heavy',
);
add(
  'wine',
  'box',
  'alcohol',
  [0.34, 0.32, 0.26],
  9.0,
  { s: 'tray', u: 'bottle', n: 5, c: ['#4d1020', '#e8d7a8'], tr: '#ab8f5c', b: 'Château Orval', t: 'RED BLEND', f: 'none' },
  'liquor',
);
add(
  'vodka',
  'box',
  'alcohol',
  [0.34, 0.31, 0.26],
  9.5,
  { s: 'tray', u: 'bottle', n: 4, c: ['#b9cbd8', '#1a3d6d'], tr: '#1a3d6d', b: 'NORTHWIND', t: 'VODKA', f: 'none' },
  'liquor',
);
// --- home & paper --------------------------------------------------------------------------------
add(
  'towels',
  'rolls',
  'paper',
  [0.6, 0.29, 0.41],
  2.8,
  { s: 'wrap', c: ['#e7f0f6', '#1f5fa8'], b: 'KINGSLAND', t: 'PAPER TOWELS', f: 'roll' },
  'paper',
);
add(
  'bathtissue',
  'rolls',
  'paper',
  [0.52, 0.33, 0.42],
  4.0,
  { s: 'wrap', c: ['#f0e9f6', '#6a3f9a'], b: 'Cloudsoft', t: 'BATH TISSUE', f: 'roll' },
  'paper',
);
add(
  'detergent',
  'jug',
  'plastic',
  [0.25, 0.31, 0.17],
  5.6,
  { s: 'jug', c: ['#e2641a', '#ffffff'], b: 'BrightHome', t: 'LAUNDRY', f: 'splash' },
  'home',
);
add(
  'bluedeterg',
  'jug',
  'plastic',
  [0.25, 0.31, 0.17],
  5.6,
  { s: 'jug', c: ['#1c5db0', '#ffffff'], b: 'KINGSLAND', t: 'FREE & CLEAR', f: 'splash' },
  'home',
);
add(
  'dishpods',
  'tub',
  'plastic',
  [0.24, 0.22, 0.24],
  1.9,
  { s: 'tub', c: ['#2a9ec2', '#ffffff'], b: 'BrightHome', t: 'DISH PODS', f: 'drop' },
  'home',
);
add(
  'trashbags',
  'box',
  'plastic',
  [0.3, 0.2, 0.24],
  3.4,
  { s: 'carton', c: ['#23282d', '#f2c21b'], b: 'IRONSACK', t: 'TRASH BAGS', f: 'none', sub: '200 COUNT' },
  'home',
);
add(
  'storage',
  'box',
  'plastic',
  [0.62, 0.36, 0.44],
  2.2,
  { s: 'carton', c: ['#d9dfe2', '#b61f1f'], b: 'PrimeNest', t: 'STORAGE BINS', f: 'none', sub: 'SET OF 4' },
  'home big',
);
add(
  'vitamins',
  'tub',
  'plastic',
  [0.2, 0.24, 0.2],
  1.4,
  { s: 'tub', c: ['#e8e2cf', '#2d6a3e'], b: 'KINGSLAND', t: 'VITAMIN D3', f: 'pill' },
  'home small',
);
add(
  'protein',
  'tub',
  'plastic',
  [0.23, 0.28, 0.23],
  2.9,
  { s: 'tub', c: ['#17191d', '#d9a928'], b: 'IRONCLAD', t: 'WHEY PROTEIN', f: 'none' },
  'home',
);
add(
  'diapers',
  'box',
  'paper',
  [0.52, 0.3, 0.36],
  5.2,
  { s: 'carton', c: ['#a8d5ea', '#26548f'], b: 'Cloudsoft', t: 'DIAPERS', f: 'none', sub: 'SIZE 4 · 192 CT' },
  'paper big',
);
add(
  'dogfood',
  'bag',
  'paper',
  [0.44, 0.17, 0.72],
  14,
  { s: 'bag', c: ['#7a1f24', '#f0d9a0'], b: 'PAWSOME', t: 'CHICKEN & RICE', f: 'paw' },
  'home sack',
);
add(
  'batteries',
  'box',
  'electronics',
  [0.29, 0.16, 0.19],
  3.5,
  { s: 'carton', c: ['#1b1b1b', '#c97f2c'], b: 'VOLTEK', t: 'AA BATTERIES', f: 'bolt', sub: '48 PACK' },
  'home small',
);
add(
  'candle',
  'box',
  'glassfood',
  [0.3, 0.18, 0.2],
  3.2,
  { s: 'tray', u: 'jar', n: 4, c: ['#8f2f3c', '#f6e8d8'], tr: '#ece2d4', b: 'Hearthside', t: 'CINNAMON CANDLE', f: 'none' },
  'home seasonal',
);
// --- hard goods ----------------------------------------------------------------------------------
add('tv65', 'box', 'electronics', [1.3, 0.8, 0.19], 27, { s: 'tvbox', c: ['#101319', '#3aa0ff'], b: 'LUMA', t: '65" QLED 4K' }, 'tech tv');
add('tv55', 'box', 'electronics', [1.22, 0.74, 0.17], 19, { s: 'tvbox', c: ['#f2f4f6', '#c21f2e'], b: 'VISTRON', t: '55" ULTRA HD' }, 'tech tv');
add(
  'laptop',
  'box',
  'electronics',
  [0.46, 0.3, 0.1],
  2.9,
  { s: 'carton', c: ['#e9edf0', '#30363c'], b: 'LUMA', t: 'BOOK 14', f: 'screen', sub: '16GB · 1TB' },
  'tech small',
);
add(
  'microwave',
  'box',
  'electronics',
  [0.58, 0.36, 0.46],
  15,
  { s: 'kraft', c: ['#b98f5e', '#2a2016'], b: 'HearthTech', t: 'MICROWAVE OVEN' },
  'hard big',
);
add(
  'vacuum',
  'box',
  'electronics',
  [0.4, 0.72, 0.34],
  9,
  { s: 'carton', c: ['#5a2d86', '#ffffff'], b: 'CYCLONIQ', t: 'STICK VACUUM', f: 'none', sub: 'CORDLESS' },
  'hard big',
);
add(
  'cookware',
  'box',
  'steelsoft',
  [0.6, 0.32, 0.36],
  11,
  { s: 'carton', c: ['#2b2b2e', '#c8a15a'], b: 'Forgemark', t: 'COOKWARE SET', f: 'pan', sub: '12 PIECE' },
  'hard',
);
add(
  'toolset',
  'box',
  'steelsoft',
  [0.5, 0.16, 0.36],
  12,
  { s: 'carton', c: ['#c41e24', '#f5f5f5'], b: 'GRIPFORGE', t: 'SOCKET SET', f: 'none', sub: '270 PIECE' },
  'hard',
);
add(
  'chairbox',
  'box',
  'cardboard',
  [0.78, 0.64, 0.4],
  16,
  { s: 'kraft', c: ['#b28856', '#22303c'], b: 'PrimeNest', t: 'OFFICE CHAIR' },
  'hard big over',
);
add('kraftA', 'box', 'cardboard', [0.58, 0.38, 0.39], 8, { s: 'kraft', c: ['#b78d5b', '#3a2a1a'], b: 'KINGSLAND', t: 'CASE GOODS' }, 'over');
add('kraftB', 'box', 'cardboard', [0.39, 0.29, 0.39], 6, { s: 'kraft', c: ['#a97f4e', '#8c1d18'], b: 'Harvest Peak', t: 'KEEP DRY' }, 'over');
add('whitecase', 'box', 'cardboard', [0.58, 0.38, 0.39], 7, { s: 'kraft', c: ['#dcdad2', '#1d4d8c'], b: 'BrightHome', t: 'THIS SIDE UP' }, 'over');
add('bluecase', 'box', 'cardboard', [0.58, 0.33, 0.39], 7, { s: 'kraft', c: ['#3e6f9f', '#ffffff'], b: 'Tidewater', t: 'BULK CASE' }, 'over');
add(
  'toybox',
  'box',
  'plastic',
  [0.48, 0.38, 0.14],
  1.8,
  { s: 'carton', c: ['#f4c51d', '#d3242b'], b: 'BLOCKO', t: 'CITY BUILDER', f: 'blocks', sub: '1,240 PCS' },
  'toy seasonal',
);
add(
  'plushbox',
  'box',
  'textile',
  [0.4, 0.5, 0.3],
  1.6,
  { s: 'carton', c: ['#ef8fb4', '#ffffff'], b: 'Snugglepals', t: 'JUMBO BEAR', f: 'bear', sub: '' },
  'toy seasonal',
);
add('tire', 'tire', 'rubber', [0.66, 0.22, 0.66], 11, { s: 'tire', c: ['#16171a', '#9aa0a6'], b: 'ROADHAWK', t: 'ALL SEASON 225/60' }, 'tire');
// --- apparel, books, tables ----------------------------------------------------------------------
add('jeans', 'cloth', 'textile', [0.3, 0.055, 0.34], 0.7, { s: 'cloth', c: ['#2c4163', '#22334f'], b: '', t: '' }, 'cloth');
add('teegrey', 'cloth', 'textile', [0.29, 0.045, 0.33], 0.35, { s: 'cloth', c: ['#8b8f94', '#7b7f85'], b: '', t: '' }, 'cloth');
add('fleece', 'cloth', 'textile', [0.31, 0.075, 0.35], 0.6, { s: 'cloth', c: ['#7c2230', '#651a27'], b: '', t: '' }, 'cloth');
add('whitetee', 'cloth', 'textile', [0.29, 0.045, 0.33], 0.35, { s: 'cloth', c: ['#e8e6e1', '#d8d5ce'], b: '', t: '' }, 'cloth');
add('oliveknit', 'cloth', 'textile', [0.31, 0.07, 0.35], 0.5, { s: 'cloth', c: ['#59603d', '#494f31'], b: '', t: '' }, 'cloth');
add('books', 'box', 'paper', [0.17, 0.035, 0.24], 0.7, { s: 'book', c: ['#1a3a52', '#f0c05a'], b: 'E. MARLOWE', t: 'THE LAST LANTERN' }, 'book');
add('booksred', 'box', 'paper', [0.17, 0.042, 0.24], 0.8, { s: 'book', c: ['#8f1c1c', '#ffffff'], b: 'KITCHEN PRESS', t: 'SUNDAY SUPPERS' }, 'book');
// --- cold chain ------------------------------------------------------------------------------------
add(
  'pizza',
  'box',
  'frozen',
  [0.33, 0.11, 0.33],
  2.4,
  { s: 'carton', c: ['#b51d1d', '#ffe9a8'], b: 'Bellafonte', t: 'PEPPERONI PIZZA', f: 'pizza', sub: '4 PACK' },
  'frozen',
);
add(
  'icecream',
  'box',
  'frozen',
  [0.29, 0.2, 0.19],
  3.1,
  { s: 'carton', c: ['#d8ecf5', '#8d3b6a'], b: 'Maple Ridge', t: 'VANILLA BARS', f: 'berry', sub: '18 COUNT' },
  'frozen',
);
add(
  'frozveg',
  'bag',
  'frozen',
  [0.28, 0.09, 0.34],
  2.2,
  { s: 'bag', c: ['#1d7a3c', '#ffffff'], b: 'Harvest Peak', t: 'STIR FRY', f: 'leaf' },
  'frozen',
);
add(
  'nuggets',
  'bag',
  'frozen',
  [0.3, 0.11, 0.38],
  2.4,
  { s: 'bag', c: ['#f0b01d', '#a5161b'], b: 'Red Barn', t: 'CHICKEN NUGGETS', f: 'nugget' },
  'frozen',
);
add('milk', 'jug', 'water', [0.16, 0.27, 0.16], 3.9, { s: 'jug', c: ['#f4f6f8', '#1b57a6'], b: 'Maple Ridge', t: '2% MILK', f: 'none' }, 'dairy');
add(
  'juice',
  'jug',
  'water',
  [0.16, 0.27, 0.16],
  3.9,
  { s: 'jug', c: ['#f3921c', '#ffffff'], b: 'Sunnydale', t: 'ORANGE JUICE', f: 'orange' },
  'dairy',
);
add(
  'eggs',
  'box',
  'frozen',
  [0.3, 0.14, 0.3],
  3.4,
  { s: 'carton', c: ['#efe8d8', '#3b6e3b'], b: 'Red Barn', t: 'LARGE EGGS', f: 'egg', sub: '5 DOZEN' },
  'dairy',
);
add(
  'cheese',
  'box',
  'meat',
  [0.28, 0.08, 0.16],
  1.8,
  { s: 'carton', c: ['#f0a322', '#ffffff'], b: 'KINGSLAND', t: 'SHARP CHEDDAR', f: 'cheese', sub: '2.5 LB' },
  'dairy fresh',
);
add('steak', 'box', 'meat', [0.3, 0.055, 0.22], 2.0, { s: 'meat', c: ['#a3242a', '#ffffff'], b: 'KINGSLAND', t: 'CHOICE STRIP STEAK' }, 'fresh');
add('chicken', 'box', 'meat', [0.3, 0.065, 0.22], 2.6, { s: 'meat', c: ['#e9b79c', '#ffffff'], b: 'Red Barn', t: 'CHICKEN BREAST' }, 'fresh');
add('salmon', 'box', 'meat', [0.36, 0.05, 0.2], 1.4, { s: 'meat', c: ['#ef7f55', '#ffffff'], b: 'Tidewater', t: 'ATLANTIC SALMON' }, 'fresh');
add(
  'muffins',
  'box',
  'snack',
  [0.34, 0.11, 0.25],
  1.6,
  { s: 'bakery', c: ['#a5672f', '#ffffff'], b: 'KINGSLAND', t: 'BLUEBERRY MUFFINS', f: 'muffin' },
  'bakery',
);
add(
  'bread',
  'bag',
  'snack',
  [0.15, 0.13, 0.36],
  0.9,
  { s: 'bag', c: ['#c98a45', '#7a1f16'], b: 'Hearthside', t: 'COUNTRY LOAF', f: 'grain' },
  'bakery',
);
add(
  'produce',
  'box',
  'cardboard',
  [0.49, 0.19, 0.39],
  9,
  { s: 'produce', c: ['#c8302a', '#2e6b2a'], b: 'Orchard & Oak', t: 'GALA APPLES' },
  'produce',
);
add('oranges', 'box', 'cardboard', [0.49, 0.19, 0.39], 9, { s: 'produce', c: ['#f08a1d', '#1d4d8c'], b: 'Sunnydale', t: 'NAVEL ORANGES' }, 'produce');
// --- seasonal ---------------------------------------------------------------------------------------
add(
  'treebox',
  'box',
  'plastic',
  [1.1, 0.5, 0.42],
  26,
  { s: 'treebox', c: ['#a97f52', '#1c5a33'], b: 'Evergreen Lane', t: "7.5' PRE-LIT TREE" },
  'seasonal big',
);
add(
  'giftwrap',
  'box',
  'paper',
  [0.42, 0.28, 0.3],
  3.0,
  { s: 'carton', c: ['#b0141f', '#f5e3b0'], b: 'Evergreen Lane', t: 'GIFT WRAP', f: 'star', sub: '180 SQ FT' },
  'seasonal',
);
add(
  'ornaments',
  'box',
  'plastic',
  [0.38, 0.3, 0.28],
  2.1,
  { s: 'carton', c: ['#113f2b', '#e9c55b'], b: 'Evergreen Lane', t: 'ORNAMENTS', f: 'ball', sub: '52 PIECE' },
  'seasonal',
);
add(
  'nutcrack',
  'box',
  'wood',
  [0.24, 0.62, 0.2],
  3.4,
  { s: 'carton', c: ['#5c1016', '#f0d58a'], b: 'Evergreen Lane', t: 'NUTCRACKER', f: 'star', sub: '24 INCH' },
  'seasonal',
);
export const PRODUCTS = P;
