# LOOSE ENDS — pilot: "Barb's Dish"

An original adult animated comedy pilot. Two of the worst employees at Coffin & Son Funeral Home
finish whatever the dead left unfinished. Today: give a lady back her casserole dish.

**Contains swearing, death, and a sentient tuna casserole.**

| Character | |
|---|---|
| **Wendell** | Endless optimism, no information. Has just found out about death. |
| **Denise** | Has known about death for some time and is looking forward to it. |
| **Gary** | Lives in the basement. Lives in the fridge in the basement. |
| **Craig** | Eleven-year-old tuna noodle casserole. An entrée, actually. |
| **Barb** | Just wants her dish back. Clean. |
| **Lenny Coffin** | It's pronounced co-FEEN. |

## What is in here

* `loose_ends_pilot.mp4` — the episode
* `loose_ends_pilot.srt` — subtitles
* `music/` — the theme song and score cues
* `voices/`, `art/` — the recorded lines, drawings and painted sets
* `pipeline/` — everything used to make it: script (`lines.py`), storyboard/edit (`ep1.py`, `ep2.py`),
  title sequence (`title.py`), puppet engine (`engine.py`, `show.py`), sound mix (`mix.py`), and the
  prompts and settings for every drawing, voice and piece of music.

The pipeline expects its models and working files in one scratch directory (`R` at the top of each file),
so it documents how the episode was made rather than being a one-command build.

## Credits

* Written, storyboarded, animated, edited and mixed by Claude (an AI). No human performers or existing characters were copied.
* Drawings and paintings: FLUX.2 [klein] 4B (Apache-2.0), upscaled with Real-ESRGAN animevideov3 (BSD-3).
* Voices: This audio was created with Boson AI's Higgs Audio — https://www.boson.ai/higgs-audio.
  The voices themselves were designed from text descriptions with Qwen3-TTS VoiceDesign (Apache-2.0).
* Songs and score: ACE-Step 1.5 (MIT).
* Sound effects: CC0 recordings from FSD50K / Freesound and SFXMint; listed in `sfx_credits.txt`.
* Lettering: Italiana, Bowlby One, Special Elite, Permanent Marker (SIL Open Font License / Apache-2.0).
