"""The places in the film: the town, the bay, the beach, the figure."""
from stage import *
import json, functools
D = '/opt/m/work/'; OSM = '/opt/m/osm/'
# ------------------------------------------------------------ the town
WALL = '''uniform float uNight, uLit, uPlain; uniform vec3 uWin; uniform sampler2D tMap;
void surf(inout Surf s){ float h=vUV.y; vec3 w=vP; vec2 m=(w.xz+1000.)/2000.; 
 if(vUV.x>=0.){ float d=length(uEye-vP); float cw=2.7, ch=3.0; vec2 c=vec2(vUV.x/cw, (h-.35)/ch); vec2 id=floor(c), f=fract(c); float fw=max(fwidth(c.x),fwidth(c.y)); float a=smoothstep(.30-fw,.30+fw,f.x)*(1.-smoothstep(.70-fw,.70+fw,f.x))*smoothstep(.26-fw,.26+fw,f.y)*(1.-smoothstep(.78-fw,.78+fw,f.y)); a*=1.-uPlain; float r=h21(id+floor(vUV.x*.013)*7.); float bar=1.-smoothstep(.012,.012+fw,abs(f.x-.5)); bar=max(bar,1.-smoothstep(.012,.012+fw,abs(f.y-.52))); 
  s.ao*=mix(.62,1.,smoothstep(0.,5.,h)); s.alb*=mix(1.,.97+.06*fbm(w.xy*.7+w.z),.6); float lit=step(1.-uLit,r); vec3 g=mix(vec3(.10,.115,.135),vec3(.16,.18,.2),h21(id*3.1)); s.alb=mix(s.alb,g*(1.-.0*bar),a*.85*(1.-bar*.6)); s.spec=a*.25; s.emi+=a*(1.-bar*.7)*lit*uWin*(.35+.9*h21(id+5.))*uNight*(.8+.35*f.y); }
 if(uNight>0.){ float g=textureLod(tMap,m,3.5).r; float lampg=0.; s.emi+=s.alb*vec3(1.,.62,.32)*uNight*.34*smoothstep(.05,.7,textureLod(tMap,m,5.).r)*exp(-max(h,0.)*.22)*step(0.,vUV.x)*(.5+.5*fbm(w.xz*.03)); } }'''
GROUND = '''uniform sampler2D tMap; uniform float uNight, uWet; uniform vec3 uRoad, uLand, uWater; uniform vec4 uCone[10]; uniform vec4 uCone2[10]; uniform int uNC; uniform float uOnly;
float lampf(vec2 p){ float s=0.; vec2 q=p/26.; vec2 i=floor(q); for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){ vec2 c=i+vec2(a,b); vec2 o=vec2(h21(c),h21(c+9.))*.7+.15; float on=smoothstep(.25,.6,textureLod(tMap,((c+o)*26.+1000.)/2000.,1.).r); float d=length(p-(c+o)*26.); s+=on*exp(-d*d/70.);} return s; }
void surf(inout Surf s){ vec2 m=(vP.xz+1000.)/2000.; vec3 t=texture(tMap,m).rgb; float inside=step(max(abs(m.x-.5),abs(m.y-.5)),.4995); t=mix(vec3(0,0,.9),t,inside); float n=fbm(vP.xz*.35), n2=fbm(vP.xz*.05); vec3 land=uLand*(.82+.36*n2); vec3 road=uRoad*(.93+.14*n); s.alb=mix(land,road,t.r); s.ao=t.b; float w=smoothstep(.4,.6,t.g)*(1.-smoothstep(.3,.6,t.r));
 if(w>0.){ vec2 q=vP.xz*.22; float e=.25; vec2 g=vec2(fbm(q+vec2(e,0)+uTime*.05)-fbm(q-vec2(e,0)+uTime*.05),fbm(q+vec2(0,e)-uTime*.04)-fbm(q-vec2(0,e)-uTime*.04)); vec3 nn=normalize(vec3(-g.x*.22,1.,-g.y*.22)); vec3 V=normalize(uEye-vP); vec3 r=reflect(-V,nn); float F=.03+.97*pow(1.-clamp(dot(V,nn),0.,1.),5.); s.alb=mix(s.alb,uWater*.4,w); s.emi+=w*sky(vec3(r.x,abs(r.y),r.z))*F*.9; s.ao=mix(s.ao,1.,w); s.spec=0.; }
 if(uNight>0.) s.emi+=(1.-w)*mix(uLand,uRoad,.5+.5*t.r)*vec3(1.,.60,.30)*uNight*1.5*lampf(vP.xz)*(.4+.6*t.r)*t.b;
 if(uNC>0){ float k=0.; for(int i=0;i<uNC;i++){ vec2 d=vP.xz-uCone[i].xy; float l=length(d); float a=dot(d/l,uCone[i].zw); float c=smoothstep(uCone2[i].x-.015,uCone2[i].x+.015,a)*(1.-smoothstep(uCone2[i].y*.75,uCone2[i].y,l)); k=max(k,c*uCone2[i].z*exp(-l/uCone2[i].y*.8)); } s.emi+=s.alb*k*vec3(.75,.9,1.)*2.6; } }'''
