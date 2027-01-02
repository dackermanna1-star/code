"""age / gender probabilities and predicted naturalness for voice takes."""
import torch,sys,glob,numpy as np,torch.nn as nn
if not hasattr(torch.jit,"script"): torch.jit.script=lambda f=None,*a,**k:f
from check import read16
from transformers import Wav2Vec2Processor,Wav2Vec2FeatureExtractor
from transformers.models.wav2vec2.modeling_wav2vec2 import Wav2Vec2Model,Wav2Vec2PreTrainedModel
class H(nn.Module):
    def __init__(s,c,n): super().__init__(); s.dense=nn.Linear(c.hidden_size,c.hidden_size); s.dropout=nn.Dropout(0); s.out_proj=nn.Linear(c.hidden_size,n)
    def forward(s,x): return s.out_proj(torch.tanh(s.dense(x)))
class AG(Wav2Vec2PreTrainedModel):
    def __init__(s,c): super().__init__(c); s.wav2vec2=Wav2Vec2Model(c); s.age=H(c,1); s.gender=H(c,3); s.post_init()
    def forward(s,x): h=s.wav2vec2(x)[0].mean(1); return s.age(h),torch.softmax(s.gender(h),1)
N="audeering/wav2vec2-large-robust-6-ft-age-gender"
fe=Wav2Vec2FeatureExtractor.from_pretrained(N); ag=AG.from_pretrained(N).eval()
def traits(p):
    a=read16(p)[:16000*12]; x=torch.tensor(fe(a,sampling_rate=16000).input_values[0])[None].float()
    with torch.no_grad(): y,g=ag(x)
    return float(y)*100,float(g[0,0])
if __name__=="__main__":
    for f in sorted(sum([glob.glob(x) for x in sys.argv[1:]],[])): y,g=traits(f); print("%s age %.0f female %.2f"%(f,y,g),flush=True)
