// Weapon models and the hand poses that hold them. Data for each weapon lives here; behaviour lives in player.js and combat.js.
import { B } from '../anim/clips.js';
import { qbasis, qmul, qrot, axis } from '../anim/quat.js';
import * as THREE from 'three';

// maps weapon axes into the canonical right-hand frame (fingers −X, palm −Y, thumb +Z)
const GUN = qbasis(-1, 0, 0, 0, 0, 1, 0, 1, 0),
  CLUB = qbasis(0, -1, 0, 0, 0, 1, -1, 0, 0),
  WRENCH = qbasis(-1, 0, 0, 0, 0, 1, 0, 1, 0);
export const PISTOL = {
  id: 'pistol',
  name: 'M9 service pistol',
  parts: ['pistol_body', 'pistol_slide', 'pistol_mag', 'pistol_hammer', 'pistol_trigger'],
  mag: 15,
  dmg: 38,
  rpm: 330,
  recoil: 1,
  spread: 0.01,
  noise: 34,
  muzzle: [0.178, 0.063, 0],
  eject: [0.02, 0.07, 0.012],
  grip: [-0.006, 0.004, 0],
  q: GUN,
  palm: [-0.075, -0.03, 0.012],
};
export const MELEE = {
  bat: {
    id: 'bat',
    name: 'Ash baseball bat',
    prop: 'baseball_bat',
    dmg: 44,
    reach: 1.02,
    two: 1,
    speed: 1.15,
    stam: 13,
    dur: 34,
    knock: 1.15,
    kind: 'blunt',
    grip: [0, -0.1, 0],
    off: [0, -0.195, 0],
    tip: 0.62,
    q: CLUB,
    snd: 'hitwood',
  },
  crowbar: {
    id: 'crowbar',
    name: 'Crowbar',
    prop: 'crowbar_01',
    dmg: 36,
    reach: 0.82,
    two: 0,
    speed: 1.3,
    stam: 10,
    dur: 90,
    knock: 0.85,
    kind: 'blunt',
    grip: [0.004, -0.2, 0],
    off: [0.004, -0.26, 0],
    tip: 0.24,
    q: CLUB,
    snd: 'hitmetal',
    pry: 1,
  },
  hatchet: {
    id: 'hatchet',
    name: 'Camp hatchet',
    prop: 'hatchet',
    dmg: 58,
    reach: 0.72,
    two: 0,
    speed: 1.35,
    stam: 10,
    dur: 26,
    knock: 0.6,
    kind: 'edge',
    grip: [0, -0.01, 0],
    off: [0, -0.05, 0],
    tip: 0.19,
    q: CLUB,
    snd: 'hitmetal',
  },
  machete: {
    id: 'machete',
    name: 'Machete',
    prop: 'machete',
    dmg: 54,
    reach: 0.92,
    two: 0,
    speed: 1.4,
    stam: 9,
    dur: 24,
    knock: 0.45,
    kind: 'edge',
    grip: [0, -0.07, 0.004],
    off: [0, -0.13, 0],
    tip: 0.5,
    q: CLUB,
    snd: 'hitmetal',
  },
  wrench: {
    id: 'wrench',
    name: 'Pipe wrench',
    prop: 'pipe_wrench',
    dmg: 48,
    reach: 0.76,
    two: 0,
    speed: 1.05,
    stam: 13,
    dur: 110,
    knock: 1.1,
    kind: 'blunt',
    grip: [0, -0.12, 0],
    off: [0, -0.17, 0],
    tip: 0.18,
    q: WRENCH,
    snd: 'hitmetal',
  },
  sledge: {
    id: 'sledge',
    name: 'Sledgehammer',
    prop: 'sledgehammer_01',
    dmg: 105,
    reach: 1.06,
    two: 1,
    speed: 0.82,
    stam: 24,
    dur: 80,
    knock: 2.2,
    kind: 'blunt',
    grip: [0, -0.34, 0],
    off: [0, -0.6, 0],
    tip: 0.22,
    q: CLUB,
    snd: 'hitmetal',
    breach: 1,
  },
};
const V = new Float32Array(4),
  Qw = new Float32Array(4);

