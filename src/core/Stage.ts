/**
 * A Stage is one loaded environment (the museum or a world). World modules receive it in `build(stage)` and use its
 * helpers; everything added through it is culled, lit, collided, graded and disposed of automatically.
 */
import * as THREE from 'three';
import { MaterialSet, type SurfaceDef } from '../render/MaterialSet.ts';
import { AmbientVolume } from '../render/AmbientVolume.ts';
import { Builder, type Chunk, type Proto } from '../kit/Builder.ts';
import { Terrain, type TerrainDef } from '../kit/Terrain.ts';
import { Plants } from '../kit/Plants.ts';
import { Actors } from '../kit/Actors.ts';
import { Water, type WaterDef } from '../render/Water.ts';
import { Mirror } from '../render/Mirror.ts';
import { Physics } from './Physics.ts';
import type { Grade } from '../render/Post.ts';
import type { AtmosphereParams } from '../render/Sky.ts';
import type { WorldContent, Evidence } from '../data/types.ts';
import type { SoundSpec } from '../audio/types.ts';
import { clamp } from '../kit/noise.ts';

export interface Shot { /** camera position and target */ from: [number, number, number]; to?: [number, number, number]; look: [number, number, number]; look2?: [number, number, number]; /** seconds */ t?: number }
export interface WorldConfig {
  materials: Record<string, SurfaceDef>;
  spawn: { pos: [number, number, number]; yaw: number };
  /** dayOfYear 1–365; hour = solar time on arrival; daySpeed = game minutes per real second (default .35) */
  time: { lat: number; dayOfYear: number; hour: number; daySpeed?: number; /** hours at which time turns around, to avoid black nights (default 5.3–19.5; the visitor can override) */ range?: [number, number] };
  atmosphere?: Partial<AtmosphereParams>;
  /** [state name, weight] – names from WEATHER */
  weather: [string, number][]; startWeather?: string;
  /** clear-air extinction (1/m), e.g. .0003 desert … .002 humid forest; mist = low ground fog strength 0–.03 and its top height */
  fog: { density: number; falloff?: number; base?: number; mist?: number; mistTop?: number; mistFalloff?: number; tint?: string };
  /** wind direction [x,z] (towards) */
  wind?: [number, number];
  grade?: Partial<Grade>;
  /** ambient-light volume: covers everything with interiors. cell ≈ .6–1.2 m */
  volume: { min: [number, number, number]; size: [number, number, number]; cell?: number; cellY?: number; minIndoor?: number; bounce?: number; directions?: number };
  /** keeps the visitor inside */
  bounds: { min: [number, number]; max: [number, number]; inside?: (x: number, z: number) => boolean };
  dirt?: string; cloudScale?: number;
  sounds?: SoundSpec[];
  /** two or three slow establishing shots on arrival */
  intro?: Shot[];
  /** colour of the arrival mist */
  veil?: string; eye?: number;
}
export interface WorldModule { content: WorldContent; config: WorldConfig; build(s: Stage): void | Promise<void>; /** brings its own baked lighting: no sun shadows, no ambient volume */ light?(s: Stage, cam: THREE.PerspectiveCamera): Promise<void>; update?(s: Stage, dt: number, t: number): void }

export interface Interactable { id: string; pos: THREE.Vector3; r: number; label: string; verb: string; kind: 'info' | 'door' | 'climb' | 'travel' | 'artifact' | 'sit' | 'use'; act: () => void; enabled?: () => boolean; reach?: number; evidence?: Evidence; seen?: boolean; hidden?: boolean }
export interface Lamp { pos: THREE.Vector3; color: THREE.Color; power: number; range: number; flicker: number; nightOnly?: boolean; seed: number }

