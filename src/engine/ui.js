// The only two-dimensional things in the house: a title, a reticle, a few words, and the key cabinet.
import { ROOM_NAMES } from '../worlds/house.js';
const $ = id => document.getElementById(id);
const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem('hiu.' + k)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('hiu.' + k, JSON.stringify(v));
    } catch {}
  },
};
export const DOORS = [
  ['city', 'Front door', 'foyer', 'The endless city'],
  ['forest', 'Linen cupboard', 'powder', 'The rainforest'],
  ['garden', 'Utility cupboard', 'laundry', 'The flower garden'],
  ['galley', 'Pantry', 'kitchen', 'Orbit, station galley'],
  ['ocean', 'Coat room', 'living', 'The underwater house'],
  ['desert', 'Hall cupboard', 'gallery', 'The desert'],
  ['inverted', 'Attic stairs', 'gallery', 'The inverted world'],
  ['screen', 'Cinema screen', 'theater', 'The desert, from a drive-in'],
  ['beach', 'Dressing room', 'bedA', 'The beach'],
  ['snow', 'Back of the closet', 'closB', 'The mountains'],
  ['cabin', 'Storage', 'uhalle', 'The mountain cabin'],
  ['space', 'Ensuite', 'bedC', 'Orbit, observation deck'],
];
const WORLD = {
  city: 'city',
  forest: 'rainforest',
  garden: 'garden',
  galley: 'space',
  ocean: 'ocean',
  desert: 'desert',
  screen: 'desert',
  inverted: 'inverted',
  beach: 'beach',
  snow: 'snow',
  cabin: 'snow',
  space: 'space',
};
export class UI {
  constructor(g) {
    this.g = g;
    this.el = $('menu');
    this.sens = store.get('sens', 1);
    this.quality = store.get('q', 'balanced');
    this.vol = store.get('vol', 0.8);
    g.audio.vol = this.vol;
    for (const n of store.get('seen', [])) g.visited.add(n);
    this.apply();
    $('enter').onclick = () => g.play();
    $('sens').value = this.sens;
    $('sens').oninput = e => store.set('sens', (this.sens = +e.target.value));
    $('vol').value = this.vol;
    $('vol').oninput = e => {
      store.set('vol', (this.vol = +e.target.value));
      g.audio.setVolume(this.vol);
    };
    for (const b of document.querySelectorAll('[data-q]'))
      b.onclick = () => {
        this.quality = b.dataset.q;
        store.set('q', this.quality);
        this.apply();
      };
    $('home').onclick = () => g.travel(null);
    this.list();
    addEventListener('keydown', e => {
      if (e.code === 'Escape' && g.paused && g.started && !g.locked && performance.now() - this.opened > 1300) g.play();
    });
  }
  apply() {
    const V = this.g.view,
      q =
        {
          smooth: { maxPixels: 1.0e6, samples: 2, ao: true, vol: false, t: 17.6 },
          balanced: { maxPixels: 1.75e6, samples: 4, ao: true, vol: true, t: 17.6 },
          maximum: { maxPixels: 2.9e6, samples: 4, ao: true, vol: true, t: 34 },
        }[this.quality] || {};
    this.target = q.t;
    Object.assign(V.q, q);
    V.scale = 1;
    if (V.css) V.resize(innerWidth, innerHeight);
    for (const b of document.querySelectorAll('[data-q]')) b.setAttribute('aria-pressed', b.dataset.q === this.quality);
  }
  progress(t, k) {
    if (t) $('status').textContent = t;
    if (k != null) $('bar').style.transform = `scaleX(${Math.max(+this.k || 0, k)})`;
    this.k = Math.max(this.k || 0, k || 0);
  }
  ready() {
    document.body.classList.add('ready');
    $('status').textContent = '';
    $('enter').disabled = false;
    $('enter').textContent = 'Go inside';
    $('enter').focus();
  }
  hide() {
    document.body.classList.remove('menu');
    document.body.classList.add('playing');
  }
  menu(on) {
    if (!this.g.ready) return;
    this.g.paused = true;
    this.opened = performance.now();
    document.body.classList.add('menu');
    document.body.classList.remove('playing');
    $('enter').textContent = 'Continue';
    this.list();
    if (document.pointerLockElement) document.exitPointerLock();
  }
  list() {
    const o = $('doors');
    o.textContent = '';
    for (const [id, d, room, to] of DOORS) {
      const b = document.createElement('button'),
        seen = this.g.visited.has(WORLD[id]);
      b.className = 'door';
      const a = document.createElement('b'),
        c = document.createElement('span');
      a.textContent = d;
      c.textContent = ROOM_NAMES[room] + (seen ? ' · ' + to : '');
      b.append(a, c);
      b.onclick = () => this.g.ready && this.g.travel(id);
      o.append(b);
    }
  }
  discover(n) {
    store.set('seen', [...this.g.visited]);
  }
  prompt(t) {
    const s = t ? (typeof t.label === 'function' ? t.label() : t.label) : '';
    const h = t?.held ? `${s} · E put down · click throw · R turn` : s;
    if (this.ps !== h) {
      this.ps = h;
      const e = $('prompt');
      if (h) e.textContent = h;
      document.body.classList.toggle('aim', !!h);
    }
  }
  say(s, t = 3) {
    $('prompt').textContent = s;
  }
  stats() {
    this.on = !this.on;
    $('stats').hidden = !this.on;
    if (this.on) {
      const f = () => {
        if (!this.on) return;
        const v = this.g.view;
        $('stats').textContent =
          `${(this.g.fps || 0).toFixed(0)} fps · ${v.W}×${v.H} · ${v.stats.calls} draws · ${(v.stats.tris / 1e6).toFixed(2)} M triangles · ${v.stats.portals} doorways`;
        setTimeout(f, 500);
      };
      f();
    }
  }
}
