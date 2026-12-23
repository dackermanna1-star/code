import * as THREE from 'three';
import { Flag, Shape, type ElementStore } from '../shared/elements';
import { FRAGS } from '../shared/fraglib';
import { GEN } from '../shared/gen';
import { DETAIL, DETAIL_BIT, HERO } from '../shared/layers';
import { Mat, MATERIALS } from '../shared/materials';
import propTable from '../shared/props.json';
import { ELEMENT_FS, ELEMENT_VS, PANE_FS, PANE_SHADOW_FS, SHADOW_FS } from './elements.glsl';
import { genMesh } from './genmeshes';
import { data3D, dataTexture, material, type UniformMap, variant } from './gfx';
import type { MeshData } from './meshkit';
import type { MaterialTextures } from './textures';

const STRIDE = 20;
/** Static stones are batched per cell of this size (metres) for culling and LOD. */
const CELL: readonly [number, number, number] = [12, 8, 12];
export const MAX_BODIES = 4096;
const BODY_ROWS = MAX_BODIES / 64;

export type ViewId = 'g' | 'near' | 'mid' | 'far' | 'glass';

interface Bucket {
  key: string; geo: THREE.InstancedBufferGeometry; buf: THREE.InstancedInterleavedBuffer;
  ids: Int32Array; n: number; cap: number;
  /** Culling bounds for static cells. */
  box: THREE.Box3 | null;
  main: THREE.Mesh; shadow: THREE.Mesh | null; glass: THREE.Mesh | null;
  lod: boolean; dirtyLo: number; dirtyHi: number;
}

/** Draws the whole element store with instancing; static and dynamic parts share shaders. */
export class ElementRenderer {
  readonly gScene = new THREE.Scene(); readonly shadowScene = new THREE.Scene(); readonly glassScene = new THREE.Scene();
  readonly bodies: THREE.DataTexture; readonly bodyData = new Float32Array(64 * 4 * 4 * BODY_ROWS);
  readonly uniforms: UniformMap;
  /** Per-element render state, 0..255. */
  readonly soot: Uint8Array; readonly damage: Uint8Array; readonly burn: Uint8Array; readonly heat: Uint8Array;
  readonly shadowVP = { value: new THREE.Matrix4() };
  private readonly buckets = new Map<string, Bucket>();
  private readonly where: (Bucket | null)[]; private readonly slot: Int32Array;
  private readonly mats = new Map<string, { main: THREE.RawShaderMaterial; far: THREE.RawShaderMaterial; shadow: THREE.RawShaderMaterial | null; glass: THREE.RawShaderMaterial | null }>();
  private readonly geos: { box: THREE.BufferGeometry; wood: THREE.BufferGeometry; cyl: THREE.BufferGeometry; props: PropGeometry; gen: THREE.BufferGeometry[] };
  private readonly frustum = new THREE.Frustum();
  drawn = 0;
  /** Cells closer than this get rounded edges, metres. */
  lodDist = 26;

  constructor(readonly store: ElementStore, textures: MaterialTextures, props: ArrayBuffer, shared: UniformMap) {
    const cap = store.cap;
    this.soot = new Uint8Array(cap); this.damage = new Uint8Array(cap); this.burn = new Uint8Array(cap); this.heat = new Uint8Array(cap);
    this.where = new Array<Bucket | null>(cap).fill(null); this.slot = new Int32Array(cap);
    this.bodies = dataTexture(this.bodyData, 256, BODY_ROWS, 'rgba32f');
    this.uniforms = {
      uHeroC: { value: textures.hero.albedo }, uHeroN: { value: textures.hero.normal }, uHeroM: { value: textures.hero.orm },
      uDetC: { value: textures.detail.albedo }, uDetN: { value: textures.detail.normal }, uDetM: { value: textures.detail.orm },
      uMatTab: { value: materialTable() }, uLayerTab: { value: layerTable() }, uBodies: { value: this.bodies },
      uFragTex: { value: fragTexture() }, uStepsPerFrame: { value: 1 }, ...shared,
    };
    this.geos = { box: boxGeometry(), wood: splinterGeometry(), cyl: meshGeometry(cylinderMesh()), props: new PropGeometry(props), gen: GEN.map((g) => meshGeometry(genMesh(g.id))) };
    for (let i = 0; i < store.n; i++) this.place(i);
    this.flush();
  }

