# Crumple Zone

Soft-body cars for Minecraft. Every car is a lattice of a few hundred masses joined by a couple of thousand steel
beams, simulated 2000 times a second. Nothing is scripted: panels bend where they are hit, bumpers and doors tear off
and keep rolling, glass cracks and shatters, wheels fold under and leave without you.

![Two cars meeting head-on](docs/crash.jpg)

**Minecraft 1.21.11 · Fabric Loader 0.19.2 or newer · Fabric API · Java 21**

## Installing

Put `crumplezone-1.0.0.jar` and [Fabric API](https://modrinth.com/mod/fabric-api) for 1.21.11 in the `mods` folder.
On a server, the server and every player need both.

## The garage

![All six cars](docs/garage.jpg)

| Car | What it is |
| --- | --- |
| Meridian | Sensible four-door saloon |
| Stiletto GT | Low, wide, rear-driven, keen to swap ends |
| Pip | Tiny hatchback |
| Packmule | Pickup that climbs what others go around |
| Breadbox | Tall van with six seats |
| Goliath | Monster truck |

They are in the *Crumple Zone* creative tab, and craftable from two tyre stacks, a piston, glass panes and iron (see
the recipe book). Dye a car item like leather armour, or use dye on a parked car.

Right-click a car to get in; two to six people fit, depending on the car. Sneak and right-click a door, bonnet or boot
to open it. A water bucket puts out a burning engine.

## Driving

| Key | |
| --- | --- |
| W / S | Throttle / brake, then reverse |
| A / D | Steer |
| Space | Handbrake |
| Shift | Get out |
| F5 | Cockpit or chase camera |
| H | Horn |
| G / J | Headlights / hazard lights |
| R | Flip upright |
| Y | Start or stop the engine |
| M, then X / Z | Manual gearbox, then shift up / down |
| N | Driving aids (ABS, traction and stability control) on or off |
| V | Change seat |
| K | Show the beams, coloured by strain |

All of them can be changed under *Controls → Crumple Zone*.

![In the cockpit](docs/cockpit.jpg)

## What happens when it goes wrong

- Deformation is permanent and saved with the world. A bent car drives like one: it pulls to a side, the wheels rub,
  and a holed radiator boils the engine dry.
- Cars smash through wood, glass and other light blocks, and lose to stone. Weak blocks fly off as debris.
- Fuel leaks catch fire. Fires reach the tank.
- Cars collide with each other, with mobs and with players. People inside feel hard crashes too.
- Cars float for a while, then flood.
- Surfaces matter: asphalt, dirt, grass, sand, snow and ice all grip differently.
- One-block steps in natural ground are treated as slopes, so you can drive across country.

![Boom](docs/explosion.jpg)

## Tools and blocks

- **Panel Beater's Wrench**: use it on a car to repair it, sneak and use it to pack the car up as an item (or to
  clear a loose part).
- **Hand Winch**: grab a car or a part and drag it around; sneak and use to throw it.
- **Asphalt** (block, slab, marked), **concrete barriers**, **tyre stacks** and **traffic cones**.

## Commands

For operators. They act on the nearest car.

| Command | |
| --- | --- |
| `/crumplezone track` | Build a proving ground: road, cones, jump, walls |
| `/crumplezone spawn <car> [km/h]` | Spawn a car, already moving if you like |
| `/crumplezone launch <km/h>` | Kick it forwards |
| `/crumplezone slowmo <0.02-1>` | Slow vehicles down to watch the metal move |
| `/crumplezone repair`, `explode` | |
| `/crumplezone clear debris`, `clear all` | Tidy up |
| `/crumplezone stats` | Bodies being simulated and time per tick |

A good first five minutes: `/crumplezone track`, `/crumplezone slowmo 0.15`, then
`/crumplezone spawn meridian 100` facing a wall.

## Settings

`config/crumplezone.json` is written on first start. It controls block breaking (`breakBlocks`, `blockStrength`,
`blockDropChance`, `flyingDebris`), damage to people, explosions, cross-country smoothing, how many bodies are
simulated and how long debris stays. `milesPerHour` changes the speedometer.

## Building

```bash
./gradlew build
```

The jar ends up in `build/libs`. This also runs the physics tests, which crash cars without starting the game.

```bash
./gradlew runClientGameTest
```

plays `src/gametest/resources/scenes.txt` in a real client. Set `CRUMPLE_SCRIPT` to play another script.

`tools/` holds the Python scripts that generate the textures, sounds and repetitive JSON.
