"""Subtitles straight from the cue list: same times as the sound."""
import json, re, sys, soundfile as sf; R = __file__.rsplit('/t/', 1)[0]; sys.path.insert(0, R + '/t'); from lines import L, plain
T = {i: (c, plain(t)) for i, c, t in L}; WHO = dict(pa='P.A.', all='EVERYONE', double='OTHER BOBBIE', thib='MR. THIBODEAU', ames='MS. AMES'); out = []; seen = set(); CROWD = {}
for n, at in json.load(open(R + '/out/lines_at.json')):
    b = n if n in T else n.rsplit('_', 1)[0]; d = sf.info(f'{R}/voices/final/{n}.wav').duration
    if b not in T or b.startswith('x'): continue
    if n != b:
        if b in CROWD and at - CROWD[b] < 6: continue
        CROWD[b] = at
    if (b, round(at)) in seen: continue
    seen.add((b, round(at))); out.append([at, at + d, *T[b]])
out.sort(); f = lambda t: '%02d:%02d:%02d,%03d' % (t // 3600, t // 60 % 60, t % 60, round(t % 1 * 1000) % 1000); q = []; prev = None
for a, e, c, t in out:                                                       # long lines split at a sentence or comma
    P = [t]
    while max(map(len, P)) > 74:
        i = max(range(len(P)), key=lambda k: len(P[k])); s = P[i]; C = [m.end() for m in re.finditer(r'[.!?,…] ', s)] or [m.end() for m in re.finditer(' ', s)]; k = min(C, key=lambda z: abs(z - len(s) / 2) - (12 if s[z - 2] in '.!?' else 0)); P[i:i + 1] = [s[:k].strip(), s[k:].strip()]
    N = sum(map(len, P)); u = a
    for j, s in enumerate(P): v = u + (e - a) * len(s) / N; q.append([u, v + (.35 if j == len(P) - 1 else 0), (WHO.get(c, c.upper()) + ': ' if c != prev and j == 0 else '') + s]); u = v
    prev = c
for x, y in zip(q, q[1:]): x[1] = min(x[1], y[0] - .02) if y[0] > x[0] + .5 else x[1]
open(R + '/out/nobody_missing_ep1.srt', 'w').write('\n'.join(f'{i}\n{f(a)} --> {f(e)}\n{s}\n' for i, (a, e, s) in enumerate(q, 1))); print(len(q), 'captions')
