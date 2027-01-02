// the door. ines k. and n., 2002-2003.
import { guestbook, db, now, esc, user, ringUrl } from '../../net/server.js';
import { asset } from '../../core/dom.js';
const pic = f => asset('assets/sites/door/' + f);
const mem = db('door');
const room = (title, body, { bg = '#f4f1e8', fg = '#222', link = fg, font = '12px/18px "Courier New",monospace', css = '', attr = '' } = {}) => `<html>
<head>
<title>${title}</title>
<style>
body,td{font:${font};color:${fg}}
a:link{color:${link}}a:visited{color:${link}}
img{border:0}
${css}
</style>
</head>
<body bgcolor="${bg}" text="${fg}" topmargin=0 leftmargin=0 marginwidth=0 marginheight=0 ${attr}>
${body}
</body>
</html>`;
const back = (to = '/hall', img = 'small.gif', alt = 'back to the hall') => `<a href="${to}"><img src="${img}" alt="${alt}" title="${alt}"></a>`;
const el = (d, tag, css, txt) => { const e = d.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; };
const mouse = (d, fn) => { d.addEventListener('mousemove', e => fn(e.clientX, e.clientY, e)); d.addEventListener('touchmove', e => { const t = e.touches[0]; fn(t.clientX, t.clientY, e); }, { passive: true }); };

const DOORS = [
  ['light', 1, 'a dark one. there is light under it'],
  ['windows', 2, 'this one looks across the street'],
  ['rain', 3, 'you can hear it from here'],
  ['again', 4, 'have you been in this one?'],
  ['drawers', 5, 'something has been pushed through the slot'],
  ['snow', 6, 'cold glass'],
  ['say', 7, 'no one is in here. that is what it is for'],
  ['phone', 8, 'ringing'],
  ['clock', 9, 'what time do you have?'],
  ['lamp', 10, 'the lamp is on again'],
  ['stairs', 11, 'down'],
  ['out', 12, 'outside'],
];

