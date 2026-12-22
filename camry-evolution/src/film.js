const {createCanvas}=require('@napi-rs/canvas');
const L=require('./lib');const {lerp,clamp,prog,E,mix,rgba,trace,shape,lerpCar,glyph,adv,textW,fitW,text,layout,rnd,CAP}=L;
const {car,wheel,CARS,PAINT,TAU}=require('./draw');
const W=1920,H=1080,INK='#14110F',CREAM='#FFF1DB';
const COL=['#FFC21A','#FF4B2B','#FFA6D2','#2036FF','#8FDCFF','#17C37B','#14110F','#FF7A00','#FFF1DB'];
const TRAIL=['#FFC21A','#FF4B2B','#FFA6D2','#2036FF','#8FDCFF','#17C37B','#14110F','#FF7A00'];
const CX=960,G=930,SC=.30,SPIN=8.5;
const roofed=i=>i>=7?{paint:{roof:'#15171f'}}:{};
const layers={};const layer=(n,w=W,h=H)=>{const k=n+w+'x'+h;const c=layers[k]??=createCanvas(w,h);const x=c.getContext('2d');x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.clearRect(0,0,w,h);return [x,c];};
const rect=(c,x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h);};
const circ=(c,x,y,r,f)=>{if(r<=0)return;c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();};
// damped hit: 1 at t=0 ringing out to 0
const hit=(t,f=2.2,d=5)=>t<0?0:Math.exp(-d*t)*Math.cos(TAU*f*t);
const thump=(b,d=7)=>Math.exp(-d*(b-Math.floor(b)));
// letter drawn about its own bottom-centre
function gl(c,ch,cx,y,size,w,fill,o={}){const a=adv(ch,w);c.save();c.translate(cx+(o.ox||0),y+(o.oy||0));if(o.rot)c.rotate(o.rot);c.scale(size*(o.sx??1),size*(o.sy??1));c.translate(-a/2,0);c.beginPath();glyph(c,ch,w);if(fill){c.fillStyle=fill;c.fill();}c.restore();}
// lay a word across px pixels at a given cap height; uses the width axis first, scaling only past its limits
function fit(str,cap,px,x0,tr=.0){const size=cap/CAP;const w=fitW(str,size,px,900,tr);const tw=textW(str,w,900,tr)*size;const sx=px/tw;return {size,w,sx,l:layout(str,size,w,900,tr).map(q=>({ch:q.ch,cx:x0+(q.x+q.a/2)*sx,a:q.a*sx}))};}
const small=(c,s,x,y,cap,fill,o={})=>text(c,s,x,y,cap/CAP,{w:118,fill,tr:.015,...o});

// ---------- HUD ----------
const CUTS=[[4,'0000','1983'],[8,'1983','1987'],[11,'1987','1992'],[14,'1992','1997'],[16,'1997','2002'],[18,'2002','2007'],[20,'2007','2012'],[22,'2012','2018'],[32,'2018','2025']];
function odo(c,b,x,y,cap,fill){let k=CUTS[0];for(const q of CUTS)if(b>=q[0])k=q;const size=cap/CAP,w=100,cell=.8*size;
  c.save();c.beginPath();c.rect(x-10,y-cap-14,cell*4+20,cap+28);c.clip();
  for(let i=0;i<4;i++){const a=+k[1][i],z=+k[2][i];let d=(z-a+10)%10;if(k[0]===4)d+=10;const p=E.back(prog(b,k[0]+i*.05,k[0]+.75+i*.08),1.1);const v=a+d*p;const f=Math.floor(v);
    for(let j=-1;j<=2;j++){const n=((f+j)%10+10)%10;const yy=y-(v-(f+j))*-1*0+((f+j)-v)*cap*1.45;const ch=''+n;gl(c,ch,x+cell*(i+.5),yy,size,w,fill);}}
  c.restore();}
function ticks(c,n,b,cut,fill,x=W-80){const w=16,g=12;for(let i=0;i<9;i++){const on=i<=n;const p=i===n?E.spring(prog(b,cut,cut+1),2,5):1;const h=on?(i===n?26+34*p:26):26;const X=x-(9-i)*(w+g)+g;c.fillStyle=on?fill:rgba(fill,.28);c.fillRect(X,110-h,w,h);}}
function hud(c,i,b,cut,fill){odo(c,b,80,110,60,fill);ticks(c,i,b,cut,fill);}
function fact(c,s,b,t0,fill,y=1036){const p=E.out5(prog(b,t0,t0+.5));if(p<=0)return;c.save();c.beginPath();c.rect(0,y-52,W,66);c.clip();small(c,s,80,y+60*(1-p),36,fill);c.restore();}
function road(c,b,col,dash,v=900,kind='bar'){rect(c,0,900,W,H-900,col);const off=(b*.5*v)%240;c.fillStyle=dash;for(let x=-240;x<W+240;x+=240){const X=x+240-off;if(kind==='sq')c.fillRect(X,952,22,22);else if(kind==='dot'){c.beginPath();c.arc(X,963,13,0,TAU);c.fill();}else c.fillRect(X,957,120,10);}}
// morphing hero car: springs from generation i-1 into i at beat `cut`
function hero(c,i,b,cut,o={}){const k=E.spring(prog(b,cut-.06,cut+1.1),1.9,6.5);const m=i>0?lerpCar(CARS[i-1],CARS[i],k):CARS[0];
  const yr=k>.45||i===0?CARS[i].yr:CARS[i-1].yr;const pop=hit(b-cut,1.7,4);
  const dyb=(o.bounce??1)*-14*Math.exp(-5*((b-cut)%1))*Math.sin(TAU*1.4*((b-cut)%1));
  car(c,{...m,yr},{x:CX,ground:G,s:SC,spin:b*SPIN*.5*2,dy:dyb*2,sx:1+.05*pop,sy:1-.09*pop,...roofed(i),paint:{...PAINT[CARS[i].yr],...(roofed(i).paint||{})},...o});}

function checker(c,b){const cell=120;for(let y=0;y<8;y++)for(let x=0;x<16;x++){if((x+y)%2)continue;const d=(Math.abs(x-10.7)+Math.abs(y-7))*.036;const p=E.back(prog(b,3.55+d,3.95+d),1.2);if(p<=0)continue;const pulse=.86+.14*Math.max(0,Math.cos(TAU*(b*.5-(x+y)*.06)));const s=cell*p*pulse;c.fillStyle='#FFB300';c.fillRect(x*cell+cell/2-s/2,y*cell+30+cell/2-s/2,s,s);}}
// ---------- 0–4  1 NAME / 9 GENERATIONS / 20 SECONDS / GO ----------
function poster(c,b,b0,bg,fg,lab,num,label,o={}){
  rect(c,0,0,W,H,bg);const t=b-b0,sl=E.outExpo(clamp(t/.42)),z=lerp(1.9,1,sl);const push=1+.05*t;
  c.save();c.translate(CX,400);c.scale(push,push);c.translate(-CX,-400);
  if(num){c.save();c.translate(CX,700);c.scale(z,z);c.rotate((1-sl)*(o.r||.12));c.translate(-CX,-700);const f=fit(num,610,o.nw||620,CX-(o.nw||620)/2);f.l.forEach(q=>gl(c,q.ch,q.cx,700,f.size,f.w,fg,{sx:f.sx}));c.restore();}
  c.restore();
  const f=fit(label,190,1760,80,.0);f.l.forEach((q,i)=>{const p=E.back(clamp((t-.08-i*.022)/.34),1.5);if(p>0){c.save();c.beginPath();c.rect(0,780,W,300);c.clip();gl(c,q.ch,q.cx,1000,f.size,f.w,lab,{sx:f.sx,oy:(1-p)*260});c.restore();}});}
