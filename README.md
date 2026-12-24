# Camphor Avenue

A first-person walk through a photorealistic Los Angeles suburb. The whole thing is one HTML file: no server, no
downloads, no plug-ins. Open `dist/la-suburb.html` in a current desktop browser and press **Start walking**.

You have no body, no goal and no score. You walk along two blocks of Camphor Avenue, with W 68th Street crossing in between, and look at things:
Spanish, craftsman, ranch, post-war and modern houses on the straight block, a 1980s stucco tract around the bend,
jacarandas and palms, cracked asphalt, parked cars, bins, hoses, newspapers and leaves. The weather is yours to choose:
clear, overcast, drizzle, rain, thunderstorm, or the hour after the rain. Now and then a car comes by. And any parked car is
yours to take: walk up to it, press **F** and drive.

And everything can be broken. Six tools, from a sledgehammer to a demolition charge, take apart houses, fences, cars, trees and
street furniture, down to the studs in the walls and the chairs in the kitchen. What falls stays where it fell.

## Controls

| Input | Action |
| --- | --- |
| W A S D or arrow keys | walk |
| Mouse | look around |
| Shift | jog |
| F | get in the car next to you |
| 1 to 6, wheel | sledgehammer, shotgun, launcher, demolition charge, fire bottle, extinguisher; 0 puts them away |
| Click or E | use the tool |
| G or right click | set off the charges |
| R | next weather |
| Esc | settings: time of day, rebuild the neighborhood, weather, traffic, haze, picture quality, field of view, sound |
| H | hide all text |
| P | save a photo |
| M | sound on or off |

Behind the wheel:

| Input | Action |
| --- | --- |
| W | gas |
| S | brake; keep holding it at a standstill to reverse |
| A D | steer |
| Shift | full throttle |
| Space | handbrake |
| X Z | gear up, gear down |
| Q E | turn signals |
| G | hazard lights |
| L | headlights |
| N | wipers |
| B | horn |
| T | radio: next station, or off |
| C | dome light |
| V | view from outside |
| I | engine on or off |
| Mouse | look around the cabin |
| F | get out (once you have stopped) |

A game controller works too: the sticks walk and look, the shoulder buttons change tools, the right trigger uses them, B sets off
the charges, and Y gets you in and out. In the seat, triggers are gas and brake, the left
stick steers, A is the handbrake, B the horn, the shoulder buttons shift, and the D-pad works signals and lights.

On a phone or tablet the left thumb walks and the right thumb looks around; tools are along the top edge, with a large button to
use them. In a car the left thumb steers, gas and brake are
on the right, and the most used switches are along the top edge.

## What it needs

A browser with WebGL 2 (Chrome, Edge, Firefox or Safari) and hardware acceleration turned on. A dedicated graphics card
is recommended for High and Ultra. On Auto the page picks a starting quality from the name of the graphics card and
then keeps adjusting resolution and effects to stay close to 60 frames per second.

Add `?q=low`, `medium`, `high` or `ultra` to the address to force a quality, `?t=18.5` to start at a given hour, and
`?weather=clear`, `overcast`, `drizzle`, `rain`, `storm` or `after` to choose the weather.

## How it works

Everything is drawn by a renderer written for this scene (`src/render`, `src/shaders`), without an engine:

- **Light**: physically based sky and sun, four shadow cascades with soft penumbrae, and bounce light from rays marched
  through a voxel model of the neighborhood into an irradiance volume. Reflections combine screen-space rays with
  reflection probes along the street. This is ray tracing in shaders, not hardware ray tracing, which browsers do not offer.
- **Picture**: deferred shading, contact shadows and ambient occlusion, temporal anti-aliasing, bloom, haze with light
  shafts, automatic white balance and exposure, and a photographic grade.
- **Weather**: a low cloud deck replaces the sun with soft grey light. A depth map drawn along the falling rain decides what
  gets wet, so porches and the ground under cars stay dry. Wet surfaces darken and turn glossy, water collects in the low
  parts of the road, runs along the gutters and is ringed by drops, and beads sit on paint and glass. Rain takes its light
  from the sky, street lamps and lightning. Clouds come before the rain, and puddles outlast it.
- **Sound**: synthesized while you walk. Rain is built from single drops, separately for asphalt, leaves, roofs, car bodies and
  gutters, and changes under a porch or a tree. Thunder arrives as late as its distance demands. If your system asks for
  reduced motion, lightning is only a faint glow.
- **Traffic**: every moving car is simulated (`src/drive`): engine, torque converter, automatic gearbox, four sprung wheels
  and tyres that slip. Its driver keeps a distance, slows for the bend, takes turns at the four-way stop, signals, pulls
  over to drop somebody off, stops for you, waits, honks, and finally drives around you. Low beams have a cut-off and cast
  shadows. In the wet, tyres throw up spray and wipers run. Engine notes are computed firing by firing, with Doppler shift
  and echoes from the road and the houses.
- **Driving**: your car runs on the same simulation as the traffic: torque curves per engine, a slipping converter, gears that
  shift under load, weight that moves onto the front wheels when you brake, tyres that let go when you ask too much of them,
  longer stopping distances in the wet, soft lawns, curbs you feel. You can hit things: posts and walls stop you, parked cars
  get shoved. Traffic sees you, brakes for you and honks.
