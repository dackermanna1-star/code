#!/usr/bin/env python3
"""Compiles the compact gesture notation below into assets/alice/alice/gestures.json.

Each track is a list of "time:value" keys. Tracks marked with + are added to the current pose
(head and torso accents); the rest take over the joint while the gesture lasts.
"""
import json
from pathlib import Path

G = {
    "wave": (2.0, """arm_r_swing 0.35:62 1.5:62 | arm_r_out 0.35:58 0.6:70 0.85:54 1.1:70 1.35:56 1.5:62 | arm_r_twist 0.35:-30 1.5:-30 | elbow_r 0.35:104 0.6:88 0.85:110 1.1:88 1.35:108 1.5:100
        | wrist_r_roll 0.35:0 0.6:-18 0.85:18 1.1:-18 1.35:18 | fingers_r 0.3:-0.1 1.5:-0.1 | index_r 0.3:-0.1 1.5:-0.1 | thumb_r 0.3:-0.4 1.5:-0.4
        | +head_roll 0.4:7 1.4:7 | +spine_roll 0.4:-4 1.4:-4 | +shrug_r 0.35:0.7 1.5:0.7"""),
    "nod": (0.95, "+head_pitch 0.15:12 0.32:-3 0.5:9 0.7:0 | +spine_pitch 0.15:1.5 0.5:1"),
    "shake_head": (1.25, "+head_yaw 0.18:-17 0.42:17 0.66:-14 0.9:9 1.1:0 | +head_pitch 0.3:3 0.9:3"),
    "shrug": (1.5, """+shrug 0.3:2.0 0.8:2.0 | arm_out 0.3:26 0.85:26 | arm_swing 0.3:14 0.85:14 | arm_twist 0.3:-52 0.85:-52 | elbow 0.3:78 0.85:78 | wrist 0.3:-20 0.85:-20 | fingers 0.3:-0.1 0.85:-0.1
        | index 0.3:-0.1 0.85:-0.1 | thumb 0.3:-0.4 0.85:-0.4 | +head_roll 0.35:9 0.85:9 | +head_pitch 0.35:-3 0.85:-3"""),
    "think": (2.6, """arm_r_swing 0.45:55 2.1:55 | arm_r_out 0.45:-9 2.1:-9 | arm_r_twist 0.45:38 2.1:38 | elbow_r 0.45:108 2.1:108 | wrist_r 0.45:14 2.1:14 | fingers_r 0.45:0.75 2.1:0.75 | index_r 0.45:0.1 1.1:0.25 1.4:0.05 2.1:0.15
        | arm_l_swing 0.45:34 2.1:34 | arm_l_out 0.45:-14 2.1:-14 | arm_l_twist 0.45:60 2.1:60 | elbow_l 0.45:98 2.1:98 | +head_pitch 0.5:-3 1.2:2 2.1:-2 | +head_roll 0.5:7 2.1:6"""),
    "laugh": (1.9, """+spine_pitch 0.12:-6 0.3:3 0.48:-5 0.66:3 0.84:-4 1.02:3 1.2:-3 1.5:1 | +head_pitch 0.12:-9 0.3:-2 0.48:-9 0.66:-2 0.84:-8 1.02:-2 1.3:0 | +shrug 0.12:0.9 0.3:0.2 0.48:0.9 0.66:0.2 0.84:0.8 1.02:0.2 1.3:0
        | arm_r_swing 0.3:48 1.4:48 | arm_r_out 0.3:-16 1.4:-16 | arm_r_twist 0.3:52 1.4:52 | elbow_r 0.3:96 1.4:96 | +root_y 0.12:0.1 0.3:-0.15 0.48:0.1 0.66:-0.15 0.84:0.08 1.2:0"""),
    "clap": (1.7, """arm_swing 0.25:50 1.35:50 | arm_out 0.25:2 0.42:-13 0.59:2 0.76:-13 0.93:2 1.1:-13 1.27:2 | arm_twist 0.25:28 1.35:28 | elbow 0.25:76 1.35:76 | fingers 0.25:0 1.35:0 | index 0.25:0 1.35:0
        | +head_pitch 0.3:-4 1.3:-4 | +root_y 0.42:0.15 0.59:0 0.76:0.15 0.93:0 1.1:0.15 1.27:0"""),
    "celebrate": (1.9, """arm_swing 0.18:20 0.4:158 1.35:158 | arm_out 0.18:8 0.4:26 0.65:16 0.9:28 1.15:16 1.35:24 | elbow 0.18:64 0.4:24 0.65:40 0.9:20 1.15:40 1.35:24 | fingers 0.3:0.9 1.35:0.9 | index 0.3:0.9 1.35:0.9
        | +root_y 0.18:-1.6 0.4:3.4 0.62:-0.8 0.86:2.2 1.1:-0.6 1.3:0 | knee 0.18:38 0.4:14 0.62:26 0.86:12 1.1:20 1.3:4 | leg_swing 0.18:19 0.4:5 0.62:13 0.86:4 1.1:10 1.3:2 | +head_pitch 0.4:-10 1.3:-6 | +spine_pitch 0.4:-6 1.3:-3"""),
    "point": (1.9, """arm_r_swing 0.3:84 1.45:84 | arm_r_out 0.3:4 1.45:4 | arm_r_twist 0.3:20 1.45:20 | elbow_r 0.3:8 1.45:8 | wrist_r 0.3:0 1.45:0 | fingers_r 0.25:0.95 1.5:0.95 | index_r 0.25:-0.1 1.5:-0.1 | thumb_r 0.25:0.6 1.5:0.6
        | +spine_yaw 0.3:-8 1.45:-8 | +spine_pitch 0.3:4 1.45:4"""),
    "facepalm": (2.2, """arm_r_swing 0.35:92 1.7:92 | arm_r_out 0.35:-6 1.7:-6 | arm_r_twist 0.35:40 1.7:40 | elbow_r 0.35:74 1.7:74 | fingers_r 0.35:0.1 1.7:0.1 | index_r 0.35:0.1 1.7:0.1 | +head_pitch 0.4:18 1.0:21 1.3:18 1.7:16 | +spine_pitch 0.4:5 1.7:5 | +shrug 0.4:-0.4 1.7:-0.4"""),
    "hands_on_hips": (3.0, """arm_swing 0.35:-12 2.55:-12 | arm_out 0.35:42 2.55:42 | arm_twist 0.35:62 2.55:62 | elbow 0.35:88 2.55:88 | wrist 0.35:-22 2.55:-22 | fingers 0.35:0.45 2.55:0.45 | index 0.35:0.4 2.55:0.4 | +spine_pitch 0.4:-3 2.5:-3 | +hip_roll 0.4:4 2.5:4 | +spine_roll 0.4:-3 2.5:-3"""),
    "cross_arms": (3.2, """arm_swing 0.4:40 2.7:40 | arm_r_out 0.4:-12 2.7:-12 | arm_l_out 0.4:-6 2.7:-6 | arm_twist 0.4:66 2.7:66 | elbow_r 0.4:98 2.7:98 | elbow_l 0.4:108 2.7:108 | fingers 0.4:0.35 2.7:0.35 | +spine_pitch 0.4:-2 2.7:-2 | +shrug 0.4:0.25 2.7:0.25"""),
    "cover_mouth": (1.8, """arm_r_swing 0.25:80 1.3:80 | arm_r_out 0.25:5 1.3:5 | arm_r_twist 0.25:54 1.3:54 | elbow_r 0.25:95 1.3:95 | wrist_r 0.25:6 1.3:6 | fingers_r 0.25:0.15 1.3:0.15 | index_r 0.25:0.15 1.3:0.15 | +head_pitch 0.3:4 1.3:4 | +shrug 0.3:0.6 1.3:0.6"""),
    "hand_on_heart": (2.2, """arm_r_swing 0.35:40 1.7:40 | arm_r_out 0.35:-18 1.7:-18 | arm_r_twist 0.35:62 1.7:62 | elbow_r 0.35:104 1.7:104 | fingers_r 0.35:0.1 1.7:0.1 | index_r 0.35:0.1 1.7:0.1 | +head_roll 0.4:7 1.7:7 | +head_pitch 0.4:4 1.7:4 | +spine_pitch 0.4:3 1.7:3"""),
    "tuck_hair": (2.0, """arm_l_swing 0.4:72 1.0:84 1.4:70 | arm_l_out 0.4:24 1.0:30 1.4:26 | arm_l_twist 0.4:-6 1.4:-6 | elbow_l 0.4:128 1.0:136 1.4:122 | fingers_l 0.4:0.35 1.4:0.35 | index_l 0.4:0.1 1.4:0.1 | +head_roll 0.45:-8 1.3:-7 | +head_pitch 0.45:5 1.3:4"""),
    "stretch": (3.0, """arm_swing 0.6:160 2.0:168 | arm_out 0.6:10 2.0:4 | elbow 0.6:40 1.3:14 2.0:22 | fingers 0.6:0.6 2.0:0.2 | +spine_pitch 0.6:-7 1.4:-12 2.0:-9 | +head_pitch 0.6:-12 1.4:-18 2.0:-12 | +root_y 0.9:0.25 1.5:0.5 2.1:0.1 | +shrug 0.6:1.2 2.0:1.4 | +spine_roll 1.0:4 1.8:-4"""),
    "yawn": (2.6, """arm_l_swing 0.5:84 1.9:84 | arm_l_out 0.5:5 1.9:5 | arm_l_twist 0.5:52 1.9:52 | elbow_l 0.5:94 1.9:94 | fingers_l 0.5:0.25 1.9:0.25 | index_l 0.5:0.25 1.9:0.25 | +head_pitch 0.6:-13 1.6:-15 2.1:4 | +shrug 0.6:0.9 1.6:1.0 2.1:-0.3 | +spine_pitch 0.6:-5 1.6:-6"""),
    "lean_in": (2.4, "+spine_pitch 0.45:12 1.9:12 | +head_pitch 0.45:-7 1.9:-7 | +root_z 0.45:0.7 1.9:0.7 | +hip_pitch 0.45:4 1.9:4 | leg_swing 0.45:-6 1.9:-6"),
    "look_away": (2.2, "+head_yaw 0.35:28 1.6:25 | +head_pitch 0.35:8 1.6:7 | +head_roll 0.35:4 1.6:4 | +spine_yaw 0.35:7 1.6:6 | +shrug 0.35:0.4 1.6:0.4"),
    "startle": (1.3, """+spine_pitch 0.1:-15 0.45:-8 0.9:-3 | +head_pitch 0.1:-7 0.5:0 | +shrug 0.1:2.0 0.5:1.1 0.9:0.4 | arm_swing 0.12:36 0.6:30 0.9:20 | arm_out 0.12:22 0.6:12 0.9:8 | elbow 0.12:94 0.6:82 0.9:48 | fingers 0.12:-0.3 0.6:0 | index 0.12:-0.3 0.6:0
        | +root_y 0.1:1.5 0.28:-0.6 0.5:0 | knee 0.28:26 0.6:12 | leg_swing 0.28:13 0.6:6"""),
    "explain": (1.9, """arm_r_swing 0.3:38 0.7:46 1.1:36 1.5:42 | arm_r_out 0.3:14 0.7:22 1.1:12 1.5:16 | arm_r_twist 0.3:-34 1.5:-34 | elbow_r 0.3:82 0.7:70 1.1:86 1.5:78 | wrist_r 0.3:-12 0.7:-24 1.1:-10 | fingers_r 0.3:0.1 1.5:0.1 | index_r 0.3:0 1.5:0 | +head_roll 0.5:4 1.3:-2"""),
    "explain_big": (2.2, """arm_swing 0.35:42 0.8:54 1.3:40 1.75:46 | arm_out 0.35:18 0.8:36 1.3:16 1.75:24 | arm_twist 0.35:-34 1.75:-34 | elbow 0.35:82 0.8:58 1.3:84 1.75:72 | wrist 0.35:-14 0.8:-26 1.3:-12 | fingers 0.35:0 1.75:0 | index 0.35:0 1.75:0 | +spine_pitch 0.8:-3 1.3:2 | +head_pitch 0.8:-4 1.3:2"""),
    "hands_together": (2.6, "arm_swing 0.4:34 2.1:34 | arm_out 0.4:-15 2.1:-15 | arm_twist 0.4:46 2.1:46 | elbow 0.4:84 2.1:84 | fingers 0.4:0.55 1.0:0.3 1.5:0.55 2.1:0.45 | index 0.4:0.5 2.1:0.5 | +head_pitch 0.4:3 2.1:3"),
    "rub_arm": (2.6, """arm_r_swing 0.4:36 0.8:42 1.2:34 1.6:42 2.1:36 | arm_r_out 0.4:-22 2.1:-22 | arm_r_twist 0.4:70 2.1:70 | elbow_r 0.4:88 0.8:96 1.2:84 1.6:96 2.1:88 | arm_l_out 0.4:-2 2.1:-2 | elbow_l 0.4:22 2.1:22 | +head_pitch 0.4:6 2.1:6 | +head_yaw 0.4:-8 2.1:-8 | +shrug 0.4:0.5 2.1:0.5"""),
    "look_up": (2.8, "+head_pitch 0.5:-30 2.2:-28 | +spine_pitch 0.5:-6 2.2:-6 | +head_roll 0.7:4 2.0:-3"),
    "look_around": (3.4, "+head_yaw 0.5:38 1.1:34 1.9:-38 2.6:-32 | +spine_yaw 0.5:9 1.1:8 1.9:-9 2.6:-8 | +head_pitch 0.8:-4 1.5:3 2.3:-4"),
    "shift_weight": (2.4, "+hip_roll 0.5:6 1.8:6 | +spine_roll 0.5:-6 1.8:-6 | +root_x 0.5:0.7 1.8:0.7 | knee_r 0.5:15 1.8:15 | leg_r_swing 0.5:9 1.8:9 | +head_roll 0.6:3 1.8:3"),
    "adjust_sleeve": (2.6, """arm_l_swing 0.4:40 2.1:40 | arm_l_out 0.4:-8 2.1:-8 | arm_l_twist 0.4:40 2.1:40 | elbow_l 0.4:76 2.1:76 | arm_r_swing 0.4:38 0.8:44 1.2:36 1.6:44 2.1:38 | arm_r_out 0.4:-18 2.1:-18 | arm_r_twist 0.4:48 2.1:48 | elbow_r 0.4:84 0.8:78 1.2:88 1.6:78 2.1:84 | fingers_r 0.4:0.6 2.1:0.6
        | +head_pitch 0.4:17 2.0:16 | +head_yaw 0.4:-10 2.0:-10"""),
    "give": (2.0, """arm_r_swing 0.35:62 1.5:62 | arm_r_out 0.35:-2 1.5:-2 | arm_r_twist 0.35:-40 1.5:-40 | elbow_r 0.35:42 0.9:26 1.5:42 | wrist_r 0.35:-26 1.5:-26 | fingers_r 0.35:0.2 1.5:0.2 | +spine_pitch 0.4:7 1.5:7 | +head_roll 0.4:5 1.5:5"""),
    "receive": (2.2, """arm_swing 0.3:50 1.0:44 1.7:44 | arm_out 0.3:-6 1.7:-9 | arm_twist 0.3:-18 1.7:-10 | elbow 0.3:58 1.0:92 1.7:96 | wrist 0.3:-26 1.0:-10 1.7:-10 | fingers 0.3:0.1 1.0:0.4 1.7:0.4 | index 0.3:0.1 1.0:0.35 1.7:0.35 | +head_pitch 0.3:7 1.0:14 1.7:9"""),
    "sigh": (1.9, "+shrug 0.4:1.0 0.9:-0.8 1.4:-0.7 | +spine_pitch 0.4:-3 0.9:7 1.4:6 | +head_pitch 0.4:-4 0.9:11 1.4:10"),
    "thumbs_up": (1.7, "arm_r_swing 0.28:54 1.3:54 | arm_r_out 0.28:6 1.3:6 | arm_r_twist 0.28:36 1.3:36 | elbow_r 0.28:84 0.5:76 1.3:80 | fingers_r 0.25:1.0 1.3:1.0 | index_r 0.25:1.0 1.3:1.0 | thumb_r 0.25:-1.3 1.3:-1.3 | +head_roll 0.35:7 1.2:7 | +head_pitch 0.35:-3 1.2:-3"),
    "shiver": (2.0, """arm_swing 0.3:36 1.6:36 | arm_out 0.3:-10 1.6:-10 | arm_twist 0.3:64 1.6:64 | elbow 0.3:102 1.6:102 | +shrug 0.3:1.3 0.4:1.5 0.5:1.2 0.6:1.5 0.7:1.2 0.8:1.5 0.9:1.2 1.0:1.5 1.1:1.2 1.2:1.5 1.6:1.1
        | +spine_roll 0.3:0 0.4:1.6 0.5:-1.6 0.6:1.6 0.7:-1.6 0.8:1.6 0.9:-1.6 1.0:1.4 1.1:-1.4 1.2:0 | +head_pitch 0.3:7 1.6:6"""),
    "shield_eyes": (2.8, "arm_r_swing 0.4:130 2.2:130 | arm_r_out 0.4:22 2.2:22 | arm_r_twist 0.4:74 2.2:74 | elbow_r 0.4:72 2.2:72 | wrist_r 0.4:4 2.2:4 | fingers_r 0.4:0 2.2:0 | index_r 0.4:0 2.2:0 | +head_pitch 0.5:-6 2.2:-5 | +spine_pitch 0.5:4 2.2:4 | +head_yaw 0.8:-12 1.8:14"),
    "dance": (5.4, """arm_swing 0.3:30 4.8:30 | arm_r_out 0.3:30 0.6:62 1.2:18 1.8:62 2.4:18 3.0:62 3.6:18 4.2:62 4.8:24 | arm_l_out 0.3:30 0.6:18 1.2:62 1.8:18 2.4:62 3.0:18 3.6:62 4.2:18 4.8:24
        | elbow_r 0.3:70 0.6:96 1.2:54 1.8:96 2.4:54 3.0:96 3.6:54 4.2:96 4.8:70 | elbow_l 0.3:70 0.6:54 1.2:96 1.8:54 2.4:96 3.0:54 3.6:96 4.2:54 4.8:70 | arm_twist 0.3:10 4.8:10 | fingers 0.3:0.3 4.8:0.3
        | +hip_roll 0.6:7 1.2:-7 1.8:7 2.4:-7 3.0:7 3.6:-7 4.2:7 4.8:0 | +spine_roll 0.6:-8 1.2:8 1.8:-8 2.4:8 3.0:-8 3.6:8 4.2:-8 4.8:0 | +spine_yaw 0.6:9 1.2:-9 1.8:9 2.4:-9 3.0:14 3.6:-14 4.2:9 4.8:0
        | +root_x 0.6:0.9 1.2:-0.9 1.8:0.9 2.4:-0.9 3.0:0.9 3.6:-0.9 4.2:0.9 4.8:0 | +root_y 0.3:-0.5 0.6:0.5 0.9:-0.5 1.2:0.5 1.5:-0.5 1.8:0.5 2.1:-0.5 2.4:0.5 2.7:-0.5 3.0:0.9 3.3:-0.5 3.6:0.9 3.9:-0.5 4.2:0.5 4.8:0
        | knee_r 0.3:18 0.6:6 1.2:46 1.8:6 2.4:46 3.0:6 3.6:46 4.2:6 4.8:8 | leg_r_swing 0.3:9 0.6:3 1.2:26 1.8:3 2.4:26 3.0:3 3.6:26 4.2:3 4.8:4 | knee_l 0.3:18 0.6:46 1.2:6 1.8:46 2.4:6 3.0:46 3.6:6 4.2:46 4.8:8 | leg_l_swing 0.3:9 0.6:26 1.2:3 1.8:26 2.4:3 3.0:26 3.6:3 4.2:26 4.8:4
        | +head_roll 0.6:9 1.2:-9 1.8:9 2.4:-9 3.0:9 3.6:-9 4.2:9 4.8:0 | +head_pitch 0.3:4 0.6:-4 0.9:4 1.2:-4 1.5:4 1.8:-4 2.1:4 2.4:-4 3.0:-6 3.6:-6 4.2:-4 4.8:0"""),
}

out = {}
for name, (length, tracks) in G.items():
    entry = {"length": length, "tracks": {}}
    for part in tracks.split("|"):
        words = part.split()
        entry["tracks"][words[0]] = [[float(k.split(":")[0]), float(k.split(":")[1])] for k in words[1:]]
    out[name] = entry

path = Path("src/client/resources/assets/alice/alice/gestures.json")
path.write_text(json.dumps(out, separators=(",", ":")).replace('},"', '},\n"') + "\n")
print("wrote", path, len(out), "gestures")