  /** Show the store as it is now, without any trace of earlier damage. */
  reset(): void {
    for (const b of this.buckets.values()) { b.n = 0; b.geo.instanceCount = 0; b.dirtyLo = 1e9; b.dirtyHi = -1; }
    this.where.fill(null); for (const a of [this.soot, this.damage, this.burn, this.heat]) a.fill(0); this.bodyData.fill(0); this.bodies.needsUpdate = true;
    for (let i = 0; i < this.store.n; i++) this.place(i); this.flush();
  }

  /** Add one invisible instance of every kind of geometry so its shaders exist. Returns the way back. */
  rehearse(): () => void {
    const s = this.store, added: Bucket[] = []; const try1 = (key: string, i: number): void => { const b = this.bucket(key, i); if (b.n) return; b.geo.instanceCount = 1; b.n = 1; (b.buf.array as Float32Array).fill(0); b.buf.needsUpdate = true; added.push(b); };
    for (const k of ['box', 'pane', 'pane-s', 'wood', 'frag']) try1(k, 0); for (let i = 0; i < s.n; i++) if (s.shape[i] === Shape.Prop) { try1(`piece:${0}`, i); break; }
    return () => { for (const b of added) { b.n = 0; b.geo.instanceCount = 0; } };
  }

  /** (Re)insert an element after creation, detachment or any change of its record. */
  place(i: number): void {
    const s = this.store, key = s.body[i]! < 0 ? '' : this.keyOf(i), old = this.where[i];
    if (old && old.key !== key) this.remove(i);
    if (!key) return;
    if (this.where[i]) { this.write(i); return; }
    const b = this.bucket(key, i);
    if (b.n >= b.cap) this.grow(b);
    b.ids[b.n] = i; this.where[i] = b; this.slot[i] = b.n++;
    this.write(i);
  }
  remove(i: number): void {
    const b = this.where[i];
    if (!b) return;
    const k = this.slot[i]!, last = --b.n, m = b.ids[last]!;
    if (k !== last) { b.ids[k] = m; this.slot[m] = k; (b.buf.array as Float32Array).copyWithin(k * STRIDE, last * STRIDE, (last + 1) * STRIDE); this.touch(b, k); }
    this.where[i] = null;
    b.geo.instanceCount = b.n;
  }

  private keyOf(i: number): string {
    const s = this.store, sh = s.shape[i]!, dyn = s.body[i]! > 0 || s.group[i]! > 0;
    if (sh === Shape.Box) {
      if (s.flags[i]! & Flag.Pane && s.mat[i] === Mat.Glass) return dyn ? 'pane' : 'pane-s';
      if (dyn) return 'box';
      return `box:${Math.floor(s.pos[i * 3]! / CELL[0])},${Math.floor(s.pos[i * 3 + 1]! / CELL[1])},${Math.floor(s.pos[i * 3 + 2]! / CELL[2])}`;
    }
    switch (sh) {
      case Shape.Wood: return 'wood';
      case Shape.Frag: case Shape.Shard: return 'frag';
      case Shape.Cyl: return 'cyl';
      case Shape.Prop: return `prop:${s.sub[i]}`;
      case Shape.Piece: return `piece:${s.sub[i]}`;
      default: return `gen:${s.sub[i]}`;
    }
  }

