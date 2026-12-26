"""When every passage, and every word in it, is spoken."""
import json, os, re
W = os.environ.get('TIMING', '/opt/m/work/'); HERE = os.path.dirname(os.path.abspath(__file__))
def passages():
    out = []
    for line in re.split(r'\n\s*\n', open(HERE + '/../script.txt', encoding='utf-8').read()):
        m = re.fullmatch(r'\s*\[pause\s+([\d.]+)\]\s*', line)
        if m: out[-1][1] = float(m[1])
        elif line.strip(): out.append([' '.join(line.split()), 1.6])
    return out
if os.path.exists(W + 'timing.json'): TL = json.load(open(W + 'timing.json'))
else:      # before the recording exists: an estimate
    TL = []; at = .3
    for t, p in passages(): d = len(t.split()) / 2.45 + .35 * len(re.findall(r'[.?!]', t)); TL.append(dict(start=at, end=at + d, text=t, words=None)); at += d + p
LEAD = 2.2      # picture before the first word
_n = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())
def P(n): return TL[n - 1]['start'] + LEAD
def E(n): return TL[n - 1]['end'] + LEAD
def Q(n, k): return P(n) + (E(n) - P(n)) * k
def at(n, word, k=0):
    """Time at which the k-th occurrence of a word starts in passage n."""
    x = TL[n - 1]; w = x['text'].split(); i = [j for j, a in enumerate(w) if _n(a).startswith(_n(word))]
    if not i: raise KeyError((n, word))
    i = i[k]
    if x.get('words'): return x['words'][i] + LEAD
    c = [len(a) + 1 for a in w]; return P(n) + (E(n) - P(n)) * sum(c[:i]) / sum(c)
END = TL[-1]['end'] + LEAD + 24.
def find(s): return next(i + 1 for i, x in enumerate(TL) if x['text'].startswith(s))
if __name__ == '__main__':
    for i, x in enumerate(TL): print(i + 1, round(P(i + 1), 1), round(E(i + 1), 1), x['text'][:60])
    print(END)
