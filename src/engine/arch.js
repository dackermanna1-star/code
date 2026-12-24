// Buildings: facades with real reveals, frames, sills and shutters, and rooms behind the glass drawn by ray-casting in the shader.
import { THREE, V3, rng, lerp } from './core.js';

const _n = V3(),
  _p = V3();
// u: room cells across, v: floors. Every glass pane looks into its own room: walls, ceiling lamp, furniture, curtains, lit or not.
export const roomGlsl = (up = 1) => `
  vec3 roomLook(vec2 q, vec3 d, vec2 dim, float hw, float litK, float dayK){ vec2 id = floor(q), f = fract(q); float r1 = h21(id+.37), r2 = h21(id*1.73+9.2), r3 = h21(id*.71+33.1), dep = 3.4+2.2*r2; vec3 o = vec3(f*dim, 0.); d = d+vec3(1e-4); vec3 iv = 1./d; float tx = (step(0.,d.x)*dim.x-o.x)*iv.x, ty = (step(0.,d.y)*dim.y-o.y)*iv.y, tz = dep*iv.z; if (d.z <= 0.) tz = 1e5; float t = min(tx,min(ty,tz)); vec3 p = o+d*t; vec3 wall = mix(vec3(.60,.52,.42), mix(vec3(.46,.50,.50),vec3(.52,.36,.28),step(.62,r3)), step(.45,r2)); vec3 c = wall; float on = step(r1, litK);
    if (t == ty) c = d.y > 0. ? vec3(.66,.64,.60) : vec3(.20,.12,.065)*(.8+.4*step(.5,fract(p.x*7.))); else { vec2 w = t == tz ? vec2(p.x, p.y) : vec2(p.z, p.y); float k = h21(id+floor(w.x*.9)+(t==tz?0.:5.)); vec2 g = vec2(fract(w.x*.9), w.y); if (k > .35 && g.x > .14 && g.x < .86 && g.y > 1.25 && g.y < 1.95+.3*k) c = mix(vec3(.05,.04,.035), mix(vec3(.25,.18,.12),vec3(.12,.2,.24),k), step(.18,g.x)*step(g.x,.82)*step(1.29,g.y)); if (w.y < .82+.5*step(.7,k)*step(g.x,.7) && k < .8) c = mix(vec3(.10,.06,.035),vec3(.16,.15,.15),h21(id+k)); if (k < .22 && w.y < 2.1) c = mix(vec3(.10,.06,.03), .25+.35*vec3(h21(floor(w*vec2(22.,3.4))),h21(floor(w*vec2(22.,3.4))+3.),h21(floor(w*vec2(22.,3.4))+7.)), step(.08,fract(w.y*3.4))*.7); if (w.y < .1) c = vec3(.5); }
    vec3 L = vec3(dim.x*.5, dim.y-.55, dep*.5)-p; float l2 = dot(L,L); vec3 warm = mix(vec3(1.,.62,.30), vec3(1.,.80,.55), r3); vec3 e = c*(on*warm*(1.9/(.35+l2)+.34) + dayK*exp(-p.z*.65)); float lamp = length(cross(vec3(dim.x*.5,dim.y-.55,dep*.5)-o, normalize(d))); e += on*warm*7.*smoothstep(.17,.13,lamp)*step(length(vec3(dim.x*.5,dim.y-.55,dep*.5)-o), t*length(d)+.1);
    float cx = abs(f.x-.5)/max(hw,.01), cw = .60+.32*r3; if (r2 > .22) { float s = smoothstep(cw-.01,cw+.01,cx); float fold = .72+.28*sin(f.x*dim.x*46.+sin(f.y*5.)*.5); vec3 cc = mix(vec3(.62,.58,.50), mix(vec3(.42,.16,.12),vec3(.20,.27,.33),step(.5,r1*7.-floor(r1*7.))), step(.6,r3)); e = mix(e, cc*fold*(on*warm*.62+dayK*1.1), s*.96); } if (r2 < .09) e = mix(e, vec3(.58,.55,.49)*(on*warm*.5+dayK*1.1)*(.85+.15*step(.5,fract(f.y*30.))), step(.35,f.y)); return e; }`;
