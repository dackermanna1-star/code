// Loads every binary, texture and model, reporting progress. Results live on `assets`.
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/jsm/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/jsm/meshopt_decoder.module.js';
export const BASE = new URL('../../assets/', import.meta.url).href;
export const assets = { tex: {}, json: {}, bin: {}, glb: {}, characters: {}, vehicles: {} };
const gltf = new GLTFLoader(); gltf.setMeshoptDecoder(MeshoptDecoder);
// textures inside a .glb arrive as blob: URLs. Reading them through an <img> works under page policies that forbid fetch(blob:).
class BlobImages extends THREE.Loader {
  constructor(m) { super(m); this.isImageBitmapLoader = true; }
  load(url, ok, _, fail) { const im = new Image(); im.onload = () => createImageBitmap(im, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => createImageBitmap(im)).then(ok, fail); im.onerror = () => fail?.(new Error('image ' + url)); im.src = url; }
}
gltf.register(p => { p.textureLoader = new BlobImages(p.options.manager); return { name: 'blob_images' }; });
const mk = o => new THREE.ImageBitmapLoader().setOptions({ imageOrientation: o, premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); const bmp = mk('from-image'), bmpF = mk('flipY');
export let maxAniso = 4; export const setAniso = v => { maxAniso = v; };
export async function texture(path, { srgb = false, wrap = true, aniso = maxAniso, mips = true, max = 0, flip = false } = {}) { // flip only for art used with three.js-made geometry; glTF UVs run top-down
  let img = await (flip ? bmpF : bmp).loadAsync(BASE + path);
  if (max && img.width > max) img = await createImageBitmap(img, { resizeWidth: max, resizeHeight: Math.round(img.height * max / img.width), resizeQuality: 'high' });
  const t = new THREE.Texture(img); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.needsUpdate = true; return t;
}
export const loadGLB = path => gltf.loadAsync(BASE + path);
const json = p => fetch(BASE + p).then(r => { if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); });
const bin = p => fetch(BASE + p).then(r => { if (!r.ok) throw new Error(p + ' ' + r.status); return r.arrayBuffer(); });
const SETS = 'tile_floor tile_wall asphalt road siding_white siding_red siding_clean brick ceiling plaster plaster_dirty concrete sidewalk concrete_raw wood_shelf wood_dark wood_old wood_panel gravel forest mud grass metal_paint metal metal_rust rust roof bark cork leaves'.split(' ');
export async function loadCore(onProgress, texMax) {
  const jobs = []; let done = 0; const add = (p, w = 1) => { jobs.push(p.then(v => { done += w; onProgress(done / total); return v; })); }; let total = 1;
  const T = (k, p, o) => add(texture(p, { max: texMax, ...o }).then(t => { assets.tex[k] = t; }));
  for (const s of SETS) { T(s, `tex/${s}_c.webp`, { srgb: true }); T(s + '_n', `tex/${s}_n.jpg`); }
  T('noise', 'tex/noise.png', { max: 0 }); T('lot', 'tex/lot.webp', { wrap: false, max: 0, flip: true }); T('puddle', 'tex/puddle.webp', { wrap: false, max: 0, flip: true }); T('labels', 'tex/labels.webp', { srgb: true, wrap: false, flip: true, max: texMax < 1024 ? 2048 : 0 }); T('signs', 'tex/signs.webp', { srgb: true, wrap: false, max: texMax < 1024 ? 2048 : 0 });
  for (const s of ['pine', 'spruce', 'bare', 'scrub']) T(s, `tex/${s}.webp`, { srgb: true, wrap: false, max: 0, flip: true });
  for (const s of ['int_A', 'int_B', 'ext_A', 'ext_B']) T('lm_' + s, `world/${s}.webp`, { wrap: false, max: 0, aniso: 1 });
  for (const s of ['world/world', 'world/bake', 'tex/signs', 'anim/anims', 'audio/sfx', 'audio/voice']) add(json(s + '.json').then(v => { assets.json[s.split('/')[1]] = v; }));
  for (const s of ['world/world', 'world/probes', 'anim/anims', 'audio/sfx', 'audio/voice']) add(bin(s + '.bin').then(v => { assets.bin[s.split('/')[1]] = v; }), s.startsWith('audio') ? 4 : 1);
  add(loadGLB('world/world.glb').then(g => { assets.glb.world = g; }), 3); add(loadGLB('props/props.glb').then(g => { assets.glb.props = g; }), 4);
  total = jobs.length + 14; await Promise.all(jobs); onProgress(1);
}
const pending = {};
export function vehicle(name) { return pending['v' + name] ??= loadGLB(`vehicles/${name}.glb`).then(g => (assets.vehicles[name] = g)); }
export function character(name) { return pending['c' + name] ??= loadGLB(`characters/${name}.glb`).then(g => (assets.characters[name] = g)); }
