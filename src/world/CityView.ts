import * as THREE from 'three';
import { CityPlan, WORLD } from './CityPlan';
import { buildGround, buildWater } from './CityGround';
import { buildBuildings } from './CityBuildings';
import { buildStructures } from './CityStructures';
import { worldMaterial, groundMaterial } from '../render/surface';
import { buildLampGrid, patch, type LampGrid, type StaticLight } from '../render/shared';
import { PropRenderer } from '../render/PropRenderer';
import type { PropSystem } from '../sim/PropSystem';

const tick = () => new Promise<void>(r => setTimeout(r, 0));
/** Everything visible that is not a vehicle. */
export class CityView {
  root = new THREE.Group(); props!: PropRenderer; grid!: LampGrid; private detail: { m: THREE.Mesh; x: number; z: number; r: number }[] = []; private chunks: { m: THREE.Mesh; x: number; z: number; r: number }[] = [];
  detailRange = 170; viewRange = 900;
  constructor(private plan: CityPlan, private ps: PropSystem) {}
  async build(scene: THREE.Scene, progress: (f: number, t: string) => void) {
    const world = worldMaterial(), inst = worldMaterial(true), ground = groundMaterial(); scene.add(this.root);
    progress(0, 'Paving streets'); await tick(); buildGround(this.plan, ground, this.root); buildWater(this.root);
    progress(0.25, 'Raising buildings'); await tick(); const b = buildBuildings(this.plan, world, this.root);
    progress(0.6, 'Hanging the expressway'); await tick(); const s = buildStructures(this.plan, world, this.root);
    progress(0.75, 'Placing street furniture'); await tick();
    const glass = patch(new THREE.MeshStandardMaterial({ color: 0x0c1214, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }), { key: 'shopglass', end: 'float fr_=pow(1.-abs(dot(normalize(vWPos-cameraPosition),normalize((vec4(normal,0.)*viewMatrix).xyz))),3.); gl_FragColor.a=mix(.16,.85,fr_);' });
    this.props = new PropRenderer(this.ps, this.plan, inst, glass, this.root);
    const L: StaticLight[] = [...b.lights, ...s, ...this.props.staticLights()]; this.grid = buildLampGrid(L, WORLD.x0, WORLD.z0, WORLD.x1, WORLD.z1);
    const info = (m: THREE.Mesh) => { m.geometry.computeBoundingSphere(); const c = m.geometry.boundingSphere!; return { m, x: c.center.x, z: c.center.z, r: c.radius }; };
    this.detail = b.detail.map(info); this.chunks = this.root.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh && c.name === 'building').map(info);
    progress(1, 'City ready');
  }
  update(x: number, z: number, alpha: number) {
    for (const d of this.detail) d.m.visible = Math.hypot(d.x - x, d.z - z) - d.r * 0.6 < this.detailRange;
    for (const d of this.chunks) d.m.visible = Math.hypot(d.x - x, d.z - z) - d.r < this.viewRange;
    this.props.update(x, z, alpha); this.grid.flush();
  }
}
