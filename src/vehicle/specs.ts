export type Drive = 'RWD' | 'FWD' | 'AWD';
export type BodyId = 'muscle' | 'sport' | 'classic' | 'pickup' | 'suv' | 'hatch' | 'lux' | 'van' | 'box';

/** Exterior dimensions in metres. Shared by physics, crush zones and the body generator. */
export interface Dims {
  L: number; W: number; H: number; WB: number; FO: number; track: number;
  R: number; tireW: number; rim: number; clear: number; belt: number; hood: number; deck: number;
}
export interface EngineSpec {
  cyl: number; layout: 'V8X' | 'V8' | 'I4' | 'I6' | 'V6' | 'V12'; idle: number; redline: number;
  /** [rpm, Nm] */
  curve: [number, number][]; inertia: number; boost?: 'turbo' | 'super';
}
export interface VehicleSpec {
  id: string; name: string; klass: string; blurb: string; body: BodyId; dims: Dims;
  mass: number; cgH: number; cgZ: number; drive: Drive; awdRear: number; engine: EngineSpec;
  gears: number[]; final: number; reverse: number; shiftTime: number; lsd: number;
  mu: number; muRear: number; brakeG: number; brakeBias: number;
  freqF: number; freqR: number; damp: number; arbF: number; arbR: number; travel: number; droop: number;
  steerMax: number; cdA: number; lift: number; stiff: number;
  police?: 'patrol' | 'suv' | 'unmarked'; paint: string[]; player?: boolean;
}

const v8: EngineSpec = { cyl: 8, layout: 'V8X', idle: 750, redline: 6400, inertia: 0.24, curve: [[600, 330], [1500, 470], [2500, 560], [3800, 620], [4600, 625], [5600, 570], [6400, 470], [7000, 300]] };
const i6t: EngineSpec = { cyl: 6, layout: 'I6', idle: 780, redline: 7000, inertia: 0.17, boost: 'turbo', curve: [[600, 240], [1500, 420], [2200, 600], [3500, 640], [5000, 630], [6000, 570], [7000, 470], [7400, 280]] };
const v8old: EngineSpec = { cyl: 8, layout: 'V8X', idle: 620, redline: 5000, inertia: 0.28, curve: [[500, 320], [1500, 400], [2400, 425], [3200, 410], [4200, 345], [5000, 250], [5400, 120]] };
const v8truck: EngineSpec = { cyl: 8, layout: 'V8X', idle: 650, redline: 5800, inertia: 0.27, curve: [[600, 370], [1500, 480], [2800, 540], [4100, 555], [5000, 510], [5800, 420], [6200, 200]] };
const v8sc: EngineSpec = { cyl: 8, layout: 'V8X', idle: 700, redline: 6200, inertia: 0.25, boost: 'super', curve: [[600, 480], [1500, 680], [2500, 800], [4000, 860], [4800, 850], [6000, 740], [6400, 420]] };
const i4t: EngineSpec = { cyl: 4, layout: 'I4', idle: 820, redline: 6800, inertia: 0.13, boost: 'turbo', curve: [[600, 130], [1500, 280], [2000, 370], [3500, 390], [5000, 375], [6200, 320], [6800, 260], [7200, 120]] };
const v12: EngineSpec = { cyl: 12, layout: 'V12', idle: 600, redline: 6500, inertia: 0.28, boost: 'turbo', curve: [[500, 380], [1400, 720], [2200, 850], [4500, 860], [5500, 780], [6500, 600], [6800, 300]] };
const v6: EngineSpec = { cyl: 6, layout: 'V6', idle: 700, redline: 6500, inertia: 0.18, curve: [[600, 210], [1500, 290], [2800, 350], [4200, 375], [5400, 360], [6500, 300], [6900, 150]] };
const i4: EngineSpec = { cyl: 4, layout: 'I4', idle: 750, redline: 6400, inertia: 0.13, curve: [[600, 120], [1500, 165], [3000, 205], [4300, 215], [5500, 195], [6400, 160], [6800, 80]] };
const dsl: EngineSpec = { cyl: 6, layout: 'I6', idle: 600, redline: 3400, inertia: 0.5, boost: 'turbo', curve: [[500, 420], [1200, 700], [1800, 780], [2600, 720], [3400, 520], [3700, 200]] };

const base = {
  awdRear: 1, shiftTime: 0.28, lsd: 0.25, mu: 1.02, muRear: 1.04, brakeG: 1.15, brakeBias: 0.63, freqF: 1.5, freqR: 1.65,
  damp: 0.42, arbF: 26000, arbR: 16000, travel: 0.1, droop: 0.12, steerMax: 36, lift: 0.05, stiff: 1, reverse: 3.2,
};
const S = (s: Partial<VehicleSpec> & Pick<VehicleSpec, 'id' | 'name' | 'klass' | 'blurb' | 'body' | 'dims' | 'mass' | 'cgH' | 'cgZ' | 'drive' | 'engine' | 'gears' | 'final' | 'cdA' | 'paint'>): VehicleSpec => ({ ...base, ...s });

