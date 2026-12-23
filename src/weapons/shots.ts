import * as THREE from 'three';
import { dataAttribute } from '../fx/instances';
import { Hue, Spark, type Sparks } from '../fx/sparks';
import type { SimListener } from '../game/simclient';
import { material, type UniformMap } from '../render/gfx';
import { HEAD } from '../render/glsl';
import type { MeshData } from '../render/meshkit';
import { qrotv, type Quat, type Vec3 } from '../shared/vec';
import { BLADE, type Light, type Rising } from '../shared/arts';
import { PROJ, SHOTS, type StepMsg } from '../sim/protocol';
import { treasure } from './blades';
import { charge, grenade, projectile } from './models';
import { GUN_FS } from './viewmodel';

const VS = /* glsl */ `
${HEAD}
in vec3 aPos, aNrm; in vec2 aUv; in float aLayer; in vec4 aTint; in vec4 iP, iQ, iO, iR;
#ifdef BLADE
flat out vec2 vCut;
#endif
flat out float vLayer; out vec2 vUv; out vec4 vTint; out vec3 vN, vR, vRn; out vec4 vCur, vOld; out float vDepth;
void main() {
  vec3 w = iP.xyz + qrot(iQ, aPos), o = iO.xyz + qrot(iR, aPos); vN = qrot(iQ, aNrm); vR = aPos; vRn = aNrm; vLayer = aLayer; vUv = aUv; vTint = aTint * 2.0; vDepth = 1.0;
#ifdef BLADE
  vCut = vec2(iP.w, iO.w);
#endif
  gl_Position = uViewProj * vec4(w, 1.0); vCur = uPrevViewProj * vec4(w, 1.0); vOld = uPrevViewProj * vec4(o, 1.0);
}`;
const CAP = 48,
  /** Index of a kind of projectile in the messages. */
  KIND = Object.fromEntries(SHOTS.map((s, i) => [s, i])) as Record<(typeof SHOTS)[number], number>,
  SWORD = KIND.sword;
interface Set {
  geo: THREE.InstancedBufferGeometry;
  buf: THREE.InstancedInterleavedBuffer;
  n: number;
}

interface Shot {
  id: number;
  kind: number;
  a: Float32Array;
  b: Float32Array;
  age: number;
  state: number;
  /** State one step earlier, and how long it has been drawn. */
  was: number;
  shown: number;
  off: Vec3;
  from: Vec3;
  seen: number;
  extra: number;
  last: Float32Array | null;
}

