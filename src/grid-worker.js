import { build } from './grid.js';
onmessage = e => { const { id, T, lo, hi, cell } = e.data, g = build(T, lo, hi, cell); postMessage({ id, g }, [g.C.buffer, g.L.buffer]); };