// ── the front door ───────────────────────────────────────────────────────────
const front = {
  html: room('the door', `<table width="100%" height="100%" border=0 cellpadding=0 cellspacing=0>
<tr><td align=center valign=bottom height="82%"><a href="/hall" id=k><img id=f src="front.gif" width=150 height=300 alt="a door"></a></td></tr>
<tr><td align=center valign=top style="border-top:1px solid #222;padding-top:12px">ines k. and n.<br><a href="/about" style="text-decoration:none;color:#999">who?</a></td></tr>
</table><div style="display:none"><img src="front1.gif"><img src="front2.gif"><img src="front3.gif"></div>`),
  mount(d, env) {
    let busy = false;
    d.getElementById('k').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (busy) return; busy = true; const f = d.getElementById('f'); env.sound('click'); [1, 2, 3].forEach(i => env.after(i * 170, () => { f.src = pic(`front${i}.gif`); })); env.after(950, () => env.nav('/hall')); });
  },
};
// ── the hall ─────────────────────────────────────────────────────────────────
const hall = () => {
  const open = mem.get('open', false);
  return {
    html: room('the door : hall', `<table height="100%" width="${open ? 1640 : 1500}" border=0 cellpadding=0 cellspacing=0>
<tr><td height="18%" bgcolor="#e6dfcb" style="border-bottom:1px solid #b8ae92">&nbsp;</td></tr>
<tr><td valign=bottom bgcolor="#f0ead9" height="48%"><table border=0 cellpadding=0 cellspacing=0><tr><td width=60></td>${DOORS.map(([r, n, t]) => `<td width=118 valign=bottom><a href="/${r}" title="${t}" data-t="${t}"><img src="d${n}.gif" width=62 height=126 alt="${t}"></a></td>`).join('\n')}${open ? `<td width=118 valign=bottom><a href="/grey" data-t="somebody left this open"><img src="grey_open.gif" width=62 height=126 alt=""></a></td>` : ''}</tr></table></td></tr>
<tr><td height=7 bgcolor="#8f8468" style="font-size:1px">&nbsp;</td></tr>
<tr><td valign=top bgcolor="#b9a988" style="padding:16px 0 0 0"><div id=c style="position:absolute;left:60px;color:#4a4030">a hall. it goes on a bit. walk with the mouse.</div></td></tr>
</table>`, { bg: '#b9a988', css: 'body{overflow-y:hidden}' }),
    mount(d, env) {
      const w = d.defaultView, c = d.getElementById('c'); let x = .5, m = mem.get('hx', 0), fx = null; const max = () => d.documentElement.scrollWidth - w.innerWidth; w.scrollTo(m, 0); fx = m;
      mouse(d, px => { x = px / w.innerWidth; });
      d.addEventListener('mouseleave', () => { x = .5; });
      d.querySelectorAll('a[data-t]').forEach(a => { a.addEventListener('mouseenter', () => { c.textContent = a.dataset.t; env.status(a.dataset.t); }); });
      env.frame(dt => { const v = x > .78 ? (x - .78) * 2600 : x < .22 ? (x - .22) * 2600 : 0; if (v) { fx = Math.max(0, Math.min(max(), (Math.abs(fx - w.scrollX) > 3 ? w.scrollX : fx) + v * dt)); w.scrollTo(fx, 0); } c.style.left = w.scrollX + 60 + 'px'; });
      env.onLeave(() => mem.set('hx', Math.round(w.scrollX)));
    },
  };
};
// ── light ────────────────────────────────────────────────────────────────────
const LIGHT = `you can only read this where the light is. that is not a trick, it is how reading works. everything past the edge of it is still here, and it has been here the whole time, and it does not mind waiting. when i was small i thought the dark was a thing that came into the room. it isn't. it is what the room looks like by itself. the chair goes on being a chair. if you hold still a while you will find you can see a little further than you could, and that nothing has moved. it was only your eyes that were in a hurry. the door is at the bottom, on the right, where you would put one.`;
const light = {
  html: room('the door : light', `<div id=t style="width:560px;margin:60px auto 0 auto;font:22px/36px Georgia,serif;color:#050505">${LIGHT}</div><div style="width:560px;margin:0 auto;text-align:right"><a href="/hall" id=x style="opacity:.02"><img src="d1.gif" width=62 height=126 alt="back to the hall"></a></div><div style="height:60px"></div>`, { bg: '#050505', css: 'body{scrollbar-face-color:#111;scrollbar-track-color:#050505;scrollbar-arrow-color:#333;scrollbar-shadow-color:#000;scrollbar-highlight-color:#1a1a1a}' }),
  mount(d, env) {
    const t = d.getElementById('t'), x = d.getElementById('x'), w = d.defaultView; t.textContent = '';
    const sp = LIGHT.split(/(\s+)/).flatMap(word => { if (/^\s*$/.test(word)) { t.append(' '); return []; } const o = el(d, 'span', 'white-space:nowrap'); t.append(o); return [...word].map(c => { const s = el(d, 'span', '', c); o.append(s); return s; }); });
    let pos = [], dp; const measure = () => { const sy = w.scrollY; pos = sp.map(s => { const r = s.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2 + sy]; }); const r = x.getBoundingClientRect(); dp = [r.left + r.width / 2, r.top + r.height / 2 + sy]; }; measure(); env.after(400, measure); w.addEventListener('resize', measure);
    let mx = w.innerWidth / 2, my = 90, lx = mx, ly = my, last = ''; mouse(d, (a, b) => { mx = a; my = b; }); const cur = new Array(sp.length).fill(-1);
    env.frame((dt, now_) => {
      const k = Math.min(1, dt * 7); lx += (mx - lx) * k; ly += (my - ly) * k; const R = 118 + Math.sin(now_ / 130) * 3 + Math.sin(now_ / 47) * 2, Y = ly + w.scrollY;
      for (let i = 0; i < sp.length; i++) { const q = Math.hypot(pos[i][0] - lx, pos[i][1] - Y), v = Math.max(0, 1 - q / R), g = Math.round(v * v * 15); if (g !== cur[i]) { cur[i] = g; const e = g / 15; sp[i].style.color = `rgb(${5 + e * 250 | 0},${5 + e * 222 | 0},${5 + e * 160 | 0})`; } }
      x.style.opacity = Math.max(.02, 1 - Math.hypot(dp[0] - lx, dp[1] - Y) / 190);
    });
  },
};
// ── clock ────────────────────────────────────────────────────────────────────
const TIMES = [
  [3, 7, 'it is seven minutes past three in the building where n. works. a relay has just clicked.'],
  [8, 40, 'it is twenty to nine in the kitchen of the house you lived in when you were seven. you are late.'],
  [12, 0, 'it is noon somewhere and a man is putting a board across a shop door.'],
  [4, 55, 'it is five to five. this is the longest five minutes there is. anyone who has had a job knows it.'],
  [6, 12, 'it is twelve minutes past six on the platform. it has been for some time.'],
  [1, 30, 'it is half past one, and then it will be half past one again. they do this once a year.'],
  [11, 59, 'it is a minute to midnight on the last day of 1999. everyone has filled the bath.'],
  [2, 20, 'it is twenty past two in the exam. you have read the question.'],
  [7, 45, 'it is a quarter to eight and the swimming pool is still empty and flat.'],
  [9, 10, 'it is ten past nine in a hospital. that is all anyone will tell you.'],
  [5, 5, 'it is five past five, which was the time on the clock my grandmother had stopped because she liked how it looked.'],
  [10, 26, 'it is twenty six minutes past ten. nothing has ever happened at this time.'],
];
const clock = {
  html: room('the door : clock', `<table width="100%" height="100%" border=0><tr><td align=center><canvas id=c width=280 height=280 style="cursor:default"></canvas><div id=t style="width:380px;height:60px;padding-top:22px">this clock is wrong.</div><br>${back()}</td></tr></table>`, { bg: '#c9d3cb', fg: '#26302a', font: '14px/20px Georgia,serif' }),
  mount(d, env) {
    const c = d.getElementById('c'), g = c.getContext('2d'), t = d.getElementById('t'); let m = 200 + Math.random() * 300, goal = null, over = false, s = 0, i = Math.floor(Math.random() * TIMES.length);
    c.addEventListener('mouseenter', () => { over = true; }); c.addEventListener('mouseleave', () => { over = false; });
    c.addEventListener('click', () => { i = (i + 5) % TIMES.length; goal = TIMES[i][0] % 12 * 60 + TIMES[i][1]; t.textContent = ''; env.sound('click'); });
    const hand = (a, l, w, b = 0) => { g.lineWidth = w; g.beginPath(); g.moveTo(140 - Math.sin(a) * b, 140 + Math.cos(a) * b); g.lineTo(140 + Math.sin(a) * l, 140 - Math.cos(a) * l); g.stroke(); };
    env.frame(dt => {
      if (goal != null) { let q = (goal - m) % 720; if (q > 0) q -= 720; const v = Math.max(-900 * dt, Math.min(-.02, q * dt * 3.4)); m += v; if (Math.abs(((goal - m) % 720 + 720) % 720) < .6 || Math.abs(((goal - m) % 720 + 720) % 720) > 719.4) { m = goal; goal = null; t.textContent = TIMES[i][2]; } } else if (!over) { m -= dt / 60 * 9; s -= dt * 1.0; }
      m = (m + 720) % 720; g.clearRect(0, 0, 280, 280); g.fillStyle = '#eef2ec'; g.strokeStyle = '#26302a'; g.lineCap = 'butt'; g.lineWidth = 3; g.beginPath(); g.arc(140, 140, 132, 0, 7); g.fill(); g.stroke();
      for (let k = 0; k < 60; k++) { const a = k * Math.PI / 30, b = k % 5 ? 5 : 15; g.lineWidth = k % 5 ? 1 : 3; g.beginPath(); g.moveTo(140 + Math.sin(a) * 124, 140 - Math.cos(a) * 124); g.lineTo(140 + Math.sin(a) * (124 - b), 140 - Math.cos(a) * (124 - b)); g.stroke(); }
      hand(m / 720 * 2 * Math.PI, 68, 7, 14); hand(m / 60 * 2 * Math.PI, 104, 4, 18); g.strokeStyle = '#a03020'; hand(Math.floor(s) * Math.PI / 30, 110, 1, 26); g.fillStyle = '#26302a'; g.beginPath(); g.arc(140, 140, 5, 0, 7); g.fill();
    });
  },
};
// ── windows ──────────────────────────────────────────────────────────────────
const FLATS = ['the cat is 4C. it has never been established who the man is.', 'soup for one, but a large one.', 'he has been about to turn it off since eleven.', 'she has read all of them except the blue one. she is saving the blue one.', 'he isn\'t looking at you. he is looking at his own reflection, and then past it.', 'they only draw the curtains halfway. it is meant to be both friendly and not.', 'this plant was a gift and they are afraid of it.', 'the fish do not know it is night. someone has to tell them.', 'the blind is broken. it has been broken for three tenants.', 'a typewriter. one line an hour. it is always the same line.', 'the blue shirt is for tomorrow.', 'nobody lives here. the lamp is on a timer. someone wants you to think.'];
const windowsRoom = {
  html: room('the door : windows', `<center><table border=0 cellpadding=0 cellspacing=0 id=b style="margin-top:14px">${[0, 1, 2].map(r => `<tr>${[0, 1, 2, 3].map(c => `<td><div data-i=${r * 4 + c} style="width:92px;height:104px;background:url(windows.jpg);cursor:pointer"></div></td>`).join('')}</tr>`).join('')}<tr><td colspan=4 bgcolor="#1a1512" height=8 style="font-size:1px">&nbsp;</td></tr></table><div id=t style="width:368px;height:40px;padding-top:14px;color:#a08c70;text-align:left">across the street. you can touch the windows.</div><table width=368 border=0 cellpadding=0 cellspacing=0><tr><td>${back()}</td><td align=right><a href="/smaller" title="a mouse hole"><img src="tiny.gif" width=16 height=32 alt="a very small door"></a></td></tr></table></center>`, { bg: '#0d0b0c', fg: '#a08c70', font: '13px/19px Georgia,serif' }),
  mount(d, env) {
    const on = mem.get('win', [1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1]).slice(), t = d.getElementById('t'), b = [...d.querySelectorAll('[data-i]')]; const draw = i => { b[i].style.backgroundPosition = `${-92 * i}px ${on[i] ? -104 : 0}px`; }; on.forEach((_, i) => draw(i));
    b.forEach((e, i) => e.addEventListener('click', () => { on[i] = on[i] ? 0 : 1; draw(i); env.sound('click'); mem.set('win', on); const n = on.reduce((a, z) => a + z, 0); t.textContent = n === 0 ? 'that\'s everyone. goodnight.' : n === 12 ? 'all of them. something must have happened. they\'ll be out on the street in their coats.' : on[i] ? FLATS[i] : 'sorry.'; }));
    env.every(9000, () => { if (Math.random() < .5) return; const i = Math.floor(Math.random() * 12), n = on.reduce((a, z) => a + z, 0); if (n === 0 || n === 12) return; on[i] = on[i] ? 0 : 1; draw(i); });
  },
};
// ── rain ─────────────────────────────────────────────────────────────────────
const rain = {
  html: room('the door : rain', `<table width="100%" height="100%" border=0><tr><td align=center><table border=0 cellpadding=0 cellspacing=0 bgcolor="#4a3a2c"><tr><td style="padding:14px 14px 22px 14px"><div style="position:relative;width:560px;height:340px;background:url(street.jpg)"><canvas id=r width=560 height=340 style="position:absolute;left:0;top:0"></canvas><canvas id=c width=560 height=340 style="position:absolute;left:0;top:0"></canvas></div></td></tr></table><div style="width:588px;padding-top:12px;text-align:left"><div style="float:right">${back()}</div>the glass is steamed up. you can use your sleeve.</div></td></tr></table>`, { bg: '#2b221b', fg: '#a8937a', font: '13px/19px Georgia,serif' }),
  mount(d, env) {
    const c = d.getElementById('c'), g = c.getContext('2d'), r = d.getElementById('r').getContext('2d'); const fog = a => { g.globalCompositeOperation = 'source-over'; g.fillStyle = `rgba(186,196,204,${a})`; g.fillRect(0, 0, 560, 340); }; fog(.9);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(230,236,240,${Math.random() * .12})`; g.fillRect(Math.random() * 560, Math.random() * 340, 2, 2); }
    let lx = null, ly; const wipe = (x, y) => { g.globalCompositeOperation = 'destination-out'; g.lineCap = g.lineJoin = 'round'; for (const [w, a] of [[46, .12], [30, .35], [18, .8]]) { g.lineWidth = w; g.strokeStyle = `rgba(0,0,0,${a})`; g.beginPath(); g.moveTo(lx ?? x, ly ?? y); g.lineTo(x + .1, y); g.stroke(); } lx = x; ly = y; };
    mouse(d, (x, y) => { const b = c.getBoundingClientRect(); x -= b.left; y -= b.top; if (x < -20 || y < -20 || x > 580 || y > 360) { lx = null; return; } wipe(x, y); });
    const drops = [], run = []; env.every(1300, () => { g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(186,196,204,.035)'; g.fillRect(0, 0, 560, 340); });
    env.frame(dt => {
      if (Math.random() < .5) drops.push({ x: Math.random() * 560, y: -10, v: 620 + Math.random() * 300 }); if (Math.random() < .018) run.push({ x: Math.random() * 560, y: 0, v: 20, w: 2 + Math.random() * 2.4 });
      r.clearRect(0, 0, 560, 340); r.strokeStyle = 'rgba(200,215,235,.35)'; r.lineWidth = 1; for (const p of drops) { p.y += p.v * dt; r.beginPath(); r.moveTo(p.x, p.y); r.lineTo(p.x - 2, p.y - 16); r.stroke(); } while (drops.length && drops[0].y > 420) drops.shift();
      for (let i = run.length - 1; i >= 0; i--) { const p = run[i], y0 = p.y; p.v += (Math.random() - .45) * 60; p.v = Math.max(4, Math.min(170, p.v)); p.y += p.v * dt; p.x += (Math.random() - .5) * .8; g.globalCompositeOperation = 'destination-out'; g.lineWidth = p.w; g.lineCap = 'round'; g.strokeStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.moveTo(p.x, y0); g.lineTo(p.x, p.y); g.stroke(); r.fillStyle = 'rgba(225,235,245,.8)'; r.beginPath(); r.ellipse(p.x, p.y, p.w * .8, p.w * 1.3, 0, 0, 7); r.fill(); if (p.y > 350) run.splice(i, 1); }
    });
  },
};
// ── again: remembers how many times you have been in it ──────────────────────
const AGAIN = ['this room is empty.', 'you have been here before. i got a chair.', 'three times. a table, then.', 'four. there is tea. i didn\'t know how you take it.', 'five. someone left this plant on the step. i said you wouldn\'t mind.', 'six. it was getting dark in here.', 'seven. it is a picture of a door. i thought it was funny.', 'eight. the cat comes with the building.', 'nine. the cat has taken the chair. i\'ll speak to it.', 'ten. i have spoken to the cat. no change.', 'eleven. you could hang your coat up.'];
const again = () => {
  const n = mem.update('again', x => x + 1, 0) || 1, N = AGAIN[n - 1] || (n < 20 ? `${n}. you know where everything is.` : n < 40 ? `${n}. i've started leaving the lamp on for you.` : `${n}. you live here, is what it is. ${esc(user().name ? user().name + ', ' : '')}it's your turn to do the cups.`);
  return {
    html: room(`the door : again (${n})`, `<table width="100%" height="100%" border=0><tr><td align=center><canvas id=c width=520 height=300></canvas><div style="width:520px;text-align:left;padding-top:10px"><div style="float:right">${back()}</div>${N}</div></td></tr></table>`, { bg: '#efe6d2', fg: '#3a2c1c', font: '15px/21px Georgia,serif' }),
    mount(d, env) {
      const g = d.getElementById('c').getContext('2d'); let seed = 1; const j = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - .5) * 1.9; };
      const ln = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i] + j(), p[i + 1] + j()); g.stroke(); }, el2 = (x, y, a, b, s = 0, e = 6.3) => { g.beginPath(); for (let k = 0; k <= 24; k++) { const q = s + (e - s) * k / 24; g[k ? 'lineTo' : 'moveTo'](x + Math.cos(q) * a + j() * .6, y + Math.sin(q) * b + j() * .6); } g.stroke(); };
      let f = 0; const cat = (x, y) => { g.fillStyle = '#3a2c1c'; g.beginPath(); g.ellipse(x, y, 19, 11, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + 17, y - 9, 8, 7, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + 11, y - 13); g.lineTo(x + 12, y - 22); g.lineTo(x + 17, y - 15); g.lineTo(x + 22, y - 22); g.lineTo(x + 24, y - 12); g.fill(); el2(x - 20, y - 2 + (f % 2), 8, 10, 1.5, 4.4); };
      const draw = () => {
        seed = 7 + f % 3; f++; g.clearRect(0, 0, 520, 300); g.strokeStyle = '#3a2c1c'; g.lineWidth = 1.6; if (n >= 6) { const q = g.createRadialGradient(410, 120, 5, 410, 120, 170); q.addColorStop(0, 'rgba(255,214,110,.75)'); q.addColorStop(1, 'rgba(255,214,110,0)'); g.fillStyle = q; g.fillRect(200, 0, 320, 300); }
        ln(70, 20, 70, 220); ln(450, 20, 450, 220); ln(70, 220, 450, 220); ln(70, 20, 450, 20); ln(70, 220, 10, 290); ln(450, 220, 510, 290);
        if (n >= 2) { ln(150, 150, 152, 245); ln(150, 150, 190, 150); ln(190, 150, 190, 245); ln(150, 200, 205, 212, 250, 205, 190, 196); ln(205, 212, 206, 262); ln(250, 205, 250, 250); ln(150, 170, 190, 170); }
        if (n >= 3) { ln(270, 180, 380, 180, 400, 198, 262, 198, 270, 180); ln(268, 198, 268, 258); ln(392, 198, 392, 258); ln(374, 198, 374, 238); }
        if (n >= 4) { el2(310, 176, 11, 4); ln(299, 176, 302, 190); ln(321, 176, 318, 190); ln(302, 190, 318, 190); el2(324, 181, 5, 4, -1.5, 1.6); ln(306, 168, 309 + f % 3, 160, 306, 152); }
        if (n >= 5) { ln(86, 222, 90, 262, 116, 262, 120, 222, 86, 222); for (const [a, b] of [[80, 170], [96, 150], [112, 158], [128, 182], [70, 196]]) { ln(103, 222, a, b); el2(a, b, 7, 4); } }
        if (n >= 6) { ln(410, 250, 410, 130); ln(392, 130, 428, 130, 420, 96, 400, 96, 392, 130); el2(410, 252, 18, 5); }
        if (n >= 7) { ln(215, 60, 262, 60, 262, 122, 215, 122, 215, 60); ln(226, 72, 251, 72, 251, 122); ln(226, 72, 226, 122); el2(246, 98, 1.5, 1.5); }
        if (n === 8) cat(330, 262); if (n >= 9) cat(196, 194);
        if (n >= 11) { ln(430, 60, 440, 60); ln(435, 60, 424, 76, 424, 150, 446, 150, 446, 76, 435, 60); }
      }; draw(); env.every(320, draw);
    },
  };
};
// ── drawers ──────────────────────────────────────────────────────────────────
const DRAWERS = ['a key. it doesn\'t fit anything. we have tried everything, including asking.', 'string, in lengths too short to use. this is what the label says also.', 'eleven photographs of the sea and one of a dog who is looking at the sea.', 'a moth. it was asleep. it is not now.', 'instructions for a machine in a language that is nearly yours.', 'this one sticks. it has always stuck. whatever is in there is very safe.', 'a smaller chest of drawers.', 'the word you were trying to think of on tuesday.', 'nothing. but it has a nice smell, like pencils.'];
const drawers = (deep = 0) => ({
  html: room('the door : drawers', `<table width="100%" height="100%" border=0><tr><td align=center><table border=0 cellspacing=${deep > 1 ? 3 : 6} cellpadding=0 bgcolor="#5a3d22" style="border:${deep > 1 ? 3 : 8}px solid #6e4c2c">${[0, 1, 2].map(r => `<tr>${[0, 1, 2].map(c => `<td width=${[170, 90, 44][deep]} height=${[76, 42, 24][deep]} bgcolor="#8a6238" align=center data-i=${r * 3 + c} style="border:1px solid #3c2814;cursor:pointer"><div style="width:${[26, 14, 7][deep]}px;height:${[9, 6, 4][deep]}px;background:#d8b860;border:1px solid #3c2814;margin:0 auto;font-size:1px"></div></td>`).join('')}</tr>`).join('')}</table><div id=t style="width:560px;height:44px;padding-top:20px">${['nine drawers. go ahead.', 'nine smaller drawers.', 'this is getting silly.'][deep]}</div><div style="width:560px">${deep ? back(deep > 1 ? '/drawers/in' : '/drawers', 'small.gif', 'back out') : back()}</div></td></tr></table>`, { bg: '#d8cbb2', fg: '#3c2814', font: '14px/20px Georgia,serif' }),
  mount(d, env) {
    const t = d.getElementById('t'), all = [...d.querySelectorAll('[data-i]')]; let moth = null;
    all.forEach((c, i) => c.addEventListener('click', () => {
      env.sound('click'); if (i === 5) { let k = 0; const s = env.every(50, () => { c.style.position = 'relative'; c.style.left = k % 2 ? '2px' : '-2px'; if (++k > 7) { s(); c.style.left = '0'; } }); t.textContent = DRAWERS[5]; return; }
      all.forEach(x => { x.style.background = '#8a6238'; x.style.borderBottomWidth = '1px'; }); c.style.background = '#2a1b0e'; c.style.borderBottomWidth = '6px'; t.textContent = DRAWERS[i];
      if (i === 6) { if (deep < 2) { const a = el(d, 'a', '', ' (open it)'); a.href = deep ? '/drawers/in/in' : '/drawers/in'; t.append(a); } else t.textContent = 'a smaller chest of drawers. you would need tweezers.'; }
      if (i === 3 && !moth) { const b = c.getBoundingClientRect(); moth = el(d, 'img', `position:absolute;left:${b.left + b.width / 2}px;top:${b.top}px`); moth.src = pic('moth.gif'); d.body.append(moth); let x = b.left + b.width / 2, y = b.top, a = 0; mem.set('moth', true); env.frame(dt => { a += dt * 5; x += Math.cos(a * 1.7) * 90 * dt + 24 * dt; y += Math.sin(a * 2.3) * 110 * dt - 46 * dt; moth.style.left = x + 'px'; moth.style.top = y + 'px'; moth.style.display = y < -40 ? 'none' : ''; }); } else if (i === 3) t.textContent = 'there was a moth in here. it will have gone to the lamp.';
    }));
  },
});
// ── snow ─────────────────────────────────────────────────────────────────────
const snow = {
  html: room('the door : snow', `<table width="100%" height="100%" border=0><tr><td align=center><div style="position:relative;width:640px;height:380px"><canvas id=c width=640 height=380 style="background:#eef1f5;position:absolute;left:0;top:0"></canvas><a href="/sea" style="position:absolute;left:596px;top:10px" title="further on"><img src="small.gif" alt="further on"></a></div><div style="width:640px;text-align:left;padding-top:10px"><div style="float:right">${back()}</div>somebody crossed here a minute ago. you only just missed them.</div></td></tr></table>`, { bg: '#dfe4ea', fg: '#5a6672', font: '13px/19px Georgia,serif' }),
  mount(d, env) {
    const c = d.getElementById('c'), g = c.getContext('2d'), F = []; let px = null, py, side = 1, dist = 0; const step = (x, y, a, t = 0) => { F.push({ x: x + Math.cos(a + 1.57) * 5 * side, y: y + Math.sin(a + 1.57) * 5 * side, a, t }); side = -side; if (F.length > 260) F.shift(); };
    for (let i = 0; i < 34; i++) { const q = i / 34, x = 40 + q * 565, y = 350 - q * 300 + Math.sin(q * 7) * 26, q2 = (i + 1) / 34; step(x, y, Math.atan2(-300 / 34 + (Math.sin(q2 * 7) - Math.sin(q * 7)) * 26, 565 / 34), 4 + (1 - q) * 9); }
    mouse(d, (x, y) => { const b = c.getBoundingClientRect(); x -= b.left; y -= b.top; if (px == null) { px = x; py = y; return; } const q = Math.hypot(x - px, y - py); if (q > 17) { if (x > 0 && y > 0 && x < 640 && y < 380) step(x, y, Math.atan2(y - py, x - px)); px = x; py = y; } });
    const S = Array.from({ length: 150 }, () => ({ x: Math.random() * 640, y: Math.random() * 380, r: .8 + Math.random() * 2, v: 18 + Math.random() * 34 }));
    env.frame((dt, t) => { g.clearRect(0, 0, 640, 380); for (const f of F) { f.t += dt; const a = Math.max(0, 1 - f.t / 26); if (!a) continue; g.save(); g.translate(f.x, f.y); g.rotate(f.a); g.fillStyle = `rgba(120,138,160,${a * .55})`; g.beginPath(); g.ellipse(2, 0, 6, 2.8, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(-6, 0, 2.8, 2.3, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#ffffff'; for (const s of S) { s.y += s.v * dt; s.x += Math.sin(t / 900 + s.r * 9) * 14 * dt; if (s.y > 384) { s.y = -4; s.x = Math.random() * 640; } g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill(); } g.strokeStyle = 'rgba(150,164,182,.25)'; g.strokeRect(.5, .5, 639, 379); });
  },
};
// ── sea ──────────────────────────────────────────────────────────────────────
const sea = {
  html: room('the door : sea', `<canvas id=c width=900 height=420 style="display:block;width:100%"></canvas><div style="padding:14px 40px"><div style="float:right;margin:0 0 0 30px">${back('/snow', 'small.gif', 'back the way you came')}</div>from here you can see one light. if you count the seconds between, you know which light it is. sailors had a book of them. it never said who was minding it.<br><span id=n style="color:#3d4f66">&nbsp;</span></div>`, { bg: '#060b14', fg: '#6f86a3', font: '13px/20px Georgia,serif' }),
  mount(d, env) {
    const g = d.getElementById('c').getContext('2d'), n = d.getElementById('n'); let t = 7.5, last = -1;
    env.frame(dt => {
      t += dt; const p = t % 10, fl = p < .9 ? Math.sin(p / .9 * Math.PI) ** 2 : 0, s = Math.floor(p); if (s !== last) { last = s; n.textContent = s === 0 ? '.' : n.textContent.length < 11 ? n.textContent.trimEnd() + '.' : n.textContent; }
      const k = g.createLinearGradient(0, 0, 0, 190); k.addColorStop(0, '#04070e'); k.addColorStop(1, '#101c2e'); g.fillStyle = k; g.fillRect(0, 0, 900, 190); g.fillStyle = '#050a12'; g.fillRect(0, 190, 900, 230);
      for (let i = 0; i < 30; i++) { const q = i / 30, y = 191 + q * q * 226, a = .06 + q * .16; g.strokeStyle = `rgba(110,140,175,${a})`; g.lineWidth = 1 + q * 1.4; g.beginPath(); for (let x = 0; x <= 900; x += 12) { const Y = y + Math.sin(x * (.05 - q * .035) + t * (.5 + q * .7) + i * 2.1) * (1 + q * 7) + Math.sin(x * .013 + t * .4 + i) * q * 5; g[x ? 'lineTo' : 'moveTo'](x, Y); } g.stroke(); }
      const X = 628; if (fl) { const r = g.createRadialGradient(X, 184, 0, X, 184, 130); r.addColorStop(0, `rgba(255,236,180,${fl * .95})`); r.addColorStop(.06, `rgba(255,226,160,${fl * .5})`); r.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = r; g.fillRect(X - 130, 54, 260, 260); for (let i = 0; i < 16; i++) { const q = i / 16, y = 194 + q * q * 200; g.fillStyle = `rgba(255,226,160,${fl * .38 * (1 - q)})`; const w = 5 + q * 30; g.fillRect(X - w / 2 + Math.sin(t * 2 + i * 1.9) * (2 + q * 16), y, w, 1.6); } }
      g.fillStyle = '#0a111c'; g.fillRect(X - 26, 188, 52, 3); g.fillStyle = fl > .5 ? '#fff4d0' : '#2c3a4c'; g.fillRect(X - 1, 182, 2, 3);
    });
  },
};
// ── say ──────────────────────────────────────────────────────────────────────
const say = {
  html: room('the door : say', `<div id=p style="position:absolute;left:0;top:0;width:100%;height:100%"><input type=text id=i autocomplete=off style="position:absolute;left:-400px;top:40px"><div id=h style="position:absolute;left:80px;top:60px;color:#bbb">say it here. type. nobody gets it, and nothing is kept.</div><div style="position:absolute;right:40px;bottom:30px">${back()}</div><div id=ok style="position:absolute;left:80px;bottom:36px;color:#999"></div></div>`, { bg: '#ffffff', fg: '#222', font: '15px/22px Georgia,serif', css: 'body{overflow:hidden}' }),
  mount(d, env) {
    const i = d.getElementById('i'), p = d.getElementById('p'), h = d.getElementById('h'), ok = d.getElementById('ok'), w = d.defaultView; let x = 80, y = 130, n = 0, L = [], idle = null; i.focus(); p.addEventListener('click', () => i.focus());
    const put = ch => {
      h.style.display = 'none'; ok.textContent = ''; const s = el(d, 'span', `position:absolute;left:${x}px;top:${y}px;font:26px Georgia;white-space:pre;color:#222`, ch); p.append(s); x += ch === ' ' ? 9 : s.offsetWidth; n++; if (x > w.innerWidth - 130 && ch === ' ' || x > w.innerWidth - 60) { x = 80; y += 40; if (y > w.innerHeight - 110) y = 130; }
      L.push({ s, t: 0, x: parseFloat(s.style.left), y: parseFloat(s.style.top), a: Math.random() * 6, v: 8 + Math.random() * 22 }); idle && idle(); idle = env.after(4200, () => { x = 80; y = 130; if (n > 24) ok.textContent = n > 220 ? 'well. there you go.' : 'ok.'; n = 0; });
    };
    i.addEventListener('input', () => { for (const c of i.value) put(c); i.value = ''; }); i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); x = 80; y += 40; if (y > w.innerHeight - 110) y = 130; } });
    env.frame(dt => { L = L.filter(c => { c.t += dt; const k = c.t - 1.6; if (k > 0) { c.s.style.opacity = Math.max(0, 1 - k / 2.6); c.s.style.top = c.y - k * c.v + 'px'; c.s.style.left = c.x + Math.sin(c.a + k * 2) * k * 6 + 'px'; } if (k > 2.6) { c.s.remove(); return false; } return true; }); });
  },
};
// ── phone ────────────────────────────────────────────────────────────────────
const CALLS = ['hello? oh good. don\'t hang up, i only want to hear if the line works. say something. no, it\'s all right. i heard you breathe.', 'hello. is the kitchen light on? could you look? no, i can\'t, i\'m not there any more. i only wondered.', 'i had a dream i phoned you. you picked up. that\'s all. i thought you should know it went well.', 'this is a recording. it was made by someone standing up, in a coat, with the door open.', 'wrong number. sorry. ... you have a nice hello, though.'];
const DIAL = { 0: 'operator. i\'m afraid they\'ve all gone home. i\'m only minding the switchboard.', 411: 'information. we have some. it isn\'t the kind you want.', 911: 'not from this phone. a real one. if you need it, go now, i\'ll keep the room.', 7672676: 'at the tone the time will be T. exactly. more or less.', 1138: 'you have reached the weather. it\'s dark.', 6959: '(a music box. then nothing. then someone breathing in, about to speak.) this one is for listening to. you can\'t ring it.', 5550100: 'this number only exists in films. hello.', 8675309: 'she moved.' };
const phone = {
  html: room('the door : phone', `<table width="100%" height="100%" border=0><tr><td align=center><div id=w style="position:relative;width:170px;height:170px"><img id=h src="handset.gif" width=170 height=44 style="position:absolute;left:0;top:34px;cursor:pointer" alt="handset"><img src="phone.gif" width=150 height=120 style="position:absolute;left:10px;top:18px" alt="telephone"><div id=k style="position:absolute;left:58px;top:80px;width:60px"></div></div><div id=n style="height:22px;letter-spacing:3px;color:#e8c8b0">&nbsp;</div><div id=t style="width:430px;height:100px;padding-top:10px;text-align:left;color:#f0dcc8">&nbsp;</div><div style="width:430px;text-align:right">${back()}</div></td></tr></table>`, { bg: '#5a2436', fg: '#f0dcc8', font: '14px/20px Georgia,serif' }),
  mount(d, env) {
    const h = d.getElementById('h'), t = d.getElementById('t'), nm = d.getElementById('n'), K = d.getElementById('k'); h.style.zIndex = 2; let up = false, ring = false, num = '', typing = null, rt = null, calls = mem.get('calls', 0);
    const type = s => { typing && typing(); let i = 0; t.textContent = ''; typing = env.every(38, () => { t.textContent = s.slice(0, ++i); if (i >= s.length) { typing(); typing = null; } }); };
    const startRing = () => { if (up) return; ring = true; let k = 0; const burst = () => { if (!ring) return; let j = 0; env.sound('beep'); env.after(160, () => ring && env.sound('beep')); const s = env.every(40, () => { h.style.left = ++j % 2 ? '2px' : '-2px'; if (j > 16 || !ring) { s(); h.style.left = '0'; } }); if (++k > 7) { ring = false; t.textContent = 'it stopped.'; env.after(14000, startRing); } }; burst(); rt = env.every(2400, () => { if (!ring) return rt(); burst(); }); };
    env.after(1500, startRing);
    h.addEventListener('click', () => { up = !up; env.sound('click'); h.style.top = up ? '-14px' : '34px'; h.style.transform = up ? 'rotate(-14deg)' : ''; num = ''; nm.innerHTML = '&nbsp;'; typing && typing(); if (up) { if (ring) { ring = false; type(CALLS[calls++ % CALLS.length]); mem.set('calls', calls); } else type('(dial tone)'); } else { t.textContent = ''; env.after(9000, startRing); } });
    '123456789*0#'.split('').forEach((c, i) => { const b = el(d, 'div', 'float:left;width:18px;height:10px;margin:0 2px 2px 0;font:9px/10px Arial;text-align:center;color:#222;cursor:pointer', c); K.append(b); b.addEventListener('click', e => { e.stopPropagation(); if (!up) { t.textContent = 'you have to pick it up first.'; return; } env.sound('beep'); if (typing) { typing(); typing = null; } t.textContent = ''; num += c; nm.textContent = num; const go = s => { num = ''; type(s.replace('T', `${now().getHours() % 12 || 12}:${String(now().getMinutes()).padStart(2, '0')}`)); }; clearWait(); if (num.length >= 7) go(DIAL[num] || ['the number you have dialled is thinking about it.', 'it rings. it rings. someone has gone to the window to see if it\'s theirs.', 'nobody has had this number since 1974.', 'engaged. they\'re talking about you, but nicely.'][(+num.replace(/\D/g, '') || 0) % 4]); else wait = env.after(1900, () => { go(DIAL[num] || 'that isn\'t all of it, is it. there ought to be more numbers.'); }); }); });
    let wait = null; function clearWait() { if (wait) { wait(); wait = null; } }
  },
};
// ── lamp ─────────────────────────────────────────────────────────────────────
const lamp = {
  html: room('the door : lamp', `<div id=g style="position:absolute;left:0;top:0;width:100%;height:100%"></div><table width="100%" height="100%" border=0 style="position:relative"><tr><td align=center valign=bottom><img id=l src="lamp1.gif" width=120 height=170 style="cursor:pointer" alt="a lamp"></td></tr><tr><td height=90 align=center valign=top style="border-top:2px solid #2a1f10"><div id=t style="height:30px;padding-top:10px">the lamp is on again.</div>${back()}</td></tr></table>`, { bg: '#1a130a', fg: '#a08a5c', font: '14px/20px Georgia,serif', css: 'body{overflow:hidden}' }),
  mount(d, env) {
    const l = d.getElementById('l'), g = d.getElementById('g'), t = d.getElementById('t'); let on = true, k = 0; const N = mem.get('moth', false) ? 2 : 1;
    const set = () => { const b = l.getBoundingClientRect(); l.src = pic(on ? 'lamp1.gif' : 'lamp0.gif'); g.style.background = on ? `radial-gradient(circle at ${b.left + 60}px ${b.top + 55}px, #6a5024 0, #33260f 190px, #1a130a 380px)` : '#0b0805'; }; set(); env.after(300, set); d.defaultView.addEventListener('resize', set);
    l.addEventListener('click', () => { on = !on; k++; env.sound('click'); set(); t.textContent = on ? (k > 8 ? 'on. off. on. the moth is getting a headache.' : 'the lamp is on again.') : ['the lamp is off.', 'the lamp is off. it has stopped to think.', 'the lamp is off. listen.'][k % 3]; });
    const M = Array.from({ length: N }, (_, i) => { const e = el(d, 'img', 'position:absolute;z-index:5'); e.src = pic('moth.gif'); d.body.append(e); return { e, a: i * 2, x: 100 + i * 400, y: 60, s: 0 }; });
    env.frame((dt, ts) => { const b = l.getBoundingClientRect(), cx = b.left + 60, cy = b.top + 40; M.forEach((m, i) => { if (on) { m.a += dt * (2.6 + Math.sin(ts / 700 + i) * 1.4); const r = 74 + Math.sin(ts / 430 + i * 2) * 34, tx = cx + Math.cos(m.a) * r * 1.35, ty = cy + Math.sin(m.a * 1.3) * r * .8; m.x += (tx - m.x) * Math.min(1, dt * 4) + Math.sin(ts / 37 + i) * 1.1; m.y += (ty - m.y) * Math.min(1, dt * 4) + Math.cos(ts / 29 + i) * 1.1; } else { const tx = cx + (i ? 150 : -190), ty = 70 + i * 26; m.x += (tx - m.x) * Math.min(1, dt * .9); m.y += (ty - m.y) * Math.min(1, dt * .9); } m.e.style.left = m.x - 13 + 'px'; m.e.style.top = m.y - 11 + 'px'; m.e.style.opacity = on ? 1 : .28; }); });
  },
};
// ── stairs ───────────────────────────────────────────────────────────────────
const STEPS = { 0: 'mind the first one.', 3: 'it isn\'t far.', 7: 'somebody has worn a dip in this one. the same foot, every day.', 11: 'landing. you could sit down.', 15: 'you can\'t hear the hall any more.', 19: 'n. counted these. he says there are more going up.', 23: 'landing. a window that looks at a wall.', 27: 'it is a little warmer.', 31: 'the lightbulb here has been going to go out since november.', 35: 'nearly.', 38: 'you can put your hand on the wall.', 41: 'that\'s all of them.' };
const stairs = () => ({ html: room('the door : stairs', `${Array.from({ length: 42 }, (_, i) => { const f = Math.floor(i / 12), p = i % 12, x = 60 + (f % 2 ? 11 - p : p) * 34, q = i / 41, c = [214, 206, 188].map(v => Math.round(v * (1 - q) ** 1.35 + 12)), fg = q < .38 ? '#3a342a' : '#9a8f78'; return `<div style="height:46px;background:rgb(${c});"><div style="height:45px;border-top:1px solid ${q < .6 ? '#5a5244' : '#332e26'};border-left:1px solid ${q < .6 ? '#5a5244' : '#332e26'};margin-left:${x}px;padding:8px 0 0 12px;color:${fg}">${STEPS[i] || ''}</div></div>`; }).join('')}<div style="background:#0c0c0c;height:420px;text-align:center;padding-top:50px"><a href="/grey" title="a grey door"><img src="grey.gif" width=130 height=262 alt="a grey door"></a><br><br><a href="/hall" style="color:#555">back up</a></div>`, { bg: '#0c0c0c', fg: '#9a8f78', font: '13px/19px Georgia,serif' }) });
// ── behind the wallpaper (view, source) ──────────────────────────────────────
const source = { html: room('the door : wallpaper', `<!--

   oh. hello. you found the bit behind.

   ines says nobody looks back here. i said that's what people say about
   the back of anything and then you go round and there's a chair, and an
   ashtray, and somebody having a quiet minute.

   so this is the room. it has four walls:

   |                                                       |
   |   the page is in front of you. you can hear people    |
   |   walking about on it.                                |
   |                                                       |

   there's nothing to do here. that's the feature.

   what i like about a page is that it has a back. a book doesn't, really,
   it only has more front. but somebody had to write all this down in
   order, every table and every row, so that you could look at a picture
   of a wall. most of the work in the world is like that, i think. it's
   holding something up and it's facing the other way.

   stay as long as you want. when you close the window i won't take it
   personally.

                                                            n.
                                                            nov 2002
-->
<table width="100%" height="100%" border=0 cellpadding=0 cellspacing=0><tr><td background="wall.gif" align=center valign=middle><table bgcolor="#e9dcc0" cellpadding=10 style="border:1px solid #8a6a4a"><tr><td>there is a room behind this wallpaper.<br>you will not find the door on this side.</td></tr></table></td></tr><tr><td height=70 background="wall.gif" align=center>${back()}</td></tr></table>`, { bg: '#c9b48c', fg: '#5a3c22', font: '14px/20px Georgia,serif' }) };
// ── smaller, smallest ────────────────────────────────────────────────────────
const smaller = {
  html: room('the door : smaller', `<table width="100%" height="100%" border=0><tr><td align=center>this door goes to a small room.<br><br><a href="/small/one" id=k><img src="tiny.gif" width=16 height=32 alt="a very small door"></a><br><br><br>${back('/windows', 'small.gif', 'back')}</td></tr></table>`, { bg: '#e8c4b8', fg: '#5a2a20', font: '13px/19px Georgia,serif' }),
  mount(d, env) { d.getElementById('k').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (!env.popup('/small/one', { w: 290, h: 170 })) env.nav('/small/one'); }); },
};
const one = { html: room('.', `<table width="100%" height="100%" border=0><tr><td align=center>mind your head.<br><br><a href="/small/two" id=k><img src="tiny.gif" width=10 height=20 alt="smaller"></a></td></tr></table>`, { bg: '#f2b8a0', fg: '#5a2a20', font: '11px/15px Georgia,serif', css: 'body{overflow:hidden}' }), mount(d, env) { d.getElementById('k').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (!env.popup('/small/two', { w: 250, h: 120 })) env.nav('/small/two'); }); } };
const two = { html: room(',', `<table width="100%" height="100%" border=0><tr><td align=center>this is as small as they<br>let us build. we asked.<br><br><a href="javascript:window.close()">duck out</a></td></tr></table>`, { bg: '#ffb088', fg: '#5a2a20', font: '10px/13px Georgia,serif', css: 'body{overflow:hidden}' }) };
// ── out ──────────────────────────────────────────────────────────────────────
const OUT = [[9, 'http://www.dailybench.org/', 'somewhere to sit'], [1, 'http://www.tomaszwieczorek.com/', 'a dark room. someone is developing'], [10, 'http://www.djtanuki.net/', 'music, through a wall'], [3, 'http://www.geoplots.com/Observatory/Dome/1138/', 'the weather. nobody home just now'], [4, 'http://www.dxshack.org/', 'a shed with the whole world in it'], [2, 'http://www.thebasementboards.com/', 'downstairs. it is loud'], [8, 'http://www.jotjournal.com/users/gloomcookie_/', 'somebody writing in the next room'], [12, 'http://www.webringer.org/ring/night', 'everyone else who is up']];
const out = () => ({ html: room('the door : out', `<center><table border=0 cellpadding=0 cellspacing=0 style="margin-top:30px"><tr>${OUT.map(([n, u, t], i) => `${i === 4 ? '</tr><tr><td colspan=4 height=14></td></tr><tr>' : ''}<td width=160 align=center valign=top><a href="${u}"><img src="d${n}.gif" width=62 height=126 alt="${t}"></a><div style="width:130px;padding:6px 0 12px 0">${t}</div></td>`).join('')}</tr></table>these ones go outside.<br><br><table border=0 width=600><tr><td>${back()}</td><td align=right style="color:#7a8a60">up past three: <a href="${ringUrl('night', 'door', 'prev')}">left</a>, <a href="${ringUrl('night', 'door', 'next')}">right</a>, <a href="${ringUrl('night', 'door', 'rand')}">anywhere</a></td></tr></table></center>`, { bg: '#dfe6c8', fg: '#3a4424', font: '12px/17px Georgia,serif' }) });
const plan = () => ({ html: room('the door : plan', `<div style="padding:24px 40px"><pre style="font:13px/17px 'Courier New',monospace">
 PLAN OF THE BUILDING                                   drawn from memory, i.k.
 (incorrect)
  ______________________________________________________________________
 |         |          |         |         |          |                  |
 |  <a href="/light">light</a>  |  <a href="/windows">windows</a> |  <a href="/rain">rain</a>   |  <a href="/again">again</a>  | <a href="/drawers">drawers</a>  |      <a href="/snow">snow</a>        |
 |         |     .<a href="/smaller">o</a>   |         |         |          |                  |
 |____  ___|____  ____|___  ____|____  ___|____  ____|______  ______  __|
 |                                                                 |    |
 =<a href="/">front</a>                       <a href="/hall">h a l l</a>                            |<a href="/sea">sea</a> |
 |____  ________  ________  ________  ________  ________  _________|~~~~|
 |         |          |         |         |          |         |   ~~~~~~
 |   <a href="/say">say</a>   |  <a href="/phone">phone</a>   |  <a href="/clock">clock</a>  |  <a href="/lamp">lamp</a>   |  <a href="/stairs">stairs</a>  |   <a href="/out">out</a>   =   ~~~~~~~
 |         |          |         |         |    |     |         |
 |_________|__________|_________|_________|____|_____|_________|
                       ^                       |
         there is something behind             |
              the <a href="/wallpaper">wallpaper</a>                    <a href="/grey">grey</a>
</pre>
<p>n. says the stairs should be on the other side. n. has never been good at stairs.</p></div>`, { bg: '#dce6f0', fg: '#24406a' }) });
const about = () => room('the door : who', `<table width=520 border=0 style="margin:40px 0 40px 60px"><tr><td>
<b>the door</b>, 2002 to 2003<br>HTML, some DHTML, 61 doors<br><br>
inés k. made the rooms. n. wrote most of what is written in them, and carried things.<br><br>
We met because I asked a question on a message board about what the sky does at four in the morning, for a piece, and a person answered who was looking at it at the time.<br><br>
For two years we made one room a month or so. He would send me a sentence and I would build the thing it was standing in. Or I would send him a room and he would say who had just left it.<br><br>
It needs no plug-in. People ask me that. It needs a mouse and maybe ten minutes. Some of the rooms are different if you come back. You do not have to see all of them. There is no score.<br><br>
Shown: a festival in Linz where the projector was broken. A gallery in Montréal, on a computer beside the coats. Your house.<br><br>
There is a <a href="/plan">plan</a>. It is not very good.<br><br>
<span style="color:#888">write to me: <a href="mailto:ines_k@thedoor.nu">ines_k@thedoor.nu</a>. n. is away.<br><br>link to us, if you want to: <img src="b88door.gif" width=88 height=31 align=absmiddle alt="thedoor.nu"></span><br><br><br>${back('/', 'small.gif', 'back outside')}
</td></tr></table>`);
// ── the grey door ────────────────────────────────────────────────────────────
const NO = ['no.', 'no. it\'s a nice word, though.', 'that\'s a different door.', 'hm. no.', 'not that one.', 'no. there\'s no hurry.', 'the door doesn\'t say anything.', 'no. it isn\'t a clever one.'];
const SPEC = { please: 'that\'s kind. no.', open: 'it is a door. it knows what it is for. it wants a different word.', password: 'come on.', knock: 'yes?', hello: 'hello.', nightjar: 'he\'s not in.', nightjar_: 'he\'s not in.', neil: 'he\'s not in.', moth: 'she has her own way in.', goodnight: 'not yet.', pencil: 'yes, you\'ll want one of those.', '6959': 'that\'s where. that isn\'t what.', door: 'this is one, yes.', friend: 'wrong book.', bench: 'sit down if you\'re tired. but no.' };
const grey = (msg = '') => {
  const open = mem.get('open', false);
  return { html: room('the door : grey', open ? `<table width="100%" height="100%" border=0><tr><td align=center><a href="/inside"><img src="grey_open.gif" width=130 height=262 alt="it's open"></a><br><br>it's open.<br><br>${back('/hall')}</td></tr></table>` : `<table width="100%" height="100%" border=0><tr><td align=center><img src="grey.gif" width=130 height=262 alt="a grey door"><form method=post action="/grey" style="margin:20px 0 0 0">it asks for a word.<br><br><input type=text name=w size=18 maxlength=40 autocomplete=off style="text-align:center;font:14px 'Courier New';border:1px solid #888;background:#dcdddd;color:#333"></form><div style="height:30px;padding-top:12px;color:#555">${msg}</div>${back('/hall')}</td></tr></table>`, { bg: '#b6b8b8', fg: '#3a3c3c' }), noindex: true, mount(d) { const i = d.querySelector('input[name=w]'); if (i) i.focus(); } };
};
function tryWord(f) {
  const w = String(f.w || '').trim().toLowerCase().replace(/[.!?"']/g, '');
  if (w === 'lantern') { mem.set('open', true); return { redirect: '/inside' }; }
  if (!w) return grey('it asks for a word. that was nothing.');
  if (/^[\d\s,]+$/.test(w) && /12\D+1\D+14/.test(w)) return grey('that\'s how it was said. it isn\'t what was said.');
  if (w.length > 1 && /\s/.test(w)) return grey('one word.');
  return grey(SPEC[w] || NO[mem.update('no', n => n + 1, 0) % NO.length] || NO[0]);
}
// ── inside ───────────────────────────────────────────────────────────────────
const gb = guestbook('door', [
  { name: 'ines_k', date: 'February 15, 2003', msg: 'I am signing first because I built the wall it is on. It took me one evening. I did not change a word, n., except where you had spelled "automatic".' },
  { name: 'quietkate', date: 'March 9, 2003', msg: 'Found you. It took me twenty-three days and I used the wrong kind of pencil. I am not going to say anything to anyone. I told Priya I was going to bed.<br><br>You could have said you were cold.' },
  { name: 'moth_', date: 'March 10, 2003', msg: 'i see it.' },
  { name: 'modemgirl', date: 'April 11, 2003', msg: 'kate went quiet and then she stopped asking, and she is a terrible liar even in text, so i went and looked. it took a month. i hate you and i\'m so glad.<br><br>i\'m not kicking your nick. it can sit there till it rots.' },
  { name: 'tomasz_w', date: 'January 6, 2004', msg: 'I wrote down the numbers on back of a contact sheet at the lab, and then I looked at it for two weeks. I do not photograph people but I would like to photograph your steps, when you are not on them.<br><br>I have told nobody. It was difficult on Tuesday.' },
], { newestFirst: false, owner: 'n.' });
const LETTER = `<p>hello. so you brought a pencil.</p>
<p>i'm all right. i'm going to put that at the top of the last page as well but i don't suppose anybody will believe it there.</p>
<p>the station goes automatic on the first of march. they offered me days, in an office, and i went and stood in the office and it was fine, and i couldn't do it. there's an island a long way out with a light on it. for reasons that are mostly between two governments there still has to be a person there. somebody has to do the weather and grease things and be seen to be living on it. i answered the advertisement in october. i go out this morning if the wind drops.</p>
<p>there's no telephone line. there's a radio but it's for the boats. mail comes when the boat does.</p>
<p>i'm writing this in a motel in port ellery. the man at the desk has let me use his line. i walked up to see the bench when i got in and it's smaller than it looks. i'll leave the note on it on my way down. the numbers go out off a timer in a friend's shed, and he says it costs him eleven cents a month, so that should keep.</p>
<p>i could have just said all this on the board. i tried, i typed it out, and it looked like a man making an announcement. and then everybody would be nice about it for a day. i didn't want the day. i thought if i put it somewhere you'd have to walk to, then whoever turned up would be someone who'd walked, and i wouldn't feel so stupid about how much i'm going to miss it.</p>
<p>because i never told any of you this. i had a job where nothing was supposed to happen, and i was good at it, and most nights i'd go out at ten to three and read the instruments, and come back in, and look to see who was still on. that was all. somebody would be. i'd see the name and i'd put the kettle on.</p>
<p>please don't put this up anywhere. it isn't a secret. it's only that i'd like people to be able to find it, and you can't find a thing once you've been told.</p>
<p>ines says there should be a book, so there's a book. she'll print it out and post it, and it'll get to me. you don't have to say anything in it. put your name and what time it is.</p>
<p>clear tonight. wind northwest 6 and dropping.</p>
<p>n.</p>`;
const inside = (req, done) => ({
  noindex: true,
  html: room('the door', `<table width=520 border=0 cellpadding=0 cellspacing=0 align=center><tr><td height=40></td></tr><tr><td style="font:15px/23px Georgia,'Times New Roman',serif;color:#2c2a26">
<span style="color:#9a917c">port ellery, february 14, 2003. getting on for three.</span>
${LETTER}
<table width="100%" border=0 cellpadding=0 cellspacing=0><tr><td height=26></td></tr><tr><td style="border-top:1px solid #d8cfb8;padding-top:14px;font:13px/20px Georgia,serif;color:#6a6250">this came by post in october of 2003, on the back of a log sheet. i typed it. i.k.
<p style="font:15px/23px Georgia,serif;color:#2c2a26;margin-left:24px">got the first book, all four of you, a bit damp. read it on the step. i've read it a few times.<br><br>kate: they nest under the boardwalk. they come in after midnight when there's no moon, hundreds of them, and go down the holes. you told me everything about them and you never said that they laugh.<br><br>the light's fine. it does one every ten seconds. n.</p></td></tr></table>
<br><a name="book"></a>
<table width="100%" border=0 cellpadding=0 cellspacing=0>
${gb.entries().map(e => `<tr><td style="border-top:1px solid #d8cfb8;padding:10px 0 12px 0;font:14px/21px Georgia,serif;color:#2c2a26"><span style="color:#9a917c;font-size:12px">${e.date}</span><br>${e.msg}<br><i>${e.name}</i></td></tr>`).join('\n')}
<tr><td style="border-top:1px solid #d8cfb8;padding-top:16px;color:#6a6250;font:14px/21px Georgia,serif">${mem.get('signed', false) ? `thank you. it's printed on the first of the month and goes out with the next boat.<br><br><br><span style="color:#b0a68e">he'll see what time you were up.</span><br><br>` : `<form method=post action="/inside"><input type=text name=name size=24 maxlength=40 value="${esc(user().name || '')}"> your name<br><br><textarea name=msg rows=4 cols=52></textarea><br><br><input type=submit value="leave it in the book"> <span style="color:#a03020">${done || ''}</span></form>`}</td></tr>
</table>
<br><br>${back('/hall', 'small.gif', 'back to the hall. pull it to behind you.')}<br><br><br>
</td></tr></table>`, { bg: '#fdf6e0', fg: '#2c2a26', css: 'body{scrollbar-face-color:#f0e6c8;scrollbar-track-color:#fdf6e0;scrollbar-arrow-color:#9a917c;scrollbar-shadow-color:#d8cfb8;scrollbar-highlight-color:#fff}input,textarea{font:14px Georgia,serif}' }),
});
const P = o => () => o;
export default {
  assets: 'assets/sites/door',
  pages: {
    '/': P(front), '/hall': hall, '/light': P(light), '/clock': P(clock), '/windows': P(windowsRoom), '/rain': P(rain), '/again': again, '/drawers': () => drawers(0), '/drawers/in': () => drawers(1), '/drawers/in/in': () => drawers(2), '/snow': P(snow), '/sea': P(sea), '/say': P(say), '/phone': P(phone), '/lamp': P(lamp), '/stairs': stairs, '/wallpaper': P(source), '/smaller': P(smaller), '/small/one': P(one), '/small/two': P(two), '/out': out, '/plan': plan, '/about': about,
    '/grey': req => (req.method === 'POST' ? tryWord(req.form) : grey()),
  },
  route(req) {
    if (req.path.replace(/\/$/, '') !== '/inside') return null;
    if (req.crawler || !mem.get('open', false)) return { redirect: '/grey' };
    if (req.method === 'POST') {
      const msg = String(req.form.msg || '').trim() || String(req.form.name || '').trim(); if (!msg) return inside(req, 'only your name, if you like.');
      const t = now(), h = t.getHours() % 12 || 12, hm = `${h}:${String(t.getMinutes()).padStart(2, '0')} ${t.getHours() < 12 ? 'am' : 'pm'}`;
      if (!mem.get('signed', false)) { gb.add({ ...req.form, msg: String(req.form.msg || '').trim() || hm + '.' }); mem.set('signed', true); db('nightjar').set('signed', true); }
      return { redirect: '/inside#book' };
    }
    return inside(req);
  },
  notFound: () => room('the door', `<table width="100%" height="100%" border=0><tr><td align=center>this is a wall.<br><br><br>${back()}</td></tr></table>`, { bg: '#cfc8b8', fg: '#5a5244' }),
};
