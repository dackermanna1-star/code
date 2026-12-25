# Three narrated films

| Film | About | Length |
|---|---|---|
| **3000 BC** (`src/`, `audio/`) | You are dropped into 3000 BC, alone, with no way back: your first hour, first day and, if you're lucky, first week | about 15 and a half minutes |
| **Everyone's Gone** (`films/gone/`) | You are the last person alive | about 14 minutes |
| **The Fourth Direction** (`films/fourth/`) | Somebody has been watching from a direction we can't point to | about 9 and a half minutes |

They are inspired by the calm, minimal style of LEMMiNO's documentaries. They are not made by or connected to LEMMiNO, and they use none of their voice, footage, music or branding.

**The narrator is not a real person.** The voice is AI-generated (Qwen3-TTS), designed from a written description, and the end credits say so.

Everything on screen is drawn by the Python code here, and the score and sound design are synthesised by it too. Each film's own folder has a README with its sources.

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

These commands build 3000 BC. For another film, set `FILM=gone` or `FILM=fourth` first and use `films/<name>/score.py`; its files go to `build/<name>/`.

`ffmpeg` must be installed. The render resumes where it stopped if interrupted; delete `build/v_1080p30/` after changing a scene.

| Where | What |
|---|---|
| `src/narration.py`, `films/*/narration.py` | the scripts, line by line |
| `films/*/mood.py` | how each passage should be read |
| `src/film.py` | picks the film from `FILM` |
| `audio/timeline.json` | when each word is spoken; every scene takes its timing from this |
| `src/sc1_open.py` to `src/sc7_end.py` | the scenes, in order |
| `src/engine.py`, `world.py`, `geo.py`, `stars.py`, `icons.py` | drawing, landscapes, maps, night sky, icons |
| `src/synth.py`, `src/compose.py`, `score.py` | instruments and ambience, shared music tools, then each film's score |
| `src/kit.py`, `src/dog.py` | the modern world (street, rooms, cars, city lights) and an animated dog |
| `films/fourth/dims.py` | four-dimensional shapes and the slices they leave in our space |
| `tools/record.py`, `tools/mood.py` | records the narration passage by passage, with a mood note for each |
| `tools/people/` | builds the human figures (`build.py`: bodies and clothes, `pack.py`: walks and gestures) into `assets/body/`; `src/body.py` poses and draws them |
| `tools/record_clone.py`, `tools/one_take.py` | the shorts' narrator: records the whole script in one read, then only trims the ends and sets the level |
| `src/shorts.py` | what the upright shorts share: captions, sea, globe, spacecraft |
| `tools/voice.py`, `tools/mix.py`, `tools/srt.py` | narration edit, final mix, subtitles |

## Where the facts in 3000 BC come from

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

The season chart for wild food is approximate. Dates in the tower of inventions are rounded, and some are debated (the first alphabet is put anywhere from about 1900 to 1550 BC). The dates for coins, iron, printing, steam and electric light are commonly cited values that were not looked up again for this film.

Also checked: [about 117 billion people ever born](https://www.prb.org/articles/how-many-people-have-ever-lived-on-earth/) (an estimate); [the Milky Way casting shadows under a fully dark sky](https://skyandtelescope.org/astronomy-resources/light-pollution-and-astronomy-the-bortle-dark-sky-scale/); [the temperature needed for friction fire](https://www.discovermagazine.com/the-sciences/lighting-a-fire-using-friction-requires-an-understanding-of-some-physics) (340 to 430 °C); [paper leaving China in about the 3rd century](https://www.ebsco.com/research-starters/technology/papermaking-spreads-korea-japan-and-central-asia); [gunpowder in the 9th century](https://en.wikipedia.org/wiki/History_of_gunpowder); [epidemic dates](https://www.worldhistory.org/article/1528/plague-in-the-ancient--medieval-world/); and [the words related to "water"](https://en.wikipedia.org/wiki/Indo-European_vocabulary).

The ancestor grid is a small simulation written for the film (96 people, 40 generations), not the published model.

## Credits

- **Voices:** Qwen3-TTS, Apache 2.0. Synthetic. The shorts' second narrator is made from `assets/voice/narrator2.wav`, itself an AI voice designed from a written description, not a recording of a person.
- **Piano and recorder samples:** [FreePats](https://freepats.zenvoid.org/), CC0.
- **Night sky:** HYG star database; NASA/Goddard Scientific Visualization Studio, Deep Star Maps 2020; constellation lines from d3-celestial.
- **Maps and terrain:** Natural Earth; Mapzen terrain tiles.
- **Human figures:** body shape from the [MakeHuman](http://www.makehumancommunity.org/) base mesh (CC0), as packaged in Naver Labs' [anny](https://pypi.org/project/anny/). Clothes, hair and shoes are generated in `tools/people/build.py`. How they walk and stand is motion capture: the data used in this project was obtained from [mocap.cs.cmu.edu](http://mocap.cs.cmu.edu/). The database was created with funding from NSF EIA-0196217.
- **Animal silhouettes:** [PhyloPic](https://www.phylopic.org/), mostly CC0. Cow by Ivan Iofrida, CC BY 4.0.
- **Typefaces:** Jost and Inter, SIL Open Font License.

## Shorts

**The Loneliest Place on Earth** (`films/nemo/`) is an upright, 58-second video about Point Nemo, with captions built into the picture. Render it with `FILM=nemo python src/render.py --h 1920`. The narrator is an AI-generated voice. The distances (1,670 miles to the nearest land, about 250 miles up to the Space Station) are drawn to scale on the curved Earth; the wrecks, the splashes and the Station's fall are illustrations.

**The Loudest Sound in History** (`films/loudest/`) is about Krakatoa, 1883. Render it with `FILM=loudest python src/render.py --h 1920`. The narrator is an AI-generated voice, recorded in one read and left as he read it.

- **Real:** the sound was heard on Rodrigues, about 3,000 miles away, some four hours later, and reported by its chief of police as the distant roar of heavy guns; over half of one ship's crew, 40 miles away, had their eardrums shattered; the words in the logbook are its captain's; a pressure gauge 100 miles away recorded the equivalent of over 172 decibels, against roughly 150 next to a jet engine; the pressure wave circled the Earth at least three times; at least 36,417 people died, most of them in the tsunamis; over 70% of the island disappeared; Anak Krakatau, "Child of Krakatoa", appeared in 1927 and still erupts.
- **Dramatised:** telling it as "you", looking for a ship, and all the drawings. The island's outline before and after is a simplified sketch.
- **Sources:** [Nautilus](https://nautil.us/the-sound-so-loud-that-it-circled-the-earth-four-times-2-236014/), [Discover](https://www.discovermagazine.com/environment/the-loudest-sound-ever-heard), [Guinness World Records](https://www.guinnessworldrecords.com/world-records/74129-farthest-distance-from-which-a-volcanic-eruption-has-been-heard), [NOAA](https://www.ncei.noaa.gov/news/day-historic-krakatau-eruption-1883), [Wikipedia](https://en.wikipedia.org/wiki/1883_eruption_of_Krakatoa).
