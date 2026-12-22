const {createCanvas}=require('@napi-rs/canvas');const {spawn}=require('child_process');const {frame,W,H}=require('./film');
const [a,z,out,Nsub]=process.argv.slice(2);const A=+a,Z=+z,N=+(Nsub||8),FPS=60,SH=.8;
const cv=createCanvas(W,H),c=cv.getContext('2d',{willReadFrequently:true});
const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',W+'x'+H,'-r',''+FPS,'-i','-','-c:v','libx264','-preset','ultrafast','-qp','0','-pix_fmt','yuv444p',out],{stdio:['pipe','inherit','inherit']});
const FAST=[[0,7],[30,37],[60,82],[90,97],[104,130],[228,242],[314,336],[360,368],[390,398],[411,426],[434,442],[449,457],[464,486],[508,520],[530,546],[600,614],[658,678],[682,686],[697,701],[704,720],[780,790],[838,860],[876,900],[944,982],[1004,1022],[1080,1094],[1128,1156]];
const samples=f=>FAST.some(([a,b])=>f>=a&&f<b)?28:N;
const px=W*H,acc=new Uint16Array(px*3),buf=Buffer.alloc(px*3);
(async()=>{for(let f=A;f<Z;f++){acc.fill(0);
  const n=samples(f);for(let k=0;k<n;k++){frame(c,(f+k/n*SH)/FPS*2+1e-6);const d=cv.data();for(let i=0,j=0;j<px*3;i+=4,j+=3){acc[j]+=d[i];acc[j+1]+=d[i+1];acc[j+2]+=d[i+2];}}
  const h=n>>1;for(let j=0;j<px*3;j++)buf[j]=(acc[j]+h)/n;
  if(!ff.stdin.write(Buffer.from(buf)))await new Promise(r=>ff.stdin.once('drain',r));}
 ff.stdin.end();ff.on('close',()=>console.log('done',A,Z));})();
