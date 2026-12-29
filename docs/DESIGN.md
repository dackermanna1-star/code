# How Sign-Off works

## What the research changed

The main source was Mateas and Stern, [Structuring Content in the Façade Interactive Drama Architecture](https://cdn.aaai.org/AIIDE/2005/AIIDE05-016.pdf) (AIIDE 2005). These ideas come from it:

| Idea in the paper | Here |
| --- | --- |
| Beats: short scenes a drama manager picks to follow a tension curve | `Director.choose()` scores eight scenes against a target curve, what was just said, who likes the player, and what earlier nights already showed |
| Reactions that can be laid over any scene, then hand back to it | The performer keeps a stack. A reaction goes on top and the scene resumes underneath |
| A "gist point", after which a scene can be cut short without losing its meaning | `* gist` in the script. Cut before it, a line is repeated. Cut after it, the scene moves on |
| Reactions in tiers that deepen as a topic comes back | `topic_letters_1`, `_2`, `_3` |
| Social games: taking sides, provoking, helping someone understand themselves | `bond`, `side`, `tension` and `insight` in `state.js` |
| Typed text is mapped to a small set of discourse acts | `nlu.js` maps it to about 40 acts, such as `comfort`, `blame` and `reveal:sale` |

New here: the red light. Being on air changes what the characters may say, how they say it and what your words cost, and you can put a private row on air yourself.

## A line's journey

1. **Understanding** (`nlu.js`). Spelling is repaired against known words. Patterns are tried first, then topic words. If neither is sure, the sentence is compared with example sentences by word vectors. Out come acts with a target, a topic and a confidence.
2. **Reading it in context** (`director.js`). If a scene has asked something, the answer is matched to that question first. Otherwise it may be a reaction worth breaking in for, or a murmur that earns a glance and a small change in feeling.
3. **Performance** (`performer.js`). Lines, looks, gestures and movement run on one clock. `^` lets a line overlap the last one and `^^` cuts it off.
4. **The room** (`src/world`). Puppets walk with pathfinding, reach with two-bone arms, look at whoever matters, and move their mouths with the loudness of the recording. Poses step at 12 frames a second to look like stop motion; Options can turn that off.

Everything runs in the browser. Nothing you type is sent anywhere.

## The night

Arrival, then four to seven scenes in an order that changes, with at least one conversation alone with Nell or Dez if the row does not start early. Then the row, a silence, each of them telling you something true, the tape, and one last question.

| Ending | How it comes about |
| --- | --- |
| Breakfast | You helped both of them understand themselves, and the tape was played |
| Line two | You helped Nell, and she told the listeners the truth, or you helped both without the tape |
| The weather in person | You reached Dez more than Nell |
| Without his gloves | You reached Nell more than Dez |
| Dead air | You reached neither |
| Rain sounds | Everything stayed polite and nothing came out |
| Mind the stairs | They threw you out |
| Again | You left |

## Editing the script

The format is explained at the top of `beats.txt`. A line's recording is found by a hash of speaker, mood and words, so changing any of them makes it a new line. The test "every spoken line has a recording" lists the ones that are missing.

To render them, put `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the [kokoro-onnx releases](https://github.com/thewh1teagle/kokoro-onnx/releases) somewhere, install `kokoro-onnx`, `soundfile` and `numpy` in a Python environment, make sure `ffmpeg` is on the path, and run:

```bash
VOICE_CACHE=.voicecache python tools/render_voices.py kokoro-v1.0.onnx voices-v1.0.bin
```

Only lines missing from the cache are rendered. A full render takes about 40 minutes on four cores.

`tools/names.txt` holds the names Nell and Dez can say aloud. For any other name they find a way round it.

`tools/make_vectors.py` rebuilds the word table. It is only needed if the lexicon gains rare words.

## Tests

- `tests/nlu.test.mjs`: 153 labelled player lines, at least 95% understood, and junk input never throws.
- `tests/drama.test.mjs`: 132 simulated nights. Each one ends, all eight endings turn up, nobody is silent for 25 seconds, no scene asks for a missing block, every line has a recording, constant spam cannot lock up the story, and the show is never left on air by accident.
