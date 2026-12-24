// Terrain, water, vegetation and particles shared by the outdoor universes.
import { THREE, shared, rng, clamp, lerp, V3, mat4, loadModel, texture } from './core.js';
import { makeMaterial, NOISE } from './materials.js';

export const HNOISE = `
vec2 g2(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))); return -1.+2.*fract(sin(p)*43758.5453123); }
float gn(vec2 p){ vec2 i=floor(p), f=p-i, u=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(dot(g2(i),f),dot(g2(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(g2(i+vec2(0,1)),f-vec2(0,1)),dot(g2(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y); }
float fb(vec2 p,int o){ float s=0.,a=.5; for(int i=0;i<12;i++){ if(i>=o) break; s+=a*gn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
float ridge(vec2 p,int o){ float s=0.,a=.5,w=1.; for(int i=0;i<12;i++){ if(i>=o) break; float n=1.-abs(gn(p)*1.6); n*=n; n*=w; w=clamp(n*1.6,0.,1.); s+=a*n; p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
float eros(vec2 p,int o){ float s=0.,a=.5; vec2 d=vec2(0.); for(int i=0;i<12;i++){ if(i>=o) break; float e=.02, n=gn(p); vec2 g=vec2(gn(p+vec2(e,0))-n,gn(p+vec2(0,e))-n)/e; d+=g; s+=a*n/(1.+dot(d,d)*.55); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
`;
// Height is written once in GLSL, evaluated on the GPU, and read back so physics matches the picture exactly.
export class Heightfield {
  constructor(world, { size = 1024, res = 1024, glsl, u = {}, far = null }) {
    const r = shared.renderer,
      C = (this.c = new THREE.Vector2()),
      rt = new THREE.WebGLRenderTarget(res, res, {
        type: THREE.FloatType,
        format: THREE.RGBAFormat,
        depthBuffer: false,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
      });
    const s = new THREE.Scene(),
      cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
      q = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          uniforms: { ...u, uHC: { value: C } },
          depthTest: false,
          depthWrite: false,
          vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
          fragmentShader: `precision highp float; varying vec2 vUv; uniform vec2 uHC; ${HNOISE} ${glsl} void main(){ vec2 p=(vUv*${res.toFixed(1)}-.5)/${(res - 1).toFixed(1)}*${size.toFixed(1)}-${(size / 2).toFixed(1)}+uHC; vec2 h=H(p); gl_FragColor=vec4(h,0.,1.); }`,
        })
      );
    q.frustumCulled = false;
    s.add(q);
    this.size = size;
    this.res = res;
    const b = new Float32Array(res * res * 4),
      h = (this.h = new Float32Array(res * res)),
      m = (this.m = new Float32Array(res * res)),
      hf = new Uint16Array(res * res * 4);
    this.gen = () => {
      const pt = r.getRenderTarget();
      r.setRenderTarget(rt);
      r.render(s, cam);
      r.readRenderTargetPixels(rt, 0, 0, res, res, b);
      r.setRenderTarget(pt);
      for (let i = 0; i < h.length; i++) {
        h[i] = b[i * 4];
        m[i] = b[i * 4 + 1];
      }
    };
    this.fill = () => {
      const F = THREE.DataUtils.toHalfFloat,
        st = size / (res - 1);
      for (let j = 0; j < res; j++)
        for (let i = 0; i < res; i++) {
          const k = j * res + i,
            x0 = h[j * res + Math.max(0, i - 1)],
            x1 = h[j * res + Math.min(res - 1, i + 1)],
            z0 = h[Math.max(0, j - 1) * res + i],
            z1 = h[Math.min(res - 1, j + 1) * res + i];
          hf[k * 4] = F(h[k]);
          hf[k * 4 + 1] = F((x1 - x0) / (2 * st));
          hf[k * 4 + 2] = F((z1 - z0) / (2 * st));
          hf[k * 4 + 3] = F(m[k]);
        }
      this.tex.needsUpdate = true;
    };
    this.gen();
    this.tex = new THREE.DataTexture(hf, res, res, THREE.RGBAFormat, THREE.HalfFloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    world.disposables.push(this.tex, rt, q.material);
    this.fill();
    this.far = far;
    this.u = {
      uHT: { value: this.tex },
      uHS: { value: new THREE.Vector2(size, res) },
      uHF: { value: far ? far.tex : this.tex },
      uHG: { value: new THREE.Vector2(far ? far.size : 0, far ? far.res : res) },
      uHC: { value: C },
    };
  }
  follow(p, k = 0.22) {
    const d = this.size * k;
    if (Math.abs(p.x - this.c.x) < d && Math.abs(p.z - this.c.y) < d) return false;
    this.c.set(Math.round(p.x / 16) * 16, Math.round(p.z / 16) * 16);
    this.gen();
    this.fill();
    return true;
  } // endless ground: rebuild the window around the walker
  s(a, x, z) {
    x -= this.c.x;
    z -= this.c.y;
    const n = this.res,
      u = clamp((x / this.size + 0.5) * (n - 1), 0, n - 1.001),
      v = clamp((z / this.size + 0.5) * (n - 1), 0, n - 1.001),
      i = u | 0,
      j = v | 0,
      f = u - i,
      g = v - j,
      k = j * n + i;
    return lerp(lerp(a[k], a[k + 1], f), lerp(a[k + n], a[k + n + 1], f), g);
  }
  at(x, z) {
    if (this.far) {
      const e = (Math.max(Math.abs(x), Math.abs(z)) / this.size) * 2,
        k = clamp((e - 0.9) / 0.09, 0, 1);
      if (k > 0) {
        const f = this.far.at(x, z);
        return k >= 1 ? f : lerp(this.s(this.h, x, z), f, k);
      }
    }
    return this.s(this.h, x, z);
  }
  mask(x, z) {
    if (this.far && Math.max(Math.abs(x), Math.abs(z)) > this.size * 0.48) return this.far.mask(x, z);
    return this.s(this.m, x, z);
  }
  slope(x, z, e = 1) {
    return Math.hypot(this.at(x + e, z) - this.at(x - e, z), this.at(x, z + e) - this.at(x, z - e)) / (2 * e);
  }
  edit(x, z, r, f) {
    const n = this.res,
      st = this.size / (n - 1),
      ci = ((x - this.c.x) / this.size + 0.5) * (n - 1),
      cj = ((z - this.c.y) / this.size + 0.5) * (n - 1),
      R = Math.ceil(r / st);
    for (let j = Math.max(0, Math.floor(cj - R)); j <= Math.min(n - 1, cj + R); j++)
      for (let i = Math.max(0, Math.floor(ci - R)); i <= Math.min(n - 1, ci + R); i++) {
        const d = Math.hypot(i - ci, j - cj) * st;
        if (d < r) {
          const k = j * n + i;
          this.h[k] = f(this.h[k], d, d / r);
        }
      }
  }
}
export const HSAMPLE =
  'uniform sampler2D uHT, uHF; uniform vec2 uHS, uHG, uHC; vec4 hAt(vec2 p){ p -= uHC; vec4 a = texture2D(uHT, (p/uHS.x+.5)*((uHS.y-1.)/uHS.y)+.5/uHS.y); if (uHG.x > 1.) { float k = clamp((max(abs(p.x),abs(p.y))/uHS.x*2.-.9)/.09, 0., 1.); if (k > 0.) a = mix(a, texture2D(uHF, (p/uHG.x+.5)*((uHG.y-1.)/uHG.y)+.5/uHG.y), k); } return a; }';
