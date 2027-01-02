"""Record every line N times in the cast voice. usage: tts_run.py seeds [ids]"""
import sys,os; sys.path.insert(0,"/home/user/code/its-fine-i-live-here"); sys.dont_write_bytecode=True
import say; from screenplay import LINES; from timeline import split_cues
REF="/root/nyc/aud/REF.wav"; os.makedirs("takes",exist_ok=True)
seeds=[int(x) for x in sys.argv[1].split(",")]; ids=sys.argv[2].split(",") if len(sys.argv)>2 else None
for s in seeds:
    for lid,style,text,gap in LINES:
        sp=split_cues(text)[0]
        if not sp or (ids and lid not in ids): continue
        out=f"takes/{lid}_{s}.wav"
        if os.path.exists(out): continue
        say.say(sp,out,s*1000+sum(map(ord,lid)),style=style,ref=REF)
