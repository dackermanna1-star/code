// The upside-down world: a town hangs from the underside of the land, above a flooded valley. A road rolls over on the way up and takes gravity with it.
import { THREE, V3, rng, mat4, texture, loadModel, clamp, lerp, fbm2 } from '../engine/core.js';
import { World, Colliders } from '../engine/world.js';
import { makeMaterial } from '../engine/materials.js';
import { Sky } from '../engine/sky.js';
import { Heightfield, terrain, water, Scatter, speciesLods, foliage, impostor, boxOf, cascade, particles } from '../engine/nature.js';
import { Mesher, birds } from '../engine/flora.js';
import { Builder, hotspot } from '../engine/build.js';
import { Arch, paneDef, deck } from '../engine/arch.js';
import { Item } from '../engine/items.js';

const HC = 50,
  LAKE = -95,
  Z0 = -9,
  Z1 = -79,
  CZ = -88,
  AX = 66,
  AZ = 146,
  F1 = new THREE.Matrix4().makeRotationZ(Math.PI).setPosition(0, HC, 0),
  L1 = (...a) => F1.clone().multiply(mat4(...a)),
  wp = (x, y, z) => [-x, HC - y, z];
const VALLEY = `vec2 H(vec2 p){ vec2 q = p-vec2(0.,-60.); float r = length(q), a = atan(q.x,-q.y); float n = fb(p*.0034,5); float gap = smoothstep(.9,.35,abs(a+.67)); float h = -101.+n*62.*smoothstep(70.,420.,r)*(1.-.75*gap); h += smoothstep(420.,1500.,r)*(40.+330.*ridge(p*.00105,6))*(1.-.93*gap); h += smoothstep(1400.,2800.,r)*260.*ridge(p*.0006+3.,5)*(1.-.90*gap); h += fb(p*.021,4)*3.2; vec2 is = (p-vec2(70.,-250.))/vec2(60.,34.); h += exp(-dot(is,is))*20.; is = (p-vec2(-150.,-140.))/vec2(40.,70.); h += exp(-dot(is,is))*16.; return vec2(h, 0.); }`;
const outline = a => 1 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5 + 2.2) + 0.03 * Math.sin(a * 11),
  rho = (x, z) => Math.hypot(x / AX, (z - CZ) / AZ) / outline(Math.atan2(x / AX, (z - CZ) / AZ));
