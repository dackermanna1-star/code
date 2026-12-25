# ArcadeCraft

Fully playable arcade machines for Minecraft Java Edition. Craft them, place them, walk up and play: the
games run on the machines themselves, in the world, for everyone nearby to see.

![Five arcade machines and the plush prizes](docs/arcade.png)

| Component     | Version          |
|---------------|------------------|
| Minecraft     | 1.21.11          |
| Fabric Loader | 0.19.2 or newer  |
| Fabric API    | 0.141.7+1.21.11  |
| Java          | 21               |

Every version is pinned in `gradle.properties`.

## Machines

**Claw Machine.** Steer the claw over a pile of real prizes, drop it, and grab. Prizes are physical: they
stack, roll, get pushed aside and can slip out of a poor grip. Move the mouse to lean around the glass and
judge depth. Won prizes fall through the chute and pop out as items. Owners stock it by hand,
or leave it to the configured prize pool.

**Arcade Cabinet.** Four games, each with Classic, Turbo and Time Attack modes and its own leaderboard:

- *Void Raiders*: hold off descending waves from behind crumbling cover.
- *Brick Blaster*: ore bricks, falling power-ups and chain-reacting TNT.
- *Creeper Crawl*: eat, grow, and don't bite yourself.
- *Minecart Dash*: jump and duck through an endless mine.

**Whack-a-Mole.** The mallet follows your mouse. Golden moles pay extra, helmets take two hits, and creepers
should be left alone. Moles get faster over the 60 seconds, and hit streaks raise the multiplier up to x5.

**Basketball Arcade.** Hold to charge, release at the mark. Five balls with real physics bounce off rim,
board and each other; the hoop starts swaying after 15 seconds, and the last 15 pay extra.

**Ticket Redemption Machine.** Games print paper tickets. Feed them into the machine to fill your account and
swap them for prizes, from cookies to the Golden Creeper Plush.

## Playing

Use (right-click) a machine to step up to it. `Esc` steps away; a game in progress then ends with the points
scored so far.

| Machine      | Controls                                                                             |
|--------------|--------------------------------------------------------------------------------------|
| Claw Machine | `WASD` or arrows move, mouse leans, `Space` drops the claw and, on the way down, grabs |
| Cabinet      | `A`/`D` pick a game, `W`/`S` pick a mode, `Space` starts; the screen shows each game's keys |
| Whack-a-Mole | Mouse aims, click or `Space` swings                                                    |
| Basketball   | Mouse aims, hold click or `Space` to charge, release to throw, right-click puts the ball back |

Movement, jump and sneak follow your own key bindings. While someone plays, others can watch the game live
and take over once the machine is free.

### Owning a machine

Whoever places a machine owns it. **Sneak + use with an empty hand** (or holding tickets or tokens) opens the operator
panel, where the owner (or a server operator) sets difficulty and price, empties the coin box, reads the
statistics and, on claw machines, arranges the prizes. With a price set, each game costs that many Arcade
Tokens. Creative players play for free.

### Recipes

All recipes unlock in the recipe book.

| Result                     | Ingredients                                                                                    |
|----------------------------|------------------------------------------------------------------------------------------------|
| 4 Arcade Tokens            | copper ingot, gold nugget (shapeless)                                                          |
| 2 Arcade Circuits          | 4 copper ingots (corners), 4 redstone (edges), lapis lazuli (centre)                           |
| Arcade Cabinet             | planks, glass pane, planks / lever, circuit, any button / planks, iron ingot, planks           |
| Claw Machine               | iron ingot, tripwire hook, iron ingot / glass, circuit, glass / iron ingot, any wool, iron ingot |
| Whack-a-Mole               | leather, circuit, leather / 3 dirt / planks, iron ingot, planks                                |
| Basketball Arcade          | iron ingot, iron bars, iron ingot / string, circuit, string / 3 planks                         |
| Ticket Redemption Machine  | gold ingot, glass, gold ingot / chest, circuit, chest / 3 planks                               |

## Installing

1. Install Fabric Loader 0.19.2 for Minecraft 1.21.11.
2. Put Fabric API `0.141.7+1.21.11` and `arcadecraft-1.0.0+1.21.11.jar` into the `mods` folder.
3. For multiplayer, the server and every player need both mods.

## Building

You need a Java 21 JDK and an internet connection for the first build. Gradle comes with the project.

```bash
./gradlew build
```

The mod is written to `build/libs/arcadecraft-1.0.0+1.21.11.jar`. On Windows use `gradlew.bat build`. To start a
development client:

```bash
./gradlew runClient
```

### Tests

| Command                         | What it checks                                                                         |
|---------------------------------|----------------------------------------------------------------------------------------|
| `./gradlew test`                | Game rules, physics and the network encoding, without Minecraft                        |
| `./gradlew runGameTest`         | Placement, drops, payment, input checks, prizes and saving on a real server (~35 s)    |
| `./gradlew runClientGameTest`   | A real client plays every machine with keys and mouse, then joins a dedicated server   |

