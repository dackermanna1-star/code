// Layout of the signage atlas: an 8x8 grid of 128 px cells in the left half of a
// 2048x1024 sheet. The right half holds the current sector's plan drawing.
const CH = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.-/<>^_=#!';
export const GLYPHS = CH;
export const GLYPH_W = .75;
export function glyphUV(ch) {
  const i = Math.max(0, CH.indexOf(ch)), x = i % 8, y = i >> 3;
  if (ch === '#') return [(x + .4) / 16, (y + .4) / 8, (x + .6) / 16, (y + .6) / 8]; // solid
  return [(x + .125) / 16, (y + .02) / 8, (x + .875) / 16, (y + .98) / 8];
}
export const BOARD_UV = [.5, 0, 1, 1];
