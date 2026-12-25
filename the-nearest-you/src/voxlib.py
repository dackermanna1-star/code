import torch,time,random,numpy as np
from voxcpm import VoxCPM
def load(threads=4,cache=900):
    torch.set_num_threads(threads); m=VoxCPM.from_pretrained("/opt/models/VoxCPM2",load_denoiser=False,optimize=False,device="cpu"); t=m.tts_model
    for lm in (t.base_lm,t.residual_lm): lm.setup_cache(1,cache,t.device,torch.bfloat16)
    f=t.build_prompt_cache; mem={}
    def g(*a,**k):
        key=repr((a,sorted(k.items(),key=str)))
        if key not in mem: mem[key]=f(*a,**k)
        import copy; return copy.copy(mem[key])
    t.build_prompt_cache=g
    return m,t.sample_rate
def gen(m,text,seed,steps=10,cfg=2.0,**k):
    torch.manual_seed(seed); np.random.seed(seed); random.seed(seed); return m.generate(text=text,cfg_value=cfg,inference_timesteps=steps,**k)