class Town:
    def __init__(s, st):
        d = np.load(D + 'town.npz'); s.st = st; s.b = Mesh(d['V'], d['F'], n=d['N'], uv=d['U']); s.b.a[:, 6:10] = d['C']; s.g = plane(8000, 8000, 1, 1); g = d['ground']; s.tm = st.texture('town', g[:, :]); s.P = {k[2:]: d[k] for k in d.files if k.startswith('p_')}
    def add(s, night=0., lit=.2, plain=0., road=(.30, .31, .33), land=(.34, .36, .33), water=(.05, .08, .09), cones=(), win=(1.6, .95, .45), cast=True):
        s.st.add(s.b, surf=WALL, tex={'tMap': s.tm}, cast=cast, uNight=float(night), uLit=float(lit), uPlain=float(plain), uWin=win)
        u = dict(uNight=float(night), uRoad=road, uLand=land, uWater=water, uNC=int(len(cones)))
        if len(cones): u['uCone'] = np.array([[c['p'][0], c['p'][1], *norm(c['d'])] for c in cones]); u['uCone2'] = np.array([[math.cos(math.radians(c.get('a', 30))), c.get('r', 45), c.get('k', 1.), 0] for c in cones])
        s.st.add(s.g, surf=GROUND, tex={'tMap': s.tm}, cast=False, **u)
O = (54.2732257, -8.4761271)
def txy(lon, lat): return np.stack([(np.asarray(lon) - O[1]) * 111320. * math.cos(math.radians(O[0])), -(np.asarray(lat) - O[0]) * 111250.], -1)
@functools.lru_cache(None)
def route(f):
    c = np.array(json.load(open(f'{OSM}{f}.json'))['routes'][0]['geometry']['coordinates']); p = txy(c[:, 0], c[:, 1]); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; return p, d
def along(f, k):
    p, d = route(f); s = k * d[-1]; return np.array([np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])])
LINE = 'uniform float uUpto, uFrom, uGlow2; uniform vec3 uCol; void surf(inout Surf s){ if(vUV.x>uUpto||vUV.x<uFrom) discard; s.alb=vec3(0); s.emi=uCol*uGlow2*(1.+2.5*exp(-(uUpto-vUV.x)*.12)*step(uUpto,1e5)); s.ao=0.; }'
def ribbon(P, w, y=.3):
    """A flat line on the ground (or through the air when P is 3D); uv.x is the distance along it."""
    P = np.asarray(P, float); P = np.c_[P[:, 0], np.full(len(P), y), P[:, 1]] if P.shape[1] == 2 else P; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.gradient(P, axis=0); n = np.stack([-t[:, 2], 0 * t[:, 0], t[:, 0]], -1); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); v = np.empty((2 * len(P), 3)); v[::2] = P - n * w / 2; v[1::2] = P + n * w / 2; i = np.arange(len(P) - 1) * 2; return Mesh(v, np.r_[np.c_[i, i + 1, i + 3], np.c_[i, i + 3, i + 2]], n=np.tile([0, 1, 0], (len(v), 1)), uv=np.stack([np.repeat(d, 2), np.tile([0, 1], len(P))], -1))
