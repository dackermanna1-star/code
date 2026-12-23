import * as THREE from 'three';
import { discard, target, U, type Gfx, type UniformMap } from './gfx';
import type { ElementRenderer } from './elements';

const RADIUS = [10, 34, 56], REACH = [9.2, 30, 1e6];

/** Three nested orthographic shadow maps: hands-on detail, surroundings, whole castle. */
export class SunShadows {
  readonly maps: THREE.WebGLRenderTarget[]; readonly glass: THREE.WebGLRenderTarget;
  readonly uniforms: UniformMap;
  private readonly vps = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
  private readonly info = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()];
  private readonly rot = new THREE.Matrix4(); private readonly lastSun = new THREE.Vector3();
  private frame = 0; private farAge = 1e9;
  /** Set when static geometry changed so the castle-wide map must be redrawn. */
  farDirty = true;
  readonly extra = new THREE.Scene();

  constructor(private readonly g: Gfx, size: [number, number, number]) {
    this.maps = size.map((s) => target(s, s, ['r8'], { depth: true, filter: 'nearest' }));
    this.glass = target(1536, 1536, ['rgba16f']);
    this.uniforms = {
      uSh0: { value: this.maps[0]!.depthTexture }, uSh1: { value: this.maps[1]!.depthTexture }, uSh2: { value: this.maps[2]!.depthTexture }, uGlassMap: { value: this.glass.texture },
      uSunVP0: { value: this.vps[0] }, uSunVP1: { value: this.vps[1] }, uSunVP2: { value: this.vps[2] }, uSunInfo: { value: this.info }, uSunSoft: { value: 1 },
    };
  }

  private fit(i: number, centre: THREE.Vector3): void {
    const R = RADIUS[i]!, size = this.maps[i]!.width, range = i === 2 ? 190 : 150;
    // Snap to whole texels in light space so the map does not shimmer.
    const c = centre.clone().applyMatrix4(this.rot), t = (2 * R) / size;
    c.x = Math.round(c.x / t) * t; c.y = Math.round(c.y / t) * t;
    this.vps[i]!.makeOrthographic(c.x - R, c.x + R, c.y + R, c.y - R, -c.z - range / 2, -c.z + range / 2).multiply(this.rot);
    this.info[i]!.set(2 * R, range, 1 / size, REACH[i]!);
  }

  render(el: ElementRenderer, cam: THREE.Vector3, fwd: THREE.Vector3): void {
    const { renderer: r } = this.g, sun = U.uSunDir.value;
    if (U.uSunColor.value.lengthSq() < 1e-8) return;
    if (sun.distanceToSquared(this.lastSun) > 1e-8) {
      this.lastSun.copy(sun); this.farDirty = true; this.farAge = 1e9;
      this.rot.lookAt(sun, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)).invert();
    }
    this.frame++; this.farAge++;
    const flat = new THREE.Vector3(fwd.x, fwd.y * 0.4, fwd.z);
    const views: ('near' | 'mid' | 'far')[] = ['near', 'mid', 'far'];
    for (let i = 0; i < 3; i++) {
      if (i === 1 && this.frame > 2 && this.frame & 1) continue;
      if (i === 2 && !(this.farDirty && this.farAge > 7)) continue;
      this.fit(i, i === 2 ? new THREE.Vector3(0, 6, -5) : cam.clone().addScaledVector(flat, RADIUS[i]! * 0.62));
      el.shadowVP.value.copy(this.vps[i]!);
      el.prepare(views[i]!, this.vps[i]!, cam);
      r.setRenderTarget(this.maps[i]!); r.state.buffers.depth.setMask(true); r.clear(false, true, false);
      r.render(el.shadowScene, NOCAM); r.render(this.extra, NOCAM);
      discard(r, 1, false);
      if (i === 2) {
        // Sunlight tint behind stained glass, same projection as the castle map.
        el.prepare('glass', this.vps[2]!, cam);
        r.setRenderTarget(this.glass); r.setClearColor(0xffffff, 1); r.clear(true, false, false); r.render(el.glassScene, NOCAM); r.setClearColor(0x000000, 1);
        this.farDirty = false; this.farAge = 0;
      }
    }
  }
}
const NOCAM = new THREE.Camera();
