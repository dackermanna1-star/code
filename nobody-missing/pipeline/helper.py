"""spare-core helper: takes the shortest unfinished shots first, writes in its own folder, then moves them in place"""
import sys, os, glob; sys.path[:0] = ['/tmp/claude-0/s/580219458783/scratchpad/derry/t']; sys.argv = ['x', 'none']; import render as r
F = r.OUT; H = f'{r.R}/out/shots_h'; os.makedirs(H, exist_ok=True); r.OUT = H
for s in sorted(r.shots(), key=lambda s: s.length()):
    if os.path.exists(f'{F}/{s.id}.mp4') or os.path.exists(f'{F}/{s.id}.tmp.mp4'): continue
    r.render(s)
    if os.path.exists(f'{F}/{s.id}.mp4') or os.path.exists(f'{F}/{s.id}.tmp.mp4'): os.remove(f'{H}/{s.id}.mp4')
    else: os.replace(f'{H}/{s.id}.mp4', f'{F}/{s.id}.mp4')
print('HELPER DONE')
