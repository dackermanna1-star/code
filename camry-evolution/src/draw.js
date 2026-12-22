const {lerp,clamp,mix,rgba,trace,shape,lerpCar}=require('./lib');
const CARS=require('./cars');
const TAU=Math.PI*2;
// paint palettes: base / cladding / interior tint
const PAINT={1983:{c:'#F3E6C8',clad:'#7E8C86',rim:'#D9DCDD'},1987:{c:'#A9D3F5',clad:null,rim:'#E3E7EA'},1992:{c:'#0C9B8E',clad:null,rim:'#E2E6E8'},
 1997:{c:'#E9C987',clad:null,rim:'#E6E8EA'},2002:{c:'#D3122B',clad:null,rim:'#E8EAEC'},2007:{c:'#FBFAF4',clad:null,rim:'#D7DCE0'},
 2012:{c:'#5FA8EC',clad:null,rim:'#DDE2E6'},2018:{c:'#1C49E8',clad:null,rim:'#E8EBEE'},2025:{c:'#EE1C25',clad:null,rim:'#E9ECEF'}};

function spokes(ctx,n,r0,r1,w0,w1,tw=0,ph=0){ctx.beginPath();for(let i=0;i<n;i++){const a=ph+i/n*TAU,b=a+tw;
  const p=(r,an,w)=>[Math.cos(an)*r-Math.sin(an)*w,Math.sin(an)*r+Math.cos(an)*w];
  const A=p(r0,a,-w0),B=p(r1,b,-w1),C=p(r1,b,w1),D=p(r0,a,w0);ctx.moveTo(...A);ctx.lineTo(...B);ctx.lineTo(...C);ctx.lineTo(...D);ctx.closePath();}ctx.fill();}
