const {createCanvas}=require('@napi-rs/canvas');const fs=require('fs');const {frame,W,H}=require('./film');
// node still.js out.png cols beat beat beat...
const [out,cols,...bs]=process.argv.slice(2);const n=bs.length,C=+cols,w=C===1?1920:C===2?960:640,h=w*9/16;const S=createCanvas(C*w,Math.ceil(n/C)*h),s=S.getContext('2d');s.imageSmoothingQuality='high';
const cv=createCanvas(W,H),c=cv.getContext('2d');const t0=Date.now();
bs.forEach((b,i)=>{try{frame(c,+b);}catch(e){console.log('ERR',b,e.stack.split('\n').slice(0,4).join('\n'));}s.drawImage(cv,(i%C)*w,Math.floor(i/C)*h,w,h);});
console.log((Date.now()-t0)/n+'ms/frame');fs.writeFileSync(out,S.toBuffer('image/png'));