const WX=1240,WY=395,WR=305; // wheel standing in for "0" and "O"
function intro(c,b){
  if(b<1){poster(c,b,0,COL[1],CREAM,INK,'1','NAME',{nw:430});}
  else if(b<2){poster(c,b,1,COL[3],COL[0],CREAM,'9','GENERATIONS',{nw:640,r:-.12});}
  else{const two=b<3;const bg=two?COL[2]:COL[0];rect(c,0,0,W,H,bg);const b0=two?2:3,t=b-b0;const sl=E.outExpo(clamp(t/.42));const push=1+.04*t;
    const out=E.in3(prog(b,3.52,3.86));
    if(b>3.5){checker(c,b);const q=1-E.out5(prog(b,3.55,3.98));c.save();c.translate(0,200*q);road(c,b,'#F08A00','#FFC21A',900,'sq');c.restore();}
    const f=fit(two?'2':'G',610,570,300);
    c.save();c.translate(0,-out*1100);c.translate(585,700);c.scale(lerp(1.7,1,sl)*push,lerp(1.7,1,sl)*push);c.rotate((1-sl)*-.1);c.translate(-585,-700);gl(c,two?'2':'G',585,700,f.size,f.w,two?COL[3]:INK,{sx:f.sx});c.restore();
    const lab=two?'SECONDS':'GO GO GO';const g=fit(lab,190,1760,80);g.l.forEach((q,i)=>{const p=E.back(clamp((t-.05-i*.022)/.34),1.5);if(p>0&&q.ch!==' '){c.save();c.beginPath();c.rect(0,780,W,300);c.clip();gl(c,q.ch,q.cx,1000+out*330,g.size,g.w,two?INK:COL[1],{sx:g.sx,oy:(1-p)*260});c.restore();}});
    // the wheel rolls in as the zero, stays as the O, then flies into the car
    const roll=E.out5(prog(b,2,2.7));const fly=E.io5(prog(b,3.45,4));const cx0=lerp(W+500,WX,roll);const k=1+.10*Math.max(0,hit(b-3,1.5,5));
    const c0=CARS[0],fx=CX+(c0.L/2-c0.fo)*SC,fy=G-c0.R*SC;const pf=prog(b,3.45,4);
    const x=lerp(cx0,fx,fly),y=lerp(WY,fy,fly)-Math.sin(pf*Math.PI)*150,R=lerp(WR*k,c0.R*SC,fly);
    const ang=(cx0-WX)/WR+Math.max(0,b-2.7)*2.2+E.in3(prog(b,3.3,4))*6;
    wheel(c,x,y,R,R*c0.rim/c0.R,1983,ang,PAINT[1983].rim);}
}
// ---------- 4–8  1983 SQUARE ----------
function s83(c,b,trans=true){
  const bg=COL[0];rect(c,0,0,W,H,bg);
  checker(c,b);
  road(c,b,'#F08A00','#FFC21A',900,'sq');
  // letter tiles
  const T=283,gp=12,x0=81;'SQUARE'.split('').forEach((ch,i)=>{const t0=3.98+i*.125;const p=prog(b,t0,t0+.45);if(p<=0)return;const fl=E.back(p,1.9);
    const hop=b>6?-26*Math.max(0,Math.sin(Math.PI*clamp((b-6-i*.09)/.42))):0;const hop2=b>7?-26*Math.max(0,Math.sin(Math.PI*clamp((b-7-(5-i)*.05)/.4))):0;
    const inv=((Math.floor((b-5)*2)+i)%2===0)&&b>=5.5; const r=E.io3(prog(b,7.45,7.85))*T/2;
    const cx=x0+i*(T+gp)+T/2,cy=168+T/2+hop+hop2;c.save();c.translate(cx,cy);c.scale(1,fl);c.rotate((1-Math.min(1,fl))*.5);
    c.fillStyle=inv?COL[1]:INK;c.beginPath();c.roundRect(-T/2,-T/2,T,T,r);c.fill();const f=fit(ch,170,ch==='Q'?186:180,-90);gl(c,ch,0,85,f.size,f.w,inv?CREAM:COL[0],{sx:f.sx});c.restore();});
  hud(c,0,b,4,INK);
  // car assembled out of tiles, front to back
  const done=b>5.1;
  const dc=x=>hero(x,0,b,4,{bounce:b>5?1:0,sx:1,sy:1-.05*(b>5?hit(b-5,1.7,5):0),wheels:done});
  if(done)dc(c);
  else{const [lx,lc]=layer('car');dc(lx);const q=60;for(let y=420;y<G+30;y+=q)for(let x=240;x<1680;x+=q){const d=(1680-x)/1440*.62+rnd(x*7+y,3)*.16;const p=E.back(prog(b,3.84+d*.95,4.14+d*.95),1.4);if(p<=0)continue;const s=q*p;{const e=p>.98&&p<1.02?1:0;c.drawImage(lc,x,y,q+e,q+e,x+q/2-s/2,y+q/2-s/2-(1-p)*70,s+e,s+e);};}
    const c0=CARS[0];const fx=CX+(c0.L/2-c0.fo)*SC,rx=fx-c0.wb*SC,fy=G-c0.R*SC;const sq=1-.18*hit(b-4,2,5);
    c.save();c.translate(fx,G);c.scale(2-sq,sq);c.translate(-fx,-G);wheel(c,fx,fy,c0.R*SC,c0.rim*SC,1983,b*SPIN,PAINT[1983].rim);c.restore();
    const rp=E.out5(prog(b,4.15,4.85));if(rp>0)wheel(c,lerp(-200,rx,rp),fy,c0.R*SC,c0.rim*SC,1983,b*SPIN+(1-rp)*-9,PAINT[1983].rim);}
  fact(c,'92 HORSEPOWER. EASY, TIGER.',b,5.5,INK);
}
// ---------- 8–11  1987 ROUNDER ----------
const RC=['#FF4B2B','#FF6B4E','#FF4B2B','#FF8A70','#FF4B2B','#FFC4B4'];
function s87(c,b){
  rect(c,0,0,W,H,COL[1]);const gr=(b-8)*150;for(let i=11;i>=0;i--){const r=((i*130+gr)%1560);const o=[];o.push(r);}
  const rs=[];for(let i=0;i<12;i++){const n=i*130+gr;rs.push([n,i]);}
  for(let k=Math.floor(gr/130)+12;k>=0;k--){const r=k*130-(k>0?0:0)+ (gr%130) -130;const id=k-Math.floor(gr/130);if(r>0){const pulse=1+.05*thump(b,5);circ(c,CX,600,r*pulse,((id%2)+2)%2?'#FF6448':COL[1]);}}
  road(c,b,'#C92A10','#FF8A70',900,'dot');
  hud(c,1,b,8,CREAM);
  const D=238,gp=14,x0=80;'ROUNDER'.split('').forEach((ch,i)=>{const t=b-7.86-i*.07;if(t<0)return;
    // bouncing ball: drop, then two decaying bounces
    const T=.36;let y,s=1;if(t<T){y=-(1-(t/T)**2)*760;}else{const u=t-T;const d1=.46,d2=.3;if(u<d1){const q=u/d1;y=-4*q*(1-q)*120;}else if(u<d1+d2){const q=(u-d1)/d2;y=-4*q*(1-q)*36;}else y=0;s=1-.26*Math.max(0,1-Math.min(Math.abs(u),Math.abs(u-d1))/.09);}
    if(b>10)y+=-70*Math.sin(Math.PI*clamp((b-10-i*.06)/.5));
    const cx=x0+i*(D+gp)+D/2,by=430+y;c.save();c.translate(cx,by);c.scale(2-s,s);circ(c,0,-D/2,D/2,i%2?CREAM:INK);const rot=(b>9.2?0:0);const f=fit(ch,128,ch==='D'?128:124,-62);c.translate(0,-D/2);c.rotate((1-E.out3(clamp(t/1)))*-3);gl(c,ch,0,64,f.size,f.w,i%2?COL[1]:CREAM,{sx:f.sx});c.restore();});
  hero(c,1,b,8);
  fact(c,'CORNERS: CANCELLED.',b,8.75,CREAM);
}
// ---------- 11–14  1992 WIDER ----------
function s92(c,b){
  const step=E.spring(prog(b,11,12),1.6,6)*0+0;
  const col=b<12?lerp(200,560,E.spring(prog(b,11,12.2),1.7,6)):b<13?lerp(560,1160,E.spring(prog(b,12,13.2),1.7,6)):lerp(1160,W,E.back(prog(b,13,13.42),1.1));
  const shut=E.in3(prog(b,13.72,14));const cw=Math.min(W,col)*(1-shut);
  rect(c,0,0,W,H,COL[3]);
  c.save();c.beginPath();c.rect(CX-cw/2,0,cw,H);c.clip();
  rect(c,0,0,W,H,COL[2]);const q=col/W;
  for(let i=-6;i<=6;i++){const sw=W/11*q;c.fillStyle='#FF8CC6';if(((i%2)+2)%2)c.fillRect(CX+i*sw-sw/2,0,sw,H);}
  rect(c,0,900,W,H,'#F2559F');const off=(b*450)%240;c.fillStyle='#FFA6D2';for(let x=-240;x<W+480;x+=240)c.fillRect(CX+(x-off-CX)*q,957,120*q,10);
  const px=Math.max(60,col-150*q-10);const f=fit('WIDER',430,px,CX-px/2);f.l.forEach((l,i)=>gl(c,l.ch,l.cx,612,f.size,f.w,COL[3],{sx:f.sx}));
  const sx=clamp(q*1.12,.1,1)*(1+.0*step);
  // car squeezed to the frame, then let go
  const k=E.spring(prog(b,10.94,12.1),1.9,6.5);const m=lerpCar(CARS[1],CARS[2],k);
  const over=b>13?1+.10*hit(b-13.05,1.5,4):1;
  car(c,{...m,yr:1992},{x:CX,ground:G,s:SC,spin:b*SPIN,sx:sx*over,sy:(b>13?1-.08*hit(b-13.05,1.5,4):1)*(1+.10*(1-sx)),dy:-10*thump(b,5)});
  c.restore();
  if(shut<=0||cw>500){const cl=b>=13.2;const wide=b>=13?E.out5(prog(b,13,13.3)):0;c.save();if(shut>0){c.beginPath();c.rect(CX-cw/2,0,cw,H);c.clip();}
    hud(c,2,b,11,wide>.5?INK:CREAM);c.restore();}
  if(b>=13){c.save();c.beginPath();c.rect(CX-cw/2,0,cw,H);c.clip();fact(c,'NOW IN WIDESCREEN.',b,13,INK);c.restore();}
}
// ---------- 14–16  1997 BESTSELLER ----------
const POP=[[COL[3],'#E9C987'],[COL[1],'#8FDCFF'],[COL[0],'#D3122B'],[COL[2],'#0C9B8E'],[COL[5],'#FBFAF4'],['#FF7A00','#1C49E8'],[COL[4],'#FF4B2B']];
let cellCache=null;
function cells(){if(cellCache)return cellCache;const w=960,h=540;cellCache=POP.map(([bg,p])=>{const cv=createCanvas(w,h),x=cv.getContext('2d');x.scale(.5,.5);rect(x,0,0,W,H,bg);rect(x,0,900,W,200,mix(bg,INK,.22));car(x,CARS[3],{x:CX,ground:G,s:SC,spin:.3,paint:{c:p}});
   // mip chain keeps the tiny copies clean
   const mips=[cv];for(let i=0;i<3;i++){const s=mips[i],d=createCanvas(s.width/2,s.height/2),y=d.getContext('2d');y.imageSmoothingEnabled=true;y.drawImage(s,0,0,d.width,d.height);mips.push(d);}return mips;});return cellCache;}
