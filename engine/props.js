// Props: everything drawn by hand. The kid, the truck, the cookout photo, the grin, the chair webbing.

/** A jaw: gum plus a zigzag of shark teeth. dir 1 hangs down, -1 stands up. edge(x) shifts the gum line. */
function jaw(c, x0, x1, y, dir, len, n, tooth, gum, edge = () => 0, back = 1200) {
  const w = (x1 - x0) / n;
  c.fillStyle = gum; c.beginPath(); c.moveTo(x0, y - dir * back); for (let i = 0; i <= n * 4; i++) { const x = x0 + w * i / 4; c.lineTo(x, y + edge(x)); } c.lineTo(x1, y - dir * back); c.fill();
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w, b = a + w, m = (a + b) / 2 + (rnd(i * 3 + dir) - .5) * w * .18, l = len * (.82 + .3 * rnd(i * 7 + dir + 2)), ea = edge(a) - dir * 3, eb = edge(b) - dir * 3, tip = y + edge(m) + dir * l;
    c.fillStyle = tooth; c.beginPath(); c.moveTo(a, y + ea); c.quadraticCurveTo(lerp(a, m, .35) - w * .04, y + edge(m) + dir * l * .55, m, tip); c.quadraticCurveTo(lerp(b, m, .35) + w * .04, y + edge(m) + dir * l * .55, b, y + eb); c.fill();
    c.fillStyle = 'rgba(120,30,20,.22)'; c.beginPath(); c.moveTo(m, tip); c.quadraticCurveTo(lerp(b, m, .35) + w * .04, y + edge(m) + dir * l * .55, b, y + eb); c.lineTo(lerp(m, b, .45), y + eb); c.fill();
  }
}

/** Lawn-chair webbing. grow 0..1 pulls the straps in; row(i) may return a colour override. */
function weave(c, t, { s = 120, grow = 1, a = C.green, b = C.cream, line = C.gold, bg = C.ink, horiz, skip } = {}) {
  if (bg) fillAll(c, bg);
  const nx = Math.ceil(W / s) + 1, ny = Math.ceil(H / s) + 1, g = s * .1;
  const strap = (x, y, w, h, vert, col) => {
    c.fillStyle = col; c.fillRect(x, y, w, h); c.fillStyle = line;
    if (vert) { c.fillRect(x + w * .14, y, w * .07, h); c.fillRect(x + w * .79, y, w * .07, h); } else { c.fillRect(x, y + h * .14, w, h * .07); c.fillRect(x, y + h * .79, w, h * .07); }
  };
  for (let i = 0; i < nx; i++) { const k = outExpo(inv(i / nx * .55, i / nx * .55 + .45, grow)), h = H * k; strap(i * s + g / 2, i % 2 ? H - h : 0, s - g, h, 1, i % 3 === 1 ? a : b); }
  for (let j = 0; j < ny; j++) {
    if (skip && skip(j)) continue;
    const k = outExpo(inv(.2 + j / ny * .4, .6 + j / ny * .4, grow)), w = W * k, x0 = j % 2 ? W - w : 0, col = horiz ? horiz(j) : j % 3 === 1 ? b : a;
    c.save(); c.beginPath(); c.rect(x0, 0, w, H); c.clip();
    for (let i = 0; i < nx; i++) if ((i + j) % 2) { c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(i * s - g / 2, j * s + g / 2, s + g, s - g + 6); strap(i * s - g, j * s + g / 2, s + g * 2, s - g, 0, col); }
    c.restore();
  }
}

