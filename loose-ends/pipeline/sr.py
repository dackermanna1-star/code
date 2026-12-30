import numpy as np,cv2,onnxruntime as ort,os
_s=None
def up(im,s=2):
    """4x anime SR in 512 tiles then area-reduce to s"""
    global _s
    if _s is None:
        o=ort.SessionOptions(); o.intra_op_num_threads=int(os.environ.get('SRT','4')); _s=ort.InferenceSession('/tmp/claude-0/s/580219458783/scratchpad/models/sr/animevideov3_nchw_512x512_fp32.onnx',o,providers=['CPUExecutionProvider'])
    h,w=im.shape[:2]; T=512; P=16; out=np.zeros((h*4,w*4,3),np.float32); pad=cv2.copyMakeBorder(im,P,T,P,T,cv2.BORDER_REPLICATE)
    st=T-2*P; nm=_s.get_inputs()[0].name
    for y in range(0,h,st):
        for x in range(0,w,st):
            t=pad[y:y+T,x:x+T,::-1].astype(np.float32).transpose(2,0,1)[None]/255
            r=_s.run(None,{nm:t})[0][0].transpose(1,2,0)[P*4:-P*4,P*4:-P*4,::-1]
            hh,ww=min(st,h-y)*4,min(st,w-x)*4; out[y*4:y*4+hh,x*4:x*4+ww]=r[:hh,:ww]
    out=(out.clip(0,1)*255).astype(np.uint8)
    return out if s==4 else cv2.resize(out,(int(w*s),int(h*s)),interpolation=cv2.INTER_AREA)
if __name__=='__main__':
    import sys,time; a=cv2.imread(sys.argv[1]); t=time.time(); b=up(a,2); print(b.shape,time.time()-t); cv2.imwrite(sys.argv[2],b)
