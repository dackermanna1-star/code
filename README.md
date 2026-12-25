# CasinoCraft

A real casino for survival Minecraft: three machines you craft, place and play with coins and bills backed by gold.

| | |
|---|---|
| Minecraft | **1.21.11** |
| Fabric Loader | **0.19.2** or newer |
| Fabric API | required (built against 0.141.7+1.21.11) |
| Java | 21 |

Install the mod and Fabric API on the server **and** on every client.

![Slot machine](docs/slot-machine.png)
![Roulette](docs/roulette.png)
![Coin pusher](docs/coin-pusher.png)

## Money

| Item | Value | Crafting |
|---|---|---|
| Casino coin | $1 | 1 gold nugget → 1 coin, 1 gold ingot → 9 coins, 9 coins → 1 gold ingot |
| Bills | $5, $20, $100 | 5 coins → $5, 4 × $5 → $20, 5 × $20 → $100, and back again |

- **Insert:** right-click a machine with money in hand. Sneak and right-click to insert the whole stack. Or open the
  interface and click a coin or bill (shift-click for all of them).
- **Cash out:** click *Cash out*, or right-click the tray of the slot machine or roulette table. The machine ejects real
  coins and bills, which only you can pick up.
- Every machine keeps a separate balance for each player, and saves it with the world. If a machine is broken, running
  games are settled and everybody gets their credit back. Players who are offline receive it when they return.

## Machines

Right-click a machine with an empty hand to play. The camera glides in front of it, and you play on the machine itself.
`Esc` or the inventory key leaves.

### Slot machine (1 × 2 × 1 blocks)

Five reels, nine paylines, 1 to 100 coins per line.

- Pull the lever, press the button on the machine, or use *Spin*, `Space` or `Enter`. *Auto* keeps spinning.
- Three or more equal symbols from the left win. Two cherries do as well. *Pays* shows the paytable.
- **Wild** replaces everything but the crown. **Crowns** pay anywhere in the window.
- **Five crowns win the progressive jackpot.** All slot machines feed it. A total bet of $100 qualifies for the whole
  pot, smaller bets for a proportional share. The chance is 1 in 32,768 per spin.
- Returns 92.1 % of all bets, plus 1.5 % through the jackpot. Both figures come from playing every possible spin.

### Roulette table (3 × 1 × 2 blocks)

European wheel with a single zero. Up to eight players bet at the same table.

- Left-click the felt to place the selected chip, right-click to take a bet back, and scroll to change the chip.
- When everybody at the table has pressed *Spin*, the ball rolls. Otherwise a countdown gives the others time to bet.

| Bet | Pays |
|---|---|
| Single number | 35 to 1 |
| Dozen (1–12, 13–24, 25–36), column | 2 to 1 |
| Red/black, odd/even, 1–18/19–36 | 1 to 1 |

Every bet returns 97.3 % on average, as on a real European wheel.

### Coin pusher (2 × 2 × 2 blocks)

The server simulates every coin on the playfield: coins fall, stack, slide, and push each other over the edge.

- Aim with the mouse, `A`/`D` or the arrow keys. Click or press `Space` to drop a coin, and hold to keep dropping.
- You can also hold a coin against the glass: it falls in right there.
- What drops over the front edge lands in your tray. Click the tray or *Collect* to take it, or shift-click *Collect* to
  add the coins to your credit. Coins that slide off at the sides are lost.
- Rare prizes fall onto the playfield as well: gold tokens ($5), emeralds, diamonds, and the **crown token**, which wins
  the coin pusher jackpot.

### Recipes

| Slot machine | Roulette table | Coin pusher |
|---|---|---|
| gold ingot, redstone lamp, gold ingot | gold ingot, compass, gold ingot | gold ingot, redstone lamp, gold ingot |
| iron ingot, comparator, iron ingot | green wool, comparator, green wool | glass, piston, glass |
| iron ingot, hopper, iron ingot | planks, hopper, planks | iron ingot, hopper, iron ingot |