  private material(kind: string) {
    let m = this.mats.get(kind);
    if (m) return m;
    const [geom, extra] = kind.split('+'), D = (o: Record<string, unknown>) => ({ GEOM: Number(geom), ...(extra ? { [extra]: 1 } : {}), ...o });
    const pane = extra === 'PANE', un = (o: UniformMap): UniformMap => ({ ...this.uniforms, uMeshHalf: { value: new THREE.Vector3(1, 1, 1) }, ...o });
    const side = geom === '2' ? THREE.FrontSide : THREE.FrontSide;
    m = {
      main: material(`g${kind}`, ELEMENT_VS, pane ? PANE_FS : ELEMENT_FS, un({ uBevel: { value: 1 } }), { defines: D({}), side }),
      far: material(`g${kind}far`, ELEMENT_VS, pane ? PANE_FS : ELEMENT_FS, un({ uBevel: { value: 0 } }), { defines: D({}), side }),
      shadow: pane ? null : material(`s${kind}`, ELEMENT_VS, SHADOW_FS, un({ uBevel: { value: 0 }, uShadowVP: this.shadowVP }), { defines: D({ SHADOW: 1 }), side: THREE.DoubleSide, colorWrite: false }),
      glass: pane ? material('glass-map', ELEMENT_VS, PANE_SHADOW_FS, un({ uBevel: { value: 0 }, uShadowVP: this.shadowVP }), { defines: D({ SHADOW: 1 }), side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendEquationAlpha: THREE.MinEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, depthTest: false }) : null,
    };
    this.mats.set(kind, m);
    return m;
  }

  private bucket(key: string, i: number): Bucket {
    let b = this.buckets.get(key);
    if (b) return b;
    const [type, arg] = key.split(':'), cellKey = type === 'box' && arg !== undefined;
    let src: THREE.BufferGeometry, kind: string;
    switch (type) {
      case 'box': src = this.geos.box; kind = '0'; break;
      case 'pane': case 'pane-s': src = this.geos.box; kind = '0+PANE'; break;
      case 'wood': src = this.geos.wood; kind = '3'; break;
      case 'frag': src = new THREE.BufferGeometry(); src.setDrawRange(0, FRAG_VERTS); kind = '2'; break;
      case 'cyl': src = this.geos.cyl; kind = '1+CYL'; break;
      case 'prop': src = this.geos.props.whole(Number(arg)); kind = '1'; break;
      case 'piece': src = this.geos.props.piece(Number(arg)); kind = '1'; break;
      default: src = this.geos.gen[Number(arg)]!; kind = '1+TINTED';
    }
    const cap = cellKey ? 64 : type === 'box' ? 2048 : type === 'frag' ? 1024 : type === 'wood' ? 256 : 8;
    const geo = new THREE.InstancedBufferGeometry();
    for (const [n, a] of Object.entries(src.attributes)) geo.setAttribute(n, a);
    if (src.index) geo.setIndex(src.index);
    geo.setDrawRange(src.drawRange.start, src.drawRange.count);
    const m = this.material(kind);
    b = { key, geo, buf: null!, ids: new Int32Array(cap), n: 0, cap, box: cellKey ? new THREE.Box3() : null, main: new THREE.Mesh(geo, m.main), shadow: m.shadow ? new THREE.Mesh(geo, m.shadow) : null, glass: m.glass ? new THREE.Mesh(geo, m.glass) : null, lod: cellKey, dirtyLo: 1e9, dirtyHi: -1 };
    this.alloc(b, cap);
    if (b.box) { const c = arg!.split(',').map(Number); b.box.min.set(c[0]! * CELL[0], c[1]! * CELL[1], c[2]! * CELL[2]); b.box.max.copy(b.box.min).add(new THREE.Vector3(...CELL)).addScalar(1.2); b.box.min.addScalar(-1.2); }
    for (const o of [b.main, b.shadow, b.glass]) if (o) { o.frustumCulled = false; o.matrixAutoUpdate = false; o.userData.bucket = b; }
    this.gScene.add(b.main); if (b.shadow) this.shadowScene.add(b.shadow); if (b.glass) this.glassScene.add(b.glass);
    if (type === 'prop' || type === 'piece' || type === 'cyl' || type === 'gen') {
      // Mesh vertices are stored at true size; scale by the instance half extents.
      const h = type === 'cyl' ? [1, 1, 1] : [this.store.half[i * 3]!, this.store.half[i * 3 + 1]!, this.store.half[i * 3 + 2]!];
      const own = this.material(kind), size = { uMeshHalf: { value: new THREE.Vector3(h[0], h[1], h[2]) } };
      b.main.material = variant(own.main, size); b.shadow!.material = variant(own.shadow!, size);
    }
    this.buckets.set(key, b);
    return b;
  }
  private alloc(b: Bucket, cap: number): void {
    const a = new Float32Array(cap * STRIDE);
    if (b.buf) { a.set(b.buf.array as Float32Array); b.geo.dispose(); }
    b.buf = new THREE.InstancedInterleavedBuffer(a, STRIDE); b.buf.setUsage(THREE.DynamicDrawUsage);
    (['iPos', 'iQuat', 'iHalf', 'iShape', 'iMat'] as const).forEach((n, k) => b.geo.setAttribute(n, new THREE.InterleavedBufferAttribute(b.buf, 4, k * 4)));
    b.geo.instanceCount = b.n;
    const ids = new Int32Array(cap); ids.set(b.ids.subarray(0, b.n)); b.ids = ids; b.cap = cap;
  }
  private grow(b: Bucket): void { this.alloc(b, b.cap * 2); b.dirtyLo = 0; b.dirtyHi = b.n; }
  private touch(b: Bucket, k: number): void { b.dirtyLo = Math.min(b.dirtyLo, k); b.dirtyHi = Math.max(b.dirtyHi, k); }

