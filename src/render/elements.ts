import * as THREE from 'three';
import { Flag, Shape, type ElementStore } from '../shared/elements';
import { GEN } from '../shared/gen';
import { Mat } from '../shared/materials';
import { ELEMENT_FS, ELEMENT_VS, PANE_FS, PANE_SHADOW_FS, SHADOW_FS } from './elements.glsl';
import { genMesh } from './genmeshes';
import { dataTexture, material, type UniformMap, variant } from './gfx';
import {
  BOX_FACES,
  BOX_FULL,
  boxGeometry,
  cylinderMesh,
  FRAG_VERTS,
  fragTexture,
  layerTable,
  type Levels,
  materialTable,
  meshGeometry,
  PropGeometry,
  splinterGeometry,
} from './meshes';
import type { Sight } from './sight';
import type { MaterialTextures } from './textures';

/** Floats per instance: position + body, rotation, half size + sub, shape, material + seed + state. */
const STRIDE = 20;
/** Static stones are batched per cell of this size (metres) for culling and detail. */
const CELL: readonly [number, number, number] = [12, 8, 12];
/** Stones reach this far out of their cell. */
const REACH = 1.2;
export const MAX_BODIES = 4096;
const BODY_ROWS = MAX_BODIES / 64;

export type ViewId = 'g' | 'near' | 'mid' | 'far' | 'glass';

/** What a view needs to know to leave things out. */
export interface ViewSpec {
  id: ViewId;
  vp: THREE.Matrix4;
  eye: THREE.Vector3;
  /** Size of a pixel in metres: fixed for shadow maps, growing with distance for the eye. */
  texel: number;
  pixel: number;
  /** Loose things below this many pixels in radius are skipped. */
  least: number;
  sight: Sight | null;
}

interface MaterialSet {
  main: THREE.RawShaderMaterial;
  flat: THREE.RawShaderMaterial;
  shadow: THREE.RawShaderMaterial | null;
  glass: THREE.RawShaderMaterial | null;
}

/** Instances one view draws with one mesh. */
class DrawList {
  readonly mesh: THREE.Mesh;
  private readonly geo = new THREE.InstancedBufferGeometry();
  private buf: THREE.InstancedInterleavedBuffer | null = null;
  private slots = new Int32Array(0);
  private version = -1;
  n = 0;

