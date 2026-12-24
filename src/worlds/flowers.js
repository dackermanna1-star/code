// The giant flower garden: a meadow where you are three centimetres tall.
import { THREE, V3, rng, mat4, texture, clamp, lerp, fbm2, damp } from '../engine/core.js';
import { World } from '../engine/world.js';
import { makeMaterial } from '../engine/materials.js';
import { Sky } from '../engine/sky.js';
import { Heightfield, terrain, water, Scatter, speciesLods, impostor, boxOf, particles } from '../engine/nature.js';
import { Mesher, curve, butterflies, CAUSTIC, underwater } from '../engine/flora.js';
import { flower, bloomMats, blade, dewMat } from '../engine/bloom.js';
import { swimmer, loft, fin, bez } from '../engine/sealife.js';
import { hotspot } from '../engine/build.js';
import { Item } from '../engine/items.js';

const LV = -0.8,
  px = z => 5 * Math.sin(-z * 0.07) * clamp(-z / 12, 0, 1),
  zc = x => -38 + 5 * Math.sin(x * 0.06 + 1),
  POOL = [-27, -41, 11.5],
  sm = (a, b, x) => {
    const k = clamp((x - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };
const SOIL = `float pathD(vec2 p){ return abs(p.x-5.*sin(-p.y*.07)*clamp(-p.y/12.,0.,1.)); }
vec2 H(vec2 p){ float r = length(p-vec2(0.,-45.)); float pd = max(pathD(p), max(p.y-3.,0.)+max(-p.y-100.,0.)); float path = 1.-smoothstep(1.3,3.6,pd); float h = .5+fb(p*.05,4)*3.4+fb(p*.34+3.,3)*.8; h = .5*(h+sqrt(h*h+.3))-.25; h = mix(h, fb(p*.03,3)*1.1+fb(p*.9,3)*.13+.08, path); h = mix(h, .02, exp(-dot(p,p)*.10)); float sd = abs(p.y+38.-5.*sin(p.x*.06+1.)); float ch = 1.-smoothstep(1.5,5.2,sd+fb(p*.3,3)*2.); float pl = 1.-smoothstep(.62,1.05,length(p-vec2(-27.,-41.))/11.5+fb(p*.2,3)*.3); float w = max(ch,pl); h = mix(h, -2.05-.9*pl+fb(p*.5,3)*.5, w); h += smoothstep(120.,420.,r)*(9.+20.*fb(p*.008,4)); return vec2(h, w); }`;

export async function create(ctx) {
  const w = new World('garden', { near: 0.06, far: 5000, aoRadius: 0.55, aoK: 1.0, bloom: 0.05, floorY: -30, speed: 1, slopeLimit: 1.3 });
  w.E0 = 0.22;
  w.expo = { min: 0.05, max: 1.5, bias: 1.25 };
  w.grade = { sat: 1.12, con: 1.24, vig: 0.2, tint: [1, 1, 1] };
  w.ambient = [0.62, 0.78, 0.62];
  w.u.uWind.value.set(0.8, 0.5, 0.42, 0);
  w.fog([0.8, 0.98, 0.92], [2.6, 2.1, 1.1], 0.0022, 0.035, 0);
  w.sky = await Sky.create(w, 'garden', {
    rot: 3.4,
    sunE: [22, 19, 13.8],
    sunEl: 0.74,
    ground: [0.16, 0.24, 0.06],
    gain: 0.95,
    fogFall: '8.',
  });
  w.sunLight({ near: 19, far: 95, size: 2048, depth: 220, radius: 2.4 });
  w.vol = { col: [0.9, 0.82, 0.5], den: 0.001, max: 60, g: 0.62 };
  const hf = (w.hf = new Heightfield(w, { size: 900, res: 1024, glsl: SOIL })),
    G = (x, z) => hf.at(x, z),
    T = (n, s) => ({ value: texture(`tex/${n}`, { srgb: s, owner: w }) });
  terrain(
    w,
    hf,
    {
      c: 'tex/brown_mud_leaves_01_c.webp',
      n: 'tex/brown_mud_leaves_01_n.jpg',
      tint: [0.115, 0.08, 0.05],
      s: 3.4,
      r: [0.4, 0.5],
      ns: 0,
      spec: 0.4,
      u: {
        tR: T('rocky_terrain_02_c.webp', 1),
        tRn: T('rocky_terrain_02_n.jpg'),
        tM: T('leafy_grass_c.webp', 1),
        tMn: T('leafy_grass_n.jpg'),
      },
      pars: `uniform sampler2D tR, tRn, tM, tMn; ${CAUSTIC} float moss, wet, D; float pathD(vec2 p){ return abs(p.x-5.*sin(-p.y*.07)*clamp(-p.y/12.,0.,1.)); }`,
      frag: {
        albedo: `vec2 p = vWP.xz; D = length(cameraPosition-vWP); vec3 a = uTint*uAvg*mix(vec3(1.), tc.rgb/uAvg, .9), g = texture2D(tR,p*.62).rgb; float n1 = fbm(p*.24), pd = pathD(p); a = mix(a, g*vec3(.40,.31,.23), smoothstep(.42,.60,n1+.25*(1.-smoothstep(1.,3.,pd)))*.85); float crumb = vn(p*9.)*.6+vn(p*23.)*.4; a *= .62+.75*crumb; moss = smoothstep(.50,.62, fbm(p*.17+7.)+.22*smoothstep(1.4,4.,pd)-.06); vec3 mo = texture2D(tM,p*1.3).rgb; { float m1 = vn(p*17.), m2 = vn(p*41.); mo = mix(vec3(.045,.062,.014), vec3(.115,.165,.028), m1*.55+m2*.45)*(.5+1.6*dot(mo,vec3(.4)))*(.65+.7*vn(p*1.9)); } a = mix(a, mo, moss); wet = smoothstep(${(LV + 0.55).toFixed(2)},${(LV - 0.05).toFixed(2)},vWP.y); a *= mix(1.,.42,wet); if (vWP.y < ${LV.toFixed(2)}) { float dp = ${LV.toFixed(2)}-vWP.y; a = mix(a, vec3(.12,.11,.055), .4)*exp(-dp*vec3(.75,.30,.42))*2.0; emit_ += uSunE*a*caus(p*1.3,uTime)*.22*smoothstep(0.,.4,dp); } alb = a; rgh = mix(.88,.30,wet);`,
        normal: `{ float f1 = 1.-smoothstep(5.,34.,D); vec2 g = ((tn.xy*2.-1.)*.9+(texture2D(tRn,p*.62).xy*2.-1.)*.9)*f1; float e = .035; float c0 = vn(p*9.)*.6+vn(p*23.)*.4, cx = vn((p+vec2(e,0.))*9.)*.6+vn((p+vec2(e,0.))*23.)*.4, cy = vn((p+vec2(0.,e))*9.)*.6+vn((p+vec2(0.,e))*23.)*.4; g += vec2(cx-c0,cy-c0)/e*-.10*(1.-smoothstep(3.,16.,D)); { float a0 = vn(p*17.)+.5*vn(p*41.), ax = vn((p+vec2(e,0.))*17.)+.5*vn((p+vec2(e,0.))*41.), ay = vn((p+vec2(0.,e))*17.)+.5*vn((p+vec2(0.,e))*41.); g = mix(g, ((texture2D(tMn,p*1.3).xy*2.-1.)*1.2+vec2(ax-a0,ay-a0)/e*-.055)*f1, moss); } vec3 nn = normalize(tN+vec3(g.x,0.,g.y)); normal = normalize((viewMatrix*vec4(nn,0.)).xyz); }`,
      },
    },
    { levels: 8, step: 0.17, n: 96 }
  );
  water(w, hf, {
    level: LV,
    amp: 0.012,
    deep: [0.03, 0.055, 0.03],
    shallow: [0.1, 0.13, 0.055],
    absorb: [0.75, 0.38, 0.5],
    rough: 0.03,
    extent: 320,
    dir: [1, 0.2],
    shoreDepth: 0.12,
    swash: 0,
    foam: 0,
    flow: [0.25, 0],
  });
  w.updaters.push(
    underwater(w, (x, z) => (hf.mask(x, z) > 0.2 ? LV : null), { col: [0.05, 0.09, 0.035], den: 0.16, scat: [0.3, 0.4, 0.1] })
  );

  const env = garden(w, hf, G);
  await bugs(w, ctx, G);
  const steps = props(w, ctx, G),
    dan = dandelion(w, ctx, G);
  await w.doorway(ctx.doors.get('garden'), mat4(0, G(0, 0) + 0.02, 0, 0));
  await env;
  particles(w, {
    count: 900,
    range: 14,
    size: 0.012,
    fall: [0.18, 0.02, 0.08],
    sway: 0.7,
    col: [1.0, 0.8, 0.28],
    alpha: 0.7,
    twinkle: 1,
    lit: 1,
    kill: '',
  });
  w.ground = (x, z, y) => {
    let h = G(x, z);
    const b = steps(x, z, y);
    return b != null && b > h && b < y + 0.55 ? b : h;
  };
  w.water = (x, z) => (hf.mask(x, z) > 0.25 ? LV : null);
  w.surface = (x, z, y) => (steps(x, z, y + 0.3) != null ? 'wood' : fbm2(x * 0.17 + 7, z * 0.17) > 0.5 ? 'grass' : 'leaves');
  w.objectSurface = () => 'leaves';
  w.clampPlayer = p => {
    const dx = p.x,
      dz = p.z + 45,
      r = Math.hypot(dx, dz);
    if (r > 118) {
      p.x = (dx * 118) / r;
      p.z = (dz * 118) / r - 45;
    }
  };
  w.loops = [
    { id: 'brook', type: 'stream', p: [px(-38), LV, -38], vol: 0.8, r: 40 },
    { id: 'brook2', type: 'stream', p: [24, LV, zc(24)], vol: 0.6, r: 34 },
  ];
  void dan;
  w.envAt = V3(0, 2, -6);
  w.envRes = 128;
  w.aud = { bed: 'flowers', level: () => 1, room: () => [0.25, 0.3] };
  w.shake = (x, z) => pollen(w, V3(x, G(x, z), z));
  return w;
}

// ---- planting -----------------------------------------------------------------------------------------------------------
async function garden(w, hf, G) {
  const S = new Scatter(w, { cell: 17 }),
    R = rng(404),
    taken = [],
    ok = (x, z, m) => {
      const pd = Math.abs(x - px(z));
      if (z < 4 && z > -100 && pd < 2.3 + m) return 0;
      if (hf.mask(x, z) > 0.12) return 0;
      if (Math.hypot(x, z) < 5 + m) return 0;
      if (Math.hypot(x - DAN[0], z - DAN[1]) < 5.5 + m) return 0;
      if (Math.hypot(x - CAP[0], z - CAP[1]) < 4.4 + m || (x > -17 && x < -3 && z > -30 && z < -19)) return 0;
      for (const t of taken) if ((t[0] - x) ** 2 + (t[1] - z) ** 2 < (t[2] + m) ** 2) return 0;
      return 1;
    };
  const spec = [
    [
      'daisy',
      { H: 9.5, R: 2.5, c0: [0.8, 0.25, 0.02], c1: [0.92, 0.46, 0.03], dc0: [0.1, 0.03, 0.02], dc1: [0.55, 0.22, 0.03], leaves: 4 },
      [
        [1, 1, 1],
        [1, 0.62, 0.5],
        [1.0, 1.2, 1.1],
      ],
      22,
      0.5,
    ],
    [
      'daisy',
      { H: 7.5, R: 2.2, rings: [[30, 1, 0.16]], W: 0.12, c0: [0.86, 0.86, 0.82], c1: [0.92, 0.92, 0.9], leaves: 3, heads: 2, droop: 0.35 },
      [
        [1, 1, 1],
        [1, 0.97, 0.9],
      ],
      24,
      0.45,
    ],
    [
      'poppy',
      { H: 8.2, R: 2.7, c0: [0.3, 0.015, 0.01], c1: [0.8, 0.045, 0.015], leaves: 3, tilt: 0.28, leafW: 0.3 },
      [
        [1, 1, 1],
        [1.05, 1.9, 0.9],
      ],
      24,
      0.5,
    ],
    [
      'tulip',
      { H: 8.8, R: 2.9, c0: [0.85, 0.62, 0.12], c1: [0.62, 0.035, 0.1], leaves: 3, leafL: 6.2, leafW: 0.26, tilt: 0.1, stem: 0.13 },
      [
        [1, 1, 1],
        [0.75, 0.55, 2.0],
      ],
      22,
      0.5,
    ],
    [
      'camellia',
      { H: 6.8, R: 2.1, c0: [0.84, 0.3, 0.38], c1: [0.92, 0.6, 0.62], leaves: 5, leafL: 2.8, leafW: 0.6, tilt: 0.5 },
      [
        [1, 1, 1],
        [1.0, 1.35, 1.0],
      ],
      20,
      0.5,
    ],
    [
      'allium',
      { H: 11, R: 1.9, c0: [0.3, 0.1, 0.42], c1: [0.46, 0.2, 0.66], leaves: 3, leafL: 4.5, leafW: 0.13, tilt: 0.05 },
      [
        [1, 1, 1],
        [0.75, 0.9, 1.25],
      ],
      20,
      0.5,
    ],
    [
      'bells',
      { H: 6.8, R: 1.05, n: 9, c0: [0.16, 0.14, 0.55], c1: [0.34, 0.32, 0.82], leaves: 4, leafL: 5, leafW: 0.22, stem: 0.085 },
      [
        [1, 1, 1],
        [1.5, 0.85, 1.05],
      ],
      20,
      0.4,
    ],
  ];
  const key = [
    [0, 5.5, -10, 0],
    [1, -5, -8.5, 0.4],
    [6, -4.4, -14.5, 0],
    [6, 8.2, -16, 2.6],
    [2, 7, -21.5, 1],
    [4, 1.0, -29.5, 2],
    [3, 9.6, -29, 0],
    [5, -5.6, -33.5, 0],
    [2, 9.5, -46.5, 1],
    [3, -7.2, -47.5, 0],
    [0, -6.2, -56, 2],
    [4, 1.4, -66, 1],
    [5, 5, -7.2, 0],
    [1, 12, -9, 2],
    [2, -10.5, -10.5, 1],
    [3, -10, -4.5, 1],
    [4, 9, -3, 0],
  ];
  key.forEach(k => taken.push([k[1], k[2], 1.6]));
  for (let i = 0; i < spec.length; i++) {
    const [kind, o, pal, cnt, wind] = spec[i],
      m = bloomMats(w, pal, { wind: (0.055 / wind) * 0.5, stripe: kind === 'tulip' ? 0 : 0 }),
      pr = f => [
        { geo: f.petal, mat: m.petal },
        { geo: f.disc, mat: m.disc },
        { geo: f.green, mat: m.green },
        ...(f.dew ? [{ geo: f.dew, mat: m.dew }] : []),
      ];
    for (let v = 0; v < 2; v++) {
      const a = flower(kind, i * 5 + v * 3 + 1, { ...o, q: 0 }),
        b = flower(kind, i * 5 + v * 3 + 1, { ...o, q: 1 }),
        L = [],
        imp = impostor(
          w,
          [
            { geo: b.petal, mat: m.petal, vc: 1, col: pal[0] },
            { geo: b.disc, mat: m.disc, vc: 1 },
            { geo: b.green, mat: m.green, vc: 1, col: [0.3, 0.36, 0.17] },
          ],
          { box: boxOf([{ geo: b.petal }, { geo: b.green }]), size: 160, trans: 0.5, flex: 0.1 }
        );
      const add = (x, z, ry, s) => {
        L.push(mat4(x, G(x, z) - 0.05, z, ry, s));
        w.col.cyl(x, G(x, z) + 3, z, 0.2 * s, 4);
      };
      key.forEach((k, j) => {
        if (k[0] === i && j % 2 === v) add(k[1], k[2], k[3], 1);
      });
      for (let t = 0; t < 4000 && L.length < cnt / 2 + 6; t++) {
        const a2 = R() * 6.283,
          r = 8 + Math.pow(R(), 0.6) * 88,
          x = Math.cos(a2) * r,
          z = -45 + Math.sin(a2) * r;
        if (!ok(x, z, 1.4)) continue;
        taken.push([x, z, 1.6]);
        add(x, z, R() * 6.28, R.range(0.7, 1.2));
      }
      const far = [];
      for (let t = 0; t < 6000 && far.length < 150; t++) {
        const a2 = R() * 6.283,
          r = 80 + R() * 250,
          x = Math.cos(a2) * r,
          z = -45 + Math.sin(a2) * r;
        if (hf.mask(x, z) > 0.1 || fbm2(x * 0.02 + i * 3.7, z * 0.02, 2) < 0.46) continue;
        far.push(mat4(x, G(x, z), z, R() * 6.28, R.range(0.8, 1.4)));
      }
      S.add(
        [
          { prims: pr(a), dist: 11 },
          { prims: pr(b), dist: 46 },
          { prims: [imp], dist: 380, cast: false },
        ],
        L.concat(far),
        { h: 12 }
      );
    }
  }
  // grass like bamboo, clover like parasols
  const gm = c =>
      makeMaterial(w, {
        two: true,
        vc: 1,
        tint: c,
        r: [0, 0.45],
        foliage: 1,
        trans: 0.85,
        spec: 0.5,
        wind: 'leaf',
        flex: 0.1,
        frag: {
          albedo:
            'alb *= .74+.34*abs(sin(vU.x*13.))*.6+.22*fbm(vec2(vU.x*3.,vU.y*9.)+vRnd*20.); alb = mix(alb, vec3(.34,.27,.09), smoothstep(.86,1.,vU.y)*step(.5,vRnd)*.7);',
          normal: 'normal = normalize(normal + (viewMatrix*vec4(cos(vU.x*13.)*.22,0.,0.,0.)).xyz);',
        },
      }),
    g1 = gm([0.2, 0.3, 0.055]),
    g2 = gm([0.26, 0.31, 0.1]);
  const tuft = (seed, q, hh, n) => {
      const r = rng(seed),
        M = new Mesher();
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + r(),
          d = r() * 0.7,
          e0 = r.range(1.2, 1.52),
          L = hh * r.range(0.55, 1.1),
          k = r.range(0.8, 1.2),
          dr = r.range(0.5, 1.5);
        blade(M, {
          o: [Math.cos(a) * d, -0.1, Math.sin(a) * d],
          az: a,
          L,
          W: r.range(0.1, 0.19),
          n: q ? 5 : 14,
          m: q ? 1 : 4,
          el: t => e0 - dr * t * t * 1.4,
          shape: t => (0.6 + 0.4 * sm(0, 0.2, t)) * (1 - t ** 2.2 * 0.97),
          fold: 0.42,
          c0: [0.55 * k, 0.62 * k, 0.5 * k],
          c1: [1.05 * k, 1.08 * k, 0.9 * k],
          id: i,
        });
      }
      return M.geo();
    },
    spots = (n, r0, r1, m, need) => {
      const L = [];
      for (let i = 0; i < n * 14 && L.length < n; i++) {
        const a = R() * 6.283,
          r = r0 + Math.pow(R(), 0.7) * (r1 - r0),
          x = Math.cos(a) * r,
          z = -45 + Math.sin(a) * r,
          pd = Math.abs(x - px(z));
        if (
          (z < 4 && z > -100 && pd < 1.9 + m) ||
          hf.mask(x, z) > need ||
          Math.hypot(x, z) < 3.4 ||
          Math.hypot(x - CAP[0], z - CAP[1]) < 3.6 ||
          Math.hypot(x - DAN[0], z - DAN[1]) < 3
        )
          continue;
        L.push(mat4(x, G(x, z) - 0.06, z, R() * 6.28, R.range(0.65, 1.25)));
      }
      return L;
    };
  for (const [sd, hh, n, cnt, m] of [
    [1, 7.5, 13, 330, g1],
    [2, 5.0, 16, 420, g2],
    [3, 10.5, 9, 200, g1],
  ]) {
    const lo = tuft(sd, 1, hh, n),
      imp = impostor(w, [{ geo: lo, mat: m, vc: 1, col: m === g1 ? [0.2, 0.3, 0.055] : [0.26, 0.31, 0.1] }], {
        box: boxOf([{ geo: lo }]),
        size: 128,
        trans: 0.7,
        flex: 0.1,
      });
    S.add(
      [
        { prims: [{ geo: tuft(sd, 0, hh, n), mat: m }], dist: 12 },
        { prims: [{ geo: lo, mat: m }], dist: 52 },
        { prims: [imp], dist: 330, cast: false },
      ],
      spots(cnt, 6, 110, 0.5, 0.35).concat(spots(cnt, 100, 330, 0, 0.2)),
      { h: 11 }
    );
  }
  const clover = (seed, q) => {
      const r = rng(seed),
        M = new Mesher(),
        P = [];
      for (let i = 0; i < 5; i++) {
        const a = i * 1.35 + r(),
          d = r.range(0.2, 1.1),
          h = r.range(1.0, 2.7),
          c = curve(t => V3(Math.cos(a) * d * t, h * t - 0.1, Math.sin(a) * d * t), q ? 4 : 9);
        M.tube(c, () => 0.035, q ? 4 : 8, { tint: [0.8, 0.75, 0.5], tint2: [0.7, 0.9, 0.5] });
        const e = c[c.length - 1];
        for (let j = 0; j < 3; j++)
          blade(M, {
            o: [e.x, e.y, e.z],
            az: a + j * 2.094,
            L: h * 0.42,
            W: h * 0.24,
            n: q ? 4 : 10,
            m: q ? 2 : 8,
            el: t => 0.25 - 0.5 * t,
            shape: t => Math.pow(Math.sin(Math.PI * Math.min(0.97, t * 0.74 + 0.05)), 0.7),
            fold: 0.22,
            notch: 0.35,
            c0: [0.55, 0.75, 0.5],
            c1: [0.62, 0.85, 0.5],
            id: i * 3 + j,
            pts: P,
          });
      }
      if (q) return { g: M.geo() };
      const N = new Mesher(),
        sp = new THREE.SphereGeometry(1, 12, 8),
        A = sp.attributes;
      for (let i = 0; i < 22; i++) {
        const p = r.pick(P),
          s = r.range(0.018, 0.06),
          b = N.p.length / 3;
        for (let j = 0; j < A.position.count; j++)
          N.v(
            p[0] + A.position.getX(j) * s,
            p[1] + s * 0.8 + A.position.getY(j) * s * 0.85,
            p[2] + A.position.getZ(j) * s,
            A.normal.getX(j),
            A.normal.getY(j),
            A.normal.getZ(j),
            0,
            0,
            [1, 1, 1]
          );
        for (let j = 0; j < sp.index.count; j++) N.i.push(sp.index.getX(j) + b);
      }
      return { g: M.geo(), d: N.geo() };
    },
    cm = makeMaterial(w, {
      two: true,
      vc: 1,
      tint: [0.085, 0.2, 0.04],
      r: [0, 0.5],
      foliage: 1,
      trans: 0.7,
      spec: 0.45,
      wind: 'leaf',
      flex: 0.12,
      frag: {
        albedo:
          '{ float x_ = abs(mod(vU.x+1.,4.)-1.); float v_ = smoothstep(.07,.0,abs(vU.y-.50+x_*.30)-.03)*step(vU.x,900.); alb *= .75+.4*fbm(vU*vec2(4.,7.)); alb = mix(alb, vec3(.42,.52,.30), v_*.55*step(.02,vU.y)); alb *= 1.-.25*smoothstep(.05,.0,x_); }',
      },
    });
  for (const sd of [5, 9]) {
    const a = clover(sd, 0),
      b = clover(sd, 1);
    S.add(
      [
        {
          prims: [
            { geo: a.g, mat: cm },
            { geo: a.d, mat: dewMat(w) },
          ],
          dist: 12,
        },
        { prims: [{ geo: b.g, mat: cm }], dist: 58 },
      ],
      spots(240, 5, 95, 0.05, 0.15),
      { h: 3 }
    );
  }
  // moss sprigs, soil crumbs, fallen petals: the ground at your new scale
  {
    const mossG = (seed, q) => {
        const r = rng(seed),
          M = new Mesher();
        for (let i = 0; i < (q ? 5 : 9); i++) {
          const a = r() * 6.28,
            d = Math.sqrt(r()) * 0.3,
            h = r.range(0.1, 0.26),
            x = Math.cos(a) * d,
            z = Math.sin(a) * d,
            lx = r.range(-0.05, 0.05),
            lz = r.range(-0.05, 0.05);
          for (let j = 0; j < (q ? 7 : 16); j++) {
            const t = j / (q ? 7 : 16),
              b = j * 2.4;
            blade(M, {
              o: [x + lx * t, h * t - 0.02, z + lz * t],
              az: b,
              L: 0.085 * (1.1 - 0.5 * t),
              W: 0.017,
              n: 2,
              m: 1,
              el: k => 0.35 + 0.8 * t - 0.4 * k,
              shape: k => 1 - k * k * 0.9,
              c0: [0.5, 0.55, 0.4],
              c1: [1.1, 1.1, 0.8],
            });
          }
        }
        return M.geo();
      },
      mm = makeMaterial(w, {
        two: true,
        vc: 1,
        tint: [0.13, 0.19, 0.035],
        r: [0, 0.6],
        foliage: 1,
        trans: 0.8,
        frag: { albedo: 'alb *= .7+.6*vRnd;' },
      }),
      L = [];
    for (let i = 0; i < 90000 && L.length < 13000; i++) {
      const z = 6 - R() * 108,
        x = px(z) + (R() - 0.5) * (R() < 0.65 ? 13 : 46),
        pd = Math.abs(x - px(z));
      if (hf.mask(x, z) > 0.3 || Math.hypot(x, z) < 1.4 || pd < 1.5 + R() * 1.2) continue;
      L.push(mat4(x, G(x, z), z, R() * 6.28, R.range(0.7, 1.7)));
    }
    for (const k of [0, 1])
      S.add(
        [
          { prims: [{ geo: mossG(3 + k, 0), mat: mm }], dist: 5.5, cast: true },
          { prims: [{ geo: mossG(3 + k, 1), mat: mm }], dist: 24, cast: false },
        ],
        L.filter((_, i) => (i & 1) === k),
        { h: 0.3, cell: 9 }
      );
    const cr = (seed, d) => {
        const g = new THREE.IcosahedronGeometry(1, d),
          P = g.attributes.position,
          v = V3(),
          r = rng(seed),
          o = [r() * 9, r() * 9];
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i).normalize();
          const k =
            1 + 0.5 * (fbm2(v.x * 1.7 + o[0] + v.y, v.z * 1.7 + o[1]) - 0.5) + 0.3 * (fbm2(v.y * 4 + o[1], v.x * 4 + v.z * 3) - 0.5);
          P.setXYZ(i, v.x * k, v.y * k * 0.75, v.z * k);
        }
        g.computeVertexNormals();
        return g;
      },
      cs = [
        [
          makeMaterial(w, {
            c: 'tex/brown_mud_leaves_01_c.webp',
            n: 'tex/brown_mud_leaves_01_n.jpg',
            tint: [0.1, 0.068, 0.042],
            s: 0.8,
            tri: 1,
            r: [0.4, 0.55],
          }),
          5200,
          0.03,
          0.13,
        ],
        [
          makeMaterial(w, {
            c: 'tex/rocky_terrain_02_c.webp',
            n: 'tex/rocky_terrain_02_n.jpg',
            tint: [0.34, 0.29, 0.23],
            s: 0.7,
            tri: 1,
            r: [0.6, 0.2],
            frag: { albedo: 'alb *= .5+.9*vRnd;' },
          }),
          1500,
          0.04,
          0.17,
        ],
      ];
    cs.forEach(([m, n, a0, a1], k) => {
      const Q = [],
        g = cr(k + 1, 2),
        g0 = cr(k + 1, 1);
      for (let i = 0; i < n * 5 && Q.length < n; i++) {
        const z = 4 - R() * 104,
          x = px(z) + (R() - 0.5) * (R() < 0.7 ? 7 : 30);
        if (Math.hypot(x, z) < 1.1 || hf.mask(x, z) > 0.7) continue;
        const s = a0 + (a1 - a0) * R() ** 3;
        Q.push(mat4(x, G(x, z) + s * 0.25, z, R() * 6.28, s, R() * 6, R() * 6));
      }
      S.add(
        [
          { prims: [{ geo: g, mat: m }], dist: 5 },
          { prims: [{ geo: g0, mat: m }], dist: 26, cast: false },
        ],
        Q,
        { h: 0.1, cell: 10 }
      );
    });
    const pm = bloomMats(w, [[1, 1, 1]], { wind: 0.001 }).petal;
    [
      [
        [0.92, 0.92, 0.9],
        [0.86, 0.86, 0.82],
      ],
      [
        [0.8, 0.045, 0.015],
        [0.3, 0.015, 0.01],
      ],
      [
        [0.92, 0.46, 0.03],
        [0.8, 0.25, 0.02],
      ],
      [
        [0.92, 0.6, 0.62],
        [0.84, 0.3, 0.38],
      ],
    ].forEach(([c1, c0], k) => {
      const M = new Mesher();
      blade(M, {
        o: [-0.8, 0.02, 0],
        L: 1.7,
        W: k & 1 ? 0.85 : 0.28,
        n: 14,
        m: 10,
        el: t => 0.5 - 1.1 * t,
        cup: 0.35,
        ruf: 0.2,
        k: 6,
        ph: k,
        c0,
        c1,
        id: k,
      });
      const Q = [];
      for (let i = 0; i < 400 && Q.length < 16; i++) {
        const z = -4 - R() * 92,
          x = px(z) + (R() - 0.5) * 20;
        if (hf.mask(x, z) > 0.1 || Math.abs(x - px(z)) < 0.7) continue;
        Q.push(mat4(x, G(x, z) + 0.05, z, R() * 6.28, R.range(0.8, 1.3), (R() - 0.5) * 0.5, (R() - 0.5) * 0.5));
      }
      S.add([{ prims: [{ geo: M.geo(), mat: pm }], dist: 60 }], Q, { h: 0.3 });
    });
  }
  // real scans, forty times life size
  for (const [n, v, cnt, s0, s1, dist, h, lods] of [
    ['moss_01', 0, 0, 1, 1, 1, 1],
    ['fern_02', 0, 34, 9, 15, 60, 0.5],
    ['celandine_01', 0, 40, 22, 34, 60, 0.3],
    ['calathea_orbifolia_01', 0, 16, 13, 19, 60, 0.5],
    ['nettle_plant', 0, 26, 50, 76, 60, 0.14],
  ]) {
    if (!cnt) continue;
    const L = [];
    for (let i = 0; i < 3000 && L.length < cnt; i++) {
      const a = R() * 6.283,
        r = 12 + Math.pow(R(), 0.7) * 76,
        x = Math.cos(a) * r,
        z = -45 + Math.sin(a) * r;
      if (!ok(x, z, 1.8)) continue;
      taken.push([x, z, 1.5]);
      L.push(mat4(x, G(x, z) - 0.1, z, R() * 6.28, R.range(s0, s1)));
    }
    S.add(
      await speciesLods(w, n, {
        v,
        x: info => ({ foliage: 1, trans: 0.7, two: true, wind: 'leaf', flex: 0.1, spec: 0.5, r: [0.4, 0.4], ...(info.op ? {} : {}) }),
        key: 'big',
        lods: [''],
        dists: [dist],
      }),
      L,
      { h }
    );
    void lods;
  }
  for (const [n, cnt, s0, s1, sk, h] of [
    ['stone_01', 30, 1.2, 4.2, 0.2, 1],
    ['rock_07', 26, 3, 8, 0.06, 0.3],
    ['boulder_01', 9, 0.7, 1.4, 0.3, 1.6],
  ]) {
    const L = [];
    for (let i = 0; i < 2600 && L.length < cnt; i++) {
      const a = R() * 6.283,
        r = 8 + Math.sqrt(R()) * 82,
        x = Math.cos(a) * r,
        z = -45 + Math.sin(a) * r;
      const near = hf.mask(x, z) > 0.05 && hf.mask(x, z) < 0.8 && Math.abs(x - px(z)) > 3;
      if (!near && (R() < 0.6 || !ok(x, z, 1.2))) continue;
      const s = R.range(s0, s1);
      L.push(mat4(x, G(x, z) - sk * s * 0.5, z, R() * 6.28, s, (R() - 0.5) * 0.4));
      w.col.cyl(x, G(x, z) + h * s * 0.2, z, h * s * 0.45, h * s * 0.5);
    }
    S.add(
      await speciesLods(w, n, {
        x: {
          frag: {
            albedo:
              '{ float up = inverseTransformDirection(Ng, viewMatrix).y; alb = mix(alb*vec3(.85,.80,.72), vec3(.075,.12,.02)*(.5+vn(vWP.xz*9.)), smoothstep(.45,.75,up+.6*(fbm(vWP.xz*1.4)-.5))*.85); }',
          },
        },
        key: 'mossy',
        dists: [20, 90],
      }),
      L,
      { h: 1.6 }
    );
  }
}

