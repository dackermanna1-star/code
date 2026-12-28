# Someone Stayed Awake

A documentary film about one ordinary day, about 780,000 years ago. It is built from code: script, narration, 3D, music and every cut. Most of what you see and hear is real footage, real photographs, real scans and real field recordings.

## The idea

You wake up before dawn at a camp beside a lake. The place is real. It is called Gesher Benot Ya'aqov, it lies in the north of Israel, and it was dug up. The film stays for one day: morning, breakfast, a stone, an elephant, a bad thought, a strange sunset, stories, and then your turn to keep the fire going until it gets light.

One sign runs through the film. A **filled circle** marks something that was found and measured. An **empty circle** marks a guess.

Nobody has a face. No face was ever found there, so the film doesn't invent one.

## What is real and what is made up

| | |
|---|---|
| Footage | Animals, fire, water, sky, and a pair of hands making a stone tool. Filmed today, by the people listed in [CREDITS.md](CREDITS.md). |
| Photographs | Bones, teeth, a 780,000-year-old nut from the camp, footprints, plants, animals, a louse, glass from the impact. |
| Scans | The hand axes are real ones, scanned. The stone that loses its flakes starts from one of those scans and works backwards to a cobble. |
| Stars | Real star positions, wound back 780,000 years by each star's own motion. |
| The hearth | The measured scatter of burnt flint from layer II-6 L2, redrawn from the published map. |
| The camp | 3D. The skyline is the real one (satellite heights around the Hula valley). Stones, wood, grass and skies are photoscans and photographs. The exact shore, the reeds and who sits where are guesses. |
| The narrator | A machine. |
| Painted by a machine | Nothing. |

The animals are living ones that stand in for the ones that were there. Where that matters, the film says so on screen.

## Layout

| Path | What it does |
|---|---|
| `script.txt` | The script, 51 passages with pauses. |
| `voice/` | The narrator: one voice file and one script. Run it with the whole text and don't treat the result any further. |
| `film/camp.py`, `film/people.py`, `film/ph.py` | The camp in Blender. Every light is rendered on its own, so the edit can let the fire flicker and the dawn come. |
| `film/axe.py`, `film/stone.py` | Works the scanned hand axe backwards to a cobble, then films it with a small renderer of its own. `film/axe3d.py` does the same in Blender. |
| `film/matte.py`, `film/hands.py` | Lifts the knapper's hands off a sunny patio (SAM 2.1) and sets them down beside a fire. |
| `film/bones.py`, `film/plates.py`, `film/clips.sh` | Prepares the engraving of the elephant skull, the photographs and the footage. |
| `film/sky.py` | The stars, then. |
| `film/hear.py`, `film/clock.py` | When every word is spoken. Picture, music and subtitles hang off this. |
| `film/real.py`, `film/drawn.py` | Footage, photographs and camp; then the drawings. Type and finishing come from `../documentary/video/engine.py`. |
| `film/shots.py`, `film/film.py` | The edit. Every shot starts on a spoken word. |
| `film/render.py`, `film/finish.py` | Frames in parallel, then the finished files. |
| `film/preview.py` | Contact sheets for checking single shots. |
| `sound/score.py`, `sound/mix.py` | Four notes, a piano and the field recordings, then the mix. The narrator is not processed. |

## Rebuilding it

```bash
export DOC_WORK=/path/to/dawn/w DAWN=/path/to/dawn
python voice/narrate.py script.txt $DOC_WORK/nar/narration
python film/hear.py && python film/clock.py
python film/camp.py wide fire,night,dawn,sunrise,morning,dusk,dusk2 $DOC_WORK/camp --people keeper      # and the other views
python film/stone.py making $DOC_WORK/dio/axe_making --sec 17                                           # and real, kin
python film/film.py                                                                                     # the cut as a table, for the sound
python sound/score.py && python sound/mix.py
JOBS=4 python film/render.py && python film/render.py --join
ONLY_FIT=1 MB=380 python film/finish.py out
```

## Sources for the main claims

- Footprints at Happisburgh, between about 780,000 and a million years old: Ashton et al., *PLOS ONE*, 2014.
- Fire at the camp, seen in burnt flint: Goren-Inbar et al., *Science*, 2004; Alperson-Afil et al., *PLOS ONE*, 2017. The oldest good evidence for *making* fire is about 400,000 years old: Davis et al., *Nature*, 2025.
- Fifty-five food plants: Melamed et al., *PNAS*, 2016. The cooked fish: Zohar et al., *Nature Ecology & Evolution*, 2022.
- The elephant skull, the boulder and the oak log: Goren-Inbar et al., *Paléorient*, 1994.
- The thigh bone from Casablanca: Daujeard et al., *PLOS ONE*, 2016. Its age: Hublin et al., *Nature*, 2026.
- The person with one tooth left: Lordkipanidze et al., *Nature*, 2005. That others helped is an interpretation, and the film says "perhaps".
- The child at Gran Dolina: announced by IPHES-CERCA in 2025.
- Glass from the sky: Jourdan et al., *Meteoritics & Planetary Science*, 2019. The crater has not been found for certain.
- The oldest known painting: the hand stencil from Muna, *Nature*, 2026.
- Clothing lice: Toups et al., *Molecular Biology and Evolution*, 2011.
- Talk by day and stories by night: Wiessner, *PNAS*, 2014.
- About 1,280 people: Hu et al., *Science*, 2023. It is disputed, and the film says so.