const sm = (a, b, x) => {
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
const POND = [-37, -52, 10.5];
function g1(x, z) {
  const park = sm(-74, -62, z),
    town = 1 - park;
  let h =
    park * (fbm2(x * 0.034 + 5, z * 0.034, 4) - 0.42) * 5.2 * sm(7, 15, Math.abs(x) + Math.max(0, z + 45) * 0.6) +
    town * sm(37, 52, Math.abs(x)) * (fbm2(x * 0.06, z * 0.06, 3) - 0.3) * 2;
  h -= 0.8 * (1 - sm(2.4, 5, Math.abs(x))) * sm(-79, -76.5, z) * (1 - sm(-58, -48, z));
  const p = Math.hypot(x - POND[0], z - POND[1]) / POND[2];
  h = lerp(h, -1.7, 1 - sm(0.62, 1.12, p));
  const e = rho(x, z);
  return h - sm(0.9, 1.0, e) ** 1.4 * 9;
}

export async function create(ctx) {
  const w = new World('inverted', {
    near: 0.07,
    far: 14000,
    aoRadius: 0.55,
    aoK: 0.95,
    bloom: 0.035,
    floorY: -90,
    speed: 1,
    slopeLimit: 1.4,
  });
  w.HC = HC;
  w.dual = HC / 2;
  w.u.uFlip = { value: 0 };
  w.E0 = 0.42;
  w.expo = { min: 0.1, max: 1.5, bias: 1.0 };
  w.grade = { sat: 1.1, con: 1.26, vig: 0.24, tint: [1, 1, 1] };
  w.ambient = [0.42, 0.4, 0.52];
  w.u.uWind.value.set(0.7, 0.4, 0.45, 0);
  w.fog([0.36, 0.33, 0.4], [1.9, 0.85, 0.32], 0.0011, 0.03, LAKE);
  w.sky = await Sky.create(w, 'inverted', {
    rot: 2.95,
    sunE: [17, 8.8, 3.7],
    sunEl: 0.115,
    ground: [0.62, 0.5, 0.52],
    gain: 1,
    fogFall: '9.',
  });
  w.sunLight({ near: 20, far: 118, size: 2048, depth: 330, radius: 2.4 });
  const sd = w.u.uSunDir.value,
    up = V3(sd.x, -sd.y, sd.z);
  w.sun2.userData.dir = up;
  w.frames = [new THREE.Matrix4(), F1, new THREE.Matrix4()];
  w.cols = [w.col, new Colliders(), new Colliders()];
  const W1 = Object.create(w);
  W1.col = w.cols[1];

  // ---- the flooded valley far below
  const far = new Heightfield(w, { size: 7600, res: 1024, glsl: VALLEY }),
    hf = (w.hf = new Heightfield(w, { size: 1100, res: 512, glsl: VALLEY, far })),
    G = (x, z) => hf.at(x, z);
  terrain(
    w,
    hf,
    {
      c: 'tex/leafy_grass_c.webp',
      n: 'tex/leafy_grass_n.jpg',
      tint: [0.115, 0.125, 0.05],
      s: 9,
      r: [0.2, 0.75],
      ns: 0.5,
      spec: 0.3,
      u: { tRk: { value: texture('tex/cliff_side_c.webp', { srgb: true, owner: w }) } },
      pars: 'uniform sampler2D tRk;',
      frag: {
        albedo: `vec2 p = vWP.xz; float D = length(cameraPosition-vWP); vec3 g = uTint*uAvg*mix(vec3(1.), tc.rgb/uAvg, .5); float f1 = fbm(p*.006), f2 = vn(p*.17)*.6+vn(p*.43)*.4; vec3 wood = mix(vec3(.022,.034,.014), vec3(.085,.075,.026), smoothstep(.35,.95,f2)); g = mix(g, wood, smoothstep(.40,.54,f1+.1*vn(p*.05))*smoothstep(.72,.9,tN.y)); g = mix(g, vec3(.20,.16,.075), smoothstep(.55,.8,fbm(p*.013+8.))*.55); vec3 rk = mix(texture2D(tRk,vec2(p.x,vWP.y)*.03).rgb, texture2D(tRk,vec2(p.y,vWP.y)*.03).rgb, smoothstep(.35,.65,abs(tN.x)/(abs(tN.x)+abs(tN.z)+1e-3))); rk = rk*vec3(.5,.45,.42); float up = tN.y + (fbm(p*.03)-.5)*.2; g = mix(g, rk, smoothstep(.84,.70,up)); g = mix(g, vec3(.62,.62,.66), smoothstep(150.,250.,vWP.y+60.*(fbm(p*.01)-.5))*smoothstep(.55,.75,up)); float sh = vWP.y-(${LAKE.toFixed(1)}); g = mix(g, vec3(.13,.11,.085), smoothstep(2.6,.4,sh)); alb = g*mix(.55,1.,smoothstep(-.4,.4,sh)); rgh = .9;`,
      },
    },
    { levels: 9, step: 1.3, n: 88 }
  );
  water(w, hf, {
    level: LAKE,
    amp: 0.06,
    deep: [0.006, 0.014, 0.018],
    shallow: [0.05, 0.07, 0.05],
    absorb: [0.5, 0.28, 0.22],
    rough: 0.05,
    extent: 6500,
    dir: [0.6, 0.3],
    shoreDepth: 0.4,
    swash: 0,
    foam: 0,
  });

  // ---- the hanging land, built in its own frame and turned over
  const env = undefined,
    defs = materials(),
    cache = {},
    T1 = new Builder(W1, defs, { cache, seed: 40 }).at(F1);
  void env;
  // colliders of the town live in the town's own frame
  T1.col = function (cx, cy, cz, sx, sy, sz, ry = 0, o) {
    const q = V3(cx, cy, cz).applyMatrix4(F1.clone().multiply(this.T));
    return W1.col.box(q.x, q.y, q.z, sx / 2, sy / 2, sz / 2, Math.atan2(this.T.elements[8], -this.T.elements[10]) * -1 + Math.PI + ry, o);
  };
  const at1 = (x = 0, y = 0, z = 0, ry = 0, s = 1) => {
    T1.T = L1(x, y, z, ry, s);
    return T1;
  };
  T1.col = function (cx, cy, cz, sx, sy, sz, ry = 0, o) {
    const K = F1.clone().multiply(this.T),
      q = V3(cx, cy, cz).applyMatrix4(K);
    return W1.col.box(q.x, q.y, q.z, sx / 2, sy / 2, sz / 2, Math.atan2(K.elements[8], K.elements[10]) + ry, o);
  };
  const disc = (m, nu, nv, f) =>
    at1().sheet(
      m,
      nu,
      nv,
      (u, v) => {
        const a = u * 2 - 1,
          b = v * 2 - 1,
          k = Math.sqrt(1 - (b * b) / 2),
          l = Math.sqrt(1 - (a * a) / 2);
        let x = a * k,
          y = b * l;
        const an = Math.atan2(x, y),
          o = outline(an);
        return f(x * o * AX, CZ + y * o * AZ, Math.hypot(x, y));
      },
      { flip: false }
    );
  at1();
  disc('ground', 92, 190, (x, z) => [x, g1(x, z), z, [1, 1, 1], x, z]);
  T1.sheet(
    'rockb',
    60,
    26,
    (u, v) => {
      const a = u * 6.2832,
        k = 1 - v * 0.98,
        o = outline(a),
        x = Math.sin(a) * AX * o,
        z = Math.cos(a) * AZ * o,
        lump = fbm2(x * k * 0.05 + 9, z * k * 0.05, 4) * 16;
      return [
        x * (k + 0.05 * Math.sin(v * 3.1)),
        -9 - Math.sin(Math.min(1, v * 1.6) * 1.57) * (14 + lump) - 8 * v,
        CZ + z * (k + 0.05 * Math.sin(v * 3.1)),
        [1, 1, 1],
        u * 90,
        v * 40,
      ];
    },
    { flip: false }
  );
  await town(w, W1, ctx, T1, at1);
  const lo = lowTown(w, defs, cache);
  T1.build();
  for (const [x, y, z, ry, s] of [
    [-330, 95, -420, 0.7, 1.0],
    [300, 30, -640, 2.3, 1.15],
    [520, 150, -170, 1.2, 0.9],
  ])
    for (const m of lo) {
      const q = new THREE.Mesh(m.geometry, m.material);
      q.receiveShadow = q.castShadow = false;
      new THREE.Matrix4()
        .makeTranslation(x, y, z)
        .multiply(new THREE.Matrix4().makeRotationY(ry))
        .multiply(new THREE.Matrix4().makeScale(s, s, s))
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI))
        .decompose(q.position, q.quaternion, q.scale);
      w.add(q);
    }
  await greenery(w, W1, G);
  const road = ribbon(w),
    up0 = new Builder(w, defs, { cache, seed: 9 }).at();
  terrace(w, up0, road);
  deck(up0, road.M, road.L);
  furnish(up0, road);
  up0.build();
  await w.doorway(ctx.doors.get('inverted'), mat4(0, 0, 0, 0));

  // ---- water that falls up
  const col = [0.5, 0.55, 0.66],
    rise = (x, z, wd, opt = {}) => {
      const h = HC - g1(-x, z) - LAKE;
      const m = cascade(w, {
        m: mat4(x, LAKE, z, opt.ry || 0),
        w: wd,
        h,
        dir: 1,
        layers: opt.layers || 3,
        speed: opt.speed || 11,
        col,
        spread: opt.spread ?? 0.35,
        alpha: opt.alpha ?? 1,
      });
      return m;
    };
  rise(-POND[0], POND[1], 6.5, { ry: 0.5 });
  {
    const m = cascade(w, { m: mat4(4.9, 0.5, -5.0, 0.6), w: 0.7, h: HC - 1.6, dir: 1, layers: 3, speed: 9, col, spread: 0.5 });
    w.jet = m;
  }
  for (const [x, z, h, wd] of [
    [-340, -400, 190, 13],
    [330, -600, 125, 17],
    [500, -190, 245, 11],
  ])
    cascade(w, { m: mat4(x, LAKE, z, Math.atan2(-x, -z)), w: wd, h, dir: 1, layers: 2, speed: 16, col, spread: 0.4 });
  particles(w, {
    count: 700,
    range: 16,
    size: 0.01,
    fall: [0.12, 0.1, 0.05],
    sway: 0.5,
    col: [1.0, 0.72, 0.42],
    alpha: 0.5,
    twinkle: 1,
    lit: 1,
    kill: '',
  });
  const F = birds(w, {
    n: 26,
    center: [10, 22, -80],
    r: [40, 80],
    col: [0.1, 0.09, 0.09],
    dark: [0.03, 0.03, 0.03],
    size: 0.8,
    speed: 1,
    spread: 20,
  });
  void F;

  // ---- body: three frames of gravity
  const inv = new THREE.Matrix4(),
    d = V3(),
    J = (w.jetK = { v: 0 });
  const hop = (pl, to) => {
      const F = w.frames[pl.frame].clone(),
        L = inv.copy(w.frames[to]).invert().multiply(F).clone();
      d.set(-Math.sin(pl.yaw), 0, -Math.cos(pl.yaw)).transformDirection(L);
      pl.yaw = Math.atan2(-d.x, -d.z);
      const sp = Math.hypot(pl.v.x, pl.v.z);
      if (sp > 1e-5) {
        d.set(pl.v.x, 0, pl.v.z).normalize().transformDirection(L);
        pl.v.x = d.x * sp;
        pl.v.z = d.z * sp;
      }
      pl.p.applyMatrix4(L);
      pl.frame = to;
    },
    setR = s => w.frames[2].copy(road.M(clamp(s, 0, road.L))).multiply(new THREE.Matrix4().makeTranslation(0, 0, clamp(s, 0, road.L)));
  w.hop = hop;
  w.setR = setR;
  w.road = road;
  w.ground = (x, z, y, f) =>
    f === 1
      ? rho(x, z) < 1.02
        ? Math.max(
            g1(x, z),
            (Math.abs(x) < 6.6 && z < -78) || Math.hypot(x, z + 104) < 15.5 || (Math.abs(z + 104) < 5 && Math.abs(x) < 47) ? 0.03 : -9
          )
        : -60
      : f === 2
        ? 0
        : Math.abs(x) < 8 && z > -9.6 && z < 3
          ? 0
          : -90;
  w.water = (x, z, f) => (f === 1 && Math.hypot(x - POND[0], z - POND[1]) < POND[2] * 1.2 ? -0.62 : null);
  w.surface = (x, z, y, f) =>
    f === 1 ? ((z < -78 && Math.abs(x) < 7) || Math.hypot(x, z + 104) < 15.5 || Math.abs(z + 104) < 5 ? 'stone' : 'grass') : 'stone';
  w.itemFrame = p => (p.y > HC / 2 ? 1 : 0);
  w.gAt = () => 9.8;
  w.clampPlayer = (p, f) => {
    const pl = ctx.player;
    if (f === 0) {
      if (p.z < Z0 && Math.abs(p.x) < 2.3) {
        setR(0);
        hop(pl, 2);
        return;
      }
      p.x = clamp(p.x, -6.55, 6.55);
      p.z = Math.max(p.z, Math.abs(p.x) < 2.0 ? -30 : Z0 + 0.42);
      if (p.z > -0.02 && Math.abs(p.x) > 0.6) p.z = -0.02;
    } else if (f === 2) {
      p.x = clamp(p.x, -1.85, 1.85);
      const s = -p.z;
      if (s <= 0) {
        setR(0);
        hop(pl, 0);
      } else if (s >= road.L) {
        setR(road.L);
        hop(pl, 1);
      } else setR(s);
    } else {
      if (p.z > Z1 && p.z < Z1 + 1.2 && Math.abs(p.x) < 2.2 && p.y > -0.4 && p.y < 1) {
        setR(road.L);
        hop(pl, 2);
        return;
      }
      const e = rho(p.x, p.z);
      if (e > 0.885) {
        const k = 0.885 / e;
        p.x *= k;
        p.z = CZ + (p.z - CZ) * k;
      }
    }
  };
  w.updaters.push((dt, t, c) => {
    const fl = (c.here ? w.sun.userData.last.y : 0) >= 0 && c.eye.y > HC / 2 ? 1 : 0;
    if (w.u.uFlip.value !== fl) {
      w.u.uFlip.value = fl;
      w.sun.userData.dir = fl ? up : null;
      w.shadowDirty = true;
    }
  });
  w.enter = pl => {
    if (pl.frame === 0) setR(0);
  };

  // ---- the lift: a ring of brass where weight changes its mind
  const lift = dir => {
    const pl = ctx.player,
      A = V3(-4.6, 0, -5.2),
      t0 = { t: 0 };
    const B1 = V3(...wp(0, 0, -91)),
      a = dir > 0 ? A : B1,
      b = dir > 0 ? B1 : A,
      M = new THREE.Matrix4(),
      R = new THREE.Matrix4(),
      Q = new THREE.Matrix4();
    pl.v.set(0, 0, 0);
    ctx.audio.play('chime');
    const y0 = pl.yaw;
    pl.vehicle = {
      exitLabel: 'Let it carry you',
      exit() {},
      drive: dt => {
        t0.t = Math.min(1, t0.t + dt / 6.5);
        if (t0.t >= 1) {
          pl.vehicle = null;
          const l = dir > 0 ? V3(0, 0.05, -91) : A;
          pl.frame = dir > 0 ? 1 : 0;
          pl.p.copy(l);
          pl.v.set(0, 0, 0);
          ctx.audio.play('chime');
          ctx.audio.step?.('stone', 0.8, 1);
        }
      },
      camera: cam => {
        const k = t0.t,
          e = k * k * k * (k * (k * 6 - 15) + 10),
          ph = dir > 0 ? sm(0.15, 0.85, k) * Math.PI : Math.PI * (1 - sm(0.15, 0.85, k));
        M.makeTranslation(lerp(a.x, b.x, e), lerp(a.y, b.y, e) + Math.sin(e * 3.1416) * 0.0, lerp(a.z, b.z, e));
        R.makeRotationZ(ph);
        Q.makeRotationFromEuler(new THREE.Euler(pl.pitch, pl.yaw, 0, 'YXZ')).setPosition(0, pl.h, 0);
        cam.matrixWorld.copy(M).multiply(R).multiply(Q);
      },
    };
    void y0;
  };
  w.lift = lift;
  hotspot(w, [-4.6, 0.05, -5.2], [0.9, 0.1, 0.9], 'Let go of the ground', () => lift(1), { reach: 3 });
  hotspot(w, wp(0, 0.05, -91), [0.9, 0.1, 0.9], 'Let go of the ground', () => lift(-1), { reach: 3 });
  w.loops = [
    { id: 'fall1', type: 'fall', p: wp(POND[0], 2, POND[1]), vol: 1, r: 70 },
    { id: 'jet', type: 'stream', p: [4.9, 1, -5], vol: 0.5, r: 14 },
    { id: 'fount', type: 'stream', p: wp(0, 1, -104), vol: 0.6, r: 22 },
  ];
  w.envAt = V3(0, 1.7, -4);
  w.envRes = 128;
  w.aud = { bed: 'inverted', level: () => 1, room: () => [0.35, 0.5] };
  void J;
  return w;
}

