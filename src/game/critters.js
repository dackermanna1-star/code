// pigeons that burst into the air and rats that bolt, whenever somebody comes close or a gun goes off
const PI=Math.PI,rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a)
const Q=(yaw,pitch,roll)=>{const a=Math.sin(yaw/2),b=Math.cos(yaw/2),c=Math.sin(pitch/2),d=Math.cos(pitch/2),e=Math.sin(roll/2),f=Math.cos(roll/2);return[b*c*f+a*d*e,a*d*f-b*c*e,b*d*e-a*c*f,b*d*f+a*c*e]}
export class Critters{
  constructor(G){this.G=G;this.t=0;this.L=G.town.props.all.filter(h=>h.name==='pigeon'||h.name==='rat').map(h=>({h,bird:h.name==='pigeon',x:h.x,z:h.z,y:h.y,rot:h.rot,s:0,t:0,d:0,peck:rnd(9)}))}
  reset(){for(const c of this.L){c.s=0;c.h.vis=true;c.h.rot=c.rot}}
  scare(c,x,z,d){if(c.s)return;const a=Math.atan2(c.h.x-x,c.h.z-z)+rnd(-.7,.7);c.s=1;c.d=d;c.t=0;c.a=a;c.v=c.bird?rnd(3.4,5.6):rnd(3.6,5);c.up=rnd(2.6,4);c.T=c.bird?3.4:rnd(1.1,2.3);c.f=rnd(6)}
  update(dt){if(!this.L.length)return;const G=this.G,p=G.player,V=G.view,T=G.town,P=G.phys;this.t-=dt;if(this.t<0){this.t=.12;const loud=G.noiseT>G.time;let flock=null
      for(const c of this.L){const h=c.h;if(c.s||!h.vis||Math.abs(h.x-V.x)>V.rx+4||Math.abs(h.z-V.z)>V.rz+4)continue;const r=c.bird?3.8:3.2,d=Math.hypot(h.x-p.x,h.z-p.z);let sx=p.x,sz=p.z,go=d<r;if(!go&&loud&&Math.hypot(h.x-G.noiseX,h.z-G.noiseZ)<Math.min(16,G.noise*.7)){go=true;sx=G.noiseX;sz=G.noiseZ}
        if(!go)for(const e of G.zombies.list)if(!e.dead&&Math.abs(e.x-h.x)<1.7&&Math.abs(e.z-h.z)<1.7){go=true;sx=e.x;sz=e.z;break}
        if(go){this.scare(c,sx,sz,rnd(.12));if(c.bird){flock=c;for(const o of this.L)if(o.bird&&!o.s&&o.h.vis&&Math.hypot(o.h.x-h.x,o.h.z-h.z)<4.5)this.scare(o,sx,sz,rnd(.05,.4))}}
        else if(c.bird&&rnd()<.05){h.rot+=rnd(-.8,.8);c.nod=.25;T.props.place(h,h.x,h.y,h.z,Q(h.rot,.55,0));T.force=true}else if(c.nod){c.nod=0;T.props.place(h,h.x,h.y,h.z,Q(h.rot,0,0));T.force=true}}
      if(flock){const x=flock.h.x,z=flock.h.z;for(let i=0;i<6;i++)G.after(i*.075+rnd(.03),()=>G.audio?.play('step_leaves',x,1+i*.4,z,{vol:.34-.04*i,rate:rnd(1.7,2.2)}));for(let i=0;i<3;i++)G.fx.add(x+rnd(-.5,.5),.4,z+rnd(-.5,.5),rnd(-.5,.5),rnd(.6,1.3),rnd(-.5,.5),{size:.035,life:2.2,tile:0,col:[.5,.5,.54],a:.7,drag:2,fade:2})}}
    for(const c of this.L){if(c.s!==1)continue;if((c.d-=dt)>0)continue;const h=c.h;c.t+=dt;const k=c.t;if(k>c.T){if(c.bird){h.vis=false;c.s=2}else c.s=0;T.force=true;continue}
      let x=h.x,y=h.y,z=h.z;if(c.bird){const v=c.v*Math.min(1,.25+k*1.5);c.a+=Math.sin(c.f+k*2)*dt*.5;x+=Math.sin(c.a)*v*dt;z+=Math.cos(c.a)*v*dt;y+=(c.up*Math.min(1,k*4)+k*.8)*dt;h.rot=c.a;T.props.place(h,x,y,z,Q(c.a,-.5+.25*Math.min(1,k),Math.sin(k*62+c.f)*.55*(k<1.4?1:.6)))}
      else{const nx=x+Math.sin(c.a)*c.v*dt,nz=z+Math.cos(c.a)*c.v*dt,q=P.cell(nx+Math.sin(c.a)*.3,nz+Math.cos(c.a)*.3);if(q<0||P.block[q]&&!P.block[P.cell(x,z)]){c.a+=rnd(1,2)*(c.f>3?1:-1);continue}x=nx;z=nz;c.a+=Math.sin(k*9+c.f)*dt*2.2;h.rot=c.a;y=G.groundAt(x,z);T.props.place(h,x,y,z,Q(c.a+Math.sin(k*38)*.12,0,0))}
      T.force=true}}
}
