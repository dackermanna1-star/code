"""Which film is being worked on. Films share the drawing, sound and narration tools.
3000 BC lives in src/ and audio/. Every other film has its own folder in films/, chosen with FILM, for example:  FILM=gone python src/render.py"""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); NAME = os.environ.get("FILM", ""); HOME = os.path.join(ROOT, "films", NAME) if NAME else ROOT; BUILD = os.path.join(ROOT, "build", NAME) if NAME else os.path.join(ROOT, "build")
for p in (os.path.join(ROOT, "tools"), os.path.join(ROOT, "src")) + ((HOME,) if NAME else ()):
    if p in sys.path: sys.path.remove(p)
    sys.path.insert(0, p)
os.makedirs(os.path.join(HOME, "audio"), exist_ok=True); os.makedirs(BUILD, exist_ok=True)
SIZE = getattr(__import__("narration"), "SIZE", (1920, 1080))      # the picture; shorts are upright
