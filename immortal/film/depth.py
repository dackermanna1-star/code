"""Depth for the still pictures, so the camera can move inside them (Depth Anything V2 Small, Apache 2.0).   depth.py [names]"""
import sys, os, glob, numpy as np, cv2, torch
from PIL import Image
WORK = os.environ.get("FILM_WORK", "/tmp/claude-0/s/257400448162/scratchpad")
if __name__ == "__main__":
    from transformers import AutoImageProcessor, AutoModelForDepthEstimation
    d = f"{WORK}/models/depth"; pr = AutoImageProcessor.from_pretrained(d); mo = AutoModelForDepthEstimation.from_pretrained(d).eval(); os.makedirs(f"{WORK}/depth", exist_ok=True)
    for p in sorted(glob.glob(f"{WORK}/img/*.png")):
        n = os.path.basename(p)[:-4]; o = f"{WORK}/depth/{n}.png"
        if (len(sys.argv) > 1 and n not in sys.argv[1:]) or (len(sys.argv) == 1 and os.path.exists(o) and os.path.getmtime(o) > os.path.getmtime(p)): continue
        im = Image.open(p).convert("RGB")
        with torch.no_grad(): z = mo(**pr(images=im, return_tensors="pt")).predicted_depth[0].numpy()
        z = cv2.resize(z, im.size, interpolation=cv2.INTER_CUBIC); a, b = np.percentile(z, [.5, 99.5]); z = np.clip((z - a) / max(b - a, 1e-6), 0, 1); cv2.imwrite(o, (z * 65535).astype(np.uint16)); print(n, flush=True)
