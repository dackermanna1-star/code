// Speaking and hearing. Every provider takes the same queue of lines and reports when each one starts and ends, so faces,
// subtitles and gestures always follow the sound, whichever voice is in use.
export const PACE = { warm: 1, bright: 1.08, amused: 1.02, dry: .98, flat: .93, tired: .86, nervous: 1.12, soft: .88, hurt: .88, bitter: .96, cold: .92, sharp: 1.10, angry: 1.14, pleading: 1, tender: .84 };
const wait = ms => new Promise(r => setTimeout(r, ms));
export const say = t => t.replace(/[“”"]/g, '').replace(/…/g, '...').replace(/[*_]/g, '').replace(/\bf6\b/g, 'F six');
export function estimate(l, cps = 15.2) { const t = l.say, p = (t.match(/[.!?](\s|$)/g) || []).length * .30 + (t.match(/[,;:—]/g) || []).length * .16; return Math.max(.45, t.length / (cps * (PACE[l.tone] || 1)) + p) * 1000; }

/** Timed silence: subtitles and faces only. Also the base for the sound-making providers below. */
export class Voice {
  constructor() { this.q = []; this.now = null; this.token = 0; this.onStart = this.onEnd = this.onIdle = () => {}; this.kind = 'text'; this.label = 'Subtitles only'; this.cps = 14; this.rate = 1; }
  get busy() { return !!(this.now || this.next) || this.q.length > 0; }
  push(...lines) { this.q.push(...lines); lines.forEach(l => this.prepare?.(l)); if (!this.running) this.run(); }
  /** Stop talking now; unspoken lines are dropped. Returns the line that was cut into, if any. */
  cut() { this.token++; this.q = []; const n = this.now; this.now = this.next = null; this.running = false; this.hush?.(); if (n) this.onEnd(n, false); return n; }
  async run() {
    const k = ++this.token; this.running = true; while (this.q.length && k === this.token) { const l = this.next = this.q.shift(); const g = l.gap ?? (l.cut ? 0 : .22 + Math.random() * .3); if (g > 0) { await this.sleep(g * 1000, k); } if (k !== this.token) return; this.next = null; if (!l.say) { this.onStart(l, 0); this.onEnd(l, true); continue; } this.now = l; const over = this.q[0]?.cut && !this.q[0].gap && this.overlaps ? 260 : 0; await this.utter(l, k, over); if (k !== this.token) return; this.now = null; this.onEnd(l, true); } if (k === this.token) { this.running = false; this.onIdle(); }
  }
  async sleep(ms, k) { const t = performance.now(); while (performance.now() - t < ms && k === this.token) { await wait(Math.min(50, ms)); while (this.held && k === this.token) await wait(80); } }
  async utter(l, k) { const d = estimate(l, this.cps); this.onStart(l, d); await this.sleep(d, k); }
  hold(v) { this.held = v; }
}

/** The browser's own speech. Quality depends on the machine. */
export class BrowserVoice extends Voice {
  constructor() { super(); this.kind = 'browser'; this.label = 'Browser voices'; this.cps = 14.5; this.picked = {}; this.list(); speechSynthesis.addEventListener?.('voiceschanged', () => this.list()); }
  static get ok() { return typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'; }
  list() { const v = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); this.all = v; const good = x => (/natural|neural|premium|enhanced|siri|online/i.test(x.name) ? 4 : 0) + (/google/i.test(x.name) ? 2 : 0) + (/GB|IE/i.test(x.lang) ? 1 : 0), male = /\b(?:male|daniel|arthur|oliver|george|ryan|thomas|james|alex|fred|guy|david|mark|aaron|evan|nathan|tom|rishi|brian|christopher|eric|andrew|connor|liam)\b/i, female = /female|serena|kate|samantha|karen|moira|sonia|libby|maisie|jenny|aria|zira|hazel|susan|tessa|fiona|martha|allison|ava|joanna|emma|michelle|natasha|clara/i, best = r => v.filter(x => r.test(x.name) && !(r === male && /female/i.test(x.name))).sort((a, b) => good(b) - good(a))[0]; this.picked = { adrian: best(male) || v[0], lauren: best(female) || v[1] || v[0] }; }
  get available() { return this.all?.length > 0; }
  utter(l, k) { return new Promise(res => { const u = new SpeechSynthesisUtterance(say(l.say)), v = this.picked[l.who]; if (v) { u.voice = v; u.lang = v.lang; } const same = this.picked.adrian === this.picked.lauren; u.rate = (PACE[l.tone] || 1) * this.rate; u.pitch = (l.who === 'adrian' ? (same ? .7 : .92) : (same ? 1.25 : 1.04)) + (/bright|sharp|angry|pleading/.test(l.tone) ? .06 : /tired|flat|cold/.test(l.tone) ? -.06 : 0); u.volume = this.vol ?? 1; const d = estimate(l, this.cps); let begun = false, done = false; const end = () => { if (!done) { done = true; clearTimeout(g); res(); } }, g = setTimeout(end, d * 2.6 + 3000); u.onstart = () => { if (k === this.token && !begun) { begun = true; this.t0 = performance.now(); this.onStart(l, d); } }; u.onend = () => { if (begun && l.say.length > 12) { const c = l.say.length / ((performance.now() - this.t0) / 1000) / (PACE[l.tone] || 1); if (c > 6 && c < 30) this.cps += (c * 1.12 - this.cps) * .25; } end(); }; u.onerror = () => { if (!begun && k === this.token) { begun = true; this.onStart(l, d); setTimeout(end, d); } else end(); }; speechSynthesis.speak(u); setTimeout(() => { if (!begun && k === this.token) { begun = true; this.onStart(l, d); } }, 900); }); }
  hush() { speechSynthesis.cancel(); } hold(v) { super.hold(v); v ? speechSynthesis.pause() : speechSynthesis.resume(); }
}

/** Neural voices from the local server, placed in the room and driving the mouth from their own loudness. */
export class ServerVoice extends Voice {
  constructor(audio, where) { super(); this.kind = 'server'; this.label = 'Neural voices'; this.audio = audio; this.where = where; this.overlaps = true; this.cps = 15; }
  static async probe() { try { const r = await fetch('api/status'); return r.ok ? await r.json() : null; } catch { return null; } }
  prepare(l) { if (l.say) l.buf ||= fetch('api/voice', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ who: l.who, text: say(l.say), speed: (PACE[l.tone] || 1) * this.rate }) }).then(r => { if (!r.ok) throw new Error('voice'); return r.arrayBuffer(); }).then(b => this.audio.c.decodeAudioData(b)).catch(() => null); }
  async utter(l, k, over) { this.prepare(l); const b = await l.buf; if (k !== this.token) return; if (!b) return super.utter(l, k); const c = this.audio.c, s = c.createBufferSource(), a = c.createAnalyser(), g = c.createGain(), p = this.audio.at(0, 0, 1.55, 1.6), q = this.where(l.who); p.positionX.value = q.x; p.positionY.value = q.y; p.positionZ.value = q.z; g.gain.value = /angry|sharp/.test(l.tone) ? 1.9 : /soft|tender|tired/.test(l.tone) ? 1.15 : 1.5; a.fftSize = 512; s.buffer = b; s.connect(a).connect(g).connect(p); s.start(); this.live = [...(this.live || []).slice(-2), { s, g }]; this.meter = { a, who: l.who, d: new Float32Array(512) }; this.onStart(l, b.duration * 1000); await this.sleep(Math.max(200, b.duration * 1000 - over), k); }
  level() { const m = this.meter; if (!m || !this.now) return null; m.a.getFloatTimeDomainData(m.d); let e = 0; for (const x of m.d) e += x * x; return { who: m.who, v: Math.min(1.25, Math.sqrt(e / 512) * 9) }; }
  hush() { const t = this.audio.c?.currentTime ?? 0; for (const x of this.live || []) { x.g.gain.setTargetAtTime(0, t, .03); setTimeout(() => { try { x.s.stop(); } catch { /* already over */ } }, 200); } this.live = []; } hold(v) { super.hold(v); this.audio.suspend(v); }
}

