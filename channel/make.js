const {chromium}=require('playwright'),fs=require('fs');
const I={
// 1 one bench, one low sun
bench:`<rect width="800" height="800" fill="#0c0a0d"/><defs><clipPath id="c"><rect width="800" height="588"/></clipPath><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb650"/><stop offset="1" stop-color="#ff4a1c"/></linearGradient></defs>
<circle cx="400" cy="396" r="284" fill="url(#g)" clip-path="url(#c)"/><g fill="#0c0a0d"><rect x="212" y="372" width="376" height="36" rx="4"/><rect x="212" y="426" width="376" height="36" rx="4"/><rect x="198" y="492" width="404" height="27" rx="4"/><rect x="250" y="360" width="27" height="232"/><rect x="523" y="360" width="27" height="232"/></g>`,
// 2 the door left open
door:`<rect width="800" height="800" fill="#12161b"/><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6ecd6" stop-opacity=".6"/><stop offset="1" stop-color="#f6ecd6" stop-opacity="0"/></linearGradient></defs><polygon points="296,520 504,520 690,800 110,800" fill="url(#g)"/><rect x="296" y="112" width="208" height="408" fill="#f6ecd6"/><g fill="#12161b"><circle cx="400" cy="372" r="25"/><path d="M400 406 C376 406 368 420 366 440 L360 520 H440 L434 440 C432 420 424 406 400 406 Z"/></g>`,
// 3 dots running out
dots:(()=>{let s='<rect width="800" height="800" fill="#ece6da"/>',r=[78,63,50,38.5,29,21,15,10.5,10],k=0;for(let j=0;j<3;j++)for(let i=0;i<3;i++,k++)s+=`<circle cx="${232+i*172}" cy="${232+j*172}" r="${r[k]}" fill="${k==8?'#e2401b':'#17150f'}"/>`;return s})(),
// 4 small light on a very wide orbit
orbit:`<rect width="800" height="800" fill="#0b1330"/><defs><linearGradient id="g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#8fa9ff" stop-opacity=".04"/><stop offset=".5" stop-color="#8fa9ff" stop-opacity=".5"/><stop offset="1" stop-color="#eef1ff"/></linearGradient></defs><circle cx="400" cy="400" r="262" fill="none" stroke="url(#g)" stroke-width="34"/><circle cx="585" cy="215" r="92" fill="#0b1330"/><circle cx="585" cy="215" r="66" fill="#ffcf7d"/>`,
// 5 the last grain
glass:`<rect width="800" height="800" fill="#7e1d17"/><defs><clipPath id="b"><rect x="0" y="508" width="800" height="200"/></clipPath></defs>
<path id="p" d="M268 172 C268 300 372 340 372 400 C372 460 268 500 268 628 H532 C532 500 428 460 428 400 C428 340 532 300 532 172 Z" fill="none" stroke="#f3e6d3" stroke-width="26"/><path d="M268 172 C268 300 372 340 372 400 C372 460 268 500 268 628 H532 C532 500 428 460 428 400 C428 340 532 300 532 172 Z" fill="#f3e6d3" clip-path="url(#b)"/>
<g fill="#f3e6d3"><rect x="212" y="142" width="376" height="42" rx="10"/><rect x="212" y="616" width="376" height="42" rx="10"/><circle cx="400" cy="262" r="25"/></g>`};
const names=[['bench','Much Later'],['door','Thereafter'],['dots','Afterwards'],['orbit','Minor Eternity'],['glass','Unlit']];
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:800,height:800}});
for(const k in I){fs.writeFileSync(k+'.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">${I[k]}</svg>`);await p.setContent(`<body style="margin:0">${fs.readFileSync(k+'.svg')}</body>`);await p.screenshot({path:k+'.png'})}
const u=k=>'data:image/png;base64,'+fs.readFileSync(k+'.png').toString('base64');
const col=(k,n,i,bg,fg)=>`<div style="width:340px;text-align:center"><img src="${u(k)}" style="width:270px;border-radius:50%"><div style="margin:20px 0 6px;font:600 26px 'Inter Display',Inter;color:${fg}">${i+1}</div><div style="display:flex;gap:18px;justify-content:center;align-items:center;margin-top:14px"><img src="${u(k)}" style="width:88px;border-radius:50%"><img src="${u(k)}" style="width:48px;border-radius:50%"><img src="${u(k)}" style="width:24px;border-radius:50%"></div></div>`;
const q=await b.newPage({viewport:{width:1800,height:1040},deviceScaleFactor:2});
const row=(bg,fg)=>`<div style="background:${bg};height:520px;display:flex;align-items:center;justify-content:center;gap:10px">${names.map(([k,n],i)=>col(k,n,i,bg,fg)).join('')}</div>`;
await q.setContent(`<body style="margin:0">${row('#0f0f0f','#f1f1f1')}${row('#fff','#0f0f0f')}</body>`);await q.waitForTimeout(300);await q.screenshot({path:'sheet.png'});await b.close()})();
