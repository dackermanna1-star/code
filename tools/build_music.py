"""Cuts the score out of the original recordings: node nothing, python3 tools/build_music.py <folder with the mp3s> .
Only trimmed, faded, brought to one loudness and packed smaller; nothing is added. Sources and licence: CREDITS.md."""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'mus')
B, M = 'Scott Buckley', 'Kevin MacLeod'
# cue: file, first second, seconds, title, by. A cue that is still wanted at its end begins again under its own last seconds
CUES = {
 'dream': ('sb/penumbra', 14, 100, 'Penumbra', B), 'baths': ('sb/unraveling', 0, 125, 'Unraveling', B), 'estate': ('km/Dark_Times', 0, 110, 'Dark Times', M), 'block': ('km/Spider_Eyes', 0, 108, 'Spider Eyes', M),
 'queue': ('km/Oppressive_Gloom', 0, 120, 'Oppressive Gloom', M), 'overpass': ('sb/shadows-and-dust', 18, 120, 'Shadows and Dust', B), 'dread': ('km/Redletter', 60, 95, 'Redletter', M), 'cistern': ('sb/decoherence', 12, 135, 'Decoherence', B),
 'lost': ('km/SCP_x6x__Hopes_', 0, 128, 'SCP-x6x (Hopes)', M), 'station': ('km/Decay', 0, 95, 'Decay', M), 'line': ('sb/signal-to-noise', 0, 145, 'Signal to Noise', B), 'verge': ('km/Long_Note_Two', 20, 110, 'Long Note Two', M),
 'forest': ('sb/permafrost', 0, 135, 'Permafrost', B), 'camp': ('sb/eyes-in-the-void', 0, 112, 'Eyes In The Void', B), 'hollow': ('sb/memories-of-stone', 0, 135, 'Memories Of Stone', B), 'hole': ('sb/katabasis-i', 0, 145, 'The Weight of Air – Katabasis I', B),
 'climb': ('sb/katabasis-ii', 0, 125, 'The Weight of Air – Katabasis II', B), 'cordon': ('sb/balefire', 20, 125, 'Balefire', B), 'city': ('sb/incantation', 95, 150, 'Incantation', B), 'home': ('sb/hiraeth', 0, 110, 'Hiraeth', B), 'flight': ('sb/penumbra', 236, 176, 'Penumbra', B),
 'run_dog': ('sb/hour-of-the-witch', 138, 60, 'Hour Of The Witch', B), 'run_crowd': ('sb/nightfall', 150, 92, 'Nightfall', B), 'run_thing': ('km/Interloper', 78, 80, 'Interloper', M), 'run_long': ('sb/juggernaut', 108, 98, 'Juggernaut', B),
}
def run(*a): return subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-y', *a], capture_output=True, text=True).stderr
def loud(f, *cut): e = run(*cut, '-i', f, '-af', 'ebur128', '-f', 'null', '-'); return float(re.search(r'I:\s+(-?[\d.]+) LUFS', e[e.rindex('Summary'):])[1])
def make(kv):
    n, (f, at, d, title, by) = kv; src = f'{SRC}/{f}.mp3'; cut = ['-ss', str(at), '-t', str(d)]; g = -19 - loud(src, *cut); fast = n.startswith('run'); fi, fo = (.08, 3) if fast else (3.5 if at else .5, 7)
    run(*cut, '-i', src, '-af', f'volume={g:.2f}dB,alimiter=limit=.84:level=0,afade=t=in:d={fi}:curve=qsin,afade=t=out:st={d - fo}:d={fo}:curve=qsin', '-ac', '2', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', '-metadata', f'title={title}', '-metadata', f'artist={by}', '-metadata', 'copyright=CC BY 4.0', f'{OUT}/{n}.mp3')
    return n, {'d': d, 'xf': fo, 'title': title, 'by': by, 'from': at}, g
os.makedirs(OUT, exist_ok=True)
with ThreadPoolExecutor(3) as ex: R = list(ex.map(make, CUES.items()))
json.dump({n: i for n, i, _ in R}, open(f'{OUT}/index.json', 'w'), indent=0, ensure_ascii=False)
for n, i, g in R: print(f'{n:10} {i["d"]:4}s {g:+6.1f} dB  {os.path.getsize(f"{OUT}/{n}.mp3") / 1048576:.2f} MB  {i["title"]}')