def smooth(P, step=2., it=3):
    P = np.asarray(P, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; keep = np.r_[True, np.diff(d) > 1e-6]; P, d = P[keep], d[keep]; s = np.arange(0, d[-1] + step, step); Q = np.stack([np.interp(s, d, P[:, k]) for k in range(P.shape[1])], -1)
    for _ in range(it): Q[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4
    return Q

# ------------------------------------------------------------ the figure
class Figure:
    COL = dict(man=((.36, .30, .26), (.05, .05, .055), (.03, .03, .03), (.27, .27, .27)), free=((.36, .30, .26), (.05, .05, .055), (.03, .03, .03), (.27, .27, .27)), runner=((.5, .4, .34), (.20, .22, .26), (.3, .3, .3), (.10, .08, .06)), other=((.5, .4, .34), (.24, .23, .22), (.08, .07, .06), (.16, .12, .09)))
    def __init__(s, kind='man', col=None):
        d = np.load(f'{D}human_{kind}.npz'); s.P, s.N, s.F, s.part, s.pos, s.hand, s.st, s.sn = d['P'], d['N'], d['F'], d['part'], d['pos'], d['hand'], d['stand'], d['standN']; s.stride = float(s.pos[-1]); c = np.array(col or s.COL[kind]); s.mesh = Mesh(s.P[0], s.F, n=s.N[0], col=c[s.part]); s.frame = 0
    def at(s, dist, rest=0.):
        """Pose for the distance walked, so that the feet never slide; rest 0..1 brings him to a standstill."""
        r = (dist % s.stride); f = float(np.interp(r, s.pos, np.arange(len(s.pos)))); i = int(f) % len(s.P); j = (i + 1) % len(s.P); k = f - int(f); v, n, s.h = s.P[i] * (1 - k) + s.P[j] * k, s.N[i] * (1 - k) + s.N[j] * k, s.hand[i] * (1 - k) + s.hand[j] * k
        if rest > 0: v, n, s.h = v * (1 - rest) + s.st * rest, n * (1 - rest) + s.sn * rest, s.h * (1 - rest) + np.array([-.32, .78, .08]) * rest
        s.mesh.update(v, n); return s.mesh
    def stand(s): s.mesh.update(s.st, s.sn); s.h = np.array([-.32, .78, .08]); return s.mesh

# ------------------------------------------------------------ the beach at Rosses Point.  The sea lies towards -z; the shore runs along x; metres.
SEAWARD = 298.      # compass bearing the beach faces
def sunpos(h):
    """Sun over Rosses Point on 15 June 2009; h = hours of Irish summer time (24.5 = half past midnight). Altitude, bearing."""
    jd = 2454997.5 + (h - 1) / 24; n = jd - 2451545.; r = math.radians; g = r(357.529 + .98560028 * n); L = 280.459 + .98564736 * n; l = r(L + 1.915 * math.sin(g) + .02 * math.sin(2 * g)); e = r(23.439); ra = math.atan2(math.cos(e) * math.sin(l), math.cos(l)); de = math.asin(math.sin(e) * math.sin(l)); la = r(54.306); H_ = r((280.46061837 + 360.98564736629 * n) % 360 - 8.57) - ra
    return math.degrees(math.asin(math.sin(la) * math.sin(de) + math.cos(la) * math.cos(de) * math.cos(H_))), (math.degrees(math.atan2(math.sin(H_), math.cos(H_) * math.sin(la) - math.tan(de) * math.cos(la))) + 180) % 360
def bearing(az, alt=0.): a, b = math.radians(az - SEAWARD), math.radians(alt); return np.array([math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)])
KEY = [  # sun altitude: zenith, horizon, glow, glow falloff/disc, sunlight, ambient top, ambient bottom, exposure
 (-14, (.010, .016, .032), (.050, .070, .100), (.09, .085, .075), (3., 9., 0., 5.), (0, 0, 0), (.030, .040, .058), (.012, .014, .018), 2.0),
 (-9., (.020, .034, .066), (.095, .125, .165), (.22, .17, .115), (3., 8., 0., 5.), (0, 0, 0), (.060, .080, .115), (.022, .026, .032), 1.55),
 (-4., (.055, .085, .140), (.22, .25, .285), (.55, .33, .16), (2.8, 6.5, 0., 5.), (.0, .0, .0), (.15, .18, .23), (.05, .055, .06), 1.2),
 (0.5, (.12, .165, .235), (.42, .41, .40), (.95, .48, .19), (2.6, 5., .5, 5.), (.9, .42, .16), (.27, .30, .35), (.09, .09, .09), 1.0),
 (6.0, (.19, .25, .33), (.60, .58, .54), (.75, .42, .18), (2.5, 4.5, 1., 4.), (1.9, 1.25, .72), (.36, .40, .46), (.13, .125, .12), .92),
 (20., (.25, .33, .43), (.68, .70, .71), (.30, .20, .11), (2.3, 4., 1., 3.), (2.4, 2.05, 1.6), (.42, .48, .55), (.16, .155, .15), .88),
 (50., (.27, .36, .47), (.70, .73, .75), (.10, .08, .05), (2.2, 4., .8, 3.), (2.7, 2.5, 2.2), (.44, .50, .58), (.17, .165, .16), .85)]
def light(h, dull=0.):
    """Everything the light does at that hour, as arguments for Stage.begin, and the exposure."""
    al, az = sunpos(h); K = [k[0] for k in KEY]; g = lambda i: np.array([np.interp(al, K, [np.broadcast_to(k[i], np.shape(KEY[0][i]) or (1,))[c] for k in KEY]) for c in range(np.size(KEY[0][i]))]); z, hz, gl_, p, sc, at, ab, ex = [g(i) for i in range(1, 9)]
    if dull: m = lambda c: c * (1 - dull) + dull * c.mean() * np.array([.97, 1., 1.04]); z = m(z) * (1 + .5 * dull); hz = m(hz); gl_ = gl_ * (1 - .85 * dull); sc = sc * (1 - .93 * dull); at = m(at) * (1 + .3 * dull); p[2] *= 1 - dull
    return dict(sun=bearing(az, max(al, .6)), sunc=tuple(sc), amb=(tuple(at), tuple(ab)), sky=dict(zen=tuple(z), hor=tuple(hz), glow=tuple(gl_), p=tuple(p))), float(ex[0])
SANDH = '''float sandh(vec2 p){ float z=p.y; float d=smoothstep(34.,75.,z); return z*.028 + (vn(p*vec2(.05,.09))-.5)*.10*smoothstep(-6.,12.,z) + d*(1.5+5.5*vn(p*.045+3.)+2.*vn(p*.13)); }
float swash(float x,float t){ return (.55+.45*sin(t*.62+1.7*vn(vec2(x*.035,t*.05))*3.))*((.6+.8*vn(vec2(x*.055,t*.13)))*.16+.030*(vn(vec2(x*.8,t*.22))-.5)+.022*(vn(vec2(x*2.7+3.,t*.31))-.5))*uSurge; }
float tide(float x,float t){ return uTide+swash(x,t); }
'''
SANDD = 'uniform float uTide, uSurge;\n' + SANDH + 'void disp(inout vec3 p, inout vec3 n){ p.y+=sandh(p.xz); float e=.15; n=normalize(vec3(sandh(p.xz-vec2(e,0))-sandh(p.xz+vec2(e,0)),2.*e,sandh(p.xz-vec2(0,e))-sandh(p.xz+vec2(0,e)))); }'
SAND = 'uniform float uTide, uSurge, uWetTop; uniform sampler2D tFoot; uniform vec4 uFoot; uniform float uFootOn; uniform vec3 uSand;\n' + SANDH + '''
void surf(inout Surf s){ vec2 p=vP.xz; float d=length(uEye-vP); float dune=smoothstep(36.,60.,p.y); float n=fbm(p*6.), n2=fbm(p*.6); vec3 a=uSand*(.86+.2*n2)*(.93+.14*n*exp(-d*.05)); a=mix(a,vec3(.17,.19,.10)*(.6+.9*fbm(p*1.7)),dune*smoothstep(.35,.55,fbm(p*.35+7.)+.1));
 float rip=sin((p.y*1.0+fbm(p*.7)*2.2)*17.); float ra=exp(-d*.09)*(1.-dune)*.055; s.n=normalize(s.n+vec3(0,0,rip*ra)+vec3(vn(p*23.)-.5,0,vn(p*23.+5.)-.5)*.12*exp(-d*.12));
 float lvl=vP.y-uTide; float wet=1.-smoothstep(uWetTop*.75,uWetTop,lvl+(n2-.5)*.035); float film=1.-smoothstep(.0,.045,vP.y-tide(p.x,uTime)); 
 if(uFootOn>.5){ vec2 q=(p-uFoot.xy)/uFoot.zw; if(all(greaterThan(q,vec2(0)))&&all(lessThan(q,vec2(1)))){ vec2 e=1./vec2(textureSize(tFoot,0)); float h0=texture(tFoot,q).r; vec2 g=vec2(texture(tFoot,q+vec2(e.x,0)).r-texture(tFoot,q-vec2(e.x,0)).r,texture(tFoot,q+vec2(0,e.y)).r-texture(tFoot,q-vec2(0,e.y)).r); s.n=normalize(s.n+vec3(g.x,0,g.y)*2.4); a*=1.-.38*clamp(h0,0.,1.); wet*=1.-.35*clamp(h0,0.,1.); } }
 a*=mix(1.,.42,wet); vec3 V=normalize(uEye-vP); vec3 nn=normalize(mix(s.n,vec3(0,1,0),.75+.22*film)); vec3 r=reflect(-V,nn); float F=.03+.97*pow(1.-clamp(dot(V,nn),0.,1.),5.); s.emi+=wet*(.30+.70*film)*F*sky(vec3(r.x,abs(r.y)+.01,r.z)); s.spec=wet*.5; s.gloss=90.; s.alb=a; s.ao=1.-.25*dune*fbm(p*2.); }'''
WAVE = '''uniform float uTide, uSurge, uChop;
''' + SANDH + '''
vec3 wv(vec2 p,vec2 d,float l,float a,float s){ float k=6.2832/l; float f=k*(dot(d,p)-s*uTime); return vec3(a*sin(f), a*k*cos(f)*d); }
vec3 waves(vec2 p){ float dep=clamp(-p.y*.028,0.,1.); float sh=smoothstep(0.,.35,dep)*uChop; vec2 q=p+vec2(3.*vn(p*.03),4.*vn(p*.021+4.)); vec3 r=wv(q,vec2(.12,.99),13.,.10*sh,2.6)+wv(q,vec2(-.2,.98),7.3,.045*sh,2.1)+wv(q,vec2(.35,.93),4.1,.022*sh,1.7)+wv(q,vec2(-.5,.86),2.3,.010*sh,1.3); return r; }
'''
SEAD = WAVE + 'void disp(inout vec3 p, inout vec3 n){ vec3 w=waves(p.xz); p.y=uTide+w.x+ (1.-smoothstep(0.,14.,-p.z))*swash(p.x,uTime); n=normalize(vec3(-w.y,1.,-w.z)); }'
SEA = WAVE + '''uniform vec3 uDeep; uniform float uGlit;
void surf(inout Surf s){ vec2 p=vP.xz; float d=length(uEye-vP); vec3 w=waves(p); float fd=exp(-d*.012); vec2 q=p*vec2(.8,1.3); float e=.12; float t=uTime*.35; vec2 g=vec2(fbm(q+vec2(e,t))-fbm(q+vec2(-e,t)),fbm(q+vec2(0,e+t))-fbm(q+vec2(0,-e+t)))/(2.*e)*.13; vec2 q2=p*.11+vec2(t*.2,0); g+=vec2(fbm(q2+vec2(e,0))-fbm(q2-vec2(e,0)),fbm(q2+vec2(0,e))-fbm(q2-vec2(0,e)))/(2.*e)*.05; vec3 n=normalize(vec3(-w.y*fd-g.x*(.35+.65*fd),1.,-w.z*fd-g.y*(.35+.65*fd)));
 vec3 V=normalize(uEye-vP); vec3 r=reflect(-V,n); r.y=abs(r.y)+.02; r=normalize(r); float F=.02+.98*pow(1.-clamp(dot(V,n),0.,1.),5.); F=min(F,.75+.25*fd); float dep=uTide+w.x-sandh(p); vec3 refl=sky(r); float cr=smoothstep(.55,1.,w.x/(.11*uChop+1e-3))*(1.-smoothstep(.2,1.1,dep)); float br=fbm(p*vec2(.9,2.6)+vec2(0,-uTime*.55)); float fine=fbm(p*vec2(6.,9.)+vec2(uTime*.1,-uTime*.4)); br=br*.72+fine*.30; float foam=cr*smoothstep(.38,.62,br+cr*.2)+ (1.-smoothstep(.0,.035,abs(dep-.02)))*smoothstep(.35,.6,fbm(p*3.+uTime*.2))*.8; vec2 lp=p*vec2(1.1,1.5)+vec2(uTime*.05,-uTime*.12); lp+=.35*vec2(vn(p*3.),vn(p*3.+7.)); float lace=(1.-smoothstep(.0,.030+.03*fine,abs(fbm(lp)-.47)))*(1.-smoothstep(.12,.75,dep))*(.25+.75*smoothstep(.4,.6,vn(p*.5+uTime*.05)))*.55; lace+=smoothstep(.60,.75,br)*(1.-smoothstep(.05,.40,dep))*.35; foam=clamp(foam+lace,0.,1.)*exp(-d*.006);
 s.alb=mix(uDeep*(.25+.75*exp(-max(dep,0.)*2.5)),vec3(.8),foam); s.emi=refl*F*(1.-foam); float gl=pow(max(dot(normalize(V+uSun),n),0.),260.); s.emi+=uSunC*gl*uGlit; s.spec=0.; s.n=vec3(0,1,0); s.ao=1.; if(dep<.004) discard; }'''
RIDGE = 'uniform float uHaze; void surf(inout Surf s){ float k=vC.r*uHaze; s.alb=vec3(0); vec3 d=normalize(vP-uEye); vec3 h=sky(vec3(d.x,.02,d.z)); s.emi=mix(h*vec3(.20,.225,.25),h*.86,k)*mix(1.,.93+.14*fbm(vec2(vUV.x*90.,vUV.y*40.)),1.-k); s.ao=0.; }'
class Beach:
    def __init__(s, st, view=(54.3092, -8.5745)):
        s.st = st; g = lambda n, a, p: np.sign(np.linspace(-1, 1, n)) * np.abs(np.linspace(-1, 1, n)) ** p * a
        def grid(X, Z): x, z = np.meshgrid(X, Z); v = np.stack([x, 0 * x, z], -1).reshape(-1, 3); nx, nz = len(X), len(Z); i = np.arange(nx * nz).reshape(nz, nx); a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); return Mesh(v, np.r_[np.c_[a, d, c], np.c_[a, c, b]], n=np.tile([0, 1., 0], (len(v), 1)))
        s.sand = grid(g(260, 900, 2.6), np.r_[np.linspace(-14, 40, 180), np.linspace(41, 140, 60)]); s.sea = grid(g(240, 6000, 3.2), -np.r_[-9, np.linspace(-8.7, 40, 160), 40 + np.geomspace(1, 9000, 90)][::-1]); s.ridges = s.skyline(view)
    def skyline(s, view):
        f = D + 'skyline.npy'
        if not os.path.exists(f):
            d = np.load('/opt/m/geo/bay.npz'); h, z, x0, y0 = d['h'], int(d['z']), int(d['x']), int(d['y']); n = 2 ** z * 256; cx = (view[1] + 180) / 360 * n - x0; cy = (1 - math.asinh(math.tan(math.radians(view[0]))) / math.pi) / 2 * n - y0; m = 40075016 * math.cos(math.radians(view[0])) / n; az = np.radians(np.arange(0, 360, .1)); r = np.geomspace(350, 26000, 1400); X = cx + np.outer(np.sin(az), r) / m; Y = cy - np.outer(np.cos(az), r) / m; import scipy.ndimage as nd; E = nd.map_coordinates(h, [Y, X], order=1, mode='constant', cval=0) - r ** 2 / (2 * 6371000 * 1.15) - 3; A = np.where(E > -1e9, E / r, 0); bands = [350, 1100, 2400, 4500, 8000, 12500, 26001]; np.save(f, np.stack([np.concatenate([[bands[i]], np.where((r >= bands[i]) & (r < bands[i + 1]), A, -1).max(1)]) for i in range(6)]))
        S_ = np.load(f); out = []; az = np.arange(0, 360, .1)
        for b in S_[::-1]:
            t = np.maximum(b[1:], -.004); t = np.convolve(np.r_[t[-2:], t, t[:2]], [.1, .2, .4, .2, .1], 'valid'); R_ = 2600 + b[0] * .3; a = np.array([bearing(x) for x in np.r_[az, 360.]]); t = np.r_[t, t[:1]]; top = a * R_; top[:, 1] = t * R_; bot = a * R_; bot[:, 1] = -30; v = np.empty((2 * len(a), 3)); v[::2] = bot; v[1::2] = top; i = np.arange(len(a) - 1) * 2; k = 1 - math.exp(-b[0] / 9000); out.append(Mesh(v, np.r_[np.c_[i, i + 2, i + 3], np.c_[i, i + 3, i + 1]], n=np.tile([0, 1., 0], (len(v), 1)), col=(k, k, k), uv=np.stack([np.repeat(np.arange(len(a)) / 3600, 2), np.tile([0, 1], len(a))], -1)))
        return out
    def add(s, tide=0., surge=1., chop=1., sand=(.41, .365, .30), haze=1., deep=(.055, .085, .09), glit=1., wet=.30, foot=None, ridges=True, x=0.):
        U = dict(uTide=float(tide), uSurge=float(surge)); M = T(x, 0, 0)
        if ridges: [s.st.add(r, T(*(s.st.eye * (1, 0, 1))), surf=RIDGE, cast=False, uHaze=float(haze)) for r in s.ridges]
        f = dict(uFootOn=0.) if foot is None else dict(uFootOn=1., uFoot=foot[1]); s.st.add(s.sand, M, surf=SAND, disp=SANDD, cast=False, tex={} if foot is None else {'tFoot': foot[0]}, uSand=sand, uWetTop=float(wet), **U, **f); s.st.add(s.sea, M, surf=SEA, disp=SEAD, cast=False, uChop=float(chop), uDeep=deep, uGlit=float(glit), **U)