const materials = () => {
  const wall = tint => ({
    c: 'tex/painted_plaster_wall_c.webp',
    n: 'tex/painted_plaster_wall_n.jpg',
    tint,
    s: 2.6,
    r: [0.8, 0.15],
    ns: 0.8,
    frag: {
      albedo:
        '{ float g_ = fbm(vU*vec2(.9,.35)+vWP.x*.05), s_ = vn(vec2(vU.x*5.,vU.y*.35)); alb *= .80+.34*g_; alb *= 1.-.28*smoothstep(.55,.95,s_)*smoothstep(3.,14.,vU.y+4.); alb = mix(alb, alb*vec3(.62,.56,.50), smoothstep(1.1,.0,vU.y)*.8*step(-.1,vU.y)); }',
    },
  });
  return {
    wallA: wall([0.6, 0.47, 0.3]),
    wallB: wall([0.58, 0.36, 0.25]),
    wallC: wall([0.63, 0.6, 0.52]),
    wallD: wall([0.4, 0.46, 0.47]),
    wallE: wall([0.62, 0.52, 0.44]),
    brick: { c: 'tex/brick_wall_10_c.webp', n: 'tex/brick_wall_10_n.jpg', tint: [0.3, 0.15, 0.1], s: 2, r: [0.8, 0.15], ns: 1 },
    stone: {
      c: 'tex/sandstone_blocks_08_c.webp',
      n: 'tex/sandstone_blocks_08_n.jpg',
      tint: [0.46, 0.39, 0.3],
      s: 2.4,
      r: [0.8, 0.1],
      ns: 1,
    },
    trim: {
      c: 'tex/smooth_concrete_floor_c.webp',
      n: 'tex/smooth_concrete_floor_n.jpg',
      tint: [0.5, 0.46, 0.39],
      s: 1.6,
      r: [0.7, 0.2],
      ns: 0.5,
    },
    roof: {
      c: 'tex/roof_slates_02_c.webp',
      n: 'tex/roof_slates_02_n.jpg',
      tint: [0.21, 0.125, 0.085],
      s: 2.6,
      r: [0.8, 0.1],
      ns: 1.2,
      two: true,
    },
    ridge: { tint: [0.3, 0.13, 0.075], r: [0, 0.75] },
    frame: { tint: [0.55, 0.53, 0.48], r: [0, 0.45] },
    shutter: {
      tint: [0.075, 0.13, 0.115],
      r: [0, 0.5],
      frag: { normal: '{ float s_ = fract(vU.y*18.)-.5; normal = normalize(normal + (viewMatrix*vec4(0.,s_*.9,0.,0.)).xyz); }' },
    },
    door: { c: 'tex/walnut_veneer_c.webp', n: 'tex/walnut_veneer_n.jpg', tint: [0.1, 0.055, 0.035], s: 1, r: [0.5, 0.1] },
    iron: { tint: [0.03, 0.032, 0.034], r: [0, 0.45], m: 0.4 },
    brass: { tint: [0.62, 0.43, 0.2], r: [0, 0.3], m: 1 },
    awning: {
      tint: [0.45, 0.1, 0.07],
      r: [0, 0.85],
      two: true,
      foliage: 1,
      trans: 0.3,
      frag: { albedo: 'alb = mix(alb, vec3(.62,.57,.48), step(.5,fract(vU.x*3.2)));' },
    },
    lite: { tint: [0.9, 0.9, 0.9], r: [0, 0.5], e: [9, 5.2, 2.2] },
    pane: { ...paneDef({ up: 'vWP.y > 25. ? -1. : 1.', lit: 0.52, day: 0.1 }) },
    pave: {
      c: 'tex/concrete_pavement_02_c.webp',
      n: 'tex/concrete_pavement_02_n.jpg',
      tint: [0.3, 0.27, 0.235],
      s: 2.2,
      r: [0.8, 0],
      ns: 1.1,
    },
    cobble: {
      c: 'tex/brick_pavement_02_c.webp',
      n: 'tex/brick_pavement_02_n.jpg',
      tint: [0.235, 0.205, 0.18],
      s: 2.4,
      r: [0.75, 0.05],
      ns: 1.3,
    },
    under: { c: 'tex/rock_wall_08_c.webp', n: 'tex/rock_wall_08_n.jpg', tint: [0.3, 0.26, 0.22], s: 3, r: [0.9, 0.05] },
    rockb: { c: 'tex/cliff_side_c.webp', n: 'tex/cliff_side_n.jpg', tint: [0.26, 0.225, 0.19], s: 14, r: [0.9, 0.05], ns: 1.6, two: true },
    wood: { c: 'tex/plank_flooring_02_c.webp', n: 'tex/plank_flooring_02_n.jpg', tint: [0.3, 0.19, 0.11], s: 1.8, r: [0.7, 0.05] },
    basin: { c: 'tex/marble_01_c.webp', n: 'tex/marble_01_n.jpg', tint: [0.5, 0.47, 0.42], s: 1.6, r: [0.5, 0.15] },
    cable: { tint: [0.1, 0.1, 0.105], r: [0, 0.5], m: 0.7 },
    ivory: { tint: [0.7, 0.66, 0.56], r: [0, 0.5] },
    black: { tint: [0.02, 0.02, 0.022], r: [0, 0.4] },
    green: { c: 'tex/walnut_veneer_c.webp', n: 'tex/walnut_veneer_n.jpg', tint: [0.03, 0.062, 0.05], s: 1, r: [0.4, 0.2] },
    glassr: { glass: 1, transparent: true, op: 0.05, tint: [0.8, 0.95, 1], r: [0, 0.03], two: true, order: 20, nocast: 1, spec: 0.5 },
    ground: {
      c: 'tex/leafy_grass_c.webp',
      n: 'tex/leafy_grass_n.jpg',
      tint: [0.115, 0.145, 0.048],
      s: 1.9,
      r: [0.3, 0.65],
      ns: 1,
      spec: 0.3,
      u: {
        tM: { value: texture('tex/brown_mud_leaves_01_c.webp', { srgb: true }) },
        tK: { value: texture('tex/cliff_side_c.webp', { srgb: true }) },
      },
      pars: 'uniform sampler2D tM, tK;',
      frag: {
        albedo:
          '{ vec2 p = vU; float uy = -inverseTransformDirection(Ng, viewMatrix).y; float f_ = fbm(p*.21); alb *= .75+.5*fbm(p*.05+4.); alb = mix(alb, texture2D(tM,p*.45).rgb*vec3(.55,.48,.40), smoothstep(.60,.72,f_)*.7); vec3 rk = texture2D(tK, vec2(p.x+p.y,vWP.y)*.09).rgb*vec3(.52,.46,.40); alb = mix(alb, rk, smoothstep(.80,.62,uy)); alb = mix(alb, vec3(.075,.062,.045), smoothstep(-.35,-.7,50.-vWP.y+.2*f_)*step(length(p-vec2(-37.,-52.)),13.)); }',
      },
    },
  };
};