/** Truck face, centred on 0,0, about 1500 wide. lamp 0..1 lights the headlights. */
function truck(c, lamp, bounce = 0, body = C.orange) {
  const dk = mix(body, C.ink, .55), md = mix(body, C.ink, .22), chrome = '#cfe0dc';
  c.save(); c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.ellipse(0, 372, 880, 40, 0, 0, TAU); c.fill();
  c.fillStyle = '#0a0f10'; for (const s of [-1, 1]) c.beginPath(), c.roundRect(s * 610 - 105, 130, 210, 245, 34), c.fill();
  c.translate(0, bounce);
  poly(c, [[-560, -190], [-430, -470], [430, -470], [560, -190]], dk); poly(c, [[-500, -200], [-392, -435], [392, -435], [500, -200]], '#12292d');
  poly(c, [[-330, -200], [-250, -435], [-110, -435], [-190, -200]], 'rgba(163,217,212,.16)'); poly(c, [[60, -200], [140, -435], [180, -435], [100, -200]], 'rgba(163,217,212,.12)');
  c.fillStyle = md; c.beginPath(); c.moveTo(-720, 0); c.quadraticCurveTo(-700, -205, -540, -215); c.lineTo(540, -215); c.quadraticCurveTo(700, -205, 720, 0); c.fill();
  c.fillStyle = body; c.beginPath(); c.roundRect(-755, -100, 1510, 320, 46); c.fill();
  c.fillStyle = mix(body, '#ffffff', .35); c.beginPath(); c.roundRect(-735, -92, 1470, 14, 7); c.fill();
  c.fillStyle = '#0d1718'; c.beginPath(); c.roundRect(-690, -56, 1380, 220, 30); c.fill(); c.strokeStyle = chrome; c.lineWidth = 9; c.stroke();
  for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? '#7d9694' : chrome; c.fillRect(-345, -34 + i * 27, 690, 10); }
  c.fillStyle = body; c.beginPath(); c.roundRect(-128, 10, 256, 88, 12); c.fill(); c.strokeStyle = chrome; c.lineWidth = 6; c.stroke();
  fitText(c, 'RICKIE', -104, 30, 208, 48, { fill: C.cream });
  for (const x of [-585, -430, 430, 585]) {
    circle(c, x, 54, 76, chrome); circle(c, x, 54, 66, '#33484a'); circle(c, x, 54, 62, mix('#5f7c7b', '#fff8d8', lamp));
    c.save(); c.beginPath(); c.arc(x, 54, 62, 0, TAU); c.clip(); c.strokeStyle = lamp > .5 ? 'rgba(240,190,90,.55)' : 'rgba(10,20,20,.35)'; c.lineWidth = 4; for (let i = -4; i < 5; i++) { c.beginPath(); c.moveTo(x + i * 16, -20); c.lineTo(x + i * 16, 130); c.stroke(); } c.restore();
    circle(c, x - 20, 32, 13, 'rgba(255,255,255,.8)');
  }
  for (const s of [-1, 1]) { c.fillStyle = C.red; c.beginPath(); c.roundRect(s * 508 - 26, 126, 52, 20, 6); c.fill(); }
  c.fillStyle = chrome; c.beginPath(); c.roundRect(-790, 210, 1580, 84, 26); c.fill(); c.fillStyle = '#7d9694'; c.beginPath(); c.roundRect(-790, 258, 1580, 36, 18); c.fill();
  c.restore();
  if (lamp > 0) for (const x of [-585, -430, 430, 585]) { glow(c, x, 54 + bounce, 360, '#ffc861', lamp * .5); glow(c, x, 54 + bounce, 110, '#ffffff', lamp * .8); }
}

/** Folding chair in side-on 3/4. open 0..1. */
function chair(c, open = 1, a = C.green, b = C.cream) {
  const k = clamp(open, 0, 1.2); c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  const bk = lerp(-1.5, -1.83, k), sx = 150 * k + 14, sy = lerp(-120, 12, k); // back angle, seat front
  const bx = Math.cos(bk) * 250, by = Math.sin(bk) * 250;
  c.strokeStyle = '#dfe9e4'; c.lineWidth = 13;
  c.beginPath(); c.moveTo(-70 * k, 200); c.lineTo(sx, -46 * k); c.moveTo(sx, 200); c.lineTo(-60 * k, 0); c.stroke();
  const quad = (p, q, r, s, nx, ny) => { // webbed panel
    const P = (u, v) => [lerp(lerp(p[0], q[0], u), lerp(s[0], r[0], u), v), lerp(lerp(p[1], q[1], u), lerp(s[1], r[1], u), v)];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) poly(c, [P(i / nx + .012, j / ny + .02), P((i + 1) / nx - .012, j / ny + .02), P((i + 1) / nx - .012, (j + 1) / ny - .02), P(i / nx + .012, (j + 1) / ny - .02)], (i + j) % 2 ? a : b);
  };
  const D = [62, -34];
  quad([-40 * k, 0], [-40 * k + bx, by], [-40 * k + bx + D[0] * 2, by + D[1]], [-40 * k + D[0] * 2, D[1]], 6, 4);
  quad([-40 * k, 0], [sx, sy], [sx + D[0] * 2, sy + D[1]], [-40 * k + D[0] * 2, D[1]], 5, 4);
  c.strokeStyle = '#dfe9e4'; c.beginPath(); c.moveTo(-40 * k + bx, by); c.lineTo(-40 * k, 0); c.lineTo(sx, sy); c.moveTo(-40 * k + bx * .45, by * .45); c.lineTo(sx, sy - 95 * k); c.lineTo(sx, sy); c.stroke();
  c.restore();
}

