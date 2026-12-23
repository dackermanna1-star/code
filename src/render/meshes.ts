import * as THREE from 'three';
import { FRAGS } from '../shared/fraglib';
import { DETAIL, DETAIL_BIT, HERO } from '../shared/layers';
import { Mat, MATERIALS } from '../shared/materials';
import propTable from '../shared/props.json';
import { dataTexture } from './gfx';
import type { MeshData } from './meshkit';

// ------------------------------------------------------------------ tables

const KIND: Record<number, number> = {
  [Mat.Oak]: 1,
  [Mat.Plank]: 1,
  [Mat.Furniture]: 1,
  [Mat.Log]: 1,
  [Mat.Powder]: 1,
  [Mat.Slate]: 1,
  [Mat.Iron]: 2,
  [Mat.Brass]: 2,
  [Mat.Leather]: 2,
  [Mat.Cloth]: 2,
  [Mat.Velvet]: 2,
  [Mat.Straw]: 2,
  [Mat.Ceramic]: 2,
  [Mat.Books]: 2,
  [Mat.Wax]: 2,
  [Mat.Glass]: 3,
  [Mat.Wicker]: 2,
};
const NO_WEAR = new Set<number>([Mat.Marble, Mat.Plaster, Mat.Statue, Mat.Slate, Mat.Furniture]);

export function materialTable(): THREE.DataTexture {
  const n = 32,
    d = new Float32Array(n * 3 * 4);
  MATERIALS.forEach((m, i) => {
    d.set([m.side, m.top, m.end, m.inner], i * 4);
    d.set([...m.tint, m.vary], (n + i) * 4);
    d.set([m.rough, m.bevel, KIND[i] ?? 0, NO_WEAR.has(i) ? 0 : 1], (2 * n + i) * 4);
  });
  return dataTexture(d, n, 3, 'rgba32f');
}
export function layerTable(): THREE.DataTexture {
  const d = new Float32Array(128 * 4);
  HERO.forEach((l, i) => {
    d[i * 4] = l.scale;
  });
  DETAIL.forEach((l, i) => {
    d[(DETAIL_BIT + i) * 4] = l.scale;
  });
  return dataTexture(d, 128, 1, 'rgba32f');
}
export const FRAG_VERTS = Math.max(...FRAGS.map((f) => f.tris.length / 7));
export function fragTexture(): THREE.DataTexture {
  const w = FRAG_VERTS * 2 + 1,
    d = new Float32Array(w * FRAGS.length * 4);
  for (const f of FRAGS) {
    const o = f.id * w * 4;
    for (let v = 0; v < f.tris.length / 7; v++) {
      const t = f.tris;
      d.set(
        [t[v * 7]!, t[v * 7 + 1]!, t[v * 7 + 2]!, t[v * 7 + 6]!, t[v * 7 + 3]!, t[v * 7 + 4]!, t[v * 7 + 5]!, 0],
        o + v * 8,
      );
    }
    d.set([...f.c, 0], o + (w - 1) * 4);
  }
  return dataTexture(d, w, FRAGS.length, 'rgba32f');
}

// -------------------------------------------------------------- geometries

export const BOX_FACES = 36,
  BOX_FULL = 132;
