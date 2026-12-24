// Quadtree (CDLOD) terrain with GPU geomorphing; identical height function on CPU for collision.
import * as THREE from 'three';
import { mat, loadBitmap, stream, Q, meanOf } from '../core/materials.js';
import { G } from '../core/glsl.js';
import { pass, run, rt } from '../core/passes.js';
export const PAD = { x0: -62, x1: 64, z0: -58, z1: 27, y: -.2 };
const HOLES = [[-16.4, 14.4, 13.6, 27.4], [23.4, 34.6, -5, 4]]; const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const LAYERS = ['sand_ripple', 'sand', 'rock', 'rock2', 'mud', 'snow', 'gravel', 'meadow', 'lawn', 'forest', 'pebbles', 'bark'];
export const T = { uH: { value: null }, uHx: { value: new THREE.Vector4() }, tTN: { value: null }, tTM: { value: null }, tLA: { value: null }, tLN: { value: null }, tTS: { value: null }, uPoolExt: { value: 0 }, uGrassFar: { value: 1 } };
const HGLSL = /* glsl */`
uniform sampler2D uH;uniform vec4 uHx;uniform float uPoolExt; // ext, n, -, -
float hmap(vec2 p){vec2 u=(p+uHx.x)/(2.*uHx.x)*uHx.y-.5;vec2 i=floor(u),f=u-i;vec2 f2=f*f,f3=f2*f;vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3;vec2 g0=w0+w1,g1=w2+w3;vec2 a=(i-.5+w1/g0+.0)/uHx.y,b=(i+1.5+w3/g1)/uHx.y;return (textureLod(uH,vec2(a.x,a.y),0.).r*g0.x+textureLod(uH,vec2(b.x,a.y),0.).r*g1.x)*g0.y+(textureLod(uH,vec2(a.x,b.y),0.).r*g0.x+textureLod(uH,vec2(b.x,b.y),0.).r*g1.x)*g1.y;}
float terrH(vec2 p){float h=hmap(p);vec2 c=vec2(${(PAD.x0 + PAD.x1) / 2}.,${(PAD.z0 + PAD.z1) / 2}),e=vec2(${(PAD.x1 - PAD.x0) / 2}.,${(PAD.z1 - PAD.z0) / 2});vec2 d=abs(p-c)-e;float s=p.y>${PAD.z1}.?smoothstep(.2,1.4,max(d.y,0.)):0.;float o=length(max(d,0.));float w=p.y>${PAD.z1}.&&abs(p.x-c.x)<e.x+2.?s:smoothstep(0.,14.,o);h=mix(${PAD.y},h,w);
 ${HOLES.map(q => `if(p.x>${q[0]}&&p.x<${q[1]}&&p.y>${q[2].toFixed(1)}&&p.y<${q[3].toFixed(1)})h=-4.;`).join('')}
 {vec2 q=(p-vec2(30.,-37.))/vec2(10.5,7.5);float a=atan(q.y,q.x);float k=length(q)*(1.+.10*sin(a*3.+1.)+.06*sin(a*5.));h-=1.35*smoothstep(1.,.45,k);}
 if(uPoolExt>.5&&abs(p.x+1.)<17.5&&p.y>27.&&p.y<27.+uPoolExt)h=min(h,-3.4);return h;}
`;
export class Terrain {
  static async load(base) {
    const t = new Terrain(); const [meta, hb, m1, m2] = await Promise.all([fetch(base + 'assets/terrain/terrain.json').then(r => r.json()), ...['height', 'mask', 'mask2'].map(n => loadBitmap(base + `assets/terrain/${n}.webp`))]);
    const px = (b, w = b.width) => { const c = new OffscreenCanvas(w, w), g = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); g.drawImage(b, 0, 0, w, w); return g.getImageData(0, 0, w, w).data; };
    const n = t.n = meta.n, ext = t.ext = meta.ext, d = px(hb), k = (meta.max - meta.min) / 65535, H = t.H = new Float32Array(n * n); for (let i = 0; i < n * n; i++)H[i] = (d[i * 4] * 256 + d[i * 4 + 1]) * k + meta.min;
    const p2 = px(m2, n), p1 = px(m1), N = new Uint8Array(n * n * 4), cell = 2 * ext / n; for (let j = 0; j < n; j++)for (let i = 0; i < n; i++) { const a = H[j * n + Math.max(0, i - 1)], b = H[j * n + Math.min(n - 1, i + 1)], c = H[Math.max(0, j - 1) * n + i], e = H[Math.min(n - 1, j + 1) * n + i]; const x = (a - b) / (2 * cell), z = (c - e) / (2 * cell), l = 1 / Math.sqrt(1 + x * x + z * z), q = (j * n + i) * 4; N[q] = (x * l * .5 + .5) * 255; N[q + 1] = (z * l * .5 + .5) * 255; N[q + 2] = d[q + 2]; N[q + 3] = p2[q]; }
    const m = p1.length / 4, s = Math.sqrt(m), M = new Uint8Array(m * 4), p3 = px(m2); for (let i = 0; i < m; i++) { M[i * 4] = p1[i * 4]; M[i * 4 + 1] = p1[i * 4 + 1]; M[i * 4 + 2] = p1[i * 4 + 2]; M[i * 4 + 3] = p3[i * 4 + 1]; } t.mask = M; t.maskN = s; t.path = meta.path;
    const tx = (a, w, f, ty, mip) => { const x = new THREE.DataTexture(a, w, w, f, ty); x.magFilter = THREE.LinearFilter; x.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; x.generateMipmaps = !!mip; x.needsUpdate = true; return x; };
    T.uH.value = tx(H, n, THREE.RedFormat, THREE.FloatType); T.uHx.value.set(ext, n, 0, 0); T.tTN.value = tx(N, n, THREE.RGBAFormat, THREE.UnsignedByteType, true); T.tTM.value = tx(M, s, THREE.RGBAFormat, THREE.UnsignedByteType, true); return t;
  }
  async layers(r, base) {
    const S = Math.min(1024, Q.tex), gl = r.getContext(), mk = c => { const a = new THREE.DataArrayTexture(null, S, S, LAYERS.length); a.format = THREE.RGBAFormat; a.type = THREE.UnsignedByteType; a.wrapS = a.wrapT = THREE.RepeatWrapping; a.minFilter = THREE.LinearMipmapLinearFilter; a.magFilter = THREE.LinearFilter; a.generateMipmaps = true; a.anisotropy = Math.min(8, Q.aniso * 2); if (c) a.colorSpace = THREE.SRGBColorSpace; a.source.dataReady = false; a.needsUpdate = true; r.initTexture(a); return a; };
    const A = mk(true), N = mk(false); T.tLA.value = A; T.tLN.value = N;
    const up = (tx, l, b) => { r.state.reset(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, r.properties.get(tx).__webglTexture); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); };
    await Promise.all(LAYERS.flatMap((n, l) => [loadBitmap(base + `assets/tex/${n}_d.webp`, S).then(b => up(A, l, b)), loadBitmap(base + `assets/tex/${n}_n.jpg`, S).then(b => up(N, l, b))]));
    for (const x of [A, N]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, r.properties.get(x).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } r.resetState();
    this.sh = rt(512, 512); T.tTS.value = this.sh.texture; this.mSh = pass(`${HGLSL}uniform vec3 uSunDir;void main(){vec2 p=(vUv*2.-1.)*uHx.x;float h=hmap(p)+3.;vec3 s=uSunDir;if(s.y<-.02){O=vec4(0.);return;}vec2 d=normalize(s.xz+1e-5);float k=max(s.y,.0)/max(length(s.xz),1e-4),v=1.;float t=14.;for(int i=0;i<56;i++){float q=hmap(p+d*t);float c=(h+k*t-q)/t;v=min(v,.5+c*26.);if(h+k*t>1150.)break;t*=1.105;}O=vec4(smoothstep(0.,1.,v));}`, { ...T, uSunDir: G.uSunDir });
  }
  shadow(r) { run(r, this.mSh, this.sh); }
  raw(x, z) { const n = this.n, u = (x + this.ext) / (2 * this.ext) * n - .5, v = (z + this.ext) / (2 * this.ext) * n - .5; const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j; const w = q => { const a = 1 - q; return [a * a * a / 6, (4 - 6 * q * q + 3 * q * q * q) / 6, (4 - 6 * a * a + 3 * a * a * a) / 6, q * q * q / 6]; }; const wx = w(f), wz = w(g); let s = 0; for (let b = 0; b < 4; b++) { const J = Math.min(n - 1, Math.max(0, j + b - 1)) * n; let q = 0; for (let a = 0; a < 4; a++)q += wx[a] * this.H[J + Math.min(n - 1, Math.max(0, i + a - 1))]; s += q * wz[b]; } return s; }
  h(x, z) { const h = this.raw(x, z), cx = (PAD.x0 + PAD.x1) / 2, cz = (PAD.z0 + PAD.z1) / 2, dx = Math.abs(x - cx) - (PAD.x1 - PAD.x0) / 2, dz = Math.abs(z - cz) - (PAD.z1 - PAD.z0) / 2; const w = z > PAD.z1 && dx < 2 ? ss(.2, 1.4, Math.max(dz, 0)) : ss(0, 14, Math.hypot(Math.max(dx, 0), Math.max(dz, 0))); let y = PAD.y + (h - PAD.y) * w; for (const q of HOLES) if (x > q[0] && x < q[1] && z > q[2] && z < q[3]) y = -4; { const qx = (x - 30) / 10.5, qz = (z + 37) / 7.5, a = Math.atan2(qz, qx), k = Math.hypot(qx, qz) * (1 + .10 * Math.sin(a * 3 + 1) + .06 * Math.sin(a * 5)); y -= 1.35 * ss(0, 1, (1 - k) / .55); } const e = T.uPoolExt.value; if (e > .5 && Math.abs(x + 1) < 17.5 && z > 27 && z < 27 + e) y = Math.min(y, -3.4); return y; }
  normal(x, z, e = 1) { const a = this.h(x - e, z) - this.h(x + e, z), b = this.h(x, z - e) - this.h(x, z + e), l = Math.hypot(a, 2 * e, b); return [a / l, 2 * e / l, b / l]; }
  maskAt(x, z, c) { const n = this.maskN, i = Math.floor((x + this.ext) / (2 * this.ext) * n), j = Math.floor((z + this.ext) / (2 * this.ext) * n); return i < 0 || j < 0 || i >= n || j >= n ? 0 : this.mask[(j * n + i) * 4 + c] / 255; }
  build(q) {
    const N = 32, g = new THREE.InstancedBufferGeometry(), P = [], I = []; for (let j = 0; j <= N; j++)for (let i = 0; i <= N; i++)P.push(i / N, 0, j / N); for (let j = 0; j < N; j++)for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; (i + j) & 1 ? I.push(a, c, b, b, c, d) : I.push(a, c, d, a, d, b); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); g.setIndex(I); this.max = 1200; this.inst = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.inst.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aN', this.inst); this.g = g; this.k = q.terrainK || 2.3;
    const m = mat({ wet: true, puddle: .1, nolocal: false, uniforms: T, defines: { EXTRA_SHADOW: 'texture(tTS,(vWP.xz/uHx.x)*.5+.5).r', TERRAIN: 1 }, hooks: {
      key: 'terrain', vpars: `attribute vec4 aN;${HGLSL}`, vert: /* glsl */`{float sz=aN.z,lv=aN.w;vec2 g=position.xz*${N}.;vec2 w=aN.xy+position.xz*sz;float d=length(vec3(w.x,0.,w.y)-vec3(cameraPosition.x,0.,cameraPosition.z));float R=${(16 * this.k).toFixed(2)}*exp2(lv);float m=clamp((d-R*.72)/(R*.24),0.,1.);vec2 fr=fract(g*.5)*2.;w-=fr*m*sz/${N}.;transformed=vec3(w.x,terrH(w),w.y);}`,
      fpars: /* glsl */`uniform sampler2D tTN,tTM,tTS;uniform mediump sampler2DArray tLA,tLN;uniform vec4 uHx;vec3 tN;float tR;vec4 gW;
void lay(float l,vec2 u,float w,inout vec3 c,inout vec3 n,inout float r){if(w<.01)return;vec3 a=texture(tLA,vec3(u,l)).rgb,p=texture(tLN,vec3(u,l)).rgb;c+=a*w;n+=vec3(p.xy*2.-1.,0.)*w;r+=p.z*w;}
void lay2(float l,vec2 u,float w,float mixv,inout vec3 c,inout vec3 n,inout float r){if(w<.01)return;vec2 v=mat2(.788,.616,-.616,.788)*u*.37+.43;vec3 a=texture(tLA,vec3(u,l)).rgb,p=texture(tLN,vec3(u,l)).rgb,a2=texture(tLA,vec3(v,l)).rgb,p2=texture(tLN,vec3(v,l)).rgb;c+=mix(a,a2,mixv)*w;n+=vec3(mix(p.xy,p2.xy,mixv)*2.-1.,0.)*w;r+=mix(p.z,p2.z,mixv)*w;}`,
      color: /* glsl */`{vec2 P=vWP.xz,ut=P/uHx.x*.5+.5;vec4 nA=texture(tTN,ut),mk=texture(tTM,ut);float dist=length(cameraPosition-vWP);vec3 N=vec3(nA.x*2.-1.,0.,nA.y*2.-1.);N.y=sqrt(max(.02,1.-dot(N.xz,N.xz)));
 vec2 pc=abs(P-vec2(${(PAD.x0 + PAD.x1) / 2}.,${(PAD.z0 + PAD.z1) / 2}))-vec2(${(PAD.x1 - PAD.x0) / 2}.,${(PAD.z1 - PAD.z0) / 2});float pad=smoothstep(1.5,-1.,max(pc.x,pc.y)+3.*(texture(uNoise,P*.05).g-.5));N=normalize(mix(N,vec3(0.,1.,0.),pad));
 float n1=texture(uNoise,P*.0043).r,n2=texture(uNoise,P*.031).g,n3=texture(uNoise,P*.17).g;float slope=1.-N.y;
 float rk=clamp(mk.r*1.25*smoothstep(.02,.16,slope+(n2-.5)*.16)+smoothstep(.22,.40,slope+(n2-.5)*.1)*step(.02,mk.r),0.,1.)*(1.-pad);
 float sn=smoothstep(470.,640.,vWP.y+(n1-.5)*340.+(n2-.5)*150.)*smoothstep(.60,.40,slope+(n3-.5)*.12);
 float veg=mk.b*smoothstep(.42,.2,slope+(n2-.5)*.2)*smoothstep(.25,.6,mk.b+n2*.55-.1)*(1.-sn);float mud=mk.g*(1.-pad);float pth=nA.w*(1.-pad);
 float grav=smoothstep(.57,.76,n1*.6+n2*.4+mk.r*.35)*(1.-mk.r*.3)*smoothstep(.12,.03,slope)*.85;
 vec3 c=vec3(0.),n=vec3(0.);float r=0.;float far=smoothstep(25.,140.,dist);
 float wr=rk*(1.-sn)*(1.-veg*.7),ws=sn,wv=veg*(1.-sn),wm=mud*(1.-wr),wl=pad,wp=pth*(1.-ws),wsd=max(0.,1.-wr-ws-wv-wm-wl);wsd*=1.-wp*.9;
 // sand: wind ripples + grains + macro tone
 float rf=smoothstep(170.,30.,dist);vec2 wd=vec2(P.x*.58+P.y*.81,-P.x*.81+P.y*.58);{vec3 sc=vec3(0.),snm=vec3(0.);float sr=0.;lay2(1.,P*.42,1.-rf*.55*(1.-grav),.35,sc,snm,sr);lay2(0.,wd.yx*.115,rf*.55*(1.-grav),.25,sc,snm,sr);snm*=mix(1.25,.5,far);float gl2=dot(sc,vec3(.3,.6,.1));sc=mix(vec3(.60,.415,.255),vec3(.70,.52,.345),smoothstep(.35,.65,n1))*(.52+gl2*1.25);
  if(grav>.02){vec3 gc=vec3(0.),gn=vec3(0.);float gr=0.;lay2(6.,P*.31,1.,.4,gc,gn,gr);float gw=clamp(grav*1.2-.1+(gr-.6)*.4,0.,1.);gc=mix(vec3(dot(gc,vec3(.35,.5,.15))),gc,.42)*vec3(1.32,1.12,.92)*1.25;sc=mix(sc,gc,gw*.85);snm=mix(snm,gn,gw);sr=mix(sr,gr,gw);}
  c+=sc*wsd;n+=snm*wsd;r+=max(sr,.62)*wsd;}
 if(wr>.01){vec3 bw=pow(abs(N),vec3(3.));bw/=bw.x+bw.y+bw.z;vec3 rc=vec3(0.),rn=vec3(0.);float rr=0.;float s=.075;vec2 ux=vec2(vWP.z,-vWP.y)*s,uz=vec2(vWP.x,-vWP.y)*s;vec3 cx=vec3(0.),nx=vec3(0.),cz=vec3(0.),nz=vec3(0.),cy=vec3(0.),ny=vec3(0.);float q=0.;lay2(2.,ux,1.,.55,cx,nx,q);rr+=q*bw.x;q=0.;lay2(2.,uz,1.,.55,cz,nz,q);rr+=q*bw.z;q=0.;lay2(3.,P*.09,1.,.4,cy,ny,q);rr+=q*bw.y;rc=cx*bw.x+cz*bw.z+cy*bw.y;rn=vec3(nz.x*bw.z+ny.x*bw.y,-(nx.y*bw.x+nz.y*bw.z)*.0,nx.x*bw.x+ny.y*bw.y);
  float st=texture(uNoise,vec2(vWP.y*.011+n1*.35,.2+n1*.1)).r;float al=smoothstep(180.,520.,vWP.y);vec3 warm=mix(vec3(.86,.62,.46),vec3(1.12,.80,.60),smoothstep(.35,.65,st)),cool=mix(vec3(.62,.60,.60),vec3(.98,.93,.88),smoothstep(.3,.7,st));float lum=dot(rc,vec3(.33));rc=mix(rc,vec3(lum)*1.35,.45*al+.18)*mix(warm,cool,al)*1.55;c+=rc*wr;n+=vec3(rn.x,rn.z,0.)*wr*1.6;r+=max(rr,.55)*wr;}
 if(wv>.01){vec3 vc=vec3(0.),vn=vec3(0.);float vr=0.;lay2(7.,P*.05,1.,.5,vc,vn,vr);vc*=mix(vec3(.72,.86,.52),vec3(1.0,.96,.62),n2);c+=vc*wv;n+=vn*wv;r+=max(vr,.7)*wv;}
 if(wm>.01)lay2(4.,P*.21,wm,.3,c,n,r);if(ws>.01){vec3 s2=vec3(0.);lay2(5.,P*.11,ws,.5,s2,n,r);c+=s2*vec3(1.05,1.08,1.14)*1.1;}if(wl>.01){vec3 lc=vec3(0.);lay2(8.,P*.38,wl,.4,lc,n,r);c+=lc*vec3(.62,.80,.42)*mix(.8,1.1,n2);}if(wp>.02){vec3 q=vec3(0.),qn=vec3(0.);float qr=0.;lay2(6.,P*.42,1.,.3,q,qn,qr);c=mix(c,q*vec3(1.1,.95,.8)*1.2,wp*.8);n=mix(n,qn,wp*.8);}
 float cav=mix(.62,1.06,smoothstep(.45,.85,nA.z));c*=cav;diffuseColor.rgb=c;tR=r;n*=mix(1.15,.55,smoothstep(20.,400.,dist));tN=normalize(N+vec3(n.x,0.,n.y)*(1.-smoothstep(500.,2600.,dist)*.7));
 // shoreline: sand darkens where waves have washed
 if(uSea.w>.5||uSea.x>-60.){float wet=smoothstep(1.4,.1,vWP.y-uSea.x);diffuseColor.rgb*=mix(1.,.55,wet);tR=mix(tR,.35,wet*.7);}gW=vec4(wl,wr,wsd,ws);}`,
      normal: 'normal=normalize((viewMatrix*vec4(tN,0.)).xyz);roughnessFactor=tR;' }, });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 50; return this.mesh;
  }
  select(cam, fx, fz, cosHalf) { // visible-wedge nodes first, everything else after (used by probes / wide views)
    const A = [], B = [], x0 = cam.x, z0 = cam.z, K = 16 * this.k, all = cosHalf <= -1; const rec = (x, z, s, l) => { const cx = Math.max(x, Math.min(x0, x + s)), cz = Math.max(z, Math.min(z0, z + s)), d = Math.hypot(cx - x0, cz - z0); if (l > 0 && d < K * Math.pow(2, l - 1) * .96) { const h = s / 2; rec(x, z, h, l - 1); rec(x + h, z, h, l - 1); rec(x, z + h, h, l - 1); rec(x + h, z + h, h, l - 1); return; } const mx = x + s / 2 - x0, mz = z + s / 2 - z0, r = s * .72, dd = Math.hypot(mx, mz); let vis = all || dd < r + 6; if (!vis) { const c = (mx * fx + mz * fz) / dd; vis = Math.acos(Math.max(-1, Math.min(1, c))) < Math.acos(cosHalf) + Math.asin(Math.min(1, r / dd)); } (vis ? A : B).push(x, z, s, l); };
    const R = 8192; rec(-R / 2, -R / 2, R, 9); const a = this.inst.array; let k = 0; for (const v of A) if (k < this.max * 4) a[k++] = v; this.nv = k / 4; for (const v of B) if (k < this.max * 4) a[k++] = v; this.na = k / 4; this.inst.needsUpdate = true; this.g.instanceCount = this.nv;
  }
}
export { HGLSL };
