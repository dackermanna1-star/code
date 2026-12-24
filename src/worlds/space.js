// Orbit: a glass observatory over a living planet, a shuttle to fly, and a station without gravity.
import { THREE, V3, rng, mat4, texture, loadModel, clamp, lerp, damp, shared } from '../engine/core.js';
import { World } from '../engine/world.js';
import { makeMaterial } from '../engine/materials.js';
import { Sky } from '../engine/sky.js';
import { Scatter } from '../engine/nature.js';
import { Builder, moving, hotspot } from '../engine/build.js';
import { celestial } from '../engine/clouds.js';
import { planet, deepSky, galaxy } from '../engine/planet.js';
import { Item } from '../engine/items.js';

const B0 = V3(150, -22, -430); // the other station
const HALL = { x: 8, z: 20, low: 0.9, top: 5.7 };
const arch = a => {
  const c = Math.cos(a),
    s = Math.sin(a),
    n = 2 / 2.5;
  return [HALL.x * Math.sign(c) * Math.abs(c) ** n, HALL.low + (HALL.top - HALL.low) * Math.abs(s) ** n];
};
const archY = x => {
  let lo = 0,
    hi = Math.PI / 2;
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (arch(m)[0] > Math.abs(x)) lo = m;
    else hi = m;
  }
  return arch(lo)[1];
};

