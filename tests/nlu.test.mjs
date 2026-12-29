import test from 'node:test';
import assert from 'node:assert/strict';
import { getNLU } from './helpers.mjs';
import corpus from './nlu-corpus.mjs';

export function score() {
  const nlu = getNLU(), miss = [];
  for (const [text, want, arg] of corpus) {
    const r = nlu.parse(text, { addressee: 'nell' });
    const ok = r.acts.slice(0, 2).some(a => want.split('|').includes(a.act) && (!arg || [a.target, a.topic, a.reason].includes(arg)));
    if (!ok) miss.push({ text, want, arg, norm: r.norm, got: r.acts.slice(0, 3).map(a => `${a.act}:${a.target || ''}:${a.topic || a.reason || ''}@${a.conf.toFixed(2)}`), sem: r.semantic });
  }
  return { total: corpus.length, miss };
}
test('understands at least 95% of the labelled player lines', () => {
  const { total, miss } = score();
  if (miss.length) console.log(miss);
  assert.ok(1 - miss.length / total >= 0.95, `${miss.length}/${total} wrong`);
});
test('empty and odd input never throws', () => {
  const nlu = getNLU();
  for (const s of ['', '   ', '???', '!!!!', '....', '😀', 'a', '$^(*', 'x'.repeat(5000), 'NELL NELL NELL', '<b>hi</b>', '1 2 3']) assert.ok(nlu.parse(s).acts);
});
