import sys,numpy as np
def read(p):
    b=open(p,'rb').read();i=b.index(b'\n\n')+2;e=b.index(b'\n',i);h,w=int(b[i:e].split()[1]),int(b[i:e].split()[3]);i=e+1;out=np.zeros((h,w,4),np.uint8)
    for y in range(h):
        assert b[i]==2 and b[i+1]==2;i+=4
        for c in range(4):
            x=0
            while x<w:
                n=b[i];i+=1
                if n>128:out[y,x:x+n-128,c]=b[i];i+=1;x+=n-128
                else:out[y,x:x+n,c]=np.frombuffer(b[i:i+n],np.uint8);i+=n;x+=n
    f=np.ldexp(1.0,out[...,3].astype(int)-136);return out[...,:3]*f[...,None]
for s,d in zip(sys.argv[1::2],sys.argv[2::2]):
    a=read(s);k=a.shape[1]//256;a=a.reshape(a.shape[0]//k,k,256,k,3).mean((1,3));m=a.max(-1);e=np.where(m>1e-32,np.floor(np.log2(np.maximum(m,1e-32)))+1,0);o=np.zeros(a.shape[:2]+(4,),np.uint8);o[...,:3]=np.clip(a*(256/np.exp2(e))[...,None],0,255);o[...,3]=np.where(m>1e-32,e+128,0)
    open(d,'wb').write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n'%a.shape[:2]+o.tobytes());print(d,a.shape,a.mean((0,1)),a.max())
