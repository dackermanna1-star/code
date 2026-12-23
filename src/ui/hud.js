// The in-play display. Everything is hidden until it matters: ammo when aiming, health when hurt, stamina when spent.
import * as THREE from 'three';
import { clamp, wrap } from '../core/math.js';
import { MELEE } from '../combat/arms.js';
import { OBJ } from '../data/story.js';

const el = (cls, html = '', tag = 'div') => {
  const e = document.createElement(tag);
  e.className = cls;
  e.innerHTML = html;
  return e;
};
const v = new THREE.Vector3();

export class Hud {
  constructor(g, root) {
    this.g = g;
    this.dirty = true;
    const h = (this.root = el('hud off'));
    root.append(h);
    this.xh = el('xh', '<i></i><i></i><i></i><i></i><i></i>');
    this.hitm = el('hitm');
    this.sense = el('sense', '', 'canvas');
    this.sense.width = this.sense.height = 420;
    this.sc = this.sense.getContext('2d');
    this.vit = el('vitals', '<div class="tag"></div><div class="hp"><u></u><b></b></div><div class="st"></div>');
    this.gun = el('gun', '<div class="n"></div><div class="w"></div><div class="c"><b></b></div><div class="q"></div>');
    this.pr = el(
      'prompt',
      '<span class="key">E<svg preserveAspectRatio="none" viewBox="0 0 40 40"><rect x="2" y="2" width="36" height="36" rx="4" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/></svg></span><span class="t"></span>',
    );
    this.ob = el('obj', '<b></b><span></span>');
    this.gains = el('gains');
    this.tst = el('toast');
    this.subs = el('subs');
    this.ban = el('banner', '<b></b><span></span>');
    this.grab = el('grab', '<span class="key">E</span><div class="bar"><b></b></div>');
    h.append(this.sense, this.xh, this.hitm, this.vit, this.gun, this.pr, this.ob, this.gains, this.tst, this.subs, this.ban, this.grab);
    this.t = { hp: 0, gun: 0, obj: 0, toast: 0, hit: 0, ban: 0, sub: 0 };
    this.ghost = 100;
    this.lines = [];
    this.hurts = [];
  }
  show(on) {
    this.root.classList.toggle('off', !on);
  }
  reset() {
    this.lines = [];
    this.hurts = [];
    this.gains.innerHTML = '';
    for (const k in this.t) this.t[k] = 0;
    this.dirty = true;
    this.last = null;
  }

  // ── messages ──
  toast(text) {
    this.tst.textContent = text;
    this.tst.style.opacity = 1;
    this.t.toast = 2.6;
  }
  gain(name, n) {
    const e = el('', `${name} <b>${n > 1 ? '×' + n : ''}</b>`);
    this.gains.append(e);
    setTimeout(() => e.remove(), 3300);
    while (this.gains.children.length > 6) this.gains.firstChild.remove();
  }
  banner(a, b = '') {
    this.ban.children[0].textContent = a;
    this.ban.children[1].textContent = b;
    this.ban.style.opacity = 1;
    this.t.ban = 4.2;
  }
  say(who, text, delay = 0, len = 4) {
    this.lines.push({ who, text, at: this.g.time + delay, len });
  }
  objective(id) {
    this.obj = id;
    this.t.obj = 9;
    this.dirty = true;
  }
  hit(head) {
    this.hitm.className = 'hitm' + (head ? ' head' : '');
    this.t.hit = 0.16;
  }
  hurtFrom(dx, dz) {
    this.hurts.push({ a: Math.atan2(dx, dz), t: 1.1 });
  }

  prompt(o, k = 0) {
    if (o !== this.po) {
      this.po = o;
      this.pr.style.opacity = o ? 1 : 0;
    }
    if (!o) return;
    const s = `${o.verb()}<em> ${o.label()}</em>`;
    if (s !== this.ps) {
      this.ps = s;
      this.pr.children[1].innerHTML = s;
    }
    this.pr.querySelector('rect').style.strokeDashoffset = 1 - clamp(k, 0, 1);
    v.set(o.x, o.y + 0.12, o.z).project(this.g.cam.cam);
    const W = innerWidth,
      H = innerHeight;
    const x = clamp((v.z < 1 ? v.x * 0.5 + 0.5 : 0.5) * W, W * 0.2, W * 0.74),
      y = clamp((v.z < 1 ? -v.y * 0.5 + 0.5 : 0.6) * H, H * 0.24, H * 0.78);
    this.px = this.px === undefined || this.pf !== o ? x : this.px + (x - this.px) * 0.4;
    this.py = this.pf !== o ? y : this.py + (y - this.py) * 0.4;
    this.pf = o;
    this.pr.style.transform = `translate(${this.px.toFixed(1)}px,${this.py.toFixed(1)}px)`;
  }

