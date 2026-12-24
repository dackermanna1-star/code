// Dressed pedestrians from the MakeHuman base mesh (CC0): morph, tailor clothes, simplify, reduce to 19 bones.
//   node tools/build_people.mjs <extracted mpfb data dir> <out file>
import fs from 'fs';
import zlib from 'zlib';
import { createRequire } from 'module';
const require = createRequire(process.env.TOOLS_NODE_MODULES ? process.env.TOOLS_NODE_MODULES + '/' : import.meta.url),
  { MeshoptSimplifier } = require('meshoptimizer');
await MeshoptSimplifier.ready;
const [data, out] = process.argv.slice(2),
  obj = fs.readFileSync(data + '/3dobjs/base.obj', 'utf8'),
  V0 = [],
  F = [];
let grp = '';
for (const l of obj.split('\n')) {
  if (l.startsWith('v ')) V0.push(l.slice(2).trim().split(/\s+/).map(Number));
  else if (l.startsWith('g ')) grp = l.slice(2).trim();
  else if (l.startsWith('f '))
    F.push([
      grp,
      l
        .slice(2)
        .trim()
        .split(/\s+/)
        .map(q => parseInt(q) - 1),
    ]);
}
const W = JSON.parse(fs.readFileSync(data + '/rigs/standard/weights.game_engine.json')).weights;
export const BONES = [
  'pelvis',
  'spine',
  'chest',
  'neck',
  'head',
  'uarm_l',
  'farm_l',
  'hand_l',
  'uarm_r',
  'farm_r',
  'hand_r',
  'thigh_l',
  'calf_l',
  'foot_l',
  'toe_l',
  'thigh_r',
  'calf_r',
  'foot_r',
  'toe_r',
];
const PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 13, 0, 15, 16, 17],
  map = n => {
    const s = n.slice(-1),
      k = n.replace(/_[lr]$/, '');
    return (
      { pelvis: 0, Root: 0, spine_01: 1, spine_02: 2, spine_03: 2, neck_01: 3, head: 4 }[n] ??
      ({ clavicle: 2 }[k] ?? { upperarm: 5, lowerarm: 6, hand: 7, thigh: 11, calf: 12, foot: 13, ball: 14 }[k] ?? 7) +
        (s === 'r' && k !== 'clavicle' ? (/arm|hand|index|middle|ring|pinky|thumb/.test(k) ? 3 : 4) : 0)
    );
  };
const N = V0.length,
  SW = new Float32Array(N * 19);
for (const [k, L] of Object.entries(W)) for (const [i, w] of L) SW[i * 19 + map(k)] += w;
const target = f => {
    const t = zlib
      .gunzipSync(fs.readFileSync(`${data}/targets/macrodetails/${f}.target.gz`))
      .toString()
      .split('\n')
      .filter(l => l && l[0] !== '#')
      .map(l => l.trim().split(/\s+/).map(Number));
    return t;
  },
  cache = {};
const hash = (x, y, z) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
    return s - Math.floor(s);
  },
  noise = (x, y, z) => {
    const i = [x, y, z].map(Math.floor),
      f = [x, y, z].map((v, k) => {
        const t = v - i[k];
        return t * t * (3 - 2 * t);
      });
    let r = 0;
    for (let a = 0; a < 8; a++) {
      const o = [a & 1, (a >> 1) & 1, a >> 2];
      r += hash(i[0] + o[0], i[1] + o[1], i[2] + o[2]) * o.reduce((q, b, k) => q * (b ? f[k] : 1 - f[k]), 1);
    }
    return r;
  },
  sm = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
