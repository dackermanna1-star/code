// The endless city. Blocks stream in forever, and ahead of you the streets leave the ground and climb into the sky.
import { THREE, V3, rng, mat4, texture, clamp, lerp, fbm2, damp } from '../engine/core.js';
import { World } from '../engine/world.js';
import { makeMaterial } from '../engine/materials.js';
import { Sky } from '../engine/sky.js';
import { Scatter, speciesLods, impostor, boxOf } from '../engine/nature.js';
import { loadModel } from '../engine/core.js';
import { Builder } from '../engine/build.js';
import { Mesher } from '../engine/flora.js';
import { PROTO, Mass, facadeMat, ST, roofKit } from '../engine/facade.js';
import { CARS, LEN, carBody, carParts, carMats } from '../engine/cars.js';
import { Crowd, STRIDE } from '../engine/people.js';
import { park, parkTrees, track, stationLight, lawnMat, onStairs, HOLE, FL, ROOF } from './city_park.js';

export const P = 88,
  HB = 32,
  RC = 76; // pitch, half block, road centre within the pitch (x: blocks centred on 88 i, z: block k spans 88 k .. 88 k + 64)
const mod = (a, n) => ((a % n) + n) % n,
  FLAT = 135,
  RB = 330,
  AMAX = 2.35,
  KH = 0.15;
