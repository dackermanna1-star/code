"""Picture + mix + subtitles + chapter markers -> finished files.

usage: finish.py OUT.mp4 CRF [START END]     H.264 (20 is transparent, 23 is small), AAC, selectable subtitles, one marker per chapter
"""
import json, os, subprocess, sys
WORK = os.environ.get("DOC_WORK", "work"); out, crf = sys.argv[1], sys.argv[2]; cut = sys.argv[3:5]
T = json.load(open(f"{WORK}/timeline.json"))
m = ";FFMETADATA1\ntitle=The Long Quiet\ngenre=Documentary\n"; C = T["chapters"]
for i, c in enumerate(C): e = C[i + 1]["start"] if i + 1 < len(C) else T["total"]; m += f"[CHAPTER]\nTIMEBASE=1/1000\nSTART={int(c['start'] * 1000)}\nEND={int(e * 1000)}\ntitle={c['title'] or 'The Long Quiet'}\n"
open(f"{WORK}/chapters.txt", "w").write(m)
seek = ["-ss", cut[0], "-t", str(float(cut[1]) - float(cut[0]))] if cut else []
# tune=grain keeps the dither that stops dark skies from banding; the short GOP keeps seeking quick
x = ["-c:v", "libx264", "-preset", "medium", "-tune", "grain", "-crf", crf, "-maxrate", "24M", "-bufsize", "48M", "-g", "120", "-pix_fmt", "yuv420p", "-profile:v", "high", "-fps_mode", "cfr", "-r", "24", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"]
subprocess.check_call(["ffmpeg", "-v", "error", "-y", *seek, "-f", "concat", "-safe", "0", "-i", f"{WORK}/seg/list.txt", *seek, "-i", f"{WORK}/mix.wav", *seek, "-i", f"{WORK}/subs.srt", "-i", f"{WORK}/chapters.txt", "-map", "0:v", "-map", "1:a", "-map", "2:s", "-map_metadata", "3", *x, "-c:a", "aac", "-b:a", "256k", "-c:s", "mov_text", "-metadata:s:a:0", "language=eng", "-metadata:s:s:0", "language=eng", "-disposition:s:0", "0", "-shortest", "-movflags", "+faststart", out])
print(out, os.path.getsize(out) // 1000000, "MB")
