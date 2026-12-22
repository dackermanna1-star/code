// Bake Anybody (OFL) glyph outlines at several widths so type can be stretched per-frame
const fk=require('fontkit'),fs=require('fs');
const src='node_modules/@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2';
const chars=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,’\'-–—+/&!%#:·×→ '];
const W=[50,75,100,125,150], out={W,cap:1350/2000,wght:{}};
for(const wg of [900,600]){const G={};
 W.forEach((w,i)=>{const f=fk.openSync(src).getVariation({wdth:w,wght:wg});
  for(const c of chars){const g=f.glyphForCodePoint(c.codePointAt(0)); if(!g||g.id===0)continue;
   const cmds=g.path.commands; (G[c]??={ops:cmds.map(k=>k.command[0]==='m'?'M':k.command==='lineTo'?'L':k.command==='quadraticCurveTo'?'Q':k.command==='bezierCurveTo'?'C':'Z').join(''),adv:[],pts:[]});
   G[c].adv[i]=g.advanceWidth/2000; G[c].pts[i]=cmds.flatMap(k=>k.args).map(v=>+(v/2000).toFixed(4));}});
 for(const c in G){const L=G[c].pts.map(p=>p.length); if(new Set(L).size>1)console.log('topology mismatch',c,L);}
 out.wght[wg]=G;}
fs.writeFileSync('glyphs.json',JSON.stringify(out));
console.log(Object.keys(out.wght[900]).join(''),out.wght[900].A.adv, fs.statSync('glyphs.json').size);
