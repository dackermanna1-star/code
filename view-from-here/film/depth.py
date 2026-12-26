"""Gets paintings ready for the camera: a depth map each (Depth Anything V2 Small, Apache-2.0) and a cleaned, enlarged copy.

usage: DOC_WORK=... depth.py        everything in WORK/img that is new -> WORK/depth/name.png (16 bit) and WORK/up/name.png
"""
import glob, os, cv2, numpy as np, torch
from PIL import Image
from transformers import AutoImageProcessor, AutoModelForDepthEstimation
W_ = os.environ["DOC_WORK"]; M = f"{W_}/models/depth_s"; [os.makedirs(f"{W_}/{d}", exist_ok=True) for d in ("depth", "up")]; torch.set_num_threads(int(os.environ.get("THREADS", 2))); p = m = None
for f in sorted(glob.glob(f"{W_}/img/*.png")):
    n = os.path.basename(f)[:-4]; o = f"{W_}/up/{n}.png"
    if ".tmp" in n or os.path.exists(o) and os.path.getmtime(o) > os.path.getmtime(f): continue
    if m is None: p = AutoImageProcessor.from_pretrained(M); m = AutoModelForDepthEstimation.from_pretrained(M).eval()
    i = Image.open(f).convert("RGB")
    with torch.no_grad(): d = m(**p(images=i, return_tensors="pt")).predicted_depth[0].numpy()
    d = (d - d.min()) / (d.max() - d.min()); a = np.asarray(i); d = cv2.resize(d, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_CUBIC).clip(0, 1); cv2.imwrite(f"{W_}/depth/{n}.png", (d * 65535).astype(np.uint16))
    b = a[..., ::-1].astype(np.float32) / 255; s = cv2.bilateralFilter(b, 9, .07, 5); far = np.clip((.10 - d) / .06, 0, 1)[..., None]; flat = np.clip(1 - np.abs(cv2.GaussianBlur(b, (0, 0), 1) - cv2.GaussianBlur(b, (0, 0), 7)).max(2) / .035, 0, 1)[..., None]; k = far * flat; b = b * (1 - k) + cv2.GaussianBlur(s, (0, 0), 1.6) * k          # calm the sky; leave everything else
    b = cv2.resize(b, None, fx=2, fy=2, interpolation=cv2.INTER_LANCZOS4) if b.shape[1] < 2200 else b; b = np.clip(b + (b - cv2.GaussianBlur(b, (0, 0), 1.7)) * .55, 0, 1); cv2.imwrite(o + ".tmp.png", (b * 255 + .5).astype(np.uint8)); os.replace(o + ".tmp.png", o); print("ready", n, flush=True)