// ---- finishes -------------------------------------------------------------------------------------------
const PANELS = `vec4 hullP(vec2 p, float s){ vec2 c = floor(p/s), f = fract(p/s); float k = h21(c+7.); vec2 n = k<.30 ? vec2(1.) : k<.55 ? vec2(2.,1.) : k<.80 ? vec2(1.,3.) : vec2(2.); vec2 g = f*n, i = floor(g); f = fract(g); vec2 e = min(f,1.-f)*s/n; bool x = e.x < e.y; vec2 d = x ? vec2(sign(.5-f.x),0.) : vec2(0.,sign(.5-f.y)); return vec4(min(e.x,e.y), h21(c*5.+i+2.), d); }`;
const hull = (tint, s, extra = '') => ({
  c: 'tex/Metal032_c.webp',
  n: 'tex/Metal032_n.jpg',
  tint,
  s: 1.7,
  r: [0.35, 0.34],
  m: 0.25,
  ns: 0.5,
  outdoor: 1,
  pars: `${PANELS} vec4 HP, HQ; float seam;`,
  frag: {
    albedo: `vec2 hp = vU*1.7; HP = hullP(hp, ${s.toFixed(2)}); HQ = hullP(hp+3.7, ${(s * 0.31).toFixed(3)}); float fw = length(fwidth(hp)); seam = (1.-smoothstep(.006,.016+fw,HP.x))/(1.+fw*40.); float s2 = (1.-smoothstep(.003,.008+fw,HQ.x))*step(.72,HP.y)/(1.+fw*90.); alb *= mix(.80,1.14,HP.y); if (HP.y > .93) alb *= vec3(.36,.37,.40); alb *= 1.-.72*seam-.45*s2; alb *= .86+.28*fbm(hp*.31); float st = smoothstep(.62,.86, vn(vec2(hp.x*5.,hp.y*.35)+HP.y*9.)); alb *= 1.-.16*st; rgh = clamp(rgh+.18*(HP.y-.5)+.12*st,.12,1.); ${extra}`,
    normal: `normal = bump(normal, HP.zw*seam*.55, vU, 1.);`,
  },
});
const WINDOWS = `{ vec2 q = hp/vec2(1.35,2.6); vec2 c = floor(q), f = fract(q); float on = step(.42,h21(c+3.)); vec2 a = smoothstep(vec2(.0),vec2(.03),f-vec2(.26,.36))*smoothstep(vec2(.0),vec2(.03),vec2(.74,.66)-f); float wn = a.x*a.y; alb = mix(alb, vec3(.01), wn); rgh = mix(rgh,.06,wn); metal_ = mix(metal_,0.,wn); emit_ += wn*on*mix(vec3(2.1,1.45,.8),vec3(1.3,1.6,1.9),step(.8,h21(c+9.)))*(.35+.9*h21(c+5.)); }`;
function finishes(w, env) {
  const flat = (tint, r, m, x = {}) => ({ tint, r: [0, r], m, ...x });
  return {
    hull: { ...hull([0.6, 0.61, 0.62], 2.4), env },
    hullw: { ...hull([0.58, 0.59, 0.6], 2.8, WINDOWS), env },
    hulld: { ...hull([0.17, 0.18, 0.2], 1.8), env },
    solar: {
      tint: [0.01, 0.016, 0.055],
      r: [0, 0.16],
      m: 0.1,
      spec: 1.6,
      outdoor: 1,
      env,
      frag: {
        albedo: `vec2 q = vU; vec2 c = floor(q/vec2(.5,.5)); vec2 f = fract(q/vec2(.5,.5)); float fw = fwidth(q.x)+fwidth(q.y); vec2 e = min(f,1.-f)*.5; float g = 1.-smoothstep(.006,.014+fw,min(e.x,e.y)); vec2 f2 = fract(q/vec2(.5,.0833)); float g2 = (1.-smoothstep(.0,.004+fw,min(f2.y,1.-f2.y)*.0833))/(1.+fw*60.); alb *= .7+.7*h21(c); alb = mix(alb, vec3(.42,.43,.45), max(g/(1.+fw*9.), g2*.35)); rgh = mix(rgh,.5,g);`,
      },
    },
    foil: {
      tint: [0.86, 0.56, 0.19],
      r: [0, 0.3],
      m: 1,
      outdoor: 1,
      env,
      frag: {
        normal: `{ vec2 q = vU*9.; vec2 g = vec2(vn(q+vec2(.05,0.))-vn(q-vec2(.05,0.)), vn(q+vec2(0.,.05))-vn(q-vec2(0.,.05)))*7. + vec2(vn(q*2.7+vec2(.05,0.))-vn(q*2.7-vec2(.05,0.)), vn(q*2.7+vec2(0.,.05))-vn(q*2.7-vec2(0.,.05)))*4.; normal = bump(normal, g*.55, vU, 1.); }`,
      },
    },
    truss: { ...flat([0.55, 0.56, 0.57], 0.42, 0.7), outdoor: 1, env },
    radi: {
      ...flat([0.78, 0.79, 0.8], 0.38, 0),
      outdoor: 1,
      env,
      frag: { albedo: 'float rb = abs(fract(vU.x*4.)-.5); alb *= .82+.18*smoothstep(.02,.08,rb);' },
    },
    rib: { tint: [0.4, 0.41, 0.42], r: [0, 0.34], frag: { albedo: 'alb *= .92+.16*fbm(vU*1.1); rgh = .26+.2*fbm(vU*5.);' } },
    deck: { c: 'tex/metal_plate_c.webp', n: 'tex/metal_plate_n.jpg', tint: [0.115, 0.12, 0.13], s: 1.2, r: [0.65, 0.1], m: 0.55 },
    marble: { c: 'tex/Marble006_c.webp', n: 'tex/Marble006_n.jpg', tint: [0.03, 0.031, 0.035], s: 2.4, r: [0.3, 0.07], slab: 1.2 },
    wood: { c: 'tex/walnut_veneer_c.webp', n: 'tex/walnut_veneer_n.jpg', tint: [0.17, 0.098, 0.055], s: 1.3, r: [0.7, 0.05] },
    felt: { c: 'tex/hessian_230_c.webp', n: 'tex/hessian_230_n.jpg', tint: [0.085, 0.095, 0.11], s: 0.8, r: [1, 0.1], sheen: 0.4 },
    white: {
      tint: [0.52, 0.53, 0.525],
      r: [0, 0.36],
      frag: {
        albedo:
          'alb *= .94+.12*fbm(vU*1.3); float sc_ = smoothstep(.80,.92,vn(vec2(vU.x*3.+vU.y*41.,vU.y*3.))); alb *= 1.-.10*sc_; rgh = .30+.22*fbm(vU*3.7);',
      },
    },
    grey: { tint: [0.2, 0.212, 0.225], r: [0, 0.42], frag: { albedo: 'alb *= .92+.16*fbm(vU*1.7); rgh = .34+.2*fbm(vU*4.1);' } },
    dark: flat([0.03, 0.031, 0.034], 0.42, 0),
    alu: { c: 'tex/Metal009_c.webp', n: 'tex/Metal009_n.jpg', tint: [0.58, 0.58, 0.58], s: 0.5, r: [0.7, 0.1], m: 1 },
    cloth: { c: 'tex/rough_linen_c.webp', n: 'tex/rough_linen_n.jpg', tint: [0.62, 0.61, 0.57], s: 0.35, r: [1, 0.1], sheen: 0.3 },
    clothb: { c: 'tex/rough_linen_c.webp', n: 'tex/rough_linen_n.jpg', tint: [0.1, 0.16, 0.27], s: 0.35, r: [1, 0.1], sheen: 0.3 },
    seat: { c: 'tex/fabric_leather_01_c.webp', n: 'tex/fabric_leather_01_n.jpg', tint: [0.06, 0.055, 0.052], s: 0.6, r: [0.8, 0.05] },
    blue: flat([0.03, 0.11, 0.36], 0.4, 0),
    amber: flat([0.72, 0.4, 0.03], 0.42, 0),
    red: flat([0.48, 0.035, 0.025], 0.42, 0),
    rubber: flat([0.02, 0.02, 0.021], 0.75, 0),
    copper: flat([0.72, 0.36, 0.2], 0.28, 1),
    lite: { tint: [0.9, 0.9, 0.9], r: [0, 0.5], e: [4.6, 5.1, 5.6] },
    warm: { tint: [0.9, 0.9, 0.9], r: [0, 0.5], e: [5.4, 3.5, 1.9] },
    ledg: { tint: [0.1, 0.1, 0.1], r: [0, 0.4], e: [0.15, 2.4, 0.7] },
    ledr: { tint: [0.1, 0.1, 0.1], r: [0, 0.4], e: [3.4, 0.18, 0.1] },
    leda: { tint: [0.1, 0.1, 0.1], r: [0, 0.4], e: [3.0, 1.5, 0.18] },
    glass: { glass: 1, transparent: true, op: 0.035, tint: [0.92, 0.96, 1], r: [0, 0.015], two: true, order: 20, nocast: 1, spec: 0.3 },
  };
}
// Instrument displays are drawn, not emitted as noise: plots, tables and a navigation scope.
function display(kind, seed = 1) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const g = c.getContext('2d'),
    r = rng(seed * 91 + 5),
    F = s => `${s}px ui-monospace, Menlo, Consolas, monospace`;
  g.fillStyle = '#04080c';
  g.fillRect(0, 0, 512, 320);
  g.fillStyle = '#0d1a22';
  g.fillRect(0, 0, 512, 30);
  g.font = F(16);
  g.fillStyle = '#9fc4d4';
  const T = { plot: 'THERMAL LOOP A', table: 'ATMOSPHERE', scope: 'PROXIMITY', orbit: 'GROUND TRACK', bars: 'POWER BUS' };
  g.fillText(T[kind] || kind, 12, 21);
  g.fillStyle = '#54c08a';
  g.fillText('NOMINAL', 424, 21);
  g.strokeStyle = '#17303b';
  g.lineWidth = 1;
  if (kind === 'plot') {
    for (let i = 1; i < 10; i++) {
      g.beginPath();
      g.moveTo(i * 51, 40);
      g.lineTo(i * 51, 300);
      g.moveTo(10, 40 + i * 26);
      g.lineTo(502, 40 + i * 26);
      g.stroke();
    }
    for (const [k, col] of ['#5fd0ff', '#ffb45a', '#7ce08f'].entries()) {
      g.strokeStyle = col;
      g.lineWidth = 2;
      g.beginPath();
      let y = 90 + k * 70;
      for (let x = 10; x <= 502; x += 4) {
        y += (r() - 0.5) * 9 + (90 + k * 70 - y) * 0.05;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  }
  if (kind === 'table') {
    const L = ['O2  PP', 'CO2 PP', 'N2  PP', 'HUMID', 'CABIN P', 'CABIN T', 'H2O TK', 'FAN 1'];
    g.font = F(20);
    L.forEach((l, i) => {
      const y = 62 + i * 32;
      g.fillStyle = '#6c93a3';
      g.fillText(l, 18, y);
      g.fillStyle = '#e4f3f7';
      g.fillText((r() * 90 + 8).toFixed(2), 170, y);
      g.fillStyle = i === 3 ? '#ffb45a' : '#2f7f9e';
      g.fillRect(290, y - 14, 40 + r() * 160, 14);
    });
  }
  if (kind === 'scope') {
    g.strokeStyle = '#1f6e52';
    for (const R of [40, 80, 120]) {
      g.beginPath();
      g.arc(256, 175, R, 0, 7);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(256, 45);
    g.lineTo(256, 305);
    g.moveTo(126, 175);
    g.lineTo(386, 175);
    g.stroke();
    g.fillStyle = '#7ff0b6';
    for (let i = 0; i < 14; i++) {
      const a = r() * 6.28,
        d = 20 + r() * 98;
      g.beginPath();
      g.arc(256 + Math.cos(a) * d, 175 + Math.sin(a) * d, 2 + r() * 2, 0, 7);
      g.fill();
    }
  }
  if (kind === 'orbit') {
    g.fillStyle = '#12333a';
    for (let i = 0; i < 26; i++) {
      g.beginPath();
      g.ellipse(r() * 512, 70 + r() * 210, 12 + r() * 44, 8 + r() * 24, r() * 3, 0, 7);
      g.fill();
    }
    g.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      g.strokeStyle = k ? '#2f7f9e' : '#ffcf6b';
      g.beginPath();
      for (let x = 0; x <= 512; x += 6) g.lineTo(x, 172 + Math.sin(x * 0.0123 + k * 0.8) * 100);
      g.stroke();
    }
  }
  if (kind === 'bars') {
    for (let i = 0; i < 12; i++) {
      const h = 60 + r() * 170;
      g.fillStyle = i % 5 === 2 ? '#ffb45a' : '#3aa0c8';
      g.fillRect(24 + i * 39, 292 - h, 24, h);
      g.fillStyle = '#6c93a3';
      g.font = F(12);
      g.fillText('B' + (i + 1), 26 + i * 39, 308);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return Object.assign(t, { c, g });
}
const screenDef = (t, k = 2.2) => ({
  tint: [0.006, 0.007, 0.008],
  r: [0, 0.14],
  u: { tScr: { value: t } },
  pars: 'uniform sampler2D tScr;',
  frag: { albedo: `{ vec3 s_ = texture2D(tScr, vU).rgb; emit_ = s_*${k.toFixed(2)}*(.92+.08*sin(vU.y*900.)); }` },
  nocast: 1,
});

export async function create(ctx) {
  const w = new World('space', { near: 0.06, far: 14000, aoRadius: 0.5, aoK: 0.9, bloom: 0.055, floorY: -1e7, speed: 1 });
  w.E0 = 0.5;
  w.expo = { min: 0.1, max: 2.0, bias: 0.78 };
  w.grade = { sat: 1.1, con: 1.18, vig: 0.2, tint: [1, 1, 1] };
  w.ambient = [0.42, 0.48, 0.62];
  w.fog([0, 0, 0], [0, 0, 0], 0, 0, 0);
  const deep = await deepSky(w, { gain: 1.5 });
  w.sky = await Sky.create(w, null, {
    sunDir: [-0.78, 0.4, 0.47],
    sunE: [17, 16.3, 15.2],
    ground: [0.4, 0.49, 0.62],
    glsl: deep.glsl,
    pars: deep.pars,
    u: { tNeb: { value: deep.map } },
    nofog: 1,
  });
  w.sunLight({ near: 24, far: 150, size: 2048, depth: 320 });
  const env = w.sky.env,
    defs = finishes(w, env);
  for (const [i, k] of ['plot', 'table', 'scope', 'orbit', 'bars'].entries()) {
    const t = display(k, i + 1);
    w.disposables.push(t);
    defs['s_' + k] = screenDef(t);
  }
  const pl = await planet(w, { dir: [0.1, -0.36, -1], deg: 74, seed: 2.3, tilt: 0.42, gain: 0.62 });
  await celestial(w, {
    dir: [0.62, 0.34, -0.72],
    deg: 6.2,
    kind: 'moon',
    albedo: [0.62, 0.6, 0.57],
    gain: 1,
    seed: 3.1,
    spin: 0.001,
    low: 0,
    order: 50.5,
  });
  await celestial(w, {
    dir: [-0.55, 0.3, -0.8],
    deg: 1.7,
    kind: 'rock',
    albedo: [0.62, 0.42, 0.32],
    gain: 1,
    seed: 6.4,
    spin: 0.003,
    low: 0,
    order: 50.5,
  });
  await galaxy(w, { dir: [-0.18, 0.66, -0.74], deg: 9, seed: 2.4, incl: 0.42, roll: 0.6, gain: 1.5 });
  await galaxy(w, { dir: [0.86, 0.52, 0.1], deg: 4.6, seed: 5.2, incl: 0.8, roll: 1.9, gain: 1.1, col: [1, 0.86, 0.72] });
  await galaxy(w, { dir: [-0.92, 0.25, -0.36], deg: 3.1, seed: 9.7, incl: 0.22, roll: 0.2, gain: 1.4 });

  // rooms: sunlight and planet light come through the glass, lamps do the rest
  const bx = (a, b) => ({ b0: [a[0], a[1] + B0.y, a[2]], b1: [b[0], b[1] + B0.y, b[2]] }),
    at = (x, y, z) => [B0.x + x, B0.y + y, B0.z + z];
  w.shelter([
    { b0: [-7.9, -0.2, -9], b1: [7.9, 6, 9], p: [0, 3.4, -9.5], c: [0.95, 0.84, 0.72], amb: 0.42, spec: 1 },
    { b0: [-2.8, -0.2, -1.3], b1: [2.8, 2.7, 1.3], p: [10, 2.1, -8.75], c: [1.5, 1.6, 1.7], amb: 0.25, spec: 0.5 },
    { ...bx([-2.3, -2.3, -2.3], [6.8, 2.3, 2.3]), p: at(0, 1.2, 0), c: [2.4, 2.5, 2.6], amb: 0.28, spec: 0.6 },
    { ...bx([-1.3, -1.3, -6.1], [1.3, 1.3, 6.1]), p: at(0, 0.8, -8.1), c: [2.6, 2.7, 2.8], amb: 0.3, spec: 0.6 },
    { ...bx([-3.6, -1.3, -1.3], [3.6, 1.3, 1.3]), p: at(-5.6, 0.5, 0.3), c: [4.6, 3.4, 3.6], amb: 0.3, spec: 0.5 },
    { ...bx([-2.3, -2.3, -2.3], [2.3, 2.3, 2.3]), p: at(0, 1.3, -16.2), c: [1.5, 1.9, 2.4], amb: 0.18, spec: 0.5 },
  ]);
  w.indoor.forEach((l, i) => {
    if (i === 2) {
      l.p = at(0, 1.2, 0);
    }
  });

  await hall(w, ctx, defs, pl);
  outside(w, defs, env);
  const B = await station(w, ctx, defs, at);
  const rocks = await asteroids(w, env);
  const ship = shuttle(w, ctx, defs, env, rocks, B);

  // ---- where a body can be: the hall under gravity, the station without it
  const nearB = p => p.distanceToSquared(B0) < 45 * 45,
    eye = V3();
  w.ground = (x, z) => (Math.hypot(x - B0.x, z - B0.z) < 45 ? -1e8 : 0);
  w.surface = (x, z) => (Math.abs(x) > 6.9 ? 'metal' : z > -6.2 && z < -2 && Math.abs(x) < 3.4 ? 'carpet' : 'stone');
  w.zone = p => (nearB(p) ? { swim: true, g: 0, sink: 0, speed: 0.8, h: 0.45 } : null);
  w.gAt = p => (nearB(p) ? 0 : 9.8);
  const HC = [
    [-7.55, -19.6, 7.5, -0.22],
    [6.9, -9.55, 12.35, -7.95],
    ...['space', 'galley'].map(id => {
      const d = ctx.doors.get(id),
        x = id === 'space' ? 0 : -5;
      return [x - d.w / 2 + 0.1, -0.9, x + d.w / 2 - 0.1, 1.2];
    }),
  ];
  const nearest = (p, list, n) => {
    let best = 1e9,
      bi = null;
    for (const c of list) {
      let d = 0;
      for (let i = 0; i < n; i++) {
        const v = i === 0 ? p.x : n === 2 ? p.z : i === 1 ? p.y : p.z;
        d += (v - clamp(v, c[i], c[i + n])) ** 2;
      }
      if (d < best) {
        best = d;
        bi = c;
      }
    }
    return best > 1e-9 ? bi : null;
  };
  w.clampPlayer = p => {
    if (nearB(p)) {
      eye.set(p.x, p.y + ctx.player.h, p.z).sub(B0);
      const c = nearest(eye, B.cells, 3);
      if (c) {
        p.x = B0.x + clamp(eye.x, c[0], c[3]);
        p.y = B0.y + clamp(eye.y, c[1], c[4]) - ctx.player.h;
        p.z = B0.z + clamp(eye.z, c[2], c[5]);
      }
      return;
    }
    const c = nearest(p, HC, 2);
    if (c) {
      p.x = clamp(p.x, c[0], c[2]);
      p.z = clamp(p.z, c[1], c[3]);
    }
  };
  w.bound = it => {
    if (!nearB(it.pos)) return;
    eye.copy(it.pos).sub(B0);
    const c = nearest(eye, B.cells, 3);
    if (!c) return;
    ['x', 'y', 'z'].forEach((a, i) => {
      const v = clamp(eye[a], c[i], c[i + 3]);
      if (v !== eye[a]) {
        it.pos[a] = B0[a] + v;
        it.vel[a] *= -0.55;
      }
    });
  };
  w.envAt = V3(0, 2.0, -8.5);
  w.envRes = 128;
  w.ship = ship;
  w.aud = { bed: 'space', level: () => (ctx.player.vehicle ? 0.35 : 1), room: E => (nearB(E) ? [0.5, 0.25] : [1.7, 0.3]) };
  w.loops = [
    { id: 'vent', type: 'machine', p: [-7, 0.4, -4], vol: 0.22, r: 16 },
    { id: 'core', type: 'machine', p: at(0, 0, -16.5), vol: 0.8, r: 14 },
    { id: 'fans', type: 'machine', p: at(0, 1, -5), vol: 0.25, r: 14 },
    ship.loop,
  ];
  return w;
}

// ---- the observatory --------------------------------------------------------------------------------------
async function hall(w, ctx, defs, pl) {
  const B = new Builder(w, defs, { seed: 3 }).at(),
    X = HALL.x,
    L = HALL.z,
    bays = 8,
    bl = L / bays;
  // floor with a glass well in it
  const hole = [-2.3, -17.4, 2.3, -13.2];
  const slab = (m, x0, z0, x1, z1, y = 0, t = 0.12) => {
    const nx = Math.max(1, Math.round((x1 - x0) / 1.4)),
      nz = Math.max(1, Math.round((z1 - z0) / 1.4)),
      dx = (x1 - x0) / nx,
      dz = (z1 - z0) / nz;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++)
        B.box(m, x0 + dx * (i + 0.5), y - t / 2, z0 + dz * (j + 0.5), dx - 0.004, t, dz - 0.004, { b: 0.002, vary: 0.06 });
  };
  slab('marble', -6.6, -12.9, 6.6, -0.0);
  slab('marble', -6.6, -20, -2.6, -12.9);
  slab('marble', 2.6, -20, 6.6, -12.9);
  slab('marble', -2.6, -20, 2.6, -17.7);
  for (const s of [-1, 1]) {
    slab('deck', s > 0 ? 6.66 : -8, -20, s > 0 ? 8 : -6.66, 0);
    B.box('lite', s * 6.63, -0.012, -10, 0.022, 0.02, 19.8, { flat: 1 });
  }
  for (const [x, z, sx, sz] of [
    [0, hole[1] - 0.15, 5.2, 0.3],
    [0, hole[3] + 0.15, 5.2, 0.3],
    [hole[0] - 0.15, -15.3, 0.3, 4.5],
    [hole[2] + 0.15, -15.3, 0.3, 4.5],
  ])
    B.box('alu', x, -0.02, z, sx, 0.06, sz, { b: 0.01 });
  for (const [x, z, sx, sz] of [
    [0, hole[1], 4.6, 0.05],
    [0, hole[3], 4.6, 0.05],
    [hole[0], -15.3, 0.05, 4.2],
    [hole[2], -15.3, 0.05, 4.2],
  ]) {
    B.box('dark', x, -0.42, z, sx, 0.8, sz);
    B.box('lite', x * 0.985, -0.1, z + (z < -15.4 && sx > 1 ? 0.03 : sx > 1 ? -0.03 : 0), sx > 1 ? sx : 0.012, 0.02, sz > 1 ? sz : 0.012, {
      flat: 1,
    });
  }
  B.box('rib', 0, -0.4, -15.3, 0.06, 0.3, 4.2);
  B.box('rib', 0, -0.4, -15.3, 4.6, 0.3, 0.06);
  B.box('glass', 0, -0.06, -15.3, 4.6, 0.05, 4.2, { b: 0.003 });
  // lower walls: bench, vents, handrail
  for (const s of [-1, 1])
    for (let i = 0; i < bays; i++) {
      const z = -bl * (i + 0.5);
      if (s > 0 && i === 3) continue;
      B.box('white', s * 7.99, 0.45, z, 0.22, 0.9, bl - 0.03, { b: 0.012 });
      B.box('grey', s * 7.86, 0.22, z, 0.06, 0.3, bl - 0.5, { b: 0.01 });
      for (let k = 0; k < 7; k++) B.box('dark', s * 7.825, 0.12 + k * 0.033, z, 0.02, 0.016, bl - 0.62, { flat: 1 });
      B.box('wood', s * 7.88, 0.915, z, 0.36, 0.035, bl - 0.012, { b: 0.008 });
      B.box('lite', s * 7.86, 0.885, z, 0.02, 0.012, bl - 0.2, { flat: 1 });
    }
  // glass vault on ribs
  const N = 28,
    vault = (i, a0, a1) =>
      B.sheet('glass', N, 1, (u, v) => {
        const [x, y] = arch(lerp(a0, a1, u));
        return [x, y, -bl * (i + v), [1, 1, 1], u * 14, v * bl];
      });
  for (let i = 0; i < bays; i++) vault(i, i === 3 ? 0.49 : 0, Math.PI);
  for (let i = 0; i <= bays; i++) {
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const [x, y] = arch((Math.PI * k) / 40);
      pts.push([x, y, -bl * i]);
    }
    for (const o of [-0.06, 0.06])
      B.tube(
        'rib',
        pts.map(p => [p[0] * (1 - 0.008), p[1], p[2] + o]),
        0.036,
        8
      );
    B.sheet(
      'rib',
      40,
      1,
      (u, v) => {
        const [x, y] = arch(Math.PI * u),
          n = 1 - 0.0 - 0.024 * 1;
        return [x * n, HALL.low + (y - HALL.low) * n, -bl * i + (v - 0.5) * 0.16, [1, 1, 1], u * 14, v * 0.16];
      },
      { flip: true }
    );
    B.sheet('rib', 40, 1, (u, v) => {
      const [x, y] = arch(Math.PI * u),
        n = 1.012;
      return [x * n, HALL.low + (y - HALL.low) * n, -bl * i + (v - 0.5) * 0.16, [1, 1, 1], u * 14, v * 0.16];
    });
  }
  for (const a of [0.32, 0.62, 0.95, 1.27, Math.PI / 2, 1.87, 2.19, 2.52, 2.82]) {
    const [x, y] = arch(a);
    B.tube(
      'rib',
      [
        [x * 0.995, y, a < 0.5 ? -10.02 : 0],
        [x * 0.995, y, -L],
      ],
      0.022,
      6
    );
    if (a < 0.5)
      B.tube(
        'rib',
        [
          [x * 0.995, y, 0],
          [x * 0.995, y, -7.48],
        ],
        0.022,
        6
      );
  }
  // the great front window
  B.sheet('glass', 32, 1, (u, v) => {
    const x = lerp(-7.95, 7.95, u);
    return [x, v * archY(x), -L - 0.03, [1, 1, 1], x, v * 5];
  });
  for (let i = -3; i <= 3; i++) {
    const x = i * 2.25;
    B.box('rib', x, archY(x) / 2, -L, 0.055, archY(x), 0.2, { b: 0.008 });
  }
  for (const y of [2.1]) B.box('rib', 0, y, -L, 15.4, 0.045, 0.13, { b: 0.006 });
  B.box('rib', 0, 0.04, -L + 0.02, 15.8, 0.08, 0.3, { b: 0.01 });
  for (let i = -5; i <= 5; i++)
    B.tube(
      'alu',
      [
        [i * 1.3, 0, -19.15],
        [i * 1.3, 0.98, -19.15],
      ],
      0.016,
      10
    );
  B.tube(
    'alu',
    [
      [-6.9, 1.0, -19.15],
      [6.9, 1.0, -19.15],
    ],
    0.024,
    12
  );
  B.tube(
    'alu',
    [
      [-6.9, 0.52, -19.15],
      [6.9, 0.52, -19.15],
    ],
    0.009,
    8
  );
  B.col(0, 0.5, -19.15, 13.8, 1.0, 0.06);
  // back wall with the two house doors
  const D = ctx.doors.get('space'),
    K = ctx.doors.get('galley'),
    h = (d, x) => [x + 7.6 - d.spec.w / 2 - 0.005, x + 7.6 + d.spec.w / 2 + 0.005, 0, d.spec.h + 0.005];
  B.wall('white', [-7.6, 0.135], [7.6, 0.135], 0, 2.75, 0.17, [h(K, -5), h(D, 0)], { b: 0.001 });
  B.sheet(
    'white',
    30,
    4,
    (u, v) => {
      const x = lerp(-7.95, 7.95, u),
        y = archY(x);
      return [x, lerp(2.75, Math.max(2.75, y), v), 0.05, [1, 1, 1], x, v * 3];
    },
    { flip: true }
  );
  for (const s of [-1, 1]) B.sheet('white', 1, 4, (u, v) => [s * lerp(7.6, 8, u), v * 2.75, 0.05, [1, 1, 1], u, v * 3], { flip: s > 0 });
  B.box('wood', 2.95, 1.37, 0.035, 4.4, 2.56, 0.03, { b: 0.004 });
  for (let i = 0; i < 34; i++) B.box('wood', 0.86 + i * 0.13, 1.37, -0.0, 0.05, 2.56, 0.05, { b: 0.006, vary: 0.12 });
  B.box('lite', 0, 2.77, 0.02, 15.0, 0.03, 0.03, { flat: 1 });
  B.box('lite', -2.5, 1.35, 0.045, 0.025, 2.6, 0.012, { flat: 1 });
  for (const [k, x, y] of [
    ['s_orbit', -7.0 + 0.35, 1.75],
    ['s_plot', -3.1, 1.78],
    ['s_table', -2.05 + 0.02, 1.78],
  ]) {
    B.box('dark', x, y, 0.04, 0.86, 0.56, 0.04, { b: 0.008 });
    B.geoAdd(k, new THREE.PlaneGeometry(0.8, 0.5), mat4(x, y, 0.018, Math.PI));
  }
  // console, orrery table, airlock portal
  B.box('white', 4.9, 0.42, -2.55, 1.9, 0.84, 0.62, { b: 0.03, col: true, ry: 0 });
  B.box('dark', 4.9, 0.885, -2.55, 1.94, 0.05, 0.72, { b: 0.012 });
  for (const [i, k] of ['s_bars', 's_scope'].entries()) {
    B.box('dark', 4.42 + i * 0.96, 1.2, -2.4, 0.82, 0.52, 0.035, { rx: 0.22, b: 0.008 });
    B.geoAdd(k, new THREE.PlaneGeometry(0.76, 0.47), mat4(4.42 + i * 0.96, 1.2, -2.4205, Math.PI, 1, 0.22));
  }
  for (let i = 0; i < 26; i++)
    B.box(
      ['grey', 'amber', 'ledg', 'white', 'ledr'][(i * 7) % 5],
      4.18 + (i % 13) * 0.115,
      0.917,
      -2.78 + ((i / 13) | 0) * 0.06,
      0.05,
      0.02,
      0.035,
      { b: 0.004 }
    );
  B.tube(
    'rib',
    [
      [0, 0, -9.2],
      [0, 0.12, -9.2],
    ],
    t => 0.62 - t * 0.3,
    32
  );
  B.tube(
    'rib',
    [
      [0, 0.1, -9.2],
      [0, 0.74, -9.2],
    ],
    0.12,
    24
  );
  B.tube(
    'dark',
    [
      [0, 0.72, -9.2],
      [0, 0.8, -9.2],
    ],
    0.7,
    48
  );
  B.tube(
    'lite',
    [
      [0, 0.79, -9.2],
      [0, 0.806, -9.2],
    ],
    0.61,
    48,
    { cap: true }
  );
  B.tube(
    'dark',
    [
      [0, 0.8, -9.2],
      [0, 0.812, -9.2],
    ],
    0.585,
    48
  );
  w.col.cyl(0, 0.4, -9.2, 0.72, 0.42);
  for (const z of [-9.93, -7.57]) B.box('white', 7.55, 1.25, z, 1.5, 2.5, 0.16, { b: 0.015, col: true });
  B.box('white', 7.55, 2.56, -8.75, 1.5, 0.2, 2.52, { b: 0.015 });
  B.box('leda', 6.79, 2.45, -8.75, 0.012, 0.03, 1.9, { flat: 1 });
  for (const z of [-9.845, -7.655]) B.box('lite', 6.8, 1.2, z, 0.014, 2.2, 0.02, { flat: 1 });
  // the docking tube
  B.box('deck', 10.5, -0.06, -8.75, 4.6, 0.12, 2.2);
  B.box('white', 10.5, 2.46, -8.75, 4.6, 0.12, 2.3);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      B.box('white', 8.78 + i * 1.12, 1.2, -8.75 + s * 1.08, 1.09, 2.4, 0.1, { b: 0.012 });
      B.box(i & 1 ? 'grey' : 'white', 8.78 + i * 1.12, 1.5, -8.75 + s * 1.02, 0.8, 0.9, 0.03, { b: 0.012 });
    }
    B.tube(
      'amber',
      [
        [8.6, 1.05, -8.75 + s * 0.93],
        [12.2, 1.05, -8.75 + s * 0.93],
      ],
      0.017,
      10
    );
    for (let i = 0; i < 4; i++)
      B.tube(
        'alu',
        [
          [8.7 + i * 1.1, 1.05, -8.75 + s * 1.0],
          [8.7 + i * 1.1, 1.05, -8.75 + s * 0.93],
        ],
        0.01,
        8
      );
    B.box('lite', 10.5, 2.36, -8.75 + s * 0.9, 4.3, 0.03, 0.05, { flat: 1 });
  }
  for (let i = 0; i < 5; i++)
    for (const r of [0]) {
      B.box('grey', 8.25 + i * 1.12, 1.2, -9.8, 0.07, 2.4, 0.1);
      B.box('grey', 8.25 + i * 1.12, 1.2, -7.7, 0.07, 2.4, 0.1);
      B.box('grey', 8.25 + i * 1.12, 2.38, -8.75, 0.07, 0.08, 2.0);
    }
  for (let i = 0; i < 9; i++) B.box('amber', 12.35, 0.012, -9.6 + i * 0.21, 0.18, 0.004, 0.1, { ry: 0.6, flat: 1 });
  for (const z of [-9.72, -7.78]) B.box('grey', 12.66, 1.2, z, 0.1, 2.4, 0.36, { b: 0.02 });
  B.box('grey', 12.66, 2.3, -8.75, 0.1, 0.34, 2.0, { b: 0.02 });
  B.box('hull', 10.4, 1.2, -8.75, 4.3, 2.9, 2.6, { b: 0.2 });
  B.build({});
  const bm = w.scene.children.at(-1);
  void bm;
  // airlock shutter and shuttle hatch
  {
    const S = new Builder(w, defs, { seed: 5 }).at();
    for (let i = 0; i < 6; i++) S.box(i === 3 ? 'grey' : 'white', 0, 0.2 + i * 0.39, 0, 0.07, 0.385, 1.96, { b: 0.02 });
    S.box('dark', -0.04, 1.55, 0, 0.02, 0.28, 0.7, { b: 0.01 });
    S.box('amber', -0.045, 0.98, 0, 0.02, 0.05, 1.7);
    moving(w, S.group(), {
      m: mat4(8.45, 0, -8.75),
      slide: [0, 2.28, 0],
      box: [
        [-0.06, 0, -1],
        [0.06, 2.36, 1],
      ],
      label: ['Open the airlock', 'Close the airlock'],
      snd: 'airlock',
      col: true,
      rate: 1.4,
    });
  }
  // orrery: the planet below, in miniature
  const u = { tP: { value: pl.userData.surf }, tK: { value: pl.userData.cloud } },
    gm = makeMaterial(w, {
      tint: [0.02, 0.02, 0.02],
      r: [0, 0.12],
      u,
      pars: 'uniform sampler2D tP, tK;',
      frag: {
        albedo:
          '{ vec3 s_ = texture2D(tP, vec2(1.-vU.x,vU.y)).rgb; float k_ = texture2D(tK, vec2(1.-vU.x,vU.y)).r; vec3 V_ = normalize(cameraPosition-vWP); vec3 N_ = inverseTransformDirection(Ng, viewMatrix); float f_ = pow(1.-max(dot(N_,V_),0.),2.5); emit_ = mix(s_*s_*2.6, vec3(1.5), k_*.85)*(1.-f_*.6)+vec3(.12,.42,.95)*f_*2.2; }',
      },
    }),
    globe = new THREE.Mesh(new THREE.SphereGeometry(0.42, 64, 40), gm),
    og = new THREE.Group();
  og.position.set(0, 1.42, -9.2);
  og.rotation.z = -0.4;
  og.add(globe);
  const ringM = makeMaterial(w, { tint: [0.72, 0.55, 0.28], r: [0, 0.16], m: 1 });
  for (const [r, t] of [
    [0.52, 0],
    [0.6, 1.1],
  ]) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 10, 96), ringM);
    m.rotation.set(Math.PI / 2 + t, t, 0);
    og.add(m);
  }
  const mn = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 24, 16),
    makeMaterial(w, { c: 'tex/moon_01_c.webp', n: 'tex/moon_01_n.jpg', tint: [0.4, 0.39, 0.37], s: 0.3 })
  );
  og.add(mn);
  w.add(og, true);
  let sp = 0.12,
    a = 0;
  w.updaters.push(dt => {
    sp = damp(sp, 0.12, 0.5, dt);
    a += sp * dt;
    globe.rotation.y = a;
    mn.position.set(Math.cos(a * 0.7) * 0.6, 0, Math.sin(a * 0.7) * 0.6).applyAxisAngle(V3(1, 0, 0), 0.5);
  });
  hotspot(w, [0, 1.42, -9.2], [0.45, 0.45, 0.45], 'Spin the globe', g => {
    sp = 5;
    g.audio.play('pick');
  });
  // meteor shower on request
  const met = { value: 0 };
  {
    const n = 46,
      g = new THREE.InstancedBufferGeometry(),
      q = new Float32Array(n * 4),
      r = rng(77);
    for (let i = 0; i < n * 4; i++) q[i] = r();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(q, 4));
    g.instanceCount = n;
    const m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { ...w.u, uM: met },
        vertexShader: `attribute vec4 aS; uniform float uTime, uM; varying vec2 q; varying float k; void main(){ float t = uTime*(.25+aS.z*.35)+aS.w*9.; float id = floor(t); t = fract(t); vec2 s = fract(aS.xy+id*vec2(.37,.71)); vec3 P = normalize(vec3(-1.3+2.9*s.x, -.30+.42*s.y, -1.)), T = normalize(vec3(.75+.2*s.x,-.42,.12)); vec3 a = normalize(P+T*t*.34), b = normalize(P+T*max(0.,t-.16-.1*aS.z)*.34); vec4 A = projectionMatrix*viewMatrix*vec4(cameraPosition+a*5000.,1.), B = projectionMatrix*viewMatrix*vec4(cameraPosition+b*5000.,1.); vec2 d = normalize(A.xy/A.w-B.xy/B.w+1e-5); vec4 p = mix(B,A,position.x); p.xy += vec2(-d.y,d.x)*position.y*p.w*.0016*(.6+aS.z); if (A.w < 0. || B.w < 0.) p = vec4(2.,2.,2.,1.); p.z = p.w*.99997; gl_Position = p; q = position.xy; k = step(aS.w,uM)*smoothstep(0.,.1,t)*smoothstep(1.,.55,t); }`,
        fragmentShader:
          'varying vec2 q; varying float k; uniform float uPre; void main(){ float e = 1.-abs(q.y); gl_FragColor = vec4(mix(vec3(1.,.42,.14),vec3(.75,1.,.92),q.x*q.x)*k*e*e*(q.x*q.x*2.6+.15)*uPre*5.,1.); }',
      })
    );
    m.frustumCulled = false;
    m.renderOrder = 50.8;
    m.matrixAutoUpdate = false;
    w.scene.add(m);
  }
  let mt = -1;
  w.updaters.push((dt, t) => {
    met.value = damp(met.value, mt > t ? 1 : 0.03, 1.2, dt);
  });
  hotspot(w, [4.9, 0.95, -2.6], [0.95, 0.1, 0.32], 'Light up the upper atmosphere', g => {
    mt = w.t + 45;
    g.audio.play('beep');
    g.ui.say('Dust from an old comet, forty seconds of it.');
  });
  // telescope
  {
    const T = new Builder(w, defs, { seed: 8 }).at(-4.6, 0, -17.3, -0.15);
    for (let i = 0; i < 3; i++) {
      const an = i * 2.094 + 0.5;
      T.tube(
        'wood',
        [
          [Math.cos(an) * 0.52, 0, Math.sin(an) * 0.52],
          [Math.cos(an) * 0.05, 1.12, Math.sin(an) * 0.05],
        ],
        0.024,
        10
      );
    }
    T.tube(
      'alu',
      [
        [0, 1.08, 0],
        [0, 1.3, 0],
      ],
      0.055,
      20
    );
    const d = V3(0.05, 0.3, -1).normalize(),
      P = k => [d.x * k, 1.42 + d.y * k, d.z * k];
    T.tube('white', [P(-0.45), P(0.78)], 0.088, 32);
    T.tube('dark', [P(0.74), P(0.98)], 0.104, 32);
    T.tube('alu', [P(-0.62), P(-0.44)], 0.052, 24);
    T.tube('dark', [P(-0.72), P(-0.6)], 0.03, 20);
    T.tube(
      'alu',
      [
        [0.13, 1.5 - 0.06, 0.12],
        [0.13 + d.x * 0.4, 1.5 + d.y * 0.4 - 0.06, -0.28],
      ],
      0.018,
      12
    );
    T.build();
    w.col.cyl(-4.6, 0.6, -17.3, 0.32, 0.7);
    const v = {
      exitLabel: 'Step back from the telescope',
      drive: () => {},
      camera: (cam, p) => {
        cam.fov = 9;
        const e = new THREE.Euler(p.pitch, p.yaw, 0, 'YXZ');
        cam.matrixWorld.makeRotationFromEuler(e).setPosition(-4.6, 1.75, -21);
      },
      exit: p => {
        p.vehicle = null;
        p.yaw = 0;
        p.pitch = 0;
        ctx.resize();
        ctx.audio.play('pick');
      },
    };
    hotspot(w, [-4.62, 1.42, -17.3], [0.3, 0.4, 0.9], 'Look through the telescope', g => {
      const p = g.player;
      p.vehicle = v;
      p.yaw = -0.02;
      p.pitch = 0.1;
      g.audio.play('pick');
    });
  }
  // furniture brought over from the house
  const put = (m, x, z, ry = 0, s = 1, y = 0, col) => {
    if (col) w.col.box(x, y + col[1], z, col[0], col[1], col[2], ry);
    return w.model(m, { m: mat4(x, y, z, ry, s) });
  };
  const R = new Builder(w, defs, { seed: 4 }).at();
  R.box('felt', 0, 0.006, -4.4, 6.4, 0.012, 3.6, { b: 0.004 });
  R.build();
  await Promise.all([
    put('sofa_02', 0, -3.1, Math.PI, 1, 0.012, [1.05, 0.4, 0.42]),
    put('mid_century_lounge_chair', -2.45, -4.7, 2.2, 1, 0.012, [0.38, 0.4, 0.38]),
    put('mid_century_lounge_chair', 2.45, -4.7, -2.2, 1, 0.012, [0.38, 0.4, 0.38]),
    put('modern_coffee_table_01', 0, -4.85, Math.PI / 2, 1, 0.012, [0.35, 0.2, 0.6]),
    put('potted_plant_01', -6.6, -1.0, 0.4, 1, 0, [0.25, 0.5, 0.25]),
    put('potted_plant_02', 6.7, -1.0, 2.1, 1, 0, [0.25, 0.5, 0.25]),
    put('vintage_spacecraft_instrument', 5.45, -2.45, 2.9, 1, 0.91),
    put('potted_plant_04', 6.6, -18.6, 1, 1.0, 0),
  ]);
  for (const [m, p, ry, label] of [
    ['moon_rock_03', [0.12, 0.47, -4.62], 0.4, 'Moon rock', 0.06],
    ['tea_set_01', [-0.02, 0.46, -5.15], 0.5, 'Teapot'],
    ['binoculars', [7.86, 0.94, -13.1], 0.4, 'Binoculars'],
    ['wooden_lantern_01', [-7.86, 0.94, -6.2], 0.3, 'Lantern'],
    ['book_encyclopedia_set_01', [-7.86, 0.94, -11.3], 1.57, 'Star atlas'],
  ])
    await new Item({ m, p, ry, label, s: m === 'moon_rock_03' ? 0.12 : 1 }).init(w);
  const s1 = await w.doorway(D, mat4(0, 0, 0, 0)),
    s2 = await w.doorway(K, mat4(-5, 0, 0, 0));
  void s1;
  void s2;
}

