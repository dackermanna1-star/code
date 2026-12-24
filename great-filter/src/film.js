'use strict';
const { cosmos } = require('./scenes/cosmos');
const { title } = require('./scenes/title');
const { steps } = require('./scenes/steps');
const { walls } = require('./scenes/walls');
const { fates } = require('./scenes/fates');
const DURATION = 120, FPS = 60;
// [start, end, draw]
const CUTS = [[0, 34, cosmos], [34, 48, title], [48, 66, steps], [66, 88, walls], [88, 120, fates]];
function draw(S, t) {
  t = Math.max(0, Math.min(DURATION - 1e-4, t));
  for (const [a, b, fn] of CUTS) if (t >= a && t < b) return fn(S, t);
  S.bg('#000000');
}
// sub-frames per output frame: more where things whip across the frame
const FAST = [[4, 12.6], [14, 14.8], [16, 16.8], [18.5, 19.3], [32.7, 34], [38, 42.9], [47.3, 48], [48, 66], [66, 76], [82, 86.4], [88, 88.8], [91.8, 92.6], [104, 104.6], [109.2, 111.6]];
const subframes = (t) => (FAST.some(([a, b]) => t >= a && t < b) ? 8 : 4);
module.exports = { draw, subframes, DURATION, FPS };
