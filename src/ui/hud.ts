// What you need to know mid-fight and nothing else.
import { type Match } from '../sim/match.ts';
import { type Fighter, type FightEvent } from '../sim/fighter.ts';
import { type Hit, REGION_NAME } from '../sim/injury.ts';
import { MOVES } from '../sim/moves.ts';
import { sat } from '../core/math.ts';
import { keyName, type Keys } from '../game/input.ts';

const el = (cls: string, tag = 'div', html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
/** The state of a body in plain words, worst first. */
export function injuries(f: Fighter, max = 3): string[] {
  const h = (r: string) => f.hurt[r] ?? 0, out: [number, string][] = [], B = f.broken; if (B.jaw) out.push([99, 'Broken jaw']); if (B.nose) out.push([98, 'Broken nose']); if (B.ribs) out.push([97, 'Cracked ribs']); if (B.handL || B.handR) out.push([96, B.handL && B.handR ? 'Both hands broken' : (B.handL ? 'Left' : 'Right') + ' hand broken']);
  for (const [r, n] of [['eyeL', 'Left eye'], ['eyeR', 'Right eye']]) if (h(r) > 62) out.push([90, n + ' swollen shut']); else if (h(r) > 30) out.push([h(r) * .8, n + ' closing']); if (f.wounds.some(w => w.kind === 'cut' && w.region === 'mouth')) out.push([28, 'Split lip']); const cut = f.wounds.find(w => w.kind === 'cut' && /eye|fore|cheek|temple/.test(w.region)); if (cut) out.push([34 + 20 * cut.sev, `Cut ${REGION_NAME[cut.region] === 'forehead' ? 'forehead' : /eye/.test(cut.region) ? 'over the ' + REGION_NAME[cut.region] : REGION_NAME[cut.region]}`]);
  for (const [a, n] of [['L', 'Left'], ['R', 'Right']]) { const t = h('thigh' + a) + .8 * h('shin' + a); if (t > 34) out.push([t * .7, n + (t > 70 ? ' leg going' : ' leg sore')]); } if (!B.ribs && h('ribsL') + h('ribsR') + h('liver') > 48) out.push([40, 'Ribs bruised']); if (f.winded > .3) out.push([80, 'Winded']); if (f.bloodLoss > .5) out.push([60, 'Losing blood']); return out.sort((a, b) => b[0] - a[0]).slice(0, max).map(x => x[1]);
}
export class Hud {
  private lag = [100, 100]; private q: Record<string, HTMLElement> = {}; private cache: Record<string, string> = {}; private bigT = 0; private hurtT = 0; private lastCall = ['', '']; private lastAt = [0, 0]; readout = false; private shown = { t: 0, J: 0 };
  constructor(public root: HTMLElement, private say: HTMLElement) {
    for (const s of ['a', 'b']) { const d = el('side ' + s, 'div', `<b></b><div class="cond"><i class="lag"></i><i class="now"></i></div><div class="wind"><i></i></div><p class="hurt"></p>`); root.append(d); this.q[s] = d; this.q[s + 'n'] = d.querySelector('b')!; this.q[s + 'l'] = d.querySelector('.lag')!; this.q[s + 'v'] = d.querySelector('.now')!; this.q[s + 's'] = d.querySelector('.wind i')!; this.q[s + 'h'] = d.querySelector('.hurt')!; }
    this.q.mid = el('mid', 'div', '<b></b><span></span>'); this.q.clock = this.q.mid.querySelector('b')!; this.q.round = this.q.mid.querySelector('span')!; this.q.big = el('big'); this.q.calls = el('calls', 'div', '<div></div><div></div>'); this.q.read = el('read'); this.q.read.hidden = true; this.q.hint = el('hint'); root.append(this.q.hint, this.q.mid, this.q.big, this.q.calls, this.q.read);
  }
  private set(k: string, v: string) { if (this.cache[k] !== v) { this.cache[k] = v; this.q[k].textContent = v; } }
  private bar(k: string, v: number) { const t = `scaleX(${sat(v / 100).toFixed(3)})`; if (this.cache[k] !== t) { this.cache[k] = t; this.q[k].style.transform = t; } }
  /** The whole control scheme in one line, for the first seconds of a fight. */
  hint(k: Keys) { const H = this.q.hint; H.textContent = ''; for (const [a, n] of [['lp', 'Punch'], ['lk', 'Kick'], ['block', 'Block'], ['dodge', 'Dodge'], ['grab', 'Grab']] as const) { const s = document.createElement('span'), b = document.createElement('kbd'); b.textContent = keyName(k[a]); s.append(b, n); H.append(s); } H.className = 'hint'; void H.offsetWidth; H.className = 'hint on'; }
  reset(m: Match) { this.q.hint.className = 'hint'; this.lag = [100, 100]; this.q.big.className = 'big'; this.q.calls.children[0].innerHTML = this.q.calls.children[1].innerHTML = ''; this.set('an', m.f[0].build.name); this.set('bn', m.f[1].build.name); this.q.read.hidden = true; this.hurtT = 0; }
  /** A line that belongs to one fighter. */
  call(who: number, t: string) { const now = performance.now(); if (this.lastCall[who] === t && now - this.lastAt[who] < 900) return; this.lastCall[who] = t; this.lastAt[who] = now; const c = this.q.calls.children[who], p = document.createElement('p'); p.textContent = t; c.append(p); while (c.children.length > 3) c.firstChild!.remove(); setTimeout(() => p.remove(), 1950); }
  big(t: string, sub = '', secs = 1.2) { this.q.big.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = sub; this.q.big.append(s); } this.q.big.className = 'big on'; this.bigT = secs; this.say.textContent = t + (sub ? '. ' + sub : ''); }
  hit(h: Hit) { const r = REGION_NAME[h.region]; if (h.ko) return; if (!h.blocked && h.J > 12) { if (/liver|solar/.test(h.region)) this.call(h.by, h.region === 'liver' ? 'Liver shot' : 'Solar plexus'); else if (h.counter && h.J > 12) this.call(h.by, 'Counter ' + MOVES[h.move].name.toLowerCase()); else if (h.J > 27) this.call(h.by, `Clean ${MOVES[h.move].name.toLowerCase()}`); }
    const t = performance.now(); if (this.readout && (t - this.shown.t > 450 || h.J > this.shown.J)) { this.shown = { t, J: h.J }; this.q.read.hidden = false; this.q.read.innerHTML = `<div><b>${MOVES[h.move].name}</b>${h.blocked ? 'blocked' : 'to the ' + (r ?? 'arm')}</div><div><b>${h.v.toFixed(1)} m/s</b>closing speed</div><div><b>${h.J.toFixed(0)} N·s</b>impulse</div><div><b>${h.spin.toFixed(0)} rad/s</b>head rotation</div>`; } }
  event(e: FightEvent) { const o = 1 - e.who; switch (e.type) { case 'parry': this.call(e.who, 'Parry'); break; case 'evade': this.call(e.who, 'Slipped'); break; case 'break': this.call(e.who, { nose: 'Nose broken', jaw: 'Jaw broken', rib: 'Rib cracked', hand: 'Hand broken' }[e.name!] ?? 'Broken'); break; case 'cut': if (e.k > .45) this.call(e.who, 'Cut'); break; case 'wobble': this.call(o, 'Hurt'); break; case 'throw': this.call(e.who, 'Throw'); break; case 'release': if (e.name === 'escape' || e.name === 'break') this.call(o, 'Broke free'); break; case 'count': this.big(String(e.k), '', .95); break; } }
  update(m: Match, dt: number) {
    for (const i of [0, 1]) { const f = m.f[i], s = i ? 'b' : 'a'; this.lag[i] = Math.max(f.vital, this.lag[i] - dt * (this.lag[i] - f.vital > 25 ? 40 : 14)); this.bar(s + 'v', f.vital); this.bar(s + 'l', this.lag[i]); this.bar(s + 's', f.stamina); this.q[s].classList.toggle('low', f.vital < 28); } if ((this.hurtT -= dt) < 0) { this.hurtT = .3; this.set('ah', injuries(m.f[0]).join(', ')); this.set('bh', injuries(m.f[1]).join(', ')); }
    const c = Math.max(0, Math.ceil(m.clock)); this.set('clock', m.opts.practice ? '' : `${c / 60 | 0}:${String(c % 60).padStart(2, '0')}`); this.set('round', m.opts.practice ? 'Practice' : `Round ${m.round} of ${m.opts.rounds}`); if (this.bigT > 0 && (this.bigT -= dt) <= 0) this.q.big.className = 'big';
  }
}