// ---- things built out in the open -----------------------------------------------------------------------------
function truss(B, a, b, s = 0.7, n = 12) {
  const A = V3(...a),
    D = V3(...b).sub(A),
    up = Math.abs(D.y) > Math.abs(D.x) + Math.abs(D.z) ? V3(1, 0, 0) : V3(0, 1, 0),
    X = V3()
      .crossVectors(D, up)
      .normalize()
      .multiplyScalar(s / 2),
    Y = V3()
      .crossVectors(X, D)
      .normalize()
      .multiplyScalar(s / 2),
    c = (k, i) =>
      A.clone()
        .addScaledVector(D, k)
        .addScaledVector(X, [1, 1, -1, -1][i & 3])
        .addScaledVector(Y, [1, -1, -1, 1][i & 3])
        .toArray();
  for (let i = 0; i < 4; i++) {
    B.tube('truss', [c(0, i), c(1, i)], 0.045, 6);
    for (let k = 0; k < n; k++) {
      B.tube('truss', [c(k / n, i), c((k + 1) / n, i + 1)], 0.022, 5, { cap: false, cap0: false });
      B.tube('truss', [c(k / n, i), c(k / n, i + 1)], 0.026, 5, { cap: false, cap0: false });
    }
  }
}
function wing(B, p, len, wid, tilt = 0.5, dir = 1) {
  const T0 = B.T.clone(),
    ry = B.ry;
  B.at(T0.clone().multiply(mat4(p[0], p[1], p[2], 0, 1, tilt)));
  B.tube(
    'truss',
    [
      [0, 0, 0],
      [dir * len, 0, 0],
    ],
    0.09,
    8
  );
  const n = Math.round(len / 5.2),
    l = len / n;
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1]) {
      B.box('solar', dir * (i + 0.5) * l, 0.0, s * (wid / 4 + 0.28), l - 0.28, 0.05, wid / 2 - 0.2, { b: 0.004, uv0: 0 });
      B.box('truss', dir * (i + 0.5) * l, -0.045, s * (wid / 4 + 0.28), l - 0.5, 0.05, 0.07);
      B.box('foil', dir * (i + 0.5) * l, -0.05, s * 0.2, l * 0.3, 0.12, 0.1);
    }
  B.T = T0;
  B.ry = ry;
}
function drum(B, m, a, b, r, sides = 40, prof) {
  const A = V3(...a),
    D = V3(...b).sub(A),
    P = prof || [
      [0, 0.0],
      [0, 0.86],
      [0.03, 1],
      [0.97, 1],
      [1, 0.86],
      [1, 0],
    ];
  const g = new THREE.LatheGeometry(
      P.map(([t, k]) => new THREE.Vector2(k * r, t * D.length())),
      sides
    ),
    U = g.attributes.uv;
  let L = 0;
  const acc = P.map((p, i) => {
    if (i) L += Math.hypot((p[0] - P[i - 1][0]) * D.length(), (p[1] - P[i - 1][1]) * r);
    return L;
  });
  for (let i = 0; i < U.count; i++) {
    U.setXY(i, U.getX(i) * Math.round((6.283 * r) / 2.4) * 2.4, acc[i % P.length]);
  }
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), D.clone().normalize());
  B.geoAdd(m, g, new THREE.Matrix4().compose(A, q, V3(1, 1, 1)));
}
function dish(B, p, r, dir) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const k = i / 12;
    pts.push(new THREE.Vector2(k * r, k * k * r * 0.34));
  }
  for (let i = 12; i >= 0; i--) {
    const k = i / 12;
    pts.push(new THREE.Vector2(k * r, k * k * r * 0.34 - 0.03));
  }
  const g = new THREE.LatheGeometry(pts, 40),
    M = new THREE.Matrix4().compose(V3(...p), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), V3(...dir).normalize()), V3(1, 1, 1));
  B.geoAdd('radi', g, M);
  const e = V3(0, r * 0.75, 0)
    .applyMatrix4(M)
    .toArray();
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094;
    B.tube(
      'truss',
      [
        V3(Math.cos(a) * r * 0.8, r * 0.22, Math.sin(a) * r * 0.8)
          .applyMatrix4(M)
          .toArray(),
        e,
      ],
      0.02,
      5
    );
  }
  B.box('foil', ...e, 0.2, 0.2, 0.2);
}
function outside(w, defs, env) {
  // everything behind the observatory
  const B = new Builder(w, defs, { seed: 21, col: false }).at();
  drum(B, 'hull', [0, 1.6, 0.5], [0, 1.6, 7], 5.6);
  drum(B, 'hullw', [0, 1.6, 7], [0, 1.6, 27], 4.6);
  drum(B, 'hulld', [0, 1.6, 27], [0, 1.6, 30], 3.4);
  drum(B, 'foil', [0, 1.6, 30], [0, 1.6, 33.5], 2.6);
  drum(B, 'hull', [-9.5, 1.6, 15], [9.5, 1.6, 15], 2.4);
  for (const s of [-1, 1]) {
    truss(B, [s * 8.5, 1.6, 15], [s * 20, 1.6, 15], 1.1, 9);
    wing(B, [s * 20, 1.6, 15], 34, 11, 0.75, s);
    B.box('radi', s * 14.5, -3.2, 15, 5.5, 8, 0.08);
  }
  dish(B, [0, 8.2, 20], 2.1, [0.3, 0.9, -0.45]);
  B.tube(
    'truss',
    [
      [0, 6, 20],
      [0, 8.2, 20],
    ],
    0.09,
    8
  );
  for (const [x, y, z] of [
    [3, 6.6, 3],
    [-3.4, 6.2, 4],
    [4.1, 5.0, 12],
    [-4.0, 5.2, 22],
  ]) {
    B.box('hulld', x, y, z, 1.3, 0.7, 1.8, { b: 0.06 });
    B.box('foil', x + 0.2, y + 0.5, z - 0.3, 0.6, 0.4, 0.7, { b: 0.03 });
  }
  for (let i = 0; i < 9; i++)
    B.tube(
      'truss',
      [
        [-1.6 + i * 0.4, 6.27 - Math.abs(i - 4) * 0.05, 7.2],
        [-1.6 + i * 0.4, 6.24 - Math.abs(i - 4) * 0.05, 26.6],
      ],
      0.035,
      6
    );
  B.box('hull', 0, -0.95, -10, 16.3, 1.0, 20, { b: 0.2 });
  for (const s of [-1, 1]) B.box('hull', s * 8.2, 0.3, -10, 0.22, 1.15, 20, { b: 0.05 });
  for (const [x, y] of [
    [-8.3, 1.1],
    [8.3, 1.1],
  ])
    for (const z of [-0.2, -19.8]) B.box(x < 0 ? 'ledr' : 'ledg', x, y, z, 0.12, 0.12, 0.2);
  B.build();
  // a dead satellite, tumbling
  const D = new Builder(w, defs, { seed: 31, col: false }).at();
  D.box('foil', 0, 0, 0, 2.2, 2.2, 3.0, { b: 0.06 });
  D.box('hulld', 0, 0, 1.7, 1.6, 1.6, 0.5, { b: 0.05 });
  dish(D, [0, 0, -1.5], 1.5, [0, 0.15, -1]);
  D.tube(
    'truss',
    [
      [1.1, 0, 0],
      [2.4, 0, 0],
    ],
    0.06,
    6
  );
  D.box('solar', 4.6, 0, 0, 4.4, 0.05, 2.0, { uv0: 0 });
  D.tube(
    'truss',
    [
      [-1.1, 0, 0],
      [-1.9, 0.3, 0.1],
    ],
    0.06,
    6
  );
  D.box('solar', -2.9, 0.7, 0.2, 1.9, 0.05, 2.0, { uv0: 0, rz: -0.5, rx: 0.2 });
  const g = D.group();
  g.position.set(46, 17, -96);
  w.add(g, true);
  const ax = V3(0.4, 0.8, 0.3).normalize();
  w.updaters.push(dt => g.rotateOnAxis(ax, dt * 0.11));
  const r = rng(12),
    sh = new Builder(w, defs, { seed: 6, col: false }).at();
  for (let i = 0; i < 70; i++) {
    const p = [46 + (r() - 0.5) * 34, 17 + (r() - 0.5) * 20, -96 + (r() - 0.5) * 34],
      s = 0.12 + r() ** 3 * 1.3;
    sh.box(['solar', 'foil', 'hulld', 'truss', 'hull'][i % 5], ...p, s, 0.03 + r() * 0.1, s * (0.3 + r()), {
      ry: r() * 6,
      rx: r() * 6,
      rz: r() * 6,
    });
  }
  sh.build();
}

