const G=require('./glyphs.json');
const lerp=(a,b,t)=>a+(b-a)*t, clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x;
const prog=(t,a,b)=>clamp((t-a)/(b-a));
const E={ out3:x=>1-(1-x)**3, out5:x=>1-(1-x)**5, in3:x=>x**3, in5:x=>x**5, io3:x=>x<.5?4*x**3:1-(-2*x+2)**3/2, io5:x=>x<.5?16*x**5:1-(-2*x+2)**5/2,
  outExpo:x=>x>=1?1:1-2**(-10*x), inExpo:x=>x<=0?0:2**(10*x-10),
  back:(x,s=1.7)=>1+(s+1)*(x-1)**3+s*(x-1)**2,
  spring:(x,f=2.4,d=6)=>x<=0?0:1-Math.exp(-d*x)*Math.cos(f*2*Math.PI*x) };
const rgb=h=>{h=h.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16));};
const hex=c=>'#'+c.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('');
const mix=(a,b,t)=>{a=rgb(a);b=rgb(b);return hex(a.map((v,i)=>lerp(v,b[i],t)));};
const rgba=(h,a)=>{const c=rgb(h);return `rgba(${c[0]},${c[1]},${c[2]},${a})`;};
// Rounded polyline whose edges can bow outward: pts=[x,y,r,b]
function trace(ctx,pts,closed=true){
  const n=pts.length, segs=[];
  for(let i=0;i<(closed?n:n-1);i++){const p=pts[i],q=pts[(i+1)%n];const dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy)||1;
    segs.push({a:p,b:q,l,c:[(p[0]+q[0])/2-dy/l*p[3]*2,(p[1]+q[1])/2+dx/l*p[3]*2]});}
  const cut=segs.map((s,i)=>{const r0=(closed||i>0)?Math.max(0,s.a[2]):0,r1=(closed||i<n-2)?Math.max(0,s.b[2]):0;return [Math.min(r0/s.l,.5),1-Math.min(r1/s.l,.5)];});
  const at=(s,t)=>{const u=1-t;return [u*u*s.a[0]+2*u*t*s.c[0]+t*t*s.b[0],u*u*s.a[1]+2*u*t*s.c[1]+t*t*s.b[1]];};
  segs.forEach((s,i)=>{const [t0,t1]=cut[i];const A=at(s,t0),B=at(s,t1);
    const l=(p,q,t)=>[lerp(p[0],q[0],t),lerp(p[1],q[1],t)];
    const c=l(l(s.a,s.c,t1),l(s.c,s.b,t1),t0); // blossom: control pt of the sub-curve
    if(i===0)ctx.moveTo(A[0],A[1]); else ctx.quadraticCurveTo(s.a[0],s.a[1],A[0],A[1]);
    ctx.quadraticCurveTo(c[0],c[1],B[0],B[1]);
    if(closed&&i===segs.length-1){const F=at(segs[0],cut[0][0]);ctx.quadraticCurveTo(s.b[0],s.b[1],F[0],F[1]);ctx.closePath();}});
}
function shape(ctx,pts,closed=true){ctx.beginPath();trace(ctx,pts,closed);}
function lerpCar(a,b,t){
  if(t===0)return a; const o={};
  for(const k in a){const x=a[k],y=b[k];
    o[k]=typeof x==='number'?lerp(x,y,t):Array.isArray(x)?(function rec(x,y){return typeof x==='number'?lerp(x,y,t):x.map((v,i)=>rec(v,y[i]));})(x,y):x;}
  return o;}
// ---- type ----
function glyph(ctx,ch,w,wg=900){ // trace glyph at unit em, y down, at current origin
  const g=G.wght[wg][ch]; if(!g)return; const W=G.W; w=clamp(w,50,150); let i=Math.min(3,Math.floor((w-50)/25)); const f=(w-W[i])/25;
  const P=g.pts[i],Q=g.pts[i+1]; let k=0; const v=()=>{const r=P[k]+(Q[k]-P[k])*f;k++;return r;};
  for(const o of g.ops){ if(o==='M'){const x=v(),y=v();ctx.moveTo(x,-y);} else if(o==='L'){const x=v(),y=v();ctx.lineTo(x,-y);}
    else if(o==='Q'){const a=v(),b=v(),c=v(),d=v();ctx.quadraticCurveTo(a,-b,c,-d);} else if(o==='C'){const a=v(),b=v(),c=v(),d=v(),e=v(),h=v();ctx.bezierCurveTo(a,-b,c,-d,e,-h);} else ctx.closePath(); }}
function adv(ch,w,wg=900){const g=G.wght[wg][ch]; if(!g)return .3; w=clamp(w,50,150); const i=Math.min(3,Math.floor((w-50)/25)); return lerp(g.adv[i],g.adv[i+1],(w-G.W[i])/25);}
const textW=(s,w,wg=900,tr=0)=>[...s].reduce((a,c)=>a+adv(c,w,wg)+tr,0)-tr;
// width-axis value at which string s at em-size `size` fills px pixels
function fitW(s,size,px,wg=900,tr=0){let a=50,b=150;for(let i=0;i<24;i++){const m=(a+b)/2;textW(s,m,wg,tr)*size<px?a=m:b=m;}return (a+b)/2;}
function text(ctx,s,x,y,size,o={}){const {w=100,wg=900,tr=0,align='l',fill='#000',sx=1,sy=1}=o;
  const tw=textW(s,w,wg,tr)*size*sx; let cx=align==='c'?x-tw/2:align==='r'?x-tw:x;
  ctx.fillStyle=fill; for(const ch of s){ctx.save();ctx.translate(cx,y);ctx.scale(size*sx,size*sy);ctx.beginPath();glyph(ctx,ch,w,wg);ctx.fill();ctx.restore();cx+=(adv(ch,w,wg)+tr)*size*sx;} return tw;}
// lay out letters individually: returns [{ch,x,adv}] in px
function layout(s,size,w,wg=900,tr=0){let x=0;return [...s].map(ch=>{const a=adv(ch,w,wg)*size;const r={ch,x,a};x+=a+tr*size;return r;});}
const rnd=(i,s=0)=>{const v=Math.sin(i*127.1+s*311.7)*43758.5453;return v-Math.floor(v);};
module.exports={lerp,clamp,prog,E,rgb,hex,mix,rgba,trace,shape,lerpCar,glyph,adv,textW,fitW,text,layout,rnd,CAP:G.cap};
