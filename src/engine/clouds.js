// Cloud masses in impossible shapes: ray-marched once into a card at load, then lit cards hang kilometres away.
import { THREE, shared, V3 } from './core.js';
import { NOISE } from './materials.js';
import { bakeMap } from './planet.js';
let noiseTex;
const noise = () => {
  if (noiseTex) return noiseTex;
  const n = 256,
    a = new Uint8Array(n * n * 4);
  let s = 1234567;
  const R = () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) | 0), (s >>> 8) & 255);
  const b = new Uint8Array(n * n).map(R);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      a[i] = b[y * n + x];
      a[i + 1] = b[((y + 256 - 17) % n) * n + ((x + 256 - 37) % n)];
      a[i + 3] = 255;
    }
  const t = (noiseTex = new THREE.DataTexture(a, n, n));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
};
// sdf: GLSL body of `float S(vec3 p)` in units of `size` metres around the centre. dir: where it hangs, dist: how far.
export function cloudForm(
  world,
  {
    sdf,
    dir,
    dist = 6000,
    size = [2400, 1600],
    res = [640, 420],
    erode = 0.16,
    freq = 3.2,
    dens = 26,
    sun = 1,
    amb = [0.55, 0.5, 0.62],
    fade = 0.35,
    sunK = 1,
    roll = 0,
    sink = 0,
    detail = 1,
    order = 51,
  }
) {
  const r = shared.renderer,
    C = V3(...dir)
      .normalize()
      .multiplyScalar(dist),
    f = C.clone().normalize(),
    rt = V3()
      .crossVectors(f, V3(0, 1, 0))
      .normalize(),
    up = V3().crossVectors(rt, f),
    T = new THREE.WebGLRenderTarget(res[0], res[1], {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    }),
    S = size[0] / 2,
    asp = size[1] / size[0];
  const m = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tNo: { value: noise() },
      uL: { value: V3(world.u.uSunDir.value.dot(rt), world.u.uSunDir.value.dot(up), world.u.uSunDir.value.dot(f)) },
      uE: { value: world.u.uSunE.value.clone().multiplyScalar(sunK) },
      uA: { value: V3(...amb) },
    },
    vertexShader: 'varying vec2 q; void main(){ q = uv*2.-1.; gl_Position = vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 q; uniform sampler2D tNo; uniform vec3 uL, uE, uA;
    float n3(vec3 x){ vec3 p = floor(x), g = fract(x); g = g*g*(3.-2.*g); vec2 uv = (p.xy+vec2(37.,17.)*p.z)+g.xy; vec2 v = texture2D(tNo,(uv+.5)/256.).yx; return mix(v.x,v.y,g.z); }
    float fb3(vec3 p){ float a=.5,s=0.; for(int i=0;i<${detail > 1 ? 6 : 5};i++){ s+=a*n3(p); p=p*2.03+vec2(1.7,9.2).xyx; a*=.5; } return s; }
    float bl(vec3 p){ return 1.-abs(n3(p)*2.-1.); } // rounded tops with creases between them
    float bil(vec3 p){ float a=.52,s=0.; p += (vec3(n3(p*.7+9.),n3(p*.7+19.),n3(p*.7+29.))-.5)*1.3; for(int i=0;i<6;i++){ s+=a*bl(p); p=p*2.07+vec2(1.7,9.2).xyx; a*=.42; } return s*1.06; }
    float bil2(vec3 p){ p += (vec3(n3(p*.7+9.),n3(p*.7+19.),n3(p*.7+29.))-.5)*1.3; return .52*bl(p)+.25*bl(p*2.07+vec2(1.7,9.2).xyx)+.13; }
    float S(vec3 p){ ${sdf} }
    float den(vec3 p, int hi){ float d = S(p); if (d > .12) return 0.; float n = hi > 0 ? bil(p*${freq.toFixed(2)}+3.) : bil2(p*${freq.toFixed(2)}+3.); return clamp(-(d + (.60-n)*${(erode * 2.2).toFixed(3)})*9.,0.,1.); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec3 p = vec3(q.x, q.y*${asp.toFixed(4)}, -1.); const int N = 72; float dz = 2./float(N); p.z += dz*h(gl_FragCoord.xy); vec3 L = vec3(uL.x,uL.y,uL.z); float mu = L.z; float ph = mix(.8/pow(1.36-1.2*mu,1.5)*.6, .55, .55); vec3 c = vec3(0.); float T = 1.;
      for (int i=0;i<N;i++){ float d0 = S(p); if (d0 > .14) { p.z += dz; continue; } float d = den(p,1); if (d > .01) { float o = 0.; vec3 l = p; for (int j=0;j<6;j++){ l += L*.055*(1.+float(j)*.45); o += den(l,0)*.055*(1.+float(j)*.45); } o *= ${dens.toFixed(1)}*.42; float li = exp(-o)*.86 + exp(-o*.20)*.14; float pw = 1.-exp(-d*3.2); vec3 e = uE*li*ph*(.45+.55*pw)*.62 + uA*(.30+.55*clamp(p.y*1.2+.5,0.,1.))*(.55+.45*exp(-d*2.)); float a = 1.-exp(-d*${dens.toFixed(1)}*dz); c += T*a*e; T *= 1.-a; if (T < .01) break; } p.z += dz; }
      float ed = smoothstep(1.,.9,abs(q.x))*smoothstep(1.,.9,abs(q.y)); gl_FragColor = vec4(c, 1.-T)*ed; }`,
  });
  const s = new THREE.Scene(),
    cam = new THREE.Camera(),
    qd = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  qd.frustumCulled = false;
  s.add(qd);
  const pt = r.getRenderTarget(),
    cc = new THREE.Color();
  r.getClearColor(cc);
  const ca = r.getClearAlpha();
  r.setClearColor(0, 0);
  r.setRenderTarget(T);
  r.clear();
  r.render(s, cam);
  r.setRenderTarget(pt);
  r.setClearColor(cc, ca);
  m.dispose();
  world.disposables.push(T);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...world.u, tC: { value: T.texture }, uFa: { value: fade }, uK: { value: 1 } },
    vertexShader:
      'varying vec2 q; varying vec3 vD; void main(){ q = uv; vec4 w = modelMatrix*vec4(position,1.); vD = w.xyz; w.xyz += cameraPosition*.96; gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z = gl_Position.w*.99998; }',
    fragmentShader: `varying vec2 q; varying vec3 vD; uniform sampler2D tC; uniform float uTime, uPre, uFa, uK; uniform vec3 uFogC, uFogS, uSunDir; ${NOISE} void main(){ vec2 w = vec2(vn(q*7.+uTime*.011), vn(q*7.+9.-uTime*.009))-.5; vec2 w2 = vec2(vn(q*19.-uTime*.017), vn(q*19.+4.+uTime*.013))-.5; vec4 c = texture2D(tC, q + w*.012 + w2*.0045); vec3 d = normalize(vD); float hz = exp(-max(d.y,0.)*9.); float f = clamp(uFa*(.35+.65*hz),0.,1.); c.rgb = mix(c.rgb, (uFogC + uFogS*pow(max(dot(d,uSunDir),0.),6.))*c.a, f); float lo = smoothstep(-.015,.05,d.y); gl_FragColor = vec4(c.rgb*uPre, c.a)*lo*uK; }`,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), mat);
  o.position.copy(C);
  o.position.y -= sink;
  o.lookAt(0, 0, 0);
  o.rotateZ(roll);
  o.frustumCulled = false;
  o.renderOrder = order;
  o.castShadow = false;
  world.add(o);
  return o;
}
// Moons and planets lit by the same sun, added over the sky so the daylight atmosphere sits in front of them.
export async function celestial(
  world,
  {
    dir,
    deg,
    kind = 'moon',
    albedo = [1, 1, 1],
    gain = 1,
    tilt = 0.4,
    ring = null,
    spin = 0.002,
    seed = 0,
    tex = null,
    order = 50.5,
    dist = 9000,
    low = 0.55,
  }
) {
  const D = V3(...dir).normalize(),
    R = Math.tan((deg * Math.PI) / 360) * dist,
    q = ring ? ring[1] * 1.04 : 1.02,
    u = { uDi: { value: D }, uK: { value: gain }, uA: { value: V3(...albedo) }, tM: { value: tex } };
  const surf = {
    moon: `vec3 q = n*vec3(1.); float cr = 0.; vec3 bn = vec3(0.); float s = 2.3, a = 1.; for (int i=0;i<7;i++){ vec3 g = n*s + ${seed.toFixed(1)}; vec3 id = floor(g); for (int z=-1;z<=1;z++) for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec3 c = id+vec3(x,y,z); vec3 rn = fract(sin(vec3(dot(c,vec3(127.1,311.7,74.7)),dot(c,vec3(269.5,183.3,246.1)),dot(c,vec3(113.5,271.9,124.6))))*43758.5453); vec3 v = g-(c+.5+(rn-.5)*.8); float r = .16+.30*rn.x*rn.x; float t = length(v)/r; if (t < 1.45) { float inn = smoothstep(1.,.75,t), rim = smoothstep(.72,1.,t)*smoothstep(1.45,1.,t); bn += normalize(v)*(inn*.75*t - rim*.55*(t-1.)*4.)*a*(.4+.6*rn.y); cr += (rim*.35 - inn*.10)*a; } } s *= 1.93; a *= .72; } float mare = smoothstep(.44,.62, f3(n*1.55+${(seed + 2).toFixed(1)})); float hl = f3(n*9.+3.)*.6+f3(n*31.)*.4; col = uA*mix(1.,.40,mare)*(.72+.5*hl)*(1.+cr*.5); N = normalize(n - bn*.40*mix(1.,.5,mare) + (vec3(f3(n*46.),f3(n*46.+7.),f3(n*46.+13.))-.5)*.16);`,
    gas: `float la = n.y + .035*(f3(n*4.+${seed.toFixed(1)})-.5) + .012*(f3(n*13.)-.5); float b = f3(vec3(la*7.,${seed.toFixed(1)},1.)); float b2 = f3(vec3(la*27.+f3(n*vec3(3.,18.,3.))*1.1,3.,${seed.toFixed(1)})); col = uA*mix(vec3(.55,.42,.34), vec3(1.08,.98,.84), b)*(.72+.5*b2); col = mix(col, col*vec3(1.15,.72,.5), smoothstep(.06,.0,length((n-normalize(vec3(.35,-.32,.88)))*vec3(1.,2.1,1.))-.10)); N = n;`,
    rock: `float h0 = f3(n*2.1+${seed.toFixed(1)}), h1 = f3(n*8.+${seed.toFixed(1)}); col = uA*mix(vec3(.55,.45,.42),vec3(1.1,1.,.9),smoothstep(.3,.7,h0*.7+h1*.4)); N = normalize(n+(vec3(f3(n*17.),f3(n*17.+5.),f3(n*17.+9.))-.5)*.35); atm = .5;`,
  }[kind];
  const px = deg > 12 ? 2048 : deg > 3 ? 1024 : 512,
    pre = `uniform vec3 uA; float f3(vec3 p){ return f3(p,5); } void main(){ vec3 n = dirOf(vUv), col, N; float atm = 0.; ${surf}`,
    bk = f => bakeMap(world, px, px / 2, pre + f, { tiles: [2, 2], u: { uA: u.uA } }),
    [tC, tN] = [await bk('gl_FragColor = vec4(sqrt(col*.5),1.); }'), await bk('gl_FragColor = vec4(clamp((N-n)*.8+.5,0.,1.),1.); }')];
  Object.assign(u, { tC: { value: tC }, tN: { value: tN } });
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...world.u, ...u },
    vertexShader:
      'varying vec2 qv; varying vec3 vR; void main(){ qv = position.xy; vec4 w = modelMatrix*vec4(position,1.); vR = w.xyz; w.xyz += cameraPosition; gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z = gl_Position.w*.999985; }',
    fragmentShader: `varying vec2 qv; varying vec3 vR; uniform vec3 uDi,uA,uSunDir,uSunE; uniform float uK,uPre,uTime; uniform sampler2D tC, tN; ${NOISE} float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float v3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); } float f3(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*v3(p); p=p*2.03+1.7; a*=.5; } return s; }
    void main(){ vec3 F = uDi, X = normalize(cross(F, vec3(0,1,0))), Y = cross(X,F); vec2 p = qv*${q.toFixed(4)}; float r2 = dot(p,p); vec3 L = uSunDir; vec3 o = vec3(0.); float al = 0., atm = 0.; float aa = fwidth(p.x)*1.2; float ct = ${Math.cos(tilt).toFixed(4)}, st = ${Math.sin(tilt).toFixed(4)}; vec3 dp = vec3(0.);
      if (r2 < 1.) { float z = sqrt(1.-r2); vec3 W = X*p.x + Y*p.y - F*z; vec3 lo = vec3(p.x*ct+p.y*st, -p.x*st+p.y*ct, z); float ro = uTime*${spin.toFixed(5)}+${seed.toFixed(2)}; vec3 n = vec3(lo.x*cos(ro)+lo.z*sin(ro), lo.y, -lo.x*sin(ro)+lo.z*cos(ro)); vec2 su = vec2(atan(n.z,n.x)*.15915494+.5, asin(clamp(n.y,-1.,1.))*.31830989+.5), sx = dFdx(su), sy = dFdy(su); if (abs(sx.x) > .5) sx.x -= sign(sx.x); if (abs(sy.x) > .5) sy.x -= sign(sy.x); vec3 col = textureGrad(tC,su,sx,sy).rgb; col *= col*2.; vec3 dn = (textureGrad(tN,su,sx,sy).rgb-.5)*1.25; vec3 dl = vec3(dn.x*cos(ro)-dn.z*sin(ro), dn.y, dn.x*sin(ro)+dn.z*cos(ro)); vec3 dv = vec3(dl.x*ct-dl.y*st, dl.x*st+dl.y*ct, dl.z); vec3 Nw = normalize(W + X*dv.x + Y*dv.y - F*dv.z); float nl = dot(Nw,L), g = dot(W,L); float li = max(nl,0.)*smoothstep(-.03,.08,g); ${kind === 'moon' ? 'li = mix(li, sqrt(li), .35);' : ''} o = col*uSunE*li*.3183*uK; al = smoothstep(1.,1.-aa*2.,sqrt(r2))*smoothstep(-.02,.30,g)*.9; o *= smoothstep(1.,1.-aa*2.,sqrt(r2)); }
      ${ring ? `{ float inc = ${ring[2].toFixed(3)}; vec2 pr = vec2(p.x*ct+p.y*st, (-p.x*st+p.y*ct)/inc); float rr = length(pr); float k = (rr-${ring[0].toFixed(3)})/(${(ring[1] - ring[0]).toFixed(3)}); if (k > 0. && k < 1. && !(r2 < 1. && pr.y > 0.)) { float b = v3(vec3(k*46.,1.,2.))*.6+v3(vec3(k*120.,5.,2.))*.4; float d = smoothstep(0.,.04,k)*smoothstep(1.,.95,k)*(.25+.95*b)*(1.-.92*smoothstep(.03,.0,abs(k-.62)-.012)); float sh = smoothstep(.8,1.05,length(p - ${'normalize(vec2(dot(L,X),dot(L,Y))+1e-4)'}*dot(p, normalize(vec2(dot(L,X),dot(L,Y))+1e-4)))) ; if (r2 < 1.) sh = 1.; sh = mix(sh,1.,step(0.,dot(p, vec2(dot(L,X),dot(L,Y))))); o = o*(1.-d*.85) + uA*vec3(.95,.86,.74)*uSunE*.3183*uK*d*.55*sh; al = max(al,d*.5); } }` : ''}
      float el = normalize(vR).y; vec3 T = exp(-vec3(.10,.22,.42)*${low.toFixed(2)}/(max(el,0.)+.10)); float hz = smoothstep(-.012,.015,el); gl_FragColor = vec4(o*T*hz*uPre, al*hz*(.55*min(1.,dot(T,vec3(.4))))); }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  m.position.copy(D).multiplyScalar(dist);
  m.scale.setScalar(R * q);
  m.lookAt(0, 0, 0);
  m.frustumCulled = false;
  m.renderOrder = order;
  world.add(m);
  return m;
}
