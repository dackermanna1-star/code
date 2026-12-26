"""A small 3D stage on OpenGL (software rasteriser): sun with soft shadows, sky, fog, lamps, instances, depth of field, bloom."""
import moderngl as gl, numpy as np, math, os
OLD = 'OLDGLOW' in os.environ
W, H, FPS = 1920, 1080, 24
norm = lambda v: np.asarray(v, float) / max(np.linalg.norm(v), 1e-9)
def persp(fov, asp, n, f): t = 1 / math.tan(math.radians(fov) / 2); return np.array([[t / asp, 0, 0, 0], [0, t, 0, 0], [0, 0, (f + n) / (n - f), 2 * f * n / (n - f)], [0, 0, -1, 0]])
def ortho(r, n, f): return np.array([[1 / r, 0, 0, 0], [0, 1 / r, 0, 0], [0, 0, -2 / (f - n), -(f + n) / (f - n)], [0, 0, 0, 1.]])
def look(e, c, up=(0, 1, 0), roll=0.):
    e, c = np.asarray(e, float), np.asarray(c, float); f = norm(c - e); s = norm(np.cross(f, up)); u = np.cross(s, f)
    if roll: a = math.radians(roll); s, u = s * math.cos(a) + u * math.sin(a), u * math.cos(a) - s * math.sin(a)
    m = np.eye(4); m[0, :3], m[1, :3], m[2, :3] = s, u, -f; m[:3, 3] = -m[:3, :3] @ e; return m
def T(x, y=0, z=0): m = np.eye(4); m[:3, 3] = (x, y, z); return m
Tr = T
def S(x, y=None, z=None): return np.diag([x, x if y is None else y, x if z is None else z, 1.])
def R(ax, d):
    a = math.radians(d); c, s = math.cos(a), math.sin(a); m = np.eye(4); i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[ax]; m[i, i] = m[j, j] = c; m[i, j] = -s; m[j, i] = s; return m

COMMON = '''#version 330
uniform mat4 uV, uP, uSM; uniform vec3 uEye, uSun, uSunC, uAmbT, uAmbB, uFogC; uniform vec4 uFog; uniform float uTime, uShadow, uBias; uniform sampler2DShadow tSh;
uniform float uCloud, uAdd; uniform vec3 uZen, uHor, uGlow; uniform vec4 uSkyP; uniform int uNL; uniform vec4 uLP[12]; uniform vec4 uLC[12];
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uZen,1.-exp(-y*uSkyP.x));vec2 a=normalize(d.xz+1e-5),s=normalize(uSun.xz+1e-5);float k=max(dot(a,s),0.);float near=pow(k*.5+.5,uSkyP.w);
 c+=uGlow*(near*exp(-y*uSkyP.y));float sd=max(dot(d,uSun),0.);c+=uSunC*uSkyP.z*(pow(sd,900.)*2.5+pow(sd,60.)*.07); if(uCloud>0.&&d.y>.004){ vec2 q=d.xz/(d.y+.09)*1.1+vec2(uTime*.006,uTime*.0025); float a=fbm(q*vec2(.55,1.)+3.), b=fbm(q*2.3+7.); float m=smoothstep(.46,.78,a*.72+b*.36)*uCloud*smoothstep(.004,.10,d.y); vec3 lit=mix(uHor*1.12,uHor*.62+uZen*.25,smoothstep(.5,.9,a+b*.3)); lit+=uGlow*.8*near*exp(-y*2.2)*(1.-a); c=mix(c,lit,m*.85);} return c;}
'''
VS = COMMON + '''
in vec3 in_pos; in vec3 in_nrm; in vec4 in_col; in vec2 in_uv;
#ifdef INST
in vec4 i0,i1,i2; in vec4 icol;
#endif
uniform mat4 uM; out vec3 vP, vN, vL; out vec4 vC; out vec2 vUV; out vec4 vI;
//DISP
void main(){ vec3 p=in_pos,n=in_nrm; vI=vec4(1);
#ifdef INST
 mat4 m=transpose(mat4(i0,i1,i2,vec4(0,0,0,1))); vI=icol;
#else
 mat4 m=uM;
#endif
 vL=p; vec4 w=m*vec4(p,1.); vec3 nn=normalize(mat3(m)*n);
#ifdef DISP
 disp(w.xyz,nn);
#endif
 vP=w.xyz; vN=nn; vC=in_col; vUV=in_uv; gl_Position=uP*uV*w; }'''
