"""One-off paint-overs on finished backgrounds: the second air freshener that grew out of the Buick's vent."""
import cv2, numpy as np
R = __file__.rsplit('/t/', 1)[0] + '/art/bg/'
a = cv2.imread(R + 'buick_in.png'); o = a.copy(); X, Y = 560, 820
def put(x0, y0, x1, y1, sx, f=6):                                            # clone (sx, same rows) over the box, feathered sides
    w = x1 - x0; m = np.ones(w, np.float32); m[:f] = np.linspace(0, 1, f); m[-f:] = np.linspace(1, 0, f); m = m[None, :, None]; d = a[Y + y0:Y + y1, X + x0:X + x1]; q = o[Y + y0:Y + y1, X + sx:X + sx + w]; a[Y + y0:Y + y1, X + x0:X + x1] = (d * (1 - m) + q * m).astype(np.uint8)
put(376, 60, 436, 152, 316); put(376, 150, 446, 186, 300); put(352, 184, 464, 268, 238); put(456, 184, 494, 268, 238)
cv2.imwrite(R + 'buick_in.png', a); cv2.imwrite(R + '../../out/b.png', a[820:1088, 560:1360])
