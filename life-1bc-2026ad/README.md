# Life, 1 BC to 2026 AD

A 30-second 3D film: one olive tree that sprouts in 1 BC, and the 2,026 years that happen around it.
`life-1bc-2026ad.mp4` is 1920x1080, 30 fps, 900 frames, stereo.

## The film

| Time | Year | What happens |
|---|---|---|
| 0.0 | 1 BC | A seedling opens at dawn; the camera pulls back to a temple |
| 4.0 | 476 | Centuries pass in two seconds and the temple falls (rigid-body simulation) |
| 6.0 | 1066 | A castle rises out of the snow |
| 8.5 | 1348 | The Black Death; the population counter runs backwards |
| 10.5 | 1492 | Ships cross a simulated ocean at sunset |
| 13.5 | 1851 | A steam locomotive, straight at the lens |
| 16.0 | 1925 | Electric light |
| 18.5 | 1945 | Blackout and searchlights |
| 20.0 | 1969 | Launch, then the Moon |
| 24.0 | 2026 | The city builds itself on the beat |
| 27.0 | 2026 | The same night from orbit, with lines of light leaving Crete |
| 28.5 | now | A new seedling beside the old trunk |

## The counter

"People alive" uses published estimates, eased between dates to fit the edit. Everything before about 1950 is a scholarly
estimate and sources disagree, sometimes by tens of millions. For AD 1 to 1900 it follows the Biraben column in the
[US Census Bureau table of historical estimates](https://www.census.gov/data/tables/time-series/demo/international-programs/historical-est-worldpop.html)
(443 million in 1340, 374 million in 1400), and after that the UN figures
([overview](https://en.wikipedia.org/wiki/Estimates_of_historical_world_population),
[2026 value, about 8.3 billion](https://statisticstimes.com/demographics/world-population.php)).

Olive trees this old are plausible: the [olive tree of Vouves](https://en.wikipedia.org/wiki/Olive_tree_of_Vouves) in Crete is put at 2,000 years or more, though its exact age is unproven.

The sets are imagined composites, not reconstructions of real places. The rocket and lander are simplified models based on Saturn V and Apollo.

## How it is made

* `src/s_*.py`: one scene per shot, built entirely from code in Blender (as a Python module) and path traced with Cycles on the CPU
* `src/comp.py`, `src/fx.py`: smoke, fire, embers, snow, spray, searchlights, fireworks, sun flare, bloom, grade and lettering, added with the render's depth
* `src/audio.py`: the score and all sound effects. Orchestral parts are played from a MIDI score by the FluidR3 GM soundfont; the rest is synthesised
* `src/render.py`, `src/work.sh`, `src/finish.sh`: resumable render queue, compositing and encode

The 3D layer is rendered at 1440x810 and enlarged; effects, light and lettering are drawn at 1920x1080.
The video stored here is encoded at 12.5 Mbit/s to stay under GitHub's file size limit; `finish.sh` makes a larger, higher-bitrate one.

To rebuild: `./setup.sh`, then `cd src`, `./work.sh 1440 810` (start it twice to use two processes), `../env/bin/python audio.py`, `./finish.sh parts 0 899` and `./finish.sh join 899 ../life-1bc-2026ad.mp4`. The render took about three and a half hours on four CPU cores.

## Credits

* Models, skies and surface textures: [Poly Haven](https://polyhaven.com) (CC0)
* Building facades: [ambientCG](https://ambientcg.com) (CC0)
* Earth imagery: example textures from [three-globe](https://github.com/vasturiano/three-globe) (MIT package)
* Typefaces: Cinzel Decorative, Uncial Antiqua, Almendra, Playfair Display, Ultra, Big Shoulders Display, Saira Stencil One, Orbitron, Unbounded, Inter Tight, via [Fontsource](https://fontsource.org)
* Soundfont: FluidR3 GM (MIT)
