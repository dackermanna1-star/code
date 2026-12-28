# BLACK NOON

A 2:44 cinematic 3D anime action short, made entirely in code: Blender (Cycles) for the picture, numpy for the
simulation, compositing, score and sound design.

> TOKYO, 23:47. At midnight the sun came back.

`BLACK_NOON.mp4` — 1920×800, 24 fps, stereo.

## The character

**Kuzuha** is an original character designed for this film. He does not use the look, name, powers or scenes of any
existing anime character. His power is the *sun's shadow*:

| Power | On screen |
|---|---|
| **The Shade** | a black dial-shadow and thin amber dome; whatever it covers simply stops (bullets, missiles) |
| **Black moons** | voids that hang in the sky and drag tanks, helicopters, jets and towers into orbit |
| **Corona** | a crown of white-gold plasma that throws whole formations apart |
| **The Hand** | the sundial's hand: a black, gold-edged blade from his fingertips to the horizon |
| **Black Noon** | a black sun rises at midnight and the city becomes the face of a sundial |

## Structure

| Time | Shots | |
|---|---|---|
| 0:00 | 01–06 | the quiet city, the eyes, the dive, the impact |
| 0:23 | 07–15 | police line, frozen bullets, armour, shell barrage, the first black moon, a tower falls |
| 1:02 | 16–24 | jets, cockpit lock, frozen missiles returned, blink in front of the canopy, moons, corona |
| 1:40 | 25–28 | the Hand, the avenue run, the lattice tower, Tokyo in chains of shockwaves |
| 2:01 | 29–35 | he rises, black sun, the dial, stillness, Japan from orbit, last look, title |

## Source (`src/`)

| File | What it does |
|---|---|
| `core.py` | small shader-node language, mesh helpers, render settings |
| `city.py` | procedural Tokyo: facades, signs, streets, expressway, lattice tower, sky and black sun |
| `build_hero.py`, `hero.py` | character build; runtime posing, skinning, walk cycle, hair and coat simulation |
| `models.py` | jet, cockpit, tank, helicopter, police car, missile |
| `fx_sim.py`, `fx_mask.py`, `fx.py` | smoke/fire solver, flipbooks, debris, building collapse, trails, every power |
| `stage.py`, `shots_a.py`, `shots_b.py` | camera, timing and direction for all 35 shots |
| `render.py`, `farm.py` | render one shot / the whole film (resumable) |
| `comp.py` | depth-based motion blur and focus, lensing, shock rings, bloom, light rays, HUD, titles, grade |
| `events.py`, `audio.py` | picture-accurate event list; synthesised score, sound design and mix |
| `assemble.py` | composite, join, two-pass encode, mux |
| `qa.py` | checks frames for flicker and faults, and the finished film for black, frozen or silent stretches |

Rebuild (Python 3.13 with `bpy`, `numba`, `scipy`, `opencv-python-headless`, `OpenEXR`, `pillow`; set `BN_WORK` and
`BN_ASSETS` to your own folders):

```bash
python src/build_hero.py && python src/fx_sim.py air:1 air:5 ground:2 ground:6 dust:3 plume:4 && python src/fx_mask.py
```
```bash
python src/farm.py && python src/events.py && python src/audio.py stem drums tonal sfx && python src/audio.py mix && python src/assemble.py
```

## Credits for source material

All CC0 / public domain: Blender Studio *Human Base Meshes* (body the character was built on), ambientCG textures
(Asphalt026C, Concrete034, Fabric030, Metal032, Rock030), Natural Earth (coastlines and city locations for the orbit
shot). Music and sound are fully synthesised; no samples.