// ---- town ------------------------------------------------------------------------------------------------------------
async function town(w, W1, ctx, B, at1) {
  const A = new Arch(B),
    r = rng(2024),
    walls = ['wallA', 'wallC', 'wallB', 'wallE', 'wallD', 'brick', 'stone'];
  let k = 0;
  const put = (x, z, ry, o) => {
    at1(x, 0, z, ry);
    A.townhouse({ wall: walls[(k * 3 + (k >> 2)) % walls.length], seed: 11 + k++, ...o });
  };
  w.lots = [];
  // the long street: two unbroken rows
  for (const s of [-1, 1]) {
    let z = -124;
    while (z > -208) {
      const wd = r.range(7.6, 10.8),
        d = r.range(8.5, 11),
        fl = 3 + r.int(3);
      put(s * (6.7 + d / 2), z - wd / 2, (-s * Math.PI) / 2, { w: wd, d, floors: fl, shop: r() < 0.45, sides: 1, hip: 0 });
      z -= wd + (r() < 0.15 ? 2.4 : 0.02);
    }
  }
  // the square and its four corners
  for (const s of [-1, 1]) {
    put(s * 24.5, -121.5, 0, { w: 12.5, d: 9, floors: 4, shop: 1, sides: 1 });
    put(s * 12.6, -124.4, 0, { w: 10.4, d: 8, floors: 5, shop: 1, sides: 0, hip: 1 });
    put(s * 23, -86.0, Math.PI, { w: 13, d: 9, floors: 3, shop: s > 0 ? 1 : 0, sides: 1 });
    put(s * 37.5, -86.4, Math.PI, { w: 11, d: 9.5, floors: 4, sides: 1 });
    put(s * 39.5, -120.5, 0, { w: 13, d: 10, floors: 3, sides: 1, hip: 1 });
    put(s * 53, -104, (-s * Math.PI) / 2, { w: 12, d: 9, floors: 4, sides: 1, hip: 1 });
  }
  // clock tower at the end of the axis
  {
    at1(0, 0, -219);
    const t = 7.4;
    for (const [m, y0, y1, q] of [
      ['stone', 0, 14, 0],
      ['wallC', 14, 27, 0.25],
      ['stone', 27, 34, 0.1],
    ]) {
      const W = t - q * 2;
      for (const [o, tt] of [
        [
          [-W / 2, 0, W / 2],
          [1, 0],
        ],
        [
          [W / 2, 0, -W / 2],
          [-1, 0],
        ],
        [
          [W / 2, 0, W / 2],
          [0, -1],
        ],
        [
          [-W / 2, 0, -W / 2],
          [0, 1],
        ],
      ]) {
        const f = { o: [o[0], y0, o[2]], t: tt },
          H = y1 - y0,
          hs = [];
        if (m === 'stone' && y0 === 0) {
          if (tt[0] === 1) hs.push({ x0: W / 2 - 1.3, x1: W / 2 + 1.3, y0: 0, y1: 4.4, d: 0.8 });
          hs.push({ x0: W / 2 - 0.45, x1: W / 2 + 0.45, y0: 7.5, y1: 10.5 });
        } else if (y0 === 14) for (const yy of [2, 6.5]) hs.push({ x0: W / 2 - 0.5, x1: W / 2 + 0.5, y0: yy, y1: yy + 2.4 });
        else for (const x of [1.0, 2.75, 4.5]) hs.push({ x0: x, x1: x + 1.35, y0: 1.2, y1: 5.4, d: 0.7 });
        A.face(m, f, W, H, hs, { depth: 0.4 });
        for (const h of hs) if (h.y1 - h.y0 < 3.1 && y0 < 27) A.window(f, h, [h.y0 | 0, 40 + (y0 | 0)], 0, { d: 0.3 });
        if (y0 === 0 && tt[0] === 1) {
          A.bar('door', f, W / 2 - 1.3, W / 2 + 1.3, 0, 4.4, -0.8, -0.7);
          for (let i = 0; i < 4; i++) A.bar('iron', f, W / 2 - 1.2, W / 2 + 1.2, 0.6 + i * 1.1, 0.72 + i * 1.1, -0.7, -0.66);
        }
        if (y0 === 14) {
          const c = A.at(f, W / 2, 10.9, 0.12),
            g = new THREE.CylinderGeometry(1.75, 1.75, 0.16, 48).rotateX(Math.PI / 2),
            M = mat4(c[0], c[1], c[2], Math.atan2(-tt[1], tt[0]));
          B.geoAdd('ivory', g, M);
          B.geoAdd('brass', new THREE.TorusGeometry(1.8, 0.1, 10, 48), M.clone());
          for (let i = 0; i < 12; i++) {
            const a = i * 0.5236;
            B.geoAdd(
              'black',
              new THREE.BoxGeometry(0.09, 0.34, 0.04),
              M.clone()
                .multiply(new THREE.Matrix4().makeRotationZ(a))
                .multiply(mat4(0, 1.42, 0.09))
            );
          }
          for (const [L, a, ww] of [
            [1.02, -2.2, 0.13],
            [1.45, 0.62, 0.08],
          ])
            B.geoAdd(
              'black',
              new THREE.BoxGeometry(ww, L, 0.04),
              M.clone()
                .multiply(new THREE.Matrix4().makeRotationZ(a))
                .multiply(mat4(0, L / 2 - 0.15, 0.12))
            );
        }
      }
      for (const y of [y1]) {
        B.box('trim', 0, y, 0, W + 0.9, 0.45, W + 0.9, { b: 0.04 });
        B.box('trim', 0, y - 0.35, 0, W + 0.5, 0.3, W + 0.5, { b: 0.03 });
      }
      B.box('trim', 0, y0 + 0.3, 0, W + 0.24, 0.6, W + 0.24, { b: 0.02 });
    }
    B.col(0, 17, 0, 7.6, 34, 7.6);
    const ap = [0, 47, 0],
      h = t / 2 + 0.5;
    for (const [a, b] of [
      [
        [-h, h],
        [h, h],
      ],
      [
        [h, h],
        [h, -h],
      ],
      [
        [h, -h],
        [-h, -h],
      ],
      [
        [-h, -h],
        [-h, h],
      ],
    ]) {
      const n = V3(a[1] + b[1] ? 0 : a[0] + b[0], 0, 0);
      void n;
      const m = B.mesher('roof'),
        q = m.p.length / 3,
        P = [[a[0], 34.2, a[1]], [b[0], 34.2, b[1]], ap].map(v => V3(...v).applyMatrix4(B.T)),
        nn = V3().crossVectors(P[1].clone().sub(P[0]), P[2].clone().sub(P[0])).normalize();
      P.forEach((p, i) => m.v(p.x, p.y, p.z, nn.x, nn.y, nn.z, i === 2 ? h : i * h * 2, i === 2 ? 13 : 0, [1, 1, 1]));
      m.i.push(q, q + 1, q + 2);
    }
    B.tube(
      'brass',
      [
        [0, 46.6, 0],
        [0, 50.5, 0],
      ],
      t => 0.1 * (1 - t) + 0.02,
      8
    );
    B.geoAdd('brass', new THREE.SphereGeometry(0.38, 18, 12), mat4(0, 47.6, 0));
    B.geoAdd(
      'brass',
      new THREE.LatheGeometry(
        [
          [0.02, 1.35],
          [0.35, 1.32],
          [0.55, 1.1],
          [0.65, 0.6],
          [0.85, 0.15],
          [1.02, 0],
          [0.94, 0.02],
          [0.6, 0.6],
          [0.4, 1.1],
        ]
          .reverse()
          .map(p => new THREE.Vector2(...p)),
        32
      ),
      mat4(0, 29.4, 0)
    );
  }
  // paving
  at1();
  const S = (m, x0, x1, z0, z1, y, k) =>
    B.sheet(m, k ? Math.ceil((x1 - x0) / 3) : 1, k ? Math.ceil((z1 - z0) / 3) : 1, (u, v) => {
      const x = lerp(x0, x1, u),
        z = lerp(z0, z1, v);
      return [x, y, z, [1, 1, 1], x, z];
    });
  S('cobble', -4.4, 4.4, -210, -78.9, 0.03, 1);
  S('cobble', -47, 47, -108.2, -99.8, 0.032, 1);
  for (const s of [-1, 1])
    for (const [z0, z1] of [
      [-210, -117],
      [-90, -80],
    ]) {
      const z = (z0 + z1) / 2;
      B.box('trim', s * 4.5, 0.06, z, 0.18, 0.16, z1 - z0, { b: 0.01 });
      S('pave', Math.min(s * 4.55, s * 6.95), Math.max(s * 4.55, s * 6.95), z0, z1, 0.125, 1);
    }
  {
    const g = new THREE.CircleGeometry(15.6, 72).rotateX(-Math.PI / 2),
      P = g.attributes.position,
      U = g.attributes.uv;
    for (let i = 0; i < U.count; i++) U.setXY(i, P.getX(i), P.getZ(i));
    B.geoAdd('pave', g, mat4(0, 0.045, -104));
    const g2 = new THREE.RingGeometry(5.2, 5.6, 72, 1).rotateX(-Math.PI / 2);
    B.geoAdd('trim', g2, mat4(0, 0.055, -104));
  }
  S('pave', -31, 31, -118, -115.4, 0.04, 1);
  S('pave', -44, 44, -92.6, -90.2, 0.04, 1);
  // fountain: it catches the water that leaves the terrace
  {
    at1(-4.9, 0, -5);
  }
  at1(0, 0, -104);
  const ring = (R, h, th, m) => {
    B.geoAdd(
      m,
      new THREE.LatheGeometry(
        [
          [R - th, 0.0],
          [R - th, h - 0.05],
          [R - th + 0.04, h],
          [R + 0.06, h],
          [R + 0.1, h - 0.06],
          [R + 0.02, h - 0.16],
          [R - 0.02, 0.18],
          [R + 0.12, 0.1],
          [R + 0.12, 0],
        ]
          .reverse()
          .map(p => new THREE.Vector2(...p)),
        64
      ),
      mat4(0, 0, 0)
    );
  };
  ring(3.3, 0.62, 0.34, 'basin');
  B.geoAdd(
    'basin',
    new THREE.LatheGeometry(
      [
        [0.62, 0.1],
        [0.5, 0.35],
        [0.26, 0.6],
        [0.24, 1.2],
        [0.34, 1.45],
        [0.9, 1.66],
        [1.28, 1.86],
        [1.22, 1.9],
        [0.7, 1.74],
        [0.14, 1.72],
        [0.12, 2.3],
        [0.2, 2.5],
        [0.5, 2.62],
        [0.62, 2.75],
        [0.56, 2.76],
        [0.1, 2.68],
      ].map(p => new THREE.Vector2(...p)),
      48
    ),
    mat4(0, 0, 0)
  );
  W1.col.cyl(0, 0.4, -104, 3.45, 0.5);
  W1.col.cyl(0, 1.2, -104, 0.6, 1.4);
  for (let i = 0; i < 10; i++) {
    const a = i * 0.6283 + 0.3;
    B.at(L1(Math.cos(a) * 9.2, 0, -104 + Math.sin(a) * 9.2, -a - Math.PI / 2));
    if (i % 2) {
      for (const s of [-1, 1]) B.box('iron', s * 0.7, 0.22, 0, 0.06, 0.44, 0.42);
      for (let j = 0; j < 4; j++) B.box('wood', 0, 0.46, -0.17 + j * 0.115, 1.7, 0.035, 0.1, { b: 0.008 });
      for (let j = 0; j < 3; j++) B.box('wood', 0, 0.62 + j * 0.13, 0.25 + j * 0.03, 1.7, 0.1, 0.03, { b: 0.008, rx: 0.2 });
      B.col(0, 0.4, 0, 1.7, 0.8, 0.6);
    }
  }
  for (const s of [-1, 1])
    for (let z = -86; z > -206; z -= 16)
      if (Math.abs(z + 104) > 15) {
        lamppost(B, at1, s * 4.95, z, 0, -s);
        W1.col.cyl(s * 4.95, 2, z, 0.12, 2);
      }
  for (const [x, z] of [
    [-14, -96],
    [14, -96],
    [-14, -112.5],
    [14, -112.5],
    [-28, -98.6],
    [28, -98.6],
    [-3.2, -78.2],
    [3.2, -78.2],
  ]) {
    lamppost(B, at1, x, z, 1);
    W1.col.cyl(x, 2, z, 0.12, 2);
  }
  // brass ring of the lift and railings by the landing
  at1(0, 0, -91);
  for (const R of [0.95, 0.72]) B.geoAdd('brass', new THREE.TorusGeometry(R, 0.018, 8, 64).rotateX(Math.PI / 2), mat4(0, 0.05, 0));
  for (const s of [-1, 1]) W1.col.box(s * 2.55, 0.5, -70, 0.22, 1.4, 9);
  at1();
  await cafe(w, W1, ctx, B, at1);
  // the pond
  const pw = makeMaterial(w, {
      glass: 1,
      transparent: true,
      two: true,
      op: 0.55,
      tint: [0.02, 0.045, 0.045],
      r: [0, 0.05],
      spec: 1.4,
      frag: {
        normal:
          '{ vec2 q = vWP.xz*1.1; float t = uTime*1.1; float r_ = length(vWP.xz-vec2(37.,-52.)); vec2 d_ = normalize(vWP.xz-vec2(37.,-52.)+1e-3); vec2 g = d_*cos(r_*4.-t*6.)*.35*exp(-r_*.28) + vec2(vn(q+t)-vn(q+t+.2), vn(q-t)-vn(q-t+.2))*.8; normal = normalize(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz*.6); }',
      },
    }),
    pm = new THREE.Mesh(new THREE.CircleGeometry(POND[2] * 1.15, 48).rotateX(-Math.PI / 2), pw);
  L1(POND[0], -0.62, POND[1]).decompose(pm.position, pm.quaternion, pm.scale);
  pm.renderOrder = 18;
  w.add(pm);
  const fw = new THREE.Mesh(new THREE.CircleGeometry(3.0, 48).rotateX(-Math.PI / 2), pw);
  L1(0, 0.48, -104).decompose(fw.position, fw.quaternion, fw.scale);
  fw.renderOrder = 18;
  w.add(fw);
  const f2 = new THREE.Mesh(new THREE.CircleGeometry(1.2, 32).rotateX(-Math.PI / 2), pw);
  L1(0, 1.86, -104).decompose(f2.position, f2.quaternion, f2.scale);
  f2.renderOrder = 18;
  w.add(f2);
  {
    const L = (x, y, z, wd, h, ry) =>
      cascade(w, {
        m: F1.clone().multiply(mat4(x, y, z, ry)),
        w: wd,
        h,
        dir: -1,
        layers: 1,
        speed: 3.2,
        alpha: 0.5,
        col: [0.55, 0.56, 0.62],
        spread: 0.2,
        prof: t => 0.1 * (1 - t),
      });
    for (let i = 0; i < 8; i++) {
      const a = i * 0.7854;
      L(Math.cos(a) * 1.3, 0.5, -104 + Math.sin(a) * 1.3, 0.85, 1.36, Math.PI / 2 - a);
    }
    L(0, 1.9, -104, 0.3, 2.6, 0.4);
  }
}
function lamppost(B, at1, x, z, twin = 0, side = 1, M) {
  if (M) B.at(M);
  else at1(x, 0, z, twin ? 0.4 : 0);
  B.tube(
    'iron',
    [
      [0, 0, 0],
      [0, 0.12, 0],
      [0, 0.5, 0],
      [0, 1.0, 0],
      [0, 3.4, 0],
    ],
    t => (t < 0.05 ? 0.17 : t < 0.2 ? 0.1 : 0.05 - 0.015 * t),
    12
  );
  B.geoAdd('iron', new THREE.TorusGeometry(0.1, 0.02, 8, 20).rotateX(Math.PI / 2), mat4(0, 1.05, 0));
  for (const s of twin ? [-1, 1] : [side]) {
    B.tube(
      'iron',
      [
        [0, 3.1, 0],
        [s * 0.18, 3.42, 0],
        [s * 0.42, 3.55, 0],
        [s * 0.55, 3.46, 0],
      ],
      0.018,
      7
    );
    B.tube(
      'iron',
      [
        [s * 0.55, 3.5, 0],
        [s * 0.55, 3.4, 0],
        [s * 0.55, 3.36, 0],
      ],
      t => 0.03 + 0.13 * t,
      12
    );
    B.tube(
      'lite',
      [
        [s * 0.55, 3.35, 0],
        [s * 0.55, 3.24, 0],
        [s * 0.55, 3.08, 0],
        [s * 0.55, 3.02, 0],
      ],
      t => 0.115 * Math.sqrt(1 - (t * 0.92) ** 3),
      12
    );
  }
  if (!twin)
    B.tube(
      'iron',
      [
        [0, 3.4, 0],
        [0, 3.62, 0],
      ],
      t => 0.03 * (1 - t) + 0.004,
      8
    );
}

