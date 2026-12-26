# The View From Here

A documentary film about everything that hasn't happened yet, seen from one bench. It is built from code: script, narration, pictures, 3D, music, atmosphere and every frame.

## The idea

A hill above a river, a bench, one old tree, a city on the other side, this evening. We stay there. Every time we look up it is about ten times later than before: ten years, a hundred, a thousand, until the last small flash that anybody has been able to calculate. Then we are back on the bench, and it is getting a bit cold.

Three kinds of picture take turns:

| Kind | What it is |
|---|---|
| Paintings | One valley painted in nine ages from the same place, and about fifty other views. They are moved by a camera with real depth, and have weather in them. |
| A block of world | The same valley as a cut-out model in Blender. It ages in one piece: towers sink, forest comes, ice planes it flat, a mountain rises and wears down to a beach. A thin orange line in the rock is what is left of us. |
| Drawings | Line work, stars, globes, galaxies, cells. Numbers behind them are real where there are any. |

The time line returns with every age and is redrawn ten times longer each time. It is always to scale. Near the end it is drawn once more, as one line.

## What is real and what is made up

- Real: the relief of the Earth and of the Atlantic floor (ETOPO), the seven stars of the Plough and the way they move (Hipparcos), the dates.
- One proposal among several: the shape of the next supercontinent (after C. R. Scotese). The dates of the last plants, the last oxygen and the last ocean depend on the model.
- Exaggerated: heights on the drained sea floor, about eight times. It says so on screen.
- Made up: every painting. A machine painted them. The narrator is a machine, too.
- Real photographs: the two of Mount Rushmore, by the National Park Service, public domain ([wide](https://npgallery.nps.gov/AssetDetail/ac733039-6a71-4548-a787-94c5716dbb6d), [close](https://npgallery.nps.gov/AssetDetail/d4338635-4a43-4216-9013-5ce1ac31d8c0)).

## Layout

| Path | What it does |
|---|---|
| `script.txt` | The script, 47 passages with pauses. |
| `voice/` | The narrator: one voice file and one script. Run it with the whole text and don't treat the result any further. |
| `film/pictures.py`, `film/paint.py` | The picture list, and the painter (FLUX.2 klein 4B, on a CPU). |
| `film/photos.py` | Fetches the two real photographs of Mount Rushmore, trims the slide mounts, evens out the colour. |
| `film/thumb_scene.py`, `film/thumb.py` | The thumbnail (`thumbnail.jpg`): bench, person and hill in Blender, then the Sun and the lettering. |
| `film/depth.py` | A depth map and a clean, enlarged copy of every painting. |
| `film/diorama.py`, `film/solids.py` | The block of world, the footprint on the Moon and the drained Atlantic (Blender, Cycles). |
| `film/hear.py`, `film/clock.py` | When every word is spoken. Picture, music and subtitles hang off this. |
| `film/stage.py`, `film/drawn.py`, `film/space.py` | Camera, weather, drawings, stars. Type and finishing come from `../documentary/video/engine.py`. |
| `film/film.py` | The edit. Every shot starts on a spoken word. |
| `film/render.py`, `film/finish.py` | Frames in parallel, then the finished files. |
| `film/look.py`, `film/preview.py` | Contact sheets for checking single scenes and the whole film. |
| `sound/score.py`, `sound/mix.py` | Music and atmosphere, then the mix. The narrator is not processed. |

## Rebuilding it

```bash
export DOC_WORK=/path/to/work        # about 45 GB with the models
python voice/narrate.py script.txt $DOC_WORK/narrator-a2/narration
python film/hear.py && python film/clock.py
python film/paint.py && python film/photos.py && python film/depth.py && python film/touchup.py && python film/depth.py
python film/diorama.py intro $DOC_WORK/dio/intro --fps 7      # and the other shots; then solids.py moon, atlantic
python sound/score.py && python sound/mix.py
JOBS=4 python film/render.py && python film/render.py --join
MB=410 python film/finish.py out
```

## Sources for the main claims

- The next supercontinent, its heat and the mammals: Farnsworth et al., *Nature Geoscience*, 2023.
- Oxygen for about another billion years: Ozaki and Reinhard, *Nature Geoscience*, 2021.
- The Sun, and the Earth not quite getting away: Schröder and Smith, *MNRAS*, 2008.
- Even odds for Andromeda: Sawala et al., 2025 (arXiv:2408.00064).
- After the stars: Adams and Laughlin, *Reviews of Modern Physics*, 1997.
- The next ice age put off by what we burn: Ganopolski, Winkelmann and Schellnhuber, *Nature*, 2016.
- The line in the cliff: Zalasiewicz, *The Earth After Us*, 2008.
- Ten million years to recover: Kirchner and Weil, *Nature*, 2000.

## Licences of what is used

FLUX.2 klein 4B, Depth Anything V2 Small and Qwen3-TTS: Apache 2.0. The accent check inside the narrator pack: non-commercial. Salamander Grand Piano by Alexander Holm: CC BY 3.0. Earth map by Solar System Scope: CC BY 4.0. ETOPO by NOAA: public domain.