const mean = (P, n) => {
  const s = new Set(F.filter(f => f[0] === n).flatMap(f => f[1]));
  const c = [0, 0, 0];
  for (const i of s) for (let k = 0; k < 3; k++) c[k] += P[i][k] / s.size;
  return c;
};
const normals = (P, faces) => {
  const n = P.map(() => [0, 0, 0]);
  for (const f of faces) {
    const [a, b, c, d] = f.map(i => P[i]),
      u = c.map((v, k) => v - a[k]),
      q = d || b,
      v = d ? d.map((w, k) => w - b[k]) : b.map((w, k) => w - a[k]),
      s = d ? 1 : -1,
      x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    void q;
    for (const i of f) for (let k = 0; k < 3; k++) n[i][k] += x[k] * s;
  }
  return n.map(v => {
    const l = Math.hypot(...v) || 1;
    return v.map(q => q / l);
  });
};
const smooth = (P, faces, it, k0 = 0.5, keep) => {
  const nb = new Map();
  for (const f of faces)
    for (let i = 0; i < f.length; i++) {
      const a = f[i],
        b = f[(i + 1) % f.length];
      for (const [p, q] of [
        [a, b],
        [b, a],
      ]) {
        if (!nb.has(p)) nb.set(p, new Set());
        nb.get(p).add(q);
      }
    }
  for (let n = 0; n < it; n++) {
    const Q = P.slice();
    for (const [i, s] of nb) {
      const k = keep ? k0 * keep(P[i], i) : k0;
      if (k <= 0) continue;
      const c = [0, 0, 0];
      for (const j of s) for (let a = 0; a < 3; a++) c[a] += P[j][a] / s.size;
      Q[i] = P[i].map((v, a) => v + (c[a] - v) * k);
    }
    P = Q;
  }
  return P;
};