export const paneDef = ({ up = 1, lit = 0.45, day = 0.5, dim = [3, 3], x = {} } = {}) => ({
  tint: [0.012, 0.014, 0.016],
  r: [0, 0.045],
  spec: 1,
  pars: roomGlsl(),
  frag: {
    albedo: `{ vec3 N_ = normalize(inverseTransformDirection(Ng, viewMatrix)), U_ = vec3(0.,${typeof up === 'number' ? up.toFixed(1) : up},0.), T_ = normalize(cross(U_,N_)); vec3 V_ = normalize(vWP-cameraPosition); float ds = length(vWP-cameraPosition); emit_ = roomLook(vU, vec3(dot(V_,T_), dot(V_,U_), -dot(V_,N_)), vec2(${dim.map(v => v.toFixed(2)).join(',')}), vTintC.x, ${typeof lit === 'number' ? lit.toFixed(3) : lit}, ${typeof day === 'number' ? day.toFixed(3) : day}); alb = vec3(.012); rgh = .03+.05*vn(vWP.xy*.7+vWP.z); }`,
    normal:
      '{ vec2 w_ = vU*vec2(1.7,1.3); normal = normalize(normal + (viewMatrix*vec4(vn(w_)-.5, vn(w_+7.)-.5, vn(w_+13.)-.5, 0.)).xyz*.022); }',
  },
  ...x,
});

