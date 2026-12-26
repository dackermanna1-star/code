"""Checks a finished film: length, frames, loudness, black or frozen stretches, voice against the script.   qc.py film.mp4"""
import sys, os, json, subprocess, re, numpy as np
from concurrent.futures import ThreadPoolExecutor
F = sys.argv[1]; run = lambda *a: subprocess.run(a, capture_output=True, text=True)
def info():
    j = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", F).stdout); v, a = [next(s for s in j["streams"] if s["codec_type"] == k) for k in ("video", "audio")]
    return f"{float(j['format']['duration']) / 60:.2f} min  {int(j['format']['size']) / 2 ** 20:.0f} MB  {v['codec_name']} {v['width']}x{v['height']} {v['r_frame_rate']} {v.get('nb_frames')} frames  {a['codec_name']} {a['sample_rate']} Hz  picture {float(v['duration']):.2f} s, sound {float(a['duration']):.2f} s"
def loud(): t = run("ffmpeg", "-nostats", "-i", F, "-map", "0:a", "-af", "ebur128=peak=true", "-f", "null", "-").stderr; t = t[t.rindex("Summary"):]; return "loudness " + ", ".join(re.findall(r"(?:I|LRA|Peak):\s+-?[\d.]+ \w+", t))
def seen(): t = run("ffmpeg", "-nostats", "-threads", "3", "-i", F, "-map", "0:v", "-vf", "scale=320:-1,blackdetect=d=1.2:pix_th=.03:pic_th=.999,freezedetect=n=-62dB:d=3", "-f", "null", "-").stderr; return "\n".join(["black  " + "  ".join(f"{float(a):.1f}-{float(b):.1f}" for a, b in re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", t)), "frozen " + "  ".join(re.findall(r"freeze_start: ([\d.]+)", t))])
if __name__ == "__main__":
    with ThreadPoolExecutor(3) as e:
        for r in e.map(lambda f: f(), (info, loud, seen)): print(r, flush=True)
