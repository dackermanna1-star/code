import * as THREE from 'three';
import type { Vec3 } from '../shared/vec';
import { dataTexture, setFormat, U, type UniformMap } from './gfx';

/** Lights shaded per frame, voxel shadow maps kept, and screen tile size in pixels. */
export const MAX_LIGHTS = 64,
  SHADOW_LAYERS = 112,
  TILE = 64;

/** A point light with a small spherical source. Lights live in a list and are re-ranked each frame. */
export interface PointLight {
  pos: Vec3;
  color: Vec3;
  radius: number;
  size: number;
  /** Layer of its voxel shadow map or -1. */
  layer: number;
  /** Final multiplier: flicker, fade. */
  power: number;
  on: boolean;
  /** Fraction spread as soft fill to stand in for bounced light of sudden flashes. */
  fill: number;
}

/** Ranks lights, uploads them and bins them into screen tiles as 64-bit masks. */
export class LightGrid {
  readonly list: PointLight[] = [];
  readonly uniforms: UniformMap;
  readonly shadow: THREE.DataArrayTexture;
  private readonly data = new Float32Array(MAX_LIGHTS * 12);
  private readonly tex: THREE.DataTexture;
  private tiles = new Uint32Array(2);
  private tileTex: THREE.DataTexture;
  private readonly tile = new THREE.Vector4();
  private readonly v = new THREE.Vector3();
  visible = 0;

  constructor() {
    this.tex = dataTexture(this.data, 3, MAX_LIGHTS, 'rgba32f');
    this.tileTex = this.makeTiles(1, 1);
    this.shadow = new THREE.DataArrayTexture(
      new Float32Array(64 * 64 * 2 * SHADOW_LAYERS).fill(1),
      64,
      64,
      SHADOW_LAYERS,
    );
    setFormat(this.shadow, 'rg16f');
    this.shadow.type = THREE.FloatType;
    this.shadow.internalFormat = 'RG16F';
    this.shadow.needsUpdate = true;
    this.uniforms = {
      uLightTex: { value: this.tex },
      uTileTex: { value: this.tileTex },
      uTile: { value: this.tile },
      uLightShadow: { value: this.shadow },
    };
  }
  private makeTiles(w: number, h: number): THREE.DataTexture {
    this.tiles = new Uint32Array(w * h * 2);
    const t = new THREE.DataTexture(this.tiles, w, h, THREE.RGIntegerFormat, THREE.UnsignedIntType);
    t.internalFormat = 'RG32UI';
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  }
  add(l: Partial<PointLight> & { pos: Vec3; color: Vec3; radius: number }): PointLight {
    const p: PointLight = { size: 0.12, layer: -1, power: 1, on: true, fill: 0, ...l };
    this.list.push(p);
    return p;
  }
  /** Store a traced shadow map (64 x 64 rg floats) in a layer. */
  setShadow(layer: number, data: Float32Array): void {
    (this.shadow.image.data as unknown as Float32Array).set(data, layer * 8192);
    this.shadow.addLayerUpdate(layer);
    this.shadow.needsUpdate = true;
  }
  remove(l: PointLight): void {
    const i = this.list.indexOf(l);
    if (i >= 0) this.list.splice(i, 1);
  }

  /** `w,h`: internal resolution. */
  update(w: number, h: number, frustum: THREE.Frustum): void {
    const tx = Math.ceil(w / TILE),
      ty = Math.ceil(h / TILE);
    if (this.tileTex.image.width !== tx || this.tileTex.image.height !== ty) {
      this.tileTex.dispose();
      this.tileTex = this.makeTiles(tx, ty);
      this.uniforms.uTileTex!.value = this.tileTex;
    }
    const cam = U.uCam.value,
      s = new THREE.Sphere();
    const ranked = this.list
      .filter((l) => l.on && l.power > 0.002)
      .map((l) => {
        s.center.set(...l.pos);
        s.radius = l.radius;
        const d = Math.max(0.5, s.center.distanceTo(cam) - l.radius * 0.5);
        return {
          l,
          score: frustum.intersectsSphere(s)
            ? ((l.color[0] + l.color[1] + l.color[2]) * l.power * l.radius) / (d * d)
            : -1,
        };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_LIGHTS);
    this.tiles.fill(0);
    const tan = U.uTan.value;
    ranked.forEach(({ l }, i) => {
      const o = i * 12,
        d = this.data;
      d[o] = l.pos[0];
      d[o + 1] = l.pos[1];
      d[o + 2] = l.pos[2];
      d[o + 3] = l.radius;
      d[o + 4] = l.color[0] * l.power;
      d[o + 5] = l.color[1] * l.power;
      d[o + 6] = l.color[2] * l.power;
      d[o + 7] = l.layer;
      d[o + 8] = l.size;
      d[o + 9] = l.fill;
      // Screen bounds of the sphere of influence.
      const c = this.v.set(...l.pos).applyMatrix4(U.uView.value),
        z = -c.z,
        r = l.radius;
      let x0 = 0,
        x1 = tx - 1,
        y0 = 0,
        y1 = ty - 1;
      if (z > r + 0.1) {
        const span = (q: number, t: number): [number, number] => {
          const k = Math.sqrt(Math.max(0, q * q + z * z - r * r)),
            lo = (q * k - r * z) / (z * k + r * q),
            hi = (q * k + r * z) / (z * k - r * q);
          return [z * k + r * q > 0 ? lo / t : -1, z * k - r * q > 0 ? hi / t : 1];
        };
        const [a, b] = span(c.x, tan.x),
          [e, f] = span(c.y, tan.y);
        x0 = Math.max(0, Math.floor(((a * 0.5 + 0.5) * w) / TILE));
        x1 = Math.min(tx - 1, Math.floor(((b * 0.5 + 0.5) * w) / TILE));
        y0 = Math.max(0, Math.floor(((e * 0.5 + 0.5) * h) / TILE));
        y1 = Math.min(ty - 1, Math.floor(((f * 0.5 + 0.5) * h) / TILE));
      }
      const word = i >> 5,
        bit = 1 << (i & 31);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.tiles[(y * tx + x) * 2 + word]! |= bit;
    });
    this.visible = ranked.length;
    this.tile.set(tx, ty, 1 / TILE, ranked.length);
    this.tex.needsUpdate = true;
    this.tileTex.needsUpdate = true;
  }
}
