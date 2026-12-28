"""Picture + mix + subtitles + chapter markers -> finished files.

usage: finish.py OUTDIR [START END]     someone-stayed-awake-1080p.mp4 and someone-stayed-awake-720p.mp4: H.264, AAC, selectable subtitles, chapters
MB=410 also makes a 1080p file of about that many megabytes; ONLY_FIT=1 makes nothing else.
"""
import json, os, shutil, subprocess, sys
WORK = os.environ.get("DOC_WORK", "work"); out, cut = sys.argv[1], [float(x) for x in sys.argv[2:4]]; os.makedirs(out, exist_ok=True)
T = json.load(open(f"{WORK}/timeline.json")); a, b = cut or (0.0, int(T["total"] * 24) / 24)
m = ";FFMETADATA1\ntitle=Someone Stayed Awake\ngenre=Documentary\n"; C = T["chapters"]
for i, c in enumerate(C): e = C[i + 1]["start"] if i + 1 < len(C) else T["total"]; m += f"[CHAPTER]\nTIMEBASE=1/1000\nSTART={int(c['start'] * 1000)}\nEND={int(e * 1000)}\ntitle={c['title'] or 'Someone Stayed Awake'}\n"
open(f"{WORK}/chapters.txt", "w").write(m); s = ["-ss", str(a)] if cut else []
def video(crf, preset): return ["-c:v", "libx264", "-preset", preset, "-crf", str(crf), "-aq-mode", "3", "-g", "120", "-pix_fmt", "yuv420p", "-profile:v", "high", "-fps_mode", "cfr", "-r", "24", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"]     # aq-mode 3 spends bits on the dark skies, which would band otherwise
def rest(kb): return ["-c:a", "aac", "-b:a", kb, "-c:s", "mov_text", "-metadata:s:a:0", "language=eng", "-metadata:s:s:0", "language=eng", "-disposition:s:0", "0", "-map_metadata", "3", "-map_chapters", "3" if not cut else "-1", "-t", str(b - a), "-movflags", "+faststart"]
big, small = f"{out}/someone-stayed-awake-1080p.mp4", f"{out}/someone-stayed-awake-720p.mp4"
if "ONLY_FIT" not in os.environ: subprocess.check_call(["ffmpeg", "-v", "error", "-stats", "-stats_period", "20", "-y", *s, "-f", "concat", "-safe", "0", "-i", f"{WORK}/seg/list.txt", *s, "-i", f"{WORK}/mix.wav", *s, "-i", f"{WORK}/subs.srt", "-i", f"{WORK}/chapters.txt",
    "-filter_complex", "[0:v]split[x][y];[y]scale=1280:720:flags=area[z]", "-map", "[x]", "-map", "1:a", "-map", "2:s", *video(21, "fast"), *rest("256k"), big, "-map", "[z]", "-map", "1:a", "-map", "2:s", *video(22, "medium"), *rest("192k"), small])
shutil.copy(f"{WORK}/subs.srt", f"{out}/someone-stayed-awake.srt")
if "MB" in os.environ:       # a 1080p version that fits a size limit: two passes at whatever rate that allows
    fit = f"{out}/someone-stayed-awake-1080p-{os.environ['MB']}mb.mp4"; k = int(float(os.environ["MB"]) * 8000 / (b - a) - 256 - 25); v = [x for x in video(0, "medium")]; i = v.index("-crf"); v[i:i + 2] = ["-b:v", f"{k}k", "-maxrate", f"{k * 5}k", "-bufsize", f"{k * 10}k", "-passlogfile", f"{WORK}/pass"]; pic = [*s, "-f", "concat", "-safe", "0", "-i", f"{WORK}/seg/list.txt"]
    subprocess.check_call(["ffmpeg", "-v", "error", "-y", *pic, *v, "-pass", "1", "-an", "-t", str(b - a), "-f", "null", "/dev/null"]); print("pass 1 done", flush=True)
    subprocess.check_call(["ffmpeg", "-v", "error", "-stats", "-stats_period", "20", "-y", *pic, *s, "-i", f"{WORK}/mix.wav", *s, "-i", f"{WORK}/subs.srt", "-i", f"{WORK}/chapters.txt", "-map", "0:v", "-map", "1:a", "-map", "2:s", *v, "-pass", "2", *rest("256k"), fit]); print(fit, os.path.getsize(fit) // 1000000, "MB")
for f in (big, small):
    if os.path.exists(f): print(f, os.path.getsize(f) // 1000000, "MB")
print("FINISH DONE")
