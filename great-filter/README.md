# The Great Filter

A two-minute motion design film, 1920×1080 at 60 fps. The picture is drawn entirely from code.
The sound is entirely real: a human narrator, a real band, and field recordings. Nothing in it
is synthesised or AI-generated.

## What happens

| Time | Scene |
| --- | --- |
| 0:00 | A match is struck, one star, one planet that says hello |
| 0:09 | A zoom out through five powers of ten. One civilisation spreads across the whole galaxy |
| 0:30 | The lights go out. Visitors so far: 0. "Where is everybody?" |
| 0:40 | The question mark's dot stretches into a line, everything rains against it, the title drops |
| 0:55 | Robin Hanson's nine steps, each one opening out of the last, ending in an explosion of life |
| 1:24 | The steps become walls, and a crowd of worlds flies through them until one is left |
| 1:37 | If the wall is behind us |
| 1:43 | If it is ahead |
| 1:53 | Another match. Then somebody blows it out |

Two colours carry the story: marigold is always life, vermillion is always the Filter.

## Sound and licences

- **Voice:** astrophysicist Paul M. Sutter, from episode 240 of *Ask a Spaceman*, released by 365 Days of Astronomy under CC BY-NC 4.0. The lines are selected and reordered; no words are altered and no endorsement is implied. `audio/narration.json` lists every cut with its time in the episode.
- **Music:** Holst's *The Planets*, played by The United States Air Force Heritage of America Band. Public domain.
- **Effects:** Freesound recordings (CC0 and CC BY 3.0) and NASA launch audio (public domain).

Every recording, author and link is in [`audio/CREDITS.md`](audio/CREDITS.md).

**The finished film is non-commercial**, because the voice is. To monetise it, get permission from Sutter or record the lines in `audio/narration.json` with another person; everything else allows commercial use.

## Build it

Needs Node 20+, g++, ffmpeg, Python 3 with numpy and scipy, and a CPU with AVX-512.

```bash
npm install && npm run build
```
```bash
node src/events.js && python3 audio/mix.py && bash src/master.sh audio
```
```bash
npm run render && bash src/master.sh full
```

To look at frames without rendering the film, make a contact sheet (output, start, end, step, columns, scale):

```bash
node src/sheet.js sheet.png 57 84 0.5 6 0.3
```

## How it works

- `src/film.js` is the edit: which scene owns which seconds. Every scene is a pure function of time, so any frame can be drawn alone and chunks render in parallel.
- `src/stage.js` holds the canvas, the particle queue and the type system. The variable font's width and weight are animated directly.
- `native/compositor.cc` works in linear-light float. It averages 4 to 8 sub-frames for real motion blur, then adds bloom, lens split, vignette and grain.
- The narration sets the timing. `src/events.js` exports the picture's event times so each sound lands on what is on screen.
- `audio/mix.py` is the sound edit. It only cuts, levels, equalises, pans, changes tape speed, and adds the echo of two real rooms (hand claps recorded in a stairwell and a railway tunnel). `audio/voice.py` lays out the narration, and `audio/pack.py` trimmed the original downloads to the excerpts in `audio/src`.

## Facts and liberties

- **Fermi, 1950.** The lunchtime question is remembered in slightly different wordings by the people present.
- **The Great Filter** is Robin Hanson's argument, first posted in 1996. The nine steps follow his list, with shortened names.
- **100 billion stars** is the low end of the usual 100 to 400 billion range.
- **Ten million years** is 100,000 light-years at 1% of light speed, with no stops.
- **The falling count of worlds at 1:27 is illustrative.** Nobody knows the real odds at any step.
- **"Roughly 10 billion years old"** is the narrator's figure. Estimates for the oldest parts of the Milky Way run to about 13 billion.

The typeface is Mona Sans, under the SIL Open Font License (`fonts/MonaSans-LICENSE.txt`).
