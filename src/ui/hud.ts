import type { Arsenal } from '../weapons/arsenal';
import { NAMES, ORDER } from '../weapons/arsenal';
import type { WeaponId } from '../weapons/holds';
import { $, h } from './dom';

const HINTS: Record<WeaponId, string> = {
  rpg: 'Right button: telescope',
  mgl: 'Right button: reflex sight',
  frag: 'Hold to cook, right button to roll',
  sticky: 'Right button: detonate',
  purple: 'Hold to keep it in your hands, right button to burst it in flight',
  kame: 'Hold to charge, let go to fire, then steer the beam',
  limitless: 'Hold for Blue, right button for Red. Try Red on Blue',
  gate: 'Hold for a storm of blades, right button to open the sky',
};
const PROMPTS = ['', 'Open or close the door', 'Pick up', 'Throw'];

/** Overlay during play. Touches the page only when a value changed. */
export class Hud {
  private readonly root = $('hud');
  private readonly cross = $('cross');
  private readonly cook = $('cook') as unknown as SVGElement;
  private readonly ring = this.cook.lastElementChild as SVGElement;
  private readonly hurtArc = $('hurt');
  private readonly prompt = $('prompt');
  private readonly noteEl = $('note');
  private readonly ammo = $('ammo');
  private readonly name = $('wname');
  private readonly hint = $('whint');
  private readonly health = $('health');
  private readonly bar = this.health.firstElementChild as HTMLElement;
  private readonly belt = $('belt');
  private readonly statsEl = $('stats');
  private readonly was = new Map<string, string | number>();
  private noteLeft = 0;
  private beltLeft = 0;
  private hurtLeft = 0;
  private hurtAngle = 0;
  private readonly items: HTMLElement[];
  constructor() {
    this.items = ORDER.map((id, i) => h('li', {}, NAMES[id], h('kbd', {}, String(i + 1))));
    this.belt.append(...this.items);
  }
  show(on: boolean): void {
    this.root.hidden = !on;
  }
  private set(key: string, v: string | number, f: () => void): void {
    if (this.was.get(key) !== v) {
      this.was.set(key, v);
      f();
    }
  }

  /** Short line across the top. */
  note(text: string, seconds = 2.2): void {
    this.noteEl.textContent = text;
    this.noteEl.style.opacity = '1';
    this.noteLeft = seconds;
  }
  showBelt(): void {
    this.beltLeft = 1.4;
  }
  /** Damage from a direction; `angle` is relative to the view, 0 = ahead, clockwise. */
  hit(amount: number, angle: number): void {
    this.hurtLeft = Math.min(1.2, 0.35 + amount / 40);
    this.hurtAngle = angle;
  }
  stats(text: string | null): void {
    this.set('stats', text ?? '', () => {
      this.statsEl.hidden = text === null;
      this.statsEl.textContent = text;
    });
  }

  update(dt: number, a: Arsenal, player: ArrayLike<number>, charges: number, spread: number): void {
    const { set } = { set: this.set.bind(this) },
      two = a.id === 'rpg' || a.id === 'mgl',
      sight = a.scope > 0.3 || (a.id === 'mgl' && a.aim > 0.6),
      focus = Math.round(player[9]!);
    set('cross', sight || a.lowered ? 0 : 1, () => {
      this.cross.style.opacity = sight || a.lowered ? '0' : '1';
    });
    const gap = Math.round(7 + spread * 14);
    set('gap', gap, () => this.cross.style.setProperty('--g', `${gap}px`));
    const n = two ? `${a.ammo}/${a.capacity}` : a.id === 'sticky' ? `s${charges}` : 'f';
    set('ammo', n, () => {
      this.ammo.replaceChildren(
        ...(two
          ? [String(a.ammo), h('small', {}, ` of ${a.capacity}`)]
          : a.id === 'sticky' && charges
            ? [String(charges), h('small', {}, ' placed')]
            : []),
      );
    });
    set('name', a.id, () => {
      this.name.textContent = NAMES[a.id];
      this.items.forEach((e, i) => e.classList.toggle('on', ORDER[i] === a.id));
    });
    const hint = a.busy
      ? 'Reloading'
      : two && !a.ammo
        ? 'Press R to reload'
        : a.id === 'sticky' && !charges
          ? 'Throw one at a wall'
          : HINTS[a.id];
    set('hint', hint, () => {
      this.hint.textContent = hint;
    });
    const f = a.fuse ?? a.formed,
      c = f === null ? 0 : Math.round(f * 100);
    set('cook', f === null ? -1 : c, () => {
      this.cook.style.opacity = f === null ? '0' : '1';
      this.cook.dataset.tone = a.id;
      this.ring.style.strokeDashoffset = String(100 - c);
    });
    set('prompt', focus, () => {
      this.prompt.replaceChildren(...(focus ? [h('kbd', {}, 'E'), PROMPTS[focus] ?? ''] : []));
    });
    const hp = Math.round(player[8]!);
    set('hp', hp, () => {
      this.health.style.opacity = hp < 99 ? '1' : '0';
      this.bar.style.transform = `scaleX(${hp / 100})`;
      this.bar.style.background = hp < 35 ? 'var(--ember)' : '';
    });
    if (this.noteLeft > 0 && (this.noteLeft -= dt) <= 0) this.noteEl.style.opacity = '0';
    this.beltLeft = Math.max(0, this.beltLeft - dt);
    set('belt', this.beltLeft > 0 ? 1 : 0, () => {
      this.belt.style.opacity = this.beltLeft > 0 ? '1' : '0';
    });
    if (this.hurtLeft > 0) {
      this.hurtLeft = Math.max(0, this.hurtLeft - dt);
      this.hurtArc.style.opacity = String(Math.min(1, this.hurtLeft * 2));
      this.hurtArc.style.transform = `rotate(${this.hurtAngle}rad)`;
    }
  }
}
