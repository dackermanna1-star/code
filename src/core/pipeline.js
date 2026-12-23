// HDR pipeline: MSAA scene -> half-res AO -> eye adaptation -> bloom -> photographic composite. Cascaded, cached sun shadows.
import * as THREE from 'three';
import { G, HASH } from './glsl.js';
import { pass, run, rt } from './passes.js';
export class Pipeline {
  constructor(r, q) {
    this.r = r; this.q = q; this.scale = 1; this.u = { tC: { value: null }, tD: { value: null }, tA: { value: null }, tB: { value: null }, tE: { value: null }, tL: { value: null }, uPx: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2(.05, 9000) }, uTan: { value: new THREE.Vector2() }, uDt: { value: .016 }, uTime: G.uTime, uAO: { value: 1 }, uBias: { value: 0 }, uUnder: G.uUnder, uHeat: { value: 0 }, uBloom: { value: .045 }, uVig: { value: 1 }, uFade: { value: 0 }, uFocus: { value: 0 }, uAperture: { value: 0 }, uHoriz: { value: 0 }, uSharp: { value: .25 }, uSnap: { value: 0 }, uSat: { value: 1 }, uDir: { value: new THREE.Vector2() } };
    const U = 'uniform sampler2D tC,tD,tA,tB,tE,tL;uniform vec2 uPx,uNF,uTan,uDir;uniform float uDt,uTime,uAO,uBias,uUnder,uHeat,uBloom,uVig,uFade,uFocus,uAperture,uHoriz,uSharp,uSnap,uSat;float lz(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}\n';
    this.mAO = pass(HASH + U + /* glsl */`vec3 vp(vec2 u){float z=lz(textureLod(tD,u,0.).r);return vec3((u*2.-1.)*uTan*z,-z);}
void main(){vec3 p=vp(vUv);float z=-p.z;if(z>140.){O=vec4(1.,z,0.,1.);return;}vec2 e=uPx;vec3 r=vp(vUv+vec2(e.x,0.)),l=vp(vUv-vec2(e.x,0.)),t=vp(vUv+vec2(0.,e.y)),b=vp(vUv-vec2(0.,e.y));vec3 dx=abs(r.z-p.z)<abs(l.z-p.z)?r-p:p-l,dy=abs(t.z-p.z)<abs(b.z-p.z)?t-p:p-b;vec3 N=normalize(cross(dx,dy));
 float R=mix(.55,1.6,smoothstep(4.,40.,z));float sr=clamp(R/z/uTan.y*.5,uPx.y*3.,.22);ivec2 ip=ivec2(gl_FragCoord.xy)&3;float j=float((ip.x*4+ip.y*9+((ip.x^ip.y)&1)*8)&15)/16.,k=float((ip.x*7+ip.y*5+3)&15)/16.;float o=0.;const int D=3,S=5;for(int i=0;i<D;i++){float a=(float(i)+j)*3.14159265/float(D);vec2 dir=vec2(cos(a)*uTan.y/uTan.x,sin(a));for(int s=-1;s<2;s+=2){float h=0.;for(int n=0;n<S;n++){float f=(float(n)+.3+k*.7)/float(S);vec2 u=vUv+dir*float(s)*sr*f*f;vec3 q=vp(u)-p;float d=length(q);float c=dot(q,N)/max(d,1e-4)-.085;h=max(h,c*smoothstep(R*1.5,R*.3,d));}o+=h;}}
 float ao=1.-o/float(D*2);O=vec4(pow(clamp(ao,0.,1.),1.55),z,0.,1.);}`, this.u);
    this.mBl = pass(U + `void main(){vec2 p=uPx;vec4 c=textureLod(tA,vUv,0.);float s=0.,w=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec4 q=textureLod(tA,vUv+(vec2(i,j)-1.5)*p,0.);float k=exp(-abs(q.g-c.g)/(c.g*.03+.03));s+=q.r*k;w+=k;}O=vec4(s/w,c.g,0.,1.);}`, this.u);
    this.mLum = pass(U + `void main(){vec3 c=min(textureLod(tC,vUv,0.).rgb,vec3(60.));float l=dot(c,vec3(.2126,.7152,.0722));vec2 q=vUv-vec2(.5,.47);float w=exp(-dot(q,q)*3.2);O=vec4(log(max(l,1e-4))*w,w,0.,1.);}`, this.u);
    this.mAdapt = pass(U + `void main(){vec2 a=textureLod(tL,vec2(.5),8.).rg;float l=exp(a.r/max(a.g,1e-3));float ev=.155/pow(max(l,1e-4),.80);ev=clamp(ev,.16,16.)*exp2(uBias);float p=textureLod(tE,vec2(.5),0.).r;float k=uSnap>.5||p<=0.?1.:1.-exp(-uDt*(ev<p?2.2:1.1));O=vec4(mix(max(p,1e-4),ev,k),l,0.,1.);}`, this.u);
    this.mDown = pass(U + `void main(){vec2 p=uPx;vec3 a=textureLod(tC,vUv,0.).rgb*4.;a+=textureLod(tC,vUv+p*vec2(-1.,-1.),0.).rgb+textureLod(tC,vUv+p*vec2(1.,-1.),0.).rgb+textureLod(tC,vUv+p*vec2(-1.,1.),0.).rgb+textureLod(tC,vUv+p*vec2(1.,1.),0.).rgb;O=vec4(min(a*.125,vec3(120.)),1.);}`, this.u);
    this.mUp = pass(U + `void main(){vec2 p=uPx;vec3 a=vec3(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)a+=textureLod(tB,vUv+p*vec2(i,j),0.).rgb*float((2-abs(i))*(2-abs(j)));O=vec4(a/16.*1.05+textureLod(tC,vUv,0.).rgb,1.);}`, this.u);
    this.mOut = pass(HASH + U + /* glsl */`uniform sampler2D uNoiseT;uniform vec4 uSeaV;
vec3 agx(vec3 v){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);v=A*v;v=clamp(log2(max(v,1e-10)),-12.47393,4.026069);v=(v+12.47393)/16.5;vec3 x2=v*v,x4=x2*x2;v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
 float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.22));v=l+(v-l)*1.0;float l2=dot(v,vec3(.2126,.7152,.0722));v=l2+(v-l2)*1.26*uSat;const mat3 I=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);v=I*v;return pow(clamp(v,0.,1.),vec3(2.2));}
vec3 src(vec2 u){return textureLod(tC,u,0.).rgb;}
void main(){vec2 u=vUv;float z=lz(textureLod(tD,u,0.).r);
 if(uUnder>.5){u+=vec2(sin(u.y*22.+uTime*1.7),cos(u.x*19.+uTime*1.3))*.0016;u=clamp(u,0.,1.);}
 else if(uHeat>0.&&z>45.){float g=smoothstep(45.,260.,z)*uHeat*exp(-pow((u.y-uHoriz)*9.,2.));vec2 w=vec2(texture(uNoiseT,u*vec2(5.,16.)+vec2(0.,-uTime*.16)).g-.5,texture(uNoiseT,u*vec2(7.,13.)+vec2(.3,-uTime*.21)).g-.5);vec2 v=u+w*vec2(.0030,.0052)*g;if(lz(textureLod(tD,v,0.).r)>40.)u=v;}
 vec3 c=src(u);
 if(uAperture>0.){float co=clamp(abs(1./max(z,.05)-1./uFocus)*uAperture,0.,.018);vec3 s=c;float w=1.;for(int i=0;i<40;i++){float f=sqrt((float(i)+.5)/40.),a=float(i)*2.399963;vec2 o=vec2(cos(a)*uTan.y/uTan.x,sin(a))*f*co;vec2 v=u+o;float zz=lz(textureLod(tD,v,0.).r);float cz=clamp(abs(1./max(zz,.05)-1./uFocus)*uAperture,0.,.018);float k=(zz>z||cz>f*co)?1.:.06;s+=src(v)*k;w+=k;}c=s/w;}
 else if(uSharp>0.){vec2 p=1./vec2(textureSize(tC,0));vec3 a=src(u+vec2(p.x,0.)),b=src(u-vec2(p.x,0.)),d=src(u+vec2(0.,p.y)),e=src(u-vec2(0.,p.y));vec3 mn=min(c,min(min(a,b),min(d,e))),mx=max(c,max(max(a,b),max(d,e)));c=clamp(c+(c*4.-a-b-d-e)*uSharp*.5,mn,mx);}
 float ao=mix(1.,textureLod(tA,u,0.).r,uAO*smoothstep(130.,60.,z));float lm=dot(c,vec3(.33));c*=mix(vec3(ao),vec3(1.),clamp(lm*textureLod(tE,vec2(.5),0.).r*.22,0.,.55));
 vec3 bl=textureLod(tB,u,0.).rgb/5.;c=mix(c,bl,uBloom);c*=textureLod(tE,vec2(.5),0.).r;
 vec2 q=vUv-.5;q.x*=uTan.x/uTan.y*.72;float v=1./pow(1.+dot(q,q)*.62*uVig,2.);c*=v;c=agx(c*1.18);
 vec3 s=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));float g=h12(gl_FragCoord.xy+fract(uTime*7.13)*517.)-.5;s+=g*mix(.026,.010,dot(s,vec3(.33)));s*=1.-uFade;O=vec4(s,1.);}`, { ...this.u, uNoiseT: G.uNoise, uSeaV: G.uSea });
    this.lum = rt(256, 256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.e0 = rt(1, 1); this.e1 = rt(1, 1); this.resize(innerWidth, innerHeight);
    // key light cascades
    this.casc = q.casc || [[17, 2048, 1], [62, 2048, 3], [230, 1024, 14]]; this.lights = this.casc.map(([rad, size]) => { const l = new THREE.DirectionalLight(0xffffff, 1); l.castShadow = true; l.shadow.mapSize.set(size, size); const c = l.shadow.camera; c.left = c.bottom = -rad; c.right = c.top = rad; c.near = 1; c.far = 900; l.shadow.bias = -.00012 - rad * .0000035; l.shadow.normalBias = .012 + rad * .0012; l.shadow.radius = rad < 20 ? 1.6 : 1.1; l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; return l; }); this.frame = 0;
  }
  resize(w, h) {
    this.w = w; this.h = h; const s = this.scale, W = Math.max(2, Math.round(w * s)), H = Math.max(2, Math.round(h * s)); if (this.main && this.main.width === W && this.main.height === H) return; this.main?.depthTexture.dispose(); this.main?.dispose(); const d = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); this.main = rt(W, H, { samples: this.q.msaa ?? 4, depthBuffer: true, depthTexture: d });
    this.a0?.dispose(); this.a1?.dispose(); const aw = Math.ceil(W / 2), ah = Math.ceil(H / 2); this.a0 = rt(aw, ah); this.a1 = rt(aw, ah); this.bl?.forEach(b => b.forEach(x => x.dispose())); this.bl = []; let bw = aw, bh = ah; for (let i = 0; i < 6; i++) { this.bl.push([rt(bw, bh), rt(bw, bh)]); bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); }
  }
  shadows(dir, focus, force) { // re-centre each cascade on the viewer, snapped to texels; distant ones refresh rarely
    const f = this.frame, up = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3().crossVectors(up, dir).normalize(), Y = new THREE.Vector3().crossVectors(dir, X); const moved = !this.ld || this.ld.distanceToSquared(dir) > 2e-7; if (moved) this.ld = dir.clone();
    this.lights.forEach((l, i) => { const [rad, size, ev] = this.casc[i]; if (!force && (f + i * 2) % ev) return; const t = 2 * rad / size; const c = focus.clone(); if (i) c.addScaledVector(this.fwd || new THREE.Vector3(), rad * .45); const x = Math.round(c.dot(X) / t) * t, y = Math.round(c.dot(Y) / t) * t, z = c.dot(dir); const p = new THREE.Vector3().addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(dir, z); l.position.copy(p).addScaledVector(dir, 420); l.target.position.copy(p); l.updateMatrixWorld(); l.target.updateMatrixWorld(); l.shadow.needsUpdate = true; });
  }
  render(scene, cam, dt, out = null) {
    const r = this.r, u = this.u; this.frame++; r.setRenderTarget(this.main); r.setClearColor(0, 1); r.clear(); r.render(scene, cam); r.setRenderTarget(null);
    u.uNF.value.set(cam.near, cam.far); const ty = Math.tan(cam.fov * Math.PI / 360) / cam.zoom; u.uTan.value.set(ty * cam.aspect, ty); u.uDt.value = dt; u.tC.value = this.main.texture; u.tD.value = this.main.depthTexture; u.uPx.value.set(1 / this.a0.width, 1 / this.a0.height);
    if (this.q.ao !== false) { run(r, this.mAO, this.a0); u.tA.value = this.a0.texture; run(r, this.mBl, this.a1); u.tA.value = this.a1.texture; }
    run(r, this.mLum, this.lum); u.tL.value = this.lum.texture; u.tE.value = this.e0.texture; run(r, this.mAdapt, this.e1);[this.e0, this.e1] = [this.e1, this.e0]; u.tE.value = this.e0.texture;
    let src = this.main.texture; for (const [a] of this.bl) { u.tC.value = src; u.uPx.value.set(1 / a.width, 1 / a.height); run(r, this.mDown, a); src = a.texture; } u.tB.value = src; for (let i = this.bl.length - 2; i >= 0; i--) { const [a, b] = this.bl[i]; u.tC.value = a.texture; u.uPx.value.set(1 / this.bl[i + 1][0].width, 1 / this.bl[i + 1][0].height); run(r, this.mUp, b); u.tB.value = b.texture; }
    u.tC.value = this.main.texture; run(r, this.mOut, out);
  }
}