// ---- insects --------------------------------------------------------------------------------------------------------------
async function bugs(w, ctx, G) {
  // honey bees: the wings are a second mesh on the same path
  const B = new Mesher();
  loft(B, {
    hp: [0.03, 0.12, 0.13, 0.1, 0.17, 0.19, 0.1, 0.16, 0.2, 0.19, 0.13, 0.03],
    wp: [0.03, 0.13, 0.14, 0.1, 0.17, 0.19, 0.1, 0.15, 0.19, 0.18, 0.12, 0.02],
    n: 44,
    sides: 18,
  });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = 0.16 - i * 0.1;
      B.tube(
        [
          V3(s * 0.12, -0.1, z),
          V3(s * 0.24, -0.13, z - 0.04),
          V3(s * 0.26, -0.26, z - 0.1 - i * 0.05),
          V3(s * 0.24, -0.34, z - 0.16 - i * 0.07),
        ],
        t => 0.022 * (1 - 0.6 * t),
        6,
        { tint: [0.05, 0.035, 0.02], uv: 0 }
      );
    }
    B.tube([V3(s * 0.04, 0.06, 0.47), V3(s * 0.09, 0.14, 0.56), V3(s * 0.11, 0.1, 0.68)], () => 0.011, 5, {
      tint: [0.05, 0.04, 0.03],
      uv: 0,
    });
  }
  const W = new Mesher();
  for (const s of [-1, 1]) {
    fin(
      W,
      bez([s * 0.06, 0.16, 0.16], [s * 0.4, 0.17, 0.22], [s * 0.74, 0.17, 0.02]),
      bez([s * 0.06, 0.16, 0.06], [s * 0.3, 0.17, -0.14], [s * 0.72, 0.17, -0.06]),
      8,
      3
    );
    fin(
      W,
      bez([s * 0.06, 0.15, 0.04], [s * 0.26, 0.16, 0.0], [s * 0.44, 0.16, -0.14]),
      bez([s * 0.06, 0.15, -0.03], [s * 0.18, 0.16, -0.16], [s * 0.42, 0.16, -0.2]),
      6,
      2
    );
  }
  const wing =
      'if (abs(q.x) > .055) { float a_ = sin(uTime*170.+aB.x*50.)*.9; float x_ = abs(q.x)-.05; q.x = sign(q.x)*(.05+x_*cos(a_)); q.y += x_*sin(a_); }',
    bg = B.geo(),
    wg = W.geo();
  for (const [n, c, r, ph, sp] of [
    [3, [3, 7.5, -12], [7, 1.6, 6], 0.3, 2.6],
    [3, [2, 6.8, -28], [9, 1.8, 7], 2.0, 2.8],
    [3, [4, 7.6, -52], [10, 2, 9], 4.1, 2.6],
    [2, [0, 2.6, -20], [3.5, 0.5, 9], 1.1, 1.7],
  ]) {
    const o = { n, c, r, ph, speed: sp, spread: [6.28, 3, 2.4], size: 0.95, vary: 0.25, wob: 0.6 };
    swimmer(w, bg, {
      ...o,
      deform: 'q.y += sin(uTime*6.+aB.x*40.)*.02;',
      cast: true,
      frag: {
        albedo: `{ vec2 u = vU; vec3 c; float n = vn(vec2(u.x*210.,u.y*60.+vWP.x)); if (u.x < .001) c = vec3(.03,.022,.016); else if (u.x < .20) { c = vec3(.055,.04,.028); vec2 e = (u-vec2(.10,.05))*vec2(1.,.075); c = mix(c, vec3(.012,.008,.008), smoothstep(.052,.046,length(e))); } else if (u.x < .52) c = mix(vec3(.30,.17,.045), vec3(.52,.34,.11), n); else { float b = smoothstep(-.2,.35,sin((u.x-.52)*62.)); c = mix(vec3(.045,.030,.018), mix(vec3(.52,.27,.04),vec3(.62,.38,.10),n), b); } alb = c; rgh = u.x < .2 ? .35 : .72; }`,
        normal:
          '{ float k_ = step(.2,vU.x)*step(vU.x,.98); vec2 q = vec2(vU.x*150.,vU.y*46.); normal = normalize(normal+(viewMatrix*vec4(vn(q)-.5,vn(q+5.)-.5,vn(q+11.)-.5,0.)).xyz*.9*k_); }',
      },
    });
    swimmer(w, wg, {
      ...o,
      deform: wing,
      mat: { glass: 1, transparent: true, op: 0.16, tint: [0.75, 0.7, 0.55], spec: 1.4, r: [0, 0.15] },
      frag: { albedo: 'alb *= .5+.5*step(.06,abs(fract(vU.x*5.+vU.y*2.)-.5));' },
    });
  }
  butterflies(w, { n: 9, range: 26, size: 0.95, y: [3, 9], flap: 4, kinds: ['monarch', 'morpho', 'swallow'] });
  // ants on the path: one file out, one file home
  {
    const M = new Mesher(),
      el = (x, y, z, a, b, c, col) => {
        const g = new THREE.SphereGeometry(1, 12, 9),
          P = g.attributes.position,
          N = g.attributes.normal,
          k = M.p.length / 3;
        for (let i = 0; i < P.count; i++) {
          const n = V3(N.getX(i) / a, N.getY(i) / b, N.getZ(i) / c).normalize();
          M.v(x + P.getX(i) * a, y + P.getY(i) * b, z + P.getZ(i) * c, n.x, n.y, n.z, 0, 0, col);
        }
        for (let i = 0; i < g.index.count; i++) M.i.push(g.index.getX(i) + k);
      };
    const c = [1, 0.7, 0.55];
    el(0, 0.15, 0.17, 0.055, 0.05, 0.065, c);
    el(0, 0.155, 0.05, 0.038, 0.042, 0.075, c);
    el(0, 0.16, -0.04, 0.015, 0.02, 0.02, c);
    el(0, 0.17, -0.15, 0.062, 0.058, 0.095, [0.6, 0.4, 0.35]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const z = 0.09 - i * 0.045,
          a = [0.5, 0, -0.6][i];
        M.tube(
          [V3(s * 0.03, 0.14, z), V3(s * 0.11, 0.2, z + a * 0.09), V3(s * 0.17, 0.08, z + a * 0.16), V3(s * 0.21, 0, z + a * 0.22)],
          () => 0.006,
          5,
          { tint: c }
        );
      }
      M.tube([V3(s * 0.02, 0.18, 0.22), V3(s * 0.05, 0.23, 0.27), V3(s * 0.06, 0.18, 0.36)], () => 0.004, 4, { tint: c });
      el(s * 0.042, 0.165, 0.19, 0.011, 0.015, 0.017, [0.1, 0.1, 0.1]);
    }
    const n = 30,
      im = new THREE.InstancedMesh(M.geo(), makeMaterial(w, { vc: 1, tint: [0.07, 0.025, 0.014], r: [0, 0.3] }), n);
    im.frustumCulled = false;
    im.castShadow = true;
    im.receiveShadow = true;
    w.scene.add(im);
    const m = new THREE.Matrix4(),
      q = V3(),
      q2 = V3();
    w.updaters.push((dt, t) => {
      for (let i = 0; i < n; i++) {
        const dir = i & 1 ? 1 : -1,
          s = (((i * 1.63 + dir * t * 0.42) % 48) + 48) % 48,
          z = -9 - s * 0.52,
          pt = (o, z) => {
            const x = px(z) + dir * 0.22 + 1.0 + 0.12 * Math.sin(z * 1.7 + i);
            return o.set(x, G(x, z) + 0.01 + 0.008 * Math.abs(Math.sin(t * 18 + i)), z);
          };
        pt(q, z);
        pt(q2, z - dir * 0.1);
        m.lookAt(q2, q, V3(0, 1, 0)).setPosition(q);
        im.setMatrixAt(i, m);
      }
      im.instanceMatrix.needsUpdate = true;
    });
    hotspot(
      w,
      [px(-16) + 1, G(px(-16) + 1, -16) + 0.1, -16],
      [0.5, 0.25, 1.4],
      'Look at the ants',
      g => g.ui.say('They are carrying crumbs of croissant. You recognise the plate.'),
      { reach: 2.6 }
    );
  }
  // ladybirds
  {
    const M = new Mesher(),
      dome = (s, a) => {
        const rows = [];
        for (let i = 0; i <= 14; i++) {
          const p = (i / 14) * 1.5708,
            r = [];
          for (let j = 0; j <= 14; j++) {
            const t = s > 0 ? (j / 14) * 3.1416 : 3.1416 + (j / 14) * 3.1416,
              x = Math.sin(p) * Math.sin(t) * 0.36,
              y = Math.cos(p) * 0.3 + 0.1,
              z = Math.sin(p) * Math.cos(t) * 0.44;
            r.push([x, y, z, x, z, [1, 1, 1]]);
          }
          rows.push(r);
        }
        M.strip(rows);
        void a;
      };
    dome(1);
    dome(-1);
    const D = new Mesher(),
      ball = (x, y, z, a, b, c, col) => {
        const g = new THREE.SphereGeometry(1, 16, 10),
          P = g.attributes.position,
          k = D.p.length / 3;
        for (let i = 0; i < P.count; i++)
          D.v(x + P.getX(i) * a, y + P.getY(i) * b, z + P.getZ(i) * c, P.getX(i), P.getY(i), P.getZ(i), 0, 0, col);
        for (let i = 0; i < g.index.count; i++) D.i.push(g.index.getX(i) + k);
      };
    ball(0, 0.16, 0.4, 0.22, 0.15, 0.13, [1, 1, 1]);
    ball(0, 0.14, 0.52, 0.13, 0.1, 0.09, [1, 1, 1]);
    ball(0, 0.1, 0, 0.33, 0.06, 0.42, [1, 1, 1]);
    for (const s of [-1, 1]) {
      ball(s * 0.13, 0.2, 0.46, 0.05, 0.05, 0.05, [20, 20, 19]);
      for (let i = 0; i < 3; i++)
        D.tube([V3(s * 0.25, 0.09, 0.24 - i * 0.24), V3(s * 0.42, 0.1, 0.27 - i * 0.27), V3(s * 0.48, 0, 0.3 - i * 0.31)], () => 0.018, 6, {
          tint: [1, 1, 1],
        });
      D.tube([V3(s * 0.05, 0.18, 0.58), V3(s * 0.12, 0.2, 0.68)], () => 0.01, 5, { tint: [1, 1, 1] });
    }
    const red = makeMaterial(w, {
        vc: 1,
        tint: [0.5, 0.022, 0.01],
        r: [0, 0.12],
        spec: 1.3,
        frag: {
          albedo:
            '{ vec2 q = vec2(abs(vU.x),vU.y); float d = min(min(length(q-vec2(.16,.18))-.065,length(q-vec2(.22,-.06))-.07),min(length(q-vec2(.12,-.24))-.06,length(vU-vec2(0.,.30))-.07)); alb = mix(vec3(.012), alb*(.9+.2*vn(vU*30.)), smoothstep(-.006,.006,d)); alb *= smoothstep(.002,.008,abs(vU.x)); }',
        },
      }),
      blk = makeMaterial(w, { vc: 1, tint: [0.014, 0.013, 0.013], r: [0, 0.25] });
    const rg = M.geo(),
      bk = D.geo();
    for (const [x, y, z, R, s] of [
      [CAP[0], CAP[2] + 0.02, CAP[1], 1.5, 1.0],
      [px(-24) + 1.2, null, -24, 0.8, 0.85],
      [px(-70), null, -70, 1.2, 1],
    ]) {
      const g = new THREE.Group();
      for (const [a, b] of [
        [rg, red],
        [bk, blk],
      ]) {
        const m = new THREE.Mesh(a, b);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
      }
      g.scale.setScalar(s);
      w.add(g, true);
      const S = { a: 0, up: 0, fly: 0, p: V3(x, y ?? 0, z) };
      w.updaters.push(dt => {
        S.a += dt * (S.fly ? 1.6 : 0.16);
        S.up = damp(S.up, S.fly > 0 ? 7 : 0, 0.8, dt);
        if (S.fly > 0) S.fly -= dt;
        const r2 = R * (1 + S.up * 0.35),
          X = x + Math.cos(S.a) * r2,
          Z = z + Math.sin(S.a) * r2,
          Y = (y ?? G(X, Z)) + S.up;
        S.p.set(X, Y + 0.2, Z);
        g.position.set(X, Y, Z);
        g.rotation.y = -S.a;
        g.rotation.z = S.up > 0.1 ? 0.25 : 0;
      });
      const i = hotspot(
        w,
        [0, 0, 0],
        [0.5, 0.4, 0.5],
        'Touch the ladybird',
        gm => {
          S.fly = 7;
          gm.audio.play('rustle', S.p);
        },
        { reach: 2.8 }
      );
      const h0 = i.hit;
      void h0;
      i.hit = (o, d) => {
        const q = S.p.clone().sub(o),
          t = q.dot(d);
        return t > 0 && q.addScaledVector(d, -t).length() < 0.5 ? t : 1e9;
      };
    }
  }
}