function person(o) {
  let P = V0.map(v => v.slice());
  for (const [f, w] of Object.entries(o.t))
    for (const [i, x, y, z] of (cache[f] ||= target(f))) {
      P[i][0] += x * w;
      P[i][1] += y * w;
      P[i][2] += z * w;
    }
  P = P.map(v => v.map(q => q * 0.1));
  const J = n => mean(P, 'joint-' + n),
    jt = [
      J('pelvis'),
      J('spine-3'),
      J('spine-2'),
      J('neck'),
      J('head'),
      J('l-shoulder'),
      J('l-elbow'),
      J('l-hand'),
      J('r-shoulder'),
      J('r-elbow'),
      J('r-hand'),
      J('l-upper-leg'),
      J('l-knee'),
      J('l-ankle'),
      J('l-foot-1'),
      J('r-upper-leg'),
      J('r-knee'),
      J('r-ankle'),
      J('r-foot-1'),
    ];
  const all = Object.fromEntries(
    ['head-2', 'l-toe-1-1', 'l-hand-3', 'r-hand-3', 'ground', 'mouth', 'l-eye'].map(k => {
      try {
        return [k, J(k)];
      } catch {
        return [k, null];
      }
    })
  );
  const body = F.filter(f => f[0] === 'body').map(f => f[1]),
    tights = F.filter(f => f[0] === 'helper-tights').map(f => f[1]),
    skirt = F.filter(f => f[0] === 'helper-skirt').map(f => f[1]),
    hairH = F.filter(f => f[0] === 'helper-hair').map(f => f[1]),
    eyes = F.filter(f => /helper-[lr]-eye$/.test(f[0])).map(f => f[1]);
  let y0 = 1e9;
  for (const f of body) for (const i of f) y0 = Math.min(y0, P[i][1]);
  const sole = 0.022,
    abs = v => v + y0 - sole,
    w = (i, ...b) => b.reduce((s, k) => s + SW[i * 19 + k], 0),
    hipY = jt[11][1],
    waist = jt[1][1] + 0.02,
    ankle = jt[13][1],
    wristL = jt[7],
    hd = jt[4],
    top = Math.max(...body.flat().map(i => P[i][1])),
    hc = [0, (hd[1] + top) / 2 + 0.005, hd[2] + 0.015];
  const parts = [],
    add = (faces, pos, reg, shade = () => 1, budget = [1, 0.3]) => {
      const nm = normals(pos, faces),
        ids = new Map(),
        p = [],
        n = [],
        c = [],
        sk = [],
        idx = [];
      const id = i => {
        let k = ids.get(i);
        if (k == null) {
          ids.set(i, (k = p.length / 3));
          p.push(...pos[i]);
          n.push(...nm[i]);
          c.push(typeof reg === 'function' ? reg(i) : reg, Math.max(0, Math.min(1, shade(i, pos[i], nm[i]))));
          sk.push(i);
        }
        return k;
      };
      for (const f of faces) {
        idx.push(id(f[0]), id(f[1]), id(f[2]));
        if (f.length > 3) idx.push(id(f[0]), id(f[2]), id(f[3]));
      }
      parts.push({ p: new Float32Array(p), n: new Float32Array(n), c, sk, idx: new Uint32Array(idx), budget });
    };
  // skin: head, neck, hands
  const eyeL = mean(P, 'helper-l-eye'),
    eyeR = mean(P, 'helper-r-eye'),
    mouth = all.mouth || [0, eyeL[1] - 0.07, eyeL[2]],
    er = Math.abs(eyeL[0]);
  const face = body.filter(
      f =>
        f.every(i => w(i, 3, 4) > 0.5 && P[i][1] > jt[3][1] - 0.03) ||
        (o.legs && f.every(i => w(i, 11, 12, 13, 14, 15, 16, 17, 18) > 0.5 && P[i][1] < abs(o.skirt + 0.16)))
    ),
    hands = body.filter(f => f.every(i => w(i, 7, 10) > 0.45));
  add(
    face,
    P,
    i => (o.legs && P[i][1] < hipY ? 8 : 0),
    (i, p) => {
      const e = Math.min(
        Math.hypot(p[0] - eyeL[0], p[1] - eyeL[1], (p[2] - eyeL[2]) * 0.5),
        Math.hypot(p[0] - eyeR[0], p[1] - eyeR[1], (p[2] - eyeR[2]) * 0.5)
      );
      return 0.74 + 0.26 * sm(0.01, 0.022, e);
    },
    [2600, 420]
  );
  add(hands, P, 0, () => 0.95, [620, 110]);
  add(eyes, P, 5, () => 1, [220, 16]);
  // trousers, shoes, top, skirt or coat tail: tailored from the clothes helper
  const dom = i => {
      let b = 0;
      for (let k = 1; k < 19; k++) if (SW[i * 19 + k] > SW[i * 19 + b]) b = k;
      return b;
    },
    T0 = smooth(P, tights, o.smooth ?? 5, 0.5, (p, i) => (w(i, 13, 14, 17, 18) > 0.3 ? 0.3 : 1)),
    n0 = normals(T0, tights),
    off = (i, d) => T0[i].map((v, k) => v + n0[i][k] * d),
    wr = (p, s, a) => (noise(p[0] * s, p[1] * s * 2.6, p[2] * s) - 0.5) * a;
  const knee = jt[12],
    leg = tights.filter(f => f.every(i => T0[i][1] < waist + 0.03 && w(i, 0, 1, 11, 12, 15, 16, 13, 17) > 0.5 && T0[i][1] > ankle - 0.035));
  if (!o.legs) {
    const L = P.slice();
    for (const f of leg)
      for (const i of f) {
        const y = T0[i][1],
          low = sm(knee[1], ankle, y),
          d = lerp3(o.fit ?? 0.012, (o.fit ?? 0.012) + 0.008, o.flare ?? 0.026, y, hipY, knee[1], ankle);
        L[i] = off(i, d + wr(T0[i], 9, 0.01) + wr(T0[i], 24, 0.005) * (Math.abs(y - knee[1]) < 0.13 || low > 0.8 ? 1.5 : 0.5));
      }
    add(leg, L, 2, (i, p) => 0.82 + 0.36 * (noise(p[0] * 26, p[1] * 40, p[2] * 26) - 0.5) + 0.1, [1500, 330]);
  }
  const shoe = tights.filter(f => f.every(i => w(i, 13, 14, 17, 18, 12, 16) > 0.5 && T0[i][1] < ankle + (o.boot ? 0.13 : 0.012))),
    S = P.slice();
  for (const f of shoe)
    for (const i of f) {
      const q = off(i, 0.01 + (o.boot ? 0.004 : 0)),
        y = q[1] - y0;
      S[i] = [q[0], y < 0.016 ? y0 - sole : q[1] - 0.002, q[2] + (q[2] > jt[13][2] + 0.05 ? 0.01 : -0.004)];
    }
  add(
    shoe,
    S,
    i => (S[i][1] < y0 - sole + 0.006 ? 9 : 3),
    () => 0.95,
    [560, 120]
  );
  const hem = o.hem ?? hipY - 0.06,
    cuff = i => w(i, 7, 10) < 0.45,
    tp = tights.filter(f => f.every(i => T0[i][1] > hem && cuff(i) && w(i, 12, 13, 14, 16, 17, 18) < 0.2)),
    U = P.slice();
  for (const f of tp)
    for (const i of f) {
      const y = T0[i][1],
        arm = w(i, 5, 6, 8, 9),
        el = Math.min(Math.hypot(...T0[i].map((v, k) => v - jt[6][k])), Math.hypot(...T0[i].map((v, k) => v - jt[9][k]))),
        fl = sm(waist, hem, y) * (1 - Math.min(1, arm * 2));
      U[i] = off(i, (o.thick ?? 0.017) + fl * (o.hemOut ?? 0.014) + wr(T0[i], 8, 0.012) + wr(T0[i], 21, 0.008) * (el < 0.11 ? 1.9 : 0.6));
    }
  add(tp, U, 1, (i, p) => 0.86 + 0.34 * (noise(p[0] * 22, p[1] * 30, p[2] * 22) - 0.5), [2300, 460]);
  if (o.skirt) {
    const Q = smooth(P, skirt, 3),
      qn = normals(Q, skirt),
      K = P.slice(),
      sk = skirt.filter(f => f.every(i => Q[i][1] > abs(o.skirt)));
    for (const f of sk)
      for (const i of f) {
        const y = Q[i][1],
          a = Math.atan2(Q[i][0], Q[i][2]),
          fl = sm(hipY + 0.05, abs(o.skirt), y);
        K[i] = Q[i].map((v, k) =>
          k === 1 ? v : v + qn[i][k] * (0.016 + fl * (0.012 * Math.sin(a * 11) + 0.01 * Math.sin(a * 5 + 1)) - fl * (o.slim ?? 0.02))
        );
      }
    add(sk, K, o.skirtReg ?? 1, (i, p) => 0.82 + 0.3 * (noise(p[0] * 30, p[1] * 5, p[2] * 30) - 0.5), [1100, 260]);
  }
  // hair
  const hv = body.flat().filter(i => w(i, 4) > 0.8 && P[i][1] > hc[1]),
    ext = [Math.max(...hv.map(i => P[i][0])), top - hc[1], Math.max(...hv.map(i => P[i][2])) - hc[2]],
    dirH = i => {
      const d = P[i].map((v, k) => (v - hc[k]) / ext[k]),
        l = Math.hypot(...d);
      return d.map(v => v / l);
    },
    hn = normals(P, body);
  if (o.hair) {
    const scalp = body.filter(f =>
        f.every(i => {
          const d = dirH(i);
          return (
            w(i, 4) > 0.6 &&
            P[i][1] > hd[1] - 0.02 &&
            (d[2] > 0.25
              ? d[1] > (o.line ?? 0.31) - 0.8 * sm(0.32, 0.78, Math.abs(d[0])) * (1 - sm(0.35, 0.8, d[2]))
              : d[1] > -0.3 - 0.35 * (d[2] < -0.2) + 0.55 * sm(-0.25, 0.25, d[2]) + (Math.abs(d[0]) > 0.7 && d[1] < 0.15 ? 0.3 : 0))
          );
        })
      ),
      H = P.slice();
    for (const f of scalp)
      for (const i of f) {
        const d = dirH(i),
          t = 0.006 + o.hair * (0.35 + 1.0 * sm(-0.2, 0.8, d[1])) + (noise(P[i][0] * 55, P[i][1] * 25, P[i][2] * 40) - 0.5) * o.hair * 0.8;
        H[i] = P[i].map((v, k) => v + hn[i][k] * t);
      }
    const HS = smooth(H, scalp, 1, 0.35);
    add(scalp, HS, 4, (i, p) => 0.55 + 0.7 * noise(p[0] * 160, p[1] * 18, p[2] * 90), [900, 170]);
  }
  if (o.long) {
    // a curtain of hair falling from the crown, open around the face
    const K = [],
      FA = [],
      nu = 26,
      nv = 16,
      yb = abs(o.long),
      R0 =
        Math.max(
          ...body
            .flat()
            .filter(i => Math.abs(P[i][1] - hc[1]) < 0.03 && w(i, 4) > 0.8)
            .map(i => Math.abs(P[i][0]))
        ) + 0.012,
      back = Math.min(
        ...body
          .flat()
          .filter(i => Math.abs(P[i][1] - hc[1]) < 0.03 && w(i, 4) > 0.8)
          .map(i => P[i][2])
      ),
      D0 = hc[2] - back + 0.014,
      base = P.length,
      sk = [];
    for (let v = 0; v <= nv; v++)
      for (let u = 0; u <= nu; u++) {
        const th = ((u / nu) * 2 - 1) * (1.85 - 0.25 * sm(0.3, 1, v / nv)),
          t = v / nv,
          y = lerp1(top - 0.035, yb + 0.025 * Math.sin(u * 1.7) + 0.02 * Math.abs(th), t),
          up = Math.max(0, (y - hc[1]) / (top + 0.012 - hc[1])),
          rr = Math.sqrt(Math.max(0.02, 1 - up * up)),
          wav = (noise(u * 0.9, v * 0.22, 3) - 0.5) * 0.022 + 0.006 * Math.sin(t * 9 + u * 0.8),
          fall = sm(hc[1], yb, y),
          rx = (R0 + 0.012 * fall) * rr + wav,
          rz = (D0 + 0.004 * fall) * rr + wav;
        K.push([Math.sin(th) * rx, y, hc[2] - Math.cos(th) * rz * (Math.cos(th) > 0 ? 1 : 0.55) + (Math.abs(th) > 1.2 ? 0.012 : 0)]);
        sk.push(v / nv);
      }
    for (let v = 0; v < nv; v++)
      for (let u = 0; u < nu; u++) {
        const a = v * (nu + 1) + u;
        FA.push([a, a + 1, a + nu + 2, a + nu + 1]);
      }
    const nn = normals(K, FA),
      IN = K.map((p, i) => p.map((v, k) => v - nn[i][k] * 0.01)),
      sgn = nn[(nu + 1) * 8 + 13][2] < 0 ? 1 : -1,
      f2 = FA.map(f => (sgn > 0 ? f : [...f].reverse()));
    const m0 = K.length,
      all2 = K.concat(IN),
      f3 = f2.concat(f2.map(f => [...f].reverse().map(i => i + m0)));
    add(f3, all2, 4, (i, p) => (0.5 + 0.75 * noise(p[0] * 170, p[1] * 6, p[2] * 170)) * (i >= m0 ? 0.5 : 1), [1200, 260]);
    const g = parts[parts.length - 1];
    g.hw = g.sk.map(i => {
      const y = all2[i][1],
        k = sm(hc[1] - 0.05, jt[3][1] - 0.05, y);
      return [
        [1 - k * 0.8, 4],
        [k * 0.8, 2],
        [0, 0],
        [0, 0],
      ];
    });
    void base;
    void sk;
  }
  // skin weights: skirt and hair have none of their own, so they borrow from the nearest bone chain
  const wt = i => {
    let a = [...Array(19).keys()]
      .map(b => [SW[i * 19 + b], b])
      .filter(q => q[0] > 0.001)
      .sort((x, y) => y[0] - x[0])
      .slice(0, 4);
    if (!a.length) a = [[1, 0]];
    const s = a.reduce((q, b) => q + b[0], 0);
    while (a.length < 4) a.push([0, 0]);
    return a.map(q => [q[0] / s, q[1]]);
  };
  const lod = L => {
    const pos = [],
      nor = [],
      col = [],
      si = [],
      sw = [],
      ix = [];
    for (const g of parts) {
      let id = g.idx;
      const nT = id.length / 3,
        tgt = g.budget[L];
      if (nT > tgt) {
        const at = new Float32Array((g.p.length / 3) * 5);
        for (let i = 0; i < g.p.length / 3; i++) {
          at.set([g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2], g.c[i * 2] * 0.25, g.c[i * 2 + 1]], i * 5);
        }
        id = MeshoptSimplifier.simplifyWithAttributes(id, g.p, 3, at, 5, [0.3, 0.3, 0.3, 1, 0.1], null, tgt * 3, 0.2)[0];
        if (id.length > tgt * 4.5) id = MeshoptSimplifier.simplifySloppy(id, g.p, 3, null, tgt * 3, 1)[0];
      }
      const m = new Map();
      for (const i of id) {
        let k = m.get(i);
        if (k == null) {
          m.set(i, (k = pos.length / 3));
          pos.push(g.p[i * 3], g.p[i * 3 + 1] - y0 + sole, g.p[i * 3 + 2]);
          nor.push(g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2]);
          col.push(g.c[i * 2], g.c[i * 2 + 1]);
          const q = g.hw ? g.hw[i] : wt(g.sk[i]);
          si.push(...q.map(v => v[1]));
          sw.push(...q.map(v => v[0]));
        }
        ix.push(k);
      }
    }
    return { pos, nor, col, si, sw, ix };
  };
  return {
    name: o.name,
    joints: jt.map(j => [j[0], j[1] - y0 + sole, j[2]]),
    tip: [all['l-hand-3'] || jt[7], jt[14]].map(j => [j[0], j[1] - y0 + sole, j[2]]),
    face: [eyeL[0], eyeL[1] - y0 + sole, eyeL[2], mouth[1] - y0 + sole, jt[2][1] - y0 + sole, o.open ? 1 : 0].map(v => +v.toFixed(4)),
    H: top - y0 + sole,
    legs: o.legs ? 1 : 0,
    lods: [lod(0), lod(1)],
  };
}
function lerp1(a, b, t) {
  return a + (b - a) * t;
}
function lerp3(a, b, c, y, ya, yb, yc) {
  return y > yb ? a + (b - a) * sm(ya, yb, y) : b + (c - b) * sm(yb, yc, y);
}
const U = 'universal-',
  av = (s, m = 'average', w = 'average') => `${U}${s}-young-${m}muscle-${w}weight`;