function s97(c,b){
  const st=(a,d=.42)=>E.outExpo(prog(b,a,a+d));
  const lz=1.55*st(14.5)+1.0*st(15)+1.0*st(15.5);const z=2**-lz;
  rect(c,0,0,W,H,COL[3]);
  c.save();c.translate(CX,CX*0+620);c.scale(z,z);c.translate(-CX,-620);
  const nx=Math.ceil((1/z-1)/2)+1;const ny=nx;const mi=clamp(Math.round(lz-1),0,3);
  if(z<.999){const M=cells();for(let j=-ny;j<=ny;j++)for(let i=-nx;i<=nx;i++){if(!i&&!j)continue;const id=(((i*3+j*2)%7)+7)%7;c.drawImage(M[id][mi],i*W,j*H,W+1,H+1);}}
  c.save();c.beginPath();c.rect(0,0,W,H);c.clip();rect(c,0,0,W,H,COL[3]);
  if(b<14.7){const n=20,rot=b*.25;c.fillStyle='#3A4DFF';for(let i=0;i<n;i++){c.beginPath();c.moveTo(CX,700);const a=rot+i/n*TAU;c.arc(CX,700,1500,a,a+TAU/n/2);c.fill();}}
  rect(c,0,900,W,200,'#101FB8');if(z>.6){const off=(b*450)%240;c.fillStyle='#3A4DFF';for(let x=0;x<W+240;x+=240)c.fillRect(x-off,957,120,10);}
  hero(c,3,b,14);c.restore();c.restore();
  // headline band
  const bp=E.outExpo(prog(b,14.5,14.8));const cap=250;const by=478;
  if(bp>0){const bh=406*bp;rect(c,0,by-cap/2-bh/2,W,bh,COL[0]);}
  const f=fit('BESTSELLER',cap,1760,80);f.l.forEach((q,i)=>{const p=E.back(prog(b,14+i*.028,14.3+i*.028),1.8);if(p<=0)return;const j=-22*Math.max(0,Math.sin(Math.PI*clamp((b-15-i*.04)/.35)));gl(c,q.ch,q.cx,by+j,f.size,f.w,b<14.55?COL[0]:COL[3],{sx:f.sx,sy:p});});
  if(b<14.62){hud(c,3,b,14,CREAM);}else{rect(c,0,0,W,150,COL[3]);hud(c,3,b,14,CREAM);}
  if(b>14.5){const p=E.outExpo(prog(b,14.6,14.9));rect(c,0,H-110*p,W,110,COL[3]);fact(c,'THE #1 CAR IN AMERICA.',b,14.62,CREAM);}
}
// ---------- 16–18  2002 TALLER ----------
function s02(c,b){
  rect(c,0,0,W,H,COL[4]);
  const lift=(b-16)*90;for(let i=0;i<7;i++){const y=(((i*210+lift*2.2)%1470))-200;const x=[120,1560,620,1180,340,1700,900][i],s=[1,1.3,.8,1.1,.9,.7,1.2][i];c.fillStyle='#C9EFFF';c.beginPath();c.roundRect(x-140*s,y-34*s,280*s,68*s,34*s);c.fill();c.beginPath();c.roundRect(x-70*s,y-78*s,170*s,90*s,45*s);c.fill();}
  const zo=E.spring(prog(b,16.95,18),1.35,6),Z=lerp(1,.72,zo),PY=1010;
  const f=fit('TALLER',400,1720,100);f.l.forEach((q,i)=>{const g1=E.spring(prog(b,15.98+i*.05,16.9+i*.05),1.5,7.5),g2=E.spring(prog(b,16.95+i*.04,17.9+i*.04),1.5,5.5);const h=(lerp(.05,1,g1)*372+g2*178)/400;gl(c,q.ch,q.cx,lerp(545,690,zo),f.size,f.w,COL[3],{sx:f.sx,sy:Math.max(.02,h)});});
  hud(c,4,b,16,INK);
  c.save();c.translate(CX,PY);c.scale(Z,Z);c.translate(-CX,-PY);rect(c,-600,900,W+1200,700,'#4FB6E8');const off=(b*450)%240;c.fillStyle='#C9EFFF';for(let x=-720;x<W+720;x+=240)c.fillRect(x-off,957,120,10);
  const st=.42*hit(b-16.02,1.35,3.6)*-1;const st2=b>17?.16*hit(b-17,1.6,4.5):0;
  hero(c,4,b,16,{sx:1-st*.18-st2*.4,sy:1+st*.8+st2,bounce:0});c.restore();
  fact(c,'HEADROOM FOR DAYS.',b,16.4,INK);
}
// ---------- 18–20  2007 GREENER ----------
const LF=(c,x,y,s,r,f,vein)=>{if(s<=0)return;c.save();c.translate(x,y);c.rotate(r);c.scale(s,s);c.fillStyle=f;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(14,-26,58,-30,84,0);c.bezierCurveTo(58,26,16,26,0,0);c.fill();if(vein){c.strokeStyle=vein;c.lineWidth=4;c.beginPath();c.moveTo(4,0);c.lineTo(64,0);c.stroke();}c.restore();};
const flower=(c,x,y,s,f,r=0)=>{if(s<=0)return;c.save();c.translate(x,y);c.scale(s,s);c.strokeStyle='#05603F';c.lineWidth=7;c.beginPath();c.moveTo(0,0);c.lineTo(0,-62);c.stroke();LF(c,0,-18,.45,-.5,'#05603F');c.translate(0,-70);c.rotate(r);for(let i=0;i<6;i++){c.save();c.rotate(i/6*TAU);circ(c,0,-19,13,f);c.restore();}circ(c,0,0,11,COL[0]);c.restore();};
function s07(c,b){
  rect(c,0,0,W,H,'#17C37B');
  const up=k=>E.back(prog(b,18+k,18.6+k),1.2);
  circ(c,1500,900+900*(1-up(.0)),560,'#12B06D');circ(c,300,960+900*(1-up(.06)),620,'#0FA264');circ(c,1000,1180+900*(1-up(.1)),640,'#0C9358');
  road(c,b,'#07794B','#17C37B');
  const f=fit('GREENER',430,1760,80);
  const lvl=lerp(660,150,E.io3(prog(b,18.15,19.35)));
  const [lx,lc]=layer('liq');f.l.forEach((q,i)=>{const p=E.back(prog(b,18+i*.05,18.42+i*.05),1.6);if(p>0)gl(lx,q.ch,q.cx,625,f.size,f.w,'#053F2B',{sx:f.sx,sy:p});});
  lx.globalCompositeOperation='source-atop';lx.fillStyle='#D5FF3F';lx.beginPath();lx.moveTo(0,H);for(let x=0;x<=W;x+=24)lx.lineTo(x,lvl+16*Math.sin(x*.011+b*9)+8*Math.sin(x*.023-b*7));lx.lineTo(W,H);lx.fill();lx.globalCompositeOperation='source-over';c.drawImage(lc,0,0);
  // leaves sprouting from the letters
  f.l.forEach((q,i)=>{const p=E.back(prog(b,18.55+i*.07,18.95+i*.07),2.4);const sway=.12*Math.sin(b*6+i);LF(c,q.cx-6,198,1.0*p,-2.2+sway,'#053F2B');LF(c,q.cx+2,198,1.25*p,-.85+sway,'#FBFAF4','#17C37B');});
  hud(c,5,b,18,'#053F2B');
  // exhaust is leaves now
  const tx=CX-CARS[5].L/2*SC+30;for(let i=0;i<26;i++){const t0=18.3+i*.065,a=b-t0;if(a<0||a>1.4)continue;const v=360+rnd(i)*260;const x=tx-v*a,y=868-(rnd(i,1)*.9+.15)*260*a+90*a*a;LF(c,x,y,(.35+.5*rnd(i,2))*E.back(clamp(a/.25),1.5)*(1-E.in3(clamp((a-1)/.4))),a*5*(rnd(i,3)-.5)*2+Math.PI,['#D5FF3F','#FBFAF4','#053F2B'][i%3]);}
  hero(c,5,b,18);
  // flowers bloom in its wake
  for(let i=0;i<14;i++){const born=18.25+i*.12;const p=E.spring(prog(b,born,born+.8),1.8,5.5);const x=500-(b-born)*450+rnd(i,5)*60;if(b>born&&x>-80)flower(c,x,968+rnd(i,6)*16,(1+.35*rnd(i,7))*p,['#FFA6D2','#FFF1DB','#FF4B2B'][i%3],b*1.5+i);}
  fact(c,'FIRST CAMRY HYBRID.',b,18.45,CREAM);
}
// ---------- 20–22  2012 SHARPER ----------
const SL=-.36; // slash slope
function slab(c,y0,y1,fn,dx){c.save();c.beginPath();const y=(x,k)=>k+SL*(x-CX);c.moveTo(-600,y(-600,y0));c.lineTo(W+600,y(W+600,y0));c.lineTo(W+600,y(W+600,y1));c.lineTo(-600,y(-600,y1));c.closePath();c.clip();const n=Math.hypot(1,SL);c.translate(dx/n,dx*SL/n);fn(c);c.restore();}
function s12(c,b){
  rect(c,0,0,W,H,INK);
  const sh=(pts,f,t0,dx,dy)=>{const p=E.outExpo(prog(b,t0,t0+.6));const q=1-p;const dr=(b-20)*14;c.fillStyle=f;c.beginPath();pts.forEach(([x,y],i)=>{const X=x+dx*q+dr*Math.sign(-dx||1),Y=y+dy*q;i?c.lineTo(X,Y):c.moveTo(X,Y);});c.closePath();c.fill();};
  sh([[-60,1080],[-60,360],[520,1080]],'#2A2622',20.0,-700,300);sh([[1960,-20],[1300,-20],[1960,620]],'#2A2622',20.05,700,-300);
  sh([[-60,760],[250,900],[-60,1000]],'#FF4B2B',20.12,-600,0);sh([[1960,150],[1960,470],[1690,250]],COL[3],20.18,600,-100);sh([[1130,-20],[1290,-20],[1240,130]],'#5FA8EC',20.22,200,-400);
  road(c,b,'#26221E','#FFE81A');
  const f=fit('SHARPER',430,1760,80);const wd=x=>f.l.forEach(q=>gl(x,q.ch,q.cx,625,f.size,f.w,'#FFE81A',{sx:f.sx}));
  const a=1-E.outExpo(prog(b,20.05,20.62));const j=b>21?hit(b-21,1.1,4.2):0;
  slab(c,-1200,330,wd,1900*a+70*j);slab(c,331,470,wd,-2100*a-95*j);slab(c,471,2200,wd,1700*a+50*j);
  // cut lines
  for(const [k,t0] of [[330,20],[470,20.08],[330,21],[470,21]]){const p=prog(b,t0,t0+.34);if(p>0&&p<1){const x0=lerp(-300,W+900,E.out3(p)),x1=x0-900*(1-p);c.strokeStyle='#FFFFFF';c.lineWidth=7*(1-p)+1;c.beginPath();c.moveTo(x0,k+SL*(x0-CX));c.lineTo(x1,k+SL*(x1-CX));c.stroke();}}
  hud(c,6,b,20,CREAM);
  hero(c,6,b,20,{sheen:prog(b,20.75,21.55),shadow:.6});
  fact(c,'CREASES EVERYWHERE.',b,20.45,'#FFE81A');
}
// ---------- 22–24  2018 LOWER ----------
const ST=[22.25,22.75,23.25];
function low(b){ // platform height and car hop
  const hs=[540,392,292,190];let h=hs[0],hop=0,q=0;ST.forEach((t,i)=>{if(b>=t){h=lerp(hs[i],hs[i+1],1)+ (hs[i]-hs[i+1])*.55*hit(b-t,2.4,8);q=hit(b-t,2.4,8);}});
  if(b<22.25){hop=(1-(prog(b,21.92,22.25))**2)*-760;}
  for(let i=0;i<2;i++){const a=ST[i]+.12,z=ST[i+1];if(b>a&&b<z){const u=(b-a)/(z-a);hop=-4*u*(1-u)*(i?84:20);}}
  return {h,hop,q};}
