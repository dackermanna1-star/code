// Explosions. One detonation is a chain of things with their own clocks: light, a pressure front, a fireball that rolls over into
// soot, a skirt of dust along the ground, burning fragments that trail smoke, and whatever the ground was made of coming down again.
import * as THREE from 'three'
import {U,GLSL_WORLD,NOH} from '../engine/shared.js'
import {patch} from '../engine/materials.js'
import {Geo} from '../world/geo.js'
import {Pool} from '../world/props.js'
import {lump,SPR} from './fx.js'
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),cl=(x,a,b)=>x<a?a:x>b?b:x,A=()=>rnd(6.283),W=[1,1,1]
const SK=48
export class Blast{
  constructor(G){this.G=G;const sc=G.gfx.scene,T=G.town;this.tr=[];this.brands=[];this.shocks=[];this.glow=[];this.sk=[];this.gl=0;this.ad=0;this.wh=0;G.gfx.flashC.setRGB(1.1,.92,.70)
    // ---- dust driven along the ground: three thin sheets one above the other, stopped by walls
    const g=this.g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,0,1,1,0,1,1,0,-1,-1,0,-1]),3));g.setIndex([0,1,2,0,2,3]);this.At=['aA','aB','aC'].map(k=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(SK*4),4);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);return a})
    const m=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
      vertexShader:GLSL_WORLD+/*glsl*/`attribute vec4 aA,aB,aC;varying vec2 vP;varying vec3 vW;flat varying vec4 vA,vB,vC;void main(){vA=aA;vB=aB;vC=aC;vP=position.xz;vW=aA.xyz+position*aA.w;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
      // aA centre,half size | aB age 0..1,seed,layer,front 0..1 | aC colour,strength
      fragmentShader:GLSL_WORLD+/*glsl*/`varying vec2 vP;varying vec3 vW;flat varying vec4 vA,vB,vC;void main(){float r=length(vP),f=vB.w;if(r>f*1.02)discard;vec2 dir=vP/max(r,1e-3);
        float st=texture2D(uNoise,dir*.37+vB.y).r*.6+texture2D(uNoise,dir*1.15-vB.y).b*.4;float e=r/max(f*(.70+.42*st),1e-3);if(e>1.)discard;
        vec2 q=vP*vA.w;float n=texture2D(uNoise,dir*(r/(.25+f))*.62+vB.y*1.7).r*.55+texture2D(uNoise,q*.21-dir*vB.x*.35+vB.y).b*.45;
        float ring=smoothstep(1.,.74,e)*mix(1.,smoothstep(.10,.80,e),smoothstep(0.,.30,vB.x))*(1.-.35*vB.x);float a=smoothstep(.08,.55,n*.9+ring*.75-.62-vB.x*.55*(.6+.8*st))*vC.w*smoothstep(1.,.55,vB.x);if(a<.006)discard;
        // a wall between here and the blast keeps it out
        vec2 b=vA.xz-vW.xz;for(int i=0;i<7;i++){vec4 o=textureLod(uOcc,wuv(vW.xz+b*(float(i)+.5)/7.),0.);if(o.r*8.>vW.y+.6&&o.b<.5)a*=.25;}
        vec2 lu=wuv(vW.xz);vec4 l0=textureLod(uLF0,lu,0.),l1=textureLod(uLF1,lu,0.);vec3 L=uSkyCol*2.4*(1.+uLightning*10.);if(l1.w>1e-5)L+=l0.rgb*(1.-smoothstep(l0.w/l1.w+.1,l0.w/l1.w+1.4,vW.y))*(.15+.34*n);L=L/(1.+.18*max(L.r,max(L.g,L.b)));gl_FragColor=vec4(vC.rgb*L*(.45+1.1*n)*a,a);}`})
    const M=this.mesh=new THREE.Mesh(g,m);M.frustumCulled=false;M.renderOrder=18;g.instanceCount=0;sc.add(M)
    // ---- what the ground is made of, in pieces that stay where they fall
    const mk=(n,f)=>{const o=new Geo();f(o);const geo=o.mesh(T.mPlain).geometry;geo.deleteAttribute('aHouse');const p=new Pool(sc,geo,T.mPlain,n);p.im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3).fill(1),3);p.im.instanceColor.setUsage(THREE.DynamicDrawUsage);return p}
    const slab=(lay,edge,h)=>o=>{const P=[[-.20,-.03],[-.09,-.15],[.05,-.10],[.21,-.06],[.13,.05],[.03,.16],[-.11,.10]],a=P.map((p,i)=>[p[0],h*(1+.25*Math.sin(i*2.3)),p[1]]),b=P.map((p,i)=>[p[0]*(.86+.1*Math.sin(i*3.1)),-h,p[1]*(.88+.1*Math.cos(i*2.1))]),n=P.length;for(let i=1;i<n-1;i++){o.tri(a[0],a[i+1],a[i],lay,W,[a[0],a[i+1],a[i]].flatMap(p=>[p[0]*.6,p[2]*.6]));o.tri(b[0],b[i],b[i+1],'dirt',[.7,.66,.6],[b[0],b[i],b[i+1]].flatMap(p=>[p[0]*.8,p[2]*.8]))}for(let i=0;i<n;i++){const j=(i+1)%n;o.quad(b[j],b[i],a[i],a[j],'dirt',edge)}}
    this.tar=mk(420,slab('road',[.42,.42,.44],.034));this.con=mk(380,slab('sidewalk',[1.5,1.6,1.75],.036))
    this.clod=new Pool(sc,lump(.085,2),patch(new THREE.MeshStandardMaterial({color:0x6a4a30,roughness:.97}),{key:'clod',fragSurface:'{float n=texture2D(uNoise,vWP.xz*5.+vWP.y*4.).b;diffuseColor.rgb*=.35+1.1*n;}'}),520)}
  // a piece of the street, thrown
  piece(k,x,y,z,vx,vy,vz,s,big){const F=this.G.fx,P=this[k],A_=this.G.audio;const b=F.body(P,x,y,z,vx,vy,vz,k==='clod'?{hx:.075*s,hy:.045*s,hz:.075*s,m:.5*s,sx:s,e:.05,mu:.95,wall:false}:{hx:.14*s,hy:.032*s,hz:.12*s,m:2.4*s*s,sx:s*rnd(.6,1.25),sy:s*rnd(.6,1.5),sz:s*rnd(.45,1.25),e:.14,mu:.8,wall:!!big&&s>1,hit:(b,v)=>{if(!b.sn&&v>2.2&&s>.7){b.sn=1;A_?.play('impact_concrete',b.x,b.y,b.z,{vol:cl(v*.06*s,.1,.6),rate:rnd(.6,.9)});if(v>4)F.puff(b.x,b.y,b.z,0,1,0,[.36,.34,.31],1,.8)}}});if(P.im.instanceColor&&k!=='clod'){const q=rnd(.45,1.1);P.im.instanceColor.array.set([q,q,q],b.i*3);P.im.instanceColor.needsUpdate=true}return b}
  // a burning fragment on its own path
  streak(x,y,z,a,s,u,o={}){if(this.tr.length>70)return;this.tr.push({x,y,z,vx:Math.cos(a)*s,vy:u,vz:Math.sin(a)*s,t:0,d:0,s:1,hot:1,...o})}
  boom(x,y,z,R=4,big=0){const G=this.G,F=G.fx,T=G.town,D=G.destroy,S=G.gfx.scars,lf=G.gfx.lf,k=R/4.3,q=Math.sqrt(k),g=G.groundAt(x,z),h=Math.max(0,y-g),s=T.surfAt(x,z),water=s===7,inn=s===3||s===4||s===5||s===8,hard=s===1||s===2?1:0,f=cl(1.25-h*.55,0,1),wind=U.uWind.value.x,near=Math.abs(x-G.view.x)<G.view.rx+R*1.6&&Math.abs(z-G.view.z)<G.view.rz+R*1.8
    const dc=inn?[.44,.41,.37]:hard?[.40,.375,.34]:[.175,.125,.082]
    // ---- the ground
    if(!water){const rc=f>.35?R*(big?.235:.19)*f*(hard?.92:inn?.8:1.08):0;S.mark(x,z,{r:rc,D:cl(rc*.42+.04,0,.64),hard,crack:hard?R*(big?.72:.60)*f:0,char:[R*(big?.70:.72)*(inn?.8:1),.40+.60*f],ej:[inn?rc*2.2:R*(big?.92:.80)*Math.max(.4,f),(hard?.92:1)*f]});if(rc)D.T.rubOn&&T.heap(x,z,rc*1.2,-.8)
      if(near){const n=f*(hard?10+big*18:4)|0,kd=s===2?'con':'tar';if(hard)for(let i=0;i<n;i++){const a=A(),v=rnd(1.2,6.2)*q,e=Math.pow(rnd(),1.6);this.piece(kd,x+Math.cos(a)*rc*.7,g+.12,z+Math.sin(a)*rc*.7,Math.cos(a)*v,rnd(2.6,8.4)*q,Math.sin(a)*v,.45+e*1.35,big)}
        const c=f*(inn?0:hard?6+big*12:20+big*24)|0;for(let i=0;i<c;i++){const a=A(),v=rnd(.8,6)*q;this.piece('clod',x+Math.cos(a)*rc*.5,g+.1,z+Math.sin(a)*rc*.5,Math.cos(a)*v,rnd(3,9.5)*q,Math.sin(a)*v,.4+Math.pow(rnd(),2)*1.5)}
        // the lip: broken slabs heaved up around the hole
        if(hard&&rc>.3)for(let i=0,m=7+big*7;i<m;i++){const a=(i+rnd(.8))/m*6.283,d=rc*rnd(1.0,1.22),sz=rnd(.7,1.5)*Math.min(1.5,.75+rc*.45);this.piece(kd,x+Math.cos(a)*d,g+.16,z+Math.sin(a)*d,Math.cos(a)*rnd(.2,.8),rnd(.4,1.2),Math.sin(a)*rnd(.2,.8),sz)}
        if(inn)for(let i=0;i<8+big*8;i++){const a=A(),v=rnd(1,6)*q;F.body(F.planks,x,g+.15,z,Math.cos(a)*v,rnd(2.5,7),Math.sin(a)*v,{hx:.2,hy:.012,hz:.05,m:.8,sx:rnd(.2,.65),sy:.8,sz:rnd(.5,1.1),wall:false})}}}
    // ---- light and pressure
    lf.flash(x,y+2,z,1,.88,.70,620*k*(1+big*.8),R*6.5,.09);this.glow.push({t:0,T:big?1.5:.75,i:170*k*(1+big*.5),l:lf.add({x,y:y+1.5,z,r:1,g:.52,b:.17,i:0,range:R*4.4,dyn:true})})
    const dist=Math.hypot(x-G.cam.x,z-G.cam.z),pw=cl(1.28-dist/(19+big*12),0,1)*(big?1.1:.80);if(near||pw>.1){this.wh=Math.max(this.wh,pw*(G.cfg.flash??1));this.ad=Math.max(this.ad,pw);this.shocks.push({x,z,t:0,k:q*(1+big*.35)});if(this.shocks.length>3)this.shocks.shift();if(pw>.45)G.hitstop(.03+.035*big)}
    G.shake(R*(.15+big*.05),x,z);G.jolt?.(x,z,q*(1+big*.5)*pw);const a_=G.audio;a_?.boom(x,y,z,k,big)
    if(water){for(let i=0;i<90;i++){const a=A(),v=Math.pow(rnd(),.7)*3.4*q;F.add(x,0,z,Math.cos(a)*v,rnd(5,13)*q,Math.sin(a)*v,{size:rnd(.03,.09),stretch:.03,life:2,grav:9.8,tile:6,lit:2,col:[.6,.8,.9],a:.7})}for(let i=0;i<16;i++)F.add(x,.2,z,rnd(-1.4,1.4),rnd(4,9),rnd(-1.4,1.4),{size:.5,grow:1.2,life:rnd(.8,1.5),drag:1.4,grav:5,tile:5,lit:1.5,col:[.6,.72,.78],a:.5});return}
    // smoke marks and shrapnel on whatever is still standing
    G.after(.14,()=>{for(let i=0;i<16;i++){const a=(i+rnd(.6))/16*6.283,dx=Math.cos(a),dz=Math.sin(a),r=G.phys.ray(x,1.1,z,dx,0,dz,R*.95,b=>b.shot&&b.mat!=='glass'&&b.mat!=='plant');if(!r||Math.abs(r.ny||0)>.5)continue;const u=1-r.t/(R*.95),X=x+dx*r.t+r.nx*.012,Z=z+dz*r.t+r.nz*.012;if(r.b.y1>1.4&&u>.25)F.decal(X,cl(y+rnd(.1,.9),.5,1.9),Z,r.nx,0,r.nz,(.5+u*1.1)*Math.min(1.3,k),13,2,r.b.house??NOH,.35+u*.6);for(let j=0;j<3;j++){const c=rnd(-.7,.7);F.decal(X-r.nz*c,rnd(.3,Math.min(2.1,r.b.y1)),Z+r.nx*c,r.nx,0,r.nz,rnd(.02,.055),15,1,r.b.house??NOH,1)}}})
    // ---- fire and soot, as volumes that fill space
    const V=(dx,dy,dz,r,d,a,life,o)=>D.cloud(x+dx,y+dy,z+dz,r,d,a,life,{in:60,sd:rnd(40)|0,...o});const H=1.62+big*.10
    V(0,.55*k,0,R*(.60+big*.03),3.6,.055,2.5+big*1.4,{H,tau:.30+big*.24,g:12-big*3,vy:3.4+big*.9,dr:1.7,roll:1.5});if(!big)for(let i=0;i<2;i++){const a=A();V(Math.cos(a)*R*.16,rnd(.1,.5),Math.sin(a)*R*.16,R*rnd(.30,.42),3.4,.05,rnd(1.6,2.4),{H:H*.92,tau:rnd(.24,.34),g:11,vx:Math.cos(a)*3.8,vz:Math.sin(a)*3.8,vy:rnd(1.4,3),dr:2.4,roll:1.7})}else for(let i=0;i<3;i++){const a=i*2.1+rnd(.7);V(Math.cos(a)*R*.22,rnd(.2,.8),Math.sin(a)*R*.22,R*rnd(.34,.44),3.4,.05,rnd(2,3),{H:H*.95,tau:rnd(.36,.52),g:8,vx:Math.cos(a)*3.6,vz:Math.sin(a)*3.6,vy:rnd(1.4,3.2),dr:2,roll:1.8})}
    G.after(.20+big*.15,()=>{D.cloud(x,y+1.5*k,z,R*(.70+big*.10),1.5,.075,8+big*8,{vy:1.15+big*.3,dr:.25,vx:wind*.35,g:1.5});if(big)D.cloud(x+rnd(-1,1),y+.8,z+rnd(-1,1),R*.75,.55,.16,9,{vy:.35,vx:wind*.25,g:1.1})});G.after(.05,()=>D.cloud(x,g+.7,z,R*(.85+big*.12),.40,hard||inn?.50:.24,3.4+big*3,{vy:.12,vx:wind*.2,g:4}));D.smolder(x,g+.1,z,10+big*14,.55+big*.45)
    if(near)G.after(.10,()=>{for(let i=0;i<5+big*7;i++){const a=A(),d=R*rnd(.22,.52);G.ground.ignite(x+Math.cos(a)*d,z+Math.sin(a)*d,.6)}})
    if(!near)return
    // ---- the skirt
    for(let i=0;i<3;i++)this.sk.push({x,y:g+.10+i*.34*q,z,H:R*(big?2.15:2.05)*(1-i*.11),t:0,T:(big?3.3:2.4)*(1-i*.12),s:rnd(20),i,c:dc.map(v=>v*rnd(.92,1.08)),a:[.78,.52,.34][i]*(inn?.8:1),v:i?4.4:5.2});while(this.sk.length>SK)this.sk.shift()
    // ---- sparks, tongues, rays
    F.add(x,y+.5,z,0,0,0,{size:R*.62,life:.075,tile:0,col:[60,45,30],a:.95,fade:1});for(let i=0;i<2;i++)F.add(x,y+.5,z,0,0,0,{size:R*rnd(.62,.95),life:.055,tile:i?3:12,col:[42,29,16],a:.9,fade:0});F.add(x,y+.8,z,0,0,0,{size:R*1.7,life:.26,tile:0,col:[2.6,1.15,.36],a:.6})
    for(let i=0,n=26+big*22;i<n;i++){const a=A(),e=Math.asin(rnd(.02,.95)),v=rnd(20,46)*q,c=Math.cos(e)*v;F.add(x,y+.25,z,Math.cos(a)*c,Math.sin(e)*v*.8,Math.sin(a)*c,{size:rnd(.03,.07)*q,stretch:rnd(.030,.055),life:rnd(.08,.20),drag:6,tile:4,col:[34,17,5.5],fade:1})}
    for(let i=0,n=18+big*16;i<n;i++){const a=A(),v=rnd(4,13)*k,u=rnd();F.add(x+Math.cos(a)*.3*k,y+.2,z+Math.sin(a)*.3*k,Math.cos(a)*v,rnd(1,9)*k*u,Math.sin(a)*v,{size:R*rnd(.05,.10),grow:R*rnd(.35,.75),life:rnd(.14,.34),drag:6,tile:rnd()<.5?7:8,col:[15,6.2,1.5],a:.66,spin:rnd(-3,3)})}
    G.after(.07,()=>{for(let i=0,n=12+big*12;i<n;i++){const a=A(),v=rnd(.8,4.4)*k,d=rnd(.3,1)*k;F.add(x+Math.cos(a)*d,y+rnd(.2,1.4)*k,z+Math.sin(a)*d,Math.cos(a)*v,rnd(1.4,5)*k,Math.sin(a)*v,{size:R*rnd(.07,.13),grow:R*rnd(.10,.24),life:rnd(.3,.75)*(1+big*.4),drag:2.6,tile:rnd()<.5?7:8,col:[7.5,2.3,.36],a:.6,spin:rnd(-1.6,1.6),fade:2})}})
    G.after(.12,()=>{for(let i=0,n=14+big*14;i<n;i++){const a=A(),v=rnd(.6,4.2)*k,d=rnd(.3,1.1)*k,c=rnd(.022,.060);F.add(x+Math.cos(a)*d,y+rnd(.3,1.8)*k,z+Math.sin(a)*d,Math.cos(a)*v,rnd(1.4,4.6)*k,Math.sin(a)*v,{size:R*rnd(.09,.17),grow:R*rnd(.09,.18),life:rnd(1.8,4.6)*(1+big*.5),drag:1.4,tile:1+(i&1),lit:.9,col:[c*1.06,c,c*.95],a:rnd(.45,.70),spin:rnd(-.6,.6),fade:2})}})
    for(let i=0,n=54+big*76;i<n;i++){const a=A(),v=Math.pow(rnd(),.7)*17*q;F.add(x,y+.3,z,Math.cos(a)*v,rnd(2,14)*q,Math.sin(a)*v,{size:rnd(.012,.030),stretch:rnd(.018,.040),life:rnd(.5,2.4),grav:8,drag:.55,tile:4,col:rnd()<.3?[22,12,4]:[13,4.4,.9]})}
    // earth and grit going up in jets, which is what a ground burst looks like
    for(let i=0,n=(inn?6:15)+big*12;i<n;i++){const a=(i+rnd(.9))/n*6.283,v=rnd(3.5,9.5)*q,u=rnd(3,11)*q;for(let j=0;j<5;j++){const w=.45+j*.15+rnd(.1);F.add(x+Math.cos(a)*.2*k,g+.2,z+Math.sin(a)*.2*k,Math.cos(a)*v*w,u*w,Math.sin(a)*v*w,{size:(.10+.05*j)*q,grow:rnd(.30,.62)*q,life:rnd(.55,1.25),drag:1.9,grav:5.5,tile:j&1?14:2,lit:1,col:dc.map(c=>c*(hard?.55:.75)),a:.62,spin:rnd(-1,1),fade:3})}}
    for(let i=0,n=40+big*40;i<n;i++){const a=A(),v=rnd(1,9)*q;F.add(x,g+.15,z,Math.cos(a)*v,rnd(3,12)*q,Math.sin(a)*v,{size:rnd(.012,.045),stretch:.010,life:rnd(.9,2),grav:9.8,tile:11,lit:1,col:dc.map(v=>v*.55),spin:rnd(-9,9),fade:0,cb:()=>{}})}
    for(let i=0,n=8+big*14;i<n;i++)this.streak(x,y+.3,z,(i+rnd(.9))/n*6.283,rnd(5,12.5)*q,rnd(4,10.5)*q,{s:rnd(.7,1.3)*q,hot:rnd()<.55?1:.35,brand:!water&&rnd()<(big?.55:.38)})
    F.chips(F.bits,x,g+.2,z,0,1,0,9,.7)}
  // light fuel burning by itself on the ground for a while
  brand(x,z,t,s){if(this.brands.length>40)return;this.brands.push({x,z,y:this.G.groundAt(x,z),t,T:t,s,sd:rnd(9)});this.G.gfx.scars.mark(x,z,{temp:false,char:[.30*s,.62]});this.G.ground.ignite(x,z,.6)}
  update(dt,rdt=dt){const G=this.G,F=G.fx,g=G.gfx,v=G.view,w=U.uWind.value.x
    // eyes: a white-out for two frames, then they need a moment to open up again
    this.wh*=Math.exp(-rdt/.050);if(this.wh<.004)this.wh=0;this.ad*=Math.exp(-rdt/.8);if(this.ad<.004)this.ad=0;g.glare=Math.min(1,this.wh*1.3);g.pump=(1+.8*this.wh)*(1-.40*Math.min(1,this.ad)*(1-Math.min(1,this.wh*3)));g.flashW=this.wh*this.wh*.34
    const S=U.uShk.value;for(let i=this.shocks.length-1;i>=0;i--)if((this.shocks[i].t+=dt)>1.1)this.shocks.splice(i,1);g.shocks=this.shocks.length;for(let i=0;i<3;i++){const s=this.shocks[i];if(s)S[i].set(s.x,s.z,.6+62*s.t/(1+s.t*.9),s.k*Math.pow(1-s.t/1.1,2.2));else S[i].set(0,0,-1,0)}
    for(let i=this.glow.length-1;i>=0;i--){const o=this.glow[i];o.t+=dt;const u=o.t/o.T;if(u>=1){g.lf.remove(o.l);this.glow.splice(i,1);continue}o.l.i=o.i*Math.pow(1-u,1.7)*(.86+.14*Math.sin(o.t*47)*Math.sin(o.t*31));o.l.g=.56-.24*u;o.l.b=.20-.15*u;o.l.y+=dt*1.6}
    let n=0;const[a,b,c]=this.At.map(x=>x.array);for(let i=this.sk.length-1;i>=0;i--){const s=this.sk[i];s.t+=dt;const u=s.t/s.T;if(u>=1){this.sk.splice(i,1);continue}if(n>=SK)continue;const j=n++*4;a[j]=s.x+w*.25*s.t*s.i;a[j+1]=s.y+s.t*.16*(1+s.i);a[j+2]=s.z;a[j+3]=s.H;b[j]=u;b[j+1]=s.s;b[j+2]=s.i;b[j+3]=.10+.90*(1-Math.exp(-s.t*s.v));c[j]=s.c[0];c[j+1]=s.c[1];c[j+2]=s.c[2];c[j+3]=s.a}
    this.g.instanceCount=n;this.mesh.visible=n>0;if(n)for(const x of this.At)x.needsUpdate=true
    for(let i=this.tr.length-1;i>=0;i--){const s=this.tr[i];s.t+=dt;s.vy-=9.8*dt;const e=Math.exp(-.35*dt);s.vx*=e;s.vz*=e;const px=s.x,py=s.y,pz=s.z;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;const L=Math.hypot(s.x-px,s.y-py,s.z-pz);s.d+=L;const hot=s.hot*Math.max(0,1-s.t*.75);for(let k=0;s.d>.20&&k<6;k++){s.d-=.20;const f=k*.20/Math.max(.2,L),x=s.x+(px-s.x)*f,y=s.y+(py-s.y)*f,z=s.z+(pz-s.z)*f,fr=1-Math.min(1,s.t/1.7);F.add(x,y,z,s.vx*.05+rnd(-.2,.2),rnd(.1,.6),s.vz*.05+rnd(-.2,.2),{size:rnd(.05,.09)*s.s,grow:rnd(.22,.50)*s.s,life:rnd(.6,1.7)*(.4+fr),drag:1,tile:1+(k&1),lit:.95,col:[.055,.050,.046],a:.52*(.25+.75*fr),spin:rnd(-1,1),fade:2});if(hot>.12)F.add(x,y,z,s.vx*.03,.2,s.vz*.03,{size:rnd(.05,.10)*s.s*(.5+hot),grow:.25,life:rnd(.08,.22),tile:rnd()<.5?7:8,col:[9*hot,2.9*hot,.45],a:.6})}
      if(hot>.05)F.add(s.x,s.y,s.z,s.vx,s.vy,s.vz,{size:.05*s.s,stretch:.02,life:.02,tile:4,col:[30*hot,13*hot,3],fade:0})
      const gy=G.groundAt(s.x,s.z);if(s.y<gy+.03||s.t>3){this.tr.splice(i,1);if(s.t<=3){F.sparks(s.x,gy+.04,s.z,0,1,0,3,.6);F.puff(s.x,gy+.05,s.z,0,1,0,[.30,.27,.24],1,.8);if(s.brand&&G.town.surfAt(s.x,s.z)!==7)this.brand(s.x,s.z,rnd(4,13),rnd(.55,1.1)*Math.min(1.2,s.s))}}}
    for(let i=this.brands.length-1;i>=0;i--){const o=this.brands[i];o.t-=dt;if(o.t<=0){this.brands.splice(i,1);continue}if(Math.abs(o.x-v.x)>v.rx+1||Math.abs(o.z-v.z)>v.rz+2)continue;const q=Math.min(1,o.t*.6);F.fl.add(o.x,o.y+.01,o.z,.50*o.s,.62*o.s*(.5+.5*q),o.sd,q);if(rnd()<dt*2.4)F.fire(o.x,o.y,o.z,.42*o.s)}
    // air that shimmers over what is burning
    const H=g.heats;H.length=0;for(const f of G.fires)if(H.length<6&&Math.abs(f.x-v.x)<v.rx&&Math.abs(f.z-v.z)<v.rz)H.push({x:f.x,y:(f.fy||f.y)+.4,z:f.z,r:1.25*f.s});for(const s of G.zombies.fire.src)if(H.length<5&&s.q>.4&&Math.abs(s.x-v.x)<v.rx&&Math.abs(s.z-v.z)<v.rz)H.push({x:s.x,y:.9,z:s.z,r:.75});for(const h of G.destroy.hot||[])if(H.length<6)H.push({x:h.x,y:h.y+.3,z:h.z,r:1.9});for(const o of this.glow)if(H.length<6)H.push({x:o.l.x,y:1,z:o.l.z,r:2.6})
    for(const k of['tar','con','clod'])this[k].flush()}
  reset(){for(const o of this.glow)this.G.gfx.lf.remove(o.l);this.glow.length=this.tr.length=this.brands.length=this.sk.length=this.shocks.length=0;this.wh=this.ad=0}
}
