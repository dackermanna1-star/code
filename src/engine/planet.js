// A living planet: surface, cloud and city-light maps are generated once in tiles, then lit per pixel through a scattering atmosphere.
import { THREE, shared, V3, rng } from './core.js';
import { NOISE } from './materials.js';
export const N3 = `float h3(vec3 p){ p=fract(p*.3183099+vec3(.1,.17,.13)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float v3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float f3(vec3 p, int n){ float a=.5,s=0.; for(int i=0;i<n;i++){ s+=a*v3(p); p=mat3(.0,.8,.6,-.8,.36,-.48,-.6,-.48,.64)*p*2.02+1.7; a*=.5; } return s; } float r3(vec3 p, int n){ float a=.5,s=0.,w=1.; for(int i=0;i<n;i++){ float v=1.-abs(v3(p)*2.-1.); v*=v*w; w=clamp(v*1.6,0.,1.); s+=a*v; p=mat3(.0,.8,.6,-.8,.36,-.48,-.6,-.48,.64)*p*2.07+3.1; a*=.5; } return s; }`;
const eq = 'vec3 dirOf(vec2 u){ float a=(u.x-.5)*6.2831853, b=(u.y-.5)*3.1415927; return vec3(cos(b)*cos(a), sin(b), cos(b)*sin(a)); }';
// Render a full-screen shader into an equirect map in tiles, yielding between them so the frame rate survives.
export async function bakeMap(world, w, h, frag, { type = THREE.UnsignedByteType, tiles = [4, 2], u = {}, wrap = true } = {}) {
  const r = shared.renderer,
    k = shared.lq ? 4 : 1,
    rt = new THREE.WebGLRenderTarget(w / k, h / k, {
      type,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
  rt.texture.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  rt.texture.anisotropy = 8;
  const m = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: u,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 vUv; ${NOISE} ${N3} ${eq} ${frag}`,
    }),
    s = new THREE.Scene(),
    q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m),
    cam = new THREE.Camera();
  q.frustumCulled = false;
  s.add(q);
  const W = w / k,
    H = h / k,
    [tx, ty] = tiles;
  rt.texture.generateMipmaps = false;
  for (let j = 0; j < ty; j++)
    for (let i = 0; i < tx; i++) {
      const last = i === tx - 1 && j === ty - 1;
      rt.texture.generateMipmaps = last;
      const pt = r.getRenderTarget();
      rt.scissorTest = true;
      rt.scissor.set((W * i) / tx, (H * j) / ty, W / tx, H / ty);
      r.setRenderTarget(rt);
      r.render(s, cam);
      r.setRenderTarget(pt);
      if (!shared.lq) await new Promise(f => setTimeout(f, 10));
    }
  m.dispose();
  world.disposables.push(rt);
  return rt.texture;
}
export async function planet(world, { dir, deg = 70, seed = 0, tilt = 0.35, spin = 0.0022, order = 50.6, size = 4096, gain = 1 }) {
  const surf = await bakeMap(
    world,
    size,
    size / 2,
    `void main(){ vec3 n = dirOf(vUv), q = n*1.35+${seed.toFixed(2)}; vec3 w = vec3(f3(q*1.7+3.,5),f3(q*1.7+11.,5),f3(q*1.7+23.,5))-.5; float c = f3(q+w*1.15,9) + .10*(f3(q*7.+w*2.,6)-.5); float lat = abs(n.y); float h = c-.515; float rg = r3(q*3.1+w*1.6,9); float land = smoothstep(-.002,.004,h); float el = max(h,0.)*2.2 + land*rg*smoothstep(.0,.09,h)*.36;
      float moist = f3(q*2.3+w*2.+31.,6); float arid = smoothstep(.10,.32,lat)*(1.-smoothstep(.42,.62,lat)); float dry = clamp(arid*1.25+(.5-moist)*2.2,0.,1.); float nz = f3(n*62.,5); vec3 forest = mix(vec3(.020,.048,.016),vec3(.050,.085,.026),nz), sav = mix(vec3(.145,.115,.055),vec3(.205,.160,.085),nz), des = mix(vec3(.34,.235,.135),vec3(.47,.35,.22),nz), tun = vec3(.12,.115,.085)*(.7+.6*nz), rock = vec3(.17,.145,.125)*(.55+.9*nz); vec3 L = mix(forest, sav, smoothstep(.30,.55,dry)); L = mix(L, des, smoothstep(.58,.85,dry)); L = mix(L, tun, smoothstep(.62,.78,lat+.08*(nz-.5))); L = mix(L, rock, smoothstep(.34,.62,el)); float snow = smoothstep(.80,.88,lat+.10*(f3(n*9.+5.,5)-.5)+el*.35); snow = max(snow, smoothstep(.58,.80,el+lat*.22)); L = mix(L, vec3(.78,.82,.87), snow);
      L *= .72+.55*rg; float sh = smoothstep(-.055,.0,h); vec3 sea = mix(vec3(.0055,.018,.052), vec3(.018,.085,.115), sh*sh*(.4+.6*f3(n*30.,4))); float ice = smoothstep(.86,.90,lat+.09*(f3(n*14.,6)-.5)); vec3 col = mix(sea, L, land); col = mix(col, vec3(.72,.78,.84), ice*(1.-land)); gl_FragColor = vec4(sqrt(col), clamp(1.-land-ice,0.,1.)); }`
  );
  const cld = await bakeMap(
    world,
    size,
    size / 2,
    `vec3 rotA(vec3 v, vec3 a, float t){ return v*cos(t)+cross(a,v)*sin(t)+a*dot(a,v)*(1.-cos(t)); }
      void main(){ vec3 n = dirOf(vUv), p = n; for (int i=0;i<9;i++){ float k = float(i); vec3 c = normalize(vec3(sin(k*2.4+${seed.toFixed(1)}), (mod(k,2.)*2.-1.)*(.32+.09*k*.5), cos(k*2.4+${seed.toFixed(1)}))); float d = length(n-c), R = .075+.03*mod(k,3.); p = rotA(p, c, (c.y>0.?1.:-1.)*2.6*exp(-d*d/(R*R))*(1.+.8*exp(-d*d/(R*R*.08)))); } vec3 q = p*vec3(2.1,3.1,2.1)+${(seed + 4).toFixed(2)}; vec3 w = vec3(f3(q*1.1,5),f3(q*1.1+7.,5),f3(q*1.1+17.,5))-.5; vec3 w2 = vec3(f3(q*4.+w*2.,5),f3(q*4.+w*2.+7.,5),0.)-.5; float a = f3(q+w*2.3+w2*.35,9); float itcz = exp(-pow(n.y*7.5+.6*w.x*3.,2.)); float band = .06*cos(n.y*11.)+.10*itcz; float d = smoothstep(.565,.76,a+band); float cu = smoothstep(.56,.76,f3(p*21.+w*4.,7)+.10*itcz+.16*(a-.5))*.62; float ci = smoothstep(.45,.95,f3(q*vec3(1.6,5.,1.6)+w*3.,8))*.35; float den = clamp(max(d*(.35+.95*f3(p*34.+w*3.,6)),cu)+ci*(1.-d),0.,1.);
      vec3 g = n*1.35+${seed.toFixed(2)}; vec3 gw = vec3(f3(g*1.7+3.,5),f3(g*1.7+11.,5),f3(g*1.7+23.,5))-.5; float h = f3(g+gw*1.15,9)+.10*(f3(g*7.+gw*2.,6)-.5)-.515; float coast = smoothstep(.0,.006,h)*smoothstep(.10,.01,h); float pop = smoothstep(.50,.68,f3(n*11.+41.,5)); float city = smoothstep(.70,.84,v3(n*210.)*.6+v3(n*430.)*.5)*pop*smoothstep(0.,.004,h)*(.35+coast)*(1.-smoothstep(.60,.72,abs(n.y))) + smoothstep(.06,.0,abs(v3(n*46.)-.5))*pop*.10*smoothstep(0.,.004,h); gl_FragColor = vec4(den, f3(p*60.+w*4.,5), clamp(city,0.,1.), 1.); }`
  );
  const D = V3(...dir).normalize(),
    sn = Math.sin((deg * Math.PI) / 360),
    mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        ...world.u,
        tS: { value: surf },
        tK: { value: cld },
        uC: { value: D },
        uR: { value: sn },
        uGn: { value: gain },
        uSp: { value: spin },
        uCl: { value: 1 },
      },
      vertexShader:
        'varying vec3 vR; void main(){ vec4 w = modelMatrix*vec4(position,1.); vR = w.xyz; w.xyz += cameraPosition; gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z = gl_Position.w*.999985; }',
      fragmentShader: `varying vec3 vR; uniform sampler2D tS, tK; uniform vec3 uC, uSunDir, uSunE; uniform float uR, uPre, uTime, uGn, uSp, uCl; ${NOISE} ${N3}
    vec2 uvOf(vec3 n, float a){ float ct=${Math.cos(tilt).toFixed(5)}, st=${Math.sin(tilt).toFixed(5)}; n = vec3(n.x*ct+n.y*st, -n.x*st+n.y*ct, n.z); return vec2(atan(n.z,n.x)*.15915494+.5+a, asin(clamp(n.y,-1.,1.))*.31830989+.5); }
    vec4 tx(sampler2D t, vec2 u, vec2 dx, vec2 dy){ return textureGrad(t,u,dx,dy); } vec2 sph(vec3 d, float r){ float b = dot(d,uC), h = b*b-(1.-r*r); if (h < 0.) return vec2(1e9,-1e9); h = sqrt(h); return vec2(b-h,b+h); }
    const vec3 BR = vec3(5.8,13.5,33.1); const float BM = 7.; float dn(vec3 p, float H){ return exp(-max(length(p-uC)/uR-1.,0.)/H); }
    vec3 sunT(vec3 p){ vec3 r = (p-uC)/uR; float h = length(r)-1., mu = dot(normalize(r),uSunDir); float ch = 1./(max(mu,0.)+.15*pow(max(93.885-degrees(acos(clamp(mu,-1.,1.))),.6),-1.253)); float sh = mu < 0. ? smoothstep(-.20,.02,mu) : 1.; return exp(-(BR*exp(-max(h,0.)/.0105)*.0105+BM*1.1*exp(-max(h,0.)/.004)*.004)*min(ch,38.)*1.0)*sh; }
    void main(){ vec3 d = normalize(vR); float Ra = uR*1.032; vec2 a = sph(d,Ra), g = sph(d,uR); if (a.x > 1e8) discard; bool hit = g.x < 1e8; vec3 L = uSunDir; vec3 o = vec3(0.); float al = 0.; float t1 = hit ? g.x : a.y; vec3 T = vec3(1.);
      const int N = 10; float dt = (t1-a.x)/float(N); vec3 S = vec3(0.), od = vec3(0.); float mu = dot(d,L), pr = .0597*(1.+mu*mu), pm = .0796*(1.-.58)/pow(1.+.58-2.*.76*mu*.76,1.5)*1.2; for (int i=0;i<N;i++){ vec3 p = d*(a.x+dt*(float(i)+.5)); float hr = dn(p,.0105), hm = dn(p,.004), ds = dt/uR; vec3 sg = BR*hr+BM*hm; vec3 st = sunT(p); S += exp(-od)*(BR*hr*pr*4.+BM*hm*pm)*st*ds; od += sg*ds; } T = exp(-od);
      if (hit) { vec3 P = d*g.x, n = normalize(P-uC); float sa = uTime*uSp*.05, ca = uTime*uSp*.062; vec2 u = uvOf(n,sa), uc = uvOf(n,ca); vec2 dx = dFdx(u), dy = dFdy(u); if (abs(dx.x) > .5) dx.x -= sign(dx.x); if (abs(dy.x) > .5) dy.x -= sign(dy.x); vec4 s = tx(tS,u,dx,dy); vec3 col = s.rgb*s.rgb; vec3 k = tx(tK,uc,dx,dy).rgb; k.r *= uCl; float nl = dot(n,L); vec3 tl = normalize(L-n*nl); vec2 us = uvOf(normalize(n+tl*.012*(1.-.5*nl)),ca); float csh = tx(tK,us,dx,dy).r; float kd = tx(tK,uvOf(normalize(n+tl*.004),ca),dx,dy).r;
        vec3 st = sunT(P); float li = max(nl,0.); vec3 E = uSunE*st; vec3 sky = uSunE*vec3(.035,.055,.095)*smoothstep(-.12,.4,nl); vec3 c = col*.3183*(E*li*(1.-.62*csh*smoothstep(0.,.2,nl))+sky); vec3 H = normalize(L-d); float nh = max(dot(n,H),0.), rg = .24+.10*v3(n*40.), a2 = rg*rg*rg*rg, dd = nh*nh*(a2-1.)+1.; float F = .02+.98*pow(1.-max(dot(-d,n),0.),5.); c += E*li*s.a*(1.-k.r)*F*a2/(3.14*dd*dd)*.55/max(.2,dot(-d,n));
        float cn = clamp((k.r-kd)*3.2+.05,-.35,.5); vec3 cc = (E*(li*.95+.05*smoothstep(-.08,.1,nl))*(.86+cn)+sky*1.5)*.3183*.82*(.80+.3*k.g); c = mix(c, cc, smoothstep(.02,.92,k.r)); float ni = smoothstep(.02,-.16,nl); c += vec3(1.,.62,.28)*k.b*ni*(1.-.85*k.r)*.085*uGn; o = c*T; al = 1.; } else al = clamp(1.-dot(T,vec3(.33)),0.,1.);
      o += S*uSunE*(hit ? mix(.36,1.,pow(1.-max(dot(-d,normalize(d*g.x-uC)),0.),3.)) : 1.); gl_FragColor = vec4(min(o*uPre*uGn,vec3(60.)), max(al,.0)); }`,
    });
  const dist = 6000,
    s = Math.tan(Math.min(1.45, Math.asin(sn * 1.034) + 0.02)) * dist,
    m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  m.position.copy(D).multiplyScalar(dist);
  m.scale.setScalar(s);
  m.lookAt(0, 0, 0);
  m.frustumCulled = false;
  m.renderOrder = order;
  m.userData = { surf, cloud: cld };
  world.add(m);
  return m;
}
// Star field: real points with a natural brightness distribution, plus a baked Milky Way and emission nebulae.
export async function deepSky(
  world,
  {
    size = 2048,
    stars = 9000,
    band = [0.32, 0.82, 0.47],
    neb = [
      [-0.75, 0.42, -0.5],
      [0.55, 0.55, -0.62],
      [0.2, -0.3, 0.93],
    ],
    gain = 1,
  } = {}
) {
  const bn = V3(...band).normalize(),
    G = v =>
      V3(...v)
        .normalize()
        .toArray()
        .map(x => x.toFixed(4))
        .join(',');
  const map = await bakeMap(
    world,
    size,
    size / 2,
    `void main(){ vec3 d = dirOf(vUv); vec3 bn = vec3(${G(band)}); float b = dot(d,bn); vec3 w = vec3(f3(d*3.1,6),f3(d*3.1+9.,6),f3(d*3.1+19.,6))-.5; float bb = b + w.x*.13; vec3 cdir = normalize(cross(bn, vec3(.3,.1,.95))); float core = pow(max(dot(d,cdir)*.5+.5,0.),6.); float I = exp(-bb*bb*(46.-26.*core))*(.35+1.5*core)*(.45+1.2*f3(d*6.+w*1.5,7)); float dust = smoothstep(.44,.66,f3(d*5.+w*2.6+4.,8)+.16*exp(-b*b*90.)); I *= 1.-.90*dust*exp(-b*b*28.); vec3 c = I*mix(vec3(.62,.72,1.),vec3(1.,.82,.62),clamp(core*1.7+.15,0.,1.))*.052; float gr = pow(h3(floor(d*520.)),26.)*.6+pow(v3(d*300.),9.)*.7; c += c*gr*3.;
      ${neb
        .map(
          (n, i) =>
            `{ vec3 nd = vec3(${G(n)}); float r = length(d-nd); vec3 q = d*${(5.5 + i * 1.3).toFixed(1)}+${(i * 7 + 3).toFixed(1)}; vec3 w1 = vec3(f3(q,6),f3(q+5.,6),f3(q+15.,6))-.5; float f = f3(q*1.4+w1*2.4,9), rd = r3(q*1.9+w1*1.7,8); float env = smoothstep(${(0.62 - i * 0.1).toFixed(2)},.0,r+w1.y*.55); float e1 = env*smoothstep(.38,.80,f)*(.35+1.4*rd), e2 = env*smoothstep(.45,.75,f3(q*1.1+w1*1.6+40.,8))*(.3+rd); float dk = smoothstep(.50,.64,f3(q*2.4+w1*3.+60.,8)); c += (vec3(${
              [
                ['.95,.20,.17', '.10,.46,.52'],
                ['.24,.34,.95', '.80,.22,.42'],
                ['.95,.45,.16', '.16,.36,.62'],
              ][i % 3][0]
            })*e1 + vec3(${
              [
                ['', '.10,.46,.52'],
                ['', '.80,.22,.42'],
                ['', '.16,.36,.62'],
              ][i % 3][1]
            })*e2)*(1.-.85*dk)*.085; }`
        )
        .join('\n')}
      gl_FragColor = vec4(c,1.); }`,
    { type: THREE.HalfFloatType }
  );
  const r = rng(404),
    P = [],
    C = [],
    n = stars,
    u = V3();
  for (let i = 0; i < n; i++) {
    const inB = r() < 0.45;
    if (inB) {
      const a = r() * 6.283,
        t1 = V3(0, 1, 0).cross(bn).normalize(),
        t2 = bn.clone().cross(t1);
      u.copy(t1)
        .multiplyScalar(Math.cos(a))
        .addScaledVector(t2, Math.sin(a))
        .addScaledVector(bn, (r() + r() + r() - 1.5) * 0.28)
        .normalize();
    } else {
      const z = r() * 2 - 1,
        a = r() * 6.283,
        s = Math.sqrt(1 - z * z);
      u.set(Math.cos(a) * s, z, Math.sin(a) * s);
    }
    P.push(u.x, u.y, u.z);
    const m = Math.pow(1 - r() * 0.9995, -0.62) * 0.05,
      t = r(),
      k = t < 0.15 ? [1, 0.72, 0.48] : t < 0.45 ? [1, 0.9, 0.76] : t < 0.75 ? [1, 1, 1] : [0.7, 0.82, 1];
    C.push(k[0] * m, k[1] * m, k[2] * m);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...world.u, uH: { value: 900 } },
    vertexShader:
      'attribute vec3 aC; varying vec3 vC; uniform float uH, uPre; void main(){ gl_Position = projectionMatrix*viewMatrix*vec4(cameraPosition+position*5000.,1.); gl_Position.z = gl_Position.w*.99999; float m = max(aC.r,max(aC.g,aC.b)); float s = clamp(uH/620.*(1.3+sqrt(m)*1.15), 1.6, 7.); gl_PointSize = s; vC = aC*uPre*22./(s*s); }',
    fragmentShader:
      'varying vec3 vC; void main(){ vec2 q = gl_PointCoord*2.-1.; float d = dot(q,q); gl_FragColor = vec4(vC*exp(-d*4.2)*2.2,1.); }',
  });
  const p = new THREE.Points(g, mat);
  p.frustumCulled = false;
  p.renderOrder = 50.2;
  p.matrixAutoUpdate = false;
  world.scene.add(p);
  world.updaters.push(() => {
    mat.uniforms.uH.value = shared.res.y || 900;
  });
  return {
    map,
    glsl: `{ vec2 uvn = vec2(atan(d.z,d.x)*.15915494+.5, asin(clamp(d.y,-1.,1.))*.31830989+.5); vec2 dxn = dFdx(uvn), dyn = dFdy(uvn); if (abs(dxn.x)>.5) dxn.x -= sign(dxn.x); if (abs(dyn.x)>.5) dyn.x -= sign(dyn.x); c += textureGrad(tNeb, uvn, dxn, dyn).rgb*${gain.toFixed(2)}; }`,
    pars: 'uniform sampler2D tNeb;',
  };
}
// Distant spiral galaxies, each a small baked card.
export async function galaxy(world, { dir, deg = 5, seed = 1, incl = 0.45, roll = 0.5, gain = 1, col = [0.75, 0.85, 1] }) {
  const t = await bakeMap(
    world,
    512,
    512,
    `void main(){ vec2 q = vUv*2.-1.; float r = length(q), a = atan(q.y,q.x); float sp = a*2.+log(r+.02)*5.2+${seed.toFixed(1)}; vec3 k = vec3(q*4.,${seed.toFixed(1)}); float n = f3(k*2.2,7), n2 = f3(k*7.+n*2.,6); float arm = pow(.5+.5*cos(sp+(n-.5)*2.4),2.4); float disc = exp(-r*3.9)*smoothstep(1.,.75,r); float dust = smoothstep(.48,.70,n2)*pow(.5+.5*cos(sp+.75+(n-.5)*2.),3.); float cr = exp(-r*r*95.)*2.6+exp(-r*13.)*1.1; vec3 c = vec3(${col.join(',')})*disc*(.16+1.7*arm*(.4+1.1*n))*(1.-.72*dust) + vec3(1.,.80,.55)*cr; c += vec3(1.,.35,.42)*pow(n2,7.)*arm*disc*14.; c += pow(h3(floor(vec3(q*180.,1.))),60.)*disc*3.; gl_FragColor = vec4(c*smoothstep(1.,.85,r),1.); }`,
    { type: THREE.HalfFloatType, tiles: [1, 1], wrap: false }
  );
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...world.u, t: { value: t } },
    vertexShader:
      'varying vec2 q; void main(){ q=uv; vec4 w = modelMatrix*vec4(position,1.); w.xyz += cameraPosition; gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z = gl_Position.w*.99999; }',
    fragmentShader: `varying vec2 q; uniform sampler2D t; uniform float uPre; void main(){ gl_FragColor = vec4(texture2D(t,q).rgb*uPre*${(gain * 0.09).toFixed(3)},1.); }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  m.position.set(
    ...V3(...dir)
      .normalize()
      .multiplyScalar(5000)
      .toArray()
  );
  const s = Math.tan((deg * Math.PI) / 360) * 5000;
  m.lookAt(0, 0, 0);
  m.rotateZ(roll);
  m.scale.set(s, s * incl, 1);
  m.frustumCulled = false;
  m.renderOrder = 50.3;
  world.add(m);
  return m;
}