export const SPECS: Record<string, VehicleSpec> = {};
const add = (s: VehicleSpec) => { SPECS[s.id] = s; return s; };

add(S({
  id: 'vandal', name: 'Brannock Vandal 440', klass: 'American muscle coupe', player: true, body: 'muscle',
  blurb: 'Six litres of pushrod torque over a live rear end. Fast in a line, a handful everywhere else.',
  dims: { L: 4.86, W: 1.93, H: 1.36, WB: 2.76, FO: 0.95, track: 1.62, R: 0.345, tireW: 0.265, rim: 0.248, clear: 0.15, belt: 0.93, hood: 0.94, deck: 0.98 },
  mass: 1740, cgH: 0.49, cgZ: 0.1, drive: 'RWD', engine: v8, gears: [3.2, 2.1, 1.48, 1.14, 0.87, 0.68], final: 3.73, cdA: 0.78,
  mu: 1.0, muRear: 1.1, lsd: 0.45, freqF: 1.5, freqR: 1.55, damp: 0.38, arbF: 27000, arbR: 15000,
  paint: ['#8c1414', '#14171c', '#c8ccd0', '#1d3d73', '#d08a12', '#23402b'],
}));
add(S({
  id: 'rs5', name: 'Kessler RS Quattra', klass: 'Modern sports sedan', player: true, body: 'sport',
  blurb: 'Twin-turbo six, all four wheels driven. Composed, quick, forgiving until it isn’t.',
  dims: { L: 4.78, W: 1.89, H: 1.42, WB: 2.85, FO: 0.86, track: 1.61, R: 0.342, tireW: 0.265, rim: 0.255, clear: 0.13, belt: 0.94, hood: 0.93, deck: 1.07 },
  mass: 1790, cgH: 0.48, cgZ: 0.06, drive: 'AWD', awdRear: 0.62, engine: i6t, gears: [4.7, 3.13, 2.1, 1.67, 1.29, 1.0, 0.84, 0.67], final: 2.95, cdA: 0.66,
  mu: 1.12, muRear: 1.13, shiftTime: 0.13, lsd: 0.4, freqF: 1.75, freqR: 1.9, damp: 0.5, arbF: 34000, arbR: 24000, brakeG: 1.3,
  paint: ['#5b6570', '#0f1419', '#e4e6e8', '#0f3a5f', '#7a1218', '#3c4a3e'],
}));
add(S({
  id: 'regent', name: 'Marlowe Regent', klass: 'Older rear-drive sedan', player: true, body: 'classic',
  blurb: 'Body-on-frame, bench seats, soft as a sofa. It rolls, it wallows, it takes a beating.',
  dims: { L: 5.36, W: 1.98, H: 1.47, WB: 2.91, FO: 1.12, track: 1.6, R: 0.345, tireW: 0.225, rim: 0.21, clear: 0.17, belt: 0.98, hood: 0.99, deck: 1.02 },
  mass: 1870, cgH: 0.56, cgZ: 0.12, drive: 'RWD', engine: v8old, gears: [2.84, 1.55, 1.0, 0.7], final: 3.27, cdA: 0.86, shiftTime: 0.42, lsd: 0.12,
  mu: 0.92, muRear: 0.93, freqF: 1.15, freqR: 1.2, damp: 0.3, arbF: 14000, arbR: 5000, travel: 0.13, droop: 0.14, brakeG: 0.98, stiff: 1.25,
  paint: ['#5a1e22', '#22262b', '#c9c2ae', '#35506b', '#dad9d4', '#3d4a35'],
}));
add(S({
  id: 'hauler', name: 'Stroud Hauler 1500', klass: 'Pickup truck', player: true, body: 'pickup',
  blurb: 'Tall, heavy up front and light out back. Shoves obstacles aside, hates corners.',
  dims: { L: 5.88, W: 2.05, H: 1.92, WB: 3.68, FO: 0.98, track: 1.72, R: 0.405, tireW: 0.275, rim: 0.235, clear: 0.25, belt: 1.26, hood: 1.26, deck: 1.28 },
  mass: 2320, cgH: 0.72, cgZ: 0.32, drive: 'RWD', engine: v8truck, gears: [4.03, 2.36, 1.53, 1.15, 0.85, 0.67], final: 3.55, cdA: 1.2, lsd: 0.3,
  mu: 0.9, muRear: 0.88, freqF: 1.35, freqR: 1.75, damp: 0.36, arbF: 26000, arbR: 9000, travel: 0.14, droop: 0.16, brakeG: 0.95, steerMax: 37, stiff: 1.35,
  paint: ['#dcdedd', '#7b1a17', '#1b2026', '#28496e', '#6f6a5d', '#3e4d3a'],
}));
add(S({
  id: 'titan', name: 'Varga Titan S', klass: 'Performance SUV', player: true, body: 'suv',
  blurb: 'Two and a half supercharged tonnes. Launches like a missile, stops like a building.',
  dims: { L: 4.92, W: 2.0, H: 1.76, WB: 2.92, FO: 0.92, track: 1.69, R: 0.385, tireW: 0.295, rim: 0.28, clear: 0.2, belt: 1.17, hood: 1.15, deck: 1.2 },
  mass: 2420, cgH: 0.68, cgZ: 0.1, drive: 'AWD', awdRear: 0.6, engine: v8sc, gears: [4.71, 3.14, 2.1, 1.67, 1.29, 1.0, 0.84, 0.67], final: 3.1, cdA: 1.02, shiftTime: 0.16, lsd: 0.4,
  mu: 1.04, muRear: 1.05, freqF: 1.6, freqR: 1.75, damp: 0.46, arbF: 46000, arbR: 34000, travel: 0.12, brakeG: 1.2, stiff: 1.2,
  paint: ['#1a1c20', '#d5d7da', '#51555a', '#6b1015', '#1f3550', '#7c7468'],
}));
add(S({
  id: 'nimbus', name: 'Nimbus GT-i', klass: 'Compact hatchback', player: true, body: 'hatch',
  blurb: 'Light, short, front-driven. Threads gaps nobody else fits, loses every shoving match.',
  dims: { L: 4.26, W: 1.79, H: 1.46, WB: 2.63, FO: 0.85, track: 1.54, R: 0.318, tireW: 0.225, rim: 0.236, clear: 0.13, belt: 0.95, hood: 0.94, deck: 1.0 },
  mass: 1380, cgH: 0.5, cgZ: 0.2, drive: 'FWD', awdRear: 0, engine: i4t, gears: [3.77, 2.09, 1.47, 1.1, 1.11, 0.92].sort((a, b) => b - a), final: 3.65, cdA: 0.67, shiftTime: 0.2, lsd: 0.3,
  mu: 1.05, muRear: 1.02, freqF: 1.7, freqR: 1.95, damp: 0.46, arbF: 20000, arbR: 24000, brakeG: 1.2,
  paint: ['#c21f1f', '#e8e9ea', '#17191d', '#2467a8', '#e3b410', '#5d6166'],
}));
add(S({
  id: 'imperial', name: 'Ashford Imperial V12', klass: 'Heavy luxury sedan', player: true, body: 'lux',
  blurb: 'Silent, enormous, relentless. You feel nothing until two tonnes decide to keep going straight.',
  dims: { L: 5.4, W: 1.95, H: 1.5, WB: 3.24, FO: 0.93, track: 1.65, R: 0.362, tireW: 0.255, rim: 0.265, clear: 0.15, belt: 1.0, hood: 1.0, deck: 1.1 },
  mass: 2290, cgH: 0.54, cgZ: 0.08, drive: 'RWD', engine: v12, gears: [4.7, 3.13, 2.1, 1.67, 1.29, 1.0, 0.84, 0.67], final: 2.8, cdA: 0.74, shiftTime: 0.22, lsd: 0.2,
  mu: 1.02, muRear: 1.04, freqF: 1.15, freqR: 1.2, damp: 0.5, arbF: 30000, arbR: 17000, travel: 0.12, brakeG: 1.12, stiff: 1.15,
  paint: ['#101216', '#23272e', '#c4c6c8', '#1e2b45', '#3a1518', '#8f8a7e'],
}));

