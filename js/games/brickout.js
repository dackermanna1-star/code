// BRICKOUT by bitmonk. 16 levels, all drawn by hand in a grid notebook during Data Structures II.
// (If you are reading the source: hi. The monk on the title screen would like a cup of something.)
import { kit, clamp, rnd, irnd, choose, TAU, ease, commas, grad, rgrad, rr, mix, seeded, lerp } from './kit.js';
import { tune } from './sfx.js';
const W = 640, H = 480, COLS = 16, CW = 38, CH = 18, BW = 36, BH = 16, OX = 16, OY = 52, TOP = 40, PY = 446;
// r o y g c b v p w = plain · S silver (2 hits) · G gold (3) · X steel · T dynamite · h hidden · ? always drops something
const L = [
  ['HELLO WORLD', `................
................
..rrrrrrrrrrrr..
..oooooooooooo..
..yyyyy??yyyyy..
..gggggggggggg..
..cccccccccccc..`],
  ['STAIRMASTER', `v...............
vv..............
bbb.............
bb?b............
ccccc...........
cccccc..........
ggggg?g.........
gggggggg........
yyyyyyyyy.......
yyyyyy?yyy......
ooooooooooo.....
SSSSSSSSSSSS....`],
  ['SPACE PESTS', `....g......g....
.....g....g.....
....gggggggg....
...gg?gggg?gg...
..gggggggggggg..
..g.gggggggg.g..
..g.g......g.g..
.....gg..gg.....
................
.w...w....w...w.
www.www..www.www`],
  ['1.44 MB', `..bbbbbbbbbbbb..
..bbwwwwwwwSbb..
..bbwwwwwSwSbb..
..bbwwwwwSwSbb..
..bbwwwwwwwSbb..
..bbbbbbbbbbbb..
..b?yyyyyyyy?b..
..bbyoooooyybb..
..bbyyyyyyyybb..
..bbyooooyyybb..
..bbyyyyyyyybb..`],
  ['THE MONK', `.....gggggg.....
....gggggggg....
...gggggggggg...
..ggkkggggkkgg..
..ggk?ggggk?gg..
..gggggggggggg..
..gggggggggggg..
..ggkggggggkgg..
...ggkkkkkkgg...
....gggggggg....
....oooooooo....
..oooooyyooooo..`],
  ['LUNCHBOX TNT', `XX............XX
.rrrrrrrrrrrrrr.
.rTrrrrTTrrrrTr.
.rrrrrrrrrrrrrr.
..oooooooooooo..
..ooToo??ooToo..
..oooooooooooo..
...yyyyTTyyyy...
...yyyyyyyyyy...
....SSSSSSSS....`],
  ['ROOMMATE DRAMA', `bbbbbbbX.pppppp.
bbbb?bbX.pppp?pp
bbbbbbb.Xpppppp.
bbTbbbb.Xpppppp.
bbbbbbbX.ppppTpp
bb?bbbbX.pppppp.
bbbbbbb.Xp?pppp.
bbbbbbb.Xpppppp.
SSSSSSSX.SSSSSSS`],
  ['HEARTBREAKER', `...rrr....rrr...
..rrrrr..rrrrr..
.rrwwrrrrrrrrrr.
.rrwrrrr?rrrrrr.
.rrrrrrrrrrrrrr.
.rrrr?rrrrrrrrr.
..rrrrrrTrr?rr..
...rrrrrTrrrr...
....rrrrTrrr....
.....rrrrrr.....
......rrrr......
.......rr.......`],
  ['EXIT 13A', `kkkkkkkkkkkkkkkk
kkkkrrrkkkkkkkkk
kkrrrrrrrkkkk?kk
kkkwkkkwkkkkkkkk
yyyykkyyyykkyyyy
kkkkkkkkkbbbkkkk
kk?kkkkbbbbbbbkk
kkkkkkkkwkkkwkkk
XXXXXX....XXXXXX
gggggggggggggggg
gggTgggggggTgggg`],
  ['THE AQUARIUM', `cccccccccccccccc
c..............c
c...oooo....o..c
c..oowooo..oo..c
c.ooo?ooooooo..c
c..oooooo..oo..c
c...oooo....o..c
c.........y....c
c.g..g...yyy?g.c
c.gg.gg...y.gg.c
SSSSSSSSSSSSSSSS`],
  ['OPEN A WINDOW', `SSSSSSSSSSSSSSSS
Sccccc?SSccccccS
ScwwccccScccccwS
ScwcccccSccccwwS
SccccccSSccccccS
SSSSSSSSSSSSSSSS
ScccccSSSccc?ccS
SggcccccSccccccS
SggggcccSggccggS
SgggggTSSgTggggS
SSSSSSSSSSSSSSSS
GGGGGGGGGGGGGGGG`],
  ['OMINOUS SKULL', `....wwwwwwww....
...wwwwwwwwww...
..wwwwwwwwwwww..
..wwrrwwwwrrww..
..wr?rrwwrr?rw..
..wwrrwwwwrrww..
..wwwwwTTwwwww..
...wwwwTTwwww...
....wwwwwwww....
....w.w..w.w....
..X.wwwwwwww.X..
..X..w.ww.w..X..`],
  ['GHOST TOWN', `................
.hhhhh....hhhhh.
.h?h?h....h?h?h.
.hhhhhhhhhhhhhh.
.hhhvhhhhhhvhhh.
..hvvvh..hvvvh..
.hvhvhvhhvhvhvh.
.hvvvvvhhvvvvvh.
.hv.v.vhhv.v.vh.
................
S.S.S.S..S.S.S.S`],
  ['FINAL EXAM', `.....GGGGGG.....
....GG....GG....
....GG?..?GG....
....GGGGGGGG.c..
....GG....GGccc.
....GG....GG.c..
....GG....GG....
X..............X
rrrrrrrTTrrrrrrr
bbbbbbbbbbbbbbbb
wwww?wwwwww?wwww
bbbbbbbbbbbbbbbb`],
  ['SEE ALSO: SNAKEPIT', `.ooooooooooooo..
.oggoggoggoggoo.
.ooooooooooooo..
.ggoX...........
.oooX...........
.oooooooooooo...
.o?ggoggogg?oo..
..ooooooooooooo.
..........X.ooo.
..yy......X.ogg.
.kyyooooooooooo.
ryyyygggoggoggo.
..yy.ooooooooo..`],
  ['KERNEL PANIC', `bbbbbbbbbbbbbbbb
bwwwbwwwbwwwbTbb
bwbbbwbwbwbwbwbb
bww?bww?bww?bwbb
bwbbbwwbbwwbbwbb
bwwwbwbwbwbwbTbb
bbbbbbbbbbbbbbbb
GGGGGGGGGGGGGGGG
bXbbXbbXXbbXbbXb
bbTbbbbbbbbbbTbb
SSSSSSSSSSSSSSSS`],
];
const SECRET = ['CHAI BREAK', `....w..w..w.....
...w..w..w......
....w..w..w.....
...w..w..w......
................
.SSSSSSSSSSSS...
.SooooooooooSSS.
.So?oooooo?oS.S.
.SooooooooooS.S.
.SoooToooToSSS..
..SooooooooS....
...SSSSSSSS.....
.GGGGGGGGGGGG...`];
const COL = { r: '#e8364a', o: '#ff8a1f', y: '#ffd02e', g: '#5cc94a', c: '#38c8e0', b: '#3d6cf0', v: '#9a55e8', p: '#ff7ac0', w: '#e8ecf8', k: '#4a4f66', h: '#7a68c8', S: '#aab4c8', G: '#e0a828', X: '#5a6070', T: '#c02818', '?': '#30d890' };
const PTS = { S: 30, G: 60, T: 50, '?': 20, h: 40 };
const POW = {
  E: ['EXPAND', '#3d8cff'], M: ['MULTIBALL', '#ff8a1f'], L: ['LASER', '#e8364a'], C: ['CATCH', '#5cc94a'], F: ['FIREBALL', '#ff5010'], S: ['SLOW', '#38c8e0'], U: ['EXTRA LIFE', '#ff7ac0'], N: ['SHIELD', '#ffd02e'], Z: ['SHRINK', '#4a4f66'],
};
const WORLDS = [['#141a4a', '#2a1458', '#4060e0'], ['#0a2e34', '#102048', '#30c0a8'], ['#3a1030', '#1a1040', '#e05080'], ['#06080e', '#101c48', '#4878ff']];

