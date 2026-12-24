// A universe: its own scene, light, air, colliders, and doorways that also exist somewhere else.
import { THREE, shared, clamp, damp, loadModel, fetchBuf, fetchJson, decodePack, releaseOwner, mat4, V3 } from './core.js';
import { makeMaterial, modelMaterial } from './materials.js';
const _v = V3(),
  _w = V3(),
  _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  UP = V3(0, 1, 0);

export class Colliders {
  // oriented boxes and upright cylinders in a hash grid
  constructor(cell = 3) {
    this.c = cell;
    this.g = new Map();
    this.list = [];
    this.stamp = 0;
  }
  box(cx, cy, cz, hx, hy, hz, ry = 0, o) {
    return this.add({ cx, cy, cz, hx, hy, hz, ry, c: Math.cos(ry), s: Math.sin(ry), r: Math.hypot(hx, hz), ...o });
  }
  cyl(cx, cy, cz, r, hy, o) {
    return this.add({ cx, cy, cz, r, hy, cyl: 1, ...o });
  }
  add(b) {
    b.q = 0;
    this.list.push(b);
    this.insert(b);
    return b;
  }
  cells(x, z, r, f) {
    const c = this.c;
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++)
      for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) f((i * 73856093) ^ (j * 19349663));
  }
  insert(b) {
    b.k = [];
    this.cells(b.cx, b.cz, b.r, k => {
      let a = this.g.get(k);
      if (!a) this.g.set(k, (a = []));
      a.push(b);
      b.k.push(k);
    });
  }
  remove(b) {
    for (const k of b.k) {
      const a = this.g.get(k),
        i = a.indexOf(b);
      if (i >= 0) a.splice(i, 1);
    }
    const i = this.list.indexOf(b);
    if (i >= 0) this.list.splice(i, 1);
  }
  move(b, x, y, z, ry = b.ry) {
    for (const k of b.k) {
      const a = this.g.get(k),
        i = a.indexOf(b);
      if (i >= 0) a.splice(i, 1);
    }
    b.cx = x;
    b.cy = y;
    b.cz = z;
    b.ry = ry;
    b.c = Math.cos(ry);
    b.s = Math.sin(ry);
    this.insert(b);
  }
  near(x, z, r, f) {
    const s = ++this.stamp;
    this.cells(x, z, r, k => {
      const a = this.g.get(k);
      if (a)
        for (const b of a)
          if (b.q !== s) {
            b.q = s;
            if (!b.off) f(b);
          }
    });
  }
  push(p, r, y0, y1, skip) {
    // slide a vertical cylinder out of everything it overlaps
    for (let it = 0; it < 3; it++) {
      let hit = false;
      this.near(p.x, p.z, r, b => {
        if (b === skip || skip?.has?.(b) || b.cy + b.hy <= y0 || b.cy - b.hy >= y1) return;
        let dx = p.x - b.cx,
          dz = p.z - b.cz;
        if (b.cyl) {
          const d = Math.hypot(dx, dz),
            R = b.r + r;
          if (d < R) {
            const k = d > 1e-5 ? R / d : 0;
            p.x = b.cx + dx * k;
            p.z = b.cz + dz * k;
            hit = true;
          }
          return;
        }
        let lx = dx * b.c - dz * b.s,
          lz = dx * b.s + dz * b.c;
        const qx = clamp(lx, -b.hx, b.hx),
          qz = clamp(lz, -b.hz, b.hz),
          ex = lx - qx,
          ez = lz - qz,
          d2 = ex * ex + ez * ez;
        if (d2 >= r * r) return;
        hit = true;
        if (d2 > 1e-10) {
          const k = r / Math.sqrt(d2);
          lx = qx + ex * k;
          lz = qz + ez * k;
        } else {
          const px = b.hx - Math.abs(lx),
            pz = b.hz - Math.abs(lz);
          if (px < pz) lx = Math.sign(lx || 1) * (b.hx + r);
          else lz = Math.sign(lz || 1) * (b.hz + r);
        }
        p.x = b.cx + lx * b.c + lz * b.s;
        p.z = b.cz - lx * b.s + lz * b.c;
      });
      if (!hit) break;
    }
  }
  top(x, z, r, y) {
    let t = -1e9;
    this.near(x, z, r, b => {
      const T = b.cy + b.hy;
      if (T > y || T <= t || b.nostand) return;
      const dx = x - b.cx,
        dz = z - b.cz;
      if (b.cyl) {
        if (Math.hypot(dx, dz) < b.r + r * 0.3) t = T;
        return;
      }
      if (Math.abs(dx * b.c - dz * b.s) < b.hx + r * 0.5 && Math.abs(dx * b.s + dz * b.c) < b.hz + r * 0.5) t = T;
    });
    return t;
  }
  ceil(x, z, r, y) {
    let t = 1e9;
    this.near(x, z, r, b => {
      const T = b.cy - b.hy;
      if (T < y || T >= t || b.cyl) return;
      const dx = x - b.cx,
        dz = z - b.cz;
      if (Math.abs(dx * b.c - dz * b.s) < b.hx && Math.abs(dx * b.s + dz * b.c) < b.hz) t = T;
    });
    return t;
  }
  ray(o, d, max) {
    let best = max;
    const n = Math.ceil(max / 1.5);
    for (let i = 0; i <= n; i++)
      this.near(o.x + (d.x * max * i) / n, o.z + (d.z * max * i) / n, 0.01, b => {
        const t = b.cyl ? rayBox(o, d, b.cx, b.cy, b.cz, b.r, b.hy, b.r, 1, 0) : rayBox(o, d, b.cx, b.cy, b.cz, b.hx, b.hy, b.hz, b.c, b.s);
        if (t < best) best = t;
      });
    return best;
  }
}
export function rayBox(o, d, cx, cy, cz, hx, hy, hz, c, s) {
  const ox = o.x - cx,
    oy = o.y - cy,
    oz = o.z - cz,
    O = [ox * c - oz * s, oy, ox * s + oz * c],
    D = [d.x * c - d.z * s, d.y, d.x * s + d.z * c],
    H = [hx, hy, hz];
  let t0 = 0,
    t1 = 1e9;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(D[i]) < 1e-8) {
      if (Math.abs(O[i]) > H[i]) return 1e9;
      continue;
    }
    let a = (-H[i] - O[i]) / D[i],
      b = (H[i] - O[i]) / D[i];
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return 1e9;
  }
  return t0;
}

