"""Subtitles from the word times: broken at punctuation, two short lines at most."""
import re, sys; from times import *
def main(out):
    O = []; ts = lambda t: f'{int(t // 3600):02d}:{int(t // 60 % 60):02d}:{int(t % 60):02d},{int(round(t % 1 * 1000)) % 1000:03d}'
    for i, x in enumerate(TL, 1):
        W = x['text'].split(); n = len(W); S = [w + LEAD for w in x['words']]; e_ = S[1:] + [E(i)]; ln = lambda p, q: len(' '.join(W[p:q])); best = [0.] + [1e9] * n; prev = [0] * (n + 1)
        for q in range(1, n + 1):
            for p in range(q):
                c = ln(p, q)
                if c > 80: continue
                e = W[q - 1][-1]; cost = best[p] + 1. + (0 if e in '.?!' or q == n else .5 if e in ',;:' else 2.6) + max(0, 26 - c) / 14 + max(0, c - 62) / 30 + sum(1.3 for w in W[p:q - 1] if w[-1] in '.?!' and c > 60)
                if cost < best[q]: best[q], prev[q] = cost, p
        q = n; Z = []
        while q: Z.append((prev[q], q)); q = prev[q]
        O += [[S[p], min(e_[q - 1], S[q - 1] + .30 + .075 * len(W[q - 1])), ' '.join(W[p:q])] for p, q in Z[::-1]]
    for a, b in zip(O, O[1:]): a[1] = min(max(a[1] + .35, a[0] + 1.1), b[0] - .04)
    def br(s):
        if len(s) <= 42: return s
        k = min((abs(m.start() - len(s) / 2) - (6 if s[m.start() - 1] in ',.' else 0), m.start()) for m in re.finditer(' ', s))[1]; return s[:k] + '\n' + s[k + 1:]
    O = [[a, b, s.replace('U S A', 'USA').replace('D N A', 'DNA')] for a, b, s in O]; open(out, 'w', encoding='utf-8').write('\n'.join(f'{n}\n{ts(a)} --> {ts(b)}\n{br(s)}\n' for n, (a, b, s) in enumerate(O, 1))); print(len(O), 'subtitles; shortest', round(min(b - a for a, b, _ in O), 2), 's; most characters a second', round(max(len(s) / (b - a) for a, b, s in O), 1))
main(sys.argv[1] if len(sys.argv) > 1 else HERE + '/../the-man-who-erased-himself.en.srt')