/** Family portraits: one figure seated in a webbed chair, seen from the front. */
const DAD = { S: '#6b4433', S2: '#4f3126', top: '#5f9a70', leg: '#33485c', web: [C.green, C.cream], kind: 'dad' }, MAMA = { S: '#7d4f3a', S2: '#5c3728', top: '#d8433a', leg: '#d8433a', web: ['#c9563c', C.cream], kind: 'mama' },
  BOY1 = { S: '#6f4735', S2: '#523226', top: C.orange, leg: '#2b3336', web: [C.teal, C.cream], kind: 'boy' }, BOY2 = { S: '#5c3a2c', S2: '#452a20', top: C.cream, leg: '#39556a', web: [C.gold, C.cream], kind: 'flat' };
function person(c, P, t = 0) {
  const { S, S2, top, leg, kind } = P, sway = 2.5 * Math.sin(t * 1.6 + S.charCodeAt(2)); c.save(); c.translate(0, -40); c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = '#dfe9e4'; c.lineWidth = 11; c.beginPath(); c.roundRect(-118, -128, 236, 190, 16); c.moveTo(-112, 66); c.lineTo(96, 236); c.moveTo(112, 66); c.lineTo(-96, 236); c.stroke();
  for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) { c.fillStyle = P.web[(i + j) % 2]; c.fillRect(-110 + i * 31.5, -120 + j * 30, 29, 28); }
  if (kind === 'mama') { c.strokeStyle = S; c.lineWidth = 34; c.beginPath(); c.moveTo(-30, 120); c.lineTo(-24, 206); c.moveTo(30, 120); c.lineTo(24, 206); c.stroke(); c.fillStyle = top; c.beginPath(); c.moveTo(-62, 20); c.quadraticCurveTo(-104, 90, -92, 140); c.lineTo(92, 140); c.quadraticCurveTo(104, 90, 62, 20); c.fill(); c.fillStyle = C.gold; }
  else { c.strokeStyle = leg; c.lineWidth = 56; c.beginPath(); c.moveTo(-34, 46); c.lineTo(-58, 96); c.lineTo(-60, 200); c.moveTo(34, 46); c.lineTo(62, 96); c.lineTo(66, 200); c.stroke(); c.fillStyle = C.white; }
  c.beginPath(); c.ellipse(kind === 'mama' ? -28 : -66, 232, 38, 17, 0, 0, TAU); c.ellipse(kind === 'mama' ? 28 : 74, 232, 38, 17, 0, 0, TAU); c.fill();
  c.fillStyle = top; c.beginPath(); c.moveTo(-68, 66); c.bezierCurveTo(-74, 10, -88, -20, -86, -58); c.bezierCurveTo(-82, -100, -46, -106, -22, -116); c.lineTo(22, -116); c.bezierCurveTo(46, -106, 82, -100, 86, -58); c.bezierCurveTo(88, -20, 74, 10, 68, 66); c.fill();
  c.strokeStyle = top; c.lineWidth = 44; c.beginPath(); c.moveTo(-70, -66); c.lineTo(-92, -24); c.moveTo(70, -66); c.lineTo(92, -24); c.stroke(); c.strokeStyle = S; c.lineWidth = 29; c.beginPath(); c.moveTo(-95, -4); c.lineTo(-90, 40); c.lineTo(-28, 54); c.moveTo(95, -4); c.lineTo(92, 40); c.lineTo(30, 56); c.stroke();
  c.fillStyle = 'rgba(10,30,30,.16)'; c.beginPath(); c.moveTo(20, -114); c.bezierCurveTo(46, -106, 82, -100, 86, -58); c.lineTo(68, 66); c.lineTo(34, 66); c.quadraticCurveTo(52, -20, 20, -114); c.fill();
  if (kind === 'boy') text(c, '92', 0, -28, { size: 74, wd: .3, fill: C.cream }); if (kind === 'flat') { c.fillStyle = C.red; c.fillRect(-72, -44, 144, 16); c.fillRect(-72, -14, 144, 16); }
  c.translate(sway * .5, 0); c.rotate(sway * .008); c.fillStyle = S2; c.beginPath(); c.roundRect(-21, -146, 42, 48, 16); c.fill();
  const hair = '#1b1416'; if (kind === 'mama') { c.fillStyle = hair; for (let i = 0; i < 13; i++) { const a = Math.PI * (.92 + i / 12 * 1.16); circle(c, 74 * Math.cos(a), -196 + 74 * Math.sin(a), 32, hair); } circle(c, 0, -204, 74, hair); }
  c.fillStyle = S; c.beginPath(); c.ellipse(-51, -180, 9, 15, 0, 0, TAU); c.ellipse(51, -180, 9, 15, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-51, -200); c.bezierCurveTo(-54, -140, -30, -112, 0, -112); c.bezierCurveTo(30, -112, 54, -140, 51, -200); c.bezierCurveTo(44, -262, -44, -262, -51, -200); c.fill();
  c.fillStyle = hair; if (kind === 'mama') { c.beginPath(); c.moveTo(-54, -196); c.quadraticCurveTo(-40, -240, 6, -236); c.quadraticCurveTo(44, -234, 54, -196); c.quadraticCurveTo(60, -270, 0, -270); c.quadraticCurveTo(-60, -270, -54, -196); c.fill(); }
  else if (kind === 'flat') { c.beginPath(); c.moveTo(-53, -196); c.lineTo(-58, -286); c.lineTo(58, -286); c.lineTo(53, -196); c.quadraticCurveTo(44, -226, 0, -226); c.quadraticCurveTo(-44, -226, -53, -196); c.fill(); }
  else { c.beginPath(); c.moveTo(-54, -190); c.quadraticCurveTo(-58, -256, 0, -256); c.quadraticCurveTo(58, -256, 54, -190); c.quadraticCurveTo(44, -224, 0, -224); c.quadraticCurveTo(-44, -224, -54, -190); c.fill(); }
  if (kind === 'boy') { c.strokeStyle = hair; c.lineWidth = 17; c.beginPath(); for (let i = -3; i <= 3; i++) { c.moveTo(i * 16, -246); c.quadraticCurveTo(i * 25, -268, i * 30, -232 + Math.abs(i) * 7); } c.stroke(); }
  c.fillStyle = hair; c.fillRect(-32, -198, 22, kind === 'mama' ? 4 : 6); c.fillRect(10, -198, 22, kind === 'mama' ? 4 : 6); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 20, -181, 5, 6.5, 0, 0, TAU); c.fillStyle = hair; c.fill(); circle(c, s * 20 + 2, -183, 1.8, '#fff'); }
  c.fillStyle = S2; c.beginPath(); c.moveTo(-7, -158); c.quadraticCurveTo(0, -172, 7, -158); c.quadraticCurveTo(0, -152, -7, -158); c.fill();
  c.fillStyle = kind === 'mama' ? '#a3222f' : '#2c1712'; c.beginPath(); c.moveTo(-21, -145); c.quadraticCurveTo(0, -140, 21, -145); c.quadraticCurveTo(12, -122, 0, -122); c.quadraticCurveTo(-12, -122, -21, -145); c.fill(); c.fillStyle = C.white; c.beginPath(); c.moveTo(-16, -143); c.quadraticCurveTo(0, -139, 16, -143); c.quadraticCurveTo(0, -130, -16, -143); c.fill();
  if (kind === 'dad') { c.fillStyle = hair; c.beginPath(); c.moveTo(-26, -145); c.quadraticCurveTo(-14, -159, 0, -152); c.quadraticCurveTo(14, -159, 26, -145); c.quadraticCurveTo(0, -150, -26, -145); c.fill(); }
  if (kind === 'mama') { c.strokeStyle = C.gold; c.lineWidth = 5; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 54, -150, 14, 0, TAU); c.stroke(); } }
  c.restore();
}

