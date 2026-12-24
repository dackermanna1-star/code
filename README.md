# Outer Peel

A first-person, dimension-hopping exploration game that runs in the browser. You start in your missing aunt's garage, pick up the Peeler, dial one of thirty worlds, and peel open a doorway you can see and walk through. Each world hides one glowing pip. Bring back all thirty.

## Play

There is nothing to build. You need Node only to serve the files:

```bash
node tools/serve.mjs
```

Then open the address it prints. It needs a browser with WebGL 2 (current Chrome, Edge, Firefox or Safari).

| | Keyboard and mouse | Gamepad | Touch |
|---|---|---|---|
| Walk, look | WASD, mouse | Sticks | Left stick, drag on the right |
| Run | Shift | Left stick click or LB | Push the stick to its edge |
| Jump | Space | A | Jump |
| Peel a doorway | Click or G | RT | Peel |
| Turn the dial | Wheel, or Z and C | D-pad left, right | Arrows |
| Use, talk | E | X | Use |
| Peel home | Q | Y | Set the dial to H |
| Close the doorway | Right click or X | LT | |
| Map and settings | Tab | Start | Map |

Progress saves in the browser. "Start over" in the map clears it. If the game runs slowly, "Detail" is in the same place; on Automatic it lowers the resolution by itself.

## The worlds

0 Persimmon Court (home), 1 Pattyfornia, 2 The Duchy of Plop, 3 Upholstria, 4 Molar Heights, 5 Stopwatch Square, 6 Commuter Belt, 7 Rolled-Up Estates, 8 Fishbowl Plaza, 9 Bureau of Everything, 10 Sporehaven, 11 Vexel Nine, 12 Fridge Door, 13 Trenchcoat City, 14 Linoleum Republic, 15 Boogie Caldera, 16 Peeper Orchard, 17 Choir Quarry, 18 Lost Sock Nebula, 19 Gutsburg, 20 Checkmate County, 21 null_world, 22 The Stairwell, 23 Doorlands, 24 Squeak Savanna, 25 Everything Mart, 26 Purl Highlands, 27 Nimbus Acres, 28 Mount Visage, 29 Wet Sky, 30 Almost Home.

## For a class

Outer Peel is an original game. It shares a genre and a flat TV-cartoon look with shows like *Rick and Morty*, and none of its characters, gadgets or places. That makes it something to compare against. Some starting points:

- **Infinite versions of you.** World 30 is full of near-miss copies of the player. What does the game say makes one of them "real"? How does the show answer?
- **Absurdism.** The Bureau of Everything (9), Mount Visage (28) and Doorlands (23) run on rules nobody can justify. Who in each world minds?
- **Suburbia as a joke.** Compare Persimmon Court with Rolled-Up Estates (7). What had to change for the ordinary street to look strange?
- **Missing genius.** Aunt Mags is present only through notes until the end. How does that differ from a genius who is always in the room?

World 2 is toilet humour and world 19 is a tour of someone's insides, both cartoonish.

## How it is made

Plain JavaScript modules, no bundler. All geometry, textures, sound and music are generated in code.

| Path | What it holds |
|---|---|
| `src/main.js` | Game loop, input, menus, saving |
| `src/gl.js`, `src/shaders.js` | Materials, shadows, ink outlines, post-processing |
| `src/portal.js`, `src/peeler.js` | The doorway and the device |
| `src/physics.js` | Player movement and collision, including rotating gravity |
| `src/dim.js`, `src/kit.js`, `src/props.js` | World container, crowds, modelling tools, shared props |
| `src/audio.js` | Synthesised sound and music |
| `src/worlds/` | The garage and the thirty worlds, five to a file |
| `tools/` | Local server, tests, thumbnail renderer |

The tests need [Playwright](https://playwright.dev). `npm test` builds every world and triggers every interaction, `npm run test:play` plays the opening with real key presses, and `npm run test:peel` checks that doorways are always walkable. `tools/reach.mjs` and `tools/bot.mjs` check that pips can be reached.

## Licences

[three.js](https://threejs.org) (MIT) is in `vendor/`. The fonts in `fonts/` are Shrikhand, Familjen Grotesk and Gochi Hand (SIL Open Font License 1.1).
