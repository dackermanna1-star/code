"""Imports every act in order; the scene decorator registers them."""
import importlib, os
for m in ("act1", "act2", "act3", "act4", "act5"):
    if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), m + ".py")): importlib.import_module(m)
from engine import *
