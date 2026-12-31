"""Score for NOBODY MISSING (ACE-Step 1.5, one cue per process). usage: score.py name"""
import torch,sys,os,time,soundfile as sf; from diffusers import AceStepPipeline
R='/tmp/claude-0/s/580219458783/scratchpad'; O=f'{R}/derry/music'; os.makedirs(O,exist_ok=True); IN='[Instrumental]'
C={
'title':("Eerie wistful small town theme, lone human whistling melody over slow felt upright piano and bowed double bass, distant church organ, soft tape hiss, foggy autumn New England, melancholy minor key, minimal, haunting folk noir television title theme, instrumental, no vocals, high quality",30,76,'A minor',(1,2)),
'school':("Quirky dry indie comedy underscore, plucked muted electric guitar, upright bass, brushed drums, toy piano, clarinet, laid back awkward teenage high school, light and playful with a slightly sour chord, instrumental, minimal, high quality",60,104,'A minor',(1,2)),
'curious':("Quiet curious mystery underscore, pizzicato strings, soft vibraphone, low clarinet, muted upright bass, tiptoeing, small town secret, gentle suspense comedy, instrumental, sparse",40,92,'D minor',(1,)),
'drive':("Lo-fi autumn road trip instrumental, warm tremolo electric guitar, soft brushed drums, hazy organ, melancholic slowcore, foggy highway, nostalgic and slightly uneasy, minimal, tape saturation, high quality",50,80,'A minor',(1,)),
'rooms':("Vast dark ambient horror score, very slow, detuned music box far away, deep sub drones, bowed cymbals, breathy choir pads, enormous empty warehouse reverb, dread and wonder, no drums, cinematic, instrumental",60,50,'A minor',(1,2)),
'mirror':("Intimate psychological horror score, fragile solo cello and whispering strings, two felt piano notes repeating like a reflection, slow, sorrowful, tense, uncanny, no drums, cinematic, instrumental",75,54,'A minor',(1,2)),
'run':("Panicked horror chase score, frantic staccato low strings, pounding toms, shrieking violins, prepared piano, fast, breathless, cinematic, instrumental",25,150,'A minor',(1,)),
'home':("Warm old fashioned kitchen lullaby on a worn upright piano with soft clarinet and strings, tender and motherly, 1950s radio, slow waltz, slightly out of tune, something quietly wrong underneath, instrumental",60,72,'F major',(1,2)),
'end':("Sinister playful folk noir end credits, human whistling melody, plucked upright bass, finger snaps, tremolo guitar, shuffling brushes, creepy but catchy, minor key, instrumental, high quality",24,96,'A minor',(1,2))}
n=sys.argv[1]; P,D,B,K,S=C[n]; t=time.time(); pipe=AceStepPipeline.from_pretrained(f'{R}/models/ace',torch_dtype=torch.bfloat16); sys.path.insert(0,f'{R}/tools'); import fastcpu as fc; fc.AMX or print('int8 layers',fc.int8(pipe.transformer),'exact',fc.exact(pipe.text_encoder),fc.exact(pipe.condition_encoder) if hasattr(pipe,'condition_encoder') else '',flush=True); import gc,ctypes; gc.collect(); ctypes.CDLL('libc.so.6').malloc_trim(0); print('ready at',round(int(open('/proc/self/statm').read().split()[1])*4096/1e9,1),'GB',flush=True); pipe.vae.to(torch.float32); pipe.vae.use_tiling=True; _d=pipe.vae.decode
def slim(z,*a,**k):                                                         # the big models are done by now: hand their memory back before decoding
    import gc,ctypes; rss=lambda:round(int(open('/proc/self/statm').read().split()[1])*4096/1e9,1); print('before decode',rss(),'GB',flush=True)
    for m in (pipe.transformer,pipe.text_encoder,getattr(pipe,'condition_encoder',None)):
        for q in (m.modules() if m is not None else ()): q._parameters.clear(); [q.__dict__.pop(n) for n in ('p',) if n in q.__dict__]
    gc.collect(); ctypes.CDLL('libc.so.6').malloc_trim(0); print('freed to',rss(),'GB',flush=True); return _d(z.float(),*a,**k)
pipe.vae.decode=slim; pipe.set_progress_bar_config(disable=True); print('loaded',round(time.time()-t),flush=True)
for s in [s for s in S if not os.path.exists(f'{O}/mus_{n}_{s}.wav')][:1]:                 # one take per process
    f=f'{O}/mus_{n}_{s}.wav'
    t=time.time()
    with torch.inference_mode():
        a=pipe(prompt=P,lyrics=IN,audio_duration=float(D),bpm=B,keyscale=K,timesignature='4',num_inference_steps=8,guidance_scale=1.0,generator=torch.Generator().manual_seed(s)).audios[0].float().cpu()
    a=a*(.7/a.abs().max()); sf.write(f,a.T.numpy(),48000); print(n,s,D,'s in',round(time.time()-t),flush=True)
print('SCORE DONE',n)