/** Claude's voices, when the game is opened as an artifact. One reading at a time, so lines join a single reading. */
export class ClaudeVoice extends Voice {
  constructor(tts) {
    super(); this.kind = 'claude'; this.label = 'Claude voices'; this.t = tts; this.cps = 15; this.cast = { adrian: 'rounded', lauren: 'airy' }; this.list_ = []; this.n = 0; this.ms = 0;
    tts.onLine?.(({ id }) => this.at(id)); tts.onPosition?.(({ ms }) => { this.ms = ms; });
    tts.onState?.(({ state, reason }) => { this.state = state; if (state === 'idle' && reason === 'viewer_stopped') this.onStopped?.(); });
  }
  push(...lines) {
    for (const l of lines) { l.vid = 'l' + (++this.n); this.list_.push(l); } const talk = lines.filter(l => l.say); if (!talk.length) { if (!this.now && !this.pending) this.flush(); return; }
    let gap = 0; const out = []; for (const l of lines) { const g = l.gap ?? (l.cut ? 0 : .25); gap += g; if (!l.say) { gap += .3; continue; } out.push({ text: say(l.say).slice(0, 1900), voice: this.cast[l.who], rate: Math.min(1.5, Math.max(.7, (PACE[l.tone] || 1) * this.rate)), language: 'en', gapBeforeMs: Math.min(2000, Math.round(gap * 1000)), id: l.vid }); gap = 0; }
    const k = this.token; this.pending = (this.pending || 0) + 1; const last = talk.at(-1); this.t.add(out).then(() => this.done(last, k), e => this.fail(e, k, talk)).finally(() => { this.pending--; });
    clearTimeout(this.watch); this.watch = setTimeout(() => { if (k === this.token && this.pending && this.heard !== k) this.fail({ code: 'timeout' }, k, talk); }, 12000);
  }
  at(id) { this.heard = this.token; const i = this.list_.findIndex(l => l.vid === id); if (i < 0) return; if (this.now) this.close(); for (const l of this.list_.splice(0, i)) if (!l.say) { this.onStart(l, 0); this.onEnd(l, true); } const l = this.list_.shift(); this.now = l; this.ms = 0; this.t0 = performance.now(); this.onStart(l, estimate(l, this.cps * this.rate)); }
  close() { const l = this.now; if (!l) return; this.now = null; const s = Math.max(this.ms, performance.now() - this.t0 - 250) / 1000, c = l.say.length / s / (PACE[l.tone] || 1); if (l.say.length > 16 && c > 7 && c < 28) this.cps += (c * 1.1 - this.cps) * .25; this.onEnd(l, true); }
  done(last, k) { if (k !== this.token) return; if (this.now === last) this.close(); this.flush(); if (!this.list_.length && !this.now) this.onIdle(); }
  flush() { while (this.list_.length && !this.list_[0].say) { const l = this.list_.shift(); this.onStart(l, 0); this.onEnd(l, true); } if (!this.list_.length && !this.now && !this.pending) this.onIdle(); }
  fail(e, k, talk) { if (k !== this.token) return; this.token++; clearTimeout(this.watch); const rest = this.list_.filter(l => l !== this.now); this.list_ = []; if (this.now) { const n = this.now; this.now = null; this.onEnd(n, true); } this.onFail?.(e?.code || 'error', rest.length ? rest : []); }
  get busy() { return !!this.now || this.list_.length > 0; }
  cut() { this.token++; this.list_ = []; clearTimeout(this.watch); const n = this.now; this.now = null; try { this.t.stop(); } catch { /* nothing playing */ } if (n) this.onEnd(n, false); return n; }
  hold(v) { try { v ? this.t.pause?.() : this.t.resume?.(); } catch { /* nothing playing */ } }
}

