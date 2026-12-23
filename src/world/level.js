// Loads the baked mall: architecture chunks, instanced props and stock, lightmap/probe compositing, per-frame visibility.
import * as THREE from 'three';
import * as A from '../core/assets.js';
import { U, makeMaterial, depthMaterial } from '../render/materials.js';
const half = THREE.DataUtils.toHalfFloat;
// rooms no direct sunlight can reach
const NO_SUN = new Set(['RCOR', 'WASH', 'MAIN', 'BOH', 'STOR', 'GEN', 'STA', 'SCOR', 'SECU', 'DEN']);

export class LevelView {
  constructor(renderer, scene, shadow) {
    this.r = renderer;
    this.scene = scene;
    this.shadow = shadow;
    this.mats = new Map();
    this.inst = [];
    this.chunks = [];
    this.gain = { sky: 1, sun: 1, emerg: 1, power: 0 };
    this.skyCol = [1, 1, 1];
    this.sunCol = [1, 1, 1];
    this.emMats = [];
    this.dirtyLight = true;
  }
  async load() {
    const [L, geo, pj, pb, qj, qb, light, probes, atlas] = await Promise.all([
      A.json('level/level.json'),
      A.get('level/geo.bin'),
      A.json('props/props.json'),
      A.get('props/props.bin'),
      A.json('level/proc.json'),
      A.get('level/proc.bin'),
      A.json('level/light.json'),
      A.get('level/probes.bin'),
      A.json('atlas/atlas.json'),
    ]);
    Object.assign(this, { L, atlas, light, defs: { ...pj, ...qj } });
    this.propBin = pb;
    this.procBin = qb;
    for (const k in qj) qj[k].proc = 1;
    this.rooms = L.rooms;
    this.roomIx = Object.fromEntries(L.rooms.map((r, i) => [r.id, i]));
    this.cuts = new Set(L.cuts);
    this.initLight(probes);
    this.texJobs = [];
    this.buildArch(geo);
    this.buildRoof();
    this.buildProps();
    this.buildProducts(geo);
    this.nav = new Int16Array(geo, L.geo.nav, L.geo.nn * 4);
    const lms = await Promise.all([0, 1, 2, 3].map(g => A.image(`level/lm${g}.webp`, 'image/webp')));
    this.lmTex = lms.map(b => {
      const t = new THREE.Texture(b);
      t.flipY = false;
      t.generateMipmaps = false;
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.colorSpace = THREE.NoColorSpace;
      t.needsUpdate = true;
      return t;
    });
  }
  // ── materials
  static key(m, kind) {
    return kind + ':' + m;
  }
  material(m, kind) {
    const k = kind + ':' + m;
    let mt = this.mats.get(k);
    if (mt) return mt;
    let o,
      em = null;
    if (m.startsWith('L:')) {
      const d = this.L.mats[m.slice(2)];
      const at = d.t?.startsWith('@');
      o = {
        kind,
        color: d.c,
        rough: d.r ?? 1,
        metal: d.m || 0,
        cut: d.cut,
        double: d.cut,
        wind: d.wind,
        ssr: d.ssr && kind === 'ARCH',
        emtex: at,
        atlas: m === 'L:label',
      };
      if (/fabric|denim|carpet/.test(m)) o.double = 1;
      const src = at ? 'atlas/' + d.t.slice(1) : d.t ? 'stex/' + d.t + '.c' : null;
      o.texName = src;
      o.nrmName = !at && d.t && d.t !== 'fir' ? 'stex/' + d.t + '.n' : null;
      if (d.e) em = [d.e, d.ec];
    } else {
      o = { kind, cut: this.cuts?.has(m), texName: 'ptex/' + m + '.c', nrmName: 'ptex/' + m + '.n' };
      if (/shrub|fern|weed|grass|plant|jacaranda/.test(m)) {
        o.wind = 0.5;
      }
    }
    if (o.texName) o.tex = white1;
    if (o.nrmName) o.nrm = flat1;
    mt = makeMaterial(o);
    mt.userData.name = m;
    if (em) {
      mt.userData.em = em;
      this.emMats.push(mt);
    }
    if (o.texName)
      this.texJobs.push(
        A.tex(o.texName).then(t => {
          mt.uniforms.tC.value = t;
          mt.uniformsNeedUpdate = true;
        }),
      );
    if (o.nrmName)
      this.texJobs.push(
        A.tex(o.nrmName).then(t => {
          mt.uniforms.tN.value = t;
        }),
      );
    mt.userData.depth = depthMaterial(mt);
    this.mats.set(k, mt);
    return mt;
  }
  buildArch(geo) {
    const g = this.L.geo,
      pos = new THREE.BufferAttribute(new Float32Array(geo, g.p, g.nv * 3), 3),
      nb = new THREE.InterleavedBuffer(new Int8Array(geo, g.n, g.nv * 4), 4),
      nor = new THREE.InterleavedBufferAttribute(nb, 3, 0, true),
      rm = new THREE.InterleavedBufferAttribute(nb, 1, 3, false),
      uv = new THREE.BufferAttribute(new Float32Array(geo, g.u, g.nv * 2), 2),
      luv = new THREE.BufferAttribute(new Uint16Array(geo, g.l, g.nv * 2), 2, true),
      ix = new THREE.BufferAttribute(new Uint32Array(geo, g.i, g.ni), 1);
    this.archPos = pos.array;
    this.archIx = ix.array;
    for (const c of this.L.chunks) {
      const b = new THREE.BufferGeometry();
      b.setAttribute('position', pos);
      b.setAttribute('normal', nor);
      b.setAttribute('aRoom', rm);
      b.setAttribute('uv', uv);
      b.setAttribute('luv', luv);
      b.setIndex(ix);
      b.setDrawRange(c.i, c.n);
      const bx = new THREE.Box3(new THREE.Vector3(c.b[0], c.b[1], c.b[2]), new THREE.Vector3(c.b[3], c.b[4], c.b[5]));
      b.boundingBox = bx;
      b.boundingSphere = bx.getBoundingSphere(new THREE.Sphere());
      const mt = this.material('L:' + c.m, 'ARCH'),
        m = new THREE.Mesh(b, mt);
      m.matrixAutoUpdate = false;
      this.scene.add(m);
      const s = new THREE.Mesh(b, mt.userData.depth);
      s.matrixAutoUpdate = false;
      this.shadow.add(s);
      this.chunks.push({ m, s, room: c.r, box: bx });
    }
  }
  // Shadow-only slabs over every ceiling: without thickness the sun slips in along the top of the walls.
  buildRoof() {
    const box = (x0, x1, y0, y1, z0, z1) => {
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      const m = new THREE.Mesh(g, (this.roofMat ||= new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })));
      m.matrixAutoUpdate = false;
      this.shadow.add(m);
    };
    for (const r of this.rooms) {
      if (r.id === 'A1' || r.id === 'OUT') continue;
      const x0 = r.x0 - 0.14,
        x1 = r.x1 + 0.14,
        z0 = r.z0 - 0.14,
        z1 = r.z1 + 0.14,
        y0 = r.y1 + 0.015,
        y1 = r.y1 + 0.34;
      if (r.id !== 'A2') {
        box(x0, x1, y0, y1, z0, z1);
        continue;
      }
      const s = this.L.pois.sky;
      box(x0, s.x0 - 0.03, y0, y1, z0, z1);
      box(s.x1 + 0.03, x1, y0, y1, z0, z1);
      box(x0, x1, y0, y1, z0, -s.z1 - 0.03);
      box(x0, x1, y0, y1, s.z1 + 0.03, z1);
    }
  }
  propGeo(name, lod) {
    const d = this.defs[name],
      buf = d.proc ? this.procBin : this.propBin;
    return d.s
      .filter(s => !s.m.includes('wall_clock_glass'))
      .map(s => {
        const g = new THREE.BufferGeometry(),
          nv = s.nv;
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, s.p, nv * 3), 3));
        g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(buf, s.n, nv * 4), 4), 3, 0, true));
        if (!s.uvf) {
          const q = new Uint16Array(buf, s.u, nv * 2),
            f = new Float32Array(nv * 2);
          for (let i = 0; i < nv; i++) {
            f[i * 2] = s.ub[0] + (q[i * 2] / 65535) * s.ub[2];
            f[i * 2 + 1] = s.ub[1] + (q[i * 2 + 1] / 65535) * s.ub[3];
          }
          s.uvf = new THREE.BufferAttribute(f, 2);
        }
        g.setAttribute('uv', s.uvf);
        g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, lod ? s.i1 : s.i0, lod ? s.c1 : s.c0), 1));
        return { g, m: s.m };
      });
  }
  buildProps() {
    const by = new Map();
    this.dynProps = {};
    this.L.props.forEach((p, i) => {
      if (p.dyn) {
        this.dynProps[p.id] = p;
        return;
      }
      (by.get(p.n) || by.set(p.n, []).get(p.n)).push(p);
      p.ix = i;
    });
    for (const [n, list] of by) {
      const def = this.defs[n],
        b = def.b,
        c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2],
        rad = Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2,
        N = list.length;
      const it = list.map(p => {
        const q = p.q || [0, Math.sin(p.yaw / 2), 0, Math.cos(p.yaw / 2)],
          r = p.s * rad,
          cc = rotq(
            q,
            c.map(v => v * p.s),
          );
        return { d: [p.x, p.y, p.z, p.s, ...q, ...(p.tint || [1, 1, 1]), p.r], x: p.x + cc[0], y: p.y + cc[1], z: p.z + cc[2], r, room: p.r, p };
      });
      const lods = [0, 1].map(l => {
        const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(N * 12), 12);
        buf.setUsage(THREE.DynamicDrawUsage);
        const ms = [];
        for (const s of this.propGeo(n, l)) {
          const g = new THREE.InstancedBufferGeometry();
          g.setAttribute('position', s.g.attributes.position);
          g.setAttribute('normal', s.g.attributes.normal);
          g.setAttribute('uv', s.g.attributes.uv);
          g.setIndex(s.g.index);
          g.setAttribute('iPos', new THREE.InterleavedBufferAttribute(buf, 4, 0));
          g.setAttribute('iQuat', new THREE.InterleavedBufferAttribute(buf, 4, 4));
          g.setAttribute('iTint', new THREE.InterleavedBufferAttribute(buf, 4, 8));
          g.instanceCount = 0;
          const mt = this.material(s.m, 'INST'),
            m = new THREE.Mesh(g, mt);
          m.frustumCulled = false;
          m.matrixAutoUpdate = false;
          m.visible = false;
          this.scene.add(m);
          const sm = new THREE.Mesh(g, mt.userData.depth);
          sm.frustumCulled = false;
          sm.matrixAutoUpdate = false;
          if (/troffer|exit|downlight/.test(n)) sm.userData.noShadow = 1;
          this.shadow.add(sm);
          ms.push([m, sm, g]);
        }
        return { buf, ms, sig: 0 };
      });
      this.inst.push({ n, it, lods, rad });
    }
  }
  buildProducts(geo) {
    const g = this.L.geo,
      NP = g.np,
      A1 = new THREE.InstancedInterleavedBuffer(new Float32Array(geo, g.prod, NP * 8), 8),
      A2 = new THREE.InstancedInterleavedBuffer(new Uint8Array(geo, g.prodc, NP * 8), 8);
    this.prod = [];
    const sh = this.L.shapes.map(s => this.propGeo(s, 0));
    for (const c of this.L.clusters)
      for (const s of sh[c.s]) {
        const b = new THREE.InstancedBufferGeometry();
        b.setAttribute('position', s.g.attributes.position);
        b.setAttribute('normal', s.g.attributes.normal);
        b.setAttribute('uv', s.g.attributes.uv);
        b.setIndex(s.g.index);
        b.setAttribute('iA', new THREE.InterleavedBufferAttribute(A1, 4, c.a * 8));
        b.setAttribute('iB', new THREE.InterleavedBufferAttribute(A1, 4, c.a * 8 + 4));
        b.setAttribute('iC', new THREE.InterleavedBufferAttribute(A2, 4, c.a * 8, true));
        b.instanceCount = c.n;
        const bx = new THREE.Box3(new THREE.Vector3(c.b[0], c.b[1], c.b[2]), new THREE.Vector3(c.b[3], c.b[4], c.b[5]));
        b.boundingSphere = bx.getBoundingSphere(new THREE.Sphere());
        const mt = this.material(s.m, 'PROD'),
          m = new THREE.Mesh(b, mt);
        m.matrixAutoUpdate = false;
        this.scene.add(m);
        const sm = new THREE.Mesh(b, mt.userData.depth);
        sm.matrixAutoUpdate = false;
        this.shadow.add(sm);
        this.prod.push({ m, s: sm, room: c.r, box: bx });
      }
  }
  // ── light compositing
  initLight(probes) {
    const l = this.light,
      [nx, ny, nz] = l.n,
      N = nx * ny * nz;
    const h = new Uint16Array(probes),
      f = new Float32Array(h.length);
    const T = new Float32Array(65536);
    for (let i = 0; i < 65536; i++) T[i] = THREE.DataUtils.fromHalfFloat(i);
    for (let i = 0; i < h.length; i++) f[i] = T[h[i]];
    this.pf = f;
    this.pN = N;
    this.sh = [0, 1, 2].map(() => {
      const t = new THREE.Data3DTexture(new Uint16Array(N * 4), nx, nz, ny);
      t.format = THREE.RGBAFormat;
      t.type = THREE.HalfFloatType;
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.needsUpdate = true;
      return t;
    });
    [U.tSHR.value, U.tSHG.value, U.tSHB.value] = this.sh;
    U.uP0.value.set(...l.p0);
    U.uPC.value.set(...l.cs);
    U.uPN.value.set(nx, ny, nz);
    const R = this.rooms,
      D = new Float32Array(R.length * 5 * 4);
    R.forEach((r, i) => {
      const lo = [r.x0, r.y0, r.z0],
        hi = [r.x1, r.y1, r.z1];
      for (let k = 0; k < 3; k++) {
        let a = Math.ceil((lo[k] - l.p0[k]) / l.cs[k]),
          b = Math.floor((hi[k] - l.p0[k]) / l.cs[k]);
        if (k === 1 && i < 2) b = l.n[1] - 1;
        if (b < a) a = b = (a + b) / 2;
        D[i * 4 + k] = Math.max(0, a);
        D[i * 4 + 3] = NO_SUN.has(r.id) ? 0 : 1;
        D[(R.length + i) * 4 + k] = Math.min(l.n[k] - 1, b);
        const atr = i < 2;
        D[(R.length * 2 + i) * 4 + k] = atr && k === 1 ? 0 : lo[k];
        D[(R.length * 3 + i) * 4 + k] = atr && k === 1 ? 11 : hi[k];
      }
      D.set(this.envPos(r, i), (R.length * 4 + i) * 4);
      D[(R.length * 4 + i) * 4 + 3] = i;
    });
    const t = new THREE.DataTexture(D, R.length, 5, THREE.RGBAFormat, THREE.FloatType);
    t.needsUpdate = true;
    U.tRoom.value = t;
    this.roomTex = t;
  }
  envPos(r, i) {
    if (i === 0) return [2, 1.7, 5.6];
    if (i === 1) return [0, 7.2, 10.5];
    return [(r.x0 + r.x1) / 2, r.y0 + 1.65, (r.z0 + r.z1) / 2];
  }
  weights() {
    const g = this.gain;
    return [this.skyCol.map(v => v * g.sky), this.sunCol.map(v => v * g.sun), [g.emerg, g.emerg, g.emerg], [g.power, g.power, g.power]];
  }
  compositeProbes(only) {
    const w = this.weights(),
      f = this.pf,
      N = this.pN;
    for (let c = only ?? 0; c < (only === undefined ? 3 : only + 1); c++) {
      const o = this.sh[c].image.data;
      const a = w[0][c],
        b = w[1][c],
        d = w[2][c],
        e = w[3][c];
      for (let i = 0; i < N; i++) {
        const k = i * 48 + c * 4;
        for (let q = 0; q < 4; q++) o[i * 4 + q] = half(f[k + q] * a + f[k + 12 + q] * b + f[k + 24 + q] * d + f[k + 36 + q] * e);
      }
      this.sh[c].needsUpdate = true;
    }
  }
  compositeLM(quad) {
    if (!this.lmRT) {
      this.lmRT = new THREE.WebGLRenderTarget(2048, 2048, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
      });
      this.lmMat = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          t0: { value: this.lmTex[0] },
          t1: { value: this.lmTex[1] },
          t2: { value: this.lmTex[2] },
          t3: { value: this.lmTex[3] },
          w: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
          r: { value: new THREE.Vector2(this.light.lo, this.light.hi) },
        },
        vertexShader: 'out vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
        fragmentShader: `in vec2 v; out vec4 o; uniform sampler2D t0,t1,t2,t3; uniform vec3 w[4]; uniform vec2 r; vec3 d(vec3 c){ return max(exp2(c*(r.y-r.x)+r.x)-exp2(r.x+.35),0.); } void main(){ ivec2 p=ivec2(gl_FragCoord.xy); o=vec4(d(texelFetch(t0,p,0).rgb)*w[0]+d(texelFetch(t1,p,0).rgb)*w[1]+d(texelFetch(t2,p,0).rgb)*w[2]+d(texelFetch(t3,p,0).rgb)*w[3],1.); }`,
      });
      U.tLM.value = this.lmRT.texture;
    }
    this.weights().forEach((c, i) => this.lmMat.uniforms.w.value[i].set(...c));
    quad(this.lmMat, this.lmRT);
  }
  updateEmissive() {
    for (const m of this.emMats) {
      const [g, c] = m.userData.em,
        k = this.gain[g];
      m.uniforms.uEm.value.set(c[0] * k, c[1] * k, c[2] * k);
    }
  }
  // ── visibility
  roomAt(x, y, z, prev = -1) {
    let best = 0,
      bd = 1e9;
    const R = this.rooms;
    for (let i = 0; i < R.length; i++) {
      const r = R[i],
        dx = Math.max(r.x0 - x, 0, x - r.x1),
        dz = Math.max(r.z0 - z, 0, z - r.z1),
        dy = Math.max(r.y0 - 0.3 - y, 0, y - r.y1 - (i === 0 ? 0.4 : 0.3)),
        d = dx + dz + dy * 3 - (i === prev ? 0.12 : 0);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }
  cull(cam, frustum, o = {}) {
    const room = this.roomAt(cam.x, cam.y, cam.z),
      pv = this.light.pvs[room],
      fogged = o.rooms;
    const vis = (this.vis ||= new Uint8Array(this.rooms.length));
    for (let i = 0; i < vis.length; i++) vis[i] = fogged ? +fogged.has(i) : +(pv[i] === '1');
    this.camRoom = room;
    let tris = 0;
    for (const c of this.chunks) c.m.visible = c.s.visible = !!vis[c.room] && frustum.intersectsBox(c.box);
    for (const c of this.prod) {
      const v = !!vis[c.room] && frustum.intersectsBox(c.box) && dist2(cam, c.box) < 900;
      c.m.visible = v;
      c.s.visible = v && dist2(cam, c.box) < 120;
    }
    const pl = frustum.planes,
      k = o.lodK || 1;
    for (const e of this.inst) {
      const [a, b] = e.lods;
      let na = 0,
        nb = 0,
        sa = 17,
        sb = 17;
      const da = a.buf.array,
        db = b.buf.array;
      for (let i = 0; i < e.it.length; i++) {
        const t = e.it[i];
        if (!vis[t.room] || t.hide) continue;
        let out = false;
        for (let q = 0; q < 6; q++) {
          const p = pl[q];
          if (p.normal.x * t.x + p.normal.y * t.y + p.normal.z * t.z + p.constant < -t.r) {
            out = true;
            break;
          }
        }
        if (out) continue;
        const d = Math.hypot(t.x - cam.x, t.y - cam.y, t.z - cam.z),
          s = t.r / Math.max(d, 0.1);
        if (s < 0.0045) continue;
        if (s * k > 0.085) {
          da.set(t.d, na * 12);
          na++;
          sa = (sa * 31 + i + 1) | 0;
        } else {
          db.set(t.d, nb * 12);
          nb++;
          sb = (sb * 31 + i + 1) | 0;
        }
      }
      for (const [l, n, s] of [
        [a, na, sa],
        [b, nb, sb],
      ]) {
        if (l.sig !== s) {
          l.sig = s;
          l.buf.clearUpdateRanges();
          l.buf.addUpdateRange(0, n * 12);
          l.buf.needsUpdate = true;
        }
        for (const [m, sm, g] of l.ms) {
          g.instanceCount = n;
          m.visible = n > 0;
          sm.visible = n > 0 && !sm.userData.noShadow;
          tris += (n * g.index.count) / 3;
        }
      }
    }
    this.tris = tris;
  }
}
const white1 = new THREE.DataTexture(new Uint8Array([140, 140, 140, 170]), 1, 1);
white1.needsUpdate = true;
const flat1 = new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1);
flat1.needsUpdate = true;
const rotq = (q, v) => {
  const [x, y, z, w] = q,
    tx = 2 * (y * v[2] - z * v[1]),
    ty = 2 * (z * v[0] - x * v[2]),
    tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
};
const dist2 = (c, b) => {
  const x = Math.max(b.min.x - c.x, 0, c.x - b.max.x),
    y = Math.max(b.min.y - c.y, 0, c.y - b.max.y),
    z = Math.max(b.min.z - c.z, 0, c.z - b.max.z);
  return x * x + y * y + z * z;
};