// Nested grid clipmap that follows the viewer: centimetre detail underfoot, kilometres to the horizon.
export function terrain(world, hf, matO, { n = 96, step = 0.25, levels = 7, cast = true, drop = 0 } = {}) {
  const pos = [],
    idx = [];
  for (let l = 0; l < levels; l++) {
    const s = step * 2 ** l,
      b = pos.length / 3;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const e = Math.max(Math.abs(i - n / 2), Math.abs(j - n / 2)) / (n / 2);
        pos.push((i - n / 2) * s, e, (j - n / 2) * s);
      }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        if (l && i > n / 4 && i < (3 * n) / 4 - 1 && j > n / 4 && j < (3 * n) / 4 - 1) continue;
        const a = b + j * (n + 1) + i;
        idx.push(a, a + n + 1, a + n + 2, a, a + n + 2, a + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3
    )
  );
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  const lv = new Float32Array(pos.length / 3);
  for (let i = 0, k = (n + 1) ** 2; i < lv.length; i++) lv[i] = step * 2 ** Math.floor(i / k);
  g.setAttribute('aStep', new THREE.BufferAttribute(lv, 1));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(V3(), 1e9);
  const uC = { value: new THREE.Vector2() };
  const mat = makeMaterial(world, {
    ...matO,
    u: { ...hf.u, uCen: uC, ...matO.u },
    vpars: `attribute float aStep; uniform vec2 uCen; ${HSAMPLE} ${matO.vpars || ''}`,
    vert: `{ float s = aStep, st2 = s*2.; vec2 c = floor(uCen/st2+.5)*st2, w = position.xz + c; float e = position.y; vec2 cs = fract(w/st2)*st2; float mo = smoothstep(.72,.96,e); w -= cs*mo*step(cs, vec2(s*1.01)); vec4 h = hAt(w); wpos = vec4(w.x, h.x${drop ? `-${drop.toFixed(2)}` : ''}, w.y, 1.); ${matO.vert || ''} vU = w; vWP = wpos.xyz; }`,
    pars: `${HSAMPLE.replace('uniform vec2 uHS;', 'uniform vec2 uHS;')} ${matO.pars || ''}`,
    frag: {
      ...matO.frag,
      albedo: `vec4 hh = hAt(vWP.xz); vec3 tN = normalize(vec3(-hh.y, 1., -hh.z)); ${matO.frag?.albedo || ''}`,
      normal: `normal = normalize((viewMatrix*vec4(tN,0.)).xyz); ${matO.frag?.normal || ''}`,
    },
  });
  const m = world.mesh(g, mat, { cast, cull: false });
  world.beforeRender = chain(world.beforeRender, cam => {
    uC.value.set(cam.matrixWorld.elements[12], cam.matrixWorld.elements[14]);
  });
  world.terrainCenter = uC;
  return m;
}
const _ev = V3();
export const chain = (a, b) =>
  a
    ? function (...x) {
        a.apply(this, x);
        b.apply(this, x);
      }
    : b;

