// Main: turns song data plus a cue list into frames.
let SONG, CUES, post, stageCv, sc;
function setup(song, out) {
  SONG = song; stageCv = document.createElement('canvas'); stageCv.width = W; stageCv.height = H; sc = stageCv.getContext('2d'); post = makePost(out);
  CUES = song.cues.map((q, i) => ({ v: 0, p0: 0, p1: 1, in: 'cut', ...q, b: song.cues[i + 1]?.a ?? song.dur, words: q.lines.flatMap(l => song.lines[l].words) }));
}
/** What the music is doing at time t. */
function music(t) {
  const f = clamp(t, 0, SONG.dur - .02) * SONG.fps, i = Math.floor(f), g = a => lerp(a[i] ?? 0, a[i + 1] ?? 0, f - i), T = 60 / SONG.bpm;
  let kn = 0; while (kn < SONG.kick.length && SONG.kick[kn] <= t) kn++; const lk = SONG.kick[kn - 1] ?? -9; // eased count, so things step on the kick rather than jump
  return { low: g(SONG.low) ** 1.4, vox: g(SONG.vox), hi: g(SONG.hi), beat: (t - SONG.down) / (2 * T), kick: decay(t - lk, 9), kickN: kn - 1 + outExpo((t - lk) / .14), kicks: SONG.kick };
}
function drawCue(c, q, t, B) { c.save(); c.globalAlpha = 1; const o = S[q.scene](c, q, t, B, q) || {}; c.restore(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.shadowBlur = 0; return o; }
function frame(t) {
  const c = sc, B = music(t); let i = CUES.findIndex(q => t < q.b); if (i < 0) i = CUES.length - 1; const q = CUES[i], nx = CUES[i + 1];
  c.setTransform(1, 0, 0, 1, 0, 0); c.setLineDash([]); fillAll(c, C.ink);
  const sh = (B.low * 5 + B.kick * 9) * (q.scene === 'photo' ? .15 : 1); c.save(); c.translate(W / 2 + noise(t * 23) * sh, H / 2 + noise(t * 23 + 40) * sh); c.rotate(noise(t * 17 + 9) * sh * .0006); c.scale(1.012, 1.012); c.translate(-W / 2, -H / 2);
  const p = drawCue(c, q, t, B); c.restore();
  // transitions straddle the cut
  const near = [[nx, t - (nx?.a ?? 1e9)], [q, t - q.a]]; for (const [z, d] of near) { if (!z) continue;
    if (z.in === 'chomp' && d > -.26 && d < .3) { const k = d < 0 ? inCubic((d + .26) / .26) : 1 - outCubic(d / .3), y = lerp(-330, H / 2 + 46, k), y2 = lerp(H + 330, H / 2 - 46, k); jaw(c, -60, W + 60, y - 150, 1, 235, 10, C.white, '#c8323a', x => 60 * Math.sin(x * .004)); jaw(c, -160, W + 160, y2 + 150, -1, 235, 11, C.white, '#c8323a', x => 60 * Math.sin(x * .004)); p.shA = .08 * decay(d, 7); p.shR = Math.max(0, d) * 3; p.ca = 1 + 10 * decay(d, 8); if (d < 0) p.zoom = 0; }
    if (z.in === 'whip' && Math.abs(d) < .13) { p.whip = [.16 * (1 - Math.abs(d) / .13), 0]; p.ca = 5; }
    if (z.in === 'rise' && Math.abs(d) < .13) { p.whip = [0, .22 * (1 - Math.abs(d) / .13)]; p.ca = 5; }
    if (z.in === 'flash' && d >= 0 && d < .5) { p.flash = Math.max(p.flash || 0, .95 * decay(d, 9)); }
    if (z.in === 'zoom' && Math.abs(d) < .16) p.zoom = .75 * (1 - Math.abs(d) / .16);
    if (z.in === 'fade' && Math.abs(d) < .35) { p.flash = 1 - Math.abs(d) / .35; p.fc = '#050b0c'; }
  }
  post(stageCv, t, p);
}
