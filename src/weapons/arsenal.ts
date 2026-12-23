import * as THREE from 'three';
import { beamTime, BLUE, RED } from '../shared/arts';
import type { Lasting, Shot } from '../sim/protocol';
import {
  BLUE_CAST,
  BLUE_CRUSH,
  BLUE_HOLD,
  BLUE_LEAVES,
  COCKED as COCKPOSE,
  LOW as LOWPOSE,
  DRAW,
  FRAG_OVER,
  FRAG_PRIME,
  FRAG_UNDER,
  GATE_END,
  GATE_HOLD,
  GATE_OPEN,
  GATE_RAIN,
  HOLLOW_FIRE,
  HOLLOW_FORM,
  HOLLOW_HOLD,
  HOLLOW_LEAVES,
  HOLLOW_TIMES,
  KAME_CHARGE,
  KAME_END,
  KAME_FIRE,
  KAME_FLOW,
  KAME_LEAVES,
  KAME_TIMES,
  LOAD_ANGLE,
  mglReload,
  MGL_FIRE,
  RED_SHOT,
  RED_TIMES,
  RPG_FIRE,
  RPG_RELOAD,
  STICKY_THROW,
  SWING,
  type Anchor,
  type Clip,
  type HandKey,
  type PartKey,
} from './clips';
import { mixPose, POSES, type HandPose, type PoseName } from './hands';
import { HOLDS, REMOTE, type Stance, type WeaponId } from './holds';
import { chamber, DRUM } from './models';
import { blend, matrix, smooth, Spring, track, type Six } from './pose';

const M4 = THREE.Matrix4,
  V3 = THREE.Vector3,
  clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x)),
  damp = (k: number, dt: number): number => 1 - Math.exp(-k * dt),
  HIDE = new M4().makeScale(0, 0, 0);
/** Vertical field of view the weapons are posed for. */
export const HELD_FOV = 55;
export const NAMES: Record<WeaponId, string> = {
  rpg: 'RPG-7',
  mgl: 'M32 launcher',
  frag: 'M67 grenade',
  sticky: 'Sticky charge',
  purple: 'Hollow Purple',
  kame: 'Kamehameha',
  limitless: 'Blue and Red',
  gate: 'Gate of Babylon',
};
export const ORDER: readonly WeaponId[] = ['rpg', 'mgl', 'frag', 'sticky', 'purple', 'kame', 'limitless', 'gate'];
/** Attacks that need bare hands only. */
export type Art = 'purple' | 'kame' | 'limitless' | 'gate';
const ARTS: ReadonlySet<WeaponId> = new Set<Art>(['purple', 'kame', 'limitless', 'gate']);
/** Case rims rest on the back of the drum. */
const RIM = -DRUM.d0 + 0.0036;
const CAPACITY: Record<WeaponId, number> = {
  rpg: 1,
  mgl: 6,
  frag: 1,
  sticky: 1,
  purple: 1,
  kame: 1,
  limitless: 1,
  gate: 1,
};
export const FRAG_FUSE = 4.2;
/** Seconds between two Hollow Purples, between two beams, and between two rains of blades. */
const REST = 1.3,
  PAUSE = 0.9,
  DROUGHT = 5;

export interface Controls {
  fire: boolean;
  firePressed: boolean;
  aim: boolean;
  aimPressed: boolean;
  reload: boolean;
}
/** How the player moves this frame; angles in radians. */
export interface Motion {
  speed: number;
  vy: number;
  grounded: boolean;
  crouch: number;
  sprint: boolean;
  dyaw: number;
  dpitch: number;
  side: number;
}
export interface ArsenalHost {
  /** Launch or throw; `from` is the muzzle or hand in view space, `v` the speed forward and up. */
  shoot(kind: Shot, from: THREE.Vector3, forward: number, up: number, fuse: number): void;
  /** Muzzle blast at `front`, and at `back` for the recoilless launcher. View space. */
  blast(kind: 'rocket' | 'shell', front: THREE.Vector3, back: THREE.Vector3): void;
  detonate(): void;
  /** The two orbs became one at `at`. */
  merge(at: THREE.Vector3): void;
  /** Let go of an attack that lasts. */
  end(kind: Lasting): void;
  /** Open portals around the player that fire for as long as they are wanted. */
  gates(on: boolean): void;
  /** Open the sky over what the player looks at. */
  rain(): void;
  cue(name: string): void;
}
interface Hand {
  m: THREE.Matrix4;
  pose: HandPose;
  elbow: THREE.Vector3;
  on: boolean;
}
interface Case {
  v: THREE.Vector3;
  w: THREE.Vector3;
  m: THREE.Matrix4;
  t: number;
}

/** Energy between the hands, in view space. */
export interface HandOrb {
  /** One of `Tone`. */
  tone: number;
  p: THREE.Vector3;
  r: number;
  power: number;
}

