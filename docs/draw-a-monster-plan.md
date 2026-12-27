# Draw a Monster: master plan (rough draft)

You scribble a creature on a page. It swells into 3D, peels itself off the paper and walks away. How you drew it decides what it is.

## How it plays

1. Craft a **Monster Sketchbook** from a book, an ink sac and dyes.
2. Open it and draw. You get 16 inks, a few brush sizes, an eraser and undo.
3. Add a face with **eye** and **mouth** stamps.
4. Tear out the page and put it on the ground.
5. The drawing puffs up, pulls itself free and stands.
6. It lives in your world. Press a blank page against it to turn it back into a drawing you can keep, trade or release again.

## The drawing rules

These are the heart of the mod. A player should be able to work them out by experimenting.

| You draw | You get |
|---|---|
| Long legs | Fast, and can step up tall ledges |
| Short, thick legs | Slow, and hard to knock back |
| One leg | It hops |
| No legs | It slithers |
| Arms | Longer reach when it attacks |
| Wide, thin shapes high on the body | Wings |
| Big mouth | Stronger bite |
| Big body | More health, less speed |
| Spiky outline | Bad temper |
| Round outline | Friendly |
| No eyes | Blind, so it hunts by sound |
| Mostly red, blue or green ink | Fire, swimming or poison |

**Fairness rule:** every monster gets the same total amount of power, and the drawing only decides how it is shared out. Otherwise the best monster would always be a page filled with solid ink.

## How it works

```
drawing -> clean shape -> body parts -> 3D body -> stats and brain -> movement
```

**1. Drawing.** A 128 x 128 picture in 16 colors, which is 8 KB. Minecraft accepts up to 32 KB from a player in one message, so a drawing always fits in one.

**2. Clean shape.** Close small gaps in the lines, fill the inside of outlines, and drop stray specks. A sloppy outline and a solid blob should both work.

**3. Body parts.** Measure how thick the shape is at every point, then thin it down to a stick figure. The thickest area is the body and each branch is a limb. Limbs that reach the bottom are legs, wide thin ones up high are wings, the one with the eye is the head, and the one opposite the head is a tail.

**4. 3D body.** Puff the shape up so that thick areas become deep and thin areas stay thin. Build it from small cubes in the drawing's own colors, so it looks at home in Minecraft. Each limb is made of separate rigid pieces, like the game's own mobs, so nothing stretches or tears.

A side-view drawing has all its legs in one flat line, which would look like cardboard. Legs and arms are therefore pushed alternately to the left and right. You still get exactly the number you drew. Wings are the exception: one drawn wing becomes a pair. A button switches between side view and front view.

**5. Stats and brain.** Measurements from step 3 feed the rules table. Behavior uses Minecraft's normal mob system: wander, chase, flee, follow, attack.

**6. Movement.** The game's normal pathfinding moves the monster. The legs are animated by code to match: each foot stays planted until the body gets too far ahead, then steps. That works for any number of legs at any length, with no hand-made animations. Tails and necks trail behind.

### The decision that keeps it simple

The world saves **only the drawing**. The server and each player's game run the same code on it and get the same monster, so no 3D models are ever sent or stored. The rules version is saved with each drawing, so a later update won't change monsters people already made.

## Build order

Each stage ends with something you can see.

| Stage | What gets built | Done when |
|---|---|---|
| 0. Setup | Empty mod that loads | It appears in the mod list |
| 1. Shape lab | Steps 1 to 4, outside Minecraft | 30 test scribbles become 3D pictures |
| 2. It exists | A monster in the game, from a built-in drawing | It has a hitbox and survives a reload |
| 3. Sketchbook | The drawing screen, inks and stamps | You draw something and it stands there |
| **4. It walks** | Leg, hop and slither movement | **First version that is fun to play** |
| 5. It has a mind | Stats, temper, attacks, ink powers | Two drawings clearly behave differently |
| 6. Showtime | Climbing off the page, sounds, recapturing | You want to show someone |
| 7. Friends | Multiplayer, limits, speed | 50 monsters run smoothly on a server |

**Stage 1 is the make-or-break test.** If at least 25 of the 30 scribbles don't come out as recognizable creatures, the approach changes before any more is built on it.

## What could go wrong

| Risk | Plan |
|---|---|
| Messy drawings get misread | Stamps mark the face, so only limbs are guessed. The sketchbook shows a live preview with parts labeled, before you commit. |
| Walking looks silly | Some silliness is the charm. Sliding feet are not, so feet stay planted. |
| Too many cubes slows the game | Cap the cubes per monster, merge flat areas, simplify distant ones, and share one model between identical drawings. |
| A Minecraft update breaks the visuals | Use the standard mob drawing system and no custom shaders. |
| People draw rude things on servers | Record who drew each monster. Admins can remove them, set a limit per player, or turn drawing off. |

## Technical base

Checked on 27 December 2026.

- Minecraft Java Edition 26.4.1, the current release, with Fabric Loader 0.20.1 and Fabric API 0.170.1+26.4.1
- Java 25, Gradle 9.9.4, Fabric Loom 1.20
- Confirmed in the 26.4.1 game code: custom mob shapes (`submitCustomGeometry`), per-monster hitboxes (`getDefaultDimensions`), saving (`addAdditionalSaveData`), and the 32,767-byte player message limit

Code is split in two:

- **`core`**: steps 2 to 5 as plain Java that knows nothing about Minecraft, so it can be tested in seconds
- **`mod`**: the sketchbook, the mob, drawing it on screen, and networking

## Who tests what

- **Claude, in the cloud:** all shape code, pictures of the results, and automatic tests on a real Minecraft server with no screen.
- **You, on your PC:** how it looks in the game, how it feels, and how fast it runs.

## Left out of the first version

Breeding, riding, monsters larger than about 6 blocks, drawing items or buildings, Bedrock Edition, and AI-made drawings.

## Choices still open

Each has a default, so none of them blocks the start.

1. **Look:** small cubes (default) or smooth clay.
2. **Loyalty:** friendly monsters follow whoever drew them (default), or every monster is wild and must be tamed.
3. **Death:** it drops a crumpled page that can be repaired (default), or it is gone for good.
