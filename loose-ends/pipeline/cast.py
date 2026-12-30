"""Voice casting: design original character voices from text descriptions. usage: cast.py [ids...]"""
import torch,sys,soundfile as sf,time,os
from qwen_tts import Qwen3TTSModel
R='/tmp/claude-0/s/580219458783/scratchpad'; O=f'{R}/voices/cand'; os.makedirs(O,exist_ok=True)
C={
'wendell':("A goofy, overexcited, dim-witted cartoon man in his thirties. High-pitched, nasal, breathless, warm and childlike, voice cracking with pure joy, slightly slurred like he has a big tongue. American accent. Extremely enthusiastic.",
 "Oh my gosh, hi! I made everybody name tags, and then I ate one, but it's okay, because I'm pretty sure it was mine! This is the best day of my entire life!"),
'denise':("A bitter, exhausted middle-aged woman with a very low, raspy, smoky voice, like she has smoked for thirty years. Deadpan, flat, sarcastic, slow and dry, completely unimpressed with everything. American accent.",
 "I have a headache, a bad knee, and eleven dollars. So whatever this is, make it fast, because I promise you, I do not care."),
'gary':("A deeply unsettling, creepy man with a soft, breathy, gentle, high whispery voice. Polite and tender, speaking far too slowly and far too close to the microphone, with wet mouth sounds. Like a friendly stranger in a dark basement.",
 "I heard you coming down the stairs. I always hear you. I counted your footsteps, and then I wrote them down, in my little book. Would you like to see it?"),
'craig':("A dignified, elderly British stage actor with a rich, deep, resonant theatrical baritone. Noble, melancholic and poetic, Shakespearean gravitas, savouring every word.",
 "I have waited so very long in the cold and the dark. And yet, what is time, but a lid upon the great dish of the soul?"),
'barb':("A sickeningly sweet elderly Midwestern American grandmother, high, sing-song, chirpy and polite, thick Minnesota accent, smiling while she talks, with something threatening underneath.",
 "Oh, for goodness sake, come on in, hon! Don't you mind the mess, there isn't any. I just mopped, so go ahead and take those shoes off for me, okay?"),
'harold':("A frail ninety-one year old man on his deathbed. Croaky, wheezing, weak, trembling, gravelly old voice, gasping for breath, stubborn and cranky. American accent.",
 "Come closer. Closer. I don't have much time left, and I need you to listen to me, because nobody in this family ever listens to me."),
'doctor':("A tall, emotionless male doctor with an extremely deep, monotone, slow, bored bass voice. No feelings at all. Completely flat professional delivery. American accent.",
 "The test results came back. It is bad news. I also have your parking ticket here, and unfortunately, that is worse."),
'coffin':("A sleazy, fast-talking, loud, middle-aged salesman with a gravelly New Jersey accent. Aggressive, sweaty, chewing gum, always shouting over people, like a used car dealer.",
 "Alright, listen up, people! I got four funerals, two hearses, and one guy who might be faking it! Let's go, let's go, let's move some boxes today!"),
'karen':("A weepy, dramatic woman in her forties, sobbing, shaky voice, on the edge of tears, American accent.",
 "I just can't believe this is happening. I brought the good blanket and everything. Please, somebody tell me what to do."),
'timmy':("A small eight year old boy with a flat, blank, quiet, emotionless and slightly eerie voice. American accent.",
 "I had a dream about the hospital. Everyone was there. Nobody had a face."),
}
m=Qwen3TTSModel.from_pretrained(f'{R}/models/qwentts',device_map='cpu',dtype=torch.bfloat16,attn_implementation='sdpa')
ids=sys.argv[1:] or list(C); seeds=[1,2]
for i in ids:
    for s in seeds:
        f=f'{O}/{i}_{s}.wav'
        if os.path.exists(f): continue
        t=time.time(); torch.manual_seed(s*100)
        w,sr=m.generate_voice_design(text=C[i][1],language='English',instruct=C[i][0])
        sf.write(f,w[0],sr); print(i,s,f'{len(w[0])/sr:.1f}s audio in {time.time()-t:.0f}s',flush=True)
