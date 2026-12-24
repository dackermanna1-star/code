// Endless rainforest. Ground, stream and trees are generated around the walker, and everything grows larger with depth.
import { THREE, V3, rng, mat4, texture, loadModel, clamp, lerp, shared } from '../engine/core.js';
import { World } from '../engine/world.js';
import { makeMaterial } from '../engine/materials.js';
import { Sky } from '../engine/sky.js';
import { Heightfield, terrain, water, Scatter, speciesLods, foliage, impostor, boxOf, particles, cascade } from '../engine/nature.js';
import { Mesher, curve, Trail, TRAIL, birds, sprays, leafCard, giant, bigleaf, bromeliad, butterflies } from '../engine/flora.js';
import { hotspot } from '../engine/build.js';
import { Item } from '../engine/items.js';

// The path and the stream share one description in JS (placement) and GLSL (ground).
const pathX = z => Math.sin(z * 0.043) * 5.5 + Math.sin(z * 0.0171) * 16;
const streamX = z => pathX(z) + 13 * Math.cos(z * 0.0212);
const FALLS = [0, 1, 2, 3, 4, 5, 6, 7].map(k => ({
  z: -(k * 148 + 52),
  h: Math.min(120, 13 + k * 15),
  w: 3.6 + k * 1.9,
  r: 5.5 + k * 1.6,
  side: Math.cos((k * 148 + 52) * 0.0212) >= 0 ? 1 : -1,
}));
const CURVES = `float pathX(float z){ return sin(z*.043)*5.5 + sin(z*.0171)*16.; } float streamX(float z){ return pathX(z) + 13.*cos(z*.0212); }`;
const GROUND = `${CURVES} vec2 H(vec2 p){
  float z = p.y, dp = abs(p.x-pathX(z)), ds = abs(p.x-streamX(z)), nz = fb(p*.09,3);
  float on = smoothstep(3.,-2.,z);
  float h = 1.0 + fb(p*.021,4)*7.*smoothstep(5.,34.,min(dp,ds)) + smoothstep(26.,120.,dp)*(9.+16.*fb(p*.0072+3.,4)) + fb(p*.17,4)*.75*smoothstep(1.2,4.,dp);
  h = max(h, .42+.2*nz);
  h = mix(h, .66+.10*nz, smoothstep(4.2,1.1,dp)*.94*on) - .13*smoothstep(1.05,.25,dp)*on;
${FALLS.map(f => `  { vec2 q = vec2((p.x-streamX(z))*${f.side.toFixed(1)}, z-(${f.z.toFixed(1)})); float n2 = fb(p*.11+${f.h.toFixed(1)},4)*3.6+fb(p*.42,3)*1.5; float c = q.x-${(f.r * 1.55).toFixed(2)}+n2+abs(q.y)*.10; float along = smoothstep(${(f.r * 4.6 + 8).toFixed(1)},${(f.r * 2.4).toFixed(1)},abs(q.y)+n2*2.); h += smoothstep(0.,${(1.6 + f.h * 0.045).toFixed(2)},c)*along*${f.h.toFixed(1)}*(.93+.14*nz) + smoothstep(0.,7.,c)*along*fb(p*.3,3)*1.2; float pool = length(vec2(q.x-${(f.r * 0.72).toFixed(2)},q.y)*vec2(1.,.85))+n2*.35; h = mix(h, -.95-.5*nz, smoothstep(${f.r.toFixed(2)},${(f.r * 0.55).toFixed(2)},pool)); }`).join('\n')}
  float bed = mix(-.62, -.17, smoothstep(3.2,.8,dp)*on); h = mix(h, bed+.16*nz, smoothstep(3.7+nz*1.4,1.5+nz,ds)*step(h,3.));
  h = mix(h, .72, exp(-dot(p,p)*.09)); return vec2(h, smoothstep(1.6,.7,dp+nz*.6)*on); }`;
// Where does the rock face stand at each height? The water hangs just in front of it.
const face = (G, f, zc, n = 24) => {
  const sx = streamX(zc),
    out = [];
  for (let i = 0; i <= n; i++) out.push(1e9);
  for (let d = f.r * 0.5; d < f.r * 3 + 9; d += 0.25)
    for (const e of [-0.5, -0.25, 0, 0.25, 0.5]) {
      const y = G(sx + f.side * d, zc + e * f.w);
      for (let i = 0; i <= n; i++) if (y >= (i / n) * f.h * 0.9 && d < out[i]) out[i] = d;
    }
  for (let i = n; i >= 0; i--) if (out[i] > 1e8) out[i] = out[i + 1] ?? f.r * 2;
  for (let i = n - 1; i >= 0; i--) out[i] = Math.min(out[i], out[i + 1]);
  return out;
};
// how much bigger things are this deep in
const grow = z => 1 + 2.2 * clamp(-z / 620, 0, 1) + 0.9 * clamp((-z - 620) / 2400, 0, 1);

