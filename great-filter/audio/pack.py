"""Trims the original downloads to what the film uses and writes the credits.
  python3 audio/pack.py <dir of originals>   (after ORIG=<dir> python3 audio/mix.py)"""
import glob, json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); O = sys.argv[1]; SRC = f'{HERE}/src'; PAD = 0.25
used = json.load(open(f'{HERE}/../build/used.json')); fsd = json.load(open(f'{O}/fsd/all.json')); N = json.load(open(f'{HERE}/narration.json'))
MUSIC = {'mars': ('1. Mars.ogg', 'Mars, the Bringer of War'), 'venus': ('2. Venus.ogg', 'Venus, the Bringer of Peace'), 'jupiter': ('4. Jupiter.ogg', 'Jupiter, the Bringer of Jollity'), 'uranus': ('6. Uranus.ogg', 'Uranus, the Magician')}
def cut(src, a, b, dst, *more): subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', f'{a:.3f}', '-to', f'{b:.3f}', '-i', src, *more, '-sample_fmt', 's16', '-map_metadata', '-1', dst], check=True)
os.makedirs(SRC, exist_ok=True)
for f in glob.glob(f'{SRC}/*.flac'): os.remove(f)
ep = f'{O}/sutter/episode.wav'  # decoded once, so that every cut is exact
if not os.path.exists(ep): subprocess.run(['ffmpeg', '-loglevel', 'fatal', '-i', f'{O}/sutter/20250121-365DoA.mp3', '-ac', '1', ep], check=True)
for n, l in enumerate(N['lines']): cut(ep, l['from'] - PAD, l['to'] + PAD, f'{SRC}/voice-{n + 1:02d}.flac', '-ac', '1')
S = {}
for k, spans in used.items():
    m = []
    for a, b in sorted([max(0, a), b] for a, b in spans):
        if m and a < m[-1][1] + 1.5: m[-1][1] = max(m[-1][1], b)
        else: m.append([a, b])
    if k in MUSIC: p, meta = f'{O}/music/planets/{MUSIC[k][0]}', dict(title=f'Holst: The Planets. {MUSIC[k][1]}', author='The United States Air Force Heritage of America Band', licence='Public domain', url='https://opengameart.org/content/holst-the-planets-suite')
    elif k == 'nasa_sts82': p, meta = f'{O}/clips/{k}.wav', dict(title='STS-82 launch', author='NASA', licence='Public domain', url='https://archive.org/details/NasaLaunchAudio')
    else: d = fsd[k]; p, meta = f'{O}/clips/{k}.wav', dict(title=d['title'].strip(), author=d['uploader'], licence='CC0' if 'zero' in d['license'] else 'CC BY 3.0', url=f'https://freesound.org/s/{k}/')
    S[k] = dict(meta, kept=[[round(a, 3), round(b, 3)] for a, b in m])
    for i, (a, b) in enumerate(m): cut(p, a, b, f'{SRC}/{k}-{i}.flac')
json.dump(S, open(f'{HERE}/sources.json', 'w'), indent=1, ensure_ascii=False)

with open(f'{HERE}/CREDITS.md', 'w') as f:
    f.write(f"""# Sound credits

Nothing in the soundtrack is synthesised or AI-generated.

## Voice

Paul M. Sutter, astrophysicist, from [Ask a Spaceman, episode 240: "Does the Great Filter Explain Why We're Alone?"](https://cosmoquest.org/x/365daysofastronomy/2025/01/21/jan-21st-does-the-great-filter-explain-why-were-alone/), as released by 365 Days of Astronomy on 21 January 2025 under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).

Changes: 28 passages were chosen from the episode, some placed in a different order, with pauses shortened or added and light EQ and compression. No words were altered. This is not an endorsement by the speaker or the podcast.

**The voice makes the finished film non-commercial.** Everything below allows commercial use.

## Music

Gustav Holst, *The Planets* (Mars, Venus, Jupiter, Uranus), played by The United States Air Force Heritage of America Band, recorded 1998. Public domain, via [OpenGameArt](https://opengameart.org/content/holst-the-planets-suite). Excerpted and mixed.

## Sound effects and rooms

All trimmed, levelled and equalised; some slowed down or sped up. The reverb comes from two recordings of a hand clap, one in a stairwell and one in a railway tunnel. CC BY 3.0 is [here](https://creativecommons.org/licenses/by/3.0/), CC0 [here](https://creativecommons.org/publicdomain/zero/1.0/).

| Recording | By | Licence |
| --- | --- | --- |
""")
    for k, v in sorted(S.items(), key=lambda q: (q[1]['licence'], q[1]['title'].lower())):
        if k not in MUSIC: f.write(f"| [{v['title'].replace('|', '/')}]({v['url']}) | {v['author']} | {v['licence']} |\n")
