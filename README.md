# The Long Evening

A first-person interactive drama. Adrian and Lauren, an old friend's marriage, have asked you over for the first time in fourteen months. You walk around their apartment, look at their things, and say whatever you like. They listen, remember, interrupt, take it badly, take it well, and the evening ends according to what you did with it.

There is no dialogue menu. You type or speak, in your own words.

For adults: a couple argues about loss, work and separation, and pregnancy loss is mentioned.

## Play

```bash
npm install
```

```bash
npm start
```

Then open <http://localhost:4400>. Node 20 or later, and a browser with WebGL 2.

| | |
|---|---|
| Mouse | look (drag, if the pointer isn't captured) |
| W A S D | walk |
| Enter | say something; put actions between asterisks, like `*sits down next to her*` |
| Hold V | speak aloud, where the browser can take dictation |
| E | use, look closely, sit |
| Q | drink |
| Esc | pause: voices, sound, picture quality, credits |

On a phone there is a thumb stick, and buttons to use things and to talk.

### Who plays the couple

**Their own script.** With nothing set up, the game reads your intent and tone itself and answers from a written script of almost three hundred short scenes. Complete, free, offline.

**Claude.** Sign in once and Claude writes both parts live, from what they feel, what they remember and what has been said:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

What you say in the game, and the state of the evening, is sent to the Claude API and billed to your account, one request each time you say or do something that calls for an answer. A slow reply is waited for, with three dots where the subtitle will be. If one fails, the script answers that once and a note says so. The default model needs 30-day data retention on your Anthropic organization; set `MODEL` to use another. When a safety check declines a line, the API retries it on another model by itself; `FALLBACK=off` turns that off.

### Voices

The browser's own voices are used unless something better is available. For better ones that run on your own computer, install the optional package; the first start downloads about 90 MB:

```bash
npm install --no-save kokoro-js
```

### Settings

Environment variables for `npm start`:

| | |
|---|---|
| `PORT`, `HOST` | `4400`, `127.0.0.1` |
| `MODEL`, `EFFORT` | `claude-opus-5-6`, `low` |
| `FALLBACK=off` | don't retry declined lines on another model |
| `VOICE=off` | don't load the local voices |
| `VOICE_ADRIAN`, `VOICE_LAUREN` | Kokoro voice names; `bm_george`, `bf_emma` |
| `DEBUG=1` | print the model and token counts of each reply |

The server only answers this computer, and only pages it served itself may spend your tokens.

## How it works

```
index.html, css/      title, subtitles, pause sheet, the phone the next day
js/main.js            start-up, input, choosing voices and who writes
js/game.js            the evening in real time: turns, silences, interruptions, doors, leaving
js/player.js          your body: eyes, walking, hands, sitting, a glass
js/perform.js         what each of them does with themselves between and during lines
js/body.js            mocap, gaze, gestures, faces, lip movement, breathing, tears, carrying
js/people.js          skin, eyes, hair, cloth and leather
js/world.js           the apartment and its light          js/post.js  picture finishing
js/audio.js           rain, city, room, footsteps, objects (all synthesised)
js/voice.js           speaking and listening
js/mind/emotion.js    twelve feelings each, moods under them, triggers that go off late
js/mind/memory.js     what was said, promised, revealed and noticed
js/mind/nlu.js        reading intent, tone, topic and target without a model
js/mind/story.js      who they are and what they are hiding
js/mind/scenes.js     the written script
js/mind/director.js   pacing, what they want next, endings, the brief for Claude
js/mind/brain.js      asking Claude, parsing its reply as it streams, falling back
js/mind/epilogue.js   the messages the next day
server/               the local server
tools/                how the people, the apartment and the light were made (see tools/README.md)
```

The simulation always runs, whoever writes the lines. Claude is told what each of them feels and is holding back; its reply carries lines, gestures, moves and shifts of feeling, which go back through the same emotion and memory systems.

## Test

```bash
npm test
```

This plays hundreds of whole evenings with different kinds of guest and checks that every ending can be reached, nothing stalls, lines don't repeat and secrets come out in order. It also covers how sentences are read, and the server, against a stand-in for the Claude API.

## Credits

See [CREDITS.md](CREDITS.md).