// a small café you can walk into; the lake is its sky
async function cafe(w, W1, ctx, B, at1) {
  const X = 30.6,
    Z = -98.0;
  void X;
  void Z;
  const ox = -20.5,
    oz = -86.0;
  void ox;
  void oz;
  const x0 = 47,
    z0 = -93,
    W = 8,
    D = 6.4,
    H = 3.5,
    C = [-44, -78];
  void x0;
  void z0;
  const cx = C[0] + 26,
    cz = -74.2;
  at1(cx, 0, cz, Math.PI);
  B.box('trim', 0, -0.06, 0, W + 0.6, 0.2, D + 0.6, { b: 0.01 });
  B.box('wood', 0, 0.045, 0, W, 0.03, D, { b: 0 });
  B.wall('wallC', [-W / 2, -D / 2], [W / 2, -D / 2], 0, H, 0.24, [], { b: 0 });
  B.wall('wallC', [-W / 2, -D / 2], [-W / 2, D / 2], 0, H, 0.24, [[1.6, 4.4, 0.9, 2.7]], { b: 0 });
  B.wall('wallC', [W / 2, -D / 2], [W / 2, D / 2], 0, H, 0.24, [[1.6, 4.4, 0.9, 2.7]], { b: 0 });
  for (const x of [-2.33, 2.33]) B.box('glassr', x, 1.7, D / 2, 2.65, 2.4, 0.02, { b: 0 });
  B.wall(
    'green',
    [-W / 2, D / 2],
    [W / 2, D / 2],
    0,
    H,
    0.16,
    [
      [0.35, 3.0, 0.5, 2.9],
      [3.35, 4.65, 0, 2.55],
      [5.0, 7.65, 0.5, 2.9],
    ],
    { b: 0 }
  );
  void ctx;
  const n = 5;
  for (let i = 0; i <= n; i++) {
    const x = -W / 2 + (W * i) / n;
    for (const s of [-1, 1])
      B.box('iron', x, H + 0.72, (s * D) / 4, 0.06, 0.1, Math.hypot(D / 2, 1.4) + 0.1, { rx: s * Math.atan2(1.4, D / 2) });
  }
  for (const s of [-1, 1]) {
    B.box('iron', 0, H + 0.05, (s * D) / 2, W + 0.3, 0.16, 0.28);
    B.box('glassr', 0, H + 0.75, (s * D) / 4, W, 0.012, Math.hypot(D / 2, 1.4), { rx: s * Math.atan2(1.4, D / 2), b: 0 });
    const X = (s * W) / 2;
    for (const [xx, nx] of [
      [X - 0.1, -1],
      [X + 0.1, 1],
    ]) {
      const m = B.mesher('wallC'),
        q = m.p.length / 3,
        nn = V3(nx, 0, 0).transformDirection(B.T);
      for (const v of [
        [xx, H, D / 2],
        [xx, H, -D / 2],
        [xx, H + 1.4, 0],
      ]) {
        const p = V3(...v).applyMatrix4(B.T);
        m.v(p.x, p.y, p.z, nn.x, nn.y, nn.z, v[2], v[1], [1, 1, 1]);
      }
      nx > 0 ? m.i.push(q, q + 1, q + 2) : m.i.push(q + 1, q, q + 2);
    }
    for (const s2 of [-1, 1])
      B.box('iron', X, H + 0.72, (s2 * D) / 4, 0.26, 0.12, Math.hypot(D / 2, 1.4) + 0.1, { rx: s2 * Math.atan2(1.4, D / 2) });
    B.box('glassr', X, 1.8, 0.2, 0.02, 1.8, 2.8, { b: 0 });
  }
  B.box('iron', 0, H + 1.45, 0, W + 0.2, 0.12, 0.14);
  B.box('door', -1.1, 0.55, -1.55, 4.8, 1.0, 0.55, { b: 0.01, col: true });
  B.box('basin', -1.1, 1.08, -1.55, 5.0, 0.05, 0.72, { b: 0.01 });
  for (const y of [1.35, 1.85, 2.35]) B.box('door', -0.4, y, -D / 2 + 0.28, 5.8, 0.04, 0.3, { b: 0.005 });
  for (const x of [-1.9, 0.2, 2.3]) {
    B.tube(
      'iron',
      [
        [x, H + 1.35, 0.3],
        [x, 2.35, 0.3],
      ],
      0.008,
      5
    );
    B.tube(
      'iron',
      [
        [x, 2.42, 0.3],
        [x, 2.3, 0.3],
        [x, 2.16, 0.3],
      ],
      t => 0.03 + 0.17 * t,
      18
    );
    B.tube(
      'lite',
      [
        [x, 2.2, 0.3],
        [x, 2.1, 0.3],
      ],
      0.06,
      12
    );
  }
  const P = [
      [-2.5, 1.55],
      [0.2, 1.75],
      [2.6, 1.3],
      [2.7, -0.8],
    ],
    M = (x, y, z, ry = 0, s = 1) => L1(cx, 0, cz, Math.PI).multiply(mat4(x, y, z, ry, s)),
    loc = (x, y, z) => {
      const v = V3(x, y, z).applyMatrix4(mat4(cx, 0, cz, Math.PI));
      return [v.x, v.y, v.z];
    };
  for (const [x, z] of P) {
    B.tube(
      'iron',
      [
        [x, 0.06, z],
        [x, 0.09, z],
        [x, 0.74, z],
      ],
      t => (t < 0.1 ? 0.24 : 0.025),
      20
    );
    B.tube(
      'basin',
      [
        [x, 0.735, z],
        [x, 0.765, z],
      ],
      0.36,
      32
    );
    const q = loc(x, 0.4, z);
    W1.col.cyl(q[0], 0.4, q[2], 0.34, 0.4);
  }
  B.build;
  const mm = [];
  for (const [i, [x, z]] of P.entries())
    for (const a of [0.4 + i, 0.4 + i + Math.PI])
      mm.push(w.model('dining_chair_02', { m: M(x + Math.sin(a) * 0.62, 0.06, z + Math.cos(a) * 0.62, a + Math.PI) }));
  mm.push(
    w.model('potted_plant_01', { m: M(3.5, 0.06, 2.6) }),
    w.model('potted_plant_02', { m: M(-3.5, 0.06, 2.5) }),
    w.model('wall_clock', { m: M(-2.9, 2.75, -D / 2 + 0.14) }).catch(() => 0),
    w.model('hanging_picture_frame_01', { m: M(3.2, 1.5, -D / 2 + 0.14) }),
    w.model('outdoor_table_chair_set_01', { m: M(-6.2, 0, 4.0, 0.4) }),
    w.model('outdoor_table_chair_set_01', { m: M(5.8, 0, 4.4, -0.5) }),
    w.model('covered_car', { m: L1(5.9 + 28, 0.04, -101.6, 1.57) })
  );
  await Promise.all(mm);
  W1.col.box(33.9, 0.7, -101.6, 2.2, 0.7, 0.9);
  const cw = V3(cx, 0, cz),
    p = wp(cx, 2.2, cz);
  w.shelter([{ b0: [-W / 2, HC - H - 1.6, -D / 2], b1: [W / 2, HC + 0.1, D / 2], p, c: [3.4, 2.2, 1.15], amb: 0.75, spec: 0.6 }]);
  void cw;
  for (const [m, x, y, z, label, s, say] of [
    ['croissant', -2.4, 1.11, -1.5, 'Croissant'],
    ['carrot_cake', -1.5, 1.11, -1.55, 'Carrot cake'],
    ['vintage_electric_kettle', 0.5, 1.11, -1.6, 'Kettle'],
    ['tea_set_01', 0.2, 0.77, 1.75, 'Tea', 0.62, 'It pours toward the ceiling of the world, exactly as it should.'],
    ['boombox', 1.1, 1.11, -1.6, 'Radio', 0.8],
    ['wine_bottles_01', -2.6, 1.37, -2.9, 'Bottle'],
    ['brass_vase_02', -0.8, 1.37, -2.9, 'Vase'],
    ['ceramic_vase_01', 0.9, 1.37, -2.9, 'Vase'],
    ['jug_01', -1.8, 1.87, -2.9, 'Jug'],
    ['ceramic_vase_03', 0.2, 1.87, -2.9, 'Vase'],
    ['wooden_bowl_01', 1.8, 1.87, -2.9, 'Bowl'],
    ['book_encyclopedia_set_01', -2.6, 2.37, -2.9, 'Book'],
    ['food_pomegranate_01', 2.65, 0.77, 1.3, 'Pomegranate'],
    ['football', 4.9, 0.12, 3.6, 'Ball', 1, 'Throw it. It knows which way is down.'],
  ]) {
    const q = loc(x, y, z);
    await new Item({ m, p: q, label, s: s || 1, ry: x * 3, frame: 1, onPick: say ? g => g.ui.say(say) : null }).init(w);
  }
}

