const $ = id => document.getElementById(id), fmt = (x, d = 0) => x.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
const store = { get(k, d) { try { const v = localStorage.getItem('chx.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('chx.' + k, JSON.stringify(v)); } catch { } } };
export { store };

const IMPACT = [
  ['distance', 'Impact distance', 25, 150, 1, v => `${v} km`], ['approach', 'Time until impact', 15, 240, 5, v => `${v} s`], ['diameter', 'Asteroid diameter', 10, 15, .5, v => `${fmt(v, 1)} km`], ['velocity', 'Entry speed', 12, 40, 1, v => `${v} km/s`], ['angle', 'Entry angle', 20, 75, 1, v => `${v}°`]];
const COMFORT = [['volume', 'Volume', 0, 1, .01, v => `${Math.round(v * 100)}%`], ['sens', 'Look speed', .3, 2.5, .05, v => `${fmt(v, 2)}×`], ['shake', 'Camera shake', 0, 1, .05, v => `${Math.round(v * 100)}%`]];
const KEYS = [['Enter', 'Begin the impact'], ['P', 'Pause, and look around the frozen moment'], [', .', 'Slower, faster'], ['R', 'Back to the calm forest'], ['F', 'Fly. Space and C go up and down'], ['Scroll', 'Zoom'], ['Arrows', 'Look without the mouse'], ['O', 'Settings'], ['H', 'Hide everything but the picture'], ['M', 'Mute']];
const CAPS = {
  approach: ['The birds have stopped. Nothing has been heard yet, and nothing will be: it is moving about {mach} times faster than sound.'],
  flash: ['The light arrives first. At this distance the fireball ignites leaves and grass within seconds.'],
  seismic: ['The ground wave travels through rock at several kilometres per second, well ahead of the sound.'],
  blast: ['The air blast. Pressure and wind flatten the forest away from ground zero.'],
  ejecta: ['Rock thrown out of the crater falls back, glowing, over a wide area.'],
  aftermath: ['Dust and soot close the sky. At global scale it stayed dark for months.'],
};

export class UI {
  constructor(app) {
    this.app = app; this.phase = ''; this.lastTele = 0; const A = app, sim = A.sim;
    const field = (host, [k, label, min, max, step, f], obj, cb) => { const d = document.createElement('div'); d.className = 'fld'; const l = document.createElement('label'), o = document.createElement('output'), i = document.createElement('input'); l.textContent = label; l.htmlFor = i.id = 'f-' + k; i.type = 'range'; Object.assign(i, { min, max, step }); i.value = obj[k]; const show = () => { o.textContent = f(+i.value); i.style.setProperty('--p', `${(i.value - min) / (max - min) * 100}%`); }; i.oninput = () => { obj[k] = +i.value; show(); cb(k); }; show(); d.append(l, o, i); $(host).append(d); return () => { i.value = obj[k]; show(); }; };
    this.sync = IMPACT.map(f => field('f-imp', f, sim.p, () => { store.set('impact', sim.p); if (sim.running) A.reconfigure(); else sim.configure(); this.derived(); this.ticks(); }));
    COMFORT.forEach(f => field('f-com', f, A.comfort, k => { store.set('comfort', A.comfort); A.applyComfort(k); }));
    $('keylist').innerHTML = KEYS.map(([k, t]) => `<li><b>${k}</b><span>${t}</span></li>`).join('');
    $('b-go').onclick = () => A.begin(); $('b-pause').onclick = () => A.pause(); $('b-fly').onclick = () => A.player.toggleFly(); $('b-mute').onclick = () => this.mute(); $('b-set').onclick = () => this.panel(); $('b-close').onclick = () => this.panel(false); $('b-rate').onchange = e => A.rate(+e.target.value);
    const sc = $('scrub'); sc.oninput = () => A.seek(+sc.value); sc.onpointerdown = () => this.drag = true; addEventListener('pointerup', () => this.drag = false);
    $('s-tier').value = A.tier; $('s-tier').onchange = e => A.setTier(e.target.value, true); const ad = $('s-adapt'); ad.checked = store.get('adapt', true); ad.onchange = () => { store.set('adapt', ad.checked); A.adapt(ad.checked); }; const cap = $('s-cap'); cap.value = store.get('cap', 60); cap.onchange = () => { store.set('cap', +cap.value); A.cap = +cap.value; }; A.cap = +cap.value; $('s-perf').onchange = e => $('perf').hidden = !e.target.checked; const fl = $('s-flash'); fl.checked = A.soft = store.get('soft', false); fl.onchange = () => { A.soft = fl.checked; store.set('soft', fl.checked); };
    addEventListener('keydown', e => { if (!A.entered || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; const typing = /INPUT|SELECT/.test(e.target.tagName), c = e.code; if (typing && !['KeyP', 'KeyO', 'KeyH', 'KeyR', 'KeyM'].includes(c)) return; if (c === 'Enter' && e.target.tagName !== 'BUTTON') A.begin(); else if (c === 'KeyP') A.pause(); else if (c === 'KeyR') A.reset(); else if (c === 'KeyO') { A.player.release(); this.panel(); } else if (c === 'KeyH') this.hide(); else if (c === 'KeyM') this.mute(); else if (c === 'Comma' || c === 'Period') { const s = $('b-rate'), i = Math.min(s.options.length - 1, Math.max(0, s.selectedIndex + (c === 'Comma' ? -1 : 1))); s.selectedIndex = i; A.rate(+s.value); this.say(`Speed ${s.options[i].text}`, 1.6); } });
    this.live(true); this.derived(); this.ticks();
  }
  progress(p, label) { $('bar').style.width = `${Math.round(p * 100)}%`; if (label) $('load-label').textContent = label; }
  loaded(cb) { const b = $('enter'); b.disabled = false; $('load-label').textContent = 'Walk into the forest'; b.onclick = () => { $('start').classList.add('off'); setTimeout(() => $('start').hidden = true, 900); $('hud').hidden = false; this.layoutTicks(); b.blur(); cb(); this.hint(11); }; }
  fail(title, text) { $('start').hidden = false; $('start').classList.remove('off'); document.querySelector('#start h1').textContent = title; document.querySelector('#start p').textContent = text; $('enter').hidden = true; $('note').hidden = true; }
  hint(s) { const k = $('keys'); k.hidden = false; if (matchMedia('(pointer:coarse)').matches) k.textContent = 'Drag on the left to walk, on the right to look'; k.style.opacity = 1; clearTimeout(this.hT); this.hT = setTimeout(() => k.style.opacity = 0, s * 1000); }
  live(on) { $('dock').classList.toggle('live', on); }
  panel(on = $('panel').hidden) { $('panel').hidden = !on; $('b-set').setAttribute('aria-expanded', on); if (on) { this.app.player.release(); $('b-close').focus({ preventScroll: true }); } else this.app.canvas.focus({ preventScroll: true }); }
  mute() { const m = this.app.muted = !this.app.muted; $('b-mute').setAttribute('aria-pressed', m); this.app.audio.setVolume(m ? 0 : this.app.comfort.volume); }
  hide() { this.hidden = !this.hidden; $('hud').style.visibility = this.hidden ? 'hidden' : ''; }
  say(t, s = 6) { const c = $('cap'); c.textContent = t; c.classList.add('on'); clearTimeout(this.cT); this.cT = setTimeout(() => c.classList.remove('on'), s * 1000); }
  fly(on) { $('b-fly').setAttribute('aria-pressed', on); this.say(on ? 'Flying. Space rises, C sinks, Shift goes faster.' : 'Back on foot.', 3); }
  derived() { const s = this.app.sim, mt = s.energy / 4.184e15; $('derived').textContent = `Energy ${(s.energy / 10 ** Math.floor(Math.log10(s.energy))).toFixed(1)} × 10${String(Math.floor(Math.log10(s.energy))).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d])} joules, about ${fmt(mt / 1e6)} million megatons of TNT. The ground wave reaches you ${fmt(.29 * s.Tb, 0)} s after contact, the air blast after ${fmt(s.Tb, 0)} s, the ejecta after ${fmt(s.tE, 0)} s.`; }
  ticks() { const s = this.app.sim, a = -s.p.approach, b = s.end, r = $('scrub'); r.min = a; r.max = b; this.tk = [['Contact', 0], ['Ground wave', .29 * s.Tb, 1], ['Air blast', s.Tb], ['Ejecta', s.tE]]; $('ticks').innerHTML = this.tk.map(([n, t, m]) => `<span class="${m ? 'minor' : ''}" style="left:calc(8px + (100% - 16px)*${((t - a) / (b - a)).toFixed(4)})">${n}</span>`).join(''); this.tkEl = [...$('ticks').children]; this.layoutTicks(); }
  layoutTicks() { if ($('hud').hidden) return; let end = -1e9; for (const e of this.tkEl) { e.style.visibility = ''; const r = e.getBoundingClientRect(); if (r.left < end + 8) e.style.visibility = 'hidden'; else end = r.right; } }
  frame(sim, now, player, perf) {
    if (sim.phase !== this.phase) { this.phase = sim.phase; const c = CAPS[sim.phase]; if (c && !sim.paused) this.say(c[0].replace('{mach}', Math.round(sim.p.velocity / .343 / 5) * 5), sim.phase === 'blast' ? 5 : 7); $('b-go').textContent = sim.running ? 'Back to calm' : 'Begin impact'; }
    if (now - this.lastTele < 90) return; this.lastTele = now; const r = $('scrub'), run = sim.running; r.disabled = !run; $('b-pause').disabled = !run; $('b-pause').textContent = sim.paused ? 'Resume' : 'Pause'; const t = run ? sim.t : 0; $('clock').textContent = run ? `T ${t < 0 ? '−' : '+'} ${fmt(Math.abs(t), 1)} s` : 'Calm'; if (run && !this.drag) r.value = Math.min(sim.end, t); r.style.setProperty('--p', run ? `${(Math.min(sim.end, t) - r.min) / (r.max - r.min) * 100}%` : '0%'); this.tk.forEach((k, i) => this.tkEl[i].classList.toggle('past', run && t >= k[1]));
    const T = $('tele'); if (run && innerWidth < 900) $('keys').hidden = true; if (!run) { if (T.childElementCount) T.textContent = ''; } else { const rows = t < 0 ? [['Range', `${fmt(sim.range / 1000)} km`], ['Altitude', `${fmt(Math.max(0, sim.alt) / 1000)} km`], ['Speed', `${fmt(sim.p.velocity)} km/s`], ['Apparent size', `${fmt(sim.angular, 1)}°, ${fmt(sim.angular / .52, 0)}× the Moon`]] : [['Ground zero', `${fmt(Math.hypot(player.pos.x - sim.imp.x, player.pos.z - sim.imp.z) / 1000)} km away`], ['Crater', `${fmt(2 * sim.craterR * sim.v.crater / 1000)} km across`], ['Air blast', sim.age < 0 ? `in ${fmt(-sim.age, 1)} s` : 'has passed'], ['Daylight', `${fmt(100 * Math.max(.0, sim.v.sunK * (1 - sim.v.ashSky)))}%`]]; if (T.childElementCount !== rows.length * 2 || T.dataset.k !== rows[0][0]) { T.dataset.k = rows[0][0]; T.innerHTML = rows.map(x => `<dt>${x[0]}</dt><dd></dd>`).join(''); } rows.forEach((x, i) => { const d = T.children[i * 2 + 1]; if (d.textContent !== x[1]) d.textContent = x[1]; }); }
    if (!$('perf').hidden) $('perf').textContent = perf();
  }
}
