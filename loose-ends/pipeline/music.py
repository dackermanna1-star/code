"""Score: original songs and cues with ACE-Step 1.5 XL turbo. usage: music.py [name...]"""
import torch,sys,os,time,json,soundfile as sf
from diffusers import AceStepPipeline
R='/tmp/claude-0/s/580219458783/scratchpad'; O=f'{R}/music'
TITLE_LY="""[Intro]
[Verse]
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
[Outro]
"""
CRED_LY="""[Chorus]
Pull the thread
Pull the thread
Somebody's gotta tidy up the dead
Loose ends, loose ends
[Verse]
She wants it clean
She wants it back
She's got your name
On a kitchen rack
[Chorus]
Pull the thread
Pull the thread
Everybody's gonna end up dead
Loose ends
"""
IN="[Instrumental]"
C={ # name:(prompt,lyrics,dur,bpm,key,seeds)
'title':("Dark minimal trip-hop, ominous southern gothic folk noir, slow heavy upright bass, dusty brushed drum loop, sparse detuned piano, bowed double bass drones, vinyl crackle, breathy intimate sultry female vocal close to the microphone, haunting, cinematic TV title sequence, spacious, menacing, high quality",TITLE_LY,48,72,"D minor",(1,2,3,4)),
'credits':("Dirty garage soul rock, swaggering dark gospel stomp, fuzzy bass guitar, hand claps, tremolo guitar, hammond organ, raspy powerful female lead vocal with gang vocals, catchy, fun, sinister, end credits song",CRED_LY,45,104,"D minor",(1,2)),
'hospital':("Tender sentimental solo piano with soft warm strings, tearful emotional hospital drama score, slow, delicate, instrumental",IN,60,60,"C major",(1,)),
'jingle':("Cheesy 1980s local television commercial music, slap bass, synth brass stabs, gated drums, upbeat used car dealership advert, VHS, energetic, instrumental",IN,40,128,"F major",(1,2)),
'slowdance':("1950s slow dance doo-wop prom ballad, saxophone, reverb guitar arpeggio, brushed drums, romantic, instrumental",IN,15,64,"C major",(1,)),
'office':("Quirky deadpan indie comedy underscore, plucked pizzicato strings, bass clarinet, lazy shaker, small muted trumpet, awkward, dry, minimal, instrumental",IN,75,92,"G major",(1,2)),
'basement':("Creepy dark ambient horror drone, distant broken music box melody, low rumbling, dripping cave reverb, unsettling, slow, instrumental",IN,60,50,"C minor",(1,)),
'holy':("Glorious angelic choir swell with cathedral organ and shimmering strings, divine birth of a god, triumphant, wordless choir, instrumental",IN,20,70,"C major",(1,)),
'fridge':("Lonely melancholic avant-garde art film score, solo cello and glass harmonica, bleak black and white European cinema, slow, instrumental",IN,25,55,"A minor",(1,)),
'roadtrip':("Cheerful goofy ukulele and whistling road trip tune, hand claps, glockenspiel, sunny, silly, instrumental",IN,40,118,"G major",(1,)),
'todd':("Extremely tender emotional acoustic guitar and strings, heartfelt breakthrough scene, tearjerker, slow, instrumental",IN,30,66,"D major",(1,)),
'suburb':("1950s sitcom easy listening lounge muzak, vibraphone, soft bossa nova, cheerful strings, department store elevator music, slightly too happy, instrumental",IN,80,110,"F major",(1,)),
'suspense':("Slow building suspense thriller underscore, low tremolo strings, ticking clock, deep heartbeat bass, dissonant, tension, instrumental",IN,60,60,"E minor",(1,)),
'chase':("Frantic insane chase music, speed metal polka, distorted guitar, accordion, blast beat drums, tuba, xylophone, manic circus from hell, very fast, instrumental",IN,60,190,"E minor",(1,2)),
'requiem':("Epic operatic requiem, dramatic soprano solo, full choir, huge orchestra, slow motion heroic sacrifice, timpani, latin mass, overwhelming, climactic",("[Chorus]\nLux aeterna\nIn aeternum\nCasserola\nAmen"),30,66,"D minor",(1,2)),
'wholesome':("Gentle warm acoustic guitar and soft piano, sincere heartwarming ending of a family movie, lesson learned, instrumental",IN,40,72,"G major",(1,)),
'funeral':("Slow funeral church organ, solemn, somber, small chapel, slightly out of tune, instrumental",IN,40,56,"C minor",(1,)),
}
pipe=AceStepPipeline.from_pretrained(f'{R}/models/ace',torch_dtype=torch.bfloat16); pipe.set_progress_bar_config(disable=True)
pipe.vae.to(torch.float32); _d=pipe.vae.decode; pipe.vae.decode=lambda z,*a,**k:_d(z.float(),*a,**k)
for n in (sys.argv[1:] or list(C)):
    p,l,d,b,k,ss=C[n]
    for s in ss:
        f=f'{O}/{n}_{s}.wav'
        if os.path.exists(f): continue
        t=time.time()
        with torch.inference_mode(): a=pipe(prompt=p,lyrics=l,audio_duration=float(d),bpm=b,keyscale=k,timesignature='4',num_inference_steps=8,guidance_scale=1.0,generator=torch.Generator().manual_seed(s)).audios[0]
        sf.write(f,a.float().cpu().numpy().T,48000); print(n,s,f'{d}s music in {time.time()-t:.0f}s',flush=True)