def _vn(x, y):
    fr = lambda v: v - np.floor(v)
    def h(a, b): a, b = fr(a * 123.34), fr(b * 456.21); k = a * (a + 45.32) + b * (b + 45.32); return fr((a + k) * (b + k))
    ix, iy = np.floor(x), np.floor(y); fx, fy = x - ix, y - iy; fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy); return (h(ix, iy) * (1 - fx) + h(ix + 1, iy) * fx) * (1 - fy) + (h(ix, iy + 1) * (1 - fx) + h(ix + 1, iy + 1) * fx) * fy
ss = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
def sandh(x, z): d = ss(34, 75, z); return z * .028 + (_vn(x * .05, z * .09) - .5) * .10 * ss(-6, 12, z) + d * (1.5 + 5.5 * _vn(x * .045 + 3, z * .045 + 3) + 2 * _vn(x * .13, z * .13))

# ------------------------------------------------------------ the bag
PLASTIC = '''uniform vec3 uBag; uniform float uSheer; void surf(inout Surf s){ float g=vn(vL.xy*160.+vL.z*90.); vec3 V=normalize(uEye-vP); s.alb=uBag; s.trans=uSheer; s.n=normalize(s.n+.05*vec3(g-.5)); s.spec=.55; s.gloss=70.; vec3 r=reflect(-V,s.n); float F=.04+.5*pow(1.-min(abs(dot(V,s.n)),1.),4.); s.emi=F*mix(uAmbB,uAmbT,smoothstep(-.3,.8,r.y))*1.1; s.ao*=.55+.45*smoothstep(-.02,.30,vL.y); }'''
PURPLE = (.20, .045, .36)
class Bag:
    def __init__(s, kind='full'): d = np.load(f'{D}bag_{kind}.npz'); s.P, s.F, s.top = d['P'], d['F'], d['top']; s.m = Mesh(s.P[-1], s.F, col=(1, 1, 1)); s.kind = kind
    def at(s, f):
        n = len(s.P); f = min(max(f, 0), n - 1.001); i = int(f); v = s.P[i] * (1 - f + i) + s.P[i + 1] * (f - i); nn = np.zeros_like(v); a = np.cross(v[s.F[:, 1]] - v[s.F[:, 0]], v[s.F[:, 2]] - v[s.F[:, 0]])
        for k in range(3):
            for c in range(3): nn[:, c] += np.bincount(s.F[:, k], a[:, c], len(v))
        s.m.update(v, nn / np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)); s.t = s.top[i]; return s.m
