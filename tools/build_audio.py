"""Builds the sound set from recordings. usage: build_audio.py <npm_dir> <cache_dir> <out_dir> [name ...]
npm_dir holds the unpacked packages named in CREDITS.md; single clips of FSD50K (only those under CC0) and cuts of the USC sound effect archive (CC0) are fetched into cache_dir.
Nothing here makes a sound: it cuts, cleans, evens out and loops what somebody recorded. With names, only those are rebuilt."""
import sys, subprocess, os, json, re, urllib.request, urllib.parse, urllib.error, numpy as np, concurrent.futures as cf
from scipy.signal import butter, sosfiltfilt, resample_poly
from fractions import Fraction
N, K, O = sys.argv[1:4]; ONLY = sys.argv[4:]; SR = 44100
A = N + '/com.mavrodiev.asset-library/package/Sounds/'; E = A + 'Effects/'; S = A + 'Soundscape/'; B = N + '/game-sound-effects/package/public/sounds/'; I = B + 'impact-sounds/'; RP = B + 'rpg-audio/'; OG = B + 'opengameart/'; FS = B + 'freesound/'
os.makedirs(O, exist_ok=True); used = set(); loops = {}; long = set()
USC = {'ALRMBell_Old': ('SSE_Library_ALARMS', 'BELL/ALRMBell_Old style fire alarm bell; hand cranked_CS_USC'), 'ALRMSirn_Distant': ('SSE_Library_ALARMS', 'SIREN/ALRMSirn_Distant siren_CS_USC'), 'ALRMSirn_Single': ('SSE_Library_ALARMS', 'SIREN/ALRMSirn_Single air raid siren_CS_USC'), 'AMBPrisn_Interior': ('SSE_Library_AMBIENCE', 'PRISON/AMBPrisn_Interior prison background; mostly fan noise_CS_USC'), 'BIRDMisc-WINGS_Bird wings': ('SSE_Library_BELLS', 'MISC/BIRDMisc-WINGS_Bird wings flapping quickly; medium size_CS_USC'), 'BIRDMisc_Raven': ('SSE_Library_BIRDS', 'MISC/BIRDMisc_Raven scolding_CS_USC'), 'COMRadio_Small': ('SSE_Library_COMMUNICATIONS', 'RADIO/COMRadio_Small transistor radio scanning the dial_CHS_USC'), 'CREAMnstr_Deep': ('SSE_Library_CREATURES', 'MONSTER/CREAMnstr_Deep throated growls of a big cat slowed_CS_USC'), 'DESTRClpse_Mine': ('SSE_Library_DESTRUCTION', 'COLLAPSE/DESTRClpse_Mine tunnel collapsing; wooden beams_CS_USC'), 'DESTRClpse_Wall': ('SSE_Library_DESTRUCTION', 'COLLAPSE/DESTRClpse_Wall falls down from fire damage_CS_USC'), 'DESTRClpse_Wooden': ('SSE_Library_DESTRUCTION', 'COLLAPSE/DESTRClpse_Wooden building collapses quickly_CS_USC'), 'DOORPrisn_Jail': ('SSE_Library_DOORS', 'PRISON/DOORPrisn_Jail door squeak; could be other large door_CS_USC'), 'GLASCrsh_Large': ('SSE_Library_GLASS', 'CRASH & DEBRIS/GLASCrsh_Large pane of glass breaks; dull; sweetener_CS_USC'), 'Human heartbeat_CS': ('SSE_Library_HUMAN', 'HEARTBEAT/HMNHart_Human heartbeat_CS_USC'), 'MACHAmus_Wheel': ('SSE_Library_MACHINES', 'AMUSEMENT/MACHAmus_Wheel of fortune spins and stops; 2 takes_CS_USC'), 'MACHElev': ('SSE_Library_MACHINES', 'ELEVATOR/MACHElev_Elevator door open & close_CHS_USC'), 'MACHHvac': ('SSE_Library_MACHINES', 'HVAC/MACHHvac_Loud exhaust fan in large interior space_CS_USC'), 'MACHInd_Generator': ('SSE_Library_MACHINES', 'INDUSTRIAL/MACHInd_Generator building_CS_USC'), 'MACHInd_Metallic': ('SSE_Library_MACHINES', 'INDUSTRIAL/MACHInd_Metallic pounding in factory_CS_USC'), 'MECHSwtch': ('SSE_Library_MECHANICAL', 'SWITCH/MECHSwtch_Footsteps; turning off several light switches_CS_USC'), 'METLCrsh_Heavy': ('SSE_Library_METAL', 'CRASH & DEBRIS/METLCrsh_Heavy metal objets crashing on stone floor;_CS_USC'), 'METLCrsh_Two': ('SSE_Library_METAL', 'CRASH & DEBRIS/METLCrsh_Two cars crash foley; good metallic bump_CS_USC'), 'METLImpt_Metal foley': ('SSE_Library_METAL', 'IMPACT/METLImpt_Metal foley for car crash; much crunching_CS_USC'), 'METLMisc-CAR CRUSHER': ('SSE_Library_METAL', 'MISC/METLMisc-CAR CRUSHER_Car body crushed by machine; leaks and moans_CS_USC'), 'METLMvmt-GIRDERS': ('SSE_Library_METAL', 'MOVEMENT/METLMvmt-GIRDERS_Steel girders wrench and tear; creaking metal_CS_USC'), 'MOVECrwd_Large': ('SSE_Library_MOVEMENT', 'CROWD/MOVECrwd_Large group marching_CS_USC'), 'R01-13': ('Red_Library_Animals_Dogs', 'R01-13-Dog Whimpering'), 'R01-27': ('Red_Library_Animals_Birds', 'R01-27-Great Horned Owl Hoot'), 'R01-28': ('Red_Library_Animals_Birds', 'R01-28-Pigeon Coos'), 'R01-52': ('Red_Library_Animals_Dogs', 'R01-52-Large Dog Barking'), 'R01-63': ('Red_Library_Animals_Dogs', 'R01-63-Dog Snarling and Attacking'), 'R03-02': ('Red_Library_Aircraft_Misc', 'R03-02-Helicopter Flying in Place'), 'R04-32': ('Red_Library_Foley_Props_4', 'R04-32-Wood Sticks Break'), 'R04-34': ('Red_Library_Animals_Birds', 'R04-34-Bird Songs'), 'R04-50': ('Red_Library_Metal', 'R04-50-Metal Scraping'), 'R05-14': ('Red_Library_Crowds_Indoor_1', 'R05-14-Indistinct Murmur'), 'R08-48': ('Red_Library_Crowds_Indoor_1', 'R08-48-Crowd in Reverberant Space'), 'R09-01': ('Red_Library_Doors', 'R09-01-Metal Door Slam'), 'R09-39': ('Red_Library_Doors', 'R09-39-Persistent Knocks'), 'R09-42': ('Red_Library_Doors', 'R09-42-Unlocking a Door with Key Jingle'), 'R09-46': ('Red_Library_Doors', 'R09-46-Variety of Door Knocks'), 'R09-60': ('Red_Library_Fire', 'R09-60-Furnace Flame'), 'R09-66': ('Red_Library_Fire', 'R09-66-Close Up Burning Fire'), 'R10-03': ('Red_Library_Ambience_2', 'R10-03-Noisy Room Tone'), 'R10-10': ('Red_Library_Footsteps_1', 'R10-10-Sliding Steps on Gravel'), 'R10-31': ('Red_Library_Footsteps_2', 'R10-31-Walking in Water'), 'R10-40': ('Red_Library_Footsteps_2', 'R10-40-Muffled Running or Jogging'), 'R10-46': ('Red_Library_Footsteps_2', 'R10-46-Running in Water'), 'R10-52': ('Red_Library_Foley_Props_1', 'R10-52-Large Object Dragged on Ground'), 'R10-53': ('Red_Library_Footsteps_2', 'R10-53-Slow Deliberate Footsteps'), 'R10-54': ('Red_Library_Footsteps_2', 'R10-54-Sliding Footsteps'), 'R10-56': ('Red_Library_Footsteps_2', 'R10-56-Footsteps on Metal Staircase'), 'R11-41': ('Red_Library_Footsteps_4', 'R11-41-Walking Up Metal Stairs'), 'R11-45': ('Red_Library_Animals_Dogs', 'R11-45-Growling Dog'), 'R15-24': ('Red_Library_Voices_Men_1', 'R15-24-Man Clearing Throat and Coughing'), 'R15-25': ('Red_Library_Voices_Men_1', 'R15-25-Man Coughing Once'), 'R16-13': ('Red_Library_Foley_Props_1', 'R16-13-Match Being Struck and Lit'), 'R16-20': ('Red_Library_Trains', 'R16-20-Train Wheels Clacking'), 'R16-33': ('Red_Library_Metal', 'R16-33-Chains Dragging'), 'R16-42': ('Red_Library_Metal', 'R16-42-Metal Scraping and Screeching'), 'R16-43': ('Red_Library_Metal', 'R16-43-Metal Rattling and Dragging'), 'R17-32': ('Red_Library_Trains', 'R17-32-Inside A Train'), 'R18-08': ('Red_Library_Doors', 'R18-08-Drawbridge Opens or Closes'), 'R18-26': ('Red_Library_Machines_2', 'R18-26-Open and Close Latches on Wooden Case'), 'R18-27': ('Red_Library_Sirens', 'R18-27-Classic Emergency Siren'), 'R18-28': ('Red_Library_Carts', 'R18-28-Hospital Gurney Near to Far'), 'R18-37': ('Red_Library_Doors', 'R18-37-Sliding Metal Door Closes'), 'R19-29': ('Red_Library_Impacts', 'R19-29-Banging, Open and Close Large Metal Door'), 'R19-37': ('Red_Library_Air_Industry', 'R19-37-Steam Hiss'), 'R19-40': ('Red_Library_Air_Industry', 'R19-40-Steam Hiss'), 'R20-05': ('Red_Library_Ambience_2', 'R20-05-Distant Traffic in City'), 'R20-06': ('Red_Library_Footsteps_4', 'R20-06-Crowd Walks on Sidewalk'), 'R20-21': ('Red_Library_Communications', 'R20-21-Telephone Rings - Metal Bell'), 'R20-27': ('Red_Library_Carts', 'R20-27-Large Metal Cart'), 'R20-33': ('Red_Library_Trains', 'R20-33-Train Cars Coupling'), 'R21-29': ('Red_Library_Voices_Men_1', 'R21-29-Train Station Announcements'), 'R21-33': ('Red_Library_Voices_Men_1', 'R21-33-Man Sobs'), 'R21-40b': ('Red_Library_Animals_Birds', 'R21-40b-Bird Wings Flapping'), 'R22-15': ('Red_Library_Nature_Wind', 'R22-15-Noisy Dull Wind'), 'R22-38': ('Red_Library_Foley_Props_3', 'R22-38-Crush Leaves and Twigs'), 'R23-15': ('Red_Library_Water_1', 'R23-15-Several Water Splashes'), 'R23-24': ('Red_Library_Water_2', 'R23-24-Person Swimming'), 'R23-25': ('Red_Library_Water_2', 'R23-25-Water Splash'), 'R23-30': ('Red_Library_Water_2', 'R23-30-Water Bubbling'), 'R23-40': ('Red_Library_Water_2', 'R23-40-Slow Waves'), 'R23-43': ('Red_Library_Water_2', 'R23-43-Water Against Wood'), 'R23-45': ('Red_Library_Water_2', 'R23-45-Jumping Into Water'), 'R24-17': ('Red_Library_Animals_Dogs', 'R24-17-Fast Dog Panting'), 'R24-18': ('Red_Library_Foley_Props_3', 'R24-18-Tent or Tarp Whoosh'), 'R26-04': ('Red_Library_Doors', 'R26-04-Castle Door or Gate'), 'R26-05': ('Red_Library_Creaks', 'R26-05-Very Large Door Creaks'), 'R26-07': ('Red_Library_Foley_Props_3', 'R26-07-Large Wooden Object Dragged on Wood Floor'), 'R26-10': ('Red_Library_Foley_Props_3', 'R26-10-Shaking Heavy Cloth'), 'R26-19': ('Red_Library_Foley_Props_4', 'R26-19-Foley Chains'), 'R26-22': ('Red_Library_Foley_Props_4', 'R26-22-Hitting Objects on Stone Wall with Breakage'), 'R27-08': ('Red_Library_Foley_Props_4', 'R27-08-Snap and Break Large Stick or Limb'), 'R27-14': ('Red_Library_Foley_Props_5', 'R27-14-Break Sticks and Twigs'), 'R27-24': ('Red_Library_Crashes', 'R27-24-Crashes - Wood and Glass'), 'R27-27': ('Red_Library_Nature_Wind', 'R27-27-Blustery Whistling Wind'), 'R27-45': ('Red_Library_Footsteps_4', 'R27-45-Footsteps on Hard Surface'), 'R28-03': ('Red_Library_Creaks', 'R28-03-Large Wood Ship Creaking'), 'R28-33': ('Red_Library_Voices_Men_2', 'R28-33-Man Long and Short Yells'), 'R28-55': ('Red_Library_Impacts', 'R28-55-Thumps on Large Hollow Wooden Surface'), 'R29-19': ('Red_Library_Machines_2', 'R29-19-Conveyor Belt with Workers or Large Machine'), 'R29-31': ('Red_Library_Creaks', 'R29-31-Slow Wood Floor Creaks'), 'R29-56': ('Red_Library_Animals_Dogs', 'R29-56-Large Dog Barks Outdoors'), 'R30-08': ('Red_Library_Foley_Props_5', 'R30-08-Big Wooden Scrape and Quick Movement'), 'R30-17': ('Red_Library_Footsteps_4', 'R30-17-Slow Hard Footsteps in Small Room'), 'R30-22': ('Red_Library_Doors', 'R30-22-Wood Door Hardware Variety'), 'R30-24': ('Red_Library_Nature_Rain', 'R30-24-Rain on Roof and Concrete'), 'R30-38': ('Red_Library_Animals_Birds', 'R30-38-Small Bird Calling'), 'ROCKCrsh': ('SSE_Library_ROCKS', 'CRASH & DEBRIS/ROCKCrsh_Heavy stone falling onto stone_CS_USC'), 'THUN_Rolling': ('SSE_Library_WEATHER', 'THUNDER/THUN_Rolling thunder rumble_CS_USC'), 'TRNBrake': ('SSE_Library_TRAINS', 'BRAKE/TRNBrake_Train wheels stopping hard; rusty squeaks_CS_USC'), 'TRNClak_Train coasts': ('SSE_Library_TRAINS', 'CLACK/TRNClak_Train coasts by at distance; then close;_CS_USC'), 'TRNMech_Freight': ('SSE_Library_TRAINS', 'MECHANISM/TRNMech_Freight train car bumps & couples; steam_CS_USC'), 'WATRFlow_Gentle': ('SSE_Library_WATER', 'FLOW/WATRFlow_Gentle river or stream flowing_CS_USC'), 'WATRStm_Large': ('SSE_Library_WATER', 'STEAM/WATRStm_Large burst of steam_CS_USC'), 'WATRStm_Steam': ('SSE_Library_WATER', 'STEAM/WATRStm_Steam or air hissing_CS_USC'), 'WATRTurb': ('SSE_Library_WATER', 'TURBULENT/WATRTurb_Flood waters big flood_CS_USC'), 'WHSTMech': ('SSE_Library_WHISTLES', 'MECHANICAL/WHSTMech_English train long whistle_CS_USC'), 'WINDDsgn_Light': ('SSE_Library_WIND', 'DESIGNED/WINDDsgn_Light wind with metal squeaks; sign or porch_CS_USC'), 'WIND_Whistling': ('SSE_Library_WIND', 'GENERAL/WIND_Whistling wind; good rumble_CS_USC')}

