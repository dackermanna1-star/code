"""Sligo from OpenStreetMap footprints, as a model: walls, pitched roofs, streets, river.  python town.py -> /opt/m/work/town.npz.   x is east, z is south, metres from the hotel."""
import numpy as np, json, cv2, math, sys
O = (54.2732257, -8.4761271); K = 111320.; P = '/opt/m/osm/'; OUT = '/opt/m/work/'; HALF = 1000.; N = 5000
xy = lambda lat, lon: ((lon - O[1]) * K * math.cos(math.radians(O[0])), -(lat - O[0]) * 111250.)
PLACE = {'hotel': xy(*O), 'post': xy(54.27243, -8.47551), 'quayside': xy(54.27268, -8.47842), 'bus': xy(54.27172, -8.48253)}
PX = lambda p: ((np.asarray(p) + HALF) / (2 * HALF) * N)
def area(p): x, y = p[:, 0], p[:, 1]; return .5 * np.sum(x * np.roll(y, -1) - y * np.roll(x, -1))
def ears(p):
    """Triangulate a simple polygon."""
    I = list(range(len(p))); F = []; g = 0
    if area(p) < 0: I.reverse()
    cr = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    while len(I) > 3 and g < 2000:
        g += 1; ok = False
        for i in range(len(I)):
            a, b, c = I[i - 1], I[i], I[(i + 1) % len(I)]
            if cr(p[a], p[b], p[c]) <= 1e-9: continue
            if any(cr(p[a], p[b], p[q]) >= 0 and cr(p[b], p[c], p[q]) >= 0 and cr(p[c], p[a], p[q]) >= 0 for q in I if q not in (a, b, c)): continue
            F.append([a, b, c]); I.pop(i); ok = True; break
        if not ok: break
    if len(I) == 3: F.append(I)
    return F
