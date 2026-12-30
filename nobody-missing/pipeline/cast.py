"""Voice casting for NOBODY MISSING: original voices designed from text. usage: cast.py [ids]"""
import sys,os,time; R='/tmp/claude-0/s/580219458783/scratchpad'; O=f'{R}/derry/voices/cand'
C={
'bobbie':("A sixteen year old American teenage girl with a slightly husky, dry, low-pitched voice. Sarcastic, quick, natural and conversational, a little tired, like she is talking to a friend. Not cute, not cartoonish, very real. Subtle New England accent.",
 "Okay, so I don't want to make this a whole thing, but there is something seriously wrong with this town. And no, I'm not going to calm down about it. I tried that. It didn't take."),
'gus':("A big, slow, gentle seventeen year old boy with a deep, sleepy, mumbling voice and a thick rural Maine accent, dropping his R's. Calm and kind, long vowels, never in a hurry, completely sincere.",
 "My uncle had a boat like that once. It sank, but it sank real slow, so nobody minded. We just kind of stood there and watched it go. It was a nice afternoon."),
'connie':("A tiny, loud, extremely fast-talking fifteen year old American girl with a high, sharp, nasal, bright voice. Intense, breathless, over-caffeinated, like a tabloid reporter chasing a story. Every sentence is urgent.",
 "I have been saying this since sixth grade and nobody listens to me! I made a chart! I made two charts! One of them has a legend, and you people are eating sandwiches!"),
'mom':("A warm, soft, motherly forty-five year old American woman with a gentle, cheerful, slightly tired voice and a light Maine accent. Loving and soothing, always smiling, humming under her words, calm in a way that is a little bit too calm.",
 "Oh, honey, there you are. I was just thinking about you. Go wash your hands, and don't you worry about any of that, because it's all been taken care of."),
'thib':("A gentle, slow, dry sixty-five year old man with a thin, papery, quiet voice and a thick old Down East Maine accent. A bored, polite school custodian, unhurried, kind, faintly amused.",
 "Well now. I've been doing this job forty-one years, and I'll tell you, the floors don't change. People change. Floors, you just go over them again in the morning."),
'coach':("A booming, jolly fifty year old American high school gym coach with a loud, gravelly, hearty voice, big grin, always cheering people on from across a field.",
 "Alright, let's go, let's go, beautiful day to be alive! Knees up! I love this team! I love every single one of you, and I mean that from the bottom of my heart!"),
'kyle':("A nervous, whiny, congested sixteen year old boy with a cracking, nasal, monotone, slow stoner voice, embarrassed about everything.",
 "So like, my mom's kind of mad at me already, so if you could make it sound really official, that would be, like, really good for me."),
'ames':("A bored, monotone, exhausted sixty year old female American teacher with a flat, dry, nasal voice, reading a list out loud without looking up.",
 "Turn to page ninety four. We are on page ninety four. If you are not on page ninety four, I do not want to know what page you are on."),
'pa':("A pleasant, smooth, calm middle-aged American woman making a public announcement. Soft, reassuring, perfectly polite and slightly artificial, like an airport announcer or a hypnosis tape.",
 "Good afternoon. For your comfort, please remain where you are. Everything is going very well. Someone will be along shortly to help you with your things."),
}
# second round of auditions: the first mothers sounded like daughters
C['mom']=("A mature forty-eight year old woman with a low, warm, velvety alto voice. Speaks softly and slowly, close to the microphone, soothing and motherly, unhurried, with a gentle smile and a light Maine accent. Deep for a woman. Calm in a way that is a little bit too calm.",C['mom'][1])
C['coach']=("A big fifty-five year old man with a very deep, gravelly, chesty bass voice, a high school gym coach, hoarse from thirty years of yelling. Hearty, jolly, confident, grinning. Low pitched male voice.","Alright, that's what I like to see. Beautiful day to be alive, folks. Knees up, big smiles. I love this team, and I mean that from the bottom of my heart.")
C['kyle']=("A seventeen year old boy whose voice has already broken. Low, flat, mumbling male monotone, stuffy blocked nose, very slow stoner drawl, bored and a little embarrassed. Low pitch, no energy.",C['kyle'][1])
C['bobbie']=("A sixteen year old American girl with a low, husky, slightly raspy alto voice. Deadpan and dry, sarcastic, quiet, conversational, low energy, relaxed pace, like she is talking to one friend. Not cute, not bright, not cartoonish, very real.",C['bobbie'][1])
if __name__=='__main__':
    import torch,soundfile as sf; from qwen_tts import Qwen3TTSModel; os.makedirs(O,exist_ok=True)
    m=Qwen3TTSModel.from_pretrained(f'{R}/models/qwentts',device_map='cpu',dtype=torch.bfloat16,attn_implementation='sdpa'); ids=sys.argv[1:] or list(C); sys.path.insert(0,f'{R}/tools'); import fastcpu as fc; fc.AMX or print('float32 cast',m.model.float() is None,flush=True)
    for s in map(int,os.environ.get('SEEDS','1,2').split(',')):
        for i in ids:
            f=f'{O}/{i}_{s}.wav'
            if os.path.exists(f): continue
            t=time.time(); torch.manual_seed(s*100+7); w,sr=m.generate_voice_design(text=C[i][1],language='English',instruct=C[i][0]); sf.write(f,w[0],sr); print(i,s,f'{len(w[0])/sr:.1f}s in {time.time()-t:.0f}s',flush=True)
    print('CAST DONE')
