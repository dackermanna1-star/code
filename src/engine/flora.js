// Procedural botany and small shared props built at load time: every trunk, frond and stem is real geometry.
import { THREE, shared, V3, rng, clamp, lerp, mat4, noise2, bitmap } from './core.js';
import { makeMaterial, NOISE } from './materials.js';
import { chain, HSAMPLE } from './nature.js';
const UP = V3(0, 1, 0),
  _a = V3(),
  _b = V3(),
  _c = V3(),
  _n = V3(),
  _t = V3();
export class Mesher {
  // tiny geometry accumulator
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.c = [];
    this.i = [];
  }
  v(x, y, z, nx, ny, nz, u, v, c) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.u.push(u, v);
    this.c.push(c[0], c[1], c[2]);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) {
    this.i.push(a, b, c);
  }
  tube(pts, rad, sides = 8, { uv = 1, u0 = 0, tint = [1, 1, 1], tint2, bump, cap = false, vs = 1 } = {}) {
    // swept circle with a stable frame
    const N = pts.length;
    let L = 0,
      side = V3(1, 0, 0);
    const base = this.p.length / 3;
    for (let k = 0; k < N; k++) {
      const a = pts[Math.max(0, k - 1)],
        b = pts[Math.min(N - 1, k + 1)];
      _t.copy(b).sub(a).normalize();
      if (k) L += pts[k].distanceTo(pts[k - 1]);
      side.addScaledVector(_t, -side.dot(_t));
      if (side.lengthSq() < 1e-4) side.set(0, 0, 1).addScaledVector(_t, -_t.z);
      side.normalize();
      _b.crossVectors(_t, side);
      const r = typeof rad === 'function' ? rad(k / (N - 1)) : rad[k],
        f = k / (N - 1),
        c = tint2 ? tint.map((q, i) => lerp(q, tint2[i], f)) : tint;
      for (let s = 0; s <= sides; s++) {
        const an = (s / sides) * Math.PI * 2,
          cs = Math.cos(an),
          sn = Math.sin(an);
        let R = r;
        if (bump) R *= bump(an, f, L);
        _n.set(side.x * cs + _b.x * sn, side.y * cs + _b.y * sn, side.z * cs + _b.z * sn);
        this.v(pts[k].x + _n.x * R, pts[k].y + _n.y * R, pts[k].z + _n.z * R, _n.x, _n.y, _n.z, u0 + (s / sides) * uv, L * vs, c);
      }
      if (k)
        for (let s = 0; s < sides; s++) {
          const o = base + (k - 1) * (sides + 1) + s,
            q = o + sides + 1;
          this.tri(o, o + 1, q);
          this.tri(o + 1, q + 1, q);
        }
    }
    if (cap) {
      const o = base + (N - 1) * (sides + 1),
        m = this.v(pts[N - 1].x, pts[N - 1].y, pts[N - 1].z, _t.x, _t.y, _t.z, 0.5, L * vs, tint2 || tint);
      for (let s = 0; s < sides; s++) this.tri(o + s, o + s + 1, m);
    }
    return this;
  }
  strip(rows, f) {
    // generic grid: rows of vertices [x,y,z,u,v,c]; normals from neighbours
    const R = rows.length,
      C = rows[0].length,
      b = this.p.length / 3;
    for (let r = 0; r < R; r++)
      for (let c = 0; c < C; c++) {
        const q = rows[r][c],
          r0 = rows[Math.max(0, r - 1)][c],
          r1 = rows[Math.min(R - 1, r + 1)][c],
          c0 = rows[r][Math.max(0, c - 1)],
          c1 = rows[r][Math.min(C - 1, c + 1)];
        _a.set(r1[0] - r0[0], r1[1] - r0[1], r1[2] - r0[2]);
        _b.set(c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]);
        _n.crossVectors(_b, _a).normalize();
        if (f) _n.negate();
        this.v(q[0], q[1], q[2], _n.x, _n.y, _n.z, q[3], q[4], q[5] || [1, 1, 1]);
      }
    for (let r = 0; r < R - 1; r++)
      for (let c = 0; c < C - 1; c++) {
        const o = b + r * C + c;
        if (f) {
          this.tri(o, o + C, o + 1);
          this.tri(o + 1, o + C, o + C + 1);
        } else {
          this.tri(o, o + 1, o + C);
          this.tri(o + 1, o + C + 1, o + C);
        }
      }
    return this;
  }
  geo(tint = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    if (tint) g.setAttribute('aTint', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}
export const curve = (f, n) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
// Coconut palm: ringed trunk, arching pinnate fronds with individually folded leaflets, hanging dead fronds, nuts.
export function palm(seed, { h = 9, lean = 2.5, fronds = 22, pairs = 46, seg = 2 } = {}) {
  const r = rng(seed),
    T = new Mesher(),
    F = new Mesher(),
    a0 = r() * 6.28,
    sway = r.range(0.3, 0.8),
    pts = curve(
      t =>
        V3(
          Math.cos(a0) * lean * Math.pow(t, 1.7) + Math.sin(t * 5 + seed) * 0.08 * sway,
          h * t - 0.25,
          Math.sin(a0) * lean * Math.pow(t, 1.7) + Math.cos(t * 4 + seed) * 0.08 * sway
        ),
      26
    );
  T.tube(pts, t => 0.125 + 0.17 * Math.exp(-t * 9) + 0.03 * (1 - t), 12, {
    uv: 1,
    vs: 1.1,
    tint: [1, 1, 1],
    tint2: [0.88, 0.86, 0.82],
    bump: (a, t, L) => 1 + 0.045 * (1 - ((L * 7.5) % 1)) + 0.02 * Math.sin(a * 3 + L),
  });
  const top = pts[26],
    ax = pts[26].clone().sub(pts[24]).normalize();
  T.tube([top.clone(), top.clone().addScaledVector(ax, 0.35), top.clone().addScaledVector(ax, 0.75)], [0.13, 0.15, 0.05], 10, {
    tint: [0.75, 0.85, 0.5],
    tint2: [0.7, 0.95, 0.45],
  });
  for (let i = 0; i < fronds; i++) {
    const k = i / fronds,
      az = i * 2.39996 + r() * 0.4,
      el = lerp(1.25, -0.75, Math.pow(k, 0.8)) + r.range(-0.12, 0.12),
      L = r.range(3.3, 4.3) * (k < 0.12 ? 0.7 : 1),
      dead = k > 0.93,
      droop = r.range(0.9, 1.4) + k * 0.5,
      d = V3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)),
      o = top.clone().addScaledVector(ax, 0.45 - k * 0.35);
    const P = curve(t => V3(o.x + d.x * L * t, o.y + d.y * L * t - droop * t * t * (1.05 - 0.25 * d.y) * L * 0.28, o.z + d.z * L * t), 14);
    const g = dead ? [0.62, 0.4, 0.18] : [lerp(0.2, 0.16, r()), lerp(0.36, 0.3, k), lerp(0.055, 0.04, r())];
    F.tube(P, t => 0.028 * (1 - t * 0.85) + 0.004, 5, { tint: dead ? [0.6, 0.42, 0.22] : [0.42, 0.45, 0.16], tint2: g });
    const twist = r.range(-0.4, 0.4);
    for (let j = 2; j < pairs; j++) {
      const t = 0.13 + 0.87 * (j / pairs),
        q = t * 14,
        i0 = Math.min(13, q | 0),
        f = q - i0;
      _a.lerpVectors(P[i0], P[i0 + 1], f);
      _t.copy(P[i0 + 1])
        .sub(P[i0])
        .normalize();
      const sd = V3().crossVectors(_t, UP).normalize(),
        up = V3().crossVectors(sd, _t);
      const ll = 0.86 * Math.pow(Math.sin(Math.PI * clamp(t * 0.86 + 0.1, 0, 1)), 0.7) * r.range(0.88, 1.1) * (L / 4) + 0.06;
      for (const s of [-1, 1]) {
        if (dead && r() < 0.35) continue;
        const lift = 0.42 - t * 0.1 + twist * 0.25 * s + r.range(-0.12, 0.12),
          dir = V3()
            .copy(sd)
            .multiplyScalar(s * 0.86)
            .addScaledVector(_t, 0.52 + t * 0.35)
            .addScaledVector(up, lift)
            .normalize(),
          W = V3()
            .copy(_t)
            .multiplyScalar(0.03 + 0.008 * r()),
          gc = g.map(v => v * r.range(0.85, 1.18)),
          hang = dead ? 0.9 : r.range(0.35, 0.7),
          b = F.p.length / 3,
          nn = V3().crossVectors(dir, _t).normalize();
        if (nn.y < 0) nn.negate();
        for (let m = 0; m <= seg; m++) {
          const u = m / seg,
            w = m === seg ? 0 : 1 - u * 0.45,
            px = _a.x + dir.x * ll * u,
            py = _a.y + dir.y * ll * u - hang * ll * u * u,
            pz = _a.z + dir.z * ll * u;
          const c = gc.map((v, z) => v * (1 + u * (z === 0 ? 0.35 : 0.12)));
          if (m === seg) F.v(px, py, pz, nn.x, nn.y, nn.z, 0.5, u, c);
          else {
            F.v(px - W.x * w, py - W.y * w, pz - W.z * w, nn.x - _t.x * 0.3, nn.y - _t.y * 0.3, nn.z - _t.z * 0.3, 0, u, c);
            F.v(px + W.x * w, py + W.y * w, pz + W.z * w, nn.x + _t.x * 0.3, nn.y + _t.y * 0.3, nn.z + _t.z * 0.3, 1, u, c);
          }
        }
        for (let m = 0; m < seg - 1; m++) {
          const e = b + m * 2;
          F.tri(e, e + 1, e + 2);
          F.tri(e + 1, e + 3, e + 2);
        }
        F.tri(b + (seg - 1) * 2, b + (seg - 1) * 2 + 1, b + seg * 2);
      }
    }
  }
  const nuts = [];
  for (let i = 0; i < 5; i++) {
    const a = r() * 6.28;
    nuts.push(top.clone().add(V3(Math.cos(a) * 0.24, 0.12 - r() * 0.2, Math.sin(a) * 0.24)));
    const S = new THREE.SphereGeometry(0.105, 10, 8),
      P = S.attributes.position,
      b = T.p.length / 3;
    for (let v = 0; v < P.count; v++) {
      _n.fromBufferAttribute(S.attributes.normal, v);
      T.v(
        P.getX(v) + nuts[i].x,
        P.getY(v) * 1.25 + nuts[i].y,
        P.getZ(v) + nuts[i].z,
        _n.x,
        _n.y,
        _n.z,
        S.attributes.uv.getX(v),
        S.attributes.uv.getY(v),
        [0.9, 1.05, 0.45]
      );
    }
    for (let v = 0; v < S.index.count; v++) T.i.push(S.index.getX(v) + b);
  }
  return { trunk: T.geo(), leaves: F.geo(), h, top };
}
// Footprints pressed into sand or snow around the viewer.
export class Trail {
  constructor(world, span = 26, res = 1024) {
    this.w = world;
    this.span = span;
    this.list = [];
    this.rt = new THREE.WebGLRenderTarget(res, res, {
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    world.disposables.push(this.rt);
    this.c = new THREE.Vector2(1e6, 1e6);
    this.u = { uTr: { value: this.rt.texture }, uTrC: { value: new THREE.Vector3(1e6, 1e6, span) } };
    const N = 160;
    this.max = N;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    g.setAttribute('aF', this.at);
    g.instanceCount = 0;
    this.g = g;
    this.s = new THREE.Scene();
    this.m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        blending: THREE.CustomBlending,
        blendEquation: THREE.MaxEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        side: THREE.DoubleSide,
        vertexShader:
          'attribute vec4 aF; uniform vec3 uTrC; varying vec2 vQ; varying float vL; void main(){ vQ=position.xy; vL=aF.w; float c=cos(aF.z),s=sin(aF.z); vec2 q=position.xy*vec2(.13,.21); q=vec2(q.x*c+q.y*s,-q.x*s+q.y*c); vec2 p=(vec2(aF.x,aF.y)+q-uTrC.xy)/uTrC.z*2.; gl_Position=vec4(p,0.,1.); }',
        fragmentShader:
          'varying vec2 vQ; varying float vL; void main(){ vec2 p=vQ*vec2(.13,.21); p.x*=vL; float sole=length((p-vec2(.006,-.055))/vec2(.047,.085)), heel=length((p-vec2(0.,.095))/vec2(.034,.042)); float d=min(sole,heel); float dep=smoothstep(1.12,.82,d); float tread=.5+.5*sin(p.y*420.); float rim=smoothstep(1.75,1.2,d)*smoothstep(.95,1.2,d); gl_FragColor=vec4(dep*(.82+.18*tread*step(d,.9)),rim,0.,1.); }',
      })
    );
    this.m.frustumCulled = false;
    this.s.add(this.m);
    this.o = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  add(x, z, yaw, left) {
    this.list.push([x, z, yaw, left ? 1 : -1]);
    if (this.list.length > this.max) this.list.shift();
    this.dirty = true;
  }
  update(p) {
    if (!p) return;
    if (!this.dirty && Math.hypot(p.x - this.c.x, p.z - this.c.y) < this.span * 0.2) return;
    this.dirty = false;
    if (Math.hypot(p.x - this.c.x, p.z - this.c.y) > this.span * 0.15) this.c.set(p.x, p.z);
    this.u.uTrC.value.set(this.c.x, this.c.y, this.span);
    this.list.forEach((f, i) => this.at.array.set(f, i * 4));
    this.at.needsUpdate = true;
    this.g.instanceCount = this.list.length;
    const r = shared.renderer,
      t = r.getRenderTarget(),
      cc = r.getClearColor(new THREE.Color()),
      ca = r.getClearAlpha();
    r.setClearColor(0, 1);
    r.setRenderTarget(this.rt);
    r.clear(true, false, false);
    r.render(this.s, this.o);
    r.setRenderTarget(t);
    r.setClearColor(cc, ca);
  }
}
export const TRAIL =
  'uniform sampler2D uTr; uniform vec3 uTrC; vec2 trailAt(vec2 p){ vec2 q=(p-uTrC.xy)/uTrC.z+.5; vec2 e=smoothstep(vec2(0.),vec2(.05),q)*smoothstep(vec2(1.),vec2(.95),q); return texture2D(uTr,q).xy*e.x*e.y; } vec3 trailN(vec2 p, float k){ float e=.012; vec2 a=trailAt(p+vec2(e,0.)),b=trailAt(p-vec2(e,0.)),c=trailAt(p+vec2(0.,e)),d=trailAt(p-vec2(0.,e)); float dx=(-(a.x-b.x)+.35*(a.y-b.y)), dz=(-(c.x-d.x)+.35*(c.y-d.y)); return vec3(-dx,0.,-dz)*k; }';