/** The cookout, 1200x800, layered so the camera can move through it. px,py = parallax offset. */
function cookout(c, px = 0, py = 0, t = 0, chairs = 4) {
  const g = c.createLinearGradient(0, 0, 0, 480); g.addColorStop(0, '#7fbfc4'); g.addColorStop(1, '#f7dfae'); c.fillStyle = g; c.fillRect(-300, -200, 1800, 1200);
  circle(c, 930 + px * .1, 190, 74, '#fff3c9');
  c.fillStyle = '#5d9a86'; for (let i = 0; i < 12; i++) circle(c, -100 + i * 130 + px * .25, 420 - 40 * rnd(i), 95 + 40 * rnd(i + 9));
  for (const [x, h, k] of [[120, 420, .4], [1060, 470, .45], [820, 330, .3]]) { // palms
    const X = x + px * k; c.strokeStyle = '#3f3a33'; c.lineWidth = 18; c.beginPath(); c.moveTo(X, 520); c.quadraticCurveTo(X + 18, 520 - h * .5, X + 6, 520 - h); c.stroke();
    c.fillStyle = '#1f5b45'; for (let i = 0; i < 9; i++) at(c, X + 6, 520 - h, i / 9 * TAU + .05 * Math.sin(t * 1.3 + i), 1, () => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(70, -46, 150, 26); c.quadraticCurveTo(70, -8, 0, 0); c.fill(); });
  }
  c.fillStyle = '#e8d9b5'; c.fillRect(-300, 430, 1800, 60); c.fillStyle = '#c9b78d'; for (let i = 0; i < 40; i++) c.fillRect(-300 + i * 46 + px * .35, 400, 34, 92);
  at(c, 330 + px * .5, 470, 0, .34, () => truck(c, 0, 0));
  c.fillStyle = '#8fb35c'; c.fillRect(-300, 520, 1800, 700); c.fillStyle = '#7aa24d'; for (let i = 0; i < 240; i++) { const x = -250 + rnd(i) * 1700 + px * .7, y = 530 + rnd(i + 500) * 330; poly(c, [[x, y], [x + 5, y - 16 - 12 * rnd(i + 2)], [x + 10, y]]); c.fill(); }
  at(c, 910 + px * .75, 590, 0, 1, () => { // grill
    c.strokeStyle = '#22282a'; c.lineWidth = 10; c.beginPath(); c.moveTo(-40, 20); c.lineTo(-60, 130); c.moveTo(40, 20); c.lineTo(60, 130); c.stroke(); c.fillStyle = C.red; c.beginPath(); c.arc(0, 0, 78, 0, Math.PI); c.fill(); c.fillStyle = '#22282a'; c.fillRect(-86, -8, 172, 12);
    for (let i = 0; i < 7; i++) { const k = (t * .22 + i / 7) % 1; circle(c, 34 * Math.sin(i * 2 + k * 5) + k * 70, -20 - k * 330, 16 + k * 60, `rgba(255,250,235,${.42 * (1 - k) * Math.min(1, k * 6)})`); }
  });
  const P = [[40, 640, .7], [1120, 690, .92]]; for (let i = 0; i < 2; i++) at(c, P[i][0] + px * .9, P[i][1] + py * .5, 0, [i % 2 ? -P[i][2] : P[i][2], P[i][2]], () => chair(c, 1, i % 2 ? '#c9563c' : C.green));
  at(c, 196 + px, 664 + py, 0, .88, () => person(c, BOY1, t)); at(c, 330 + px, 676 + py, 0, .84, () => person(c, BOY2, t));
  at(c, 812 + px, 622 + py, 0, 1.12, () => person(c, MAMA, t)); at(c, 566 + px, 610 + py, 0, 1.22, () => person(c, DAD, t));
}
let cookCache; const cookStill = () => cookCache || (cookCache = off(1200, 800, c => cookout(c, 0, 0, 1)));

