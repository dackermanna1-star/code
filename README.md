# 3000 BC

A narrated motion-graphics film, about fifteen and a half minutes long: you are dropped into 3000 BC, alone, with no way back. Your first hour, your first day, and, if you're lucky, your first week.

It is inspired by the calm, minimal style of LEMMiNO's documentaries. It is not made by or connected to LEMMiNO, and it uses none of their voice, footage, music or branding.

**The narrator is not a real person.** The voice is AI-generated (Qwen3-TTS), designed from a written description, and the end credits say so.

Everything on screen is drawn by the Python code in `src/`, and the score and sound design are synthesised by it too.

## Rebuilding it

```bash
pip install -r requirements.txt
```

```bash
python src/score.py
```

```bash
python tools/mix.py
```

```bash
python src/render.py --fps 30 --h 1080 --workers 4
```

```bash
python tools/srt.py
```

```bash
ffmpeg -i build/video_1080p30.mp4 -i build/mix.wav -c:v copy -c:a aac -b:a 320k -movflags +faststart build/3000BC.mp4
```

`ffmpeg` must be installed. The render resumes where it stopped if interrupted; delete `build/v_1080p30/` after changing a scene.

| Where | What |
|---|---|
| `src/narration.py` | the script, line by line |
| `audio/timeline.json` | when each word is spoken; every scene takes its timing from this |
| `src/sc1_open.py` to `src/sc7_end.py` | the scenes, in order |
| `src/engine.py`, `world.py`, `geo.py`, `stars.py`, `icons.py` | drawing, landscapes, maps, night sky, icons |
| `src/synth.py`, `src/score.py` | instruments and ambience, then the score itself |
| `tools/voice.py`, `tools/mix.py`, `tools/srt.py` | narration edit, final mix, subtitles |

## Where the facts come from

| In the film | Source |
|---|---|
| About 14 million people alive | [US Census Bureau, historical estimates](https://www.census.gov/data/tables/time-series/demo/international-programs/historical-est-worldpop.html) |
| Uruk, about 40,000 people | [The Met](https://www.metmuseum.org/essays/uruk-the-first-city) |
| Mammoths on Wrangel Island | [EarthSky](https://earthsky.org/earth/last-wooly-mammoths-died-on-remote-island/) |
| Lost people walk in circles without the sun | [Souman et al. 2009](https://pubmed.ncbi.nlm.nih.gov/19699093/) |
| As few as ten organisms can make you ill | [Colorado health department, on *Shigella*](https://cdphe.colorado.gov/dcphr/communicable-disease-manual/shigellosis) |
| Ötzi's equipment, and the embers in the birch box | [South Tyrol Museum of Archaeology](https://www.iceman.it/en/equipment/) |
| The arrowhead in his shoulder | [National Geographic](https://www.nationalgeographic.com/science/article/-iceman-bled-out-from-arrow-wound--x-ray-scan-reveals) |
| Thuban as the pole star | [Wikipedia](https://en.wikipedia.org/wiki/Thuban), and checked by the precession code in `src/stars.py` |
| Origin of the Indo-European languages | [Harvard Gazette](https://news.harvard.edu/gazette/story/2025/02/landmark-studies-track-source-of-indo-european-languages) |
| Measles did not exist yet | [Düx et al. 2020](https://pubmed.ncbi.nlm.nih.gov/32554594/) |
| No chickens yet | [Peters et al. 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9214543) |
| Everyone alive then is either nobody's ancestor or everybody's | [Rohde, Olson & Chang 2004](https://www.nature.com/articles/nature02842) |

The season chart for wild food is approximate. The figure of about 117 billion people ever born, the dates in the tower of inventions, the epidemic dates and the related words for "water" are commonly cited values that were not looked up again for this film. The ancestor grid is a small simulation written for the film (96 people, 40 generations), not the published model.

## Credits

- **Voice:** Qwen3-TTS, Apache 2.0. Synthetic.
- **Piano and recorder samples:** [FreePats](https://freepats.zenvoid.org/), CC0.
- **Night sky:** HYG star database; NASA/Goddard Scientific Visualization Studio, Deep Star Maps 2020; constellation lines from d3-celestial.
- **Maps and terrain:** Natural Earth; Mapzen terrain tiles.
- **Animal silhouettes:** [PhyloPic](https://www.phylopic.org/), mostly CC0. Cow by Ivan Iofrida, CC BY 4.0.
- **Typefaces:** Jost and Inter, SIL Open Font License.