/** 24 corners (one per corner and face). The first 36 indices are the faces, the rest the bevels. */
export function boxGeometry(): THREE.BufferGeometry {
  const v = new Int8Array(24 * 4),
    id = (c: number, ax: number): number => c * 3 + ax,
    idx: number[] = [];
  for (let c = 0; c < 8; c++)
    for (let ax = 0; ax < 3; ax++) v.set([c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1, ax], id(c, ax) * 4);
  const pos = (c: number): THREE.Vector3 => new THREE.Vector3(c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1);
  const tri = (a: [number, number], b: [number, number], c: [number, number], out: THREE.Vector3): void => {
    // Vertices nudged along their face normal give bevel triangles a well defined winding.
    const P = ([k, ax]: [number, number]): THREE.Vector3 => {
      const p = pos(k);
      for (let i = 0; i < 3; i++) if (i !== ax) p.setComponent(i, p.getComponent(i) * 0.8);
      return p;
    };
    const n = P(b)
      .sub(P(a))
      .cross(P(c).sub(P(a)));
    idx.push(id(...a), ...(n.dot(out) > 0 ? [id(...b), id(...c)] : [id(...c), id(...b)]));
  };
  for (let ax = 0; ax < 3; ax++)
    for (const s of [0, 1]) {
      const u = (ax + 1) % 3,
        w = (ax + 2) % 3,
        k = (i: number, j: number): number => (s << ax) | (i << u) | (j << w),
        out = new THREE.Vector3().setComponent(ax, s ? 1 : -1);
      tri([k(0, 0), ax], [k(1, 0), ax], [k(1, 1), ax], out);
      tri([k(0, 0), ax], [k(1, 1), ax], [k(0, 1), ax], out);
    }
  for (let ax = 0; ax < 3; ax++)
    for (let e = 0; e < 4; e++) {
      // Edge parallel to ax between the two other faces.
      const u = (ax + 1) % 3,
        w = (ax + 2) % 3,
        base = ((e & 1) << u) | ((e >> 1) << w),
        c0 = base,
        c1 = base | (1 << ax),
        out = new THREE.Vector3().setComponent(u, e & 1 ? 1 : -1).setComponent(w, e >> 1 ? 1 : -1);
      tri([c0, u], [c1, u], [c1, w], out);
      tri([c0, u], [c1, w], [c0, w], out);
    }
  for (let c = 0; c < 8; c++) tri([c, 0], [c, 1], [c, 2], pos(c));
  const g = new THREE.BufferGeometry();
  g.setAttribute('aCorner', new THREE.BufferAttribute(v, 4));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
  g.setDrawRange(0, BOX_FULL);
  return g;
}

/** Box plus a cluster of spikes on each end that open up where timber has snapped. */
export function splinterGeometry(): THREE.BufferGeometry {
  const box = boxGeometry(),
    v: number[] = [...(box.attributes.aCorner!.array as Int8Array)],
    sp: number[] = new Array<number>(24 * 4).fill(0),
    idx: number[] = [...(box.index!.array as Uint16Array)];
  const NY = 4,
    NZ = 2;
  for (const s of [-1, 1])
    for (let j = 0; j < NY; j++)
      for (let k = 0; k < NZ; k++) {
        const y0 = -1 + (2 * j) / NY,
          y1 = y0 + 2 / NY,
          z0 = -1 + (2 * k) / NZ,
          z1 = z0 + 2 / NZ,
          h = j * NZ + k + (s > 0 ? 20 : 0),
          b = v.length / 4;
        for (const [y, z] of [
          [y0, z0],
          [y1, z0],
          [y1, z1],
          [y0, z1],
        ] as const) {
          v.push(s, 0, 0, 0);
          sp.push(y, z, h, 1);
        }
        v.push(s, 0, 0, 0);
        sp.push((y0 + y1) / 2, (z0 + z1) / 2, h, 2);
        for (let e = 0; e < 4; e++) {
          const p = b + e,
            q = b + ((e + 1) % 4);
          if (s > 0) idx.push(p, q, b + 4);
          else idx.push(q, p, b + 4);
        }
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('aCorner', new THREE.BufferAttribute(new Int8Array(v), 4));
  g.setAttribute('aSpike', new THREE.BufferAttribute(new Float32Array(sp), 4));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
  return g;
}

export function meshGeometry(m: MeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(),
    n = m.pos.length / 3;
  const nr = new Int8Array(n * 4);
  for (let i = 0; i < n; i++) {
    nr[i * 4] = m.nrm[i * 3]! * 127;
    nr[i * 4 + 1] = m.nrm[i * 3 + 1]! * 127;
    nr[i * 4 + 2] = m.nrm[i * 3 + 2]! * 127;
  }
  g.setAttribute('aPos', new THREE.BufferAttribute(m.pos, 3));
  g.setAttribute('aNrm', new THREE.BufferAttribute(nr, 4, true));
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    uv[i * 2] = m.uv[i * 2]! / 8;
    uv[i * 2 + 1] = (1 - m.uv[i * 2 + 1]!) / 8;
  }
  g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aLayer', new THREE.BufferAttribute(m.layer, 1));
  g.setAttribute('aTint', new THREE.BufferAttribute(m.tint, 4, true));
  g.setIndex(new THREE.BufferAttribute(m.idx, 1));
  return g;
}

