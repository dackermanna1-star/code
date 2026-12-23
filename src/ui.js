// All interface: loading, title, HUD, pause menu, settings and the fire report. Plain DOM over the canvas.
import { STAGES } from './sim/fire.js';
import { TOOLS } from './tools.js';

const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};
const fmt = (v, d = 1) => (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(d));
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const SVG = 'http://www.w3.org/2000/svg';
const svg = (t, a = {}) => {
  const e = document.createElementNS(SVG, t);
  for (const k in a) e.setAttribute(k, a[k]);
  return e;
};

const KEYS = [
  ['W A S D', 'Walk'],
  ['Shift', 'Run'],
  ['Space', 'Jump'],
  ['C', 'Crouch: smoke is thinner near the floor'],
  ['Mouse', 'Look'],
  ['1 2 3 4', 'Hands, torch, flares, extinguisher (or scroll)'],
  ['Click', 'Pick up, or use the tool in hand'],
  ['Hold, release', 'Throw harder the longer you hold'],
  ['Right click', 'Put down gently'],
  ['R / T', 'Turn / tip what you are holding'],
  ['E', 'Doors, carts, fresh extinguishers'],
  ['F', 'Flashlight'],
  ['L', 'Store lights at the breaker'],
  ['K', 'Sprinkler system on or off'],
  ['Tab', 'Fire data panel'],
  ['Esc', 'Pause and fire report'],
];
export const DEFAULTS = { quality: 'auto', sens: 1, volume: 0.8, fov: 74, speed: 1.5, sprinklers: false, panel: true, bob: true, fps: false };

export class UI {
  constructor(root) {
    this.root = root;
    this.on = {};
    this.history = [];
    this.settings = { ...DEFAULTS, ...this.load() };
    this.loading = el(
      'div',
      'loading',
      '<div class="load-in"><p class="load-name">After Hours</p><div class="bar"><i></i></div><p class="load-msg" role="status">Stocking shelves</p></div>',
    );
    root.append(this.loading);
    this.buildHud();
    this.buildMenu();
  }
  load() {
    try {
      return JSON.parse(localStorage.getItem('after-hours') || '{}');
    } catch {
      return {};
    }
  }
  save() {
    try {
      localStorage.setItem('after-hours', JSON.stringify(this.settings));
    } catch {
      /* private window */
    }
  }
  set(k, v) {
    this.settings[k] = v;
    this.save();
    this.on.setting?.(k, v);
    this.refresh();
  }
  progress(f, msg) {
    this.loading.querySelector('i').style.transform = `scaleX(${f})`;
    if (msg) this.loading.querySelector('.load-msg').textContent = msg;
  }
  fail(title, msg) {
    this.loading.classList.add('failed');
    this.loading.innerHTML = `<div class="load-in"><p class="load-name">${title}</p><p class="load-msg">${msg}</p></div>`;
  }