// ---- the things you climb, cross and hold -----------------------------------------------------------------------------------
const DAN = [px(-60) + 9.5, -60],
  CAP = [-9.5, -22, 3.9];
function props(w, ctx, G) {
  const M = new Mesher(),
    bark = makeMaterial(w, {
      c: 'tex/bark_brown_02_c.webp',
      n: 'tex/bark_brown_02_n.jpg',
      tint: [0.17, 0.125, 0.085],
      s: 1.2,
      r: [0.9, 0.1],
      ns: 1.4,
      vc: 1,
      two: true,
      frag: {
        albedo:
          '{ float up = inverseTransformDirection(Ng, viewMatrix).y; alb = mix(alb, vec3(.075,.125,.02)*(.5+vn(vWP.xz*9.)), smoothstep(.5,.85,up+.7*(fbm(vWP.xz*1.1)-.5))*.9); }',
      },
    });
  // three twigs across the brook
  const B0 = [px(-27.4), -27.4],
    bd = [px(-39.6) - B0[0], -12.2],
    bl = Math.hypot(...bd);
  for (let i = 0; i < 3; i++) {
    const o = (i - 1) * 0.66;
    M.tube(
      curve(
        t =>
          V3(
            B0[0] + bd[0] * t - (bd[1] / bl) * -o + 0.1 * Math.sin(t * 5 + i),
            -0.17 + 0.44 * Math.sin(t * 3.14) - 0.02 * i,
            B0[1] + bd[1] * t - (bd[0] / bl) * o
          ),
        22
      ),
      t => 0.36 + 0.03 * Math.sin(t * 23 + i),
      16,
      { uv: 2, cap: true, bump: (a, t) => 1 + 0.06 * Math.sin(a * 5 + t * 30) + 0.05 * Math.sin(a * 3 - t * 17) }
    );
  }
  const deckY = (x, z) => {
    const X = x - B0[0],
      Z = z - B0[1],
      t = (X * bd[0] + Z * bd[1]) / bl / bl,
      l = Math.abs(X * bd[1] - Z * bd[0]) / bl;
    return t < 0 || t > 1 || l > 1.12 ? null : 0.17 + 0.44 * Math.sin(t * 3.14);
  };
  // a fallen branch leaning on the big mushroom
  const A = [px(-24) - 1.9, -26.5],
    y0 = G(...A) - 0.1,
    E = [CAP[0] + 1.4, CAP[1] - 1.0],
    dir = [E[0] - A[0], E[1] - A[1]],
    LL = Math.hypot(...dir),
    ry = Math.atan2(dir[0], dir[1]);
  M.tube(
    curve(t => V3(lerp(A[0], E[0], t * 1.12 - 0.06), lerp(y0, CAP[2], t * 1.12 - 0.06) - 0.62, lerp(A[1], E[1], t * 1.12 - 0.06)), 24),
    t => 0.72 - 0.14 * t,
    20,
    { uv: 4, cap: true, bump: (a, t) => 1 + 0.05 * Math.sin(a * 6 + t * 24) }
  );
  for (const [t, s] of [
    [0.3, 1],
    [0.6, -1],
    [0.82, 1],
  ]) {
    const p = V3(lerp(A[0], E[0], t), lerp(y0, CAP[2], t) - 0.6, lerp(A[1], E[1], t)),
      n = V3(dir[1], 0, -dir[0]).normalize().multiplyScalar(s);
    M.tube(
      curve(
        k =>
          p
            .clone()
            .addScaledVector(n, k * 2.4)
            .add(V3(0, k * 1.7 + 0.3 * k * k, 0)),
        7
      ),
      k => 0.16 * (1 - k * 0.8),
      9,
      { uv: 1, cap: true }
    );
  }
  w.mesh(M.geo(), bark, { cast: true });
  const ramp = (x, z) => {
    const dx = x - A[0],
      dz = z - A[1],
      s = (dx * dir[0] + dz * dir[1]) / LL,
      l = Math.abs(dx * dir[1] - dz * dir[0]) / LL;
    return s < -0.5 || s > LL + 0.3 || l > 0.62 ? null : lerp(y0, CAP[2], clamp(s / LL, 0, 1));
  };
  // mushrooms
  const cap = makeMaterial(w, {
      vc: 1,
      tint: [1, 1, 1],
      r: [0, 0.38],
      spec: 0.8,
      foliage: 1,
      trans: 0.12,
      pars: 'float spots(vec2 p){ vec2 i = floor(p); float m = 0.; for (int y=-1;y<2;y++) for (int x=-1;x<2;x++) { vec2 c = i+vec2(float(x),float(y)); vec2 h_ = h22(c); m = max(m, smoothstep(.02,-.03,length(p-c-.2-.6*h_)-(.07+.24*h_.x*h_.y+.10*h_.y))); } return m; }',
      frag: {
        albedo:
          '{ float s_ = vn(vWP.xz*2.6+vWP.y); float wart = spots(vWP.xz*2.1+vn(vWP.xz*7.)*.13); alb *= .75+.4*s_; alb = mix(alb, vec3(.72,.66,.52), wart*step(vU.y,.52)*step(.02,vU.y)*step(1.5,vTintC.x*10.)); rgh = mix(rgh,.85,wart); }',
      },
    }),
    gill = makeMaterial(w, { vc: 1, two: true, tint: [0.66, 0.58, 0.44], r: [0, 0.8], foliage: 1, trans: 0.4 }),
    stalk = makeMaterial(w, {
      vc: 1,
      tint: [0.62, 0.55, 0.42],
      r: [0, 0.75],
      frag: { albedo: 'alb *= .72+.4*fbm(vec2(vU.x*46.,vU.y*1.6)); alb = mix(alb, vec3(.12,.08,.05), smoothstep(.5,.0,vU.y)*.5);' },
    }),
    C = new Mesher(),
    Gm = new Mesher(),
    S = new Mesher(),
    shroom = (x, z, top, R, tint, seed) => {
      const y = G(x, z),
        h = top - y,
        lx = 0.18 * Math.sin(seed) * h * 0.3,
        lz = 0.18 * Math.cos(seed) * h * 0.3;
      S.tube(
        curve(t => V3(x + lx * (t * t - 1), y - 0.3 + (h + 0.1) * t, z + lz * (t * t - 1)), 14),
        t => R * (0.24 + 0.1 * (1 - t) ** 3 + 0.03 * t),
        22,
        { uv: 1, vs: 1, bump: (a, t) => 1 + 0.04 * Math.sin(a * 7 + t * 5) }
      );
      const prof = [],
        rows = [];
      for (let i = 0; i <= 18; i++) {
        const t = i / 18,
          a = t * 1.92;
        prof.push([Math.sin(Math.min(a, 1.5708)) * (a > 1.5708 ? 1 - (a - 1.5708) * 0.16 : 1), Math.cos(a) * 0.46]);
      }
      for (const [r, yy] of prof) {
        const row = [],
          t = rows.length / 18;
        for (let j = 0; j <= 48; j++) {
          const an = (j / 48) * 6.2832,
            k = 1 + 0.03 * Math.sin(an * 5 + seed) + 0.02 * Math.sin(an * 11);
          row.push([
            x + Math.cos(an) * r * R * k,
            top - 0.46 * R + yy * R * (1 - 0.1 * (1 - r) ** 2) + 0.02 * R * Math.sin(an * 3 + seed),
            z + Math.sin(an) * r * R * k,
            j / 6,
            t,
            tint,
          ]);
        }
        rows.push(row);
      }
      C.strip(rows, false);
      const yb = top - 0.52 * R,
        NG = R > 1.4 ? 260 : 130;
      Gm.strip(
        [0.2, 0.97].map(k =>
          Array.from({ length: 49 }, (_, j) => [
            x + Math.cos((j / 48) * 6.2832) * R * k,
            yb + 0.085 * R,
            z + Math.sin((j / 48) * 6.2832) * R * k,
            k,
            0,
            [0.55, 0.48, 0.36],
          ])
        )
      );
      for (let j = 0; j < NG; j++) {
        const an = (j / NG) * 6.2832,
          c = Math.cos(an),
          s2 = Math.sin(an),
          r0 = R * 0.26,
          r1 = R * 0.955;
        Gm.strip(
          [0, 0.5, 1].map(t => {
            const r = lerp(r0, r1, t),
              d = R * 0.2 * Math.sin(Math.PI * (0.12 + t * 0.8));
            return [
              [x + c * r, yb + 0.1 * R, z + s2 * r, t, 0, [1, 1, 1]],
              [x + c * r, yb + 0.1 * R - d, z + s2 * r, t, 1, [0.75, 0.7, 0.6]],
            ];
          })
        );
      }
      w.col.cyl(x, y + h * 0.35, z, R * 0.3, h * 0.4);
    };
  shroom(CAP[0], CAP[1], CAP[2], 3.3, [0.62, 0.055, 0.02], 1);
  shroom(CAP[0] - 3.6, CAP[1] - 3.0, 2.5, 1.7, [0.62, 0.055, 0.02], 2.2);
  shroom(CAP[0] - 3.2, CAP[1] + 2.4, 1.7, 1.15, [0.58, 0.07, 0.022], 4);
  for (const [x, z, t, R, sd] of [
    [8, -36.5, 2.2, 1.5, 3],
    [9.7, -35.2, 1.4, 0.95, 5],
    [7.5, -34.6, 1.0, 0.7, 7],
    [-8.5, -63, 2.6, 1.9, 6],
    [-10.6, -62, 1.7, 1.2, 8],
  ])
    shroom(
      x,
      z,
      G(x, z) + t,
      R,
      [0.36, 0.2, 0.09].map(v => v * 0.4 + 0.045),
      sd
    );
  w.mesh(C.geo(), cap, { cast: true });
  w.mesh(Gm.geo(), gill, { cast: false });
  w.mesh(S.geo(), stalk, { cast: true });
  // the snail
  {
    const sx = px(-49) - 3.1,
      sz = -50,
      sy = G(sx, sz),
      Q = new Mesher(),
      K = new Mesher(),
      P = V3(sx, sy, sz);
    loft(Q, {
      hp: [0.045, 0.1, 0.13, 0.205, 0.16, 0.085, 0.035, 0.008],
      wp: [0.05, 0.1, 0.13, 0.16, 0.16, 0.13, 0.08, 0.01],
      yc: [0.17, 0.17, 0.13, 0.1, 0.08, 0.04, 0.02, 0.0],
      n: 40,
      sides: 20,
    });
    const geo = Q;
    for (const s of [-1, 1]) {
      geo.tube(
        [V3(s * 0.05, 0.2, 0.43), V3(s * 0.09, 0.33, 0.5), V3(s * 0.12, 0.42, 0.53), V3(s * 0.12, 0.445, 0.535)],
        t => 0.02 * (1 - 0.4 * t),
        10,
        { cap: true, uv: 0 }
      );
      geo.tube(
        curve(t => V3(s * 0.12, 0.428 + 0.044 * t, 0.535), 8),
        t => 0.024 * Math.sqrt(Math.max(0.01, 1 - (2 * t - 1) ** 2)),
        12,
        { uv: 0, tint: [0.25, 0.2, 0.18] }
      );
      geo.tube([V3(s * 0.04, 0.1, 0.47), V3(s * 0.07, 0.07, 0.56)], t => 0.014 * (1 - 0.3 * t), 8, { cap: true, uv: 0 });
    }
    K.tube(
      curve(t => {
        const a = t * 6.2832 * 3.4,
          r = 0.215 * Math.pow(1 - t, 1.25) + 0.004;
        return V3(-(t - 0.3) * 0.19, 0.36 + Math.sin(-a - 1.2) * r, -0.1 + Math.cos(-a - 1.2) * r);
      }, 130),
      t => (0.134 * Math.pow(1 - t, 1.18) + 0.003) * (0.55 + 0.45 * sm(0, 0.05, t)),
      22,
      { uv: 3, vs: 6, cap: true }
    );
    const body = makeMaterial(w, {
        vc: 1,
        tint: [0.3, 0.23, 0.15],
        r: [0, 0.22],
        spec: 1.2,
        foliage: 1,
        trans: 0.25,
        frag: {
          albedo: '{ vec2 q = vec2(vU.x*46.,vU.y*13.); float c = vn(q)*.6+vn(q*2.3)*.4; alb *= .72+.5*c; }',
          normal:
            '{ vec2 q = vec2(vU.x*46.,vU.y*13.); normal = normalize(normal+(viewMatrix*vec4(vn(q)-.5,vn(q+7.)-.5,vn(q+3.)-.5,0.)).xyz*.45); }',
        },
      }),
      sh = makeMaterial(w, {
        vc: 1,
        tint: [1, 1, 1],
        r: [0, 0.16],
        spec: 1.2,
        frag: {
          albedo:
            '{ float b = sin(vU.x*6.2832*1.0+.6); vec3 c = mix(vec3(.42,.24,.09), vec3(.66,.50,.26), smoothstep(-.3,.6,b)); c = mix(c, vec3(.13,.055,.025), smoothstep(.10,.04,abs(fract(vU.x*.6667)-.42))); c *= .78+.3*sin(vU.y*14.+vn(vU*vec2(3.,4.))*3.)*.4+.2*vn(vU*vec2(4.,20.)); alb = c; }',
        },
      }),
      g = new THREE.Group();
    for (const [a, b] of [
      [Q.geo(), body],
      [K.geo(), sh],
    ]) {
      const m = new THREE.Mesh(a, b);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    const sc = 4.2;
    g.scale.setScalar(sc);
    w.add(g, true);
    const st = { s: 0, hide: 0 };
    const col = w.col.cyl(sx, sy + 1, sz, 0.9, 1);
    void col;
    w.updaters.push((dt, t) => {
      st.hide = Math.max(0, st.hide - dt * 0.25);
      const k = 1 - 0.5 * Math.min(1, st.hide);
      g.position.set(P.x, P.y + 0.02, P.z);
      g.rotation.set(0, 0.8 + 0.06 * Math.sin(t * 0.1), 0);
      g.scale.set(sc, sc, sc * lerp(0.86, 1, k) * (1 + 0.012 * Math.sin(t * 0.9)));
      g.updateMatrixWorld(true);
    });
    hotspot(
      w,
      [sx, sy + 1.3, sz],
      [1.0, 1.0, 1.2],
      'Knock on the shell',
      g2 => {
        st.hide = 2;
        g2.audio.play('knock', P);
        g2.ui.say('It thinks about it. Slowly.');
      },
      { reach: 3.4 }
    );
  }
  for (const [m, x, z, s, label] of [['food_apple_01', 3.2, -9, 1, 'An apple, ordinary size']]) {
    new Item({
      m,
      p: [px(z) + x - 1.6, G(px(z) + x - 1.6, z) + 0.02, z],
      s,
      label,
      onPick: g => g.ui.say('Ordinary size. It is the garden that is wrong.'),
    }).init(w);
  }
  const mk = (x, y, z, h, l, say, snd) =>
    hotspot(
      w,
      [x, y, z],
      h,
      l,
      g => {
        pollen(w, V3(x, y + 5, z));
        g.audio.play(snd || 'rustle', V3(x, y, z));
        g.ui.say(say);
      },
      { reach: 3 }
    );
  mk(5.5, 1.5, -10, [0.5, 1.4, 0.5], 'Shake the gazania', 'A cloud of pollen the size of peas.');
  mk(-4.4, 1.5, -14.5, [0.5, 1.4, 0.5], 'Brush the bluebell', 'It rings, very low.', 'chime');
  mk(7, 1.5, -21.5, [0.5, 1.4, 0.5], 'Shake the poppy', 'Black dust drifts from the anthers.');
  mk(9.6, 1.5, -29, [0.5, 1.4, 0.5], 'Tap the tulip', 'Something inside the cup hums back.', 'knock');
  mk(1.0, 1.5, -29.5, [0.5, 1.4, 0.5], 'Smell the camellia', 'Tea, and a little rain.');
  void ry;
  return (x, z, y) => {
    let h = null;
    {
      const d = deckY(x, z);
      if (d != null && y > d - 0.7) h = d;
    }
    const r = ramp(x, z);
    if (r != null && y > r - 0.7) h = Math.max(h ?? -9, r);
    const c = Math.hypot(x - CAP[0], z - CAP[1]);
    if (c < 2.9 && y > CAP[2] - 0.8) h = Math.max(h ?? -9, CAP[2] - 0.06 * c * c * 0.5);
    return h;
  };
}
const PN = 260;
function pollen(w, p) {
  if (!w._pol) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const r = rng(3),
      a = new Float32Array(PN * 4);
    for (let i = 0; i < a.length; i++) a[i] = r();
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(a, 4));
    g.instanceCount = PN;
    const u = { uP: { value: V3() }, uT0: { value: -99 } };
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...w.u, ...u },
      vertexShader:
        'attribute vec4 aB; uniform vec3 uP; uniform float uT0, uTime; varying vec2 q; varying float a; void main(){ float t = uTime-uT0; vec3 d = vec3(aB.x-.5,aB.y*.5,aB.z-.5)*3.4; vec3 c = uP+d*(1.-exp(-t*1.4))+vec3(.35*t,-.42*t*(.5+aB.w),.18*t)+.25*sin(vec3(1.,1.3,.8)*t+aB.xyz*30.); vec4 v = viewMatrix*vec4(c,1.); v.xy += position.xy*(.012+.030*aB.w); q = position.xy; a = smoothstep(0.,.15,t)*smoothstep(11.,6.,t); gl_Position = projectionMatrix*v; }',
      fragmentShader:
        'varying vec2 q; varying float a; uniform vec3 uSunE; uniform float uPre; void main(){ float r = dot(q,q); if (r > 1. || a <= 0.) discard; float l = .4+.6*max(0.,dot(vec3(q,sqrt(1.-r)),vec3(.3,.8,.5))); gl_FragColor = vec4(vec3(.92,.58,.06)*uSunE*l*.30*uPre, a); }',
    });
    const x = new THREE.Mesh(g, m);
    x.frustumCulled = false;
    x.renderOrder = 26;
    w.scene.add(x);
    w._pol = u;
  }
  w._pol.uP.value.copy(p);
  w._pol.uT0.value = w.u.uTime.value;
}