- **Cabins**: every one of the 22 car types has its own interior, built to fit inside its body when you walk up to it:
  dashboard, seats, door cards, headliner, pedals, a wheel that turns. Speedometer, tachometer, fuel, clock, warning lamps and
  the map screen are live. The three mirrors are real reflections. Rain runs down the windshield until the wipers clear it.
  The radio has four stations; their music is composed on the fly.
- **Destruction**: nothing is a prepared animation (`src/destroy`). A house sleeps as one cheap model until something hits it or is
  about to; then it is replaced by what it is made of: studs, plates, joists, rafters, sheathing, stucco, drywall, glass, tiles,
  a brick chimney, cabinets, beds, a refrigerator. Two to three thousand pieces are held by up to fifteen thousand joints, each with
  its own strength. A solver follows the loads down to the foundation; take away enough studs and the wall above creaks, sags
  and gives way. Pieces break by material: timber splinters along the grain, glass shatters from the point of impact, stucco and
  drywall crack and crumble, brick and concrete split into blocks. Every break is computed anew.
- **Blasts**: pressure and duration follow measured curves for explosives. The front travels at its real speed, is weakened by
  walls in its way, breaks windows far off, throws what is loose, and digs a crater in soil, asphalt or concrete.
- **Fire and smoke**: heat spreads from piece to piece by contact, by flames rising and by radiation. Wood chars and loses strength until
  it fails; rain, the extinguisher and a broken hydrant put it out. Smoke, dust and heat live in a fluid simulation on the
  graphics card that knows the walls: it fills rooms, pours out of windows, drifts with the wind and casts shadows.
- **Vehicles in pieces**: panels dent where they were hit, doors, hoods and bumpers come loose, glass breaks, tires go flat,
  engines die and catch fire, and a fire that reaches the tank sets it off. This holds for parked cars, for traffic and for the one you are driving.
- **Keeping up**: only what moves is simulated in full. Small fragments follow simpler rules, settled rubble costs nothing but its
  drawing, and a governor lowers the number of loose bodies when the processor falls behind. When a whole street lies in pieces, the oldest
  small debris out of reach is cleared away. A broken house
  keeps its geometry on the graphics card and gives back the copy in main memory once it is left alone. Broken rooms are lit anew, so
  daylight enters through a missing wall.
- **Speed**: GPU instancing, three detail levels per object with dithered transitions, occlusion culling against the
  previous depth buffer, streaming of light volumes and probes over many frames, texture compression on the graphics
  card, and adaptive resolution.
- **World**: the street, terrain, houses, fences, trees, shrubs and lawns are generated when the page opens (`src/world`)
  from rules and hand-placed layouts. Cars and yard objects are converted 3D models; surfaces and leaves come from scans.

## Build

```bash
npm install
```

```bash
npm run build
```

This bundles `src/` and `assets/` into `dist/la-suburb.html`. The converted assets are part of the repository. The scripts
that made them from the original downloads are in `tools/assets`; `tools/assets/rig.mjs` finds the wheels, lamps, windows and
steering wheels of the car models and writes `src/drive/rig.json`.

## Credits

**Cars**, from Sketchfab, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), converted, recolored and simplified:

- By Daniel Zhabotinsky: ['07 Generic Coupe](https://sketchfab.com/3d-models/22abe5284d4c4b55920b8462eb24a8c1), [80s Generic USA Station wagon](https://sketchfab.com/3d-models/aa0becb6e854422596cac6b21bf79787), [60s Classic American SUV](https://sketchfab.com/3d-models/22015d1863d6455aa31cfd738b972c50), [80s Generic midsize sedan](https://sketchfab.com/3d-models/e2678da920cc4be68dbc193727919ffb), [88 American Sedan](https://sketchfab.com/3d-models/8509a7f82665442592627940b7a1cfab), [American Muscle '71](https://sketchfab.com/3d-models/955edc733c6d44fabc0ad7c246a15896), [City Compact '95](https://sketchfab.com/3d-models/122a22d210234596ad23623588d0d166), [Generic 90s light pickup](https://sketchfab.com/3d-models/6c48c94be8974dc7a5932f697c0ba68f), [Generic SUV](https://sketchfab.com/3d-models/2866efdfa943484391ef8313768e074d), [Generic sedan 2010](https://sketchfab.com/3d-models/7fd6e15785fa4aa9bfd6e31eb7c97ba6), [High performance truck](https://sketchfab.com/3d-models/91c3814711da49ceb39d8011a7d8f3eb), [Japanese sedan '86](https://sketchfab.com/3d-models/5c17c582ef9549798f694b660feea42a), [Modern Hatchback](https://sketchfab.com/3d-models/055ff8a21b8d4d279debca089e2fafcd), [Old Chevy van](https://sketchfab.com/3d-models/09d718c9cf72401b8534d265a06a803f)
- By Comrade1280: [Generic passenger car pack](https://sketchfab.com/3d-models/20f9af9b8a404d5cb022ac6fe87f21f5)

**Surfaces, leaves and yard objects**: scans from [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com), both CC0.

**Rigid-body physics**: [Rapier](https://rapier.rs) by Dimforge, Apache License 2.0.

**Lettering**: [Overpass](https://github.com/RedHatOfficial/Overpass) by The Overpass Project Authors, [SIL Open Font License 1.1](src/app/fonts/OFL.txt).

Street names, house numbers, license plates and signs are invented.
