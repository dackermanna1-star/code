# Chronos: a first-person journey through 1.4 billion years

A 3 min 7 s film (1920×1080, 24 fps, stereo sound made for headphones), built in Blender 4.5 (Cycles) with a custom compositor.
Everything you see is seen through the traveller's own eyes; every jump starts on the watch, which shows the chosen year and place first.

| Time | Chapter |
|---|---|
| 0:00 | The watch: 2026 New York → tries Kyoto 1603 and Giza → **Florida, 3000 BC: reconstruction from evidence.** The Everglades were young: peat began to form at different sites between about 7,000 and 4,500 years ago, while the sea was still rising. Sawgrass marsh, sloughs and tree islands are in the record. The giant Ice Age mammals had been gone for thousands of years. I found no dated cypress pollen for exactly this time, so the cypress stand follows today's Corkscrew-type swamps. The exact spot, weather and animals in view are invented.
Sources: [two phases of Everglades peat formation](https://zendy.io/title/10.1002/2014jg002806), [flooding of south Florida's coast](https://pmc.ncbi.nlm.nih.gov/articles/PMC6642092), [Shark River pollen record](https://pmc.ncbi.nlm.nih.gov/articles/PMC5345865), [Corkscrew Swamp](https://www.osti.gov/biblio/6077612-holocene-sedimentation-corkscrew-swamp-collier-co-model-origin-evolution-present-wetland-dominated-regime-south-florida), [tree islands and drought](https://www.usgs.gov/publications/native-americans-regional-drought-and-tree-island-evolution-florida-everglades)

**South Africa, 400 Ma: reconstruction from fossils, with gaps.** Southern Africa lay on the edge of Gondwana. Two plate models put it at about 62° and 67–71° south. Land plants were ankle-high and leafless; the sea held trilobites such as *Burmeisteria*. There were no trees, grass, flowers, birds or land vertebrates, so the soundtrack has only wind and water. Colours of the animals and plants, and the exact coastline, are guesses. *Prototaxites* is left out because I found no South African record.
Sources: [an Early Devonian flora from South Africa](https://www.nature.com/articles/s41598-021-90180-z), [Bokkeveld Group](https://wikipedia.com/wiki/Bokkeveld_Group), [Bokkeveld trilobites, a revision](https://archive.org/download/biostor-109763/biostor-109763.pdf), [setting and cold-water fauna of the Bokkeveld Group](https://www.vliz.be/imisdocs/publications/ocrd/253901.pdf), [GPlates Web Service](https://gws.gplates.org)

**Earth, +1 billion years: speculation inside scientific limits.** The Sun will be roughly 10 % brighter. Models place the loss of the oceans around or after this time, and an atmosphere rich in oxygen is expected to last 1.08 ± 0.14 billion years more. The film shows a late stage of drying: shrinking brine, salt, oxidised rock, no plants or animals, and no invented civilisation. The pink tint assumes salt-loving microbes still survive. Landforms are invented.
Sources: [future of Earth](https://en.wikipedia.com/wiki/Future_of_Earth), [brightening Sun (NASA)](https://astrobiology.nasa.gov/news/under-the-bright-lights-of-an-aging-sun/), [runaway greenhouse timing](https://www.sciencedaily.com/releases/2013/12/131216142310.htm), [lifespan of the oxygenated atmosphere](https://link.springer.com/article/10.1038/s41561-021-00693-5), [how long plants can last](https://arxiv.org/pdf/2605.22404)

**Brooklyn, 4250 AD: speculation anchored to data.** IPCC AR6 gives 2–6 m of sea-level rise over about 2,000 years for 2 °C of warming; the water here stands 5 m higher. Terrain comes from real elevation data, and the bridge towers stand at their true position, bearing and [span of 486.3 m](https://structurae.net/en/structures/brooklyn-bridge). That the towers survive, and every new building, boat and planting, is imagined from technology that already exists.
Sources: [IPCC AR6 chapter 9](https://www.ipcc.ch/report/ar6/wg1/downloads/report/IPCC_AR6_WGI_Chapter_09.pdf), [figure 9.30](https://www.ipcc.ch/report/ar6/wg1/figures/chapter-9/figure-9-30/)

**Iceland, 20,000 BC: reconstruction from evidence.** At the Last Glacial Maximum ice covered nearly all of Iceland out towards the shelf edge, with only high ridges standing clear. The mountain is the real Vestrahorn massif from elevation data. The ice level around it (330 m) is my assumption.
Sources: [growth and decay of the Iceland Ice Sheet](https://cp.copernicus.org/articles/22/825/2026/), [volcano and glacier interaction at Katla](https://link.springer.com/article/10.1007/s00445-025-01912-2), [Eurasian and Icelandic ice sheets](https://storre.stir.ac.uk/bitstream/1893/25102/1/PATTON_etal_ESR2017_AcceptedMS_LoRes.pdf)

**The watch and the five passages** are fiction. The coastlines on its globe are real for the dialled age (Natural Earth; GPlates, MERDITH2021 model).

## How it is made

1. `scene_*.py`, `watch.py`: Blender scenes. Cycles renders about 100 high-quality keyframe plates with depth, plus the watch and gloves.
2. `comp/`: a C++/Python compositor rebuilds every one of the 4,488 frames from those plates and adds water, wind, mist, animals, the interface, motion blur and the passages (`fx.py`). `film.py` is the master.
3. `sound/`: every sound has a direction and distance, and is heard through a head that turns with the picture.

`fetch_assets.py` downloads the textures, skies and models. `queue.sh` renders plates; `comp/film.py work` builds the film in two-second pieces; `sound/scenes.py all` and `sound/mix.py` make the soundtrack. Set `CHRONOS_WORK` for the shell scripts; the Python files hold the same work folder in a constant near the top.

## Credits

- Alligator: ["短吻鱷"](https://sketchfab.com/3d-models/cc6164c3692b46e2aa16d4e58844225e) by mark.energy, CC BY 4.0, re-posed and re-shaded. Wood stork: noe-3d.at, CC0.
- Textures, skies, plants and rocks: [Poly Haven](https://polyhaven.com), CC0. Hand base mesh: Blender Human Base Meshes, CC0.
- Elevation: AWS Terrain Tiles (USGS, SRTM and others). Coastlines: Natural Earth (public domain), GPlates Web Service.
- Typeface: Inter, SIL Open Font License.
- Field recordings: U.S. National Park Service, Yellowstone sound library (public domain): singing lake ice, sandhill crane, red-winged blackbird, mud pots, fumaroles.
- Field recordings: [Freesound](https://freesound.org), all CC0, by sound number: 635818, 633817, 804503, 527844, 524688, 614299, 654444, 772321, 156414, 759918, 454092, 414762, 613571, 737896, 735401, 271008, 413334, 537854, 717880, 528569, 713963, 874974, 608957, 438683, 489646, 548384, 556002, 611277, 637977, 504965.