# ---- sources
def get(url, f):
    if not os.path.exists(f):
        os.makedirs(os.path.dirname(f), exist_ok=True); q = urllib.request.Request(url, headers={'User-Agent': 'curl/8'})
        with urllib.request.urlopen(q, timeout=120) as r, open(f + '.part', 'wb') as w:
            while b := r.read(1 << 20): w.write(b)
        os.rename(f + '.part', f)
    return f
def fsd(i):   # one clip of FSD50K by its Freesound number
    f = f'{K}/fsd/{i}.wav'; used.add(('fsd', str(i)))
    if not os.path.exists(f):
        for s in ('dev', 'eval'):
            try: return get(f'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/{s}/{i}.wav', f)
            except urllib.error.HTTPError: pass
        raise IOError(f'no clip {i}')
    return f
def usc(k):   # one tape cut of the USC sound effect archive, by its key in USC
    i, f = USC[k]; used.add(('usc', k)); return get(f'https://archive.org/download/{i}/' + urllib.parse.quote(f + '.flac'), f'{K}/usc/{i}/' + re.sub(r"[;?',]", '', f.split('/')[-1]).replace('&', 'and').replace(' ', '_') + '.flac')
def src(f):
    if isinstance(f, int): return fsd(f)
    if '/' not in f: return usc(f)
    used.add(('npm', f)); return f
def rd(f, a=0, d=None, ch=1):   # mono: (n,), stereo: (n, 2)
    c = ['ffmpeg', '-v', 'error', '-ss', str(a)] + (['-t', str(d)] if d else []) + ['-i', src(f), '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-']
    x = np.frombuffer(subprocess.run(c, capture_output=True, check=True).stdout, '<f4').astype(np.float64); return x.reshape(-1, 2) if ch == 2 else x