// ---- asteroids ---------------------------------------------------------------------------------------------
async function asteroids(w, env) {
  const R = rng(5150),
    S = new Scatter(w, { cell: 160 }),
    X = {
      env,
      outdoor: 1,
      frag: {
        albedo:
          '{ float l = dot(alb,vec3(.33)); alb = mix(alb, vec3(l), .35)*vec3(1.02,.96,.88)*.85; vec3 q = vWP*.23; float n1 = fbm(q.xz+q.y), n2 = fbm(q.xy*7.+q.z*3.); alb *= .62+.55*n1+.35*n2; }',
        normal:
          '{ vec2 q = vWP.xz*1.4+vWP.y*.9; vec2 g = vec2(fbm(q+vec2(.06,0.))-fbm(q-vec2(.06,0.)), fbm(q+vec2(0.,.06))-fbm(q-vec2(0.,.06)))*4.; normal = normalize(normal + g.x*normalize(dFdx(-vViewPosition))*.35 + g.y*normalize(dFdy(-vViewPosition))*.35); }',
      },
    },
    sol = [],
    names = ['01', '02', '03', '04', '05', '06', '07'],
    M = await Promise.all(names.map(n => loadModel('moon_rock_' + n))),
    lists = names.map(() => []);
  const size = M.map(m => {
    const b = new THREE.Box3();
    m.variants[0].prims.forEach(p => {
      b.expandByPoint(V3(...p.mn));
      b.expandByPoint(V3(...p.mx));
    });
    return b.getSize(V3()).length() / 2;
  });
  for (let i = 0; i < 340; i++) {
    const a = R.range(-1.3, 1.5),
      d = R.range(210, 1900),
      big = R() < 0.05,
      rad = big ? R.range(16, 62) : 0.4 + 8 * R() ** 4,
      p = V3(Math.sin(a) * d + 60, 0, -Math.cos(a) * d);
    p.y = p.x * 0.16 + 95 + d * 0.05 + (R() + R() + R() - 1.5) * (26 + d * 0.07);
    const t = clamp(
        p
          .clone()
          .sub(V3(14, 0, -10))
          .dot(B0.clone().sub(V3(14, 0, -10))) / B0.lengthSq(),
        0,
        1
      ),
      q = V3(14, 0, -10).lerp(B0, t);
    if (p.distanceTo(q) < rad + 34 || p.distanceTo(B0) < rad + 75) continue;
    const k = (R() * 7) | 0,
      s = rad / size[k];
    lists[k].push(
      new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)), V3(s, s, s))
    );
    if (rad > 1.5) sol.push({ p, r: rad * 0.72 });
  }
  M.forEach((m, k) =>
    S.add(
      [
        {
          prims: m.variants[0].prims.map(p => ({ geo: p.geo, mat: w.matFor(p.info, 'moon_rock_' + names[k], X, 'ast') })),
          dist: 4000,
          cast: false,
        },
      ],
      lists[k],
      { h: 60 }
    )
  );
  return sol;
}

