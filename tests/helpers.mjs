import fs from 'node:fs';
import { NLU, makeVectors } from '../src/engine/nlu.js';
const root = new URL('../', import.meta.url);
export const read = p => fs.readFileSync(new URL(p, root), 'utf8');
let nlu;
export function getNLU() {
  if (!nlu) {
    const b = fs.readFileSync(new URL('assets/vectors.bin', root));
    nlu = new NLU(makeVectors(read('assets/vectors.txt').trim().split('\n'), new Int8Array(b.buffer, b.byteOffset, b.length)));
  }
  return nlu;
}
