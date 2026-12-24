# Times Square, 11 PM

A first-person walk through Times Square-42 Street station late at night. People are heading home: waiting, reading, leaning out to look for headlights, standing about with friends, asleep on a bench. You are one of them. Everything is real, walkable geometry that runs in a browser.

## Run it

The page loads its data with `fetch`, so it needs a web server rather than a double-click on the file. From this folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000> in Chrome, Edge, Firefox or Safari. About 60 MB is loaded once. Headphones help a lot.

| | |
|---|---|
| Look | mouse (drag, if the page is embedded somewhere that blocks pointer capture) |
| Walk | WASD or arrows, Shift to hurry |
| Look closer | right mouse button or Z |
| Lean in | click or E, when the small dot appears |
| Crouch | C |
| Mute | M |
| Pause | Esc |

Step aboard any train while its doors are open. It runs out through the tunnel and brings you back.

## What is there

- **7 Av line**: uptown and downtown island platforms, four tracks. The 1 uses the outer tracks (R62A cars), the 2 the inner ones (R142 cars).
- **Mezzanine** above it, with the fare line, exit gate, customer service booth, fare machines and the 42 Street stair up to a closed street gate.
- **Lower mezzanine** and the 41 Street passage below it.
- **Flushing line**: the 7 platform at the bottom, both tracks (R188 cars).

Dimensions follow published figures where they exist (51 ft cars, three doors a side, 5 ft between the steel columns along the tracks, 15 ft between the green ones). The real complex has been rebuilt many times and is far larger. This is the core of it, simplified, not a survey.

## The people

Forty different people, each with their own body, face, height, clothes and way of walking, and around a hundred and twenty in the station at once, riders included. With that many, faces repeat; a repeat wears the same clothes, usually in other colours. They come down from the street, tap through the turnstiles, pick a spot on the platform, wait, stand aside for others getting off, board, find a seat or a pole, ride away and get off somewhere else.

- **Movement** is motion capture: about 32,400 captured poses of real people walking, waiting, turning round, sitting down, getting up and talking. A motion matcher picks the walk that best continues the current stride, and each person's walking rhythm comes from the capture, not from a set speed. Standing and sitting are long, quiet takes; people change posture every half minute or more and shift their weight in between. Every change is blended with springs, so nothing snaps. Feet lock to the floor and to stair treads, and hands reach real things: a phone, a cup, a pole, a cart handle.
- **Waiting** looks like waiting: people lean back on columns, put a hand in a pocket, fold their arms, check a phone and put it away, take a call, look down the track, or do nothing at all.
- **Getting about**: routes are planned over the whole station, stairs keep right, and people steer round each other and round you by looking a couple of seconds ahead.
- **Attention**: eyes and heads go to whoever is talking, an arriving train, the countdown clock, or you, if you stand too close or stare.
- **Passing the time**: phones, coffee, newspapers, shopping bags that swing, cases that roll, hands in pockets, a yawn, a cough, a look down the tunnel.
- Some people have nowhere else to be tonight. They are part of the station, and they are drawn with the same care as everyone else.

People are only added or removed where you cannot see it happen. `?empty` gives you the station to yourself.

## Performance

Lighting is baked, so the cost per frame is mostly one large fragment shader. Rendering resolution adapts to aim for 60 fps, within a 2.1 megapixel budget. The target is an Apple M1; it has not been measured on one yet, only on a software renderer. Useful switches, added to the address:

| | |
|---|---|
| `?mp=1.3` | lower pixel budget, for a warm laptop |
| `?refl=0.3` | cheaper floor reflections (`0` turns them off) |
| `?msaa=2` | lighter anti-aliasing |
| `?low` | half-size textures |

## How it is built

`tools/` holds the whole asset pipeline. The game itself needs none of it.

1. `textures.py`, `signs.js`, `decals.py`: scanned surfaces, sign and poster artwork, stains and graffiti.
2. `station.py`, `unique.py`, `train.py`: every wall, column, stair, sign, bench, rail and car, as geometry in metres.
3. `bake.py`: global illumination in Blender Cycles, path traced into lightmaps. Separate layers hold the fixed lights, the failing fluorescents and the light spilling from a train at each platform, so arrivals relight the station.
4. `lmpost.py`, `export.py`, `dyn.py`, `audio.py`, `manifest.py`: denoise, pack and write `assets/`.
5. `roster.py`, `human.py`, `garments.py`, `people.py`, `things.py`, `mocap.py`, `pack_people.py`, `credits.py`: who is in the station, their bodies, clothes, belongings and captured movement.

`js/` is the runtime, on three.js: `world` (loading, collision), `shaders` and `render` (materials, reflection probes, planar floor reflections, haze, exposure), `trains`, `player`, `props`, `audio`, and for the people `motion` (motion matching), `people` (skinning, foot and hand placement, faces), `routes`, `crowd` (behaviour), `hands` and `things`.

See [CREDITS.md](CREDITS.md) for sources.