/** The kid. Origin at the chin. beat: phase in beats, k: bass 0..1, open: mouth, lit: eye glow. */
function kid(c, { t = 0, beat = 0, k = 0, open = 0, lit = 0, look = 0, flat = null } = {}) {
  const S = flat || C.skin, S2 = flat || '#6a4335', H1 = flat || C.hair, tee = flat || '#6f9a72', nod = Math.sin(beat * Math.PI) ** 2;
  // body
  c.save(); c.translate(0, 8 * k);
  c.fillStyle = tee; c.beginPath(); c.moveTo(-150, 70); c.bezierCurveTo(-330, 96, -420, 150, -452, 330); c.lineTo(-520, 760); c.lineTo(520, 760); c.lineTo(452, 330); c.bezierCurveTo(420, 150, 330, 96, 150, 70); c.quadraticCurveTo(0, 210, -150, 70); c.fill();
  if (!flat) {
    c.fillStyle = 'rgba(20,50,40,.28)'; c.beginPath(); c.moveTo(-452, 330); c.quadraticCurveTo(-360, 420, -372, 760); c.lineTo(-520, 760); c.fill(); c.beginPath(); c.moveTo(452, 330); c.quadraticCurveTo(360, 420, 372, 760); c.lineTo(520, 760); c.fill();
    c.strokeStyle = 'rgba(20,50,40,.35)'; c.lineWidth = 15; c.beginPath(); c.moveTo(-164, 76); c.quadraticCurveTo(0, 236, 164, 76); c.stroke();
    at(c, 0, 400, -.03, .47 + .01 * k, () => { c.fillStyle = 'rgba(20,50,40,.3)'; c.fillRect(-592, -392, 1200, 800); c.drawImage(cookStill(), -600, -400); c.strokeStyle = C.cream; c.lineWidth = 20; c.strokeRect(-600, -400, 1200, 800); });
  }
  c.fillStyle = S2; c.beginPath(); c.moveTo(-92, -70); c.lineTo(-104, 74); c.quadraticCurveTo(0, 188, 104, 74); c.lineTo(92, -70); c.fill(); c.restore();
  // head
  c.save(); c.translate(0, 16 * nod + 10 * k); c.rotate(.05 * Math.sin(beat * Math.PI / 2) + look * .06);
  const lock = (x, y, a0, len, w, i, front) => { // one loc: a chain of circles lagging behind the nod
    const n = 11, sw = .16 * Math.sin(beat * Math.PI - .5 - i * .35) + .05 * Math.sin(t * 2.1 + i), P = []; let X = x, Y = y, a = a0;
    for (let q = 0; q < n; q++) { P.push([X, Y, w * (1.08 - .02 * q + .05 * Math.sin(q * 2.3 + i))]); a += (sw * (q / n) * .55) + (a0 > Math.PI / 2 ? -1 : 1) * Math.max(0, Math.abs(a0 - Math.PI / 2)) * .085; X += Math.cos(a) * len / n; Y += Math.sin(a) * len / n; }
    c.lineCap = c.lineJoin = 'round';
    for (let q = 1; q < n; q++) { c.strokeStyle = flat || (q > n * .64 ? C.gold : H1); c.lineWidth = P[q][2] * 2; c.beginPath(); c.moveTo(P[q - 1][0], P[q - 1][1]); c.lineTo(P[q][0], P[q][1]); c.stroke(); }
    if (flat) return;
    for (let q = 0; q < 34; q++) { const m = n * .64 + (rnd(q + i * 31) + rnd(q * 5 + i) - 1) * 2.1, f = clamp(m, 1, n - 1), j = Math.floor(f), p = P[j], z = P[Math.min(n - 1, j + 1)], u = f - j; circle(c, lerp(p[0], z[0], u) + (rnd(q + i * 17 + 4) - .5) * w * 1.7, lerp(p[1], z[1], u) + (rnd(q * 3 + i) - .5) * 8, 2 + 4.5 * rnd(q + 77), m > n * .64 ? H1 : C.gold); }
    c.strokeStyle = 'rgba(255,240,200,.35)'; c.lineWidth = w * .3; c.beginPath(); c.moveTo(P[7][0] - w * .4, P[7][1]); c.lineTo(P[9][0] - w * .4, P[9][1]); c.stroke();
  };
  [[-150, -560, 2.75, 430, 40], [150, -560, .4, 430, 40], [-205, -490, 2.5, 440, 40], [205, -490, .64, 440, 40], [-218, -400, 2.05, 400, 38], [218, -400, 1.1, 400, 38]].forEach((l, i) => lock(...l, i));
  c.fillStyle = S2; c.beginPath(); c.ellipse(-218, -238, 34, 56, -.15, 0, TAU); c.ellipse(218, -238, 34, 56, .15, 0, TAU); c.fill();
  c.fillStyle = S; c.beginPath(); c.moveTo(-216, -390); c.bezierCurveTo(-232, -190, -190, -70, -70, -8); c.quadraticCurveTo(0, 22, 70, -8); c.bezierCurveTo(190, -70, 232, -190, 216, -390); c.bezierCurveTo(200, -600, -200, -600, -216, -390); c.fill();
  if (!flat) {
    c.save(); c.clip(); const g = c.createLinearGradient(0, -560, 0, -330); g.addColorStop(0, H1); g.addColorStop(.62, H1); g.addColorStop(1, H1 + '00'); c.fillStyle = g; c.fillRect(-300, -640, 600, 330);
    for (let i = 0; i < 260; i++) circle(c, (rnd(i) - .5) * 460, -440 + rnd(i + 900) ** 2 * 110 + 60 * Math.abs(rnd(i) - .5), 1.5 + 3 * rnd(i + 44), H1);
    c.fillStyle = 'rgba(70,30,30,.3)'; c.beginPath(); c.moveTo(240, -460); c.quadraticCurveTo(150, -180, 20, 30); c.lineTo(300, 60); c.fill(); c.restore();
    // eyes
    for (const s of [-1, 1]) {
      c.save(); c.scale(s, 1); c.beginPath(); c.moveTo(38, -216); c.quadraticCurveTo(110, -262, 182, -266); c.quadraticCurveTo(160, -172, 96, -174); c.quadraticCurveTo(58, -178, 38, -216); c.fillStyle = mix(C.salmon, '#fff1c0', lit); c.fill(); c.save(); c.clip();
      const ex = 106 + look * 22 * s; circle(c, ex, -212, 37, mix('#7a2f1f', '#ff5a1a', lit)); c.fillStyle = '#1a0a08'; c.beginPath(); c.ellipse(ex, -212, 8 + 7 * k, 30, 0, 0, TAU); c.fill(); circle(c, ex + 14 * s, -196, 7, C.white); c.restore();
      poly(c, [[26, -214], [104, -270], [204, -284], [192, -262], [106, -246]], '#241012'); c.restore();
      if (lit > 0) glow(c, s * 106, -212, 190, '#ff7a2a', lit * .9);
    }
    poly(c, [[-12, -150], [6, -176], [14, -140]], '#5a372b');
    // mouth
    const o = 14 + open * 62; c.save(); c.beginPath(); c.moveTo(-104, -100); c.quadraticCurveTo(10, -52, 124, -134); c.quadraticCurveTo(96, -40 + o * .6, 8, -40 + o); c.quadraticCurveTo(-76, -44 + o * .5, -104, -100); c.fillStyle = '#3a0d12'; c.fill(); c.clip();
    const up = x => -92 + 26 * Math.cos((x - 5) / 120) - (x > 0 ? x * x * .0032 : x * x * .0009); jaw(c, -112, 130, 4, 1, 34 + open * 6, 9, C.white, '#c94f45', up, 60); jaw(c, -100, 112, 58 + o, -1, 30, 8, C.white, '#c94f45', x => up(x) + 4, 80); c.restore();
    c.strokeStyle = '#3f1d18'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-112, -106); c.quadraticCurveTo(10, -52, 134, -142); c.stroke();
  }
  // crown and front locs
  c.fillStyle = H1; c.beginPath(); c.moveTo(-226, -400); c.bezierCurveTo(-268, -680, 268, -680, 226, -400); c.bezierCurveTo(170, -540, -170, -540, -226, -400); c.fill();
  [[-60, -610, 2.75, 330, 36], [70, -612, .42, 330, 36], [-150, -560, 2.05, 285, 32], [150, -560, 1.1, 270, 31], [22, -575, 1.5, 300, 27]].forEach((l, i) => lock(...l, i + 10, 1));
  c.restore();
}