function s18(c,b){
  rect(c,0,0,W,H,COL[7]);const {h,hop,q}=low(b);const base=H-26;
  const sk=b>22.25?q*10:0;c.save();c.translate(0,sk);
  // horizon bands sink with every stomp
  ['#FF8F1F','#FFA53D','#FFBD5C'].forEach((k,i)=>rect(c,0,H-h*(1.35-.3*i)-90+i*34,W,H,k));
  const f=fit('LOWER',300,1800,60);f.l.forEach((l,i)=>gl(c,l.ch,l.cx,base,f.size,f.w,INK,{sx:f.sx*(1+.012*q),sy:Math.max(.05,h/300)}));
  // dust
  ST.forEach((t,k)=>{const a=b-t;if(a>0&&a<.5)for(let i=0;i<14;i++){const s=i%2?1:-1;const x=CX+s*(360+rnd(i,k)*330+a*900*(.4+rnd(i,k+5)));const y=base-h-8-rnd(i,k+9)*150*a*2+200*a*a;circ(c,x,y,(9+16*rnd(i,k+3))*(1-a/.5),CREAM);}});
  const k=E.spring(prog(b,21.94,23),1.9,6.5);const m=lerpCar(CARS[6],CARS[7],k);
  car(c,{...m,yr:2018},{x:CX,ground:base-h+hop+4,s:SC,spin:b*SPIN,sy:1-.13*Math.max(-.6,q)+(hop<-20?.03:0),sx:1+.05*q,dy:-34*q,paint:{roof:'#15171f'},shadow:hop<-10?0:.0});
  c.restore();hud(c,7,b,22,INK);
  {const s='ONE INCH CLOSER TO THE ROAD.';const p=E.out5(prog(b,22.35,22.8));if(p>0){c.save();c.beginPath();c.rect(0,120,W,70);c.clip();small(c,s,80,180+60*(1-p),36,INK);c.restore();}}
}
// ---------- 24–26  wheel match-cuts ----------
function wheels(c,b){
  rect(c,0,0,W,H,COL[3]);const i=clamp(Math.floor((b-24)*4),0,7);const t=(b-24)*4-i;const cc=CARS[i];
  const pulse=thump(b*2,5);for(let k=3;k>0;k--)circ(c,CX,540,395+k*(70+22*pulse),['','#3448FF','#2C41FF','#263BFF'][k]);
  const y=''+cc.yr;const kick=1+.09*Math.exp(-9*t);
  [[y.slice(0,2),70],[y.slice(2),1370]].forEach(([s,x],q)=>{const f=fit(s,440,480,x);f.l.forEach(l=>gl(c,l.ch,l.cx,540+220,f.size,f.w,COL[0],{sx:f.sx,oy:q===1||i===0||i===4?(1-E.out5(clamp(t*2.2)))*34:0}));});
  const exit=E.in5(prog(b,25.55,26));
  wheel(c,CX,540,385*kick,385*kick*cc.rim/cc.R*1.08,cc.yr,(b-24)*5.2+.4,PAINT[cc.yr].rim);
}
// ---------- 26–30  the lineage, drawn in light ----------
const LX=1385;const rip=(b,i)=>13*Math.sin((b-28)*5.2-i*.75);const LC=i=>i===6?'#FFFFFF':i===3?'#5B6DFF':TRAIL[i];
function lines(c,b){
  rect(c,0,0,W,H,'#0B0A0E');
  const fan=E.io5(prog(b,27.95,28.6)),fl=E.io5(prog(b,29.25,29.86));const n=8;const br=.5+.5*Math.sin((b-28)*Math.PI*2);
  for(let i=0;i<n;i++){const m=CARS[i],p=E.io3(prog(b,26+i*.21,26.85+i*.21));if(p<=0)continue;
    const s=lerp(.33,.265,fan)*lerp(1,1.12,fl);const X0=LX-(m.L/2-m.fo)*s;const X=lerp(X0,CX+90+(i-3.5)*-26,fan);const gy=lerp(lerp(860,452+i*77+rip(b,i),fan),540,fl);
    const col=LC(i);
    c.save();c.translate(X,gy);c.scale(-s,-s*lerp(1,.0008,fl));c.translate(-m.L/2,0);
    const o=()=>{c.beginPath();trace(c,m.body);for(const w of [m.fo,m.fo+m.wb]){c.moveTo(w+m.R,m.R);c.arc(w,m.R,m.R,0,TAU);}};
    if(fan>.02){c.fillStyle=rgba('#0B0A0E',Math.min(1,fan*1.5));o();c.fill();}
    c.restore();
    c.save();c.translate(X,gy);c.scale(-s,-s*lerp(1,.0008,fl));c.translate(-m.L/2,0);
    if(p<1){c.setLineDash([12600*p,30000]);}o();for(const g of ['gF','gR','gQ'])if(p>=.98&&fan>.1)trace(c,m[g]);c.restore();
    c.strokeStyle=col;c.lineWidth=lerp(5,4.5,fan);c.lineJoin='round';c.globalAlpha=lerp(1,1,fl);c.stroke();c.setLineDash([]);c.globalAlpha=1;
  }
  // year stamps follow the pen
  const yi=clamp(Math.floor((b-26)/.21),0,7);if(b<28){const s=''+CARS[yi].yr;text(c,s,80,196,150/CAP,{w:100,fill:LC(yi)});}
  else if(b<29.4){const q=E.out5(prog(b,28,28.4))*(1-E.in3(prog(b,29.1,29.4)));for(let i=0;i<8;i++){c.globalAlpha=q;small(c,''+CARS[i].yr,80,452+i*77-196+rip(b,i),30,LC(i));c.globalAlpha=1;}}
  if(fl>.6){const q=prog(fl,.6,1);c.strokeStyle='#FFFFFF';c.lineCap='round';c.lineWidth=9*q;c.globalAlpha=q;c.beginPath();c.moveTo(lerp(CX-700,CX-640,q),540);c.lineTo(lerp(CX+700,CX+640,q),540);c.stroke();c.globalAlpha=1;c.lineCap='butt';}
}
// ---------- 30–32  lights ----------
function drl(c,b){
  rect(c,0,0,W,H,'#050507');
  const p=E.back(prog(b,30,30.42),1.3);const on=b<30.9?1:(b<31?.12:(b<31.18?1:(b<31.3?.12:1)));const z=1+.5*E.in5(prog(b,31.45,32))*3+.03*(b-30);
  c.save();c.translate(CX,560);c.scale(z,z);c.translate(-CX,-560);
  // the face, only just there
  const f=E.out3(prog(b,30.25,31));c.globalAlpha=f;
  c.fillStyle='#0E0E14';c.beginPath();c.moveTo(CX-770,560);c.bezierCurveTo(CX-760,420,CX-640,400,CX-560,370);c.bezierCurveTo(CX-500,250,CX-420,190,CX-330,175);c.quadraticCurveTo(CX,150,CX+330,175);c.bezierCurveTo(CX+420,190,CX+500,250,CX+560,370);c.bezierCurveTo(CX+640,400,CX+760,420,CX+770,560);c.lineTo(CX+745,860);c.quadraticCurveTo(CX+700,900,CX+600,900);c.lineTo(CX-600,900);c.quadraticCurveTo(CX-700,900,CX-745,860);c.closePath();c.fill();c.strokeStyle='rgba(190,205,255,.30)';c.lineWidth=2.5;c.stroke();
  c.fillStyle='#07070B';c.beginPath();c.moveTo(CX-500,372);c.quadraticCurveTo(CX-440,240,CX-320,205);c.quadraticCurveTo(CX,184,CX+320,205);c.quadraticCurveTo(CX+440,240,CX+500,372);c.quadraticCurveTo(CX,345,CX-500,372);c.fill();c.strokeStyle='rgba(190,205,255,.16)';c.stroke();
  c.strokeStyle='rgba(190,205,255,.2)';c.beginPath();c.moveTo(CX-540,392);c.quadraticCurveTo(CX-420,470,CX-230,500);c.lineTo(CX+230,500);c.quadraticCurveTo(CX+420,470,CX+540,392);c.stroke();
  c.fillStyle='#07070B';c.beginPath();c.moveTo(CX-520,640);c.lineTo(CX+520,640);c.lineTo(CX+590,820);c.lineTo(CX-590,820);c.closePath();c.fill();c.strokeStyle='rgba(190,205,255,.14)';for(let i=0;i<5;i++){c.beginPath();c.moveTo(CX-520-i*16,664+i*34);c.lineTo(CX+520+i*16,664+i*34);c.stroke();}
  c.globalAlpha=1;
  for(const s of [-1,1]){const A=[[0,540],[320,540],[480,540],[640,540]],B=[[270,520],[690,472],[728,640],[560,632]];const P=A.map((a,i)=>[lerp(a[0],B[i][0],p),lerp(a[1],B[i][1],p)]);
    const path=()=>{c.beginPath();c.moveTo(CX+s*P[0][0],P[0][1]);c.arcTo(CX+s*P[1][0],P[1][1],CX+s*P[2][0],P[2][1],34*clamp(p));c.arcTo(CX+s*P[2][0],P[2][1],CX+s*P[3][0],P[3][1],24*clamp(p));c.lineTo(CX+s*P[3][0],P[3][1]);};
    c.lineCap='round';c.lineJoin='round';
    const g=c.createRadialGradient(CX+s*640,540,10,CX+s*640,540,620);g.addColorStop(0,`rgba(150,185,255,${.36*on*clamp(p)})`);g.addColorStop(1,'rgba(150,185,255,0)');c.fillStyle=g;c.fillRect(CX+s*640-620,-80,1240,1240);
    for(const [w,a] of [[70,.05],[46,.09],[28,.2]]){c.strokeStyle=`rgba(170,200,255,${a*on})`;c.lineWidth=w;path();c.stroke();}
    c.strokeStyle=on>.5?'#FFFFFF':'#39405a';c.lineWidth=13;path();c.stroke();c.lineCap='butt';}
  c.restore();
  const fl=prog(b,31.45,31.97);if(fl>0){const R=lerp(60,2500,E.in3(fl));for(const s of [-1,1]){const X=CX+s*560*Math.min(z,1.25),Y=560-40*z;const g=c.createRadialGradient(X,Y,0,X,Y,R);const a=Math.min(1,fl*2.2);g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(.45,`rgba(255,250,238,${a})`);g.addColorStop(.72,`rgba(190,212,255,${a*.45})`);g.addColorStop(1,'rgba(150,185,255,0)');c.globalCompositeOperation='screen';c.fillStyle=g;c.fillRect(0,0,W,H);c.globalCompositeOperation='source-over';}}
}
// ---------- 32–36  2025 ALL OF THE ABOVE ----------
function confetti(c,b,b0,n,seed,ox,oy,pw=1){for(let i=0;i<n;i++){const a=(b-b0)*.5;if(a<0||a>1.9)return;const an=-Math.PI*(.06+.88*rnd(i,seed)),v=(900+1500*rnd(i,seed+1))*pw;const dr=1.5;const k=(1-Math.exp(-dr*a))/dr;const x=ox+Math.cos(an)*v*k*1.35,y=oy+Math.sin(an)*v*k+950*a*a*.9;const s=(14+22*rnd(i,seed+2))*(1-E.in3(clamp((a-.45)/.5)));if(s<1)continue;const col=TRAIL[i%8];const r=a*(rnd(i,seed+3)-.5)*22;c.save();c.translate(x,y);c.rotate(r);c.fillStyle=col;const kind=i%5;
  if(kind===0)c.fillRect(-s/2,-s/2,s,s);else if(kind===1){c.beginPath();c.arc(0,0,s/2,0,TAU);c.fill();}else if(kind===2)c.fillRect(-s*1.1,-s*.22,s*2.2,s*.44);else if(kind===3)LF(c,0,0,s/50,0,col);else{c.beginPath();c.moveTo(-s*.7,s*.5);c.lineTo(s*.8,0);c.lineTo(-s*.4,-s*.6);c.fill();}c.restore();}}