export async function create(ctx) {
  const w = new World('rainforest', {
    near: 0.07,
    far: 2600,
    aoRadius: 0.6,
    aoK: 1,
    bloom: 0.05,
    floorY: -40,
    speed: 0.92,
    slopeLimit: 1.35,
  });
  w.E0 = 0.34;
  w.expo = { min: 0.05, max: 3.4, bias: 1.38 };
  w.grade = { sat: 1.14, con: 1.24, vig: 0.2, tint: [1, 1.005, 0.98] };
  w.ambient = [0.2, 0.3, 0.14];
  w.aud = { bed: 'rainforest' };
  w.u.uWind.value.set(0.7, -0.6, 0.22, 0);
  w.fog([0.2, 0.3, 0.19], [1.5, 1.45, 0.95], 0.0036, 0.022, 0);
  w.vol = { col: [1.0, 0.95, 0.72], den: 0.009, max: 46, g: 0.62 };
  w.sky = await Sky.create(w, 'forest', { rot: 1.1, sunE: [19, 17.4, 13.2], sunEl: 0.92, ground: [0.05, 0.075, 0.03], gain: 1.1 });
  w.sunLight({ near: 17, far: 90, size: 2048, depth: 220, radius: 3.2 });
  // shafts that find their way through gaps in the canopy, consistent on every surface
  w.sunGlsl =
    '{ vec2 q = vWP.xz - uSunDir.xz/uSunDir.y*vWP.y; float a = vn(q*.15+3.), b = vn(q*.85+uTime*.05), c = vn(q*2.6-uTime*.11); sunVis = max(sunVis, smoothstep(.44,.66,a)*smoothstep(.47,.60,b*.62+c*.42)); }';
  const hf = (w.hf = new Heightfield(w, { size: 460, res: 704, glsl: GROUND })),
    G = (x, z) => hf.at(x, z),
    trail = (w.trail = new Trail(w, 22));
  w.updaters.push(() => {
    if (w.player) hf.follow(w.player, 0.2);
  });

  terrain(
    w,
    hf,
    {
      outdoor: 1,
      c: 'tex/forest_leaves_02_c.webp',
      n: 'tex/forest_leaves_02_n.jpg',
      tint: [0.08, 0.056, 0.03],
      s: 1.7,
      r: [0.55, 0.42],
      ns: 0,
      spec: 0.7,
      u: {
        ...trail.u,
        tMd: { value: texture('tex/mud_forest_c.webp', { srgb: true, owner: w }) },
        tMn: { value: texture('tex/mud_forest_n.jpg', { owner: w }) },
        tMs: { value: texture('tex/mossy_rock_c.webp', { srgb: true, owner: w }) },
        tMk: { value: texture('tex/mossy_rock_n.jpg', { owner: w }) },
      },
      pars: `uniform sampler2D tMd, tMn, tMs, tMk; ${TRAIL} ${CURVES} float mudK, rockK, wetK, mossK;`,
      frag: {
        albedo: `vec2 p = vWP.xz; float D = length(cameraPosition-vWP), up = tN.y; vec3 l2 = texture2D(uCol, p.yx*.23+.3).rgb/uAvg; alb = uTint*uAvg*mix(tc.rgb/uAvg, l2, .35)*(.65+.7*vn(p*.42));
        mossK = smoothstep(.46,.66, fbm(p*.31)*.7+fbm(p*2.3)*.4)*(1.-hh.w); alb = mix(alb, vec3(.030,.052,.010)*(.45+1.2*vn(p*23.)*vn(p*7.)*2.), mossK*.85);
        mudK = smoothstep(.25,.7,hh.w+(fbm(p*1.9)-.5)*.6); vec3 md = texture2D(tMd, p*.37).rgb*.72; alb = mix(alb, md, mudK);
        rockK = smoothstep(.80,.60,up+(vn(p*.9)-.5)*.2); vec2 q = abs(tN.x) > abs(tN.z) ? vec2(p.y,vWP.y) : vec2(p.x,vWP.y); vec3 rk = texture2D(tMs, q*.21).rgb*texture2D(tMs, q*.037+.3).rgb*1.5; rk = mix(rk*vec3(.75,.78,.72), vec3(.024,.046,.009)*(.5+1.6*vn(q*9.)), smoothstep(.38,.62,fbm(q*.55)*.8+fbm(q*3.)*.35)); alb = mix(alb, rk, rockK);
        float hgt = vWP.y; wetK = max(smoothstep(.62,.05,hgt+.2*vn(p*1.3)), smoothstep(.62,.30,fbm(p*.7+3.))*mudK); float pud = smoothstep(.60,.72,fbm(p*.9+7.))*mudK*smoothstep(8.,2.,abs(hgt-.5)*20.); alb *= mix(1.,.55,wetK); rgh = mix(rgh,.42,wetK); rgh = mix(rgh,.05,pud*.9);
        if (hgt < .02) { vec3 st = texture2D(tMs, p*.33).rgb*.34; alb = mix(alb, st*vec3(.9,.95,.7), smoothstep(.02,-.25,hgt)); alb *= exp(min(hgt,0.)*vec3(1.1,.55,.7)); }
        vec2 tr = trailAt(p); alb *= 1.-.3*tr.x*mudK;`,
        normal: `{ vec2 a = mix(tn.xy, texture2D(tMn, vWP.xz*.37).xy, mudK)*2.-1.; if (rockK > .01) { vec2 q = abs(tN.x) > abs(tN.z) ? vec2(vWP.z,vWP.y) : vec2(vWP.x,vWP.y); a = mix(a, texture2D(tMk, q*.21).xy*2.-1., rockK); } float f1 = 1.-smoothstep(12.,50.,D); vec3 nn = normalize(tN + vec3(a.x,0.,a.y)*1.05*f1*(1.-.9*pud) + trailN(vWP.xz,.6)*mudK); normal = normalize((viewMatrix*vec4(nn,0.)).xyz); }`,
      },
    },
    { levels: 6, step: 0.16, n: 96 }
  );
  const wat = water(w, hf, {
    level: 0,
    amp: 0.012,
    deep: [0.006, 0.012, 0.007],
    shallow: [0.014, 0.02, 0.01],
    absorb: [0.75, 0.42, 0.62],
    rough: 0.05,
    extent: 240,
    foam: 0.45,
    shoreDepth: 0.22,
    swash: 0,
    flow: [0.05, 0.55],
    n: 120,
  });
  wat.material.uniforms.uFlow.value.set(0.05, 0.6);

  const door = ctx.doors.get('forest'),
    dy = G(0, 0) + 0.035;
  await w.doorway(door, mat4(0, dy, 0, 0));
  w.envAt = V3(1.5, 2.6, -9);
  w.envRes = 128;
  w.ground = (x, z) => G(x, z);
  w.water = (x, z) => (Math.abs(x - streamX(z)) < 5 || G(x, z) < 0 ? 0 : null);
  w.surface = (x, z, y) => (y < -0.04 ? 'water' : hf.mask(x, z) > 0.5 ? 'wetsand' : 'leaves');
  w.footprint = (p, l) => {
    if (hf.mask(p.p.x, p.p.z) > 0.35) {
      const s = l ? -0.09 : 0.09;
      trail.add(p.p.x + Math.cos(p.yaw) * s, p.p.z - Math.sin(p.yaw) * s, p.yaw, l);
    }
  };
  w.updaters.push(() => trail.update(w.player));

  // ---- plants
  const spray = await sprays(w),
    S = new Scatter(w, { cell: 16 });
  const bark = makeMaterial(w, {
    outdoor: 1,
    c: 'tex/japanese_camphor_bark_c.webp',
    n: 'tex/japanese_camphor_bark_n.jpg',
    tint: [0.15, 0.122, 0.092],
    s: 1,
    r: [0.9, 0.1],
    ns: 1.6,
    vc: 1,
    frag: {
      albedo:
        'float up_ = inverseTransformDirection(Ng, viewMatrix).y; float ms = smoothstep(.40,.66, fbm(vec2(vU.x*1.6,vU.y*.45))*.75 + fbm(vU*vec2(5.,2.))*.35 + up_*.35 + .16*exp(-max(vWP.y,0.)*.07)); alb = mix(alb, vec3(.026,.046,.009)*(.5+1.5*vn(vU*vec2(24.,16.))), ms*.88); float lc = smoothstep(.66,.74,fbm(vU*vec2(2.7,1.1)+9.)); alb = mix(alb, vec3(.19,.20,.155), lc*.55*(1.-ms));',
    },
  });
  const crown = makeMaterial(w, {
    outdoor: 1,
    c: null,
    cut: 1,
    two: true,
    foliage: 1,
    trans: 0.75,
    vc: 1,
    tint: [0.04, 0.066, 0.02],
    r: [0, 0.5],
    spec: 0.45,
    wind: 'leaf',
    flex: 1.1,
    pars: 'uniform sampler2D tSp;',
    u: { tSp: { value: spray } },
    frag: {
      albedo:
        'vec4 sp = texture2D(tSp, vU); vec3 sc = sp.rgb/max(sp.a,.05); alb = sc*sc*vec3(.62,.72,.42)*vTintC*(.8+.45*vRnd); diffuseColor.a = clamp((sp.a-.42)/max(fwidth(sp.a),1e-4)+.5,0.,1.); if (diffuseColor.a < .05) discard;',
    },
  });
  const spec = [],
    lists = () => spec.map(() => []),
    sp = (lods, h, cap, cell) => {
      S.add(lods, [], { h, cap });
      spec.push(1);
      return spec.length - 1;
    };
  const tree = (seed, o, lo, dist, cap) => {
    const pr = q => {
        const t = giant(seed, { ...o, ...q });
        return [
          { geo: t.trunk, mat: bark },
          { geo: t.leaves, mat: crown },
        ];
      },
      a = pr({}),
      b = pr(lo),
      bx = boxOf(a);
    return sp(
      [
        { prims: a, dist: dist[0] },
        { prims: b, dist: dist[1] },
      ],
      o.h * 1.1,
      cap
    );
  };
  const big = [
    [3, { h: 44, r0: 1.05, limbs: 12, subs: 6, cards: 13, strands: 16 }],
    [8, { h: 52, r0: 1.35, limbs: 13, subs: 6, cards: 13, butt: 5, strands: 22 }],
    [14, { h: 38, r0: 0.8, limbs: 10, subs: 6, cards: 12, butt: 6, crown: 0.34, strands: 12 }],
  ].map(([s, o]) => tree(s, o, { subs: 4, cards: 6, sides: 14 }, [38, 420], 90));
  const mid = [
    [21, { h: 15, r0: 0.17, limbs: 9, subs: 4, cards: 7, butt: 3, crown: 0.36, sides: 9, strands: 2, low: 0.4 }],
    [27, { h: 9, r0: 0.1, limbs: 8, subs: 4, cards: 7, butt: 3, crown: 0.42, sides: 8, strands: 0, low: 0.32 }],
  ].map(([s, o]) => tree(s, o, { subs: 2, cards: 5, sides: 5 }, [22, 130], 420));
  const leafT = await leafCard(w, 'LeafSet023'),
    leafM = (tint, tr = 0.6) => ({
      outdoor: 1,
      two: true,
      foliage: 1,
      trans: tr,
      vc: 1,
      r: [0, 0.32],
      spec: 0.7,
      wind: 'leaf',
      flex: 1.4,
      tint,
    });
  const taroM = makeMaterial(w, {
    ...leafM([0.05, 0.09, 0.02]),
    c: null,
    pars: 'uniform sampler2D tHt;',
    cut: 1,
    u: { tHt: { value: leafT } },
    frag: {
      albedo:
        'vec4 sp = texture2D(tHt, vU); vec3 sc = sp.rgb/max(sp.a,.05); alb = sc*sc*vec3(.26,.40,.20)*vTintC*(.75+.5*vRnd); diffuseColor.a = clamp((sp.a-.45)/max(fwidth(sp.a),1e-4)+.5,0.,1.); if (diffuseColor.a < .05) discard;',
    },
  });
  const blade = makeMaterial(w, {
    ...leafM([0.036, 0.08, 0.014], 0.8),
    frag: {
      albedo:
        'float x = abs(vU.x-.5)*2.; float vein = smoothstep(.75,1.,sin((vU.y*62.)+x*7.)*.5+.5); float tear = step(.80,vn(vec2(vU.y*26.+x*2.,vRnd*50.+step(.5,vU.x)*9.)))*smoothstep(.15,.35,x)*step(.35,vn(vec2(vRnd*31.,vU.y*3.))); if (tear > .5 && fract(vU.y*26.+x*2.) < .20) discard; alb = uTint*vTintC*(.75+.5*vRnd)*(1.-.16*vein); alb = mix(alb, vec3(.16,.21,.06), smoothstep(.07,.03,x)); alb = mix(alb, vec3(.13,.085,.03), smoothstep(.82,1.,x)*smoothstep(.45,.8,vn(vec2(vU.y*9.,vRnd*40.)))*.8);',
    },
  });
  const stem = makeMaterial(w, { ...leafM([0.075, 0.105, 0.032], 0.2) }),
    bract = makeMaterial(w, { ...leafM([1, 1, 1], 0.5) });
  const plant = (seed, o, lo, dist, cap) => {
    const pr = q => {
      const b = bigleaf(seed, { ...o, ...q });
      return [
        { geo: b.stems, mat: stem },
        { geo: b.leaves, mat: o.kind === 'taro' ? taroM : blade },
      ].concat(b.bracts ? [{ geo: b.bracts, mat: bract }] : []);
    };
    return sp(
      [
        { prims: pr({}), dist: dist[0] },
        { prims: pr(lo), dist: dist[1], cast: false },
      ],
      o.h * 1.5,
      cap
    );
  };
  const taro = [
    plant(4, { kind: 'taro', n: 11, h: 1.25, size: 0.72 }, { n: 7 }, [18, 60], 700),
    plant(9, { kind: 'taro', n: 15, h: 0.62, size: 0.34 }, { n: 8 }, [12, 34], 700),
  ];
  const paddle = [
    plant(5, { kind: 'paddle', n: 9, h: 2.5, size: 1.9 }, { n: 6 }, [22, 90], 420),
    plant(12, { kind: 'paddle', n: 12, h: 1.3, size: 1.0 }, { n: 7 }, [16, 60], 420),
  ];
  const F = (n, x, dist, cast, o = {}) => speciesLods(w, n, { x: foliage(2, x), lods: [''], dists: [dist], cast: [cast], ...o });
  const [fern, anth, cala, nett, moss1, moss2, root1, root2, log] = await Promise.all([
    F('fern_02', { trans: 0.5, frag: { albedo: 'alb *= vec3(.85,1.,.62);' } }, 42, true),
    F('anthurium_botany_01', { trans: 0.4 }, 26, true),
    F('calathea_orbifolia_01', { trans: 0.4 }, 24, true),
    F('nettle_plant', { trans: 0.5 }, 26, false),
    ...[
      ['rock_moss_set_01', 40],
      ['rock_moss_set_02', 40],
      ['root_cluster_01', 34],
      ['root_cluster_02', 34],
      ['dead_tree_trunk_02', 60],
    ].map(([n, d]) =>
      speciesLods(w, n, {
        lods: [''],
        dists: [d],
        cast: [true],
        x: {
          frag: {
            albedo:
              '{ float up_ = inverseTransformDirection(Ng, viewMatrix).y; float ms = smoothstep(.35,.7, fbm(vWP.xz*1.7+vWP.y)*.7+up_*.45); alb = mix(alb*.6, vec3(.028,.050,.010)*(.5+1.4*vn(vWP.xz*21.+vWP.y*13.)), ms*.9); }',
          },
        },
      })
    ),
  ]);
  const iF = sp(fern, 1, 900),
    iA = sp(anth, 1, 420),
    iC = sp(cala, 1, 420),
    iN = sp(nett, 1, 420),
    iM1 = sp(moss1, 1, 160),
    iM2 = sp(moss2, 1, 160),
    iR1 = sp(root1, 1, 160),
    iR2 = sp(root2, 1, 160),
    iL = sp(log, 1, 60);
  const iB = sp(
    [{ prims: [{ geo: bromeliad(3), mat: makeMaterial(w, { ...leafM([0.8, 0.8, 0.8], 0.5), flex: 0.4 }) }], dist: 26, cast: false }],
    0.5,
    400
  );

  const near = (x, z) => Math.min(z < 2 ? Math.abs(x - pathX(z)) : Math.hypot(x, z), 1e9),
    str = (x, z) => Math.abs(x - streamX(z));
  const inFall = (x, z, m) =>
    FALLS.some(f => {
      const q = (x - streamX(z)) * f.side;
      return Math.abs(z - f.z) < f.r * 1.5 + m && q > -m && q < f.r * 2.6 + m;
    });
  S.stream({
    cell: 16,
    radius: 128,
    budget: 2,
    gen: (cx, cz, r, C) => {
      const L = lists(),
        cols = [],
        X = cx * C,
        Z = cz * C,
        dC = Math.hypot(X + 8 - (w.player?.x ?? 0), Z + 8 - (w.player?.z ?? 0)),
        put = (i, x, z, s, sink = 0.05, ry = r() * 6.28, rx = 0, rz = 0) => {
          L[i].push(mat4(x, G(x, z) - sink * s, z, ry, s, rx, rz));
        },
        rp = () => [X + r() * C, Z + r() * C];
      const g = grow(Z),
        trunks = [];
      for (let i = 0, n = r() < 0.62 ? 1 : 0; i < n; i++) {
        const [x, z] = rp(),
          k = r.int(3),
          s = g * r.range(0.8, 1.18),
          R = [1.05, 1.35, 0.8][k] * s * 1.7;
        if (near(x, z) < R + 1.9 || str(x, z) < R + 2.4 || Math.hypot(x, z) < 8 || inFall(x, z, 2)) continue;
        {
          let lo = 0;
          for (let a = 0; a < 6.2; a += 0.8) lo = Math.min(lo, G(x + Math.cos(a) * R, z + Math.sin(a) * R) - G(x, z));
          if (lo < -2.6 * s) continue;
          put(big[k], x, z, s, 0.25 - (lo / s) * 0.8);
        }
        trunks.push([x, z, R]);
        cols.push(w.col.cyl(x, G(x, z) + 5, z, R * 0.72, 9));
        for (let j = 0; j < 5; j++) {
          const a = r() * 6.28,
            q = (R * r.range(0.72, 0.95)) / 1.7,
            y = r.range(1.2, 7);
          L[iB].push(mat4(x + Math.cos(a) * q, G(x, z) + y, z + Math.sin(a) * q, -a, r.range(0.8, 1.5) * Math.sqrt(g), 0, -0.7));
        }
        for (let j = 0; j < 4; j++) {
          const a = r() * 6.28,
            q = R * r.range(0.9, 1.4);
          put(j & 1 ? iR1 : iR2, x + Math.cos(a) * q, z + Math.sin(a) * q, r.range(1, 2) * g, 0.12);
        }
      }
      const clear = (x, z, m, q = 1.5) =>
        near(x, z) > m &&
        str(x, z) > q &&
        G(x, z) > 0.12 &&
        Math.hypot(x, z) > 2.4 &&
        !trunks.some(t => Math.hypot(x - t[0], z - t[1]) < t[2] * 0.8);
      for (let i = 0; i < 5; i++) {
        const [x, z] = rp(),
          k = r.int(2),
          s = r.range(0.7, 1.35) * Math.sqrt(g);
        if (clear(x, z, 2.2, 2.6) && !inFall(x, z, 0)) {
          put(mid[k], x, z, s);
          cols.push(w.col.cyl(x, G(x, z) + 1, z, 0.16 * s, 2));
        }
      }
      for (let i = 0; i < 10; i++) {
        const [x, z] = rp(),
          s = r.range(0.8, 1.5) * g;
        if (clear(x, z, 1.5 + 0.5 * g, 1.4)) put(taro[r.int(2)], x, z, s);
      }
      for (let i = 0; i < 7; i++) {
        const [x, z] = rp(),
          s = r.range(0.75, 1.25) * g;
        if (clear(x, z, 2.0 + 0.4 * g, 2.2)) put(paddle[r.int(2)], x, z, s);
      }
      for (let i = 0; i < 24; i++) {
        const [x, z] = rp();
        if (clear(x, z, 0.75 + 0.3 * g, 1.1)) put(iF, x, z, r.range(1.3, 2.9) * g);
      }
      for (let i = 0; i < 9; i++) {
        const [x, z] = rp();
        if (clear(x, z, 0.95, 1.6)) put([iA, iC, iN][r.int(3)], x, z, r.range(1, 2) * g);
      }
      if (dC < 1e9)
        for (let i = 0; i < 3; i++) {
          const [x, z] = rp();
          if (near(x, z) > 1.3 && G(x, z) > -0.6) put(r() < 0.5 ? iM1 : iM2, x, z, r.range(0.8, 1.9) * Math.sqrt(g), 0.06);
        }
      {
        const z = Z + r() * C,
          x = streamX(z) + r.range(-3, 3);
        if (x >= X && x < X + C)
          for (let i = 0; i < 3; i++) put(i & 1 ? iM1 : iM2, x + r.range(-1.5, 1.5), z + r.range(-2, 2), r.range(1, 2.2), 0.1);
      }
      if (r() < 0.13) {
        const [x, z] = rp(),
          s = r.range(1.2, 2.1) * g;
        if (clear(x, z, 3.2 * s, 2)) {
          const a = r() * 6.28;
          put(iL, x, z, s, 0.1, a);
          cols.push(w.col.box(x, G(x, z) + 0.3 * s, z, 1.8 * s, 0.34 * s, 0.32 * s, a));
        }
      }
      return { lists: L, cols };
    },
  });
  w.scat = S;
  S.follow(V3(0, 1, 0), true);

  // lianas looping between the trunks over the path
  {
    const M = new Mesher(),
      r = rng(61);
    for (let i = 0; i < 90; i++) {
      const z = 6 - i * 4.6 + r.range(-2, 2),
        x = pathX(z),
        a = x - r.range(5, 13),
        b = x + r.range(5, 13),
        y0 = r.range(9, 20),
        y1 = r.range(9, 20),
        sag = r.range(3, 7.5),
        z1 = z + r.range(-7, 7),
        rad = r.range(0.018, 0.055);
      M.tube(
        curve(
          t =>
            V3(
              lerp(a, b, t) + Math.sin(t * 9 + i) * 0.25,
              lerp(y0, y1, t) - sag * 4 * t * (1 - t) + Math.sin(t * 17 + i) * 0.1,
              lerp(z, z1, t) + Math.sin(t * 7 + i * 2) * 0.3
            ),
          26
        ),
        t => rad * (0.8 + 0.3 * Math.sin(t * 40 + i)),
        6,
        { uv: 0.4, vs: 0.6 }
      );
      if (r() < 0.7) {
        const vx = x + r.range(-3.5, 3.5),
          vz = z + r.range(-3, 3);
        M.tube(
          curve(t => V3(vx + Math.sin(t * 5 + i) * 0.35 * t, 17 - t * r.range(11.5, 15.2), vz + Math.cos(t * 4 + i) * 0.3 * t), 14),
          rad * 0.7 > 0.02 ? () => rad * 0.7 : () => 0.02,
          5,
          { uv: 0.3, vs: 0.6 }
        );
      }
    }
    w.mesh(M.geo(), bark, { cull: false });
  }
  // stepping stones and a fallen trunk where the stream crosses the path
  {
    const B = await loadModel('rock_07'),
      z0 = -74.1,
      st = [];
    for (let i = -4; i <= 4; i++) st.push(mat4(pathX(z0 + i * 0.55) + (i & 1 ? 0.22 : -0.2), -0.16, z0 + i * 0.55, i * 1.7, 1.15));
    const m = w.matFor(B.variants[0].prims[0].info, 'rock_07', { frag: { albedo: 'alb *= .5; rgh = min(rgh,.45);' } }, 'wet');
    for (const p of B.variants[0].prims) w.instances(p.geo, m, st);
  }

  // ---- waterfalls, each larger than the last, with mist at the foot
  w.loops = [];
  FALLS.slice(0, 7).forEach((f, k) => {
    hf.follow({ x: 0, z: f.z }, 0.3);
    const zc = f.z,
      sx = streamX(zc),
      D = face(G, f, zc),
      X = sx + f.side * (D[1] - 0.5),
      m = mat4(X, -0.05, zc, f.side > 0 ? -Math.PI / 2 : Math.PI / 2);
    const h = f.h * 0.9 + 0.9,
      pf = t => {
        const q = clamp(t, 0, 1) * 24,
          i = Math.min(23, q | 0);
        return D[1] - lerp(D[i], D[i + 1], q - i) + 0.15;
      };
    cascade(w, { m, w: f.w, h, speed: 4.6 + k * 0.5, layers: 3, prof: pf, spread: 0.3, order: 13, lit: [0.8, 0.16] });
    const M = new Mesher(),
      r = rng(k + 5);
    w.loops.push({ id: 'fall' + k, type: 'fall', p: [X, 2, zc], vol: Math.min(1.6, 0.7 + k * 0.2), r: 60 + k * 14 });
    const mist = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { ...w.u, uE: { value: null } },
        vertexShader: `uniform float uTime; varying vec2 q; varying float a; void main(){ q = uv*2.-1.; vec3 c = instanceMatrix[3].xyz; float s = length(instanceMatrix[0].xyz), ph = fract(uTime*.11 + c.x*7.3+c.z*3.1); c.y += ph*s*.9; c.x -= ${f.side.toFixed(1)}*ph*s*.8; a = sin(ph*3.1416); vec4 v = viewMatrix*vec4(c,1.); v.xy += q*s*(.5+ph*.7); a *= smoothstep(.3,3.,-v.z); gl_Position = projectionMatrix*v; }`,
        fragmentShader:
          'varying vec2 q; varying float a; uniform float uPre; uniform vec3 uSunE; void main(){ float d = smoothstep(1.,0.,length(q)); gl_FragColor = vec4((vec3(.42,.52,.44)+uSunE*.025)*uPre, d*d*a*.055); }',
      }),
      34
    );
    for (let i = 0; i < 34; i++)
      mist.setMatrixAt(
        i,
        mat4(X - f.side * r.range(0, f.r * 0.9), r.range(-0.2, 0.9), zc + r.range(-0.7, 0.7) * f.w, 0, f.r * r.range(0.28, 0.75))
      );
    mist.frustumCulled = false;
    mist.renderOrder = 27;
    mist.matrixAutoUpdate = false;
    w.scene.add(mist);
  });
  hf.follow({ x: 0, z: 0 }, 0.01);
  for (let i = 0; i < 26; i++) {
    const z = -8 - i * 30;
    w.loops.push({ id: 'st' + i, type: 'stream', p: [streamX(z), 0.1, z], vol: 0.5, r: 26 });
  }

  // ---- animals and air
  butterflies(w, { n: 16, range: 10, size: 0.062, kinds: ['morpho', 'morpho', 'sulphur', 'monarch'], y: [0.7, 3.2] });
  birds(w, { n: 9, center: [0, 26, -40], r: [14, 46], col: [0.55, 0.06, 0.04], dark: [0.03, 0.06, 0.18], size: 0.95, flap: 5 });
  particles(w, { count: 900, range: 9, size: 0.0022, fall: [0, -0.01, 0], sway: 0.8, col: [1, 0.97, 0.78], alpha: 0.5 });
  particles(w, { count: 160, range: 8, size: 0.01, fall: [0, -0.35, 0], sway: 0.5, col: [0.55, 0.6, 0.2], alpha: 0.9 });
  gnats(w);
  await frogs(w, G);

  // fruit to pick up under the trees, and one plant that notices you
  for (const [m, x, z, label] of [
    ['food_pomegranate_01', 1.4, -11.2, 'Fallen fruit'],
    ['food_avocado_01', -1.2, -17.6, 'Wild avocado'],
    ['food_lime_01', 3.4, -23, 'Green fruit'],
    ['food_pomegranate_01', -7.6, -46, 'Fallen fruit'],
  ]) {
    const X = pathX(z) + x * 0.6;
    await new Item({ m, p: [X, G(X, z) + 0.005, z], ry: x, label }).init(w);
  }
  w.inter.push(...[]);
  let rain = 0;
  const drops = particles(w, {
    count: 5200,
    range: 13,
    size: 0.0032,
    fall: [0, -9, 0],
    sway: 0,
    streak: 11,
    col: [0.75, 0.82, 0.8],
    alpha: 0.42,
  });
  drops.visible = false;
  hotspot(
    w,
    [pathX(-6.4) - 1.75, G(pathX(-6.4) - 1.75, -6.4) + 0.9, -6.4],
    [0.5, 0.7, 0.5],
    () => (rain ? 'Shake the leaf dry' : 'Tip the water out of the leaf'),
    g => {
      rain = rain ? 0 : 1;
      g.audio.play('rustle');
      if (rain) g.ui.say('The canopy lets go of its water.');
    },
    { reach: 3 }
  );
  w.updaters.push(dt => {
    w.rainK = (w.rainK || 0) + (rain - (w.rainK || 0)) * Math.min(1, dt * 0.5);
    drops.visible = w.rainK > 0.02;
    drops.material.uniforms.uA.value = 0.42 * w.rainK;
  });
  return w;
}
// Swarms of gnats turning in the sunlight over the path.
function gnats(w) {
  for (const [z, y] of [
    [-9, 2],
    [-27, 2.4],
    [-49, 2.1],
    [-88, 3],
  ]) {
    const x = pathX(z) + 1,
      n = 90,
      g = new THREE.BufferGeometry(),
      r = rng(n + z * -1),
      a = new Float32Array(n * 3);
    for (let i = 0; i < a.length; i++) a[i] = r();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...w.u },
      vertexShader: `uniform float uTime; varying float d; void main(){ vec3 q = position; float t = uTime*(1.6+q.x); vec3 p = vec3(${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}) + vec3(sin(t*1.7+q.y*40.)*.5+sin(t*3.1+q.z*20.)*.25, sin(t*2.3+q.x*50.)*.35, cos(t*1.9+q.z*60.)*.5+cos(t*3.7+q.x*9.)*.2)*(.4+q.y); vec4 v = viewMatrix*vec4(p,1.); d = -v.z; gl_Position = projectionMatrix*v; gl_PointSize = clamp(5./d, 1., 6.); }`,
      fragmentShader:
        'varying float d; uniform float uPre; void main(){ gl_FragColor = vec4(vec3(.9,.8,.5)*uPre*.35, .75*smoothstep(26.,8.,d)); }',
    });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    p.renderOrder = 29;
    p.matrixAutoUpdate = false;
    w.scene.add(p);
  }
}
// Small tree frogs that leap off when you come close.
async function frogs(w, G) {
  const M = new Mesher(),
    eye = [],
    T = [1, 1, 1];
  M.tube(
    curve(t => V3(0, 0.018 + 0.01 * Math.sin(t * 3.1), -0.03 + t * 0.062), 12),
    t => 0.017 * Math.pow(Math.sin(Math.PI * clamp(t * 0.92 + 0.05, 0, 1)), 0.55) + 0.001,
    14,
    { uv: 1, tint: T }
  );
  for (const s of [-1, 1]) {
    M.tube(
      [V3(s * 0.012, 0.016, -0.018), V3(s * 0.03, 0.022, -0.004), V3(s * 0.024, 0.004, -0.026), V3(s * 0.036, 0.002, -0.014)],
      t => 0.0052 * (1 - t * 0.55),
      7,
      { tint: T }
    );
    M.tube([V3(s * 0.01, 0.016, 0.014), V3(s * 0.022, 0.01, 0.02), V3(s * 0.024, 0.002, 0.03)], t => 0.0036 * (1 - t * 0.4), 6, {
      tint: T,
    });
    M.tube([V3(s * 0.01, 0.027, 0.022), V3(s * 0.0125, 0.034, 0.0235), V3(s * 0.0135, 0.0365, 0.024)], t => 0.0052 - 0.002 * t, 8, {
      tint: [0.1, 0.02, 0.01],
    });
  }
  const geo = M.geo(),
    mat = makeMaterial(w, { vc: 1, tint: [0.1, 0.3, 0.025], r: [0, 0.22], spec: 1, frag: { albedo: 'alb *= .75+.6*vn(vWP.xz*160.);' } });
  const list = [
    [-5.2, 0.75],
    [-13.4, -1.0],
    [-20.7, 0.9],
    [-31, -0.9],
    [-39, 1.1],
    [-58, 0.9],
    [-71, -1.4],
  ].map(([z, x], i) => {
    const m = w.mesh(geo, mat, { dyn: true, m: mat4(pathX(z) + x, G(pathX(z) + x, z) + 0.002, z, i * 2, 1.25) });
    return { m, v: V3(), air: false };
  });
  w.updaters.push((dt, t, ctx) => {
    const p = w.player;
    for (const f of list) {
      const q = f.m.position;
      if (f.air) {
        f.v.y -= 9.8 * dt;
        q.addScaledVector(f.v, dt);
        f.m.rotation.x = -f.v.y * 0.25;
        const y = G(q.x, q.z);
        if (q.y < y + 0.002 && f.v.y < 0) {
          q.y = Math.max(y, -0.02) + 0.002;
          f.air = false;
          f.m.rotation.x = 0;
          ctx.game?.audio.play(y < 0 ? 'splash' : 'rustle', q, w, 0.3);
        }
      } else if (p) {
        const dx = q.x - p.x,
          dz = q.z - p.z,
          d = Math.hypot(dx, dz);
        if (d < 1.5) {
          f.air = true;
          const a = Math.atan2(dx, dz) + (Math.random() - 0.5);
          f.v.set(Math.sin(a) * 1.7, 2.3, Math.cos(a) * 1.7);
          f.m.rotation.y = a;
        } else f.m.scale.y = 1.25 * (1 + 0.035 * Math.sin(t * 9 + q.x * 5));
      }
    }
  });
}