  constructor(
    private readonly src: THREE.BufferGeometry,
    range: number,
    mat: THREE.Material,
    scene: THREE.Scene,
  ) {
    this.geo.setDrawRange(0, range);
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = this.mesh.matrixAutoUpdate = this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** Copy the chosen rows unless they are already here. Returns true when the content changed. */
  fill(rows: Float32Array, slots: Int32Array, n: number, version: number): boolean {
    let same = n === this.n && version === this.version;
    for (let k = 0; same && k < n; k++) same = this.slots[k] === slots[k];
    this.mesh.visible = n > 0;
    if (same) return false;
    if (n > this.slots.length) this.grow(n);
    this.n = this.geo.instanceCount = n;
    this.version = version;
    if (!n) return true;
    const out = this.buf!.array as Float32Array;
    for (let k = 0; k < n; k++) {
      const s = slots[k]!;
      this.slots[k] = s;
      for (let c = 0, a = k * STRIDE, b = s * STRIDE; c < STRIDE; c++) out[a + c] = rows[b + c]!;
    }
    this.buf!.addUpdateRange(0, n * STRIDE);
    this.buf!.needsUpdate = true;
    return true;
  }
  private grow(n: number): void {
    const cap = Math.max(8, 2 ** Math.ceil(Math.log2(n * 1.2)));
    this.slots = new Int32Array(cap);
    this.buf = attach(this.geo, this.src, new Float32Array(cap * STRIDE));
  }
  hide(): void {
    this.mesh.visible = false;
  }
}

/** Make `geo` draw the mesh of `src` once per row. Frees the previous rows but not the shared mesh. */
function attach(
  geo: THREE.InstancedBufferGeometry,
  src: THREE.BufferGeometry,
  rows: Float32Array,
): THREE.InstancedInterleavedBuffer {
  for (const name of Object.keys(src.attributes)) geo.deleteAttribute(name);
  geo.setIndex(null);
  geo.dispose();
  for (const [name, a] of Object.entries(src.attributes)) geo.setAttribute(name, a);
  if (src.index) geo.setIndex(src.index);
  const buf = new THREE.InstancedInterleavedBuffer(rows, STRIDE);
  buf.setUsage(THREE.DynamicDrawUsage);
  (['iPos', 'iQuat', 'iHalf', 'iShape', 'iMat'] as const).forEach((name, k) =>
    geo.setAttribute(name, new THREE.InterleavedBufferAttribute(buf, 4, k * 4)),
  );
  return buf;
}

/** All elements that share a mesh and material. */
interface Bucket {
  key: string;
  rows: Float32Array;
  ids: Int32Array;
  n: number;
  cap: number;
  /** Counts every change; `moved` is the frame of the last change of shape. */
  version: number;
  moved: number;
  /** Stones of one cell of the undamaged castle, drawn whole. */
  cell: {
    box: THREE.Box3;
    geo: THREE.InstancedBufferGeometry;
    buf: THREE.InstancedInterleavedBuffer;
    main: THREE.Mesh;
    shadow: THREE.Mesh;
    lo: number;
    hi: number;
  } | null;
  /** Everything else is sorted into lists per view and level of detail. */
  levels: Levels[];
  mats: MaterialSet;
  lists: Partial<Record<ViewId, DrawList[]>>;
  bevel: boolean;
}

/** Draws the whole element store with instancing; static and moving parts share shaders. */
export class ElementRenderer {
  readonly gScene = new THREE.Scene();
  readonly shadowScene = new THREE.Scene();
  readonly glassScene = new THREE.Scene();
  readonly bodies: THREE.DataTexture;
  readonly bodyData = new Float32Array(64 * 4 * 4 * BODY_ROWS);
  readonly uniforms: UniformMap;
  /** Per-element render state, 0..255. */
  readonly soot: Uint8Array;
  readonly damage: Uint8Array;
  readonly burn: Uint8Array;
  readonly heat: Uint8Array;
  readonly shadowVP = { value: new THREE.Matrix4() };
  /** Instances drawn by the last view. */
  drawn = 0;
  /** Cells closer than this get rounded edges, metres. */
  lodDist = 26;

  private readonly buckets = new Map<string, Bucket>();
  private readonly where: (Bucket | null)[];
  private readonly slot: Int32Array;
  private readonly mats = new Map<string, MaterialSet>();
  private readonly geos: {
    box: THREE.BufferGeometry;
    wood: THREE.BufferGeometry;
    frag: THREE.BufferGeometry;
    cyl: THREE.BufferGeometry;
    props: PropGeometry;
    gen: THREE.BufferGeometry[];
  };
  private readonly frustum = new THREE.Frustum();
  private readonly planes = new Float64Array(24);
  private readonly bodyMoved = new Int32Array(MAX_BODIES).fill(-9);
  private readonly shown: Record<ViewId, number> = { g: 0, near: 0, mid: 0, far: 0, glass: 0 };
  private picks: Int32Array[] = [0, 1, 2].map(() => new Int32Array(1024));
  private frame = 1;
  /** While shaders are warmed up the lists hold stand-ins. */
  private held = false;

