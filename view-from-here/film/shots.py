"""Prints the edit: when every shot starts, how long it stays, and anything that looks wrong. DOC_WORK=... shots.py"""
import film
from film import SHOTS, STEPS, MARK, B, TOTAL
last = None
for s in SHOTS:
    d = s["end"] - s["start"] - (0 if s is SHOTS[-1] else 0); p = [k for k, b in B.items() if b["start"] - 1.7 <= s["start"]]; print(f'{s["start"]:7.1f} {d:5.1f}  {p[-1] if p else "p1":4s} {s["name"]}{"   <-- short" if d - s["x"] < 2.2 else "   <-- long" if d > 18 else ""}')
print(len(SHOTS), "shots,", round(TOTAL / 60, 2), "min")