const disc=(ctx,r,f)=>{ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle=f;ctx.fill();};
const ring=(ctx,r,w,f)=>{ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.strokeStyle=f;ctx.lineWidth=w;ctx.stroke();};
function rimArt(ctx,yr,c){ // unit radius = rim edge
  const D='#17181C',M=mix(c,'#5b6470',.45),H='#FFFFFF';
  const lugs=(n,r,s,f)=>{for(let i=0;i<n;i++){const a=i/n*TAU+.3;ctx.beginPath();ctx.arc(Math.cos(a)*r,Math.sin(a)*r,s,0,TAU);ctx.fillStyle=f;ctx.fill();}};
  if(yr===1983){disc(ctx,1,c);ring(ctx,.93,.05,M);for(let i=0;i<14;i++){ctx.save();ctx.rotate(i/14*TAU);ctx.fillStyle=D;ctx.beginPath();ctx.roundRect(.56,-.085,.24,.17,.04);ctx.fill();ctx.restore();}ring(ctx,.47,.035,M);disc(ctx,.34,mix(c,'#ffffff',.4));ring(ctx,.34,.03,M);lugs(5,.21,.05,D);disc(ctx,.09,M);}
  else if(yr===1987){disc(ctx,1,c);ring(ctx,.94,.04,M);for(let i=0;i<16;i++){const a=i/16*TAU;ctx.beginPath();ctx.arc(Math.cos(a)*.74,Math.sin(a)*.74,.085,0,TAU);ctx.fillStyle=D;ctx.fill();}ring(ctx,.56,.03,M);disc(ctx,.53,mix(c,'#ffffff',.45));disc(ctx,.24,M);disc(ctx,.2,c);lugs(5,.38,.04,M);}
  else if(yr===1992){disc(ctx,1,D);ctx.fillStyle=c;spokes(ctx,7,.15,.9,.15,.31,.16);ctx.fillStyle=mix(c,'#ffffff',.6);spokes(ctx,7,.2,.86,.03,.05,.16);ring(ctx,.93,.13,c);ring(ctx,.86,.02,M);disc(ctx,.27,c);ring(ctx,.27,.03,M);disc(ctx,.11,M);}
  else if(yr===1997){disc(ctx,1,D);disc(ctx,.7,'#3a3d44');ctx.fillStyle=c;spokes(ctx,5,.1,.92,.2,.25);ctx.fillStyle=M;spokes(ctx,5,.42,.8,.018,.07);ring(ctx,.93,.14,c);ring(ctx,.86,.02,M);disc(ctx,.32,c);ring(ctx,.2,.03,M);lugs(5,.27,.035,D);}
  else if(yr===2002){disc(ctx,1,D);disc(ctx,.7,'#3a3d44');ctx.fillStyle=c;spokes(ctx,7,.1,.92,.11,.17);ctx.fillStyle=M;spokes(ctx,7,.34,.9,.012,.012);ring(ctx,.94,.12,c);ring(ctx,.88,.02,M);disc(ctx,.28,c);ring(ctx,.17,.03,M);disc(ctx,.12,M);}
  else if(yr===2007){disc(ctx,1,D);disc(ctx,.72,'#3d4047');ctx.fillStyle=c;for(const s of [-1,1])spokes(ctx,5,.12,.93,.075,.085,.17*s,0);ring(ctx,.95,.1,c);disc(ctx,.26,c);ring(ctx,.15,.03,M);disc(ctx,.1,M);}
  else if(yr===2012){disc(ctx,1,D);disc(ctx,.74,'#3d4047');ctx.fillStyle=c;spokes(ctx,10,.12,.94,.055,.085,.3);ctx.fillStyle=M;spokes(ctx,10,.2,.94,.012,.02,.36,.05);ring(ctx,.96,.08,c);disc(ctx,.25,c);ring(ctx,.15,.03,M);disc(ctx,.1,M);}
  else if(yr===2018){disc(ctx,1,D);disc(ctx,.76,'#33363c');ctx.fillStyle=M;for(const s of [-1,1])spokes(ctx,10,.2,.95,.045,.05,.15*s);ctx.fillStyle=c;for(const s of [-1,1])spokes(ctx,10,.2,.95,.026,.03,.15*s);ring(ctx,.97,.06,c);disc(ctx,.23,c);disc(ctx,.12,D);}
  else {disc(ctx,1,D);disc(ctx,.78,'#33363c');ctx.fillStyle='#24262b';spokes(ctx,5,.1,.96,.15,.3);ctx.fillStyle=c;for(const s of [-1,1])spokes(ctx,5,.16,.96,.05,.045,.3*s);ctx.fillStyle=c;spokes(ctx,5,.9,.965,.3,.3,0,TAU/10);ring(ctx,.97,.06,c);disc(ctx,.22,c);disc(ctx,.13,D);}
}
function wheel(ctx,x,y,R,rim,yr,ang,rc,flip=-1){
  ctx.save();ctx.translate(x,y);ctx.scale(R,R);const k=rim/R;
  disc(ctx,1,'#141418');ring(ctx,(1+k)/2+.06,.035,'#2b2c33');ring(ctx,k+.045,.03,'#050507');
  ctx.save();ctx.scale(k,k);ctx.rotate(ang);rimArt(ctx,yr,rc);ctx.restore();
  // fixed light: stays put while the wheel turns
  ctx.save();ctx.scale(k,k);const g=ctx.createLinearGradient(.7*flip,.8*flip,-.7*flip,-.8*flip);g.addColorStop(0,'rgba(255,255,255,.38)');g.addColorStop(.42,'rgba(255,255,255,0)');g.addColorStop(.6,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(8,10,30,.42)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,1,0,TAU);ctx.fill();ctx.restore();
  ctx.beginPath();ctx.arc(0,0,.93,Math.PI*(flip<0?1.12:.12),Math.PI*(flip<0?1.45:.45));ctx.strokeStyle='rgba(255,255,255,.16)';ctx.lineWidth=.035;ctx.lineCap='round';ctx.stroke();
  ctx.restore();}
