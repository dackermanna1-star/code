import * as THREE from 'three';
import { atmosphere, TIMES, type Atmosphere, type TimeOfDay } from '../shared/atmosphere';
import { setFormat, U, type UniformMap } from './gfx';

/** Panorama sky plus the sun derived from it. */
export class Sky {
  readonly uniforms: UniformMap;
  time: TimeOfDay = TIMES[0]!;
  atm: Atmosphere = atmosphere(TIMES[0]!);
  private readonly tex = new THREE.Texture();
  constructor() {
    const t = this.tex;
    setFormat(t, 'rgba8');
    t.wrapS = THREE.RepeatWrapping;
    t.flipY = false;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    this.uniforms = {
      uSkyTex: { value: t },
      uSkyParam: { value: new THREE.Vector4(0.5, 0, 0, 0) },
      uSkyTint: { value: new THREE.Vector3(1, 1, 1) },
      uHorizon: { value: new THREE.Vector3(0.2, 0.2, 0.2) },
    };
  }
  async load(t: TimeOfDay, base: string): Promise<void> {
    const img = await createImageBitmap(await (await fetch(`${base}skies/${t.sky}.jpg`)).blob(), {
      imageOrientation: 'flipY',
      colorSpaceConversion: 'none',
    });
    const a = atmosphere(t);
    this.time = t;
    this.atm = a;
    this.tex.image = img;
    this.tex.needsUpdate = true;
    U.uSunDir.value.set(...a.sunDir);
    U.uSunColor.value.set(...a.sun);
    (this.uniforms.uSkyParam!.value as THREE.Vector4).set(a.bend.el, a.bend.lift, a.rot, a.bend.az);
    (this.uniforms.uSkyTint!.value as THREE.Vector3).setScalar(a.gain);
    (this.uniforms.uHorizon!.value as THREE.Vector3).set(...a.horizon);
  }
}