  // --- HUD ------------------------------------------------------------------------------------------------------
  buildHud() {
    const h = (this.hud = el('div', 'hud'));
    h.hidden = true;
    h.innerHTML = `<div class="cross"><svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true"><circle class="ring" cx="22" cy="22" r="15" pathLength="1"/><circle class="dot" cx="22" cy="22" r="1.9"/></svg></div>
      <div class="prompt"><p class="act"></p><p class="what"></p></div>
      <div class="toolbar">${TOOLS.map((t, i) => `<div class="tool" data-i="${i}"><b>${i + 1}</b><span>${t.name}</span><i class="amount"></i></div>`).join('')}</div>
      <div class="body-state"><div class="need heat"><span>Heat</span><i><b></b></i></div><div class="need smoke"><span>Smoke</span><i><b></b></i></div><p class="advice"></p></div>
      <section class="panel" aria-label="Fire data"><header><h2>Fire data</h2><span class="stage"></span></header>
        <div class="hero"><p class="label">Heat release rate</p><p class="big"><span class="v-hrr">0.0</span><small>MW</small></p></div>
        <div class="spark"></div>
        <dl><div><dt>Hottest surface</dt><dd class="v-peak"></dd></div><div><dt>Smoke layer height</dt><dd class="v-layer"></dd></div><div><dt>Items burning</dt><dd class="v-burn"></dd></div><div><dt>Items lost</dt><dd class="v-lost"></dd></div><div class="wet"><dt>Sprinkler water</dt><dd class="v-water"></dd></div></dl>
        <ol class="log"></ol></section>
      <p class="toast" role="status"></p><p class="fps"></p><div class="blackout"><p></p></div>`;
    this.root.append(h);
    const q = (s) => h.querySelector(s);
    this.e = {
      act: q('.act'),
      what: q('.what'),
      ring: q('.ring'),
      tools: [...h.querySelectorAll('.tool')],
      heat: q('.heat'),
      smoke: q('.smoke'),
      advice: q('.advice'),
      panel: q('.panel'),
      stage: q('.stage'),
      hrr: q('.v-hrr'),
      peak: q('.v-peak'),
      layer: q('.v-layer'),
      burn: q('.v-burn'),
      lost: q('.v-lost'),
      water: q('.v-water'),
      wet: q('.wet'),
      log: q('.log'),
      toast: q('.toast'),
      fps: q('.fps'),
      black: q('.blackout'),
      blackP: q('.blackout p'),
      spark: q('.spark'),
    };
    const s = (this.sp = svg('svg', { viewBox: '0 0 232 52', width: 232, height: 52, 'aria-hidden': 'true' }));
    this.spFill = svg('path', { class: 'fill' });
    this.spLine = svg('path', { class: 'line' });
    this.spDot = svg('circle', { class: 'end', r: 4 });
    s.append(svg('line', { class: 'base', x1: 0, x2: 232, y1: 50.5, y2: 50.5 }), this.spFill, this.spLine, this.spDot);
    this.e.spark.append(s);
  }
  text(e, v) {
    if (e._t !== v) {
      e._t = v;
      e.textContent = v;
    }
  }
  frame(st) {
    // every frame, only touches the DOM when something changed
    const e = this.e,
      t = st.tools;
    let act = '',
      what = '';
    if (st.desc) {
      act = st.desc.text ? (st.desc.key ? st.desc.key + '  ' : '') + st.desc.text : '';
      const i = st.desc.i;
      if (i !== undefined) {
        const d = st.items.types[st.items.type[i]],
          m = d.matDef;
        what = d.name;
        if (this.settings.panel && !st.desc.far)
          what +=
            m.ig < 5000
              ? ` · ${m.name}, ignites near ${m.ig} °C · now ${Math.round(st.items.temp[i])} °C`
              : ` · ${m.name}, does not burn · now ${Math.round(st.items.temp[i])} °C`;
        else if (st.desc.far) what = '';
      }
    }
    this.text(e.act, act);
    this.text(e.what, what);
    e.ring.style.strokeDashoffset = 1 - t.charge;
    e.ring.style.opacity = t.charge > 0.02 ? 1 : 0;
    e.tools.forEach((b, i) => {
      const on = i === t.tool;
      if (b._on !== on) {
        b._on = on;
        b.classList.toggle('on', on);
      }
      const a = b.lastChild;
      if (i === 2) this.text(a, String(Math.floor(t.flares)));
      else if (i === 3) this.text(a, Math.ceil(t.powder * 100) + '%');
    });
    const p = st.player;
    for (const k of ['heat', 'smoke']) {
      const n = e[k];
      n.classList.toggle('show', p[k] > 0.04);
      n.lastChild.lastChild.style.transform = `scaleX(${Math.min(1, p[k])})`;
    }
    this.text(
      e.advice,
      p.smoke > 0.35 && !p.crouching ? 'Get low. The air is clearer near the floor.' : p.heat > 0.4 ? 'Back away from the heat.' : '',
    );
    if (this.toastT > 0) {
      this.toastT -= st.dt;
      if (this.toastT <= 0) e.toast.classList.remove('show');
    }
  }
  slow(st, fps) {
    // four times a second
    const e = this.e,
      s = st.fire.stats;
    e.panel.hidden = !this.settings.panel;
    e.fps.hidden = !this.settings.fps;
    if (this.settings.fps) this.text(e.fps, `${Math.round(fps)} fps · ${st.pipe.w}×${st.pipe.h}`);
    const f = st.fire;
    if (f.first !== undefined)
      this.history.push({ t: f.time - f.first, hrr: s.hrr, peak: s.peak, layer: s.layer, burning: s.burning, water: s.water });
    if (this.history.length > 2400) this.history = this.history.filter((_, i) => i % 2 === 0);
    if (e.panel.hidden) return;
    this.text(e.stage, STAGES[s.stage]);
    this.text(e.hrr, fmt(s.hrr, s.hrr < 10 ? 2 : 1));
    this.text(e.peak, s.peak ? Math.round(s.peak) + ' °C' : 'Room temp');
    this.text(e.layer, s.layer > 10 ? 'Clear' : s.layer.toFixed(1) + ' m');
    this.text(e.burn, String(s.burning));
    this.text(e.lost, String(s.burned));
    e.wet.hidden = !(s.water > 0);
    this.text(e.water, Math.round(s.water).toLocaleString('en-US') + ' L');
    const h = this.history.slice(-240),
      n = h.length;
    if (n > 1) {
      const top = Math.max(0.5, ...h.map((q) => q.hrr)) * 1.08;
      const X = (i) => (i / (n - 1)) * 224 + 2,
        Y = (v) => 49 - (v / top) * 43;
      const d = h.map((q, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(q.hrr).toFixed(1)).join('');
      this.spLine.setAttribute('d', d);
      this.spFill.setAttribute('d', d + `L${X(n - 1).toFixed(1)} 50L2 50Z`);
      this.spDot.setAttribute('cx', X(n - 1));
      this.spDot.setAttribute('cy', Y(h[n - 1].hrr));
      this.spDot.style.opacity = 1;
    } else this.spDot.style.opacity = 0;
    const key = f.log.length ? f.log[0].t + f.log[0].msg : '';
    if (key !== this.logKey) {
      this.logKey = key;
      e.log.replaceChildren(
        ...f.log.slice(0, 4).map((l) => {
          const li = el('li');
          li.append(el('time', '', clock(l.t - (f.first ?? l.t))), document.createTextNode(l.msg));
          return li;
        }),
      );
    }
  }
  toast(msg) {
    this.e.toast.textContent = msg;
    this.e.toast.classList.add('show');
    this.toastT = 3.2;
  }
  blackout(on, msg) {
    this.e.black.classList.toggle('show', on);
    if (msg) this.e.blackP.textContent = msg;
  }

  // --- title + pause ----------------------------------------------------------------------------------------------
  buildMenu() {
    const m = (this.menu = el('div', 'menu'));
    m.hidden = true;
    m.innerHTML = `<div class="menu-main"><h1>After Hours</h1><p class="lede">The store is closed and nobody is here. Everything on the shelves can be moved, and nearly all of it burns.</p>
      <nav><button class="go primary">Enter the store</button><button data-page="report" class="only-paused">Fire report</button><button data-page="settings">Settings</button><button data-page="controls">Controls</button><button class="reset only-paused">Reset the store</button></nav>
      <p class="fine">A game-scale simulation for teaching how fires behave. Times and temperatures are compressed, so never use it to judge a real fire.</p></div>
      <div class="menu-page" hidden><section data-id="controls"><h2>Controls</h2><dl class="keys">${KEYS.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>
      <section data-id="settings"><h2>Settings</h2><div class="rows"></div></section><section data-id="report"><h2>Fire report</h2><div class="report"></div></section></div>`;
    this.root.append(m);
    this.page = m.querySelector('.menu-page');
    m.querySelector('.go').onclick = () => this.on.play?.();
    m.querySelector('.reset').onclick = () => this.on.reset?.();
    m.querySelectorAll('[data-page]').forEach((b) => (b.onclick = () => this.open(b.dataset.page === this.current ? null : b.dataset.page)));
    const rows = m.querySelector('.rows'),
      row = (label, note, control) => {
        const r = el('div', 'row');
        const id = 's' + rows.children.length;
        r.append(el('label', '', label + (note ? `<small>${note}</small>` : '')), control);
        r.firstChild.htmlFor = id;
        control.id = id;
        rows.append(r);
        return control;
      };
    const seg = (k, opts) => {
      const g = el('div', 'seg');
      g.setAttribute('role', 'group');
      for (const [v, t] of opts) {
        const b = el('button', '', t);
        b.onclick = () => this.set(k, v);
        b._v = v;
        g.append(b);
      }
      (this.segs ||= []).push([k, g]);
      return g;
    };
    const range = (k, a, b, s, f) => {
      const w = el('div', 'range'),
        i = el('input'),
        o = el('output');
      i.type = 'range';
      i.min = a;
      i.max = b;
      i.step = s;
      i.oninput = () => this.set(k, +i.value);
      w.append(i, o);
      (this.ranges ||= []).push([k, i, o, f]);
      return w;
    };
    row(
      'Graphics quality',
      'Auto lowers resolution when frames run long',
      seg('quality', [
        ['auto', 'Auto'],
        ['low', 'Low'],
        ['medium', 'Medium'],
        ['high', 'High'],
      ]),
    );
    row(
      'Fire speed',
      'How fast fuel burns and heat spreads',
      seg('speed', [
        [0.75, 'Slow'],
        [1.5, 'Normal'],
        [3, 'Fast'],
        [6, 'Demo'],
      ]),
    );
    row(
      'Sprinkler system',
      'Heads open one by one at 74 °C',
      seg('sprinklers', [
        [false, 'Off'],
        [true, 'On'],
      ]),
    );
    row(
      'Fire data panel',
      'Also shows ignition temperature of what you look at',
      seg('panel', [
        [false, 'Hide'],
        [true, 'Show'],
      ]),
    );
    row(
      'Mouse sensitivity',
      '',
      range('sens', 0.2, 2.5, 0.05, (v) => v.toFixed(2)),
    );
    row(
      'Field of view',
      '',
      range('fov', 60, 100, 1, (v) => v + '°'),
    );
    row(
      'Volume',
      '',
      range('volume', 0, 1, 0.01, (v) => Math.round(v * 100) + '%'),
    );
    row(
      'Head movement',
      '',
      seg('bob', [
        [false, 'Off'],
        [true, 'On'],
      ]),
    );
    row(
      'Frame rate counter',
      '',
      seg('fps', [
        [false, 'Hide'],
        [true, 'Show'],
      ]),
    );
    this.refresh();
  }
  refresh() {
    for (const [k, g] of this.segs || [])
      for (const b of g.children) {
        const on = b._v === this.settings[k];
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on);
      }
    for (const [k, i, o, f] of this.ranges || []) {
      i.value = this.settings[k];
      o.textContent = f(+this.settings[k]);
    }
  }
  open(id) {
    this.current = id;
    this.page.hidden = !id;
    this.menu.classList.toggle('paged', !!id);
    this.menu.querySelectorAll('[data-page]').forEach((b) => b.classList.toggle('on', b.dataset.page === id));
    this.page.querySelectorAll('section').forEach((s) => (s.hidden = s.dataset.id !== id));
    if (id === 'report') this.report();
  }
  show(state) {
    // 'title' | 'pause' | 'play'
    this.loading.hidden = true;
    this.menu.hidden = state === 'play';
    this.hud.hidden = state !== 'play';
    this.menu.classList.toggle('paused', state === 'pause');
    this.menu.querySelector('.go').textContent = state === 'pause' ? 'Back to the store' : 'Enter the store';
    this.menu.querySelector('.lede').hidden = state === 'pause';
    if (state === 'play') this.open(null);
    else {
      this.open(state === 'pause' && this.history.length > 8 ? 'report' : null);
    }
  }