/** Giant eye in the kid's style. lid 0 closed .. 1 open. */
function eye(c, lid, slit, look, iris, ringText, rot) {
  const h = 430 * lid; c.save(); c.beginPath(); c.moveTo(-900, 60); c.quadraticCurveTo(-200, -h * 1.7 + 40, 900, -210 * lid + 20); c.quadraticCurveTo(480, h * 1.25, -60, h * 1.06); c.quadraticCurveTo(-560, h * .9, -900, 60);
  c.fillStyle = C.salmon; c.fill(); c.save(); c.clip();
  circle(c, look, 0, 400, '#8c1f1a'); circle(c, look, 0, 372, iris); c.strokeStyle = 'rgba(120,20,10,.5)'; c.lineWidth = 7;
  for (let i = 0; i < 64; i++) { const a = i / 64 * TAU + rot * .3; c.beginPath(); c.moveTo(look + 130 * Math.cos(a), 130 * Math.sin(a)); c.lineTo(look + (180 + 50 * rnd(i)) * Math.cos(a), (180 + 50 * rnd(i)) * Math.sin(a)); c.stroke(); }
  if (ringText) ring(c, ringText, look, 0, 292, rot, { size: 118, wd: .3, fill: C.cream });
  c.fillStyle = '#160506'; c.beginPath(); c.ellipse(look, 0, 26 + 74 * slit, 176, 0, 0, TAU); c.fill(); circle(c, look + 190, -150, 46, C.white); circle(c, look - 210, 160, 22, C.white); c.restore();
  c.strokeStyle = '#1d0b0d'; c.lineJoin = 'round'; c.lineWidth = 58; c.beginPath(); c.moveTo(-930, 70); c.quadraticCurveTo(-200, -h * 1.7 + 30, 930, -225 * lid + 10); c.stroke(); c.restore();
}

