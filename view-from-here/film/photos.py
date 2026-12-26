"""The film's only photographs: Mount Rushmore, twice. National Park Service, public domain (npgallery.nps.gov). A machine could not paint those faces.

usage: DOC_WORK=... photos.py       downloads, trims the slide mounts, evens out the old slides' colour -> WORK/img/rushmore.png, rushmore_close.png (then run depth.py)
"""
import os, subprocess, cv2, numpy as np
WORK = os.environ["DOC_WORK"]; os.makedirs(f"{WORK}/photos", exist_ok=True); URL = "https://npgallery.nps.gov/GetAsset/{}/original.jpg"
SHOTS = {   # name: asset, left, top, width, exposure, gamma, balance (b, g, r), saturation
    "rushmore": ("ac733039-6a71-4548-a787-94c5716dbb6d", 120, 130, 2560, 1.42, .93, (.95, 1.03, 1.0), .88),
    "rushmore_close": ("d4338635-4a43-4216-9013-5ce1ac31d8c0", 70, 190, 2880, 1.28, .98, (.97, 1.0, 1.02), .90)}
DIRT = {    # a hair and some dust on the slides, in the sky only: lines to take out, thickness
    "rushmore": [([(184, 190), (205, 191), (230, 199), (250, 204), (262, 203), (275, 218), (295, 240), (313, 250), (328, 254), (335, 270), (336, 290), (332, 318)], 9), ([(299, 320), (305, 330), (317, 336)], 7)],
    "rushmore_close": [([(233, 58), (232, 84)], 9), ([(227, 82), (239, 82)], 13)]}
def dust(im, lines):
    """The sky's own colour from around the line, with the film grain of the sky next to it."""
    m = np.zeros(im.shape[:2], np.uint8); [cv2.polylines(m, [np.int32(l)], False, 255, n) for l, n in lines]
    f = cv2.GaussianBlur(cv2.inpaint((np.clip(im, 0, 1) * 255).astype(np.uint8), m, 5, cv2.INPAINT_TELEA).astype(np.float32) / 255, (0, 0), 3); g = np.roll(im - cv2.GaussianBlur(im, (0, 0), 3), (-22, 26), (0, 1)); k = cv2.GaussianBlur(m, (0, 0), 1.2)[..., None].astype(np.float32) / 255
    return im * (1 - k) + (f + g) * k
for name, (a, x, y, w, ex, ga, wb, sat) in SHOTS.items():
    f = f"{WORK}/photos/{name}.jpg"
    if not os.path.exists(f): subprocess.check_call(["curl", "-sSfL", "-m", "90", URL.format(a), "-o", f])
    im = cv2.imread(f)[y:y + w * 9 // 16, x:x + w].astype(np.float32) / 255; med = cv2.medianBlur((im * 255).astype(np.uint8), 5).astype(np.float32) / 255; spot = np.clip((np.abs(im - med).max(2) - .16) / .06, 0, 1); flat = cv2.GaussianBlur(np.abs(med - cv2.GaussianBlur(med, (0, 0), 4)).max(2), (0, 0), 3) < .02
    k = (spot * flat)[..., None]; im = im * (1 - k) + med * k; im = dust(im, DIRT[name]); im = np.maximum(im - .012, 0) * ex * np.float32(wb); im = im / (1 + np.maximum(im - .72, 0) * .55); l = (im @ np.float32([.0722, .7152, .2126]))[..., None]; im = np.power(np.clip(l + (im - l) * sat, 0, 1), ga)
    cv2.imwrite(f"{WORK}/img/{name}.png", (im * 255 + .5).astype(np.uint8)); print(name, im.shape)
