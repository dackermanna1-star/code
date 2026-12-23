import * as THREE from 'three';
import { Rng } from '../shared/rng';
import {
  AVE_A,
  AVE_B,
  AVE_C,
  DRY,
  MAIN,
  NORTH,
  quay,
  shore,
  SOUTH,
  STREET,
  WALK,
  type Isle,
  type Town,
} from '../world/penthouse/miami';

/** Square of ground a painted map covers: corner and size in metres. */
export interface Sheet {
  x: number;
  z: number;
  size: number;
}
export const NEAR: Sheet = { x: -512, z: -420, size: 1024 },
  WIDE: Sheet = { x: -4500, z: -2200, size: 8192 };

type Ctx = CanvasRenderingContext2D;
const ctx = (n: number): Ctx => {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return c.getContext('2d', { alpha: false })!;
};
const TAU = Math.PI * 2;

/** The land seen from above. Mask: red = dry land, green = glows in its own colour at night, blue = street lamps. */
export function paint(t: Town, s: Sheet, n: number): { colour: THREE.Texture; mask: THREE.Texture } {
  const g = ctx(n),
    m = ctx(n),
    k = n / s.size,
    fine = k > 1,
    r = new Rng(77);
  for (const c of [g, m]) c.setTransform(k, 0, 0, k, -s.x * k, -s.z * k);
  const both = (land: string, f: (c: Ctx) => void, colour: string): void => {
    g.fillStyle = g.strokeStyle = colour;
    m.fillStyle = m.strokeStyle = land;
    f(g);
    f(m);
  };
  const LAND = '#ff0000',
    SEA = '#000000';
  const x0 = s.x - 50,
    x1 = s.x + s.size + 50,
    z0 = s.z - 50,
    z1 = s.z + s.size + 50;

  // Water: bright over the sand, deeper outside.
  m.fillStyle = SEA;
  m.fillRect(x0, z0, x1 - x0, z1 - z0);
  const ocean = g.createLinearGradient(0, -140, 0, -2200);
  for (const [d, c] of [
    [0, '#a5ded2'],
    [0.012, '#6fcfc8'],
    [0.035, '#3db3bb'],
    [0.08, '#2196a8'],
    [0.16, '#167a96'],
    [0.35, '#115b7e'],
    [1, '#0c4163'],
  ] as const)
    ocean.addColorStop(d, c);
  g.fillStyle = ocean;
  g.fillRect(x0, z0, x1 - x0, -100 - z0);
  const bay = g.createLinearGradient(0, 330, 0, MAIN + 100);
  for (const [d, c] of [
    [0, '#5aa79f'],
    [0.03, '#3d918f'],
    [0.2, '#2a7c84'],
    [0.6, '#21707f'],
    [1, '#2f7c80'],
  ] as const)
    bay.addColorStop(d, c);
  g.fillStyle = bay;
  g.fillRect(x0, -100, x1 - x0, z1 + 100);
  for (const [d, a] of [
    [16, 0.32],
    [34, 0.2],
  ] as const) {
    g.strokeStyle = `rgba(190,232,214,${a})`;
    g.lineWidth = 9;
    g.beginPath();
    for (let x = x0; x <= x1; x += 6) g.lineTo(x, shore(x) - d - 5 * Math.sin(x / 41) - 4 * Math.sin(x / 17));
    g.stroke();
  }

  // Islands in the bay with their shallows.
  const isle = (c: Ctx, o: Isle, grow: number): void => {
    c.beginPath();
    c.ellipse(o.x, o.z, o.l + grow, o.w + grow, o.rot, 0, TAU);
    c.fill();
  };
  for (const [q, a] of [
    [70, 0.12],
    [42, 0.16],
    [20, 0.25],
  ] as const)
    for (const o of t.isles) {
      g.fillStyle = `rgba(150,214,196,${a})`;
      isle(g, o, q);
    }
  t.isles.forEach((o, i) => {
    both(LAND, (c) => isle(c, o, 0), i === 3 ? '#a09c92' : i > 10 ? '#cdbd92' : '#a7a38f');
    g.fillStyle = i === 3 ? '#8f8c84' : i > 10 ? '#3f5a2c' : '#4f6b37';
    isle(g, o, -(i > 10 ? 6 : 4));
    if (i !== 3 && i <= 10) {
      // Ring road
      g.strokeStyle = '#77756f';
      m.strokeStyle = 'rgb(255,0,70)';
      for (const c of [g, m]) {
        c.lineWidth = 6;
        c.beginPath();
        c.ellipse(o.x, o.z, o.l * 0.82, o.w * 0.3, o.rot, 0, TAU);
        c.stroke();
      }
    }
  });

  // The barrier island: sand first, then everything that lies on it.
  const strip = (c: Ctx, from: (x: number) => number, to: (x: number) => number): void => {
    c.beginPath();
    for (let x = NORTH; x <= SOUTH + 90; x += 6) c.lineTo(x, from(x));
    for (let x = SOUTH + 90; x >= NORTH; x -= 6) c.lineTo(x, to(x));
    c.fill();
  };
  both(LAND, (c) => strip(c, shore, quay), '#e3d3b0');
  g.fillStyle = 'rgba(150,120,80,0.35)';
  strip(
    g,
    (x) => shore(x) - 3,
    (x) => shore(x) + 5,
  );
  g.fillStyle = 'rgba(170,142,100,0.22)';
  strip(
    g,
    (x) => shore(x) - 3,
    (x) => shore(x) + 11,
  );
  if (fine) {
    // Trodden and raked sand.
    for (let i = 0; i < 5200; i++) {
      const x = r.range(x0, x1),
        z = r.range(shore(x) + 6, -DRY);
      g.fillStyle = r.next() < 0.5 ? 'rgba(255,248,225,0.25)' : 'rgba(140,110,75,0.16)';
      g.fillRect(x, z, r.range(0.5, 3), r.range(0.4, 1.2));
    }
    g.strokeStyle = 'rgba(150,120,80,0.28)';
    g.lineWidth = 0.7;
    for (const o of [27, 29, 40, 42]) {
      g.beginPath();
      for (let x = x0; x <= x1; x += 5) g.lineTo(x, shore(x) + o + 1.6 * Math.sin(x / 33 + o));
      g.stroke();
    }
  }
  const inland = (x: number): number => quay(x) - 1.5;
  g.fillStyle = '#75795f';
  strip(g, () => -DRY, inland);
  g.fillStyle = '#5d6f3d';
  strip(
    g,
    () => -DRY,
    () => -WALK - 2,
  );
  g.fillStyle = '#c9bca3';
  strip(
    g,
    () => -WALK - 3,
    () => -WALK + 4,
  );
  if (fine)
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r.next() < 0.6 ? 'rgba(56,78,34,0.6)' : 'rgba(205,190,140,0.5)';
      g.beginPath();
      g.arc(r.range(x0, x1), r.range(-DRY + 1, -WALK - 4), r.range(0.4, 1.6), 0, TAU);
      g.fill();
    }

  // Plots along the beach, blocks behind them.
  for (let i = Math.floor(NORTH / STREET); i <= 10; i++) {
    const x = i * STREET;
    if (x > x1 + 60 || x < x0 - 60) continue;
    g.fillStyle = i % 2 ? '#8b9070' : '#9a9683';
    g.fillRect(x - 57, -78, 114, 126);
    g.fillStyle = '#d2c7b1';
    g.fillRect(x - 44, -72, 88, 42);
    if (fine)
      for (let j = 0; j < 14; j++) {
        g.fillStyle = r.next() < 0.6 ? '#4f7030' : '#66823f';
        g.beginPath();
        g.ellipse(x + r.range(-52, 52), r.range(-74, 42), r.range(3, 11), r.range(2, 6), r.range(0, 3), 0, TAU);
        g.fill();
      }
    for (const [a, b] of [
      [72, 156],
      [182, 258],
    ] as const) {
      g.fillStyle = r.pick(['#8c897d', '#868a72', '#93907f']);
      g.fillRect(x + 7, a, STREET - 14, b - a);
      if (fine)
        for (let j = 0; j < 26; j++) {
          g.fillStyle = r.pick(['#5a7437', '#6d8347', '#a8a498', '#77766f']);
          g.fillRect(x + 8 + r.range(0, STREET - 26), a + r.range(0, b - a - 10), r.range(3, 12), r.range(3, 10));
        }
    }
    g.fillStyle = '#6f8349';
    g.fillRect(x + 7, 284, STREET - 14, 60);
  }

  // Mainland
  const coast = (x: number): number =>
    MAIN + 26 * Math.sin(x / 240) + 12 * Math.sin(x / 77) + (x > 2200 ? (x - 2200) * 0.5 : 0);
  if (z1 > MAIN) {
    both(
      LAND,
      (c) => {
        c.beginPath();
        c.moveTo(x0, z1);
        for (let x = x0; x <= x1; x += 12) c.lineTo(x, coast(x));
        c.lineTo(x1, z1);
        c.fill();
      },
      '#7c8069',
    );
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r.pick([
        'rgba(70,96,50,0.5)',
        'rgba(150,146,132,0.5)',
        'rgba(108,104,96,0.5)',
        'rgba(190,184,170,0.45)',
      ]);
      g.fillRect(r.range(x0, x1), r.range(MAIN + 50, z1), r.range(20, 80), r.range(20, 80));
    }
    g.strokeStyle = '#66655f';
    m.strokeStyle = 'rgb(255,0,110)';
    for (const c of [g, m]) {
      c.lineWidth = 11;
      c.beginPath();
      for (let x = -4300 - 46; x < x1; x += 92) {
        c.moveTo(x, coast(x) + 20);
        c.lineTo(x, z1);
      }
      for (let z = MAIN + 108; z < z1; z += 96) {
        c.moveTo(x0, z);
        c.lineTo(x1, z);
      }
      c.stroke();
    }
    // River mouth between the two hearts of the city.
    both(
      SEA,
      (c) => {
        c.lineWidth = 60;
        c.beginPath();
        c.moveTo(900, MAIN - 40);
        c.quadraticCurveTo(930, 3800, 700, 4300);
        c.lineTo(500, z1);
        c.stroke();
      },
      '#2b6f76',
    );
  }

  // Streets: pavement, asphalt, markings and the light of their lamps.
  for (const o of t.roads) {
    const line = (c: Ctx, w: number): void => {
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(...o.a);
      c.lineTo(...o.b);
      c.stroke();
    };
    both(LAND, (c) => line(c, o.w + (o.bridge ? 4 : 7)), o.bridge ? '#cfcabd' : '#b9b3a6');
    g.strokeStyle = '#4c4c50';
    line(g, o.w);
    m.strokeStyle = `rgb(255,0,${o.bridge ? 120 : 70})`;
    line(m, o.w + 2);
    if (fine) {
      g.strokeStyle = 'rgba(235,225,200,0.75)';
      g.setLineDash([3, 6]);
      line(g, 0.35);
      g.setLineDash([]);
      const d = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]),
        ux = (o.b[0] - o.a[0]) / d,
        uz = (o.b[1] - o.a[1]) / d;
      for (let q = 12; q < d; q += 26)
        for (const e of [-1, 1]) {
          const x = o.a[0] + ux * q - uz * e * (o.w / 2 + 1),
            z = o.a[1] + uz * q + ux * e * (o.w / 2 + 1);
          if (x < x0 || x > x1 || z < z0 || z > z1) continue;
          const l = m.createRadialGradient(x, z, 0, x, z, 10);
          l.addColorStop(0, 'rgba(255,0,255,0.75)');
          l.addColorStop(1, 'rgba(255,0,70,0)');
          m.fillStyle = l;
          m.fillRect(x - 10, z - 10, 20, 20);
        }
    }
  }
  if (fine)
    for (const z of [AVE_A, AVE_B]) {
      g.fillStyle = '#6b8245';
      for (let x = Math.floor(x0 / STREET) * STREET; x < x1; x += STREET) g.fillRect(x + 12, z - 1.4, STREET - 24, 2.8);
    }
  void AVE_C;

  // Our own garden: terraces in pale stone, lawns, winding paths.
  if (fine) {
    g.fillStyle = '#d9cfba';
    g.fillRect(-57, -78, 114, 126);
    g.fillStyle = '#5f7f38';
    for (const [x, z, a, b] of [
      [-40, -14, 14, 22],
      [44, -20, 11, 17],
      [-8, -70, 34, 5],
      [-44, 14, 9, 8],
      [10, 36, 28, 7],
      [48, 34, 7, 9],
    ] as const) {
      g.beginPath();
      g.ellipse(x, z, a, b, 0, 0, TAU);
      g.fill();
    }
    g.strokeStyle = '#efe6d3';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(0, 48);
    g.bezierCurveTo(-30, 30, -60, -10, -30, -34);
    g.bezierCurveTo(-10, -48, 10, -60, 0, -84);
    g.stroke();
  }

  for (const p of t.pools) {
    if (!fine && s.size > 4000 && p.w < 9) continue;
    const round = (c: Ctx, e: number): void => {
      c.beginPath();
      if (p.round) c.ellipse(p.x, p.z, p.w / 2 + e, p.d / 2 + e, 0, 0, TAU);
      else c.rect(p.x - p.w / 2 - e, p.z - p.d / 2 - e, p.w + 2 * e, p.d + 2 * e);
      c.fill();
    };
    g.fillStyle = '#f0e9da';
    round(g, 1.6);
    g.fillStyle = '#4fc6cf';
    round(g, 0);
    m.fillStyle = 'rgb(60,255,0)';
    round(m, 0);
  }
  if (fine) {
    // Docks
    for (let i = Math.floor(x0 / STREET); i * STREET < x1; i++)
      for (let j = 0; j < 5; j++) {
        const x = i * STREET + 59 - 58 + j * 28,
          z = quay(x);
        both(LAND, (c) => c.fillRect(x - 0.9, z - 2, 1.8, 30), '#a89a80');
      }
    g.strokeStyle = '#e4ded0';
    g.lineWidth = 1.6;
    g.beginPath();
    for (let x = x0; x <= x1; x += 4) g.lineTo(x, quay(x) - 0.8);
    g.stroke();
  }
  // Soft shade at the foot of houses and under trees.
  for (const [e, a] of [
    [3, 0.16],
    [1.2, 0.25],
  ] as const) {
    g.fillStyle = `rgba(20,18,14,${a})`;
    for (const b of t.blocks) {
      if (b.y > 0 || b.x < x0 || b.x > x1 || b.z < z0 || b.z > z1) continue;
      g.save();
      g.translate(b.x, b.z);
      g.rotate(-b.rot);
      g.fillRect(-b.w / 2 - e, -b.d / 2 - e, b.w + 2 * e, b.d + 2 * e);
      g.restore();
    }
  }
  for (const [x, z, q] of [...t.trees, ...t.palms]) {
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    g.fillStyle = 'rgba(24,38,14,0.38)';
    g.beginPath();
    g.arc(x, z, 3.2 * q, 0, TAU);
    g.fill();
  }
  const texture = (c: Ctx, srgb: boolean): THREE.Texture => {
    const o = new THREE.CanvasTexture(c.canvas);
    o.flipY = false;
    o.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    o.wrapS = o.wrapT = THREE.ClampToEdgeWrapping;
    o.minFilter = THREE.LinearMipmapLinearFilter;
    o.magFilter = THREE.LinearFilter;
    o.generateMipmaps = true;
    o.anisotropy = 8;
    return o;
  };
  return { colour: texture(g, true), mask: texture(m, false) };
}

/** Roof line of the mainland along x: height in metres and share of lit windows, for reflections in the bay. */
export function skyline(t: Town, n = 512): THREE.DataTexture {
  const d = new Uint8Array(n * 4);
  for (const b of t.blocks) {
    if (b.z < MAIN) continue;
    const i0 = Math.max(0, Math.floor(((b.x - b.w / 2 - WIDE.x) / WIDE.size) * n)),
      i1 = Math.min(n - 1, Math.ceil(((b.x + b.w / 2 - WIDE.x) / WIDE.size) * n)),
      h = Math.min(255, ((b.y + b.h) / 320) * 255);
    for (let i = i0; i <= i1; i++) d[i * 4] = Math.max(d[i * 4]!, h);
  }
  const o = new THREE.DataTexture(d, n, 1);
  o.magFilter = o.minFilter = THREE.LinearFilter;
  o.needsUpdate = true;
  return o;
}
