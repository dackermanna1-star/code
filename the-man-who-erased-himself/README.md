# The Man Who Erased Himself

A documentary about the man known as Peter Bergmann, who spent four days in Sligo, Ireland, in June 2009, and whose name is still not known.
15 minutes 49 seconds, 1920 × 1080, 24 fps. English narration, English subtitles (inside the file, and as `the-man-who-erased-himself.en.srt`).

The film is `the-man-who-erased-himself-1080p.mp4`, compressed to fit the repository. `src/build.sh` makes the full-quality master.

**If you recognise him:** Sligo Garda Station +353 71 915 7000, Garda Confidential Line 1800 666 111.

## What is known, and from where

| In the film | Source |
|---|---|
| Derry bus station on Friday 12 June; the four o’clock bus; the full guest house; the hotel at 18:52, three nights in cash, no identification; the name and the address that does not exist | [R. Boland, *The Irish Times*, 15 June 2019](https://www.irishtimes.com/life-style/people/2019/06/15/the-unsolved-mystery-of-peter-bergmann-1.3923308/); [Garda appeal, October 2021](https://www.garda.ie/en/about-us/our-departments/office-of-corporate-communications/press-releases/2021/october/renewed-appeal-unidentified-body-discovered-in-county-sligo-16th-june-2009.html) |
| At least thirteen walks with a full purple bag, returning with it empty; “Not once does it show anywhere where he may have disposed of that property”; “possibly a passport” | Boland 2019, quoting the detectives |
| The post office: a camera on the inner letter boxes only, a copy that failed, an original that was gone | Boland 2019 |
| The taxi to Rosses Point on Sunday, and straight back | Boland 2019 |
| Monday: 13:06, the doorway, three bags and then two, the cappuccino, the torn papers, “He looked like a man that was on business” | Boland 2019 |
| As many as sixteen people saw him that evening; the last at ten to midnight | Boland 2019; Garda appeal 2021 |
| The clothes, what was in the pockets, what was missing | Boland 2019; [Locate International](https://locate.international/appeals/sligo-man/); [Solve the Case](https://www.solvethecase.org/case/2009-47/peter-bergmann) |
| No sign of drowning; heart failure, old heart attacks, one kidney, prostate cancer that had spread, “weeks”; no medicine in his blood | Boland 2019; [*The Irish Times*, 12 June 2021](https://www.irishtimes.com/life-and-style/people/a-lonely-sligo-death-still-shrouded-in-mystery-1.4589709) |
| No match for the photograph, fingerprints or DNA; buried 18 September 2009, six people present | Boland 2019; Garda appeal 2021 |
| Still unidentified; the DNA profile is held in Sligo | [*The Irish Times*, 14 August 2023](https://www.irishtimes.com/ireland/2023/08/14/peter-bergmann-renewed-appeal-over-man-found-dead-on-sligo-beach-14-years-ago/) |

**Where the accounts disagree.** Eight stamps or ten: the film says so. The bus on Monday left at 14:20 or 14:40: the film says “a little after two”.

**What the film does not say.** It does not say who he was, that he meant to die, or that there were letters. Where the narrator guesses, he says that he is guessing. The witnesses are not named.

## What is reconstructed

- There is no archive footage in the film. Everything that looks like a security camera is a 3D reconstruction, marked as one on screen; its camera names and its frames are ours, its times follow the reports where a time was reported.
- The man has no face here, on purpose. The figure is a generic model, not a likeness.
- The town and the shape of the bay come from OpenStreetMap, the hills and mountains from elevation data. The routes of his walks are not known: the lines on the map show only that he went out and came back.
- The contents of the bags are marked “imagined”. The newspaper with his obituary is marked “not a real report”. The kitchen, the letter and the drawer are marked “imagined”.
- The registration card, the handwriting, the stamps, the dental chart, the fingerprints and the room keys are drawn for the film. The fingerprints and the chart belong to nobody.
- The light on the last evening is computed for Rosses Point on 15 and 16 June 2009: sunset at about 22:05, and the sun never more than about twelve degrees below the horizon.

## How it is made

| File | What it does |
|---|---|
| `script.txt` | the narration, with its pauses |
| `src/times.py`, `src/align.py`, `src/subs.py` | when every word is spoken; the subtitles |
| `src/stage.py`, `src/ink.py`, `src/base.py` | a small 3D renderer with sun, sky, shadows, fog and depth of field; type and line drawing |
| `src/coast.py` | the coastline of Sligo Bay, for the drive to Rosses Point |
| `src/sets.py`, `src/act0.py` … `src/act7.py`, `src/film.py` | the places, and the shots, each one anchored to a spoken word |
| `src/instruments.py`, `src/sound.py` | the score and the sounds |
| `src/build.sh` | times, stems, picture, master, web version |

The theme is whole at the start. As he gets rid of his things it loses its notes, one after the other, until only the accompaniment is left at the grave. In the last part, the notes come back.

## Credits

- Narration: a synthetic voice, “A2”, made with [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) (Apache 2.0) from the narrator pack in this repository, as its README prescribes: one voice file and one set of settings for the whole film, no change of speed or pitch, no added reverb. One line (passage 62) was flagged for its pitch and recorded again. Its accent check uses a model from [Vox-Profile](https://huggingface.co/tiantiaf/wavlm-large-narrow-accent) whose licence is for non-commercial use.
- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL
- Elevation: AWS Terrain Tiles (Mapzen; see its [attribution list](https://github.com/tilezen/joerd/blob/master/docs/attribution.md))
- Figures: [MakeHuman](http://www.makehumancommunity.org) (CC0)
- Piano: Upright Piano KW, [FreePats](https://freepats.zenvoid.org) (CC0). Cello: [University of Iowa Electronic Music Studios](https://theremin.music.uiowa.edu/MIS.html)
- Type: Hanken Grotesk, Newsreader, IBM Plex Mono, Nothing You Could Do (SIL Open Font License), Homemade Apple (Apache 2.0)