const L = [
  person({
    name: 'm_jacket',
    t: { 'caucasian-male-young': 0.6, 'asian-male-young': 0.4, [av('male')]: 1 },
    hair: 0.016,
    thick: 0.021,
    hemOut: 0.012,
    open: 1,
  }),
  person({
    name: 'm_coat',
    t: { 'caucasian-male-young': 1, [av('male', 'average', 'max')]: 0.55, [av('male')]: 0.45 },
    hair: 0.009,
    thick: 0.024,
    skirt: 0.62,
    slim: -0.012,
    fit: 0.013,
    flare: 0.022,
    open: 1,
  }),
  person({
    name: 'm_hoodie',
    t: { 'african-male-young': 0.8, 'caucasian-male-young': 0.2, [av('male', 'max')]: 0.35, [av('male')]: 0.65 },
    hair: 0.011,
    thick: 0.026,
    hemOut: 0.006,
    fit: 0.01,
    flare: 0.016,
  }),
  person({
    name: 'f_coat',
    t: { 'caucasian-female-young': 0.7, 'asian-female-young': 0.3, [av('female')]: 1 },
    long: 1.28,
    hair: 0.012,
    thick: 0.018,
    skirt: 0.55,
    slim: 0.004,
    fit: 0.004,
    flare: 0.006,
    boot: 1,
    open: 1,
  }),
  person({
    name: 'f_jacket',
    t: { 'african-female-young': 0.6, 'caucasian-female-young': 0.4, [av('female')]: 0.8, [av('female', 'average', 'max')]: 0.2 },
    hair: 0.026,
    thick: 0.015,
    hemOut: 0.01,
    fit: 0.006,
    flare: 0.012,
    open: 1,
  }),
  person({
    name: 'f_dress',
    t: { 'asian-female-young': 1, [av('female', 'average', 'min')]: 0.5, [av('female')]: 0.5 },
    long: 1.32,
    hair: 0.012,
    thick: 0.008,
    hemOut: 0.004,
    skirt: 0.6,
    slim: 0.012,
    skirtReg: 1,
    legs: 1,
    smooth: 3,
  }),
];
const chunks = [],
  head = { bones: BONES, parent: PAR, people: [] };
