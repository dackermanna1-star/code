"""The bay between Sligo and Rosses Point: the elevation data has no true values for the tidal flats, so land and sea are taken from the OpenStreetMap coastline."""
import json, numpy as np, cv2; from act1 import fpx
d = np.load('/opt/m/geo/bay.npz'); h = d['h'].astype(np.float32); W_, S_, E_, N_ = -8.80, 54.20, -8.36, 54.42
def main():
    global h
    p = lambda lon, lat: fpx(d, lon, lat); x0, y0 = (int(v) for v in p(W_, N_)); x1, y1 = (int(v) for v in p(E_, S_)); x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, h.shape[1]), min(y1, h.shape[0]); c = h[y0:y1, x0:x1]; k = 2; m = np.zeros((c.shape[0] * k, c.shape[1] * k), np.uint8)
    for e in json.load(open('/opt/m/osm/coast.json'))['elements']: q = np.array([p(g['lon'], g['lat']) for g in e['geometry']]); cv2.polylines(m, [np.round((q - (x0, y0)) * k * 16).astype(np.int32)], False, 255, 1, cv2.LINE_8, 4)
    f = np.zeros((m.shape[0] + 2, m.shape[1] + 2), np.uint8); w = m.copy(); sea = np.zeros_like(m)
    for lon, lat in ((-8.70, 54.33), (-8.52, 54.29), (-8.60, 54.32)):
        q = ((np.array(p(lon, lat)) - (x0, y0)) * k).astype(int)
        if w[q[1], q[0]] == 0: cv2.floodFill(w, None, (int(q[0]), int(q[1])), 128, flags=4)
    sea = cv2.resize(cv2.GaussianBlur((w == 128).astype(np.float32), (0, 0), 1.6), (c.shape[1], c.shape[0]), interpolation=cv2.INTER_AREA); s = sea > .5; print('sea share', s.mean().round(3)); land = np.maximum(c, 1.2); bad = (c < .5) & ~s; print('land that the data calls sea', bad.mean().round(4)); land = np.where(s, 1.2, land); land = np.where(cv2.GaussianBlur(s.astype(np.float32), (0, 0), 6) > .02, np.minimum(land, cv2.GaussianBlur(land, (0, 0), 5)), land); a = 1 - cv2.GaussianBlur(sea, (0, 0), 1.5); c[:] = np.maximum(land, 1.6) * a - 6. * (1 - a); np.savez_compressed('/opt/m/geo/bay2.npz', **{**{k: d[k] for k in d.files}, 'h': h})
    v = cv2.applyColorMap((np.clip(c, 0, 120) * 2.1).astype(np.uint8), cv2.COLORMAP_VIRIDIS); v[s] = (110, 60, 20); [cv2.circle(v, tuple(int(a) for a in np.array(p(*g)) - (x0, y0)), 5, (0, 0, 255), -1) for g in json.load(open('/opt/m/osm/taxi.json'))['routes'][0]['geometry']['coordinates']]; cv2.imwrite('/tmp/claude-0/s/292214197196/scratchpad/dem.png', cv2.resize(v, None, fx=.4, fy=.4, interpolation=cv2.INTER_AREA))
main()
