#!/usr/bin/env python3
"""Regenerates every generated resource of the mod. Usage: python3 tools/assets/generate.py [textures models sounds data]"""
import sys

import data
import models
import sounds
import textures

STEPS = {"textures": textures.generate, "models": models.generate, "sounds": sounds.generate, "data": data.generate}

if __name__ == "__main__":
    for name in sys.argv[1:] or STEPS:
        if name not in STEPS:
            raise SystemExit(f"Unknown step '{name}', expected one of: {', '.join(STEPS)}")
        STEPS[name]()
        print("generated", name)
