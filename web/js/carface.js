// Where a point on a car's nose or tail lies in the baked picture of its face (pipeline/art/cars.mjs): u runs round the outline from the middle, in metres of real length, v up from the sill.
export const ORDER = ['sedan', 'old', 'hatch', 'cross', 'suv', 'bigsuv', 'minivan', 'van', 'cargo', 'pickup'], SM = 1.5, ZM = 1.1, WR = .19, FRONT = 250, REAR = 251, PLATES = 252, LABEL = 253;
const cache = new Map();
// real length along the plan outline of nose (k 0) or tail (k 1): p 0 centre .. 1 corner, and back again
export function arc(S, k) {
  const id = S.L + '_' + S.W + '_' + k; let t = cache.get(id); if (t) return t; const h = S.W / 2 * .965, c = k ? S.cb ?? .36 : S.cf ?? .5, ex = S.ex || 3.1, N = 400, T = [0]; let x = 0, y = 0;
  for (let i = 1; i <= N; i++) { const p = i / N, X = c * (1 - Math.pow(Math.max(0, 1 - Math.pow(p, ex)), 1 / ex)), Y = h * p; T.push(T[i - 1] + Math.hypot(X - x, Y - y)); x = X; y = Y; }
  t = { end: T[N], s: p => { if (p >= 1) return T[N] + (p - 1); const f = p * N, i = Math.min(N - 1, f | 0); return T[i] + (T[i + 1] - T[i]) * (f - i); }, p: s => { if (s >= T[N]) return 1 + s - T[N]; let a = 0, b = N; while (b - a > 1) { const m = a + b >> 1; T[m] <= s ? a = m : b = m; } return (a + (s - T[a]) / Math.max(1e-9, T[b] - T[a])) / N; } };
  cache.set(id, t); return t;
}
