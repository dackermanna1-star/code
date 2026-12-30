"""Full-length theme: keep the recording used in the show and let ACE-Step write on from it.  song_full.py seed cut_seconds"""
import sys,os,time,math,torch,numpy as np,soundfile as sf; from diffusers import AceStepPipeline
R='/tmp/claude-0/s/580219458783/scratchpad'; seed=int(sys.argv[1]); cut=float(sys.argv[2]); D=float(sys.argv[3]) if len(sys.argv)>3 else 168.; out=f'{R}/music/full/full_{seed}_{cut:g}'; os.makedirs(R+'/music/full',exist_ok=True)
P="Dark minimal trip-hop, ominous southern gothic folk noir, slow heavy upright bass, dusty brushed drum loop, sparse detuned piano, bowed double bass drones, vinyl crackle, breathy intimate sultry female vocal close to the microphone, haunting, cinematic, spacious, menacing, full song with verses, chorus, bridge and a big final chorus, high quality"
LY="""[Intro]
[Verse 1]
Dishes in the sink
And the coffee's gone cold
A light left on
In a house you sold
[Chorus]
Pull the thread
Pull the thread
Somebody's gotta tidy up the dead
Loose ends
Loose ends
[Verse 2]
Dust upon the shelf
Where the dish used to be
A tag on your toe
That was meant for me
[Chorus]
Pull the thread
Pull the thread
Somebody's gotta tidy up the dead
Loose ends
Loose ends
[Bridge]
Everybody goes
Nobody's through
Somebody's holding
The end of you
[Instrumental Break]
[Verse 3]
Flowers in the hall
And they're all turning grey
I folded your clothes
And I put you away
[Final Chorus]
Pull the thread
Pull the thread
Somebody's gotta tidy up the dead
Pull the thread
Pull the thread
Everybody's gonna end up dead
Loose ends
Loose ends
[Outro]
Loose ends
"""
t0=time.time(); pipe=AceStepPipeline.from_pretrained(f'{R}/models/ace',torch_dtype=torch.bfloat16); pipe.set_progress_bar_config(disable=True); v=pipe.vae; v.to(torch.float32); v.use_tiling=True
x,sr=sf.read(f'{R}/music/title_2.wav',dtype='float32'); ref=torch.from_numpy(x.T.copy()); N=int(D*sr); src=torch.zeros(2,N); src[:,:ref.shape[1]]=ref
G=lambda s:torch.Generator().manual_seed(s); lps=pipe.latents_per_second; L=math.ceil(D*lps); k=int(cut*lps)
with torch.inference_mode():
    from types import SimpleNamespace as NS; enc=v.encode; K=f'{R}/music/full/keep.pt'                                    # encode the 48 s once, pad with the model's own silence
    head=torch.load(K) if os.path.exists(K) else enc(ref[None]).latent_dist.mode().transpose(1,2).float(); torch.save(head,K); sl=pipe.condition_encoder.silence_latent.float(); keep=sl.repeat(1,L//sl.shape[1]+1,1)[:,:L].clone(); keep[:,:head.shape[1]]=head; print('encoded',round(time.time()-t0),flush=True)
    def fake(x,*a,**k): return NS(latent_dist=NS(sample=lambda *q:keep.transpose(1,2),mode=lambda:keep.transpose(1,2))) if x.shape[-1]==N else enc(x,*a,**k)
    v.encode=fake; noise=torch.randn((1,L,keep.shape[2]),generator=G(seed))
    def lock(p,i,t,kw):                                                          # hold the original recording in place at every step
        s=float(p.scheduler.sigmas[i+1]); z=kw['latents']; z[:,:k]=((1-s)*keep[:,:k]+s*noise[:,:k]).to(z.dtype); return dict(latents=z)
    z=pipe(prompt=P,lyrics=LY,audio_duration=D,bpm=72,keyscale='D minor',timesignature='4',num_inference_steps=8,guidance_scale=1.0,task_type='repaint',src_audio=src,repainting_start=cut,repainting_end=D,reference_audio=ref,latents=noise.to(torch.bfloat16),callback_on_step_end=lock,callback_on_step_end_tensor_inputs=['latents'],output_type='latent').audios
    print('latents',tuple(z.shape),round(time.time()-t0),'s',flush=True); z=z.float(); torch.save(z.clone(),out+'.pt'); pipe.transformer=None; pipe.condition_encoder=None; pipe.text_encoder=None; import gc; gc.collect()
    a=v.decode(z.transpose(1,2)).sample[0]
a=a*(.891/a.abs().max()); sf.write(out+'.wav',a.T.numpy(),sr); print('DONE',out,round(a.shape[1]/sr,1),'s in',round(time.time()-t0),flush=True)