// Vegetation: instances live in grid cells; each view copies visible cells into LOD batches.
export class Scatter {
  constructor(world, { cell = 14, order = 0 } = {}) {
    this.w = world;
    this.cell = cell;
    this.sp = [];
    world.beforeRender = chain(world.beforeRender, cam => this.cull(cam));
    this.fr = new THREE.Frustum();
    this.sph = new THREE.Sphere();
    this.pm = new THREE.Matrix4();
    world.shadowPass = chain(world.shadowPass, (on, l) => {
      if (on) this.cull(null, l);
    });
  }
  // lods: [{prims:[{geo,mat}], dist, cast}], mats: Matrix4[]
  add(lods, mats, { h = 3, cell = this.cell, shadow = 1, cap = 0 } = {}) {
    const cells = new Map();
    for (const m of mats) {
      const x = m.elements[12],
        z = m.elements[14],
        k = Math.floor(x / cell) + '_' + Math.floor(z / cell);
      let c = cells.get(k);
      if (!c) cells.set(k, (c = { a: [], y0: 1e9, y1: -1e9, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }));
      c.a.push(m);
      const s = Math.hypot(m.elements[4], m.elements[5], m.elements[6]) * h;
      c.y0 = Math.min(c.y0, m.elements[13] - (m.elements[5] < 0 ? s : 0));
      c.y1 = Math.max(c.y1, m.elements[13] + (m.elements[5] < 0 ? 0 : s));
      c.x0 = Math.min(c.x0, x - s * 0.5);
      c.x1 = Math.max(c.x1, x + s * 0.5);
      c.z0 = Math.min(c.z0, z - s * 0.5);
      c.z1 = Math.max(c.z1, z + s * 0.5);
    }
    const cs = [...cells.values()].map(c => {
      const f = new Float32Array(c.a.length * 16);
      c.a.forEach((m, i) => f.set(m.elements, i * 16));
      const p = V3((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, (c.z0 + c.z1) / 2);
      return { f, n: c.a.length, p, r: V3(c.x1, c.y1, c.z1).distanceTo(p) };
    });
    const total = Math.max(cap, mats.length);
    const L = lods.map(l => {
      const attr = new THREE.InstancedBufferAttribute(new Float32Array(total * 16), 16);
      attr.setUsage(THREE.DynamicDrawUsage);
      const ms = l.prims.map(p => {
        const im = new THREE.InstancedMesh(p.geo, p.mat, 1);
        im.instanceMatrix = attr;
        im.frustumCulled = false;
        im.castShadow = l.cast ?? true;
        im.receiveShadow = true;
        im.count = 0;
        im.matrixAutoUpdate = false;
        if (p.mat.userData.depth) im.customDepthMaterial = p.mat.userData.depth;
        this.w.scene.add(im);
        im.updateMatrixWorld(true);
        return im;
      });
      return { attr, ms, dist: l.dist, cast: l.cast, sig: -1 };
    });
    this.sp.push({ cs, L, shadow, h, cap: total });
    return L;
  }
  pack(c, h) {
    const f = new Float32Array(c.length * 16);
    let x0 = 1e9,
      x1 = -1e9,
      y0 = 1e9,
      y1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    c.forEach((m, i) => {
      const e = m.elements,
        s = Math.hypot(e[4], e[5], e[6]) * h;
      f.set(e, i * 16);
      x0 = Math.min(x0, e[12] - s * 0.5);
      x1 = Math.max(x1, e[12] + s * 0.5);
      y0 = Math.min(y0, e[13] - s * 0.1);
      y1 = Math.max(y1, e[13] + s);
      z0 = Math.min(z0, e[14] - s * 0.5);
      z1 = Math.max(z1, e[14] + s * 0.5);
    });
    const p = V3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return { f, n: c.length, p, r: V3(x1, y1, z1).distanceTo(p) };
  }
  // endless placement: gen(cellX, cellZ, rng) -> {lists:[mats per species], cols:[...]}
  stream({ cell = 16, radius = 96, gen, budget = 3, mask }) {
    this.st = { cell, radius, gen, budget, mask, cells: new Map() };
  }
  follow(e, all) {
    const s = this.st;
    if (!s) return;
    const cx = Math.floor(e.x / s.cell),
      cz = Math.floor(e.z / s.cell),
      R = Math.ceil(s.radius / s.cell);
    if (!all && cx === s.cx && cz === s.cz && !s.todo) return;
    if (cx !== s.cx || cz !== s.cz || all) {
      s.cx = cx;
      s.cz = cz;
      for (const [k, c] of s.cells)
        if (Math.max(Math.abs(c.x - cx), Math.abs(c.z - cz)) > R + 1) {
          c.packs.forEach((p, i) => {
            if (p) {
              const a = this.sp[i].cs,
                j = a.indexOf(p);
              if (j >= 0) a.splice(j, 1);
            }
          });
          c.cols.forEach(q => this.w.col.remove(q));
          s.cells.delete(k);
        }
    }
    let n = 0,
      more = false;
    for (let r = 0; r <= R && !more; r++)
      for (let i = -r; i <= r && !more; i++)
        for (let j = -r; j <= r; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r || (s.mask ? !s.mask(i, j) : Math.hypot(i, j) > R + 0.5)) continue;
          const x = cx + i,
            z = cz + j,
            k = x + '_' + z;
          if (s.cells.has(k)) continue;
          if (!all && n >= s.budget) {
            more = true;
            break;
          }
          n++;
          const g = s.gen(x, z, rng(((x * 73856093) ^ (z * 19349663)) >>> 0 || 7), s.cell);
          const packs = g.lists.map((l, q) => {
            if (!l?.length) return null;
            const p = this.pack(l, this.sp[q].h);
            p.id = this.uid = (this.uid || 0) + 1;
            this.sp[q].cs.push(p);
            return p;
          });
          s.cells.set(k, { x, z, packs, cols: g.cols || [] });
        }
    s.todo = more;
  }
  cull(cam, sun) {
    if (cam && this.st && !this.w.inProbe && !this.w.holdStream) this.follow(_ev.setFromMatrixPosition(cam.matrixWorld));
    const e = (this.eye ||= V3()),
      R = sun ? sun.userData.R : 0,
      wide = R > 45;
    if (cam) {
      e.setFromMatrixPosition(cam.matrixWorld);
      this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      this.fr.setFromProjectionMatrix(this.pm);
    } else e.copy(sun.target.position);
    for (const s of this.sp) {
      const n = s.L.map(() => 0),
        sig = s.L.map(() => 7);
      s.cs.forEach((c, i) => {
        const d = Math.max(0, c.p.distanceTo(e) - c.r * 0.7);
        if (cam) {
          this.sph.set(c.p, c.r);
          this.w.bendP?.(this.sph.center, cam);
          if (!this.fr.intersectsSphere(this.sph)) return;
        } else {
          if (Math.hypot(c.p.x - e.x, c.p.z - e.z) > R * 1.5 + c.r) return;
          if (s.L.length > 1) {
            let l = 0,
              k = 0;
            for (; k < s.L.length; k++) if (s.L[k].cast !== false && ((l = k), !wide && d < s.L[k].dist * 0.55)) break;
            const L = s.L[l];
            if (d > L.dist * (s.h < 1 ? 1.35 : l < s.L.length - 1 ? this.reach || 1.3 : 9) || n[l] + c.n > s.cap) return;
            L.attr.array.set(c.f, n[l] * 16);
            n[l] += c.n;
            sig[l] = (Math.imul(sig[l], 31) + (c.id || i)) | 0;
            return;
          }
        }
        for (let l = 0; l < s.L.length; l++)
          if (d < s.L[l].dist) {
            const L = s.L[l];
            if (n[l] + c.n > s.cap) break;
            L.attr.array.set(c.f, n[l] * 16);
            n[l] += c.n;
            sig[l] = (Math.imul(sig[l], 31) + (c.id || i)) | 0;
            break;
          }
      });
      s.L.forEach((L, l) => {
        if (sig[l] !== L.sig) {
          L.sig = sig[l];
          L.attr.clearUpdateRanges();
          L.attr.addUpdateRange(0, n[l] * 16);
          L.attr.needsUpdate = true;
        }
        for (const m of L.ms) {
          m.count = n[l];
          m.visible = n[l] > 0;
        }
      });
    }
  }
}
export async function speciesLods(world, name, { v = 0, x, key, dists = [28, 90], lods = ['', '_lod1'], cast = [true, true] } = {}) {
  const out = [];
  for (let i = 0; i < lods.length; i++) {
    const M = await loadModel(name + lods[i]);
    out.push({
      prims: M.variants[v].prims.map(p => ({ geo: p.geo, mat: world.matFor(p.info, name, typeof x === 'function' ? x(p.info) : x, key) })),
      dist: dists[i],
      cast: cast[i],
    });
  }
  return out;
}
export const foliage =
  (flex = 1, extra = {}) =>
  info =>
    info.op ? { wind: 'leaf', flex, foliage: 1, r: [0.45, 0.5], spec: 0.35, ...extra } : { wind: 'leaf', flex };

