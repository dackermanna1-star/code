'use strict';
const { cosmos } = require('./scenes/cosmos');
const { title } = require('./scenes/title');
const { steps } = require('./scenes/steps');
const { walls } = require('./scenes/walls');
const { fates } = require('./scenes/fates');
const DURATION = 120, FPS = 60;
// [start, end, draw]
const CUTS = [[0, 40.4, cosmos], [40.4, 57.25, title], [57.25, 84.4, steps], [84.4, 97.45, walls], [97.45, 120, fates]];
function draw(S, t) {
  t = Math.max(0, Math.min(DURATION - 1e-4, t));
  for (const [a, b, fn] of CUTS) if (t >= a && t < b) return fn(S, t);
  S.bg('#000000');
}
// sub-frames per output frame: more where things whip across the frame
const FAST = [[4.6, 6.4], [9.2, 15.2], [17.5, 18.3], [19.7, 20.6], [36, 37.4], [39.2, 40.4], [47.9, 53], [55.2, 84.4], [84.4, 92.8], [93.5, 94.2], [96.3, 98.4], [100, 100.8], [103.4, 104], [108.5, 112.5]];
const subframes = (t) => (FAST.some(([a, b]) => t >= a && t < b) ? 8 : 4);
module.exports = { draw, subframes, DURATION, FPS };
