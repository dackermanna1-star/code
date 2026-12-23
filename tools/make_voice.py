#!/usr/bin/env python3
"""Synthesises the police radio / PA lines with Kokoro-82M (Apache-2.0) and radio-filters them with ffmpeg.

usage: python3 tools/make_voice.py <kokoro.onnx> <voices.bin> <work_dir>
Outputs public/voice/<key>_<n>.mp3 and public/voice/manifest.json (key -> [{file, text, who}]).
"""
import json, os, subprocess, sys
import soundfile as sf
from kokoro_onnx import Kokoro

D, A, B, C, PA = "af_sarah", "am_onyx", "am_fenrir", "am_michael", "am_onyx"
L = {
 "start": [(D, "All units, all units. Vehicle failing to yield, now in pursuit. Unit twelve is primary."),
           (A, "Twelve, I've got a vehicle refusing to stop. Starting pursuit."),
           (B, "Dispatch, seven Adam. Suspect vehicle just took off on me. In pursuit.")],
 "level2": [(D, "Ten four. Additional units, start heading that way."),
            (C, "Twenty two, I'm responding. E T A thirty seconds.")],
 "level3": [(D, "All units be advised, suspect is considered reckless. Interceptors are authorized."),
            (B, "I'm going to try and get ahead of him. Cutting through on the parallel.")],
 "level4": [(D, "Units in position, set up roadblocks. Close it down."),
            (A, "We're blocking the intersection now. Barricades are going up.")],
 "level5": [(D, "City wide alert. All available units, converge on the suspect. Repeat, all available units."),
            (C, "I've got at least six units behind this guy. This is out of control.")],
 "roadblock": [(B, "Roadblock is set. Let him come to us."),
               (C, "Spike strip is down. Stand by."),
               (A, "Road is closed. Everybody hold your position.")],
 "crash": [(A, "He just hit something. Hard impact, still moving."),
           (B, "Suspect has crashed. No, wait. He's still going."),
           (C, "Big wreck! Suspect just wrecked out!"),
           (A, "Whoa! Major collision, major collision.")],
 "unitdown": [(B, "I'm out of it. My unit is disabled."),
              (C, "Officer involved collision. Unit is out of service."),
              (D, "Copy, unit disabled. Sending medical to your location.")],
 "lost": [(A, "I've lost visual. Repeat, I've lost visual on the suspect."),
          (B, "He's gone. Anybody got eyes on him?"),
          (D, "All units, suspect is out of sight. Search the area.")],
 "found": [(A, "Got him! Suspect in sight, resuming pursuit."),
           (C, "There he is. I have a visual.")],
 "escaped": [(D, "All units, terminate the pursuit. Suspect got away."),
             (B, "Negative contact. He's gone, dispatch.")],
 "busted": [(A, "Suspect is stopped. Suspect in custody."),
            (D, "Ten four. Good work everyone. Clear the channel.")],
 "pit": [(B, "Going for the pit. Stand clear."), (C, "Trying to spin him out.")],
 "speed": [(A, "Speed is over one hundred. He's flying."), (C, "Traffic is moderate, speed is one ten.")],
 "traffic": [(C, "Heavy traffic here, watch the civilians."), (B, "Careful, civilian vehicles ahead.")],
 "highway": [(A, "He's getting on the expressway."), (B, "Suspect is on the elevated, heading out.")],
 "damage": [(A, "Suspect vehicle has heavy damage. It won't last much longer."),
            (C, "He's leaking fluid all over the road.")],
 "chatter": [(D, "Copy. Units, continue updates."), (D, "Ten four, showing you on scene."),
             (C, "Copy that, dispatch."), (B, "Right behind you."), (A, "Stay on him.")],
 "pa": [(PA, "Pull over! Pull the vehicle over, now!"), (PA, "Driver! Stop the vehicle!"),
        (PA, "This is the police. Pull over immediately."), (PA, "Shut off the engine and show me your hands!")],
}
RADIO = ("highpass=f=380,highpass=f=300,lowpass=f=3100,lowpass=f=3400,acompressor=threshold=-24dB:ratio=9:attack=3:release=60:makeup=8,"
         "volume=2.2,asoftclip=type=tanh,equalizer=f=1700:t=q:w=1:g=4,volume=0.8")
MEGA = ("highpass=f=420,lowpass=f=4200,volume=2.6,asoftclip=type=atan,equalizer=f=1500:t=q:w=1.2:g=6,aecho=0.8:0.6:95|210:0.28|0.16,volume=0.8")

k = Kokoro(sys.argv[1], sys.argv[2]); work = sys.argv[3]
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, "..", "public", "voice")
os.makedirs(work, exist_ok=True); os.makedirs(out, exist_ok=True)
man = {}
for key, lines in L.items():
    man[key] = []
    for i, (v, text) in enumerate(lines):
        s, sr = k.create(text, voice=v, speed=1.0 if key == "pa" else (1.12 if v == D else 1.2), lang="en-us")
        w = f"{work}/{key}_{i}.wav"; sf.write(w, s, sr)
        dst = f"{out}/{key}_{i}.mp3"
        if key == "pa":
            cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", w, "-af", MEGA]
        else:  # squelch burst + noise bed under the voice
            dur = len(s) / sr + 0.36
            cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", w, "-f", "lavfi", "-t", f"{dur}", "-i",
                   "anoisesrc=color=white:amplitude=0.5", "-filter_complex",
                   f"[0]adelay=140,apad=pad_dur=0.2,{RADIO}[v];"
                   f"[1]highpass=f=700,lowpass=f=3300,volume='if(lt(t,0.09)+gt(t,{dur-0.14}),0.42,0.022)':eval=frame[n];"
                   "[v][n]amix=inputs=2:normalize=0:duration=shortest,alimiter=limit=0.9"]
        subprocess.run(cmd + ["-ac", "1", "-ar", "22050", "-b:a", "40k", dst], check=True)
        who = "PA" if key == "pa" else ("DISPATCH" if v == D else {A: "UNIT 12", B: "UNIT 7", C: "UNIT 22"}[v])
        man[key].append({"file": f"{key}_{i}.mp3", "who": who, "text": text})
json.dump(man, open(f"{out}/manifest.json", "w"), indent=1)
print(sum(len(x) for x in man.values()), "lines")