def plastic(st, mesh, M, col=PURPLE, sheer=.35, **k): st.add(mesh, M, surf=PLASTIC, uBag=col, uSheer=float(sheer), **k)

# ------------------------------------------------------------ security cameras
TILE = 'uniform float uTile; uniform vec3 uGrout; void surf(inout Surf s){ vec2 q=vP.xz/uTile; vec2 f=abs(fract(q)-.5); float w=max(fwidth(q.x),fwidth(q.y)); float l=smoothstep(.485-w,.485+w,max(f.x,f.y)); s.alb*=(.9+.2*h21(floor(q)))*(.95+.1*fbm(vP.xz*3.)); s.alb=mix(s.alb,uGrout*s.alb,l); s.spec=.12; s.gloss=30.; }'
PAVE = 'void surf(inout Surf s){ vec2 q=vP.xz/vec2(.6,.4); q.x+=.5*mod(floor(q.y),2.); vec2 f=abs(fract(q)-.5); float w=max(fwidth(q.x),fwidth(q.y)); float l=smoothstep(.47-w,.48+w,max(f.x,f.y)); float road=smoothstep(4.02,4.06,vP.z); vec3 p=s.alb*(.86+.22*h21(floor(q)))*(1.-.45*l)*(.88+.24*fbm(vP.xz*1.7)); vec3 r=vec3(.11,.112,.118)*(.8+.4*fbm(vP.xz*9.)); s.alb=mix(p,r,road); float y=smoothstep(.05,.07,abs(vP.z-4.55)); s.alb=mix(vec3(.45,.42,.30),s.alb,max(y,1.-road)); }'
GLASS = 'uniform vec3 uIn; void surf(inout Surf s){ vec3 V=normalize(uEye-vP); vec3 r=reflect(-V,s.n); float F=.06+.9*pow(1.-min(abs(dot(V,s.n)),1.),4.); s.alb=vec3(.02); s.emi=uIn*(.35+.9*fbm(vP.xy*vec2(1.3,.8)+3.))*(1.-F)+F*mix(uAmbB,uAmbT,smoothstep(-.1,.5,r.y))*.8; }'
def bag2(w=.5, h=.32, d=.24): return join(rbox(w, h, d, r=.07, col=(.035, .035, .04)), moved(tube([[-w * .3, h * .45, 0], [-w * .22, h * .8, 0], [0, h * .95, 0], [w * .22, h * .8, 0], [w * .3, h * .45, 0]], .012, 8, col=(.03, .03, .03)), np.eye(4)))
class Man:
    """The figure with what he carries."""
    def __init__(s, st, kind='man'): s.st = st; s.f = Figure(kind); s.full, s.empty = Bag('full'), Bag('empty'); s.hold = bag2(); s.sh = bag2(.36, .28, .14); s.strap = None
    def add(s, x, z, yaw, dist, purple=None, holdall=False, shoulder=False, stand=False, y=0., show=True, cast=True, t=0., side=1, flat=1.):
        """yaw 0 walks towards +z."""
        m = s.f.stand() if stand is True or stand == 1 else s.f.at(dist, float(stand)); M = T(x, y, z) @ R('y', yaw); s.st.add(m, M, show=show, cast=cast); h = s.f.h; sw = (1 - stand) * math.sin(2 * math.pi * dist / s.f.stride)
        if purple: b = s.full if purple == 'full' else s.empty; mm = b.at(128 if purple == 'full' else 60 + (t * 24) % 80); plastic(s.st, mm, M @ T(h[0] - .05, h[1] - .02, h[2]) @ R('x', -7 * sw) @ R('y', 90) @ S(1 - .06 * (flat < 1), 1 - .10 * (flat < 1), flat) @ T(*(-b.t)), col=(.13, .03, .26), show=show, cast=cast)
        if holdall: s.st.add(s.hold, M @ T(h[0] - .05, h[1] - .34, h[2]) @ R('x', -5 * sw) @ R('y', 90), show=show, cast=cast)
        if shoulder: M = M @ S(side, 1, 1); s.st.add(s.sh, M @ T(.27, .92, -.06 + .02 * sw) @ R('y', 90), show=show, cast=cast); s.st.add(s._strap(), M, show=show, cast=cast)
    def _strap(s):
        if s.strap is None: s.strap = tube(smooth(np.array([[.27, 1.05, .10], [.22, 1.25, .16], [.10, 1.43, .10], [.09, 1.45, -.02], [.14, 1.38, -.13], [.24, 1.2, -.17], [.27, 1.05, -.16]]), .03, 2), .012, 6, col=(.03, .03, .03))
        return s.strap
