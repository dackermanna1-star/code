import { NLU, loadVectors } from './engine/nlu.js';
import { parseScript } from './engine/script.js';
import { Director, ENDINGS } from './engine/director.js';
import { Stage } from './world/stage.js';
import { Audio } from './audio/audio.js';
import { LETTERS, NOTICE } from './content/letters.js';

const $ = s => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(`signoff.${k}`)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(`signoff.${k}`, JSON.stringify(v)); } catch { /* private window */ } } };
const NAMES = { nell: 'Nell', dez: 'Dez', ottoline: 'Ottoline', pruitt: 'Voice', maud: 'Caller', you: 'You' };
const TOUCHED = { letters: 'reads one of the letters', tape: 'picks up the tape marked “for after”', piano: 'touches the piano', switch: 'flips the red switch', phone: 'picks up the phone', turntable: 'changes the record', photo: 'looks at the photographs', window: 'looks out at the harbour', heater: 'kicks the heater', kettle: 'makes a cup of tea', board: 'rests a hand on the old board', nell: 'puts a hand on Nell’s arm', dez: 'puts a hand on Dez’s arm', couch: 'sits down', door: 'goes to the door' };
const params = new URLSearchParams(location.search), fast = +(params.get('speed') || 1);

const audio = new Audio();
let director = null, running = false, paused = false, letterN = 0;
const ui = {
  subtitle(who, text, dur, mood) {
    const box = $('#subs'); [...box.children].forEach(c => c.classList.add('old')); while (box.children.length > 1) box.firstChild.remove(); if (!opts.sub) return;
    const d = el('div', `sub ${who}${mood === 'whisper' ? ' whisper' : ''}`); d.append(el('b', '', NAMES[who]), el('span', '', text)); d.dataset.who = who; box.append(d); setTimeout(() => d.remove(), (dur + 1.1) * 1000 / fast);
  },
  cutSubtitle(who) { const l = [...$('#subs').children].filter(c => c.dataset.who === who).pop(); if (l) { l.classList.add('cut'); setTimeout(() => l.remove(), 900); } },
  air(on) { document.body.classList.toggle('onair', on); $('#air').hidden = !on; },
};
const opts = Object.assign({ sub: true, big: false, mute: false, smooth: false, low: false, turn: true }, store.get('opts', {}));
let stage;
try { stage = new Stage($('#view'), audio, ui); } catch (e) { $('#title p').textContent = 'This game needs WebGL, and this browser has it turned off. Try another browser, or switch on hardware acceleration.'; $('#go').hidden = $('#load').hidden = true; throw e; }
function applyOpts() { document.body.classList.toggle('big', opts.big); stage.smooth = opts.smooth; stage.assist = opts.turn; audio.setMuted(opts.mute); stage.quality = opts.low ? .8 : 1.75; stage.r.shadowMap.enabled = !opts.low; stage.scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); stage.resize(); store.set('opts', opts); }
for (const k of ['sub', 'big', 'mute', 'smooth', 'low', 'turn']) { const i = $(`#o-${k}`); i.checked = opts[k]; i.onchange = () => { opts[k] = i.checked; applyOpts(); }; }
applyOpts();

// ---- loading ----
const text = async p => { const r = await fetch(p); if (!r.ok) throw new Error(p); return r.text(); }, buffer = async p => { const r = await fetch(p); if (!r.ok) throw new Error(p); return r.arrayBuffer(); };
let nlu, blocks;
(async () => {
  const [beats, mix, vec] = await Promise.all([text('src/content/beats.txt'), text('src/content/mixins.txt'), loadVectors(buffer, text).catch(() => null)]);
  blocks = parseScript(beats, mix); nlu = new NLU(vec);
  try { await audio.load(JSON.parse(await text('assets/voice/index.json')), p => { $('#load i').style.width = `${p * 100}%`; $('#start').textContent = `Loading the voices, ${Math.round(p * 100)}%`; }); } catch { $('#title small').textContent = 'The voice recordings could not be loaded, so tonight is in subtitles. Everything else works.'; }
  $('#load').hidden = true; $('#start').disabled = false; $('#start').textContent = 'Go up the stairs'; document.body.dataset.ready = '1';
})().catch(e => { $('#start').textContent = 'Could not load'; $('#title small').textContent = `Something is missing: ${e.message}. Reload the page to try again.`; });
$('#name').value = store.get('name', '');

