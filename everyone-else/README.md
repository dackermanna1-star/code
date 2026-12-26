# Everyone Else

An 18½ minute documentary about a world shaped by entirely different people.

The finished film is too large for git. This folder holds the code and the script. The recordings, generated pictures, portraits, photographs, piano samples and map data are not included, so a rebuild has to gather or regenerate those first. Sources are listed in the film's credits and in `youtube.py`.

| File | What it does |
| --- | --- |
| `script.py` | The full narration, line by line, with the pause after each line |
| `tools/narrate.py` | Records the narrator (voice "A2"), never time-stretched |
| `tools/pictures.py`, `tools/prompts.py` | Makes the illustrations and the portraits of people who never existed |
| `tools/depth.py` | Depth maps, for the slow camera drift inside still pictures |
| `film/voice.py` | Checks each recording against the script, masters it, and times the film to it |
| `film/clay.py`, `film/claysheet.py` | The white clay dioramas (Blender) |
| `film/scenes.py` | Every scene, in order. Most edits happen here |
| `film/engine.py`, `film/geo.py` | Torn paper, name tags, quotes, glow, grain, maps and stars |
| `film/score.py`, `film/events.py`, `film/sound.py` | Music, paper sounds and the final mix |
| `film/render.py` | Contact sheets, in-between frames and the final video |
| `film/captions.py`, `youtube.py` | Subtitles, chapters and the YouTube description |

## Order

    python film/voice.py TAKE_DIR        # narration and timeline
    python tools/pictures.py             # pictures
    python tools/depth.py
    python film/claysheet.py --go        # dioramas
    python film/render.py inbetween
    python film/render.py dissolve
    python film/events.py                # when each piece of paper lands
    python film/sound.py                 # soundtrack
    python film/render.py video film.mp4 --mix mix.wav --crf 19
    python film/captions.py out/everyone-else
    python youtube.py

Paths default to `/home/user/work`; set `FILM_WORK` to move them.

## Truth

A label in the corner of the picture separates what is documented (`ON THE RECORD`), imagined (`CONJECTURE`), drawn for the film (`ILLUSTRATION`) and argued over (`DISPUTED`). Warm colours belong to our world, cold blue to the other one.
