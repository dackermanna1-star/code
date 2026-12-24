# The Great Filter

A two-minute motion design film, 1920×1080 at 60 fps, drawn and scored entirely from code.
No footage, no samples, no stock.

## What happens

| Time | Scene |
| --- | --- |
| 0:00 | One star, then a zoom out through five powers of ten until it is a dot in the galaxy |
| 0:18 | One civilisation spreads across all of it in ten million years. Then the lights go out |
| 0:28 | "Where is everybody?" The question mark's dot is our own star |
| 0:34 | That dot stretches into a line, everything rains against it, and the title drops |
| 0:46 | Robin Hanson's nine steps, two seconds each, every one opening out of the last |
| 1:06 | The steps become walls, and a crowd of worlds flies through them until one is left |
| 1:28 | If the wall is behind us |
| 1:36 | If it is ahead |
| 1:44 | Why finding life on Mars would be terrible news |
| 1:52 | Silence, on the frame the film began with |

Two colours carry the story: marigold is always life, vermillion is always the Filter.

## Build it

Needs Node 20+, g++, ffmpeg, Python 3 with numpy and scipy, and a CPU with AVX-512.

```bash
npm install && npm run build
```
```bash
node src/events.js && python3 audio/score.py && bash src/master.sh audio
```
```bash
npm run render && bash src/master.sh full
```

To look at frames without rendering the film, make a contact sheet (output, start, end, step, columns, scale):

```bash
node src/sheet.js sheet.png 48 66 0.5 6 0.3
```

## How it works

- `src/film.js` is the edit: which scene owns which seconds. Every scene is a pure function of time, so any frame can be drawn alone and chunks render in parallel.
- `src/stage.js` holds the canvas, the particle queue and the type system. The variable font's width and weight are animated directly.
- `native/compositor.cc` works in linear-light float. It averages 4 to 8 sub-frames for real motion blur, then adds bloom, lens split, vignette and grain.
- `audio/score.py` synthesises the score at 120 BPM, the grid the picture is cut on. `src/events.js` exports the picture's event times so impacts match what is on screen.

## Facts and liberties

- **Fermi, 1950.** The lunchtime question is remembered in slightly different wordings by the people present.
- **The Great Filter** is Robin Hanson's argument, first posted in 1996. The nine steps follow his list, with shortened names.
- **100 billion stars** is the low end of the usual 100 to 400 billion range.
- **40 billion Earth-size worlds** is the upper estimate from Petigura, Howard and Marcy (2013), including red dwarfs. Later estimates vary widely.
- **Ten million years** is 100,000 light-years at 1% of light speed, with no stops.
- **The falling count of worlds at 1:08 is illustrative.** Nobody knows the real odds at any step.
- **Life on Mars as bad news** is Nick Bostrom's argument from "Where Are They?" (2008). It holds only if that life began independently of ours.

The typeface is Mona Sans, under the SIL Open Font License (`fonts/MonaSans-LICENSE.txt`).