// Billboard stand-ins rendered once from the real model, 8 view angles, lit by their own normals.
export function impostor(world, prims, { size = 128, box, tint = [1, 1, 1], flex = 0.4, extra = '', pars = '', trans = 0.35 } = {}) {
  const r = shared.renderer,
    N = 8,
    W = size * N,
    h = box.max.y - box.min.y,
    w = Math.max(Math.abs(box.max.x), Math.abs(box.min.x), Math.abs(box.max.z), Math.abs(box.min.z)) * 2,
    cam = new THREE.OrthographicCamera(-w / 2, w / 2, box.max.y, box.min.y, 0.1, w * 4);
  const mk = () =>
      new THREE.WebGLRenderTarget(W, size * 2, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
        type: THREE.UnsignedByteType,
      }),
    rts = [mk(), mk()];
  const s = new THREE.Scene();
  s.matrixWorldAutoUpdate = true;
  const ms = prims.map(p => {
    const u = p.mat.userData.u,
      m = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: {
          uCol: u.uCol || { value: null },
          uT: p.vc ? { value: new THREE.Vector3(...(p.col || [1, 1, 1])) } : u.uTint,
          uN: { value: 0 },
        },
        vertexShader: `${p.vc ? 'attribute vec3 aTint;' : ''} varying vec2 vU; varying vec3 vN, vC; void main(){ vC = ${p.vc ? 'aTint' : 'vec3(1.)'}; vU=uv; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `varying vec2 vU; varying vec3 vN, vC; uniform sampler2D uCol; uniform vec3 uT; uniform float uN; void main(){ vec4 c=${p.vc ? 'vec4(vC,1.)' : 'texture2D(uCol,vU)'}; ${p.mat.alphaToCoverage ? 'if(c.a<.45) discard;' : ''} gl_FragColor = uN>.5 ? vec4(normalize(vN)*.5+.5,1.) : vec4(sqrt(c.rgb*uT),1.); }`,
      });
    const o = new THREE.Mesh(p.geo, m);
    o.frustumCulled = false;
    s.add(o);
    return m;
  });
  const bake = () => {
    const pt = r.getRenderTarget(),
      cc = new THREE.Color();
    r.getClearColor(cc);
    const ca = r.getClearAlpha();
    r.setClearColor(0x000000, 0);
    rts.forEach((rt, k) => {
      ms.forEach(m => (m.uniforms.uN.value = k));
      r.setRenderTarget(rt);
      rt.scissorTest = false;
      rt.viewport.set(0, 0, W, size * 2);
      r.setRenderTarget(rt);
      r.clear(true, true, false);
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        cam.position.set(Math.sin(a) * w * 1.5, 0, Math.cos(a) * w * 1.5);
        cam.lookAt(0, 0, 0);
        cam.updateMatrixWorld();
        rt.viewport.set(i * size, 0, size, size * 2);
        r.setRenderTarget(rt);
        r.render(s, cam);
      }
    });
    r.setRenderTarget(pt);
    r.setClearColor(cc, ca);
    ms.forEach(m => m.dispose());
  };
  world.bakes.push(bake);
  world.disposables.push(...rts); // photographed once the textures have arrived
  const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const mat = makeMaterial(world, {
    cut: 1,
    two: true,
    foliage: 1,
    trans,
    tint,
    r: [0, 0.9],
    u: { tI: { value: rts[0].texture }, tJ: { value: rts[1].texture }, uW: { value: new THREE.Vector3(w, h, box.min.y) } },
    vpars: 'varying vec3 vRt; varying vec2 vI; varying float vFr; uniform vec3 uW;',
    vert: `{ mat3 R = mat3(mI); float sc = length(R[1]); vec3 c = mI[3].xyz; vec2 d = normalize(cameraPosition.xz - c.xz + 1e-4); vec3 r = vec3(d.y,0.,-d.x); wpos = vec4(c + r*position.x*uW.x*sc + vec3(0.,(position.y*uW.y+uW.z)*sc*sign(R[1].y+1e-6),0.), 1.); float yaw = atan(R[2].x, R[2].z); float a = atan(d.x, d.y) - yaw; float k = floor(a/6.2831853*8.+.5); k = mod(k, 8.); vI = vec2((position.x+.5+k)/8., position.y); vRt = r; vFr = yaw; vec3 nn = vec3(d.x, .35, d.y); transformedNormal = normalize((viewMatrix*vec4(nn,0.)).xyz); vNormal = transformedNormal; }`,
    pars: 'varying vec3 vRt; varying vec2 vI; varying float vFr; uniform sampler2D tI, tJ;' + pars,
    frag: {
      albedo: `{ vec4 q = texture2D(tI, vI); alb = q.rgb/max(q.a,.01); alb *= alb*uTint*(.85+.3*vRnd); ${extra} float a = q.a; diffuseColor.a = clamp((a-.42)/max(fwidth(a),1e-4)+.5,0.,1.); if (diffuseColor.a < .05) discard; }`,
      normal: `{ vec4 q = texture2D(tJ, vI); vec3 n = q.rgb/max(q.a,.01)*2.-1.; float c = cos(vFr), s = sin(vFr); n = vec3(n.x*c+n.z*s, n.y, -n.x*s+n.z*c); normal = normalize(mix(normal, (viewMatrix*vec4(normalize(n+vec3(0.,.25,0.)),0.)).xyz, .75)); }`,
    },
  });
  return { geo: g, mat };
}
export const boxOf = prims => {
  const b = new THREE.Box3();
  for (const p of prims) {
    p.geo.computeBoundingBox();
    b.union(p.geo.boundingBox);
  }
  return b;
};
// Endless blade field wrapped around the viewer in the vertex shader.
export function grassField(
  world,
  hf,
  {
    count = 22000,
    range = 26,
    h = 0.35,
    w = 0.012,
    blades = 5,
    col = [0.1, 0.16, 0.035],
    tip = [0.32, 0.38, 0.12],
    maskGlsl = '1.',
    heightGlsl = 'hAt(P).x',
    flex = 1.6,
    seg = 3,
    u = {},
    trans = 0.8,
    gloss = 0.55,
  } = {}
) {
  const r = rng(5),
    pos = [],
    nor = [],
    uv = [],
    idx = [];
  for (let b = 0; b < blades; b++) {
    const a = r() * 6.28,
      ox = (r() - 0.5) * 0.16,
      oz = (r() - 0.5) * 0.16,
      lean = 0.15 + r() * 0.5,
      H = 0.6 + r() * 0.6,
      W = w * (0.7 + r() * 0.6),
      ca = Math.cos(a),
      sa = Math.sin(a),
      b0 = pos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg,
        ww = W * (1 - t ** 1.6),
        d = lean * t * t * H;
      for (const s of i === seg ? [0] : [-1, 1]) {
        pos.push(ox + ca * d - (sa * s * ww) / h, t * H * (1 - lean * t * 0.25), oz + sa * d + (ca * s * ww) / h);
        nor.push(-ca * 0.5 + sa * s * 0.35, 0.8, -sa * 0.5 - ca * s * 0.35);
        uv.push(s * 0.5 + 0.5, t);
      }
    }
    for (let i = 0; i < seg - 1; i++) {
      const k = b0 + i * 2;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
    const k = b0 + (seg - 1) * 2;
    idx.push(k, k + 2, k + 1);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.instanceCount = count;
  const side = Math.ceil(Math.sqrt(count)),
    off = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    off[i * 4] = ((i % side) + r()) / side;
    off[i * 4 + 1] = (((i / side) | 0) + r()) / side;
    off[i * 4 + 2] = r() * 6.28;
    off[i * 4 + 3] = 0.55 + r() * 0.75;
  }
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(off, 4));
  g.boundingSphere = new THREE.Sphere(V3(), 1e9);
  const uC = { value: V3() };
  const mat = makeMaterial(world, {
    two: true,
    foliage: 1,
    trans,
    r: [0, gloss],
    tint: [1, 1, 1],
    spec: 0.5,
    u: { ...(hf?.u || {}), uCe: uC, uCa: { value: V3(...col) }, uCb: { value: V3(...tip) }, ...u },
    vpars: `attribute vec4 aO; uniform vec3 uCe, uCa, uCb; varying vec3 vG; ${hf ? HSAMPLE : ''} ${NOISE} float gMask(vec2 P){ return ${maskGlsl}; } float gH(vec2 P){ return ${heightGlsl}; }`,
    vert: `{ const float R = ${range.toFixed(2)}; vec2 P = (aO.xy + floor((uCe.xz/(2.*R)) - aO.xy + .5))*2.*R; float d = length(P-uCe.xz); float fade = 1.-smoothstep(R*.62, R*.98, d); float k = gMask(P)*aO.w*fade*smoothstep(-.35,.25,vn(P*.45)+vn(P*1.9)*.4-.45+.35); k = clamp(k,0.,1.6); float c=cos(aO.z), s=sin(aO.z); vec3 q = vec3(position.x*c-position.z*s, position.y, position.x*s+position.z*c)*${h.toFixed(3)}*k; q.xz *= 1.; vec3 b = vec3(P.x, gH(P), P.y); float hh = q.y; vec3 wn = windAt(b, ${flex.toFixed(2)}*hh*uv.y, aO.x); q += wn; float pd = length(b.xz-uCe.xz); q.xz += (b.xz-uCe.xz)/max(pd,.05)*max(0.,.45-pd)*uv.y*.6; q.y *= 1.-.55*max(0.,1.-pd/.45); wpos = vec4(b+q,1.); if (k < .05) wpos.xyz = vec3(0.,-9999.,0.); vRnd = aO.x; vec3 nn = normalize(vec3(normal.x*c-normal.z*s, normal.y, normal.x*s+normal.z*c)); nn = normalize(mix(nn, vec3(0.,1.,0.), .45)); vNormal = normalize((viewMatrix*vec4(nn,0.)).xyz); float pv = vn(P*.22); vG = mix(uCa, uCb, uv.y*uv.y*.9)*(.75+.5*aO.w*.6)*mix(vec3(1.), vec3(1.25,1.08,.6), smoothstep(.45,.8,pv)*.7); vG *= .35+.65*smoothstep(0.,.55,uv.y); }`,
    pars: 'varying vec3 vG;',
    frag: { albedo: 'alb = vG;', normal: 'normal = normalize(vNormal);' },
  });
  const m = world.mesh(g, mat, { cast: false, cull: false });
  world.beforeRender = chain(world.beforeRender, cam => {
    uC.value.setFromMatrixPosition(cam.matrixWorld);
    if (world.player) uC.value.copy(world.player);
  });
  return m;
}
// Ocean / lake surface with Gerstner swell, shoreline swash, depth absorption and foam.
export function water(
  world,
  hf,
  {
    level = 0,
    amp = 0.32,
    deep = [0.004, 0.05, 0.075],
    shallow = [0.1, 0.42, 0.4],
    absorb = [2.4, 0.55, 0.42],
    rough = 0.06,
    extent = 5000,
    foam = 1,
    swash = 0.35,
    dir = [1, 0.2],
    n = 200,
    chop = 1,
    u = {},
    flow = [0, 0],
    shoreDepth = 2.2,
    two = false,
    opacity = 1,
    order = 10,
  } = {}
) {
  const pos = [],
    idx = [],
    N = n,
    M = 160;
  for (let j = 0; j <= M; j++) {
    const r = j === 0 ? 0 : 1.2 * Math.pow(extent / 1.2, (j - 1) / (M - 1));
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + ((j % 2) * Math.PI) / N;
      pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    }
  }
  for (let j = 0; j < M; j++)
    for (let i = 0; i < N; i++) {
      const a = j * N + i,
        b = j * N + ((i + 1) % N),
        c = a + N,
        d = b + N;
      idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(V3(), 1e9);
  const uC = { value: new THREE.Vector2() };
  const waves = [
    [1, 0.1, 23, 0.3],
    [0.8, 0.55, 14, 0.22],
    [0.95, -0.4, 8.7, 0.15],
    [0.6, 0.8, 5.1, 0.1],
    [1, -0.15, 3.1, 0.062],
    [0.3, 1, 2.0, 0.04],
  ].map(([x, z, L, a]) => {
    const c = Math.atan2(dir[1], dir[0]),
      q = Math.atan2(z, x) + c;
    return [Math.cos(q), Math.sin(q), 6.2832 / L, a];
  });
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: two ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: {
      ...world.u,
      ...(hf ? hf.u : {}),
      uC,
      uLv: { value: level },
      uAmp: { value: amp },
      uDeep: { value: V3(...deep) },
      uShal: { value: V3(...shallow) },
      uAbs: { value: V3(...absorb) },
      uEnvT: { value: world.env },
      uFoam: { value: foam },
      uNr: { value: texture('tex/waternormal.jpg', { owner: world }) },
      uSwash: { value: swash },
      uFlow: { value: new THREE.Vector2(...flow) },
      ...u,
    },
    vertexShader: `uniform vec2 uC, uFlow; uniform float uLv, uAmp, uTime, uSwash; varying vec3 vWP; varying float vCr; ${hf ? HSAMPLE : 'vec4 hAt(vec2 p){ return vec4(-30.,0.,0.,0.); }'} void main(){ vec3 p = position; p.xz += uC; float dep = uLv - hAt(p.xz).x; float sh = smoothstep(-.2, 3.5, dep); vec3 o = vec3(0.); float cr = 0.; ${waves.map(([x, z, k, a]) => `{ float th = dot(p.xz, vec2(${x.toFixed(4)},${z.toFixed(4)}))*${k.toFixed(4)} - uTime*${Math.sqrt(9.8 * k).toFixed(4)}; float a_ = ${a.toFixed(4)}*uAmp*3.*sh*exp(-length(p.xz-uC)*${(k * 0.0022).toFixed(5)}); o += vec3(${x.toFixed(4)}*cos(th)*-.75, sin(th), ${z.toFixed(4)}*cos(th)*-.75)*a_; cr += sin(th)*a_; }`).join('')} p += o*vec3(${chop.toFixed(2)},1.,${chop.toFixed(2)}); p.y = uLv + o.y + (1.-smoothstep(0.,2.,abs(dep)))*uSwash*.3*sin(uTime*.55 + p.z*.045 + sin(p.z*.11)*1.3); vCr = cr/max(uAmp,.01); vWP = p; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `#define ENVMAP_TYPE_CUBE_UV\n#define CUBEUV_TEXEL_WIDTH ${(1 / 768).toFixed(8)}\n#define CUBEUV_TEXEL_HEIGHT ${(1 / 1024).toFixed(8)}\n#define CUBEUV_MAX_MIP 8.0\n${THREE.ShaderChunk.common}\n${THREE.ShaderChunk.cube_uv_reflection_fragment}\n varying vec3 vWP; varying float vCr; uniform sampler2D uEnvT, uNr; uniform vec3 uDeep, uShal, uAbs, uSunDir, uSunE, uFogC, uFogS, uFogB; uniform float uTime, uLv, uFoam, uSwash, uPre; uniform vec2 uFlow; ${hf ? HSAMPLE : 'vec4 hAt(vec2 p){ return vec4(-30.,0.,0.,0.); }'} ${NOISE}
      vec2 nz(vec2 u){ return texture2D(uNr,u).xy*2.-1.; }
      vec3 fogw(vec3 c){ vec3 d=vWP-cameraPosition; float L=length(d); d/=L; float b=uFogB.x,k=uFogB.y,od; if(k>1e-5){ float vy=abs(d.y)<1e-4?1e-4:d.y; od=b*exp(-k*(cameraPosition.y-uFogB.z))*(1.-exp(-min(k*vy*L,60.)))/(k*vy);} else od=b*L; float f=1.-exp(-max(od,0.)); return mix(c,uFogC+uFogS*pow(max(dot(d,uSunDir),0.),6.),f); }
      void main(){ vec3 V = normalize(cameraPosition - vWP); float D = length(cameraPosition - vWP); vec3 g = normalize(cross(dFdy(vWP), dFdx(vWP))); if (g.y<0.) g=-g; vec2 p = vWP.xz - uFlow*uTime; float t = uTime; float ld = clamp(D/260.,0.,1.); vec2 n = nz(p*.11+vec2(t*.021,t*.013)) + nz(p*.31-vec2(t*.034,-t*.022))*.8 + nz(p*.93+vec2(-t*.06,t*.05))*.55*(1.-ld) + nz(p*.023+vec2(t*.006,0.))*1.1*ld; vec3 N = normalize(mix(g, vec3(0,1,0), ld) + vec3(n.x,0.,n.y)*mix(.13,.2,ld)*${chop.toFixed(2)});
        ${two ? 'bool under = !gl_FrontFacing; if (under) { N = -N; }' : 'const bool under = false;'}
        float dep = max(0., uLv - hAt(vWP.xz + N.xz*.5).x + (vWP.y-uLv)); float path = dep/max(V.y*.75+.25, .2); vec3 T = exp(-uAbs*path); vec3 amb = textureCubeUV(uEnvT, vec3(0,1,0), 1.).rgb; vec3 sunl = uSunE*max(uSunDir.y,.05)*.3183; vec3 body = (uDeep + uShal*exp(-dep*.42)*.55)*(amb*.8+sunl); float sss = max(0.,vCr)*pow(max(0.,dot(-V.xz,normalize(uSunDir.xz))),2.)*.5; body += uShal*uSunE*.035*sss;
        float ndv = max(dot(N,V),.001); float sg = mix(.07,.17,ld)*${chop.toFixed(2)}; float F = .02 + .98*pow(1.-ndv, 5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5)); vec3 R = reflect(-V,N); R.y = abs(R.y) + sg*.9; float rough = mix(${rough.toFixed(3)}, .22, ld); vec3 rc = textureCubeUV(uEnvT, normalize(R), rough).rgb; vec3 Hh = normalize(V+uSunDir); float a = rough*rough*2.2+.0009, nh = max(dot(N,Hh),0.), dd = nh*nh*(a*a-1.)+1.; vec3 spec = uSunE*(a*a/(3.1416*dd*dd))*max(dot(N,uSunDir),0.)*.25/max(ndv,.12)*F*1.4;
        float al = 1.-dot(T,vec3(.25,.45,.30)); al = clamp(al,0.,1.); vec3 c = body*al; 
        float fo = 0.; if (uFoam>0.) { float w1 = vn(p*1.7+t*.15)*.6+vn(p*5.3-t*.2)*.4; float lace = smoothstep(.30,.0,abs(vn(p*2.6+vec2(t*.12,-t*.05))+.35*vn(p*7.1)-.62)); float ph = uTime*.55 + vWP.z*.045 + sin(vWP.z*.11)*1.3; float line = smoothstep(${(shoreDepth * 0.16).toFixed(3)},.0,dep)*(.45+.55*lace); for(int i=0;i<3;i++){ float q = fract(ph*.16+float(i)/3. + .06*vn(vWP.xz*.12)); float dl = ${shoreDepth.toFixed(2)}*(1.-q); float b = smoothstep(${(shoreDepth * 0.26).toFixed(3)},.0,abs(dep-dl))*(1.-q*.3)*smoothstep(0.,.25,q); line += b*(.25+.9*lace)*smoothstep(.1,.5,w1); } fo = clamp(line,0.,1.)*uFoam; fo += smoothstep(.62,1.05,vCr*.9+w1*.35-.1)*lace*.5*uFoam*(1.-ld); fo = clamp(fo,0.,1.); }
        vec3 fc = vec3(.86,.9,.92)*(amb + uSunE*max(uSunDir.y,0.)*.3183); c = mix(c, fc, fo*.9); al = max(al, fo*.92); float edge = smoothstep(.0,.045,dep); al = max(al, F); al *= edge; vec3 o = c*1. + (rc*F + spec)*(1.-fo*.8); o *= edge;
        if (under) { float tir = smoothstep(.62,.70,ndv); vec3 up = textureCubeUV(uEnvT, normalize(vec3(-V.x*1.3+N.x,1.,-V.z*1.3+N.z)), .15).rgb; o = mix(uDeep*3.+uShal*.25*amb, up*.8+uSunE*.12*pow(max(dot(normalize(-V+N*.3),uSunDir),0.),24.), tir); al = 1.; }
        o = fogw(o/max(al,.001))*al; gl_FragColor = vec4(min(o*uPre,vec3(60.)), al*${opacity.toFixed(2)}); }`,
  });
  mat.blending = THREE.CustomBlending;
  mat.blendSrc = THREE.OneFactor;
  mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = order;
  m.matrixAutoUpdate = false;
  world.scene.add(m);
  world.beforeRender = chain(world.beforeRender, cam => {
    uC.value.set(Math.round(cam.matrixWorld.elements[12] / 2) * 2, Math.round(cam.matrixWorld.elements[14] / 2) * 2);
  });
  return m;
}
// GPU particles wrapped around the viewer (snow, dust, pollen, plankton, insects).
export function particles(
  world,
  {
    count = 4000,
    range = 14,
    size = 0.012,
    fall = [0, -1, 0],
    sway = 0.4,
    col = [1, 1, 1],
    alpha = 0.8,
    soft = 1,
    twinkle = 0,
    lit = true,
    yRange,
    additive = false,
    minY = null,
    streak = 0,
    kill = '',
  } = {}
) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const r = rng(9),
    a = new Float32Array(count * 4);
  for (let i = 0; i < a.length; i++) a[i] = r();
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = count;
  g.boundingSphere = new THREE.Sphere(V3(), 1e9);
  const Y = yRange || range;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { ...world.u, uV: { value: V3(...fall) }, uCo: { value: V3(...col) }, uA: { value: alpha } },
    vertexShader: `attribute vec4 aP; uniform vec3 uV; uniform float uTime; uniform vec4 uWind; varying vec2 vQ; varying float vF; void main(){ vec3 R = vec3(${range.toFixed(2)},${Y.toFixed(2)},${range.toFixed(2)}); float t = uTime; vec3 b = aP.xyz*2.*R + uV*(.6+.8*aP.w)*t + vec3(uWind.x,0.,uWind.y)*uWind.z*t*.8; b += vec3(sin(t*(.5+aP.x)+aP.y*40.), sin(t*(.4+aP.z)+aP.x*30.)*.6, cos(t*(.6+aP.y)+aP.z*35.))*${sway.toFixed(2)}; vec3 p = mod(b - cameraPosition + R, 2.*R) - R + cameraPosition; vec4 v = viewMatrix*vec4(p,1.); float d = -v.z; float s = ${size.toFixed(4)}*(.5+aP.w); float mn = d*.0014; vF = clamp(s/mn,0.,1.); vF *= vF*smoothstep(${range.toFixed(1)}, ${(range * 0.6).toFixed(1)}, length(p-cameraPosition))*smoothstep(.15,.6,d)${twinkle ? `*(.5+.5*sin(t*${twinkle.toFixed(1)}*(1.+aP.x)+aP.y*50.))` : ''}${minY != null ? `*step(${minY.toFixed(2)}, p.y)` : ''}; s = max(s,mn); ${kill ? `if (${kill}) s = 0.;` : ''} v.xy += position.xy*vec2(s, s*${(1 + streak).toFixed(2)}); vQ = position.xy; gl_Position = projectionMatrix*v; }`,
    fragmentShader: `varying vec2 vQ; varying float vF; uniform vec3 uCo,uSunE,uFogC; uniform vec3 uSunDir; uniform float uA,uPre; void main(){ float r = dot(vQ,vQ); float a = ${soft ? 'exp(-r*3.)' : 'smoothstep(1.,.6,r)'}*step(r,1.)*vF*uA; if (a<.003) discard; gl_FragColor = vec4(uCo${lit ? '*(uSunE*.10+uFogC*.9+.05)' : ''}*uPre, a); }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 30;
  m.matrixAutoUpdate = false;
  world.scene.add(m);
  return m;
}

// Falling (or rising) water: layered sheets of torn streaks. dir -1 falls, +1 rises. Local space: x across, y up, z toward viewer.
export function cascade(
  world,
  {
    m,
    w = 4,
    h = 12,
    prof = t => 0,
    dir = -1,
    layers = 3,
    speed = 5,
    col = [0.86, 0.93, 0.96],
    spread = 0.15,
    order = 12,
    alpha = 1,
    lit = [0.95, 1],
  } = {}
) {
  const pos = [],
    uv = [],
    idx = [],
    nx = 24,
    ny = 40,
    la = [];
  for (let L = 0; L < layers; L++)
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const u = i / nx - 0.5,
          t = j / ny,
          d = dir < 0 ? 1 - t : t;
        pos.push(
          u * w * (1 + spread * d) * (1 - L * 0.1),
          t * h,
          prof(t) + L * 0.16 + 0.22 * Math.sin(u * 9 + L * 2) * d - Math.abs(u) * 0.5
        );
        uv.push(i / nx, t * h);
        la.push(L);
      }
  for (let L = 0; L < layers; L++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = L * (nx + 1) * (ny + 1) + j * (nx + 1) + i;
        idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aL', new THREE.Float32BufferAttribute(la, 1));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { ...world.u, uEnvT: { value: world.env }, uK: { value: 1 } },
    vertexShader: `attribute float aL; uniform float uTime; varying vec2 vQ; varying vec3 vWP; varying float vL; void main(){ vQ = uv; vL = aL; vec3 p = position; float t = uTime; p.z += .10*sin(uv.y*1.3${dir < 0 ? '+' : '-'}t*${(speed * 0.8).toFixed(2)}+uv.x*14.+aL*2.); p.x += .05*sin(uv.y*2.1${dir < 0 ? '+' : '-'}t*${speed.toFixed(2)}+aL); vec4 q = modelMatrix*vec4(p,1.); vWP = q.xyz; gl_Position = projectionMatrix*viewMatrix*q; }`,
    fragmentShader: `#define ENVMAP_TYPE_CUBE_UV
