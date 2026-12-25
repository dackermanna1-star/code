"""Renders the full soundtrack: python sound.py"""
import json, os, time, sys
import score as M
t0 = time.time(); TL = json.load(open(f"{M.WORK}/timeline.json")); s = TL["seg"]; total = s["h10"]["end"] + 5.8 + 23.4; ev = f"{M.WORK}/events.json"
M.mix(TL, total, json.load(open(ev)) if os.path.exists(ev) else ()); print("soundtrack %.0f s, made in %.0f s" % (total, time.time() - t0))
