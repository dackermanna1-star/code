"""Build the compact word-vector table (GloVe 50d, public domain) used by the
language layer: most frequent words plus everything the lexicon mentions."""
import gzip, re, sys, numpy as np
src, lex, n = sys.argv[1], sys.argv[2:], 12000
want = set(re.findall(r"[a-z]{2,}", " ".join(open(p).read().lower() for p in lex)))
words, rows = [], []
with gzip.open(src, 'rt', encoding='utf8') as f:
    next(f)
    for i, line in enumerate(f):
        w, *v = line.rstrip().split(' ')
        if not re.fullmatch(r"[a-z]+", w): continue
        if len(words) < n or w in want:
            words.append(w); rows.append(v)
        if i > 200000: break
m = np.array(rows, dtype=np.float32); m = m / np.abs(m).max(axis=1, keepdims=True).clip(1)
m = m / np.linalg.norm(m, axis=1, keepdims=True)
q = np.clip(np.round(m * 230), -127, 127).astype(np.int8)
open('assets/vectors.txt', 'w').write("\n".join(words)); q.tofile('assets/vectors.bin')
print(len(words), q.nbytes)
