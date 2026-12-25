# Alice

A Fabric mod for Minecraft 1.21.11 that adds one companion, Alice, with her own 3D model, an animated face,
a memory and opinions. She speaks in text, expressions and body language. There is no audio dialogue.

## Install

You need Minecraft 1.21.11, Fabric Loader 0.19.2 or newer, Java 21 and
[Fabric API](https://modrinth.com/mod/fabric-api) for 1.21.11.

Build the jar, then copy `build/libs/alice-companion-1.0.0.jar` and Fabric API into your `mods` folder:

```bash
./gradlew build
```

In multiplayer the server and every player need the mod. There is one Alice per world.

## Playing

Alice walks up to the first player a few seconds after the world starts.

| What | How |
| --- | --- |
| Talk | Look at her and right-click, or press **G** when she is near (Options → Controls → Alice) |
| Answer | Click an answer, press its number, or type your own words |
| New subject / end | "Change topic" / "Goodbye", or Esc |
| Give something | Sneak and right-click her with the item in your hand |
| Speak in passing | Write "Alice, ..." in the chat |
| Tell her what to do | "follow me", "wait here", "sit down", "take me home", "this is home", "where did I die?", "talk less" |

A small **G** next to something she says means she would like an answer. She can be hurt and will remember who
did it, but she cannot die.

The relationship grows from Stranger to Trusted companion through time together, talks, gifts and shared
events. Each source has a daily limit, so repeating one thing does not help.

## Settings

Both files are written on the first start. Restart the game after changing them.

`config/alice.json` (world or server):

| Setting | Default | Meaning |
| --- | --- | --- |
| `chattiness` | 1.0 | How often she speaks up on her own, 0 to 3 |
| `joinsByHerself` | true | If off, use `/alice summon` |
| `followDistance` | 3.0 | Blocks she keeps from you, 2 to 10 |
| `listensToChat` | true | React to "Alice, ..." in the chat |
| `disabledResponseProviders` | [] | Ids of answering services to ignore |

`config/alice-client.json` (your own game): `portrait`, `conversationCamera`, `captions`, `minecraftFont`,
`backgroundOpacity`.

## Commands

`/alice call` and `/alice status` are for everyone. Operators also have `/alice summon`,
`/alice emotion <name>`, `/alice gesture <name>`, `/alice react <name>` and `/alice relationship <level>`.

## What she can and cannot understand

Typed text is handled offline, by rules. She recognises about 230 kinds of message and the subjects she has
opinions on, stores facts (name, likes, pets, plans, fears, favourites) and quotes earlier statements. This is
not a language model: she will not follow an unusual or long train of thought, and then says so or asks back.

### Connecting an AI service

Another mod can answer typed text by implementing `net.alicemod.dialogue.provider.ResponseProvider` and naming
it in its `fabric.mod.json`:

```json
"entrypoints": { "alice:response_provider": ["com.example.MyProvider"] }
```

`respond` receives the text, the situation, the conversation so far and her memories. It returns a line,
optionally with suggested answers. The line may carry the face and gesture tags described below. Do slow work
off the server thread. If a provider fails or takes longer than 12 seconds, she answers offline. Her memory
always comes from the offline rules. No provider is included.

## Writing dialogue

All her lines are text files in `src/main/resources/data/alice/alice/dialogue`. A data pack can add more under
`data/<namespace>/alice/dialogue/*.txt`; `/reload` applies them. Mistakes are reported in the log.

```
@topic weather.rain "The rain" cooldown=60
- (land=desert) [surprised]Rain! In a desert!
- [happy][*look_up]I like the sound of it. | affection+1 once
  > Me too. / So do I. -> weather.rain.agree ; affection+1
  > (bond>=2) You would. -> weather.rain.tease

@intent weather.rain
~ (do|did) you like * rain
+ rain:2 wet
```

- `- line` is one variation. `(condition)` limits it, and more exact conditions are preferred.
- `[happy]` changes her face, `[*nod]` plays a gesture, `[..]` is a pause, `{name}` inserts a fact.
- After `|`: `next=topic`, `ask=fact` (the next answer is saved), `once`, and effects.
- `> answer -> topic ; effects` is a button. `/` separates wordings of the same answer.
- Effects: `trust+1`, `affection+1`, `familiarity+1`, `set:fact=value`, `forget:fact`, `do:follow`,
  `mood:happy`, `remember:kind`, `end`.
- `~ pattern` matches typed text: `(a|b)` alternatives, `(a)?` optional, `*` anything, `{value}` captured
  words. `+ word:weight` adds loose keywords.
- Reactions are topics named `react.<event>`, spontaneous remarks are `idle.*`.

### Facts

| Group | Names |
| --- | --- |
| World | `time night day day_number weather raining thunder snowing biome land dim cold hot underground deep indoors high outside dark water lava campfire structure danger hostiles hostile animal christmas new_year halloween` |
| Player | `player knows_name hp hurt hungry armored sneaking swimming riding holding holding_kind can_gift doing last_crafted last_killed did_<activity> total_<activity>` |
| The two of you | `bond trust affection days minutes conversations deaths gifts memories statements places introduced ignored hurt_her sore since_talk first_today said.<topic> fact.<name>` |
| Alice | `emotion mood resting wounded mode companion carrying` |
| Places | `knows_home home home_dir home_dist at_home knows_death death death_dir death_dist at_death` |

## How it is built

| Package | Job |
| --- | --- |
| `brain` | Senses, emotions, gaze, reactions and initiative. Runs on the server |
| `dialogue` | Script reader, choice of lines, conversation, understanding of typed text, providers |
| `memory`, `world` | What she knows about each player, saved with the world |
| `entity` | Body, movement and pathfinding goals |
| `client.face`, `client.body` | Expressions, blinking, eyes, mouth shapes, gestures, hair and cloth movement |
| `client.render`, `client.ui` | Model, dialogue window and captions |

The server sends an emotion, a gesture, a gaze target and the text once. Each client animates them itself.

## Tests

```bash
tools/test.sh
```

checks the scripts, the understanding of typed text and the memory. The following plays the mod in real game
clients, one per argument and in parallel. Pictures and logs go to `build/clients`. It needs Linux with `xvfb`,
and one earlier run of `./gradlew runClientGameTest`:

```bash
tools/client.sh tests=meeting tests=companion
```

Parts: `meeting`, `companion`, `travel`, `wild`, `reactions`, `dangers`, `kindness`, `memory`, `face`, `feelings`,
`idle`, `motion`, `server`, `provider`, and `host` together with `guest` for two players. `./gradlew runProductionClient`
does the same with the finished jar.

## Credits

The dialogue font is [Nunito](https://github.com/googlefonts/nunito), under the SIL Open Font License.
