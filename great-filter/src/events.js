'use strict';
// Exports the picture's own event times so the sound can hit them exactly.
const fs = require('fs'); const path = require('path');
const { RAIN, LOCK, TITLE } = require('./scenes/title'); const { COSMOS } = require('./scenes/cosmos'); const { STEP_AT } = require('./scenes/steps'); const { WALL_AT } = require('./scenes/walls'); const { LANES, FATE_AT } = require('./scenes/fates');
const r = (x) => Math.round(x * 1e4) / 1e4;
fs.writeFileSync(path.join(__dirname, '../audio/events.json'), JSON.stringify({
  cosmos: COSMOS, title: TITLE, steps: STEP_AT, walls: WALL_AT, fates: FATE_AT,
  rain: RAIN.filter((d) => d.th < TITLE.FZ).map((d) => [r(d.th), r(d.x / 1920), r(d.r)]),
  letters: LOCK.pts.filter((_, i) => i % 9 === 0).map((p) => [r(p.th + p.dur * 0.8), r(p.x / 1920)]),
  lanes: LANES.filter((l) => l.end).map((l) => [l.end, r(l.y / 1080)]),
}));
