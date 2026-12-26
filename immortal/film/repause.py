"""Lays the recorded passages out again with the script's present silences. The recordings are not touched: only the empty time between them changes, as in narrate.py."""
import re, os, json, subprocess, numpy as np, soundfile as sf
WORK = os.environ.get("FILM_WORK", "/tmp/claude-0/s/257400448162/scratchpad"); D = f"{WORK}/narrator-a2"
if __name__ == "__main__":
    P = [float(x) for x in re.findall(r"\[pause ([\d.]+)\]", open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "script.txt")).read())]; J = json.load(open(f"{D}/recorded.json")); y, sr = sf.read(f"{D}/recorded.wav", dtype="float32"); assert len(P) == len(J), (len(P), len(J))
    out = [np.zeros(int(.3 * sr), np.float32)]; at = len(out[0]); T = []
    for q, p in zip(J, P): x = y[round(q["start"] * sr):round(q["end"] * sr)]; T.append(dict(q, start=round(at / sr, 4), end=round((at + len(x)) / sr, 4))); z = np.zeros(int(p * sr), np.float32); out += [x, z]; at += len(x) + len(z)
    sf.write(f"{D}/narration.wav", np.concatenate(out), sr); json.dump(T, open(f"{D}/narration.json", "w"), indent=1); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{D}/narration.wav", "-b:a", "192k", f"{D}/narration.mp3"], check=True); print(f"{at / sr / 60:.2f} minutes")