let doorKit = null;
const loadDoors = () =>
  (doorKit ||= Promise.all([fetchBuf('house/doors.bin'), fetchJson('materials.json')]).then(([ab, mats]) => {
    const { h, geo } = decodePack(ab);
    const by = {};
    for (const e of h.prims) {
      const [id, k] = e.part.split(':');
      ((by[id] ||= {})[k] ||= []).push({ mat: e.mat, geo: geo(e) });
    }
    return { by, mats };
  }));
export const doorAngle = 1.75;
export class Door {
  // one physical door shared by two universes
  constructor(spec) {
    Object.assign(this, { spec, id: spec.id, open: 0, target: 0, sides: {}, w: spec.w - 0.044, h: spec.h - 0.022, label: spec.label });
  }
  toggle(v = this.target ? 0 : 1) {
    this.target = v;
  }
  update(dt) {
    const was = this.open;
    if (this.target === this.open) return false;
    const v = this.target - this.open,
      sp = clamp(Math.abs(v) * 3.2 + 0.12, 0.12, this.rate || 1.35) * dt;
    this.open = Math.abs(v) <= sp ? this.target : this.open + Math.sign(v) * sp;
    for (const s of Object.values(this.sides)) {
      s.open = this.open;
      s.apply?.();
    }
    return was !== this.open;
  }
}
export function tableMaterial(world, mats, name, x = {}) {
  // named architectural finishes from assets/materials.json
  const d = mats[name],
    sp = d.special;
  if (sp === 'glass') return makeMaterial(world, { glass: 1, transparent: true, op: 0.035, tint: d.tint, r: [0, 0.015], two: true, ...x });
  if (sp === 'frost') return makeMaterial(world, { glass: 1, transparent: true, op: 0.82, tint: d.tint, r: [0, 0.5], two: true, ...x });
  if (sp === 'emit') return makeMaterial(world, { tint: d.tint, r: [0, 0.5], e: d.e, ...x, kind: null });
  return makeMaterial(world, {
    c: d.t && `tex/${d.t}_c.webp`,
    n: d.t && `tex/${d.t}_n.jpg`,
    avg: d.t && mats._avg?.[d.t]?.avg,
    s: d.s,
    tint: d.tint,
    flat: d.flat ?? (d.desat != null ? 0 : undefined),
    desat: d.desat ?? (d.flat != null ? 0 : undefined),
    r: d.r,
    m: d.m,
    ns: d.n,
    slab: d.slab,
    sheen: d.sheen,
    vc: d.vc,
    ...x,
  });
}