FS = COMMON + '''
in vec3 vP, vN, vL; in vec4 vC; in vec2 vUV; in vec4 vI; layout(location=0) out vec4 o;
float shadow(vec3 p, vec3 n){ if(uShadow<.5) return 1.; vec4 q=uSM*vec4(p+n*uBias,1.); vec3 s=q.xyz*.5+.5; if(any(lessThan(s,vec3(0)))||any(greaterThan(s,vec3(1)))) return 1.;
 float a=0.; vec2 t=uShadow/vec2(textureSize(tSh,0)); float r=h21(gl_FragCoord.xy)*6.283; mat2 m=mat2(cos(r),-sin(r),sin(r),cos(r));
 const vec2 K[8]=vec2[8](vec2(.35,.1),vec2(-.3,.25),vec2(.05,-.45),vec2(-.6,-.35),vec2(.7,-.35),vec2(.45,.75),vec2(-.35,.85),vec2(-.95,.1));
 for(int i=0;i<8;i++) a+=texture(tSh,vec3(s.xy+m*K[i]*t*1.6,s.z)); return a/8.; }
vec3 fogged(vec3 c, vec3 p){ vec3 d=p-uEye; float l=length(d); float y=max(p.y,0.); float f=1.-exp(-max(l-uFog.y,0.)*uFog.x*exp(-y*uFog.z)); return mix(c, uFog.w>.5?sky(vec3(d.x,abs(d.y)*.2,d.z)/l):uFogC, clamp(f,0.,1.)); }
struct Surf{ vec3 alb; vec3 emi; vec3 n; float ao; float spec; float gloss; float trans; };
//SURF
void main(){ Surf s; s.alb=vC.rgb*vI.rgb; s.emi=vec3(0); s.n=normalize(vN); s.ao=vC.a; s.spec=0.; s.gloss=40.; s.trans=0.; if(!gl_FrontFacing) s.n=-s.n;
 surf(s); vec3 V=normalize(uEye-vP); float nl=dot(s.n,uSun); float sh=shadow(vP,s.n); vec3 c=uSunC*(max(nl,0.)+max(-nl,0.)*s.trans)*sh; c+=mix(uAmbB,uAmbT,s.n.y*.5+.5)*s.ao; vec3 sp=vec3(0);
 vec3 h=normalize(V+uSun); sp+=uSunC*pow(max(dot(s.n,h),0.),s.gloss)*sh*step(0.,nl);
 for(int i=0;i<uNL;i++){ vec3 l=uLP[i].xyz-vP; float d2=dot(l,l); l/=sqrt(d2); float k=uLP[i].w/(d2+.02); vec3 lc=uLC[i].rgb*k; if(uLC[i].a>0.) lc*=smoothstep(uLC[i].a,1.,-l.y+0.); c+=lc*(max(dot(s.n,l),0.)+max(-dot(s.n,l),0.)*s.trans); sp+=lc*pow(max(dot(s.n,normalize(V+l)),0.),s.gloss); }
 vec3 r=s.alb*c+s.spec*sp+s.emi; o=vec4(fogged(r,vP)-(uAdd>.5?fogged(vec3(0),vP):vec3(0)),1.); }'''
