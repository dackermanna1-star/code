'use strict';
// Exports the picture's own event times so the score can hit them exactly.
const fs = require('fs'); const path = require('path');
const { RAIN, LOCK } = require('./scenes/title'); const { wave } = require('./scenes/cosmos'); const { LANES } = require('./scenes/fates'); const { SWING } = require('./scenes/walls');
const r = (x) => Math.round(x * 1e4) / 1e4;
fs.writeFileSync(path.join(__dirname, '../audio/events.json'), JSON.stringify({
  rain: RAIN.filter((d) => d.th < 37.4).map((d) => [r(d.th), r(d.x / 1920), r(d.r)]),
  letters: LOCK.pts.filter((_, i) => i % 9 === 0).map((p) => [r(p.th + p.dur * 0.8), r(p.x / 1920), r(p.y / 1080)]),
  hops: wave.edges.map((e) => [r(e.b.t), r(e.b.d)]),
  lanes: LANES.filter((l) => l.end).map((l) => [l.end, r(l.y / 1080)]),
  swing: SWING,
}));
