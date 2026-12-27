# Where Space Exists

A Fabric mod for Minecraft 1.21.11 that lets you fly from the ground of your own Overworld into space without a loading
screen, a teleport or a second dimension. The planet below you is your world: the same mountains, coasts and biomes that
the world's seed generates, wrapped around a sphere that grows rounder the higher you go.

## Install

You need Minecraft 1.21.11, Fabric Loader 0.19.2 or newer, and Fabric API 0.141.7+1.21.11 or newer for 1.21.11.

1. Build the jar with `./gradlew build` (Java 21). It appears at `build/libs/where-space-exists-0.1.0.jar`.
2. Put it in your `mods` folder next to Fabric API.
3. On a multiplayer server, install it on the server too. The server is what knows the terrain.

## Going up

- **Creative flight:** hold jump. You speed up as you rise: about a minute and a quarter to y = 1,000, where the sky
  is black, and two minutes to y = 3,000.
- **Elytra and rockets:** near the ground they behave as in vanilla. Above the thick air there is little drag, so you coast.
- **Falling:** gravity weakens with height, and you come down on the spot below you. Bring something to land with.

| Height (y) | What happens |
| --- | --- |
| up to 480 | Real chunks near you, the planet everywhere beyond them |
| 480 to 820 | Real chunks dissolve into the planet beneath you |
| about 1,000 | The sky is black and the horizon is clearly curved. Chunks stop loading |
| 3,000 and up | Orbit: day side, night side, dusk line, storms seen from above |

## How it works

- **Terrain:** the server evaluates the world generator's own noise for whole tiles at once and sends compact heightmaps.
  No chunks are generated for this. Places you have visited this session also show what was built there.
- **Rendering:** seven nested rings of terrain, each twice as coarse as the one inside, so the cost stays about the same
  at any height. The planet gives way, per 16-block section, only to what the game is drawing in that same frame.
- **Sky:** light scattering through a real-scale atmosphere, computed into a small table each frame. The same table
  colours the haze, so land fades into exactly the sky behind it.
- **macOS:** everything stays within OpenGL 4.1.

## Known limits

- Shader packs (Iris) replace the pipeline this mod draws with and are not supported.
- Works with Sodium 0.8.15. Other Sodium versions are untested.
- Other mods that draw distant terrain or replace the sky will conflict.
- Builds are remembered from space only until you leave the world. After that, the generator's terrain shows until you
  visit again.
- Caves, structures and modded world generators without vanilla-style noise do not appear in distant terrain.

## Development

`./gradlew runClient` starts the game. The automated flight in `src/gametest` flies a real client and takes pictures:

```bash
ASCENT_SHOTS="ground:3000:110:-150:20,edge:4000:1000:-60:25,orbit:3500:3000:-60:35" ./gradlew runClientGameTest
```

Each shot is `name:time of day:y:yaw:pitch`. Steps such as `fly:930:1060` and `reentry:1150` fly with real controls instead. Pictures land in `build/run/clientGameTest/screenshots`. To fly the finished
jar next to another mod, use `./gradlew runProductionClientGameTest -PextraMods=/path/to/mod.jar`.
