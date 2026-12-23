import * as THREE from 'three';
import { dataAttribute } from '../fx/instances';
import type { FreeOrb } from '../fx/hollow';
import { Spark, type Sparks } from '../fx/sparks';
import type { SimListener } from '../game/simclient';
import { material, type UniformMap } from '../render/gfx';
import { HEAD } from '../render/glsl';
import type { MeshData } from '../render/meshkit';
import { qrotv, type Quat, type Vec3 } from '../shared/vec';
import { PROJ, type StepMsg } from '../sim/protocol';
import { charge, grenade, projectile } from './models';
import { GUN_FS } from './viewmodel';

const VS = /* glsl */ `
${HEAD}
in vec3 aPos, aNrm; in vec2 aUv; in float aLayer; in vec4 aTint; in vec4 iP, iQ, iO, iR;
flat out float vLayer; out vec2 vUv; out vec4 vTint; out vec3 vN, vR, vRn; out vec4 vCur, vOld; out float vDepth;
void main() {
  vec3 w = iP.xyz + qrot(iQ, aPos), o = iO.xyz + qrot(iR, aPos); vN = qrot(iQ, aNrm); vR = aPos; vRn = aNrm; vLayer = aLayer; vUv = aUv; vTint = aTint * 2.0; vDepth = 1.0;
  gl_Position = uViewProj * vec4(w, 1.0); vCur = uPrevViewProj * vec4(w, 1.0); vOld = uPrevViewProj * vec4(o, 1.0);
}`;
const CAP = 48;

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
  last: Float32Array | null;
}

/** Projectiles and placed charges, blended between simulation steps. */
export class Shots implements SimListener {
  readonly group = new THREE.Group();
  private readonly list = new Map<number, Shot>();
  private readonly sets: { geo: THREE.InstancedBufferGeometry; buf: THREE.InstancedInterleavedBuffer; n: number }[];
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
    this.sets = [projectile(0), projectile(1), body(grenade()), charge()].map((m) => {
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
            { ...uniforms, uDirt: { value: 0.4 } },
            { side: THREE.DoubleSide, defines: { HELD_CLASS: 'CLASS_DYNAMIC' } },
          ),
        );
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      return { geo, buf, n: 0 };
    });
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
          last: null,
        };
        this.list.set(id, s);
      }
      s.a = s.b;
      s.b = now;
      s.age = q[o + 9]!;
      s.was = s.state;
      s.state = q[o + 10]!;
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
      -Math.hypot(p[0]! - s.from[0], p[1]! - s.from[1], p[2]! - s.from[2]) / (s.kind < 2 || s.kind === 4 ? 5 : 1.6),
    );
    return [s.off[0] * k, s.off[1] * k, s.off[2] * k];
  }
  clear(): void {
    this.list.clear();
    this.muzzles.length = 0;
    this.charges = 0;
  }

  /** Rockets in flight as positions of their exhaust. */
  readonly tails: Vec3[] = [];
  /** Hollow Purples in flight; they are drawn by the effects. */
  spheres: FreeOrb[] = [];
  update(dt: number, alpha: number, sparks: Sparks): void {
    this.time += dt;
    this.tails.length = 0;
    this.spheres = [];
    for (const s of this.sets) s.n = 0;
    for (const s of this.list.values()) {
      const set = this.sets[s.kind];
      if (!set) {
        const at = (c: number): number => s.a[c]! + (s.b[c]! - s.a[c]!) * alpha,
          x: Vec3 = [at(0), at(1), at(2)],
          k = this.slide(s, x),
          r = s.was < 0 === s.state < 0 ? s.was + (s.state - s.was) * alpha : s.state;
        s.shown += dt;
        this.spheres.push({ id: s.id, p: [x[0] + k[0], x[1] + k[1], x[2] + k[2]], r, age: s.shown });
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
      d.set(old.subarray(0, 3), o + 8);
      d.set(old.subarray(3, 7), o + 12);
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
    for (const s of this.sets) {
      s.geo.instanceCount = s.n;
      if (s.n) {
        s.buf.clearUpdateRanges();
        s.buf.addUpdateRange(0, s.n * 16);
        s.buf.needsUpdate = true;
      }
    }
  }
}
