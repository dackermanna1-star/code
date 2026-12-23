import skies from './skies.json';

/** Times of day. Shared by the renderer, the light baker and the light tracer. */
export interface TimeOfDay {
  id: string; name: string; sky: string;
  /** Direction to the sun or moon in the castle's frame: azimuth from +x towards +z and elevation, degrees. */
  az: number; el: number; sun: [number, number, number]; skyGain: number; exposure: number;
  /** Fog density at the ground (1/m) and its tint. */
  fog: number; fogTint: [number, number, number];
  /** Lamp strength relative to daylight exposure. */
  torch: number;
}
export const TIMES: readonly TimeOfDay[] = [
  { id: 'golden', name: 'Golden hour', sky: 'golden', az: 128, el: 21, sun: [9.5, 6.4, 3.5], skyGain: 0.9, exposure: 1.0, fog: 0.006, fogTint: [1, 0.93, 0.84], torch: 1 },
  { id: 'noon', name: 'Midday', sky: 'noon', az: 118, el: 47, sun: [13, 12.2, 10.6], skyGain: 0.9, exposure: 0.8, fog: 0.003, fogTint: [0.95, 0.98, 1], torch: 1 },
  { id: 'overcast', name: 'Overcast', sky: 'overcast', az: 120, el: 40, sun: [0, 0, 0], skyGain: 1.1, exposure: 1.1, fog: 0.012, fogTint: [0.95, 0.98, 1], torch: 1 },
  { id: 'dusk', name: 'Dusk', sky: 'dusk', az: 150, el: 9, sun: [1.6, 0.62, 0.2], skyGain: 0.7, exposure: 2.4, fog: 0.012, fogTint: [0.9, 0.9, 1], torch: 0.8 },
  { id: 'night', name: 'Moonlight', sky: 'night', az: 60, el: 38, sun: [0.16, 0.2, 0.28], skyGain: 0.022, exposure: 5, fog: 0.01, fogTint: [0.8, 0.9, 1], torch: 0.55 },
];

export interface Atmosphere {
  /** Panorama mapping: gain, elevation warp, rotation in turns. */
  gain: number; warp: number; rot: number;
  /** 32 x 16 rgb radiance table, zenith row first. */
  table: Float32Array;
  horizon: [number, number, number]; sunDir: [number, number, number]; sun: [number, number, number];
}

export function atmosphere(t: TimeOfDay): Atmosphere {
  const s = skies.find((k) => k.id === t.sky)!, table = new Float32Array(s.table as number[]), az = (t.az * Math.PI) / 180, el = (t.el * Math.PI) / 180, d = s.sunDir as [number, number, number], lit = t.sun[0] > 0;
  const horizon: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < 32; i++) for (let c = 0; c < 3; c++) horizon[c]! += (table[(15 * 32 + i) * 3 + c]! / 32) * t.skyGain * 0.55;
  return {
    gain: t.skyGain,
    // Rotate and warp the panorama so its sun sits where the castle wants it.
    warp: lit ? Math.log(Math.acos(d[1]) / (Math.PI / 2)) / Math.log(1 - t.el / 90) : 1,
    rot: lit ? (Math.atan2(d[2], d[0]) - az) / (2 * Math.PI) : 0,
    table, horizon, sun: t.sun, sunDir: [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)],
  };
}