export default {
  id: 'brickout', title: 'Brickout', w: W, h: H,
  help: ['Mouse or arrow keys move the paddle. Click or Space launches the ball and fires the laser.', 'Catch the falling capsules. Most of them like you. The grey one does not.', 'Breaking bricks without touching the paddle builds a combo: x2, x3, up to x8.', 'If you take too long the monk gets bored and helps. Do not be proud.', 'Finished levels can be replayed from LEVELS on the title screen.', 'P pauses, M is sound.'],
  create(canvas, api) {
    const k = kit(canvas, api, W, H, { font: 'Verdana', wipe: 'iris', btn, pause });
    const { g, s } = k;
    const MAP = L.map(([n, m]) => [n, m.split('\n')]), SEC = [SECRET[0], SECRET[1].split('\n')];
    // ── sprites ──
    const brickArt = (c, x, w, h) => {
      const B = COL[c]; x.fillStyle = mix(B, '#000000', .45); x.fillRect(0, 0, w, h); x.fillStyle = B; x.fillRect(1, 1, w - 2, h - 2);
      x.fillStyle = mix(B, '#ffffff', .45); x.fillRect(1, 1, w - 2, 2); x.fillRect(1, 1, 2, h - 3); x.fillStyle = mix(B, '#000000', .28); x.fillRect(2, h - 3, w - 3, 2); x.fillRect(w - 3, 3, 2, h - 4);
      x.fillStyle = mix(B, '#ffffff', .2); x.fillRect(4, 4, w - 8, 3);
      if (c === 'S' || c === 'G') { x.fillStyle = mix(B, '#ffffff', .75); x.beginPath(); x.moveTo(9, 2); x.lineTo(15, 2); x.lineTo(8, h - 2); x.lineTo(2, h - 2); x.fill(); x.beginPath(); x.moveTo(20, 2); x.lineTo(22, 2); x.lineTo(15, h - 2); x.lineTo(13, h - 2); x.fill(); }
      if (c === 'X') { x.fillStyle = '#2c303c'; for (const [a, b] of [[3, 3], [w - 5, 3], [3, h - 5], [w - 5, h - 5]]) x.fillRect(a, b, 2, 2); x.fillStyle = '#7c8498'; for (let i = 8; i < w - 8; i += 6) x.fillRect(i, 7, 3, 2); }
      if (c === 'T') { x.fillStyle = '#ffe9a0'; x.fillRect(5, 4, w - 10, h - 8); k.pix('TNT', w / 2, 5, 1, '#801000', 'center', null, x); }
      if (c === '?') { x.fillStyle = '#fff'; k.pix('?', w / 2, 4, 1, '#fff', 'center', '#107848', x); x.fillRect(5, 7, 4, 2); x.fillRect(w - 9, 7, 4, 2); }
    };
    const SP = {}; for (const c in COL) SP[c] = k.sprite(BW, BH, (x, w, h) => brickArt(c, x, w, h));
    const WHITE = k.sprite(BW, BH, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, BW, BH); }), CRACK = k.sprite(BW, BH, x => { x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 1; x.beginPath(); x.moveTo(12, 0); x.lineTo(16, 6); x.lineTo(13, 9); x.lineTo(19, 16); x.moveTo(16, 6); x.lineTo(25, 8); x.lineTo(29, 4); x.stroke(); });
    const SHADOW = k.sprite(BW, BH, x => { x.fillStyle = 'rgba(0,0,8,.34)'; x.fillRect(0, 0, BW, BH); });
    const BALL = k.sprite(14, 14, x => { x.fillStyle = rgrad(x, 5.2, 4.6, .5, 8, '#fff', '#dfe8ff', '#7f95d8'); x.beginPath(); x.arc(7, 7, 6, 0, TAU); x.fill(); }), FIRE = k.sprite(18, 18, x => { x.fillStyle = rgrad(x, 9, 9, 1, 9, '#fff8c0', '#ffb020', 'rgba(255,60,0,0)'); x.fillRect(0, 0, 18, 18); });
    const caps = {}; for (const p in POW) caps[p] = k.sprite(30, 15, x => { const c = POW[p][1]; x.fillStyle = '#000'; rr(x, 0, 0, 30, 15, 7); x.fill(); x.fillStyle = grad(x, 0, 1, 0, 14, mix(c, '#ffffff', .6), c, mix(c, '#000000', .35)); rr(x, 1, 1, 28, 13, 6); x.fill(); x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(6, 3, 18, 2); k.pix(p === 'Z' ? '-' : p === 'U' ? '+' : p === 'N' ? '_' : p, 15, 5, 1, '#fff', 'center', '#000', x); });
    const MONK = ['....######....', '..##########..', '.############.', '.##..####..##.', '##...####...##', '##.#.####.#.##', '##..######..##', '##############', '##############', '.###......###.', '.####....####.', '..##########..', '....######....'];
    const monkArt = (x, sc, blink) => { MONK.forEach((r, j) => [...r].forEach((c, i) => { const eye = j >= 3 && j <= 6 && i > 1 && i < 12 && c !== '#'; x.fillStyle = c === '#' && !(j === 5 && (i === 3 || i === 10)) ? (j < 2 || i < 2 ? '#8fdc60' : j > 10 || i > 11 ? '#3c8830' : '#62b848') : eye ? (blink ? '#3c8830' : '#eaffd8') : '#10240c'; if (r[i] === '.' && !eye && !(j === 9 || j === 10)) return; if ((j === 9 || j === 10) && (i < 1 || i > 12)) return; x.fillRect(i * sc, j * sc, sc, sc); })); };
    const monk = [0, 1].map(b => k.sprite(14 * 5, 13 * 5, x => monkArt(x, 5, b))), monkS = [0, 1].map(b => k.sprite(28, 26, x => monkArt(x, 2, b)));
    const bgs = WORLDS.map(([a, b, c], n) => k.sprite(W, H, x => {
      x.fillStyle = grad(x, 0, 0, W * .3, H, a, b); x.fillRect(0, 0, W, H); const R = seeded(n * 77 + 5); x.globalAlpha = .16; x.strokeStyle = c; x.lineWidth = 1;
      if (n === 0) for (let i = 0; i < 26; i++) { const r = 20 + R() * 90; x.strokeRect(Math.round(R() * W) + .5, Math.round(R() * H) + .5, r, r); } else if (n === 1) for (let i = -10; i < 30; i++) { x.beginPath(); for (let t = 0; t <= W; t += 16) x.lineTo(t, i * 22 + Math.sin(t / 60 + i * .7) * 14); x.stroke(); }
      else if (n === 2) for (let r = 20; r < 620; r += 24) { x.beginPath(); for (let a2 = 0; a2 <= 6; a2++) x.lineTo(W / 2 + Math.cos(a2 * TAU / 6 + r / 240) * r, H * .6 + Math.sin(a2 * TAU / 6 + r / 240) * r); x.stroke(); } else { x.font = '9px "Courier New"'; x.fillStyle = c; x.globalAlpha = .22; for (let y = 50; y < H; y += 12) x.fillText(Array.from({ length: 11 }, () => Math.floor(R() * 65536).toString(16).padStart(8, '0').toUpperCase()).join('  '), 6, y); }
      x.globalAlpha = 1; x.fillStyle = rgrad(x, W / 2, H * .55, 60, 460, 'rgba(0,0,0,0)', 'rgba(0,0,0,.5)'); x.fillRect(0, 0, W, H);
      // pipe frame
      x.fillStyle = '#0a0c18'; x.fillRect(0, 0, W, TOP - 6); for (const [px, py, pw, ph, v] of [[0, TOP - 8, W, 10, 0], [0, TOP - 8, 10, H, 1], [W - 10, TOP - 8, 10, H, 1]]) { x.fillStyle = v ? grad(x, px, 0, px + 10, 0, '#8894b8', '#dfe6ff', '#56608a', '#262c48') : grad(x, 0, py, 0, py + 10, '#8894b8', '#dfe6ff', '#56608a', '#262c48'); x.fillRect(px, py, pw, ph); }
      for (let y = TOP + 30; y < H; y += 74) for (const px of [0, W - 10]) { x.fillStyle = '#1c2238'; x.fillRect(px, y, 10, 9); x.fillStyle = '#9aa6cc'; x.fillRect(px, y + 2, 10, 2); }
    }));
    function btn(c, b, hot, press) {
      const y = b.y + (press ? 2 : 0), on = hot && !b.off; c.fillStyle = '#05060c'; c.fillRect(b.x + 3, b.y + 4, b.w, b.h); c.fillStyle = b.off ? '#2a2e44' : on ? '#ffd02e' : '#3d6cf0'; c.fillRect(b.x, y, b.w, b.h); c.fillStyle = b.off ? '#3a3f58' : on ? '#fff3b0' : '#8fb0ff'; c.fillRect(b.x, y, b.w, 2); c.fillRect(b.x, y, 2, b.h); c.fillStyle = b.off ? '#1a1d2c' : on ? '#b07800' : '#1c388c'; c.fillRect(b.x, y + b.h - 2, b.w, 2); c.fillRect(b.x + b.w - 2, y, 2, b.h);
      k.pix(b.label, b.x + b.w / 2, y + b.h / 2 - (b.sc || 2) * 3.5, b.sc || 2, b.off ? '#5a607c' : on ? '#201400' : '#fff', 'center', on || b.off ? null : '#14286a');
      if (b.sub) k.pix(b.sub, b.x + b.w / 2, y + b.h - 11, 1, b.off ? '#5a607c' : on ? '#604000' : '#b8ccff', 'center');
    }
    function pause(c) { c.fillStyle = 'rgba(4,6,16,.72)'; c.fillRect(0, 0, W, H); k.put(monk[1], W / 2, 130); k.pix('PAUSED', W / 2, 180, 5, '#ffd02e', 'center', '#402000'); k.pix(choose2, W / 2, 404, 1, '#8fa0d8', 'center'); }
    const choose2 = choose(['THE MONK IS MEDITATING', 'NOW WOULD BE A GOOD TIME TO CALL YOUR MOTHER', 'THE BALL IS FINE. THE BALL IS WAITING.']);

    // ── title ──
    let chai = '', monkPoke = 0; const unlocked = () => Math.min(L.length, api.load('unlocked', 1)), cleared = () => api.load('cleared', {});
    const title = {
      fps: 40, noPause: true, enter() { chai = ''; this.b = Array.from({ length: 9 }, (_, i) => ({ x: 60 + i * 65, y: rnd(80, 400), vx: rnd(40, 90) * (i % 2 ? 1 : -1), vy: rnd(40, 90), c: 'roygcbvpS'[i] })); this.blink = 0; },
      update(dt) { for (const b of this.b) { b.x += b.vx * dt; b.y += b.vy * dt; if (b.x < 30 || b.x > W - 30) { b.vx *= -1; b.x = clamp(b.x, 30, W - 30); } if (b.y < TOP + 14 || b.y > H - 10) { b.vy *= -1; b.y = clamp(b.y, TOP + 14, H - 10); } } if (monkPoke > 0) monkPoke -= dt; },
      draw() {
        k.bg(bgs[0]); for (const b of this.b) { g.globalAlpha = .5; k.put(SP[b.c], b.x, b.y, Math.sin(k.t + b.x / 60) * .4, 1, 1, .5); }
        g.globalAlpha = 1; const T = 'BRICKOUT'; [...T].forEach((ch, i) => { const y = 96 + Math.sin(k.t * 2.4 + i * .55) * 5, c = COL['roygcbvp'[i]]; k.pix(ch, 78 + i * 62, y, 9, c, 'left', mix(c, '#000000', .65)); });
        k.pix('16 LEVELS OF CONTROLLED DEMOLITION', W / 2, 178, 1, '#a8b8f0', 'center');
        k.put(monk[(k.t % 3.4 < .14 || monkPoke > 0) ? 1 : 0], W - 66, H - 52 + (monkPoke > 0 ? Math.sin(k.t * 60) * 2 : 0)); k.pix('A BITMONK GAME', W - 114, H - 30, 1, '#8fdc60', 'right'); k.pix('V1.3  OCT 2004', W - 114, H - 18, 1, '#5a8848', 'right');
        if (api.best()) k.pix('HI ' + commas(api.best()), 24, 13, 2, '#ffd02e'); if (api.load('secret', 0)) k.pix('CHAI CHAMPION', W - 24, 13, 2, '#ff8a1f', 'right');
      },
      buttons: () => [k.btn('PLAY', 220, 226, 200, 40, () => begin(0), { sc: 3, def: 1 }), k.btn(unlocked() > 1 ? 'CONTINUE: LEVEL ' + unlocked() : 'LEVELS', 220, 276, 200, 30, () => (unlocked() > 1 ? begin(unlocked() - 1) : k.go(levels))), unlocked() > 1 && k.btn('LEVELS', 220, 316, 200, 30, () => k.go(levels)), k.btn('HOW TO PLAY', 220, unlocked() > 1 ? 356 : 316, 200, 30, () => k.go(how))].filter(Boolean),
      grab: n => chai && 'chai'.startsWith(chai + n) || n === 'c',
      key(n) { chai = 'chai'.startsWith(chai + n) ? chai + n : n === 'c' ? 'c' : ''; if (chai) { monkPoke = .25; s.tone(300 + chai.length * 140, .08); } if (chai === 'chai') { chai = ''; s.seq(tune('E5 G5 B5 D6 - B5 D6:2'), .09, { vol: .05 }); begin(-1); } },
      down(x, y) { if (x > W - 104 && y > H - 90) { monkPoke = .4; s.tone(rnd(200, 300), .12, { to: 120, vol: .06 }); } },
    };
    const back = k.btn('BACK', 24, H - 44, 90, 28, () => k.go(title));
    const levels = {
      noPause: true, fps: 20, draw() { k.bg(bgs[1]); k.pix('PICK A LEVEL', W / 2, 62, 3, '#ffd02e', 'center', '#402000'); },
      buttons: () => [...MAP.map(([n], i) => k.btn(String(i + 1), 46 + (i % 4) * 140, 104 + Math.floor(i / 4) * 78, 126, 66, () => begin(i), { off: i >= unlocked(), draw: lvBtn, n, i })), back],
    };
    function lvBtn(c, b, hot, press) { btn(c, { ...b, label: '' }, hot, press); const m = MAP[b.i][1], y = b.y + (press ? 2 : 0); if (b.off) { k.pix('LOCKED', b.x + 63, y + 28, 1, '#5a607c', 'center'); return; } c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(b.x + 7, y + 7, 52, 42); m.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') { c.fillStyle = COL[ch]; c.fillRect(b.x + 9 + i * 3, y + 9 + j * 3, 3, 2); } })); k.pix(b.label, b.x + 92, y + 10, 3, hot ? '#201400' : '#fff', 'center'); const bs = cleared()[b.i]; k.pix(bs ? commas(bs) : '-', b.x + 92, y + 38, 1, hot ? '#604000' : '#b8ccff', 'center'); k.pix(b.n.slice(0, 19), b.x + 63, y + 54, 1, hot ? '#604000' : '#dfe8ff', 'center'); }
    const how = {
      noPause: true, fps: 20, draw() { k.bg(bgs[2]); k.pix('HOW TO PLAY', W / 2, 62, 3, '#ffd02e', 'center', '#402000'); ['MOUSE OR ARROWS MOVE. CLICK OR SPACE LAUNCHES.', 'DO NOT MISS THE BALL. THAT IS THE WHOLE GAME.', 'HIT LOTS OF BRICKS PER BOUNCE FOR A COMBO.'].forEach((t, i) => k.pix(t, W / 2, 104 + i * 16, 1, '#fff', 'center')); Object.keys(POW).forEach((p, i) => { const x = 70 + (i % 3) * 180, y = 180 + Math.floor(i / 3) * 66; k.put(caps[p], x, y, 0, 1.4); k.pix(POW[p][0], x + 28, y - 9, 1, '#fff'); k.pix({ E: 'BIGGER PADDLE', M: 'MORE BALLS', L: 'CLICK TO FIRE', C: 'STICKY PADDLE', F: 'BURNS THROUGH', S: 'CALM DOWN', U: 'OBVIOUSLY GOOD', N: 'ONE FREE SAVE', Z: 'DONT TOUCH IT' }[p], x + 28, y + 3, 1, '#c8a0c8'); }); k.pix('TYPE SLOWLY. THE MONK LISTENS.', W / 2, 388, 1, '#7a4a70', 'center'); }, buttons: [back],
    };

    // ── the game ──
    let P, balls, bricks, drops, shots, bugs, lives, score, shown, lvl, left, combo, state, catchOn, laser, fire, slowT, shield, lastHit, zapT, wide, nextLife, bolt, banner, stuckT, fromLevel, intro, elapsed;
    const begin = n => { score = shown = 0; lives = 3; nextLife = 15000; fromLevel = n; lvl = n; k.go(play, { arg: n, x: W / 2, y: H / 2 }); };
    const build = n => {
      const m = n < 0 ? SEC : MAP[n]; bricks = []; left = 0;
      for (let r = 0; r < 22; r++) { bricks.push([]); for (let c = 0; c < COLS; c++) { const t = (m[1][r] || '')[c] || '.'; if (t === '.') { bricks[r].push(null); continue; } const b = { t, r, c, x: OX + c * CW + 1, y: OY + 8 + r * CH, hp: t === 'S' ? 2 : t === 'G' ? 3 : 1, hit: 0, jx: 0, jy: 0, in: 0, seen: t !== 'h', delay: r * .03 + Math.abs(c - 7.5) * .018 }; if (t !== 'X') left++; bricks[r].push(b); } }
      return m;
    };
    const speed0 = () => 262 + Math.max(0, lvl) * 7;
    const newBall = () => { const b = { x: P.x, y: PY - 7, vx: 0, vy: 0, sp: speed0(), held: true, off: rnd(-8, 8), tr: [], fire: false }; balls.push(b); return b; };
    const resetPower = () => { catchOn = false; laser = 0; fire = 0; slowT = 0; wide = 1; };
    const play = {
      cursor: 'none',
      enter(n) { lvl = n; const m = build(n); P = { x: W / 2, w: 84, tw: 84, vx: 0, sq: 0, px: W / 2 }; balls = []; drops = []; shots = []; bugs = []; combo = 0; shield = false; bolt = null; lastHit = 0; zapT = 0; stuckT = 0; elapsed = 0; resetPower(); newBall(); state = 'ready'; banner = { t: 0, big: n < 0 ? 'SECRET LEVEL' : 'LEVEL ' + (n + 1), small: m[0] }; s.seq(n < 0 ? tune('E5 G5 B5 E6') : tune('C5 E5 G5 C6'), .08, { vol: .04 }); intro = 0; },
      move(x) { P.px = x; P.mouse = true; }, down() { act(); }, grab: () => true,
      key(n) { if (n === 'space' || n === 'enter' || n === 'up') act(); },
      update, draw,
    };
    function act() { if (state === 'ready' || state === 'play') { const h = balls.filter(b => b.held); if (h.length) { h.forEach(b => { b.held = false; const a = clamp((b.x - P.x) / (P.w / 2), -.85, .85) * 1.0; b.vx = Math.sin(a) * b.sp; b.vy = -Math.cos(a) * b.sp; }); state = 'play'; s.tone(330, .09, { to: 660 }); return; } if (laser > 0 && state === 'play') shoot(); } }
    function shoot() { if (shots.length > 7) return; laser--; for (const d of [-1, 1]) shots.push({ x: P.x + d * (P.w / 2 - 8), y: PY - 10 }); s.tone(1500, .1, { to: 300, vol: .035 }); P.sq = .5; if (!laser) k.pop('LASER EMPTY', P.x, PY - 20, { pix: 1, color: '#e8364a' }); }
    const add = (n, x, y, big) => { const m = clamp(1 + Math.floor(combo / 6), 1, 8); const v = n * m; score += v; if (big || m > 1) k.pop((m > 1 ? 'X' + m + ' ' : '') + v, x, y, { pix: big ? 2 : 1, color: m > 4 ? '#ffd02e' : '#fff', shadow: '#000', rise: 22, dur: .7 }); if (score >= nextLife) { nextLife += 25000; lives++; k.pop('EXTRA LIFE!', W / 2, 300, { pix: 3, color: '#ff7ac0', shadow: '#000', dur: 1.5 }); s.seq(tune('C5 E5 G5 C6 G5 C6'), .07); } };
    function smash(b, x, y, how) {
      lastHit = 0; if (b.t === 'X') { b.hit = 1; s.tone(1900, .05, { vol: .03, type: 'triangle' }); if (how !== 'laser') k.burst(x, y, 3, { color: '#fff', vs: [30, 120] }); return; }
      b.seen = true; b.hp -= how === 'fire' || how === 'boom' ? 9 : 1; b.hit = 1; combo++;
      const nb = [[0, 1], [0, -1], [1, 0], [-1, 0]]; for (const [r, c] of nb) { const q = bricks[b.r + r] && bricks[b.r + r][b.c + c]; if (q) { q.jx = c * 2.4; q.jy = r * 2.4; } }
      const f = 260 * 2 ** (Math.min(24, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, combo >> 1)]) / 12);
      if (b.hp > 0) { s.tone(f * 1.5, .07, { type: 'triangle', vol: .07 }); s.tone(2400, .03, { vol: .02 }); add(5, b.x + BW / 2, b.y); return; }
      bricks[b.r][b.c] = null; left--; const cx = b.x + BW / 2, cy = b.y + BH / 2, c = COL[b.t];
      s.tone(f, .09, { vol: .05 }); s.noise(.05, { vol: .05, f: 3000 }); k.burst(cx, cy, 9, { color: [c, mix(c, '#ffffff', .5), mix(c, '#000000', .3)], shape: 'rot', g: 520, vs: [30, 170], ss: [3, 8], ls: [.35, .8] });
      add(PTS[b.t] || 10, cx, cy, b.t === 'T');
      if (b.t === 'T') { k.shake(6, .3); k.freeze(.04); s.noise(.5, { vol: .3, f: 400, to: 60, type: 'lowpass' }); k.burst(cx, cy, 22, { color: ['#fff3b0', '#ff8a1f', '#e8364a'], vs: [80, 300], ss: [3, 7], g: 100 }); k.emit(cx, cy, { v: 0, shape: 'ring', size: 20, grow: 6, life: .35, color: '#ffe9a0' }); k.after(.07, () => { for (let r = -1; r <= 1; r++) for (let q = -1; q <= 1; q++) { const o = bricks[b.r + r] && bricks[b.r + r][b.c + q]; if (o) o.t === 'X' ? (bricks[o.r][o.c] = null, k.burst(o.x + 18, o.y + 8, 8, { color: '#8894b8', g: 400 })) : smash(o, o.x, o.y, 'boom'); } }); }
      if (b.t === '?' || Math.random() < .085) drop(cx, cy);
      if (left <= 0 && state === 'play') win();
    }
    function drop(x, y, force) { if (drops.length > 3 && !force) return; const bag = 'EEEMMMMLLLCCFFSSNNUZZ'; let p = force || choose(bag); if (p === 'U' && Math.random() < .5) p = 'M'; drops.push({ p, x: clamp(x, 30, W - 30), y, vy: -60, t: rnd(0, 6) }); }
    function grabPow(d) {
      const [n, c] = POW[d.p]; s.seq(d.p === 'Z' ? [300, 220, 160] : [520, 660, 880], .05, { vol: .05 }); k.pop(n, P.x, PY - 24, { pix: 2, color: mix(c, '#ffffff', .4), shadow: '#000' }); k.burst(P.x, PY, 14, { color: [c, '#fff'], vs: [60, 220], g: 300 }); score += 50; P.sq = 1;
      if (d.p === 'E') wide = Math.min(1.7, wide + .35); if (d.p === 'Z') wide = Math.max(.65, wide - .35);
      if (d.p === 'M') { const src = balls.filter(b => !b.held); for (const b of (src.length ? src : balls).slice(0, 3)) for (const q of [-.35, .35]) { if (balls.length > 14) break; const a = Math.atan2(b.vy || -1, b.vx) + q; balls.push({ ...b, held: false, vx: Math.cos(a) * b.sp, vy: Math.sin(a) * b.sp, tr: [] }); } if (!src.length) act(); }
      if (d.p === 'L') laser += 14; if (d.p === 'C') catchOn = 8; if (d.p === 'F') fire = 7; if (d.p === 'S') { slowT = 9; } if (d.p === 'U') lives++; if (d.p === 'N') shield = true;
    }
    function win() { state = 'won'; balls.forEach(b => { b.vx = b.vy = 0; k.burst(b.x, b.y, 16, { color: ['#fff', '#8fb0ff'] }); }); balls = []; s.seq(tune('G4 C5 E5 G5 - E5 G5:3'), .11, { vol: .055 }); const bonus = lives * 200 + Math.max(0, Math.round(90 - elapsed)) * 10; score += bonus; banner = { t: 0, big: lvl < 0 ? 'DELICIOUS' : 'CLEAR!', small: 'BONUS ' + commas(bonus) };
      if (lvl >= 0) { const c = cleared(); const got = score; api.save('cleared', { ...c, [lvl]: Math.max(c[lvl] || 0, got) }); api.save('unlocked', Math.max(unlocked(), Math.min(L.length, lvl + 2))); } else api.save('secret', 1);
      for (let i = 0; i < 6; i++) k.after(.2 + i * .22, () => { const x = rnd(80, W - 80), y = rnd(90, 300); k.burst(x, y, 20, { color: [COL[choose('roygcbvp')], '#fff'], vs: [60, 220], g: 180, ls: [.5, 1] }); s.noise(.12, { vol: .05, f: 1500 }); });
      k.after(2.1, () => { if (lvl < 0) k.go(secretEnd); else if (lvl + 1 >= L.length) k.go(ending); else { lvl++; k.go(play, { arg: lvl }); } }); }
    function die() { combo = 0; s.seq([392, 330, 262, 165], .12, { vol: .06, type: 'triangle' }); k.shake(7, .35); k.burst(P.x, PY, 34, { color: ['#dfe6ff', '#3d6cf0', '#ffd02e'], vs: [60, 320], g: 400, ls: [.4, 1] }); lives--; state = 'dead'; drops = []; shots = []; P.gone = true; k.after(1.1, () => { if (lives <= 0) { k.go(over, { arg: api.best(score) }); return; } P.gone = false; resetPower(); P.sq = 1; newBall(); state = 'ready'; }); }

    const solid = (x, y, r) => { const c0 = Math.floor((x - r - OX) / CW), c1 = Math.floor((x + r - OX) / CW), r0 = Math.floor((y - r - OY - 8) / CH), r1 = Math.floor((y + r - OY - 8) / CH); for (let q = r0; q <= r1; q++) for (let c = c0; c <= c1; c++) { const b = bricks[q] && bricks[q][c]; if (b && x + r > b.x && x - r < b.x + BW && y + r > b.y && y - r < b.y + BH) return b; } return null; };
    function update(dt) {
      shown += (score - shown) * Math.min(1, dt * 9); if (banner) { banner.t += dt; if (banner.t > 1.9) banner = null; } intro += dt;
      const mv = (k.held('right', 'd') ? 1 : 0) - (k.held('left', 'a') ? 1 : 0); if (mv) { P.mouse = false; P.px = clamp(P.px + mv * 520 * dt, 10, W - 10); }
      P.tw = 84 * wide; P.w += (P.tw - P.w) * Math.min(1, dt * 12); const ox = P.x; P.px = clamp(P.px, 12 + P.w / 2, W - 12 - P.w / 2); P.x += (P.px - P.x) * Math.min(1, dt * 26); P.vx = (P.x - ox) / dt; P.sq = Math.max(0, P.sq - dt * 5);
      if (state === 'play') { elapsed += dt; lastHit += dt; } if (fire > 0) fire -= dt; if (slowT > 0) slowT -= dt; if (catchOn > 0 && (catchOn -= 0) < .5) catchOn = false;
      for (const row of bricks) for (const b of row) if (b) { if (b.hit > 0) b.hit = Math.max(0, b.hit - dt * 7); if (b.jx || b.jy) { b.jx *= Math.exp(-dt * 12); b.jy *= Math.exp(-dt * 12); if (Math.abs(b.jx) + Math.abs(b.jy) < .1) b.jx = b.jy = 0; } }
      // balls
      const held = balls.filter(b => b.held); for (const b of held) { b.off = clamp(b.off, -P.w / 2 + 6, P.w / 2 - 6); b.x = P.x + b.off; b.y = PY - 7; b.tr.length = 0; }
      for (const b of balls) {
        if (b.held || state !== 'play') continue; b.sp = Math.min(520, b.sp + dt * 3.2); const sp = b.sp * (slowT > 0 ? .68 : 1), m = Math.hypot(b.vx, b.vy) || 1; b.vx *= sp / m; b.vy *= sp / m; if (Math.abs(b.vy) < sp * .22) b.vy = (b.vy < 0 ? -1 : 1) * sp * .22;
        b.tr.push(b.x, b.y); if (b.tr.length > 22) b.tr.splice(0, 2); const n = Math.ceil(sp * dt / 4), h = dt / n, r = 5;
        for (let i = 0; i < n; i++) {
          b.x += b.vx * h; if (b.x < 10 + r) { b.x = 10 + r; b.vx = Math.abs(b.vx); wall(); } else if (b.x > W - 10 - r) { b.x = W - 10 - r; b.vx = -Math.abs(b.vx); wall(); }
          let q = solid(b.x, b.y, r); if (q) { const f = fire > 0 && q.t !== 'X'; smash(q, b.x, b.y, f ? 'fire' : ''); if (!f) { b.x -= b.vx * h; b.vx *= -1; } if (state !== 'play') break; }
          b.y += b.vy * h; if (b.y < TOP + 2 + r) { b.y = TOP + 2 + r; b.vy = Math.abs(b.vy); wall(); }
          q = solid(b.x, b.y, r); if (q) { const f = fire > 0 && q.t !== 'X'; smash(q, b.x, b.y, f ? 'fire' : ''); if (!f) { b.y -= b.vy * h; b.vy *= -1; } if (state !== 'play') break; }
          if (b.vy > 0 && b.y > PY - 6 && b.y < PY + 9 && Math.abs(b.x - P.x) < P.w / 2 + r) {
            const d = clamp((b.x - P.x) / (P.w / 2), -1, 1), a = d * 1.06 + clamp(P.vx / 2600, -.16, .16); b.y = PY - 6; b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp; combo = 0; P.sq = 1; k.burst(b.x, PY - 3, 5, { color: '#8fb0ff', vs: [30, 110], g: 200 }); s.tone(330 + Math.abs(d) * 110, .07, { vol: .05 });
            if (catchOn > 0) { catchOn--; b.held = true; b.off = b.x - P.x; if (catchOn < 1) catchOn = false; break; }
          }
          if (shield && b.vy > 0 && b.y > H - 14) { shield = false; b.vy = -Math.abs(b.vy); b.y = H - 14; s.tone(200, .25, { to: 900, vol: .06 }); k.shake(4, .2); for (let x = 20; x < W; x += 24) k.burst(x, H - 8, 2, { color: '#ffd02e', vs: [40, 160] }); }
        }
        if (fire > 0 && Math.random() < .7) k.emit(b.x, b.y, { v: rnd(5, 40), color: choose(['#ff8a1f', '#ffd02e', '#e8364a']), size: rnd(3, 6), life: .3, g: -60 });
        for (const e of bugs) if (Math.hypot(b.x - e.x, b.y - e.y) < 15) { const a = Math.atan2(b.y - e.y, b.x - e.x); b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; squish(e); break; }
      }
      const was = balls.length; balls = balls.filter(b => b.y < H + 12); if (was && !balls.length && state === 'play') die();
      // capsules
      for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.vy = Math.min(125, d.vy + 260 * dt); d.y += d.vy * dt; d.t += dt; if (!P.gone && d.y > PY - 12 && d.y < PY + 14 && Math.abs(d.x - P.x) < P.w / 2 + 14) { drops.splice(i, 1); grabPow(d); } else if (d.y > H + 12) drops.splice(i, 1); }
      for (let i = shots.length - 1; i >= 0; i--) { const q = shots[i]; q.y -= 620 * dt; const b = solid(q.x, q.y, 2); let gone = q.y < TOP + 4; if (b) { smash(b, q.x, q.y, 'laser'); gone = true; } for (const e of bugs) if (Math.abs(e.x - q.x) < 12 && Math.abs(e.y - q.y) < 12) { squish(e); gone = true; } if (gone) { k.burst(q.x, q.y, 3, { color: '#ff8090' }); shots.splice(i, 1); } }
      // bugs (they are in every program)
      if (state === 'play' && lvl >= 3 && bugs.length < 2 && Math.random() < dt * .07) bugs.push({ x: rnd(60, W - 60), y: TOP + 12, t: rnd(0, 9), a: 1.5 });
      bugs = bugs.filter(e => !e.dead && e.y < H + 20); for (const e of bugs) { e.t += dt; e.a += Math.sin(e.t * 1.7) * dt * 3; const nx = e.x + Math.cos(e.a) * 46 * dt, ny = e.y + (Math.sin(e.a) * 26 + 18) * dt; if (!solid(nx, ny, 9)) { e.x = nx; e.y = ny; } else e.a += 3 * dt + .1; if (e.x < 24 || e.x > W - 24) { e.x = clamp(e.x, 24, W - 24); e.a = Math.PI - e.a; } }
      // the monk helps
      if (state === 'play' && lastHit > (left < 4 ? 9 : 16)) { lastHit = 4; const all = bricks.flat().filter(b => b && b.t !== 'X'); if (all.length) { const b = choose(all); bolt = { x: b.x + BW / 2, y: b.y + BH / 2, t: .3, p: Array.from({ length: 9 }, (_, i) => rnd(-16, 16) * (i && i < 8 ? 1 : 0)) }; zapT = 1.4; s.noise(.3, { vol: .2, f: 4000, to: 500 }); s.tone(1200, .25, { to: 80, type: 'sawtooth', vol: .07 }); k.shake(4, .2); const o = combo; smash(b, b.x, b.y, 'boom'); combo = o; } }
      if (bolt && (bolt.t -= dt) <= 0) bolt = null; if (zapT > 0) zapT -= dt;
    }
    let wallT = 0; const wall = () => { const n = k.real; if (n - wallT > .04) { wallT = n; s.tone(220, .04, { vol: .03 }); } };
    function squish(e) { if (e.dead) return; e.dead = true; score += 100; k.pop('DEBUGGED +100', e.x, e.y, { pix: 1, color: '#8fdc60', shadow: '#000' }); k.burst(e.x, e.y, 14, { color: ['#8fdc60', '#3c8830'], vs: [40, 160], g: 300 }); s.tone(500, .12, { to: 90, type: 'sawtooth', vol: .05 }); if (Math.random() < .4) drop(e.x, e.y); }
    function drawField() {
      k.bg(bgs[lvl < 0 ? 2 : Math.floor(lvl / 4)]);
      for (const row of bricks) for (const b of row) if (b && b.seen) { const q = clamp((intro - b.delay) * 4, 0, 1); if (q >= 1) g.drawImage(SHADOW.c, b.x + b.jx + 5, b.y + b.jy + 6, BW, BH); }
      for (const row of bricks) for (const b of row) if (b) { const q = clamp((intro - b.delay) * 4, 0, 1); if (q <= 0) continue; const y = b.y + b.jy - (1 - ease.out(q)) * 40; if (!b.seen) { if (Math.sin(k.t * 2 + b.c * 1.3 + b.r * .8) > .93) { g.globalAlpha = .13; g.drawImage(SP.h.c, b.x, y, BW, BH); g.globalAlpha = 1; } continue; } if (q < 1) g.globalAlpha = q; g.drawImage(SP[b.t].c, b.x + b.jx, y, BW, BH); if (q < 1) g.globalAlpha = 1; if ((b.t === 'S' && b.hp < 2) || (b.t === 'G' && b.hp < 3)) g.drawImage(CRACK.c, b.x + b.jx, y, BW, BH); if (b.t === 'G' && b.hp < 2) g.drawImage(CRACK.c, b.x + b.jx + 4, y, BW - 8, BH); if (b.hit > 0) { g.globalAlpha = b.hit * .8; g.drawImage(WHITE.c, b.x + b.jx, y, BW, BH); g.globalAlpha = 1; } }
    }
    function draw() {
      drawField(); if (shield) { g.fillStyle = `rgba(255,208,46,${.55 + Math.sin(k.t * 8) * .2})`; g.fillRect(10, H - 9, W - 20, 3); }
      for (const e of bugs) { const f = Math.sin(e.t * 22) * 2; g.fillStyle = '#10240c'; for (const d of [-1, 1]) for (let i = -1; i < 2; i++) g.fillRect(e.x + d * 9 - 1 + (i ? 0 : d * 2), e.y + i * 5 + (i ? f * d : -f * d) * .5, 4, 2); g.fillStyle = '#62b848'; g.fillRect(e.x - 7, e.y - 7, 14, 14); g.fillStyle = '#8fdc60'; g.fillRect(e.x - 7, e.y - 7, 14, 4); g.fillStyle = '#10240c'; g.fillRect(e.x - 1, e.y - 3, 2, 10); g.fillStyle = '#fff'; g.fillRect(e.x - 5, e.y - 9, 4, 4); g.fillRect(e.x + 1, e.y - 9, 4, 4); g.fillStyle = '#c00'; g.fillRect(e.x - 4, e.y - 8, 2, 2); g.fillRect(e.x + 2, e.y - 8, 2, 2); }
      for (const d of drops) k.put(caps[d.p], d.x + Math.sin(d.t * 3) * 2, d.y, 0, 1, 1 + Math.sin(d.t * 6) * .06);
      for (const q of shots) { g.fillStyle = '#ff5068'; g.fillRect(q.x - 1.5, q.y - 7, 3, 14); g.fillStyle = '#fff'; g.fillRect(q.x - .5, q.y - 6, 1, 10); }
      for (const b of balls) { const T = b.tr; g.fillStyle = fire > 0 ? '#ff8a1f' : '#8fb0ff'; for (let i = 0; i < T.length; i += 2) { const q = i / T.length; g.globalAlpha = q * .34; const z = 2 + q * 7; g.fillRect(T[i] - z / 2, T[i + 1] - z / 2, z, z); } g.globalAlpha = 1; if (fire > 0) k.put(FIRE, b.x, b.y, 0, 1.2); k.put(BALL, b.x, b.y, 0, .86); }
      if (!P.gone) paddle(); k.drawParts(); k.drawPops();
      if (bolt) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); bolt.p.forEach((o, i) => { const q = i / 8; g.lineTo(lerp(W / 2, bolt.x, q) + o, lerp(24, bolt.y, q)); }); g.stroke(); g.strokeStyle = '#8fdc60'; g.lineWidth = 1; g.stroke(); }
      hud();
      if (banner) { const t = banner.t, e = t < .35 ? ease.back(t / .35) : t > 1.5 ? 1 - ease.in((t - 1.5) / .4) : 1, y = 318; g.fillStyle = `rgba(5,6,16,${.72 * clamp(e, 0, 1)})`; g.fillRect(10, y - 32 * clamp(e, 0, 1), W - 20, 74 * clamp(e, 0, 1)); if (e > .2) { k.pix(banner.big, W / 2 + (1 - e) * 200, y - 18, 4, '#ffd02e', 'center', '#402000'); k.pix(banner.small, W / 2 - (1 - e) * 200, y + 20, 2, '#fff', 'center'); } }
      else if (state === 'ready' && Math.sin(k.t * 5) > -.3) k.pix('CLICK OR SPACE TO LAUNCH', W / 2, 366, 1, '#a8b8f0', 'center');
    }
    function paddle() {
      const q = P.sq, w = P.w * (1 + q * .08), h = 12 * (1 - q * .28), x = P.x - w / 2, y = PY + q * 3; g.fillStyle = 'rgba(0,0,8,.35)'; g.fillRect(x + 5, y + 7, w, h);
      g.fillStyle = '#1c2238'; g.fillRect(x, y, w, h); g.fillStyle = '#c8d4ff'; g.fillRect(x + 1, y + 1, w - 2, 3); g.fillStyle = '#7488d0'; g.fillRect(x + 1, y + 4, w - 2, h - 6); g.fillStyle = laser > 0 ? '#e8364a' : catchOn > 0 ? '#5cc94a' : '#ff8a1f'; g.fillRect(x + 1, y + 1, 11, h - 2); g.fillRect(x + w - 12, y + 1, 11, h - 2); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 1, y + 1, 11, 2); g.fillRect(x + w - 12, y + 1, 11, 2);
      if (laser > 0) { g.fillStyle = '#dfe6ff'; g.fillRect(x + 6, y - 6, 4, 7); g.fillRect(x + w - 10, y - 6, 4, 7); k.pix(laser, P.x, y + 3, 1, '#fff', 'center'); } else { g.fillStyle = '#1c2238'; g.fillRect(P.x - 6, y + 4, 2, 2); g.fillRect(P.x + 4, y + 4, 2, 2); }
    }
    function hud() {
      k.pix(String(Math.round(shown)).padStart(6, '0'), 16, 10, 2, '#fff'); k.pix('HI ' + commas(Math.max(api.best(), score)), 100, 14, 1, '#ffd02e'); k.put(monkS[zapT > 0 || k.t % 4 < .12 ? 1 : 0], W / 2, 17); if (zapT > 0) k.pix('HMPH', W / 2 + 20, 13, 1, '#8fdc60');
      const n = Math.min(8, lives - (state === 'dead' ? 0 : 1)); for (let i = 0; i < n; i++) { const x = W - 40 - i * 24; g.fillStyle = '#7488d0'; g.fillRect(x, 14, 20, 6); g.fillStyle = '#ff8a1f'; g.fillRect(x, 14, 4, 6); g.fillRect(x + 16, 14, 4, 6); }
      k.pix(lvl < 0 ? 'L ??' : 'L ' + (lvl + 1), W / 2 - 24, 13, 1, '#a8b8f0', 'right'); const m = clamp(1 + Math.floor(combo / 6), 1, 8); if (m > 1) k.pix('COMBO X' + m, 196, 14, 1, '#ff8a1f');
      let y = 40; const bar = (t, mx, c, n2) => { if (t > 0) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(W - 78, y + 8, 60, 9); g.fillStyle = c; g.fillRect(W - 77, y + 9, 58 * clamp(t / mx, 0, 1), 7); k.pix(n2, W - 74, y + 9, 1, '#fff'); y += 12; } }; bar(fire, 7, '#ff5010', 'FIRE'); bar(slowT, 9, '#38c8e0', 'SLOW'); bar(catchOn || 0, 8, '#5cc94a', 'CATCH');
    }
    const over = {
      noPause: true, fps: 40, enter(nb) { this.nb = nb; this.q = 0; shown = 0; s.seq(tune(nb ? 'C5 E5 G5 C6 B5 C6:2' : 'G4 E4 C4 G3:2'), .14, { vol: .05 }); if (nb) for (let i = 0; i < 5; i++) k.after(.3 + i * .3, () => k.burst(rnd(100, 540), rnd(80, 200), 20, { color: [COL[choose('roygcbvp')], '#fff'], g: 200, vs: [60, 240] })); this.msg = choose(['THE BRICKS WIN THIS ONE', 'THE BALL SENDS ITS REGARDS', 'GRAVITY: 1  YOU: 0', 'GO OUTSIDE. OR PLAY AGAIN.']); },
      update(dt) { shown += (score - shown) * Math.min(1, dt * 4); }, draw() { k.bg(bgs[2]); k.pix('GAME OVER', W / 2, 92, 6, '#e8364a', 'center', '#300010'); k.pix(this.msg, W / 2, 152, 1, '#c8a0c8', 'center'); k.pix(commas(shown), W / 2, 190, 5, '#fff', 'center', '#000'); if (this.nb) { if (Math.sin(k.t * 7) > -.4) k.pix('NEW HIGH SCORE!', W / 2, 242, 2, '#ffd02e', 'center', '#402000'); } else k.pix('BEST ' + commas(api.best()), W / 2, 242, 2, '#8fa0d8', 'center'); k.drawParts(); },
      buttons: () => [k.btn('TRY LEVEL ' + (lvl < 0 ? '??' : lvl + 1) + ' AGAIN', 200, 290, 240, 36, () => begin(lvl), { def: 1 }), k.btn('TITLE', 200, 336, 240, 30, () => k.go(title))],
    };
    const ending = {
      noPause: true, fps: 40, enter() { this.nb = api.best(score); s.seq(tune('C5 C5 C5 C5:3 G#4:3 A#4:3 C5:2 A#4 C5:4'), .1, { vol: .05 }); }, update(dt) { if (Math.random() < dt * 3) k.burst(rnd(40, 600), rnd(40, 260), 18, { color: [COL[choose('roygcbvp')], '#fff'], g: 160, vs: [60, 240], ls: [.6, 1.1] }); },
      draw() { k.bg(bgs[3]); k.drawParts(); k.put(monk[k.t % 2 < .2 ? 1 : 0], W / 2, 110 - Math.abs(Math.sin(k.t * 5)) * 16); k.pix('YOU FIXED THE COMPUTER', W / 2, 164, 3, '#ffd02e', 'center', '#402000'); ['THAT WAS ALL SIXTEEN. I ONLY TESTED THE LAST ONE TWICE', 'SO HONESTLY I AM AS SURPRISED AS YOU ARE.', '', 'THANKS FOR PLAYING MY GAME. IT TOOK ELEVEN WEEKENDS.', '- BITMONK', '', 'P.S. I PROGRAM BETTER WITH A HOT DRINK. SO DOES THE MONK.', 'IF YOU KNOW WHICH ONE, TELL HIM ON THE TITLE SCREEN.'].forEach((t, i) => k.pix(t, W / 2, 206 + i * 15, 1, i > 5 ? '#8fdc60' : '#dfe8ff', 'center')); k.pix('SCORE ' + commas(score) + (this.nb ? '  NEW HIGH SCORE!' : ''), W / 2, 346, 2, '#fff', 'center'); },
      buttons: [k.btn('TITLE', 220, 388, 200, 34, () => k.go(title), { def: 1 })],
    };
    const secretEnd = {
      noPause: true, fps: 40, enter() { this.nb = api.best(score); }, draw() { k.bg(bgs[1]); k.put(monk[1], W / 2, 120, 0, 1.3); for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) { const q = (k.t * .4 + j / 7) % 1; g.globalAlpha = .5 * (1 - q); g.fillStyle = '#fff'; g.fillRect(W / 2 - 16 + i * 16 + Math.sin(q * 9 + i) * 5, 72 - q * 40, 4, 4); } g.globalAlpha = 1; ['YOU FOUND THE SECRET LEVEL', '', 'MY MOM SAYS THE TRICK IS TO CRUSH THE CARDAMOM FIRST AND', 'LET IT BOIL OVER ONCE. ONLY ONCE. THEN YOU STIR.', 'THIS LEVEL IS FOR HER. SHE GOT TO LEVEL 4.', '', 'IT SAYS CHAI CHAMPION ON YOUR TITLE SCREEN NOW.', 'NOBODY ELSE WILL KNOW WHAT IT MEANS. THAT IS THE POINT.'].forEach((t, i) => k.pix(t, W / 2, 192 + i * 17, i ? 1 : 2, i ? '#dfe8ff' : '#ff8a1f', 'center')); k.pix('SCORE ' + commas(score), W / 2, 346, 2, '#fff', 'center'); },
      buttons: [k.btn('THANKS, SANJAYS MOM', 190, 388, 260, 34, () => k.go(title), { def: 1 })],
    };
    k.toTitle = () => k.go(title, { cut: 1 });
    k.test = { begin, get st() { return { lives, score, lvl, left, state, balls: balls && balls.length, sc: Object.entries({ title, levels, how, play, over, ending, secretEnd }).find(([, v]) => v === k.sc)?.[0] }; }, get P() { return P; }, get balls() { return balls; }, win: () => { bricks.flat().forEach(b => b && b.t !== 'X' && (bricks[b.r][b.c] = null)); left = 0; win(); }, set lives(v) { lives = v; }, drop, grabPow };
    return k.begin(title);
  },
};