  update(dt) {
    const g = this.g,
      p = g.player,
      i = g.inv,
      T = this.t;
    for (const k in T) T[k] = Math.max(0, T[k] - dt);
    // crosshair opens with the real spread, so it never lies about where a round can go
    const aim = p.aiming ? 1 : 0;
    this.xh.style.opacity = aim * clamp(p.aimW * 1.6 - 0.5, 0, 1);
    if (aim) {
      const r = ((Math.tan(p.spread()) / Math.tan((g.cam.cam.fov * Math.PI) / 360)) * innerHeight) / 2 + 3,
        c = this.xh.children;
      c[0].style.left = -r - 7 + 'px';
      c[1].style.left = r + 'px';
      c[2].style.top = -r - 7 + 'px';
      c[3].style.top = r + 'px';
    }
    this.hitm.style.opacity = T.hit > 0 ? T.hit / 0.16 : 0;

    // health and stamina
    if (p.hp !== this.lastHp) {
      this.lastHp = p.hp;
      T.hp = 4;
    }
    this.ghost += (p.hp - this.ghost) * Math.min(1, dt * (this.ghost > p.hp ? 1.6 : 12));
    const show = T.hp > 0 || p.stam < 97 || p.hp < 45 || p.bleed > 0;
    this.vit.style.opacity = show ? 1 : 0;
    this.vit.classList.toggle('low', p.hp < 30);
    const hp = this.vit.children[1];
    hp.children[1].style.transform = `scaleX(${clamp(p.hp / 100, 0, 1)})`;
    hp.children[0].style.transform = `scaleX(${clamp(this.ghost / 100, 0, 1)})`;
    this.vit.children[2].style.transform = `scaleX(${p.stam / 100})`;
    this.vit.children[2].style.opacity = p.stam < 97 ? 1 : 0;
    const tag = p.bleed > 0 ? (i.has('bandage') || i.has('medkit') ? 'Bleeding. H to bandage' : 'Bleeding') : p.healT >= 0 ? 'Dressing wounds' : '';
    if (tag !== this.tag) {
      this.tag = tag;
      this.vit.children[0].textContent = tag;
    }

    // weapon panel
    const sig = [
      p.weapon,
      i.mag,
      i.count('ammo'),
      p.melee,
      i.meleeState?.hp,
      g.throwSel,
      i.count(g.throwSel),
      i.count('bandage') + i.count('medkit') + i.count('pills'),
    ].join();
    if (sig !== this.last) {
      if (this.last) T.gun = 3.2;
      this.last = sig;
      this.drawGun(p, i);
    }
    if (p.aiming || p.reloadT >= 0) T.gun = Math.max(T.gun, 1.2);
    this.gun.style.opacity = T.gun > 0 ? 1 : 0;

    // objective
    if (this.obj && (this.dirty || (T.obj > 0 && g.frame % 20 === 0))) {
      const o = OBJ[this.obj];
      this.ob.children[0].textContent = o.t;
      this.ob.children[1].textContent = o.s(g);
    }
    this.dirty = false;
    this.ob.style.opacity = T.obj > 0 ? 1 : 0;
    this.tst.style.opacity = T.toast > 0 ? 1 : 0;
    if (T.ban <= 1) this.ban.style.opacity = 0;
    if (this.lines.length && T.sub <= 0) {
      const l = this.lines[0];
      if (g.time >= l.at) {
        this.lines.shift();
        this.subs.innerHTML = `<b>${l.who}</b>${l.text}`;
        T.sub = l.len;
      }
    }
    this.subs.style.opacity = T.sub > 0.3 ? 1 : 0;

    const gr = p.state === 'grabbed';
    this.grab.style.opacity = gr ? 1 : 0;
    if (gr) this.grab.querySelector('b').style.transform = `scaleX(${clamp(p.grab, 0, 1)})`;
    this.drawSense(dt);
  }
  drawGun(p, i) {
    const [n, w, c, q] = this.gun.children,
      gun = p.weapon === 'pistol' && i.has('pistol'),
      m = i.meleeState;
    n.innerHTML = gun ? `${i.mag}<small>${i.count('ammo')}</small>` : '';
    w.textContent = gun ? (i.up.suppressor && i.supHp > 0 ? `Suppressor, ${i.supHp} shots left` : '') : m ? MELEE[m.id].name : 'Bare hands';
    w.className = 'w' + (gun && i.mag + i.count('ammo') < 6 ? ' warn' : '');
    c.style.display = !gun && m ? '' : 'none';
    if (m) c.firstChild.style.width = (m.hp / MELEE[m.id].dur) * 100 + '%';
    const heal = i.count('bandage') + i.count('medkit') + i.count('pills'),
      th = i.count(this.g.throwSel);
    q.innerHTML =
      (heal ? `<span>H <b>Heal ${heal}</b></span>` : '') +
      (th ? `<span>G <b>${{ bottle: 'Bottle', molotov: 'Firebomb', lure: 'Toy lure' }[this.g.throwSel]} ${th}</b></span>` : '');
  }
  // arcs around the centre: who is starting to notice you, and where the last blow came from
  drawSense(dt) {
    const c = this.sc,
      g = this.g,
      p = g.player,
      any = this.hurts.length || g.zombies.list.some(z => !z.aware && z.detect > 0.06);
    if (!any && !this.sd) return;
    this.sd = any;
    c.clearRect(0, 0, 420, 420);
    if (!any) return;
    const arc = (a, w, r, col, lw) => {
      const t = -wrap(a - g.cam.yaw) - Math.PI / 2;
      c.beginPath();
      c.arc(210, 210, r, t - w, t + w);
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.stroke();
    };
    for (const z of g.zombies.list)
      if (!z.aware && !z.dead && z.detect > 0.06) {
        const k = clamp(z.detect, 0, 1),
          a = Math.atan2(z.x - p.x, z.z - p.z);
        arc(a, 0.16, 178, `rgba(0,0,0,${0.35 * k + 0.1})`, 8);
        arc(a, 0.16 * k, 178, k > 0.66 ? `rgba(232,163,61,${0.5 + 0.5 * k})` : `rgba(233,228,214,${0.35 + 0.5 * k})`, 4);
      }
    this.hurts = this.hurts.filter(h => (h.t -= dt) > 0);
    for (const h of this.hurts) arc(h.a, 0.3, 196, `rgba(194,69,45,${Math.min(1, h.t)})`, 6);
  }
}
