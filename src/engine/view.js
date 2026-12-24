// Frame renderer: recursive doorways into other universes, shadows, and the HDR post chain.
import { THREE, shared, clamp, damp } from './core.js';
const M = THREE.Matrix4,
  _m = new M(),
  _v = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _p4 = new THREE.Vector4();
const fsq = new THREE.BufferGeometry();
fsq.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
fsq.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
class Pass {
  constructor(fs, uniforms, defines) {
    this.u = uniforms;
    this.m = new THREE.ShaderMaterial({
      uniforms,
      defines: defines || {},
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: 'varying vec2 vUv;\n' + fs,
    });
    this.s = new THREE.Scene();
    const q = new THREE.Mesh(fsq, this.m);
    q.frustumCulled = false;
    this.s.add(q);
  }
}
const orth = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  U = v => ({ value: v });

export class View {
  constructor(canvas) {
    const r =
      (this.r =
      shared.renderer =
        new THREE.WebGLRenderer({
          canvas,
          antialias: false,
          alpha: false,
          stencil: false,
          depth: false,
          powerPreference: 'high-performance',
        }));
    r.autoClear = false;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.shadowMap.autoUpdate = false;
    r.toneMapping = THREE.NoToneMapping;
    r.info.autoReset = false;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    shared.aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
    this.gl = r.getContext();
    this.scale = 1;
    this.q = { samples: 4, ao: true, bloom: true, vol: true, maxPixels: 1.75e6, recursion: 2 };
    this.cams = [0, 1, 2, 3].map(() => {
      const c = new THREE.PerspectiveCamera();
      c.matrixAutoUpdate = false;
      c.matrixWorldAutoUpdate = false;
      return c;
    });
    this.dummy = new THREE.WebGLRenderTarget(1, 1);
    this.dcam = new THREE.PerspectiveCamera(1, 1, 0.001, 0.002);
    this.dcam.position.set(0, -9e4, 0);
    this.dcam.updateMatrixWorld();
    this.maskScene = new THREE.Scene();
    this.maskMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: THREE.DoubleSide })
    );
    this.maskMesh.matrixAutoUpdate = false;
    this.maskMesh.frustumCulled = false;
    this.maskScene.add(this.maskMesh);
    this.maskBox = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.maskMesh.material);
    this.maskBox.matrixAutoUpdate = false;
    this.maskBox.frustumCulled = false;
    this.maskScene.add(this.maskBox);
    this.stats = { portals: 0, ms: 16 };
    this.post();
    this.expo = { min: 0.25, max: 4, bias: 1 };
    this.grade = { sat: 1.12, con: 1.12, tint: new THREE.Vector3(1, 1, 1), vig: 0.22, haze: 0 };
  }
  resize(w, h) {
    this.css = [w, h];
    const dpr = Math.min(devicePixelRatio || 1, 2),
      out = Math.min(dpr, Math.sqrt(2.9e6 / (w * h)));
    const k = Math.min(out, Math.sqrt(this.q.maxPixels / (w * h))) * this.scale;
    this.r.setPixelRatio(1);
    this.r.setSize(Math.round(w * out), Math.round(h * out), false);
    const W = Math.max(320, Math.round(w * k)),
      H = Math.max(200, Math.round(h * k));
    if (this.W === W && this.H === H && this.rt?.samples === this.q.samples) return;
    this.W = W;
    this.H = H;
    shared.res.set(W, H);
    this.targets();
  }
  targets() {
    for (const t of this.all || []) {
      t.depthTexture?.dispose();
      t.dispose();
    }
    const { W, H } = this,
      hf = { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter };
    const dt = new THREE.DepthTexture(W, H, THREE.UnsignedInt248Type);
    dt.format = THREE.DepthStencilFormat;
    this.rt = new THREE.WebGLRenderTarget(W, H, {
      ...hf,
      depthBuffer: true,
      stencilBuffer: true,
      samples: this.q.samples,
      depthTexture: dt,
    });
    this.rt.scissorTest = true;
    const mk = (d, o) => new THREE.WebGLRenderTarget(Math.max(1, Math.ceil(W / d)), Math.max(1, Math.ceil(H / d)), { ...hf, ...o });
    this.ldr = mk(1, { type: THREE.UnsignedByteType });
    this.ao = [mk(2, { type: THREE.UnsignedByteType }), mk(2, { type: THREE.UnsignedByteType })];
    this.bl = [2, 4, 8, 16, 32, 64].map(d => mk(d));
    this.blu = [2, 4, 8, 16, 32].map(d => mk(d));
    this.vol = mk(4);
    this.lum0 = new THREE.WebGLRenderTarget(32, 32, hf);
    this.lum =
      this.lum ||
      [0, 1].map(() => {
        const t = new THREE.WebGLRenderTarget(1, 1, { ...hf, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
        return t;
      });
    this.all = [this.rt, this.ldr, ...this.ao, ...this.bl, ...this.blu, this.vol, this.lum0];
  }
  post() {
    const D = `uniform sampler2D tDepth; uniform mat4 uIP; uniform vec2 uPx; float dz(vec2 u){ return texture2D(tDepth,u).x; } vec3 vp(vec2 u){ vec4 p = uIP*vec4(vec3(u,dz(u))*2.-1.,1.); return p.xyz/p.w; }`;
    this.pAO = new Pass(
      `${D} uniform float uR,uF; uniform mat4 uProj; void main(){ float d0=dz(vUv); if(d0>=.99999){ gl_FragColor=vec4(1.); return; } vec3 P=vp(vUv); vec3 dx1=vp(vUv+vec2(uPx.x,0.))-P, dx2=P-vp(vUv-vec2(uPx.x,0.)), dy1=vp(vUv+vec2(0.,uPx.y))-P, dy2=P-vp(vUv-vec2(0.,uPx.y)); vec3 dx=abs(dx1.z)<abs(dx2.z)?dx1:dx2, dy=abs(dy1.z)<abs(dy2.z)?dy1:dy2; vec3 N=normalize(cross(dx,dy)), V=normalize(-P);
      float ign=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))), ig2=fract(ign*7.13+.37); float rad=uR*uProj[1][1]/max(-P.z,.05)*.5; rad=min(rad,.22); if(rad<uPx.y*1.5){ gl_FragColor=vec4(1.); return; } float occ=0.;
      for(int i=0;i<3;i++){ float a=(float(i)+ign)*1.0471975; vec2 dir=vec2(cos(a)*uPx.x/uPx.y,sin(a)); for(int s=-1;s<=1;s+=2){ float h=0.; for(int j=0;j<4;j++){ float t=(float(j)+.35+ig2*.65)/4.; vec3 S=vp(vUv+dir*float(s)*rad*t*t)-P; float l=length(S); float w=1.-smoothstep(uR*.5,uR*1.6,l); h=max(h,(dot(S/max(l,1e-4),N)-.06)*w); } occ+=h; } }
      float ao=1.-occ/6.*1.35; ao=mix(ao,1.,smoothstep(uF*.6,uF,-P.z)); gl_FragColor=vec4(clamp(ao,0.,1.),clamp(-P.z/200.,0.,1.),0.,1.); }`,
      { tDepth: U(null), uIP: U(new M()), uProj: U(new M()), uPx: U(new THREE.Vector2()), uR: U(0.7), uF: U(60) }
    );
    this.pBlur = new Pass(
      `uniform sampler2D t; uniform vec2 uD; void main(){ vec2 c=texture2D(t,vUv).xy; float s=c.x, w=1.; for(int i=1;i<=3;i++) for(int k=-1;k<=1;k+=2){ vec2 q=texture2D(t,vUv+uD*float(i*k)).xy; float ww=exp(-abs(q.y-c.y)*900./(.02+c.y*18.))*(1.-float(i)*.2); s+=q.x*ww; w+=ww; } gl_FragColor=vec4(s/w,c.y,0.,1.); }`,
      { t: U(null), uD: U(new THREE.Vector2()) }
    );
    this.pDown = new Pass(
      `uniform sampler2D t; uniform vec2 uPx; uniform float uFirst; vec3 S(vec2 o){ vec3 c=min(texture2D(t,vUv+o*uPx).rgb,vec3(40.)); return uFirst>.5 ? c/(1.+max(c.r,max(c.g,c.b))*.35) : c; } void main(){ vec3 c=S(vec2(0.))*.25; c+=(S(vec2(-1.,-1.))+S(vec2(1.,-1.))+S(vec2(-1.,1.))+S(vec2(1.,1.)))*.125; c+=(S(vec2(2.,0.))+S(vec2(-2.,0.))+S(vec2(0.,2.))+S(vec2(0.,-2.)))*.0625; gl_FragColor=vec4(max(c,0.),1.); }`,
      { t: U(null), uPx: U(new THREE.Vector2()), uFirst: U(0) }
    );
    this.pUp = new Pass(
      `uniform sampler2D t,tB; uniform vec2 uPx; uniform float uK; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=(texture2D(t,vUv+uPx*vec2(1.,0.)).rgb+texture2D(t,vUv-uPx*vec2(1.,0.)).rgb+texture2D(t,vUv+uPx*vec2(0.,1.)).rgb+texture2D(t,vUv-uPx*vec2(0.,1.)).rgb)*2.; c+=texture2D(t,vUv+uPx).rgb+texture2D(t,vUv-uPx).rgb+texture2D(t,vUv+uPx*vec2(1.,-1.)).rgb+texture2D(t,vUv+uPx*vec2(-1.,1.)).rgb; gl_FragColor=vec4(texture2D(tB,vUv).rgb+c/16.*uK,1.); }`,
      { t: U(null), tB: U(null), uPx: U(new THREE.Vector2()), uK: U(1) }
    );
    this.pLum = new Pass(
      `uniform sampler2D t; void main(){ float s=0.; for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec3 c=texture2D(t,vUv+(vec2(x,y)-1.5)/128.).rgb; s+=log(max(dot(min(c,vec3(30.)),vec3(.2126,.7152,.0722)),1e-4)); } vec2 q=vUv*2.-1.; gl_FragColor=vec4(s/16., exp(-dot(q*vec2(.9,1.1),q*vec2(.9,1.1))*1.3),0.,1.); }`,
      { t: U(null) }
    );
    this.pAdapt = new Pass(
      `uniform sampler2D t,tP; uniform float uK,uReset,uShift; void main(){ float s=0.,w=0.; for(int y=0;y<16;y++) for(int x=0;x<16;x++){ vec2 q=texture2D(t,(vec2(x,y)+.5)/16.).xy; s+=q.x*q.y; w+=q.y; } float l=s/max(w,1e-4), p=texture2D(tP,vec2(.5)).x+uShift; gl_FragColor=vec4(uReset>.5?l:mix(p,l,uK),0.,0.,1.); }`,
      { t: U(null), tP: U(null), uK: U(0.1), uReset: U(1), uShift: U(0) }
    );
    this.pVol = new Pass(
      `${D} uniform mat4 uCW,uSM; uniform sampler2D uShadow; uniform vec3 uSunV,uCol; uniform float uDen,uMax,uG,uT,uFl; ${THREE.ShaderChunk.packing} void main(){ vec3 P=vp(vUv); float L=min(length(P),uMax); vec3 d=normalize(P), o=uCW[3].xyz, w=normalize((uCW*vec4(d,0.)).xyz); float ign=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); float s=0.; for(int i=0;i<20;i++){ float t=(float(i)+ign)/20.; t*=t; float dt=2.*sqrt(t)/20.*L; vec3 p=o+w*t*L; vec4 c=uSM*vec4(p,1.); c.xyz/=c.w; float v=1.; if(all(lessThan(abs(c.xyz-.5),vec3(.5)))) v=step(c.z-.002, unpackRGBAToDepth(texture2D(uShadow,c.xy))); float n=1.+uFl*sin(p.x*1.7+uT)*sin(p.z*1.9-uT*.7)*sin(p.y*1.3+uT*.4); s+=v*dt*n; } float mu=dot(w,uSunV), g=uG; float ph=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.0796; gl_FragColor=vec4(uCol*s*uDen*ph,1.); }`,
      {
        tDepth: U(null),
        uIP: U(new M()),
        uPx: U(new THREE.Vector2()),
        uCW: U(new M()),
        uSM: U(new M()),
        uShadow: U(null),
        uSunV: U(new THREE.Vector3()),
        uCol: U(new THREE.Vector3()),
        uDen: U(0.02),
        uMax: U(40),
        uG: U(0.6),
        uT: shared.time,
        uFl: U(0.25),
      }
    );
    this.pComp = new Pass(
      `uniform sampler2D t,tAO,tBloom,tLum,tVol,tDirt; uniform vec4 uE,uGr; uniform vec3 uTint,uOver; uniform float uAO,uBl,uT,uUW,uVolK; uniform vec3 uHz; uniform vec2 uRes;
      vec3 agx(vec3 c){ const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104); c=A*c; c=clamp(log2(max(c,1e-10)),-12.47393,4.026069); c=(c+12.47393)/(4.026069+12.47393); vec3 x2=c*c,x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232; float l=dot(c,vec3(.2126,.7152,.0722)); c=pow(max(c,0.),vec3(uGr.y)); c=l+(c-l)*uGr.x; const mat3 B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); return clamp(B*c,0.,1.); }
      float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec2 uv=vUv; if(uUW>.0) uv+=vec2(sin(uv.y*17.+uT*1.3),cos(uv.x*15.+uT*1.1))*.0022*uUW; if(uHz.x>0.){ float hz=(uv.y-.5)*uHz.z-uHz.y; float k=smoothstep(.10,.0,abs(hz+.012))*uHz.x; uv.x+=sin(hz*620.+uT*5.+sin(uv.x*40.+uT*1.7)*2.)*.0011*k; uv.y+=sin(hz*430.-uT*7.+uv.x*60.)*.0014*k; } vec2 q=uv*2.-1.; vec3 c=texture2D(t,uv).rgb; float ao=texture2D(tAO,uv).x; float l=dot(c,vec3(.2126,.7152,.0722)), ex=clamp(uE.x*.18/exp(texture2D(tLum,vec2(.5)).x), uE.y, uE.z); c*=mix(1.,mix(ao,1.,smoothstep(.35,1.4,l*ex)*.6),uAO); c+=texture2D(tVol,uv).rgb*uVolK; vec3 b=texture2D(tBloom,uv).rgb; c=mix(c,b,uBl); c*=ex*uE.w; c*=uTint; float v=dot(q*vec2(.8,.75),q*vec2(.8,.75)); c*=1.-uGr.z*v*v*1.4; c=agx(c); c=pow(c,vec3(2.2)); c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); c+=(hs(gl_FragCoord.xy+fract(uT)*61.)-.5)*(.014-.007*dot(c,vec3(.33))); gl_FragColor=vec4(mix(c,uOver,uGr.w),1.); }`,
      {
        t: U(null),
        tAO: U(null),
        tBloom: U(null),
        tLum: U(null),
        tVol: U(null),
        uE: U(new THREE.Vector4(1, 0.2, 4, 1)),
        uGr: U(new THREE.Vector4(1.12, 1.1, 0.2, 0)),
        uTint: U(new THREE.Vector3(1, 1, 1)),
        uOver: U(new THREE.Vector3()),
        uAO: U(1),
        uBl: U(0.045),
        uT: shared.time,
        uUW: U(0),
        uHz: U(new THREE.Vector3()),
        uVolK: U(1),
        uRes: U(shared.res),
      }
    );
    this.pOut = new Pass(
      `uniform sampler2D t; uniform vec2 uPx; uniform float uS; void main(){ vec3 c=texture2D(t,vUv).rgb, n=texture2D(t,vUv+vec2(0.,uPx.y)).rgb, s=texture2D(t,vUv-vec2(0.,uPx.y)).rgb, e=texture2D(t,vUv+vec2(uPx.x,0.)).rgb, w=texture2D(t,vUv-vec2(uPx.x,0.)).rgb; vec3 mn=min(c,min(min(n,s),min(e,w))), mx=max(c,max(max(n,s),max(e,w))); vec3 a=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-3),0.,1.))*-uS; gl_FragColor=vec4(clamp((c+(n+s+e+w)*a)/(1.+4.*a),0.,1.),1.); }`,
      { t: U(null), uPx: U(new THREE.Vector2()), uS: U(0.13) }
    );
  }
  run(pass, target) {
    this.r.setRenderTarget(target);
    this.r.render(pass.s, orth);
  }

  // --- doorways ------------------------------------------------------------------------------------------
  // Each side of a doorway is {mat, inv, w, h, dir, open, world, other}. Door space: portal plane z=0, viewer on z*dir > 0.
  bounds(side, cam, rect) {
    // conservative screen rectangle of the opening
    _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(side.mat);
    let x0 = 1,
      y0 = 1,
      x1 = -1,
      y1 = -1,
      near = false;
    for (let i = 0; i < 4; i++) {
      _p4.set((i & 1 ? 0.5 : -0.5) * side.w, i & 2 ? side.h : 0, 0, 1).applyMatrix4(_m);
      if (_p4.w < 0.12) {
        near = true;
        continue;
      }
      const x = _p4.x / _p4.w,
        y = _p4.y / _p4.w;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    if (near) return rect;
    const X0 = Math.max(rect[0], Math.floor((x0 * 0.5 + 0.5) * this.W) - 2),
      Y0 = Math.max(rect[1], Math.floor((y0 * 0.5 + 0.5) * this.H) - 2),
      X1 = Math.min(rect[2], Math.ceil((x1 * 0.5 + 0.5) * this.W) + 2),
      Y1 = Math.min(rect[3], Math.ceil((y1 * 0.5 + 0.5) * this.H) + 2);
    return X1 > X0 && Y1 > Y0 ? [X0, Y0, X1, Y1] : null;
  }
  visiblePortals(world, cam, rect, depth, from) {
    const list = [];
    _v.setFromMatrixPosition(cam.matrixWorld);
    for (const s of world.portals) {
      if (s === from || s.open <= 0.004 || !s.other?.world?.ready) continue;
      const q = _w.copy(_v).applyMatrix4(s.inv),
        z = q.z * s.dir;
      if (z <= -0.0001) continue;
      const dist = Math.max(0, q.length());
      if (dist > (depth ? 14 : 60)) continue;
      if (world.portalVisible && !world.portalVisible(s, _v)) continue;
      const b = this.bounds(s, cam, rect);
      if (!b) continue;
      list.push({ s, b, dist, z });
    }
    if (world.mirrors && depth === 0)
      for (const s of world.mirrors) {
        const z = _w.copy(_v).applyMatrix4(s.inv).z;
        if (z < 0.02 || _w.length() > 9 || !world.portalVisible(s)) continue;
        const b = this.bounds(s, cam, rect);
        if (b) list.push({ s, b, dist: _w.length(), z });
      }
    list.sort((a, b) => a.dist - b.dist);
    return list.slice(0, depth === 0 ? 3 : depth === 1 ? 1 : 0).reverse();
  }
  oblique(cam, side) {
    // clip everything between the virtual camera and the doorway
    const P = cam.projectionMatrix,
      n = _v.set(0, 0, -side.dir).transformDirection(side.mat),
      o = _w.setFromMatrixPosition(side.mat),
      vm = cam.matrixWorldInverse;
    const pc = o.clone().applyMatrix4(vm),
      nc = n.clone().transformDirection(vm);
    const w = -pc.dot(nc) - 0.004;
    if (-w < cam.near * 1.02 && w > -cam.near * 1.02) return;
    const e = P.elements,
      qx = (Math.sign(nc.x) + e[8]) / e[0],
      qy = (Math.sign(nc.y) + e[9]) / e[5],
      qw = (1 + e[10]) / e[14],
      k = 2 / (nc.x * qx + nc.y * qy - nc.z + w * qw);
    e[2] = nc.x * k;
    e[6] = nc.y * k;
    e[10] = nc.z * k + 1;
    e[14] = w * k;
    cam.projectionMatrixInverse.copy(P).invert();
  }
  pre(from, to) {
    return Math.pow(to.E0 / from.E0, 0.62);
  }
  crossed(from, to) {
    this.pAdapt.u.uShift.value -= Math.log(this.pre(from, to));
  }
  setRect(b) {
    this.rt.scissor.set(b[0], b[1], b[2] - b[0], b[3] - b[1]);
    this.r.setRenderTarget(this.rt);
  }
  maskFor(side, z) {
    const m = this.maskMesh,
      b = this.maskBox;
    m.matrix
      .copy(side.mat)
      .multiply(_m.makeTranslation(0, side.h / 2, 0))
      .scale(_w.set(side.w, side.h, 1));
    m.matrixWorld.copy(m.matrix);
    b.visible = z < 0.4 && !side.mirror;
    if (b.visible) {
      b.matrix
        .copy(side.mat)
        .multiply(_m.makeTranslation(0, side.h / 2, -side.dir * 0.2))
        .scale(_w.set(side.w, side.h, 0.4));
      b.matrixWorld.copy(b.matrix);
    }
  }
  flip(on) {
    // seen in a mirror every triangle winds the other way
    const gl = this.gl;
    if (!this.front) {
      const f = gl.frontFace.bind(gl);
      let last = gl.CCW;
      gl.frontFace = m => {
        last = m;
        f(this.mirrored ? (m === gl.CW ? gl.CCW : gl.CW) : m);
      };
      this.front = () => gl.frontFace(last);
      last = gl.getParameter(gl.FRONT_FACE);
    }
    this.mirrored = on;
    this.front();
  }
  draw(world, cam, rect, depth, from, ref) {
    world.prepare?.(cam, depth);
    const r = this.r,
      gl = this.gl,
      st = r.state.buffers.stencil,
      list = this.visiblePortals(world, cam, rect, depth, from);
    const masks = [];
    let i = 0;
    for (const { s, b, z } of list) {
      i++;
      const my = depth === 0 ? i << 4 : ref + 1,
        d = s.other,
        c = this.cams[depth + 1];
      this.setRect(b);
      st.setLocked(false);
      gl.enable(gl.STENCIL_TEST);
      gl.stencilMask(255);
      if (depth === 0) {
        gl.stencilFunc(gl.ALWAYS, my, 255);
        gl.stencilOp(gl.KEEP, gl.REPLACE, gl.REPLACE);
      } else {
        gl.stencilFunc(gl.EQUAL, ref, 255);
        gl.stencilOp(gl.KEEP, gl.INCR, gl.INCR);
      }
      st.setLocked(true);
      this.maskFor(s, z);
      r.render(this.maskScene, cam);
      c.near = d.world.near;
      c.far = d.world.far;
      c.fov = cam.fov;
      c.aspect = cam.aspect;
      c.updateProjectionMatrix();
      if (s.mirror) c.matrixWorld.copy(s.reflect).multiply(cam.matrixWorld);
      else c.matrixWorld.copy(d.mat).multiply(s.inv).multiply(cam.matrixWorld);
      c.matrix.copy(c.matrixWorld);
      c.matrixWorld.decompose(c.position, c.quaternion, c.scale);
      c.matrixWorldInverse.copy(c.matrixWorld).invert();
      this.oblique(c, { mat: d.mat, dir: s.mirror ? -s.dir : s.dir });
      c.userData.plane = d;
      gl.stencilFunc(gl.EQUAL, my, depth === 0 ? 0xf0 : 255);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
      this.stats.portals++;
      d.world.seen = true;
      if (s.mirror) this.flip(!this.mirrored);
      this.draw(d.world, c, b, depth + 1, d, my);
      if (s.mirror) this.flip(!this.mirrored);
      this.setRect(b);
      st.setLocked(true);
      r.clear(false, true, false);
      masks.push([s, z]);
      if (depth === 0) {
        st.setLocked(false);
        gl.disable(gl.STENCIL_TEST);
      } else gl.stencilFunc(gl.EQUAL, ref & 0xf0, 0xf0);
    }
    if (depth === 0) {
      st.setLocked(false);
      gl.disable(gl.STENCIL_TEST);
    }
    this.setRect(rect);
    for (const [s, z] of masks) world.showMask(s, z);
    world.beforeRender?.(cam, depth);
    world.u.uPre.value = depth ? this.pre(this.root, world) : 1;
    r.render(world.scene, cam);
    world.hideMasks();
    world.afterRender?.(cam);
  }
  shadows(worlds, eye) {
    // cached: re-rendered only when the viewer has moved or something nearby changed
    for (const w of worlds)
      if (w.ready) {
        const L = w.updateShadow(eye.get(w));
        for (const l of L) {
          this.r.setRenderTarget(this.dummy);
          l.shadow.needsUpdate = true;
          this.r.shadowMap.needsUpdate = true;
          w.shadowPass?.(true, l);
          this.r.render(w.scene, this.dcam);
          w.shadowPass?.(false, l);
        }
        if (L.length) w.shadowDone();
      }
  }
  render(world, cam, dt, eye, live) {
    const r = this.r;
    this.root = world;
    r.info.reset();
    this.stats.portals = 0;
    this.shadows(live, eye);
    this.rt.deferResolve = true;
    const full = [0, 0, this.W, this.H];
    this.setRect(full);
    r.state.buffers.stencil.setLocked(false);
    this.gl.stencilMask(255);
    r.setClearColor(0, 1);
    r.clear(true, true, true);
    this.draw(world, cam, full, 0, null, 0);
    this.rt.deferResolve = false;
    this.setRect(full);
    this.maskScene.visible = false;
    r.render(this.maskScene, cam);
    this.maskScene.visible = true;
    this.stats.calls = r.info.render.calls;
    this.stats.tris = r.info.render.triangles;
    this.finish(world, cam, dt);
  }
  finish(world, cam, dt) {
    const { r, W, H } = this,
      col = this.rt.texture,
      dep = this.rt.depthTexture;
    if (this.q.ao) {
      const u = this.pAO.u;
      u.tDepth.value = dep;
      u.uIP.value.copy(cam.projectionMatrixInverse);
      u.uProj.value.copy(cam.projectionMatrix);
      u.uPx.value.set(1 / W, 1 / H);
      u.uR.value = world.aoRadius ?? 0.7;
      this.run(this.pAO, this.ao[0]);
      for (const [a, b, x, y] of [
        [0, 1, 2 / W, 0],
        [1, 0, 0, 2 / H],
      ]) {
        this.pBlur.u.t.value = this.ao[a].texture;
        this.pBlur.u.uD.value.set(x, y);
        this.run(this.pBlur, this.ao[b]);
      }
    }
    if (this.q.bloom) {
      let src = col,
        sw = W,
        sh = H;
      this.bl.forEach((t, i) => {
        const u = this.pDown.u;
        u.t.value = src;
        u.uPx.value.set(1 / sw, 1 / sh);
        u.uFirst.value = i ? 0 : 1;
        this.run(this.pDown, t);
        src = t.texture;
        sw = t.width;
        sh = t.height;
      });
      let up = this.bl[5];
      for (let i = 4; i >= 0; i--) {
        const u = this.pUp.u;
        u.t.value = up.texture;
        u.tB.value = this.bl[i].texture;
        u.uPx.value.set(1 / up.width, 1 / up.height);
        u.uK.value = 1;
        this.run(this.pUp, this.blu[i]);
        up = this.blu[i];
      }
    }
    this.pLum.u.t.value = this.bl[1].texture;
    this.run(this.pLum, this.lum0);
    const a = this.pAdapt.u;
    a.t.value = this.lum0.texture;
    a.tP.value = this.lum[0].texture;
    a.uK.value = 1 - Math.exp(-dt * 2.2);
    this.run(this.pAdapt, this.lum[1]);
    this.lum.reverse();
    a.uReset.value = 0;
    a.uShift.value = 0;
    const vol = this.q.vol && world.vol,
      L = world.sun,
      u = this.pComp.u;
    if (vol && L?.shadow?.map) {
      const v = this.pVol.u;
      v.tDepth.value = dep;
      v.uIP.value.copy(cam.projectionMatrixInverse);
      v.uCW.value.copy(cam.matrixWorld);
      v.uSM.value.copy(L.shadow.matrix);
      v.uShadow.value = L.shadow.map.texture;
      v.uSunV.value.copy(world.u.uSunDir.value);
      v.uCol.value.set(...vol.col);
      v.uDen.value = vol.den;
      v.uMax.value = vol.max;
      v.uG.value = vol.g ?? 0.6;
      this.run(this.pVol, this.vol);
    }
    const k = 1 - Math.exp(-dt * 2.5),
      e = this.expo,
      g = this.grade,
      we = world.expo,
      wg = world.grade;
    if (this.snap) {
      Object.assign(e, we);
      Object.assign(g, wg, { tint: g.tint.clone().fromArray(wg.tint) });
      this.snap = false;
    }
    for (const n of ['min', 'max', 'bias']) e[n] += (we[n] - e[n]) * k;
    for (const n of ['sat', 'con', 'vig']) g[n] += (wg[n] - g[n]) * k;
    g.tint.lerp(_v.fromArray(wg.tint), k);
    u.t.value = col;
    u.tAO.value = this.ao[0].texture;
    u.tBloom.value = this.blu[0].texture;
    u.tVol.value = this.vol.texture;
    u.uVolK.value = vol ? 1 : 0;
    u.tLum.value = this.lum[0].texture;
    u.uE.value.set(e.bias, e.min, e.max, 1);
    u.uGr.value.set(g.sat, g.con, g.vig, this.fade || 0);
    u.uTint.value.copy(g.tint);
    u.uAO.value = this.q.ao ? (world.aoK ?? 0.9) : 0;
    u.uBl.value = this.q.bloom ? (world.bloom ?? 0.04) : 0;
    u.uUW.value = world.underwater || 0;
    {
      const M = cam.matrixWorld.elements,
        pit = Math.asin(Math.max(-1, Math.min(1, -M[9])));
      u.uHz.value.set(world.haze || 0, Math.tan(-pit), 2 * Math.tan(((cam.fov || 66) * Math.PI) / 360));
    }
    this.run(this.pComp, this.ldr);
    this.pOut.u.t.value = this.ldr.texture;
    this.pOut.u.uPx.value.set(1 / W, 1 / H);
    this.run(this.pOut, null);
  }
}