/** Your own voice: Claude dictation in the artifact, the browser's recogniser elsewhere. */
export class Ear {
  constructor(d) { this.d = d; const R = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition; this.R = R; this.on = false; this.onText = this.onDone = this.onFail = () => {}; if (d) { d.onPartial?.(x => this.onText(typeof x === 'string' ? x : x?.text ?? '')); d.onFinal?.(x => { this.final = [this.final, typeof x === 'string' ? x : x?.text ?? ''].filter(Boolean).join(' '); this.onText(this.final); }); d.onState?.(s => { const st = s?.state ?? s; if (st === 'idle' && this.on) this.finish(); }); } }
  get ok() { return !!(this.d || this.R); }
  start() { if (this.on || !this.ok) return; this.on = true; this.final = ''; if (this.d) { Promise.resolve(this.d.start()).catch(e => { this.on = false; this.onFail(e?.code || 'error'); }); return; } const r = this.r = new this.R(); r.lang = navigator.language?.startsWith('en') ? navigator.language : 'en-GB'; r.interimResults = true; r.continuous = true; r.onresult = e => { this.final = [...e.results].map(x => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim(); this.onText(this.final); }; r.onend = () => this.finish(); r.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') this.onFail(e.error); }; try { r.start(); } catch { this.on = false; } }
  stop() { if (!this.on) return; if (this.d) { Promise.resolve(this.d.stop?.()).catch(() => {}); setTimeout(() => this.finish(), 700); } else this.r?.stop(); }
  finish() { if (!this.on) return; this.on = false; this.onDone(this.final || ''); }
}