  constructor(
    readonly store: ElementStore,
    textures: MaterialTextures,
    props: ArrayBuffer,
    shared: UniformMap,
  ) {
    const cap = store.cap,
      state = (): Uint8Array => new Uint8Array(cap);
    this.soot = state();
    this.damage = state();
    this.burn = state();
    this.heat = state();
    this.where = new Array<Bucket | null>(cap).fill(null);
    this.slot = new Int32Array(cap);
    this.bodies = dataTexture(this.bodyData, 256, BODY_ROWS, 'rgba32f');
    this.uniforms = {
      uHeroC: { value: textures.hero.albedo },
      uHeroN: { value: textures.hero.normal },
      uHeroM: { value: textures.hero.orm },
      uDetC: { value: textures.detail.albedo },
      uDetN: { value: textures.detail.normal },
      uDetM: { value: textures.detail.orm },
      uMatTab: { value: materialTable() },
      uLayerTab: { value: layerTable() },
      uBodies: { value: this.bodies },
      uFragTex: { value: fragTexture() },
      uStepsPerFrame: { value: 1 },
      ...shared,
    };
    this.geos = {
      box: boxGeometry(),
      wood: splinterGeometry(),
      frag: new THREE.BufferGeometry(),
      cyl: meshGeometry(cylinderMesh()),
      props: new PropGeometry(props),
      gen: GEN.map((g) => meshGeometry(genMesh(g.id))),
    };
    for (const s of [this.gScene, this.shadowScene, this.glassScene]) s.matrixWorldAutoUpdate = false;
    for (let i = 0; i < store.n; i++) this.place(i);
    this.flush();
  }

  /** Show the store as it is now, without any trace of earlier damage. */
  reset(): void {
    for (const b of this.buckets.values()) {
      b.n = 0;
      b.version++;
      b.moved = this.frame;
      if (b.cell) {
        b.cell.geo.instanceCount = 0;
        b.cell.lo = 1e9;
        b.cell.hi = -1;
      }
    }
    this.where.fill(null);
    for (const a of [this.soot, this.damage, this.burn, this.heat]) a.fill(0);
    this.bodyData.fill(0);
    this.bodies.needsUpdate = true;
    for (let i = 0; i < this.store.n; i++) this.place(i);
    this.flush();
  }

  /** Put one invisible instance of every kind of geometry into every view so its shaders exist. Returns the way back. */
  rehearse(): () => void {
    const s = this.store,
      zero = new Float32Array(STRIDE),
      one = new Int32Array(1),
      touched: DrawList[] = [],
      first = (shape: number): number => {
        for (let i = 0; i < s.n; i++) if (s.shape[i] === shape) return i;
        return 0;
      };
    const kinds: [string, number][] = [
      ['box', 0],
      ['pane', 0],
      ['wood', 0],
      ['frag', 0],
      ['cyl', 0],
      ['piece:0', first(Shape.Prop)],
      [`prop:${s.sub[first(Shape.Prop)]}`, first(Shape.Prop)],
      [`gen:${s.sub[first(Shape.Gen)]}`, first(Shape.Gen)],
    ];
    for (const [key, i] of kinds) {
      const b = this.bucket(key, i);
      for (const v of ['g', 'near', 'glass'] as const)
        for (const l of this.listsFor(b, v))
          if (!l.n) {
            l.fill(zero, one, 1, -5);
            touched.push(l);
          }
    }
    this.held = true;
    return () => {
      this.held = false;
      for (const l of touched) l.fill(zero, one, 0, -6);
    };
  }

  /** (Re)insert an element after creation, detachment or any change of its record. */
  place(i: number): void {
    const s = this.store,
      key = s.body[i]! < 0 ? '' : this.keyOf(i),
      old = this.where[i];
    if (old && old.key !== key) this.remove(i);
    if (!key) return;
    let b = this.where[i];
    if (!b) {
      b = this.bucket(key, i);
      if (b.n >= b.cap) this.grow(b);
      b.ids[b.n] = i;
      this.where[i] = b;
      this.slot[i] = b.n++;
    }
    b.moved = this.frame;
    this.write(i);
  }