SKYF = COMMON + '''in vec2 uv; out vec4 o; uniform mat4 uIVP; void main(){ vec4 a=uIVP*vec4(uv,1,1); vec3 d=normalize(a.xyz/a.w-uEye); o=vec4(sky(d),1); }'''
QV = '''#version 330
in vec2 in_pos; out vec2 uv; void main(){uv=in_pos; gl_Position=vec4(in_pos,.99999,1);}'''
POST = '''#version 330
in vec2 uv; out vec4 o; uniform sampler2D tC, tB, tK, tM; uniform vec4 uG; uniform vec4 uDof; uniform vec3 uTint, uLift; uniform float uExp, uSat, uSeed, uNear, uFar, uGrain;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 tone(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){ vec2 t=uv*.5+.5; vec3 c;
 if(uDof.y>0.){ ivec2 P=ivec2(gl_FragCoord.xy), M=textureSize(tK,0)-1; vec4 m=texelFetch(tK,P,0); float R=texelFetch(tM,P/16,0).r; c=m.rgb;
  if(R>.55){ float r=min(abs(m.a),uDof.z); int n=int(clamp(8.+34.*R/uDof.z,12.,40.)); vec3 s=vec3(0); float w=0.; float a0=h(gl_FragCoord.xy)*6.283;
  for(int i=0;i<n;i++){ float f=sqrt((float(i)+.5)/float(n))*R; float a=a0+float(i)*2.39996; vec4 q=texelFetch(tK,clamp(P+ivec2(round(vec2(cos(a),sin(a))*f)),ivec2(0),M),0); float rq=min(abs(q.a),uDof.z); if(q.a>m.a) rq=min(rq,r*1.2+.6); float k=smoothstep(f-1.2,f+1.2,rq)/(rq*rq+1.); s+=q.rgb*k; w+=k; } float k0=1./(r*r+1.); s+=m.rgb*k0; w+=k0; c=s/w; } }
 else c=texture(tC,t).rgb;
 c+=texture(tB,t).rgb*uG.x; c*=uExp*uTint; c*=1.-uG.y*pow(length(uv*vec2(.8,.62)),2.6); c=tone(c); c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,uSat); c=c*(1.-uLift)+uLift;
 float g=(h(gl_FragCoord.xy+uSeed*17.3)+h(gl_FragCoord.yx*1.7+uSeed*31.1)-1.); c+=g*uGrain*(.35+.65*(1.-abs(2.*l-1.))); o=vec4(c,1); }'''
BLUR = '''#version 330
in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 d; uniform float th; void main(){ vec2 p=uv*.5+.5; vec3 s=vec3(0); float w=0.; for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/14.); vec3 c=min(texture(t,p+d*float(i)).rgb,vec3(30.)); if(th>0.) c=max(c-th,0.); s+=c*k; w+=k; } o=vec4(s/w,1); }'''
COCF = '''#version 330
in vec2 uv; out vec4 o; uniform sampler2D tC, tD; uniform vec4 uDof; uniform float uNear, uFar; void main(){ ivec2 p=ivec2(gl_FragCoord.xy); float z=texelFetch(tD,p,0).r*2.-1.; z=2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); o=vec4(min(texelFetch(tC,p,0).rgb,vec3(12.)),clamp((1./uDof.x-1./z)*uDof.y,-200.,200.)); }'''
TILE = '''#version 330
in vec2 uv; out vec4 o; uniform sampler2D tK; uniform float uR; void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*16, M=textureSize(tK,0)-1; float m=0.; for(int y=0;y<16;y++) for(int x=0;x<16;x++) m=max(m,abs(texelFetch(tK,min(b+ivec2(x,y),M),0).a)); o=vec4(min(m,uR)); }'''
DILA = '''#version 330
in vec2 uv; out vec4 o; uniform sampler2D tM; void main(){ ivec2 b=ivec2(gl_FragCoord.xy), M=textureSize(tM,0)-1; float m=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++) m=max(m,texelFetch(tM,clamp(b+ivec2(x,y),ivec2(0),M),0).r); o=vec4(m); }'''
PLAIN = 'void surf(inout Surf s){}'

