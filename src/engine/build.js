// Construction kit: chamfered boxes, tubes, walls with openings, merged per material, plus small working parts.
import { THREE, V3, mat4, clamp, damp, rng, shared } from './core.js';
import { Mesher } from './flora.js';
import { makeMaterial } from './materials.js';
import { rayBox } from './world.js';
const FN = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ],
  _v = V3(),
  _n = V3(),
  _m = new THREE.Matrix4();
export class Builder {
  constructor(world, mats = {}, o = {}) {
    this.w = world;
    this.defs = mats;
    this.cache = o.cache || {};
    this.x = o.x || {};
    this.M = {};
    this.T = new THREE.Matrix4();
    this.r = rng(o.seed || 7);
    this.colOn = o.col ?? true;
  }
  at(x = 0, y = 0, z = 0, ry = 0, s = 1) {
    this.T = x.isMatrix4 ? x.clone() : mat4(x, y, z, ry, s);
    this.ry = Math.atan2(this.T.elements[8], this.T.elements[10]);
    return this;
  }
  mesher(m) {
    return (this.M[m] ||= new Mesher());
  }
  mat(m) {
    return (this.cache[m] ||= makeMaterial(this.w, { vc: 1, ...this.x, ...this.defs[m] }));
  }
  // chamfered box: centre, full size, rotation; uv in metres with the grain along the longest side
  box(m, cx, cy, cz, sx, sy, sz, o = {}) {
    const G = this.mesher(m),
      L = mat4(cx, cy, cz, o.ry || 0, 1, o.rx || 0, o.rz || 0).premultiply(this.T),
      h = [sx / 2, sy / 2, sz / 2],
      mn = Math.min(sx, sy, sz),
      c = Math.min(o.b ?? 0.006, mn * 0.3),
      t = o.tint || (o.vary ? (k => [k, k, k])(1 + (this.r() - 0.5) * 2 * o.vary) : [1, 1, 1]),
      ox = o.uv0 ?? this.r() * 5,
      oy = o.uv0 ?? this.r() * 5,
      base = G.p.length / 3,
      long = o.grain ?? (sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2),
      id = {};
    FN.forEach((f, k) => {
      const a = f[0] ? 0 : f[1] ? 1 : 2,
        u = (a + 1) % 3,
        v = (a + 2) % 3,
        s = f[a];
      for (const [i, j] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const p = [0, 0, 0];
        p[a] = s * h[a];
        p[u] = i * (h[u] - c);
        p[v] = j * (h[v] - c);
        _v.set(...p).applyMatrix4(L);
        _n.set(...f).transformDirection(L);
        const sg = [0, 0, 0];
        sg[a] = s;
        sg[u] = i;
        sg[v] = j;
        let U = p[u],
          V = p[v];
        if (v === long || (long !== u && u > v && a !== long)) {
        }
        if (u === long) [U, V] = [V, U];
        id[k + '|' + sg] = G.v(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, U + ox, V + oy, t);
      }
    });
    const q = (a, b, c2, d) => {
      G.tri(a, b, c2);
      G.tri(a, c2, d);
    };
    FN.forEach((f, k) => {
      const a = f[0] ? 0 : f[1] ? 1 : 2,
        u = (a + 1) % 3,
        v = (a + 2) % 3,
        s = f[a],
        g = (i, j) => {
          const sg = [0, 0, 0];
          sg[a] = s;
          sg[u] = i;
          sg[v] = j;
          return id[k + '|' + sg];
        };
      s > 0 ? q(g(-1, -1), g(1, -1), g(1, 1), g(-1, 1)) : q(g(-1, -1), g(-1, 1), g(1, 1), g(1, -1));
    });
    if (c > 0 && !o.flat) {
      const F = (a, s) => a * 2 + (s > 0 ? 0 : 1);
      for (let a = 0; a < 3; a++) {
        const u = (a + 1) % 3,
          v = (a + 2) % 3;
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            const S = e => {
                const sg = [0, 0, 0];
                sg[a] = e;
                sg[u] = i;
                sg[v] = j;
                return sg;
              },
              f1 = F(u, i),
              f2 = F(v, j),
              A = id[f1 + '|' + S(-1)],
              B = id[f1 + '|' + S(1)],
              C = id[f2 + '|' + S(1)],
              D = id[f2 + '|' + S(-1)];
            i * j > 0 ? q(A, D, C, B) : q(A, B, C, D);
          }
      }
      for (const i of [-1, 1])
        for (const j of [-1, 1])
          for (const k of [-1, 1]) {
            const s = [i, j, k].toString(),
              A = id[F(0, i) + '|' + s],
              B = id[F(1, j) + '|' + s],
              C = id[F(2, k) + '|' + s];
            i * j * k > 0 ? G.tri(A, B, C) : G.tri(A, C, B);
          }
    }
    if (o.col && this.colOn) this.col(cx, cy, cz, sx, sy, sz, o.ry || 0);
    return this;
  }
  col(cx, cy, cz, sx, sy, sz, ry = 0, o) {
    _v.set(cx, cy, cz).applyMatrix4(this.T);
    return this.w.col.box(_v.x, _v.y, _v.z, sx / 2, sy / 2, sz / 2, (this.ry || 0) + ry, o);
  }
  tube(m, pts, r, sides = 10, o = {}) {
    const P = pts.map(p => (p.isVector3 ? p.clone() : V3(...p)).applyMatrix4(this.T));
    const k = o.vary ? 1 + (this.r() - 0.5) * 2 * o.vary : 1;
    this.mesher(m).tube(P, typeof r === 'number' ? () => r : r, sides, {
      uv: o.uv ?? Math.max(0.3, 6.28 * (typeof r === 'number' ? r : r(0.5))),
      vs: 1,
      tint: o.tint || [k, k, k],
      cap: true,
      ...o,
    });
    if (o.cap0 !== false) {
      const G = this.mesher(m),
        a = P[0],
        b = P[1];
      _n.copy(a).sub(b).normalize();
      const base = G.p.length / 3;
      const rr = typeof r === 'number' ? r : r(0),
        s = V3(1, 0, 0);
      s.addScaledVector(_n, -s.dot(_n));
      if (s.lengthSq() < 0.01) s.set(0, 0, 1).addScaledVector(_n, -_n.z);
      s.normalize();
      const q = V3().crossVectors(_n, s);
      G.v(a.x, a.y, a.z, _n.x, _n.y, _n.z, 0.5, 0.5, o.tint || [k, k, k]);
      for (let i = 0; i <= sides; i++) {
        const an = (i / sides) * 6.2832;
        _v.copy(a)
          .addScaledVector(s, Math.cos(an) * rr)
          .addScaledVector(q, Math.sin(an) * rr);
        G.v(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, 0.5 + Math.cos(an) * rr, 0.5 + Math.sin(an) * rr, o.tint || [k, k, k]);
      }
      for (let i = 0; i < sides; i++) G.tri(base, base + 1 + i, base + 2 + i);
    }
    return this;
  }
  geoAdd(m, geo, M = new THREE.Matrix4(), tint = [1, 1, 1]) {
    const G = this.mesher(m),
      K = this.T.clone().multiply(M),
      P = geo.attributes.position,
      N = geo.attributes.normal,
      U = geo.attributes.uv,
      C = geo.attributes.aTint,
      b = G.p.length / 3;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(K);
      _n.fromBufferAttribute(N, i).transformDirection(K);
      G.v(
        _v.x,
        _v.y,
        _v.z,
        _n.x,
        _n.y,
        _n.z,
        U ? U.getX(i) : 0,
        U ? U.getY(i) : 0,
        C ? [C.getX(i) * tint[0], C.getY(i) * tint[1], C.getZ(i) * tint[2]] : tint
      );
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) G.i.push(geo.index.getX(i) + b);
    else for (let i = 0; i < P.count; i++) G.i.push(i + b);
    return this;
  }
  // straight wall from a to b (local xz) with openings [u0,u1,y0,y1] measured along it
  wall(m, a, b, y0, y1, th, holes = [], o = {}) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      L = Math.hypot(dx, dz),
      ry = Math.atan2(-dz, dx),
      put = (u0, u1, v0, v1) => {
        if (u1 - u0 < 0.005 || v1 - v0 < 0.005) return;
        const u = (u0 + u1) / 2 / L;
        this.box(m, a[0] + dx * u, (v0 + v1) / 2, a[1] + dz * u, u1 - u0, v1 - v0, th, { ry, col: true, b: 0.002, uv0: 0, ...o });
      };
    const H = [...holes].sort((p, q) => p[0] - q[0]);
    let u = 0;
    for (const h of H) {
      put(u, h[0], y0, y1);
      put(h[0], h[1], y0, h[2]);
      put(h[0], h[1], h[3], y1);
      u = h[1];
    }
    put(u, L, y0, y1);
    return this;
  }
  // grid sheet from f(u,v)->[x,y,z,(tint)]
  sheet(m, nu, nv, f, { flip = false, uvs = 1 } = {}) {
    const rows = [];
    for (let i = 0; i <= nu; i++) {
      const r = [];
      for (let j = 0; j <= nv; j++) {
        const q = f(i / nu, j / nv);
        _v.set(q[0], q[1], q[2]).applyMatrix4(this.T);
        r.push([_v.x, _v.y, _v.z, (q[4] ?? q[0]) * uvs, (q[5] ?? q[2]) * uvs, q[3] || [1, 1, 1]]);
      }
      rows.push(r);
    }
    this.mesher(m).strip(rows, flip);
    return this;
  }
  build(o = {}) {
    const out = {};
    for (const [m, G] of Object.entries(this.M)) {
      if (!G.i.length) continue;
      const mt = this.mat(m),
        g = G.geo();
      out[m] = this.w.mesh(g, mt, { cast: !this.defs[m]?.nocast && !this.defs[m]?.glass, order: this.defs[m]?.order, ...o });
    }
    this.M = {};
    return out;
  }
  group(M4) {
    const g = new THREE.Group();
    for (const [m, G] of Object.entries(this.M)) {
      const x = new THREE.Mesh(G.geo(), this.mat(m));
      x.castShadow = !this.defs[m]?.nocast;
      x.receiveShadow = true;
      g.add(x);
    }
    this.M = {};
    if (M4) M4.decompose(g.position, g.quaternion, g.scale);
    return g;
  }
}
// A leaf, lid or drawer that swings (axis angle) or slides, with collider and sound.
export function moving(
  world,
  g,
  {
    m,
    axis = [0, 1, 0],
    pivot = [0, 0, 0],
    angle = 1.6,
    slide,
    box,
    label = ['Open', 'Close'],
    snd = 'cabinet',
    snd2,
    col,
    rate = 2.6,
    onUse,
    onMove,
    reach,
    open = 0,
    lock,
  } = {}
) {
  // box: [[x0,y0,z0],[x1,y1,z1]] in local space
  const M = m || new THREE.Matrix4(),
    pv = V3(...pivot),
    ax = V3(...axis),
    P = { t: open, k: open, g },
    c = box && V3((box[0][0] + box[1][0]) / 2, (box[0][1] + box[1][1]) / 2, (box[0][2] + box[1][2]) / 2),
    h = box && [(box[1][0] - box[0][0]) / 2, (box[1][1] - box[0][1]) / 2, (box[1][2] - box[0][2]) / 2],
    q = new THREE.Quaternion(),
    L = new THREE.Matrix4();
  g.matrixAutoUpdate = false;
  world.scene.add(g);
  let C = null;
  const apply = () => {
    if (slide) L.makeTranslation(slide[0] * P.k, slide[1] * P.k, slide[2] * P.k);
    else
      L.makeTranslation(pv)
        .multiply(_m.makeRotationFromQuaternion(q.setFromAxisAngle(ax, angle * P.k)))
        .multiply(_m.makeTranslation(-pv.x, -pv.y, -pv.z));
    g.matrix.copy(M).multiply(L);
    g.updateMatrixWorld(true);
    if (col) {
      const p = c.clone().applyMatrix4(g.matrix),
        ry = Math.atan2(g.matrix.elements[8], g.matrix.elements[10]);
      if (!C) C = world.col.box(p.x, p.y, p.z, h[0], h[1], h[2], ry);
      else world.col.move(C, p.x, p.y, p.z, ry);
      C.off = P.k > 0.05 && P.k < 0.95;
    }
    onMove?.(P.k);
    world.shadowDirty = true;
  };
  apply();
  world.updaters.push(dt => {
    if (P.k === P.t) return;
    const d = P.t - P.k,
      s = clamp(Math.abs(d) * rate + 0.1, 0.1, 1.6) * dt;
    P.k = Math.abs(d) <= s ? P.t : P.k + Math.sign(d) * s;
    apply();
  });
  P.set = v => {
    P.t = v;
  };
  if (box) {
    const inv = new THREE.Matrix4(),
      o2 = V3(),
      d2 = V3();
    world.inter.push({
      type: 'part',
      reach,
      label: () => (P.t ? label[1] : label[0]),
      hit: (o, d) => {
        inv.copy(g.matrix).invert();
        o2.copy(o).applyMatrix4(inv);
        d2.copy(d).transformDirection(inv);
        return rayBox(o2, d2, c.x, c.y, c.z, h[0] + 0.02, h[1] + 0.02, h[2] + 0.02, 1, 0);
      },
      use: game => {
        if (lock?.()) {
          game.ui.say(lock());
          return;
        }
        P.t = P.t ? 0 : 1;
        const at = c.clone().applyMatrix4(g.matrix);
        game.audio.play(P.t ? snd : snd2 || snd, at, world);
        onUse?.(P.t, game, at);
      },
    });
  }
  return P;
}
// A thing you can press, tap or look into.
export function hotspot(world, p, half, label, use, o = {}) {
  const ry = o.ry || 0,
    i = {
      type: 'spot',
      reach: o.reach,
      through: o.through,
      label: typeof label === 'function' ? label : () => label,
      hit: (a, d) => rayBox(a, d, p[0], p[1], p[2], half[0], half[1], half[2], Math.cos(ry), Math.sin(ry)),
      use,
    };
  world.inter.push(i);
  return i;
}
// Soft rising plume (chimneys, vents, steam), lit by sun and sky.
export function smoke(
  world,
  { p, n = 26, h = 9, r0 = 0.16, r1 = 1.6, wind = [0.8, 0, 0.2], col = [0.8, 0.82, 0.86], alpha = 0.16, speed = 0.09 } = {}
) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(n * 2),
    R = rng(n);
  for (let i = 0; i < n; i++) {
    a[i * 2] = i / n;
    a[i * 2 + 1] = R();
  }
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 2));
  g.instanceCount = n;
  const uK = { value: 1 };
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...world.u, uK },
    vertexShader: `attribute vec2 aS; uniform float uTime; uniform vec4 uWind; varying vec2 vQ; varying float vA, vS; void main(){ float k = fract(aS.x + uTime*${speed.toFixed(3)}); vec3 c = vec3(${p.map(v => v.toFixed(3)).join(',')}); c.y += k*${h.toFixed(2)}*(1.-k*.25); c += vec3(${wind.map(v => v.toFixed(2)).join(',')})*k*k*${(h * 0.8).toFixed(2)}*(.4+uWind.z) + vec3(sin(aS.y*40.+k*5.), 0., cos(aS.y*31.+k*4.))*k*${(r1 * 0.35).toFixed(2)}; float r = mix(${r0.toFixed(2)}, ${r1.toFixed(2)}, sqrt(k)); float an = aS.y*6.28 + k*1.5; vec2 q = mat2(cos(an),sin(an),-sin(an),cos(an))*position.xy; vec4 v = viewMatrix*vec4(c,1.); v.xy += q*r; vQ = position.xy; vS = aS.y; vA = smoothstep(0.,.06,k)*pow(1.-k,1.6); gl_Position = projectionMatrix*v; }`,
    fragmentShader: `varying vec2 vQ; varying float vA, vS; uniform vec3 uSunE, uFogC; uniform vec3 uSunDir; uniform float uPre, uK; float h(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } void main(){ float r = length(vQ); float d = smoothstep(1.,.15,r)*(.35+.9*n(vQ*2.+vS*30.)*n(vQ*4.+vS*17.)*1.6); float a = d*vA*${alpha.toFixed(3)}*uK; if (a < .002) discard; gl_FragColor = vec4(vec3(${col.join(',')})*(uSunE*.09+uFogC*.9)*uPre, a); }`,
  });
  const x = new THREE.Mesh(g, m);
  x.frustumCulled = false;
  x.renderOrder = 28;
  x.matrixAutoUpdate = false;
  world.scene.add(x);
  return uK;
}
// Flames: three crossed procedural sheets; returns an intensity uniform.
export function flames(world, p, w = 0.3, h = 0.4, on = 1) {
  const u = { value: on },
    M = new Mesher();
  for (let i = 0; i < 3; i++) {
    const a = i * 1.05 + 0.3,
      c = (Math.cos(a) * w) / 2,
      s = (Math.sin(a) * w) / 2;
    M.strip([
      [
        [p[0] - c, p[1], p[2] - s, 0, 0],
        [p[0] + c, p[1], p[2] + s, 1, 0],
      ],
      [
        [p[0] - c, p[1] + h, p[2] - s, 0, 1],
        [p[0] + c, p[1] + h, p[2] + s, 1, 1],
      ],
    ]);
  }
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { ...world.u, uOn: u },
    vertexShader: 'varying vec2 vQ; void main(){ vQ = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vQ; uniform float uTime, uOn, uPre; float h(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } void main(){ vec2 q = vQ; float t = uTime; float x = abs(q.x-.5)*2.; float f = n(vec2(q.x*5., q.y*3.-t*2.4))*.65+n(vec2(q.x*11., q.y*6.-t*4.))*.35; float a = smoothstep(.05,.5,f*1.35-q.y*1.05-x*x*.75+.18)*smoothstep(0.,.08,q.y+.05); vec3 c = mix(vec3(1.,.20,.03),vec3(1.,.72,.30),smoothstep(.25,.9,a*(1.2-q.y))); gl_FragColor = vec4(c*a*uOn*3.2*uPre, 0.); }`,
  });
  const x = new THREE.Mesh(M.geo(false), m);
  x.renderOrder = 27;
  x.matrixAutoUpdate = false;
  world.scene.add(x);
  return u;
}