  remove(i: number): void {
    const b = this.where[i];
    if (!b) return;
    const k = this.slot[i]!,
      last = --b.n,
      m = b.ids[last]!;
    if (k !== last) {
      b.ids[k] = m;
      this.slot[m] = k;
      b.rows.copyWithin(k * STRIDE, last * STRIDE, (last + 1) * STRIDE);
      this.touch(b, k);
    }
    this.where[i] = null;
    b.version++;
    b.moved = this.frame;
    if (b.cell) b.cell.geo.instanceCount = b.n;
  }

  private keyOf(i: number): string {
    const s = this.store,
      sh = s.shape[i]!;
    switch (sh) {
      case Shape.Box: {
        if (s.flags[i]! & Flag.Pane && s.mat[i] === Mat.Glass) return 'pane';
        if (s.body[i]! > 0 || s.group[i]! > 0) return 'box';
        return `cell:${Math.floor(s.pos[i * 3]! / CELL[0])},${Math.floor(s.pos[i * 3 + 1]! / CELL[1])},${Math.floor(s.pos[i * 3 + 2]! / CELL[2])}`;
      }
      case Shape.Wood:
        return 'wood';
      case Shape.Frag:
      case Shape.Shard:
        return 'frag';
      case Shape.Cyl:
        return 'cyl';
      case Shape.Prop:
        return `prop:${s.sub[i]}`;
      case Shape.Piece:
        return `piece:${s.sub[i]}`;
      default:
        return `gen:${s.sub[i]}`;
    }
  }

  /** `kind`: GEOM of the vertex shader, and an extra define. */
  private material(kind: string): MaterialSet {
    let m = this.mats.get(kind);
    if (m) return m;
    const [geom, extra] = kind.split('+'),
      pane = extra === 'PANE',
      defines = (o: Record<string, unknown>) => ({ GEOM: Number(geom), ...(extra ? { [extra]: 1 } : {}), ...o });
    const uniforms = (o: UniformMap): UniformMap => ({
        ...this.uniforms,
        uMeshHalf: { value: new THREE.Vector3(1, 1, 1) },
        ...o,
      }),
      fs = pane ? PANE_FS : ELEMENT_FS;
    m = {
      main: material(`g${kind}`, ELEMENT_VS, fs, uniforms({ uBevel: { value: 1 } }), { defines: defines({}) }),
      flat: material(`g${kind}`, ELEMENT_VS, fs, uniforms({ uBevel: { value: 0 } }), { defines: defines({}) }),
      shadow: pane
        ? null
        : material(`s${kind}`, ELEMENT_VS, SHADOW_FS, uniforms({ uBevel: { value: 0 }, uShadowVP: this.shadowVP }), {
            defines: defines({ SHADOW: 1 }),
            side: THREE.DoubleSide,
            colorWrite: false,
          }),
      glass: pane
        ? material(
            'glass-map',
            ELEMENT_VS,
            PANE_SHADOW_FS,
            uniforms({ uBevel: { value: 0 }, uShadowVP: this.shadowVP }),
            {
              defines: defines({ SHADOW: 1 }),
              side: THREE.DoubleSide,
              blending: THREE.CustomBlending,
              blendEquation: THREE.AddEquation,
              blendSrc: THREE.DstColorFactor,
              blendDst: THREE.ZeroFactor,
              blendEquationAlpha: THREE.MinEquation,
              blendSrcAlpha: THREE.OneFactor,
              blendDstAlpha: THREE.OneFactor,
              depthWrite: false,
              depthTest: false,
            },
          )
        : null,
    };
    this.mats.set(kind, m);
    return m;
  }

