// Post: one WebGL pass chain. Bloom, then lens, print and camera damage.
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const BLUR = 'precision highp float;varying vec2 v;uniform sampler2D s;uniform vec2 d;uniform float th;void main(){vec3 a=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float f=float(i),g=exp(-f*f/14.);vec3 c=texture2D(s,v+d*f).rgb;if(th>0.)c*=smoothstep(th,1.,max(c.r,max(c.g,c.b)));a+=c*g;w+=g;}gl_FragColor=vec4(a/w,1.);}';
const FS = `precision highp float;varying vec2 v;uniform sampler2D s,b;uniform float t,ca,zoom,bloom,grain,vig,bulge,glitch,half_,inv,flash,vhs,fade,shA,shR,roll;uniform vec2 whip,c;uniform vec3 fc;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 g3(vec2 u,vec2 o){return vec3(texture2D(s,u+o).r,texture2D(s,u).g,texture2D(s,u-o).b);}
void main(){vec2 asp=vec2(16./9.,1.),u=v;
 u.y=fract(u.y+roll);
 vec2 q=(u-c)*asp;float r=length(q);
 u=c+(u-c)*(1.-bulge*(1.-r*r*1.1));
 if(shA>0.){float w=exp(-pow((r-shR)*9.,2.));u-=normalize(q+1e-5)/asp*w*shA;}
 if(glitch>0.){float k=floor(t*30.),y=floor(u.y*18.+h(vec2(k,1.))*9.),n=h(vec2(y,k));if(n>1.-glitch*.65)u.x+=(h(vec2(k,y+3.))-.5)*glitch*.35;}
 if(vhs>0.){float l=floor(u.y*270.);u.x+=(h(vec2(l,floor(t*60.)))-.5)*.0022*vhs+.0016*vhs*sin(u.y*9.+t*5.);float y=fract(t*.13);u.x+=vhs*.03*exp(-pow((u.y-y)*60.,2.))*(h(vec2(l,t))-.3);}
 vec2 dir=(u-c),o=dir*ca*.0062+vec2(ca*.00035,0.);vec3 col;
 if(zoom>.001||dot(whip,whip)>1e-7){col=vec3(0.);float j=h(v*vec2(1920.,1080.)+t);for(int i=0;i<14;i++){float f=(float(i)+j)/14.;vec2 w=u-dir*zoom*f+whip*(f-.5);col+=g3(w,o);}col/=14.;}else col=g3(u,o);
 col+=texture2D(b,u).rgb*bloom;
 if(half_>0.){vec2 px=v*vec2(1920.,1080.);float a=.52;vec2 z=mat2(cos(a),-sin(a),sin(a),cos(a))*px/9.;vec2 f=fract(z)-.5;float lum=dot(col,vec3(.3,.59,.11)),d=length(f);float dotk=smoothstep(.06,-.06,d-(.72*sqrt(1.-clamp(lum,0.,1.))));col=mix(col,col*mix(1.12,.55,dotk),half_);}
 if(fade>0.){float l=dot(col,vec3(.3,.59,.11));col=mix(col,mix(vec3(l),col,.72)*vec3(1.04,.97,.84)+vec3(.075,.05,.03),fade);}
 if(vhs>0.)col*=1.-.07*vhs*step(.5,fract(v.y*270.));
 col=mix(col,vec3(1.)-col,inv);
 float n=h(v*vec2(1920.,1080.)*.5+fract(t*7.)*91.)-.5;col+=n*grain;
 vec2 e=(v-.5)*asp;col*=1.-vig*smoothstep(.45,1.15,length(e));
 col=mix(col,fc,flash);gl_FragColor=vec4(col,1.);}`;
function makePost(out) {
  const gl = out.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  const prog = fs => { const p = gl.createProgram(); for (const [ty, sr] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(ty); gl.shaderSource(s, sr); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); return p; };
  const pb = prog(BLUR), pf = prog(FS), loc = (p, n) => gl.getUniformLocation(p, n);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = (w, h) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); return x; };
  const fbo = (w, h) => { const t = tex(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const src = tex(), A = fbo(320, 180), B = fbo(320, 180);
  const D = { ca: .5, zoom: 0, bloom: .3, grain: .055, vig: .35, bulge: 0, glitch: 0, half_: 0, inv: 0, flash: 0, vhs: 0, fade: 0, shA: 0, shR: 0, roll: 0 };
  return (canvas, t, o = {}) => {
    const u = { ...D, ...o }; gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.useProgram(pb); gl.uniform1i(loc(pb, 's'), 0);
    [[src, A, [1 / 160, 0], .72], [A.t, B, [0, 1 / 90], 0], [B.t, A, [1 / 60, 0], 0], [A.t, B, [0, 1 / 34], 0]].forEach(([i, f, d, th]) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.viewport(0, 0, f.w, f.h); gl.bindTexture(gl.TEXTURE_2D, i); gl.uniform2f(loc(pb, 'd'), ...d); gl.uniform1f(loc(pb, 'th'), th); gl.drawArrays(gl.TRIANGLES, 0, 3); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, out.width, out.height); gl.useProgram(pf); gl.bindTexture(gl.TEXTURE_2D, src); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.t); gl.uniform1i(loc(pf, 's'), 0); gl.uniform1i(loc(pf, 'b'), 1);
    for (const k in D) gl.uniform1f(loc(pf, k), u[k]); gl.uniform1f(loc(pf, 't'), t % 61); gl.uniform2f(loc(pf, 'whip'), ...(u.whip || [0, 0])); gl.uniform2f(loc(pf, 'c'), ...(u.c || [.5, .5])); const f = u.fc || '#fff6dc'; gl.uniform3f(loc(pf, 'fc'), ...[1, 3, 5].map(i => parseInt(f.slice(i, i + 2), 16) / 255));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