# ---- tools (all work along time, on mono or stereo)
def ax(f):   # let a mono function run over both channels
    def g(x, *a, **k): return np.stack([f(x[:, 0], *a, **k), f(x[:, 1], *a, **k)], 1) if x.ndim == 2 else f(x, *a, **k)
    return g
@ax
def flt(x, lo=None, hi=None, sl=1.0):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-9; g = np.ones_like(f)
    if lo: g *= 1 / np.sqrt(1 + (lo / f) ** (4 * sl))
    if hi: g *= 1 / np.sqrt(1 + (f / hi) ** (4 * sl))
    return np.fft.irfft(F * g, len(x))
@ax
def notch(x, fs, q=30):   # mains hum and its harmonics out of a recording
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    for h in fs: F *= 1 - np.exp(-.5 * ((f - h) / (h / q)) ** 2)
    return np.fft.irfft(F, len(x))
def rate(x, r):
    if abs(r - 1) < 1e-6: return x
    q = Fraction(r).limit_denominator(60); return resample_poly(x, q.denominator, q.numerator, axis=0)
def mono(x): return x.mean(1) if x.ndim == 2 else x
def kw(x):   # loudness as the ear hears it, roughly: K weighting, loudest 400 ms
    y = mono(x); F = np.fft.rfft(y); f = np.fft.rfftfreq(len(y), 1 / SR) + 1e-9; g = 1 / np.sqrt(1 + (60 / f) ** 4) * np.sqrt((1 + (f / 1500) ** 2 * 1.58) / (1 + (f / 1500) ** 2)); y = np.fft.irfft(F * g, len(y)) ** 2
    w = min(len(y), int(.4 * SR)); c = np.cumsum(np.concatenate([[0], y])); return 10 * np.log10(max((c[w:] - c[:-w]).max() / int(.4 * SR), 1e-12))
def loud(x, L, top=.77, give=1.5):   # to a loudness, but never so far that more than the very tips have to give
    x = x * min(10 ** ((L - kw(x)) / 20), give * top / (np.abs(x).max() + 1e-9)); return x if np.abs(x).max() < top else lim(x, top)
def even(x, L):   # a bed: loudness of the whole
    y = mono(x); F = np.fft.rfft(y); f = np.fft.rfftfreq(len(y), 1 / SR) + 1e-9; g = 1 / np.sqrt(1 + (60 / f) ** 4) * np.sqrt((1 + (f / 1500) ** 2 * 1.58) / (1 + (f / 1500) ** 2)); r = 10 * np.log10((np.fft.irfft(F * g, len(y)) ** 2).mean() + 1e-12); x = x * 10 ** ((L - r) / 20); return x if np.abs(x).max() < .55 else lim(x, .55)
def lim(x, top=.77):   # soft shoulder: only what sticks out is bent
    a = np.abs(x); k = top * .72; y = np.where(a > k, k + (top - k) * np.tanh((a - k) / (top - k)), a); return np.sign(x) * y
