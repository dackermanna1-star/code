// Title, pause, backpack, map, notes, trade, workbench, stash and end screens.
import { ITEMS, RECIPES, UPGRADES } from '../data/items.js';
import { NOTES, TRADER } from '../data/story.js';
import { MELEE, PISTOL } from '../combat/arms.js';
import { DIFFS } from '../systems/director.js';

const PAUSES = new Set(['title', 'pause', 'settings', 'controls', 'credits', 'new', 'note', 'dead', 'end']);
const KINDS = [
  ['med', 'Medical'],
  ['ammo', 'Ammunition'],
  ['throw', 'Throwables'],
  ['food', 'Food and water'],
  ['part', 'Materials'],
  ['tool', 'Equipment'],
  ['key', 'Keys and keepsakes'],
];
const KEYS = [
  ['W A S D', 'Move'],
  ['Mouse', 'Look'],
  ['Shift', 'Sprint'],
  ['Alt', 'Walk quietly'],
  ['C', 'Crouch'],
  ['Space', 'Dodge, or vault low cover while moving'],
  ['Right mouse', 'Aim'],
  ['Left mouse', 'Fire, or swing. Hold for a heavy swing'],
  ['R', 'Reload'],
  ['Q', 'Switch pistol and melee'],
  ['V', 'Shove'],
  ['E', 'Interact, search, break free'],
  ['H', 'Treat wounds'],
  ['G', 'Throw. 3 changes what'],
  ['F', 'Torch'],
  ['X', 'Switch shoulder'],
  ['T', 'Inspect weapon'],
  ['Tab', 'Backpack and crafting'],
  ['J', 'Mall map'],
  ['Esc', 'Pause'],
];
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const k in attrs) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]);
    else if (k === 'html') e.innerHTML = attrs[k];
    else if (attrs[k] !== undefined && attrs[k] !== false) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
  }
  e.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== false));
  return e;
};
const row = (name, right, on, o = {}) =>
  h('button', { onclick: on, disabled: o.disabled, class: o.on ? 'on' : undefined, 'data-k': o.k }, h('b', {}, name), h('span', { html: right || '' }));

