import { sculpt } from './sculpt.ts';
import { ROSTER } from '../sim/anatomy.ts';
const w = self as unknown as { onmessage: (e: MessageEvent<number>) => void; postMessage(m: unknown, t?: Transferable[]): void };
w.onmessage = e => { const i = e.data, s = sculpt(ROSTER[i], f => w.postMessage({ i, f })); const t: Transferable[] = []; for (const m of Object.values(s)) for (const a of Object.values(m)) t.push((a as Float32Array).buffer as ArrayBuffer); w.postMessage({ i, s }, t); };