/** Projectiles and placed charges, blended between simulation steps. */
export class Shots implements SimListener {
  readonly group = new THREE.Group();
  private readonly list = new Map<number, Shot>();
  private readonly sets: Set[];
  /** One set per treasure. */
  private readonly blades: Set[];
  private stamp = 0;
  private readonly muzzles: { kind: number; p: Vec3 }[] = [];
  private time = 0;
  /** Charges waiting for the detonator. */
  charges = 0;
  constructor(uniforms: UniformMap) {
    const body = (m: MeshData): MeshData => {
      const keep = [...m.idx].filter((_, i, a) => m.node![a[i - (i % 3)]!] === 0);
      return { ...m, idx: Uint16Array.from(keep) };
    };
    const make = (m: MeshData, blade: boolean): Set => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('aPos', new THREE.BufferAttribute(m.pos, 3));
      g.setAttribute('aNrm', new THREE.BufferAttribute(m.nrm, 3));
      g.setAttribute('aUv', new THREE.BufferAttribute(m.uv, 2));
      g.setAttribute('aLayer', new THREE.BufferAttribute(m.layer, 1));
      g.setAttribute('aTint', new THREE.BufferAttribute(m.tint, 4, true));
      g.setIndex(new THREE.BufferAttribute(m.idx, 1));
      const [geo, buf] = dataAttribute(CAP, ['iP', 'iQ', 'iO', 'iR'], g),
        mesh = new THREE.Mesh(
          geo,
          material(
            'shot',
            VS,
            GUN_FS,
            { ...uniforms, uDirt: { value: blade ? 0 : 0.4 } },
            { side: THREE.DoubleSide, defines: { HELD_CLASS: 'CLASS_DYNAMIC', ...(blade ? { BLADE: '' } : {}) } },
          ),
        );
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      return { geo, buf, n: 0 };
    };
    this.sets = [projectile(0), projectile(1), body(grenade()), charge()].map((m) => make(m, false));
    this.blades = Array.from({ length: BLADE.kinds }, (_, i) => make(treasure(i), true));
  }
  /** The next projectile of this kind is drawn leaving from `p` and joins its true path a little further on. */
  launched(kind: number, p: Vec3): void {
    this.muzzles.push({ kind, p });
    if (this.muzzles.length > 8) this.muzzles.shift();
  }
  event(): void {}
  step(m: StepMsg): void {
    const q = m.proj,
      t = ++this.stamp;
    let n = 0;
    for (let o = 0; o < q.length; o += PROJ) {
      const id = q[o]!,
        kind = q[o + 1]!,
        now = q.slice(o + 2, o + 9);
      let s = this.list.get(id);
      if (kind === 3) n++;
      if (!s) {
        const i = this.muzzles.findIndex((x) => x.kind === kind),
          p = i >= 0 ? this.muzzles.splice(i, 1)[0]!.p : null;
        s = {
          id,
          kind,
          a: now,
          b: now,
          age: 0,
          state: q[o + 10]!,
          was: q[o + 10]!,
          shown: 0,
          off: p ? [p[0] - now[0]!, p[1] - now[1]!, p[2] - now[2]!] : [0, 0, 0],
          from: [now[0]!, now[1]!, now[2]!],
          seen: t,
          extra: 0,
          last: null,
        };
        this.list.set(id, s);
      }
      s.a = s.b;
      s.b = now;
      s.age = q[o + 9]!;
      s.was = s.state;
      s.state = q[o + 10]!;
      s.extra = q[o + 11]!;
      s.seen = t;
      const { a, b } = s;
      if (a[3]! * b[3]! + a[4]! * b[4]! + a[5]! * b[5]! + a[6]! * b[6]! < 0) for (let c = 3; c < 7; c++) b[c] = -b[c]!;
    }
    for (const [id, s] of this.list) if (s.seen !== t) this.list.delete(id);
    this.charges = n;
  }
  /** Offset between the drawn and the simulated position. */
  nudge(id: number): Vec3 | null {
    const s = this.list.get(id);
    return s ? this.slide(s, s.b) : null;
  }
  private slide(s: Shot, p: ArrayLike<number>): Vec3 {
    const k = Math.exp(
      -Math.hypot(p[0]! - s.from[0], p[1]! - s.from[1], p[2]! - s.from[2]) /
        (s.kind < 2 || s.kind === KIND.purple || s.kind === KIND.red ? 5 : 1.6),
    );
    return [s.off[0] * k, s.off[1] * k, s.off[2] * k];
  }
  clear(): void {
    this.list.clear();
    this.muzzles.length = 0;
    this.charges = 0;
  }

  /** Golden light on a blade: a streak behind it in flight, dust while it fades. */
  private gleam(s: Shot, p: Float32Array, q: Quat, dt: number, sparks: Sparks): void {
    const back = qrotv(q, [0, 0, 1]),
      at = (k: number): Vec3 => [p[0]! + back[0] * k, p[1]! + back[1] * k, p[2]! + back[2] * k];
    if (s.state < 0.5) {
      const l = Math.min(3.4, s.age * 60);
      sparks.segment(at(l), at(0.4), 0.05, [13, 7.4, 1.9]);
      sparks.segment(at(l * 0.5), at(-0.2), 0.085, [10, 6.6, 2.2]);
      if (Math.random() < dt * 50)
        sparks.emit(
          Spark.Ember,
          ...at(l * Math.random()),
          (Math.random() - 0.5) * 1.5,
          (Math.random() - 0.5) * 1.5,
          (Math.random() - 0.5) * 1.5,
          0.009,
          0.4 + Math.random() * 0.8,
          0.6,
          1,
          0.02,
          1,
          Hue.Gold,
        );
    } else if (s.state > 2 && Math.random() < dt * 70) {
      const o = at((Math.random() - 0.5) * 1.1);
      sparks.emit(
        Spark.Ember,
        ...o,
        (Math.random() - 0.5) * 0.5,
        0.2 + Math.random() * 0.7,
        (Math.random() - 0.5) * 0.5,
        0.004 + Math.random() * 0.007,
        0.6 + Math.random() * 1.4,
        0.75,
        0.8,
        -0.05,
        1,
        Hue.Gold,
      );
    }
  }

  /** Rockets in flight as positions of their exhaust. */
  readonly tails: Vec3[] = [];
  /** Orbs and beams; they are drawn by the effects. */
  lights: Light[] = [];
  of(kind: (typeof SHOTS)[number]): Light[] {
    return this.lights.filter((x) => x.kind === KIND[kind]);
  }
  /** Blades on their way out of a portal in this frame. */
  readonly rising: Rising[] = [];
  update(dt: number, alpha: number, sparks: Sparks): void {
    this.time += dt;
    this.tails.length = 0;
    this.lights = [];
    const all = [...this.sets, ...this.blades];
    for (const s of all) s.n = 0;
    for (const s of this.list.values()) {
      const set = s.kind === SWORD ? this.blades[s.extra] : this.sets[s.kind];
      if (!set) {
        const at = (c: number): number => s.a[c]! + (s.b[c]! - s.a[c]!) * alpha,
          x: Vec3 = [at(0), at(1), at(2)],
          k = this.slide(s, x),
          r = s.was < 0 === s.state < 0 ? s.was + (s.state - s.was) * alpha : s.state;
        s.shown += dt;
        this.lights.push({
          id: s.id,
          kind: s.kind,
          p: [x[0] + k[0], x[1] + k[1], x[2] + k[2]],
          d: qrotv([at(3), at(4), at(5), at(6)], [0, 0, -1]),
          r,
          age: s.shown,
          extra: s.extra,
        });
        continue;
      }
      if (set.n >= CAP) continue;
      const d = set.buf.array as Float32Array,
        o = set.n++ * 16,
        now = new Float32Array(7);
      for (let c = 0; c < 7; c++) now[c] = s.a[c]! + (s.b[c]! - s.a[c]!) * alpha;
      const l = Math.hypot(now[3]!, now[4]!, now[5]!, now[6]!) || 1;
      for (let c = 3; c < 7; c++) now[c]! /= l;
      const k = this.slide(s, now);
      for (let c = 0; c < 3; c++) now[c]! += k[c]!;
      const old = s.last ?? now,
        q: Quat = [now[3]!, now[4]!, now[5]!, now[6]!];
      d[o] = now[0]!;
      d[o + 1] = now[1]!;
      d[o + 2] = now[2]!;
      d.set(q, o + 4);
      // A blade in flight covers more than its own length per frame. Drawn with all of that blur it is only a dark smear.
      const smear = s.kind === SWORD && s.state < 0.5 ? 0.12 : 1;
      for (let c = 0; c < 3; c++) d[o + 8 + c] = now[c]! + (old[c]! - now[c]!) * smear;
      d.set(old.subarray(3, 7), o + 12);
      if (s.kind === SWORD) {
        d[o + 3] = 99;
        d[o + 11] = Math.max(0, s.state - 2);
        this.gleam(s, now, q, dt, sparks);
      }
      s.last = now;
      if (s.kind === 0) {
        const t = qrotv(q, [0, 0, 0.36]),
          p: Vec3 = [now[0]! + t[0], now[1]! + t[1], now[2]! + t[2]],
          f = 0.8 + 0.4 * Math.random();
        if (s.age > 0.05) {
          sparks.once(Spark.Glow, ...p, 0.42 * f, [58 * f, 30 * f, 11 * f]);
          sparks.once(Spark.Ember, ...p, 0.1 * f, [240 * f, 190 * f, 120 * f]);
          this.tails.push(p);
        }
      }
      if (s.kind === 3) {
        const armed = s.state === 2,
          ph = (this.time * (armed ? 1.1 : 6) + s.id * 0.37) % 1,
          on = ph < 0.16 ? 1 : 0.05,
          t = qrotv(q, [0.012, 0.0365, -0.0185]);
        sparks.once(Spark.Glow, now[0]! + t[0], now[1]! + t[1], now[2]! + t[2], 0.045, [16 * on, 0.7 * on, 0.3 * on]);
      }
    }
    for (const x of this.rising) {
      const set = this.blades[x.blade]!;
      if (set.n >= CAP) continue;
      (set.buf.array as Float32Array).set([...x.p, x.cut, ...x.q, ...x.p, 0, ...x.q], set.n++ * 16);
    }
    this.rising.length = 0;
    for (const s of all) {
      s.geo.instanceCount = s.n;
      if (s.n) {
        s.buf.clearUpdateRanges();
        s.buf.addUpdateRange(0, s.n * 16);
        s.buf.needsUpdate = true;
      }
    }
  }
}
