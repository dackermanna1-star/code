// Shop mannequins posed and decimated from the character meshes.
import fs from 'fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready;
const q = (x, y, z, a) => {
    const s = Math.sin(a / 2);
    return [Math.cos(a / 2), x * s, y * s, z * s];
  },
  mul = (a, b) => [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ],
  inv = a => [a[0], -a[1], -a[2], -a[3]],
  rot = (a, v) => {
    const [w, x, y, z] = a,
      tx = 2 * (y * v[2] - z * v[1]),
      ty = 2 * (z * v[0] - x * v[2]),
      tz = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
  };
const E = (x, y, z) => mul(mul(q(0, 1, 0, y), q(1, 0, 0, x)), q(0, 0, 1, z));
const POSE = {
  a: {
    larm: E(0.1, 0, -1.32),
    rarm: E(-0.05, 0, 1.3),
    lfore: E(0, -0.35, 0),
    rfore: E(0, 0.25, 0),
    chest: E(0, 0.12, 0.02),
    head: E(0.02, 0.35, 0),
    lthigh: E(-0.1, 0.1, 0.04),
    rthigh: E(0.12, -0.1, -0.05),
    rcalf: E(0.1, 0, 0),
  },
  b: {
    larm: E(0.45, 0, -1.05),
    lfore: E(0, -1.55, 0),
    rarm: E(0, 0, 1.34),
    rfore: E(0, 0.3, 0),
    hips: E(0, -0.12, 0.03),
    chest: E(0, 0.2, -0.03),
    head: E(0.05, -0.4, 0.05),
    lthigh: E(-0.16, 0.12, 0.02),
    lcalf: E(0.18, 0, 0),
    rthigh: E(0.05, -0.05, -0.03),
  },
  c: {
    larm: E(0.2, 0, -1.25),
    rarm: E(0.35, 0, 1.1),
    rfore: E(0, 1.2, 0),
    lfore: E(0, -0.3, 0),
    chest: E(0.03, -0.2, 0),
    head: E(-0.06, -0.1, 0),
    rthigh: E(-0.18, -0.12, -0.04),
    rcalf: E(0.22, 0, 0),
  },
};
const B = [
  'hips',
  'spine',
  'spine1',
  'chest',
  'neck',
  'head',
  'lclav',
  'larm',
  'lfore',
  'lhand',
  'rclav',
  'rarm',
  'rfore',
  'rhand',
  'lthigh',
  'lcalf',
  'lfoot',
  'ltoe',
  'rthigh',
  'rcalf',
  'rfoot',
  'rtoe',
];
export function mannequin(src, pose) {
  const dir = new URL('../../assets/chars/', import.meta.url),
    J = JSON.parse(fs.readFileSync(new URL(src + '.json', dir))),
    b = fs.readFileSync(new URL(src + '.bin', dir)),
    ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length),
    nv = J.nv;
  let o = 0;
  const pos = new Float32Array(ab, 0, nv * 3);
  o += nv * 12;
  const nor = new Int8Array(ab, o, nv * 4);
  o += nv * 4;
  const uv = new Uint16Array(ab, o, nv * 2);
  o += nv * 4;
  const si = new Uint8Array(ab, o, nv * 4);
  o += nv * 4;
  const sw = new Uint8Array(ab, o, nv * 4);
  o += nv * 4;
  const ix = new Uint16Array(ab, o, J.opaque);
  const n = J.bones.length,
    G = [],
    Pp = [];
  for (let i = 0; i < n; i++) {
    const l = POSE[pose][B[i]] || [1, 0, 0, 0],
      p = J.parents[i];
    if (p < 0) {
      G[i] = l;
      Pp[i] = J.joints[i];
    } else {
      G[i] = mul(G[p], l);
      const off = rot(
        inv(J.align[p]),
        J.joints[i].map((v, k) => v - J.joints[p][k]),
      );
      const d = rot(G[p], off);
      Pp[i] = Pp[p].map((v, k) => v + d[k]);
    }
  }
  const P2 = new Float32Array(nv * 3),
    N2 = new Float32Array(nv * 3);
  let miny = 1e9;
  for (let i = 0; i < nv; i++) {
    const v = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]],
      m = [nor[i * 4] / 127, nor[i * 4 + 1] / 127, nor[i * 4 + 2] / 127];
    for (let k = 0; k < 4; k++) {
      const w = sw[i * 4 + k] / 255;
      if (!w) continue;
      const j = si[i * 4 + k],
        Q = mul(G[j], inv(J.align[j])),
        r = rot(
          Q,
          v.map((x, a) => x - J.joints[j][a]),
        ),
        rn = rot(Q, m);
      for (let a = 0; a < 3; a++) {
        P2[i * 3 + a] += w * (r[a] + Pp[j][a]);
        N2[i * 3 + a] += w * rn[a];
      }
    }
    miny = Math.min(miny, P2[i * 3 + 1]);
  }
  let cx = 0,
    cz = 0;
  for (let i = 0; i < nv; i++) {
    P2[i * 3 + 1] -= miny;
    cx += P2[i * 3] / nv;
    cz += P2[i * 3 + 2] / nv;
  }
  for (let i = 0; i < nv; i++) {
    P2[i * 3] -= cx;
    P2[i * 3 + 2] -= cz;
  }
  const skin = new Uint8Array(nv);
  for (let i = 0; i < nv; i++) {
    let s = 0;
    for (let k = 0; k < 4; k++) {
      const j = si[i * 4 + k];
      if (j === 4 || j === 5 || j === 9 || j === 13 || j >= 22) s += sw[i * 4 + k];
    }
    skin[i] = s > 128;
  }
  const leg = new Uint8Array(nv);
  for (let i = 0; i < nv; i++) {
    let s = 0;
    for (let k = 0; k < 4; k++) {
      const j = si[i * 4 + k];
      if (j >= 14 && j < 22) s += sw[i * 4 + k];
    }
    leg[i] = s > 128;
  }
  const out = {};
  for (const [m, f] of [
    ['mann', i => skin[i]],
    ['fabric', i => !skin[i] && !leg[i]],
    ['denim', i => !skin[i] && leg[i]],
  ]) {
    const t = [];
    for (let i = 0; i < ix.length; i += 3) if (f(ix[i])) t.push(ix[i], ix[i + 1], ix[i + 2]);
    let r = S.simplify(new Uint32Array(t), P2, 3, Math.floor((t.length * 0.34) / 3) * 3, 0.02, ['LockBorder'])[0];
    const g = { p: [], n: [], u: [], i: [] },
      rm = new Map();
    for (const i of r) {
      if (!rm.has(i)) {
        rm.set(i, g.p.length / 3);
        g.p.push(P2[i * 3], P2[i * 3 + 1], P2[i * 3 + 2]);
        const l = Math.hypot(N2[i * 3], N2[i * 3 + 1], N2[i * 3 + 2]);
        g.n.push(N2[i * 3] / l, N2[i * 3 + 1] / l, N2[i * 3 + 2] / l);
        g.u.push((uv[i * 2] / 65535) * 3, (uv[i * 2 + 1] / 65535) * 3);
      }
      g.i.push(rm.get(i));
    }
    out[m] = g;
  }
  return out;
}
