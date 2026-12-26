// One file per chapter, one part per checkpoint: [checkpoint x, function* (b)]. A whole chapter is its parts one after the other.
import c01 from './routes/c01.mjs';
import c02 from './routes/c02.mjs';
import c03 from './routes/c03.mjs';
import c04 from './routes/c04.mjs';
import c05 from './routes/c05.mjs';
import c06 from './routes/c06.mjs';
import c07 from './routes/c07.mjs';
import c08 from './routes/c08.mjs';
import c09 from './routes/c09.mjs';
import c10 from './routes/c10.mjs';
import c11 from './routes/c11.mjs';
import c12 from './routes/c12.mjs';
import c13 from './routes/c13.mjs';
import c14 from './routes/c14.mjs';
import c15 from './routes/c15.mjs';
import c16 from './routes/c16.mjs';
import c17 from './routes/c17.mjs';
import c18 from './routes/c18.mjs';
export const PARTS = [c01, c02, c03, c04, c05, c06, c07, c08, c09, c10, c11, c12, c13, c14, c15, c16, c17, c18];
// JIT=seed: she dawdles for up to two seconds before each part, so that whatever goes by the clock is met at another moment
let J = +(globalThis.process?.env?.JIT || 0); const rnd = () => (J = (J * 48271) % 2147483647) / 2147483647, all = P => function* (b) { for (const [, f] of P) { if (J && !(b.g.huntT > 0) && !b.g.checks[b.g.cp].chase) yield* b.wait(rnd() * 2); yield* f(b); } };
export const ch1 = all(c01), ch2 = all(c02), ch3 = all(c03), ch4 = all(c04), ch5 = all(c05), ch6 = all(c06), ch7 = all(c07), ch8 = all(c08), ch9 = all(c09), ch10 = all(c10), ch11 = all(c11), ch12 = all(c12), ch13 = all(c13), ch14 = all(c14), ch15 = all(c15), ch16 = all(c16), ch17 = all(c17), ch18 = all(c18);
