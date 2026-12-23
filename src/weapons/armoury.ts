import * as THREE from 'three';
import type { CameraRig } from '../game/camera';
import type { Lamps } from '../game/lamps';
import type { SimClient, SimListener } from '../game/simclient';
import type { Effects } from '../fx/effects';
import type { Pipeline } from '../render/pipeline';
import type { UniformMap } from '../render/gfx';
import { lerp, smoothstep, type Vec3 } from '../shared/vec';
import { SHOTS, type Shot, type SimEvent } from '../sim/protocol';
import { Arsenal, HELD_FOV, type ArsenalHost, type Controls, type Motion } from './arsenal';
import type { WeaponId } from './holds';
import { charge, grenade, launcher, remote, rpg } from './models';
import { mirrored } from './pose';
import { Reticle } from './reticle';
import { Shots } from './shots';
import { ViewModel, type HeldModel } from './viewmodel';

/** Magnification of the sights. */
const ZOOM: Record<WeaponId, number> = { rpg: 2.7, mgl: 1.28, frag: 1, sticky: 1, purple: 1 };
/** Cues are world sounds at a point, or handling sounds at the player's ear when `at` is missing. */
export type CueSink = (name: string, at?: Vec3) => void;

/** Joins weapon handling with the view model, the simulation, effects and sound. */
export class Armoury implements ArsenalHost, SimListener {
  readonly arsenal = new Arsenal(this);
  readonly shots: Shots;
  readonly vm: ViewModel;
  private readonly reticle: Reticle;
  /** The Hollow Purple needs bare hands only. */
  private readonly models: Record<Exclude<WeaponId, 'purple'>, HeldModel>;
  private readonly remote: HeldModel;
  private readonly v = new THREE.Vector3();
  private readonly player: Vec3 = [0, 0, 0];
  /** Rounds fired since the castle was built. */
  readonly fired: Record<Shot, number> = { rocket: 0, shell: 0, frag: 0, sticky: 0, purple: 0 };
  /** Time holds its breath when the two orbs meet: 1 = nearly still. */
  private still = 0;
  private pull = 0;
  constructor(
    private readonly pipe: Pipeline,
    uniforms: UniformMap,
    hands: ArrayBuffer,
    private readonly sim: SimClient,
    private readonly fx: Effects,
    private readonly lamps: Lamps,
    private readonly rig: CameraRig,
    private readonly sound: CueSink,
  ) {
    const vm = (this.vm = new ViewModel(hands, uniforms));
    this.models = { rpg: vm.add(rpg()), mgl: vm.add(launcher()), frag: vm.add(grenade()), sticky: vm.add(charge()) };
    this.remote = vm.add(remote());
    this.shots = new Shots(uniforms);
    pipe.gExtra.add(vm.group, this.shots.group);
    this.reticle = new Reticle(pipe);
    fx.nudge = (id) => this.shots.nudge(id);
  }

  get eye(): Vec3 {
    const p = this.rig.cam.position;
    return [p.x, p.y, p.z];
  }
  /** World position of a point in the weapon's view space. */
  private world(p: THREE.Vector3): Vec3 {
    const c = this.rig.cam,
      z = Math.tan((c.fov * Math.PI) / 360) / Math.tan((HELD_FOV * Math.PI) / 360);
    this.v.set(p.x * z, p.y * z, p.z).applyMatrix4(c.matrixWorld);
    return [this.v.x, this.v.y, this.v.z];
  }
  shoot(kind: Shot, from: THREE.Vector3, forward: number, up: number, fuse: number): void {
    // Projectiles leave along the line of sight and are only drawn coming from the muzzle, so they hit what the sight covers.
    const c = this.rig.cam,
      d = this.rig.dir,
      r = 0.3,
      p: Vec3 = [c.position.x + d[0] * r, c.position.y + d[1] * r, c.position.z + d[2] * r],
      heavy = kind === 'purple',
      thrown = kind === 'frag' || kind === 'sticky',
      k = thrown ? 0.85 : 0,
      v: Vec3 = [
        d[0] * forward + this.player[0] * k,
        d[1] * forward + up + this.player[1] * k * 0.5,
        d[2] * forward + this.player[2] * k,
      ];
    this.shots.launched(SHOTS.indexOf(kind), this.world(from));
    this.sim.send({ t: 'shot', kind, pos: p, vel: v, fuse });
    this.fired[kind]++;
    if (heavy) {
      const at = this.world(from);
      this.fx.hollow.release(at, this.rig.dir);
      this.fx.shock(at, 1.1);
      this.rig.kick(0.9);
    }
  }
  blast(kind: 'rocket' | 'shell', front: THREE.Vector3, back: THREE.Vector3): void {
    this.fx.launch(kind, this.world(front), this.world(back), this.rig.dir);
    this.rig.kick(kind === 'rocket' ? 0.42 : 0.2);
  }
  /** Share of the normal pace of time for this frame. */
  breath(dt: number): number {
    this.still *= Math.exp(-dt / 0.13);
    if (this.still < 0.02) this.still = 0;
    return 1 - 0.8 * this.still;
  }
  merge(at: THREE.Vector3): void {
    this.still = 1;
    this.fx.hollow.merge(this.world(at));
    this.rig.kick(0.3);
  }
  implode(): void {
    this.sim.send({ t: 'implode' });
  }
  detonate(): void {
    this.sim.send({ t: 'detonate' });
  }
  cue(name: string): void {
    this.sound(name);
  }

