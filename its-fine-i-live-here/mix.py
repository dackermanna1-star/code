"""Narration + very quiet synthesized city beds + the neighbour's cello. Beds sit ~25 dB under the voice."""
import json, sys, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly
SR = 48000; R = np.random.default_rng(11)
def bp(x, lo, hi, o=2):
    if lo: x = sosfilt(butter(o, lo, "high", fs=SR, output="sos"), x)
    if hi: x = sosfilt(butter(o, hi, "low", fs=SR, output="sos"), x)
    return x
def unit(x): return x/(np.sqrt((x**2).mean())+1e-9)
def db(v): return 10**(v/20)
def slow(n, period, lo=0, hi=1):
    k = max(4, int(n/SR/period)+3); return np.clip(np.interp(np.linspace(0, k-1, n), np.arange(k), R.uniform(lo, hi, k)), 0, None)
def hum(n): return unit(bp(np.cumsum(R.normal(0, 1, n))*.02+R.normal(0, .3, n), 45, 420))
def street(n):
    x = hum(n)*.9
    for _ in range(int(n/SR/7)):                       # cars going by at the end of the block
        d = int(SR*R.uniform(3, 6)); s = R.integers(0, max(1, n-d)); w = np.hanning(d)**1.5
        x[s:s+d] += bp(R.normal(0, 1, d), 160, 1400)[:n-s]*w[:n-s]*R.uniform(.8, 2.)
    return unit(x)
def rain(n):
    x = unit(bp(R.normal(0, 1, n), 900, 7000))*(.8+.4*slow(n, 3)); k = R.integers(0, n-400, int(n/SR*26))
    for i in k: f = R.uniform(900, 2600); t = np.arange(360)/SR; x[i:i+360] += np.sin(2*np.pi*f*t)*np.exp(-t*420)*R.uniform(.4, 2.2)
    return unit(x)
def tunnel(n): return unit(bp(R.normal(0, 1, n), 38, 170)*(.35+1.3*slow(n, 5))+.12*bp(R.normal(0, 1, n), 300, 1100)*slow(n, 6))
def train(n):
    x = bp(R.normal(0, 1, n), 45, 260)*1.1; t = 0
    while t < n-6000:
        for o in (0, int(.13*SR)):
            m = min(5200, n-t-o)
            if m > 0: x[t+o:t+o+m] += bp(R.normal(0, 1, m), 90, 700)*np.exp(-np.arange(m)/900)*3.2
        t += int(.92*SR)
    return unit(x)
def room(n): t = np.arange(n)/SR; return unit(.5*np.sin(2*np.pi*60*t)+.35*np.sin(2*np.pi*120*t+1)+.9*hum(n))
def crowd(n): return unit(bp(R.normal(0, 1, n), 220, 1500)*(.3+slow(n, .22)*slow(n, 1.7))+.5*hum(n))
def none(n): return np.zeros(n)
BG = dict(corner=(street, -41), apartment=(room, -47), platform=(tunnel, -37), evening=(street, -45), avenue=(street, -42), mural=(street, -44), night=(room, -44), street_noise=(street, -38), rooftop=(street, -46))
PL = dict(title=(street, -44), umbrella=(rain, -34), raymond_cu=(rain, -38), subway_car=(train, -37), eyeliner=(train, -37), empty_car=(tunnel, -36), showtime=(train, -36), basement=(crowd, -42), laundry=(rain, -36), jackhammer=(street, -33),
          doorman=(rain, -38), delivery=(rain, -38), upstate_bed=(none, 0), cow=(none, 0), bridge_train=(train, -38), museum=(room, -48), bodega_out=(room, -42), cello_window=(none, 0), airshaft_clap=(none, 0))

def main(tl, voice, cello_dir, out):
    T = json.load(open(tl)); v, _ = sf.read(voice); n = len(v); V = T["visual"]; ends = [x["t"] for x in V[1:]]+[T["duration"]]
    # voice: clear the mud, tame the peaks, settle at about -16 LUFS
    v = bp(v, 75, None); env = np.sqrt(np.convolve(v**2, np.ones(960)/960, "same"))+1e-6; lev = 20*np.log10(env); ref = np.percentile(lev[lev > -50], 80)
    g = -np.clip(lev-(ref-4), 0, None)*.35; g = np.convolve(g, np.hanning(2400)/np.hanning(2400).sum(), "same"); v = v*db(g)
    import pyloudnorm as pl; v = v*db(-16.2-pl.Meter(SR).integrated_loudness(v))
    bed = np.zeros(n); i = 0
    silent = {"h05x", "h06"}                           # upstate: nothing at all, which is the problem
    while i < len(V):
        f, lv = (PL.get(V[i]["name"]) if V[i]["kind"] == "i" else None) or BG[V[i]["bg"]]; j = i
        if V[i]["line"] in silent or (V[i]["line"] == "h05" and V[i]["kind"] == "i"): f, lv = none, 0
        def key(x): 
            if x["line"] in silent or (x["line"] == "h05" and x["kind"] == "i"): return (none, 0)
            return (PL.get(x["name"]) if x["kind"] == "i" else None) or BG[x["bg"]]
        while j+1 < len(V) and key(V[j+1]) == (f, lv): j += 1
        a, b = int(V[i]["t"]*SR), min(n, int(ends[j]*SR)); fd = int(.35*SR); a0, b0 = max(0, a-fd//2), min(n, b+fd//2); m = b0-a0
        if f is not none and m > SR//2:
            x = f(m)*db(lv); k = min(fd, m//2); x[:k] *= np.linspace(0, 1, k); x[-k:] *= np.linspace(1, 0, k); bed[a0:b0] += x
        i = j+1
    at = lambda line, name=None: next(x["t"] for x in V if x["line"] == line and (name is None or x["name"] == name))
    def lay(file, t, lv, skip=0., dur=None, fin=.4, fout=2.5):
        x, _ = sf.read(f"{cello_dir}/{file}"); x = x[int(skip*SR):]; x = x[:int(dur*SR)] if dur else x; x = unit(x)*db(lv)
        a, b = int(fin*SR), min(len(x), int(fout*SR)); x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.linspace(1, 0, b)
        s = int(t*SR); m = min(len(x), n-s); bed[s:s+m] += x[:m]
    lay("cello_whole.wav", at("TITLE")-.1, -27, dur=7.5, fout=3)
    lay("cello_practice.wav", at("b05", "thumb_side"), -36, dur=at("b06")-at("b05", "thumb_side")+.3, fout=.6)
    lay("cello_whole.wav", at("b06")-.2, -31, dur=at("b08")-at("b06"), fout=4)
    lay("cello_whole.wav", at("i03")-.2, -33, dur=29)
    lay("cello_whole.wav", at("END")-.1, -27, dur=min(29, T["duration"]-at("END")), fout=3)
    y = v+bed; fade = int(.8*SR); y[-fade:] *= np.linspace(1, 0, fade)
    pk = np.abs(resample_poly(y, 2, 1)).max(); y *= min(1, db(-1.2)/pk)
    sf.write(out, np.stack([y, y], 1), SR, subtype="PCM_16"); print("mix %.1fs peak %.2f LUFS %.1f" % (n/SR, np.abs(y).max(), pl.Meter(SR).integrated_loudness(y)))
if __name__ == "__main__": main(*sys.argv[1:5])