const band=(line,to)=>{const f=line[0],l=line[line.length-1];return [...line.slice(0,-1),[l[0]+400,l[1],1,0],[l[0]+400,to,1,0],[f[0]-400,to,1,0],[f[0]-400,f[1],1,0]];};
/* o: x,ground,s(px/mm),paint,yr(rim/detail year),spin,dy(body lift mm),pitch(rad),lights 0..1,brake 0..1,sheen 0..1,flat colour,sx,sy,shadow */
function car(ctx,c,o){
  const P={...PAINT[Math.round(c.yr)]||PAINT[o.yr],...(o.paint||{})}, yr=o.yr||c.yr, base=P.c;
  const hi=mix(base,'#ffffff',.42),lo=mix(base,'#0a1040',.28),dk=mix(base,'#080a24',.58),seam=mix(base,'#05061a',.62);
  const {x,ground,s,spin=0,dy=0,pitch=0,lights=0,brake=0,sheen=-1,sx=1,sy=1,shadow=.28,flat=null,wheels=true,wdrop=0}=o;
  const W=[c.fo,c.fo+c.wb];
  ctx.save();ctx.translate(x,ground);ctx.scale(-s*sx,-s*sy);ctx.translate(-c.L/2,0); // mm space, y up, nose to the right
  if(shadow>0&&!flat){ctx.fillStyle=`rgba(10,8,40,${shadow})`;ctx.beginPath();ctx.ellipse(c.L/2,-6,c.L*.51,62,0,0,TAU);ctx.fill();ctx.fillStyle=`rgba(10,8,40,${shadow*1.1})`;ctx.beginPath();ctx.ellipse(c.L/2,0,c.L*.44,34,0,0,TAU);ctx.fill();}
  const body=()=>{ctx.translate(c.L/2,300+dy);ctx.rotate(pitch);ctx.translate(-c.L/2,-300);};
  if(flat){ctx.fillStyle=flat;ctx.save();body();shape(ctx,c.body);ctx.fill();ctx.restore();for(const w of W){ctx.beginPath();ctx.arc(w,c.R,c.R,0,TAU);ctx.fill();}ctx.restore();return;}
  ctx.save();body();
  // underbody
  ctx.fillStyle='#0b0b12';shape(ctx,[[c.fo-300,300,20,0],[c.fo+c.wb+300,300,20,0],[c.fo+c.wb+240,150,30,0],[c.fo-240,150,30,0]]);ctx.fill();
  ctx.fillStyle=base;shape(ctx,c.body);ctx.fill();
  ctx.save();shape(ctx,c.body);ctx.clip();
  // planes
  let g=ctx.createLinearGradient(0,1500,0,600);g.addColorStop(0,mix(base,'#ffffff',.5));g.addColorStop(.55,hi);g.addColorStop(1,mix(base,'#ffffff',.18));
  ctx.fillStyle=g;shape(ctx,band(c.line,2000));ctx.fill();
  g=ctx.createLinearGradient(0,900,0,420);g.addColorStop(0,mix(base,'#0a1040',.10));g.addColorStop(.35,base);g.addColorStop(1,base);ctx.fillStyle=g;
  ctx.save();shape(ctx,band(c.line,-200));ctx.clip();ctx.fillRect(-100,0,6000,1200);ctx.restore();
  ctx.fillStyle=P.clad||lo;shape(ctx,band(c.low,-200));ctx.fill();
  if(P.clad){ctx.fillStyle=mix(P.clad,'#080a24',.3);ctx.fillRect(-100,0,6000,330);}
  else{g=ctx.createLinearGradient(0,340,0,180);g.addColorStop(0,rgba(dk,0));g.addColorStop(1,dk);ctx.fillStyle=g;ctx.fillRect(-100,0,6000,340);}
  // crease light
  ctx.strokeStyle=rgba(mix(base,'#ffffff',.75),.9);ctx.lineWidth=9;ctx.save();ctx.translate(0,7);shape(ctx,c.line,false);ctx.stroke();ctx.restore();
  ctx.strokeStyle=rgba(seam,.28);ctx.lineWidth=8;ctx.save();ctx.translate(0,-3);shape(ctx,c.line,false);ctx.stroke();ctx.restore();
  // rim light along the roofline / hood / deck
  ctx.save();ctx.translate(0,-9);ctx.strokeStyle='rgba(255,255,255,.62)';ctx.lineWidth=13;ctx.beginPath();trace(ctx,c.body.slice(4,14),false);ctx.stroke();ctx.restore();
  // ends turn away from the light
  g=ctx.createLinearGradient(0,0,430,0);g.addColorStop(0,'rgba(8,8,50,.34)');g.addColorStop(1,'rgba(8,8,50,0)');ctx.fillStyle=g;ctx.fillRect(-50,0,480,1100);
  g=ctx.createLinearGradient(c.L,0,c.L-420,0);g.addColorStop(0,'rgba(8,8,50,.36)');g.addColorStop(1,'rgba(8,8,50,0)');ctx.fillStyle=g;ctx.fillRect(c.L-420,0,470,1200);
  if(P.roof){ // two-tone roof
    ctx.fillStyle=P.roof;const b=c.body;shape(ctx,[[b[7][0]-10,b[7][1]-10,10,0],[b[8][0],b[8][1]+60,b[8][2],b[8][3]],[b[9][0],b[9][1]+60,b[9][2],b[9][3]],[b[10][0],b[10][1]+60,b[10][2],b[10][3]],[b[11][0]+10,b[11][1]-6,10,0],[c.gQ[3][0],c.gQ[3][1]+8,10,0],[c.gF[0][0],c.gF[0][1]+8,10,0]]);ctx.fill();
    ctx.save();ctx.translate(0,-9);ctx.strokeStyle='rgba(255,255,255,.4)';ctx.lineWidth=12;ctx.beginPath();trace(ctx,b.slice(7,12),false);ctx.stroke();ctx.restore();}
  // windshield + backlight slivers
  const b=c.body,gl='#1d2740';ctx.fillStyle=gl;
  shape(ctx,[[b[7][0]+34,b[7][1]+2,6,0],[b[8][0]-30,b[8][1]-2,40,b[8][3]>12?4:2],[b[8][0]+78,b[8][1]-20,20,-8],[b[7][0]+176,b[7][1]-2,10,0]]);ctx.fill();
  shape(ctx,[[b[11][0]-60,b[11][1]+8,6,0],[b[11][0]-180,b[11][1]+2,10,-4],[b[10][0]-10,b[10][1]-34,20,0],[b[10][0]+70,b[10][1]-14,20,4]]);ctx.fill();
  if(sheen>=0&&sheen<=1){const X=lerp(c.L+900,-900,sheen);ctx.fillStyle='rgba(255,255,255,.55)';ctx.beginPath();ctx.moveTo(X,-50);ctx.lineTo(X-520,1600);ctx.lineTo(X-250,1600);ctx.lineTo(X+270,-50);ctx.fill();ctx.fillStyle='rgba(255,255,255,.35)';ctx.beginPath();ctx.moveTo(X+350,-50);ctx.lineTo(X-170,1600);ctx.lineTo(X-90,1600);ctx.lineTo(X+430,-50);ctx.fill();}
  ctx.restore();
  // rub strip + bumpers
  if(c.strip[1]>6){ctx.save();shape(ctx,c.body);ctx.clip();ctx.strokeStyle=P.clad?mix(P.clad,'#080a24',.45):mix(base,'#0c0d22',.72);ctx.lineWidth=c.strip[1];ctx.save();ctx.translate(0,0);shape(ctx,c.low,false);ctx.stroke();ctx.restore();ctx.restore();}
  if(yr<=1983){ctx.save();shape(ctx,c.body);ctx.clip();ctx.fillStyle=mix(P.clad||lo,'#0a0b18',.35);ctx.fillRect(-20,330,c.fo-c.arch+30,196);ctx.fillRect(c.fo+c.wb+c.arch-10,330,1200,216);ctx.fillStyle='rgba(255,255,255,.2)';ctx.fillRect(-20,500,c.fo-c.arch+30,10);ctx.fillRect(c.fo+c.wb+c.arch-10,520,1200,10);ctx.restore();}
  // seams
  ctx.strokeStyle=seam;ctx.lineWidth=9;ctx.lineCap='round';for(const k of ['dF','dB','dR']){shape(ctx,c[k],false);ctx.stroke();}
  ctx.save();shape(ctx,c.body);ctx.clip();ctx.lineWidth=7;ctx.strokeStyle=rgba(seam,.75);
  const hd=c.head[2];ctx.beginPath();ctx.moveTo(c.head[1][0]+20,c.head[1][1]+16);ctx.quadraticCurveTo(hd[0],hd[1]+30,b[7][0]+10,b[7][1]-46);ctx.stroke(); // hood shut line
  if(yr>1983){ctx.beginPath();ctx.moveTo(hd[0]-14,c.head[3][1]);ctx.quadraticCurveTo(c.fo-c.arch-10,c.head[3][1]-20,c.fo-c.arch*.86,c.R+c.arch*.52);ctx.stroke();
    const t=c.tail[0];ctx.beginPath();ctx.moveTo(t[0],t[1]);ctx.quadraticCurveTo(t[0]-60,t[1]-60,c.fo+c.wb+c.arch*.9,c.R+c.arch*.42);ctx.stroke();}
  ctx.beginPath();ctx.moveTo(c.tail[1][0]-60,b[12][1]-30);ctx.quadraticCurveTo(b[11][0]+140,b[11][1]-42,b[11][0]+20,b[11][1]-24);ctx.stroke();
  ctx.restore();
  // fuel door
  ctx.beginPath();const f=c.fuel;ctx.roundRect(f[0],f[1]-20,f[2],f[3],yr<1990?14:34);ctx.lineWidth=6;ctx.strokeStyle=rgba(seam,.55);ctx.stroke();
  // greenhouse
  const X0=c.gF[0][0],X1=c.gQ[3][0];
  ctx.lineJoin='round';ctx.strokeStyle='#10121b';ctx.fillStyle='#10121b';ctx.lineWidth=26;for(const k of ['gF','gR','gQ']){shape(ctx,c[k]);ctx.stroke();}
  // black B-pillar
  ctx.beginPath();ctx.moveTo(c.gF[3][0]-6,c.gF[3][1]);ctx.lineTo(c.gF[2][0]-6,c.gF[2][1]);ctx.lineTo(c.gR[1][0]+6,c.gR[1][1]);ctx.lineTo(c.gR[0][0]+6,c.gR[0][1]);ctx.fill();
  if(c.pillar>.5){ctx.beginPath();ctx.moveTo(c.gR[3][0]-10,c.gR[3][1]);ctx.lineTo(c.gR[2][0],c.gR[2][1]-10);ctx.lineTo(c.gQ[1][0],c.gQ[1][1]);ctx.lineTo(c.gQ[0][0],c.gQ[0][1]);ctx.fill();}
  ctx.save();ctx.beginPath();for(const k of ['gF','gR','gQ'])trace(ctx,c[k]);ctx.clip();
  g=ctx.createLinearGradient(0,1420,0,900);g.addColorStop(0,'#24304e');g.addColorStop(1,'#5d7aa6');ctx.fillStyle=g;ctx.fillRect(X0-100,800,X1-X0+300,800);
  // seats and wheel
  ctx.fillStyle='#18203a';const by=c.gF[0][1];const seat=(px,h)=>{shape(ctx,[[px,by-60,20,0],[px+30,by+h*.62,60,0],[px+165,by+h*.66,60,0],[px+215,by-60,20,0]]);ctx.fill();shape(ctx,[[px+58,by+h*.62,20,0],[px+58,by+h*.93,36,0],[px+168,by+h*.95,36,0],[px+176,by+h*.62,20,0]]);ctx.fill();};
  const gh=c.gF[2][1]-by;seat(c.gF[2][0]-60,gh);seat(c.gR[2][0]-60,gh*.86);
  ctx.save();ctx.translate(c.gF[0][0]+360,by+20);ctx.rotate(-.35);ctx.strokeStyle='#18203a';ctx.lineWidth=20;ctx.beginPath();ctx.ellipse(0,0,34,150,0,0,TAU);ctx.stroke();ctx.restore();
  // glass reflection
  ctx.fillStyle='rgba(255,255,255,.17)';const rx=c.gF[0][0];for(const [q,w] of [[rx+560,190],[rx+800,60],[c.gR[0][0]+330,220],[c.gR[0][0]+600,70]]){ctx.beginPath();ctx.moveTo(q,700);ctx.lineTo(q+w,700);ctx.lineTo(q+w+430,1500);ctx.lineTo(q+430,1500);ctx.fill();}
  ctx.restore();
  // beltline trim
  ctx.strokeStyle=yr<=1983?'#c9ced4':yr>=2018?'#d9dee3':'#0f1118';ctx.lineWidth=yr>=2002||yr<=1983?9:8;ctx.beginPath();ctx.moveTo(c.gF[0][0]-6,c.gF[0][1]-14);ctx.lineTo(c.gF[3][0],c.gF[3][1]-14);ctx.lineTo(c.gR[3][0],c.gR[3][1]-14);ctx.lineTo(c.gQ[3][0]-14,c.gQ[3][1]-12);ctx.stroke();
  // handles
  for(const h of c.h){ctx.fillStyle=rgba(seam,.6);ctx.beginPath();ctx.roundRect(h[0]-4,h[1]-18,c.hw+8,40,18);ctx.fill();ctx.fillStyle=c.hs>.5?mix(base,'#ffffff',.6):'#20232c';ctx.beginPath();ctx.roundRect(h[0],h[1]-2,c.hw,c.hs>.5?22:20,11);ctx.fill();}
  // lights
  const lens=(p,f)=>{ctx.fillStyle=f;shape(ctx,p);ctx.fill();};
  ctx.save();shape(ctx,c.body);ctx.clip();
  g=ctx.createLinearGradient(c.head[0][0],c.head[0][1],c.head[2][0],c.head[2][1]);g.addColorStop(0,'#FDFEFF');g.addColorStop(1,'#A9BACD');
  if(yr>=2025){lens(c.head,'#14161e');ctx.strokeStyle='#F6FBFF';ctx.lineWidth=22;ctx.beginPath();const A=c.amb;ctx.moveTo(c.head[2][0]-90,c.head[2][1]-22);ctx.lineTo(c.head[1][0]+20,c.head[1][1]-30);ctx.lineTo(58,700);ctx.lineTo(70,560);ctx.stroke();lens([[200,730,6,0],[230,790,6,0],[400,836,6,0],[340,760,6,0]],'#6f8299');}
  else{lens(c.head,g);ctx.save();shape(ctx,c.head);ctx.clip();ctx.fillStyle='rgba(30,45,80,.35)';const mx=(c.head[0][0]+c.head[2][0])/2,my=(c.head[0][1]+c.head[2][1])/2;if(yr>=2002){ctx.beginPath();ctx.arc(mx-40,my-6,62,0,TAU);ctx.fill();ctx.fillStyle='#F4FAFF';ctx.beginPath();ctx.arc(mx-46,my,44,0,TAU);ctx.fill();}ctx.restore();
    if(yr>=2018){ctx.strokeStyle='#F6FBFF';ctx.lineWidth=16;ctx.beginPath();ctx.moveTo(110,726);ctx.lineTo(520,770);ctx.lineTo(640,868);ctx.stroke();}
    else lens(c.amb,'#FF9A1F');
    ctx.strokeStyle=rgba('#0d1020',.55);ctx.lineWidth=7;shape(ctx,c.head);ctx.stroke();}
  lens(c.tail,brake>.5?'#FF2A2A':'#C7101F');lens(c.tail2,yr>=2018?'#7d0a16':yr<=1992?'#FF9A1F':'#F2E9EA');ctx.save();ctx.translate(-14,-10);ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(c.tail[1][0]+34,c.tail[1][1]-14);ctx.lineTo(c.tail[2][0]-20,c.tail[2][1]-14);ctx.stroke();ctx.restore();
  if(yr>=2018){ctx.fillStyle='#14161e';shape(ctx,[[c.L-300,300,10,0],[c.L-60,430,10,0],[c.L+40,430,1,0],[c.L+40,200,1,0],[c.L-300,190,1,0]]);ctx.fill();shape(ctx,[[-20,250,1,0],[-20,yr>=2025?540:400,1,0],[yr>=2025?150:210,yr>=2025?500:420,14,0],[330,250,20,0]]);ctx.fill();}
  ctx.restore();
  if(c.spoiler>.5){ctx.fillStyle=P.roof||seam;shape(ctx,[[b[12][0]-330,b[12][1]-4,10,0],[b[12][0]-20,b[12][1]+34,10,0],[b[12][0]+18,b[12][1]+30,8,0],[b[12][0]+4,b[12][1]-8,8,0]]);ctx.fill();}
  // arches
  for(const w of W){ctx.save();shape(ctx,[...c.body]);ctx.clip();ctx.beginPath();ctx.arc(w,c.R,c.arch+13,0,TAU);ctx.fillStyle=P.clad?mix(P.clad,'#ffffff',.25):mix(base,'#ffffff',.3);ctx.fill();ctx.beginPath();ctx.arc(w,c.R,c.arch,0,TAU);ctx.rect(w-c.arch,0,c.arch*2,c.R);ctx.fillStyle='#0b0b12';ctx.fill();ctx.restore();}
  // mirror
  ctx.fillStyle=dk;shape(ctx,c.mir.map(p=>[p[0]+8,p[1]-10,p[2],p[3]]));ctx.fill();ctx.fillStyle=P.roof||(yr<=1983?'#20232c':mix(base,'#ffffff',.22));shape(ctx,c.mir);ctx.fill();
  ctx.restore();
  if(wheels)for(const w of W)wheel(ctx,w,c.R-wdrop,c.R,c.rim,yr,spin,P.rim,1);
  if(lights>0){ // beam, nose at x=0 in mm space, pointing toward -x
    const hx=c.head[0][0]+40,hy=(c.head[0][1]+c.head[1][1])/2;const bg=ctx.createLinearGradient(hx,0,hx-2600,0);bg.addColorStop(0,`rgba(255,250,215,${.75*lights})`);bg.addColorStop(1,'rgba(255,250,215,0)');ctx.fillStyle=bg;ctx.beginPath();ctx.moveTo(hx,hy+40);ctx.lineTo(hx-2600,hy+420);ctx.lineTo(hx-2600,hy-700);ctx.lineTo(hx,hy-50);ctx.fill();}
  ctx.restore();
}
module.exports={car,wheel,rimArt,CARS,PAINT,TAU,disc,ring};