export class Stage {
  readonly scene = new THREE.Scene(); readonly occ = new THREE.Scene(); mats: MaterialSet; b: Builder; terrain: Terrain = null; plants: Plants; actors: Actors; waters: Water[] = []; volume: AmbientVolume = null; readonly phys = new Physics(); readonly interact: Interactable[] = []; readonly lamps: Lamp[] = []; chunks: Chunk[] = []; onUpdate: ((dt: number, t: number) => void)[] = []; private disposables: (() => void)[] = []; mirrors: { m: Mirror; hide: THREE.Object3D[]; far?: number }[] = []; private proxies: { mesh: THREE.Mesh; q: WebGLQuery; busy: boolean; vis: boolean; box: THREE.Box3; chunk: Chunk; age: number }[] = [];
  /** visitor position (feet), shared by the engine */
  player: THREE.Vector3 = null;
  detailDist = 46; occlusion = true; surfaces: { test: (x: number, y: number, z: number) => boolean; s: string }[] = []; defaultSurface = 'dirt';
  constructor(readonly renderer: THREE.WebGLRenderer, readonly content: WorldContent, readonly config: WorldConfig) {
    this.mats = new MaterialSet(config.materials); this.b = new Builder(this.mats); this.plants = new Plants(this.mats); this.scene.add(this.plants.group); this.actors = new Actors((x, z, y) => this.phys.ground(x, Math.min(y, 900), z, 1000)); this.scene.add(this.actors.group); this.scene.matrixWorldAutoUpdate = true;
  }
  /* -------------------------------------------------- building */
  setTerrain(d: TerrainDef) { this.terrain = new Terrain(d, this.mats); this.scene.add(this.terrain.group); this.phys.height = d.height; for (const m of this.terrain.group.children as THREE.Mesh[]) if (m.userData.ring === 0) this.occ.add(new THREE.Mesh(m.geometry)); return this.terrain; }
  /** ground height of the terrain only */
  h(x: number, z: number) { return this.terrain ? this.terrain.height(x, z) : 0; }
  addWater(d: Omit<WaterDef, 'bed'> & { bed?: WaterDef['bed']; /** planar reflections when settings allow (one per world) */ mirror?: boolean }) { const w = new Water({ ...d, bed: d.bed ?? ((x, z) => this.h(x, z)) }); this.waters.push(w); this.scene.add(w.mesh); if (d.mirror) { const m = new Mirror(d.y, 640); m.every = 2; w.mirror = m; (w as any).wantMirror = m; this.mirrors.push({ m, hide: [w.mesh], far: 500 }); } return w; }
  /** Anchor an info point from content.points to a place in the world. r = size of the thing (m). */
  point(id: string, pos: [number, number, number], r = 0.5, reach = 5) { const p = this.content.points.find(q => q.id === id); if (!p) throw new Error(`no info point "${id}" in ${this.content.id}`); this.interact.push({ id: 'p:' + id, pos: new THREE.Vector3(...pos), r, label: p.title, verb: 'Read', kind: 'info', act: () => this.onInfo(id), reach: reach + r, evidence: p.evidence, hidden: p.hidden }); }
  onInfo: (id: string) => void = () => {}; /** museum features ask the app for things: 'travel' <world>, 'artifact' <id>, 'atlas' <tab> */ onEvent: (type: string, arg: string) => void = () => {}; onTravel: (pts: THREE.Vector3[], dur: number, yaw?: number) => Promise<void> = async () => {}; onSound: (n: string, at: THREE.Vector3) => void = () => {};
  /** Ladder between two points: interact at either end. `off` = where to step off at the top. */
  ladder(bottom: [number, number, number], top: [number, number, number], off: [number, number, number], label = 'ladder', start?: [number, number, number]) { const B = new THREE.Vector3(...(start ?? bottom)), T = new THREE.Vector3(...top), O = new THREE.Vector3(...off), foot = new THREE.Vector3(...bottom); const d = Math.max(1.4, foot.distanceTo(T) / 1.1); this.interact.push({ id: 'up' + this.interact.length, pos: foot.clone().setY(foot.y + 1.1), r: 0.4, label, verb: 'Climb up', kind: 'climb', reach: 2, act: () => { this.onTravel([foot, T, O], d); } }, { id: 'dn' + this.interact.length, pos: T.clone(), r: 0.4, label, verb: 'Climb down', kind: 'climb', reach: 2.4, act: () => { this.onTravel([T, foot, B], d); } }); }
  /** A longer walk skipped with a fade: interact at `at`, arrive at `to` facing `yaw`. `note` is shown while the screen is dark (say honestly what was skipped). */
  passage(at: [number, number, number], to: [number, number, number], yaw: number, label: string, note: string) { this.interact.push({ id: 'pass' + this.interact.length, pos: new THREE.Vector3(...at), r: 0.6, label, verb: 'Walk on to', kind: 'travel', reach: 3.2, act: () => this.onPassage(new THREE.Vector3(...to), yaw, note) }); }
  onPassage: (to: THREE.Vector3, yaw: number, note: string) => void = () => {};
  /** Hinged door / shutter from a prototype modelled with its hinge at x = 0, spanning +x. */
  door(p: Proto, at: { x: number; y: number; z: number; ry?: number }, o: { open?: number; w: number; h: number; t?: number; startOpen?: boolean; label?: string; locked?: string; sound?: string } ) {
    const m = this.b.object(p); m.castShadow = true; const g = new THREE.Group(); g.position.set(at.x, at.y, at.z); g.rotation.y = at.ry ?? 0; m.matrixAutoUpdate = true; g.add(m); this.scene.add(g); g.updateMatrixWorld(true); const t = o.t ?? 0.06; const bx = { box: new THREE.Box3(new THREE.Vector3(0, 0, -t / 2), new THREE.Vector3(o.w, o.h, t / 2)), mat: new THREE.Matrix4(), inv: new THREE.Matrix4(), on: true }; this.phys.boxes.push(bx); let a = o.startOpen ? 1 : 0, to = a; const ang = o.open ?? 1.75; const sync = () => { m.rotation.y = a * ang; m.updateMatrixWorld(true); bx.mat.copy(m.matrixWorld); bx.inv.copy(bx.mat).invert(); }; sync(); const c = new THREE.Vector3(o.w / 2, Math.min(1.2, o.h / 2), 0).applyMatrix4(g.matrixWorld);
    const it: Interactable = { id: 'door' + this.interact.length, pos: c, r: 0.5, label: o.label ?? 'door', verb: o.startOpen ? 'Close' : 'Open', kind: 'door', reach: 2.4, act: () => { if (o.locked) return; to = to ? 0 : 1; it.verb = to ? 'Close' : 'Open'; this.onSound(o.sound ?? 'door', c); }, enabled: () => !o.locked }; if (!o.locked) this.interact.push(it); this.onUpdate.push(dt => { if (a !== to) { a += Math.sign(to - a) * Math.min(Math.abs(to - a), dt / 0.9); sync(); } }); return m;
  }
  /** Warm light source (oil lamp, hearth, candle). Only the 4 nearest are lit at once. power ≈ 2 lamp … 14 hearth */
  lamp(pos: [number, number, number], o: { power?: number; range?: number; color?: string; flicker?: number; nightOnly?: boolean; flame?: number } = {}) { this.lamps.push({ pos: new THREE.Vector3(...pos), color: new THREE.Color(o.color ?? '#ffa04a'), power: o.power ?? 3, range: o.range ?? 7, flicker: o.flicker ?? 0.25, nightOnly: o.nightOnly, seed: this.lamps.length * 13.7 }); if (o.flame) this.flame(pos, o.flame); }
  private flames: { p: THREE.Vector3; s: number }[] = [];
  /** Small animated flame billboard, s = height in metres. */
  flame(pos: [number, number, number], s = 0.06) { this.flames.push({ p: new THREE.Vector3(...pos), s }); }
  private smokes: { p: THREE.Vector3; s: number; h: number; c: THREE.Color }[] = [];
  /** Rising smoke / steam column. size = width at top (m), height (m). */
  smoke(pos: [number, number, number], size = 1, height = 6, color = '#b9b4ac') { this.smokes.push({ p: new THREE.Vector3(...pos), s: size, h: height, c: new THREE.Color(color) }); }
  /** Which footstep sound an area has; later entries win. Names: dirt sand stone wood gravel grass mud water tile carpet leaves reed plaster */
  footing(s: string, test: (x: number, y: number, z: number) => boolean) { this.surfaces.push({ s, test }); }
  /** Cloth that moves in the wind (awnings, laundry, banners). Attached along the first edge a–b. */
  cloth(a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number], surface: string, o: { tint?: string; sag?: number; flap?: number; ev?: Evidence } = {}) { this.b.with({ s: surface, tint: o.tint ?? '#ffffff', ds: true, collide: false, ev: o.ev ?? this.b.st.ev, wobble: 0 }, () => this.b.quad(a, b, c, d, { nu: 8, nv: 8, sag: o.sag ?? 0.12 })); }
  /**
   * A painted or inscribed surface: murals, dipinti, hieroglyphs, signs. `paint` draws on a canvas of `px` pixels per metre.
   * The panel is a w×h quad centred at `at`, facing +z before rotation `ry`; transparent where nothing is painted.
   */
  panel(o: { at: [number, number, number]; w: number; h: number; ry?: number; rx?: number; px?: number; paint: (c: CanvasRenderingContext2D, W: number, H: number) => void; ev?: Evidence; rough?: number; relief?: number; glow?: number; opaque?: boolean; key?: string }) {
    const px = Math.min(o.px ?? 220, 2048 / Math.max(o.w, o.h)); const W = Math.max(8, Math.round(o.w * px)), H = Math.max(8, Math.round(o.h * px)); let t = o.key ? this.panelTex.get(o.key) : null; let bump: THREE.Texture = null;
    if (!t) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; o.paint(cv.getContext('2d'), W, H); t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.disposables.push(() => t.dispose()); if (o.key) this.panelTex.set(o.key, t); } if (o.relief) bump = t;
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: o.rough ?? 0.85, transparent: !o.opaque, depthWrite: !!o.opaque, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, bumpMap: bump, bumpScale: o.relief ?? 1 }); if (o.glow) { m.emissive.set('#ffffff'); m.emissiveMap = t; m.emissiveIntensity = o.glow; } m.userData.evidence = o.ev ?? this.b.st.ev; const q = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), m); q.applyMatrix4(this.b.matrix.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...o.at), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)))); q.receiveShadow = true; q.renderOrder = 2; q.updateMatrix(); q.matrixAutoUpdate = false; this.scene.add(q); this.disposables.push(() => { q.geometry.dispose(); m.dispose(); }); return q;
  }
  private panelTex = new Map<string, THREE.Texture>();
  add(o: THREE.Object3D, dispose?: () => void) { this.scene.add(o); this.disposables.push(dispose ?? (() => o.traverse(c => { const m = c as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); ([] as THREE.Material[]).concat(m.material).forEach(x => x.dispose()); } }))); return o; }

  /* -------------------------------------------------- finishing */
  /** overrides the sky as reflected environment (museum rooms) */
  env: THREE.Texture = null;
  async finish(y: (label: string, f: number) => Promise<void>, q: { shadows: boolean; directions: number; own?: boolean }) {
    const f = this.b.finish(); this.chunks = f.chunks; for (const c of f.chunks) { this.scene.add(c.mesh); this.disposables.push(() => c.mesh.geometry.dispose()); if (c.lod === 'all' && c.mesh.castShadow) { const m = new THREE.Mesh(c.mesh.geometry); m.frustumCulled = false; this.occ.add(m); } }
    await y('Indexing collisions', 0.72); this.phys.setStatic(f.collider.position, f.collider.index); for (const o of this.plants.occluders) this.occ.add(o); if (this.flames.length) this.makeFlames(); if (this.smokes.length) this.makeSmoke(); this.scene.updateMatrixWorld(true); this.occ.updateMatrixWorld(true);
    if (q.own) { this.makeProxies(); return; }
    await y('Baking sky light', 0.78); const v = this.config.volume; this.volume = new AmbientVolume(this.renderer, { min: new THREE.Vector3(...v.min), size: new THREE.Vector3(...v.size), cell: v.cell, cellY: v.cellY, minIndoor: v.minIndoor, bounce: v.bounce, directions: Math.min(q.directions, v.directions ?? 64) }); await this.volume.bake(this.occ, () => y('Baking sky light', 0.85)); this.makeProxies();
  }
  private makeProxies() { const gl = this.renderer.getContext() as WebGL2RenderingContext; const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }); const unit = new THREE.BoxGeometry(1, 1, 1); for (const c of this.chunks) { if (c.lod !== 'all') continue; const box = c.mesh.geometry.boundingBox.clone().expandByScalar(0.6); const m = new THREE.Mesh(unit, mat); box.getCenter(m.position); box.getSize(m.scale); m.updateMatrix(); m.updateMatrixWorld(); m.matrixAutoUpdate = false; m.renderOrder = 40; m.layers.set(3); const p = { mesh: m, q: gl.createQuery(), busy: false, vis: true, box: box.clone().expandByScalar(1.5), chunk: c, age: 0 }; let on = false; m.onBeforeRender = () => { if (!p.busy && this.queryNow) { gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, p.q); on = true; } }; m.onAfterRender = () => { if (on) { gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); on = false; p.busy = true; } }; this.scene.add(m); this.proxies.push(p); } this.disposables.push(() => { unit.dispose(); mat.dispose(); this.proxies.forEach(p => gl.deleteQuery(p.q)); }); }
  queryNow = false;
  /** Visibility for this frame: detail distance + last frame's occlusion queries. */
  cull(cam: THREE.Camera) { const gl = this.renderer.getContext() as WebGL2RenderingContext; const p = cam.position; for (const c of this.chunks) { if (c.lod === 'all') { c.mesh.visible = true; continue; } const d = Math.max(0, Math.hypot(p.x - c.center.x, p.z - c.center.z) - c.radius * 0.5); c.mesh.visible = c.lod === 'near' ? d < this.detailDist : d >= this.detailDist; } if (this.occlusion) for (const x of this.proxies) { if (x.busy && gl.getQueryParameter(x.q, gl.QUERY_RESULT_AVAILABLE)) { x.vis = !!gl.getQueryParameter(x.q, gl.QUERY_RESULT); x.busy = false; } x.chunk.mesh.visible = x.vis || x.box.containsPoint(p); } this.plants.update(p); }
  /** Static casters must not disappear from shadow maps because the camera cannot see them. */
  uncull() { for (const c of this.chunks) if (c.lod !== 'far') c.mesh.visible = true; }

  private makeFlames() { const n = this.flames.length; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); this.flames.forEach((f, i) => a.set([f.p.x, f.p.y, f.p.z, f.s], i * 4)); g.setAttribute('aI', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uT: { value: 0 } }, vertexShader: `attribute vec4 aI; varying vec2 vU; varying float vS; void main(){ vU = position.xy; vS = dot( aI.xyz, vec3( 3.1, 1.7, 2.3 ) ); vec3 v = cameraPosition - aI.xyz; v.y = 0.0; v = normalize( v ); vec3 r = vec3( v.z, 0.0, -v.x ); gl_Position = projectionMatrix * viewMatrix * vec4( aI.xyz + r * position.x * aI.w * 0.9 + vec3( 0.0, position.y * aI.w * 1.3 - aI.w * 0.1, 0.0 ), 1.0 ); }`, fragmentShader: `varying vec2 vU; varying float vS; uniform float uT; void main(){ float t = uT * 7.0 + vS * 9.0; float y = vU.y; float x = vU.x + ( sin( t + y * 5.0 ) * 0.09 + sin( t * 2.3 + y * 9.0 ) * 0.05 ) * y; float w = 0.26 * sqrt( y + 0.02 ) * ( 1.0 - y ) * 1.9 * ( 0.9 + 0.1 * sin( t * 1.7 ) ); float d = smoothstep( w, w * 0.25, abs( x ) ) * smoothstep( 0.0, 0.1, y ) * smoothstep( 1.0, 0.6, y ); vec3 c = mix( vec3( 1.0, 0.72, 0.3 ), vec3( 1.0, 0.32, 0.06 ), y ) * 7.0; c = mix( c, vec3( 0.25, 0.4, 1.0 ), smoothstep( 0.16, 0.0, y ) * 0.6 ); gl_FragColor = vec4( c * d, d ); }` }); m.onBeforeCompile = () => {}; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 70; this.scene.add(o); this.onUpdate.push((_, t) => m.uniforms.uT.value = t); this.disposables.push(() => { g.dispose(); m.dispose(); }); }
  private makeSmoke() { const K = 14, n = this.smokes.length * K; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 3); this.smokes.forEach((s, i) => { for (let k = 0; k < K; k++) { const j = i * K + k; a.set([s.p.x, s.p.y, s.p.z, s.s], j * 4); b.set([k / K, s.h, (i * 0.37 + k * 0.61) % 1, 0], j * 4); c.set([s.c.r, s.c.g, s.c.b], j * 3); } }); g.setAttribute('aI', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aJ', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 3)); g.instanceCount = n; const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { uT: { value: 0 }, uW: { value: new THREE.Vector3() }, uL: { value: new THREE.Color() }, tN: { value: null } }, vertexShader: `attribute vec4 aI, aJ; attribute vec3 aC; uniform float uT; uniform vec3 uW; varying vec2 vU; varying float vA, vR; varying vec3 vC; void main(){ float l = fract( aJ.x + uT * 0.045 * ( 1.0 + 3.0 / aJ.y ) ); vU = position.xy; vR = aJ.z * 6.28 + l * 1.5; vA = smoothstep( 0.0, 0.12, l ) * pow( 1.0 - l, 1.6 ); vC = aC; vec3 p = aI.xyz + vec3( uW.x, 0.0, uW.y ) * uW.z * l * l * aJ.y * 1.1 + vec3( sin( aJ.z * 40.0 + l * 5.0 ), 0.0, cos( aJ.z * 50.0 + l * 4.0 ) ) * aI.w * 0.15 * l + vec3( 0.0, aJ.y * pow( l, 0.8 ), 0.0 ); float s = aI.w * ( 0.18 + 1.1 * l ); vec4 v = viewMatrix * vec4( p, 1.0 ); v.xy += position.xy * s * 1.6; gl_Position = projectionMatrix * v; }`, fragmentShader: `varying vec2 vU; varying float vA, vR; varying vec3 vC; uniform sampler2D tN; uniform vec3 uL; void main(){ float c = cos( vR ), s = sin( vR ); vec2 q = mat2( c, s, -s, c ) * vU; float n = texture2D( tN, q * 0.16 + vR * 0.37 ).r; float d = smoothstep( 0.5, 0.05, length( vU ) ) * smoothstep( 0.28, 0.72, n + 0.12 ); gl_FragColor = vec4( vC * uL, d * vA * 0.42 ); }` }); m.onBeforeCompile = () => {}; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 75; this.scene.add(o); this.smokeMat = m; this.onUpdate.push((_, t) => m.uniforms.uT.value = t); this.disposables.push(() => { g.dispose(); m.dispose(); }); }
  smokeMat: THREE.ShaderMaterial = null;
  surfaceAt(x: number, y: number, z: number) { for (let i = this.surfaces.length - 1; i >= 0; i--) if (this.surfaces[i].test(x, y, z)) return this.surfaces[i].s; return this.defaultSurface; }
  async dispose() { this.disposables.forEach(f => f()); this.volume?.dispose(); this.terrain?.dispose(); this.plants.dispose(); await this.actors.dispose(); this.waters.forEach(w => w.dispose()); this.mirrors.forEach(m => m.m.dispose()); this.mats.dispose(); void clamp; }
}
