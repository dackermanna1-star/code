"""Objective checks for every rendered asset. Exit status 1 if anything fails.

usage: validate.py [family-prefix ...]      e.g. validate.py step. drip.
"""
import os
import sys

import numpy as np

import dsp
from families import FAMILIES, paths


def check(family, stem):
    path = os.path.join(dsp.OUT, stem + ".ogg")
    if not os.path.exists(path):
        return ["missing"], None
    stereo = family.kind == "bed"
    x = dsp.load(path, mono=not stereo)
    err = []
    m = x if x.ndim == 1 else x.mean(axis=1)
    sec = len(x) / dsp.SR
    lo, hi = family.seconds
    if not lo * 0.8 <= sec <= hi * 1.25:
        err.append(f"duration {sec:.2f}s outside {lo}-{hi}s")
    peak = dsp.db(np.abs(x).max())
    if peak > -0.3:
        err.append(f"peak {peak:.1f} dBFS")
    if abs(m.mean()) > 0.003:
        err.append(f"DC offset {m.mean():.4f}")
    if np.mean(np.abs(x) > 0.985) > 1e-4:
        err.append("clipping")
    loud = dsp.loudness(x)
    if abs(loud - family.rms) > 3:
        err.append(f"loudness {loud:.1f}, want {family.rms}")
    if family.kind == "shot":
        if sec > 0.3 and dsp.db(dsp.env(m, 0.01)[-1]) > dsp.db(dsp.env(m, 0.01).max()) - 26:
            err.append("tail is cut off (no fade)")
        first = np.argmax(np.abs(m) > np.abs(m).max() * 0.1) / dsp.SR
        if sec < 2 and first > 0.12:
            err.append(f"{first * 1000:.0f} ms of silence before the sound")
    else:
        # Seam test: energy and slope across the wrap must look like the rest of the clip.
        w = int(0.05 * dsp.SR)
        a, b = np.sqrt((m[-w:] ** 2).mean()), np.sqrt((m[:w] ** 2).mean())
        e = dsp.env(m, 0.05)[:: w]
        spread = max(6.0, 1.5 * (np.percentile(dsp.db(e), 97) - np.percentile(dsp.db(e), 3)))
        if abs(dsp.db(a) - dsp.db(b)) > spread:
            err.append(f"loop seam level jump {abs(dsp.db(a) - dsp.db(b)):.1f} dB")
        if abs(m[0] - m[-1]) > 6 * np.percentile(np.abs(np.diff(m)), 99) + 1e-4:
            err.append("loop seam click")
    if stereo and np.corrcoef(x[:, 0], x[:, 1])[0, 1] > 0.995:
        err.append("bed is effectively mono")
    return err, x


def main(prefixes):
    bad = total = size = 0
    for f in FAMILIES:
        if prefixes and not any(f.id.startswith(p) for p in prefixes):
            continue
        clips = []
        for stem in paths(f):
            total += 1
            err, x = check(f, stem)
            if x is not None:
                size += os.path.getsize(os.path.join(dsp.OUT, stem + ".ogg"))
                m = x if x.ndim == 1 else x.mean(axis=1)
                for other, y in clips:
                    n = min(len(m), len(y))
                    if n > 1000 and np.corrcoef(m[:n], y[:n])[0, 1] > 0.9:
                        err.append(f"duplicate of {other}")
                clips.append((stem, m))
            if err:
                bad += 1
                print(f"FAIL {stem}: {'; '.join(err)}")
    print(f"{total - bad}/{total} assets pass, {size / 1e6:.1f} MB")
    return bad


if __name__ == "__main__":
    sys.exit(1 if main(sys.argv[1:]) else 0)
