import { PRESETS, type PresetId, type Settings } from '../game/settings';
import type { Tally } from '../game/engine';
import { TIMES } from '../shared/atmosphere';
import type { Shot } from '../sim/protocol';
import { PLACE_LIST, type Place } from '../game/places';
import { $, h } from './dom';

export interface MenuActions {
  play(): void;
  rebuild(): void;
  photo(): void;
  fullscreen(): void;
  change(s: Settings, key: keyof Settings): void;
}
const KEYS: [string, string][] = [
  ['W A S D', 'Walk'],
  ['Shift, C, Space', 'Run, crouch, jump'],
  ['Left button or Enter', 'Fire or throw'],
  ['Right button or Q', 'Aim, roll a grenade, detonate, or the second attack'],
  ['1 to 4, scroll', 'Choose a weapon'],
  ['5', 'Hollow Purple'],
  ['6', 'Kamehameha'],
  ['7', 'Blue and Red'],
  ['8', 'Gate of Babylon'],
  ['R', 'Reload'],
  ['E', 'Doors, pick up, throw'],
  ['F', 'Slow motion'],
  ['T', 'Next time of day'],
  ['B', 'Rebuild everything'],
  ['N', 'Fly'],
  ['P', 'Photo mode'],
  ['H, I, M', 'Hide display, statistics, mute'],
  ['Esc', 'Menu'],
];
const num = (n: number): string => Math.round(n).toLocaleString('en-US');

