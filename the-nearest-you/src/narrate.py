"""Record every line with the designed voice (VoxCPM2). Each line continues the same reference clip, so the
speaker, room and pace stay constant. Several takes are made where a take fails its checks (see choose.py)."""
import sys, os, soundfile as sf; sys.path.insert(0, '/opt/work'); from voxlib import *
from script import LINES, SAY
REF = '/home/user/code/the-nearest-you/audio/voice_reference.wav'
REFT = "And in Kokura, they got old. They had children, and argued, and moved house. There are people alive this evening, worrying about perfectly ordinary things, who exist because of haze. And I find it hard to hear that story, without thinking about the other one."
O = '/opt/work/takes'; os.makedirs(O, exist_ok=True)
if __name__ == '__main__':
    todo = []   # args: seed [ids...]
    seed = int(sys.argv[1]); ids = sys.argv[2:]
    m, sr = load(4, 700)
    for i, t, p in LINES:
        if ids and i not in ids: continue
        f = f'{O}/{i}_{seed}.wav'
        if os.path.exists(f): continue
        a = time.time(); w = gen(m, SAY.get(i, t), seed * 100 + sum(map(ord, i)), prompt_wav_path=REF, prompt_text=REFT, reference_wav_path=REF); sf.write(f, w, sr, subtype='FLOAT')
        print('TAKE', i, seed, round(len(w) / sr, 1), 's in', round(time.time() - a), flush=True)