// houses for the islands that only ever stay far away
function lowTown(w, defs, cache) {
  const B = new Builder(w, defs, { cache, seed: 77, col: false }).at(),
    A = new Arch(B),
    r = rng(5),
    walls = ['wallA', 'wallC', 'wallB', 'wallE', 'wallD', 'brick'];
  for (let i = 0; i < 30; i++) {
    const a = i * 2.4,
      R = 8 + 9.2 * Math.sqrt(i) * 1.35;
    B.at(Math.cos(a) * R, 0, Math.sin(a) * R * 1.3, Math.round(r() * 4) * 1.571 + 0.2);
    A.townhouse({
      w: r.range(9, 16),
      d: r.range(8, 11),
      floors: 3 + r.int(5),
      wall: walls[i % 6],
      seed: 300 + i,
      lo: 1,
      sides: 1,
      hip: r() < 0.5,
    });
  }
  B.at();
  const o = a => 1 + 0.1 * Math.sin(a * 3 + 2) + 0.07 * Math.sin(a * 5);
  B.sheet(
    'ground',
    56,
    10,
    (u, v) => {
      const a = u * 6.2832,
        k = 1 - v,
        R = 92 * o(a) * k;
      return [Math.sin(a) * R, -sm(0.86, 1, k) * 8, Math.cos(a) * R * 1.25, [1, 1, 1], Math.sin(a) * R, Math.cos(a) * R];
    },
    { flip: true }
  );
  B.sheet(
    'rockb',
    56,
    16,
    (u, v) => {
      const a = u * 6.2832,
        k = 1 - v * 0.99,
        R = 92 * o(a) * (k + 0.06 * Math.sin(v * 3.1)),
        x = Math.sin(a) * R,
        z = Math.cos(a) * R * 1.25;
      return [
        x,
        -8 - Math.sin(Math.min(1, v * 1.4) * 1.57) * (22 + 26 * fbm2(x * 0.03, z * 0.03, 4)) - 14 * v,
        z,
        [1, 1, 1],
        u * 120,
        v * 60,
      ];
    },
    { flip: false }
  );
  const out = B.build();
  const L = Object.values(out);
  L.forEach(m => m.removeFromParent());
  return L;
}