  private bucket(key: string, i: number): Bucket {
    let b = this.buckets.get(key);
    if (b) return b;
    const [type, arg] = key.split(':'),
      k = Number(arg),
      g = this.geos,
      plain = (geo: THREE.BufferGeometry): Levels[] => [{ geo, err: 0 }];
    const [levels, kind, cap] = ((): [Levels[], string, number] => {
      switch (type) {
        case 'cell':
          return [plain(g.box), '0', 64];
        case 'box':
          return [plain(g.box), '0', 2048];
        case 'pane':
          return [plain(g.box), '0+PANE', 256];
        case 'wood':
          return [plain(g.wood), '3', 256];
        case 'frag':
          return [plain(g.frag), '2', 1024];
        case 'cyl':
          return [plain(g.cyl), '1+CYL', 64];
        case 'prop':
          return [g.props.whole(k), '1', 8];
        case 'piece':
          return [g.props.piece(k), '1', 8];
        default:
          return [plain(g.gen[k]!), '1+TINTED', 8];
      }
    })();
    let mats = this.material(kind);
    if (type === 'prop' || type === 'piece' || type === 'gen') {
      // Mesh vertices are stored at true size; the shader scales by the instance's half extents.
      const h = this.store.half,
        size = { uMeshHalf: { value: new THREE.Vector3(h[i * 3], h[i * 3 + 1], h[i * 3 + 2]) } };
      mats = {
        main: variant(mats.main, size),
        flat: variant(mats.flat, size),
        shadow: variant(mats.shadow!, size),
        glass: null,
      };
    }
    b = {
      key,
      rows: new Float32Array(cap * STRIDE),
      ids: new Int32Array(cap),
      n: 0,
      cap,
      version: 0,
      moved: this.frame,
      cell: null,
      levels,
      mats,
      lists: {},
      bevel: type === 'box',
    };
    if (type === 'cell') {
      const c = arg!.split(',').map(Number),
        lo = new THREE.Vector3(c[0]! * CELL[0], c[1]! * CELL[1], c[2]! * CELL[2]),
        geo = new THREE.InstancedBufferGeometry(),
        buf = attach(geo, g.box, b.rows);
      const main = new THREE.Mesh(geo, mats.main),
        shadow = new THREE.Mesh(geo, mats.shadow!);
      for (const o of [main, shadow]) o.frustumCulled = o.matrixAutoUpdate = false;
      b.cell = {
        box: new THREE.Box3(lo, lo.clone().add(new THREE.Vector3(...CELL))).expandByScalar(REACH),
        geo,
        buf,
        main,
        shadow,
        lo: 1e9,
        hi: -1,
      };
      this.gScene.add(main);
      this.shadowScene.add(shadow);
    }
    this.buckets.set(key, b);
    return b;
  }

  private grow(b: Bucket): void {
    b.cap *= 2;
    const rows = new Float32Array(b.cap * STRIDE),
      ids = new Int32Array(b.cap);
    rows.set(b.rows);
    ids.set(b.ids);
    b.rows = rows;
    b.ids = ids;
    if (b.cell) {
      b.cell.buf = attach(b.cell.geo, this.geos.box, rows);
      b.cell.lo = 0;
      b.cell.hi = b.n;
    }
  }
  private touch(b: Bucket, k: number): void {
    b.version++;
    if (b.cell) {
      b.cell.lo = Math.min(b.cell.lo, k);
      b.cell.hi = Math.max(b.cell.hi, k);
    }
  }

  /** Copy one element's record to its instance row. */
  write(i: number): void {
    const b = this.where[i];
    if (!b) return;
    const s = this.store,
      a = b.rows,
      k = this.slot[i]!,
      o = k * STRIDE,
      f = s.flags[i]!;
    a[o] = s.pos[i * 3]!;
    a[o + 1] = s.pos[i * 3 + 1]!;
    a[o + 2] = s.pos[i * 3 + 2]!;
    a[o + 3] = s.body[i]!;
    for (let c = 0; c < 4; c++) {
      a[o + 4 + c] = s.quat[i * 4 + c]!;
      a[o + 12 + c] = s.shp[i * 4 + c]!;
    }
    a[o + 8] = s.half[i * 3]!;
    a[o + 9] = s.half[i * 3 + 1]!;
    a[o + 10] = s.half[i * 3 + 2]!;
    a[o + 11] = s.sub[i]!;
    a[o + 16] = s.mat[i]! + s.pattern[i]! * 32 + (f & Flag.JagL ? 256 : 0) + (f & Flag.JagR ? 512 : 0);
    a[o + 17] = s.seed[i]!;
    a[o + 18] = this.soot[i]! + this.damage[i]! * 256;
    a[o + 19] = this.burn[i]! + this.heat[i]! * 256;
    if (b.cell) b.cell.geo.instanceCount = b.n;
    this.touch(b, k);
  }

