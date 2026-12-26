"""The film's only photographs: Mount Rushmore, twice. National Park Service, public domain (npgallery.nps.gov). A machine could not paint those faces.

usage: DOC_WORK=... photos.py       downloads, trims the slide mounts, evens out the old slides' colour -> WORK/img/rushmore.png, rushmore_close.png (then run depth.py)
"""
import os, subprocess, cv2, numpy as np
WORK = os.environ["DOC_WORK"]; os.makedirs(f"{WORK}/photos", exist_ok=True); URL = "https://npgallery.nps.gov/GetAsset/{}/original.jpg"
SHOTS = {   # name: asset, left, top, width, exposure, gamma, balance (b, g, r), saturation
    "rushmore": ("ac733039-6a71-4548-a787-94c5716dbb6d", 120, 130, 2560, 1.42, .93, (.95, 1.03, 1.0), .88),
    "rushmore_close": ("d4338635-4a43-4216-9013-5ce1ac31d8c0", 70, 190, 2880, 1.28, .98, (.97, 1.0, 1.02), .90)}
for name, (a, x, y, w, ex, ga, wb, sat) in SHOTS.items():
    f = f"{WORK}/photos/{name}.jpg"
    if not os.path.exists(f): subprocess.check_call(["curl", "-sSfL", "-m", "90", URL.format(a), "-o", f])
    im = cv2.imread(f)[y:y + w * 9 // 16, x:x + w].astype(np.float32) / 255; med = cv2.medianBlur((im * 255).astype(np.uint8), 5).astype(np.float32) / 255; spot = np.clip((np.abs(im - med).max(2) - .16) / .06, 0, 1); flat = cv2.GaussianBlur(np.abs(med - cv2.GaussianBlur(med, (0, 0), 4)).max(2), (0, 0), 3) < .02
    k = (spot * flat)[..., None]; im = im * (1 - k) + med * k; im = np.maximum(im - .012, 0) * ex * np.float32(wb); im = im / (1 + np.maximum(im - .72, 0) * .55); l = (im @ np.float32([.0722, .7152, .2126]))[..., None]; im = np.power(np.clip(l + (im - l) * sat, 0, 1), ga)
    cv2.imwrite(f"{WORK}/img/{name}.png", (im * 255 + .5).astype(np.uint8)); print(name, im.shape)
