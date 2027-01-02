# It's Fine, I Live Here

An illustrated, limited-animation monologue about living in New York. About ten minutes, 1080p.

Everything is a hard swap between finished pencil drawings. There is no tweening and no camera move. Inside a held
drawing only her lips (three drawn shapes, held on twos) and an occasional blink change.

| File | What it does |
| --- | --- |
| `screenplay.py` | The monologue: every take, its acting note, the pause after it, and inline picture cues |
| `drawing/poses.py`, `drawing/plates.py`, `drawing/jobs.py` | Drawing direction for each pose, full illustration and backdrop |
| `drawing/engine.py`, `drawing/worker.py` | Runs the image model locally on CPU from a job queue |
| `drawing/matte.py`, `drawing/mouths.py`, `drawing/face.py` | Cuts her out of the paper; grafts lip shapes and eyelids onto each drawing |
| `drawing/titles.py`, `drawing/finish.py` | Lettering, and raw drawings to 1920x1080 |
| `voice/` | Casts the voice, records several takes per line, transcribes them back and keeps the best |
| `timeline.py` | Places each picture cue on the word it belongs to |
| `score.py` | The neighbour's eight bars for cello (original tune) |
| `mix.py` | Voice, quiet synthesized city beds, cello |
| `render.py` | Composites and encodes the film |

Models, all Apache-2.0 and run locally: FLUX.2 klein 4B (drawings), VoxCPM2 (voice). No real person's voice or likeness is used.
