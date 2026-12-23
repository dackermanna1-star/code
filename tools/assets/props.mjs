import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier as S } from 'meshoptimizer';
import fs from 'fs';
import CFG from './props.cfg.mjs';
await S.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const OUT = '/home/user/code/assets/props/';
fs.mkdirSync(OUT, { recursive: true });
const cache = {};
const man = {};
const chunks = [];
let off = 0;
const mats = {};
const push = ta => {
  const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength);
  const o = off;
  chunks.push(b);
  off += b.length;
  const p = (4 - (off % 4)) % 4;
  if (p) {
    chunks.push(Buffer.alloc(p));
    off += p;
  }
  return o;
};
let tot = 0;
for (const [id, c] of Object.entries(CFG)) {
  const f = '../ph/' + c.src + '/' + c.src + '.gltf';
  if (!fs.existsSync(f)) {
    console.log('missing', id);
    continue;
  }
  const d = (cache[c.src] ||= await io.read(f));
  const G = new Map();
  let mn = [1e9, 1e9, 1e9],
    mx = [-1e9, -1e9, -1e9];
  for (const n of d.getRoot().listNodes()) {
    const m = n.getMesh();
    if (!m || (c.nodes && !c.nodes.test(n.getName()))) continue;
    const w = n.getWorldMatrix();
    const it = [w[0], w[1], w[2], w[4], w[5], w[6], w[8], w[9], w[10]];
    for (const p of m.listPrimitives()) {
      const mt = p.getMaterial();
      const nm = mt.getName();
      let g = G.get(nm);
      if (!g) G.set(nm, (g = { mt, pos: [], nor: [], uv: [], ix: [] }));
      const base = g.pos.length / 3;
      const P = p.getAttribute('POSITION'),
        N = p.getAttribute('NORMAL'),
        U = p.getAttribute('TEXCOORD_0');
      const v = [0, 0, 0],
        u = [0, 0];
      for (let i = 0; i < P.getCount(); i++) {
        P.getElement(i, v);
        const q = [0, 1, 2].map(k => w[k] * v[0] + w[4 + k] * v[1] + w[8 + k] * v[2] + w[12 + k]);
        g.pos.push(...q);
        q.forEach((x, k) => {
          mn[k] = Math.min(mn[k], x);
          mx[k] = Math.max(mx[k], x);
        });
        N.getElement(i, v);
        const r = [0, 1, 2].map(k => it[k] * v[0] + it[3 + k] * v[1] + it[6 + k] * v[2]);
        const l = Math.hypot(...r) || 1;
        g.nor.push(r[0] / l, r[1] / l, r[2] / l);
        U.getElement(i, u);
        g.uv.push(u[0], u[1]);
      }
      const I = p.getIndices();
      for (let i = 0; i < I.getCount(); i++) g.ix.push(base + I.getScalar(i));
    }
  }
  if (!G.size) {
    console.log('nonode', id);
    continue;
  }
  const org = c.raw ? [0, 0, 0] : [(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2];
  const all = [...G.values()].reduce((s, g) => s + g.ix.length / 3, 0);
  const subs = [];
  let t0 = 0,
    t1 = 0;
  for (const [nm, g] of G) {
    const nv = g.pos.length / 3;
    const pos = new Float32Array(nv * 3);
    for (let i = 0; i < nv * 3; i++) pos[i] = g.pos[i] - org[i % 3];
    const nor = new Float32Array(g.nor),
      uv = new Float32Array(g.uv);
    let ix = new Uint32Array(g.ix);
    const att = new Float32Array(nv * 5);
    for (let i = 0; i < nv; i++) {
      att.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]], i * 5);
    }
    const share = ix.length / 3 / all;
    const cut = g.mt.getAlphaMode() != 'OPAQUE';
    const tgt = Math.max(12, Math.round(c.t * share));
    const simp = (ii, t, e) => {
      if (ii.length / 3 <= t) return ii;
      if (cut) {
        // foliage: drop whole leaves via sloppy pruning
        let r = S.simplifyWithAttributes(ii, pos, 3, att, 5, [0.2, 0.2, 0.2, 0.1, 0.1], null, t * 3, e, [])[0];
        return r;
      }
      let r = S.simplifyWithAttributes(ii, pos, 3, att, 5, [0.3, 0.3, 0.3, 0.4, 0.4], null, t * 3, e, [])[0];
      if (r.length > t * 3 * 1.6) r = S.simplify(r, pos, 3, t * 3, e * 3, [])[0];
      if (r.length > t * 3 * 3) r = S.simplifySloppy(r, pos, 3, null, t * 3, e * 4)[0];
      return r;
    };
    const l0 = simp(ix, tgt, 0.02);
    const l1 = simp(l0, Math.max(8, Math.round(tgt * 0.22)), 0.08);
    // compact
    const rm = new Int32Array(nv).fill(-1);
    let k = 0;
    const ord = [];
    for (const i of l0)
      if (rm[i] < 0) {
        rm[i] = k++;
        ord.push(i);
      }
    for (const i of l1)
      if (rm[i] < 0) {
        rm[i] = k++;
        ord.push(i);
      }
    let umin = [1e9, 1e9],
      umax = [-1e9, -1e9];
    for (const i of ord) {
      for (let q = 0; q < 2; q++) {
        umin[q] = Math.min(umin[q], uv[i * 2 + q]);
        umax[q] = Math.max(umax[q], uv[i * 2 + q]);
      }
    }
    const us = [Math.max(umax[0] - umin[0], 1e-5), Math.max(umax[1] - umin[1], 1e-5)];
    const p2 = new Float32Array(k * 3),
      n2 = new Int8Array(k * 4),
      u2 = new Uint16Array(k * 2);
    ord.forEach((i, j) => {
      p2.set(pos.subarray(i * 3, i * 3 + 3), j * 3);
      for (let q = 0; q < 3; q++) n2[j * 4 + q] = Math.round(nor[i * 3 + q] * 127);
      for (let q = 0; q < 2; q++) u2[j * 2 + q] = Math.round(((uv[i * 2 + q] - umin[q]) / us[q]) * 65535);
    });
    const i0 = new Uint16Array(l0.length),
      i1 = new Uint16Array(l1.length);
    if (k > 65535) console.log('BIG', id, k);
    l0.forEach((x, j) => (i0[j] = rm[x]));
    l1.forEach((x, j) => (i1[j] = rm[x]));
    const mkey = c.src + '.' + nm.replace(/[^a-z0-9_]/gi, '') + '.' + c.tex;
    const T = t => (t ? 'ph/' + c.src + '/' + t.getURI() : null);
    mats[mkey] ||= {
      size: c.tex,
      cut,
      color: T(g.mt.getBaseColorTexture()),
      arm: T(g.mt.getMetallicRoughnessTexture()),
      nor: T(g.mt.getNormalTexture()),
      bf: g.mt.getBaseColorFactor(),
      rf: g.mt.getRoughnessFactor(),
      mf: g.mt.getMetallicFactor(),
    };
    subs.push({
      m: mkey,
      nv: k,
      p: push(p2),
      n: push(n2),
      u: push(u2),
      i0: push(i0),
      c0: i0.length,
      i1: push(i1),
      c1: i1.length,
      ub: [umin[0], umin[1], us[0], us[1]].map(x => +x.toFixed(5)),
    });
    t0 += i0.length / 3;
    t1 += i1.length / 3;
  }
  man[id] = { s: subs, b: [...mn.map((x, i) => +(x - org[i]).toFixed(3)), ...mx.map((x, i) => +(x - org[i]).toFixed(3))] };
  tot += t0;
  if (t0 > c.t * 1.8) console.log(id, 't', t0, t1, 'over');
}
fs.writeFileSync(OUT + 'props.bin', Buffer.concat(chunks));
fs.writeFileSync(OUT + 'props.json', JSON.stringify(man));
fs.writeFileSync('../propmats.json', JSON.stringify(mats));
console.log(Object.keys(man).length, 'props', Object.keys(mats).length, 'mats', tot, 'tris', (off / 1e6).toFixed(1), 'MB');
