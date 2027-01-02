"""The neighbour's eight bars: an original cello line in D minor, rendered from a soundfont, heard through a wall."""
import subprocess, sys, numpy as np, soundfile as sf, mido
from scipy.signal import fftconvolve, butter, sosfilt
SF = "/usr/share/sounds/sf2/FluidR3_GM.sf2"; SR = 48000
N = dict(A2=45, Bb2=46, C3=48, Cs3=49, D3=50, E3=52, F3=53, G3=55, A3=57, Bb3=58, C4=60, Cs4=61, D4=62, E4=64, F4=65, G4=67, A4=69)
BARS = [[("D3",1),("A3",1),("F3",1)], [("G3",2),("F3",1)], [("E3",1),("G3",1),("Bb3",1)], [("A3",3)],
        [("D4",1),("C4",1),("A3",1)], [("Bb3",1.5),("A3",.5),("G3",1)], [("A3",1),("E3",1),("Cs3",1)], [("D3",3)]]
def notes(bars): return [n for b in bars for n in b]
def render(seq, out, bpm=58, start=.2, rough=0., wall=True, seed=3):
    """seq: notes or ('rest', beats). rough: timing and pitch untidiness of someone still learning it."""
    r = np.random.default_rng(seed); mid = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); mid.tracks.append(tr)
    tr.append(mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(bpm))); tr.append(mido.Message("program_change", program=42))
    ev = []; t = start*bpm/60
    for i, (n, d) in enumerate(seq):
        d = d*(1+rough*r.uniform(-.12, .3))
        if n != "rest":
            k = N[n]; v = int(62+16*np.sin(i/len(seq)*np.pi)+r.uniform(-5, 5)); ev += [(t, mido.Message("note_on", note=k, velocity=v)), (t+d*1.03, mido.Message("note_off", note=k))]
            ev.append((t, mido.Message("pitchwheel", pitch=int(r.normal(0, 900*rough)))))
            for s in np.arange(0, d, .05):
                ev.append((t+s, mido.Message("control_change", control=11, value=int(np.clip(70+45*np.sin(np.pi*min(1, (s/d)*.8+.12)), 0, 127)))))
                ev.append((t+s, mido.Message("control_change", control=1, value=int(min(1, s/.8)*46))))
        t += d
    ev.sort(key=lambda e: e[0]); last = 0
    for at, m in ev: tk = int(at*480); m.time = tk-last; last = tk; tr.append(m)
    mid.save("/tmp/_c.mid"); subprocess.run(["fluidsynth", "-ni", "-g", ".9", "-R", "0", "-C", "0", "-r", str(SR), "-F", "/tmp/_c.wav", SF, "/tmp/_c.mid"], check=True, capture_output=True)
    x = sf.read("/tmp/_c.wav")[0].mean(1); n = int(SR*1.9); ir = r.normal(0, 1, n)*np.exp(-np.arange(n)/SR*3.6); ir = sosfilt(butter(2, [180, 3200], "band", fs=SR, output="sos"), ir); ir /= np.sqrt((ir**2).sum())
    y = np.pad(x, (0, n))*.75 + np.pad(fftconvolve(x, ir), (0, n))[:len(x)+n]*.42
    y = sosfilt(butter(2, 1500 if wall else 4200, fs=SR, output="sos"), y); y = sosfilt(butter(2, 65, "high", fs=SR, output="sos"), y)
    sf.write(out, y/np.abs(y).max()*.7, SR); return len(y)/SR
if __name__ == "__main__":
    d = sys.argv[1]; full = notes(BARS)
    print("whole", render(full, f"{d}/cello_whole.wav", wall=False))
    print("practice", render(notes(BARS[:4])+[("D4",1),("C4",.6),("rest",1.2),("D4",1),("C4",.5),("rest",1.4)]+notes(BARS[:2]), f"{d}/cello_practice.wav", bpm=60, rough=.5))
