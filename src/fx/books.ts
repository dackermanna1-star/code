import * as THREE from 'three';
import { FullscreenPass, setFormat } from '../render/gfx';
import { HEAD } from '../render/glsl';
import { BOOKS } from '../shared/books';

const PACK_FS = /* glsl */ `
${HEAD}
uniform sampler2D tA, tB, tC; uniform float uPart; out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / float(SIZE); vec3 a = texture(tA, uv).rgb, b = texture(tB, uv).rgb, c = texture(tC, uv).rgb;
  o = uPart < 0.5 ? vec4(a, c.r) : vec4(b, c.g);
}`;

async function image(url: string): Promise<THREE.Texture> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const t = new THREE.Texture(
    (await createImageBitmap(await r.blob(), {
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none',
    })) as unknown as HTMLImageElement,
  );
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

/**
 * Flipbooks as a texture array, two layers per book:
 * even: light from right, left, top + opacity; odd: light from bottom, front, back + heat.
 */
export async function loadBooks(r: THREE.WebGLRenderer, base: string, size: number): Promise<THREE.Texture> {
  const out = new THREE.WebGLArrayRenderTarget(size, size, BOOKS.length * 2, {
    depthBuffer: false,
    generateMipmaps: false,
  });
  setFormat(out.texture, 'rgba8');
  out.texture.minFilter = THREE.LinearMipmapLinearFilter;
  out.texture.generateMipmaps = false;
  const all = await Promise.all(
    BOOKS.map((b) => Promise.all(['a', 'b', 'c'].map((k) => image(`${base}fx/${b}_${k}.webp`)))),
  );
  const pass = new FullscreenPass(
    'books',
    PACK_FS,
    { tA: { value: null }, tB: { value: null }, tC: { value: null }, uPart: { value: 0 } },
    { defines: { SIZE: size } },
  );
  all.forEach((t, i) => {
    pass.u('tA').value = t[0];
    pass.u('tB').value = t[1];
    pass.u('tC').value = t[2];
    for (const part of [0, 1]) {
      pass.u('uPart').value = part;
      if (i === all.length - 1 && part) out.texture.generateMipmaps = true;
      pass.render(r, out, i * 2 + part, true);
    }
    for (const x of t) {
      (x.image as unknown as ImageBitmap).close();
      x.dispose();
    }
  });
  r.setRenderTarget(null);
  pass.mat.dispose();
  return out.texture;
}
