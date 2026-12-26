# Kinetic lyric video engine

Turns a song into a 1080p60 lyric video. Every frame is drawn in code: variable-width type with
warpable outlines, about 20 scenes, and a WebGL pass for lens, print and tape damage.

| Path | What it does |
| --- | --- |
| `engine/core.js` | Palette, easing, type layout, warping and perspective |
| `engine/props.js` | The kid, the truck, the cookout photo, teeth, webbing, speakers |
| `engine/scenes.js` | One function per scene |
| `engine/post.js` | Bloom, chromatic split, zoom blur, VHS, halftone, shockwaves |
| `engine/main.js` | Timeline and transitions |
| `tools/analyse.py` | Kicks, snares and energy curves from separated stems |
| `tools/align.py` | Snaps a rough transcript to the vocal, word by word |
| `tools/cues.json` | Which scene plays on which line |
| `render.mjs` | Stills or the full video |

Song audio, transcripts and renders stay out of git (`song/`, `out/`).

```bash
node render.mjs still 12.6,42,118 out/stills
```

```bash
node render.mjs video out/video.mp4 60 4 path/to/song.wav
```