class Mesh:
    def __init__(self, v, f, n=None, col=(.6, .6, .6), ao=1., uv=None, flat=False):
        v = np.asarray(v, np.float32).reshape(-1, 3); f = np.asarray(f, np.int32).reshape(-1, 3); col = np.asarray(col, np.float32)
        if flat:
            i = f.ravel(); v = v[i]; uv = None if uv is None else np.asarray(uv)[i]; col = col[i] if col.ndim == 2 else col; ao = ao[i] if np.ndim(ao) else ao; f = np.arange(len(i)).reshape(-1, 3); a = np.cross(v[1::3] - v[::3], v[2::3] - v[::3]); n = np.repeat(a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9), 3, 0)
        if n is None:
            n = np.zeros_like(v); a = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
            for k in range(3): np.add.at(n, f[:, k], a)
            n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        self.v, self.f, self.n = v, f, np.asarray(n, np.float32); N = len(v); self.a = np.empty((N, 12), np.float32); self.a[:, :3] = v; self.a[:, 3:6] = self.n; self.a[:, 6:9] = col[..., :3]; self.a[:, 9] = ao; self.a[:, 10:] = 0 if uv is None else uv; self.vbo = None; self.va = {}; self.dirty = False; self.inst = None
    def update(self, v, n): self.a[:, :3] = v; self.a[:, 3:6] = n; self.dirty = True; return self
    def instances(self, mats, cols=None):
        m = np.asarray(mats, np.float32)[:, :3, :4].reshape(-1, 12); c = np.ones((len(m), 4), np.float32) if cols is None else np.asarray(cols, np.float32); self.inst = np.hstack([m, c]).astype(np.float32); self.idirty = True; return self