function s25(c,b,clean){
  rect(c,0,0,W,H,CREAM);
  const x=lerp(-1500,CX+150,E.back(prog(b,31.96,32.62),.55));const vel=1-prog(b,32,32.6);
  // sunburst breath
  c.save();c.globalAlpha=1;c.fillStyle='#FFE6BF';const n=18;for(let i=0;i<n;i++){const a=b*.12+i/n*TAU;c.beginPath();c.moveTo(CX,700);c.arc(CX,700,1500,a,a+TAU/n/2);c.fill();}c.restore();
  rect(c,0,900,W,200,'#FFD28A');const off=(Math.min(b,60)*450)%240;c.fillStyle=CREAM;for(let q=0;q<W+240;q+=240)c.fillRect(q-off,957,120,10);
  // everything it used to be streams out behind it
  const top=640,hh=28;TRAIL.forEach((k,i)=>{const end=x-610+14*Math.sin(b*3+i);const w=5*Math.sin(b*4+i*.35);c.fillStyle=k;const d=E.outExpo(prog(b,31.96+i*.012,32.5));c.beginPath();c.rect(-20,top+i*hh+w*.0,Math.max(0,end+20)*Math.max(.001,d),hh+.6);c.fill();});
  const L1=[['ALL',32.25],['OF',32.5],['THE',32.75]];
  const f=fit('ALL OF THE',178,1760,80);let ci=0;const T=[...'ALL OF THE'].map((_,i)=>i<3?32.25+i*.05:i<6?32.6+i*.02:32.86+i*.02);f.l.forEach((q,i)=>{if(q.ch===' ')return;const p=E.back(prog(b,T[i],T[i]+.34),1.9);if(p>0)gl(c,q.ch,q.cx,338,f.size,f.w,INK,{sx:f.sx,sy:p});});
  const g=fit('ABOVE.',222,1760,80);g.l.forEach((q,i)=>{const p=E.outExpo(prog(b,33.5+i*.035,33.85+i*.035));if(p>0)gl(c,q.ch,q.cx,590,g.size,g.w,COL[1],{sx:g.sx,oy:-(1-p)*700,sy:1+(1-p)*.5});});
  if(!clean)hud(c,8,b,32,INK);
  const br=b>32.35?hit(b-32.42,1.3,4):0;
  confetti(c,b,32.3,90,11,CX+150,720);
  car(c,{...CARS[8]},{x,ground:G,s:SC,spin:x/(CARS[8].R*SC)+b*SPIN*.6,pitch:.026*br,dy:-16*br-9*thump(b,5)*(b>33?1:0),sx:1+.12*vel*(b>32?1:0),sy:1-.05*vel*(b>32?1:0),paint:{roof:'#15171f'},sheen:prog(b,34,34.9),shadow:.24});
  if(!clean)fact(c,'225 HP. AND EVERY ONE’S A HYBRID.',b,33.9,INK);
}
// ---------- 36–40  the family ----------
function family(c,b){
  rect(c,0,0,W,H,CREAM);
  const beep=b>39&&b<39.16||b>39.25&&b<39.5?1:0;
  for(let i=0;i<9;i++){
    const gx=(i%3)*640,gy=Math.floor(i/3)*360;const go=E.io5(prog(b,37.62+i*.018,38.12+i*.018));
    const hop1=b>37?-1*Math.max(0,Math.sin(Math.PI*clamp((b-37-(i%3)*.06-Math.floor(i/3)*.06)/.34))):0;
    const X=lerp(gx,i*W/9,go),Y=lerp(gy,0,go),w=lerp(640,W/9,go),h=lerp(360,400,go);
    let p=i===8?1:E.outExpo(prog(b,36.02+i*.115,36.36+i*.115));if(p<=0)continue;
    c.save();c.beginPath();
    if(i<8){const cx=X+w/2,cy=Y+h/2;c.rect(cx-(w*p)/2-.5,cy-(h*p)/2-.5,w*p+1,h*p+1);}else c.rect(X-.5,Y-.5,w+1,h+1);c.clip();
    rect(c,X-2,Y-2,w+4,h+4,COL[i]);const gyy=Y+lerp(296,h-84,go);
    rect(c,X-2,gyy-8,w+4,h,i===6?'#2A2622':i===8?'#FFD28A':mix(COL[i],INK,.16));
    const s=lerp(.114,.0405,go);const en=i===8?1:E.back(prog(b,36.08+i*.115,36.5+i*.115),1.1);
    const wv=b>38.5?-26*Math.max(0,Math.sin(Math.PI*clamp((b-38.5-i*.045)/.3))):0;
    car(c,CARS[i],{x:X+w/2-(1-en)*760,ground:gyy+hop1*26+wv,s,spin:b*SPIN*(1-go*.4),...roofed(i),lights:beep*.9,sy:1-.05*hit(b-37.34,2,6)*(b>37.34?1:0),shadow:.25});
    const fg=i===3||i===6||i===1?CREAM:INK;const cap=lerp(30,27,go);text(c,''+CARS[i].yr,lerp(X+34,X+w/2-41,go),Y+lerp(62,70,go),cap/CAP,{w:lerp(118,100,go),fill:fg});
    c.restore();}
  // sign-off
  const f=fit('CAMRY',540,1800,60);f.l.forEach((q,i)=>{const p=E.back(prog(b,37.98+i*.06,38.36+i*.06),1.5);if(p<=0)return;const sq=.05*hit(b-39,3,9)*(b>39?1:0)+.05*hit(b-39.25,3,9)*(b>39.25?1:0);c.save();c.beginPath();c.rect(0,400,W,H);c.clip();gl(c,q.ch,q.cx,1010,f.size,f.w,COL[1],{sx:f.sx*(1+.0*sq),sy:1-sq,oy:(1-p)*700});c.restore();});
}
// ---------- edit: overlaps between scenes ----------
function frame(c,b){
  c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;
  // gentle punch on every beat keeps the frame alive
  const calm=(b<4)||(b>=24&&b<32)||b>=36;const z=calm?1:1+.010*thump(b,6);
  c.save();c.translate(CX,H*.6);c.scale(z,z);c.translate(-CX,-H*.6);
  if(b<4)intro(c,b);
  else if(b<8){s83(c,b);const p=E.in3(prog(b,7.62,8));if(p>0){const m=CARS[0];const x=CX+(m.L/2-m.fo)*SC,y=G-m.R*SC;const r=p*1750;c.save();c.beginPath();c.arc(x,y,r,0,TAU);c.clip();rect(c,0,0,W,H,COL[1]);for(let k=8;k>0;k--)circ(c,x,y,r*k/8,k%2?'#FF6448':COL[1]);c.restore();car(c,CARS[0],{x:CX,ground:G,s:SC,spin:b*SPIN,shadow:.2*0+.28});}}
  else if(b<11){const p=E.in5(prog(b,10.5,11));if(p>0){const [x,k]=layer('a');s87(x,b);c.save();c.translate(CX,0);c.scale(1+p*9,1);c.drawImage(k,-CX,0);c.restore();}else s87(c,b);}
  else if(b<14)s92(c,b);
  else if(b<16){const p=E.in3(prog(b,15.76,16.06));if(p>0){const [x,k]=layer('a');s97(x,b);c.drawImage(k,0,-H*p);rect(c,0,H-H*p,W,H,COL[4]);}else s97(c,b);}
  else if(b<18){const inn=1-E.out5(prog(b,16,16.3));const o=E.in3(prog(b,17.68,18));c.save();if(inn>0){c.translate(0,H*.55*inn);rect(c,0,-H,W,H*2,COL[4]);}s02(c,b);c.restore();
    if(o>0){const y=H+80-o*(H+420);c.fillStyle='#0C9358';c.beginPath();c.ellipse(CX,y+900,1500,900,0,0,TAU);c.fill();c.fillStyle='#17C37B';c.beginPath();c.ellipse(CX,y+1030,1500,900,0,0,TAU);c.fill();for(let i=0;i<17;i++){const an=-Math.PI*(.12+.76*i/16);LF(c,CX+Math.cos(an)*1500,y+900+Math.sin(an)*900+14,1.5,an+(i%2?.35:-.35),'#0C9358');}}}
  else if(b<20)s07(c,b);
  else if(b<22){const p=E.io3(prog(b,20,20.36));s12(c,b);if(p<1){const [x,k]=layer('a');s07(x,Math.min(b,19.999));for(const s of [-1,1]){c.save();c.beginPath();const y=q=>540+SL*(q-CX);const d=E.in3(p)*1500;const n=Math.hypot(1,SL);c.translate(s*d/n+SL*-s*d*.25,s*d*SL/n+s*d*.35);if(s<0){c.moveTo(-900,y(-900));c.lineTo(W+900,y(W+900));c.lineTo(W+900,-1500);c.lineTo(-900,-1500);}else{c.moveTo(-900,y(-900));c.lineTo(W+900,y(W+900));c.lineTo(W+900,2600);c.lineTo(-900,2600);}c.closePath();c.clip();c.drawImage(k,0,0);c.restore();}
      const lp=prog(b,20,20.2);if(lp<1){c.strokeStyle='#FFF';c.lineWidth=14*(1-lp);c.beginPath();c.moveTo(-100,540+SL*(-100-CX));c.lineTo(W+100,540+SL*(W+100-CX));c.stroke();}}}
  else if(b<24){const o=E.in5(prog(b,23.5,24));
    if(o>0){const {h}=low(b);const m=CARS[7];const hx=CX+(m.L/2-m.fo)*SC,hy=H-26-h+4-m.R*SC;const k=Math.exp(Math.log(385/(m.R*SC))*o);c.save();c.translate(lerp(hx,CX,o),lerp(hy,540,o));c.scale(k,k);c.translate(-hx,-hy);s18(c,b);c.restore();}
    else s18(c,b);
    const d=E.in3(prog(b,22,22.3));if(d<1){const [x,k]=layer('a');s12(x,Math.min(b,21.999));c.save();c.translate(0,d*1250);c.rotate(d*.05);c.drawImage(k,0,0);c.restore();}}
  else if(b<26)wheels(c,b);
  else if(b<30){lines(c,b);const p=E.out5(prog(b,26,26.5));if(p<1){const m=CARS[7];const x=lerp(CX,LX,p),y=lerp(540,860-m.R*.33,p),R=lerp(385,m.R*.33,p);c.globalAlpha=1-prog(p,.8,1);wheel(c,x,y,R,R*m.rim/m.R*1.05,2018,10.8+p*4,PAINT[2018].rim);c.globalAlpha=1;}}
  else if(b<32)drl(c,b);
  else if(b<36){s25(c,b);const w=1-prog(b,32,32.18);if(w>0){c.globalAlpha=w*w;rect(c,0,0,W,H,CREAM);c.globalAlpha=1;}}
  else{family(c,b);const p=E.outExpo(prog(b,36,36.5));if(b<36.5){const [x,k]=layer('a');s25(x,35.999+ (b-36)*.2);c.globalAlpha=1-E.in3(prog(b,36.2,36.5));c.drawImage(k,lerp(0,1280,p),lerp(0,720,p),lerp(W,640,p),lerp(H,360,p));c.globalAlpha=1;}}
  c.restore();
}
module.exports={frame,W,H};