// ---- the dandelion clock -------------------------------------------------------------------------------------------------------
function dandelion(w, ctx, G) {
  const [X, Z] = DAN,
    y0 = G(X, Z),
    H = 9.6,
    R = rng(8),
    top = V3(X, y0 + H, Z),
    M = new Mesher(),
    green = bloomMats(w).green;
  M.tube(
    curve(t => V3(X + 0.25 * Math.sin(t * 3), y0 - 0.3 + (H + 0.3) * t, Z + 0.2 * Math.sin(t * 2.2) * (1 - t)), 24),
    t => 0.2 - 0.03 * t,
    18,
    { uv: 2, u0: 2000, tint: [0.72, 0.62, 0.42], tint2: [0.62, 0.74, 0.45] }
  );
  for (let i = 0; i < 11; i++) {
    const a = i * 0.571;
    blade(M, {
      o: [X + Math.cos(a) * 0.12, y0 + 0.02, Z + Math.sin(a) * 0.12],
      az: a,
      L: 4.2 + R(),
      W: 0.55,
      n: 26,
      m: 6,
      el: t => 0.85 - 1.25 * t,
      shape: t => (0.18 + 0.82 * t) * (1 - t ** 6) * (0.62 + 0.38 * Math.abs(((t * 6.5) % 1) - 0.15)),
      fold: 0.3,
      c0: [0.4, 0.62, 0.25],
      c1: [0.45, 0.72, 0.25],
      id: i,
    });
  }
  for (let i = 0; i < 16; i++) {
    const a = i * 0.3927;
    blade(M, {
      o: [top.x + Math.cos(a) * 0.2, top.y - 0.1, top.z + Math.sin(a) * 0.2],
      az: a,
      L: 0.9,
      W: 0.1,
      n: 6,
      m: 2,
      el: t => -0.3 - 1.2 * t,
      c0: [0.5, 0.7, 0.3],
      c1: [0.45, 0.6, 0.3],
      id: i,
    });
  }
  w.mesh(M.geo(), green, { cast: true });
  w.col.cyl(X, y0 + 3, Z, 0.3, 4);
  {
    const g = new THREE.SphereGeometry(0.42, 24, 16);
    const m = new THREE.Mesh(
      g,
      makeMaterial(w, { tint: [0.5, 0.47, 0.33], r: [0, 0.8], frag: { albedo: 'alb *= .6+.6*step(.4,vn(vWP.xz*24.+vWP.y*21.));' } })
    );
    m.position.copy(top);
    m.scale.y = 0.8;
    w.add(m);
  }
  const seed = (n, seg) => {
    const D = new Mesher();
    D.tube([V3(0, 0, 0), V3(0, 0.1, 0), V3(0, 0.24, 0), V3(0, 0.3, 0)], t => (t < 0.2 ? 0.008 : t < 0.8 ? 0.03 : 0.008), 7, {
      tint: [0.26, 0.17, 0.09],
    });
    D.tube([V3(0, 0.28, 0), V3(0, 1.15, 0)], () => 0.0065, 4, { tint: [0.8, 0.78, 0.68] });
    const F = new Mesher();
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996,
        e = 0.95 - 0.95 * (i / n) ** 1.2,
        L = 0.62,
        dx = Math.cos(a),
        dz = Math.sin(a),
        rows = [];
      for (let k = 0; k <= seg; k++) {
        const t = k / seg,
          r = Math.cos(e + 0.25 * t) * L * t,
          y = 1.15 + Math.sin(e + 0.25 * t) * L * t,
          q = 0.005 * (1 - 0.4 * t);
        rows.push([
          [dx * r - dz * q, y, dz * r + dx * q, 0, t, [1, 1, 1]],
          [dx * r + dz * q, y, dz * r - dx * q, 1, t, [1, 1, 1]],
        ]);
      }
      F.strip(rows);
    }
    return [D.geo(), F.geo()];
  };
  const N = 190,
    uR = { value: -1e3 },
    vert = `{ float t = uTime-uRel-vRnd*4.; if (t > 0. && uRel > 0.) { float g_ = smoothstep(38.,46.,t); vec3 dr = vec3(1.5*t+.8*sin(t*.5+vRnd*40.), 1.1*t-.012*t*t+.6*sin(t*.8+vRnd*20.), .9*t+.9*cos(t*.43+vRnd*30.))*smoothstep(0.,2.5,t); wpos.xyz = mix(wpos.xyz+dr*(1.-g_), wpos.xyz, g_); if (t < 46. && t > 34.) wpos.xyz = mix(wpos.xyz, vec3(mI[3].xyz), smoothstep(34.,37.,t)*smoothstep(46.,40.,t)); } }`,
    [sd, ft] = seed(52, 2),
    sm1 = { vc: 1, tint: [1, 1, 1], r: [0, 0.6], wind: 'leaf', flex: 0.05, u: { uRel: uR }, vpars: 'uniform float uRel;', vert };
  const mats = [
    makeMaterial(w, sm1),
    makeMaterial(w, { ...sm1, two: true, tint: [0.88, 0.88, 0.88], tcol: [1, 1, 0.98], foliage: 1, trans: 1.1 }),
  ];
  const Q = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = V3(0, 1, 0);
  [sd, ft].forEach((g, i) => {
    const im = new THREE.InstancedMesh(g, mats[i], N);
    for (let k = 0; k < N; k++) {
      const y = 1 - (1.86 * (k + 0.5)) / N,
        s = Math.sqrt(1 - y * y),
        a = k * 2.39996,
        d = V3(Math.cos(a) * s, y, Math.sin(a) * s);
      q.setFromUnitVectors(up, d);
      Q.compose(top.clone().addScaledVector(d, 0.36), q, V3(1.35, 1.35, 1.35));
      im.setMatrixAt(k, Q);
    }
    im.frustumCulled = false;
    im.castShadow = !i;
    im.receiveShadow = true;
    w.scene.add(im);
  });
  hotspot(
    w,
    [X, y0 + 1.4, Z],
    [0.7, 1.4, 0.7],
    () => (w.u.uTime.value - uR.value > 50 || uR.value < 0 ? 'Shake the dandelion' : 'It is growing back'),
    g => {
      if (uR.value > 0 && w.u.uTime.value - uR.value < 50) return;
      uR.value = w.u.uTime.value;
      g.audio.play('rustle', top);
      g.ui.say('One hundred and ninety parachutes, all at once.');
    },
    { reach: 3 }
  );
  // one seed is waiting for a passenger
  const S = new THREE.Group(),
    [a, b] = seed(110, 4),
    m1 = makeMaterial(w, { vc: 1, tint: [1, 1, 1], r: [0, 0.6] }),
    m2 = makeMaterial(w, { vc: 1, two: true, tint: [0.88, 0.88, 0.88], tcol: [1, 1, 0.98], r: [0, 0.6], foliage: 1, trans: 1.1 });
  for (const [g, m] of [
    [a, m1],
    [b, m2],
  ]) {
    const x = new THREE.Mesh(g, m);
    x.castShadow = true;
    x.receiveShadow = true;
    S.add(x);
  }
  S.scale.setScalar(2.3);
  w.add(S, true);
  const home = V3(X - 4.6, 0, Z + 3.0);
  home.y = G(home.x, home.z) + 0.1;
  const st = { p: home.clone(), v: V3(), on: 0, tilt: 0 };
  const pose = t => {
    S.position.copy(st.p);
    S.rotation.set(0.1 + 0.05 * Math.sin(t * 0.8) + st.tilt * 0.3, 0, 0.12 + 0.05 * Math.sin(t * 0.63));
    S.updateMatrixWorld(true);
  };
  w.updaters.push((dt, t) => {
    if (!st.on) {
      if (st.p.distanceTo(home) > 0.2 && ctx.player.p.distanceTo(st.p) > 14) st.p.copy(home);
    }
    pose(t);
  });
  const hs = hotspot(
    w,
    [0, 0, 0],
    [0.6, 1.6, 0.6],
    'Hold on to the seed',
    g => {
      const pl = g.player;
      st.on = 1;
      st.v.set(0, 2.2, 0);
      let T = 0,
        tw = 0;
      g.audio.play('rustle', st.p);
      g.ui.say('Look where you want to drift. Space to rise, C to sink.');
      const off = () => {
        st.on = 0;
        pl.vehicle = null;
        pl.p.set(st.p.x, Math.max(G(st.p.x, st.p.z), st.p.y), st.p.z);
        pl.v.copy(st.v);
        pl.ground = false;
      };
      pl.vehicle = {
        exitLabel: 'Let go',
        exit: off,
        drive: dt => {
          T += dt;
          const k = pl.keys,
            c = Math.cos(pl.pitch),
            f = V3(-Math.sin(pl.yaw) * c, 0, -Math.cos(pl.yaw) * c),
            sp = k.back ? 0.5 : k.fwd ? 7.5 : 4.2,
            h = st.p.y - G(st.p.x, st.p.z),
            lift = T < 3.2 ? 3.4 : k.jump ? 3.0 : k.crouch ? -3.2 : (h < 9 ? 0.5 : -0.35) + Math.sin(T * 0.5) * 0.5;
          st.v.x = damp(st.v.x, f.x * sp, 0.9, dt);
          st.v.z = damp(st.v.z, f.z * sp, 0.9, dt);
          st.v.y = damp(st.v.y, lift, 1.1, dt);
          st.p.addScaledVector(st.v, dt);
          if (st.p.y > 34) st.p.y = 34;
          const r = Math.hypot(st.p.x, st.p.z + 45);
          if (r > 112) {
            st.p.x *= 112 / r;
            st.p.z = ((st.p.z + 45) * 112) / r - 45;
          }
          st.tilt = damp(st.tilt, clamp(sp / 8, 0, 1), 1, dt);
          tw += dt;
          pl.p.set(st.p.x, st.p.y, st.p.z);
          if (T > 3 && h < 0.05) off();
        },
        camera: (cam, p) => {
          const e = new THREE.Euler(p.pitch, p.yaw, 0.03 * Math.sin(tw * 0.9), 'YXZ');
          cam.matrixWorld
            .makeRotationFromEuler(e)
            .setPosition(st.p.x + Math.sin(p.yaw) * 0.55, st.p.y + 1.25 + 0.06 * Math.sin(tw * 1.3), st.p.z + Math.cos(p.yaw) * 0.55);
        },
      };
      w.ride = st;
    },
    { reach: 3 }
  );
  hs.hit = (o, d) => {
    const q2 = st.p
        .clone()
        .add(V3(0, 1.2, 0))
        .sub(o),
      t = q2.dot(d);
    return !st.on && t > 0 && q2.addScaledVector(d, -t).length() < 0.9 ? t : 1e9;
  };
  w.dan = { uR, hs, st };
  return top;
}
