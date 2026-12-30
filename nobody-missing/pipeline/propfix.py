"""Clean up finished props: take the backdrop's magenta out of glass and steam, drop painted steam (the show draws its own)."""
import cv2, numpy as np
R = __file__.rsplit('/t/', 1)[0] + '/art/prop/'
def despill(a, th=10):
    b = a[..., :3].astype(np.float32); g = b[..., 1]; m = np.minimum(b[..., 0], b[..., 2]) - g; k = np.clip((m - th) / 14, 0, 1)
    for i in (0, 2): b[..., i] = b[..., i] * (1 - k) + np.minimum(b[..., i], g + 6) * k
    a[..., :3] = b.astype(np.uint8); return a
for n in ('p_bus', 'p_chopsuey', 'p_dog', 'p_oxygen', 'p_cell', 'p_buick'):
    a = cv2.imread(R + n + '.png', -1); a = despill(a)
    if n == 'p_chopsuey':                                                    # keep only the biggest solid piece below the steam
        h, w = a.shape[:2]; op = cv2.morphologyEx((a[..., 3] > 128).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61))); op = cv2.dilate(op, np.ones((15, 15), np.uint8)); a[..., 3] = np.where(op > 0, a[..., 3], 0)
        ys, xs = np.where(a[..., 3] > 20); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    cv2.imwrite(R + n + '.png', a); print(n, a.shape)