export class Menus {
  constructor(g, root) {
    this.g = g;
    this.box = h('div', { class: 'screen' });
    root.append(this.box);
    this.cur = null;
    this.back = [];
    addEventListener('keydown', e => this.key(e));
  }
  get isOpen() {
    return !!this.cur;
  }
  open(id, arg) {
    const g = this.g;
    if (this.cur) this.back.push([this.cur, this.arg]);
    this.cur = id;
    this.arg = arg;
    this.sel = null;
    this.box.className = 'screen on' + (id === 'load' ? '' : ' shade');
    this.render();
    if (g.mode === 'play' || g.mode === 'menu') g.mode = PAUSES.has(id) ? 'paused' : 'menu';
    g.input.enabled = false;
    g.input.clear();
    g.input.unlock();
    if (g.mode === 'paused') g.audio.suspend?.(id === 'pause');
    g.hud.show(false);
  }
  close() {
    if (this.back.length) {
      const [c, a] = this.back.pop();
      this.cur = c;
      this.arg = a;
      this.render();
      return;
    }
    this.shut();
  }
  shut() {
    const g = this.g;
    this.back = [];
    this.cur = null;
    this.box.className = 'screen';
    if (g.mode === 'paused' || g.mode === 'menu') g.mode = 'play';
    g.audio.suspend?.(false);
    g.input.enabled = true;
    g.input.lock();
    g.hud.show(true);
  }
  swap(id, arg) {
    this.back = this.back.filter(b => b[0] !== id);
    this.cur = null;
    this.open(id, arg);
  }
  key(e) {
    if (!this.cur || this.cur === 'load') return;
    const B = [...this.box.querySelectorAll('button:not(:disabled), input, select')],
      i = B.indexOf(document.activeElement);
    const toggles = { bag: ['Tab', 'KeyI'], map: ['KeyJ'], note: ['KeyE'], pause: ['KeyP'] }[this.cur] || [];
    if (e.code === 'Escape' || toggles.includes(e.code)) {
      e.preventDefault();
      if (!['title', 'dead', 'end'].includes(this.cur)) this.close();
      return;
    }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      B[(i + 1) % B.length]?.focus();
    }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      B[(i - 1 + B.length) % B.length]?.focus();
    }
  }
  render() {
    const keep = document.activeElement?.dataset?.k;
    this.box.replaceChildren(this[this.cur](this.arg));
    ((keep && this.box.querySelector(`[data-k="${keep}"]`)) || this.box.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
  }
  board(title, where, ...kids) {
    const [t, wide] = title.split(':');
    return h('div', { class: wide ? 'dirboard wide' : 'dirboard' }, h('h1', { html: t }), where ? h('p', { class: 'where' }, where) : null, ...kids);
  }

  // ── front of house ──
  load() {
    return h('div', { class: 'load' }, h('div', {}, 'Harrow Creek Galleria. Snow day.'), h('div', { class: 'bar' }, h('b')));
  }
  progress(k) {
    const b = this.box.querySelector('.bar b');
    if (b) b.style.transform = `scaleX(${k})`;
  }
  title() {
    const g = this.g,
      s = g.peekSave();
    return this.board(
      'Mall of <span class="out">the</span> Dead',
      'Harrow Creek Galleria, twelve days before Christmas. Your son was here.',
      h(
        'div',
        { class: 'list' },
        s ? row('Continue', `Day ${s.dir.day}, ${DIFFS[s.diff]?.n || ''}`, () => g.start(s)) : null,
        row('New game', '', () => this.open('new')),
        row('Settings', '', () => this.open('settings')),
        row('Controls', '', () => this.open('controls')),
        row('Credits', '', () => this.open('credits')),
      ),
    );
  }
  new() {
    const g = this.g;
    return this.board(
      'New game',
      g.peekSave() ? 'This replaces your current save.' : 'Pick how hard the building pushes back. It can be changed later in Settings.',
      h(
        'div',
        { class: 'list' },
        row('Survivor', 'More supplies, slower dead', () => g.start(null, 'story')),
        row('Hardened', 'As intended', () => g.start(null, 'hard')),
        row('No tomorrow', 'Little ammunition, crowded nights', () => g.start(null, 'grim')),
        row('Back', '', () => this.close()),
      ),
    );
  }
  pause() {
    const g = this.g;
    return this.board(
      'Paused',
      '',
      h(
        'div',
        { class: 'list' },
        row('Resume', '', () => this.shut()),
        row('Settings', '', () => this.open('settings')),
        row('Controls', '', () => this.open('controls')),
        row('Mall map', '', () => this.open('map')),
        row('Quit to title', 'Progress since the last save is lost', () => g.toTitle()),
      ),
    );
  }
  controls() {
    return this.board(
      'Controls:wide',
      'A game controller also works.',
      h(
        'div',
        { class: 'keys' },
        KEYS.flatMap(([k, d]) => [
          h('div', {}, ...(k.length < 8 && k.includes(' ') ? k.split(' ') : [k]).map(c => h('span', { class: 'key' }, c))),
          h('div', {}, d),
        ]),
      ),
      h(
        'div',
        { class: 'list', style: 'margin-top:2em' },
        row('Back', '', () => this.close()),
      ),
    );
  }
  credits() {
    return this.board(
      'Credits',
      '',
      h(
        'p',
        { class: 'small' },
        'Characters: Microsoft Rocketbox avatars (MIT). Motion: 100STYLE (CC BY 4.0), ACCAD / The Ohio State University Open Motion Project (CC BY 3.0), Carnegie Mellon University Motion Capture Database.',
      ),
      h(
        'p',
        { class: 'small' },
        'Models and surfaces: Poly Haven and ambientCG (CC0). Sounds: OpenGameArt contributors and the Free Firearm Sound Library; the full list is in CREDITS.md.',
      ),
      h('p', { class: 'small' }, 'Built with three.js, Jolt Physics and Basis Universal.'),
      h(
        'div',
        { class: 'list' },
        row('Back', '', () => this.close()),
      ),
    );
  }
  settings() {
    const g = this.g,
      o = g.options,
      set = (k, v) => {
        o[k] = v;
        g.applyOptions();
      };
    const range = (k, name, a, b, st, f) => {
        const out = h('output', {}, f(o[k]));
        return h(
          'div',
          { class: 'row' },
          h('label', { for: k }, name),
          h('input', {
            id: k,
            type: 'range',
            min: a,
            max: b,
            step: st,
            value: o[k],
            oninput: e => {
              set(k, +e.target.value);
              out.textContent = f(o[k]);
            },
          }),
          out,
        );
      },
      check = (k, name) =>
        h(
          'div',
          { class: 'row' },
          h('label', { for: k }, name),
          h('input', { id: k, type: 'checkbox', checked: !!o[k], onchange: e => set(k, e.target.checked) }),
        ),
      pick = (k, name, opts) =>
        h(
          'div',
          { class: 'row' },
          h('label', { for: k }, name),
          h(
            'select',
            { id: k, onchange: e => set(k, e.target.value) },
            Object.entries(opts).map(([v, n]) => h('option', { value: v, selected: o[k] === v }, n)),
          ),
        );
    const pc = v => Math.round(v * 100) + '%';
    return this.board(
      'Settings',
      '',
      h(
        'div',
        { class: 'list' },
        pick('quality', 'Graphics', { auto: 'Automatic', high: 'High', medium: 'Medium', low: 'Low' }),
        pick('diff', 'Difficulty', Object.fromEntries(Object.entries(DIFFS).map(([k, d]) => [k, d.n]))),
        range('sens', 'Mouse sensitivity', 0.2, 3, 0.05, v => v.toFixed(2)),
        range('fov', 'Field of view', 50, 80, 1, v => v + '°'),
        range('bright', 'Brightness', 0.6, 1.8, 0.05, pc),
        range('vol', 'Volume', 0, 1, 0.05, pc),
        range('shake', 'Camera shake', 0, 1, 0.1, pc),
        check('invert', 'Invert vertical look'),
        check('subs', 'Subtitles'),
        check('fps', 'Show frame rate'),
        row('Back', '', () => this.close()),
      ),
    );
  }
  dead(by) {
    const g = this.g;
    return this.board(
      'Theo is still <span class="out">waiting</span>',
      by,
      this.tally(),
      h(
        'div',
        { class: 'list' },
        g.peekSave() ? row('Load last save', `Day ${g.peekSave().dir.day}`, () => g.start(g.peekSave())) : null,
        row('Start over', '', () => this.open('new')),
        row('Quit to title', '', () => g.toTitle()),
      ),
    );
  }
  end() {
    const g = this.g;
    return this.board(
      'Ashford has a dog',
      g.flags.theo
        ? 'He is asleep in the cab when you climb in, red coat buttoned wrong. He wakes up just enough to say you are late. You put the rabbit in his hands.'
        : 'The driver says there is a boy at the relay who tells everybody his father is always late. You ask what colour his coat is.',
      this.tally(),
      h(
        'div',
        { class: 'list' },
        row('Stay for the others', 'Endless nights in the same mall', () => g.endless()),
        row('Quit to title', '', () => g.toTitle()),
      ),
    );
  }
  tally() {
    const s = this.g.stats;
    const cells = [
      [this.g.director.day, 'days'],
      [this.g.zombies.kills, 'put down'],
      [s.shots ? Math.round((s.hits / s.shots) * 100) + '%' : 'none fired', 'accuracy'],
      [s.heads, 'headshots'],
      [s.stealth, 'unseen kills'],
      [s.looted, 'places searched'],
    ];
    return h(
      'div',
      { class: 'stats' },
      cells.map(([a, b]) => h('div', {}, h('b', {}, String(a)), h('span', {}, b))),
    );
  }

  // ── paper ──
  note(id) {
    const n = NOTES[id];
    return h(
      'div',
      { class: 'paper' + (/theo\d/.test(id) ? ' child' : /mom|book|fitting|gen|barista|dock/.test(id) ? ' hand' : '') },
      h('h2', {}, n.t),
      h('p', {}, n.b),
      h('div', { class: 'small' }, h('button', { class: 'act', onclick: () => this.close() }, 'Put it down (E)')),
    );
  }

  // ── backpack ──
  frame(title, meta, left, right, foot) {
    return h(
      'div',
      { class: 'kit' },
      h('header', {}, h('h2', {}, title), ...meta),
      h('section', {}, ...left),
      h('section', {}, ...right),
      h('footer', {}, ...foot.map(f => h('span', {}, f))),
    );
  }
  meta() {
    const i = this.g.inv;
    return [
      h('span', { class: 'm', html: `<b>${i.weight().toFixed(1)}</b> of ${i.cap()} kg` }),
      h('span', { html: `<b>${i.chits}</b> relief chits` }),
      h('span', { class: 'm' }, this.g.clockText()),
    ];
  }
  need(n) {
    const i = this.g.inv;
    return (
      '<span class="need">' +
      Object.entries(n)
        .map(([k, c]) => `<i class="${i.count(k) < c ? 'no' : ''}">${ITEMS[k].n} ${i.count(k)}/${c}</i>`)
        .join(', ') +
      '</span>'
    );
  }
  bag() {
    const g = this.g,
      i = g.inv,
      m = i.meleeState,
      sel = this.sel;
    const L = [
      h('h3', {}, 'In hand'),
      h(
        'div',
        { class: 'list' },
        i.has('pistol') ? row(PISTOL.name, `${i.mag} of ${i.magSize()} loaded`, () => this.pick('pistol'), { on: sel === 'pistol', k: 'pistol' }) : null,
        m ? row(MELEE[m.id].name, `${Math.round((m.hp / MELEE[m.id].dur) * 100)}% sound`, () => this.pick('melee'), { on: sel === 'melee', k: 'melee' }) : null,
      ),
    ];
    for (const [k, n] of KINDS) {
      const ids = Object.keys(i.items).filter(id => ITEMS[id]?.k === k);
      if (ids.length)
        L.push(
          h('h3', {}, n),
          h(
            'div',
            { class: 'list' },
            ids.map(id => row(ITEMS[id].n, `${i.count(id)} · ${(ITEMS[id].w * i.count(id)).toFixed(1)} kg`, () => this.pick(id), { on: sel === id, k: id })),
          ),
        );
    }
    return this.frame(
      'Backpack',
      this.meta(),
      L,
      [this.detail(), h('h3', {}, 'Make'), this.crafting(true)],
      ['The mall does not wait while you look.', 'Tab to close', 'J for the map'],
    );
  }
  pick(id) {
    this.sel = id;
    this.render();
  }
  detail() {
    const g = this.g,
      i = g.inv,
      id = this.sel;
    if (!id) return h('div', { class: 'detail' }, h('p', {}, 'Choose something to look at it.'));
    const act = (t, f) =>
      h(
        'button',
        {
          class: 'act',
          onclick: () => {
            f();
            this.render();
          },
        },
        t,
      );
    if (id === 'pistol') {
      const u = UPGRADES.filter(u => i.up[u.id] && u.id !== 'pack' && (u.id !== 'suppressor' || i.supHp > 0)).map(u => u.n);
      return h(
        'div',
        { class: 'detail' },
        h('b', {}, PISTOL.name),
        h('p', {}, ITEMS.pistol.d + ' ' + (u.length ? 'Fitted: ' + u.join(', ').toLowerCase() + '.' : 'No modifications. A workbench would help.')),
        act('Inspect', () => {
          this.shut();
          g.player.inspect?.('pistol');
        }),
      );
    }
    if (id === 'melee') {
      const m = i.meleeState;
      if (!m) return h('div', { class: 'detail' });
      const w = MELEE[m.id];
      return h(
        'div',
        { class: 'detail' },
        h('b', {}, w.name),
        h(
          'p',
          {},
          `${w.kind === 'edge' ? 'Cuts deep, poor against padding.' : 'Staggers hard, works through padding.'} ${w.two ? 'Two hands.' : 'One hand.'} Good for about ${m.hp} more solid hits.${w.pry ? ' Opens jammed doors.' : ''}${w.breach ? ' Breaks locks.' : ''}`,
        ),
        act('Inspect', () => {
          this.shut();
          g.player.inspect?.('melee');
        }),
      );
    }
    const d = ITEMS[id];
    if (!d || !i.has(id)) return h('div', { class: 'detail' });
    const n = id === 'ammo' ? Math.min(5, i.count(id)) : 1;
    return h(
      'div',
      { class: 'detail' },
      h('b', {}, d.n),
      h('p', {}, d.d),
      ['med', 'food'].includes(d.k) ? act('Use', () => i.use(id)) : null,
      d.k === 'throw'
        ? act('Ready to throw', () => {
            g.throwSel = id;
          })
        : null,
      d.k !== 'key' && d.k !== 'weapon' && d.k !== 'tool' ? act(n > 1 ? `Drop ${n}` : 'Drop', () => i.take(id, n)) : null,
    );
  }
  crafting(field) {
    const g = this.g,
      i = g.inv;
    return h(
      'div',
      { class: 'list' },
      RECIPES.filter(r => !field || r.any).map(r => {
        const full = r.repair ? !i.meleeState || i.meleeState.hp >= MELEE[i.meleeState.id].dur : i.count(r.out) >= ITEMS[r.out].max;
        return row(
          r.name || ITEMS[r.out].n + (r.n > 1 ? ' ×' + r.n : ''),
          full ? (r.repair ? 'Nothing to repair' : 'Carrying enough') : this.need(r.need),
          () => {
            if (i.craft(r)) {
              g.audio.play('cloth', { vol: 0.5 });
              g.audio.play('equip', { vol: 0.4, delay: 0.2 });
              this.render();
            }
          },
          { disabled: full || !i.can(r.need), k: 'c' + r.id },
        );
      }),
    );
  }
  bench() {
    const g = this.g,
      i = g.inv,
      S = g.doors.shutter;
    return this.frame(
      'Workbench',
      this.meta(),
      [
        h('h3', {}, 'M9 service pistol and kit'),
        h(
          'div',
          { class: 'list' },
          UPGRADES.map(u => {
            const has = u.again ? i.supHp > 0 : i.up[u.id];
            return row(
              u.n,
              has ? (u.again ? `Fitted, ${i.supHp} shots left` : 'Fitted') : this.need(u.need),
              () => {
                if (i.upgrade(u)) {
                  g.audio.play('rack', { vol: 0.5 });
                  this.render();
                }
              },
              { disabled: has || !i.can(u.need), k: 'u' + u.id },
            );
          }),
        ),
        h('p', { class: 'small' }, UPGRADES.map(u => `${u.n}: ${u.d}`).join(' ')),
      ],
      [
        h('h3', {}, 'Make'),
        this.crafting(),
        h('h3', {}, 'Pawn shop shutter'),
        h(
          'div',
          { class: 'list' },
          row(
            'Straighten the slats',
            S.hp >= S.maxHp ? 'Sound' : `${Math.round((S.hp / S.maxHp) * 100)}% · ` + this.need({ scrap: 3 }),
            () => {
              i.take('scrap', 3);
              S.repair();
              this.render();
            },
            { disabled: S.hp >= S.maxHp || !i.can({ scrap: 3 }), k: 'sr' },
          ),
          row(
            'Brace with planks',
            `${S.planks} of 3 · ` + this.need({ plank: 1 }),
            () => {
              i.take('plank', 1);
              S.planks++;
              g.audio.play('hitwood', { vol: 0.7 });
              this.render();
            },
            { disabled: S.planks >= 3 || !i.has('plank'), k: 'sp' },
          ),
        ),
      ],
      ['Esc to step away'],
    );
  }
  trade() {
    const g = this.g,
      i = g.inv;
    this.quote ??= Math.floor(Math.random() * TRADER.length);
    const buy = Object.keys(ITEMS).filter(k => ITEMS[k].price && !['rag', 'bottle'].includes(k)),
      sell = Object.keys(i.items).filter(k => ITEMS[k].price > 1);
    const lot = k => (k === 'ammo' ? 5 : 1);
    const cost = k => Math.ceil(ITEMS[k].price * lot(k) * (g.flags.called ? 0.8 : 1));
    return this.frame(
      'Marsh',
      this.meta(),
      [
        h('p', { class: 'small' }, `"${TRADER[this.quote % TRADER.length]}"`),
        h('h3', {}, 'Buy'),
        h(
          'div',
          { class: 'list' },
          buy.map(k =>
            row(
              ITEMS[k].n + (lot(k) > 1 ? ' ×' + lot(k) : ''),
              `${cost(k)} chits`,
              () => {
                if (i.chits < cost(k)) return;
                const n = i.add(k, lot(k), true);
                if (!n) return g.hud.toast('No room');
                i.chits -= Math.ceil((cost(k) * n) / lot(k));
                g.audio.play('equip', { vol: 0.4 });
                this.render();
              },
              { disabled: i.chits < cost(k), k: 'b' + k },
            ),
          ),
        ),
        h('h3', {}, 'Fitted while you wait'),
        h(
          'div',
          { class: 'list' },
          UPGRADES.map(u => {
            const has = u.again ? i.supHp > 0 : i.up[u.id];
            return row(
              u.n,
              has ? 'Fitted' : `${u.price} chits`,
              () => {
                if (i.upgrade(u, true)) {
                  g.audio.play('rack', { vol: 0.5 });
                  this.render();
                }
              },
              { disabled: has || i.chits < u.price, k: 't' + u.id },
            );
          }),
        ),
      ],
      [
        h('h3', {}, 'Sell, half price'),
        h(
          'div',
          { class: 'list' },
          sell.length
            ? sell.map(k =>
                row(
                  `${ITEMS[k].n} (${i.count(k)})`,
                  `${Math.max(1, Math.floor((ITEMS[k].price * lot(k)) / 2))} chits${lot(k) > 1 ? ' for ' + lot(k) : ''}`,
                  () => {
                    const n = i.take(k, lot(k));
                    i.chits += Math.max(1, Math.floor((ITEMS[k].price * n) / 2));
                    this.render();
                  },
                  { k: 's' + k },
                ),
              )
            : h('p', { class: 'small' }, 'Nothing Marsh would want.'),
        ),
      ],
      ['Esc to step away'],
    );
  }
  stash() {
    const g = this.g,
      i = g.inv,
      S = i.stash;
    const move = (from, id) => {
      if (from) {
        const n = i.take(id, id === 'ammo' ? 10 : 1);
        S[id] = (S[id] || 0) + n;
      } else {
        const n = i.add(id, Math.min(S[id], id === 'ammo' ? 10 : 1), true);
        S[id] -= n;
        if (!S[id]) delete S[id];
        if (!n) g.hud.toast('No room');
      }
      this.render();
    };
    const list = (o, from) => {
      const ids = Object.keys(o).filter(k => ITEMS[k] && !['key', 'weapon', 'tool'].includes(ITEMS[k].k));
      return h(
        'div',
        { class: 'list' },
        ids.length ? ids.map(k => row(ITEMS[k].n, String(o[k]), () => move(from, k), { k: (from ? 'i' : 'o') + k })) : h('p', { class: 'small' }, 'Empty'),
      );
    };
    return this.frame(
      'Stash',
      this.meta(),
      [h('h3', {}, 'Carried. Choose to store'), list(i.items, true)],
      [h('h3', {}, 'Stored. Choose to take'), list(S, false)],
      ['Esc to step away'],
    );
  }

  // ── directory map ──
  map() {
    const g = this.g,
      R = g.view.rooms,
      p = g.player,
      seen = g.flags.seen || {};
    const lvl = n => {
      const y = n ? 5.4 : 0;
      const rooms = R.map((r, i) => ({ ...r, i })).filter(r => r.id !== 'OUT' && (r.id === 'STA' || Math.abs(r.y0 - y) < 1));
      let s = '';
      for (const r of rooms) {
        const here = p.room === r.i && Math.abs(p.y - y) < 2.7,
          w = r.x1 - r.x0,
          d = r.z1 - r.z0,
          hide = r.id === 'DEN' && !seen[r.id];
        if (hide) continue;
        s += `<rect class="r${seen[r.id] ? ' seen' : ''}${here ? ' here' : ''}" x="${-r.x1}" y="${-r.z1}" width="${w}" height="${d}"/>`;
        const words = seen[r.id] || !['MAIN', 'GEN', 'BOH', 'SCOR', 'STA', 'RCOR'].includes(r.id) ? r.name.replace(/, Level \d/, '').split(' ') : ['?'];
        const lines = [];
        for (const q of words) {
          if (lines.length && (lines.at(-1) + ' ' + q).length * 0.72 < w * 0.92) lines[lines.length - 1] += ' ' + q;
          else lines.push(q);
        }
        if (d > 2)
          lines.forEach((t, k) => {
            s += `<text x="${-(r.x0 + r.x1) / 2}" y="${-(r.z0 + r.z1) / 2 + 0.4 + (k - (lines.length - 1) / 2) * 1.7}">${t}</text>`;
          });
      }
      if (Math.abs(p.y - y) < 2.7) {
        s += `<g transform="translate(${-p.x},${-p.z}) rotate(${(-p.yaw * 180) / Math.PI})"><path d="M0,-1.1 L.75,.8 L0,.35 L-.75,.8 Z" fill="#e8a33d"/></g>`;
      }
      return h('div', { html: `<svg class="map" viewBox="-35 -29 70 61" role="img" aria-label="Level ${n + 1} floor plan">${s}</svg>` });
    };
    return this.frame(
      'Harrow Creek Galleria',
      this.meta(),
      [h('h3', {}, 'Level 1'), lvl(0)],
      [h('h3', {}, 'Level 2'), lvl(1)],
      ['J to close', 'The main entrance is at the top of the plan'],
    );
  }
}