// ---- the weightless station ------------------------------------------------------------------------------------
async function station(w, ctx, defs, at) {
  const cache = {},
    M0 = mat4(B0.x, B0.y, B0.z),
    O = new Builder(w, defs, { cache, seed: 41, col: false }).at(M0);
  // outside: hub, wheel, wings
  drum(O, 'hull', [0, 0, 2.6], [0, 0, 3.6], 2.2);
  const open = [
    [0, 0.8],
    [0.03, 1],
    [0.97, 1],
    [1, 0.8],
  ];
  drum(O, 'hull', [0, 0, -2.5], [0, 0, -13.9], 1.95, 40, open);
  drum(O, 'hull', [-2.5, 0, 0], [-9.6, 0, 0], 1.95, 40, [
    [0, 0.8],
    [0.03, 1],
    [0.97, 1],
    [1, 0.86],
    [1, 0],
  ]);
  drum(O, 'hull', [0, 0, -13.7], [0, 0, -19.4], 3.4, 40, [
    [0, 0.6],
    [0.03, 1],
    [0.97, 1],
    [1, 0.86],
    [1, 0],
  ]);
  drum(O, 'hullw', [0, 0, -19.4], [0, 0, -52], 4.2);
  drum(O, 'foil', [0, 0, -52], [0, 0, -57], 3);
  drum(O, 'hulld', [0, 0, -57], [0, 0, -60], 4.0, 40, [
    [0, 0.2],
    [0.2, 0.5],
    [1, 1],
    [0.95, 0.92],
    [0.3, 0.42],
    [0.3, 0],
  ]);
  for (const s of [-1, 1]) {
    truss(O, [s * 4, 0, -46], [s * 17, 0, -46], 1.3, 9);
    wing(O, [s * 17, 0, -46], 47, 14, 0.62, s);
    O.box('radi', 0, s * 9.5, -47, 0.1, 11, 7);
    O.tube(
      'truss',
      [
        [0, s * 3.6, -47],
        [0, s * 5, -47],
      ],
      0.12,
      8
    );
  }
  dish(O, [0, 6.8, -24], 2.4, [0.2, 1, 0.5]);
  O.tube(
    'truss',
    [
      [0, 4, -24],
      [0, 6.8, -24],
    ],
    0.1,
    8
  );
  const hx = (x0, x1, y0, y1, z0, z1) => O.box('hull', (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, { b: 0.18 });
  hx(-2.7, 2.7, 2.25, 2.7, -2.7, 2.7);
  hx(-2.7, 2.7, -2.25, 2.25, 2.25, 2.7);
  for (const [a, b] of [
    [-2.7, -1.0],
    [1.0, 2.7],
  ]) {
    hx(a, b, -2.7, -2.25, -2.7, 2.7);
  }
  hx(-1, 1, -2.7, -2.25, -2.7, -1);
  hx(-1, 1, -2.7, -2.25, 1, 2.7);
  hx(1.0, 6.7, 1.02, 1.3, -1.3, 1.3);
  hx(2.6, 6.7, -1.3, -1.02, -1.3, 1.3);
  hx(2.6, 6.7, -1.1, 1.1, 1.02, 1.3);
  hx(2.6, 6.7, -1.1, 1.1, -1.3, -1.02);
  const wheel = new Builder(w, defs, { cache, seed: 43, col: false }).at();
  {
    const g = new THREE.TorusGeometry(31, 3.1, 28, 220),
      U = g.attributes.uv;
    for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 81 * 2.4, U.getY(i) * 19.2);
    wheel.geoAdd('hullw', g);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      drum(
        wheel,
        i & 1 ? 'hulld' : 'hull',
        [Math.cos(a) * 3.8, Math.sin(a) * 3.8, 0],
        [Math.cos(a) * 28.6, Math.sin(a) * 28.6, 0],
        0.95,
        20
      );
      wheel.box('hulld', Math.cos(a + 0.5) * 31, Math.sin(a + 0.5) * 31, 3.1, 3.2, 1.6, 0.5, { rz: a + 0.5 });
      for (const z of [-2.2, 2.2])
        wheel.tube(
          'truss',
          [
            [Math.cos(a) * 28, Math.sin(a) * 28, z],
            [Math.cos(a + 1.047) * 28, Math.sin(a + 1.047) * 28, z],
          ],
          0.07,
          6
        );
    }
    drum(wheel, 'hulld', [0, 0, -2.6], [0, 0, 2.6], 5.0);
  }
  const wg = wheel.group();
  wg.position.copy(B0).add(V3(0, 0, -34));
  w.add(wg, true);
  const spin = { v: 0.05, t: 0.05 };
  w.updaters.push(dt => {
    spin.v = damp(spin.v, spin.t, 0.4, dt);
    wg.rotation.z += spin.v * dt;
  });
  // inside: racks on four sides, lights in the corners, rails to pull yourself along
  const I = new Builder(w, defs, { cache, seed: 47, col: false }),
    r = rng(99);
  const lined = (M, len, h, { open = [], green = false } = {}) => {
    // module along −z from the origin of M
    for (let side = 0; side < 4; side++) {
      const T = M.clone().multiply(new THREE.Matrix4().makeRotationZ((side * Math.PI) / 2));
      I.at(T);
      const n = Math.round(len / 1.04),
        l = len / n,
        W = h * 2 - 0.34;
      for (let i = 0; i < n; i++) {
        const z = -(i + 0.5) * l,
          y = -h - 0.12;
        I.box('grey', 0, y - 0.05, z, h * 2 + 0.3, 0.18, l - 0.004, { b: 0.004 });
        let x = -W / 2;
        while (x < W / 2 - 0.08) {
          const ww = Math.min(W / 2 - x, [0.26, 0.42, 0.52, 0.84][(r() * 4) | 0]),
            k = r(),
            cx = x + ww / 2,
            zz = l - 0.05;
          if (green && side === 0) {
            x += ww;
            continue;
          }
          if (k < 0.4) {
            const m = 1 + ((r() * 3) | 0),
              d = zz / m;
            for (let q = 0; q < m; q++) {
              const cz = z - zz / 2 + d * (q + 0.5),
                t = 0.05 + r() * 0.04;
              I.box(r() < 0.78 ? 'white' : 'grey', cx, y + 0.04 + t / 2, cz, ww - 0.012, t, d - 0.012, { b: 0.01, vary: 0.08 });
              if (r() < 0.75) I.box('alu', cx, y + 0.055 + t, cz + d * 0.28, Math.min(0.16, ww * 0.5), 0.02, 0.018, { b: 0.006 });
              if (r() < 0.3)
                I.box(['ledg', 'leda', 'ledg'][(r() * 3) | 0], cx - ww * 0.32, y + 0.045 + t, cz - d * 0.3, 0.012, 0.012, 0.012);
              if (r() < 0.35)
                I.box(['blue', 'amber', 'red'][(r() * 3) | 0], cx + ww * 0.25, y + 0.0425 + t, cz - d * 0.32, 0.07, 0.003, 0.03, {
                  flat: 1,
                });
            }
          } else if (k < 0.56) {
            I.box('dark', cx, y + 0.06, z, ww - 0.012, 0.05, zz, { b: 0.01 });
            for (let q = 0; q < 15; q++)
              I.box('grey', cx, y + 0.092, z - zz / 2 + ((q + 0.7) * zz) / 15.4, ww - 0.07, 0.012, 0.03, { rx: 0.5, flat: 1 });
          } else if (k < 0.72 && ww > 0.4) {
            I.box('grey', cx, y + 0.07, z, ww - 0.012, 0.08, zz, { b: 0.012 });
            const sn = ['s_plot', 's_table', 's_scope', 's_orbit', 's_bars'][(r() * 5) | 0];
            I.geoAdd(
              sn,
              new THREE.PlaneGeometry(ww - 0.09, (ww - 0.09) * 0.62),
              new THREE.Matrix4().makeTranslation(cx, y + 0.1125, z - zz * 0.2).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2))
            );
            for (let q = 0; q < 12; q++)
              I.box(
                ['white', 'dark', 'amber', 'ledg', 'red'][(r() * 5) | 0],
                cx - ww * 0.36 + (q % 6) * ww * 0.14,
                y + 0.118,
                z + zz * 0.18 + ((q / 6) | 0) * 0.09,
                0.028,
                0.018,
                0.028,
                { b: 0.004 }
              );
          } else if (k < 0.9) {
            const t = 0.12 + r() * 0.1;
            I.box(r() < 0.7 ? 'cloth' : 'clothb', cx, y + 0.04 + t / 2, z, ww - 0.02, t, zz - 0.03, { b: 0.045, vary: 0.1 });
            for (const q of [-0.28, 0.28]) I.box('clothb', cx, y + 0.046 + t, z + q * zz, ww - 0.015, 0.006, 0.035, { b: 0.002 });
          } else {
            I.box('white', cx, y + 0.045, z, ww - 0.012, 0.02, zz, { b: 0.006 });
            for (let q = 0; q < 4; q++) {
              const o = (q - 1.5) * 0.05;
              I.tube(
                ['dark', 'blue', 'amber', 'red'][q],
                [
                  [cx + o, y + 0.07, z - zz / 2],
                  [cx + o + (r() - 0.5) * 0.1, y + 0.1, z - zz * 0.1],
                  [cx + o + (r() - 0.5) * 0.1, y + 0.1, z + zz * 0.1],
                  [cx + o, y + 0.07, z + zz / 2],
                ],
                0.009,
                6
              );
            }
          }
          x += ww;
        }
        const c = h - 0.02;
        I.box('white', c, -h + 0.02, z, 0.3, 0.05, l - 0.01, { rz: Math.PI / 4, b: 0.008 });
        if (side !== 1 && side !== 0) I.box('lite', c - 0.035, -h + 0.055, z, 0.1, 0.02, l - 0.22, { rz: Math.PI / 4, flat: 1 });
      }
      for (const s of side & 1 ? [-1, 1] : [0.75]) {
        const x = s * h * 0.72,
          m = side === 0 ? 'amber' : 'blue';
        I.tube(
          m,
          [
            [x, -h + 0.17, -0.3],
            [x, -h + 0.17, -len + 0.3],
          ],
          0.016,
          10
        );
        for (let i = 0; i <= n; i++)
          I.tube(
            'alu',
            [
              [x, -h - 0.02, -0.35 - (i * (len - 0.7)) / n],
              [x, -h + 0.17, -0.35 - (i * (len - 0.7)) / n],
            ],
            0.01,
            6
          );
      }
    }
  };
  const rz = a => new THREE.Matrix4().makeRotationY(a),
    T = (x, y, z, a = 0) =>
      M0.clone()
        .multiply(new THREE.Matrix4().makeTranslation(x, y, z))
        .multiply(rz(a));
  lined(T(0, 0, -2.1), 12, 1.1);
  lined(T(-2.1, 0, 0, Math.PI / 2), 7, 1.1, { green: true });
  lined(T(6.5, 0, 0, Math.PI / 2), 4.4, 0.92);
  // node: a padded cube with openings
  {
    I.at(M0);
    const pad = (x, y, z, sx, sy, sz) => I.box(r() < 0.75 ? 'cloth' : 'white', x, y, z, sx, sy, sz, { b: 0.05, vary: 0.06 }),
      n = 4,
      d = 4.4 / n;
    for (const [ax, s, o] of [
      [0, 1, 1.08],
      [0, -1, 1.25],
      [1, 1, 0],
      [1, -1, 0.92],
      [2, 1, 0],
      [2, -1, 1.25],
    ])
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const a = -2.2 + d * (i + 0.5),
            b = -2.2 + d * (j + 0.5);
          if (o && Math.abs(a) < o - 0.1 && Math.abs(b) < o - 0.1) continue;
          const p = [0, 0, 0],
            q = [0, 0, 0],
            u = (ax + 1) % 3,
            v = (ax + 2) % 3;
          p[ax] = s * 2.24;
          p[u] = a;
          p[v] = b;
          q[ax] = 0.16;
          q[u] = q[v] = d - 0.02;
          pad(...p, ...q);
        }
    for (const [x, y, z, sx, sy, sz] of [
      [0, 2.1, 1.1, 3.6, 0.04, 0.1],
      [0, 2.1, -1.1, 3.6, 0.04, 0.1],
    ])
      I.box('lite', x, y, z, sx, sy, sz, { flat: 1 });
    for (const [ax, s, R] of [
      [0, 1, 1.02],
      [0, -1, 1.18],
      [1, -1, 0.98],
      [2, -1, 1.18],
    ]) {
      const g = new THREE.TorusGeometry(R * 1.08, 0.055, 10, 48),
        m = new THREE.Matrix4();
      if (ax === 0) m.makeRotationY(Math.PI / 2);
      if (ax === 1) m.makeRotationX(Math.PI / 2);
      const p = [0, 0, 0];
      p[ax] = s * 2.12;
      m.setPosition(...p);
      I.geoAdd('alu', g, m);
    }
    for (const [k, x, y, a] of [
      ['s_orbit', -0.5, 0.3, 0],
      ['s_bars', 0.5, 0.3, 0],
      ['s_plot', 0, -0.4, 0],
    ]) {
      I.box('dark', x, y, 2.12, 0.92, 0.6, 0.05, { b: 0.01 });
      I.geoAdd(
        k,
        new THREE.PlaneGeometry(0.85, 0.53),
        new THREE.Matrix4().makeTranslation(x, y, 2.09).multiply(new THREE.Matrix4().makeRotationY(Math.PI))
      );
      void a;
    }
  }
  // cupola
  {
    const hex = (R, y) =>
      Array.from({ length: 7 }, (_, i) => [Math.cos((i * Math.PI) / 3 + 0.52) * R, y, Math.sin((i * Math.PI) / 3 + 0.52) * R]);
    I.at(M0);
    const a = hex(1.62, -3.3),
      b = hex(1.62, -3.75),
      c = hex(0.92, -4.85);
    for (let i = 0; i < 6; i++) {
      const q = (p, s, t) => p.map((v, k) => lerp(v, s[k], t));
      I.sheet('white', 1, 1, (u, v) => {
        const p = q(q(a[i], a[i + 1], u), q(b[i], b[i + 1], u), v);
        return [...p, [1, 1, 1], u * 1.6, v * 0.4];
      });
      I.sheet(
        'white',
        1,
        1,
        (u, v) => {
          const p = q(q(a[i], a[i + 1], u), q(b[i], b[i + 1], u), v);
          return [...p.map((x, k) => (k === 1 ? x : x * 1.05)), [1, 1, 1], u * 1.6, v * 0.4];
        },
        { flip: true }
      );
      I.sheet('glass', 1, 1, (u, v) => {
        const p = q(q(b[i], b[i + 1], u), q(c[i], c[i + 1], u), v);
        return [...p, [1, 1, 1], u, v];
      });
      I.tube('white', [b[i], c[i]], 0.055, 10);
      I.tube('white', [b[i], b[i + 1]], 0.055, 10);
      I.tube('white', [c[i], c[i + 1]], 0.06, 10);
      I.tube('blue', [q([0, -3.45, 0], a[i], 0.88), q([0, -3.45, 0], a[i + 1], 0.88)], 0.014, 8);
    }
    I.geoAdd('glass', new THREE.CircleGeometry(0.92, 6, 0.52), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, -4.85, 0));
    I.geoAdd('white', new THREE.RingGeometry(1.0, 1.75, 40), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, -3.28, 0));
    I.geoAdd('hull', new THREE.RingGeometry(1.0, 1.75, 40), new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, -3.24, 0));
    I.geoAdd('white', new THREE.CylinderGeometry(1.0, 1.0, 1.1, 40, 1, true).scale(-1, 1, 1), new THREE.Matrix4().setPosition(0, -2.75, 0));
    I.geoAdd('hull', new THREE.CylinderGeometry(1.12, 1.12, 1.1, 40, 1, true), new THREE.Matrix4().setPosition(0, -2.75, 0));
  }
  // greenhouse trays, gyroscope hall
  {
    I.at(M0);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++)
        I.box(i === 1 && j === 1 ? 'white' : 'cloth', -9.18, (i - 1) * 0.8, (j - 1) * 0.8, 0.14, 0.78, 0.78, { b: 0.05, vary: 0.08 });
    for (const y of [-0.98, -0.25]) {
      I.box('white', -5.6, y, 0.62, 6.0, 0.1, 0.5, { b: 0.02 });
      I.box('dark', -5.6, y + 0.052, 0.62, 5.9, 0.02, 0.42);
    }
    I.box('warm', -5.6, 0.42, 0.62, 5.8, 0.02, 0.12, { flat: 1 });
    I.box('warm', -5.6, -0.36, 0.62, 5.8, 0.02, 0.12, { flat: 1 });
    for (let i = 0; i < 7; i++)
      I.tube(
        'alu',
        [
          [-2.7 - i * 0.97, -1.1, 0.84],
          [-2.7 - i * 0.97, 0.5, 0.84],
        ],
        0.012,
        8
      );
    const n = 4,
      d = 1.1;
    for (const [ax, s, o] of [
      [0, 1, 0],
      [0, -1, 0],
      [1, 1, 0],
      [1, -1, 0],
      [2, 1, 1.25],
      [2, -1, 0],
    ])
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const a = -2.2 + d * (i + 0.5),
            b = -2.2 + d * (j + 0.5);
          if (o && Math.abs(a) < o - 0.1 && Math.abs(b) < o - 0.1) continue;
          const p = [0, 0, -16.3],
            q = [0, 0, 0],
            u = (ax + 1) % 3,
            v = (ax + 2) % 3;
          p[ax] += s * 2.24;
          p[u] += a;
          p[v] += b;
          q[ax] = 0.16;
          q[u] = q[v] = d - 0.02;
          I.box(r() < 0.6 ? 'grey' : 'white', ...p, ...q, { b: 0.02, vary: 0.1 });
          if (r() < 0.5) {
            const p2 = [...p];
            p2[ax] -= s * 0.1;
            const q2 = [...q];
            q2[ax] = 0.05;
            q2[u] *= 0.6;
            q2[v] *= 0.4;
            I.box(r() < 0.5 ? 'dark' : 'alu', ...p2, ...q2, { b: 0.01 });
          }
        }
    for (const x of [-1.6, 1.6])
      for (const y of [-1.6, 1.6]) {
        I.tube(
          'copper',
          [
            [x, y, -14.2],
            [x, y, -18.4],
          ],
          0.05,
          12
        );
        I.box('lite', x * 1.27, y * 1.27, -16.3, 0.06, 0.06, 3.6, { flat: 1 });
      }
    I.geoAdd('s_table', new THREE.PlaneGeometry(0.8, 0.5), new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(2.05, 0.2, -15.6));
    I.box('dark', 2.09, 0.2, -15.6, 0.05, 0.56, 0.86);
  }
  const inner = I.build({ cast: true });
  void inner;
  O.build();
  // plants grow in every direction here
  {
    const pl = await loadModel('calathea_orbifolia_01'),
      nt = await loadModel('nettle_plant'),
      sr = await loadModel('shrub_sorrel_01'),
      R = rng(17),
      fol = { wind: 'leaf', flex: 0.15 };
    for (const [m, name, k] of [
      [pl, 'calathea_orbifolia_01', 0.85],
      [nt, 'nettle_plant', 0.8],
      [sr, 'shrub_sorrel_01', 1.9],
    ]) {
      const ms = [];
      for (let i = 0; i < 15; i++)
        ms.push(
          mat4(
            ...at(-2.9 - R() * 5.6, R() < 0.5 ? -0.93 : -0.2, 0.62 + (R() - 0.5) * 0.25),
            R() * 6.28,
            k * (0.7 + R() * 0.5),
            (R() - 0.5) * 0.7,
            (R() - 0.5) * 0.7
          )
        );
      for (const p of m.variants[0].prims) w.instances(p.geo, w.matFor(p.info, name, fol, 'st'), ms);
    }
  }
  // gyroscope
  const G = new Builder(w, defs, { cache, seed: 51, col: false }).at(),
    rings = [];
  for (const [R, m] of [
    [1.25, 'alu'],
    [1.02, 'copper'],
    [0.8, 'alu'],
  ]) {
    G.at();
    G.geoAdd(m, new THREE.TorusGeometry(R, 0.05, 14, 80));
    for (const s of [-1, 1]) G.box('dark', s * R, 0, 0, 0.14, 0.16, 0.16, { b: 0.02 });
    const g = G.group();
    g.position.set(...at(0, 0, -16.4));
    w.add(g, true);
    rings.push(g);
  }
  G.at();
  G.geoAdd('lite', new THREE.SphereGeometry(0.17, 32, 20));
  G.geoAdd('copper', new THREE.CylinderGeometry(0.55, 0.55, 0.12, 48));
  const core = G.group();
  core.position.set(...at(0, 0, -16.4));
  w.add(core, true);
  w.updaters.push(dt => {
    const v = 0.5 + spin.v * 9;
    rings[0].rotateX(dt * v);
    rings[1].rotateY(dt * v * 1.4);
    rings[2].rotateZ(dt * 0.2).rotateX(dt * v * 1.9);
    core.rotateY(dt * v * 3);
  });
  hotspot(
    w,
    at(2.0, 0.2, -15.6),
    [0.15, 0.35, 0.5],
    () => (spin.t > 0.1 ? 'Slow the wheel' : 'Spin up the wheel'),
    g => {
      spin.t = spin.t > 0.1 ? 0.05 : 0.34;
      g.audio.play('beep');
      g.ui.say(spin.t > 0.1 ? 'The whole station leans into it.' : 'The wheel settles.');
    }
  );
  // loose things
  const loose = [
    ['food_apple_01', 0.4, 0.3, -0.6, 'Apple'],
    ['rubber_duck_toy', -0.6, 0.5, 0.4, 'Duck'],
    ['office_notepads', 0.3, 0.5, -5, 'Notebook'],
    ['Camera_01', -0.3, -3.9, 0.3, 'Camera'],
    ['food_lime_01', -5.4, 0.6, -0.4, 'Lime'],
    ['classic_laptop', 0.35, -0.2, -9.4, 'Laptop'],
    ['watering_can_metal_01', -7.2, 0.3, -0.5, 'Watering can'],
    ['round_spectacles', -0.4, 0.1, -11.3, 'Spectacles'],
  ];
  for (const [m, x, y, z, label] of loose) {
    const it = await new Item({ m, p: at(x, y, z), label, s: m === 'watering_can_metal_01' ? 0.7 : 1 }).init(w);
    it.sleep = false;
    it.drift = 1;
    it.vel.set((r() - 0.5) * 0.05, (r() - 0.5) * 0.05, (r() - 0.5) * 0.05);
    it.w.set((r() - 0.5) * 0.5, (r() - 0.5) * 0.5, (r() - 0.5) * 0.5);
  }
  return {
    cells: [
      [1.6, -0.62, -0.62, 6.15, 0.62, 0.62],
      [-1.9, -1.9, -1.9, 1.9, 1.9, 1.9],
      [-0.68, -0.68, -14.6, 0.68, 0.68, -1.6],
      [-8.75, -0.55, -0.62, -1.6, 0.68, 0.22],
      [-0.62, -4.0, -0.62, 0.62, -1.6, 0.62],
      [-0.95, -4.35, -0.95, 0.95, -3.5, 0.95],
      [-1.85, -1.85, -18.2, 1.85, 1.85, -14.4],
    ],
  };
}