  // --- fire report: three stacked charts on one time axis, one measure each -----------------------------------------
  report() {
    const box = this.page.querySelector('.report'),
      H = this.history;
    box.replaceChildren();
    if (H.length < 8) {
      box.append(
        el('p', 'empty', 'Nothing has burned yet. Light something with the torch (2) or a flare (3), then pause again to see how the fire grew.'),
      );
      return;
    }
    const last = H[H.length - 1],
      peak = H.reduce((a, b) => (b.hrr > a.hrr ? b : a)),
      s = this.statsRef;
    const facts = el('dl', 'facts');
    for (const [k, v] of [
      ['Peak heat release', `${fmt(peak.hrr)} MW at ${clock(peak.t)}`],
      ['Lowest smoke layer', Math.min(...H.map((h) => h.layer)) > 10 ? 'Never formed' : Math.min(...H.map((h) => h.layer)).toFixed(1) + ' m'],
      ['Items lost', String(s.burned)],
      ['Burn time', clock(last.t)],
    ]) {
      const d = el('div');
      d.append(el('dt', '', k), el('dd', '', v));
      facts.append(d);
    }
    box.append(facts);
    const W = 640,
      L = 46,
      R = 12,
      T1 = Math.max(10, last.t),
      X = (t) => L + (t / T1) * (W - L - R),
      charts = [],
      step = Math.max(1, Math.floor(H.length / 500)),
      D = H.filter((_, i) => i % step === 0);
    const nice = (m) => {
      const p = 10 ** Math.floor(Math.log10(m));
      return [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= m);
    };
    const chart = (title, key, unit, hgt, fix, time) => {
      const top = fix || nice(Math.max(0.1, ...D.map((d) => d[key]))),
        y0 = hgt - (time ? 22 : 8),
        Y = (v) => y0 - (v / top) * (y0 - 10);
      const f = el('figure');
      f.append(el('figcaption', '', `${title} <span>${unit}</span>`));
      const g = svg('svg', { viewBox: `0 0 ${W} ${hgt}`, role: 'img', 'aria-label': `${title} over time` });
      for (const k of [0, 0.5, 1]) {
        g.append(svg('line', { class: k ? 'grid' : 'base', x1: L, x2: W - R, y1: Y(top * k), y2: Y(top * k) }));
        const t = svg('text', { x: L - 8, y: Y(top * k) + 4, 'text-anchor': 'end' });
        t.textContent = +(top * k).toFixed(2);
        g.append(t);
      }
      if (time)
        for (let q = 0, st = nice(T1 / 5) || 1; q <= T1; q += st) {
          const t = svg('text', { x: X(q), y: hgt - 4, 'text-anchor': 'middle' });
          t.textContent = clock(q);
          g.append(t);
        }
      const p = D.map((d, i) => (i ? 'L' : 'M') + X(d.t).toFixed(1) + ' ' + Y(Math.min(top, d[key])).toFixed(1)).join('');
      g.append(svg('path', { class: 'line', d: p }));
      const cur = svg('line', { class: 'cursor', y1: 6, y2: y0 }),
        dot = svg('circle', { class: 'end', r: 4 });
      cur.style.opacity = dot.style.opacity = 0;
      g.append(cur, dot);
      f.append(g);
      box.append(f);
      charts.push({ g, cur, dot, Y, key, top });
    };
    chart('Heat release rate', 'hrr', 'MW', 150);
    chart('Smoke layer height', 'layer', 'm above floor', 112, 10.4);
    chart('Hottest surface', 'peak', '°C', 126, 1200, true);
    const tip = el('div', 'tip');
    tip.hidden = true;
    box.append(tip);
    const move = (ev) => {
      const r = charts[0].g.getBoundingClientRect(),
        t = ((((ev.clientX - r.left) / r.width) * W - L) / (W - L - R)) * T1;
      if (t < 0 || t > T1) return leave();
      let d = D[0];
      for (const q of D) if (Math.abs(q.t - t) < Math.abs(d.t - t)) d = q;
      for (const c of charts) {
        c.cur.setAttribute('x1', X(d.t));
        c.cur.setAttribute('x2', X(d.t));
        c.dot.setAttribute('cx', X(d.t));
        c.dot.setAttribute('cy', c.Y(Math.min(c.top, d[c.key])));
        c.cur.style.opacity = c.dot.style.opacity = 1;
      }
      tip.hidden = false;
      tip.innerHTML = `<b>${clock(d.t)}</b><span>${fmt(d.hrr, 2)} MW</span><span>${d.layer > 10 ? 'No smoke layer' : d.layer.toFixed(1) + ' m layer'}</span><span>${Math.round(d.peak)} °C</span><span>${d.burning} burning</span>`;
      const b = box.getBoundingClientRect();
      tip.style.left = Math.min(b.width - 130, Math.max(0, ev.clientX - b.left + 14)) + 'px';
      tip.style.top = ev.clientY - b.top + box.scrollTop + 'px';
    };
    const leave = () => {
      tip.hidden = true;
      for (const c of charts) c.cur.style.opacity = c.dot.style.opacity = 0;
    };
    for (const c of charts) {
      c.g.addEventListener('pointermove', move);
      c.g.addEventListener('pointerleave', leave);
    }
    const row = (d) =>
      `<tr><td>${clock(d.t)}</td><td>${fmt(d.hrr, 2)}</td><td>${d.layer > 10 ? 'clear' : d.layer.toFixed(1)}</td><td>${Math.round(d.peak)}</td><td>${d.burning}</td><td>${Math.round(d.water)}</td></tr>`;
    const ev = Math.max(1, Math.floor(H.length / 24));
    const det = el(
      'details',
      '',
      `<summary>Show as a table</summary><table><thead><tr><th>Time</th><th>Heat (MW)</th><th>Layer (m)</th><th>Surface (°C)</th><th>Burning</th><th>Water (L)</th></tr></thead><tbody>${H.filter(
        (_, i) => i % ev === 0,
      )
        .map(row)
        .join('')}</tbody></table>`,
    );
    const csv = el('button', 'csv', 'Download data (CSV)');
    csv.onclick = () => {
      const a = el('a');
      a.href = URL.createObjectURL(
        new Blob(
          [
            'time_s,heat_release_MW,smoke_layer_m,hottest_surface_C,items_burning,sprinkler_water_L\n' +
              H.map((d) => [d.t.toFixed(1), d.hrr.toFixed(3), d.layer.toFixed(2), Math.round(d.peak), d.burning, Math.round(d.water)].join(',')).join(
                '\n',
              ),
          ],
          { type: 'text/csv' },
        ),
      );
      a.download = 'fire-report.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
    box.append(det, csv);
  }
}
