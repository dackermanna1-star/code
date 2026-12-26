# Thirty Seconds

*What if you could see thirty seconds into the future?* An animated essay. Every frame, note and sound is made by the code in this folder.

| File | What it does |
|---|---|
| `narration.py` | the script, as beats with the silence that follows each |
| `voice/` | the finished narration, one file per beat, with word timings |
| `record/` | the narrator's reference, and the scripts that record and check new takes |
| `voice.py` | picks takes, opens pauses, writes `build/voice/` |
| `timeline.py` | lays the beats end to end; everything else hangs off it |
| `lib.py`, `engine.py` | drawing toolkit; scene scheduler |
| `act1.py` … `act5.py` | the scenes |
| `synth.py`, `score.py`, `foley.py` | instruments; the music; the sounds |
| `mix.py`, `render.py` | soundtrack; picture |
| `still.py` | contact sheets, e.g. `python still.py out.png t3+.6 z1+20` |

Three things are exact, not approximate. The glass falls thirty seconds after the narrator says it will. When the window shows "this film, thirty seconds from now", it is drawing (and playing) the film's own future. And the film ends thirty seconds after it says it will.

## Rebuild

The recorded narration is in `voice/`, so this rebuilds the film as released:

```
mkdir -p build/voice && cp voice/*.json build/voice/
for f in voice/*.flac; do ffmpeg -i $f build/voice/$(basename $f .flac).wav; done
python timeline.py
python score.py && python foley.py && python mix.py
python render.py --jobs 4
ffmpeg -i build/picture.mp4 -i build/mix.wav -c:v copy -c:a aac -b:a 256k film.mp4
```

To change a line, edit it in `narration.py`, record it with `record/rec.py`, time it with `record/vcheck.py`, then run `voice.py TAKES`.

`score.py` and `foley.py` read samples from the folder named by the `VSCO` environment variable.

## Credits

- Narrator: a synthetic voice, designed and spoken with Qwen3-TTS (Apache-2.0). It isn't modelled on a real person.
- Instruments: [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (CC0), plus synthesis.
- Type: Jost and Caveat (SIL Open Font License).
- Facts: see [SOURCES.md](SOURCES.md).