def rms(x, t): return x * (t / (np.sqrt((mono(x) ** 2).mean()) + 1e-9))
def pk(x, t=.9): return x * t / (np.abs(x).max() + 1e-9)
def fade(x, a=.004, b=.05):
    x = x.copy(); s = (slice(None), None) if x.ndim == 2 else slice(None); i, j = min(len(x) // 3, int(a * SR)), min(len(x) // 2, int(b * SR))
    if i: x[:i] *= (np.sin(np.linspace(0, np.pi / 2, i)) ** 2)[s]
    if j: x[-j:] *= (np.cos(np.linspace(0, np.pi / 2, j)) ** 2)[s]
    return x
@ax
def clean(x, amt=1.0, floor=.06, pct=15, prof=None):   # the noise of the room and the recorder: what is there in the quietest moments is taken off everywhere
    n, h = 1024, 256; y = np.pad(x, (n, n)); k = 1 + (len(y) - n) // h; w = np.hanning(n + 1)[:n]; ix = np.arange(n)[None] + h * np.arange(k)[:, None]; F = np.fft.rfft(y[ix] * w, axis=1); M = np.abs(F); q = M[4:-4] if k > 12 else M; q = q[q.sum(1) > 1e-7] if (q.sum(1) > 1e-7).any() else q
    nz = np.percentile(q, pct, axis=0) if prof is None else prof; nz = np.convolve(nz, np.ones(5) / 5, 'same'); G = np.clip(1 - (amt * 2.0 * nz / (M + 1e-12)) ** 1.5, floor, 1); G[1:] = np.maximum(G[1:], G[:-1] * .55); G = np.apply_along_axis(lambda g: np.convolve(g, [.25, .5, .25], 'same'), 1, G)
    o = np.zeros(len(y)); s = np.zeros(len(y)); Y = np.fft.irfft(F * G, n, axis=1) * w
    for i in range(k): o[i * h:i * h + n] += Y[i]; s[i * h:i * h + n] += w * w
    return (o / np.maximum(s, 1e-3))[n:n + len(x)]
def wr(n, x, q=4, sr=SR):
    if n not in loops: x = np.concatenate([np.zeros((int(.006 * SR),) + x.shape[1:]), x - x.mean(0), np.zeros((int(.012 * SR),) + x.shape[1:])])   # the codec needs a breath before a hard attack
    if len(x) > 2.4 * SR: long.add(n)   # stays packed until it is wanted
    ch = 2 if x.ndim == 2 else 1; x = x - x.mean(0); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-ar', str(sr), *(['-joint_stereo', '1'] if ch == 2 else []), '-q:a', str(q), '-map_metadata', '-1', f'{O}/{n}.mp3'], input=x.astype('<f4').tobytes(), check=True)

# ---- shapes
def loop(x, L=22, xf=2.5):   # equal-power crossfaded loop, then .3 s of wrap-around so loopStart/End never hits codec padding
    n, k = int(L * SR), int(xf * SR)
    if len(x) < n + k: n = len(x) - k
    if n < k * 1.5: k = max(256, len(x) // 4); n = len(x) - k
    n -= n % 441   # whole samples at 32 kHz too
    y = x[:n].copy(); t = np.linspace(0, np.pi / 2, k); t = t[:, None] if x.ndim == 2 else t; y[:k] = x[:k] * np.sin(t) + x[n:n + k] * np.cos(t); return np.concatenate([y, y[:int(.3 * SR)]]), n / SR
def level(x, win=1.5, amt=.8):   # evens out a bed: a passing car or a loud bird is what gives a loop away
    e = mono(x) ** 2; w = int(win * SR); c = np.cumsum(np.concatenate([[0], e])); p = np.minimum(np.arange(len(e)) + w // 2, len(e)); m = np.maximum(np.arange(len(e)) - w // 2, 0); v = np.sqrt((c[p] - c[m]) / (p - m)) + 1e-6; g = (np.median(v) / v) ** amt; return x * (g[:, None] if x.ndim == 2 else g)
def trim(x, th=.012, tail=.04):
    a = np.abs(mono(x)); e = a > th * a.max(); i = np.argmax(e); j = len(x) - np.argmax(e[::-1]); return fade(x[max(0, i - 90):j + int(tail * SR)], .001, .02)
def stretch(x, f, win=.35, seed=1):   # phase-randomised extreme time stretch: turns a real recording into a pad
    r = np.random.default_rng(seed); w = int(win * SR) // 2 * 2; h = w // 2; W = (1 - np.linspace(-1, 1, w) ** 2) ** 1.25; o = np.zeros(int(len(x) * f) + w); p = 0.; i = 0
    while i + w < len(o) and p + w < len(x):
        s = x[int(p):int(p) + w] * W; F = np.fft.rfft(s); o[i:i + w] += np.fft.irfft(np.abs(F) * np.exp(1j * r.uniform(0, 2 * np.pi, len(F)))) * W; i += h; p += h / f
    return o[:i]
def env(x, lo=180, hi=9000, ms=6):
    y = sosfiltfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x) ** 2; k = np.hanning(int(SR * ms / 1000)); return np.sqrt(np.convolve(y, k / k.sum(), 'same')) + 1e-9
def events(x, gap=.22, lo=180, pre=.12, most=.6):   # single events in a long recording: (start, end, how far above the noise, level)
    h = int(SR * .002); Q = 20 * np.log10(env(x, lo)[::h]); nf = max(np.percentile(Q, 12), Q.max() - 70); g = int(gap / .002); out = []; u = np.zeros(len(Q), bool)
    for j in np.argsort(-Q):
        if Q[j] < nf + 9: break
        if not u[max(0, j - g):j + g].any(): u[j] = True; out.append(j)
    out.sort(); r = []; st = []
    for q, j in enumerate(out):   # back to where each begins (a heel comes before its ball), and never into the one before
        a = j
        while a > 0 and j - a < pre / .002 and Q[a] > max(nf + 3, Q[j] - 26): a -= 1
        st.append(max(a, (out[q - 1] + j) // 2) if q else a)
    for q, j in enumerate(out):
        nx = st[q + 1] - 8 if q + 1 < len(out) else len(Q) - 1; b = j; l = 0
        while b < min(nx, len(Q) - 1) and b - j < most / .002:
            l = l + 1 if Q[b] < nf + 4 else 0
            if l > 12: break
            b += 1
        if b - j > 40: b = j + 30 + int(np.argmin(np.convolve(Q[j + 30:b + 1], np.ones(9) / 9, 'same'))) if Q[b] > Q[j + 30:b + 1].min() + 8 else b   # the next one was on its way: stop at the lull
        r.append((st[q] * h, b * h, Q[j] - nf, Q[j]))
    return r
def talk(x):   # the archive's tapes have a man saying what comes next, sometimes in the middle: where is a voice? -> [(from, to) s], with room around it
    y = flt(x, 90, 1400)[::5]; sr = SR / 5; n, h = 440, 88; k = (len(y) - n) // h
    if k < 8: return []
    F = np.lib.stride_tricks.sliding_window_view(y, n)[::h] * np.hanning(n); S = np.abs(np.fft.rfft(F, 1024)) ** 2; A = np.fft.irfft(S); w = np.fft.irfft(np.abs(np.fft.rfft(np.hanning(n), 1024)) ** 2); a = A / (A[:, :1] + 1e-12) / (w / w[0] + 1e-6); a = a[:, int(sr / 260):int(sr / 80)]
    p, l = a.max(1), a.argmax(1) + int(sr / 260); e = (F ** 2).sum(1); on = e > max(np.median(e) * 4, e.max() * 3e-4); R = []; c = 0
    for i in range(1, len(p)):
        if p[i] > .74 and on[i] and abs(l[i] - l[i - 1]) < l[i] * .10: c += 1
        else:
            if c * .01 >= .07: R.append(((i - c) * h / sr, i * h / sr))
            c = 0
    out = []
    for s, t in R:
        if out and s - out[-1][1] < 1.2: out[-1][1] = t; out[-1][2] += 1
        else: out.append([s, t, 1])
    return [(s - .8, t + .8) for s, t, q in out if q > 1]
def shape(x):   # what a short sound is like: its spectrum in rough bands, over three slices of time
    y = np.pad(x, (0, max(0, 9216 - len(x))))[:9216]; e = [np.geomspace(1, 1024, 13).astype(int)] * 3; return np.concatenate([[10 * np.log10((np.abs(np.fft.rfft(c * np.hanning(3072)))[a:b + 1] ** 2).mean() + 1e-9) for a, b in zip(q[:-1], q[1:])] for c, q in zip(y.reshape(3, -1), e)])
def cut(files, n, gap=.24, lo=180, amt=1.0, hp=45, hi=None, most=.6, pre=.12, len_=(.13, .62), snr=16, rel=9, fl=.05, late=.5, voice=False):
    """n different single events out of several recordings: loud enough over the noise, near the usual level, unlike one another"""
    P = []
    for f in files:
        f, a, d = (f + (0, None))[:3] if isinstance(f, tuple) else (f, 0, None); x = flt(rd(f, a, d), hp, hi); V = talk(x) if f in USC and not voice else []; y = clean(x, amt, fl) if amt else x; ev = [e for e in events(x, gap, lo, pre, most) if e[2] > snr and len_[0] < (e[1] - e[0]) / SR < len_[1] and not any(e[0] / SR < t and e[1] / SR > s for s, t in V)]
        if not ev: continue
        c = [(np.cumsum(q := y[e[0]:e[1]] ** 2) / (q.sum() + 1e-12)).searchsorted(.5) / max(1, e[1] - e[0]) for e in ev]; ev = [e for e, u in zip(ev, c) if u < late] or ev
        m = np.median([e[3] for e in ev]); P += [(e[2] - 1.2 * max(0, abs(e[3] - m) - 2), y[max(0, e[0] - 40):e[1] + 300]) for e in ev if abs(e[3] - m) < rel]
    P.sort(key=lambda p: -p[0]); P = P[:max(n * 4, 12)]; V = [shape(pk(p[1])) for p in P]; T = [0]
    while len(T) < min(n, len(P)): T.append(max((i for i in range(len(P)) if i not in T), key=lambda i: min(np.abs(V[i] - V[j]).mean() for j in T) + P[i][0] * .05))
    return [P[i][1] for i in T]
def cutset(name, files, n=6, L=-22, q=4, fd=(.0015, .05), eq=None, r=1, **k):
    X = [loud(fade(flt(rate(x, r), *eq) if eq else rate(x, r), *fd), L, give=2.5) for x in cut(files, n + 5, **k)]; X = sorted(X, key=lambda x: kw(x) < L - 4.5)[:n]; X = [x for i, x in enumerate(X) if i < min(n, 6) or kw(x) > L - 5]   # a mere click cannot be made loud: such a one goes last
    for i, x in enumerate(X): wr(f'{name}{i}', x, q)
    return len(X)
def bit(f, a=0, d=None, lo=45, hi=None, r=1, cl=0, fi=.004, fo=.10, th=.01):   # one stretch of one recording
    x = rd(f, a, d); x = clean(x, cl) if cl else x; return fade(flt(rate(trim(x, th) if th else x, r), lo, hi), fi, fo)
def many(name, L, P, q=4, **k):   # a set out of chosen places: (recording, from, how long, {more})
    for i, p in enumerate(P): wr(f'{name}{i}', loud(bit(*p[:3], **{**k, **(p[3] if len(p) > 3 else {})}), L), q)
def one(name, L, f, a=0, d=None, q=4, **k): wr(name, loud(bit(f, a, d, **k), L), q)
def mix(*P):   # layers: (sound, at second, gain)
    n = max(len(x) + int(t * SR) for x, t, g in P); o = np.zeros(n)
    for x, t, g in P: i = int(t * SR); o[i:i + len(x)] += x * g
    return o
def wide(f, a=0, L=20, off=None, m=.3, xf=2.5):   # a long recording of one place in mono: two different stretches of it make the two sides
    x = rd(f, a); n = int((L + xf + .1) * SR); o = int(off * SR) if off else len(x) - n; l = x[:n]; r = x[o:o + n] if o > SR * 3 else x[:n][::-1]; k = min(len(l), len(r)); return np.stack([l[:k] + m * r[:k], r[:k] + m * l[:k]], 1)
def bed(name, x, L=20, lufs=-24, lo=45, hi=None, r=1, ev=.8, win=1.5, xf=2.5, q=6):
    x = flt(rate(x, r), lo, hi); x = level(x, win, ev) if ev else x; y, s = loop(x, L, xf); loops[name] = round(s, 4); wr(name, even(y, lufs), q, 32000)
def babble(x, n, seed=3, c=(.09, .20)):   # speech that says nothing: its own syllables, out of order
    g = np.random.default_rng(seed); e = np.sqrt(np.convolve(x ** 2, np.ones(882) / 882, 'same')); th = np.percentile(e, 90) * .22; P = []; i = 0
    while i < len(x) - int(.25 * SR):
        k = int(g.uniform(*c) * SR); s = x[i:i + k]
        if e[i:i + k].mean() > th: P.append(fade(s if g.random() < .7 else s[::-1], .012, .02))
        i += k
    g.shuffle(P); o = np.zeros(int(n * SR)); t = 0
    for j, p in enumerate(P * 9):
        if t + len(p) >= len(o): break
        o[t:t + len(p)] += p; t += len(p) - 600 + (int(g.uniform(.08, .35) * SR) if g.random() < .16 else 0)
    return o
def hall(x, rt=1.8, dry=.25, seed=5):   # far away in a big room
    n = int(rt * SR); g = np.random.default_rng(seed); h = flt(g.standard_normal(n), 200, 2600) * np.exp(-6.9 * np.arange(n) / n); h /= np.sqrt((h ** 2).sum()); m = len(x) + n; y = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(h, m), m); y[:len(x)] += dry * x; return y

# ---- jobs
FT = E + 'Footsteps/Footsteps-'; M = S + 'Mid/Mid-'; T = S + 'Details/Detail-'; W = S + 'Bed/Bed-'; J = {}
def job(*names):
    def d(f): J[names[0]] = f; return f
    return d
def sets(tab):
    for n, (fl, k) in tab.items(): J[n] = lambda n=n, fl=fl, k=k: cutset(n, fl, **k)
sets({  # feet. w_: walking, r_: running. Eight different ones where she is most of the time
    'w_conc': ([(219673, 2.2, 6), 418545, 431902, 431893], dict(n=8)), 'r_conc': ([273115, 273113, 273110, 273103], dict(n=8)), 'w_tile': ([371015, 138071, 50725], dict(n=7)), 'r_tile': ([170505, 170501, 272547], dict(n=8)), 'w_wood': ([388504, 388509], dict(n=8)), 'r_wood': ([273406, 273407, 273400], dict(n=8)),
    'w_metal': (['R11-41', 'R10-56', 421134], dict(n=7, gap=.3)), 'r_metal': (['R10-56', 389659, 421141, 'R11-41'], dict(n=7)), 'w_gravel': ([398778, 419931, 364702], dict(hp=70, n=7)), 'r_gravel': ([401346, 394859], dict(hp=70, n=8)), 'w_dirt': ([321543, 353799], dict(n=7)), 'r_dirt': ([278926, 319225, 278925], dict(n=8)),
    'w_leaves': ([264470, 181728, 106115], dict(hp=75, n=8, gap=.3, most=.5)), 'r_leaves': ([421791, 179339, 320512], dict(hp=75, n=8, most=.4)), 'w_grass': ([48248, FT + 'Grass-Boots.ogg', 362249], dict(hp=80, n=7, gap=.3)), 'r_grass': ([426315, 48248], dict(hp=80, n=7, gap=.22, most=.35)), 'w_mud': ([30934, 148972], dict(hp=80, gap=.4, most=.7, len_=(.13, .8))), 'r_mud': ([148972, 30934], dict(hp=80, gap=.3, most=.4)),
    'w_soft': ([371017, 335760, 234855, FT + 'Carpet-Boots.ogg'], dict(hp=60, gap=.3, snr=12)), 'r_soft': (['R10-40', 335760], dict(gap=.2, most=.3)), 'w_rock': ([249922, 422756], dict(hp=65, gap=.3, snr=12)), 'r_rock': ([340454, 249922], dict(hp=65, most=.35, snr=12)), 'w_wade': (['R10-31', 321594], dict(hp=100, gap=.5, most=.9, len_=(.15, 1.), late=.6, snr=10)), 'r_wade': ([('R10-46', 3.2), 321594], dict(hp=100, gap=.25, most=.5, snr=8, late=.6)),
    'w_wet': ([173596, 189229, 404472], dict(hp=90, gap=.25)), 'r_wet': ([173596, 79874, 119086], dict(hp=90, gap=.22, most=.35)), 'w_boot': (['R10-53', ('R27-45', 0, 30), ('R30-17', 0, 40), 420400], dict(n=7, gap=.35)), 'r_boot': ([420400, ('R27-45', 0, 30), 'R10-53', ('R30-17', 0, 40)], dict(n=7, gap=.25, most=.32)), 'w_glass': ([404923, 376463, 422623, 208696], dict(hp=80, gap=.25, most=.5, snr=12)),
    'x_hard': ([('R10-54', 0, 60), 273384], dict(gap=.35, most=.4, late=.8, L=-26)), 'x_loose': ([('R10-10', 1), 221650], dict(gap=.4, most=.5, late=.8, snr=10, L=-26)), 'x_leaf': ([('R22-38', 5), 264470], dict(gap=.3, most=.45, late=.8, L=-26)), 'x_grate': ([258140, 421147, 421134], dict(gap=.2, most=.3, snr=9, hp=700, L=-28)),
    'clo': ([381656, (60380, 0, 7.5), (60381, 0, 7)], dict(n=8, gap=.4, most=.35, snr=10, lo=400, hp=220, late=.8, L=-28)), 'cl': ([('R26-10', 1), 381656], dict(n=8, gap=.6, most=.7, snr=12, hp=120, late=.8, len_=(.15, .8), L=-25)),
    'twig': ([144890, 144945, 109359, 319231, 319230, 'R27-14', 'R27-08'], dict(n=7, gap=.5, most=.45, len_=(.05, .6), hp=120)), 'latch': ([('R30-22', 8, 14), ('R18-26', 0, 30)], dict(gap=.6, most=.4, len_=(.05, .6), hp=120, L=-24)), 'keys': ([('R09-42', 5, 40), 119858, 102960], dict(n=5, gap=.7, most=1.1, len_=(.2, 1.3), hp=300, late=.8, L=-26)), 'torch': (['MECHSwtch'], dict(n=4, gap=.5, most=.25, len_=(.03, .3), hp=300, L=-28)),
    'rock': (['ROCKCrsh', ('R26-22', 3)], dict(n=8, gap=1.0, most=1.6, len_=(.15, 1.8), hp=30, lo=60, L=-18)), 'bark': (['R01-52', 'R29-56', 418156], dict(n=8, gap=.34, most=.42, len_=(.1, .5), hp=140, r=.94, L=-17)), 'tarp': ([('R24-18', 3)], dict(n=4, gap=1.2, most=1.2, len_=(.2, 1.4), hp=60, late=.8, L=-22)), 'rope': ([('R28-03', 1), 100400], dict(n=5, gap=.9, most=.9, len_=(.15, 1.1), hp=140, late=.8, snr=9, L=-25)),
    'paw': ([260808, 321935, 398731], dict(n=8, gap=.14, most=.12, len_=(.03, .2), hp=250, lo=600, snr=9, L=-28)), 'match': (['R16-13'], dict(n=3, gap=1, most=1.2, len_=(.2, 1.4), hp=200, late=.8, L=-26)), 'drag': (['R30-08'], dict(n=6, gap=.5, most=.75, len_=(.2, 1.), late=.9, hp=110, L=-22, fd=(.03, .15))), 'dr': ([FS + f'drip-{i}.mp3' for i in range(1, 5)] + [T + 'Drip.ogg'], dict(n=8, gap=.18, most=.35, len_=(.03, .5), hp=220, lo=600, snr=12, late=.9, L=-27)), 'coo': (['R01-28'], dict(voice=True, n=3, gap=1.4, most=1.6, pre=.8, len_=(.4, 2.), hp=250, late=.9, L=-28, fd=(.05, .2))),
    'heart': (['Human heartbeat_CS'], dict(n=3, gap=.62, most=.55, pre=.2, lo=40, hp=25, hi=300, amt=.6, len_=(.15, .8), late=.9, L=-20, fd=(.02, .12))), 'wh': ([('R26-22', 3), ('R28-55', 1)], dict(n=5, gap=.6, most=.6, L=-19)), 'crack': (['R27-08', 'R04-32'], dict(n=4, gap=.8, most=.9, len_=(.1, 1.), hp=60, L=-18)), 'knock': ([('R09-46', 0, 21)], dict(n=5, gap=.16, most=.2, len_=(.05, .3), hp=60, L=-22)),
    'bub': ([('R23-30', 4, 60)], dict(n=5, gap=.8, most=1.0, len_=(.25, 1.2), hp=70, late=.8, snr=9, L=-26, fd=(.03, .2))), 'swim': ([('R23-24', 1)], dict(n=4, gap=.9, most=1.2, len_=(.3, 1.4), hp=90, late=.8, snr=7, L=-25, fd=(.05, .25))),
})
F, X, C9 = 112557, 234335, 361869; br = dict(lo=260, hi=9000, cl=.8, fi=.035, fo=.07, th=0)
def breath(n, f, P, L=-27, **k): J[n] = lambda: many(n, L, [(f, a, b - a) for a, b in P], **{**br, **k})
breath('bi_f', F, [(8.40, 8.76), (9.91, 10.23), (10.46, 10.73), (10.97, 11.24), (11.62, 11.98), (12.40, 12.77), (13.18, 13.50), (13.89, 14.26), (14.68, 15.08)]); breath('bo_f', F, [(8.77, 9.19), (9.57, 9.91), (10.23, 10.46), (11.26, 11.61), (12.00, 12.39), (12.83, 13.18), (13.52, 13.89), (14.27, 14.67), (15.14, 15.56)])
breath('bi_r', X, [(3.33, 3.57), (3.89, 4.14), (4.71, 4.99), (5.47, 5.74), (6.05, 6.35), (2.80, 3.04)]); breath('bo_r', X, [(3.07, 3.33), (3.57, 3.89), (4.39, 4.71), (5.06, 5.47), (5.76, 6.05), (6.59, 6.89)])
breath('bi_c', C9, [(.10, 1.02), (2.68, 3.64), (5.31, 6.31), (8.18, 9.22)], hi=6000, fi=.08, fo=.12, L=-30); breath('bo_c', C9, [(1.10, 1.80), (3.67, 4.64), (6.38, 7.32), (9.26, 9.96)], hi=6000, fi=.08, fo=.14, L=-30)
J['gasp'] = lambda: many('gasp', -25, [(X, .92, .50), (425782, 9.96, .38), (F, 12.40, .37, dict(r=1.05, fi=.02)), (F, 14.68, .40, dict(r=.97, fi=.02))], **br)

@job('huh')      # he has heard something: a short rising "hm?", no word
def _(): many('huh', -23, [(427972, .50, .52), (427972, 10.36, .52), (218895, 13.68, .55, dict(r=1.04))], lo=90, hi=5000, cl=.6)
@job('shout')    # from far off, harsh, the words gone in the distance
def _(): many('shout', -18, [(328842, .95, .50, dict(r=.94)), (328842, 3.18, .45, dict(r=.90)), (45604, 0, None, dict(r=.93)), ('R28-33', 6.05, .75, dict(r=.96)), ('R28-33', 17.35, .8, dict(r=.92))], lo=180, hi=3000, cl=.7, fo=.14)
@job('cough')
def _(): many('cough', -22, [('R15-24', 1.92, .75), ('R15-25', 2.05, .75), (98676, .55, 1.2), ('R15-24', .28, .75)], lo=110, cl=.8, fo=.15)
@job('plead')
def _(): many('plead', -25, [(257711, 1.2, 1.1), (257711, 2.2, 1.4), ('R21-33', 5.85, 1.9)], lo=150, hi=4500, cl=.7, fo=.2)
@job('growl')
def _(): many('growl', -21, [('R11-45', 12.6, 1.7), ('R11-45', 17.2, 1.8), ('R11-45', 21.0, 1.7), ('R01-63', 9.2, 1.6)], lo=70, hi=9000, cl=.7, r=.92, fi=.05, fo=.2)
@job('whine')
def _(): many('whine', -25, [('R01-13', .6, 1.9), (235926, .25, .85), (235926, 1.45, .8), (118968, .45, .9)], lo=250, cl=.9, fi=.04, fo=.2)
@job('radio')    # a voice on a police set: the syllables are real, the words are not
def _():
    v = np.concatenate([rd(i) for i in (67628, 67635, 67650, 67660, 67669)]); h = rd('COMRadio_Small', 29.5, 9)
    for i, n in enumerate((1.7, 2.4, 1.3, 2.0)):
        x = flt(babble(v, n, 41 + i, (.07, .15)), 480, 2600, 1.6); x = np.tanh(rms(x, .2) * 2.2); k = len(x) + int(.34 * SR); s = flt(h[i * SR:i * SR + k], 700, 4200); s = fade(rms(s, .10), .004, .012); s[int(.16 * SR):-int(.14 * SR)] *= .32; wr(f'radio{i}', loud(mix((s, 0, 1), (x, .17, .30)), -24), 5)
@job('tannoy')   # an announcement in a hall so big that nothing is left of it but the voice
def _():
    x = rd('R21-29', 1, 28)
    for i, (n, r) in enumerate(((5.0, .92), (3.8, .88))): wr(f'tannoy{i}', loud(fade(hall(flt(rate(babble(x, n, 21 + i, (.10, .24)), r), 330, 2400, 1.4), 2.2), .01, .5), -21), 5)
@job('whistle')  # the guard's whistle, short; and the long one of the train
def _(): many('whistle', -20, [('WHSTMech', .1, 1.3, dict(r=2.6, fo=.05)), ('WHSTMech', 2.0, .9, dict(r=2.6, fi=.02, fo=.05)), ('WHSTMech', 5.3, 1.8, dict(r=2.6, fi=.02, fo=.03))], lo=500, hi=8000, th=0); one('trainwhistle', -20, 'WHSTMech', 0, 7.2, lo=300, fo=.3)
@job('pigeons')
def _():
    a = lambda f, t, d, r=1.: rate(clean(rd(f, t, d), .7), r); w = lambda x, L, lo=170: loud(fade(flt(x, lo), .01, .6), L)
    wr('pigeons0', w(mix((a(146328, .1, 3.8), 0, 1), (rms(a('R21-40b', 12.3, 5.5, 1.1), .05), .25, .9), (rms(a(146328, .1, 3.8, .87), .05), .5, .7)), -20), 5); wr('pigeons1', w(mix((rms(a('R21-40b', .2, 5.4, 1.12), .06), 0, 1), (rms(a('BIRDMisc-WINGS_Bird wings', 3.4, 2.2), .05), .4, .8)), -20), 5); wr('pigeons2', w(a('BIRDMisc-WINGS_Bird wings', 9.2, 2.4), -23), 5)
@job('crow')
def _(): many('crow', -24, [(135777, 1.75, 1.45), (135777, 3.6, 1.95), ('BIRDMisc_Raven', 3.0, 1.6)], lo=420, hi=7000, cl=1, fi=.04, fo=.25)
@job('owl')
def _(): many('owl', -26, [('R01-27', 2.5, 3.0), ('R01-27', 6.4, 2.9)], lo=170, hi=1500, cl=.9, fi=.08, fo=.3)
@job('creak')    # a big door, a big frame giving; `groan` is steel
def _(): many('creak', -23, [('R26-05', .3, 2.2), ('R26-05', 12.7, 2.2), ('R26-05', 20.6, 2.2), ('R26-05', 29.3, 2.4), ('R29-31', 4.9, 2.0)], lo=70, cl=.7, fi=.06, fo=.3)
@job('groan')
def _(): many('groan', -21, [('METLMvmt-GIRDERS', 8.0, 2.6), ('METLMvmt-GIRDERS', 21.6, 3.0), ('METLMvmt-GIRDERS', 33.0, 2.6), ('METLMvmt-GIRDERS', 46.0, 3.2)], lo=40, r=.8, fi=.12, fo=.6)
@job('squeal')
def _(): many('squeal', -22, [('R16-42', 1.8, 2.3), ('R16-42', 8.4, 2.3), ('R16-42', 18.0, 2.0), (394673, 6.2, 1.62)], lo=160, cl=.8, fi=.05, fo=.3)
@job('dragm')
def _(): many('dragm', -23, [('R16-43', 9.2, 1.0), ('R16-43', 11.4, 1.0), ('R16-43', 18.6, 1.0), ('R16-43', 23.4, 1.0), ('R04-50', 2.0, 1.0)], lo=80, cl=.6, fi=.03, fo=.2)
@job('gate')
def _(): many('gate', -20, [('R26-04', 6.4, 5.0), ('DOORPrisn_Jail', 5.4, 2.4), ('DOORPrisn_Jail', 10.2, 2.4), ('DOORPrisn_Jail', 15.7, 3.0), ('R18-08', 2.0, 5.6)], lo=45, cl=.5, fi=.05, fo=.4)
@job('slam')
def _(): many('slam', -18, [('R09-01', .92, 2.2), (OG + 'ground_slam-1.mp3', 0, None, dict(r=.7, hi=2500)), (OG + 'ground_slam-3.mp3', 0, None, dict(r=.7, hi=2500)), ('R27-24', 1.7, 1.6, dict(hi=5000)), ('METLCrsh_Heavy', 2.15, 1.4, dict(r=.72, hi=3500))], lo=35, fo=.4)
@job('shutter')  # steel coming down, and the ground
def _(): d = bit('R09-01', .92, 2.0, lo=40); wr('shutter0', loud(mix((rms(bit(347790, 1.0, 2.7, r=.8, lo=70, fo=.05), .10), 0, 1), (rms(d, .12), 3.0, 1.1)), -18), 4); one('shutter1', -18, 'R18-37', 0, 4.1, lo=45, fo=.5); one('shutter2', -18, 'R19-29', .25, 4.4, lo=45, fo=.4)
@job('chainrun')
def _(): many('chainrun', -20, [('R16-33', 0, 2.2), ('R16-33', 2.7, 2.6), ('R16-33', 6.0, 3.1)], lo=70, r=.88, fi=.02, fo=.3)
@job('ch')
def _(): many('ch', -24, [('R16-33', 12.4, 1.0), ('R16-33', 14.6, 1.0), ('R26-19', 4.6, 1.0), (386172, 0, None), (OG + 'chain-2.mp3', 0, 1.2)], lo=120, cl=.6, fi=.01, fo=.2)
@job('stonegrind')  # one stone let go of by another, then dragged
def _():
    k = bit('ROCKCrsh', .25, 1.6, r=.7, lo=35)
    for i, a in enumerate((5, 14, 26)): g = bit('R10-52', a, 2.2, r=.55, lo=40, hi=2600, fi=.25, fo=.9); wr(f'stonegrind{i}', loud(mix((rms(k, .10), 0, .7), (rms(g, .12), .12, 1)), -19), 4)
@job('collapse')
def _(): many('collapse', -17, [('DESTRClpse_Wall', 8.2, 7.0), ('DESTRClpse_Mine', 3.0, 7.0), ('DESTRClpse_Wooden', 0, 5.0)], lo=30, r=.9, fi=.02, fo=1.2)
@job('carcrush')
def _(): many('carcrush', -17, [('METLMisc-CAR CRUSHER', 4.4, 5.0), ('METLMisc-CAR CRUSHER', 10.6, 5.0), ('METLCrsh_Two', 0, 4.0), ('METLImpt_Metal foley', .4, 3.6)], lo=35, fi=.02, fo=.8)
@job('glassrain')
def _(): one('glassrain0', -23, 'GLASCrsh_Large', 0, 7.4, lo=120, fo=1.2); wr('glassrain1', loud(mix((rms(bit(346173, .4, 1.6, lo=100), .10), 0, 1), (rms(bit(336425, .5, 3.1, lo=300, fo=.6), .05), .5, .8), (rms(bit(347648, 8, 7, lo=900, cl=.8, fo=1.5), .03), 1.1, .7)), -20), 5); one('glassrain2', -21, 336425, 0, 3.6, lo=90, fo=.8)
@job('couple')
def _(): many('couple', -19, [('TRNMech_Freight', .5, 4.2), ('R20-33', .9, 2.6)], lo=35, fi=.03, fo=.9)
@job('brake')
def _(): many('brake', -20, [('TRNBrake', .05, 4.5), (87376, 7.0, 5.2)], lo=70, fi=.3, fo=.7)
@job('trainby')
def _(): one('trainby0', -17, E + 'Train/Train-Pass-By-Close.ogg', 9, 18, r=.85, lo=30, fi=3, fo=4, th=0); one('trainby1', -18, 'TRNClak_Train coasts', 22, 24, lo=35, fi=5, fo=5, th=0)
@job('carAlarm')
def _(): one('carAlarm', -22, 150981, 0, 8.7, lo=300, hi=6500, fo=.05)
@job('siren')
def _(): many('siren', -22, [('ALRMSirn_Distant', 1.0, 10.5), ('R18-27', .5, 11)], lo=250, hi=2600, fi=1.2, fo=3, cl=.5, th=0)
@job('airraid')  # and its last breath, running down
def _(): one('airraid', -20, 'ALRMSirn_Single', 25, 21, lo=120, hi=3500, fi=1.5, fo=5, th=0)
@job('alarmbell')
def _(): one('alarmbell', -21, 'ALRMBell_Old', 5.9, 6.4, lo=300, fo=.8, cl=.4)
@job('phone')    # two rings and the quiet between them, as a loop
def _(): x = clean(rd('R20-21', 5.2, 15.4), .9); bed('phone', x, 11.55, -26, lo=280, ev=0, xf=.3, q=4)
@job('flap')     # the board: hundreds of leaves falling over one another. A wheel of fortune is the same thing standing up
def _():
    a = lambda t, d, r: rms(bit('MACHAmus_Wheel', t, d, r=r, lo=260, fi=.05, fo=.7), .08)
    wr('flap0', loud(mix((a(1, 4.6, 1.5), 0, 1), (a(17.5, 4.2, 1.2), .25, .8), (a(5, 3.4, 1.9), .1, .6)), -23), 5); wr('flap1', loud(mix((a(20, 3.2, 1.4), 0, 1), (a(2, 3.0, 1.7), .3, .8)), -23), 5); wr('flap2', loud(a(9.5, 2.6, 1.3), -25), 5)
@job('curtain')
def _(): one('curtain', -24, 345102, .55, 1.0, lo=200, cl=.8)
@job('knocks')
def _(): one('knocks', -20, 'R09-39', .1, 8.0, lo=60, fo=.3)
@job('suitcase')
def _(): many('suitcase', -23, [('R30-08', .5, .9), ('R26-07', 6.2, .9), ('R18-26', 2.0, 1.2)], lo=80, cl=.6, fo=.2)
@job('shuffle')  # several hundred people taking one step
def _(): many('shuffle', -22, [('R20-06', 2.0, 1.1), ('R20-06', 7.1, 1.2), ('R20-06', 13.2, 1.1)], lo=60, r=.86, fi=.18, fo=.5, th=0)
@job('march')
def _(): bed('march', rd('MOVECrwd_Large', 8, 18), 14, -25, lo=50, xf=1)
@job('sp')
def _(): many('sp', -20, [(OG + 'splash-2.mp3', 0, None, dict(r=.92)), (OG + 'splash-3.mp3', 0, 2.2), (OG + 'splash-5.mp3', 0, None, dict(r=.85)), ('R23-15', 6.75, 1.4), ('R23-15', 3.1, 1.2), ('R23-25', 4.6, 1.2)], lo=70, fi=.02, fo=.35)
@job('plunge')
def _(): many('plunge', -17, [('R23-45', 1.0, 2.6), ('R23-45', 4.7, 2.0)], lo=40, fo=.7)
@job('wave')     # something under the water goes by
def _(): many('wave', -23, [('R23-40', 0, 5.4), ('R23-40', 7.2, 6.0)], lo=35, hi=3200, r=.8, fi=.9, fo=2.2, th=0)
@job('hiss')
def _(): many('hiss', -23, [(OG + 'hiss-1.mp3', 0, 2.4), ('R19-37', .3, 2.2), ('R19-40', 0, 2.6), (OG + 'hiss-4.mp3', 0, 2.4), ('WATRStm_Large', .1, 6.0, dict(r=1.1))], lo=150, fi=.02, fo=.9)
@job('notice')   # the air drawn in before something happens: a far thunder, backwards
def _(): x = rate(rd(E + 'Weather/Thunder-Distant-Rumble.ogg', 14.6, 6.0), 1.25)[::-1]; wr('swell', loud(fade(flt(x, 32, 420), 2.2, .22), -23), 5)
@job('thunder')
def _(): many('thunder', -19, [(E + 'Weather/Thunder-Distant-Rumble.ogg', 9, 14), (E + 'Weather/Thunder-Mid-Crack-Rumble.ogg', .8, 11), ('THUN_Rolling', 4, 15)], lo=28, fi=.4, fo=5, th=0)
for i, (n, p) in enumerate({'mh': ('impactMetal_heavy_00', .8), 'sf': ('impactSoft_heavy_00', .9), 'pl': ('impactPlate_heavy_00', .7)}.items()): J[n] = lambda n=n, p=p: many(n, -20, [(I + f'{p[0]}{i}.mp3', 0, None, dict(r=p[1])) for i in range(5)], lo=35)
for n, (L, f, k) in {'lever': (-22, OG + 'lever-1.mp3', {}), 'lever2': (-22, OG + 'lever-2.mp3', {}), 'breaker': (-18, E + 'Interior/Switch-Breaker-Heavy.ogg', dict(d=2.6)), 'hall1': (-18, E + 'Interior/Light-On-Hall-Heavy.ogg', {}), 'slamdoor': (-18, E + 'Doors/Door-Metal-Slam.ogg', {}), 'door': (-23, E + 'Doors/Door-Wood-Open-Close.ogg', dict(d=3)), 'creakdoor': (-23, E + 'Doors/Door-Creak-Short.ogg', dict(r=.8)), 'spark': (-22, E + 'Interior/Spark-Zap-Short.ogg', {}), 'boom': (-18, E + 'Moments/Boom-Low-Distant.ogg', dict(lo=26, fo=1)), 'crash': (-17, E + 'Impacts/Rubble-Debris-Crash.ogg', dict(fo=.6)), 'metalhit': (-19, E + 'Impacts/Metal-Hit.ogg', {}), 'glassbreak': (-19, E + 'Impacts/Glass-Break-Bottle.ogg', dict(fo=.4)), 'dirt': (-18, E + 'Impacts/Thud-Heavy-Dirt.ogg', {}), 'horn': (-20, E + 'Train/Train-Horn-Locomotive.ogg', dict(d=5, r=.8, hi=2600, fo=1.5)), 'car': (-22, OG + 'car_start-1.mp3', dict(d=4, r=.8, fo=.6)), 'wrench': (-22, OG + 'wrench-1.mp3', dict(r=.8)), 'flickon': (-24, E + 'Interior/Light-Tube-Flicker-On.ogg', dict(d=3)), 'liftdoor': (-21, 'MACHElev', dict(d=4.4)), 'whoosh': (-26, E + 'Moments/Whoosh-Stick.ogg', {})}.items(): J[n] = lambda n=n, L=L, f=f, k=k: one(n, L, f, **k)

# beds: the air of a place, in stereo and as long as it takes not to notice it coming round
def tame(n, f, a, L, d=None, ch=2, lufs=-24, **k): J[n] = lambda: bed(n, rd(f, a, d or L + 6, ch), L, lufs, **k)
def two(n, f, a, L, off=None, lufs=-24, m=.3, xf=2.5, **k): J[n] = lambda: bed(n, wide(f, a, L * k.get('r', 1), off, m, xf * k.get('r', 1)), L, lufs, xf=xf, **k)
two('wind', 'R22-15', .5, 22, 17, lo=55, hi=6000); tame('gust', E + 'Weather/Wind-Gust-Corridor.ogg', 1, 13, lo=70, ev=.5); two('windcity', 'R27-27', .5, 20, 17, lo=60, hi=6500, q=5); two('howl', 'WIND_Whistling', 1, 24, 28, lo=70, hi=1500, r=.9); two('leaves', 371719, .2, 11, lo=170, m=.2, ev=.6, q=5); two('hush', 'R10-03', .5, 9, r=.5, hi=150, lo=28, lufs=-34, ev=.9)
tame('rain', M + 'Rain-Steady-Close.ogg', 4, 22, lo=110); tame('rainin', M + 'Rain-Indoor-Cabin-Roof.ogg', .3, 12.5, d=15.8, lo=80, hi=4500); two('rainroof', 'R30-24', 3, 24, 45, lo=90, hi=7000, q=5); tame('storm', W + 'Storm-Rain-Thunder.ogg', 2, 26, lo=30, hi=2200, ev=.4)
tame('stream', W + 'Stream.ogg', 1, 14, lo=90); two('river', 'WATRFlow_Gentle', 2, 26, 50, lo=60); two('torrent', 'WATRTurb', 3, 20, 45, lo=40, hi=7000, q=5); two('fall', 44880, 0, 7, lo=45, xf=2); two('lap', 'R23-43', 1, 22, 23, lo=60, lufs=-27); two('under', 'R23-30', 4, 16, 60, r=.42, lo=35, hi=420, lufs=-25); tame('drips', T + 'Drip.ogg', 0, 9.2, d=11.8, lo=200, ev=0, lufs=-31, q=4)
two('traffic', 'R20-05', 1, 26, 52, lo=45, hi=2600, win=4); two('industry', 'MACHInd_Metallic', 1, 24, 25, lo=40, hi=1300, ev=.6); two('room', W + 'Room-Tone.ogg', 2, 18, 25, lo=40, hi=2600, lufs=-29); two('hall', 'AMBPrisn_Interior', .5, 9, lo=50, hi=2500, lufs=-27); two('crowd', 'R08-48', 2, 24, 40, lo=110, hi=5200)
@job('murmur')   # people a few rooms away; the same minute backwards on top of itself, so that no word survives
def _(): x = rd('R05-14', 1.5, 50); x = x + x[::-1]; n = int(23 * SR); l, r = x[:n], x[int(24 * SR):int(24 * SR) + n]; bed('murmur', np.stack([l + .3 * r, r + .3 * l], 1), 20, -24, lo=230, hi=1500, ev=.9)
tame('trainroll', 'R17-32', 1, 22, ch=1, lo=32); two('trainclack', 'R16-20', 1, 20, 24, lo=40); tame('rumble', M + 'Train-Rumble-Loop.ogg', 0, 22, d=14, r=.5, hi=240, lo=24); two('vent', 'MACHHvac', 1, 10, 11, lo=50, hi=5000); tame('machine', M + 'Ventilation-Hum.ogg', 24, 22, d=15, r=.5, hi=700, lo=35, q=3)
tame('gen', 'MACHInd_Generator', 1, 15, ch=1, lo=35, d=19); tame('neon', T + 'Neon-Hum.ogg', 1, 8, ch=1, lufs=-29); tame('tube', T + 'Tube-Buzz.ogg', 1, 8, ch=1, lufs=-29); tame('buzz', W + 'Room-Tone-Electrical-Buzz.ogg', 2, 12, ch=1, lufs=-29); tame('flicker', T + 'Tube-Flicker.ogg', 0, 9, ch=1, lufs=-31, ev=0)
tame('helicopter', 'R03-02', 2, 24, ch=1, lo=35, xf=1, d=34); tame('trolley', 'R18-28', 7, 14, ch=1, lo=60, d=34); tame('cart', 'R20-27', .5, 12, ch=1, lo=45, d=17); tame('rail', 'R29-19', 2, 20, ch=1, lo=50, d=40); tame('lift', 117620, 4, 13, ch=1, lo=35, hi=5000, ev=.9); tame('crank', 395042, 0, 5.05, ch=1, lo=80, ev=0, xf=.25, lufs=-26); tame('lorry', 21187, 0, .98, d=1.22, ch=1, lo=35, ev=0, xf=.18)
two('fire', 'R09-66', .5, 20, 25, lo=50, lufs=-26, ev=.5); two('furnace', 'R09-60', .2, 11, lo=35, hi=2500); tame('steam', 'WATRStm_Steam', .5, 14, ch=1, lo=180, lufs=-27); tame('crickets', W + 'Crickets-Night.ogg', 4, 20, lo=900, lufs=-31, q=5); tame('pant', 'R24-17', 4, 14, ch=1, lo=200, ev=.5, lufs=-28); tame('beastbreath', 'CREAMnstr_Deep', 1, 22, ch=1, lo=35, hi=3200, ev=.3, xf=1.5, d=30, lufs=-25); tame('signwind', 'WINDDsgn_Light', 1, 24, ch=1, lo=60, lufs=-27, ev=.4, q=4)
@job('birds')    # a wood in the morning: the wind in it from one recording, each voice from its own, each in its own place
def _():
    n = int(28 * SR); b = rd(W + 'Forest-Birds-Wind.ogg', .5, 28.6, 2)[:n]; o = rms(flt(b, 900), .02)
    for f, a, d, t, p, g in ((148155, .3, 7, 2, .75, .030), (397061, 2.2, 13, 9, .2, .022), ('R30-38', 2.6, 7.5, 1.5, .9, .010), ('R04-34', 2, 14, 13, .35, .012), (184870, .2, 2.6, 23.4, .6, .012)):
        x = fade(flt(clean(rd(f, a, d), 1), 1500, 9000), .3, .5); x = x * g / (np.sqrt(np.sort(x ** 2)[-len(x) // 6:].mean()) + 1e-9); i = int(t * SR); x = x[:n - i]; o[i:i + len(x)] += x[:, None] * np.array([np.cos(p * np.pi / 2), np.sin(p * np.pi / 2)])
    bed('birds', o, 25, -29, lo=300, ev=0, q=5)
@job('tv')       # a set left on with nobody in front of it: the hiss of an empty channel
def _(): x = rd('COMRadio_Small', 31.6, 5.2); bed('tv', x, 4, -29, lo=250, hi=9000, ev=.9, win=.6, xf=1)
@job('hole')     # the one thing nobody recorded: a low note, too big to have a beginning
def _():
    L = 24; t = np.arange(int((L + .3) * SR)) / SR; f = lambda h: round(h * L) / L; o = np.zeros((len(t), 2)); g = np.random.default_rng(14)
    for h, a in ((36.7, 1.), (55.0, .30), (73.4, .55), (110.1, .20), (146.8, .10), (220.2, .035)):
        for d, c in ((0, .5), (.17, .3), (-.21, .3)):
            for k in (0, 1): o[:, k] += a * c * np.sin(2 * np.pi * (f(h + d * h / 73) * t + g.random())) * (1 + .35 * np.sin(2 * np.pi * (t * int(g.integers(1, 4)) / L + g.random())))
    loops['hole'] = float(L); wr('hole', even(o, -24), 4)

FIRST = 'w_conc r_conc w_tile r_tile w_wet x_hard clo cl bi_c bo_c bi_f bo_f bi_r bo_r gasp dirt sf sp dr rain rainin rainroof howl room hall hush windcity traffic leaves hole creak huh cough torch keys latch trolley curtain w_boot swell hall1 heart steam fire'.split()
def run(n):
    loops.clear(); used.clear(); long.clear()
    try: J[n]()
    except Exception as e: return n, {}, set(), [], f'{type(e).__name__} {e} {getattr(e, "stderr", b"") or ""}'
    return n, dict(loops), set(used), list(long), ''
if __name__ == '__main__':
    todo = ONLY or list(J); meta = {}; src_ = {}; lg = set(); bad = [n for n in todo if n not in J]; old = json.load(open(f'{O}/index.json')) if ONLY and os.path.exists(f'{O}/index.json') else {}
    if bad: sys.exit('no such sound: ' + ' '.join(bad))
    with cf.ProcessPoolExecutor(2) as ex:
        for n, l, u, g, e in ex.map(run, todo): meta.update(l); src_[n] = sorted((k, os.path.relpath(str(v), N) if k == 'npm' else v) for k, v in u); lg |= set(g); e and print('FAIL', n, e, flush=True)
    al = sorted(f[:-4] for f in os.listdir(O) if f.endswith('.mp3')); lo = {k: v for k, v in {**old.get('loops', {}), **meta}.items() if k in al}; b = lambda n: re.sub(r'\d+$', '', n)
    lg = {n for n in lg | {n for n in old.get('long', []) if b(n) not in todo and n not in todo} if n in al and n not in lo}
    json.dump(dict(loops=lo, long=sorted(lg), all=al, first=[n for n in al if n in FIRST or b(n) in FIRST]), open(f'{O}/index.json', 'w'), separators=(',', ':')); print(len(al), 'files', sum(os.path.getsize(f'{O}/{n}.mp3') for n in al) / 1e6, 'MB'); f = f'{K}/sources.json'; json.dump({**(json.load(open(f)) if ONLY and os.path.exists(f) else {}), **src_}, open(f, 'w'), indent=0)   # what was made out of what, for CREDITS.md
