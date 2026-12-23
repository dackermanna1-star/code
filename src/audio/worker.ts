import { Rng } from '../shared/rng';
import { BANK, HALF, synth } from './bank';
import { impulse, SR } from './dsp';
import { ROOMS } from './rooms';

/** A finished sound, a pair of impulse responses, or the end of the list. */
export type BankOut =
  | { t: 'sound'; name: string; v: number; rate: number; data: Float32Array<ArrayBuffer> }
  | { t: 'room'; i: number; rate: number; l: Float32Array<ArrayBuffer>; r: Float32Array<ArrayBuffer> }
  | { t: 'done'; ms: number };

const post = (m: BankOut, tr: Transferable[] = []): void => (self as unknown as Worker).postMessage(m, tr);
/** Synthesise the whole bank once, then stop. */
const t0 = performance.now();
ROOMS.forEach((s, i) => {
  const [l, r] = impulse(new Rng(900 + i), s) as [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];
  post({ t: 'room', i, rate: SR, l, r }, [l.buffer, r.buffer]);
});
for (const [name, [n]] of Object.entries(BANK))
  for (let v = 0; v < n; v++) {
    const data = synth(name, v) as Float32Array<ArrayBuffer>;
    post({ t: 'sound', name, v, rate: HALF.has(name) ? SR / 2 : SR, data }, [data.buffer]);
  }
post({ t: 'done', ms: performance.now() - t0 });