export class Arch {
  constructor(B) {
    this.B = B;
  }
  quad(m, a, b, c, d, n, uv, tint = [1, 1, 1]) {
    const G = this.B.mesher(m),
      T = this.B.T,
      k = G.p.length / 3;
    _n.set(...n).transformDirection(T);
    [a, b, c, d].forEach((p, i) => {
      _p.set(...p).applyMatrix4(T);
      G.v(_p.x, _p.y, _p.z, _n.x, _n.y, _n.z, uv[i][0], uv[i][1], tint);
    });
    G.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // rectangle on a facade: f = {o:[x,y,z], t:[tx,tz]}; x right (seen from outside), y up, z outwards
  at(f, x, y, z = 0) {
    const [tx, tz] = f.t;
    return [f.o[0] + tx * x - tz * z, f.o[1] + y, f.o[2] + tz * x + tx * z];
  }
  rect(m, f, x0, x1, y0, y1, z = 0, uv, tint) {
    uv ||= [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ];
    this.quad(
      m,
      this.at(f, x0, y0, z),
      this.at(f, x1, y0, z),
      this.at(f, x1, y1, z),
      this.at(f, x0, y1, z),
      [-f.t[1], 0, f.t[0]],
      uv,
      tint
    );
  }
  bar(m, f, x0, x1, y0, y1, z0, z1, o = {}) {
    const c = this.at(f, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.B.box(m, c[0], c[1], c[2], x1 - x0, y1 - y0, z1 - z0, { ry: Math.atan2(-f.t[1], f.t[0]), b: 0, flat: 1, ...o });
  }
  // wall skin with holes, plus reveals running inwards
  face(m, f, W, H, holes, { depth = 0.2, rev = m, tint } = {}) {
    const xs = [...new Set([0, W, ...holes.flatMap(h => [h.x0, h.x1])])].sort((a, b) => a - b),
      ys = [...new Set([0, H, ...holes.flatMap(h => [h.y0, h.y1])])].sort((a, b) => a - b);
    for (let j = 0; j < ys.length - 1; j++) {
      const y = (ys[j] + ys[j + 1]) / 2;
      let s = null;
      for (let i = 0; i < xs.length; i++) {
        const x = i < xs.length - 1 ? (xs[i] + xs[i + 1]) / 2 : 1e9,
          solid = i < xs.length - 1 && !holes.some(h => x > h.x0 && x < h.x1 && y > h.y0 && y < h.y1);
        if (solid && s === null) s = xs[i];
        if (!solid && s !== null) {
          this.rect(m, f, s, xs[i], ys[j], ys[j + 1], 0, null, tint);
          s = null;
        }
      }
    }
    const q = (a, b, c, d, n, L) =>
        this.quad(
          rev,
          a,
          b,
          c,
          d,
          n,
          [
            [0, 0],
            [depth, 0],
            [depth, L],
            [0, L],
          ],
          tint
        ),
      [tx, tz] = f.t;
    for (const h of holes) {
      const d = h.d ?? depth,
        A = (x, y, z) => this.at(f, x, y, z),
        hh = h.y1 - h.y0,
        w = h.x1 - h.x0;
      q(A(h.x0, h.y0, 0), A(h.x0, h.y0, -d), A(h.x0, h.y1, -d), A(h.x0, h.y1, 0), [tx, 0, tz], hh);
      q(A(h.x1, h.y0, -d), A(h.x1, h.y0, 0), A(h.x1, h.y1, 0), A(h.x1, h.y1, -d), [-tx, 0, -tz], hh);
      q(A(h.x0, h.y1, 0), A(h.x0, h.y1, -d), A(h.x1, h.y1, -d), A(h.x1, h.y1, 0), [0, -1, 0], w);
      q(A(h.x0, h.y0, -d), A(h.x0, h.y0, 0), A(h.x1, h.y0, 0), A(h.x1, h.y0, -d), [0, 1, 0], w);
    }
  }
  // casement with glass; q = [cell, floor] picks the room
  window(
    f,
    h,
    q,
    S,
    { frame = 'frame', sill = 'trim', pane = 'pane', mull = 1, trans = 0.72, shut = 0, hood = 0, d = 0.14, cell = 3, fl = 3 } = {}
  ) {
    const { x0, x1, y0, y1 } = h,
      w = x1 - x0,
      H = y1 - y0,
      t = 0.055,
      cx = (x0 + x1) / 2,
      hw = w / 2 / cell,
      v0 = h.v0 ?? 0.28,
      v1 = v0 + H / fl;
    this.rect(
      pane,
      f,
      x0,
      x1,
      y0,
      y1,
      -d,
      [
        [q[0] + 0.5 - hw, q[1] + v0],
        [q[0] + 0.5 + hw, q[1] + v0],
        [q[0] + 0.5 + hw, q[1] + v1],
        [q[0] + 0.5 - hw, q[1] + v1],
      ],
      [hw, 1, 1]
    );
    const z0 = -d - 0.02,
      z1 = -d + 0.045,
      b = (a, c, e, g, k = z1) => this.bar(frame, f, a, c, e, g, z0, k);
    b(x0, x0 + t, y0, y1);
    b(x1 - t, x1, y0, y1);
    b(x0, x1, y1 - t, y1);
    b(x0, x1, y0, y0 + t * 1.2);
    for (let i = 1; i <= mull; i++) {
      const x = x0 + (w * i) / (mull + 1);
      b(x - 0.035, x + 0.035, y0, y1);
    }
    if (trans) b(x0, x1, y0 + H * trans - 0.025, y0 + H * trans + 0.025, z1 - 0.01);
    if (sill) this.bar(sill, f, x0 - 0.07, x1 + 0.07, y0 - 0.07, y0, -0.05, 0.075);
    if (hood) {
      this.bar(sill, f, x0 - 0.12, x1 + 0.12, y1 + 0.04, y1 + 0.17, 0, 0.05);
      this.bar(sill, f, x0 - 0.2, x1 + 0.2, y1 + 0.17, y1 + 0.23, 0, 0.13);
    }
    if (shut)
      for (const s of [-1, 1]) {
        const a = s < 0 ? x0 - w / 2 - 0.02 : x1 + 0.02,
          sw = w / 2;
        this.bar('shutter', f, a, a + sw, y0, y1, 0.012, 0.045);
      }
    void S;
    void cx;
  }
  rail(f, x0, x1, y, z, h = 1, m = 'iron', gap = 0.115) {
    this.bar(m, f, x0, x1, y + h - 0.035, y + h, z - 0.02, z + 0.02);
    this.bar(m, f, x0, x1, y + 0.08, y + 0.105, z - 0.012, z + 0.012);
    const n = Math.max(1, Math.round((x1 - x0) / gap));
    for (let i = 0; i <= n; i++) {
      const x = lerp(x0, x1, i / n);
      this.bar(m, f, x - 0.007, x + 0.007, y + (i % n ? 0.1 : 0), y + h - 0.03, z - 0.007, z + 0.007);
    }
  }
  // European town house. Local space: front faces +z, centred on x and z. Needs materials wall*, trim, roof, frame, pane, shutter, door, iron, awning, lite.
  townhouse({
    w = 9,
    d = 9,
    floors = 4,
    wall = 'wallA',
    seed = 1,
    shop = 0,
    hip = 0,
    lo = 0,
    shut,
    gh = 3.7,
    fh = 3.05,
    roofH,
    sides = 1,
  }) {
    const B = this.B,
      r = rng(seed * 131 + 7),
      H = gh + (floors - 1) * fh + 0.5,
      n = Math.max(2, Math.round(w / 2.7)),
      cell = w / n,
      bw = Math.min(1.15, cell * 0.46),
      wh = 1.75,
      id = Math.floor(r() * 900),
      F = [
        { o: [-w / 2, 0, d / 2], t: [1, 0], W: w },
        { o: [w / 2, 0, -d / 2], t: [-1, 0], W: w },
        { o: [w / 2, 0, d / 2], t: [0, -1], W: d },
        { o: [-w / 2, 0, -d / 2], t: [0, 1], W: d },
      ],
      hood = r() < 0.5,
      sh = shut ?? r() < 0.6,
      balc = r() < 0.6 ? 1 + r.int(floors - 1) : -1;
    F.forEach((f, k) => {
      const side = k > 1,
        nn = side ? Math.max(1, Math.round(d / 3.6)) : n,
        c = f.W / nn,
        holes = [],
        win = [];
      if (!side || sides)
        for (let j = side && !lo ? 0 : 1; j < floors; j++)
          for (let i = 0; i < nn; i++) {
            if (side && r() < 0.2) continue;
            const cx = (i + 0.5) * c,
              yb = j ? gh + (j - 1) * fh + 0.85 : 1.05,
              y0 = k === 0 && j === balc ? yb - 0.77 : yb,
              H1 = yb + wh,
              h = { x0: cx - bw / 2, x1: cx + bw / 2, y0, y1: H1, v0: k === 0 && j === balc ? 0.02 : 0.28 };
            holes.push(h);
            win.push([h, [id + k * 31 + i, 20 + j]]);
          }
      const ground = [];
      if (k === 0) {
        const di = r.int(n);
        for (let i = 0; i < n; i++) {
          const cx = (i + 0.5) * c;
          if (i === di) ground.push([{ x0: cx - 0.62, x1: cx + 0.62, y0: 0, y1: 2.75, d: 0.32 }, 'door']);
          else if (shop) ground.push([{ x0: cx - c * 0.42, x1: cx + c * 0.42, y0: 0.45, y1: 2.85, v0: 0.15 }, 'shop', i]);
          else ground.push([{ x0: cx - bw / 2, x1: cx + bw / 2, y0: 1.05, y1: 2.85, v0: 0.33 }, 'win', i]);
        }
      }
      if (!lo) for (const g of ground) holes.push(g[0]);
      if (lo) {
        this.rect(wall, f, 0, f.W, 0, H);
        for (const [h, q] of win) {
          const hw = bw / 2 / 3;
          this.rect(
            'pane',
            f,
            h.x0,
            h.x1,
            h.y0,
            h.y1,
            0.02,
            [
              [q[0] + 0.5 - hw, q[1] + 0.28],
              [q[0] + 0.5 + hw, q[1] + 0.28],
              [q[0] + 0.5 + hw, q[1] + 0.86],
              [q[0] + 0.5 - hw, q[1] + 0.86],
            ],
            [hw, 1, 1]
          );
        }
        return;
      }
      this.face(wall, f, f.W, H, holes, { depth: 0.2 });
      for (const [h, q] of win)
        this.window(f, h, q, 0, {
          shut: sh && !side && h.y0 > gh + 0.5 && bw * 2.1 < c,
          hood: hood && !side,
          trans: h.v0 < 0.1 ? 0.78 : 0.7,
        });
      for (const [h, kind, i] of ground) {
        if (kind === 'door') {
          this.bar('door', f, h.x0, h.x1, 0, 2.2, -0.32, -0.26);
          this.window(f, { ...h, y0: 2.2, v0: 0.7 }, [id + 7, 3], 0, { d: 0.29, sill: 0, trans: 0, mull: 0 });
          for (const [a, b] of [
            [0.1, 0.56],
            [0.68, 1.14],
          ])
            for (const [y0, y1] of [
              [0.2, 0.95],
              [1.05, 2.05],
            ])
              this.bar('door', f, h.x0 + a, h.x0 + b, y0, y1, -0.262, -0.235);
          this.bar('brass', f, h.x1 - 0.16, h.x1 - 0.1, 0.98, 1.12, -0.24, -0.17);
          this.bar('trim', f, h.x0 - 0.16, h.x0, 0, 2.95, 0, 0.06);
          this.bar('trim', f, h.x1, h.x1 + 0.16, 0, 2.95, 0, 0.06);
          this.bar('trim', f, h.x0 - 0.24, h.x1 + 0.24, 2.95, 3.12, 0, 0.16);
          this.bar('trim', f, h.x0 - 0.2, h.x1 + 0.2, -0.02, 0.12, -0.3, 0.36);
          this.bar('iron', f, h.x1 + 0.22, h.x1 + 0.3, 2.2, 2.5, 0, 0.16);
          this.bar('lite', f, h.x1 + 0.19, h.x1 + 0.33, 2.12, 2.36, 0.1, 0.24);
        } else if (kind === 'shop') {
          this.window(f, h, [id + 50 + i, 5], 0, { frame: 'door', sill: 'door', mull: 1, trans: 0.8, d: 0.1 });
          this.bar('door', f, h.x0 - 0.1, h.x1 + 0.1, 0.08, 0.45, 0, 0.05);
          this.bar('door', f, h.x0 - 0.12, h.x1 + 0.12, 2.85, 3.3, 0, 0.09);
          const a = this.at(f, h.x0 - 0.1, 2.9, 0.08),
            L = h.x1 - h.x0 + 0.2;
          B.sheet(
            'awning',
            10,
            4,
            (u, v) => {
              const p = this.at(f, h.x0 - 0.1 + L * u, 2.88 - 0.55 * v - 0.05 * Math.sin(v * 3.1), 0.08 + 1.15 * v);
              return [...p, [1, 1, 1], L * u, v * 1.3];
            },
            { flip: true }
          );
          void a;
        } else this.window(f, h, [id + 60 + i, 6], 0, { hood });
      }
      if (k === 0 && balc > 0) {
        const y = gh + (balc - 1) * fh,
          a = 0.5 * c - bw,
          b = f.W - a;
        this.bar('trim', f, a, b, y - 0.13, y + 0.02, 0, 0.82, { b: 0.01, flat: 0 });
        this.rail(f, a, b, y + 0.02, 0.78);
        for (const x of [a, b])
          for (let z = 0.1; z < 0.78; z += 0.115) this.bar('iron', f, x - 0.007, x + 0.007, y + 0.1, y + 0.99, z - 0.007, z + 0.007);
        for (const x of [a, b]) this.bar('iron', f, x - 0.02, x + 0.02, y + 0.985, y + 1.02, 0, 0.8);
        for (let i = 0; i < 3; i++) {
          const x = lerp(a + 0.3, b - 0.3, i / 2);
          this.bar('trim', f, x - 0.09, x + 0.09, y - 0.42, y - 0.13, 0, 0.5);
        }
      }
      this.bar('trim', f, -0.03, f.W + 0.03, 0, 0.55, -0.02, 0.045);
      if (!side) {
        this.bar('trim', f, -0.05, f.W + 0.05, gh - 0.22, gh - 0.02, 0, 0.07);
        this.bar('trim', f, -0.06, f.W + 0.06, H - 0.3, H - 0.16, 0, 0.12);
        this.bar('trim', f, -0.1, f.W + 0.1, H - 0.16, H, 0, 0.3);
        if (r() < 0.5)
          for (let i = 0; i < f.W / 0.42; i++) this.bar('trim', f, i * 0.42 + 0.1, i * 0.42 + 0.24, H - 0.42, H - 0.3, 0, 0.13);
      }
    });
    // roof
    const rh = roofH ?? r.range(2.6, 4.2),
      ov = 0.38,
      x0 = -w / 2,
      x1 = w / 2,
      zf = d / 2 + ov,
      L = Math.hypot(zf, rh),
      sl = lo ? 1 : 1;
    for (const s of [1, -1]) {
      const hx = hip ? Math.min(w * 0.32, 3) : 0,
        nn = [0, zf / L, (s * rh) / L],
        a = [x0 - (hip ? ov : 0), H, s * zf],
        b = [x1 + (hip ? ov : 0), H, s * zf],
        c = [x1 - hx, H + rh, 0],
        e = [x0 + hx, H + rh, 0],
        U = [
          [a[0], 0],
          [b[0], 0],
          [c[0], L],
          [e[0], L],
        ];
      s > 0 ? this.quad('roof', a, b, c, e, nn, U) : this.quad('roof', b, a, e, c, nn, [U[1], U[0], U[3], U[2]]);
      if (!hip) {
        const X = s > 0 ? x1 : x0,
          k = this.B.mesher(wall),
          T = this.B.T,
          q = k.p.length / 3;
        _n.set(s, 0, 0).transformDirection(T);
        for (const p of [
          [X, H, (s * d) / 2],
          [X, H, (-s * d) / 2],
          [X, H + rh * 0.97, 0],
        ]) {
          _p.set(...p).applyMatrix4(T);
          k.v(_p.x, _p.y, _p.z, _n.x, _n.y, _n.z, p[2], p[1], [1, 1, 1]);
        }
        k.i.push(q, q + 1, q + 2);
      } else {
        const X = s * (w / 2 + ov),
          q = this.B.mesher('roof'),
          T = this.B.T,
          k = q.p.length / 3,
          l2 = Math.hypot(hx + ov, rh);
        _n.set((s * rh) / l2, (hx + ov) / l2, 0).transformDirection(T);
        for (const [p, u] of [
          [
            [X, H, s * zf],
            [-zf, 0],
          ],
          [
            [X, H, -s * zf],
            [zf, 0],
          ],
          [
            [s * (w / 2 - hx), H + rh, 0],
            [0, l2],
          ],
        ]) {
          _p.set(...p).applyMatrix4(T);
          q.v(_p.x, _p.y, _p.z, _n.x, _n.y, _n.z, u[0], u[1], [1, 1, 1]);
        }
        q.i.push(k, k + 1, k + 2);
      }
      if (!lo)
        B.tube(
          'iron',
          [
            [x0, H - 0.02, s * (zf + 0.03)],
            [x1, H - 0.02, s * (zf + 0.03)],
          ],
          0.07,
          7,
          { cap: false }
        );
    }
    if (!lo) {
      B.tube(
        'ridge',
        [
          [x0 + (hip ? 2.4 : 0), H + rh + 0.02, 0],
          [x1 - (hip ? 2.4 : 0), H + rh + 0.02, 0],
        ],
        0.11,
        8
      );
      for (const s of [-1, 1])
        B.tube(
          'iron',
          [
            [s * (w / 2 - 0.12), H - 0.1, d / 2 + 0.1],
            [s * (w / 2 - 0.12), 0.2, d / 2 + 0.1],
          ],
          0.045,
          7,
          { cap: false }
        );
      const nd = r() < 0.75 ? Math.max(1, n - 1) : 0;
      for (let i = 0; i < nd; i++) {
        const x = lerp(-w / 2 + 1.6, w / 2 - 1.6, nd > 1 ? i / (nd - 1) : 0.5),
          z = d / 2 - 0.55,
          zb = z - (1.7 * zf) / rh,
          f = { o: [x - 0.62, H + 0.45, z], t: [1, 0] };
        this.window({ o: f.o, t: f.t }, { x0: 0.14, x1: 1.1, y0: 0.15, y1: 1.35 }, [id + 80 + i, 9], 0, {
          d: -0.02,
          sill: 'trim',
          trans: 0,
        });
        this.bar(wall, f, 0, 0.14, 0, 1.55, -0.3, 0);
        this.bar(wall, f, 1.1, 1.24, 0, 1.55, -0.3, 0);
        this.bar(wall, f, 0, 1.24, 1.35, 1.55, -0.3, 0);
        this.bar(wall, f, 0, 1.24, 0, 0.15, -0.3, 0);
        const dz = -(zf / rh) * 1.6 - 0.2;
        B.box(wall, x - 0.6, H + 1.2, z + dz / 2, 0.05, 1.5, -dz, { b: 0, flat: 1 });
        B.box(wall, x + 0.6, H + 1.2, z + dz / 2, 0.05, 1.5, -dz, { b: 0, flat: 1 });
        for (const s of [-1, 1])
          B.box('roof', x + s * 0.36, H + 2.16, z + dz / 2 + 0.1, 0.84, 0.06, -dz + 0.4, { rz: -s * 0.52, b: 0, flat: 1 });
        void zb;
      }
      for (let i = 0; i < 1 + r.int(2); i++) {
        const x = r.range(-w / 2 + 1, w / 2 - 1),
          z = r() < 0.5 ? -d * 0.18 : d * 0.1,
          y = H + rh * (1 - Math.abs(z) / zf);
        B.box('brick', x, y + 0.5, z, 0.95, 2.4, 0.55, { b: 0.01 });
        B.box('trim', x, y + 1.74, z, 1.08, 0.1, 0.68, { b: 0.01 });
        for (const s of [-1, 1])
          B.tube(
            'ridge',
            [
              [x + s * 0.24, y + 1.78, z],
              [x + s * 0.24, y + 2.15, z],
            ],
            0.1,
            9
          );
      }
    } else {
      B.box('brick', w * 0.2, H + rh * 0.8, 0, 0.9, 2.4, 0.6, { b: 0, flat: 1 });
    }
    B.col(0, H / 2, 0, w, H, d);
    return H + rh;
  }
}
// Curved deck following a frame function M(s) → Matrix4 (x right, y up, −z forward).
export function deck(B, M, L, { w = 4.4, step = 0.8, th = 0.35, pave = 'pave', kerb = 'trim', under = 'under' } = {}) {
  const n = Math.ceil(L / step),
    v = V3(),
    P = (s, x, y) => {
      v.set(x, y, 0).applyMatrix4(M(s));
      return [v.x, v.y, v.z];
    };
  const strip = (m, a, b, flip, k = 1) =>
    B.sheet(
      m,
      n,
      k,
      (u, t) => {
        const s = u * L;
        return [...P(s, lerp(a[0], b[0], t), lerp(a[1], b[1], t)), [1, 1, 1], s, lerp(a[2] ?? a[0] + a[1], b[2] ?? b[0] + b[1], t)];
      },
      { flip }
    );
  const h = w / 2;
  strip(pave, [-h, 0], [h, 0], false, 6);
  strip(under, [-h - 0.2, -th], [h + 0.2, -th], true, 2);
  for (const s of [-1, 1]) {
    const o = s > 0;
    strip(kerb, [s * (h + 0.2), -th], [s * (h + 0.2), 0.14], !o);
    strip(kerb, [s * (h - 0.16), 0.14], [s * (h + 0.2), 0.14], !o);
    strip(kerb, [s * (h - 0.16), 0], [s * (h - 0.16), 0.14], o);
  }
}
