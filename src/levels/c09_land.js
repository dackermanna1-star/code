// What goes past.
export function land(L, S, T) {
  const g = L.g, P = g.player, W = S.way = [];
  // things that lie across the line and come towards her on it: x is where their middle is now
  const KIND = { first: { len: 5, low: 3.32, safe: 1 }, girder: { len: 5, low: 3.28 }, truss: { bars: 9, gap: 6.2, len: .5, low: 3.72 }, arch: { len: 36, low: 3.16 } };
  const M = { bridge(kind, D) { W.push({ kind, x: S.px() + D, ...KIND[kind] }); g.snd('trainwhistle', { x: P.x + 60, y: P.y + 3, v: .5, r: 260 }); } };
  L.ent({ reset() { W.length = 0; }, update(h) {
    if (!S.mine()) return; for (let i = W.length - 1; i >= 0; i--) { const w = W[i]; w.x -= T.v * h; const end = w.x + (w.bars ? w.bars * w.gap : w.len / 2); if (end < S.px() - 60) { W.splice(i, 1); continue; }
      if (w.safe || P.dead) continue; const top = S.py() + P.h; if (top < w.low || S.py() < 1.4) continue; const over = w.bars ? Array.from({ length: w.bars }, (_, j) => w.x + j * w.gap).some(b => Math.abs(b - S.px()) < w.len / 2 + .15) : Math.abs(w.x - S.px()) < w.len / 2 + .15; if (over) S.hit(w.kind); }
  } });
  return M;
}