// Flocks: one bird mesh, flapped and steered in the vertex shader.
export function birds(
  world,
  {
    n = 14,
    center = [0, 30, 0],
    r = [40, 90],
    col = [0.8, 0.8, 0.8],
    dark = [0.12, 0.12, 0.13],
    size = 1,
    speed = 1,
    flap = 1,
    spread = 14,
  } = {}
) {
  const M = new Mesher(),
    body = curve(t => V3(0, 0.02 * Math.sin(t * 3), 0.34 - t * 0.72), 8);
  M.tube(body, t => 0.075 * Math.pow(Math.sin(Math.PI * clamp(t * 0.93 + 0.035, 0, 1)), 0.7) + 0.004, 7, { tint: col });
  for (const s of [-1, 1]) {
    const rows = [];
    for (let i = 0; i <= 7; i++) {
      const t = i / 7,
        ch = 0.19 * (1 - Math.pow(t, 2.4) * 0.85),
        sweep = 0.06 * t - 0.16 * t * t;
      const c = t > 0.78 ? dark : col;
      rows.push([
        [s * (0.03 + t * 0.72), 0.02, 0.1 + sweep, t, 1, c],
        [s * (0.03 + t * 0.72), 0.035, 0.1 + sweep - ch * 0.4, t, 0.5, c],
        [s * (0.03 + t * 0.72), 0.015, 0.1 + sweep - ch, t, 0, c],
      ]);
    }
    M.strip(rows, s < 0);
  }
  M.strip([
    [
      [-0.03, 0.01, -0.3, 0, 0, col],
      [0.03, 0.01, -0.3, 0, 1, col],
    ],
    [
      [-0.1, 0.01, -0.5, 1, 0, col],
      [0.1, 0.01, -0.5, 1, 1, col],
    ],
  ]);
  const g = new THREE.InstancedBufferGeometry(),
    b = M.geo();
  for (const k in b.attributes) g.setAttribute(k, b.attributes[k]);
  g.setIndex(b.index);
  const R = rng(n * 7 + 3),
    a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([R(), R(), R(), R()], i * 4);
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  const m = makeMaterial(world, {
    two: true,
    vc: 1,
    tint: [1, 1, 1],
    r: [0, 0.7],
    foliage: 1,
    trans: 0.4,
    vpars: 'attribute vec4 aB;',
    vert: `{ float t = uTime*${(0.12 * speed).toFixed(3)}*(.8+.4*aB.x) + aB.y*6.283; float R = mix(${r[0].toFixed(1)},${r[1].toFixed(1)},aB.z); vec3 c = vec3(${center.map(v => v.toFixed(1)).join(',')}); vec3 P = c + vec3(cos(t)*R, (aB.w-.5)*${spread.toFixed(1)} + sin(t*2.3+aB.x*9.)*2., sin(t*1.0)*R*.8 + sin(t*.5)*8.); vec3 d = normalize(vec3(-sin(t)*R, cos(t*2.3+aB.x*9.)*2.3, cos(t)*R*.8)); vec3 s = normalize(cross(vec3(0.,1.,0.),d)); vec3 u = normalize(cross(d,s) + s*.35); s = normalize(cross(u,d)); float fl = smoothstep(-.2,.5,sin(uTime*.6+aB.x*20.)); float w = abs(position.x); float an = (.18 + .55*sin(uTime*${(8 * flap).toFixed(1)}*(.85+.3*aB.w)+aB.x*30.)*fl)*w*1.6; vec3 q = position; q.y += an*w*1.3; q.x *= 1.-.18*abs(an); q *= ${size.toFixed(2)}*(.85+.3*aB.w); wpos = vec4(P + s*q.x + u*q.y + d*q.z, 1.); vec3 nn = normal.x*s + normal.y*u + normal.z*d; vNormal = normalize((viewMatrix*vec4(nn,0.)).xyz); }`,
  });
  return world.mesh(g, m, { cast: false, cull: false });
}
export function underwater(world, level, { clear, col = [0.02, 0.17, 0.2], den = 0.075, scat = [0.1, 0.3, 0.3] }) {
  const u = world.u,
    f0 = [u.uFogC.value.clone(), u.uFogS.value.clone(), u.uFogB.value.clone()];
  let was = false;
  return () => {
    const e = world.eyeP;
    if (!e) return;
    const on = e.y < level(e) - 0.02;
    world.underwater = on ? 1 : 0;
    if (on === was) return;
    was = on;
    if (on) {
      u.uFogC.value.set(...col);
      u.uFogS.value.set(...scat);
      u.uFogB.value.set(den, 0, 0);
    } else {
      u.uFogC.value.copy(f0[0]);
      u.uFogS.value.copy(f0[1]);
      u.uFogB.value.copy(f0[2]);
    }
  };
}
export const CAUSTIC =
  'float caus(vec2 p,float t){ float a=abs(vn(p+vec2(t*.6,t*.3))-vn(p*1.13-vec2(t*.4,-t*.5))); float b=abs(vn(p*1.9-vec2(t*.5,t*.2))-vn(p*2.1+vec2(t*.3,t*.6))); return pow(1.-smoothstep(0.,.17,a),3.)+.6*pow(1.-smoothstep(0.,.17,b),3.); }';
