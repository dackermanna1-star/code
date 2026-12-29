import test from 'node:test';
import assert from 'node:assert/strict';
import { run, blocks, PLAYERS } from '../tools/simlib.mjs';
import { ENDINGS } from '../src/engine/director.js';
import { Director } from '../src/engine/director.js';
import { allLines } from '../src/engine/script.js';
import { getNLU, read } from './helpers.mjs';

const runs = [];
for (const kind of Object.keys(PLAYERS)) for (let seed = 1; seed <= 12; seed++) runs.push(run(kind, seed));

test('every night reaches an ending, whoever is playing', () => {
  assert.deepEqual(runs.filter(r => r.end === 'STALLED').map(r => `${r.kind}:${r.seed}`), []);
});
test('all endings can be reached', () => {
  const got = new Set(runs.map(r => r.end));
  assert.deepEqual(Object.keys(ENDINGS).filter(e => !got.has(e)), []);
});
test('nobody stands in silence for longer than 25 seconds', () => {
  const worst = runs.reduce((a, b) => (a.longest > b.longest ? a : b));
  assert.ok(worst.longest < 25, `${worst.kind}:${worst.seed} ${worst.longest.toFixed(1)}s at ${worst.stallAt}`);
});
test('scenes never ask for a block that is not in the script', () => {
  const miss = new Set(runs.flatMap(r => [...r.d.missing])); assert.deepEqual([...miss], []);
});
const quiet = () => { const seen = []; return { seen, say: () => .1, cut() {}, action(v, who, a) { if (v === 'air') seen.push(a[0]); }, nameClip: () => null, nextRecord: () => 'theme' }; };
const until = (d, f) => { for (let i = 0; i < 60000 && !f(); i++) d.update(.05); assert.ok(f(), 'never got there'); };
test('a row that breaks out during a broadcast takes the show off air', () => {
  const stage = quiet(), d = new Director({ blocks, nlu: getNLU(), stage });
  until(d, () => d.act === 1 && d.state.onAir); d.jump(d.crisis('letters'));
  assert.equal(d.state.onAir, false); assert.equal(stage.seen.at(-1), 'off');
});
test('moving on from a hot switch still switches it off', () => {
  const stage = quiet(), d = new Director({ blocks, nlu: getNLU(), stage });
  until(d, () => d.act === 1 && !d.state.onAir && !d.perf.busy); d.perf.play('hot_1'); until(d, () => d.state.onAir); d.perf.skipRest();
  assert.equal(d.state.onAir, false); assert.equal(stage.seen.at(-1), 'off');
});
test('saying yes to one question does not use up yes for the next', () => {
  const d = new Director({ blocks, nlu: getNLU(), stage: quiet() }); let got = [];
  until(d, () => d.act === 1); d.jump((function* () { for (let i = 0; i < 3; i++) got.push(yield d.ask({ yes: ['yes'], other: '*' }, { tries: 1 })); yield d.wait(999); })());
  for (let i = 0; i < 3; i++) { until(d, () => d.cmd?.type === 'ask' && !d.perf.busy); d.hear('yes'); }
  assert.deepEqual(got, ['yes', 'yes', 'yes']);
});
test('advice to say goodbye is not the player leaving', () => {
  for (const t of ['say goodbye together', 'you should say goodbye to them', 'tell them goodnight']) { const d = new Director({ blocks, nlu: getNLU(), stage: quiet() }); until(d, () => d.act === 1); d.hear(t); assert.ok(!d.state.flags.has('warned'), t); }
  const d = new Director({ blocks, nlu: getNLU(), stage: quiet() }); until(d, () => d.act === 1); d.hear('goodbye, i have to go'); assert.ok(d.state.flags.has('warned'));
  const e = new Director({ blocks, nlu: getNLU(), stage: quiet() }); until(e, () => e.act === 1); e.jump(e.lastAsk()); until(e, () => e.cmd?.type === 'ask' && !e.perf.busy); e.hear('goodbye everyone'); assert.ok(!e.state.flags.has('warned'));
});
test('the red light is off once the row starts', () => {
  assert.deepEqual(runs.filter(r => r.stuck.length).map(r => `${r.kind}:${r.seed} ${r.stuck}`), []);
});
test('a full night with a patient player includes a talk alone with somebody', () => {
  for (const r of runs.filter(r => r.kind === 'kind' && !['again', 'thrownout'].includes(r.end))) assert.ok(r.beats.includes('adez') || r.beats.includes('anell'), `${r.kind}:${r.seed} ${r.beats}`);
});
test('different players get different nights', () => {
  const orders = new Set(runs.filter(r => r.beats.length > 5).map(r => r.beats.join())); assert.ok(orders.size > runs.length / 3, `${orders.size} orders`);
});
test('every spoken line has a recording', () => {
  const { clips } = JSON.parse(read('assets/voice/index.json')); const miss = allLines(blocks).filter(l => !clips[l.id]).map(l => l.text);
  assert.deepEqual(miss, []);
});
test('hostile input at any moment never throws', () => {
  const junk = ['', '???', 'NELL', 'fuck', 'yes', 'no', 'play the tape', 'goodbye', 'x'.repeat(3000), 'I love you', 'dez sold the station', 'nell wrote the letters', 'why', '😀']; const things = ['letters', 'tape', 'piano', 'switch', 'phone', 'turntable', 'photo', 'window', 'heater', 'kettle', 'board', 'nell', 'dez', 'couch'];
  for (let k = 0; k < 6; k++) {
    let end = null; const stage = { say: () => 1, cut() {}, action() {}, nameClip: () => null, nextRecord: () => 'theme' };
    const d = new Director({ blocks, nlu: getNLU(), stage, onEnd: r => { end = r; } });
    for (let i = 0; i < 40000 && !end; i++) { d.update(.05); if (i % (17 + k * 23) === 0) { if (i % 2) d.touch(things[(i * 7) % things.length]); else d.hear(junk[(i * 5 + k) % junk.length]); } }
    assert.ok(end, `run ${k} never ended`);
  }
});