  /** Schedule uploads of everything written since the last call. */
  flush(): void {
    for (const { cell, cap } of this.buckets.values()) {
      if (!cell || cell.hi < cell.lo) continue;
      if (cell.hi - cell.lo < cap * 0.7) cell.buf.addUpdateRange(cell.lo * STRIDE, (cell.hi - cell.lo + 1) * STRIDE);
      cell.buf.needsUpdate = true;
      cell.lo = 1e9;
      cell.hi = -1;
    }
  }
  /** Call once per frame before any view is prepared. */
  begin(): void {
    this.frame++;
    this.flush();
  }

  private listsFor(b: Bucket, v: ViewId): DrawList[] {
    let l = b.lists[v];
    if (l) return l;
    const { mats, levels } = b,
      scene = v === 'g' ? this.gScene : v === 'glass' ? this.glassScene : this.shadowScene,
      mat = v === 'g' ? mats.main : v === 'glass' ? mats.glass : mats.shadow;
    if (!mat) l = [];
    else if (b.bevel && v === 'g')
      l = [
        new DrawList(levels[0]!.geo, BOX_FULL, mats.main, scene),
        new DrawList(levels[0]!.geo, BOX_FACES, mats.flat, scene),
      ];
    else
      l = levels.map(
        (x) =>
          new DrawList(
            x.geo,
            b.key === 'frag' ? FRAG_VERTS : b.bevel || b.key === 'pane' ? (v === 'g' ? BOX_FULL : BOX_FACES) : Infinity,
            mat,
            scene,
          ),
      );
    return (b.lists[v] = l);
  }

  /**
   * Select what a view draws: cells and single things inside the view, large enough to show
   * and not known to be hidden, each at the coarsest detail that looks the same.
   * Returns true when the picture would differ from the last one made of this view.
   */
  prepare(v: ViewSpec): boolean {
    const { id } = v,
      shadow = id !== 'g' && id !== 'glass',
      since = this.shown[id];
    let changed = false;
    this.frustum.setFromProjectionMatrix(v.vp);
    this.frustum.planes.forEach((p, k) => this.planes.set([p.normal.x, p.normal.y, p.normal.z, p.constant], k * 4));
    this.drawn = 0;
    for (const b of this.buckets.values()) {
      if (!b.cell) {
        changed = this.pick(b, v, since) || changed;
        continue;
      }
      const { box, geo, main, shadow: cast } = b.cell;
      let vis = id !== 'glass' && b.n > 0 && this.frustum.intersectsBox(box);
      if (vis && v.sight) vis = v.sight.box(box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z);
      if (shadow) {
        cast.visible = vis;
        if (vis) geo.setDrawRange(0, BOX_FACES);
        if (b.moved >= since) changed = true;
      } else if (id === 'g') {
        const near = vis && box.distanceToPoint(v.eye) < this.lodDist;
        main.visible = vis;
        main.material = near ? b.mats.main : b.mats.flat;
        if (vis) geo.setDrawRange(0, near ? BOX_FULL : BOX_FACES);
      }
      if (vis) this.drawn += b.n;
    }
    for (const o of ['near', 'mid', 'far'] as const)
      if (shadow && o !== id) for (const b of this.buckets.values()) b.lists[o]?.forEach((l) => l.hide());
    this.shown[id] = this.frame;
    return changed;
  }

