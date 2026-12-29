# Sign-Off

A first-person interactive drama that plays in real time in the browser. You type whatever you want to say, whenever you want to say it, and two people deal with it.

It is midnight on the last night of *The Small Hours*, a radio show that has gone out from the attic of a snowed-in harbour building for thirty-one years. You used to run the sound board. Nine years ago you left without a word. Tonight you have come back up the stairs, and Nell and Dez Arkwright, the sister and brother who kept the show going, are on air. When the red light is on they are charming. When it goes off they are not. Each of them is hiding something from the other.

A night lasts about 10 to 16 minutes and has eight possible endings.

## Play

You need Node 18 or later. There is nothing to install or build.

```bash
npm start
```

Then open http://localhost:8080 with the sound on. Any static file server works too, but opening `index.html` straight from disk does not, because browsers block modules there.

| To do this | Do this |
| --- | --- |
| Speak | Start typing, then press Enter. You can cut in at any time |
| Look around | Drag |
| Walk | Arrow keys, or click the floor |
| Use something | Click it: letters, tape, piano, switch, phone, turntable, photographs, window, heater, kettle, board, couch, door |
| Comfort somebody | Click them |
| Pause, subtitles, text size, simpler picture | Escape, or Options |

Saying nothing counts as an answer.

## Change it

| Part | Where |
| --- | --- |
| Script | `src/content/beats.txt` (scenes), `src/content/mixins.txt` (reactions), `src/content/letters.js` |
| Story logic | `src/engine/director.js` |
| What typed words mean | `src/engine/lexicon.js`, `src/engine/nlu.js` |
| Characters, room, camera | `src/world/` |
| Sound and music | `src/audio/audio.js` |

```bash
npm test
```

```bash
node tools/sim.mjs 30
```

The second command plays 330 nights with simulated players of 11 temperaments and prints which endings they reached. `node tools/sim.mjs show kind 8` prints one night as a transcript.

A changed line has no recording until the voices are rendered again; until then it plays as a subtitle. [docs/DESIGN.md](docs/DESIGN.md) explains that and how the rest works.

## Credits

The story, script, characters, room, music and sound effects were made for this game. It follows ideas about interactive drama that Michael Mateas and Andrew Stern published about *Façade* (2005), and uses none of that game's code, script, art, characters or audio.

| Used | Licence |
| --- | --- |
| [three.js](https://threejs.org) 0.180.0 | MIT, `vendor/three-LICENSE.txt` |
| Voices rendered with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) | Apache-2.0 |
| [GloVe](https://nlp.stanford.edu/projects/glove/) word vectors, cut down | Public domain (PDDL) |
| Bowlby One and Atkinson Hyperlegible | SIL OFL 1.1, `fonts/LICENSES.txt` |