  step(): void {}
  event(e: SimEvent): void {
    const a = this.arsenal,
      c = this.rig.cam.position;
    if (e.k === 'step') a.footstep();
    else if (e.k === 'land') {
      a.land(e.speed);
      this.rig.land(e.speed);
    } else if (e.k === 'boom') {
      const d = Math.hypot(e.pos[0] - c.x, e.pos[1] - c.y, e.pos[2] - c.z),
        k = Math.cbrt(e.kg) / (1 + d * 0.5);
      if (k > 0.1) a.shake(Math.min(1, k));
    } else if (e.k === 'dead') a.lowered = true;
  }

  /** Move everything for this frame; the camera must already stand where the picture is taken from. */
  update(
    dt: number,
    sim: number,
    controls: Controls,
    motion: Motion,
    vel: ArrayLike<number>,
    hidden: boolean,
    dark: number,
  ): void {
    const a = this.arsenal,
      vm = this.vm,
      cam = this.rig.cam;
    for (let i = 0; i < 3; i++) this.player[i] = vel[i]!;
    a.update(sim, controls, motion);
    this.rig.zoom = lerp(1, ZOOM[a.id], smoothstep(0, 1, a.aim) * (a.id === 'rpg' ? smoothstep(0.55, 0.95, a.aim) : 1));
    // The view narrows on the orbs and is thrown wide open when they leave.
    this.pull += (a.charge - this.pull) * (1 - Math.exp(-sim * (a.charge > this.pull ? 4 : 14)));
    this.rig.zoom *= 1 + 0.13 * this.pull;
    if (a.charge > 0.05) this.rig.tremor(0.16 * a.charge ** 2);
    this.shots.update(sim, this.sim.alpha, this.fx.sparks);
    this.lamps.follow(this.shots.tails);
    const zoom = Math.tan((cam.fov * Math.PI) / 360) / Math.tan((HELD_FOV * Math.PI) / 360);
    if (!hidden)
      this.fx.hollow.hold(
        a.orbs.map((o) => ({ tone: o.tone, p: this.world(o.p), r: o.r * zoom, power: o.power })),
        a.charge,
      );
    this.fx.hollow.fly(this.shots.spheres);
    const out = hidden || a.scope > 0.55;
    for (const [id, m] of Object.entries(this.models)) {
      const on = !out && id === a.id;
      m.show(on);
      if (on) m.nodes.forEach((n, i) => n.copy(a.nodes[i]!));
    }
    const sticky = !out && a.id === 'sticky' && a.left.on;
    this.remote.show(sticky);
    if (sticky) {
      this.remote.nodes[0]!.copy(a.remote[0]!);
      this.remote.nodes[1]!.copy(a.remote[1]!);
    }
    if (!out) {
      vm.right.root.copy(a.right.m);
      vm.right.solve(a.right.pose, a.right.elbow);
      mirrored(vm.left.root.copy(a.left.m));
      vm.left.solve(a.left.pose, a.left.elbow);
    }
    vm.showHands(!out && a.right.on, !out && a.left.on);
    vm.update(cam, HELD_FOV);
    this.reticle.update(a, cam, hidden ? 0 : dark);
    if (hidden) {
      this.pipe.sight.uScope.value.x = 0;
      this.pipe.sight.uSightA.value.z = 0;
    }
    void dt;
  }
  /** Call after the frame was drawn. */
  drawn(): void {
    this.vm.keep(this.rig.cam);
  }
  reset(): void {
    this.still = this.pull = 0;
    this.arsenal.refill();
    this.arsenal.lowered = false;
    this.shots.clear();
    for (const k of SHOTS) this.fired[k] = 0;
  }
}
