"""Merge the latin + cyrillic web subsets of OFL fonts into plain TTFs. Usage: fonts.py NPM_UNPACK_DIR OUT"""
import sys, os, io, warnings, logging
from fontTools.ttLib import TTFont
from fontTools.merge import Merger
logging.disable(50); src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
W = dict(bad='bad-script:400', marck='marck-script:400', cav='caveat:500', cavb='caveat:700', sans='pt-sans:400', sansb='pt-sans:700', serif='pt-serif:400', serifb='pt-serif:700', serifi='pt-serif:400i',
 osw='oswald:500', oswb='oswald:700', neu='neucha:400', russo='russo-one:400', lob='lobster:400', mono='pt-mono:400', nar='pt-sans-narrow:400', narb='pt-sans-narrow:700', shan='shantell-sans:500', kelly='kelly-slab:400',
 wet='rubik-wet-paint:400', old='old-standard-tt:400', oldb='old-standard-tt:700', pang='pangolin:400', comf='comforter-brush:400')
for k, v in W.items():
    fam, w = v.split(':'); st = 'italic' if w.endswith('i') else 'normal'; w = w.rstrip('i'); fs = []
    for sub in ('cyrillic','latin'):
        f = TTFont(f'{src}/{fam}/package/files/{fam}-{sub}-{w}-{st}.woff2'); f.flavor = None
        for t in ('GSUB','GPOS','GDEF','DSIG','STAT','kern','fpgm','prep','cvt ','gasp','meta'):
            if t in f: del f[t]
        for g in f['glyf'].glyphs.values() if 'glyf' in f else []: g.expand(f['glyf']) if hasattr(g,'data') else None; g.removeHinting() if hasattr(g,'removeHinting') else None
        p = f'{out}/_{sub}.ttf'; f.save(p); fs.append(p)
    try: m = Merger().merge(fs); m.save(f'{out}/{k}.ttf')
    except Exception as e: print(k, 'merge failed', e)
print(sorted(os.listdir(out)))
