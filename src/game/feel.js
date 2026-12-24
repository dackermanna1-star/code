// How a body that keeps coming takes a hit. The part that was struck jolts and is carried back into the walk within a step:
// a shoulder is thrown back, a belly folds, a knee gives. Stiff, damped springs, so it lands once and never sways about.
// It costs a stride, not the balance: losing that is left to physics, and to blows heavy enough for it.
import {rotL} from '../engine/anim.js'
const cl=(x,a,b)=>x<a?a:x>b?b:x
//          armL armR nod  tilt kneeL kneeR fold
const K=[    95,  95, 150, 150, 105,  105,  80],D=[15,15,18,18,17,17,15],N=7,TOP=[1.1,1.1,.75,.6,1,1,.9]
// fw, sd: the hit's direction ahead and to the left of the body. k: how hard, 1 = a rifle round
export function feel(e,h,fw,sd,k,now){const b=h.bone,F=e.fe||(e.fe=new Float32Array(N*2)),J=e.sk.J,c=Math.cos(e.yaw),s=Math.sin(e.yaw);e.feT=.9
  // where on the body, from the middle to its left
  const arm=b>5&&b<14,left=arm?(b<10?1:-1):b>13?(b<17?.7:-.7):cl(((h.x-J[9])*c-(h.z-J[11])*s)/.15,-1,1)
  // struck off centre, the trunk turns around the hole
  const turn=cl(-fw*left*(arm?1.15:.85)+(b<4?sd*fw*.2:0),-1.2,1.2)
  if(arm)F[N+(b<10?0:1)]-=fw*k*19;else if(b===3||b===2){if(left>.35)F[N]-=fw*k*12*left;else if(left<-.35)F[N+1]+=fw*k*12*left}
  if(b===4||b===5){F[N+2]+=fw*k*17;F[N+3]-=sd*k*14}
  if(b>13)F[N+(b<17?4:5)]+=k*(b===14||b===17?13:16);if(b<2)F[N+6]+=k*(b?13:9)
  for(let i=0;i<N;i++)F[N+i]=cl(F[N+i],-19,19)
  // what it costs in pace: a leg most, the trunk some, an arm next to nothing
  let q=Math.max(e.slow||0,b>13?.42+.2*k:0)+(b>13?.08:arm?.10:.24)*k;q=Math.min(b>13?.78:.60,q)
  // a solid hit after a while without one stops the stride for a moment
  if(!arm&&k>.5&&k*(e.T.heavy?0:1)&&now>(e.hiT||0)){e.hiT=now+1.1;q=Math.max(q,.55+.42*Math.min(1,k))}
  e.slow=Math.max(e.slow||0,q);return turn}
export function feelStep(e,dt){if(e.slow>0)e.slow=Math.max(0,e.slow-dt*(e.slow>.6?2.6:e.slow>.42?1.7:1.2));if(!(e.feT>0))return;e.feT-=dt;const F=e.fe,n=dt>.02?2:1,g=dt/n;for(let j=0;j<n;j++)for(let i=0;i<N;i++){F[N+i]+=(-K[i]*F[i]-D[i]*F[N+i])*g;F[i]+=F[N+i]*g;if(F[i]>TOP[i]){F[i]=TOP[i];if(F[N+i]>0)F[N+i]=0}else if(F[i]<-TOP[i]){F[i]=-TOP[i];if(F[N+i]<0)F[N+i]=0}}if(e.feT<=0)F.fill(0)}
export function feelPose(e,P){if(!(e.feT>0))return;const F=e.fe,f=F[6],a=F[4],b=F[5],g=Math.max(0,a)+Math.max(0,b)
  for(let i=0;i<2;i++){const x=F[i],u=i?11:7,o=i?-1:1;if(Math.abs(x)<.004)continue;rotL(P,u-1,0,1,0,o*x*.35);rotL(P,u,1,0,0,x*1.05);rotL(P,u,0,0,1,o*Math.abs(x)*.30);rotL(P,u+1,1,0,0,-Math.abs(x)*.5)}
  if(F[2]||F[3]){rotL(P,4,1,0,0,F[2]*.8);rotL(P,5,1,0,0,F[2]*.8);rotL(P,4,0,0,1,F[3]*.6);rotL(P,5,0,0,1,F[3]*.7);rotL(P,3,1,0,0,F[2]*.35)}
  if(Math.abs(f)>.004){rotL(P,1,1,0,0,f*.55);rotL(P,2,1,0,0,f*.45);rotL(P,4,1,0,0,f*.3);P.r[2]-=f*.09;P.r[1]-=Math.abs(f)*.05}
  if(g>.004){P.r[1]-=Math.min(.2,.17*g);rotL(P,0,0,0,1,(b-a)*.20);rotL(P,1,0,0,1,(a-b)*.13);rotL(P,1,1,0,0,g*.22);rotL(P,2,1,0,0,g*.10)}}