/** Text repeated around a circle until it closes neatly. */
function ring(c, str, x, y, r, rot, o = {}) {
  const s = str + ' ', L1 = lay(s, o), n = Math.max(1, Math.round(TAU * r / (L1.w + o.size * .1))), full = s.repeat(n), L = lay(full, o), k = TAU * r / (L.w + o.size * .05);
  c.fillStyle = o.fill; for (const g of L.gl) { if (g.ch === ' ') continue; const a = rot + (g.x + g.w / 2) * k / r; c.save(); c.translate(x + r * Math.cos(a), y + r * Math.sin(a)); c.rotate(a + Math.PI / 2 * (o.inside ? -1 : 1)); c.scale(k, 1); c.beginPath(); trace(c, g.g, g.k, -g.w / 2, L.cap / 2); c.fill(); c.restore(); }
}

/** Speaker cone. push -1..1 moves the cone. */
function speaker(c, r, push, a = '#1b2426', b = '#2c3a3c', rimc = C.gold) {
  circle(c, 0, 0, r, '#070d0e'); circle(c, 0, 0, r * .97, rimc); circle(c, 0, 0, r * .9, a);
  for (let i = 0; i < 6; i++) circle(c, 0, 0, r * (.84 - i * .07) * (1 + push * .035 * i), i % 2 ? a : b);
  circle(c, 0, 0, r * .34 * (1 + push * .22), rimc); circle(c, -r * .07, -r * .08, r * .24 * (1 + push * .25), mix(rimc, '#ffffff', .35));
  for (let i = 0; i < 8; i++) circle(c, r * .935 * Math.cos(i / 8 * TAU), r * .935 * Math.sin(i / 8 * TAU), r * .018, '#111');
}

/** Big chrome wheel. */
function rim(c, r, rot, n = 7) {
  circle(c, 0, 0, r, '#0a1011'); circle(c, 0, 0, r * .74, '#eef6f2'); circle(c, 0, 0, r * .7, '#20393c');
  for (let i = 0; i < n; i++) at(c, 0, 0, rot + i / n * TAU, 1, () => { poly(c, [[-r * .05, 0], [-r * .13, -r * .69], [r * .13, -r * .69], [r * .05, 0]], '#dbe9e4'); poly(c, [[0, 0], [r * .02, -r * .69], [r * .13, -r * .69], [r * .05, 0]], '#86a5a2'); });
  circle(c, 0, 0, r * .2, '#eef6f2'); circle(c, 0, 0, r * .15, C.orange); circle(c, 0, 0, r * .06, C.cream);
}