// Conifer: whorls of drooping boughs built from photographed twig cards, optionally loaded with snow pillows.
const TW = [
  [0.48, 0.775, 0.31, 0.41],
  [0.79, 0.828, 0.318, 0.374],
  [0.806, 0.368, 0.282, 0.324],
  [0.306, 0.31, 0.23, 0.262],
]; // base u, base v, width, height in the fir twig atlas
export function fir(seed, { h = 13, whorls = 24, per = 8, cards = 4, snow = 1, spread = 0.235, seg = 2, bare = 0.06 } = {}) {
  const r = rng(seed),
    T = new Mesher(),
    F = new Mesher(),
    W = new Mesher(),
    lean = V3(r.range(-0.02, 0.02) * h, 0, r.range(-0.02, 0.02) * h),
    ax = t => V3(lean.x * t * t, h * t, lean.z * t * t);
  T.tube(
    curve(t => ax(t).add(V3(0, t ? 0 : -0.3, 0)), 12),
    t => 0.016 * h * Math.pow(1 - t, 0.9) + 0.012 + 0.02 * h * 0.25 * Math.exp(-t * 22),
    9,
    { uv: 0.8, vs: 0.9, tint: [0.9, 0.85, 0.8] }
  );
  const card = (p, d, up, size, k, tn) => {
    const q = TW[k],
      sd = V3().crossVectors(d, up).normalize(),
      w = (size * q[2]) / q[3],
      b = F.p.length / 3;
    for (let i = 0; i <= seg; i++) {
      const s = i / seg,
        dr = -s * s * 0.16 * size;
      for (const e of [-1, 1]) {
        const x = p.x + d.x * size * s + (sd.x * e * w) / 2,
          y = p.y + d.y * size * s + (sd.y * e * w) / 2 + dr - Math.abs(e) * 0.05 * w,
          z = p.z + d.z * size * s + (sd.z * e * w) / 2;
        _n.copy(up)
          .addScaledVector(sd, e * 0.55)
          .addScaledVector(d, 0.25 * s)
          .normalize();
        F.v(x, y, z, _n.x, _n.y, _n.z, q[0] + (e * q[2]) / 2, q[1] - s * q[3], tn);
      }
    }
    for (let i = 0; i < seg; i++) {
      const o = b + i * 2;
      F.tri(o, o + 1, o + 2);
      F.tri(o + 1, o + 3, o + 2);
    }
  };
  for (let i = 0; i < whorls; i++) {
    const t = bare + (1 - bare) * Math.pow((i + r() * 0.5) / whorls, 0.92),
      n = t > 0.9 ? Math.max(4, per - 3) : per,
      a0 = r() * 6.28,
      env = Math.pow(1 - t, 0.82) * (1 - 0.45 * Math.exp(-t * 12)),
      L0 = h * spread * env + 0.22;
    for (let j = 0; j < n; j++) {
      const a = a0 + ((j + r() * 0.55) / n) * 6.283,
        L = L0 * r.range(0.74, 1.14),
        el = lerp(-0.34, 0.62, Math.pow(t, 1.5)) + r.range(-0.09, 0.09),
        o = ax(Math.min(0.995, t + r() * 0.02)),
        dr = (0.22 + 0.16 * snow) * (1 - t * 0.6),
        at = s =>
          V3(
            o.x + Math.cos(a) * L * s * Math.cos(el),
            o.y + Math.sin(el) * L * s - dr * L * s * s + 0.1 * L * s * s * s,
            o.z + Math.sin(a) * L * s * Math.cos(el)
          );
      if (L > 0.7)
        T.tube([at(0), at(0.5), at(0.92)], [0.007 * L + 0.006, 0.005 * L + 0.004, 0.003], 4, { uv: 0.3, tint: [0.75, 0.7, 0.62] });
      const m = Math.max(1, Math.round(cards * clamp(L / (h * 0.16), 0.35, 1.2))),
        sz = clamp(L * 0.62, 0.32, 0.085 * h + 0.35),
        tn = r.range(0.78, 1.16);
      for (let c = 0; c < m; c++) {
        const s = m === 1 ? 0.12 : 0.16 + (0.6 * c) / (m - 1),
          p = at(s),
          q = at(Math.min(1, s + 0.12)),
          d = q.sub(p).normalize(),
          up = V3(0, 1, 0).addScaledVector(d, -d.y).normalize();
        const g = [tn, tn, tn].map((v, z) => v * (0.55 + 0.5 * s));
        if (c === m - 1) card(p, d, up, sz * 1.08, r.int(3), g);
        else
          for (const sg of [-1, 1]) {
            const y = sg * r.range(0.45, 0.95),
              dd = V3(d.x * Math.cos(y) + d.z * Math.sin(y), d.y - 0.1, -d.x * Math.sin(y) + d.z * Math.cos(y)).normalize(),
              u2 = V3(0, 1, 0).addScaledVector(dd, -dd.y).normalize();
            card(p, dd, u2, sz * r.range(0.72, 0.98) * (1 - s * 0.25), r.int(4), g);
          }
      }
      if (snow && r() < 0.93) {
        const rows = [],
          N = 5,
          wd = clamp(L * 0.26, 0.07, 0.055 * h) * r.range(0.8, 1.2) * snow,
          th = wd * 0.42,
          s0 = 0.1;
        for (let q = 0; q <= N; q++) {
          const f = q / N,
            s = s0 + (1.02 - s0) * f,
            c = at(s),
            e = Math.pow(Math.sin(Math.PI * clamp(f * 0.9 + 0.07, 0, 1)), 0.55) * (0.75 + 0.4 * Math.sin(q * 2.4 + j * 3 + i)),
            row = [];
          for (let k = 0; k <= 4; k++) {
            const v = k / 2 - 1,
              y = Math.sqrt(Math.max(0, 1 - v * v));
            row.push([
              c.x - Math.sin(a) * v * wd * e * 1.0,
              c.y + 0.015 + y * th * e - Math.abs(v) * wd * 0.16,
              c.z + Math.cos(a) * v * wd * e,
              v * wd,
              s * L,
              [1, 1, 1],
            ]);
          }
          rows.push(row);
        }
        W.strip(rows, false);
      }
    }
  }
  return { trunk: T.geo(), needles: F.geo(), snow: snow ? W.geo() : null, h };
}
// Leaf sprays composed at load time from single scanned leaves: [broad twig, lance fan | hanging strand, fine twig]
export async function sprays(world) {
  const [a, b] = await Promise.all(['tex/LeafSet005_c.webp', 'tex/LeafSet023_c.webp'].map(bitmap));
  const S = 1024,
    c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d'),
    r = rng(31),
    A = matte(a),
    B = matte(b),
    lance = [
      [0.745, 0.07, 0.245, 0.76],
      [0.44, 0.1, 0.235, 0.7],
    ],
    heart = [
      [0.02, 0.03, 0.45, 0.26],
      [0.52, 0.02, 0.475, 0.305],
      [0.03, 0.36, 0.445, 0.285],
      [0.52, 0.37, 0.475, 0.27],
      [0.01, 0.685, 0.48, 0.29],
      [0.555, 0.7, 0.42, 0.27],
    ];
  const leaf = (x, y, an, L, kind, dark) => {
    g.save();
    g.translate(x, y);
    g.rotate(an);
    g.filter = `brightness(${dark})`;
    if (kind === 0) {
      const q = r.pick(lance),
        w = (L * (q[2] * A.width)) / (q[3] * A.height);
      g.drawImage(A, q[0] * A.width, q[1] * A.height, q[2] * A.width, q[3] * A.height, -w / 2, -L, w, L);
    } else {
      const q = r.pick(heart),
        w = (L * (q[3] * B.height)) / (q[2] * B.width);
      g.rotate(-Math.PI / 2);
      g.drawImage(B, q[0] * B.width, q[1] * B.height, q[2] * B.width, q[3] * B.height, 0, -w / 2, L, w);
    }
    g.restore();
  };
  const twig = (pts, w) => {
    g.filter = 'none';
    g.strokeStyle = '#4a3a22';
    g.lineWidth = w;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(...pts[0]);
    for (const p of pts.slice(1)) g.lineTo(...p);
    g.stroke();
  };
  const H = S / 2,
    cell = (cx, cy, f) => {
      g.save();
      g.beginPath();
      g.rect(cx * H + 2, cy * H + 2, H - 4, H - 4);
      g.clip();
      g.translate(cx * H, cy * H);
      f();
      g.restore();
    };
  cell(0, 0, () => {
    const L = [];
    for (const [x1, y1] of [
      [90, 120],
      [256, 50],
      [420, 130],
      [150, 250],
      [370, 260],
    ]) {
      twig(
        [
          [256, 505],
          [256 + (x1 - 256) * 0.3, 380 + (y1 - 380) * 0.3],
          [x1, y1 + 40],
        ],
        5
      );
      for (let i = 0; i < 9; i++) {
        const t = 0.35 + (i / 9) * 0.65,
          x = 256 + (x1 - 256) * t,
          y = 505 + (y1 + 40 - 505) * t;
        L.push([x, y, Math.atan2(x1 - 256, 505 - y1) + (i % 2 ? 0.95 : -0.95) + r.range(-0.3, 0.3), r.range(95, 135)]);
      }
      L.push([x1, y1 + 60, Math.atan2(x1 - 256, 505 - y1), 125]);
    }
    L.sort(() => r() - 0.5).forEach((l, i) => leaf(...l, 0, 0.62 + (0.55 * i) / L.length));
  });
  cell(1, 0, () => {
    for (let i = 0; i < 26; i++)
      leaf(256 + r.range(-25, 25), 480 - r() * 190, r.range(-1.25, 1.25), r.range(170, 290), 0, 0.55 + (0.6 * i) / 26);
  });
  cell(0, 1, () => {
    for (let k = 0; k < 4; k++) {
      const x0 = 70 + k * 122 + r.range(-14, 14),
        P = [];
      for (let i = 0; i <= 14; i++) P.push([x0 + Math.sin(i * 0.6 + k) * 11, i * 36]);
      twig(P, 3);
      for (let i = 0; i < 15; i++) {
        const p = P[Math.min(14, i)];
        leaf(p[0], p[1], Math.PI + (i % 2 ? 1 : -1) * r.range(0.35, 1.1), r.range(48, 84), 1, r.range(0.65, 1.1));
      }
    }
  });
  cell(1, 1, () => {
    const L = [];
    for (let i = 0; i < 74; i++) {
      const an = r.range(-1.2, 1.2),
        d = 90 + r() * 370,
        x = 256 + Math.sin(an) * d * 0.72,
        y = 500 - Math.cos(an) * d;
      L.push([x, y, an + r.range(-1, 1), r.range(52, 84)]);
    }
    for (let i = 0; i < 9; i++) {
      const an = -1.1 + i * 0.275;
      twig(
        [
          [256, 508],
          [256 + Math.sin(an) * 300, 500 - Math.cos(an) * 420],
        ],
        3
      );
    }
    L.forEach((l, i) => leaf(...l, i % 3 ? 0 : 1, 0.6 + (0.55 * i) / L.length));
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.flipY = false;
  t.premultiplyAlpha = true;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = shared.aniso;
  world.disposables.push(t);
  return t;
}
// Scanned leaves arrive on a white card: keep only solid pixels so no pale rim survives filtering.
const matte = im => {
  const c = document.createElement('canvas');
  c.width = im.width;
  c.height = im.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  im.close();
  const d = g.getImageData(0, 0, c.width, c.height),
    a = d.data;
  for (let i = 3; i < a.length; i += 4) a[i] = a[i] > 246 ? 255 : 0;
  g.putImageData(d, 0, 0);
  return c;
};
export async function leafCard(world, name) {
  const t = new THREE.CanvasTexture(matte(await bitmap(`tex/${name}_c.webp`)));
  t.colorSpace = THREE.NoColorSpace;
  t.flipY = false;
  t.premultiplyAlpha = true;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = shared.aniso;
  world.disposables.push(t);
  return t;
}
const RR = (P, t) => {
  const q = t * (P.length - 1),
    i = Math.min(P.length - 2, q | 0);
  return P[i].clone().lerp(P[i + 1], q - i);
};
// Emergent rainforest tree: buttressed bole, spreading limbs, crown of leaf sprays with volume normals.
export function giant(
  seed,
  { h = 46, r0 = 1.15, limbs = 11, subs = 4, cards = 8, butt = 7, crown = 0.3, sides = 36, strands = 10, low = 0.58 } = {}
) {
  const r = rng(seed),
    T = new Mesher(),
    F = new Mesher(),
    ph = r() * 6,
    lx = r.range(-0.05, 0.05) * h,
    lz = r.range(-0.05, 0.05) * h,
    ax = t =>
      V3(lx * t * t + Math.sin(t * 5 + ph) * 0.012 * h * t, h * t - 0.8 * (t === 0), lz * t * t + Math.cos(t * 4 + ph) * 0.012 * h * t);
  T.tube(
    curve(t => ax(Math.pow(t, 1.6) * 0.92), 34),
    t => {
      const y = Math.pow(t, 1.6);
      return r0 * (1 - y * 0.72) * (1 + 0.25 * Math.exp((-y * h) / 2.2));
    },
    sides,
    {
      uv: Math.round(r0 * 4.2),
      vs: 0.55,
      bump: (a, t) => {
        const y = Math.pow(t, 1.6) * h;
        return (
          1 +
          1.75 * Math.exp(-y / (r0 * 2.6)) * Math.pow(Math.abs(Math.cos((a * butt) / 2 + ph + Math.sin(a * 2 + ph) * 0.5)), 7) +
          0.035 * Math.sin(a * 9 + y * 0.3) +
          0.05 * Math.sin(a * 4 + y * 0.11 + ph)
        );
      },
      tint: [1, 1, 1],
      tint2: [0.9, 0.9, 0.9],
    }
  );
  const clump = (c, R, n, dark) => {
    for (let i = 0; i < n; i++) {
      const u = r() * 6.283,
        v = Math.acos(clamp(r.range(-0.55, 1), -1, 1)),
        d = V3(Math.sin(v) * Math.cos(u), Math.cos(v) * 0.72, Math.sin(v) * Math.sin(u)),
        p = c.clone().addScaledVector(d, R * r.range(0.25, 0.85)),
        up = d
          .clone()
          .add(V3(r.range(-0.5, 0.5), r.range(-0.1, 0.7), r.range(-0.5, 0.5)))
          .normalize(),
        sd = V3()
          .crossVectors(up, V3(r.range(-1, 1), 0.3, r.range(-1, 1)))
          .normalize(),
        s = R * r.range(0.75, 1.2),
        k = r.int(3),
        cu = [0.0, 0.5, 0.5][k],
        cv = [0.0, 0, 0.5][k],
        b = F.p.length / 3,
        sh = dark * r.range(0.75, 1.15) * (0.55 + 0.45 * clamp(d.y + 0.6, 0, 1));
      for (const [x, y] of [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ]) {
        const q = p
          .clone()
          .addScaledVector(sd, x * s * 0.5)
          .addScaledVector(up, (y - 0.45) * s);
        _n.copy(q).sub(c).normalize().addScaledVector(UP, 0.35).normalize();
        F.v(q.x, q.y, q.z, _n.x, _n.y, _n.z, cu + (x * 0.49 + 0.5) * 0.5, cv + (1 - y) * 0.498, [sh, sh, sh]);
      }
      F.tri(b, b + 1, b + 2);
      F.tri(b, b + 2, b + 3);
    }
  };
  for (let i = 0; i < limbs; i++) {
    const t = lerp(low, 0.97, Math.pow(i / (limbs - 1 || 1), 0.9)),
      o = ax(t * 0.92),
      a = i * 2.4 + r() * 0.7 + ph,
      L = h * crown * (1.15 - Math.abs(t - 0.74) * 1.1) * r.range(0.8, 1.15),
      el = lerp(0.15, 1.1, (t - low) / (1 - low)) + r.range(-0.1, 0.2),
      d = V3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)),
      P = curve(s => V3(o.x + d.x * L * s, o.y + d.y * L * s + 0.16 * L * s * s + Math.sin(s * 6 + i) * 0.03 * L, o.z + d.z * L * s), 7);
    T.tube(P, s => r0 * 0.34 * (1 - t * 0.5) * Math.pow(1 - s, 0.75) + 0.03, 9, { uv: 1, vs: 0.5 });
    for (let j = 0; j < subs; j++) {
      const s = 0.42 + (0.58 * (j + r() * 0.5)) / subs,
        p = RR(P, Math.min(0.98, s)),
        a2 = a + (j % 2 ? 1 : -1) * r.range(0.5, 1.15),
        l2 = L * 0.38 * (1.25 - s * 0.55),
        e = p.clone().add(V3(Math.cos(a2) * l2, l2 * r.range(0.15, 0.55), Math.sin(a2) * l2));
      T.tube(
        [
          p,
          p
            .clone()
            .lerp(e, 0.5)
            .add(V3(0, 0.06 * l2, 0)),
          e,
        ],
        [r0 * 0.1, r0 * 0.055, 0.02],
        6,
        { uv: 0.4, vs: 0.5 }
      );
      clump(e, h * 0.062 * r.range(0.85, 1.3), cards, 0.95);
      if (cards > 5 && r() < 0.6) clump(p.clone().add(V3(0, h * 0.025, 0)), h * 0.045, cards >> 1, 0.8);
    }
    clump(RR(P, 0.97), h * 0.066, cards, 1);
  }
  for (let i = 0; i < strands; i++) {
    const a = r() * 6.28,
      y = h * r.range(0.1, 0.5),
      L = r.range(3, 8),
      k = ax(y / h),
      R = r0 * r.range(0.95, 1.5) + 0.1,
      x = k.x + Math.cos(a) * R,
      z = k.z + Math.sin(a) * R,
      w = L * 0.42,
      b = F.p.length / 3,
      s = r.range(0.55, 0.9);
    for (const [u, v] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ])
      F.v(
        x - (Math.sin(a) * u * w) / 2,
        y - v * L,
        z + (Math.cos(a) * u * w) / 2,
        Math.cos(a),
        0.3,
        Math.sin(a),
        (u * 0.49 + 0.5) * 0.5,
        0.5 + v * 0.498,
        [s, s, s]
      );
    F.tri(b, b + 2, b + 1);
    F.tri(b, b + 3, b + 2);
  }
  return { trunk: T.geo(), leaves: F.geo(), h };
}
// Large-leaved ground plants. kind 'taro' uses scanned heart leaves, 'paddle' is banana / heliconia with drooping torn blades and bracts.
export function bigleaf(seed, { kind = 'taro', n = 9, h = 1.3, size = 0.75 } = {}) {
  const r = rng(seed),
    S = new Mesher(),
    F = new Mesher(),
    B = new Mesher(),
    heart = [
      [0.02, 0.03, 0.45, 0.26],
      [0.52, 0.02, 0.475, 0.305],
      [0.03, 0.36, 0.445, 0.285],
      [0.52, 0.37, 0.475, 0.27],
      [0.01, 0.685, 0.48, 0.29],
      [0.555, 0.7, 0.42, 0.27],
    ];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r() * 0.5,
      H = h * r.range(0.6, 1.1),
      out = H * r.range(0.35, 0.75),
      P = curve(t => V3(Math.cos(a) * out * t * t, H * (t - 0.12 * t * t), Math.sin(a) * out * t * t), 6),
      g = r.range(0.72, 1.15);
    S.tube(P, t => (kind === 'taro' ? 0.016 : 0.028) * H * (1 - t * 0.55) + 0.003, 6, { tint: [0.62, 0.8, 0.35], tint2: [0.8, 1, 0.45] });
    const e = P[6],
      L = size * r.range(0.75, 1.2),
      W = kind === 'taro' ? L * 0.78 : L * 0.27,
      q = r.pick(heart),
      rows = [],
      NU = kind === 'taro' ? 6 : 12,
      tw = r.range(-0.3, 0.3),
      dp = kind === 'taro' ? r.range(0.55, 1.1) : r.range(0.35, 0.75),
      el0 = kind === 'taro' ? 0.1 : 0.75;
    let c = e.clone(),
      el = el0;
    const sd = V3(-Math.sin(a), tw, Math.cos(a)).normalize();
    for (let u = 0; u <= NU; u++) {
      const t = u / NU,
        row = [];
      if (u) {
        el -= (dp * 1.7) / NU;
        c = c.clone().add(V3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)).multiplyScalar(L / NU));
      }
      const wd = kind === 'taro' ? W / 2 : (W / 2) * Math.pow(Math.sin(Math.PI * clamp(t * 0.93 + 0.05, 0, 1)), 0.55);
      for (let v = 0; v <= 4; v++) {
        const x = v / 2 - 1,
          k = Math.abs(x),
          y =
            k * wd * (kind === 'taro' ? 0.22 : 0.3) +
            (kind === 'taro' ? Math.sin(t * 9 + x * 4) * 0.012 * L : Math.sin(t * 34 + v) * 0.01 * L * k);
        row.push([
          c.x + sd.x * x * wd,
          c.y + sd.y * x * wd + y,
          c.z + sd.z * x * wd,
          kind === 'taro' ? q[0] + q[2] * t : x * 0.5 + 0.5,
          kind === 'taro' ? q[1] + q[3] * (x * 0.5 + 0.5) : t,
          [g, g, g],
        ]);
      }
      rows.push(row);
    }
    F.strip(rows, false);
  }
  if (kind !== 'taro') {
    const m = 1 + r.int(2);
    for (let f = 0; f < m; f++) {
      const a = r() * 6.28,
        H = h * r.range(0.75, 1.05),
        P = curve(t => V3(Math.cos(a) * 0.3 * H * t * t, H * t, Math.sin(a) * 0.3 * H * t * t), 5);
      S.tube(P, () => 0.014 * h, 6, { tint: [0.7, 0.85, 0.35] });
      let y = P[5].clone();
      for (let i = 0; i < 8; i++) {
        const s = i % 2 ? 1 : -1,
          L = h * 0.16 * (1 - i * 0.07),
          d = V3(-Math.sin(a) * s, 0.75, Math.cos(a) * s).normalize(),
          rows = [];
        for (let u = 0; u <= 5; u++) {
          const t = u / 5,
            w = L * 0.2 * Math.pow(Math.sin(Math.PI * clamp(t * 0.9 + 0.1, 0, 1)), 0.7),
            c = y
              .clone()
              .addScaledVector(d, L * t)
              .add(V3(0, 0.1 * L * t * t, 0));
          rows.push(
            [-1, 0, 1].map(v => [
              c.x + Math.cos(a) * v * w,
              c.y - (1 - v * v) * w * 0.9,
              c.z + Math.sin(a) * v * w,
              v,
              t,
              [lerp(0.85, 0.98, t), lerp(0.08, 0.45, t * t), 0.03],
            ])
          );
        }
        B.strip(rows, false);
        y.add(V3(Math.cos(a) * 0.012 * h, h * 0.052, Math.sin(a) * 0.012 * h));
      }
    }
  }
  return { stems: S.geo(), leaves: F.geo(), bracts: B.i.length ? B.geo() : null };
}
export function bromeliad(seed) {
  const r = rng(seed),
    F = new Mesher();
  for (let i = 0; i < 26; i++) {
    const k = i / 26,
      a = i * 2.4,
      L = lerp(0.18, 0.42, k),
      el = lerp(1.35, 0.25, k),
      rows = [],
      c = V3(),
      d = V3();
    let e = el;
    const cl = k < 0.4 ? [0.75, 0.05, 0.06] : [0.16, 0.3, 0.06].map(v => v * r.range(0.8, 1.2));
    for (let u = 0; u <= 6; u++) {
      const t = u / 6,
        w = 0.022 * Math.pow(Math.sin(Math.PI * clamp(t * 0.85 + 0.14, 0, 1)), 0.6);
      rows.push(
        [-1, 0, 1].map(v => [
          c.x - Math.sin(a) * v * w,
          c.y + Math.abs(v) * w * 0.5,
          c.z + Math.cos(a) * v * w,
          v,
          t,
          cl.map(q => q * (0.5 + 0.6 * t)),
        ])
      );
      e -= 0.2;
      d.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
      c.addScaledVector(d, L / 6);
    }
    F.strip(rows, false);
  }
  return F.geo();
}
// Butterflies with painted wings. follow: wrap around the viewer.
export function butterflies(
  world,
  { n = 14, range = 11, size = 0.06, kinds = ['morpho', 'monarch', 'sulphur'], y = [0.5, 3.2], center = null, flap = 9 } = {}
) {
  const S = 256,
    c = document.createElement('canvas');
  c.width = S * kinds.length;
  c.height = S;
  const g = c.getContext('2d'),
    P = {
      morpho: ['#1c6fe0', '#6fd0ff', '#05060a'],
      monarch: ['#e0761a', '#f7b04a', '#120a06'],
      sulphur: ['#f1dc4a', '#fff6b0', '#5a5320'],
      swallow: ['#f0e39a', '#fffbe0', '#15120e'],
    };
  kinds.forEach((k, i) => {
    const [a, b, d] = P[k];
    g.save();
    g.translate(i * S, 0);
    g.scale(S / 256, S / 256);
    for (const [path, sc] of [
      ['M4 120 C40 30 130 0 244 12 C250 60 190 120 120 138 C70 146 30 140 4 120Z', 1],
      ['M4 122 C50 132 120 140 176 160 C196 200 150 250 96 246 C50 236 14 180 4 122Z', 1],
    ]) {
      const p = new Path2D(path),
        q = g.createRadialGradient(20, 125, 10, 60, 125, 190);
      q.addColorStop(0, b);
      q.addColorStop(0.35, a);
      q.addColorStop(1, a);
      g.fillStyle = q;
      g.fill(p);
      g.save();
      g.clip(p);
      g.strokeStyle = d;
      g.lineWidth = 26;
      g.globalAlpha = 0.92;
      g.stroke(p);
      g.lineWidth = 3;
      for (let v = 0; v < 9; v++) {
        g.beginPath();
        g.moveTo(4, 121);
        g.quadraticCurveTo(90, 40 + v * 24, 256, -30 + v * 44);
        g.stroke();
      }
      g.globalAlpha = 1;
      g.fillStyle = '#fff';
      for (let v = 0; v < 12; v++) {
        g.beginPath();
        g.arc(238 - v * 7, 18 + v * 11, 3, 0, 7);
        g.fill();
      }
      g.restore();
    }
    g.restore();
  });
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.flipY = false;
  tx.premultiplyAlpha = false;
  world.disposables.push(tx);
  const M = new Mesher(),
    K = 1 / kinds.length;
  for (const s of [-1, 1])
    M.strip(
      [
        [
          [0, 0, 0.5, 0.015 * K, 0],
          [s, 0, 0.5, 0.98 * K, 0],
        ],
        [
          [0, 0, -0.5, 0.015 * K, 1],
          [s, 0, -0.5, 0.98 * K, 1],
        ],
      ],
      s > 0
    );
  const bd = curve(t => V3(0, 0.01, 0.42 - t * 0.8), 6);
  M.tube(bd, t => 0.045 * Math.sin(Math.PI * clamp(t * 0.9 + 0.08, 0, 1)) + 0.006, 6, { uv: 0 });
  const b = M.geo(false),
    G = new THREE.InstancedBufferGeometry();
  for (const k in b.attributes) G.setAttribute(k, b.attributes[k]);
  G.setIndex(b.index);
  const R = rng(n + 3),
    a = new Float32Array(n * 4);
  for (let i = 0; i < a.length; i++) a[i] = R();
  G.setAttribute('aB', new THREE.InstancedBufferAttribute(a, 4));
  G.instanceCount = n;
  const m = makeMaterial(world, {
    outdoor: 1,
    two: true,
    foliage: 1,
    trans: 0.7,
    r: [0, 0.5],
    cut: 1,
    tint: null,
    u: { uCol: { value: tx }, ...(world.hf ? world.hf.u : {}) },
    pars: 'varying float vBd;',
    vpars: `attribute vec4 aB; varying float vBd; ${world.hf ? HSAMPLE : ''}`,
    vert: `{ float t = uTime*(.5+.5*aB.x) + aB.y*60.; vec3 w = vec3(sin(t*.31+aB.z*9.)*2.6+sin(t*.83)*.9, sin(t*.9+aB.x*7.)*.45+sin(t*2.3)*.18, cos(t*.27+aB.w*9.)*2.6+cos(t*.71)*.9); vec3 dw = vec3(cos(t*.31+aB.z*9.)*.806+cos(t*.83)*.747, cos(t*.9+aB.x*7.)*.4, -sin(t*.27+aB.w*9.)*.70-sin(t*.71)*.64); const float R = ${range.toFixed(1)}; vec3 P; ${center ? `P = vec3(${center.map(v => v.toFixed(1)).join(',')}) + (aB.xyz*2.-1.)*vec3(R,0.,R);` : 'P.xz = mod(vec2(aB.x*7.31,aB.z*5.77)*2.*R*3. - cameraPosition.xz + R, 2.*R) - R + cameraPosition.xz;'} float gy = ${world.hf ? 'hAt(P.xz).x' : center ? center[1].toFixed(1) : '0.'}; P.y = gy + mix(${y[0].toFixed(2)},${y[1].toFixed(2)},aB.w); P += w; vec3 d = normalize(dw), s = normalize(cross(vec3(0.,1.,0.),d)), u = cross(d,s); float fl = sin(uTime*${flap.toFixed(1)}*(.8+.4*aB.z)+aB.x*30.)*.85 + .35; fl *= smoothstep(-.9,-.3,sin(uTime*.7+aB.y*20.)); float ax_ = abs(position.x); vec3 q = position; float an = fl*step(.02,ax_)*step(uv.x,.99); vBd = step(.0001, uv.x); q = vec3(sign(q.x)*ax_*cos(an), q.y+ax_*sin(an), q.z); q *= ${size.toFixed(3)}*(.7+.6*aB.y); wpos = vec4(P + s*q.x + u*q.y + d*q.z, 1.); vU.x = uv.x + floor(aB.y*${kinds.length.toFixed(1)}*.999)*${K.toFixed(5)}; vec3 nn = normalize(s*(-sign(position.x)*sin(an)) + u*cos(an)); vNormal = normalize((viewMatrix*vec4(nn,0.)).xyz); }`,
    frag: { albedo: 'if (vBd < .5) { diffuseColor.a = 1.; alb = vec3(.02,.017,.014); }' },
  });
  return world.mesh(G, m, { cast: false, cull: false });
}