// ---- starting and ending ----
const clean = s => { const n = s.trim().replace(/[^\p{L}\p{M}' -]/gu, '').slice(0, 20); return n ? n[0].toUpperCase() + n.slice(1) : ''; };
$('#go').onsubmit = async e => {
  e.preventDefault(); if ($('#start').disabled || running) return; const name = clean($('#name').value); store.set('name', name); audio.start(); audio.setMuted(opts.mute); $('#start').disabled = true;
  await audio.prepareName(name).catch(() => {}); $('#title').hidden = true; $('#say').hidden = $('#bar').hidden = false; begin(name);
};
function begin(name) {
  stage.cine = false; stage.cam.fov = innerWidth < innerHeight ? 74 : 58; stage.cam.updateProjectionMatrix();
  director = new Director({ blocks, nlu, stage, playerName: name, seen: store.get('seen', {}), onEnd: finish }); stage.state = director.state; running = true; window.__game = { director, stage, audio };
  hint('Drag to look around. Arrow keys, or a click on the floor, to walk.', 9); setTimeout(() => running && hint('To speak, just start typing.', 8), 11000 / fast); if (matchMedia('(pointer:fine)').matches) $('#words').focus({ preventScroll: true });
}
let hintT; function hint(t, s) { $('#hint').textContent = t; $('#hint').hidden = false; clearTimeout(hintT); hintT = setTimeout(() => { $('#hint').hidden = true; }, s * 1000 / fast); }
function finish(r) {
  running = false; const seen = store.get('seen', {}); for (const b of r.played) seen[b] = (seen[b] || 0) + 1; store.set('seen', seen); const got = store.get('ends', {}); got[r.id] = 1; store.set('ends', got);
  $('#say').hidden = $('#bar').hidden = $('#hint').hidden = true; $('#fade').style.opacity = 1;
  setTimeout(() => {
    $('#end h2').textContent = r.title; $('#blurb').textContent = r.blurb; const heard = Object.keys(ENDINGS).filter(k => got[k]); $('#marks').replaceChildren(el('li', '', `${heard.length} of ${Object.keys(ENDINGS).length} endings heard:`), ...heard.map(k => el('li', 'got', ENDINGS[k][0])));
    $('#log').replaceChildren(...r.log.map(l => { const d = el('div', `${l.who === 'you' ? 'you' : ''}${l.air ? ' live' : ''}${l.action ? ' act' : ''}`); d.append(el('time', '', clockText(l.clock)), el('b', '', l.who === 'you' ? director.state.playerName || 'You' : NAMES[l.who]), el('p', '', l.action ? TOUCHED[l.action] : l.text + (l.cut ? ' —' : ''))); return d; })); $('#end').hidden = false; $('#replay').focus();
  }, 2600 / fast);
}
const clockText = m => { const x = Math.floor(m); return `${x >= 60 ? 1 : 12}:${String(x % 60).padStart(2, '0')}`; };
$('#replay').onclick = $('#again').onclick = () => location.reload();
$('#copy').onclick = async () => { const s = `Sign-Off: ${$('#end h2').textContent}\n\n` + director.state.log.map(l => `${clockText(l.clock)}${l.air ? ' (on air)' : ''}  ${(l.who === 'you' ? director.state.playerName || 'You' : NAMES[l.who]).toUpperCase()}: ${l.action ? `[${TOUCHED[l.action]}]` : l.text + (l.cut ? ' --' : '')}`).join('\n'); try { await navigator.clipboard.writeText(s); $('#copy').textContent = 'Copied'; } catch { getSelection().selectAllChildren($('#log')); $('#copy').textContent = 'Selected. Copy it now'; } };

// ---- speaking ----
const words = $('#words'); let typeT; if (innerWidth < 600) words.placeholder = 'Say anything';
words.oninput = () => { if (!director) return; const on = !!words.value.trim(); director.setTyping(on); stage.typing = on; audio.sfx('type', [stage.player.pos.x, 1.2, stage.player.pos.z]); clearTimeout(typeT); typeT = setTimeout(() => { stage.typing = false; director?.setTyping(false); }, 4500); };
$('#say').onsubmit = e => {
  e.preventDefault(); const t = words.value.trim(); if (!t || !running || paused) return; words.value = ''; stage.typing = false; clearTimeout(typeT); director.facing = stage.facing(); audio.sfx('send', [stage.player.pos.x, 1.2, stage.player.pos.z]);
  const s = $('#said'); s.textContent = t; s.classList.remove('up'); void s.offsetWidth; s.classList.add('up'); director.hear(t); if (!matchMedia('(pointer:fine)').matches) words.blur();
};

// ---- sheets ----
let lastFocus; const open = id => { lastFocus = document.activeElement; $(id).hidden = false; $(`${id} [data-close]`).focus(); paused = id === '#options'; if (paused) audio.ctx?.suspend(); }; const close = () => { for (const s of ['#letter', '#options']) $(s).hidden = true; if (paused) audio.ctx?.resume(); paused = false; words.focus({ preventScroll: true }); void lastFocus; };
document.querySelectorAll('[data-close]').forEach(b => { b.onclick = close; }); $('#b-set').onclick = () => open('#options');

// ---- hands ----
const view = $('#view'); let drag = null; const ndc = e => [e.clientX / view.clientWidth * 2 - 1, 1 - e.clientY / view.clientHeight * 2];
view.onpointerdown = e => { if (!running) return; drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0, id: e.pointerId }; view.setPointerCapture(e.pointerId); };
view.onpointermove = e => {
  if (!running) return; if (drag) { const k = 2.5 / Math.max(500, view.clientHeight) * (stage.cam.fov / 58); const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy)); if (drag.moved > 6) { stage.turn(-dx * k, -dy * k); $('#tip').hidden = true; } return; }
  tip(e);
};
function tip(e) { const h = stage.hit(...ndc(e)), t = $('#tip'); if (h && h.dist < 6) { t.textContent = h.text; t.hidden = false; t.style.left = `${Math.max(80, Math.min(innerWidth - 80, e.clientX))}px`; t.style.top = `${Math.max(60, e.clientY)}px`; view.style.cursor = 'pointer'; } else { t.hidden = true; view.style.cursor = 'grab'; } }
view.onpointerup = e => { const d = drag; drag = null; if (!running || !d || d.moved > 6) return; $('#tip').hidden = true; const h = stage.hit(...ndc(e)); if (h) return use(h); const p = stage.floorAt(...ndc(e)); if (p) stage.walkTo(p); };
view.onpointercancel = () => { drag = null; };
function use(h) {
  const go = () => { pending = null; if (h.id === 'letters') { const i = letterN++ % LETTERS.length; $('#letter pre').textContent = LETTERS[i].text; $('#letter em').textContent = NOTICE[Math.min(letterN - 1, 4)] || ''; $('#letter em').hidden = !NOTICE[Math.min(letterN - 1, 4)]; open('#letter'); audio.sfx('paper', [-2.5, .8, -1.3]); } if (h.id === 'piano') audio.sfx('piano', [2.75, 1, 3.1]); if (h.id === 'kettle') audio.sfx('pour', [-4.2, 1, -.9]); if (h.id === 'heater') audio.sfx('clunk', [-3.9, .4, -2.7]); if (h.id === 'photo') hint(h.text, 5); if (h.id === 'couch') stage.sit(); if (h.id === 'turntable') { const wants = director.cmd?.on; director.touch('turntable'); stage.action('music', null, [stage.wantRec]); void wants; return; } if (h.id === 'letters' && !running) return; director.touch(h.id); };
  const reach = ['nell', 'dez'].includes(h.id) ? 1.35 : 1.9; if (h.dist <= reach) return go(); const a = stage.actors[h.id], p = a ? a.pos.clone() : h.point.clone().setY(0); if (a) { const v = stage.player.pos.clone().sub(p).setLength(.8); p.add(v); } stage.walkTo(p); pending = { t: 0, go, p, reach };
}
let pending = null;
addEventListener('keydown', e => {
  if (!running) return; if (e.key === 'Escape') { if (!$('#letter').hidden || !$('#options').hidden) close(); else open('#options'); return; } if (paused || !$('#letter').hidden) return;
  if (e.key.startsWith('Arrow')) { if (document.activeElement === words && words.value && /Left|Right/.test(e.key)) return; stage.keys[e.key] = true; pending = null; e.preventDefault(); return; }
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && document.activeElement !== words) words.focus({ preventScroll: true });
});
addEventListener('keyup', e => { delete stage.keys[e.key]; }); addEventListener('blur', () => { stage.keys = {}; }); addEventListener('resize', () => stage.resize());
document.addEventListener('visibilitychange', () => { if (document.hidden) { stage.keys = {}; audio.ctx?.suspend(); } else if (!paused) audio.ctx?.resume(); });

// ---- the loop ----
stage.cine = true; let last = performance.now(), slow = 0;
function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(.1, (now - last) / 1000); last = now; if (paused || document.hidden) return; dt *= fast;
  if (!running && !director) { const a = now / 1000 * .05; stage.cam.position.set(-1.9 + Math.sin(a) * .5, 1.62, 2.15); stage.cam.lookAt(.35, 1.22, -1.8); stage.cam.fov = innerWidth < innerHeight ? 74 : 46; stage.cam.updateProjectionMatrix(); }
  if (running) { director.facing = stage.facing(); for (let k = dt; k > 0; k -= .05) director.update(Math.min(k, .05)); if (pending) { pending.t += dt; const d = stage.player.pos.distanceTo(pending.p); if (d < pending.reach || !stage.auto?.length) { if (d < pending.reach + .8) pending.go(); pending = null; } else if (pending.t > 9) pending = null; } }
  stage.update(dt, director?.state.clock ?? 22);
  if (dt > .055 * fast) slow++; else slow = Math.max(0, slow - .3); if (slow > 90 && stage.quality > 1 && !opts.low) { stage.quality = 1; stage.resize(); slow = 0; }
}
requestAnimationFrame(frame); window.__stage = stage;