const hash = (a, b, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
export const canalRow = k => mod(k, 5) === 3; // the street south of block row k is a canal
const parkAt = (i, k) => (i === 0 && k === -1) || (hash(i, k, 5) < 0.07 && !(i === 0 && k === 0));
const T0 = 44,
  green = (axis, i, k, t) => {
    const p = mod(t + hash(i, k, 9) * 8, T0) - (axis ? T0 / 2 : 0);
    return p >= 0 && p < T0 / 2 - 5 ? 2 : p >= 0 && p < T0 / 2 - 2 ? 1 : 0;
  };
const BEND = `{ float s_ = uBE - ${FLAT.toFixed(1)} - wpos.z; if (s_ > 0.) { float a_ = min(s_/${RB.toFixed(1)}, ${AMAX.toFixed(3)}*uBK), e_ = s_-a_*${RB.toFixed(1)}, sa = sin(a_), ca = cos(a_), h_ = wpos.y; wpos.z = uBE - ${FLAT.toFixed(1)} - (${RB.toFixed(1)}-h_)*sa - e_*ca; wpos.y = ${RB.toFixed(1)} - (${RB.toFixed(1)}-h_)*ca + e_*sa; vec3 n_ = inverseTransformDirection(vNormal, viewMatrix); vNormal = normalize((viewMatrix*vec4(n_.x, n_.y*ca-n_.z*sa*-1.*-1., n_.z*ca+n_.y*sa, 0.)).xyz); } }`;
const LAMP = `vec3 lampAt(vec3 p, vec3 n, vec2 l){ vec3 d = vec3(l.x-p.x, 5.9-p.y, l.y-p.z); float d2 = dot(d,d); float c = max(0., dot(n,d*inversesqrt(d2))*.8+.2); float cone = smoothstep(.05,.6,d.y*inversesqrt(d2)+.25); return vec3(1.,.66,.34)*uLamp*c*cone/(1.+d2*.060); }
  vec3 streetLight(vec3 p, vec3 n){ if (p.y < -.6) return vec3(0.); float u = mod(p.x+44.,88.)-44., m = mod(p.z,88.); vec3 o = vec3(p.x-u, 0., p.z-m); vec3 q = vec3(u,p.y,m); float lx = clamp(floor((u-9.)/18.+.5),-2.,1.)*18.+9.; float lz = clamp(floor((m-32.)/21.+.5),-1.,1.)*21.+32.; vec3 r = lampAt(q,n,vec2(lx,69.4))+lampAt(q,n,vec2(lx,m < 20. ? -5.4 : 82.6)); r += lampAt(q,n,vec2(u > 0. ? 37.4 : -37.4,lz))+lampAt(q,n,vec2(u > 0. ? 50.6 : -50.6,lz)); return r; }`;

export async function create(ctx) {
  const w = new World('city', { near: 0.08, far: 4200, aoRadius: 0.7, aoK: 1.0, bloom: 0.055, floorY: -30, speed: 1 });
  w.E0 = 0.5;
  w.expo = { min: 0.08, max: 1.8, bias: 1.12 };
  w.grade = { sat: 1.08, con: 1.18, vig: 0.22, tint: [1.02, 1, 0.98] };
  w.ambient = [0.62, 0.66, 0.78];
  w.loops = [];
  Object.assign(w.u, { uBE: { value: 0 }, uBK: { value: 1 }, uLamp: { value: 1.5 } });
  w.bendPars = 'uniform float uBE, uBK;';
  w.bendGlsl = BEND.replace('n_.z*sa*-1.*-1.', 'n_.z*sa');
  w.fogPars = `uniform float uLamp; ${LAMP}`;
  w.lightGlsl = 'irradiance += streetLight(vWP, wN)*(1.-smoothstep(100.,130.,length(vWP.xz-cameraPosition.xz)));';
  w.bendP = c => {
    const s = w.u.uBE.value - FLAT - c.z;
    if (s <= 0) return;
    const a = Math.min(s / RB, AMAX * w.u.uBK.value),
      e = s - a * RB,
      h = c.y;
    c.z = w.u.uBE.value - FLAT - (RB - h) * Math.sin(a) - e * Math.cos(a);
    c.y = RB - (RB - h) * Math.cos(a) + e * Math.sin(a);
  };
  w.beforeRender = cam => {
    w.u.uBE.value = cam.matrixWorld.elements[14];
  };
  w.fog([0.27, 0.31, 0.41], [1.5, 0.82, 0.44], 0.00092, 0.004, 0);
  w.sky = await Sky.create(w, 'city', {
    rot: -0.42,
    sunE: [10.5, 6.1, 3.1],
    sunEl: 0.4,
    ground: [0.1, 0.095, 0.09],
    gain: 1.05,
    fogFall: '14.',
  });
  w.sunLight({ near: 24, far: 120, size: 2048, depth: 320, radius: 2.2 });
  stationLight(w);
  const d = ctx.doors.get('city'),
    cache = {},
    B = (s = 1) => new Builder(w, defs(w), { cache, seed: s });
  w.B = B;
  const T = track();
  ground(w);
  const S = new Scatter(w, { cell: P }),
    sp = await species(w, S, B);
  home(w, B);
  layout(w, S, sp, T);
  traffic(w, ctx);
  await crowd(w, ctx);
  await park(w, ctx, B, S, T);
  await w.doorway(d, mat4(0, KH, 0, 0));
  S.follow(V3(0, 0, 0), true);
  const inPark = (x, z) => x > -32 && x < 32 && z > -88 && z < -24,
    canal = (x, z) => canalRow(Math.floor(z / P)) && Math.abs(mod(z, P) - RC) < 7.2 && Math.abs(mod(x + 44, P) - 44) < 32.4,
    stair = z => clamp(KH - (Math.floor((HOLE[3] - z) / 0.3 + 1e-4) + 1) * 0.15, FL, KH);
  w.ground = (x, z, y = 1, f = 0) => {
    if (f === 1) return 0;
    if (y < -0.9 && x > -1 && x < 31 && z > -56 && z < HOLE[2] + 0.02) return z > -49.2 ? FL : FL - 1.24;
    if (onStairs(x, z) && (z > -37.55 || y < -1)) return stair(z);
    if (y > 1) {
      const l = w.liftFloor(x, z, y);
      if (l !== null) return l;
      if (y > ROOF - 1 && Math.abs(x) < 6.45 && z > 0.05 && z < 17.2) return ROOF;
    } else {
      const l = w.liftFloor(x, z, y);
      if (l !== null) return l;
    }
    if (canal(x, z)) {
      const t = (mod(z, P) - RC) / 7.2,
        u = Math.abs(mod(x + 44, P) - 44);
      return u < 1.5 ? KH + 1.25 * (1 - t * t) : Math.abs(t) * 7.2 > 6 ? KH : -2;
    }
    return roadAt(x, z) ? 0 : KH;
  };
  w.surface = (x, z, y, f) =>
    f === 1
      ? 'asphalt'
      : y < -0.5
        ? 'stone'
        : y > 10
          ? 'wood'
          : canal(x, z)
            ? 'wood'
            : inPark(x, z)
              ? 'grass'
              : roadAt(x, z)
                ? 'asphalt'
                : 'stone';
  w.objectSurface = () => 'metal';
  w.envAt = V3(0, 7, -12);
  w.envRes = 128;
  w.aud = { bed: 'city', level: E => (E.y < -1 ? 0.22 : E.y > 12 ? 0.7 : 1), room: E => (E.y < -1 ? [1.9, 0.55] : [0.35, 0.6]) };
  return w;
}
const roadAt = (x, z) => {
  const u = mod(x + 44, 88) - 44,
    m = mod(z, 88),
    a = 44 - Math.abs(u),
    b = Math.abs(m - RC);
  if (a < 6 || b < 6) return true;
  const cx = a - 6,
    cz = b - 6;
  return cx < 3 && cz < 3 && Math.hypot(3 - cx, 3 - cz) > 3 && a < 12 && b < 12;
};
const defs = w => ({
  steel: { tint: [0.075, 0.08, 0.082], r: [0, 0.42], spec: 1 },
  dark: { tint: [0.022, 0.023, 0.025], r: [0, 0.5] },
  wood: { c: 'tex/plank_flooring_02_c.webp', n: 'tex/plank_flooring_02_n.jpg', tint: [0.2, 0.12, 0.065], s: 1.5 },
  glow: { tint: [0.6, 0.5, 0.4], r: [0, 0.4], e: [16, 10, 5], nocast: 1 },
  trim: { c: 'tex/precast_concrete_wall_c.webp', n: 'tex/precast_concrete_wall_n.jpg', tint: [0.36, 0.33, 0.28], s: 2.4 },
  brass: { tint: [0.55, 0.4, 0.16], m: 1, r: [0, 0.3] },
  green: { tint: [0.018, 0.055, 0.04], r: [0, 0.38] },
  red: { tint: [0.3, 0.02, 0.012], r: [0, 0.35] },
  glass: { glass: 1, transparent: true, op: 0.1, tint: [0.8, 0.95, 0.95], r: [0, 0.03], two: true, nocast: 1 },
  soil: { c: 'tex/brown_mud_leaves_01_c.webp', n: 'tex/brown_mud_leaves_01_n.jpg', tint: [0.1, 0.07, 0.045], s: 1.6 },
});

// ---- roads and pavements ------------------------------------------------------------------------------------------------------
function ground(w) {
  const nx = 104,
    nz = 124,
    sx = 14,
    sz = 14,
    g = new THREE.PlaneGeometry(nx * sx, nz * sz, nx, nz).rotateX(-Math.PI / 2),
    T = (n, s) => ({ value: texture(`tex/${n}`, { srgb: s, owner: w }) }),
    u = { uG: { value: new THREE.Vector2() }, tA: T('asphalt_04_c.webp', 1), tAn: T('asphalt_04_n.jpg') };
  const m = makeMaterial(w, {
    c: 'tex/asphalt_02_c.webp',
    n: 'tex/asphalt_02_n.jpg',
    tint: null,
    r: [0.8, 0.2],
    u,
    vpars: 'uniform vec2 uG;',
    vert: 'wpos.xz = position.xz+uG; vU = wpos.xz/3.2;',
    pars: 'uniform sampler2D tA, tAn; float pud;\n#define BAR(x,c,h) clamp((h-abs((x)-(c)))/fw+.5,0.,1.)\n',
    frag: {
      albedo:
        `{ vec2 p = vU*3.2; float u_ = mod(p.x+44.,88.)-44., m_ = mod(p.y,88.), a = 44.-abs(u_), b = abs(m_-76.), row = mod(floor(p.y/88.),5.); if (row == 3. && b < 6. && a > 11.6) discard; if (p.x > 20.4 && p.x < 23.6 && p.y > -37.6 && p.y < -31.) discard; float fw = max(fwidth(p.x)+fwidth(p.y),.004)*.7; bool av = a < 6., st = b < 6.; float along = st && !av ? p.x : p.y, acr = st && !av ? m_-76. : (u_ > 0. ? u_-44. : u_+44.), far = st && !av ? a : b; float L_ = length(cameraPosition-vWP);
    vec3 A = mix(tc.rgb, texture2D(tA,p/4.7).rgb*.62, smoothstep(.42,.58,fbm(p*.045))); alb = A*vec3(.20,.20,.205)/.29*.62; float n1 = fbm(p*.35), n2 = vn(p*3.1); alb *= .70+.55*n1; float lane = abs(abs(acr)-1.95); alb *= 1.-.16*smoothstep(1.05,.5,abs(lane-.75))*step(abs(acr),3.8); alb *= 1.-.30*smoothstep(.55,.0,lane)*(.4+.6*vn(vec2(along*.12,acr)));
    vec2 pc = floor(p/vec2(5.3,3.7)); float ph = h21(pc); vec2 pf = fract(p/vec2(5.3,3.7)); if (ph > .84) { vec2 e_ = min(pf,1.-pf)*vec2(5.3,3.7); float e = min(e_.x-.3-.4*fract(ph*31.),e_.y-.2-.5*fract(ph*57.)); alb = mix(alb, alb*.62, smoothstep(-.02,.02,e)); alb *= 1.-.6*smoothstep(.05,.0,abs(e)); } float ck = abs(fbm(p*.42+20.)-.5); alb *= 1.-.65*smoothstep(.010,.002,ck)*step(.45,vn(p*.09))*(1.-smoothstep(25.,60.,L_)); float jt = min(abs(b-5.62),abs(a-5.62)); alb *= 1.-.25*smoothstep(.05,.0,jt)*step(5.,max(b > 6. ? 0. : b, a > 6. ? 0. : a));
    rgh = tn.b*.8+.2; float mk = 0.; vec3 mc = vec3(.52,.51,.47); #define BAR(x,c,h) clamp((h-abs((x)-(c)))/fw+.5,0.,1.)
    if (!(av && st)) { float cw = BAR(far,8.2,1.4)*BAR(fract(acr/1.2),.5,.25*1.); mk = max(mk, cw*step(abs(acr),5.7)); mk = max(mk, BAR(far,10.6,.20)*step(.1,(st && !av ? (u_ > 0. ? 1. : -1.) : (m_ > 76. || m_ < 20. ? -1. : 1.))*acr*(st && !av ? 1. : -1.))*step(abs(acr),3.9)); float yl = max(BAR(acr,.13,.055),BAR(acr,-.13,.055))*step(11.2,far); mc = mix(mc, vec3(.50,.32,.035), step(.01,yl)); mk = max(mk, yl); mk = max(mk, BAR(abs(acr),3.92,.05)*step(13.,far)*step(.12,fract(along/5.9))); }
    mk *= smoothstep(.22,.46,vn(p*7.)*.5+vn(p*23.)*.3+.22); alb = mix(alb, mc, mk*.88); rgh = mix(rgh, .55, mk*.6); pud = smoothstep(.62,.70, fbm(p*.13+4.)+.10*smoothstep(3.2,5.8,abs(acr)))*(1.-mk*.3); float damp_ = smoothstep(.44,.60, fbm(p*.13+4.)+.10*smoothstep(3.2,5.8,abs(acr))); alb *= mix(1.,.55,damp_); rgh = mix(mix(rgh,.34,damp_), .035, pud); }`.replace(
          '#define BAR(x,c,h) clamp((h-abs((x)-(c)))/fw+.5,0.,1.)',
          ''
        ),
      normal: '{ vec3 up_ = normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); normal = normalize(mix(normal, normalize(vNormal), pud*.97)); }',
    },
  });
  void 0;
  const me = new THREE.Mesh(g, m);
  me.frustumCulled = false;
  me.receiveShadow = true;
  me.matrixAutoUpdate = false;
  w.scene.add(me);
  const pr = w.beforeRender;
  w.beforeRender = (cam, q) => {
    pr(cam, q);
    const e = cam.matrixWorld.elements;
    u.uG.value.set(Math.round(e[12] / 28) * 28, Math.round((e[14] - 250) / 28) * 28);
  };
}
function slabGeo(ring) {
  // pavement slab for one block, rounded corners, kerb stones
  const M = new Mesher(),
    H = HB + 6,
    R = 3,
    zs = [],
    cx = z => {
      const e = H - Math.abs(z);
      return e >= R ? H : H - R + Math.sqrt(Math.max(0, R * R - (R - e) ** 2));
    };
  for (let i = 0; i <= 5; i++) zs.push(-H + R * (1 - Math.cos(((i / 5) * Math.PI) / 2)));
  for (let i = 1; i < 6; i++) zs.push(lerp(-H + R, H - R, i / 6));
  for (let i = 0; i <= 5; i++) zs.push(H - R + R * Math.sin(((i / 5) * Math.PI) / 2));
  if (ring) zs.push(-HB, HB);
  zs.sort((a, b) => a - b);
  const rows = zs.map(z => {
    const X = cx(z);
    return Array.from({ length: 9 }, (_, j) => {
      const x = ring ? [-X, -HB, -16, 0, 0, 0, 16, HB, X][j] : lerp(-X, X, j / 8);
      return [x, KH, z + 32, x, z + 32, [1, 1, 1]];
    });
  });
  if (ring) {
    const n = zs.indexOf(-HB),
      m = zs.indexOf(HB);
    M.strip(rows.slice(0, n + 1), true);
    M.strip(rows.slice(m), true);
    M.strip(
      rows.slice(n, m + 1).map(r => r.slice(0, 2)),
      true
    );
    M.strip(
      rows.slice(n, m + 1).map(r => r.slice(7)),
      true
    );
  } else M.strip(rows, true);
  const L = zs.map(z => [cx(z), z]),
    loop = [
      ...L,
      ...L.slice()
        .reverse()
        .map(([x, z]) => [-x, z]),
    ];
  let s = 0;
  const top = [],
    bot = [];
  for (let i = 0; i <= loop.length; i++) {
    const [x, z] = loop[i % loop.length],
      [a, b] = loop[(i + loop.length - 1) % loop.length];
    s += i ? Math.hypot(x - a, z - b) : 0;
    top.push([x, KH, z + 32, s, 1, [0, 1, 1]]);
    bot.push([x, -0.12, z + 32, s, 0, [0, 1, 1]]);
  }
  M.strip([bot, top], true);
  return M.geo();
}

// ---- everything that repeats --------------------------------------------------------------------------------------------------------
async function species(w, S, B) {
  const sp = {},
    F = (c, tint, s, x = {}) => facadeMat(w, { c: `tex/${c}_c.webp`, n: `tex/${c}_n.jpg`, tint, ts: s, ...x }),
    mats = {
      brick: F('red_brick', [0.255, 0.115, 0.072], 2.6),
      ybrick: F('yellow_brick', [0.36, 0.27, 0.17], 2.6),
      stone: F('sandstone_blocks_08', [0.42, 0.37, 0.29], 4),
      plaster: F('painted_plaster_wall', [0.46, 0.41, 0.34], 3.2),
      panel: F('exterior_wall_cladding', [0.2, 0.205, 0.21], 3),
      concrete: F('precast_concrete_wall', [0.34, 0.325, 0.3], 4),
      glass: F('granite_tile', [0.1, 0.11, 0.12], 3),
      trim: makeMaterial(w, {
        c: 'tex/precast_concrete_wall_c.webp',
        n: 'tex/precast_concrete_wall_n.jpg',
        vc: 1,
        tint: [0.37, 0.34, 0.29],
        s: 3,
      }),
      roof: makeMaterial(w, {
        c: 'tex/clean_asphalt_c.webp',
        n: 'tex/clean_asphalt_n.jpg',
        vc: 1,
        tint: [0.082, 0.082, 0.088],
        s: 5,
        frag: { albedo: 'alb *= mix(vec3(.45,.47,.52),vec3(1.5,1.35,1.2),vRnd*vRnd); alb *= .75+.5*fbm(vWP.xz*.21);' },
      }),
      metal: makeMaterial(w, { vc: 1, tint: [0.46, 0.47, 0.48], r: [0, 0.5], frag: { albedo: 'alb *= .75+.4*vn(vWP.xz*1.3+vWP.y);' } }),
      wood: makeMaterial(w, {
        c: 'tex/plank_flooring_02_c.webp',
        n: 'tex/plank_flooring_02_n.jpg',
        vc: 1,
        tint: [0.13, 0.085, 0.055],
        s: 2,
      }),
      awning: makeMaterial(w, {
        two: true,
        foliage: 1,
        trans: 0.4,
        vc: 1,
        tint: [1, 1, 1],
        r: [0, 0.8],
        frag: {
          albedo:
            '{ float k = fract(vRnd*7.3); vec3 c = k < .3 ? vec3(.24,.03,.025) : k < .55 ? vec3(.03,.10,.07) : k < .8 ? vec3(.04,.07,.15) : vec3(.36,.22,.06); alb = mix(c, vec3(.55,.52,.45), step(.5,fract(vU.x*2.1))*step(.35,k)); }',
        },
      }),
    };
  w.fm = mats;
  w.fmats = Object.keys(mats);
  const put = (name, lods, h = 3) => {
      sp[name] = S.sp.length;
      S.add(lods, [], { h, cap: S.capOf?.(name) || 900 });
    },
    prims = B2 => Object.entries(B2.geos()).map(([k, geo]) => ({ geo, mat: mats[k] }));
  w.protoGeo = prims;
  for (const [k, p] of Object.entries(PROTO)) {
    const a = new Mass(),
      b = new Mass();
    p.f(a, 0);
    p.f(b, 1);
    put(
      'b_' + k,
      [
        { prims: prims(a), dist: p.h > 90 ? 130 : 85 },
        { prims: prims(b), dist: 1250 },
      ],
      p.h * 1.02
    );
  }
  const T = (n, s) => ({ value: texture(`tex/${n}`, { srgb: s, owner: w }) });
  const pave = makeMaterial(w, {
    c: 'tex/concrete_pavement_02_c.webp',
    n: 'tex/concrete_pavement_02_n.jpg',
    vc: 1,
    tint: null,
    r: [0.8, 0.15],
    u: { tG: T('granite_tile_c.webp', 1) },
    vert: 'if (aTint.x > .5) vU = wpos.xz/2.6;',
    pars: 'uniform sampler2D tG; float pud;',
    frag: {
      albedo: `{ pud = 0.; if (vTintC.x < .5) { alb = texture2D(tG, vU*vec2(.5,.8)).rgb*vec3(1.05,1.02,.97)*.85; alb *= 1.-.6*smoothstep(.03,.0,abs(fract(vU.x/1.2)-.5)*1.2); alb *= .55+.45*vU.y; rgh = .6; } else { vec2 p = vU*2.6; float u_ = mod(p.x+44.,88.)-44., m_ = mod(p.y,88.), fw = max(fwidth(p.x)+fwidth(p.y),.003)*.7, e = max(abs(u_), abs(m_-32.)); vec2 g = p/vec2(1.2,.8); g.x += .5*step(.5,fract(g.y*.5)); vec2 q = fract(g), id = floor(g); float L_ = length(cameraPosition-vWP); vec2 dj = min(q,1.-q)*vec2(1.2,.8); float j = 1.-smoothstep(.006,.006+fw,min(dj.x,dj.y)); alb = tc.rgb*vec3(.78,.77,.76)*.62*(.80+.34*h21(id)); alb *= .74+.5*fbm(p*.5); alb = mix(alb, vec3(.045), j*.75*(1.-smoothstep(30.,70.,L_))); vec2 gm = floor(p*2.7); if (h21(gm) > .93) { vec2 c_ = fract(p*2.7)-.3-.4*h22(gm); alb *= 1.-.5*smoothstep(.09,.06,length(c_)); } rgh = tn.b*.7+.25; float kb = smoothstep(37.72,37.74,e); alb = mix(alb, texture2D(tG,p*.6).rgb*.9, kb); float dm = smoothstep(.56,.72,fbm(p*.16+11.)); alb *= mix(1.,.62,dm); rgh = mix(rgh,.30,dm); pud = smoothstep(.70,.75,fbm(p*.16+11.)); rgh = mix(rgh,.04,pud*(1.-j)); } }`,
      normal: 'normal = normalize(mix(normal, normalize(vNormal), pud*.95));',
    },
  });
  put('slab', [{ prims: [{ geo: slabGeo().translate(0, 0, -32), mat: pave }], dist: 1300, cast: false }], 78);
  w.pave = pave;
  put('ring', [{ prims: [{ geo: slabGeo(1).translate(0, 0, -32), mat: pave }], dist: 1300, cast: false }], 78);
  put(
    'lawn',
    [
      {
        prims: [{ geo: new THREE.PlaneGeometry(64, 64, 8, 8).rotateX(-Math.PI / 2).translate(0, KH + 0.004, 0), mat: lawnMat(w) }],
        dist: 1300,
        cast: false,
      },
    ],
    66
  );
  const geoOf = b => {
    const out = Object.entries(b.M)
      .filter(e => e[1].i.length)
      .map(([m, G]) => ({ geo: G.geo(), mat: b.mat(m) }));
    b.M = {};
    return out;
  };
  // street lamp, arm over the road (+z local)
  {
    const b = B(3).at();
    b.colOn = false;
    b.tube(
      'steel',
      [
        [0, 0, 0],
        [0, 0.5, 0],
        [0, 0.55, 0],
        [0, 6.1, 0],
      ],
      t => (t < 0.3 ? 0.11 : 0.058),
      10
    );
    b.tube(
      'steel',
      [
        [0, 5.2, 0],
        [0, 6.0, 0.12],
        [0, 6.35, 0.55],
        [0, 6.32, 1.25],
      ],
      0.034,
      7
    );
    b.box('steel', 0, 6.27, 1.35, 0.24, 0.11, 0.62, { b: 0.03 });
    b.box('glow', 0, 6.205, 1.38, 0.17, 0.02, 0.44, { b: 0 });
    b.box('dark', 0, 1.0, 0.09, 0.1, 0.38, 0.05);
    const L1 = B(3).at();
    L1.colOn = false;
    L1.box('steel', 0, 3.05, 0, 0.12, 6.1, 0.12, { b: 0, flat: 1 });
    L1.box('steel', 0, 6.27, 0.7, 0.1, 0.1, 1.5, { b: 0, flat: 1 });
    L1.box('glow', 0, 6.2, 1.38, 0.24, 0.06, 0.6, { b: 0, flat: 1 });
    put(
      'lamp',
      [
        { prims: geoOf(b), dist: 55 },
        { prims: geoOf(L1), dist: 620, cast: false },
      ],
      6.4
    );
  }
  // signals: two heads per pole, lamps switched by the same clock the drivers obey
  {
    const sig = makeMaterial(w, {
      vc: 1,
      tint: [1, 1, 1],
      r: [0, 0.3],
      pars: `float sg(float i, float k, float ax){ float s = sin(i*127.1+k*311.7+9.*74.7)*43758.5453; float p = mod(uTime+fract(s)*8.,${T0.toFixed(1)}) - ax*${(T0 / 2).toFixed(1)}; return p >= 0. && p < ${(T0 / 2 - 5).toFixed(1)} ? 2. : p >= 0. && p < ${(T0 / 2 - 2).toFixed(1)} ? 1. : 0.; }`,
      frag: {
        albedo: `{ float id = floor(vU.x+.5), ax = floor(vU.y+.5); vec2 c = vec2(floor((vWP.x)/88.), floor(vWP.z/88.)); float s = sg(c.x, c.y, ax); bool on; vec3 k; if (id < 3.) { on = abs(s-id) < .5; k = id < .5 ? vec3(1.,.05,.02) : id < 1.5 ? vec3(1.,.45,.03) : vec3(.05,1.,.45); } else { float w_ = s; on = id < 3.5 ? w_ < 1.5 : w_ > 1.5; k = id < 3.5 ? vec3(1.,.16,.04) : vec3(.85,.95,1.); } alb = k*.05; emit_ = on ? k*14. : k*.02; rgh = .25; }`,
      },
    });
    const b = B(4).at();
    b.colOn = false;
    b.tube(
      'steel',
      [
        [0, 0, 0],
        [0, 4.4, 0],
      ],
      0.062,
      10
    );
    b.box('steel', 0, 0.16, 0, 0.26, 0.32, 0.26);
    const lam = new Mesher(),
      disc = (x, y, z, r, ry, id, ax) => {
        const g = new THREE.CircleGeometry(r, 14).rotateY(ry),
          Q = g.attributes.position,
          N = g.attributes.normal,
          o = lam.p.length / 3;
        for (let i = 0; i < Q.count; i++)
          lam.v(Q.getX(i) + x, Q.getY(i) + y, Q.getZ(i) + z, N.getX(i), N.getY(i), N.getZ(i), id, ax, [1, 1, 1]);
        for (let i = 0; i < g.index.count; i++) lam.i.push(g.index.getX(i) + o);
      };
    const head = (x, y, z, ry, ax, ped) => {
      const c = Math.cos(ry),
        s = Math.sin(ry),
        n = ped ? 2 : 3;
      b.box('dark', x, y, z, 0.3, n * 0.29 + 0.04, 0.2, { ry, b: 0.02 });
      for (let i = 0; i < n; i++) {
        const yy = y + ((n - 1) / 2 - i) * 0.29;
        disc(x + s * 0.106, yy, z + c * 0.106, 0.1, ry, ped ? 3 + i : i, ax);
        if (!ped)
          b.tube(
            'dark',
            [
              [x + s * 0.1, yy + 0.075, z + c * 0.1],
              [x + s * 0.24, yy + 0.06, z + c * 0.24],
            ],
            0.1,
            8,
            { cap: false, cap0: false, two: 1 }
          );
      }
    };
    head(0.28, 3.9, 0, Math.PI / 2, 0);
    head(0, 3.9, 0.28, 0, 1);
    head(-0.24, 2.6, 0, -Math.PI / 2, 0, 1);
    head(0, 2.6, -0.24, Math.PI, 1, 1);
    put('signal', [{ prims: [...geoOf(b), { geo: lam.geo(), mat: sig }], dist: 260 }], 4.5);
  }
  // small street furniture from scans
  for (const [k, n, v, dist] of [
    ['hydrant', 'fire_hydrant', 0, 60],
    ['bin', 'metal_trash_can', 2, 60],
    ['manhole', 'water_manhole_cover', 0, 45],
  ])
    put(k, await speciesLods(w, n, { v, lods: [''], dists: [dist] }), 1);
  {
    const b = B(4).at();
    b.colOn = false;
    for (const s of [-0.72, 0.72]) {
      b.box('dark', s, 0.22, -0.18, 0.05, 0.44, 0.06, { b: 0.01 });
      b.box('dark', s, 0.22, 0.2, 0.05, 0.44, 0.06, { b: 0.01 });
      b.box('dark', s, 0.43, 0.01, 0.05, 0.04, 0.46, { b: 0.01 });
      b.box('dark', s, 0.68, 0.26, 0.05, 0.56, 0.045, { b: 0.01, rx: 0.18 });
    }
    for (let i = 0; i < 5; i++) b.box('wood', 0, 0.465, -0.18 + i * 0.095, 1.75, 0.032, 0.078, { b: 0.008, vary: 0.2 });
    for (let i = 0; i < 4; i++) b.box('wood', 0, 0.6 + i * 0.105, 0.235 + i * 0.019, 1.75, 0.078, 0.028, { b: 0.008, rx: 0.18, vary: 0.2 });
    put('bench', [{ prims: geoOf(b), dist: 60 }], 1);
  }
  {
    const b = B(5).at();
    b.colOn = false;
    b.box('steel', 0, 0.45, 0, 0.07, 0.9, 0.07);
    b.box('dark', 0, 1.12, 0, 0.17, 0.4, 0.11, { b: 0.04 });
    b.box('glass', 0, 1.18, 0.058, 0.11, 0.13, 0.005, { b: 0 });
    put('meter', [{ prims: geoOf(b), dist: 40 }], 1.4);
    const c = B(6).at();
    c.colOn = false;
    c.box('green', 0, 0.62, 0, 0.55, 0.95, 0.5, { b: 0.04 });
    c.tube(
      'green',
      [
        [-0.275, 1.08, 0],
        [0.275, 1.08, 0],
      ],
      0.25,
      16
    );
    for (const [x, z] of [
      [-0.2, -0.18],
      [0.2, -0.18],
      [0.2, 0.18],
      [-0.2, 0.18],
    ])
      c.box('dark', x, 0.08, z, 0.06, 0.16, 0.06);
    c.box('dark', 0, 1.1, 0.24, 0.36, 0.03, 0.06);
    put('mail', [{ prims: geoOf(c), dist: 60 }], 1.4);
    const n = B(7).at();
    n.colOn = false;
    n.at(0, 0, 0);
    n.box('steel', 0, 0.02, 0, 0.9, 0.04, 0.9, { b: 0.01 });
    for (let i = 0; i < 8; i++) n.box('dark', 0, 0.045, -0.38 + i * 0.11, 0.82, 0.012, 0.035, { b: 0 });
    put('grate', [{ prims: geoOf(n), dist: 45, cast: false }], 0.2);
  }
  for (const [k, n] of [
    ['treeA', 'tree_small_02'],
    ['treeB', 'jacaranda_tree'],
  ]) {
    const ld = await speciesLods(w, n, {
        x: i => (i.op ? { wind: 'leaf', flex: 0.5, foliage: 1, r: [0.45, 0.5], spec: 0.35, trans: 0.8 } : {}),
        key: 'street',
        dists: [k === 'treeA' ? 16 : 20, 62],
        cast: [true, true],
      }),
      Mi = await loadModel(n + '_lod1'),
      pr = Mi.variants[0].prims.map((p, i) => ({ geo: p.geo, mat: ld[1].prims[i].mat, info: p.info })),
      imp = impostor(
        w,
        pr.map(p => ({ geo: p.geo, mat: { alphaToCoverage: !!p.info.op, userData: p.mat.userData } })),
        { box: boxOf(pr), size: 160, trans: 0.35 }
      );
    w._tree ||= {};
    w._tree[k] = boxOf(pr);
    put(k, [...ld, { prims: [imp], dist: 620, cast: false }], 8);
  }
  const uH = (w.uHead = { value: 0.55 });
  for (const k of Object.keys(CARS)) {
    const m = carMats(w, k, { value: 0 });
    put(
      'p_' + k,
      [
        {
          prims: [
            { geo: carBody(k, 0), mat: m.paint },
            { geo: carParts(k, 0), mat: m.parts },
          ],
          dist: 26,
        },
        {
          prims: [
            { geo: carBody(k, 1), mat: m.paint },
            { geo: carParts(k, 1), mat: m.parts },
          ],
          dist: 70,
        },
        {
          prims: [
            { geo: carBody(k, 2), mat: m.paint },
            { geo: carParts(k, 2), mat: m.parts },
          ],
          dist: 380,
          cast: false,
        },
      ],
      1.6
    );
  }
  void uH;
  // canal: quays, water, parapets
  {
    const b = B(8).at();
    b.colOn = false;
    const cm = (w.canalWater = makeMaterial(w, {
      tint: [0.012, 0.02, 0.017],
      r: [0, 0.05],
      spec: 1.4,
      frag: {
        normal:
          '{ vec2 q = vWP.xz; float t = uTime; vec2 g = vec2(0.); for (int i=0;i<4;i++) { float k = 1.6*pow(1.9,float(i)), a = float(i)*2.1+.5; vec2 d_ = vec2(cos(a),sin(a)); g += d_*cos(dot(q,d_)*k+t*sqrt(9.8*k)*.55+vn(q*.6+t*.15)*4.)*.018; } normal = normalize((viewMatrix*vec4(-g.x,1.,-g.y,0.)).xyz); }',
      },
    }));
    for (const s of [-1, 1]) {
      b.box('trim', 0, -1.2, 76 + s * 6.2, 64.8, 2.7, 0.4, { b: 0.02 });
      b.box('trim', 0, KH + 0.02, 76 + s * 6.2, 64.8, 0.1, 0.55, { b: 0.03 });
      for (const e of [-1, 1]) {
        for (let i = 0; i <= 12; i++) b.box('steel', e * (1.7 + i * 2.55), 0.68, 76 + s * 6.2, 0.05, 1.0, 0.05, { b: 0 });
        for (const y of [0.55, 0.85, 1.17]) b.box('steel', e * 17, y, 76 + s * 6.2, 30.7, 0.035, 0.035, { b: 0 });
      }
    }
    for (const s of [-1, 1]) {
      b.box('trim', s * 32.5, -0.5, 76, 0.5, 1.5, 12, { b: 0.02 });
      b.box('trim', s * 32.4, 0.62, 76, 0.34, 0.95, 12.2, { b: 0.03 });
      b.box('trim', s * 32.4, 1.13, 76, 0.46, 0.1, 12.4, { b: 0.03 });
    }
    {
      const H = t => KH + 1.25 * (1 - t * t);
      b.sheet(
        'wood',
        18,
        2,
        (u, v) => {
          const t = u * 2 - 1;
          return [lerp(-1.5, 1.5, v), H(t), 76 + t * 7.2, [1.3, 1.3, 1.3], t * 7.2, v * 3];
        },
        { flip: true }
      );
      b.sheet(
        'green',
        18,
        1,
        (u, v) => {
          const t = u * 2 - 1;
          return [lerp(-1.6, 1.6, v), H(t) - 0.16 - 0.12 * t * t, 76 + t * 7.2];
        },
        { flip: false }
      );
      for (const s of [-1, 1]) {
        b.sheet(
          'green',
          18,
          1,
          (u, v) => {
            const t = u * 2 - 1;
            return [s * 1.6, H(t) - lerp(0.34, -0.05, v), 76 + t * 7.2];
          },
          { flip: s > 0 }
        );
        for (const y of [1.05, 0.55])
          b.tube(
            'green',
            Array.from({ length: 13 }, (_, i) => {
              const t = i / 6 - 1;
              return [s * 1.56, H(t) + y, 76 + t * 7.0];
            }),
            y > 1 ? 0.04 : 0.022,
            8
          );
        for (let i = 0; i <= 24; i++) {
          const t = i / 12 - 1;
          b.box('green', s * 1.56, H(t) + 0.52, 76 + t * 7.0, i % 6 ? 0.022 : 0.07, 1.05, i % 6 ? 0.022 : 0.07, { b: 0 });
        }
      }
    }
    const wg = new THREE.PlaneGeometry(65, 12.2, 6, 1).rotateX(-Math.PI / 2).translate(0, -1.75, 76);
    put('canal', [{ prims: [...geoOf(b), { geo: wg, mat: cm }].map(q => (q.geo.translate(0, 0, -76), q)), dist: 700 }], 66);
  }
  return sp;
}
// ---- what stands where ------------------------------------------------------------------------------------------------------------------
const U1 = ['walkup', 'tenement', 'plaster', 'infill'],
  U2 = ['loft', 'prewar', 'slab', 'office'],
  U3 = ['tower', 'deco', 'gridt'],
  ODD = ['twist', 'split', 'lean', 'funnel'];
function layout(w, S, sp, T) {
  const names = Object.keys(sp),
    idx = Object.fromEntries(names.map((n, i) => [n, i]));
  w.odd = [];
  const gen = (i, k, r0) => {
    const L = names.map(() => null),
      cols = [],
      r = rng(((i * 92821) ^ (k * 68917)) >>> 0 || 5),
      X = i * P,
      Z = k * P,
      add = (n, x, y, z, ry = 0, s = 1) => {
        (L[idx[n]] ||= []).push(mat4(X + x, y, Z + z, ry, s));
      },
      home = i === 0 && k === 0,
      first = i === 0 && k === -1;
    void r0;
    const near = Math.abs(i) < 4 && Math.abs(k) < 5,
      col = (x, y, z, hx, hy, hz) => {
        cols.push(w.col.box(X + x, y, Z + z, hx, hy, hz));
      },
      cyl = (x, z, R, h) => cols.push(w.col.cyl(X + x, h / 2, Z + z, R, h / 2));
    void near;
    const den =
      fbm2(i * 0.19 + 3.1, k * 0.19 + 8.2, 3) +
      0.1 * Math.exp(-Math.hypot(i, k) / 3) -
      (home ? 0.25 : 0) +
      (Math.abs(k) + Math.abs(i) > 2 ? 0.05 : -0.1);
    const park = parkAt(i, k);
    add(park ? 'ring' : 'slab', 0, 0, 32);
    if (park && !first) add('lawn', 0, 0, 32);
    if (!park)
      for (const side of [0, 1]) {
        let u = 0;
        while (u < 5) {
          let n;
          const left = 5 - u,
            q = r(),
            mid = home && !side && u === 2;
          if (home && !side) {
            n = u === 2 ? null : r.pick(['walkup', 'tenement', 'plaster']);
          } else if (left >= 3 && q < (den > 0.56 ? 0.62 : den > 0.5 ? 0.22 : 0.03)) n = r() < 0.2 ? r.pick(ODD) : r.pick(U3);
          else if (left >= 2 && q < 0.72)
            n = r.pick(den > 0.5 ? ['prewar', 'slab', 'office', 'office', 'loft'] : ['loft', 'prewar', 'loft', 'slab']);
          else n = r.pick(den > 0.55 ? ['infill', 'plaster', 'tenement'] : U1);
          if (mid) {
            u++;
            continue;
          }
          if ((n === 'twist' || n === 'funnel') && (side || L.blk)) n = 'deco';
          const p = PROTO[n],
            wu = p.w > 30 ? 3 : p.w > 20 ? 2 : 1,
            x = -HB + (u + wu / 2) * 12.8;
          if (p.odd) {
            L.blk = 1;
            w.odd.push([X + x, Z + 32, n]);
          }
          if (side) add('b_' + n, x, KH * 0.5, 64, 0, 1.0103);
          else add('b_' + n, x, KH * 0.5, 0.06, Math.PI, 1.0103);
          const dd = p.d / 2;
          col(x, 20, side ? 64 - dd : dd + 0.1, wu * 6.4, 20, dd);
          u += wu;
        }
      }
    else if (first) parkTrees(add, cyl, T);
    else
      for (let j = 0; j < 11; j++) add(r() < 0.6 ? 'treeA' : 'treeB', r.range(-28, 28), KH, r.range(4, 60), r() * 6.28, r.range(0.9, 1.5));
    const canN = canalRow(k),
      canS = canalRow(k - 1);
    for (const s of [0, 1])
      for (const x of [-27, -9, 9, 27]) {
        const z = s ? 69.4 : -5.4;
        add('lamp', x, KH, z, s ? 0 : Math.PI);
        cyl(x, z, 0.09, 6);
      }
    for (const s of [-1, 1])
      for (const z of [11, 32, 53]) {
        add('lamp', s * 37.4, KH, z, (s * Math.PI) / 2);
        cyl(s * 37.4, z, 0.09, 6);
      }
    for (const s of [0, 1])
      for (const x of [-18, 0, 18]) {
        if (home && !s && x === 0) continue;
        if (r() < 0.8) {
          const z = s ? 68.9 : -4.9;
          add('grate', x, KH, z);
          add(r() < 0.75 ? 'treeA' : 'treeB', x, KH, z, r() * 6.28, r.range(0.62, 0.95));
          cyl(x, z, 0.16, 3);
        }
      }
    for (const s of [-1, 1])
      for (const z of [21.5, 42.5])
        if (r() < 0.7) {
          add('grate', s * 36.9, KH, z);
          add('treeA', s * 36.9, KH, z, r() * 6.28, r.range(0.6, 0.9));
          cyl(s * 36.9, z, 0.16, 3);
        }
    for (const [sx, sz] of [
      [-1, -1],
      [1, 1],
    ]) {
      const x = sx * 36.6,
        z = sz < 0 ? -4.6 : 68.6;
      add('signal', x, KH, z, sz < 0 ? Math.PI : 0);
      cyl(x, z, 0.08, 4);
    }
    if (!canS)
      for (const s of [-1, 1]) {
      }
    add('hydrant', -23, KH, -5.35, 0, 1.05);
    cyl(-23, -5.35, 0.16, 0.9);
    if (r() < 0.7) {
      add('bin', 24.5, KH, -5.1, 0, 1.1);
      cyl(24.5, -5.1, 0.28, 1);
    }
    if (r() < 0.5) {
      add('mail', -30, KH, 68.7, 0);
      col(-30, 0.7, 68.7, 0.3, 0.7, 0.3);
    }
    add('bin', -24, KH, 69, 0, 1.1);
    for (const x of [-12.5, 14])
      if (r() < 0.5) {
        const z = -4.7;
        add('bench', x, KH, z, 0, 1);
        col(x, 0.4, z, 0.88, 0.4, 0.28);
      }
    add('manhole', 20 + r() * 8, 0.004, 76 + 1.9);
    add('manhole', 44 + 1.8, 0.004, 20 + r() * 20);
    add('manhole', -14, 0.004, 76 - 2);
    const park1 = (x, z, ry) => {
      if (r() < 0.3 || (first && z > 72 && Math.abs(z - 80.9) < 1 && x > -2 && x < 18)) return;
      const n = r.pick(['p_sedan', 'p_sedan', 'p_suv', 'p_suv', 'p_hatch', 'p_van']),
        K = CARS[n.slice(2)];
      add(n, x, 0.0, z, ry + (r() < 0.08 ? Math.PI : 0));
      const al = Math.abs(Math.sin(ry)) > 0.5;
      col(x, 0.75, z, al ? K.L / 2 : K.W / 2, 0.75, al ? K.W / 2 : K.L / 2);
    };
    if (!canN)
      for (const x of [-24, -18.1, -12.2, -6.3, -0.4, 5.5, 11.4, 17.3, 23.2]) {
        if (!(home && Math.abs(x + 6) < 8) && !(first && 0)) park1(x, 71.1, -Math.PI / 2);
        park1(x, 80.9, Math.PI / 2);
      }
    for (const z of [7, 12.9, 18.8, 24.7, 30.6, 36.5, 42.4, 48.3, 54.2]) {
      park1(39.1, z, 0);
      park1(48.9, z, Math.PI);
    }
    if (canN) {
      add('canal', 0, 0, 76);
      for (const s of [-1, 1]) {
        for (const e of [-1, 1]) {
          col(e * 17, 0.9, 76 + s * 6.2, 15.4, 1.3, 0.22);
        }
        col(s * 32.4, 0.9, 76, 0.22, 1.3, 6.2);
        col(s * 1.62, 1.6, 76, 0.1, 1.6, 7.0);
      }
    }
    return { lists: L, cols };
  };
  S.stream({
    cell: P,
    radius: 1056,
    gen: (i, k, r) => gen(i, k, r),
    budget: 1,
    mask: (a, b) => (b < 0 ? Math.abs(a) <= 6 && b >= -12 : Math.hypot(a, b) <= 6.5),
  });
  const fl = S.follow.bind(S);
  S.follow = (e, all) => fl({ x: e.x + P / 2, z: e.z }, all);
  w.S = S;
  w.gen = gen;
  w.spIdx = idx;
}
// the building around the front door
function home(w, B) {
  const M = new Mass(),
    h = mat4(0, KH * 0.5, 0.06, Math.PI),
    x = 6.4,
    fh = 3.15,
    gh = 4.1 - KH * 0.5,
    H = gh + 4 * fh + 0.9;
  M.tier('brick', -x, x, -17, 0, gh, H, ST.walk, 2.13, fh, {});
  for (const [a, b2, c, d] of [
    [-x, 3.7, -0.3, 0],
    [5.5, x, -0.3, 0],
    [-x, x, -17, -16.7],
    [-x, -x + 0.3, -16.7, -0.3],
    [x - 0.3, x, -16.7, -0.3],
  ])
    M.box('trim', a, b2, H, H + 0.6, c, d, { skip: 'u' });
  roofKit(M, rng(8), -x, x, -17, -8.5, H, { tank: 1, n: 2 });
  M.wall('brick', [x, 0], [x, -17], 0, gh, ST.blank, 4, 4.1);
  M.wall('brick', [-x, -17], [-x, 0], 0, gh, ST.blank, 4, 4.1);
  for (const [a, b2] of [
    [-x, 3.7],
    [5.5, x],
  ]) {
    M.box('trim', a, b2, H - 0.4, H + 0.12, -0.1, 0.25, { skip: '' });
    M.box('trim', a, b2, H + 0.12, H + 0.55, -0.1, 0.5);
  }
  M.box('trim', -x, 3.7, gh - 0.02, gh + 0.28, -0.05, 0.14);
  M.box('trim', 5.5, x, gh - 0.02, gh + 0.28, -0.05, 0.14);
  for (const s of [-1, 1]) M.wall('brick', s < 0 ? [-x, 0] : [0.64, 0], s < 0 ? [-0.64, 0] : [x, 0], 0, gh, ST.walk, 2.88, gh, { n: 2 });
  M.wall('brick', [-0.64, 0], [0.64, 0], 2.72, gh, ST.blank, 1.3, 4.1);
  for (const s of [-1, 1]) {
    M.box('trim', s > 0 ? 0.66 : -1.0, s > 0 ? 1.0 : -0.66, 0, 2.75, 0, 0.14, { skip: 'u' });
  }
  M.box('trim', -1.15, 1.15, 2.75, 3.1, 0, 0.2);
  M.box('trim', -1.3, 1.3, 3.1, 3.2, 0, 0.42);
  for (const { geo, mat } of w.protoGeo(M)) {
    const m = w.mesh(geo, mat, { cast: true });
    m.matrix?.copy(h);
    m.matrixAutoUpdate = false;
    m.matrixWorld.copy(h);
  }
  for (const s of [-1, 1]) w.col.box(s * 3.53, 2, 0.35, 2.87, 2, 0.3);
  w.col.box(0, 3.4, 0.35, 1, 0.65, 0.3);
  w.col.box(0, 10.8, 9, 6.4, 6.79, 8.94);
  for (const e of [-1, 1]) w.col.box(e * 6.3, ROOF + 0.5, 8.5, 0.16, 0.55, 8.6);
  w.col.box(0, ROOF + 0.5, 16.9, 6.4, 0.55, 0.2);
  w.col.box(-6.2, 2, 9, 0.2, 2, 8.6);
  w.col.box(6.2, 2, 9, 0.2, 2, 8.6);
  const b = B(2).at(0, KH, 0);
  for (const s of [-1, 1]) {
    b.box('dark', s * 1.45, 2.25, -0.14, 0.14, 0.3, 0.14, { b: 0.02 });
    b.box('glow', s * 1.45, 2.24, -0.215, 0.08, 0.2, 0.01, { b: 0 });
  }
  b.build();
}
// ---- traffic ------------------------------------------------------------------------------------------------------------------------------
function traffic(w, ctx) {
  const N = 72,
    R = rng(77),
    kinds = ['sedan', 'suv', 'hatch', 'van'],
    sets = kinds.map(k => {
      const m = carMats(w, k, w.uHead, 1);
      return [0, 1].map(q => {
        const at = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
        at.setUsage(THREE.DynamicDrawUsage);
        const mk = (g, mt) => {
          g.setAttribute('aCar', at);
          const im = new THREE.InstancedMesh(g, mt, N);
          im.frustumCulled = false;
          im.castShadow = im.receiveShadow = true;
          if (mt.userData.depth) im.customDepthMaterial = mt.userData.depth;
          im.count = 0;
          im.matrixAutoUpdate = false;
          w.scene.add(im);
          return im;
        };
        return { at, im: [mk(carBody(k, q), m.paint), mk(carParts(k, q), m.parts)], n: 0 };
      });
    });
  const cars = [];
  w.cars = cars;
  const T = 190,
    lanesNear = p => {
      const L = [],
        a = Math.round((p.x - 44) / P),
        b = Math.round((p.z - RC) / P);
      for (let q = -1; q <= 1; q++) {
        if (!canalRow(b + q)) for (const s of [1, -1]) L.push([0, b + q, s]);
        for (const s of [1, -1]) L.push([1, a + q, s]);
      }
      return L;
    };
  const place = (c, p, any) => {
    const L = lanesNear(p),
      l = R.pick(L);
    c.ax = l[0];
    c.row = l[1];
    c.dir = l[2];
    const o = c.ax ? p.z : p.x;
    c.s = any ? o + (R() * 2 - 1) * T : o - c.dir * T * R.range(0.86, 1);
    c.v = R.range(6, 11);
    c.vm = R.range(9, 13.5);
    c.kind = R() < 0.12 ? 3 : R.int(3);
    c.L = LEN[kinds[c.kind]];
    c.seed = R();
    c.spin = 0;
    c.brk = 0;
    for (const e of cars)
      if (e !== c && e.ax === c.ax && e.row === c.row && e.dir === c.dir && Math.abs(e.s - c.s) < 9) {
        c.s -= c.dir * 11;
      }
  };
  for (let i = 0; i < N; i++) {
    const c = {};
    place(c, V3(0, 0, -12), 1);
    cars.push(c);
  }
  const pos = (c, o) => {
      const off = 1.95;
      return c.ax ? o.set(c.row * P + 44 - c.dir * off, 0, c.s) : o.set(c.s, 0, c.row * P + RC + c.dir * off);
    },
    q = V3(),
    m = new THREE.Matrix4();
  w.carPos = pos;
  let honk = 0;
  w.updaters.push((dt, t, c2) => {
    const e = c2.eye,
      pl = ctx.player,
      inC = pl.world === w;
    honk -= dt;
    const lane = new Map();
    for (const c of cars) {
      const k = c.ax + ':' + c.row + ':' + c.dir;
      let a = lane.get(k);
      if (!a) lane.set(k, (a = []));
      a.push(c);
    }
    for (const a of lane.values()) a.sort((x, y) => (y.s - x.s) * x.dir);
    for (const a of lane.values())
      a.forEach((c, i) => {
        let gap = 60,
          vl = c.vm;
        if (i) {
          const f = a[i - 1];
          gap = (f.s - c.s) * c.dir - (f.L + c.L) / 2;
          vl = f.v;
        }
        const ctr = c.ax ? RC : 44,
          off = mod(c.s - ctr, P),
          ds = c.dir > 0 ? P - off : off,
          nose = ds - c.L / 2 - 10.9;
        const n = c.ax ? Math.round((c.s + c.dir * ds - RC) / P) : Math.round((c.s + c.dir * ds - 44) / P),
          g = c.ax ? green(1, c.row, n, t) : green(0, n, c.row, t);
        if (nose > -1.5 && nose < 40 && (g === 0 || (g === 1 && nose > (c.v * c.v) / 9))) {
          if (nose < gap) {
            gap = Math.max(0.02, nose);
            vl = 0;
          }
        }
        const bl = w.blockers;
        pos(c, q);
        const chk = (x, z, r0) => {
          const dx = x - q.x,
            dz = z - q.z,
            fw = c.ax ? dz * c.dir : dx * c.dir,
            sd = Math.abs(c.ax ? dx : dz);
          if (sd < r0 + 1 && fw > 0 && fw < 26) {
            const g2 = fw - c.L / 2 - r0 - 0.9;
            if (g2 < gap) {
              gap = Math.max(0.02, g2);
              vl = 0;
              return 1;
            }
          }
          return 0;
        };
        if (inC && pl.p.y < 2.5 && !pl.frame && chk(pl.p.x, pl.p.z, 0.5) && gap < 3 && honk < 0) {
          honk = 5 + R() * 6;
          ctx.audio.play('horn', q);
        }
        if (bl) for (const b of bl) if (!b.off) chk(b.x, b.z, b.r || 0.5);
        const s0 = 2.2,
          a0 = 2.0,
          b0 = 3.2,
          ss = s0 + Math.max(0, c.v * 1.15 + (c.v * (c.v - vl)) / (2 * Math.sqrt(a0 * b0)));
        const acc = clamp(a0 * (1 - (c.v / c.vm) ** 4 - (ss / Math.max(gap, 0.1)) ** 2), -8, a0);
        c.v = Math.max(0, c.v + acc * dt);
        c.brk = damp(c.brk, acc < -0.4 || c.v < 0.2 ? 1 : 0, 9, dt);
        c.s += c.v * c.dir * dt;
        c.spin += (c.v * dt) / 0.33;
        const o = c.ax ? e.z : e.x,
          oo = c.ax ? e.x : e.z,
          me = c.ax ? c.row * P + 44 : c.row * P + RC;
        if ((c.s - o) * c.dir > T || Math.abs(c.s - o) > T * 1.3 || Math.abs(me - oo) > P * 1.7) place(c, e, 0);
      });
    for (const s of sets) for (const l of s) l.n = 0;
    for (const c of cars) {
      pos(c, q);
      const D = Math.hypot(q.x - e.x, q.z - e.z),
        l = sets[c.kind][D < 32 ? 0 : 1];
      const ry = c.ax ? (c.dir > 0 ? 0 : Math.PI) : (c.dir * Math.PI) / 2;
      m.makeRotationY(ry).setPosition(q.x, 0.0, q.z);
      for (const im of l.im) im.setMatrixAt(l.n, m);
      l.at.setXYZW(l.n, c.seed, c.brk, c.spin, 0);
      l.n++;
    }
    if (w.extraCars)
      for (const c of w.extraCars) {
        const D = Math.hypot(c.p.x - e.x, c.p.y - e.y, c.p.z - e.z),
          l = sets[c.kind][D < 32 ? 0 : 1];
        for (const im of l.im) im.setMatrixAt(l.n, c.m);
        l.at.setXYZW(l.n, c.seed, c.brk, c.spin, 0);
        l.n++;
      }
    for (const s of sets)
      for (const l of s) {
        for (const im of l.im) {
          im.count = l.n;
          im.visible = l.n > 0;
          im.instanceMatrix.needsUpdate = true;
        }
        l.at.needsUpdate = true;
      }
  });
}
// ---- pedestrians -----------------------------------------------------------------------------------------------------------------------------
async function crowd(w, ctx) {
  const C = await Crowd.create(w, { max: 64, near: 12, far: 125 }),
    R = rng(31),
    N = 84,
    L = [];
  w.peds = L;
  const RAD = 78;
  const spawn = (p, e, any) => {
      for (let q = 0; q < 12; q++) {
        const i = Math.round((e.x + (R() * 2 - 1) * RAD) / P),
          k = Math.floor((e.z + (R() * 2 - 1) * RAD) / P);
        p.i = i;
        p.k = k;
        p.o = R.range(1.3, 4.0);
        p.side = R.int(4);
        p.dir = R() < 0.5 ? 1 : -1;
        p.t = R.range(-HB, HB);
        p.wait = 0;
        place(p);
        const d = Math.hypot(p.x - e.x, p.z - e.z);
        if (d < RAD && (any || d > 45)) break;
      }
      p.who = R.int(6);
      p.seed = R();
      p.sp = R.range(1.1, 1.65);
      p.v = p.sp;
      p.s = R.range(0.95, 1.05) * (p.who === 5 ? 1.06 : 1);
      p.ph = R();
      p.clip = 0;
      p.dx = 0;
      p.dz = 0;
      p.idle = R() < 0.1 ? R.range(20, 80) : 0;
      p.kind = R() < 0.5 ? 1 : 2;
      if (p.idle) p.o = R.range(0.7, 1.1);
      p.y = KH;
    },
    place = p => {
      const cx = p.i * P,
        cz = p.k * P + 32,
        h = HB + p.o;
      if (p.side === 0) {
        p.x = cx + p.t;
        p.z = cz - h;
      } else if (p.side === 1) {
        p.x = cx + h;
        p.z = cz + p.t;
      } else if (p.side === 2) {
        p.x = cx + p.t;
        p.z = cz + h;
      } else {
        p.x = cx - h;
        p.z = cz + p.t;
      }
    };
  for (let i = 0; i < N; i++) {
    const p = {};
    spawn(p, V3(0, 0, -14), 1);
    L.push(p);
  }
  const fixed = (w.fixedPeds = []);
  const all = [];
  w.updaters.push((dt, t, c) => {
    const e = c.eye,
      pl = ctx.player;
    for (const p of L) {
      if (Math.hypot(p.x - e.x, p.z - e.z) > RAD * 1.35) spawn(p, e, 0);
      const h = HB + p.o,
        alx = p.side % 2 === 0;
      let goal = p.sp;
      if (p.idle > 0) {
        p.idle -= dt;
        goal = 0;
        p.clip = p.kind;
      } else {
        p.clip = 0;
        const edge = p.t * p.dir;
        if (!p.cross && edge > HB + 4.9 - 0.3 && edge < HB + 5.6) {
          const n = p.side === 0 || (p.side === 3 && !alx) ? 0 : 0;
          void n;
          const ax = alx ? 0 : 1,
            gi = p.i - (p.dir < 0 && alx ? 1 : 0) - (!alx && p.side === 3 ? 1 : 0),
            gk = p.k - (p.dir < 0 && !alx ? 1 : 0) - (alx && p.side === 0 ? 1 : 0);
          if (green(ax, gi, gk, t) === 2 && !(ax && 0) && mod(t + hash(gi, gk, 9) * 8, T0) - (ax ? T0 / 2 : 0) < 9) p.cross = 1;
          else {
            goal = 0;
            p.clip = 1;
          }
        } else if (!p.cross && edge > h && edge < HB + 4.6 && !p.dec) {
          p.dec = 1;
          const can = alx ? 0 : canalRow(p.dir > 0 ? p.k : p.k - 1) ? 0 : 0;
          if (R() < 0.55 || can) {
            const c0 = { 0: p.dir > 0 ? 1 : 3, 1: p.dir > 0 ? 2 : 0, 2: p.dir > 0 ? 1 : 3, 3: p.dir > 0 ? 2 : 0 }[p.side],
              nt = { 0: -h, 2: h, 1: h, 3: -h }[p.side];
            p.side = c0;
            p.t = nt;
            p.dir = nt < 0 ? 1 : -1;
            p.dec = 0;
          }
        }
        if (edge > P - HB - p.o * 0 - 5.0) {
          if (alx) p.i += p.dir;
          else p.k += p.dir;
          p.t -= p.dir * P;
          p.cross = 0;
          p.dec = 0;
        }
      }
      p.v = damp(p.v, goal, 5, dt);
      if (goal === 0 && p.v < 0.25) p.v = 0;
      if (p.clip === 0 && p.v < 0.1 && goal === 0) p.clip = 1;
      p.t += p.dir * p.v * dt;
      const ox = p.x,
        oz = p.z;
      place(p);
      let ax = 0,
        az = 0;
      const push = (x, z, r) => {
        const dx = p.x + p.dx - x,
          dz = p.z + p.dz - z,
          d = Math.hypot(dx, dz);
        if (d < r && d > 0.01) {
          const f = (r - d) / d;
          ax += dx * f;
          az += dz * f;
        }
      };
      if (pl.world === w && !pl.frame && pl.p.y < 2) push(pl.p.x, pl.p.z, 1.05);
      p.dx = damp(p.dx + ax, 0, 0.9, dt);
      p.dz = damp(p.dz + az, 0, 0.9, dt);
      p.x += p.dx;
      p.z += p.dz;
      const mv = Math.hypot(p.x - ox, p.z - oz);
      if (p.v > 0.1) {
        p.ph = mod(p.ph + (p.v * dt) / (STRIDE * p.s), 1);
        const want = alx ? (p.dir * Math.PI) / 2 : p.dir > 0 ? 0 : Math.PI;
        let dy = want - (p.yaw ?? want);
        dy = mod(dy + Math.PI, 2 * Math.PI) - Math.PI;
        p.yaw = (p.yaw ?? want) + dy * Math.min(1, dt * 6);
      } else {
        p.ph = mod(p.ph + dt / 5, 1);
        if (p.idle > 0) p.yaw = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][p.side];
      }
      void mv;
      p.y = roadAt(p.x, p.z) ? 0 : KH;
    }
    all.length = 0;
    for (const p of L) all.push(p);
    for (const p of fixed) {
      p.ph = mod(p.ph + dt / 6, 1);
      all.push(p);
    }
    C.draw(all, e);
  });
  w.crowd = C;
}