/** Weapon handling: what is held, loaded and happening, and where every part of it is this frame. */
export class Arsenal {
  id: WeaponId = 'rpg';
  private next: WeaponId = 'rpg';
  clip: Clip | null = null;
  private t = 0;
  private cueAt = 0;
  /** Node transforms in view space, scaled to nothing when hidden. */
  readonly nodes = Array.from({ length: 16 }, () => new M4());
  readonly right: Hand = { m: new M4(), pose: POSES.ready, elbow: new V3(), on: true };
  readonly left: Hand = { m: new M4(), pose: POSES.fist, elbow: new V3(), on: true };
  readonly remote = [new M4(), new M4()];
  readonly gun = new M4();
  private readonly body = new M4();
  /** 0 hip, 1 looking through the sight; blend towards running; 1 raised, 0 put away. */
  aim = 0;
  private run = 0;
  private raise = 0;
  lowered = false;
  /** Rounds: one rocket, six chambers. */
  rocket = true;
  readonly live = [true, true, true, true, true, true];
  readonly spent = [false, false, false, false, false, false];
  top = 0;
  private cocked = true;
  private held = false;
  private pinOut = false;
  private cook = 0;
  private under = false;
  private inHand = true;
  private queued = false;
  private squeeze = 0;
  private since = 9;
  private readonly recoil = new Spring(6, 4.2, 0.55);
  private readonly follow = new Spring(6, 3.4, 0.8);
  private readonly sway = new Spring(3, 2.5, 0.6);
  private readonly kick = new Spring(3, 2.4, 0.72);
  private readonly drum = new Spring(1, 5.5, 0.6);
  private phase = 0;
  private bob = 0;
  private breath = 0;
  private drop = 0;
  private readonly cases: (Case | null)[] = [null, null, null, null, null, null];
  /** Camera offset from recoil: pitch, yaw, roll. */
  get view(): Float64Array {
    return this.kick.x;
  }
  get ammo(): number {
    return this.id === 'rpg' ? (this.rocket ? 1 : 0) : this.id === 'mgl' ? this.live.filter(Boolean).length : 1;
  }
  get capacity(): number {
    return CAPACITY[this.id];
  }
  /** Remaining share of the grenade's fuse once it burns, else null. */
  get fuse(): number | null {
    return this.id === 'frag' && this.cook > 0 ? 1 - this.cook / FRAG_FUSE : null;
  }
  /** Orbs between the hands, and how strongly they draw the world in. */
  readonly orbs: HandOrb[] = [];
  charge = 0;
  /** The other hand's own action, running beside `clip`. */
  private aside: { clip: Clip; t: number; cue: number } | null = null;
  /** Seconds the beam goes on, how long it has, and how strongly it was charged. */
  flow = 0;
  private flowed = 0;
  power = 0;
  /** Seconds a Blue has been led, and since the last rain of blades. */
  private led = 0;
  private dry = DROUGHT;
  /** Progress of a Hollow Purple or Kamehameha, 1 = complete, else null. */
  get formed(): number | null {
    if (this.clip === KAME_CHARGE) return clamp((this.t - KAME_TIMES.lit) / (KAME_TIMES.full - KAME_TIMES.lit), 0, 1);
    if (this.flow > 0) return this.flow / beamTime(this.power);
    return this.clip === HOLLOW_FORM ? this.t / HOLLOW_FORM.len : this.clip === HOLLOW_HOLD ? 1 : null;
  }
  /** 1 while the weapon is up, 0 when it is put away. */
  get raiseShown(): number {
    return this.raise;
  }
  get busy(): boolean {
    return this.clip === RPG_RELOAD || (this.id === 'mgl' && !!this.clip && this.clip !== MGL_FIRE);
  }
  get switching(): boolean {
    return this.next !== this.id;
  }
  /** Share of the picture covered by the rocket launcher's telescope. */
  get scope(): number {
    return this.id === 'rpg' ? smooth((this.aim - 0.72) / 0.25) : 0;
  }

  constructor(private readonly host: ArsenalHost) {}

  select(id: WeaponId): void {
    if (this.next !== id && !this.pinOut) {
      this.next = id;
      if (this.clip && this.busy) this.clip = null;
    }
  }
  cycle(d: number): void {
    this.select(ORDER[(ORDER.indexOf(this.next) + d + ORDER.length) % ORDER.length]!);
  }
  /** Put everything back to full, for a rebuilt castle. */
  refill(): void {
    this.rocket = this.cocked = true;
    this.live.fill(true);
    this.spent.fill(false);
    this.clip = null;
    this.pinOut = this.held = false;
    this.cook = 0;
    this.inHand = true;
    this.aside = null;
    this.flow = 0;
    this.dry = DROUGHT;
  }

  private play(c: Clip): void {
    this.clip = c;
    this.t = 0;
    this.cueAt = 0;
  }
  private dial(name: string, idle: number): number {
    const k = this.clip?.dials?.[name];
    return k ? track(k, this.t, TMP)[0]! : idle;
  }
  /** Peak displacement for a kick of the weapon: position, then rotation. */
  private bump(p: Six): void {
    for (let i = 0; i < 6; i++) this.recoil.v[i]! += p[i]! * 4.2 * 6.283 * 1.92;
  }
  private jolt(pitch: number, yaw: number, roll: number): void {
    [pitch, yaw, roll].forEach((x, i) => {
      this.kick.v[i]! += x * 2.4 * 6.283 * 2.1;
    });
  }
  /** The player's feet hit the ground. */
  land(speed: number): void {
    const k = clamp(speed / 9, 0, 1);
    this.bump([0, -0.05 * k, 0.01 * k, -0.1 * k, 0, 0.03 * k]);
    this.jolt(-0.035 * k, 0, 0.01 * k);
  }
  /** Pushed by an explosion, 0..1. */
  shake(k: number): void {
    const s = Math.random() < 0.5 ? -1 : 1;
    this.bump([0.02 * k * s, -0.03 * k, 0.03 * k, 0.12 * k, 0.05 * k * s, -0.1 * k * s]);
  }
  footstep(): void {
    this.phase = Math.round(this.phase / Math.PI) * Math.PI;
  }

