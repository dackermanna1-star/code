// City buildings. Geometry is only the big shapes; windows, reveals, frames, sills, shops, signs and the rooms behind them are ray-traced per pixel, so a tower stays sharp from arm's length to the skyline.
import { THREE, V3, rng, lerp, clamp, mat4 } from './core.js';
import { makeMaterial } from './materials.js';
import { roomGlsl } from './arch.js';
import { Mesher } from './flora.js';

export const ST = { walk: 0, stone: 1, loft: 2, ribbon: 3, curtain: 4, grid: 5, shop: 6, lobby: 7, blank: 8, balc: 9, slot: 10 };
const NAMES = [
  'Corner Bakery',
  'Lumen Books',
  'Café Nord',
  'Pharmacy',
  'Records',
  'Flora',
  'Laundromat',
  'Noodle Bar',
  'Tailor',
  'Hotel Aster',
  'Orbit Cinema',
  'Grocer',
  'Barber',
  'Ceramics',
  'Bike Works',
  'Print Shop',
  'Tea House',
  'Hardware',
  'Oyster Bar',
  'Toys',
  'Shoe Repair',
  'Gallery 9',
  'Optician',
  'Deli',
  'Piano Hall',
  'Wine Cellar',
  'Stationer',
  'Antiques',
  'Gym',
  'Pizza',
  'Umbrellas',
  'Clock Repair',
];
function signs() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 2048, 1024);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const F = [
    '700 58px Georgia, serif',
    '600 56px "Helvetica Neue", Arial, sans-serif',
    'italic 600 60px Georgia, serif',
    '800 54px "Arial Narrow", Arial, sans-serif',
    '500 58px "Trebuchet MS", sans-serif',
  ];
  NAMES.forEach((n, i) => {
    g.font = F[i % 5];
    const t = i % 3 === 1 ? n.toUpperCase() : n,
      x = (i % 2) * 1024 + 512,
      y = Math.floor(i / 2) * 64 + 33,
      W = g.measureText(t).width;
    g.save();
    g.translate(x, y);
    if (W > 900) g.scale(900 / W, 1);
    g.fillText(t, 0, 0);
    g.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
const ROOMS = `${roomGlsl()}
  float hitBox(vec3 o, vec3 iv, vec3 d, vec3 dim, out vec3 p, out float ax){ float tx = (step(0.,d.x)*dim.x-o.x)*iv.x, ty = (step(0.,d.y)*dim.y-o.y)*iv.y, tz = dim.z*iv.z; float t = min(tx,min(ty,tz)); p = o+d*t; ax = t == tx ? 0. : t == ty ? 1. : 2.; return t; }
  vec3 officeLook(vec2 q, vec3 d, vec2 dim, float litK, float day){ vec2 id = floor(q); vec3 o = vec3(fract(q)*dim, 0.); d += vec3(1e-4); vec3 iv = 1./d, p; float ax, on = step(h21(id*1.31+4.7), litK), r3 = h21(id+19.); float t = hitBox(o, iv, d, vec3(dim,7.5), p, ax); vec3 cl = mix(vec3(1.,.93,.82), vec3(.86,.95,1.), step(.6,r3)), c; float panel = 0.; if (ax == 1.) { if (d.y > 0.) { vec2 g = fract(p.xz*vec2(.55,.42)); panel = step(.28,g.x)*step(g.x,.72)*step(.12,g.y)*step(g.y,.88); c = vec3(.55); } else c = vec3(.10,.10,.11); } else c = ax == 2. ? mix(vec3(.46,.45,.42), vec3(.20,.25,.28), step(.5,r3)) : vec3(.48,.47,.45); if (ax == 2.) { float k = h21(id+floor(p.x*.8)); if (k > .6 && p.y < 2.2) c *= .35; }
    float tz = 2.1*iv.z; vec3 b = o+d*tz; if (tz < t && b.y > 0. && b.y < 1.15) { float k = h21(id+floor(b.x*.7)+3.); vec2 g = vec2(fract(b.x*.7), b.y); if (b.y < .74) { c = vec3(.17,.14,.11); panel = 0.; p = b; } else if (k > .3 && g.x > .30 && g.x < .62) { c = vec3(.02); panel = 0.; p = b; if (g.x > .32 && g.x < .60 && g.y > .80 && g.y < 1.10) panel = .10*step(.5,k); } }
    vec3 e = c*(on*cl*(.55+.5*exp(-p.z*.12)) + day*exp(-p.z*.45)) + cl*panel*on*2.6; if (r3 > .35) { float bl = fract(r3*7.1)*.8; e = mix(e, vec3(.50,.49,.46)*(on*cl*.35+day*1.1)*(.8+.2*step(.5,fract(o.y*22.))), step(1.-bl, o.y/dim.y)); } return e; }
  vec3 shopLook(vec2 q, vec3 d, vec2 dim, float day){ vec2 id = floor(q); vec3 o = vec3(fract(q)*dim, 0.); d += vec3(1e-4); vec3 iv = 1./d, p; float ax, r1 = h21(id+2.3), r3 = h21(id+7.7), on = step(.12,r1); float t = hitBox(o, iv, d, vec3(dim,6.5), p, ax); vec3 cl = mix(vec3(1.,.74,.45), vec3(1.,.90,.76), r3), c; float glow = 0.; if (ax == 1.) { if (d.y > 0.) { vec2 g = fract(p.xz*.8)-.5; glow = smoothstep(.13,.09,length(g)); c = vec3(.5,.47,.42); } else c = mix(vec3(.26,.17,.10),vec3(.34,.33,.31),step(.5,r3))*(.75+.25*step(.04,fract(p.x*1.6))*step(.04,fract(p.z*1.6))); }
    else { vec2 w = ax == 2. ? vec2(p.x,p.y) : vec2(p.z+9.,p.y); c = mix(vec3(.50,.44,.36), vec3(.20,.24,.22), step(.6,r3)); float sh = fract(w.y*2.2), nx = floor(w.x*7.), ny = floor(w.y*2.2); if (w.y < 2.25 && w.y > .15) { float k = h21(vec2(nx,ny)+id*3.); c = sh < .10 ? vec3(.30,.20,.12) : sh < .35+.55*k ? mix(vec3(.42,.36,.28),pow(vec3(h21(vec2(nx,ny)+1.),h21(vec2(nx,ny)+5.),h21(vec2(nx,ny)+11.)),vec3(2.2)),.55)*(.4+.6*h21(vec2(nx,ny)+17.))*(.55+.45*smoothstep(0.,.2,fract(w.x*7.))) : vec3(.05,.04,.035); } }
    float tz = 1.3*iv.z; vec3 b = o+d*tz; if (tz < t && b.y < .95 && b.y > 0.) { float k = h21(id+floor(b.x*1.1)+31.); if (k > .35) { p = b; glow = 0.; float n = floor(b.x*5.); c = b.y > .5 ? .15+.55*vec3(h21(vec2(n,1.)+id),h21(vec2(n,2.)+id),h21(vec2(n,3.)+id)) : vec3(.24,.17,.11); } } return c*(on*cl*(1.0+.7*exp(-p.z*.3))+day*exp(-p.z*.5)) + cl*glow*on*9.; }
  float cov(float x, float a, float b, float w){ return clamp((min(b,x+w*.5)-max(a,x-w*.5))/max(w,1e-5),0.,1.); }`;
export function facadeMat(w, o) {
  const u = { uSign: { value: (w._signs ||= signs()) }, uLit: (w._lit ||= { value: 0.5 }) };
  return makeMaterial(w, {
    vc: 1,
    s: 1,
    ns: 0.8,
    r: [0.75, 0.15],
    spec: 1,
    ...o,
    u: { ...u, ...(o.u || {}) },
    pars: `uniform sampler2D uSign; uniform float uLit; float fcS; vec3 fcN; ${ROOMS} const vec2 TS = vec2(${(1 / (o.ts || 3)).toFixed(5)});`,
    frag: {
      shadow: 'sunVis *= fcS;',
      normal: 'if (dot(fcN,fcN) > .01) normal = normalize((viewMatrix*vec4(fcN,0.)).xyz);',
      albedo: `{ float st = floor(vTintC.z*32.+.5); vec2 dim = vTintC.xy*10., f = fract(vU), id = floor(vU)+floor(vRnd*57.)*vec2(13.,7.); fcS = 1.; fcN = vec3(0.); vec3 N_ = normalize(inverseTransformDirection(Ng, viewMatrix)), rel = vWP-cameraPosition; float L_ = length(rel); vec3 V_ = rel/L_; vec2 wp = vU*dim, fw = max(fwidth(vU),vec2(1e-5)); vec4 tcw = texture2D(uCol, wp*TS), tnw = texture2D(uNrm, wp*TS); vec3 wall = uTint*uAvg*mix(vec3(1.), tcw.rgb/uAvg, .95); wall *= .80+.20*fbm(wp*.11+vRnd*31.); wall *= mix(vec3(1.), vec3(.90,.95,1.04)+.16*(vec3(vRnd,.5,1.-vRnd)-.5), .8);
  vec4 R = vec4(.28,.72,.28,.82); float dp = .17; vec2 mu = vec2(1.,2.); vec3 fc = vec3(.50,.48,.44), trim = vec3(.44,.40,.33); float sill = 1.; float glassy = 0.;
  if (st == 1.) { R = vec4(.26,.74,.22,.82); dp = .24; mu = vec2(2.,2.); fc = vec3(.035,.045,.040); } else if (st == 2.) { R = vec4(.09,.91,.20,.88); dp = .28; mu = vec2(4.,3.); fc = vec3(.022,.024,.026); } else if (st == 3.) { R = vec4(.05,.95,.30,.84); dp = .14; mu = vec2(3.,1.); fc = vec3(.10,.105,.11); sill = 0.; } else if (st == 4.) { R = vec4(.02,.98,.0,1.); dp = .07; mu = vec2(1.,1.); fc = vec3(.06,.065,.07); sill = 0.; glassy = 1.; } else if (st == 5.) { R = vec4(.13,.87,.16,.86); dp = .55; mu = vec2(2.,1.); fc = vec3(.05); sill = 0.; } else if (st == 6.) { R = vec4(.04,.96,.10,.78); dp = .22; mu = vec2(2.,1.); fc = vec3(.03,.032,.034); sill = 0.; } else if (st == 7.) { R = vec4(.22,.78,.0,.74); dp = .60; mu = vec2(4.,1.); fc = vec3(.16,.11,.045); sill = 0.; } else if (st == 8.) { R = vec4(2.,2.,2.,2.); } else if (st == 9.) { R = vec4(.12,.88,.03,.84); dp = .12; mu = vec2(3.,1.); fc = vec3(.07); sill = 0.; } else if (st == 10.) { R = vec4(.36,.64,.0,1.); dp = .35; mu = vec2(1.,1.); fc = vec3(.05,.045,.03); sill = 0.; }
  vec4 r = R*dim.xxyy; vec2 p = f*dim; float lit = uLit*(st == 7. ? 9. : 1.), day = .16; float near = 1.-smoothstep(70.,95.,L_); float in_ = step(R.x,f.x)*step(f.x,R.y)*step(R.z,f.y)*step(f.y,R.w); alb = wall; rgh = clamp(tnw.b*.7+.25,.3,1.); vec3 up_ = vec3(0.,1.,0.), T = normalize(cross(up_,N_)+vec3(1e-5,0.,0.)); vec2 nb = (tnw.xy*2.-1.)*uNS*(1.-smoothstep(12.,45.,L_)); vec3 W_ = normalize(N_+T*nb.x+up_*nb.y); fcN = W_;
  float cw_ = cov(f.x,R.x,R.y,fw.x)*cov(f.y,R.z,R.w,fw.y);
  if (sill > .5) { float s_ = cov(f.x,R.x-.035,R.y+.035,fw.x), a = cov(f.y,R.z-.045,R.z,fw.y)*s_, b = cov(f.y,R.w,R.w+.075,fw.y)*s_; alb = mix(alb, trim*(.8+.3*tcw.g/uAvg.g), max(a,b)); alb *= 1.-.55*s_*smoothstep(.055,.0,R.z-.045-f.y)*step(f.y,R.z-.045)*near; }
  if (st == 6.) { float b = cov(f.y,.815,.965,fw.y)*cov(f.x,.03,.97,fw.x); float k = floor(h21(id+91.)*32.), sg = h21(id+5.5); vec3 bc = sg < .3 ? vec3(.018,.028,.024) : sg < .5 ? vec3(.10,.016,.014) : sg < .7 ? vec3(.020,.035,.07) : sg < .85 ? vec3(.30,.27,.20) : vec3(.016); vec2 su = vec2((f.x-.03)/.94, (f.y-.815)/.15), sa = vec2((mod(k,2.)+.5+(su.x-.5)*dim.x*.94/(.15*dim.y)/16.*1.)*.5, 1.-(floor(k*.5)+1.-su.y)/16.); float tx = abs(su.x-.5)*dim.x*.94/(.15*dim.y) < 7.6 ? texture2D(uSign, sa).r : 0.; vec3 lc = sg > .7 && sg < .85 ? vec3(.05,.04,.03) : vec3(1.,.82,.55); alb = mix(alb, mix(bc,lc*.6,tx), b); rgh = mix(rgh,.35,b); emit_ += b*tx*lc*(sg > .7 && sg < .85 ? 0. : 1.15)*step(.1,uLit); alb = mix(alb, vec3(.025), cov(f.y,0.,.10,fw.y)*.8); }
  if (in_ > .5 && near > .001) { vec3 vd = vec3(dot(V_,T), dot(V_,up_), max(-dot(V_,N_),.02)); vec2 iv = 1./(vd.xy+vec2(1e-5)); float tz = dp/vd.z; vec2 h = p+vd.xy*tz; vec3 A; float R_ = .5, dd = dp, ao = 1.; vec3 Nn = N_, em = vec3(0.); float met = 0.;
    if (h.x < r.x || h.x > r.y || h.y < r.z || h.y > r.w) { float tx = ((vd.x > 0. ? r.y : r.x)-p.x)*iv.x, ty = ((vd.y > 0. ? r.w : r.z)-p.y)*iv.y, t = min(tx,ty); h = p+vd.xy*t; dd = vd.z*t; Nn = tx < ty ? -sign(vd.x)*T : -sign(vd.y)*up_; A = (sill > .5 && ty < tx ? trim : wall)*.95; R_ = .8; ao = 1.-.45*dd/dp; }
    else { vec2 qn = (h-r.xz)/(r.yw-r.xz), sz = r.yw-r.xz, e2 = min(qn,1.-qn)*sz; float ed = min(e2.x,e2.y); vec2 mm = abs(fract(qn*mu+.5)-.5)/mu*sz; vec2 inn = step(vec2(.5)/mu, min(qn,1.-qn)); float md = min(mu.x > 1. ? mm.x+10.*(1.-inn.x) : 9., mu.y > 1. ? mm.y+10.*(1.-inn.y) : 9.); float fwm = st == 4. ? .028 : .048; float fr = 1.-smoothstep(fwm, fwm+max(fw.x*dim.x,.003), min(ed, md*2.)); if (st == 7. || st == 9.) fr = max(fr, 1.-smoothstep(.02,.03,abs(h.y-r.z-1.02))*1.); float sp = st == 4. ? step(f.y+vd.y*tz/dim.y, .27) : 0.; vec2 q = (vU + vec2(vd.xy*tz)/dim) + floor(vRnd*57.)*vec2(13.,7.); vec3 room;
      if (st == 4. || st == 5. || st == 3. && vRnd > .5) room = officeLook(vec2(q.x/3.,q.y), vd, dim*vec2(3.,1.), lit, day); else if (st == 6.) room = shopLook(q, vd, dim, day)*step(.1,uLit); else room = roomLook(q, vd, dim, .5*(R.y-R.x), lit, day); float fres = pow(1.-vd.z,4.); A = mix(vec3(.010,.012,.013), fc, fr); em = room*(1.-fr)*(1.-sp)*(1.-.75*fres)*.62; R_ = mix(.035+.03*vn(h*1.3+id), .42, fr); if (st == 4.) { A = mix(mix(vec3(.030,.040,.045), vec3(.045,.040,.034), step(.55,vRnd)), fc, fr); met = .55*(1.-fr); A = mix(A, vec3(.10,.13,.145), .75*(1.-fr)); } Nn = normalize(N_+(T*(vn(id*3.1+h*.35)-.5)+up_*(vn(id*5.7+h*.3+9.)-.5))*.035*(1.-fr)); ao = mix(1.,.72,smoothstep(.12,.0,ed)*step(.1,dp)); }
    vec3 sl = vec3(dot(uSunDir,T), uSunDir.y, dot(uSunDir,N_)); if (sl.z > 0.) { vec2 s = h+sl.xy/sl.z*dd; fcS = smoothstep(-.01,.01,s.x-r.x)*smoothstep(-.01,.01,r.y-s.x)*smoothstep(-.01,.01,r.w-s.y)*smoothstep(-.01,.01,s.y-r.z); } alb = A; rgh = R_; fcN = Nn; ao_ *= ao; emit_ += em; metal_ = met; }
  if (near < .999) { float w1 = max(fw.x,fw.y), on = mix(step(h21(id*1.31+4.7+floor(f.x*mu.x*.0)), lit), lit, smoothstep(.35,1.1,w1)); float sp = st == 4. ? 1.-cov(f.y,0.,.27,fw.y) : 1.; vec3 gA = st == 4. ? vec3(.07,.09,.10) : vec3(.016,.019,.021), eF = on*mix(vec3(1.,.66,.36),vec3(1.,.9,.74),h21(id+3.))*(st == 6. ? .75 : .34)*sp; float k = (1.-near)*cw_; vec3 fa = alb; if (in_ > .5) fa = wall; fa = mix(fa, gA, cw_*(st == 4. ? .94 : .90)); alb = mix(alb, fa, 1.-near); emit_ = mix(emit_, eF*cw_*.62, 1.-near); rgh = mix(rgh, mix(.8,.10,cw_), 1.-near); metal_ = mix(metal_, st == 4. ? .5*cw_ : 0., 1.-near); fcN = normalize(mix(fcN, N_, 1.-near)); } fcN = normalize(fcN); }`,
    },
  });
}

// ---- shapes ------------------------------------------------------------------------------------------------------------------
export class Mass {
  // collects quads per material
  constructor() {
    this.M = {};
  }
  g(m) {
    return (this.M[m] ||= new Mesher());
  }
  quad(m, a, b, c, d, uv, tint = [1, 1, 1]) {
    const G = this.g(m),
      n = V3()
        .crossVectors(V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), V3(d[0] - a[0], d[1] - a[1], d[2] - a[2]))
        .normalize(),
      k = G.p.length / 3;
    [a, b, c, d].forEach((p, i) => G.v(p[0], p[1], p[2], n.x, n.y, n.z, uv[i][0], uv[i][1], tint));
    G.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  box(m, x0, x1, y0, y1, z0, z1, { tint, skip = '' } = {}) {
    const q = (a, b, c, d, w, h) =>
        this.quad(
          m,
          a,
          b,
          c,
          d,
          [
            [0, 0],
            [w, 0],
            [w, h],
            [0, h],
          ],
          tint
        ),
      W = x1 - x0,
      H = y1 - y0,
      D = z1 - z0;
    if (!skip.includes('f')) q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], W, H);
    if (!skip.includes('b')) q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], W, H);
    if (!skip.includes('s')) {
      q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], D, H);
      q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], D, H);
    }
    if (!skip.includes('t')) q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], W, D);
    if (!skip.includes('u')) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], W, D);
  }
  wall(m, a, b, y0, y1, st, cw, ch, { u0 = 0, v0 = 0, n } = {}) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      k = n ?? Math.max(1, Math.round(L / cw)),
      v1 = v0 + (y1 - y0) / ch;
    this.quad(
      m,
      [a[0], y0, a[1]],
      [b[0], y0, b[1]],
      [b[0], y1, b[1]],
      [a[0], y1, a[1]],
      [
        [u0, v0],
        [u0 + k, v0],
        [u0 + k, v1],
        [u0, v1],
      ],
      [L / k / 10, ch / 10, st / 32]
    );
  }
  // four walls of a tier; st may be per side [front, right, back, left]
  tier(m, x0, x1, z0, z1, y0, y1, st, cw, ch, { v0 = 0, u0 = 0, roof = 'roof', par = 0, trim = 'trim', skip = '' } = {}) {
    const s = Array.isArray(st) ? st : [st, st, st, st];
    if (!skip.includes('f')) this.wall(m, [x0, z1], [x1, z1], y0, y1, s[0], cw, ch, { u0, v0 });
    if (!skip.includes('r')) this.wall(m, [x1, z1], [x1, z0], y0, y1, s[1], cw, ch, { u0: u0 + 40, v0 });
    if (!skip.includes('b')) this.wall(m, [x1, z0], [x0, z0], y0, y1, s[2], cw, ch, { u0: u0 + 80, v0 });
    if (!skip.includes('l')) this.wall(m, [x0, z0], [x0, z1], y0, y1, s[3], cw, ch, { u0: u0 + 120, v0 });
    if (roof)
      this.quad(
        roof,
        [x0, y1, z1],
        [x1, y1, z1],
        [x1, y1, z0],
        [x0, y1, z0],
        [
          [x0, z1],
          [x1, z1],
          [x1, z0],
          [x0, z0],
        ]
      );
    if (par) {
      const t = 0.3;
      for (const [a, b, c, d] of [
        [x0, x1, z1 - t, z1],
        [x0, x1, z0, z0 + t],
        [x0, x0 + t, z0 + t, z1 - t],
        [x1 - t, x1, z0 + t, z1 - t],
      ])
        this.box(trim, a, b, y1, y1 + par, c, d, { skip: 'u' });
    }
  }
  cornice(m, x0, x1, z0, z1, y, h, o) {
    this.box(m, x0 - o * 0.5, x1 + o * 0.5, y - h, y - h * 0.45, z0 - o * 0.5, z1 + o * 0.5, { skip: 't' });
    this.box(m, x0 - o, x1 + o, y - h * 0.45, y, z0 - o, z1 + o);
  }
  // tower following frames: M(i) -> Matrix4, half sizes hx, hz
  loft(m, n, M, hx, hz, st, cw, ch, { roof = 'roof', v0 = 0, slab } = {}) {
    const v = V3(),
      P = (i, x, z) => {
        v.set(x, 0, z).applyMatrix4(M(i));
        return [v.x, v.y, v.z];
      },
      C = [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ];
    for (let i = 0; i < n; i++)
      for (let s = 0; s < 4; s++) {
        const [a, b] = [C[s], C[(s + 1) % 4]],
          h0 = typeof hx === 'function' ? hx(i) : [hx, hz],
          h1 = typeof hx === 'function' ? hx(i + 1) : [hx, hz],
          L = s & 1 ? h0[1] * 2 : h0[0] * 2,
          k = Math.max(1, Math.round((typeof hx === 'function' ? (s & 1 ? hx(0)[1] : hx(0)[0]) * 2 : L) / cw));
        this.quad(
          m,
          P(i, a[0] * h0[0], a[1] * h0[1]),
          P(i, b[0] * h0[0], b[1] * h0[1]),
          P(i + 1, b[0] * h1[0], b[1] * h1[1]),
          P(i + 1, a[0] * h1[0], a[1] * h1[1]),
          [
            [s * 40, v0 + i],
            [s * 40 + k, v0 + i],
            [s * 40 + k, v0 + i + 1],
            [s * 40, v0 + i + 1],
          ],
          [L / k / 10, ch / 10, st / 32]
        );
      }
    const H = i => (typeof hx === 'function' ? hx(i) : [hx, hz]);
    for (const [i, f] of [
      [n, 1],
      [0, 0],
    ]) {
      const [a, b] = H(i),
        q = [
          [-a, b],
          [a, b],
          [a, -b],
          [-a, -b],
        ].map(([x, z]) => P(i, x, z));
      f
        ? this.quad(roof, ...q, [
            [0, 0],
            [a, 0],
            [a, b],
            [0, b],
          ])
        : this.quad(roof, q[3], q[2], q[1], q[0], [
            [0, 0],
            [a, 0],
            [a, b],
            [0, b],
          ]);
    }
    void slab;
  }
  geos() {
    return Object.fromEntries(Object.entries(this.M).map(([k, m]) => [k, m.geo()]));
  }
}
// rooftop clutter: tank, bulkhead, plant
export function roofKit(B, r, x0, x1, z0, z1, y, { tank = 1, n = 3 } = {}) {
  const X = k => lerp(x0 + 1.5, x1 - 1.5, k),
    Z = k => lerp(z0 + 1.5, z1 - 1.5, k);
  {
    const x = X(r()),
      z = Z(r());
    B.box('trim', x - 1.4, x + 1.4, y, y + 2.7, z - 1.8, z + 1.8, { skip: 'u', tint: [0.6, 0.6, 0.6] });
  }
  for (let i = 0; i < n; i++) {
    const x = X(r()),
      z = Z(r()),
      a = r.range(0.5, 1.3),
      b = r.range(0.5, 1.1),
      h = r.range(0.8, 1.7);
    B.box('metal', x - a, x + a, y + 0.25, y + 0.25 + h, z - b, z + b, { tint: [1, 1, 1].map(() => r.range(0.7, 1.05)) });
  }
  if (tank) {
    const x = X(r.range(0.2, 0.8)),
      z = Z(r.range(0.2, 0.8)),
      R = 1.5,
      G = B.g('wood'),
      n2 = 14,
      ring = (R1, yy, s) =>
        Array.from({ length: n2 + 1 }, (_, i) => {
          const a = (i / n2) * 6.2832;
          return [x + Math.cos(a) * R1, yy, z - Math.sin(a) * R1, i * 0.7, yy, [s, s, s]];
        });
    G.strip([ring(R, y + 3, 0.9), ring(R, y + 6.2, 1)]);
    G.strip([ring(R * 1.06, y + 6.2, 0.5), ring(0.05, y + 7.5, 0.55)]);
    G.strip([ring(0.02, y + 3, 0.3), ring(R, y + 3, 0.3)]);
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      B.box('metal', x + a * 1.0 - 0.08, x + a * 1.0 + 0.08, y, y + 3, z + b * 1.0 - 0.08, z + b * 1.0 + 0.08, {
        skip: 'tu',
        tint: [0.25, 0.22, 0.2],
      });
  }
}
const fireEscape = (B, x, z, gh, fh, n) => {
  const k = [0.1, 0.09, 0.08],
    b = (a, c, d, e, f, g) => B.box('metal', a, c, d, e, f, g, { tint: k });
  for (let i = 0; i < n; i++) {
    const y = gh + i * fh;
    b(x - 1.7, x + 1.7, y - 0.05, y, z, z + 1.05);
    for (const yy of [0.5, 1.0]) {
      b(x - 1.7, x + 1.7, y + yy - 0.02, y + yy + 0.02, z + 1.02, z + 1.05);
      for (const s of [-1, 1]) b(x + s * 1.7 - 0.015, x + s * 1.7 + 0.015, y + yy - 0.02, y + yy + 0.02, z, z + 1.05);
    }
    for (let j = 0; j <= 14; j++) {
      const X = x - 1.7 + (j * 3.4) / 14;
      b(X - 0.008, X + 0.008, y, y + 1, z + 1.03, z + 1.045);
    }
    if (i < n - 1)
      for (let j = 0; j < 9; j++) {
        const t = j / 9,
          X = x + (i & 1 ? -1 : 1) * (1.2 - 2.4 * t);
        b(X - 0.14, X + 0.14, y + fh * t, y + fh * t + 0.025, z + 0.52, z + 0.98);
      }
  }
};
// name: {w,d,h, build(B, lod)}
export const PROTO = {
  walkup: {
    w: 12.67,
    d: 17,
    h: 20,
    mat: 'brick',
    f(B, q) {
      const fl = 5,
        gh = 4.1,
        fh = 3.15,
        H = gh + (fl - 1) * fh + 0.9,
        x = 6.33;
      B.tier('brick', -x, x, -17, 0, 0, gh, [ST.shop, ST.walk, ST.walk, ST.walk], 4.2, 4.1, { roof: '' });
      B.tier('brick', -x, x, -17, 0, gh, H, ST.walk, 2.1, fh, { par: 0.6 });
      B.box('trim', -x, x, gh - 0.02, gh + 0.28, -0.05, 0.22, {});
      B.cornice('trim', -x, x, -0.6, 0, H + 0.55, 0.95, 0.5);
      if (!q) {
        fireEscape(B, 1.0, 0, gh + 0.55, fh, fl - 1);
        roofKit(B, rng(3), -x, x, -17, 0, H, { tank: 0, n: 2 });
        for (let i = -1; i < 2; i += 2)
          B.quad(
            'awning',
            [i * 4.2 - 1.9, 2.95, 1.3],
            [i * 4.2 + 1.9, 2.95, 1.3],
            [i * 4.2 + 1.9, 3.35, 0.02],
            [i * 4.2 - 1.9, 3.35, 0.02],
            [
              [0, 0],
              [3.8, 0],
              [3.8, 1],
              [0, 1],
            ]
          );
      }
    },
  },
  tenement: {
    w: 12.67,
    d: 18,
    h: 24,
    mat: 'ybrick',
    f(B, q) {
      const fl = 6,
        gh = 4.3,
        fh = 3.2,
        H = gh + (fl - 1) * fh + 0.8,
        x = 6.33;
      B.tier('ybrick', -x, x, -18, 0, 0, gh, [ST.shop, ST.walk, ST.walk, ST.walk], 6.3, 4.3, { roof: '' });
      B.tier('ybrick', -x, x, -18, 0, gh, H, [ST.stone, ST.walk, ST.walk, ST.walk], 2.53, fh, { par: 0.5 });
      B.cornice('trim', -x, x, -0.6, 0, H + 0.5, 1.2, 0.62);
      for (const y of [gh + 0.1, gh + fh * 3 + 0.3]) B.box('trim', -x, x, y - 0.1, y + 0.16, -0.05, 0.13);
      if (!q) roofKit(B, rng(5), -x, x, -18, 0, H, { tank: 1, n: 1 });
    },
  },
  plaster: {
    w: 12.67,
    d: 16,
    h: 27,
    mat: 'plaster',
    f(B, q) {
      const fl = 7,
        gh = 4.2,
        fh = 3.1,
        H = gh + (fl - 1) * fh + 0.7,
        x = 6.33;
      B.tier('plaster', -x, x, -16, 0, 0, gh, [ST.lobby, ST.walk, ST.walk, ST.walk], 4.2, 4.2, { roof: '' });
      B.tier('plaster', -x, x, -16, 0, gh, H, [ST.balc, ST.walk, ST.walk, ST.walk], 3.17, fh, { par: 0.4 });
      for (let i = 0; i < fl - 1; i++) {
        const y = gh + i * fh;
        for (const s of [-1, 1]) {
          const a = s * 3.17 - 2.6,
            b = s * 3.17 + 2.6;
          B.box('trim', a, b, y - 0.16, y, 0, 1.15);
          if (!q) {
            B.box('metal', a, b, y + 1.02, y + 1.06, 1.1, 1.14, { tint: [0.12, 0.12, 0.12] });
            for (let j = 0; j <= 30; j++) {
              const X = lerp(a + 0.02, b - 0.02, j / 30);
              B.box('metal', X - 0.01, X + 0.01, y, y + 1.02, 1.11, 1.13, { tint: [0.12, 0.12, 0.12], skip: 'tu' });
            }
            for (const X of [a, b])
              for (let j = 0; j < 7; j++)
                B.box('metal', X - 0.01, X + 0.01, y, y + 1.02, 0.1 + j * 0.165, 0.12 + j * 0.165, {
                  tint: [0.12, 0.12, 0.12],
                  skip: 'tu',
                });
          } else
            B.quad(
              'metal',
              [a, y, 1.12],
              [b, y, 1.12],
              [b, y + 1.05, 1.12],
              [a, y + 1.05, 1.12],
              [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 1],
              ],
              [0.2, 0.2, 0.2]
            );
        }
      }
      if (!q) roofKit(B, rng(9), -x, x, -16, 0, H, { tank: 0, n: 3 });
    },
  },
  infill: {
    w: 12.67,
    d: 18,
    h: 33,
    mat: 'panel',
    f(B, q) {
      const fl = 9,
        gh = 4.6,
        fh = 3.3,
        H = gh + (fl - 1) * fh + 0.5,
        x = 6.33;
      B.tier('panel', -x, x, -18, 0, 0, gh, [ST.shop, ST.blank, ST.blank, ST.blank], 6.3, 4.6, { roof: '' });
      B.tier('panel', -x, x, -18, 0, gh, H - fh * 2, [ST.loft, ST.walk, ST.loft, ST.walk], 4.22, fh, { par: 1 });
      B.tier('panel', -x + 1.5, x - 1.5, -16, -3, H - fh * 2, H, ST.curtain, 1.6, fh, { par: 0.4 });
      if (!q) roofKit(B, rng(11), -x + 1.5, x - 1.5, -16, -3, H, { tank: 0, n: 2 });
    },
  },
  loft: {
    w: 25.33,
    d: 22,
    h: 34,
    mat: 'brick',
    f(B, q) {
      const fl = 8,
        gh = 5,
        fh = 4,
        H = gh + (fl - 1) * fh + 0.8,
        x = 12.67;
      B.tier('brick', -x, x, -22, 0, 0, gh, [ST.shop, ST.loft, ST.loft, ST.shop], 5.07, 5, { roof: '' });
      B.tier('brick', -x, x, -22, 0, gh, H, ST.loft, 3.62, fh, { par: 1 });
      for (const y of [gh + 0.15, H - fh - 0.4]) B.box('trim', -x - 0.1, x + 0.1, y - 0.2, y + 0.2, -22, 0.18);
      B.cornice('trim', -x, x, -22, 0, H + 1, 1.1, 0.4);
      if (!q) {
        roofKit(B, rng(15), -x, x, -22, 0, H, { tank: 1, n: 5 });
        for (let i = 0; i < 8; i++) {
          const X = -x + i * 3.62;
          B.box('brick', X - 0.28, X + 0.28, gh, H, -0.02, 0.2, { tint: [0.36, 0.4, ST.blank / 32], skip: 'tub' });
        }
      }
    },
  },
  prewar: {
    w: 25.33,
    d: 24,
    h: 52,
    mat: 'stone',
    f(B, q) {
      const gh = 5.2,
        fh = 3.4,
        x = 12.67,
        H1 = gh + 10 * fh,
        H2 = H1 + 2 * fh,
        H3 = H2 + 2 * fh;
      B.tier('stone', -x, x, -24, 0, 0, gh, [ST.lobby, ST.stone, ST.stone, ST.stone], 5.07, 5.2, { roof: '' });
      B.tier('stone', -x, x, -24, 0, gh, H1, ST.stone, 2.53, fh, { par: 1 });
      B.tier('stone', -x + 2.6, x - 2.6, -21.4, -2.6, H1, H2, ST.stone, 2.53, fh, { par: 1 });
      B.tier('stone', -x + 5.2, x - 5.2, -18.8, -5.2, H2, H3 + 1, ST.stone, 2.53, fh, { par: 0.8 });
      for (const y of [gh, gh + 2 * fh, H1 - fh]) B.box('trim', -x - 0.16, x + 0.16, y - 0.22, y + 0.22, -24.16, 0.24, { skip: '' });
      B.cornice('trim', -x, x, -24, 0, H1 + 1, 0.9, 0.45);
      if (!q) roofKit(B, rng(21), -x + 5.2, x - 5.2, -18.8, -5.2, H3 + 1, { tank: 1, n: 1 });
    },
  },
  slab: {
    w: 25.33,
    d: 20,
    h: 58,
    mat: 'concrete',
    f(B, q) {
      const gh = 5,
        fh = 3.1,
        n = 16,
        x = 12.67,
        H = gh + n * fh;
      B.tier('concrete', -x, x, -20, 0, 0, gh, [ST.shop, ST.blank, ST.shop, ST.blank], 5.07, 5, { roof: '' });
      B.tier('concrete', -x, x, -20, 0, gh, H, [ST.balc, ST.walk, ST.balc, ST.walk], 4.22, fh, { par: 1.1 });
      for (let i = 0; i < n; i++) {
        const y = gh + i * fh;
        B.box('trim', -x, x, y - 0.18, y, 0, 1.3, { skip: '' });
        B.box('trim', -x, x, y, y + (q ? 0.95 : 0.9), 1.2, 1.3, { tint: [0.9, 0.9, 0.9], skip: 'u' });
      }
      for (let i = 0; i <= 6; i++) {
        const X = -x + i * 4.22;
        B.box('trim', Math.max(-x, X - 0.1), Math.min(x, X + 0.1), gh, H, 0, 1.3, { skip: 'tu' });
      }
      if (!q) roofKit(B, rng(25), -x, x, -20, 0, H, { tank: 0, n: 7 });
    },
  },
  office: {
    w: 25.33,
    d: 24,
    h: 72,
    mat: 'glass',
    f(B, q) {
      const gh = 6,
        fh = 3.7,
        n = 18,
        x = 12.67,
        H = gh + n * fh;
      B.tier('panel', -x, x, -24, 0, 0, gh, [ST.lobby, ST.blank, ST.lobby, ST.blank], 5.07, 6, { roof: '' });
      B.tier('glass', -x, x, -24, 0, gh, H, ST.curtain, 1.58, fh, { par: 1.6, trim: 'metal' });
      if (!q)
        for (let i = 0; i <= 16; i++) {
          const X = -x + i * 1.583;
          B.box('metal', X - 0.03, X + 0.03, gh, H, 0, 0.16, { skip: 'tub', tint: [0.5, 0.52, 0.54] });
        }
      B.box('metal', -x - 0.1, x + 0.1, gh - 0.5, gh + 0.1, -24.1, 0.3, { tint: [0.4, 0.4, 0.42] });
      if (!q) roofKit(B, rng(27), -x, x, -24, 0, H, { tank: 0, n: 8 });
    },
  },
  tower: {
    w: 38,
    d: 28,
    h: 168,
    mat: 'glass',
    f(B, q) {
      const gh = 8,
        fh = 3.9,
        n = 40,
        x = 19,
        H = gh + n * fh;
      B.tier('panel', -x, x, -28, 0, 0, gh, [ST.lobby, ST.lobby, ST.lobby, ST.lobby], 6.33, 8, { roof: 'roof' });
      B.tier('glass', -x + 1.5, x - 1.5, -26.5, -1.5, gh, H - 30, ST.curtain, 1.55, fh, { par: 1.5, trim: 'metal' });
      B.tier('glass', -x + 6, x - 1.5, -26.5, -6, H - 30, H, ST.curtain, 1.55, fh, { par: 3, trim: 'metal' });
      if (!q)
        for (let i = 0; i <= 22; i++) {
          const X = -x + 1.5 + i * 1.591;
          B.box('metal', X - 0.05, X + 0.05, gh, H - 30, -1.5, -1.25, { skip: 'tub', tint: [0.45, 0.47, 0.5] });
        }
      B.box('metal', 8, 8.35, H, H + 26, -14, -13.65, { tint: [0.5, 0.5, 0.5] });
    },
  },
  deco: {
    w: 38,
    d: 28,
    h: 150,
    mat: 'stone',
    f(B, q) {
      const fh = 3.7,
        x = 19,
        T = [
          [0, 12, 0],
          [12, 20, 3.5],
          [20, 30, 7],
          [30, 36, 10],
        ];
      B.tier('stone', -x, x, -28, 0, 0, 7, [ST.lobby, ST.stone, ST.lobby, ST.stone], 6.33, 7, { roof: '' });
      for (const [a, b, i] of T) {
        B.tier('stone', -x + i, x - i, -28 + i * 0.75, -i * 0.75, 7 + a * fh, 7 + b * fh, ST.slot, 2.35, fh, { par: 1.4, v0: a });
        B.cornice('trim', -x + i, x - i, -28 + i * 0.75, -i * 0.75, 7 + b * fh + 1.4, 1.2, 0.25);
      }
      const top = 7 + 36 * fh;
      B.loft(
        'stone',
        5,
        i => mat4(0, top + i * 2.6, -14, 0),
        i => [8 - i * 1.5, 6 - i * 1.1],
        0,
        ST.slot,
        2.35,
        2.6,
        { roof: 'metal' }
      );
      B.box('metal', -0.25, 0.25, top + 13, top + 34, -14.25, -13.75, { tint: [0.7, 0.62, 0.4] });
      void q;
    },
  },
  gridt: {
    w: 38,
    d: 26,
    h: 122,
    mat: 'concrete',
    f(B, q) {
      const gh = 7,
        fh = 3.8,
        n = 30,
        x = 19,
        H = gh + n * fh;
      for (let i = 0; i < 7; i++)
        for (const z of [-0.6, -25.4]) {
          const X = -x + 0.6 + (i * (2 * x - 1.2)) / 6;
          B.box('concrete', X - 0.6, X + 0.6, 0, gh, z - 0.6, z + 0.6, { skip: 'tu', tint: [0.12, 0.7, ST.blank / 32] });
        }
      B.tier('panel', -x + 4, x - 4, -22, -4, 0, gh, ST.lobby, 5, 7, { roof: '' });
      B.quad(
        'concrete',
        [-x, gh, -26],
        [x, gh, -26],
        [x, gh, 0],
        [-x, gh, 0],
        [
          [0, 0],
          [4, 0],
          [4, 4],
          [0, 4],
        ],
        [0.9, 0.7, ST.blank / 32]
      );
      B.tier('concrete', -x, x, -26, 0, gh, H, ST.grid, 3.17, fh, { par: 1.2 });
      if (!q) roofKit(B, rng(31), -x, x, -26, 0, H, { tank: 0, n: 9 });
    },
  },
  // --- buildings that should not stand ---
  twist: {
    w: 38,
    d: 38,
    h: 140,
    odd: 1,
    mat: 'glass',
    f(B, q) {
      const n = 36,
        fh = 3.8;
      B.tier('panel', -15, 15, -34, -4, 0, 7, ST.lobby, 5, 7);
      B.loft('glass', n, i => mat4(0, 7 + i * fh, -19, Math.max(0, i - 2) * 0.062), 12.5, 12.5, ST.curtain, 1.6, fh);
      if (!q)
        for (let i = 1; i < n; i++) {
          const a = Math.max(0, i - 2) * 0.062,
            m = mat4(0, 7 + i * fh, -19, a),
            v = V3(),
            c = [
              [-1, 1],
              [1, 1],
              [1, -1],
              [-1, -1],
            ].map(([s, t]) => {
              v.set(s * 12.9, 0, t * 12.9).applyMatrix4(m);
              return [v.x, v.y, v.z];
            });
          for (let k = 0; k < 4; k++) {
            const p = c[k],
              r = c[(k + 1) % 4];
            B.quad(
              'metal',
              [p[0], p[1] - 0.2, p[2]],
              [r[0], r[1] - 0.2, r[2]],
              [r[0], r[1] + 0.15, r[2]],
              [p[0], p[1] + 0.15, p[2]],
              [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 1],
              ],
              [0.55, 0.56, 0.58]
            );
          }
          B.quad(
            'metal',
            ...c.map(p => [p[0], p[1] + 0.15, p[2]]),
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ],
            [0.4, 0.4, 0.42]
          );
        }
    },
  },
  split: {
    w: 38,
    d: 28,
    h: 150,
    odd: 1,
    mat: 'stone',
    f(B, q) {
      const fh = 3.6,
        x = 17;
      B.tier('stone', -x, x, -27, -1, 0, 7, ST.lobby, 5.6, 7, { roof: '' });
      B.tier('stone', -x, x, -27, -1, 7, 7 + 13 * fh, ST.stone, 2.83, fh, { par: 0 });
      const cut = 7 + 13 * fh,
        y2 = cut + 17;
      B.tier('stone', -x, x, -27, -1, y2, y2 + 20 * fh, ST.stone, 2.83, fh, { par: 1.4, v0: 13 });
      B.quad(
        'trim',
        [-x, y2, -27],
        [x, y2, -27],
        [x, y2, -1],
        [-x, y2, -1],
        [
          [0, 0],
          [9, 0],
          [9, 7],
          [0, 7],
        ]
      );
      for (const y of [cut, y2 + 0.5]) B.box('trim', -x - 0.2, x + 0.2, y - 0.5, y, -27.2, -0.8);
      B.cornice('trim', -x, x, -27, -1, y2 + 20 * fh + 1.4, 1.3, 0.5);
      void q;
    },
  },
  lean: {
    w: 38,
    d: 28,
    h: 120,
    odd: 1,
    mat: 'brick',
    f(B, q) {
      const n = 44,
        fh = 3.5,
        R = 58;
      B.loft(
        'brick',
        n,
        i => {
          const s = i * fh,
            a = clamp((s - 22) / R, 0, 2.05);
          const up = Math.min(s, 22),
            ex = Math.max(0, s - 22 - 2.05 * R);
          return mat4(-8 + R * (1 - Math.cos(a)) + ex * Math.sin(a), up + R * Math.sin(a) + ex * Math.cos(a), -14, 0, 1, 0, -a);
        },
        9,
        12,
        ST.stone,
        2.57,
        fh
      );
      void q;
    },
  },
  funnel: {
    w: 38,
    d: 38,
    h: 110,
    odd: 1,
    mat: 'panel',
    f(B, q) {
      const fh = 3.8;
      B.tier('panel', -6, 6, -25, -13, 0, 6, ST.lobby, 4, 6, { roof: '' });
      let y = 6;
      for (let i = 0; i < 9; i++) {
        const h = 6 + i * 1.55,
          n = 3;
        B.tier(i & 1 ? 'glass' : 'panel', -h, h, -19 - h, -19 + h, y, y + n * fh, i & 1 ? ST.curtain : ST.ribbon, i & 1 ? 1.6 : 3.6, fh, {
          par: i === 8 ? 1.2 : 0,
          v0: i * 3,
        });
        B.box('trim', -h - 0.15, h + 0.15, y - 0.4, y + 0.05, -19 - h - 0.15, -19 + h + 0.15);
        y += n * fh;
      }
      void q;
    },
  },
};
