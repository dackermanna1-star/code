# What If You Were Immortal?

A film of about a quarter of an hour. A carpenter born beside Lake Neuchâtel in the spring of 1009 BC tells his own life, up to 2026.

`script.txt` is the narration, `immortal.srt` the subtitles, `youtube.txt` the description, chapters and sources.

## How it is made
| File in `film/` | What it does |
|---|---|
| `cue.py`, `align.py` | when every passage and word is spoken |
| `shots.py`, `act1.py`, `act2.py`, `act3.py` | the edit and every scene |
| `core.py`, `rings.py`, `maps.py`, `sky.py`, `lake.py`, `terrain.py` | type, colour, tree rings, relief maps, the turning sky, the lake |
| `bird_sculpt.py`, `bird_model.py`, `bl_bird.py`, `bl_lake.py`, `bl_crowd.py`, `people.py`, `xray_volume.py` | what is modelled in Blender |
| `stills.py` | the still pictures and their prompts |
| `instruments.py`, `score.py`, `foley.py`, `mix.py` | music, sounds, final mix |
| `film.py`, `render.py`, `subtitles.py`, `youtube.py` | previews, the final render, text |

The narration is recorded with `narrator-a2/narrate.py` from the branch `claude/pensive-einstein-cozy5k`, following its README.

Big files (samples, models, elevation tiles, renders) are not in the repository; `FILM_WORK` says where they are.