def build():
    D = json.load(open(P + 'town.json'))['elements']; rng = np.random.default_rng(4); V, F, C, U = [], [], [], []; n = 0; info = []
    def quad(a, b, c, d, col, uv, k=1.):
        nonlocal n; V.extend([a, b, c, d]); C.extend([[*col, k]] * 4); U.extend(uv); F.extend([[n, n + 1, n + 2], [n, n + 2, n + 3]]); n += 4
    ground = np.zeros((N, N, 3), np.uint8)
    def lines(e): return np.array([xy(g['lat'], g['lon']) for g in e['geometry']])
    W = dict(motorway=15, trunk=13, primary=11, secondary=10, tertiary=9, residential=7, unclassified=6.5, living_street=6, pedestrian=6, service=4.5, footway=1.8, path=1.5, cycleway=2, steps=1.8, track=2.5)
    for e in D:
        t = e.get('tags', {})
        if e['type'] == 'way' and 'highway' in t and 'geometry' in e and t['highway'] in W: cv2.polylines(ground, [np.round(PX(lines(e)) * 16).astype(np.int32)], t.get('area') == 'yes', (255, 0, 0) if W[t['highway']] > 3 else (120, 0, 0), max(1, round(W[t['highway']] * N / (2 * HALF))), cv2.LINE_AA, 4)
    wt = np.zeros((N, N), np.uint8)
    for e in D:
        t = e.get('tags', {})
        if t.get('natural') == 'water' or t.get('waterway') == 'riverbank':
            if e['type'] == 'way' and 'geometry' in e: cv2.fillPoly(wt, [np.round(PX(lines(e)) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
            elif 'members' in e: cv2.polylines(wt, [np.round(PX(np.array([xy(g['lat'], g['lon']) for g in m['geometry']])) * 16).astype(np.int32) for m in e['members'] if m.get('geometry') and m['role'] != 'inner'], False, 90, 2, cv2.LINE_AA, 4)
    # rivers mapped as areas in pieces: fill the inside of outer rings by joining their ends
    for e in D:
        if 'members' in e and (e['tags'].get('natural') == 'water'):
            seg = [np.array([xy(g['lat'], g['lon']) for g in m['geometry']]) for m in e['members'] if m.get('geometry') and m['role'] != 'inner']
            while seg:
                r = seg.pop(0); ch = True
                while ch and np.hypot(*(r[0] - r[-1])) > .5:
                    ch = False
                    for i, q in enumerate(seg):
                        if np.hypot(*(q[0] - r[-1])) < .5: r = np.vstack([r, q[1:]]); seg.pop(i); ch = True; break
                        if np.hypot(*(q[-1] - r[-1])) < .5: r = np.vstack([r, q[::-1][1:]]); seg.pop(i); ch = True; break
                cv2.fillPoly(wt, [np.round(PX(r) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
            for m in e['members']:
                if m['role'] == 'inner' and m.get('geometry'): cv2.fillPoly(wt, [np.round(PX(np.array([xy(g['lat'], g['lon']) for g in m['geometry']])) * 16).astype(np.int32)], 0, cv2.LINE_AA, 4)
    occ = np.zeros((N, N), np.float32); m = 0
    for e in D:
        t = e.get('tags', {})
        if 'building' not in t or e['type'] != 'way' or 'geometry' not in e: continue
        p = lines(e)[:-1]
        if len(p) < 3 or np.abs(p).max() > HALF: continue
        A = area(p); p = p if A > 0 else p[::-1]; A = abs(A)
        if A < 8: continue
        lv = float(t['building:levels'].split(';')[0]) if t.get('building:levels', '').replace('.', '').isdigit() else (1 if A < 40 else 2 + (rng.random() < .45) if A < 700 else 2); h = lv * 3. + .6 + rng.random() * .8; tone = .62 + rng.random() * .16; c = np.array([tone, tone * (.985 + .02 * rng.random()), tone * (.96 + .03 * rng.random())]); sd = rng.random(); cv2.fillPoly(occ, [np.round(PX(p) * 16).astype(np.int32)], h, cv2.LINE_AA, 4); d = 0.
        for i in range(len(p)):
            a, b = p[i], p[(i + 1) % len(p)]; l = float(np.hypot(*(b - a))); quad([a[0], 0, a[1]], [a[0], h, a[1]], [b[0], h, b[1]], [b[0], 0, b[1]], c, [[d + sd * 100, 0], [d + sd * 100, h], [d + l + sd * 100, h], [d + l + sd * 100, 0]], 1.); d += l
        (cx, cy), (rw, rh), an = cv2.minAreaRect(p.astype(np.float32)); rc = np.array([.30, .315, .34]) * (.8 + .45 * rng.random())
        if A / max(rw * rh, 1) > .82 and min(rw, rh) < 16 and A < 900:
            a = math.radians(an); ux, uy = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
            if rw < rh: ux, uy, rw, rh = uy, ux, rh, rw
            o = .25; q = lambda s, t, y: [cx + ux[0] * s * (rw / 2 + o) + uy[0] * t * (rh / 2 + o), y, cy + ux[1] * s * (rw / 2 + o) + uy[1] * t * (rh / 2 + o)]; top = h + min(rh * .42, 5.5)
            A1, A2, B1, B2, R1, R2 = q(-1, -1, h - .1), q(1, -1, h - .1), q(-1, 1, h - .1), q(1, 1, h - .1), q(-1, 0, top), q(1, 0, top); z = [[-1, -1]] * 4; quad(A1, A2, R2, R1, rc, z); quad(B2, B1, R1, R2, rc, z); quad(A1, R1, R1, B1, c, z); quad(B2, R2, R2, A2, c, z)
            if rng.random() < .75 and rw > 5: ch = np.array(q(.86 if rng.random() < .5 else -.86, 0, top)); s = .45; b = [ch + np.array([x * s, y, w * s]) for x, w in ((-1, -1), (1, -1), (1, 1), (-1, 1)) for y in (-.6, 1.1)]; [quad(b[2 * i], b[2 * i + 1], b[(2 * i + 3) % 8], b[(2 * i + 2) % 8], c * .8, z) for i in range(4)]; quad(b[1], b[3], b[5], b[7], c * .5, z)
        else:
            for f in ears(p): V.extend([[p[i][0], h, p[i][1]] for i in f]); C.extend([[*(rc * 1.25), 1.]] * 3); U.extend([[-1, -1]] * 3); F.append([n, n + 1, n + 2]); n += 3
        m += 1
    V = np.array(V, np.float32); F = np.array(F); a = np.zeros_like(V); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(a, F[:, k], fn)
    nr = a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9); up = np.array(U)[:, 0] < 0; nr[up & (nr[:, 1] < 0)] *= -1
    f = occ > 0; ao = 1 - .55 * cv2.GaussianBlur(f.astype(np.float32), (0, 0), 6) - .3 * cv2.GaussianBlur(np.minimum(occ / 12, 1), (0, 0), 22); ground[..., 1] = wt; ground[..., 2] = np.clip(ao * 255, 0, 255)
    np.savez_compressed(OUT + 'town.npz', V=V, F=F.astype(np.int32), N=nr.astype(np.float32), C=np.array(C, np.float32), U=np.array(U, np.float32), ground=ground, **{'p_' + k: np.array(v) for k, v in PLACE.items()}); print(m, 'buildings', V.shape, F.shape, PLACE); cv2.imwrite('/tmp/claude-0/s/292214197196/scratchpad/ground.jpg', cv2.resize(np.dstack([ground[..., 1], ground[..., 0], (occ * 14).clip(0, 255).astype(np.uint8)]), (1600, 1600), interpolation=cv2.INTER_AREA))
if __name__ == '__main__': build()