class Stage:
    def __init__(s, w=W, h=H, ms=4, shadow=3072):
        s.ctx = c = gl.create_context(standalone=True, backend='egl'); s.w, s.h = w, h; s.progs = {}; s.tex = {}; s.shn = shadow; s.dep = {}
        s.cr = c.renderbuffer((w, h), 4, samples=ms, dtype='f2'); s.dr = c.depth_renderbuffer((w, h), samples=ms); s.fbo = c.framebuffer([s.cr], s.dr)
        s.tC = c.texture((w, h), 4, dtype='f2'); s.tD = c.depth_texture((w, h)); s.tD.compare_func = ''; s.res = c.framebuffer([s.tC], s.tD); s.tC.repeat_x = s.tC.repeat_y = False
        s.b = [c.texture((w // 6, h // 6), 4, dtype='f2') for _ in range(2)]; s.bf = [c.framebuffer([t]) for t in s.b]
        for t in s.b: t.repeat_x = t.repeat_y = False; t.filter = (gl.LINEAR, gl.LINEAR)
        s.out = c.framebuffer([c.texture((w, h), 3)]); s.sh = c.depth_texture((shadow, shadow)); s.sh.compare_func = '<='; s.sh.repeat_x = s.sh.repeat_y = False; s.sh.filter = (gl.LINEAR, gl.LINEAR); s.shf = c.framebuffer(depth_attachment=s.sh)
        s.k = [c.texture(z, 4, dtype='f2') for z in ((w, h), ((w + 15) // 16, (h + 15) // 16), ((w + 15) // 16, (h + 15) // 16))]; s.kf = [c.framebuffer([x]) for x in s.k]
        for x in s.k: x.filter = (gl.NEAREST, gl.NEAREST)
        q = c.buffer(np.array([-1, -1, 3, -1, -1, 3], 'f4')); s.q = {k: c.vertex_array(c.program(vertex_shader=QV, fragment_shader=f), [(q, '2f', 'in_pos')]) for k, f in dict(sky=SKYF, post=POST, blur=BLUR, coc=COCF, tile=TILE, dila=DILA).items()}
        s.shp = [c.program(vertex_shader='#version 330\n' + d + 'in vec3 in_pos;\n#ifdef INST\nin vec4 i0,i1,i2;\n#endif\nuniform mat4 uM,uSM; void main(){\n#ifdef INST\n mat4 m=transpose(mat4(i0,i1,i2,vec4(0,0,0,1)));\n#else\n mat4 m=uM;\n#endif\n gl_Position=uSM*m*vec4(in_pos,1);}', fragment_shader='#version 330\nvoid main(){}') for d in ('', '#define INST\n')]
    def prog(s, surf, inst=False, disp=''):
        k = (surf, inst, disp)
        if k not in s.progs:
            d = ('#define INST\n' if inst else '') + ('#define DISP\n' if disp else ''); p = lambda t: t.replace('#version 330\n', '#version 330\n' + d)
            s.progs[k] = s.ctx.program(vertex_shader=p(VS).replace('//DISP', disp), fragment_shader=p(FS).replace('//SURF', surf))
        return s.progs[k]
    def texture(s, name, a, mip=True, linear=True, repeat=False, new=False):
        if name in s.tex and not new: return s.tex[name]
        a = np.ascontiguousarray(a); a = a[..., None] if a.ndim == 2 else a; f = a.dtype == np.float32
        if name in s.tex and s.tex[name].size == (a.shape[1], a.shape[0]): t = s.tex[name]; t.write(a.tobytes())
        else:
            if name in s.tex: s.tex[name].release()
            t = s.ctx.texture((a.shape[1], a.shape[0]), a.shape[2], a.tobytes(), dtype='f4' if f else 'f1', alignment=1)
        if mip: t.build_mipmaps(); t.filter = (gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); t.anisotropy = float(os.environ.get('ANI', 8))
        else: t.filter = (gl.LINEAR, gl.LINEAR) if linear else (gl.NEAREST, gl.NEAREST)
        t.repeat_x = t.repeat_y = repeat; s.tex[name] = t; return t
    def begin(s, eye, at, fov=35, near=.1, far=2000, roll=0, up=(0, 1, 0), sun=(.4, .6, .3), sunc=(2.6, 2.5, 2.3), amb=((.30, .34, .40), (.12, .12, .12)), fog=(0, 0, 0, 0), fogc=(0, 0, 0), sky=None, shadow=None, soft=1.4, bias=.02, lights=(), time=0., cloud=0.):
        s.eye = np.asarray(eye, float); s.V = look(eye, at, up, roll); s.Pm = persp(fov, s.w / s.h, near, far); s.near, s.far = near, far; s.sun = norm(sun); s.items = []; s.skyon = sky is not None; s.shadow = shadow; s.L = lights
        k = sky or dict(zen=(0, 0, 0), hor=(0, 0, 0), glow=(0, 0, 0), p=(3, 6, 0, 4)); s.U = dict(uEye=s.eye, uSun=s.sun, uSunC=sunc, uAmbT=amb[0], uAmbB=amb[1], uFogC=fogc, uFog=fog, uTime=time, uShadow=soft if shadow else 0., uBias=bias, uZen=k['zen'], uHor=k['hor'], uGlow=k['glow'], uSkyP=k['p'], uNL=len(lights)); s.clear = fogc; s.U['uCloud'] = float(cloud)
        if shadow: c, r = shadow; e = np.asarray(c, float) + s.sun * r * 3; s.SM = ortho(r, .1, r * 6) @ look(e, c, (0, 1, 0) if abs(s.sun[1]) < .99 else (0, 0, 1))
        else: s.SM = np.eye(4)
    def add(s, mesh, M=None, surf=PLAIN, disp='', cast=True, show=True, tex=None, blend=None, **u): s.items.append((mesh, np.eye(4) if M is None else M, surf, disp, cast, show, tex or {}, blend, u))
    def _va(s, m, prog, shadow=False):
        c = s.ctx
        if m.vbo is None: m.vbo = c.buffer(m.a.tobytes()); m.ibo = c.buffer(m.f.astype('i4').tobytes()); m.ivb = None
        if m.dirty: m.vbo.write(m.a.tobytes()); m.dirty = False
        if m.inst is not None and m.idirty:
            b = m.inst.tobytes()
            if m.ivb is None or m.ivb.size != len(b): m.ivb = c.buffer(b); m.va = {}
            else: m.ivb.write(b)
            m.idirty = False
        if prog not in m.va:
            A = [('in_pos', 3), ('in_nrm', 3), ('in_col', 4), ('in_uv', 2)]; fm = ' '.join(f'{n}f' if a in prog else f'{n * 4}x' for a, n in A); L = [(m.vbo, fm, *[a for a, _ in A if a in prog])]
            if m.inst is not None: B = [('i0', 4), ('i1', 4), ('i2', 4), ('icol', 4)]; fm = ' '.join('4f' if a in prog else '16x' for a, _ in B); L.append((m.ivb, fm + '/i', *[a for a, _ in B if a in prog]))
            m.va[prog] = c.vertex_array(prog, L, m.ibo)
        return m.va[prog]
    def _draw(s, m, p, M, PV):
        va = s._va(m, p)
        if m.inst is not None: return va.render(instances=len(m.inst))
        if len(m.f) < 400000: return va.render()
        if not hasattr(m, 'tiles'):
            P_ = m.a[:, :3]; c = P_[m.f[:, 0]]; lo, hi = P_.min(0), P_.max(0); g = np.minimum(((c - lo) / np.maximum(hi - lo, 1e-9) * 24).astype(int), 23); k = g[:, 0] * 24 + g[:, 2]; o = np.argsort(k, kind='stable'); m.f = m.f[o]; k = k[o]; m.ibo.write(m.f.astype('i4').tobytes()); e = np.flatnonzero(np.diff(k)) + 1; a, b = np.r_[0, e], np.r_[e, len(k)]; m.tiles = []
            for i, j in zip(a, b): q = P_[m.f[i:j].ravel()]; l, h = q.min(0), q.max(0); m.tiles.append((i, j, np.array([[x, y, z, 1.] for x in (l[0], h[0]) for y in (l[1], h[1]) for z in (l[2], h[2])]).T))
        X = PV @ np.asarray(M, float)
        for i, j, c in m.tiles:
            q = X @ c; w = q[3]
            if not ((q[0] > w).all() or (q[0] < -w).all() or (q[1] > w).all() or (q[1] < -w).all() or (q[2] > w).all() or (q[2] < -w).all()): va.render(vertices=3 * int(j - i), first=3 * int(i))
    @staticmethod
    def _set(p, k, v):
        if k in p:
            v = np.asarray(v, np.float32) if not isinstance(v, (int, float)) else v
            if isinstance(v, np.ndarray) and v.shape == (4, 4) and p[k].array_length == 1: p[k].write(v.T.astype('f4').tobytes())
            elif isinstance(v, np.ndarray) and v.ndim >= 1 and p[k].array_length > 1: b = np.zeros((p[k].array_length, p[k].dimension), 'f4'); v = v.reshape(-1, p[k].dimension); b[:len(v)] = v; p[k].write(b.tobytes())
            else: p[k].value = tuple(float(x) for x in v) if isinstance(v, np.ndarray) and v.ndim else (v if isinstance(v, int) else float(v))
    def scene(s):
        c = s.ctx
        if s.shadow:
            s.shf.use(); s.shf.clear(depth=1.); c.enable(gl.DEPTH_TEST); c.disable(gl.CULL_FACE); c.polygon_offset = (1.5, 2.)
            for m, M, surf, disp, cast, show, tex, bl, u in s.items:
                if cast: p = s.shp[m.inst is not None]; s._set(p, 'uSM', s.SM); s._set(p, 'uM', M); s._draw(m, p, M, s.SM)
            c.polygon_offset = (0, 0)
        s.fbo.use(); s.fbo.clear(*s.clear, 1.); c.enable(gl.DEPTH_TEST); VP = s.Pm @ s.V
        if s.skyon:
            p = s.q['sky'].program; [s._set(p, k, v) for k, v in s.U.items()]; s._set(p, 'uIVP', np.linalg.inv(VP)); c.disable(gl.DEPTH_TEST); s.q['sky'].render(); c.enable(gl.DEPTH_TEST)
        LP = [[*l['p'], l.get('k', 1.)] for l in s.L]; LC = [[*l['c'], l.get('cone', 0.)] for l in s.L]
        for m, M, surf, disp, cast, show, tex, bl, u in s.items:
            if not show: continue
            p = s.prog(surf, m.inst is not None, disp); [s._set(p, k, v) for k, v in s.U.items()]; s._set(p, 'uV', s.V); s._set(p, 'uAdd', float(bl == 'add')); s._set(p, 'uP', s.Pm); s._set(p, 'uSM', s.SM); s._set(p, 'uM', M); [s._set(p, k, v) for k, v in u.items()]
            if s.L: s._set(p, 'uLP', np.array(LP)); s._set(p, 'uLC', np.array(LC))
            if 'tSh' in p: s.sh.use(0); p['tSh'].value = 0
            for i, (k, t) in enumerate(tex.items()):
                if k in p: t.use(i + 1); p[k].value = i + 1
            if bl: c.enable(gl.BLEND); c.blend_func = {'add': (gl.ONE, gl.ONE), 'mul': (gl.ZERO, gl.SRC_COLOR), 'alpha': (gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)}[bl]; s.fbo.depth_mask = False
            s._draw(m, p, M, VP)
            if bl: c.disable(gl.BLEND); s.fbo.depth_mask = True
        c.copy_framebuffer(s.res, s.fbo)
    def finish(s, exp=1., bloom=.12, th=1., vig=.35, dof=None, tint=(1, 1, 1), sat=1., lift=(0, 0, 0), grain=.028, seed=0, raw=False):
        s.scene(); c = s.ctx; c.disable(gl.DEPTH_TEST); b = s.q['blur']; p = b.program; w, h = s.b[0].size
        if not OLD: s.tC.build_mipmaps(0, 3); s.tC.filter = (gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR)      # small bright points must not slip between the samples
        for f, t, d, k in ((0, s.tC, (1.5 / w, 0), th), (1, s.b[0], (0, 1.5 / h), 0), (0, s.b[1], (3.2 / w, 0), 0), (1, s.b[0], (0, 3.2 / h), 0)): s.bf[f].use(); t.use(0); p['t'].value = 0; p['d'].value = d; p['th'].value = k; b.render()
        s.tC.filter = (gl.LINEAR, gl.LINEAR)
        if dof:
            for f, q, tx, U in ((0, 'coc', dict(tC=s.tC, tD=s.tD), dict(uDof=(dof[0], dof[1], dof[2], 0), uNear=s.near, uFar=s.far)), (1, 'tile', dict(tK=s.k[0]), dict(uR=dof[2])), (2, 'dila', dict(tM=s.k[1]), {})):
                s.kf[f].use(); a = s.q[q]; p = a.program
                for i, (k, x) in enumerate(tx.items()): x.use(i); p[k].value = i
                for k, v in U.items(): s._set(p, k, v)
                a.render()
        s.out.use(); a = s.q['post']; p = a.program; s.tC.use(0); s.b[1].use(1); s.k[0].use(2); s.k[2].use(3)
        for k, v in dict(tC=0, tB=1, tK=2, tM=3).items(): p[k].value = v
        for k, v in dict(uG=(bloom, vig, 0, 0), uDof=(dof[0], dof[1], dof[2], 0) if dof else (1, 0, 0, 0), uTint=tint, uLift=lift, uExp=exp, uSat=sat, uSeed=float(seed % 997), uNear=s.near, uFar=s.far, uGrain=grain).items(): s._set(p, k, v)
        a.render(); return np.frombuffer(s.out.read(components=3, alignment=1), np.uint8).reshape(s.h, s.w, 3)[::-1].copy()

# ---- simple shapes
def box(x=1, y=1, z=1, **k):
    v = np.array([[a, b, c] for a in (-.5, .5) for b in (-.5, .5) for c in (-.5, .5)]) * (x, y, z); f = [[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]]; return Mesh(v, f, flat=True, **k)
def rbox(x=1, y=1, z=1, r=.05, n=4, **k):
    """Box with rounded edges."""
    g = np.unique(np.r_[np.linspace(0, 1, n + 1)]); V, F = [], []; o = 0; e = np.array([x, y, z]) / 2 - r; a = np.r_[-1 - g[::-1], 1 + g][:]; t = np.r_[-np.ones(n + 1), np.ones(n + 1)]; q = np.r_[np.tan(np.pi / 4 * -g[::-1]), np.tan(np.pi / 4 * g)]; m = len(q)
    for ax in range(3):
        for s in (-1, 1):
            for i in range(m):
                for j in range(m):
                    d = np.zeros(3); d[ax] = s; d[(ax + 1) % 3] = q[i]; d[(ax + 2) % 3] = q[j] * s; c = np.zeros(3); c[ax] = s * e[ax]; c[(ax + 1) % 3] = t[i] * e[(ax + 1) % 3]; c[(ax + 2) % 3] = t[j] * s * e[(ax + 2) % 3]; d /= np.linalg.norm(d); V.append(np.r_[c + d * r, d])
            for i in range(m - 1):
                for j in range(m - 1): p = o + i * m + j; F += [[p, p + m, p + m + 1], [p, p + m + 1, p + 1]]
            o += m * m
    V = np.array(V); return Mesh(V[:, :3], F, n=V[:, 3:], **k)
def plane(x=1, z=1, nx=1, nz=1, **k):
    X, Z = np.meshgrid(np.linspace(-x / 2, x / 2, nx + 1), np.linspace(-z / 2, z / 2, nz + 1)); v = np.stack([X, 0 * X, Z], -1).reshape(-1, 3); i = np.arange((nx + 1) * (nz + 1)).reshape(nz + 1, nx + 1); a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); uv = np.stack([X / x + .5, Z / z + .5], -1).reshape(-1, 2); return Mesh(v, np.r_[np.c_[a, d, c], np.c_[a, c, b]], uv=uv, **k)
def lathe(pr, n=48, **k):
    """Turn a profile [(radius, height), ...] about the y axis."""
    p = np.array(pr, float); a = np.linspace(0, 2 * np.pi, n + 1); v = np.stack([np.outer(np.cos(a), p[:, 0]), np.tile(p[:, 1], (n + 1, 1)), np.outer(np.sin(a), p[:, 0])], -1).reshape(-1, 3); m = len(p); i = np.arange((n + 1) * m).reshape(n + 1, m); A, B, C, D = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel(); uv = np.stack([np.repeat(a / (2 * np.pi), m), np.tile(np.linspace(0, 1, m), n + 1)], -1); return Mesh(v, np.r_[np.c_[A, C, B], np.c_[A, D, C]], uv=uv, **k)
def tube(P, r, n=10, **k):
    P = np.asarray(P, float); t = np.gradient(P, axis=0); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); u = np.cross(t[0], (0, 1, 0) if abs(t[0][1]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); V, N = [], []; r = np.broadcast_to(r, len(P))
    for i in range(len(P)):
        u = u - t[i] * (u @ t[i]); u /= np.linalg.norm(u); w = np.cross(t[i], u); a = np.linspace(0, 2 * np.pi, n, endpoint=False); d = np.outer(np.cos(a), u) + np.outer(np.sin(a), w); V.append(P[i] + d * r[i]); N.append(d)
    m = len(P); i = np.arange(m * n).reshape(m, n); j = np.roll(i, -1, 1); F = np.r_[np.c_[i[:-1].ravel(), j[:-1].ravel(), j[1:].ravel()], np.c_[i[:-1].ravel(), j[1:].ravel(), i[1:].ravel()]]; return Mesh(np.vstack(V), F, n=np.vstack(N), **k)
def join(*ms):
    a = np.vstack([m.a for m in ms]); o = np.cumsum([0] + [len(m.a) for m in ms[:-1]]); f = np.vstack([m.f + k for m, k in zip(ms, o)]); r = Mesh(a[:, :3], f, n=a[:, 3:6]); r.a[:] = a; return r
def moved(m, M, col=None):
    a = m.a.copy(); a[:, :3] = m.a[:, :3] @ M[:3, :3].T + M[:3, 3]; n = m.a[:, 3:6] @ np.linalg.inv(M[:3, :3]); a[:, 3:6] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    if col is not None: a[:, 6:9] = col
    f = m.f if np.linalg.det(M[:3, :3]) > 0 else m.f[:, ::-1]; r = Mesh(a[:, :3], f, n=a[:, 3:6]); r.a[:] = a; return r
