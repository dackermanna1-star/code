"""Joins the rendered pieces and lays the final mix under them.   join.py out.mp4"""
import sys, os, glob, subprocess
WORK = os.environ.get("FILM_WORK", "/tmp/claude-0/s/257400448162/scratchpad")
if __name__ == "__main__":
    P = sorted(glob.glob(f"{WORK}/pieces/*.mp4")); L = f"{WORK}/pieces/list.txt"; open(L, "w").write("".join(f"file '{p}'\n" for p in P))
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", L, "-i", f"{WORK}/mix.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-movflags", "+faststart", "-shortest", sys.argv[1]], check=True)
    print(len(P), "pieces ->", sys.argv[1], os.path.getsize(sys.argv[1]) // 2 ** 20, "MB")