// ---- road, terrace -------------------------------------------------------------------------------------------------------
function ribbon(w) {
  const N = 480,
    P = t => {
      const s = t * t * t * (t * (t * 6 - 15) + 10);
      return V3(9.5 * Math.sin(Math.PI * t) ** 2, HC * s, lerp(Z0, Z1, t));
    },
    pts = [],
    len = [0];
  for (let i = 0; i <= N; i++) {
    pts.push(P(i / N));
    if (i) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
  }
  const L = len[N],
    M = [];
  for (let i = 0; i <= N; i++) {
    const T =
        i === 0 || i === N
          ? V3(0, 0, -1)
          : pts[i + 1]
              .clone()
              .sub(pts[i - 1])
              .normalize(),
      t = i / N,
      k = sm(0.1, 0.9, t),
      U = V3(0, 1, 0)
        .addScaledVector(T, -T.y)
        .normalize()
        .applyAxisAngle(T, Math.PI * k),
      X = V3().crossVectors(T, U).normalize();
    M.push(new THREE.Matrix4().makeBasis(X, U, T.clone().negate()).setPosition(pts[i]));
  }
  const a = V3(),
    b = V3(),
    q = new THREE.Quaternion(),
    q2 = new THREE.Quaternion(),
    s1 = V3();
  void w;
  return {
    L,
    M: s => {
      let lo = 0,
        hi = N;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        len[m] <= s ? (lo = m) : (hi = m);
      }
      const f = clamp((s - len[lo]) / (len[hi] - len[lo]), 0, 1);
      M[lo].decompose(a, q, s1);
      M[hi].decompose(b, q2, s1);
      return new THREE.Matrix4().compose(a.lerp(b, f), q.slerp(q2, f), V3(1, 1, 1));
    },
  };
}
function furnish(B, road) {
  const K = (s, x = 0) => road.M(s).multiply(new THREE.Matrix4().makeTranslation(x, 0, 0));
  for (const s of [-1, 1]) {
    const pts = [[], []];
    for (let d = 0; d <= road.L; d += 0.8) {
      const M = K(d, s * 2.3);
      pts[0].push(V3(0, 1.0, 0).applyMatrix4(M));
      pts[1].push(V3(0, 0.32, 0).applyMatrix4(M));
    }
    B.at();
    B.tube('iron', pts[0], 0.03, 8, { cap: false });
    B.tube('iron', pts[1], 0.014, 6, { cap: false });
    for (let d = 0.1; d < road.L; d += 0.22) {
      B.at(K(d, s * 2.3));
      const post = Math.round((d - 0.1) / 0.22) % 9 === 0;
      post ? B.box('iron', 0, 0.58, 0, 0.05, 0.92, 0.05, { b: 0.004 }) : B.box('iron', 0, 0.66, 0, 0.012, 0.68, 0.012, { b: 0, flat: 1 });
    }
  }
  for (let i = 0; i < 8; i++) lamppost(B, null, 0, 0, 0, i % 2 ? -1 : 1, K(5 + (i * (road.L - 10)) / 7, (i % 2 ? 1 : -1) * 2.12));
  B.at();
}
function terrace(w, B, road) {
  void road;
  const S = (m, x0, x1, z0, z1, y) =>
    B.sheet(m, Math.ceil(x1 - x0), Math.ceil(z1 - z0), (u, v) => {
      const x = lerp(x0, x1, u),
        z = lerp(z0, z1, v);
      return [x, y, z, [1, 1, 1], x, z];
    });
  S('pave', -7, 7, -9, 1.2, 0);
  B.box('trim', 0, -0.17, -3.9, 14.5, 0.3, 10.7, { b: 0.02 });
  B.box('under', 0, -0.75, -3.9, 13.9, 0.9, 10.1, { b: 0.05 });
  for (let i = 0; i < 5; i++) B.box('under', 0, -1.3 - i * 0.5, -3.9, 12.4 - i * 2.1, 0.6, 8.8 - i * 1.7, { b: 0.1 });
  B.tube(
    'iron',
    [
      [0, -3.6, -3.9],
      [0, -4.4, -3.9],
      [0, -5.4, -3.9],
    ],
    t => 0.5 * (1 - t) + 0.05,
    16
  );
  B.geoAdd('lite', new THREE.SphereGeometry(0.22, 16, 12), mat4(0, -5.6, -3.9));
  const D = { w: 0.95, h: 2.25 };
  B.wall('stone', [-3.1, 0.135], [3.1, 0.135], 0, 3.5, 0.17, [[3.1 - D.w / 2 - 0.005, 3.1 + D.w / 2 + 0.005, 0, D.h + 0.005]], {
    b: 0.002,
  });
  for (const s of [-1, 1]) {
    B.box('stone', s * 3.35, 1.95, 0.2, 0.7, 3.9, 0.7, { b: 0.03, col: true });
    B.box('trim', s * 3.35, 3.98, 0.2, 0.86, 0.16, 0.86, { b: 0.02 });
    B.geoAdd('trim', new THREE.SphereGeometry(0.26, 24, 16), mat4(s * 3.35, 4.3, 0.2));
    B.tube(
      'iron',
      [
        [s * 1.5, 2.45, -0.02],
        [s * 1.5, 2.56, -0.16],
        [s * 1.5, 2.48, -0.26],
      ],
      0.014,
      7
    );
    B.tube(
      'iron',
      [
        [s * 1.5, 2.5, -0.26],
        [s * 1.5, 2.42, -0.26],
        [s * 1.5, 2.36, -0.26],
      ],
      t => 0.02 + 0.1 * t,
      14
    );
    B.tube(
      'lite',
      [
        [s * 1.5, 2.35, -0.26],
        [s * 1.5, 2.08, -0.26],
      ],
      t => 0.085 * (1 - 0.25 * t),
      14
    );
  }
  B.box('trim', 0, 3.56, 0.14, 6.0, 0.14, 0.42, { b: 0.02 });
  B.wall('stone', [-7, 0.2], [-3.7, 0.2], 0, 1.0, 0.3, [], { b: 0.01 });
  B.wall('stone', [3.7, 0.2], [7, 0.2], 0, 1.0, 0.3, [], { b: 0.01 });
  const bal = (a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.round(L / 0.24),
      ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]),
      mx = (a[0] + b[0]) / 2,
      mz = (a[1] + b[1]) / 2;
    B.box('trim', mx, 0.06, mz, L, 0.12, 0.26, { ry, b: 0.01 });
    B.box('trim', mx, 0.98, mz, L, 0.12, 0.28, { ry, b: 0.02 });
    w.col.box(mx, 0.5, mz, L / 2, 0.55, 0.13, ry);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n,
        x = lerp(a[0], b[0], k),
        z = lerp(a[1], b[1], k);
      B.tube(
        'trim',
        [0, 0.1, 0.25, 0.4, 0.6, 0.8, 0.92, 1].map(t => [x, 0.12 + t * 0.8, z]),
        t => [0.07, 0.045, 0.075, 0.085, 0.05, 0.038, 0.06, 0.07][Math.round(t * 7)],
        9,
        { cap: false }
      );
    }
    for (const p of [a, b]) {
      B.box('trim', p[0], 0.58, p[1], 0.34, 1.16, 0.34, { b: 0.02 });
      B.box('trim', p[0], 1.2, p[1], 0.42, 0.09, 0.42, { b: 0.02 });
    }
  };
  bal([-6.95, 0.1], [-6.95, -8.9]);
  bal([6.95, 0.1], [6.95, -8.9]);
  bal([-6.95, -8.95], [-2.5, -8.95]);
  bal([2.5, -8.95], [6.95, -8.95]);
  for (const [x, z] of [
    [-6.95, -8.95],
    [6.95, -8.95],
    [-6.95, 0.5],
    [6.95, 0.5],
  ]) {
    B.tube(
      'cable',
      [
        [x, 1.2, z],
        [x, HC + 0.5, z],
      ],
      0.035,
      8,
      { uv: 1 }
    );
    B.tube(
      'iron',
      [
        [x, 1.24, z],
        [x, 1.7, z],
      ],
      t => 0.09 - 0.05 * t,
      12
    );
  }
  for (const s of [-1, 1]) lamppost(B, null, 0, 0, 1, 1, mat4(s * 5.9, 0, -7.9, 0));
  B.at(4.9, 0, -5);
  B.geoAdd(
    'basin',
    new THREE.LatheGeometry(
      [
        [1.05, 0],
        [1.05, 0.1],
        [0.92, 0.16],
        [0.96, 0.46],
        [1.08, 0.54],
        [1.06, 0.6],
        [0.9, 0.58],
        [0.84, 0.5],
        [0.8, 0.2],
        [0.02, 0.16],
      ].map(p => new THREE.Vector2(...p)),
      56
    )
  );
  w.col.cyl(4.9, 0.3, -5, 1.06, 0.32);
  B.at();
  for (const R of [0.95, 0.72]) B.geoAdd('brass', new THREE.TorusGeometry(R, 0.018, 8, 64).rotateX(Math.PI / 2), mat4(-4.6, 0.012, -5.2));
  for (let i = 0; i < 12; i++) {
    const a = i * 0.5236;
    B.box('brass', -4.6 + Math.cos(a) * 0.835, 0.008, -5.2 + Math.sin(a) * 0.835, 0.16, 0.012, 0.03, { ry: -a });
  }
  const bw = makeMaterial(w, { glass: 1, transparent: true, op: 0.5, tint: [0.02, 0.05, 0.05], r: [0, 0.04], spec: 1.4 }),
    m = new THREE.Mesh(new THREE.CircleGeometry(0.9, 40).rotateX(-Math.PI / 2), bw);
  m.position.set(4.9, 0.5, -5);
  m.renderOrder = 18;
  w.add(m);
}