/** Title and pause screen. */
export class Menu {
  private readonly root = $('menu');
  private readonly acts = $('acts');
  private readonly settings = $('settings');
  private readonly report = $('report');
  private readonly tabs: { button: HTMLButtonElement; panel: HTMLElement }[] = [];
  private hasReport = false;
  place: Place = PLACE_LIST[0]!;
  private readonly playButton: HTMLButtonElement;
  private readonly rebuildButton: HTMLButtonElement;
  private readonly photoButton: HTMLButtonElement;
  private readonly sync: (() => void)[] = [];
  constructor(
    private s: Settings,
    private readonly on: MenuActions,
    private readonly gpu: string,
  ) {
    this.playButton = h('button', { type: 'button', className: 'main', onclick: () => on.play() }, 'Enter');
    this.rebuildButton = h('button', { type: 'button', onclick: () => on.rebuild() }, 'Rebuild');
    this.photoButton = h('button', { type: 'button', onclick: () => on.photo() }, 'Photo mode');
    this.acts.append(
      h(
        'div',
        { className: 'maps', role: 'group', ariaLabel: 'Map' },
        ...PLACE_LIST.map((p) => {
          const b = h(
            'button',
            { type: 'button', onclick: () => p.id !== this.s.map && this.set('map', p.id) },
            h('b', {}, p.name),
            h('span', {}, p.note),
          );
          this.sync.push(() => b.setAttribute('aria-pressed', String(p.id === this.s.map)));
          return b;
        }),
      ),
      this.playButton,
      this.rebuildButton,
      this.photoButton,
      this.tab('Settings', 'settings'),
      this.tab('Controls', 'keys'),
      h('button', { type: 'button', onclick: () => on.fullscreen() }, 'Full screen'),
    );
    this.build();
    $('keys').append(
      h('h2', {}, 'Controls'),
      h('dl', {}, ...KEYS.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
    );
  }
  /** Button that opens and closes a panel beside the menu. */
  private tab(name: string, id: string): HTMLButtonElement {
    const panel = $(id),
      button = h(
        'button',
        {
          type: 'button',
          onclick: () => this.side(panel.hidden ? panel : null),
          aria: { expanded: 'false', controls: id },
        },
        name,
      );
    this.tabs.push({ button, panel });
    return button;
  }
  private side(open: HTMLElement | null): void {
    for (const t of this.tabs) {
      t.panel.hidden = t.panel !== open;
      t.button.setAttribute('aria-expanded', String(t.panel === open));
    }
    this.root.classList.toggle('side', !!open);
    this.report.hidden = !!open || !this.hasReport;
  }
  private set<K extends keyof Settings>(k: K, v: Settings[K]): void {
    this.s = { ...this.s, [k]: v };
    this.on.change(this.s, k);
    this.refresh();
  }
  /** Take over settings that were changed elsewhere, for example by a key. */
  adopt(s: Settings): void {
    this.s = s;
    this.refresh();
  }
  private refresh(): void {
    for (const f of this.sync) f();
  }

  private build(): void {
    const seg = <T extends string>(
      label: string,
      options: readonly { id: T; name: string }[],
      get: () => T,
      put: (v: T) => void,
    ): HTMLElement => {
      const bs = options.map((o) => h('button', { type: 'button', onclick: () => put(o.id) }, o.name));
      this.sync.push(() => bs.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i]!.id === get()))));
      return h(
        'div',
        { className: 'row' },
        h('span', {}, label),
        h('div', { className: 'seg', role: 'group', ariaLabel: label }, ...bs),
      );
    };
    const range = (
      id: keyof Settings,
      label: string,
      min: number,
      max: number,
      step: number,
      show: (v: number) => string,
    ): HTMLElement => {
      const i = h('input', { type: 'range', id: `set-${id}`, min: String(min), max: String(max), step: String(step) }),
        o = h('output', {});
      i.addEventListener('input', () => this.set(id, Number(i.value) as never));
      this.sync.push(() => {
        const v = this.s[id] as number;
        i.value = String(v);
        o.textContent = show(v);
      });
      return h('label', { htmlFor: i.id }, label, h('span', { className: 'val' }, i, o));
    };
    const check = (id: keyof Settings, label: string): HTMLElement => {
      const i = h('input', { type: 'checkbox', id: `set-${id}` });
      i.addEventListener('change', () => this.set(id, i.checked as never));
      this.sync.push(() => {
        i.checked = this.s[id] as boolean;
      });
      return h('label', { htmlFor: i.id }, label, i);
    };
    const note = h('small', {});
    this.sync.push(() => {
      const p = PRESETS.find((x) => x.id === this.s.preset)!;
      note.textContent = `${p.note}. Changing it reloads the map.${this.gpu ? ` Graphics: ${this.gpu}.` : ''}`;
    });
    this.settings.append(
      h('h2', {}, 'Settings'),
      seg(
        'Time of day',
        TIMES,
        () => this.s.time,
        (v) => this.set('time', v),
      ),
      seg<PresetId>(
        'Graphics',
        PRESETS,
        () => this.s.preset,
        (v) => this.set('preset', v),
      ),
      h('div', { className: 'row' }, note),
      check('adaptive', 'Adapt to stay smooth'),
      check('motionBlur', 'Motion blur'),
      range('fov', 'Field of view', 50, 85, 1, (v) => `${v}°`),
      range('sensitivity', 'Mouse speed', 0.2, 3, 0.05, (v) => v.toFixed(2)),
      check('invertY', 'Invert vertical look'),
      range('shake', 'Camera shake', 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`),
      check('hurt', 'Explosions can hurt you'),
      range('volume', 'Volume', 0, 1, 0.01, (v) => `${Math.round(v * 100)}%`),
    );
    this.refresh();
  }

  open(started: boolean, tally: Tally | null, fired: Record<Shot, number> | null): void {
    const place = this.place;
    this.playButton.textContent = started ? place.back : place.enter;
    this.rebuildButton.textContent = place.rebuild;
    $('tag').textContent = place.tag;
    this.rebuildButton.hidden = this.photoButton.hidden = !started;
    $('tag').hidden = started;
    const n = fired ? Object.values(fired).reduce((a, b) => a + b, 0) : 0,
      show = started && !!tally && (tally.stones > 0 || n > 0);
    this.hasReport = show;
    this.side(null);
    if (show && tally)
      this.report.replaceChildren(
        h(
          'p',
          {},
          h('b', {}, `${num(tally.mass / 1000)} t`),
          `${place.rubble}, ${num(tally.stones)} of ${num(tally.total)} ${place.parts}`,
        ),
        h(
          'p',
          {},
          h('b', {}, num(n)),
          `${n === 1 ? 'round' : 'rounds'} fired, ${num(tally.booms)} ${tally.booms === 1 ? 'explosion' : 'explosions'}`,
        ),
      );
    this.root.hidden = false;
    this.busy(false);
    this.playButton.focus({ preventScroll: true });
  }
  close(): void {
    this.root.hidden = true;
  }
  get shown(): boolean {
    return !this.root.hidden;
  }
  busy(on: boolean): void {
    for (const b of this.acts.querySelectorAll('button')) b.disabled = on;
  }
  /** Explain why play did not start. */
  say(text: string): void {
    this.playButton.textContent = text;
  }
}
