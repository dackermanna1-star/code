import cv2, sys, numpy as np, os
O = sys.argv[1]; r = []
for t in "night dawn sunrise morning mid_morning noon afternoon late_afternoon sunset dusk_1 dusk_2 moonrise".split():
    h = cv2.imread(f"{O}/s/qwantani_{t}_puresky.hdr", cv2.IMREAD_UNCHANGED); s = cv2.resize(h, (960, 480), interpolation=cv2.INTER_AREA); Y = s.mean(-1); i = np.unravel_index(cv2.GaussianBlur(Y, (0, 0), 3).argmax(), Y.shape); top = s[:250]; ex = .5 / np.percentile(top.mean(-1), 80)
    print(t, h.shape, "mean", s[:240].mean().round(4), "sun az %.0f el %.0f" % (i[1] / 960 * 360, 90 - i[0] / 480 * 180), "max", h.max().round(1)); im = (np.clip(top * ex, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8); cv2.putText(im, t, (8, 24), 0, .8, (255, 255, 255), 2); r.append(im)
cv2.imwrite("skies.jpg", np.vstack([np.hstack(r[i:i + 2]) for i in range(0, 12, 2)]))