// ---- things that grow ------------------------------------------------------------------------------------------------
async function greenery(w, W1, G) {
  const S = new Scatter(w, { cell: 14 }),
    R = rng(31),
    free = (x, z, m = 0) => {
      if (rho(x, z) > 0.87) return 0;
      if (z < -70 + m && Math.abs(x) < 47) return 0;
      if (z < -76 && Math.abs(x) < 60 && Math.abs(z + 104) < 24) return 0;
      if (Math.abs(x) < 3.6 + m && z < -46) return 0;
      if (Math.hypot(x - POND[0], z - POND[1]) < POND[2] * 1.12 + m) return 0;
      if (Math.abs(x + 18) < 5.4 + m && Math.abs(z + 74.2) < 4.6 + m) return 0;
      return 1;
    };
  const sp = [
      ['jacaranda_tree', 0.34, 0.66, 46, 0.3, 20],
      ['tree_small_02', 1.6, 2.5, 26, 0.4, 5],
      ['island_tree_02', 1.4, 2.6, 34, 0.4, 4],
    ],
    taken = [];
  for (const [n, s0, s1, cnt, fx, h] of sp) {
    const L = [];
    for (let i = 0; i < 4000 && L.length < cnt; i++) {
      const x = R.range(-62, 62),
        z = R.range(-215, 48);
      if (!free(x, z, 2.5) || taken.some(t => Math.hypot(t[0] - x, t[1] - z) < 4.6)) continue;
      taken.push([x, z]);
      const s = R.range(s0, s1);
      L.push(L1(x, g1(x, z) - 0.08, z, R() * 6.28, s));
      W1.col.cyl(x, 1.5, z, 0.16 * Math.min(1.6, s + 0.4), 2);
    }
    if (n === 'tree_small_02')
      for (const [x, z] of [
        [-10.5, -94.5],
        [10.5, -94.5],
        [-10.5, -113.5],
        [10.5, -113.5],
      ]) {
        L.push(L1(x, 0, z, x, 1.25));
        W1.col.cyl(x, 1.5, z, 0.14, 2);
      }
    const ld = await speciesLods(w, n, { x: foliage(fx), dists: [n[0] === 'j' ? 15 : 11, 46] }),
      Mi = await loadModel(n + '_lod1'),
      pr = Mi.variants[0].prims.map((p, i) => ({ geo: p.geo, mat: ld[1].prims[i].mat, info: p.info })),
      imp = impostor(
        w,
        pr.map(p => ({ geo: p.geo, mat: { alphaToCoverage: !!p.info.op, userData: p.mat.userData } })),
        { box: boxOf(pr), size: 160, trans: 0.3 }
      );
    S.add([...ld, { prims: [imp], dist: 420, cast: false }], L, { h });
    if (n === 'island_tree_02') {
      const V = [];
      for (let i = 0; i < 30000 && V.length < 2600; i++) {
        const a = R() * 6.283,
          r = 60 + Math.sqrt(R()) * 460,
          x = Math.cos(a) * r,
          z = -60 + Math.sin(a) * r,
          y = G(x, z);
        if (y < LAKE + 1.2 || y > LAKE + 60 || fbm2(x * 0.012, z * 0.012, 3) < 0.46) continue;
        V.push(mat4(x, y - 0.4, z, R() * 6.28, R.range(2.2, 4.2)));
      }
      S.add([{ prims: [imp], dist: 900, cast: false }], V, { h: 4, cell: 60 });
    }
  }
  // grass, clover-high, in tufts; flowers and shrubs
  const tuft = seed => {
      const r = rng(seed),
        M = new Mesher();
      for (let i = 0; i < 44; i++) {
        const a = r() * 6.283,
          d = Math.sqrt(r()) * 0.46,
          x = Math.cos(a) * d,
          z = Math.sin(a) * d,
          h = r.range(0.1, 0.3) * (1.1 - d),
          b = r() * 6.283,
          l = r.range(0.03, 0.12),
          wd = r.range(0.004, 0.008),
          k = r.range(0.7, 1.25),
          g = t => [k * lerp(0.6, 1.35, t), k * lerp(0.62, 1.2, t), k * lerp(0.6, 0.8, t)];
        M.strip(
          [0, 0.55, 1].map(t => {
            const px = x + Math.cos(b) * l * t * t,
              pz = z + Math.sin(b) * l * t * t,
              q = wd * (1 - t * 0.85);
            return [
              [px - Math.sin(b) * q, h * t, pz + Math.cos(b) * q, 0, t, g(t)],
              [px + Math.sin(b) * q, h * t, pz - Math.cos(b) * q, 1, t, g(t)],
            ];
          })
        );
      }
      return M.geo();
    },
    gm = makeMaterial(w, { two: true, vc: 1, tint: [0.13, 0.175, 0.05], r: [0, 0.55], foliage: 1, trans: 0.75, wind: 'bend', flex: 0.1 });
  for (const sd of [3, 8]) {
    const L = [];
    for (let i = 0; i < 60000 && L.length < 7000; i++) {
      const x = R.range(-62, 62),
        z = R.range(-76, 40);
      if (!free(x, z, -0.6) || Math.hypot(x - POND[0], z - POND[1]) < 11) continue;
      L.push(L1(x, g1(x, z), z, R() * 6.28, R.range(0.9, 1.7)));
    }
    S.add([{ prims: [{ geo: tuft(sd), mat: gm }], dist: 25, cast: false }], L, { h: 0.5, cell: 7 });
  }
  for (const [n, v, cnt, s0, s1, fx, dist] of [
    ['shrub_02', 0, 40, 0.8, 1.5, 2, 34],
    ['shrub_02', 2, 34, 0.8, 1.5, 2, 34],
    ['flower_ursinia', 0, 150, 1.6, 2.6, 6, 14],
    ['periwinkle_plant', 0, 90, 1.2, 2, 5, 14],
  ]) {
    const L = [];
    for (let i = 0; i < 9000 && L.length < cnt; i++) {
      const x = R.range(-58, 58),
        z = R.range(-88, 44);
      if (!free(x, z, 0.2) || (n[0] !== 's' && fbm2(x * 0.09 + 3, z * 0.09, 2) < 0.5)) continue;
      L.push(L1(x, g1(x, z) - 0.02, z, R() * 6.28, R.range(s0, s1)));
    }
    S.add(await speciesLods(w, n, { v, x: foliage(fx), lods: [''], dists: [dist], cast: [n[0] === 's'] }), L, { h: 1.5, cell: 9 });
  }
}