`build` runs the first two. The client test needs a display (on a headless Linux machine, prefix it with
`xvfb-run`) and takes several minutes, because the games run at their real speed. Add
`-Pscenarios=claw,hoops` to run only some of `gallery`, `void_raiders`, `brick_blaster`, `creeper_crawl`,
`minecart_dash`, `claw`, `whack`, `hoops`, `menus` and `multiplayer`. Screenshots end up in
`build/run/clientGameTest/screenshots`. The in-game tests start servers with the
[Minecraft EULA](https://aka.ms/MinecraftEULA) accepted (`eula = true` in `build.gradle`).

## Configuration

`config/arcadecraft.json` is created on first start and is read by the server. Apply edits with
`/arcadecraft reload`; a file with a syntax error is reported and left untouched.

| Setting                          | Default     | Meaning                                                              |
|----------------------------------|-------------|----------------------------------------------------------------------|
| `general.defaultDifficulty`      | `normal`    | Difficulty of newly placed machines: `easy`, `normal`, `hard`, `expert` |
| `general.defaultPrice`           | `0`         | Tokens per game on newly placed machines (0 to 16, 0 is free)        |
| `general.ticketMultiplier`       | `1.0`       | Scales all ticket payouts                                            |
| `general.maxTicketsPerGame`      | `64`        | Cap per game, before the record bonus                                |
| `general.recordBonusTickets`     | `10`        | Extra tickets for a new number-one score                             |
| `general.scorePerTicket`         | per game    | Points needed for one ticket on normal difficulty                    |
| `general.attractSounds`          | `true`      | Idle machines play a jingle now and then                             |
| `claw.holdChance`                | 0.95 to 0.33 | Chance that a perfectly centred grab holds, per difficulty          |
| `claw.guaranteedWinAfterLosses`  | `6`         | A player's grab cannot slip after this many losses in a row (0 = off) |
| `claw.autoRestock`               | `true`      | Refill empty claw machines from the prize pool                       |
| `claw.restockDelaySeconds`       | `5`         | Wait before refilling                                                |
| `claw.prizesPerRestock`          | `14`        | Prizes per refill (1 to 14)                                          |
| `claw.prizePool`                 | see file    | `item`, `count` and `weight` of possible prizes                      |
| `redemption.prizes`              | see file    | `item`, `count` and ticket `cost` of each offer                      |

Items from other mods work in both prize lists.

### Commands

| Command                                                 | Permission    | Effect                          |
|---------------------------------------------------------|---------------|---------------------------------|
| `/arcadecraft scores`                                   | everyone      | Lists the current records       |
| `/arcadecraft tickets`                                  | everyone      | Shows your ticket account       |
| `/arcadecraft reload`                                   | game master   | Reloads the configuration       |
| `/arcadecraft scores reset [board]`                     | game master   | Clears one or all leaderboards  |
| `/arcadecraft tickets add\|set <player> <amount>`       | game master   | Changes a ticket account        |

## How it works

Every game is a deterministic simulation in `dev.arcadecraft.sim` that runs at 60 frames per second and knows
nothing about Minecraft. The player's client runs it for instant response and streams the *inputs* to the
server. The server replays them in its own copy and is the only one to decide scores, tickets and prizes, so a
modified client cannot report a made-up score; it also rejects input that arrives faster than real time or from
anyone but the seated player. Spectators receive the same inputs and see the same game. Whether the claw's grip
holds is decided on the server the moment it closes.

High scores and ticket accounts are stored with the world. Machine settings, coin boxes, prizes and unfinished
ticket payouts are stored with the machine.

| Path                                   | Content                                                              |
|----------------------------------------|----------------------------------------------------------------------|
| `src/main/java/.../sim`                | Game rules, physics, pixel canvas; the four cabinet games in `cabinet` |
| `src/main/java/.../block`, `machine`   | Multi-block machines, block entities, sessions                       |
| `src/main/java/.../network`            | Packets and their server-side checks                                 |
| `src/main/java/.../config`, `data`     | Configuration, leaderboards and ticket accounts                      |
| `src/client/java/.../render`, `display` | Animated parts and the live screens                                 |
| `src/client/java/.../screen`, `camera` | Player input, interfaces, camera                                     |
| `src/test`, `src/gametest`             | Unit tests and in-game tests                                         |
| `tools`                                | Generators for models, textures, sounds and data files               |

All models, textures and sounds are original and generated by the scripts in `tools`. The results are checked
in, so building does not need Python. To change them, install `numpy`, `pillow` and `ffmpeg` and run:

```bash
python3 tools/generate_models.py
```

```bash
python3 tools/generate_sounds.py
```

```bash
python3 tools/generate_data.py
```

## License

[MIT](LICENSE)