// --- police -------------------------------------------------------------------------------------------------------
add(S({ ...SPECS.rs5, id: 'cop_sedan', name: 'Patrol Interceptor', klass: 'police', blurb: '', player: false, police: 'patrol', mass: 1900, engine: { ...i6t, curve: i6t.curve.map(([r, t]) => [r, t * 0.92]) as [number, number][] }, awdRear: 0.55, mu: 1.12, muRear: 1.13, stiff: 1.3, paint: ['#0e1013'] }));
add(S({ ...SPECS.titan, id: 'cop_suv', name: 'Highway Patrol SUV', klass: 'police', blurb: '', player: false, police: 'suv', mass: 2380, engine: { ...v8sc, boost: undefined, curve: v8sc.curve.map(([r, t]) => [r, t * 0.8]) as [number, number][] }, mu: 1.07, muRear: 1.08, stiff: 1.4, paint: ['#0e1013'] }));
add(S({ ...SPECS.vandal, id: 'cop_unmarked', name: 'Unmarked Unit', klass: 'police', blurb: '', player: false, police: 'unmarked', mass: 1780, mu: 1.09, muRear: 1.11, stiff: 1.25, paint: ['#15181c', '#34383d', '#20262e'] }));

// --- civilian traffic ---------------------------------------------------------------------------------------------
const civ = { player: false, klass: 'traffic', blurb: '' };
const civPaint = ['#d7d8d8', '#b9bcbf', '#1b1d20', '#2b2f35', '#6b7076', '#7a1b1c', '#1f3e63', '#3b4c5c', '#8a7f6c', '#2f4a3a', '#a8adb1', '#e9e9e6'];
add(S({ ...SPECS.nimbus, ...civ, id: 't_hatch', name: 'Nimbus', engine: i4, gears: [3.6, 2.05, 1.4, 1.03, 0.78], final: 3.9, mu: 0.95, muRear: 0.95, paint: civPaint }));
add(S({ ...SPECS.rs5, ...civ, id: 't_sedan', name: 'Kessler 320', engine: i4, mass: 1520, drive: 'FWD', gears: [4.1, 2.4, 1.6, 1.15, 0.85, 0.68], final: 3.6, mu: 0.96, muRear: 0.96, paint: civPaint }));
add(S({ ...SPECS.regent, ...civ, id: 't_classic', name: 'Regent', paint: civPaint }));
add(S({ ...SPECS.titan, ...civ, id: 't_suv', name: 'Varga Tourer', engine: v6, mass: 1980, mu: 0.94, muRear: 0.94, paint: civPaint }));
add(S({ ...SPECS.hauler, ...civ, id: 't_pickup', name: 'Hauler', paint: civPaint }));
add(S({ ...SPECS.imperial, ...civ, id: 't_lux', name: 'Imperial', engine: v6, mass: 2050, paint: ['#101216', '#23272e', '#c4c6c8', '#1e2b45'] }));
add(S({ ...SPECS.regent, ...civ, id: 't_taxi', name: 'City Cab', paint: ['#e0a710'] }));
add(S({
  ...SPECS.hauler, ...civ, id: 't_van', name: 'Dray Van', body: 'van', engine: v6, mass: 2250, cgH: 0.82, cgZ: 0.1,
  dims: { L: 5.4, W: 2.02, H: 2.35, WB: 3.4, FO: 0.95, track: 1.72, R: 0.35, tireW: 0.225, rim: 0.215, clear: 0.2, belt: 1.25, hood: 1.18, deck: 2.2 },
  paint: ['#e6e7e6', '#d7d8d8', '#b9bcbf', '#1f3e63', '#7a1b1c'],
}));
add(S({
  ...SPECS.hauler, ...civ, id: 't_box', name: 'Freightway 12', body: 'box', engine: dsl, mass: 5200, cgH: 1.15, cgZ: -0.3, gears: [6.5, 3.9, 2.4, 1.6, 1.15, 0.85], final: 4.1, mu: 0.82, muRear: 0.85, freqF: 1.5, freqR: 1.9, arbF: 70000, arbR: 90000, brakeG: 0.75, stiff: 1.9,
  dims: { L: 7.2, W: 2.3, H: 3.15, WB: 4.3, FO: 1.1, track: 1.92, R: 0.45, tireW: 0.28, rim: 0.28, clear: 0.32, belt: 1.55, hood: 1.5, deck: 3.1 },
  paint: ['#e8e9e8', '#dedfdd', '#c8bfa6'],
}));

export const PLAYER_CARS = Object.values(SPECS).filter(s => s.player);
export const TRAFFIC_MIX: [string, number][] = [['t_sedan', 5], ['t_hatch', 4], ['t_suv', 4], ['t_classic', 2], ['t_pickup', 2.4], ['t_lux', 1.2], ['t_taxi', 2], ['t_van', 1.6], ['t_box', 1.1]];
export function pickTraffic(r: number) {
  const tot = TRAFFIC_MIX.reduce((a, b) => a + b[1], 0);
  let k = r * tot; for (const [id, w] of TRAFFIC_MIX) if ((k -= w) <= 0) return SPECS[id];
  return SPECS.t_sedan;
}
export const peakTorque = (s: VehicleSpec) => Math.max(...s.engine.curve.map(c => c[1]));
export const horsepower = (s: VehicleSpec) => Math.round(Math.max(...s.engine.curve.map(([r, t]) => (r * t) / 7127)));
