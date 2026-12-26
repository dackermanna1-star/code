# Credits

Everything third-party in this repository is CC0 1.0 (public domain) except planck.js (MIT) and the human motion below.

## Surfaces
Textures are built from [Poly Haven](https://polyhaven.com) scans (CC0) by `tools/build_textures.py`.

## Human motion
`tools/build_motion.py` averages, retargets and loops real motion capture; `tools/motion_list.py` names every take.

- Running, walking, jumping, crawling, getting up, waiting: *The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.* Free for research and commercial projects; the raw data may not be resold. BVH conversion by Bruce Hahne (cgspeed.com), no added restrictions, from the mirror https://archive.org/details/cmu-mocap-master.
- Slow, tired, limping, groping, crouched, backward and sideways walks, and some of the crowd: [100STYLE](https://doi.org/10.5281/zenodo.8127870) by Ian Mason, Sebastian Starke and Taku Komura, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: strides averaged, mirrored, looped and retargeted.
- The wild half of her run, the low crouch, pushing, swimming, idle and a few reactions: the [Quaternius](https://quaternius.com) Universal Animation Library (CC0), fetched through the mirror `J-Ponzo/gltf-universal-animation-library` at commit `e24c23cf2a1323488a3faa226ea7ea21f644b73e`.

The bodies, clothes and hair are modelled in `tools/build_character.py`.

## Physics
[planck.js](https://github.com/piqnt/planck.js) 1.5.1, MIT. Licence in `vendor/`.

## Sound
`tools/build_audio.py` cuts, filters and loops these recordings.

From the npm package `game-sound-effects` 0.2.6 (sounds CC0): [Kenney](https://kenney.nl) impact and RPG audio, [OpenGameArt](https://opengameart.org) authors, and Freesound authors through [FSD50K](https://zenodo.org/records/4060432).

From the npm package `com.mavrodiev.asset-library` 1.4.0, each a CC0 recording on Freesound:

| Recording | Author | Source |
|---|---|---|
| Bed/Bed-Room-Tone-Electrical-Buzz | Resaural | https://freesound.org/people/Resaural/sounds/626096/ |
| Bed/Bed-Room-Tone | Sheyvan | https://freesound.org/people/Sheyvan/sounds/570015/ |
| Bed/Bed-Storm-Rain-Thunder | FlatHill | https://freesound.org/people/FlatHill/sounds/237729/ |
| Bed/Bed-Stream | Nox_Sound | https://freesound.org/people/Nox_Sound/sounds/548373/ |
| Bed/Bed-Wind | keweldog | https://freesound.org/people/keweldog/sounds/181801/ |
| Details/Detail-Drip | Legnalegna55 | https://freesound.org/people/Legnalegna55/sounds/543649/ |
| Details/Detail-Neon-Hum | ftpalad | https://freesound.org/people/ftpalad/sounds/119910/ |
| Details/Detail-Tube-Buzz | Nox_Sound | https://freesound.org/people/Nox_Sound/sounds/553075/ |
| Details/Detail-Tube-Flicker | LudwigMueller | https://freesound.org/people/LudwigMueller/sounds/202612/ |
| Doors/Door-Creak-Short | JarredGibb | https://freesound.org/people/JarredGibb/sounds/219499/ |
| Doors/Door-Metal-Slam | Lunardrive | https://freesound.org/people/Lunardrive/sounds/48980/ |
| Doors/Door-Wood-Open-Close | amholma | https://freesound.org/people/amholma/sounds/344360/ |
| Impacts/Glass-Break-Bottle | dasebr | https://freesound.org/people/dasebr/sounds/212698/ |
| Impacts/Metal-Hit | Anthousai | https://freesound.org/people/Anthousai/sounds/406562/ |
| Impacts/Rubble-Debris-Crash | xkeril | https://freesound.org/people/xkeril/sounds/703247/ |
| Impacts/Thud-Heavy-Dirt | leonelmail | https://freesound.org/people/leonelmail/sounds/504626/ |
| Impacts/Wood-Crack | utsuru | https://freesound.org/people/utsuru/sounds/183450/ |
| Interior/Light-On-Hall-Heavy | TILIADESIGN | https://freesound.org/people/TILIADESIGN/sounds/486536/ |
| Interior/Light-Tube-Flicker-On | TemperMode | https://freesound.org/people/TemperMode/sounds/484157/ |
| Interior/Spark-Zap-Short | elliott.klein | https://freesound.org/people/elliott.klein/sounds/189630/ |
| Interior/Switch-Breaker-Heavy | kyles | https://freesound.org/people/kyles/sounds/451933/ |
| Mid/Mid-Rain-Indoor-Cabin-Roof | PhilllChabbb | https://freesound.org/people/PhilllChabbb/sounds/232731/ |
| Mid/Mid-Rain-Steady-Close | loopbasedmusic | https://freesound.org/people/loopbasedmusic/sounds/157487/ |
| Mid/Mid-Train-Rumble-Loop | ProductionNow | https://freesound.org/people/ProductionNow/sounds/455045/ |
| Mid/Mid-Ventilation-Hum | moai15 | https://freesound.org/people/moai15/sounds/336387/ |
| Moments/Bell-Tibetan-Bowl | dersinnsspace | https://freesound.org/people/dersinnsspace/sounds/421829/ |
| Moments/Boom-Low-Distant | NenadSimic | https://freesound.org/people/NenadSimic/sounds/149966/ |
| Moments/Riser-Cymbal-Swell | rubberduckie | https://freesound.org/people/rubberduckie/sounds/219836/ |
| Train/Train-Horn-Locomotive | kangaroovindaloo | https://freesound.org/people/kangaroovindaloo/sounds/278176/ |
| Train/Train-Pass-By-Close | felix.blume | https://freesound.org/people/felix.blume/sounds/237782/ |
| Weather/Thunder-Distant-Rumble | Kragnour | https://freesound.org/people/Kragnour/sounds/473864/ |
| Weather/Wind-Gust-Corridor | joseph.larralde | https://freesound.org/people/joseph.larralde/sounds/352421/ |
