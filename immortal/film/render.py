"""Renders the film in pieces, several at once, and joins them with the sound.   render.py [workers] [seconds per piece]   Finished pieces are kept."""
import sys, os, subprocess, math, time
import film; from shots import *; import shots
if __name__ == "__main__":
    nw = int(sys.argv[1]) if len(sys.argv) > 1 else 3; step = int(float(sys.argv[2]) * FPS) if len(sys.argv) > 2 else 10 * FPS; film.build(); N = int(shots.TOTAL * FPS); D = f"{WORK}/pieces"; os.makedirs(D, exist_ok=True); jobs = [(a, min(N, a + step)) for a in range(0, N, step)]; todo = [j for j in jobs if not os.path.exists(f"{D}/{j[0]:06d}.mp4")]; run = []; t0 = time.time(); env = dict(os.environ, NUMBA_NUM_THREADS=str(max(1, 4 // nw + 1)), OMP_NUM_THREADS="1", PYTHONWARNINGS="ignore")
    while todo or run:
        while todo and len(run) < nw: a, b = todo.pop(0); run.append((a, subprocess.Popen([sys.executable, "film.py", "render", str(a), str(b), f"{D}/{a:06d}.mp4"], env=env, stderr=open(f"{WORK}/logs/piece_{a:06d}.log", "w"))))
        for q in list(run):
            if q[1].poll() is not None: run.remove(q); print(f"{q[0]:06d}", "ok" if q[1].returncode == 0 else "FAILED", f"{(time.time() - t0) / 60:.1f} min, {len(todo)} left", flush=True)
        time.sleep(1)
    miss = [a for a, _ in jobs if not os.path.exists(f"{D}/{a:06d}.mp4")]; print("missing", miss) if miss else print("ALL DONE", N, "frames", N / FPS, "s")