class Doorway:
    """A hotel entrance seen by its camera. Not modelled on the real one."""
    def __init__(s, st):
        s.st = st; W_ = (.40, .39, .37); g = []; add = lambda x, y, z, w, h, d, c=W_: g.append(moved(box(w, h, d, col=c), T(x, y, z)))
        add(-5.1, 2.5, -.2, 7.4, 5, .4); add(5.1, 2.5, -.2, 7.4, 5, .4); add(0, 3.9, -.2, 2.9, 2.2, .4); add(0, 2.86, .55, 3.6, .12, 1.7, (.10, .10, .11)); add(0, .03, .35, 3.4, .06, 1.1, (.28, .28, .27))
        for x in (-1.42, 1.42): add(x, 1.4, .02, .1, 2.8, .16, (.07, .07, .075))
        add(0, 2.55, .0, 2.8, .1, .12, (.07, .07, .075))
        for x in (-4.6, 4.6): add(x, 1.7, .02, 2.2, 1.9, .06, (.09, .10, .12)); add(x, .68, .1, 2.4, .08, .25, (.55, .54, .52)); add(x, 1.7, .06, .06, 1.9, .06, (.5, .5, .48))
        for x in (-2.1, 2.1): add(x, .28, .55, .46, .56, .46, (.12, .12, .13))
        add(7.2, .5, 3.2, .42, 1., .42, (.10, .11, .11)); add(7.2, 1.03, 3.2, .5, .08, .5, (.07, .08, .08))
        s.g = join(*g); s.ground = moved(plane(40, 24), T(0, 0, 9)); s.ground.a[:, 6:9] = (.40, .39, .38); s.pane = box(1.32, 2.44, .03); s.back = moved(plane(3, 3), T(0, 1.3, -1.6) @ R('x', 90)); rng = np.random.default_rng(2)
        L = [lathe([(0, 0), (.02, .0), (.03, .1), (.0, .2)], 6, col=(.09, .13, .06))]; a = []; [a.append(T(x + rng.normal(0, .11), .56 + rng.random() * .35, .55 + rng.normal(0, .11)) @ R('y', rng.random() * 360) @ R('x', rng.normal(0, 40)) @ S(1.3)) for x in (-2.1, 2.1) for _ in range(240)]; s.leaf = L[0].instances(a)
    def add(s, open_=0.):
        s.st.add(s.g); s.st.add(s.ground, surf=PAVE); s.st.add(s.leaf)
        for k in (-1, 1): s.st.add(s.pane, T(k * (.68 + .62 * open_), 1.24, -.02 - .05 * (open_ > 0)), surf=GLASS, uIn=(.22, .21, .18))
