// Walks the real player controller from the street to the top landing, back down and into the cellar. Returns the legs that failed.
(() => {
  const g = game, { Pl } = g, log = [], go = (x, z, y, name, run) => { let t = 0; const D = () => Math.hypot(x - Pl.x, z - Pl.z); let best = D(), stall = 0; while (D() > .16 && t < 12) { Pl.yaw = Math.atan2(-(x - Pl.x), -(z - Pl.z)); g.keys.add('KeyW'); if (run) g.keys.add('ShiftLeft'); g.advance(1 / 60, true); t += 1 / 60; if (D() < best - .01) { best = D(); stall = 0; } else if (++stall > 90) break; } g.keys.clear(); const ok = D() <= .2 && Math.abs(Pl.y - y) < .2; if (!ok) log.push([name, 'at', Pl.x.toFixed(2), Pl.y.toFixed(2), Pl.z.toFixed(2), 'want', x, y, z].join(' ')); return ok; };
  g.play(true); g.tele(10.3, -.95, 17, 0, 0); for (let i = 0; i < 20; i++) g.advance(1 / 60, true); let n = 0; const H = 2.8, leg = (...a) => { n++; if (!go(...a)) g.tele(a[0], a[2] + .03, a[1]); };
  leg(10.3, 13, -1, 'to porch'); leg(10.28, 9.6, -.84, 'through street door'); leg(10.28, 6.6, 0, 'first steps');
  for (let l = 0; l < 4; l++) { const y = l * H; leg(11.7, 6.4, y, 'landing ' + l); leg(11.7, 10.1, y + 1.4, 'flight a ' + l, l > 1); leg(10.28, 10.1, y + 1.4, 'half landing ' + l); leg(10.28, 6.4, y + H, 'flight b ' + l, l > 1); }
  const top = Pl.y; for (let l = 3; l >= 0; l--) { const y = l * H; leg(10.28, 10.1, y + 1.4, 'down b ' + l, l < 2); leg(11.7, 10.1, y + 1.4, 'down half ' + l); leg(11.7, 6.4, y, 'down a ' + l, l < 2); leg(10.28, 6.4, y, 'down landing ' + l); }
  leg(10.28, 9.6, -.84, 'to vestibule'); leg(11.7, 10.35, -.84, 'cellar stair head'); leg(11.7, 6.5, -2.8, 'cellar stairs'); leg(8, 6.3, -2.8, 'cellar west'); leg(14, 6.3, -2.8, 'cellar east'); return { legs: n, top: +top.toFixed(2), failed: log };
})()
