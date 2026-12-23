import * as THREE from 'three';
import { Rng } from '../shared/rng';

/** Procedurally painted stained glass and heraldic cloth. */
type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const canvas = (w: number, h: number): Ctx => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d', { willReadFrequently: true })!;
};
const poly = (g: Ctx, p: readonly (readonly [number, number])[]): void => {
  g.beginPath();
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
};

export const GLASS = { rose: 0, clear: 1, saintA: 2, saintB: 3, geometric: 4 } as const;
export const GLASS_W = 256,
  GLASS_H = 512;

/** RGBA array: rgb = transmitted colour (linear), a = lead came. */
export function glassTexture(): THREE.DataArrayTexture {
  const W = GLASS_W,
    H = GLASS_H,
    N = 5,
    data = new Uint8Array(W * H * 4 * N),
    rng = new Rng(17);
  const LEAD = '#000';
  const jewel = ['#7d0d18', '#0f2c8a', '#0c5a34', '#c98a16', '#4c1a6e', '#0d6a86', '#a83312'];
  const quarry = (g: Ctx, cols: string[], w: number, h: number): void => {
    // Diamond quarries, the everyday glazing of the period.
    for (let j = -1; j <= H / h + 1; j++)
      for (let i = -1; i <= W / w + 1; i++)
        for (const o of [0, 0.5]) {
          const x = (i + o) * w,
            y = (j + o) * h;
          g.fillStyle = rng.pick(cols);
          poly(g, [
            [x, y - h / 2],
            [x + w / 2, y],
            [x, y + h / 2],
            [x - w / 2, y],
          ]);
          g.fill();
          g.stroke();
        }
  };
  const paint: ((g: Ctx) => void)[] = [
    (g) => {
      // Rose: petals around a hub; the window shape is a circle inscribed in the panel.
      g.save();
      g.translate(W / 2, H / 2);
      g.scale(W / 2, H / 2);
      g.lineWidth = 0.022;
      const ring = (r0: number, r1: number, n: number, off: number, col: (i: number) => string): void => {
        for (let i = 0; i < n; i++) {
          const a = ((i + off) / n) * TAU,
            b = ((i + 1 + off) / n) * TAU;
          g.beginPath();
          g.arc(0, 0, r1, a, b);
          g.arc(0, 0, r0, b, a, true);
          g.closePath();
          g.fillStyle = col(i);
          g.fill();
          g.stroke();
        }
      };
      ring(0.86, 1.5, 36, 0, (i) => jewel[i % 2 ? 1 : 4]!);
      ring(0.72, 0.86, 48, 0.5, (i) => jewel[[3, 0, 3, 1][i % 4]!]!);
      ring(0.36, 0.72, 24, 0, (i) => jewel[[0, 1, 0, 5][i % 4]!]!);
      for (let i = 0; i < 12; i++) {
        const a = ((i + 0.5) / 12) * TAU;
        g.beginPath();
        g.arc(Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0.1, 0, TAU);
        g.fillStyle = jewel[i % 2 ? 3 : 2]!;
        g.fill();
        g.stroke();
        g.beginPath();
        g.arc(Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0.045, 0, TAU);
        g.fillStyle = '#d9c27a';
        g.fill();
        g.stroke();
      }
      ring(0.13, 0.36, 12, 0.5, (i) => jewel[i % 2 ? 1 : 0]!);
      g.beginPath();
      g.arc(0, 0, 0.13, 0, TAU);
      g.fillStyle = '#e0b440';
      g.fill();
      g.stroke();
      g.restore();
    },
    (g) => {
      g.lineWidth = 3.2;
      quarry(g, ['#a9b792', '#9fb39a', '#b7bb94', '#8fa892', '#b9b083', '#a3b8a8'], W / 5, H / 13);
    },
    ...[0, 1].map((k) => (g: Ctx) => {
      g.lineWidth = 3;
      quarry(g, k ? ['#143a8c', '#0f2f78', '#1a469a'] : ['#7a1220', '#8a1a26', '#6a0e1c'], W / 7, H / 17);
      // Border of alternating jewels.
      g.lineWidth = 4;
      for (let i = 0; i < 26; i++)
        for (const x of [0, W - 22]) {
          g.fillStyle = jewel[(i + k) % 2 ? 3 : 2]!;
          g.fillRect(x, (i * H) / 26, 22, H / 26);
          g.strokeRect(x, (i * H) / 26, 22, H / 26);
        }
      // Standing figure under a canopy.
      const cx = W / 2,
        y0 = H * 0.24;
      g.fillStyle = '#c99a2a';
      poly(g, [
        [cx - 78, y0],
        [cx, y0 - 92],
        [cx + 78, y0],
      ]);
      g.fill();
      g.stroke();
      g.fillStyle = k ? '#8a1626' : '#143a8c';
      poly(g, [
        [cx - 48, y0 - 8],
        [cx, y0 - 64],
        [cx + 48, y0 - 8],
      ]);
      g.fill();
      g.stroke();
      g.fillStyle = '#e2b94a';
      g.beginPath();
      g.arc(cx, y0 + 50, 34, 0, TAU);
      g.fill();
      g.stroke();
      g.fillStyle = '#d9a882';
      g.beginPath();
      g.ellipse(cx, y0 + 54, 17, 22, 0, 0, TAU);
      g.fill();
      g.stroke();
      const robe = k ? ['#8a1626', '#b34a1a'] : ['#123c96', '#0e6a5a'];
      g.fillStyle = robe[0]!;
      poly(g, [
        [cx - 26, y0 + 78],
        [cx + 26, y0 + 78],
        [cx + 60, H * 0.62],
        [cx + 52, H * 0.86],
        [cx - 52, H * 0.86],
        [cx - 60, H * 0.62],
      ]);
      g.fill();
      g.stroke();
      g.fillStyle = robe[1]!;
      poly(g, [
        [cx - 12, y0 + 78],
        [cx + 14, y0 + 78],
        [cx + 24, H * 0.86],
        [cx - 22, H * 0.86],
      ]);
      g.fill();
      g.stroke();
      for (let i = 1; i < 5; i++) {
        g.beginPath();
        g.moveTo(cx - 58, y0 + 78 + i * 52);
        g.lineTo(cx + 58, y0 + 66 + i * 54);
        g.stroke();
      }
      g.fillStyle = '#d8d2b8';
      g.fillRect(cx + 36, H * 0.42, 11, H * 0.44);
      g.strokeRect(cx + 36, H * 0.42, 11, H * 0.44);
      g.fillRect(cx + 22, H * 0.47, 38, 11);
      g.strokeRect(cx + 22, H * 0.47, 38, 11);
      g.fillStyle = '#b98a24';
      g.fillRect(26, H * 0.86, W - 52, 24);
      g.strokeRect(26, H * 0.86, W - 52, 24);
      g.fillStyle = '#e8ddb0';
      g.fillRect(34, H * 0.91, W - 68, 22);
      g.strokeRect(34, H * 0.91, W - 68, 22);
    }),
    (g) => {
      g.lineWidth = 3.4;
      quarry(g, ['#0f6b4a', '#0e5a86', '#143a8c', '#137a6a'], W / 6, H / 14);
      for (let i = 0; i < 4; i++) {
        const cy = H * (0.14 + i * 0.24),
          r = 50;
        g.fillStyle = jewel[i % 2 ? 0 : 1]!;
        g.beginPath();
        g.arc(W / 2, cy, r + 14, 0, TAU);
        g.fill();
        g.stroke();
        for (let q = 0; q < 8; q++) {
          const a = (q / 8) * TAU;
          g.fillStyle = jewel[q % 2 ? 3 : 0]!;
          g.beginPath();
          g.moveTo(W / 2, cy);
          g.arc(W / 2, cy, r, a, a + TAU / 8);
          g.closePath();
          g.fill();
          g.stroke();
        }
        g.fillStyle = '#e4c25a';
        g.beginPath();
        g.arc(W / 2, cy, 15, 0, TAU);
        g.fill();
        g.stroke();
      }
    },
  ];
  paint.forEach((f, k) => {
    const g = canvas(W, H);
    g.strokeStyle = LEAD;
    g.lineJoin = 'round';
    f(g);
    const px = g.getImageData(0, 0, W, H).data,
      o0 = k * W * H * 4;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const s = ((H - 1 - y) * W + x) * 4,
          o = o0 + (y * W + x) * 4,
          m = Math.max(px[s]!, px[s + 1]!, px[s + 2]!),
          v = 0.8 + 0.4 * rng.next();
        for (let c = 0; c < 3; c++) data[o + c] = Math.min(255, 255 * (px[s + c]! / 255) ** 2.0 * 1.35 * v);
        data[o + 3] = m < 34 ? 255 : m < 60 ? 130 : 0;
      }
  });
  const t = new THREE.DataArrayTexture(data, W, H, N);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export const CLOTH_SIZE = 512,
  CLOTH_DESIGNS = 10;