  /** Copy one element's record to its instance slot. */
  write(i: number): void {
    const b = this.where[i];
    if (!b) return;
    const s = this.store, a = b.buf.array as Float32Array, k = this.slot[i]!, o = k * STRIDE, f = s.flags[i]!;
    a[o] = s.pos[i * 3]!; a[o + 1] = s.pos[i * 3 + 1]!; a[o + 2] = s.pos[i * 3 + 2]!; a[o + 3] = s.body[i]!;
    a[o + 4] = s.quat[i * 4]!; a[o + 5] = s.quat[i * 4 + 1]!; a[o + 6] = s.quat[i * 4 + 2]!; a[o + 7] = s.quat[i * 4 + 3]!;
    a[o + 8] = s.half[i * 3]!; a[o + 9] = s.half[i * 3 + 1]!; a[o + 10] = s.half[i * 3 + 2]!; a[o + 11] = s.sub[i]!;
    a[o + 12] = s.shp[i * 4]!; a[o + 13] = s.shp[i * 4 + 1]!; a[o + 14] = s.shp[i * 4 + 2]!; a[o + 15] = s.shp[i * 4 + 3]!;
    a[o + 16] = s.mat[i]! + s.pattern[i]! * 32 + (f & Flag.JagL ? 256 : 0) + (f & Flag.JagR ? 512 : 0);
    a[o + 17] = s.seed[i]!; a[o + 18] = this.soot[i]! + this.damage[i]! * 256; a[o + 19] = this.burn[i]! + this.heat[i]! * 256;
    b.geo.instanceCount = b.n;
    this.touch(b, k);
  }

  /** Schedule uploads of everything written since the last call. */
  flush(): void {
    for (const b of this.buckets.values()) {
      if (b.dirtyHi < b.dirtyLo) continue;
      if (b.dirtyHi - b.dirtyLo < b.cap * 0.7) b.buf.addUpdateRange(b.dirtyLo * STRIDE, (b.dirtyHi - b.dirtyLo + 1) * STRIDE);
      b.buf.needsUpdate = true; b.dirtyLo = 1e9; b.dirtyHi = -1;
    }
  }