  // ---------------------------------------------------------------- actions
  private onCue(name: string): void {
    const h = this.host;
    if (name === 'launch') {
      const front = new V3(),
        back = new V3();
      if (this.id === 'rpg') {
        front.set(0, 0, -0.36).applyMatrix4(this.gun);
        back.set(0, 0, 0.64).applyMatrix4(this.gun);
        h.shoot('rocket', front, 72, 0, 6);
        h.blast('rocket', front, back);
        this.rocket = this.cocked = false;
        this.bump([0, 0.012, 0.055, 0.06, 0.012, -0.05]);
        this.jolt(0.022, -0.004, 0.012);
      } else {
        front.set(0, DRUM.y + DRUM.r, -0.52).applyMatrix4(this.gun);
        h.shoot('shell', front, 70, 0, 6);
        h.blast('shell', front, front);
        this.live[this.top] = false;
        this.spent[this.top] = true;
        const s = this.aim > 0.5 ? 0.7 : 1;
        this.bump([0, 0.006 * s, 0.06 * s, 0.11 * s, 0.012, 0.03 * s]);
        this.jolt(0.017 * s, 0.003 * (Math.random() - 0.5), 0.006);
      }
      this.since = 0;
      h.cue(this.id === 'rpg' ? 'rpg.fire' : 'mgl.fire');
      return;
    }
    if (name === 'turn') {
      this.top = (this.top + 1) % 6;
      h.cue('mgl.turn');
      return;
    }
    if (name === 'eject') {
      this.spent.forEach((s, i) => {
        if (!s) return;
        this.spent[i] = false;
        const m = this.nodes[10 + i]!.clone(),
          z = new V3().setFromMatrixColumn(m, 2);
        this.cases[i] = {
          m,
          v: z.multiplyScalar(0.9 + Math.random() * 0.5).add(new V3((Math.random() - 0.5) * 0.15, -0.2, 0)),
          w: new V3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 5, 0),
          t: 0,
        };
      });
      h.cue('mgl.eject');
      return;
    }
    if (name.startsWith('insert:')) {
      this.live[Number(name.slice(7))] = true;
      this.top = Number(name.slice(7));
      h.cue('mgl.insert');
      return;
    }
    if (name === 'release') {
      const p = new V3(0, 0, 0).applyMatrix4(this.gun),
        sticky = this.id === 'sticky';
      if (this.id === 'kame') {
        h.shoot('beam', p, 1, 0, this.power);
        h.cue('kame.fire');
        this.flow = beamTime(this.power);
        this.flowed = 0;
        this.bump([0, 0.02, 0.1, 0.14, 0, 0]);
        this.jolt(0.045, 0.004, 0.014);
        return;
      }
      if (this.id === 'purple') {
        h.shoot('purple', p, 1, 0, 0);
        h.cue('purple.fire');
        this.since = 0;
        this.bump([0, 0.02, 0.09, 0.16, 0.02, -0.05]);
        this.jolt(0.05, 0.008, -0.022);
        return;
      }
      this.inHand = false;
      if (sticky) h.shoot('sticky', p, 14.5, 2, 1e9);
      else {
        h.shoot('frag', p, this.under ? 8.5 : 17, this.under ? 2.4 : 2.6, Math.max(0.05, FRAG_FUSE - this.cook));
        h.cue('frag.lever');
      }
      this.pinOut = false;
      this.cook = 0;
      return;
    }
    if (name === 'merge') {
      h.merge(new V3().setFromMatrixPosition(this.gun));
      h.cue('purple.merge');
      this.bump([0, 0.012, 0.03, 0.05, 0, 0]);
      this.jolt(0.016, 0, 0.01);
      return;
    }
    if (name === 'blue') {
      h.shoot('blue', this.palm(this.right), 1, 0, 0);
      h.cue('blue.fire');
      this.led = 0;
      this.bump([0, 0.012, 0.03, 0.05, 0.02, 0]);
      return;
    }
    if (name === 'red') {
      h.shoot('red', this.tip(this.left), RED.speed, 0, 0);
      h.cue('red.fire');
      this.bump([-0.01, 0.02, 0.05, 0.1, -0.03, 0.04]);
      this.jolt(0.03, -0.012, 0.012);
      return;
    }
    if (name === 'gate.open') h.gates(true);
    if (name === 'gate.sky') h.rain();
    if (name === 'pin') {
      this.pinOut = true;
      h.cue('frag.pin');
      return;
    }
    if (name === 'lock' && this.id === 'rpg') this.rocket = true;
    if (name === 'cock') this.cocked = true;
    if (name === 'close') {
      const n = this.live.indexOf(true);
      if (n >= 0) {
        while (this.live[(this.top + 5) % 6]) {
          this.top = (this.top + 5) % 6;
          if (this.top === n) break;
        }
      }
    }
    h.cue(
      name.includes('.')
        ? name
        : name === 'cloth' || name === 'pouch' || name === 'swing'
          ? name
          : `${this.id}.${name}`,
    );
  }
  private finished(): void {
    const c = this.clip;
    this.clip = null;
    const next =
      c === HOLLOW_FORM
        ? HOLLOW_HOLD
        : c === KAME_FIRE
          ? KAME_FLOW
          : c === BLUE_CAST
            ? BLUE_HOLD
            : c === GATE_OPEN
              ? GATE_HOLD
              : null;
    if (next) {
      this.play(next);
      return;
    }
    if (c === FRAG_PRIME) {
      this.held = true;
      return;
    }
    if (c === FRAG_OVER || c === FRAG_UNDER || c === STICKY_THROW) {
      this.inHand = true;
      this.play(DRAW);
    }
  }
  private reload(): void {
    if (this.id === 'rpg' && !this.rocket) this.play(RPG_RELOAD);
    if (this.id === 'mgl' && this.live.includes(false)) {
      const e: number[] = [];
      for (let i = 0; i < 6; i++) {
        const c = (this.top + i) % 6;
        if (!this.live[c]) e.push(c);
      }
      this.loading = e;
      this.play(mglReload(e, this.spent.includes(true), (c, back) => this.breech(c, back)));
    }
  }
  private loading: number[] = [];
  /** Where chamber `c` sits in gun space when it faces the loading hand, `back` metres behind the drum. */
  private breech(c: number, back: number): Six {
    void c;
    const a = LOAD_ANGLE,
      cs = Math.cos(SWING),
      sn = Math.sin(SWING),
      hx = DRUM.hinge[0],
      hy = DRUM.hinge[1],
      x = -hx,
      y = DRUM.y - hy;
    return [
      hx + x * cs - y * sn + Math.cos(a) * DRUM.r,
      hy + x * sn + y * cs + Math.sin(a) * DRUM.r,
      RIM - 0.014 + back,
      0,
      0,
      0,
    ];
  }

  /** Break off whatever the hands were doing. */
  private letDown(): void {
    const { host, clip } = this;
    if (this.id === 'purple' ? this.formed !== null : clip === KAME_CHARGE) host.cue('purple.fizzle');
    if (this.flow > 0) host.end('beam');
    if (clip === BLUE_HOLD) host.end('blue');
    if (clip === GATE_OPEN || clip === GATE_HOLD) host.gates(false);
    this.flow = 0;
    this.clip = this.aside = null;
  }
  private kame(c: Controls, dt: number): void {
    if (this.queued && !this.clip && this.since > PAUSE) {
      this.queued = false;
      this.play(KAME_CHARGE);
    } else if (this.clip && this.clip !== KAME_END) this.queued = false;
    if (this.clip === KAME_CHARGE && !c.fire && this.t >= KAME_TIMES.least) {
      this.power = this.formed ?? 0;
      this.play(KAME_FIRE);
    }
    if (this.flow <= 0) return;
    this.flow -= dt;
    this.flowed += dt;
    // The hands have trouble holding it.
    const k = 0.5 + 0.5 * this.power;
    for (let i = 0; i < 6; i++)
      this.recoil.v[i]! += (Math.random() - 0.5) * k * (i < 3 ? 0.13 : 0.55) * Math.sqrt(dt * 60);
    if ((c.firePressed || c.aimPressed) && this.flowed > 0.5) {
      this.host.end('beam');
      this.flow = 0;
    }
    if (this.flow <= 0) {
      this.flow = this.since = 0;
      this.play(KAME_END);
    }
  }
  private limitless(c: Controls, dt: number): void {
    if (this.queued && !this.clip) {
      this.queued = false;
      this.play(BLUE_CAST);
    } else if (this.clip) this.queued = false;
    if (this.clip === BLUE_HOLD) {
      this.led += dt;
      const age = this.led + BLUE_CAST.len - BLUE_LEAVES;
      if ((!c.fire && age > BLUE.least) || age > BLUE.most) {
        this.host.end('blue');
        this.host.cue('blue.crush');
        this.play(BLUE_CRUSH);
      }
    }
    if (c.aimPressed && !this.aside) this.aside = { clip: RED_SHOT, t: 0, cue: 0 };
  }
  private gate(c: Controls, dt: number): void {
    this.dry += dt;
    if (this.queued && (!this.clip || this.clip === GATE_END)) {
      this.queued = false;
      this.play(GATE_OPEN);
    } else if (this.clip) this.queued = false;
    const on = this.clip === GATE_HOLD;
    if (c.aimPressed && this.dry > DROUGHT && (!this.clip || on || this.clip === GATE_END)) {
      if (on) this.host.gates(false);
      this.dry = 0;
      this.play(GATE_RAIN);
    } else if (on && !c.fire) {
      this.host.gates(false);
      this.play(GATE_END);
    }
  }

  private act(c: Controls, dt: number): void {
    const ready = this.raise > 0.97 && this.next === this.id && !this.lowered;
    if (this.since < 9) this.since += dt;
    if (!ready) {
      this.queued = false;
      // Hands go down: what they were making falls apart.
      if (ARTS.has(this.id) && (this.clip || this.aside)) this.letDown();
      return;
    }
    if (c.firePressed) this.queued = true;
    if (this.id === 'rpg') {
      if (!this.clip) {
        if (this.queued && this.rocket && this.run < 0.35) {
          this.queued = false;
          this.play(RPG_FIRE);
        } else if (!this.rocket && (c.reload || this.queued || this.since > 0.5)) {
          this.queued = false;
          this.reload();
        }
      }
    } else if (this.id === 'mgl') {
      const any = this.live.includes(true),
        firing = this.clip === MGL_FIRE;
      if (this.clip && !firing) {
        if (this.queued) this.queued = false;
      } else if (this.queued && (!firing || this.t > 0.24)) {
        this.queued = false;
        if (any && this.run < 0.35) {
          while (!this.live[this.top]) this.top = (this.top + 1) % 6;
          this.play(MGL_FIRE);
        } else if (!any) this.reload();
      } else if (!firing && (c.reload || (!any && this.since > 0.55))) this.reload();
    } else if (this.id === 'frag') {
      if (!this.clip && !this.held && (this.queued || c.aimPressed) && this.inHand) {
        this.under = !this.queued;
        this.queued = false;
        this.play(FRAG_PRIME);
      }
      if (this.pinOut) {
        this.cook += dt;
        if (this.cook >= FRAG_FUSE - 0.06) {
          this.held = false;
          this.clip = null;
          this.onCue('release');
          this.inHand = true;
          this.play(DRAW);
          return;
        }
      }
      if (this.held && !(this.under ? c.aim : c.fire)) {
        this.held = false;
        this.play(this.under ? FRAG_UNDER : FRAG_OVER);
      }
    } else if (this.id === 'sticky') {
      if (!this.clip && this.queued) {
        this.queued = false;
        this.play(STICKY_THROW);
      }
      if (c.aimPressed && this.squeeze <= 0) this.squeeze = 0.42;
    } else if (this.id === 'kame') this.kame(c, dt);
    else if (this.id === 'limitless') this.limitless(c, dt);
    else if (this.id === 'gate') this.gate(c, dt);
    else {
      if (this.queued && !this.clip && this.since > REST) {
        this.queued = false;
        this.play(HOLLOW_FORM);
      } else if (this.clip && this.clip !== HOLLOW_FIRE) this.queued = false;
      if (this.clip === HOLLOW_HOLD && !c.fire) this.play(HOLLOW_FIRE);
      if (c.aimPressed) this.host.end('purple');
    }
    if (this.squeeze > 0) {
      const was = this.squeeze;
      this.squeeze -= dt;
      if (was > 0.3 && this.squeeze <= 0.3) {
        this.host.cue('sticky.clack');
        this.host.detonate();
      }
    }
  }

  // ---------------------------------------------------------------- per frame
  update(dt: number, c: Controls, m: Motion): void {
    this.raise = clamp(this.raise + (this.next !== this.id || this.lowered ? -dt / 0.2 : dt / 0.34), 0, 1);
    if (this.raise === 0 && this.next !== this.id) {
      this.id = this.next;
      this.clip = this.aside = null;
      this.held = this.pinOut = false;
      this.cook = 0;
      this.inHand = true;
      this.aim = 0;
      this.follow.set(ZERO);
      this.recoil.set(ZERO);
      this.drum.set([-this.top * (Math.PI / 3)]);
      this.host.cue(`${this.id}.raise`);
    }
    if (this.clip) {
      this.t += dt;
      const k = this.clip;
      while (this.clip === k && this.cueAt < k.cues.length && this.t >= k.cues[this.cueAt]![0])
        this.onCue(k.cues[this.cueAt++]![1]);
      if (this.clip === k && this.t >= k.len) this.finished();
    }
    const o = this.aside;
    if (o) {
      o.t += dt;
      while (o.cue < o.clip.cues.length && o.t >= o.clip.cues[o.cue]![0]) this.onCue(o.clip.cues[o.cue++]![1]);
      if (o.t >= o.clip.len) this.aside = null;
    }
    this.act(c, dt);
    const canAim =
        (this.id === 'rpg' || this.id === 'mgl') &&
        c.aim &&
        !this.busy &&
        this.raise > 0.9 &&
        (this.id !== 'rpg' || this.rocket || this.since < 0.4),
      running = m.sprint && !this.clip && !this.held && m.speed > 4.2 && !canAim;
    this.aim += ((canAim ? 1 : 0) - this.aim) * damp(canAim ? 13 : 15, dt);
    if (Math.abs(this.aim - (canAim ? 1 : 0)) < 0.002) this.aim = canAim ? 1 : 0;
    this.run += ((running ? 1 : 0) - this.run) * damp(9, dt);
    this.place(dt, m);
  }

  private place(dt: number, m: Motion): void {
    const st = HOLDS[this.id] as Stance,
      calm = 1 - 0.85 * this.aim,
      a = smooth(this.aim),
      low = 1 - smooth(this.raise);
    // Weapon lags behind the view and leans into sideways movement.
    const s = this.sway;
    s.x[0] = clamp(s.x[0]! - m.dyaw * 0.32, -0.11, 0.11);
    s.x[1] = clamp(s.x[1]! - m.dpitch * 0.32, -0.09, 0.09);
    s.step([0, 0, -m.side * 0.012], dt);
    this.recoil.step(null, dt);
    this.kick.step(null, dt);
    const sp = m.grounded ? m.speed : 0;
    this.phase += (Math.PI * sp * dt) / (m.sprint ? 2 : m.crouch > 0.5 ? 1.15 : 1.5);
    this.bob += (clamp(sp / 3.5, 0, 1.7) - this.bob) * damp(8, dt);
    this.breath += dt;
    this.drop += (clamp(-m.vy * 0.011, -0.045, 0.045) - this.drop) * damp(9, dt);
    const b = this.bob * calm,
      ph = this.phase,
      amp = 0.0065 * b * (1 + this.run * 1.6),
      bx = Math.sin(ph) * amp,
      by = -Math.abs(Math.cos(ph)) * amp * 1.1 + Math.sin(this.breath * 1.5) * 0.0011 * calm + this.drop * calm,
      rz = Math.sin(ph) * 0.012 * b * (1 + this.run * 1.5),
      rx = Math.cos(ph * 2) * 0.006 * b;
    this.body
      .makeTranslation(0.08, -0.14, -0.12)
      .multiply(
        matrix(
          [
            bx + s.x[0]! * 0.05 * calm,
            by - s.x[1]! * 0.05 * calm,
            0,
            s.x[1]! * calm + rx,
            s.x[0]! * calm,
            s.x[2]! * calm * 3 - s.x[0]! * 0.35 * calm + rz,
          ],
          T1,
        ),
      )
      .multiply(T2.makeTranslation(-0.08, 0.14, 0.12));
    // Stance, then the clip's own movement through a spring for follow-through.
    const o = V6,
      h = st.hip,
      e = st.aim,
      r = st.run,
      l = st.low;
    for (let i = 0; i < 6; i++) {
      let x = h[i]! + (e[i]! - h[i]!) * a;
      x += (r[i]! - x) * this.run;
      o[i] = x + (l[i]! - x) * low;
    }
    if (this.clip) track(this.clip.gun, this.t, OFFS);
    else if (this.held)
      (this.under ? LOWPOSE : COCKPOSE).forEach((x, i) => {
        OFFS[i] = x;
      });
    else OFFS.fill(0);
    this.follow.step(OFFS, dt);
    const tight = this.id !== 'rpg' && this.id !== 'mgl';
    const f = this.follow.x,
      k = this.recoil.x;
    for (let i = 0; i < 6; i++) o[i]! += (tight ? OFFS[i]! * 0.6 + f[i]! * 0.4 : f[i]!) + k[i]!;
    this.gun.copy(this.body).multiply(matrix(o as unknown as Six, T1));
    this.parts(dt);
    this.hands(st, low);
    this.energy();
  }

  /** Points a hand's breadth above the palm, and in front of the index finger. */
  private palm(h: Hand): THREE.Vector3 {
    return new V3(0, -0.108, -0.075).applyMatrix4(h.m);
  }
  private tip(h: Hand): THREE.Vector3 {
    return new V3(0.03, 0.022, -0.245).applyMatrix4(h.m);
  }
  /** Where a beam leaves the palms, in view space. */
  get mouth(): THREE.Vector3 {
    return new V3(0, 0.005, -0.045).applyMatrix4(this.gun);
  }

  private energy(): void {
    this.orbs.length = 0;
    this.charge = 0;
    if (this.id === 'purple') this.hollow();
    else if (this.id === 'kame') this.ball();
    else if (this.id === 'limitless') this.pair();
    else if (this.id === 'gate') this.key();
  }
  /** A spark of gold in the raised palm calls the rain down. */
  private key(): void {
    const { clip, t } = this;
    if (clip === GATE_RAIN) {
      this.charge = 0.42 * smooth(t / 0.5) * smooth((1.75 - t) / 0.5);
      const k = smooth((t - 0.12) / 0.25) * smooth((1.05 - t) / 0.12);
      if (k > 0.01) this.orbs.push({ tone: 4, p: this.palm(this.right), r: 0.021 * k, power: 0.6 + 1.1 * k });
    } else if (clip === GATE_OPEN || clip === GATE_HOLD) this.charge = 0.2;
  }
  /** The Kamehameha between the cupped hands, and at the palms while it flows. */
  private ball(): void {
    const { clip, t } = this;
    if (clip === KAME_CHARGE && t > KAME_TIMES.lit) {
      const k = this.formed!,
        born = clamp((t - KAME_TIMES.lit) / 0.3, 0, 1),
        beat = 1 + 0.05 * Math.sin(t * (9 + 16 * k)) * k;
      this.charge = (0.2 + 0.7 * k) * born;
      this.orbs.push({
        tone: 3,
        p: new V3(0, 0, 0).applyMatrix4(this.gun),
        r: (0.016 + 0.04 * k ** 0.7) * smooth(born) * beat,
        power: (0.75 + 1.1 * k) * born,
      });
    } else if (clip === KAME_FIRE && t < KAME_LEAVES)
      this.orbs.push({ tone: 3, p: this.mouth, r: 0.04 + 0.03 * this.power, power: 1.6 + this.power });
    else if (this.flow > 0) this.charge = 0.3;
  }
  /** Blue over the right palm until it leaves, Red at the left fingertip. */
  private pair(): void {
    const { clip, t, aside } = this;
    if (clip === BLUE_CAST && t < BLUE_LEAVES) {
      const u = clamp((t - 0.08) / 0.24, 0, 1);
      if (u) this.orbs.push({ tone: 0, p: this.palm(this.right), r: 0.034 * smooth(u), power: 0.7 + 0.8 * u });
      this.charge = 0.2 * u;
    } else if (clip === BLUE_HOLD) this.charge = 0.22;
    else if (clip === BLUE_CRUSH && t < 0.42) this.charge = 0.22 + 0.5 * smooth(t / 0.42);
    if (!aside || aside.t < RED_TIMES.lit || aside.t > RED_TIMES.fire) return;
    const u = clamp((aside.t - RED_TIMES.lit) / (RED_TIMES.fire - RED_TIMES.lit), 0, 1);
    // It flares up, draws together, and goes.
    this.orbs.push({
      tone: 1,
      p: this.tip(this.left),
      r: 0.037 * smooth(u * 3) * (1 - 0.55 * smooth((u - 0.55) / 0.45)),
      power: 0.8 + 1.8 * u * u,
    });
    this.charge = Math.max(this.charge, 0.35 * u);
  }

  /** Blue over the left palm, red over the right, then purple where they meet. */
  private hollow(): void {
    const { orbs, clip, t } = this,
      T = HOLLOW_TIMES;
    if (!clip) return;
    const forming = clip === HOLLOW_FORM,
      centre = new V3().setFromMatrixPosition(this.gun);
    if (forming && t < T.merge) {
      const u = smooth((t - T.close) / (T.merge - T.close)),
        // They circle each other faster and faster while the gap closes.
        a = 13 * u ** 2.4,
        gap = 0.105 * (1 - u ** 3) + 0.012;
      this.charge = 0.25 * smooth((t - 0.3) / 0.6) + 0.75 * u;
      for (const [tone, hand, from, side] of [
        [0, this.left, T.blue, -1],
        [1, this.right, T.red, 1],
      ] as const) {
        const lit = clamp((t - from) / 0.42, 0, 1);
        if (!lit) continue;
        const p = this.palm(hand),
          around = new V3(
            side * Math.cos(a) * gap,
            Math.sin(a) * gap * 0.55 * side,
            Math.sin(a) * gap * 0.6 * side,
          ).add(centre);
        orbs.push({
          tone,
          p: p.lerp(around, smooth(u * 1.8)),
          r: 0.031 * smooth(lit) * (1 + 0.35 * Math.sin(lit * Math.PI)) * (1 - 0.2 * u),
          power: lit * (0.8 + 0.9 * u),
        });
      }
      return;
    }
    if (clip === HOLLOW_FIRE && t >= HOLLOW_LEAVES) return;
    const age = forming ? t - T.merge : 1,
      grow = 1 - Math.exp(-age * 9) * Math.cos(age * 17),
      go = clip === HOLLOW_FIRE ? smooth(t / HOLLOW_LEAVES) : 0,
      p = new V3(0, 0, 0.05 * Math.sin(go * Math.PI) - 0.16 * go * go).applyMatrix4(this.gun);
    this.charge = clip === HOLLOW_FIRE ? 0.55 * (1 - go) : 0.55 + 0.45 * Math.exp(-age * 6);
    orbs.push({ tone: 2, p, r: 0.062 * grow * (1 - 0.25 * go), power: 1 + 1.4 * Math.exp(-age * 7) + 0.8 * go });
  }

  private anchor(a: Anchor): THREE.Matrix4 {
    return a === 'view' ? this.body : a === 'gun' ? this.gun : a === 'left' ? this.left.m : this.nodes[a]!;
  }
  private partAt(keys: PartKey[], out: THREE.Matrix4): void {
    let i = 0;
    while (i < keys.length - 1 && this.t >= keys[i + 1]!.t) i++;
    const a = keys[i]!,
      b = keys[i + 1];
    if (this.t < a.t) {
      out.copy(HIDE);
      return;
    }
    T1.multiplyMatrices(this.anchor(a.on), matrix(a.at, T2));
    if (!b) {
      out.copy(T1);
      return;
    }
    T3.multiplyMatrices(this.anchor(b.on), matrix(b.at, T2));
    blend(
      T1,
      T3,
      a.on === b.on && a.on === 'gun' && b.t - a.t < 0.5
        ? (this.t - a.t) / (b.t - a.t)
        : smooth((this.t - a.t) / (b.t - a.t)),
      out,
    );
  }
  private parts(dt: number): void {
    const n = this.nodes,
      g = this.gun,
      at = (i: number, v: Six, p = g): THREE.Matrix4 => n[i]!.multiplyMatrices(p, matrix(v, T2));
    for (let i = 0; i < 16; i++) n[i]!.copy(HIDE);
    n[0]!.copy(g);
    const tr = this.dial('trigger', 0);
    if (this.id === 'rpg') {
      at(1, [0, -0.0535, -0.045, -0.32 * tr, 0, 0]);
      at(2, [0, -0.034, 0.042, 0.62 * this.dial('hammer', this.cocked ? 1 : 0), 0, 0]);
      if (this.rocket) at(3, [0, 0, -0.182, 0, 0, 0]);
    } else if (this.id === 'mgl') {
      const sw = this.dial('swing', 0),
        hx = DRUM.hinge[0],
        hy = DRUM.hinge[1],
        ld = this.dial('loading', 0);
      at(1, [0, -0.004, -0.042, -0.32 * tr, 0, 0]);
      n[2]!
        .copy(g)
        .multiply(matrix([hx, hy, -0.014 * sw, 0, 0, SWING * sw], T2))
        .multiply(T2.makeTranslation(-hx, -hy, 0));
      // The spring-driven drum follows the chamber that should be on top, or the one being filled.
      const seq = this.loading,
        u = this.clip ? this.dial('turn', 0) : 0,
        i0 = seq[Math.floor(u)] ?? 0,
        i1 = seq[Math.min(seq.length - 1, Math.floor(u) + 1)] ?? i0,
        near = (x: number): number => {
          const c = this.drum.x[0]!;
          return x + Math.round((c - x) / 6.28319) * 6.28319;
        },
        idle = -this.top * (Math.PI / 3),
        feed = LOAD_ANGLE - SWING - Math.PI / 2 - (u % 1 > 0.5 ? i1 : i0) * (Math.PI / 3);
      this.drum.step([near(ld > 0.5 ? feed : idle)], dt);
      n[3]!.copy(n[2]!).multiply(matrix([0, DRUM.y, 0, 0, 0, this.drum.x[0]!], T2));
      for (let i = 0; i < 6; i++) {
        const [x, y] = chamber(i);
        if (this.live[i]) {
          at(4 + i, [x, y, RIM, 0, 0, 0], n[3]);
          at(10 + i, [x, y, RIM, 0, 0, 0], n[3]);
        } else if (this.spent[i]) at(10 + i, [x, y, RIM, 0, 0, 0], n[3]);
      }
    } else if (this.id === 'frag') {
      if (this.inHand) {
        n[1]!.copy(g);
        if (!this.pinOut) n[2]!.copy(g);
      } else n[0]!.copy(HIDE);
    } else if (ARTS.has(this.id) || !this.inHand) n[0]!.copy(HIDE);
    const keys = this.clip?.parts;
    if (keys)
      for (const k in keys) {
        const list = keys[k]!,
          i = Number(k);
        if (list.some((x) => x.on === 'left')) continue;
        if (this.id === 'mgl') {
          if (this.live[i - 4] || this.t < list[0]!.t) continue;
          this.partAt(list, n[i]!);
          n[i + 6]!.copy(n[i]!);
        } else if (!(this.id === 'rpg' && this.rocket)) this.partAt(list, n[i]!);
      }
    if (this.id === 'mgl')
      this.cases.forEach((q, i) => {
        if (!q) return;
        q.t += dt;
        if (q.t > 0.56) {
          this.cases[i] = null;
          return;
        }
        if (q.t > 0.09) q.v.y -= 9.8 * dt;
        const p = new V3().setFromMatrixPosition(q.m).addScaledVector(q.v, dt);
        if (q.t > 0.12) q.m.multiply(T2.makeRotationFromEuler(new THREE.Euler(q.w.x * dt, q.w.y * dt, 0)));
        q.m.setPosition(p);
        n[10 + i]!.copy(q.m);
      });
  }

  private handAt(keys: HandKey[], out: Hand, t = this.t): void {
    let i = 0;
    while (i < keys.length - 1 && t >= keys[i + 1]!.t) i++;
    const a = keys[i]!,
      b = keys[i + 1],
      pa = POSES[a.pose] as HandPose;
    T1.multiplyMatrices(this.anchor(a.on), matrix(a.at, T2));
    if (!b || t <= a.t) {
      out.m.copy(T1);
      out.pose = pa;
      return;
    }
    T3.multiplyMatrices(this.anchor(b.on), matrix(b.at, T2));
    const u = smooth((t - a.t) / (b.t - a.t));
    blend(T1, T3, u, out.m);
    out.pose = mixPose(pa, POSES[b.pose] as HandPose, smooth(u * 1.15));
  }
  private hands(st: Stance, low: number): void {
    const { right: R, left: L, id } = this,
      two = id === 'rpg' || id === 'mgl',
      c = this.clip;
    if (c?.right) this.handAt(c.right, R);
    else {
      R.m.multiplyMatrices(this.gun, matrix(st.right.at, T2));
      const p: PoseName = st.right.pose;
      R.pose = two && (this.aim > 0.3 || this.since < 1) ? POSES.trigger : (POSES[p] as HandPose);
    }
    if (this.aside?.clip.left) this.handAt(this.aside.clip.left, L, this.aside.t);
    else if (c?.left) this.handAt(c.left, L);
    else if (two) {
      L.m.multiplyMatrices(id === 'mgl' ? this.nodes[2]! : this.gun, matrix(st.left.at, T2));
      L.pose = POSES[st.left.pose] as HandPose;
    } else if (ARTS.has(id)) {
      L.m.multiplyMatrices(this.gun, matrix(st.left.at, T2));
      L.pose = POSES[st.left.pose] as HandPose;
    } else if (id === 'sticky') {
      // The detonator hand does not follow the throwing arm.
      const q = this.squeeze > 0 ? Math.sin(clamp((0.42 - this.squeeze) / 0.42, 0, 1) * Math.PI) : 0;
      T1.copy(this.body)
        .multiply(T2.makeTranslation(0.02 * q, -0.5 * low + 0.045 * q, 0))
        .multiply(matrix(st.hip, T3));
      L.m.multiplyMatrices(T1, matrix(st.left.at, T2));
      L.pose = mixPose(POSES.clack, POSES.clacked, smooth(q * 2));
      this.remote[0]!.multiplyMatrices(L.m, matrix(REMOTE, T2));
      this.remote[1]!.multiplyMatrices(
        this.remote[0]!,
        matrix([0, 0.012, -0.034, 0.2 * (1 - smooth(q * 2)), 0, 0], T2),
      );
    } else {
      L.m.multiplyMatrices(this.body, matrix([-0.3, -0.7, -0.25, 0.4, -0.2, 1.3], T2));
      L.pose = POSES.relaxed;
    }
    // Things carried by the left hand.
    const keys = c?.parts;
    if (keys)
      for (const k in keys) if (keys[k]!.some((x) => x.on === 'left')) this.partAt(keys[k]!, this.nodes[Number(k)]!);
    R.elbow.set(...st.elbowR).applyMatrix4(this.body);
    L.elbow.set(...st.elbowL).applyMatrix4(this.body);
    R.elbow.y -= low * 0.25;
    const seen = this.raise > 0.02;
    R.on = seen;
    L.on = seen && (id !== 'frag' || !!c?.left);
  }
}
const ZERO = [0, 0, 0, 0, 0, 0],
  TMP: number[] = [0],
  OFFS: number[] = [0, 0, 0, 0, 0, 0],
  V6: number[] = [0, 0, 0, 0, 0, 0],
  T1 = new M4(),
  T2 = new M4(),
  T3 = new M4();