export class PistolModel {
  constructor(g) {
    this.d = PISTOL;
    this.m = g.dyn.prop(PISTOL.parts);
    this.slide = 0;
    this.magOut = 0;
    this.trigger = 0;
    this.pos = [0, 0, 0];
    this.q = new Float32Array([1, 0, 0, 0]);
    const cyl = (r, h, x, y) => {
      const c = new THREE.CylinderGeometry(r, r, h, 20);
      c.rotateZ(Math.PI / 2);
      c.translate(x, y, 0);
      return c;
    };
    const mat = g.dyn.matFor('L:steel_dark');
    mat.uniforms.uTint.value.set(0.35, 0.35, 0.37);
    this.sup = g.dyn.group([{ g: cyl(0.0155, 0.135, 0.242, 0.062), m: mat, n: 'sup' }]);
    this.sup.visible = false;
    this.spare = g.dyn.prop('pistol_mag');
    this.spare.visible = false;
    const lens = g.dyn.matFor('L:plastic_black');
    const lz = new THREE.BoxGeometry(0.052, 0.022, 0.022);
    lz.translate(0.108, 0.026, 0);
    this.laser = g.dyn.group([{ g: lz, m: lens, n: 'laser' }]);
    this.laser.visible = false;
  }
  set visible(v) {
    this.m.visible = v;
    this.sup.visible = v && !!this.supOn;
    this.laser.visible = v && !!this.laserOn;
    if (!v) this.spare.visible = false;
  }
  get visible() {
    return this.m.visible;
  }
  // hand: joint index holding the weapon
  attach(rig, room) {
    const d = this.d,
      h = B.rhand,
      G = rig.G,
      P = rig.P;
    qmul(Qw, 0, G, h * 4, d.q, 0);
    qrot(V, 0, G, h * 4, ...d.palm);
    const p = [P[h * 3] + V[0], P[h * 3 + 1] + V[1], P[h * 3 + 2] + V[2]];
    qrot(V, 0, Qw, 0, ...d.grip);
    this.place(p[0] - V[0], p[1] - V[1], p[2] - V[2], Qw, room);
  }
  place(x, y, z, q, room) {
    this.pos[0] = x;
    this.pos[1] = y;
    this.pos[2] = z;
    this.q.set(q);
    for (const s of [this.m, this.sup, this.laser]) s.set(x, y, z, q, 1, room);
    for (const p of this.m.parts) {
      if (p.n === 'pistol_slide' || p.n === 'pistol_hammer')
        p.local = (p.local || new THREE.Matrix4()).makeTranslation(p.n === 'pistol_slide' ? -0.036 * this.slide : 0, 0, 0);
      if (p.n === 'pistol_mag') {
        p.local = (p.local || new THREE.Matrix4()).makeTranslation(0.0935 - 0.02 * this.magOut, -0.12 * this.magOut, 0);
      }
    }
  }
  point(v, out = [0, 0, 0]) {
    qrot(V, 0, this.q, 0, ...v);
    out[0] = this.pos[0] + V[0];
    out[1] = this.pos[1] + V[1];
    out[2] = this.pos[2] + V[2];
    return out;
  }
  dir(v, out = [0, 0, 0]) {
    qrot(V, 0, this.q, 0, ...v);
    out[0] = V[0];
    out[1] = V[1];
    out[2] = V[2];
    return out;
  }
}
export class MeleeModel {
  constructor(g, id) {
    this.d = MELEE[id];
    this.m = g.dyn.prop(this.d.prop);
    this.pos = [0, 0, 0];
    this.q = new Float32Array([1, 0, 0, 0]);
    this.palm = [-0.078, -0.032, 0.0];
  }
  set visible(v) {
    this.m.visible = v;
  }
  get visible() {
    return this.m.visible;
  }
  attach(rig, room, tilt = 0) {
    const d = this.d,
      h = B.rhand,
      G = rig.G,
      P = rig.P;
    qmul(Qw, 0, G, h * 4, d.q, 0);
    if (tilt) {
      const c = new Float32Array(4);
      qmul(c, 0, Qw, 0, axis(1, 0, 0, tilt), 0);
      Qw.set(c);
    }
    qrot(V, 0, G, h * 4, ...this.palm);
    const p = [P[h * 3] + V[0], P[h * 3 + 1] + V[1], P[h * 3 + 2] + V[2]];
    qrot(V, 0, Qw, 0, ...d.grip);
    this.pos[0] = p[0] - V[0];
    this.pos[1] = p[1] - V[1];
    this.pos[2] = p[2] - V[2];
    this.q.set(Qw);
    this.m.set(...this.pos, Qw, 1, room);
  }
  point(v, out = [0, 0, 0]) {
    qrot(V, 0, this.q, 0, ...v);
    out[0] = this.pos[0] + V[0];
    out[1] = this.pos[1] + V[1];
    out[2] = this.pos[2] + V[2];
    return out;
  }
  dispose() {
    this.m.dispose();
  }
}
