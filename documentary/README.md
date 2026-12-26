# The Long Quiet

A documentary film about why the sky is silent. It is built from code: script, narration, score, sound design and every frame.

## The idea

In December 1990 the Galileo spacecraft flew past a planet, pointed its instruments at it, and found life. The planet was Earth. It was a control experiment, and it is still the only time the experiment has worked. The film starts there, follows the possible explanations for that result, and ends with what happened to the spacecraft.

Every sourced claim carries a mark in the lower left of the frame:

| Mark | Meaning |
|---|---|
| filled circle | measured |
| half circle | argued, by people who may be right |
| hollow circle | imagined |

Amber is used only for us. Cold blue is used only for them.

## Layout

| Path | What it does |
|---|---|
| `script/narration.py` | The script, with pauses. Prints a length estimate when run. |
| `audio/narrate.py` | Generates the narration with VoxCPM2, transcribes each take, scores it and retries weak ones. |
| `audio/takes/` | The narration takes used in the film, with word timings. |
| `audio/voxfast.py` | Makes VoxCPM2 about 4.5 times faster on a CPU by attending only to the filled part of its cache. |
| `video/timeline.py` | Turns the takes into one clock, which picture, music and subtitles all follow. |
| `audio/score.py` | Pads, piano, tolls, room tone and sound design. |
| `audio/mix.py` | Voice treatment, ducking, loudness. Prints levels for every line. |
| `video/engine.py` | Drawing primitives: stars, the galaxy, planets, type, stills, footage, grain. |
| `video/film.py` | Edit list, chapter cards, source lines, credits. |
| `video/scenes_a.py`, `video/scenes_b.py` | The shots. Each is a function of time. |
| `video/render.py` | Parallel renderer. Resumes if interrupted. |
| `video/finish.py` | Encodes the film with sound, subtitles and chapter markers. |
| `video/preview.py` | Contact sheets for checking shots. |
| `fetch_assets.py` | Downloads all source material and writes `CREDITS.md`. |

## Rebuilding it

```bash
export DOC_WORK=/path/to/work        # about 25 GB
python fetch_assets.py
python video/timeline.py             # uses the narration takes stored in audio/takes
python audio/score.py && python audio/mix.py
JOBS=4 python video/render.py && python video/render.py --join
python video/finish.py out
```

To record new narration, copy the files in `audio/voice` to `$DOC_WORK`, delete the takes you want to replace, and run `python audio/narrate.py narr` from there. It needs `voxcpm` and `faster-whisper`, and a new take will never be identical to the old one.

`python video/timeline.py --draft` stands in silence for lines that have no take yet, so shots can be cut early.

## What is real and what is drawn

- Real: the Galileo film of Earth, the Galileo and Apollo pictures, the Viking photograph, the Trinity footage, the Kepler light curve, the Hipparcos rows, the Big Ear printout, the six intensities of the Wow! signal, the coastline, and the ants, one of which is a pinned Argentine ant.
- To scale: the radio bubble on the galaxy, the 66 seconds on the clock, one light day as one pixel of 1,549, and the zoom from one millimetre to 28.8 kilometres.
- Drawn: everything marked "Schematic", the galaxy seen from outside (an artist's map by R. Hurt), the cells, the ocean under the ice, the Great Filter, and the listeners.
- Merer's diary is paraphrased, and says so on screen.

## Sources for the main claims

- Sagan et al., "A search for life on Earth from the Galileo spacecraft", *Nature* 365, 715 (1993)
- Jones, "Where is everybody? An account of Fermi's question", Los Alamos LA-10311-MS (1985)
- Sagan, "Direct contact among galactic civilizations by relativistic interstellar spaceflight", *Planetary and Space Science* 11, 485 (1963)
- Tallet, *Les papyrus de la mer Rouge I: le "journal de Merer"* (2017)
- Schmidt & Frank, "The Silurian hypothesis", *International Journal of Astrobiology* (2019)
- Kaltenegger & Faherty, "Past, present and future stars that can see Earth as a transiting exoplanet", *Nature* 594, 505 (2021)
- Giraud, Pedersen & Keller, "Evolution of supercolonies: the Argentine ants of southern Europe", *PNAS* 99, 6075 (2002)
- Hanson, "The Great Filter: are we almost past it?" (1998), and Bostrom, "Where are they?" (2008)
- Balbi & Lingam, "Waste heat and habitability" (2024)
- Wright, Kanodia & Lubar, "How much SETI has been done?", *Astronomical Journal* 156, 260 (2018)
- Sandberg, Drexler & Ord, "Dissolving the Fermi paradox" (2018)
- Hewish, Bell et al., "Observation of a rapidly pulsating radio source", *Nature* 217, 709 (1968)