  /** Select what a view draws: frustum culling per cell, bevel LOD by distance. */
  prepare(view: ViewId, vp: THREE.Matrix4, eye: THREE.Vector3, occluded?: (key: string) => boolean): void {
    const lodDist = this.lodDist;
    this.frustum.setFromProjectionMatrix(vp);
    this.drawn = 0;
    for (const b of this.buckets.values()) {
      let vis = b.n > 0;
      if (vis && b.box) { vis = this.frustum.intersectsBox(b.box); if (vis && occluded?.(b.key)) vis = false; }
      if (view === 'g') {
        b.main.visible = vis;
        if (vis && b.lod) {
          const near = b.box!.distanceToPoint(eye) < lodDist, m = this.material('0');
          b.main.material = near ? m.main : m.far;
          b.geo.setDrawRange(0, near ? BOX_FULL : BOX_FACES);
        }
      } else if (view === 'glass') { if (b.glass) b.glass.visible = vis; } else if (b.shadow) {
        b.shadow.visible = vis && !(view === 'far' && !b.box && b.key !== 'box' && b.key !== 'cyl');
        if (b.lod || b.key === 'box') b.geo.setDrawRange(0, BOX_FACES);
      }
      if (vis) this.drawn += b.n;
    }
    if (view === 'g') { const d = this.buckets.get('box'); d?.geo.setDrawRange(0, BOX_FULL); }
  }
  staticCells(): { key: string; box: THREE.Box3 }[] { return [...this.buckets.values()].filter((b) => b.box && b.n).map((b) => ({ key: b.key, box: b.box! })); }

  setBody(slot: number, prev: ArrayLike<number>, po: number, cur: ArrayLike<number>, co: number): void {
    const o = slot * 16, d = this.bodyData;
    d[o] = prev[po]!; d[o + 1] = prev[po + 1]!; d[o + 2] = prev[po + 2]!; d[o + 4] = prev[po + 3]!; d[o + 5] = prev[po + 4]!; d[o + 6] = prev[po + 5]!; d[o + 7] = prev[po + 6]!;
    d[o + 8] = cur[co]!; d[o + 9] = cur[co + 1]!; d[o + 10] = cur[co + 2]!; d[o + 12] = cur[co + 3]!; d[o + 13] = cur[co + 4]!; d[o + 14] = cur[co + 5]!; d[o + 15] = cur[co + 6]!;
  }
}

// ------------------------------------------------------------------ tables

const KIND: Record<number, number> = { [Mat.Oak]: 1, [Mat.Plank]: 1, [Mat.Furniture]: 1, [Mat.Log]: 1, [Mat.Powder]: 1, [Mat.Slate]: 1, [Mat.Iron]: 2, [Mat.Brass]: 2, [Mat.Leather]: 2, [Mat.Cloth]: 2, [Mat.Velvet]: 2, [Mat.Straw]: 2, [Mat.Ceramic]: 2, [Mat.Books]: 2, [Mat.Wax]: 2, [Mat.Glass]: 3, [Mat.Wicker]: 2 };
const NO_WEAR = new Set<number>([Mat.Marble, Mat.Plaster, Mat.Statue, Mat.Slate, Mat.Furniture]);

function materialTable(): THREE.DataTexture {
  const n = 32, d = new Float32Array(n * 3 * 4);
  MATERIALS.forEach((m, i) => {
    d.set([m.side, m.top, m.end, m.inner], i * 4); d.set([...m.tint, m.vary], (n + i) * 4); d.set([m.rough, m.bevel, KIND[i] ?? 0, NO_WEAR.has(i) ? 0 : 1], (2 * n + i) * 4);
  });
  return dataTexture(d, n, 3, 'rgba32f');
}
export function layerTable(): THREE.DataTexture {
  const d = new Float32Array(128 * 4);
  HERO.forEach((l, i) => { d[i * 4] = l.scale; }); DETAIL.forEach((l, i) => { d[(DETAIL_BIT + i) * 4] = l.scale; });
  return dataTexture(d, 128, 1, 'rgba32f');
}
const FRAG_VERTS = Math.max(...FRAGS.map((f) => f.tris.length / 7));
function fragTexture(): THREE.DataTexture {
  const w = FRAG_VERTS * 2 + 1, d = new Float32Array(w * FRAGS.length * 4);
  for (const f of FRAGS) {
    const o = f.id * w * 4;
    for (let v = 0; v < f.tris.length / 7; v++) { const t = f.tris; d.set([t[v * 7]!, t[v * 7 + 1]!, t[v * 7 + 2]!, t[v * 7 + 6]!, t[v * 7 + 3]!, t[v * 7 + 4]!, t[v * 7 + 5]!, 0], o + v * 8); }
    d.set([...f.c, 0], o + (w - 1) * 4);
  }
  return dataTexture(d, w, FRAGS.length, 'rgba32f');
}