  /** Fill one bucket's lists for a view. */
  private pick(b: Bucket, v: ViewSpec, since: number): boolean {
    // Small things do not matter in the castle-wide shadow map.
    if (v.id === 'far' && b.key !== 'box' && b.key !== 'cyl') return false;
    if (!b.n && !b.lists[v.id]) return false;
    const lists = this.listsFor(b, v.id),
      levels = b.levels,
      picks = this.picks,
      P = this.planes,
      a = b.rows,
      B = this.bodyData,
      eye = v.eye,
      count = [0, 0, 0];
    if (!lists.length || this.held) return false;
    if (picks[0]!.length < b.n) this.picks = picks.map(() => new Int32Array(b.cap));
    const [p0, p1, p2] = this.picks as [Int32Array, Int32Array, Int32Array];
    let moving = false;
    each: for (let k = 0; k < b.n; k++) {
      const o = k * STRIDE,
        body = a[o + 3]!;
      let x = a[o]!,
        y = a[o + 1]!,
        z = a[o + 2]!,
        r =
          Math.sqrt(a[o + 8]! ** 2 + a[o + 9]! ** 2 + a[o + 10]! ** 2) +
          Math.max(Math.abs(a[o + 14]!), Math.abs(a[o + 15]!));
      if (body > 0) {
        // Element centre through the pose of its body.
        const c = body * 16 + 8,
          qx = B[c + 4]!,
          qy = B[c + 5]!,
          qz = B[c + 6]!,
          qw = B[c + 7]!,
          tx = 2 * (qy * z - qz * y),
          ty = 2 * (qz * x - qx * z),
          tz = 2 * (qx * y - qy * x);
        const wx = x + qw * tx + qy * tz - qz * ty,
          wy = y + qw * ty + qz * tx - qx * tz,
          wz = z + qw * tz + qx * ty - qy * tx;
        x = wx + B[c]!;
        y = wy + B[c + 1]!;
        z = wz + B[c + 2]!;
        // Where it is drawn lies between this pose and the one before.
        r += Math.abs(B[c]! - B[c - 8]!) + Math.abs(B[c + 1]! - B[c - 7]!) + Math.abs(B[c + 2]! - B[c - 6]!);
      }
      for (let q = 0; q < 24; q += 4) if (P[q]! * x + P[q + 1]! * y + P[q + 2]! * z + P[q + 3]! < -r) continue each;
      const d = Math.max(0, Math.hypot(x - eye.x, y - eye.y, z - eye.z) - r),
        px = v.texel + v.pixel * d;
      if (r < px * v.least) continue;
      if (v.sight && !v.sight.box(x - r - 0.3, y - r - 0.3, z - r - 0.3, x + r + 0.3, y + r + 0.3, z + r + 0.3))
        continue;
      let l = 0;
      if (b.bevel) l = lists.length > 1 && d > this.lodDist * 0.8 ? 1 : 0;
      else while (l + 1 < levels.length && levels[l + 1]!.err < px * 1.1) l++;
      (l === 0 ? p0 : l === 1 ? p1 : p2)[count[l]!++] = k;
      if (body > 0 && this.bodyMoved[body]! >= since - 2) moving = true;
    }
    let changed = moving;
    lists.forEach((l, k) => {
      changed = l.fill(a, this.picks[k]!, count[k]!, b.version) || changed;
      this.drawn += count[k]!;
    });
    return changed;
  }

  setBody(slot: number, prev: ArrayLike<number>, po: number, cur: ArrayLike<number>, co: number): void {
    const o = slot * 16,
      d = this.bodyData;
    for (let c = 0; c < 3; c++) {
      d[o + c] = prev[po + c]!;
      d[o + 8 + c] = cur[co + c]!;
    }
    for (let c = 0; c < 4; c++) {
      d[o + 4 + c] = prev[po + 3 + c]!;
      d[o + 12 + c] = cur[co + 3 + c]!;
    }
    this.bodyMoved[slot] = this.frame;
  }
}
