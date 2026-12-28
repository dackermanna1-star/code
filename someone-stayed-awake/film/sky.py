"""The sky of 780,000 years ago: every catalogued star moved back along its real path."""
import csv, numpy as np
def load(f):
    R = []
    for r in csv.DictReader(open(f)):
        try:
            d = float(r["dist"])
            if r["proper"] == "Sol" or d >= 99999: continue
            R.append((float(r["x"]), float(r["y"]), float(r["z"]), float(r["vx"]), float(r["vy"]), float(r["vz"]), float(r["mag"]), float(r["ci"] or .5), r["proper"] or (r["bayer"] + " " + r["con"]).strip(), r["rv"], r["con"], d))
        except ValueError: pass
    return R
def at(R, years):
    P = np.array([x[:3] for x in R]); V = np.array([x[3:6] for x in R]); m = np.array([x[6] for x in R]); d0 = np.linalg.norm(P, axis=1); Q = P + V * years; d = np.linalg.norm(Q, axis=1); return Q / d[:, None], m + 5 * np.log10(d / d0), d
if __name__ == "__main__":
    import sys
    R = load(sys.argv[1]); U, M, D = at(R, 0); print("now", [(R[i][8], round(M[i], 2)) for i in np.argsort(M)[:6]])
    for y in (-780000, -800000):
        U, M, D = at(R, y); print(y); [print("  %-22s mag %.2f (now %.2f) dist %.0f ly (now %.0f) rv %s dec %.0f" % (R[i][8], M[i], R[i][6], D[i] * 3.26, R[i][11] * 3.26, R[i][9], np.degrees(np.arcsin(U[i][2])))) for i in np.argsort(M)[:14]]
    U0, _, _ = at(R, 0); names = ["Sirius", "Vega", "Arcturus", "Betelgeuse", "Rigel", "Aldebaran", "Procyon", "Altair", "Polaris", "Dubhe", "Alkaid", "Alioth", "Pleione", "Alcyone", "Bellatrix", "Alnilam", "Antares", "Regulus", "Spica", "Capella", "Rigil Kentaurus"]
    U, M, D = at(R, -780000)
    for i, r in enumerate(R):
        if r[8] in names: print("%-16s now %.2f then %.2f  moved %.0f deg" % (r[8], r[6], M[i], np.degrees(np.arccos(np.clip(U[i] @ U0[i], -1, 1)))))