// -------------------------------------------------------------- geometries

const BOX_FACES = 36, BOX_FULL = 132;
/** 24 corners (one per corner and face). The first 36 indices are the faces, the rest the bevels. */
function boxGeometry(): THREE.BufferGeometry {
  const v = new Int8Array(24 * 4), id = (c: number, ax: number): number => c * 3 + ax, idx: number[] = [];
  for (let c = 0; c < 8; c++) for (let ax = 0; ax < 3; ax++) v.set([c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1, ax], id(c, ax) * 4);
  const pos = (c: number): THREE.Vector3 => new THREE.Vector3(c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1);
  const tri = (a: [number, number], b: [number, number], c: [number, number], out: THREE.Vector3): void => {
    // Vertices nudged along their face normal give bevel triangles a well defined winding.
    const P = ([k, ax]: [number, number]): THREE.Vector3 => { const p = pos(k); for (let i = 0; i < 3; i++) if (i !== ax) p.setComponent(i, p.getComponent(i) * 0.8); return p; };
    const n = P(b).sub(P(a)).cross(P(c).sub(P(a)));
    idx.push(id(...a), ...(n.dot(out) > 0 ? [id(...b), id(...c)] : [id(...c), id(...b)]));
  };
  for (let ax = 0; ax < 3; ax++) for (const s of [0, 1]) {
    const u = (ax + 1) % 3, w = (ax + 2) % 3, k = (i: number, j: number): number => (s << ax) | (i << u) | (j << w), out = new THREE.Vector3().setComponent(ax, s ? 1 : -1);
    tri([k(0, 0), ax], [k(1, 0), ax], [k(1, 1), ax], out); tri([k(0, 0), ax], [k(1, 1), ax], [k(0, 1), ax], out);
  }
  for (let ax = 0; ax < 3; ax++) for (let e = 0; e < 4; e++) {
    // Edge parallel to ax between the two other faces.
    const u = (ax + 1) % 3, w = (ax + 2) % 3, base = ((e & 1) << u) | ((e >> 1) << w), c0 = base, c1 = base | (1 << ax), out = new THREE.Vector3().setComponent(u, e & 1 ? 1 : -1).setComponent(w, e >> 1 ? 1 : -1);
    tri([c0, u], [c1, u], [c1, w], out); tri([c0, u], [c1, w], [c0, w], out);
  }
  for (let c = 0; c < 8; c++) tri([c, 0], [c, 1], [c, 2], pos(c));
  const g = new THREE.BufferGeometry();
  g.setAttribute('aCorner', new THREE.BufferAttribute(v, 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
  g.setDrawRange(0, BOX_FULL);
  return g;
}

/** Box plus a cluster of spikes on each end that open up where timber has snapped. */
function splinterGeometry(): THREE.BufferGeometry {
  const box = boxGeometry(), v: number[] = [...(box.attributes.aCorner!.array as Int8Array)], sp: number[] = new Array<number>(24 * 4).fill(0), idx: number[] = [...(box.index!.array as Uint16Array)];
  const NY = 4, NZ = 2;
  for (const s of [-1, 1]) for (let j = 0; j < NY; j++) for (let k = 0; k < NZ; k++) {
    const y0 = -1 + (2 * j) / NY, y1 = y0 + 2 / NY, z0 = -1 + (2 * k) / NZ, z1 = z0 + 2 / NZ, h = j * NZ + k + (s > 0 ? 20 : 0), b = v.length / 4;
    for (const [y, z] of [[y0, z0], [y1, z0], [y1, z1], [y0, z1]] as const) { v.push(s, 0, 0, 0); sp.push(y, z, h, 1); }
    v.push(s, 0, 0, 0); sp.push((y0 + y1) / 2, (z0 + z1) / 2, h, 2);
    for (let e = 0; e < 4; e++) { const p = b + e, q = b + ((e + 1) % 4); if (s > 0) idx.push(p, q, b + 4); else idx.push(q, p, b + 4); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('aCorner', new THREE.BufferAttribute(new Int8Array(v), 4)); g.setAttribute('aSpike', new THREE.BufferAttribute(new Float32Array(sp), 4));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
  return g;
}

export function meshGeometry(m: MeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), n = m.pos.length / 3;
  const nr = new Int8Array(n * 4); for (let i = 0; i < n; i++) { nr[i * 4] = m.nrm[i * 3]! * 127; nr[i * 4 + 1] = m.nrm[i * 3 + 1]! * 127; nr[i * 4 + 2] = m.nrm[i * 3 + 2]! * 127; }
  g.setAttribute('aPos', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('aNrm', new THREE.BufferAttribute(nr, 4, true));
  const uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = m.uv[i * 2]! / 8; uv[i * 2 + 1] = (1 - m.uv[i * 2 + 1]!) / 8; }
  g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aLayer', new THREE.BufferAttribute(m.layer, 1));
  g.setAttribute('aTint', new THREE.BufferAttribute(m.tint, 4, true));
  g.setIndex(new THREE.BufferAttribute(m.idx, 1));
  return g;
}

/** Unit cylinder: radius 1, half height 1. aLayer 0 = side, 1 = ends; the shader picks the material. */
function cylinderMesh(): MeshData {
  const N = 18, pos: number[] = [], nrm: number[] = [], uv: number[] = [], layer: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (const y of [-1, 1]) { pos.push(c, y, s); nrm.push(c, 0, s); uv.push(i / N, 0); layer.push(0); } }
  for (let i = 0; i < N; i++) { const b = i * 2; idx.push(b, b + 1, b + 3, b, b + 3, b + 2); }
  for (const y of [-1, 1]) {
    const c = pos.length / 3; pos.push(0, y, 0); nrm.push(0, y, 0); uv.push(0, 0); layer.push(1);
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; pos.push(Math.cos(a), y, Math.sin(a)); nrm.push(0, y, 0); uv.push(0, 0); layer.push(1); }
    for (let i = 0; i < N; i++) if (y > 0) idx.push(c, c + 2 + i, c + 1 + i); else idx.push(c, c + 1 + i, c + 2 + i);
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), uv: new Float32Array(uv), layer: new Float32Array(layer), tint: new Uint8Array(layer.length * 4), idx: new Uint16Array(idx) };
}