export class World {
  constructor(name, o = {}) {
    this.name = name;
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.portals = [];
    this.col = new Colliders();
    this.dynamic = new Set();
    this.disposables = [];
    this.pending = new Set();
    this.inter = [];
    this.items = [];
    this.updaters = [];
    this.bakes = [];
    this.ready = false;
    this.near = 0.1;
    this.far = 6000;
    this.t = 0;
    this.aud = {};
    this.mats = new Map();
    this.expo = { min: 0.12, max: 2.2, bias: 1 };
    this.E0 = 0.25;
    this.grade = { sat: 1.12, con: 1.12, vig: 0.2, tint: [1, 1, 1] };
    this.u = {
      uTime: shared.time,
      uWind: { value: new THREE.Vector4(0.8, 0.6, 0.5, 0) },
      uSunDir: { value: V3(0, 1, 0) },
      uSunE: { value: V3() },
      uFogC: { value: V3() },
      uFogS: { value: V3() },
      uFogB: { value: V3() },
      uPre: { value: 1 },
      uDoorP: { value: V3() },
      uDoorN: { value: V3(0, 0, 1) },
      uDoorC: { value: V3() },
      uDoorB0: { value: V3(-1e9, -1e9, -1e9) },
      uDoorB1: { value: V3(1e9, 1e9, 1e9) },
    };
    Object.assign(this, o);
  }
  shelter(list) {
    // spaces with walls: sky light is cut and a lamp takes over  [{b0,b1 (relative to origin, y absolute),ry,p,c,amb,spec}]
    this.indoor = list;
    const V = f => ({ value: list.map(f) });
    Object.assign(this.u, {
      uIn0: V(l => V3(l.b0[0], l.b0[1], l.b0[2])),
      uIn1: V(l => V3(l.b1[0], l.b1[1], l.b1[2])),
      uInP: V(l => V3(...l.p)),
      uInC: V(l => V3(...l.c)),
      uInA: V(l => new THREE.Vector4(l.amb ?? 0.1, l.spec ?? 0.15, l.ry || 0, 0)),
    });
  }
  fog(c, s, dens, fall = 0, base = 0) {
    this.u.uFogC.value.set(...c);
    this.u.uFogS.value.set(...s);
    this.u.uFogB.value.set(dens, fall, base);
  }
  captureEnv(p, size = 128) {
    // one real probe of the finished scene: mountains, canopy and walls end up in reflections and ambient
    const r = shared.renderer,
      pm = shared.pmrem,
      rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false }),
      cube = new THREE.CubeCamera(0.3, this.far, rt),
      pt = r.getRenderTarget();
    cube.position.copy(p);
    cube.updateMatrixWorld(true);
    cube.coordinateSystem = r.coordinateSystem;
    cube.updateCoordinateSystem();
    this.inProbe = 1;
    this.eyeP ||= p.clone();
    const pre = this.u.uPre.value;
    this.u.uPre.value = 1;
    for (const L of this.updateShadow(p)) {
      r.setRenderTarget(rt, 0);
      L.shadow.needsUpdate = true;
      r.shadowMap.needsUpdate = true;
      this.shadowPass?.(true, L);
      r.render(this.scene, cube.children[0]);
    }
    cube.children.forEach((k, i) => {
      k.updateMatrixWorld(true);
      k.matrixWorldInverse.copy(k.matrixWorld).invert();
      r.setRenderTarget(rt, i);
      r.clear(true, true, false);
      this.beforeRender?.(k, 1);
      r.render(this.scene, k);
    });
    const e = pm.fromCubemap(rt.texture);
    r.setRenderTarget(pt);
    rt.dispose();
    this.disposables.push(e);
    this.u.uPre.value = pre;
    this.inProbe = 0;
    this.env = e.texture;
    this.scene.environment = e.texture;
    this.scene.traverse(o => {
      const u = o.material?.uniforms?.uEnvT;
      if (u) u.value = e.texture;
    });
    this.sun && (this.sun.userData.last.x = this.sun2 ? (this.sun2.userData.last.x = 1e9) : 1e9);
  }
  async waitTextures() {
    while (this.pending.size) await Promise.all([...this.pending]);
    for (const b of this.bakes.splice(0)) b();
  }
  sunLight({ near = 22, far = 120, size = 2048, depth = 260, bias = -0.0004, rate = 1e9, radius = 2.2 } = {}) {
    const E = this.u.uSunE.value,
      m = Math.max(E.x, E.y, E.z, 1e-3),
      mk = (R, I, s) => {
        const l = new THREE.DirectionalLight(new THREE.Color(E.x / m, E.y / m, E.z / m), I);
        l.castShadow = true;
        const h = l.shadow,
          c = h.camera;
        h.mapSize.set(s, s);
        c.left = -R;
        c.right = R;
        c.top = R;
        c.bottom = -R;
        c.near = 1;
        c.far = depth * 2;
        h.bias = (bias * R) / 22;
        h.normalBias = ((R * 2) / s) * 2.7;
        h.radius = radius;
        h.autoUpdate = false;
        h.needsUpdate = true;
        l.userData = { R, last: V3(1e9, 0, 0), t: 0 };
        this.scene.add(l, l.target);
        l.matrixAutoUpdate = l.target.matrixAutoUpdate = false;
        return l;
      };
    this.sun = mk(near, m, size);
    this.sun2 = far ? mk(far, 0, size) : null;
    this.shadowDepth = depth;
    this.shadowRate = rate;
  }
  updateShadow(eye) {
    const any = [];
    if (!this.sun || !eye) return any;
    const forced = this.shadowDirty || this.sun.userData.last.x > 1e8;
    for (const l of [this.sun, this.sun2])
      if (l) {
        const D = l.userData,
          far = l === this.sun2;
        _v.copy(eye);
        if (!far) {
          _w.copy(this.viewDir || _w.set(0, 0, 0))
            .setY(0)
            .multiplyScalar(D.R * 0.45);
          _v.add(_w);
        }
        const moved = _v.distanceTo(D.last) > D.R * (far ? 0.22 : 0.16);
        if (!moved && !this.shadowDirty && this.t - D.t < (far ? this.shadowRate * 8 : this.shadowRate)) continue;
        if (far && any.length && !forced) continue; // one cascade per frame while walking
        if (moved) D.last.copy(_v);
        D.t = this.t;
        const d = D.dir || this.u.uSunDir.value,
          step = (D.R * 2) / l.shadow.mapSize.x;
        _q.setFromUnitVectors(d, UP);
        const p = D.last.clone().applyQuaternion(_q);
        p.x = Math.round(p.x / step) * step;
        p.z = Math.round(p.z / step) * step;
        p.applyQuaternion(_q.invert());
        l.target.position.copy(p);
        l.position.copy(p).addScaledVector(d, this.shadowDepth);
        for (const o of [l, l.target]) {
          o.updateMatrix();
          o.matrixWorld.copy(o.matrix);
        }
        any.push(l);
      }
    this.shadowDirty = false;
    return any;
  }
  shadowDone() {}
  add(o, dyn = false) {
    o.traverse(c => {
      if (c.isMesh) {
        if (c.castShadow === undefined) c.castShadow = true;
        const d = c.material.userData?.depth;
        if (d) c.customDepthMaterial = d;
      }
      if (!dyn) {
        c.updateMatrix();
        c.matrixAutoUpdate = false;
      }
    });
    this.scene.add(o);
    o.updateMatrixWorld(true);
    if (dyn) this.dynamic.add(o);
    return o;
  }
  mesh(geo, mat, o = {}) {
    const m = o.n ? new THREE.InstancedMesh(geo, mat, o.n) : new THREE.Mesh(geo, mat);
    m.castShadow = o.cast ?? true;
    m.receiveShadow = o.recv ?? true;
    if (o.m) o.m.decompose(m.position, m.quaternion, m.scale);
    if (o.cull === false) m.frustumCulled = false;
    if (o.order) m.renderOrder = o.order;
    if (o.o !== false) this.add(m, o.dyn);
    return m;
  }
  matFor(info, name, x, key = '') {
    const k = info.name + '|' + (info.tex || '') + '|' + key;
    if (!this.mats.has(k)) this.mats.set(k, modelMaterial(this, info, name, x));
    return this.mats.get(k);
  }
  async model(name, { v = 0, m, x, key, cast = true, recv = true, dyn = false, add = true, onMesh } = {}) {
    const M = await loadModel(name),
      g = new THREE.Group();
    for (const p of M.variants[v].prims) {
      const k = new THREE.Mesh(p.geo, this.matFor(p.info, name, x, key));
      k.castShadow = cast && !p.info.glass;
      k.receiveShadow = recv;
      if (p.info.glass) k.renderOrder = 20;
      onMesh?.(k, p);
      g.add(k);
    }
    if (m) m.decompose(g.position, g.quaternion, g.scale);
    if (add) this.add(g, dyn);
    return g;
  }
  instances(geo, mat, mats, o = {}) {
    const m = this.mesh(geo, mat, { ...o, n: mats.length, o: false });
    mats.forEach((x, i) => m.setMatrixAt(i, x));
    m.computeBoundingSphere();
    this.add(m);
    return m;
  }
  async scatterModel(name, mats, { v = 0, x, key, lod = '', ...o } = {}) {
    const M = await loadModel(name + lod);
    return M.variants[v].prims.map(p => this.instances(p.geo, this.matFor(p.info, name, x, key), mats, o));
  }
  // the far side of a doorway: frame, leaf and one-way opening
  async doorway(door, matrix, { dir = -1, x = {} } = {}) {
    const { by, mats } = await loadDoors();
    mats._avg ||= await fetchJson('tex/meta.json');
    const kit = by[door.id],
      g = new THREE.Group(),
      leaf = new THREE.Group();
    this.tm ||= new Map();
    const mt = n => {
      if (!this.tm.has(n)) this.tm.set(n, tableMaterial(this, mats, n, x));
      return this.tm.get(n);
    };
    for (const [k, G] of [
      ['frame', g],
      ['leaf', leaf],
    ])
      for (const p of kit[k]) {
        const m = new THREE.Mesh(p.geo, mt(p.mat));
        m.castShadow = !/glass/.test(p.mat);
        m.receiveShadow = true;
        G.add(m);
      }
    leaf.position.x = door.spec.hx;
    g.add(leaf);
    matrix.decompose(g.position, g.quaternion, g.scale);
    this.add(g, true);
    const s = this.portalSide(door, matrix, dir);
    s.leaf = leaf;
    s.group = g;
    s.plug = new THREE.Mesh(
      new THREE.BoxGeometry(door.spec.w, door.spec.h, 0.004),
      (World.plugMat ||= new THREE.MeshBasicMaterial({ color: 0x050505 }))
    );
    s.plug.position.set(0, door.spec.h / 2, 0.12);
    g.add(s.plug);
    s.apply = () => {
      s.plug.visible = door.open < 0.004;
      leaf.rotation.y = -door.spec.hinge * door.open * (door.spec.swing || doorAngle);
      g.updateMatrixWorld(true);
      if (s.block) s.block.off = door.open > 0.35;
      this.shadowDirty = true;
    };
    const ry = Math.atan2(matrix.elements[8], matrix.elements[10]),
      W = door.spec.w,
      p = (lx, ly, lz) => V3(lx, ly, lz).applyMatrix4(matrix);
    for (const sg of [-1, 1]) {
      const q = p(sg * (W / 2 + 0.02), 1.2, 0.1);
      this.col.box(q.x, q.y, q.z, 0.055, 1.25, 0.11, ry);
    }
    const q = p(0, door.spec.h / 2, 0.18);
    s.block = this.col.box(q.x, q.y, q.z, W / 2, door.spec.h / 2, 0.03, ry);
    s.apply();
    this.inter.push(doorInteract(door, s, matrix));
    return s;
  }
  portalSide(door, matrix, dir) {
    const s = {
      door,
      mat: matrix.clone(),
      inv: matrix.clone().invert(),
      w: door.w,
      h: door.h,
      dir,
      open: door.open,
      world: this,
      other: null,
    };
    const names = Object.keys(door.sides);
    if (names.length) {
      const o = door.sides[names[0]];
      s.other = o;
      o.other = s;
    }
    door.sides[this.name + (door.sides[this.name] ? '2' : '')] = s;
    this.portals.push(s);
    this.makeMask(s);
    return s;
  }
  // A real mirror: the same world drawn again from behind the glass. Local +z faces out of the glass, origin at the middle of the lower edge.
  mirror(matrix, w, h, room) {
    const s = { mirror: true, mat: matrix.clone(), inv: matrix.clone().invert(), w, h, dir: 1, open: 1, world: this, room };
    s.other = s;
    s.reflect = matrix
      .clone()
      .multiply(_m.makeScale(1, 1, -1))
      .multiply(s.inv);
    (this.mirrors ||= []).push(s);
    this.makeMask(s);
    return s;
  }
  makeMask(s) {
    const mt = (World.maskMat ||= new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
    s.mask = [new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), mt), new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, 0.4), mt)];
    s.mask.forEach((m, i) => {
      m.visible = false;
      m.renderOrder = -1000;
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.matrix.copy(s.mat).multiply(_m.makeTranslation(0, s.h / 2, i ? -s.dir * 0.2 : 0));
      this.scene.add(m);
      m.updateMatrixWorld(true);
    });
  }
  showMask(s, z) {
    s.mask[0].visible = true;
    s.mask[1].visible = z < 0.4 && !s.mirror;
  }
  hideMasks() {
    for (const s of this.portals) s.mask[0].visible = s.mask[1].visible = false;
    if (this.mirrors) for (const s of this.mirrors) s.mask[0].visible = s.mask[1].visible = false;
  }
  ground() {
    return 0;
  }
  water() {
    return null;
  }
  surface() {
    return 'stone';
  }
  step(dt, ctx) {
    this.t += dt;
    for (const f of this.updaters) f(dt, this.t, ctx);
    for (const o of this.dynamic) if (o.visible && !o.userData.manual) o.updateMatrixWorld(true);
    this.doorGlow(ctx, dt);
  }
  doorGlow(ctx, dt) {
    // light spilling through the nearest open doorway
    let best = null,
      bd = 1e9;
    if (ctx?.eye)
      for (const s of this.portals)
        if (s.open > 0.01 && s.other?.world?.ready) {
          const d = _v.setFromMatrixPosition(s.mat).distanceTo(ctx.eye);
          if (d < bd) {
            bd = d;
            best = s;
          }
        }
    const c = this.u.uDoorC.value;
    if (!best) {
      c.multiplyScalar(Math.exp(-dt * 6));
      return;
    }
    const o = best.other.world,
      a = o.ambient || [0.3, 0.3, 0.3],
      k = best.open * best.w * best.h * (this.glowK ?? 1) * 0.5;
    this.u.uDoorP.value.set(0, best.h * 0.5, 0).applyMatrix4(best.mat);
    this.u.uDoorN.value.set(0, 0, best.dir).transformDirection(best.mat);
    c.set(a[0] * k, a[1] * k, a[2] * k);
    const b = this.roomBox?.(best);
    this.u.uDoorB0.value.fromArray(b ? b[0] : [-1e9, -1e9, -1e9]);
    this.u.uDoorB1.value.fromArray(b ? b[1] : [1e9, 1e9, 1e9]);
  }
  dispose() {
    this.ready = false;
    for (const s of this.portals) {
      if (s.other) s.other.other = null;
      for (const k in s.door.sides) if (s.door.sides[k] === s) delete s.door.sides[k];
    }
    this.scene.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
      o.customDepthMaterial?.dispose();
    });
    for (const l of [this.sun, this.sun2]) l?.shadow?.map?.dispose();
    for (const d of this.disposables) d.dispose?.();
    releaseOwner(this);
  }
}
export function doorInteract(door, s, matrix) {
  // ray target that follows the leaf
  const ry = Math.atan2(matrix.elements[8], matrix.elements[10]);
  return {
    type: 'door',
    door,
    side: s,
    label: () => (door.target ? 'Close door' : 'Open door'),
    hit(o, d) {
      const a = -door.spec.hinge * door.open * (door.spec.swing || doorAngle),
        L = door.w / 2,
        lx = door.spec.hx + door.spec.hinge * L * Math.cos(a),
        lz = 0.176 - door.spec.hinge * L * Math.sin(a) * 1;
      const p = _v
        .set(
          door.spec.hx + door.spec.hinge * L * Math.cos(a) + 0.176 * Math.sin(a),
          door.h / 2,
          0.176 * Math.cos(a) - door.spec.hinge * L * Math.sin(a)
        )
        .applyMatrix4(matrix);
      return rayBox(o, d, p.x, p.y, p.z, L, door.h / 2, 0.05, Math.cos(ry + a), Math.sin(ry + a));
    },
    use() {
      door.toggle();
      return door;
    },
  };
}