def entrance(st, dw, man, t, out=True, bag=True, seedx=0.):
    """One pass through the door, 6.5 s long. t in seconds."""
    d = max(0., t - .5) * 1.18; path = np.array([[0., -1.5], [0., 1.2], [.35, 2.3], [2.2, 2.9], [11, 3.0]]); path = smooth(path, .05, 12); L = np.r_[0, np.cumsum(np.hypot(*np.diff(path, axis=0).T))]; s_ = d if out else L[-1] - 2.4 - d; s_ = np.clip(s_, 0, L[-1] - .1); p = lambda q: np.array([np.interp(q, L, path[:, 0]), np.interp(q, L, path[:, 1])]); a = p(s_); b = p(min(s_ + .1, L[-1])); v = (b - a) * (1 if out else -1); yaw = math.degrees(math.atan2(v[0], v[1])); near = abs(a[1]) < 1.8 and abs(a[0]) < .6; op = float(ss(-1.5, -.4, a[1]) * (1 - ss(1.4, 2.4, a[1] + a[0])))
    st.begin((-4.3, 4.0, 5.6), (1.35, .75, 1.1), fov=60, near=.1, far=80, sun=(-.35, .75, .55), sunc=(1.5, 1.45, 1.4), shadow=((1, 1, 2), 8), bias=.02, amb=((.50, .54, .6), (.2, .2, .2)), fogc=(.4, .4, .4)); dw.add(op)
    if 0 < s_ < L[-1] - .2: man.add(a[0], a[1], yaw, d + seedx, purple='full' if bag else None, t=t)