/** Unit cylinder: radius 1, half height 1. aLayer 0 = side, 1 = ends; the shader picks the material. */
export function cylinderMesh(): MeshData {
  const N = 18,
    pos: number[] = [],
    nrm: number[] = [],
    uv: number[] = [],
    layer: number[] = [],
    idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2,
      c = Math.cos(a),
      s = Math.sin(a);
    for (const y of [-1, 1]) {
      pos.push(c, y, s);
      nrm.push(c, 0, s);
      uv.push(i / N, 0);
      layer.push(0);
    }
  }
  for (let i = 0; i < N; i++) {
    const b = i * 2;
    idx.push(b, b + 1, b + 3, b, b + 3, b + 2);
  }
  for (const y of [-1, 1]) {
    const c = pos.length / 3;
    pos.push(0, y, 0);
    nrm.push(0, y, 0);
    uv.push(0, 0);
    layer.push(1);
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      pos.push(Math.cos(a), y, Math.sin(a));
      nrm.push(0, y, 0);
      uv.push(0, 0);
      layer.push(1);
    }
    for (let i = 0; i < N; i++)
      if (y > 0) idx.push(c, c + 2 + i, c + 1 + i);
      else idx.push(c, c + 1 + i, c + 2 + i);
  }
  return {
    pos: new Float32Array(pos),
    nrm: new Float32Array(nrm),
    uv: new Float32Array(uv),
    layer: new Float32Array(layer),
    tint: new Uint8Array(layer.length * 4),
    idx: new Uint16Array(idx),
  };
}

interface MeshRange {
  v0: number;
  vc: number;
  i0: number;
  ic: number;
  lods: { i0: number; ic: number; err: number }[];
}
/** One mesh in several levels of detail; `err` is how far a level strays from the scan, metres. */
export interface Levels {
  geo: THREE.BufferGeometry;
  err: number;
}
/** Vertex data of the scanned props, shared by all sub-meshes. */
export class PropGeometry {
  private readonly verts: THREE.InterleavedBuffer;
  private readonly idx: Uint16Array;
  private readonly uvs: Uint16Array;
  private readonly bytes: Int8Array;
  private readonly pieces: MeshRange[];
  constructor(bin: ArrayBuffer) {
    const [vb, ib] = new Uint32Array(bin, 0, 2) as unknown as [number, number];
    this.verts = new THREE.InterleavedBuffer(new Int16Array(bin, 16, vb / 2), 8);
    this.bytes = new Int8Array(bin, 16, vb);
    this.uvs = new Uint16Array(bin, 16, vb / 2);
    this.idx = new Uint16Array(bin, 16 + vb, ib / 2);
    this.pieces = propTable.props.flatMap((p) => p.pieces);
  }
  whole(k: number): Levels[] {
    return this.levels(propTable.props[k]!.whole);
  }
  piece(k: number): Levels[] {
    return this.levels(this.pieces[k]!);
  }
  private levels(r: MeshRange): Levels[] {
    const full = this.make(r);
    return [
      { geo: full, err: 0 },
      ...r.lods.map((l) => {
        const geo = new THREE.BufferGeometry();
        for (const [name, a] of Object.entries(full.attributes)) geo.setAttribute(name, a);
        geo.setIndex(new THREE.BufferAttribute(this.idx.slice(l.i0, l.i0 + l.ic), 1));
        return { geo, err: l.err };
      }),
    ];
  }
  private make(r: MeshRange): THREE.BufferGeometry {
    const n = r.vc,
      pos = new Float32Array(n * 3),
      nr = new Int8Array(n * 4),
      uv = new Uint16Array(n * 2),
      layer = new Float32Array(n),
      a = this.verts.array as Int16Array;
    for (let i = 0; i < n; i++) {
      const v = (r.v0 + i) * 8,
        w = (r.v0 + i) * 16;
      for (let c = 0; c < 3; c++) {
        pos[i * 3 + c] = a[v + c]! / 10000;
        nr[i * 4 + c] = this.bytes[w + 8 + c]!;
      }
      layer[i] = a[v + 3]!;
      uv[i * 2] = this.uvs[v + 6]!;
      uv[i * 2 + 1] = this.uvs[v + 7]!;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('aPos', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aNrm', new THREE.BufferAttribute(nr, 4, true));
    g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2, true));
    g.setAttribute('aLayer', new THREE.BufferAttribute(layer, 1));
    g.setIndex(new THREE.BufferAttribute(this.idx.slice(r.i0, r.i0 + r.ic), 1));
    return g;
  }
}
