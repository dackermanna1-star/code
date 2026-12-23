import * as THREE from 'three';
import type { Vec3 } from '../shared/vec';
import type { ElementRenderer } from './elements';
import { discard, target, U, type Gfx, type UniformMap } from './gfx';

/** Half width of each map and how far from the eye it is used, metres. */
const RADIUS = [10, 34],
  REACH = [9.2, 30, 1e6];
/** The two small maps stay where they are until the eye has moved this far. */
const SLACK = [2.2, 6];
const VIEWS = ['near', 'mid', 'far'] as const;
/** Loose things smaller than this many texels cast no shadow. */
const LEAST = [1, 3.5, 4];
/** Frames between redraws when only fabric moves in the wind. */
const IDLE = [3, 7];
const NOCAM = new THREE.Camera();

/** Terrain and fabric, which are not elements. */
export interface OtherCasters {
  scene: THREE.Scene;
  /** Only ground between these z coordinates matters for the next map. */
  strip(z0: number, z1: number): void;
  /** True when some fabric moved since the last call. */
  stirred(): boolean;
}

/**
 * Three nested orthographic shadow maps: hands-on detail, surroundings, whole castle.
 * A map is redrawn only when something in it moved or the eye left its middle.
 */
export class SunShadows {
  readonly maps: THREE.WebGLRenderTarget[];
  readonly glass: THREE.WebGLRenderTarget;
  readonly uniforms: UniformMap;
  others: OtherCasters | null = null;
  /** Set when static geometry changed so the castle-wide map must be redrawn. */
  farDirty = true;
  /** Maps drawn in the last frame, for the statistics. */
  drawn = 0;
  private readonly vps = [0, 1, 2].map(() => new THREE.Matrix4());
  private readonly info = [0, 1, 2].map(() => new THREE.Vector4());
  private readonly centre = [0, 1].map(() => new THREE.Vector3(1e9, 0, 0));
  private readonly age = [1e9, 1e9, 1e9];
  private readonly rot = new THREE.Matrix4();
  private readonly lastSun = new THREE.Vector3();
  private stir = false;
  private readonly radius: readonly number[];

  constructor(
    private readonly g: Gfx,
    size: readonly [number, number, number],
    /** What the widest map shows: middle and half width. */
    private readonly whole: { at: Vec3; r: number },
  ) {
    this.radius = [...RADIUS, whole.r];
    this.maps = size.map((s) => target(s, s, ['r8'], { depth: true, filter: 'nearest' }));
    this.glass = target(1536, 1536, ['rgba16f']);
    this.uniforms = {
      uSh0: { value: this.maps[0]!.depthTexture },
      uSh1: { value: this.maps[1]!.depthTexture },
      uSh2: { value: this.maps[2]!.depthTexture },
      uGlassMap: { value: this.glass.texture },
      uSunVP0: { value: this.vps[0] },
      uSunVP1: { value: this.vps[1] },
      uSunVP2: { value: this.vps[2] },
      uSunInfo: { value: this.info },
      uSunSoft: { value: 1 },
    };
  }

  private fit(i: number, centre: THREE.Vector3): void {
    const R = this.radius[i]!,
      size = this.maps[i]!.width,
      range = i === 2 ? 190 : 150;
    // Snap to whole texels in light space so the map does not shimmer.
    const c = centre.clone().applyMatrix4(this.rot),
      t = (2 * R) / size;
    c.x = Math.round(c.x / t) * t;
    c.y = Math.round(c.y / t) * t;
    this.vps[i]!.makeOrthographic(c.x - R, c.x + R, c.y + R, c.y - R, -c.z - range / 2, -c.z + range / 2).multiply(
      this.rot,
    );
    this.info[i]!.set(2 * R, range, 1 / size, REACH[i]!);
  }

  render(el: ElementRenderer, cam: THREE.Vector3, fwd: THREE.Vector3): void {
    this.drawn = 0;
    const sun = U.uSunDir.value;
    if (U.uSunColor.value.lengthSq() < 1e-8) return;
    if (sun.distanceToSquared(this.lastSun) > 1e-8) {
      this.lastSun.copy(sun);
      this.farDirty = true;
      this.age.fill(1e9);
      this.rot.lookAt(sun, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)).invert();
    }
    for (let i = 0; i < 3; i++) this.age[i]!++;
    this.stir = this.others?.stirred() || this.stir;
    const flat = new THREE.Vector3(fwd.x, fwd.y * 0.4, fwd.z);
    for (let i = 0; i < 2; i++) {
      const want = cam.clone().addScaledVector(flat, this.radius[i]! * 0.62),
        off = want.distanceTo(this.centre[i]!),
        first = this.age[i]! >= 1e9;
      // One map per frame where possible; the larger one can wait a little.
      if (i === 1 && !first && (this.age[1]! < 2 || (this.drawn && off < SLACK[1]! * 1.35 && this.age[1]! < 5)))
        continue;
      const move = first || off > SLACK[i]!;
      if (move) {
        this.centre[i]!.copy(want);
        this.fit(i, want);
      }
      const changed = this.prepare(el, i, cam);
      if (!move && !changed && !(this.stir && this.age[i]! > IDLE[i]!)) continue;
      this.draw(el, i, this.centre[i]!.z);
      if (i === 1) this.stir = false;
    }
    if (!this.farDirty || this.age[2]! <= 8 || (this.drawn && this.age[2]! < 14)) return;
    this.fit(2, new THREE.Vector3(...this.whole.at));
    this.prepare(el, 2, cam);
    this.draw(el, 2, 0);
    // Sunlight tint behind stained glass, same projection as the castle map.
    const { renderer: r } = this.g;
    el.prepare({ id: 'glass', vp: this.vps[2]!, eye: cam, texel: 0, pixel: 0, least: 0, sight: null });
    r.setRenderTarget(this.glass);
    r.setClearColor(0xffffff, 1);
    r.clear(true, false, false);
    r.render(el.glassScene, NOCAM);
    r.setClearColor(0x000000, 1);
    this.farDirty = false;
  }

  private prepare(el: ElementRenderer, i: number, eye: THREE.Vector3): boolean {
    el.shadowVP.value.copy(this.vps[i]!);
    return el.prepare({
      id: VIEWS[i]!,
      vp: this.vps[i]!,
      eye,
      texel: (2 * this.radius[i]!) / this.maps[i]!.width,
      pixel: 0,
      least: LEAST[i]!,
      sight: null,
    });
  }

  private draw(el: ElementRenderer, i: number, z: number): void {
    const { renderer: r } = this.g,
      map = this.maps[i]!;
    r.setRenderTarget(map);
    r.state.buffers.depth.setMask(true);
    r.clear(false, true, false);
    r.render(el.shadowScene, NOCAM);
    if (this.others) {
      // Ground covered by the map: a low sun stretches it.
      const half = i === 2 ? 1e3 : this.radius[i]! / Math.max(0.2, U.uSunDir.value.y);
      this.others.strip(z - half, z + half);
      r.render(this.others.scene, NOCAM);
    }
    discard(r, 1, false);
    this.age[i] = 0;
    this.drawn++;
  }
}