/** Banner, tapestry, awning, flag and rug artwork. sRGB colours, alpha 0 outside the cut. */
export function clothTexture(): THREE.DataArrayTexture {
  const S = CLOTH_SIZE,
    data = new Uint8Array(S * S * 4 * CLOTH_DESIGNS),
    rng = new Rng(5);
  const gold = '#c49a3a',
    cream = '#cdbb92';
  const lion = (g: Ctx, x: number, y: number, s: number, col: string): void => {
    // Heraldic lion rampant built from simple strokes.
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.fillStyle = col;
    g.strokeStyle = col;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.ellipse(0, 0, 17, 30, 0.35, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(9, -28, 15, 17, 0.2, 0, TAU);
    g.fill();
    for (let i = 0; i < 9; i++) {
      const a = -2.6 + i * 0.42;
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(6 + Math.cos(a) * 12, -30 + Math.sin(a) * 13);
      g.lineTo(4 + Math.cos(a) * 23, -30 + Math.sin(a) * 24);
      g.stroke();
    }
    poly(g, [
      [18, -38],
      [33, -31],
      [29, -23],
      [17, -20],
    ]);
    g.fill();
    g.lineWidth = 9;
    for (const [a, b, c, d, e, f] of [
      [8, -12, 27, -16, 36, -27],
      [7, -4, 28, -2, 40, -9],
      [-4, 22, 13, 33, 24, 45],
      [-10, 22, -17, 40, -4, 52],
    ] as const) {
      g.beginPath();
      g.moveTo(a, b);
      g.quadraticCurveTo(c, d, e, f);
      g.stroke();
    }
    g.lineWidth = 5.5;
    g.beginPath();
    g.moveTo(-13, 18);
    g.bezierCurveTo(-46, 20, -22, -20, -38, -36);
    g.stroke();
    g.beginPath();
    g.ellipse(-39, -40, 8, 6, 0.6, 0, TAU);
    g.fill();
    g.restore();
  };
  const lily = (g: Ctx, x: number, y: number, s: number, col: string): void => {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, -30);
    g.bezierCurveTo(16, -12, 10, 4, 5, 10);
    g.lineTo(-5, 10);
    g.bezierCurveTo(-10, 4, -16, -12, 0, -30);
    g.fill();
    for (const m of [1, -1]) {
      g.beginPath();
      g.moveTo(m * 5, 9);
      g.bezierCurveTo(m * 7, -10, m * 26, -20, m * 27, -2);
      g.bezierCurveTo(m * 26, 6, m * 18, 4, m * 18, -3);
      g.bezierCurveTo(m * 15, -2, m * 13, 4, m * 11, 10);
      g.closePath();
      g.fill();
    }
    g.fillRect(-15, 9, 30, 6);
    poly(g, [
      [-5, 15],
      [5, 15],
      [8, 29],
      [0, 25],
      [-8, 29],
    ]);
    g.fill();
    g.restore();
  };
  const banner = (g: Ctx, field: string, edge: string, f: () => void): void => {
    g.fillStyle = field;
    g.fillRect(0, 0, S, S);
    g.strokeStyle = edge;
    g.lineWidth = 16;
    g.strokeRect(22, 14, S - 44, S - 30);
    g.lineWidth = 4;
    g.strokeRect(42, 32, S - 84, S - 66);
    f();
    // Swallow tails cut from the lower edge.
    g.globalCompositeOperation = 'destination-out';
    poly(g, [
      [0, S],
      [S * 0.25, S * 0.9],
      [S * 0.5, S],
      [S * 0.75, S * 0.9],
      [S, S],
    ]);
    g.fill();
    g.globalCompositeOperation = 'source-over';
  };
  const rug = (g: Ctx, a: string, b: string, c: string): void => {
    g.fillStyle = a;
    g.fillRect(0, 0, S, S);
    for (const [i, col, w] of [
      [14, gold, 6],
      [34, b, 26],
      [62, c, 5],
      [74, gold, 4],
    ] as const) {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.strokeRect(i, i, S - 2 * i, S - 2 * i);
    }
    for (let i = 0; i < 22; i++)
      for (const e of [0, 1, 2, 3]) {
        const t = 34 + (i + 0.5) * ((S - 68) / 22),
          p = [
            [t, 34],
            [t, S - 34],
            [34, t],
            [S - 34, t],
          ][e]!;
        g.fillStyle = i % 2 ? c : gold;
        g.beginPath();
        g.arc(p[0]!, p[1]!, 6.5, 0, TAU);
        g.fill();
      }
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 5; i++) {
        const x = 104 + i * 76,
          y = 104 + j * 76;
        g.save();
        g.translate(x, y);
        g.rotate(Math.PI / 4);
        g.strokeStyle = gold;
        g.lineWidth = 4;
        g.strokeRect(-19, -19, 38, 38);
        g.fillStyle = (i + j) % 2 ? b : c;
        g.fillRect(-13, -13, 26, 26);
        g.restore();
      }
  };
  const tree = (g: Ctx, x: number, y: number, s: number): void => {
    g.fillStyle = '#4a3a22';
    g.fillRect(x - 4 * s, y - 60 * s, 8 * s, 60 * s);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = rng.pick(['#3c4c26', '#4b5b2c', '#2f4024', '#6b6a2e']);
      g.beginPath();
      g.arc(x + rng.jitter(34 * s), y - 78 * s + rng.jitter(34 * s), 10 * s, 0, TAU);
      g.fill();
    }
  };
  const paint: ((g: Ctx) => void)[] = [
    (g) => banner(g, '#7c1418', gold, () => lion(g, S / 2, S * 0.44, 3.3, gold)),
    (g) =>
      banner(g, '#182a5e', gold, () => {
        for (const [x, y, s] of [
          [0.5, 0.2, 2.1],
          [0.3, 0.45, 2.1],
          [0.7, 0.45, 2.1],
          [0.5, 0.7, 2.1],
        ] as const)
          lily(g, S * x, S * y, s, gold);
      }),
    (g) =>
      banner(g, '#6e1216', cream, () => {
        g.fillStyle = cream;
        g.fillRect(S * 0.44, 50, S * 0.12, S - 120);
        g.fillRect(56, S * 0.36, S - 112, S * 0.12);
        for (const [x, y] of [
          [0.26, 0.24],
          [0.74, 0.24],
          [0.26, 0.64],
          [0.74, 0.64],
        ] as const)
          lily(g, S * x, S * y, 1.5, gold);
      }),
    (g) =>
      banner(g, '#d6cba8', '#7c1418', () => {
        g.fillStyle = '#7c1418';
        g.fillRect(S * 0.46, 90, S * 0.08, S * 0.62);
        g.fillRect(S * 0.28, S * 0.33, S * 0.44, S * 0.08);
        g.strokeStyle = gold;
        g.lineWidth = 9;
        g.beginPath();
        g.arc(S / 2, S * 0.37, 78, 0, TAU);
        g.stroke();
      }),
    (g) => {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#b9a67c' : '#7a2a1c';
        g.fillRect((i * S) / 8, 0, S / 8 + 1, S);
      }
    },
    (g) => {
      g.fillStyle = '#7c1418';
      g.fillRect(0, 0, S, S / 2);
      g.fillStyle = '#b8892e';
      g.fillRect(0, S / 2, S, S / 2);
      lion(g, S * 0.3, S * 0.5, 3, '#1c1410');
      g.globalCompositeOperation = 'destination-out';
      poly(g, [
        [S, 0],
        [S * 0.66, S / 2],
        [S, S],
      ]);
      g.fill();
      g.globalCompositeOperation = 'source-over';
    },
    (g) => {
      // Tapestry: verdure ground, castle, hunters and hounds.
      g.fillStyle = '#5d6440';
      g.fillRect(0, 0, S, S);
      g.fillStyle = '#8a9a94';
      g.fillRect(0, 0, S, S * 0.34);
      g.fillStyle = '#6f7a56';
      g.beginPath();
      g.moveTo(0, S * 0.36);
      g.bezierCurveTo(S * 0.3, S * 0.2, S * 0.5, S * 0.42, S, S * 0.25);
      g.lineTo(S, S * 0.6);
      g.lineTo(0, S * 0.6);
      g.fill();
      g.fillStyle = '#a89674';
      for (const [x, w, h] of [
        [250, 34, 80],
        [284, 60, 54],
        [344, 34, 92],
      ] as const) {
        g.fillRect(x, 170 - h, w, h);
        for (let i = 0; i < 3; i++) g.fillRect(x + (i * w) / 2.6, 170 - h - 8, w / 5, 9);
      }
      for (const [x, y, s] of [
        [70, 260, 1.5],
        [440, 270, 1.6],
        [160, 210, 0.8],
        [400, 200, 0.8],
        [250, 420, 1.1],
      ] as const)
        tree(g, x, y, s);
      for (const [x, y, c, d] of [
        [180, 330, '#7c2a20', 1],
        [330, 350, '#2a3a66', -1],
      ] as const) {
        g.fillStyle = '#6a4a2e';
        g.beginPath();
        g.ellipse(x, y, 46, 20, 0, 0, TAU);
        g.fill();
        for (const l of [-32, -20, 22, 34]) g.fillRect(x + l, y + 8, 7, 44);
        g.beginPath();
        g.ellipse(x + d * 52, y - 22, 11, 24, d * 0.7, 0, TAU);
        g.fill();
        g.fillStyle = c;
        poly(g, [
          [x - 16, y - 8],
          [x + 16, y - 8],
          [x + 11, y - 56],
          [x - 11, y - 56],
        ]);
        g.fill();
        g.fillStyle = '#d2b089';
        g.beginPath();
        g.arc(x, y - 66, 10, 0, TAU);
        g.fill();
      }
      for (let i = 0; i < 5; i++) {
        const x = 90 + i * 78,
          y = 430 + (i % 2) * 18;
        g.fillStyle = '#cfc3a2';
        g.beginPath();
        g.ellipse(x, y, 20, 8, -0.1, 0, TAU);
        g.fill();
        g.fillRect(x - 15, y, 4, 19);
        g.fillRect(x + 11, y, 4, 19);
        g.beginPath();
        g.ellipse(x + 23, y - 9, 8, 6, 0, 0, TAU);
        g.fill();
      }
      for (let i = 0; i < 420; i++) {
        const y = S * (0.5 + 0.48 * rng.next());
        g.fillStyle = rng.pick(['#b9a44e', '#a24a3a', '#d0c7a4', '#3f5230', '#7d8a4a']);
        g.beginPath();
        g.arc(rng.range(0, S), y, rng.range(1.5, 3.6), 0, TAU);
        g.fill();
      }
      g.strokeStyle = '#5a1a1a';
      g.lineWidth = 40;
      g.strokeRect(14, 14, S - 28, S - 28);
      g.strokeStyle = gold;
      g.lineWidth = 5;
      g.strokeRect(37, 37, S - 74, S - 74);
      g.strokeRect(6, 6, S - 12, S - 12);
      for (let i = 0; i < 18; i++)
        for (const e of [0, 1]) {
          g.fillStyle = gold;
          g.beginPath();
          g.arc(28 + i * 27, e ? S - 18 : 18, 5, 0, TAU);
          g.arc(e ? S - 18 : 18, 28 + i * 27, 5, 0, TAU);
          g.fill();
        }
    },
    (g) => rug(g, '#6a1218', '#1d2a50', '#c7b488'),
    (g) => rug(g, '#23305a', '#6a1a1c', '#b79a5a'),
    (g) => rug(g, '#4a1f16', '#2e4a3a', '#c2a76a'),
  ];
  paint.forEach((f, k) => {
    const g = canvas(S, S);
    f(g);
    const px = g.getImageData(0, 0, S, S).data,
      o0 = k * S * S * 4;
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const s = ((S - 1 - y) * S + x) * 4,
          o = o0 + (y * S + x) * 4;
        // Weave and uneven dye.
        const v = 0.86 + 0.1 * ((x ^ y) & 1) + 0.09 * Math.sin(x * 0.021 + k) * Math.cos(y * 0.017) + rng.jitter(0.05);
        for (let c = 0; c < 3; c++) data[o + c] = Math.min(255, px[s + c]! * v);
        data[o + 3] = px[s + 3]!;
      }
  });
  const t = new THREE.DataArrayTexture(data, S, S, CLOTH_DESIGNS);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