interface MeshRange { v0: number; vc: number; i0: number; ic: number }
/** Vertex data of the scanned props, shared by all sub-meshes. */
class PropGeometry {
  private readonly verts: THREE.InterleavedBuffer; private readonly idx: Uint16Array; private readonly uvs: Uint16Array; private readonly bytes: Int8Array;
  private readonly pieces: MeshRange[];
  constructor(bin: ArrayBuffer) {
    const [vb, ib] = new Uint32Array(bin, 0, 2) as unknown as [number, number];
    this.verts = new THREE.InterleavedBuffer(new Int16Array(bin, 16, vb / 2), 8);
    this.bytes = new Int8Array(bin, 16, vb); this.uvs = new Uint16Array(bin, 16, vb / 2); this.idx = new Uint16Array(bin, 16 + vb, ib / 2);
    this.pieces = propTable.props.flatMap((p) => p.pieces);
  }
  whole(k: number): THREE.BufferGeometry { return this.make(propTable.props[k]!.whole); }
  piece(k: number): THREE.BufferGeometry { return this.make(this.pieces[k]!); }
  private make(r: MeshRange): THREE.BufferGeometry {
    const n = r.vc, pos = new Float32Array(n * 3), nr = new Int8Array(n * 4), uv = new Uint16Array(n * 2), layer = new Float32Array(n), a = this.verts.array as Int16Array;
    for (let i = 0; i < n; i++) {
      const v = (r.v0 + i) * 8, w = (r.v0 + i) * 16;
      for (let c = 0; c < 3; c++) { pos[i * 3 + c] = a[v + c]! / 10000; nr[i * 4 + c] = this.bytes[w + 8 + c]!; }
      layer[i] = a[v + 3]!; uv[i * 2] = this.uvs[v + 6]!; uv[i * 2 + 1] = this.uvs[v + 7]!;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('aPos', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aNrm', new THREE.BufferAttribute(nr, 4, true)); g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2, true)); g.setAttribute('aLayer', new THREE.BufferAttribute(layer, 1));
    g.setIndex(new THREE.BufferAttribute(this.idx.slice(r.i0, r.i0 + r.ic), 1));
    return g;
  }
}

/** 64^3 tiling noise used for weathering, soot breakup and smoke detail. */
export function noiseVolume(): THREE.Data3DTexture {
  const N = 64, d = new Uint8Array(N * N * N * 4);
  const lat = (period: number, seed: number): Float32Array => { const a = new Float32Array(period ** 3); let s = seed; for (let i = 0; i < a.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; a[i] = s / 4294967296; } return a; };
  const value = (l: Float32Array, p: number, x: number, y: number, z: number): number => {
    const X = (x / N) * p, Y = (y / N) * p, Z = (z / N) * p, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z), f = (t: number) => t * t * (3 - 2 * t), u = f(X - i), v = f(Y - j), w = f(Z - k);
    const g = (a: number, b: number, c: number): number => l[((a % p) + p * ((b % p) + p * (c % p)))]!;
    const m = (a: number, b: number, t: number): number => a + (b - a) * t;
    return m(m(m(g(i, j, k), g(i + 1, j, k), u), m(g(i, j + 1, k), g(i + 1, j + 1, k), u), v), m(m(g(i, j, k + 1), g(i + 1, j, k + 1), u), m(g(i, j + 1, k + 1), g(i + 1, j + 1, k + 1), u), v), w);
  };
  const L = [4, 8, 16, 32].map((p, i) => ({ p, l: lat(p, 91 + i * 77) })), C = 7, cx = lat(C, 5), cy = lat(C, 6), cz = lat(C, 7);
  let o = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const [a, b, c, e] = L.map((q) => value(q.l, q.p, x, y, z)) as [number, number, number, number];
    d[o++] = Math.min(255, (a * 0.55 + b * 0.3 + c * 0.15) * 255); d[o++] = Math.min(255, (b * 0.5 + c * 0.32 + e * 0.18) * 255); d[o++] = Math.min(255, (c * 0.6 + e * 0.4) * 255);
    // Cellular edge distance (F2 - F1).
    const X = (x / N) * C, Y = (y / N) * C, Z = (z / N) * C, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z);
    let f1 = 9, f2 = 9;
    for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) for (let s = -1; s < 2; s++) {
      const n = ((i + s + C) % C) + C * (((j + r + C) % C) + C * ((k + q + C) % C)), dx = i + s + cx[n]! - X, dy = j + r + cy[n]! - Y, dz = k + q + cz[n]! - Z, h = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (h < f1) { f2 = f1; f1 = h; } else if (h < f2) f2 = h;
    }
    d[o++] = Math.min(255, (f2 - f1) * 300);
  }
  const t = data3D(d, N, N, N, 'rgba8');
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  return t;
}