// ---- the shuttle ----------------------------------------------------------------------------------------------
function shuttle(w, ctx, defs, env, rocks, B) {
  const D = {
    A: { p: V3(14.12, 0, -9.95), name: 'the observatory' },
    B: { p: B0.clone().add(V3(8.25, -1.22, -1.2)), name: 'the station' },
  };
  const hud = display('', 3),
    H = hud.g;
  w.disposables.push(hud);
  const Bd = new Builder(
    w,
    {
      ...defs,
      s_hud: screenDef(hud, 2.6),
      liner: { ...defs.grey, tint: [0.16, 0.165, 0.175] },
      hullS: { ...defs.hull, tint: [0.66, 0.66, 0.65] },
    },
    { seed: 61, col: false }
  ).at();
  const ST = [
      [-4.7, 0.34, 0.22, 0.78],
      [-4.35, 0.78, 0.46, 0.84],
      [-3.7, 1.16, 0.8, 1.0],
      [-2.7, 1.38, 1.08, 1.14],
      [-1.4, 1.46, 1.22, 1.22],
      [2.6, 1.46, 1.24, 1.22],
      [3.6, 1.32, 1.12, 1.22],
      [4.1, 1.05, 0.9, 1.22],
    ],
    sec = z => {
      let i = 0;
      while (i < ST.length - 2 && z > ST[i + 1][0]) i++;
      const a = ST[i],
        b = ST[i + 1],
        t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1),
        s = t;
      return [1, 2, 3].map(k => lerp(a[k], b[k], s));
    };
  const skin = (z, a, d = 0) => {
    const [hw, hh, yc] = sec(z),
      c = Math.cos(a),
      s = Math.sin(a),
      n = 2 / 2.9;
    return [Math.sign(s) * Math.abs(s) ** n * (hw - d), yc + Math.sign(c) * Math.abs(c) ** n * (hh - d), z];
  }; // a: 0 = top
  const patch = (m, z0, z1, a0, a1, d, flip, nu = 8, nv = 18) =>
    Bd.sheet(
      m,
      nu,
      nv,
      (u, v) => {
        const z = lerp(z0, z1, u),
          a = lerp(a0, a1, v),
          p = skin(z, a, d);
        return [...p, [1, 1, 1], z, a * 1.35];
      },
      { flip }
    );
  const win = [
      [-3.75, -2.35, -0.95, -0.04],
      [-3.75, -2.35, 0.04, 0.95],
      [-3.45, -2.35, 1.06, 1.62],
      [-3.45, -2.35, -1.62, -1.06],
    ],
    P = Math.PI;
  const solid = [
    [-4.7, -3.75, -P, P],
    [-2.35, 0.55, -P, P],
    [0.55, 1.85, -P, -1.98],
    [0.55, 1.85, -1.18, P],
    [1.85, 4.1, -P, P],
    [-3.75, -2.35, 0.95, 1.06],
    [-3.75, -2.35, -1.06, -0.95],
    [-3.75, -3.45, 1.06, 1.62],
    [-3.75, -3.45, -1.62, -1.06],
    [-3.75, -2.35, 1.62, P],
    [-3.75, -2.35, -P, -1.62],
    [-3.75, -2.35, -0.04, 0.04],
  ];
  for (const [z0, z1, a0, a1] of solid) {
    const nv = Math.max(2, Math.ceil((a1 - a0) * 9));
    patch('hullS', z0, z1, a0, a1, 0, false, 10, nv);
    patch('liner', z0, z1, a0, a1, 0.09, true, 10, nv);
  }
  for (const q of win) {
    patch('glass', ...q, 0.02, true, 6, 8);
    const e = (z, a) => skin(z, a, 0.045);
    for (const [f, n] of [
      [t => e(lerp(q[0], q[1], t), q[2]), 8],
      [t => e(lerp(q[0], q[1], t), q[3]), 8],
      [t => e(q[0], lerp(q[2], q[3], t)), 8],
      [t => e(q[1], lerp(q[2], q[3], t)), 8],
    ])
      Bd.tube(
        'dark',
        Array.from({ length: n + 1 }, (_, i) => f(i / n)),
        0.052,
        8
      );
  }
  drum(Bd, 'hulld', [0, 1.22, 4.05], [0, 1.22, 4.35], 0.95);
  for (const s of [-1, 1]) {
    drum(Bd, 'hullS', [s * 1.72, 2.3, 1.7], [s * 1.72, 2.3, 4.6], 0.52, 32, [
      [0, 0],
      [0, 0.42],
      [0.06, 0.74],
      [0.18, 0.95],
      [0.3, 1],
      [0.95, 1],
      [1, 0.9],
      [1, 0],
    ]);
    drum(Bd, 'hulld', [s * 1.72, 2.3, 4.6], [s * 1.72, 2.3, 5.2], 0.5, 32, [
      [0, 0.5],
      [0.3, 0.62],
      [1, 1],
      [0.98, 0.92],
      [0.3, 0.5],
      [0.1, 0],
    ]);
    Bd.box('hullS', s * 1.3, 2.12, 3.1, 0.5, 0.3, 1.5, { b: 0.05 });
    for (const z of [-3.2, 3.0]) {
      const p = skin(z, s * 1.2, -0.03);
      Bd.box('hulld', ...p, 0.16, 0.18, 0.26, { b: 0.03 });
    }
    Bd.box(s < 0 ? 'ledr' : 'ledg', s * 2.25, 2.3, 2.8, 0.04, 0.07, 0.16);
    Bd.box('lite', s * 0.42, 0.62, -4.6, 0.16, 0.1, 0.06);
  }
  Bd.box('hulld', 0, -0.1, 0.6, 1.7, 0.22, 4.6, { b: 0.06 });
  Bd.box('radi', 0, 2.5, 1.4, 1.2, 0.05, 2.8);
  Bd.tube(
    'truss',
    [
      [0, 2.4, -1.4],
      [0.05, 3.1, -1.2],
    ],
    0.014,
    6
  );
  // cockpit
  Bd.box('deck', 0, 0.06, 0.6, 2.3, 0.06, 6.2);
  Bd.box('dark', 0, 0.52, -3.05, 2.0, 0.92, 0.72, { b: 0.05 });
  Bd.box('dark', 0, 0.99, -3.12, 2.1, 0.08, 0.84, { rx: 0.12, b: 0.03 });
  Bd.box('liner', 0, 0.86, -2.56, 1.96, 0.34, 0.1, { rx: -0.42, b: 0.02 });
  const scr = (k, x, s = 0.46) =>
    Bd.geoAdd(k, new THREE.PlaneGeometry(s, s * 0.625), new THREE.Matrix4().makeRotationX(-0.42).setPosition(x, 0.877, -2.504));
  scr('s_hud', 0, 0.5);
  scr('s_scope', -0.56, 0.42);
  scr('s_orbit', 0.56, 0.42);
  const r = rng(8);
  for (let i = 0; i < 44; i++) {
    const s = i & 1 ? 1 : -1;
    Bd.box(
      ['white', 'dark', 'amber', 'ledg', 'grey', 'red', 'leda'][(r() * 7) | 0],
      s * (0.82 + ((i % 6) >> 1) * 0.055),
      0.8 + ((i / 6) | 0) * 0.022,
      -2.515 + ((i / 6) | 0) * -0.01,
      0.026,
      0.018,
      0.02,
      { b: 0.003 }
    );
  }
  Bd.box('liner', 0, 2.12, -1.75, 0.78, 0.07, 0.9, { rx: -0.1, b: 0.02 });
  for (let i = 0; i < 40; i++)
    Bd.box(
      ['alu', 'white', 'ledg', 'alu', 'amber'][(r() * 5) | 0],
      -0.31 + (i % 8) * 0.088,
      2.075 - ((i / 8) | 0) * -0.012,
      -2.08 + ((i / 8) | 0) * 0.15,
      0.018,
      0.035,
      0.018,
      { b: 0.003 }
    );
  for (const x of [-0.52, 0.52]) {
    Bd.box('seat', x, 0.5, -1.55, 0.52, 0.16, 0.54, { b: 0.06 });
    Bd.box('seat', x, 0.93, -1.24, 0.5, 0.78, 0.14, { rx: 0.14, b: 0.06 });
    Bd.box('seat', x, 1.4, -1.16, 0.28, 0.2, 0.1, { rx: 0.14, b: 0.045 });
    Bd.box('dark', x, 0.25, -1.5, 0.22, 0.36, 0.3, { b: 0.03 });
    for (const s of [-1, 1]) Bd.box('seat', x + s * 0.29, 0.72, -1.5, 0.07, 0.06, 0.42, { b: 0.025 });
    Bd.tube(
      'dark',
      [
        [x, 0.74, -2.5],
        [x, 0.8, -2.22],
      ],
      0.02,
      10
    );
    Bd.tube(
      'dark',
      [
        [x - 0.13, 0.9, -2.2],
        [x - 0.12, 0.8, -2.21],
        [x + 0.12, 0.8, -2.21],
        [x + 0.13, 0.9, -2.2],
      ],
      0.017,
      10
    );
    for (const s of [-1, 1]) Bd.box('clothb', x + s * 0.13, 0.98, -1.165, 0.045, 0.7, 0.012, { rx: 0.14 });
  }
  for (const s of [-1, 1]) {
    Bd.box('white', s * 1.12, 0.72, 2.2, 0.42, 1.2, 1.5, { b: 0.05 });
    Bd.box('lite', s * 0.55, 2.33, 0.9, 0.05, 0.02, 3.4, { flat: 1 });
  }
  Bd.box('white', 0, 1.2, 3.35, 2.1, 1.9, 0.08, { b: 0.03 });
  Bd.box('grey', 0, 1.15, 3.29, 0.9, 1.4, 0.05, { b: 0.03 }); // hatch ring on the port side
  for (const z of [0.55, 1.85]) Bd.box('amber', -1.36, 1.18, z, 0.16, 1.9, 0.06);
  Bd.box('amber', -1.36, 2.13, 1.2, 0.16, 0.06, 1.3);
  const g = Bd.group();
  w.add(g, true);
  g.traverse(m => {
    if (m.material?.userData?.u && m.material.transparent) m.renderOrder = 20;
  });
  // engine glow
  const thr = { value: 0 };
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 3.6, 24, 1, true).rotateX(Math.PI / 2).translate(0, 0, 1.8),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { ...w.u, uK: thr },
        vertexShader:
          'varying float z; varying vec3 n, v; uniform float uK; void main(){ vec3 p = position; p.z *= .25+uK; z = position.z/3.6; vec4 e = modelViewMatrix*vec4(p,1.); v = -e.xyz; n = normalMatrix*normal; gl_Position = projectionMatrix*e; }',
        fragmentShader:
          'varying float z; varying vec3 n, v; uniform float uK, uPre, uTime; void main(){ float f = abs(dot(normalize(n),normalize(v))); float k = pow(1.-z,2.2)*f*f*(.8+.2*sin(z*40.-uTime*60.)); gl_FragColor = vec4(mix(vec3(.20,.45,1.),vec3(.8,.92,1.),pow(1.-z,6.))*k*uK*5.*uPre, 1.); }',
      })
    );
    m.position.set(s * 1.72, 2.3, 5.1);
    m.renderOrder = 26;
    m.castShadow = false;
    g.add(m);
  }

  const S = { g, p: D.A.p.clone(), q: new THREE.Quaternion(), v: V3(), at: 'A', auto: null, D, shake: 0 },
    qt = new THREE.Quaternion(),
    eu = new THREE.Euler(0, 0, 0, 'YXZ'),
    f = V3(),
    t3 = V3(),
    up = V3(0, 1, 0),
    roll = { v: 0 },
    sync = () => {
      g.position.copy(S.p);
      g.quaternion.copy(S.q);
      g.updateMatrixWorld(true);
    };
  sync();
  S.loop = { id: 'thr', type: 'thrust', p: [0, 0, 0], vol: 0.0, r: 1e9, on: false };
  const boxes = [
    [-9, -2, -20.5, 9, 7, 1],
    [8, -1, -10.2, 12.4, 3, -7.4],
    [-6, -4, 1, 6, 7.5, 34],
    [-54, -5, 9, 54, 9, 21],
    ...[
      [-10, -5.2, -19.5, 6.6, 3.6, 3.8],
      [-5, -5, -60, 5, 5, -19],
      [-65, -8, -54, 65, 8, -38],
    ].map(b => [b[0] + B0.x, b[1] + B0.y, b[2] + B0.z, b[3] + B0.x, b[4] + B0.y, b[5] + B0.z]),
  ];
  const hit = dt => {
    let n = 0;
    if (!S.auto)
      for (const b of boxes) {
        const c = [S.p.x, S.p.y + 1.2, S.p.z],
          R = 2.4;
        if (c.some((v, i) => v < b[i] - R || v > b[i + 3] + R)) continue;
        let bi = 0,
          bd = 1e9,
          sg = 1;
        for (let i = 0; i < 3; i++)
          for (const s of [-1, 1]) {
            const d = s < 0 ? c[i] - (b[i] - R) : b[i + 3] + R - c[i];
            if (d < bd) {
              bd = d;
              bi = i;
              sg = s;
            }
          }
        const a = 'xyz'[bi];
        S.p[a] += sg * bd;
        if (S.v[a] * sg < 0) {
          n = Math.max(n, Math.abs(S.v[a]));
          S.v[a] *= -0.25;
        }
      }
    for (const o of rocks) {
      t3.copy(S.p).sub(o.p);
      const d = t3.length(),
        R = o.r + 2.6;
      if (d < R) {
        t3.divideScalar(d);
        S.p.copy(o.p).addScaledVector(t3, R);
        const vn = S.v.dot(t3);
        if (vn < 0) {
          n = Math.max(n, -vn);
          S.v.addScaledVector(t3, -vn * 1.3);
        }
      }
    }
    if (n > 1.5) {
      S.shake = Math.min(1, n * 0.06);
      ctx.audio.play('metal');
      ctx.audio.play('doorclose');
    }
    void dt;
  };
  let ht = 0;
  const panel = dt => {
    if ((ht -= dt) > 0) return;
    ht = 0.2;
    const sp = S.v.length(),
      a = S.p.distanceTo(D.A.p),
      b = S.p.distanceTo(D.B.p),
      F = n => `${n}px ui-monospace, Menlo, Consolas, monospace`;
    H.fillStyle = '#03070a';
    H.fillRect(0, 0, 512, 320);
    H.fillStyle = '#6c93a3';
    H.font = F(20);
    H.fillText('VELOCITY', 24, 40);
    H.fillText('STATION', 24, 176);
    H.fillText('OBSERVATORY', 270, 176);
    H.fillStyle = '#eaf6fa';
    H.font = F(76);
    H.fillText(sp.toFixed(1), 20, 118);
    H.font = F(22);
    H.fillText('m/s', 238, 118);
    H.font = F(40);
    H.fillText(b.toFixed(0) + ' m', 22, 226);
    H.fillText(a.toFixed(0) + ' m', 268, 226);
    H.fillStyle = S.at ? '#54c08a' : S.auto ? '#ffcf6b' : '#5fd0ff';
    H.font = F(24);
    H.fillText(S.at ? 'DOCKED' : S.auto ? 'AUTOPILOT' : 'MANUAL', 24, 290);
    H.fillStyle = '#17303b';
    H.fillRect(270, 268, 210, 22);
    H.fillStyle = '#3aa0c8';
    H.fillRect(270, 268, 210 * clamp(thr.value, 0, 1), 22);
    hud.needsUpdate = true;
  };
  const board = where => gm => {
    const p = gm.player;
    if (S.at !== where) {
      gm.ui.say('The shuttle is at the other end. It is on its way back.');
      S.auto = where;
      S.at = null;
      return;
    }
    p.vehicle = veh;
    p.yaw = 0;
    p.pitch = -0.02;
    S.t0 = w.t;
    gm.audio.play('airlock');
    gm.ui.say('W A S D to fly, look to steer, Space and C to rise and sink, Shift for full thrust, E to dock.');
  };
  const fly = (dt, k, look) => {
    // k: control axes, or autopilot
    const was = S.at;
    let want = 0;
    if (S.auto) {
      const T = D[S.auto].p,
        st = t3.copy(T).setX(T.x + 16),
        d2 = S.p.distanceTo(T),
        aligned = Math.abs(S.p.y - T.y) < 0.8 && Math.abs(S.p.z - T.z) < 0.8 && S.p.x > T.x - 0.5;
      const goal = aligned ? T : st,
        d = S.p.distanceTo(goal);
      f.copy(goal).sub(S.p).normalize();
      const sp = Math.min(aligned ? 2.6 : 95, d * 0.75 + 0.12);
      S.v.lerp(f.multiplyScalar(sp), 1 - Math.exp(-dt * (aligned ? 3 : 1.3)));
      qt.identity();
      if (d > 60) {
        f.copy(S.v).normalize();
        qt.setFromUnitVectors(V3(0, 0, -1), f);
      }
      S.q.slerp(qt, 1 - Math.exp(-dt * 1.4));
      want = clamp(sp / 95, 0.1, 1);
      if (d2 < 0.05) {
        S.at = S.auto;
        S.auto = null;
        S.p.copy(T);
        S.v.set(0, 0, 0);
        S.q.identity();
        ctx.audio.play('metal');
        ctx.audio.play('airlock');
      }
    } else if (!S.at || k?.fwd || k?.back || k?.right || k?.jump) {
      if (S.at && k) {
        S.at = null;
        S.v.set(3.2, 0, 0);
        ctx.audio.play('metal');
      }
      if (k) {
        const free = S.p.x - D.A.p.x > 3.5 || S.p.distanceTo(D.A.p) > 8,
          kk = Math.min(1, (w.t - (S.t0 || 0)) * 0.5);
        eu.set(look.pitch, look.yaw, roll.v);
        qt.setFromEuler(eu);
        if (free) S.q.slerp(qt, 1 - Math.exp(-dt * 1.7 * kk));
        const acc = k.run ? 46 : 15,
          m = V3(
            (k.right ? 1 : 0) - (k.left ? 1 : 0) + (k.ax || 0),
            (k.jump ? 1 : 0) - (k.crouch ? 1 : 0),
            (k.back ? 1 : 0) - (k.fwd ? 1 : 0) + (k.az || 0)
          );
        want = Math.min(1, m.length()) * (k.run ? 1 : 0.5);
        m.x *= 0.6;
        m.y *= 0.6;
        m.applyQuaternion(S.q);
        S.v.addScaledVector(m, acc * dt);
        S.v.multiplyScalar(Math.exp(-dt * (want ? 0.28 : 0.55)));
        const top = k.run ? 170 : 60;
        if (S.v.length() > top) S.v.multiplyScalar(Math.exp(-dt * 1.5));
      }
    }
    S.p.addScaledVector(S.v, dt);
    const far = S.p.length();
    if (far > 2600) S.v.addScaledVector(S.p, (-dt * 30) / far);
    if (!S.at) hit(dt);
    thr.value = damp(thr.value, want, 4, dt);
    S.shake *= Math.exp(-dt * 3);
    sync();
    if (was !== S.at || S.v.lengthSq() > 0.001) w.shadowDirty = true;
  };
  const veh = {
    get exitLabel() {
      return S.at
        ? 'Leave the shuttle'
        : S.auto
          ? 'Take the controls'
          : `Autopilot to ${D[S.p.distanceTo(D.A.p) < S.p.distanceTo(D.B.p) ? 'A' : 'B'].name}`;
    },
    drive(dt, p) {
      const y0 = veh.y ?? p.yaw;
      roll.v = damp(roll.v, clamp(((p.yaw - y0) / Math.max(dt, 0.001)) * 0.16, -0.55, 0.55), 2.5, dt);
      veh.y = p.yaw;
      fly(dt, p.keys, p);
      p.p.copy(S.p);
      panel(dt);
      S.loop.on = true;
      S.loop.p = S.p.toArray();
      const n = S.loop.node;
      if (n) {
        n.g.gain.setTargetAtTime(0.1 + thr.value * 0.9, ctx.audio.ctx.currentTime, 0.1);
        n.p.positionX && ((n.p.positionX.value = S.p.x), (n.p.positionY.value = S.p.y), (n.p.positionZ.value = S.p.z));
      }
    },
    camera(cam, p) {
      eu.set(p.pitch, p.yaw, S.at ? 0 : roll.v * 0.5);
      qt.setFromEuler(eu);
      if (S.auto) {
        qt.premultiply(S.q);
      }
      const s = S.shake,
        T = w.t * 40;
      f.set(-0.52 + Math.sin(T) * 0.02 * s, 1.36 + Math.cos(T * 1.3) * 0.02 * s, -1.62)
        .applyQuaternion(S.q)
        .add(S.p);
      cam.matrixWorld.makeRotationFromQuaternion(qt).setPosition(f);
    },
    exit(p) {
      if (!S.at) {
        S.auto = S.auto ? null : S.p.distanceTo(D.A.p) < S.p.distanceTo(D.B.p) ? 'A' : 'B';
        ctx.audio.play('beep');
        if (S.auto) {
          p.yaw = 0;
          p.pitch = 0;
        }
        return;
      }
      p.vehicle = null;
      S.loop.on = false;
      ctx.audio.play('airlock');
      if (S.at === 'A') {
        p.p.set(11.7, 0, -8.75);
        p.yaw = Math.PI / 2;
      } else {
        p.p.copy(B0).add(V3(5.9, -p.h, 0));
        p.yaw = Math.PI / 2;
        ctx.ui.say('No up, no down. Space rises, C sinks.');
      }
      p.pitch = 0;
      p.v.set(0, 0, 0);
    },
  };
  w.updaters.push(dt => {
    if (ctx.player.vehicle !== veh && (S.auto || !S.at)) {
      S.auto ||= 'A';
      fly(dt, null, null);
    }
  });
  hotspot(w, [12.6, 1.2, -8.75], [0.14, 1.1, 0.8], () => (S.at === 'A' ? 'Board the shuttle' : 'Call the shuttle'), board('A'), {
    reach: 2.6,
  });
  hotspot(
    w,
    B0.clone()
      .add(V3(6.75, 0, 0))
      .toArray(),
    [0.14, 0.9, 0.9],
    () => (S.at === 'B' ? 'Board the shuttle' : 'Call the shuttle'),
    board('B'),
    { reach: 2.6 }
  );
  S.veh = veh;
  S.fly = fly;
  void up;
  void texture;
  void shared;
  return S;
}
