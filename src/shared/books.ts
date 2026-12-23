/** Flipbooks baked by tools/fluid. Shared by the baker and the particle shader. */

/** Layer order in the flipbook texture array. */
export const BOOKS = ['blast', 'smoke', 'dust', 'flame'] as const;
export type Book = (typeof BOOKS)[number];

/** Visible part of the simulated box: starting size, growth time constant in frames, starting centre height. */
export const BOOK_WINDOW: Partial<Record<Book, [number, number, number]>> = {
  blast: [0.48, 14, 0.43],
  smoke: [0.54, 12, 0.44],
  dust: [0.5, 14, 0.44],
};

export function bookWindow(book: Book, frame: number): [size: number, centre: number] {
  const w = BOOK_WINDOW[book];
  if (!w) return [1, 0.5];
  const k = 1 - Math.exp(-frame / w[1]);
  return [w[0] + (0.97 - w[0]) * k, w[2] + (0.5 - w[2]) * k];
}