let o = 0;
const put = a => {
  const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength),
    pad = (4 - (b.length % 4)) % 4;
  chunks.push(b, Buffer.alloc(pad));
  const r = o;
  o += b.length + pad;
  return r;
};
for (const p of L) {
  head.people.push({
    name: p.name,
    H: p.H,
    face: p.face,
    legs: p.legs,
    joints: p.joints.map(j => j.map(v => +v.toFixed(5))),
    tip: p.tip.map(j => j.map(v => +v.toFixed(5))),
    lods: p.lods.map(l => ({
      n: l.pos.length / 3,
      t: l.ix.length,
      pos: put(Int16Array.from(l.pos, v => Math.round(v * 14000))),
      nor: put(
        Int8Array.from(
          l.nor.flatMap((v, i) => (i % 3 === 2 ? [v, 0] : [v])),
          v => Math.round(v * 127)
        )
      ),
      col: put(Uint8Array.from(l.col, (v, i) => (i & 1 ? Math.round(v * 255) : v))),
      si: put(Uint8Array.from(l.si)),
      sw: put(Uint8Array.from(l.sw, v => Math.round(v * 255))),
      ix: put(Uint16Array.from(l.ix)),
    })),
  });
  console.log(p.name, 'h', p.H.toFixed(2), p.lods.map(l => `${l.ix.length / 3} tris ${l.pos.length / 3} v`).join(' | '));
}
const js = Buffer.from(JSON.stringify(head)),
  pj = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]),
  hh = Buffer.alloc(8);
hh.write('PPL1');
hh.writeUInt32LE(pj.length, 4);
fs.writeFileSync(out, Buffer.concat([hh, pj, ...chunks]));
console.log('bytes', 8 + pj.length + o);
