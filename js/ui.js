// Title, pause menu, keyboard, mouse and touch.
const $ = id => document.getElementById(id);
const KEYS = [['W A S D', 'walk'], ['Mouse', 'look'], ['Shift', 'hurry'], ['C', 'crouch'], ['F', 'flashlight'], ['T', 'torch'], ['Q', 'swap light'], ['Esc', 'menu']];
export class UI {
  constructor(g) {
    this.g = g; this.touch = matchMedia('(pointer: coarse)').matches; $('keys').innerHTML = (this.touch ? [['Left thumb', 'walk'], ['Right thumb', 'look'], ['Buttons', 'torch, flashlight, menu']] : KEYS).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    $('enter').onclick = () => this.enter(); $('resume').onclick = () => this.enter(); addEventListener('keydown', e => this.key(e, true)); addEventListener('keyup', e => this.key(e, false)); addEventListener('blur', () => g.player.keys.clear());
    document.addEventListener('pointerlockchange', () => { const on = !!document.pointerLockElement; if (on) this.locked = true; else if (this.locked) { this.locked = false; if (g.playing) this.pause(); } });
    document.addEventListener('mousemove', e => { if (document.pointerLockElement || this.drag) { if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) g.player.look(e.movementX, e.movementY); } });
    $('credits').addEventListener('toggle', () => this.credits(), { once: true });
    addEventListener('mouseup', () => this.drag = false); this.menu(); this.pads();
  }
  bindCanvas(c) { c.addEventListener('mousedown', () => { if (!this.g.playing) return; if (!document.pointerLockElement) { this.drag = true; this.lock(); } }); }
  lock() { if (this.touch) return; try { const p = this.g.canvas.requestPointerLock({ unadjustedMovement: true }); p?.catch?.(() => { try { this.g.canvas.requestPointerLock()?.catch?.(() => this.nolock()); } catch { this.nolock(); } }); } catch { this.nolock(); } }
  nolock() { if (!this.told) { this.told = true; this.hint('Hold the mouse button and drag to look around', 6000); } }
  progress(p) { $('bar').style.transform = `scaleX(${Math.min(1, p)})`; $('enterText').textContent = p < .86 ? 'Gathering leaves and bark' : 'Growing the forest'; }
  ready() { const b = $('enter'); b.disabled = false; $('enterText').textContent = 'Walk in'; }
  fail(t) { $('title').style.visibility = 'visible'; document.body.classList.remove('in', 'open'); $('note').textContent = t; $('enterText').textContent = 'Cannot open the forest'; $('enter').disabled = true; $('bar').style.display = 'none'; }
  busy(b) { this.hint(b ? 'Changing graphics quality' : 'Done', b ? 60000 : 1200); }
  enter() { const g = this.g; document.body.classList.add('in'); document.body.classList.remove('open'); $('menu').hidden = true; g.playing = true; this.lock(); g.audio.start().catch(e => console.warn('audio', e)); g.audio.pause?.(false); if (this.touch) $('pad').hidden = false; if (!this.first) { this.first = true; if (!this.touch) setTimeout(() => this.hint('F for the flashlight, T for the torch. It gets very dark.', 6000), 3500); } $('enter').blur(); }
  pause() { const g = this.g; g.playing = false; g.player.keys.clear(); document.body.classList.add('open'); $('menu').hidden = false; $('hour').value = g.atm.hour; this.showHour(); g.audio.pause?.(true); $('pad').hidden = true; if (document.pointerLockElement) document.exitPointerLock(); }
  key(e, down) {
    const g = this.g; if (e.target.matches?.('input,select') && e.code !== 'Escape') return; if (!g.playing) { if (down && e.code === 'Escape' && !$('menu').hidden && !e.repeat) this.enter(); return; } if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (!down) { g.player.keys.delete(e.code); return; } if (e.metaKey || e.repeat) return; g.player.keys.add(e.code);
    if (e.code === 'KeyF') g.lampKey('flashlight'); else if (e.code === 'KeyT') g.lampKey('torch'); else if (e.code === 'KeyQ') g.lampKey(g.lamps.sel === 'torch' ? 'flashlight' : 'torch'); else if (e.code === 'Escape' || e.code === 'KeyM' || e.code === 'Tab') this.pause();
  }
  /** The sound licences ask for names, so they are one click away. */
  async credits() { const ul = $('credits').querySelector('ul'); try { const t = (await Promise.all(['animals', 'audio'].map(async d => (await fetch(`assets/${d}/CREDITS.md`)).text()))).map(x => x.split(/^# Butterflies/m)[0]); for (const b of t.flatMap(x => x.split(/^## /m).slice(1))) { const g = k => (b.match(new RegExp('^- ' + k + ': (.+)$', 'm')) || [])[1] || '', li = document.createElement('li'), a = document.createElement('a'), u = g('Source'); a.textContent = b.split('\n')[0]; if (/^https:\/\//.test(u)) { a.href = u; a.target = '_blank'; a.rel = 'noopener'; } li.append(a, ' ' + [g('Author'), g('Licence').replace(/ \(http.*/, '')].filter(Boolean).join(', ')); ul.append(li); } const li = document.createElement('li'); li.textContent = 'Butterfly and moth wings: Yale Peabody Museum, Division of Entomology, CC0 1.0'; ul.prepend(li); } catch { ul.textContent = 'The lists are in assets/animals/CREDITS.md and assets/audio/CREDITS.md.'; } }
  hint(t, ms = 1400) { const h = $('hint'); h.textContent = t; h.classList.add('on'); clearTimeout(this.ht); this.ht = setTimeout(() => h.classList.remove('on'), ms); }
  stats(t) { $('stats').textContent = t; }
  showHour() { const h = this.g.atm.hour, m = Math.floor(h % 1 * 60); $('hourOut').textContent = `${Math.floor(h)}:${String(m).padStart(2, '0')}`; }
  menu() {
    const g = this.g, a = g.atm, s = g.set, on = (id, v, f) => { const e = $(id); e[e.type === 'checkbox' ? 'checked' : 'value'] = v; e.addEventListener('input', () => f(e.type === 'checkbox' ? e.checked : e.type === 'range' ? +e.value : e.value)); };
    on('hour', a.hour, v => { a.hour = v; g.snap = true; this.showHour(); }); on('day', String(a.dayMinutes), v => a.dayMinutes = +v); on('weather', 'auto', v => a.set(v)); on('volume', s.volume, v => { g.save('volume', v); g.audio.setVolume(v); }); on('bright', s.bright, v => g.save('bright', v)); on('sens', s.sens, v => { g.save('sens', v); g.player.sens = v; }); on('fov', s.fov, v => g.save('fov', v)); on('quality', s.quality, v => g.changeQuality(v)); on('fps', String(s.fps), v => g.save('fps', +v)); on('showstats', s.stats, v => { g.save('stats', v); if (!v) this.stats(''); }); this.showHour();
  }
  pads() {
    const g = this.g, st = $('stick'), nub = st.firstElementChild; let id = null, look = null; const mv = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } g.player.touch = [x, y]; nub.style.transform = `translate(${x * 36}px,${y * 36}px)`; }; const up = () => { id = null; g.player.touch = [0, 0]; nub.style.transform = ''; };
    st.addEventListener('pointerdown', e => { id = e.pointerId; st.setPointerCapture(id); mv(e); }); st.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && g.playing && e.target === g.canvas) look = { id: e.pointerId, x: e.clientX, y: e.clientY }; }); addEventListener('pointermove', e => { if (look && e.pointerId === look.id) { g.player.look((e.clientX - look.x) * 2.4, (e.clientY - look.y) * 2.4); look.x = e.clientX; look.y = e.clientY; } }); addEventListener('pointerup', e => { if (look && e.pointerId === look.id) look = null; });
    document.querySelectorAll('.tb button').forEach(b => b.onclick = () => b.dataset.k === 'menu' ? this.pause() : g.lampKey(b.dataset.k));
  }
}