#define CUBEUV_TEXEL_WIDTH ${(1 / 768).toFixed(8)}
#define CUBEUV_TEXEL_HEIGHT ${(1 / 1024).toFixed(8)}
#define CUBEUV_MAX_MIP 8.0
${THREE.ShaderChunk.common}
${THREE.ShaderChunk.cube_uv_reflection_fragment}
 varying vec2 vQ; varying vec3 vWP; varying float vL; uniform sampler2D uEnvT; uniform float uTime, uPre, uK; uniform vec3 uSunE, uSunDir, uFogC, uFogS, uFogB; ${NOISE} void main(){ float d = ${dir < 0 ? `${h.toFixed(2)}-vQ.y` : 'vQ.y'}; float ac = sqrt(d+.4); float t = uTime*${speed.toFixed(2)}; float x = vQ.x*${w.toFixed(2)}; float s1 = vn(vec2(x*2.3+vL*7., ac*3.2 - t*.55)); float s2 = vn(vec2(x*7.+vL*3., ac*5.5 - t*.9)); float s3 = vn(vec2(x*19., ac*9. - t*1.5)); float s = s1*.45+s2*.35+s3*.2; float body = smoothstep(.30,.62,s); float edge = smoothstep(0.,.10+.12*s2,vQ.x)*smoothstep(1.,.90-.12*s2,vQ.x); float a = mix(.16,.95,body)*edge*(1.-.25*vL)*smoothstep(0.,.5,${h.toFixed(2)}-vQ.y+.2)*${alpha.toFixed(2)}*uK; vec3 amb = textureCubeUV(uEnvT, vec3(0,1,0), 1.).rgb; vec3 V = normalize(vWP-cameraPosition); float bk = pow(max(dot(V,uSunDir),0.),4.); vec3 c = vec3(${col.join(',')})*(amb*${lit[0].toFixed(2)} + uSunE*${lit[1].toFixed(2)}*(.10+.22*bk))*(.55+.65*s); float D = length(vWP-cameraPosition), f = 1.-exp(-uFogB.x*D); c = mix(c, uFogC+uFogS*bk, f); if (a < .01) discard; gl_FragColor = vec4(min(c*uPre,vec3(60.)), a); }`,
  });
  const o = new THREE.Mesh(g, mat);
  o.renderOrder = order;
  if (m) m.decompose(o.position, o.quaternion, o.scale);
  o.castShadow = false;
  world.add(o);
  return o;
}
