import sys; sys.path.insert(0,'/tmp/rainscene')
from lib import *
def curves(name,P,r,mat,col):
    n,m=P.shape[:2]; h=bpy.data.hair_curves.new(name); h.add_curves([m]*n); h.attributes['position'].data.foreach_set('vector',P.astype(np.float32).ravel()) if 'position' in h.attributes else None
    a=h.attributes.get('radius') or h.attributes.new('radius','FLOAT','POINT'); a.data.foreach_set('value',np.broadcast_to(r,(n,m)).astype(np.float32).ravel()); h.materials.append(mat); o=bpy.data.objects.new(name,h); col.objects.link(o); return o
def hairmat(name,rgb,rough=.22,coat=.6,var=.35):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); h=t.nodes.new('ShaderNodeBsdfHairPrincipled'); h.model='CHIANG'; h.parametrization='COLOR'
    hi=t.nodes.new('ShaderNodeHairInfo'); rp=t.nodes.new('ShaderNodeValToRGB'); c=np.array(rgb); e=rp.color_ramp.elements; e[0].color=(*(c*(1-var)),1); e[1].color=(*(c*np.array([1.25,1.45,1.7])),1); t.links.new(hi.outputs['Random'],rp.inputs[0]); t.links.new(rp.outputs[0],h.inputs['Color'])
    h.inputs['Roughness'].default_value=rough; h.inputs['Radial Roughness'].default_value=.38; h.inputs['Coat'].default_value=coat; h.inputs['IOR'].default_value=1.5; h.inputs['Random Roughness'].default_value=.3; t.links.new(h.outputs[0],o.inputs[0]); return m
if __name__=='__main__':
    bpy.ops.wm.open_mainfile(filepath=S+'/stage/char.blend'); col=bpy.data.collections['Character']; d=np.load(S+'/stage/hair.npz')
    curves('Hair',d['p'],d['r'],hairmat('HairRed',(.128,.047,.026),.18,1.0,.50),col)
    # eyebrows: short strands lying along the brow
    from cloth import body,Collider; v,f,W,names,ib=body(); C=Collider(v,f); b=np.load(S+'/stage/brow.npz'); fr=np.load(S+'/stage/face_frame.npz'); rng=np.random.default_rng(2); bv=b['v'].astype(float); bf=b['f']; n=2600; i=rng.integers(0,len(bf),n); a,q=rng.random((2,n,1)); P=(bv[bf[i,0]]*(1-a)+bv[bf[i,1]]*a)*(1-q)+(bv[bf[i,3]]*(1-a)+bv[bf[i,2]]*a)*q
    eM=(fr['eL']+fr['eR'])/2; r=(P-eM)@fr['right']; ctr={}; keep=np.ones(n,bool)
    for sg in (1,-1):
        m=r*sg>0; ar=np.abs(r[m]); u=-(P[m]-eM)@fr['down']; pf=np.polyfit(ar,u,2); dv=u-np.polyval(pf,ar); w=np.interp((ar-ar.min())/(np.ptp(ar)),[0,.25,.6,1],[.0030,.0036,.0028,.0010]); keep[np.where(m)[0][np.abs(dv)>w*1.05]]=False
    P=P[keep]; r=r[keep]; sg=np.sign(r)[:,None]; tq=np.clip((np.abs(r)-.012)/.03,0,1)[:,None]; D=fr['right']*sg*(.45+.55*tq)-fr['down']*(.80*(1-tq)-.10*tq)+rng.normal(0,.12,P.shape); D/=np.linalg.norm(D,axis=1,keepdims=True); L=rng.uniform(.0055,.0095,len(P))[:,None]; T=np.linspace(0,1,7)
    Q=np.stack([P+D*L*t_ for t_ in T],1); z=Q.reshape(-1,3); C.push(z,np.tile(.0007+.0014*np.sin(T*2.4),len(P))); dd,ii=C.t.query(z); hh=((z-C.P[ii])*C.N[ii]).sum(1); z-=C.N[ii]*np.maximum(hh-.0027,0)[:,None]; curves('Brows',z.reshape(Q.shape),np.interp(T,[0,.5,1],[.000062,.000062,.000018]),hairmat('BrowHair',(.10,.040,.020),.4,0),col)
    bpy.ops.wm.save_as_mainfile(filepath=S+'/stage/charh.blend',compress=False)
