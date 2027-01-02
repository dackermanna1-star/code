"""Voice engine wrapper: VoxCPM2, seeded, several takes."""
import torch, soundfile as sf, os, time
torch.set_num_threads(4)
if not hasattr(torch.jit,"script"): torch.jit.script=lambda f=None,*a,**k: f
_m=None
def model():
    global _m
    if _m is None:
        from voxcpm import VoxCPM
        _m=VoxCPM.from_pretrained("/root/nyc/m/vox",load_denoiser=False,optimize=False)
    return _m
def say(text,out,seed,style=None,ref=None,prompt=None,prompt_text=None,steps=10,cfg=2.0):
    m=model(); t=time.time(); sr=m.tts_model.sample_rate
    torch.manual_seed(seed)
    w=m.generate(text=(f"({style})" if style else "")+text,reference_wav_path=ref,prompt_wav_path=prompt,prompt_text=prompt_text,
                 cfg_value=cfg,inference_timesteps=steps)
    sf.write(out,w,sr); print("%s %.1fs audio in %.0fs"%(out,len(w)/sr,time.time()-t),flush=True); return w