The recipes also appear in the recipe book, and everything is in the *CasinoCraft* creative tab.

## Commands

| Command | Who | |
|---|---|---|
| `/casino stats [player]` | everybody | money bet and won, biggest win, jackpots |
| `/casino jackpot` | everybody | current jackpots |
| `/casino jackpot set <slots\|coin_pusher> <amount>` | operators | changes a jackpot |
| `/casino reload` | operators | reads the server configuration again |

## Configuration

Both files are created on the first start. Values that make no sense are corrected; a file that cannot be read is left
alone and the defaults apply.

`config/casinocraft.json` (server, or the host of a single-player world):

| Setting | Default | |
|---|---|---|
| `general.maxCredit` | 100000 | most credit a player can load into one machine; winnings may exceed it |
| `general.announceJackpots` | true | tell the whole server about jackpots |
| `slots.lineBets` | 1, 2, 5, 10, 25, 50, 100 | selectable bets per line |
| `slots.jackpotSeed` | 2500 | the jackpot restarts at this value |
| `slots.jackpotContribution` | 0.015 | share of every bet that feeds the jackpot |
| `slots.jackpotFullBet` | 100 | total bet that qualifies for the whole jackpot |
| `roulette.chips` | 1, 5, 25, 100, 500 | values of the five chips |
| `roulette.maxBetPerSpot`, `maxTotalBet` | 1000, 5000 | table limits per player |
| `roulette.bettingSeconds` | 15 | countdown once somebody asks for a spin |
| `coinPusher.goldTokenValue` | 5 | value of a gold token |
| `coinPusher.goldTokenChance`, `emeraldChance`, `diamondChance`, `jackpotTokenChance` | 0.01, 0.0035, 0.0012, 0.0006 | chance per inserted coin |
| `coinPusher.jackpotSeed`, `jackpotContribution` | 50, 0.01 | jackpot of the coin pusher |

`config/casinocraft-client.json` (every player):

| Setting | Default | |
|---|---|---|
| `cinematicCamera` | true | move the camera in front of the machine |
| `leaveWhenHurt` | true | leave the machine when something attacks you |
| `ambienceVolume` | 1.0 | volume of reel, ball and motor sounds, 0 to 1 |

## Building

You need JDK 21. Gradle comes with the project.

```bash
./gradlew build
```

The finished mod is `build/libs/casinocraft-1.0.0+mc1.21.11.jar`. Put it into the `mods` folder together with
[Fabric API](https://modrinth.com/mod/fabric-api).

| Command | |
|---|---|
| `./gradlew runClient` | starts the game with the mod |
| `./gradlew test` | odds, payouts, physics and configuration |
| `./gradlew runGameTest` | all machines on a real server; also part of `build` |
| `./gradlew runClientGameTest` | plays every machine in a real client and saves screenshots in `build/run/clientGameTest/screenshots` |
| `./gradlew runProductionClientGameTest` | the same with the finished jar (needs `xvfb-run`) |

Set `CASINO_CLIENT_TEST` to any of `directions,slots,roulette,pusher` to run only a part of the client tests.

## Project layout

| Path | |
|---|---|
| `src/main/java/.../game` | odds, wheel and coin physics; plain Java without Minecraft, covered by unit tests |
| `src/main/java/.../block`, `menu`, `network` | machines, their accounts and rounds; the server decides and validates everything |
| `src/main/java/.../ledger` | jackpots, statistics and money waiting for offline players, saved with the world |
| `src/client` | rendering, interfaces, camera and looping sounds |
| `src/test`, `src/gametest` | unit tests, server tests and client tests |
| `tools/assets` | generator of all models, textures, sounds and data files |

Textures, models, sounds and data are generated, so change the scripts rather than the files. They need Python 3 with
Pillow and NumPy, and ffmpeg:

```bash
python3 tools/assets/generate.py
```

## License

[MIT](LICENSE)
