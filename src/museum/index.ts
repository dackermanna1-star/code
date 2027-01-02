/** The museum: assembles the building, its signs, glass and collection, and streams what is near the visitor. */
import * as THREE from 'three';
import type { Stage, WorldModule, WorldConfig } from '../core/Stage.ts';
import type { WorldContent } from '../data/types.ts';
import { collection } from '../data/collection.ts';
import { HALL, ROT, DOORS, ROOMS, roomAt, type RoomId } from './plan.ts';
import { Ctx, DOORWAYS } from './ctx.ts';
import { buildHall } from './hall.ts';
import { buildRotunda } from './rotunda.ts';
import { buildGalleries } from './galleries.ts';
import { Signs } from './signs.ts';
import { Objects } from './objects.ts';
import { Portals } from './portals.ts';
import { BakedLight, L, bake, exportScene, uberBaked, type BakeMesh } from './light.ts';
import { G } from '../render/shaderlib.ts';
import { Mirror } from '../render/Mirror.ts';
import { getTextureManifest } from '../render/MaterialSet.ts';
import type { Player } from '../core/Player.ts';

const M: WorldConfig['materials'] = {
  stone: { tex: 'stone_clad', recolor: true, tint: '#cdbfa6', tile: 2.9, rough: 0.9, normal: 0.7, macro: 0.16, dirt: 0 }, smooth: { tex: 'plaster_fine', recolor: true, tint: '#cfc2aa', rough: 0.8, normal: 0.35, macro: 0.12, dirt: 0 }, flag: { tex: 'limestone_tile', recolor: true, tint: '#b8ab95', tile: 2.4, rough: 0.62, normal: 0.35, macro: 0.14, dirt: 0 }, flagD: { tex: 'granite_dark', recolor: true, tint: '#4a4947', tile: 2.2, rough: 0.55, normal: 0.3, macro: 0.1, dirt: 0 }, dial: { tex: 'plaster_fine', recolor: true, tint: '#c9bda6', tile: 4, rough: 0.35, normal: 0.12, macro: 0.16, dirt: 0 },
  paint: { tex: 'plaster_fine', recolor: true, rough: 1.05, normal: 0.3, macro: 0.05, dirt: 0 }, paintS: { rough: 0.45, macro: 0, dirt: 0 }, parquet: { tex: 'parquet', recolor: true, rough: 0.8, normal: 0.5, macro: 0.1, dirt: 0 }, oakD: { tex: 'oak_dark', recolor: true, tint: '#8a6a49', rough: 0.85, normal: 0.5, macro: 0.05, dirt: 0 },
  bronze: { tint: '#7d6145', metal: 1, rough: 0.36, macro: 0.05, dirt: 0 }, bronzeD: { tint: '#4b3e33', metal: 1, rough: 0.46, macro: 0.05, dirt: 0 }, brass: { tint: '#c09a58', metal: 1, rough: 0.26, macro: 0, dirt: 0 }, steel: { tint: '#a3a6a8', metal: 1, rough: 0.34, macro: 0, dirt: 0 }, blackm: { tint: '#1b1c1e', rough: 0.5, macro: 0, dirt: 0 }, acrylic: { tint: '#c9ccca', rough: 0.15, macro: 0, dirt: 0 }, glow: { tint: '#ffffff', glow: 1.6, macro: 0, dirt: 0, rough: 1 }, paper: { tint: '#ece6d8', rough: 0.95, macro: 0, dirt: 0 },
  velvet: { tex: 'velvet', recolor: true, tint: '#7c1f2b', macro: 0, dirt: 0 }, wool: { tex: 'wool', recolor: true, tint: '#ffffff', macro: 0.05, dirt: 0 }, feltB: { tex: 'wool', recolor: true, tint: '#1c1d20', tile: 0.8, macro: 0, dirt: 0 }, leatherB: { tex: 'leather', recolor: true, tint: '#4a3427', rough: 0.9, macro: 0.05, dirt: 0 }, linenW: { tex: 'linen', recolor: true, tint: '#d8d2c4', macro: 0, dirt: 0 }, cloth: { tex: 'linen', recolor: true, tint: '#ffffff', macro: 0, dirt: 0 }, board: { tint: '#9a917f', rough: 0.9, macro: 0.05, dirt: 0 }, rubber: { tint: '#ffffff', rough: 0.6, macro: 0.05, dirt: 0 },
  concS: { tex: 'concrete_slab', recolor: true, tint: '#c9c3b6', rough: 1, normal: 0.7, macro: 0.1, dirt: 0 }, concF: { tex: 'concrete_fine', recolor: true, tint: '#b3aea3', rough: 0.7, normal: 0.4, macro: 0.15, dirt: 0 }, paving: { tex: 'square_gravel', recolor: true, tint: '#b3a894', macro: 0.1, dirt: 0 }, lawn: { tex: 'grass_ground', recolor: true, tint: '#5c7038', macro: 0.3, dirt: 0 },
  shale: { tex: 'rock', recolor: true, macro: 0.2, dirt: 0 }, litter: { tex: 'litter_brown', macro: 0.2, dirt: 0 }, bark: { tex: 'bark', recolor: true, macro: 0.1, dirt: 0.2 }, mudstone: { tex: 'mud_cracked', recolor: true, macro: 0.2, dirt: 0 }, dirt: { tex: 'dirt', recolor: true, macro: 0.2, dirt: 0 }, mudplaster: { tex: 'clay_smoothed', recolor: true, macro: 0.15, dirt: 0.1 }, timber: { tex: 'timber', recolor: true, macro: 0.05, dirt: 0 }, reed: { tex: 'straw', recolor: true, tint: '#b8a676', macro: 0.1, dirt: 0 }, limestone: { tex: 'limestone_tile', recolor: true, tile: 6, normal: 0.2, macro: 0.15, dirt: 0.1, rough: 1.3 }, packed: { tex: 'packed_earth', recolor: true, macro: 0.2, dirt: 0 }, incertum: { tex: 'opus_incertum', macro: 0.1, dirt: 0.1, tint: '#ffffff' }, tuff: { tex: 'tuff', macro: 0.1, dirt: 0 }, plasterA: { tex: 'plaster_aged', recolor: true, macro: 0.1, dirt: 0.1 }, terracotta: { tex: 'brick', recolor: true, tint: '#b5694a', tile: 3, normal: 0.3, macro: 0.3, dirt: 0 }, terracottaM: { tint: '#b06a48', rough: 0.85, dirt: 0 }, lava: { tex: 'lava_worn', recolor: true, tint: '#8b8780', macro: 0.1, dirt: 0 }, limewash: { tex: 'limewash_rough', recolor: true, macro: 0.1, dirt: 0.1 }, stoneR: { tex: 'rubble_coursed', macro: 0.1, dirt: 0 }, cobble: { tex: 'cobble', macro: 0.1, dirt: 0 }, silt: { tex: 'mud_plaster', recolor: true, macro: 0.1, dirt: 0 }, soil: { tex: 'peat_soil', recolor: true, macro: 0.2, dirt: 0 }, plasterM: { tint: '#e8dcc4', rough: 0.9, dirt: 0 }, ash: { tex: 'burnt_ground', recolor: true, macro: 0.1, dirt: 0 }, rubble: { tex: 'rubble_coursed', recolor: true, macro: 0.1, dirt: 0 },
};
const content: WorldContent = { id: 'museum', title: 'The Time-Travel Museum', place: 'The museum', dateLabel: 'Today', yearsAgo: 0, lat: 48, lon: 0, tagline: '', summary: '', whyItMatters: '', facts: {} as WorldContent['facts'], compromises: [], points: [], sources: {} };

const NAMES: Record<string, string> = { hall: 'Great hall', rotunda: 'Time rotunda', upper: 'Upper walk' };
interface State { objects: Objects; signs: Signs; portals: Portals; light: BakedLight; mirror: Mirror; ctx: Ctx; probes: Map<string, { rt: THREE.WebGLRenderTarget; e: number }>; room: string; cube: THREE.WebGLCubeRenderTarget; pm: THREE.PMREMGenerator; glass: THREE.Mesh; busy: number; on: number }
let S: State = null;
/** where reflections are captured, one per room */
const PROBE: Record<string, [number, number, number]> = { hall: [0, 3, -5], rotunda: [0, 2.6, ROT.z + 5], upper: [-13.6, 8.6, -6] }; for (const k in ROOMS) { const r = ROOMS[k as keyof typeof ROOMS]; PROBE[k] = [(r.x0 + r.x1) / 2 + 1.2, r.y + 2.1, (r.z0 + r.z1) / 2 + 2.4]; }

const museum: WorldModule & { arriveFrom(s: Stage, p: Player, from: string): void; exportBake(s: Stage): Promise<Blob> } = {
  content,
  config: {
    materials: M, spawn: { pos: [0, 0, 14.2], yaw: 0 }, time: { lat: 48, dayOfYear: 150, hour: 13.5, daySpeed: 0, range: [0, 24] }, weather: [['fair', 1]], startWeather: 'fair', fog: { density: 0.00002 }, cloudScale: 0.04, eye: 1.66,
    volume: { min: [0, 0, 0], size: [1, 1, 1] }, bounds: { min: [-39, -56], max: [39, 19.7] }, grade: {},
    intro: [{ from: [-2.6, 2.3, 18.6], to: [-1.2, 2.1, 15.4], look: [1.6, 4.4, -6], look2: [1, 3.6, -8], t: 9 }],
    sounds: [{ kind: 'hall', gain: 0.5 } as never],
  },
  build(s) {
    s.defaultSurface = 'marble'; s.b.cell = 24; s.footing('wood', (x, y, z) => ['deep', 'sky', 'first', 'medieval', 'reading'].includes(roomAt(x, y + 0.4, z))); s.footing('stone', (x, y, z) => ['under', 'studio'].includes(roomAt(x, y + 0.4, z)) || y < -0.2); s.footing('carpet', (x, y, z) => roomAt(x, y + 0.4, z) === 'cinema' || (Math.abs(x) < 3.6 && z > 16.6 && y < 1) || (y > 6 && x > 18 && z > 8.4 && z < 17.4)); const at = (id: string, sf: string) => { const d = DOORS.find(q => q[0] === id)[1] * Math.PI / 180; const X = Math.sin(d) * (ROT.a + 2.7), Z = ROT.z + Math.cos(d) * (ROT.a + 2.7); s.footing(sf, (x, y, z) => Math.hypot(x - X, z - Z) < 2.4); }; at('carboniferous', 'leaves'); for (const q of ['hellcreek', 'catalhoyuk', 'amarna', 'athens']) at(q, 'dirt'); at('pompeii', 'stone'); at('york', 'stone');
    const c = new Ctx(s, new Map(collection.map(a => [a.id, a]))); buildHall(c); buildRotunda(c); buildGalleries(c);
    const glass = new THREE.Mesh(c.glassMesh(), bake(new THREE.MeshStandardMaterial({ color: '#dfe9e6', transparent: true, opacity: 0.07, roughness: 0.04, metalness: 0, side: THREE.DoubleSide, depthWrite: false }), 'vol')); glass.renderOrder = 50; glass.matrixAutoUpdate = false; s.add(glass);
    S = { ctx: c, glass, signs: new Signs(c.signs), objects: new Objects(c.placed), portals: new Portals(c, s), light: new BakedLight(), mirror: null, probes: new Map(), room: '', cube: null, pm: null, busy: 0, on: 0 }; s.add(S.signs.group, () => S.signs.dispose()); s.add(S.objects.group, () => S.objects.dispose()); s.add(S.portals.group, () => S.portals.dispose());
  },
  async light(s) {
    const st = S; await document.fonts?.ready; await st.signs.paint(); const ok = await st.light.load(s.renderer); const lm = uberBaked(s.mats, 'lm'), vc = uberBaked(s.mats, 'vc'), vol = uberBaked(s.mats, 'vol'); let i = 0; for (const c of s.chunks) { const isLm = c.mesh.castShadow; const name = c.mesh.name; c.mesh.material = isLm ? (st.light.chunk(c.mesh.geometry, i++) ? lm : vol) : st.light.verts(c.mesh.geometry, name) ? vc : vol; c.mesh.castShadow = false; }
    st.signs.light(st.light); st.objects.lit = st.light; if (!ok) L.uVolK.value = 0.5;
    st.mirror = new Mirror(0, 512, true); st.mirror.every = 1; s.mirrors.push({ m: st.mirror, hide: [st.glass], far: 90 }); st.mirror.bind = t => { L.tMir.value = t; if (!t) { st.on = L.uMirOn.value; L.uMirOn.value = 0; } else L.uMirOn.value = st.on; }; L.tMir.value = st.mirror.target.texture; L.uMir.value = st.mirror.matrix; st.cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false }); st.pm = new THREE.PMREMGenerator(s.renderer);
    probe(s, 'hall'); void s.add(new THREE.Group(), () => { st.probes.forEach(p => p.rt.dispose()); st.cube.dispose(); st.pm.dispose(); st.light.dispose(); lm.dispose(); vc.dispose(); vol.dispose(); });
    // everything that is visible from the entrance is loaded before the doors open
    await st.objects.need(new THREE.Vector3(0, 0, 14), 26, 0);
  },
  update(s, dt, t) {
    const st = S, p = s.player; if (!st?.mirror || !p) return; L.uMirOn.value = st.mirror.enabled && p.y > -0.5 ? 1 : 0; st.mirror.enabled = p.y > -0.5 && s.mirrors.length > 0 && !museumFlags.noMirror; const room = roomAt(p.x, p.y + 0.5, p.z); if (room !== st.room) { const first = st.room === ''; st.room = room; probe(s, room); if (!first && p !== null) s.onEvent('room', NAMES[room] ?? ROOMS[room as RoomId]?.name ?? ''); } st.portals.update(s, dt, t, p); if ((st.busy -= dt) < 0) { st.busy = 0.4; void st.objects.need(p, 24, 60); }
  },
  /** step out of the doorway you came back through */
  arriveFrom(s, p, from) { const d = DOORS.find(q => q[0] === from); if (!d) return; const a = d[1] * Math.PI / 180, r = ROT.a - 1.2; const v = new THREE.Vector3(Math.sin(a) * r, 0, ROT.z + Math.cos(a) * r); p.place(v, a); },
  async exportBake(s) {
    const st = S; await st.objects.all(); const man = await getTextureManifest(); const defs = Object.values(M), names = Object.keys(M); void names; const avg = (i: number): [number, number, number] => { const d = defs[i]; return d.tex ? man[d.tex].avg as [number, number, number] : [1, 1, 1]; }; const list: BakeMesh[] = s.chunks.map(c => ({ kind: c.mesh.name.endsWith('1') ? 'lm' : 'vc', name: c.mesh.name, mesh: c.mesh })); list.push(...st.signs.meshes.map(m => ({ kind: 'vc' as const, name: m.name, mesh: m, albedo: new THREE.Color(0.55, 0.52, 0.46) })), ...st.objects.meshes().map(o => ({ kind: 'vc' as const, name: o.name, mesh: o.mesh, albedo: o.albedo })));
    return exportScene(s, list, { lights: st.ctx.lights, sun: { dir: G.uSunDir.value.toArray(), col: G.uSunCol.value.toArray() }, sky: skyFaces(s), portals: st.portals.export(), rooms: ROOMS, glassX: 6.2, hall: HALL, doorways: DOORWAYS.length }, avg, i => (defs[i].glow ?? 0) > 0);
  },
};
export const museumFlags = { noMirror: false };
/** the sky as six small cube faces (linear radiance, sun disc removed) */
function skyFaces(s: Stage) { const N = 32, rt = new THREE.WebGLCubeRenderTarget(N, { type: THREE.FloatType, generateMipmaps: false }), cam = new THREE.CubeCamera(0.1, 2000, rt); const was = s.scene.children.map(o => o.visible); s.scene.children.forEach(o => o.visible = o.name === 'sky'); cam.position.set(0, 1, 0); cam.updateMatrixWorld(true); cam.update(s.renderer, s.scene); s.scene.children.forEach((o, i) => o.visible = was[i]); const out: number[][] = []; for (let f = 0; f < 6; f++) { const b = new Float32Array(N * N * 4); s.renderer.readRenderTargetPixels(rt, 0, 0, N, N, b, f); const o: number[] = []; for (let i = 0; i < N * N; i++) for (let k = 0; k < 3; k++) o.push(+Math.min(b[i * 4 + k], 25).toFixed(3)); out.push(o); } rt.dispose(); return out; }
function probe(s: Stage, room: string) {
  const st = S; let p = st.probes.get(room); if (!p) { const at = new THREE.Vector3(...(PROBE[room] ?? PROBE.hall)); const cam = new THREE.CubeCamera(0.1, 120, st.cube); cam.position.copy(at); cam.updateMatrixWorld(true); const on = L.uMirOn.value, mt = L.tMir.value, vis = s.chunks.map(c => c.mesh.visible); L.uMirOn.value = 0; L.tMir.value = null; st.glass.visible = false; s.chunks.forEach(c => c.mesh.visible = true); const e = L.uProbeE.value; L.uProbeE.value = 1e9; const cs = s.renderer.getRenderTarget(); cam.update(s.renderer, s.scene); s.renderer.setRenderTarget(cs); L.uProbeE.value = e; st.glass.visible = true; s.chunks.forEach((c, i) => c.mesh.visible = vis[i]); L.uMirOn.value = on; L.tMir.value = mt; p = { rt: st.pm.fromCubemap(st.cube.texture), e: st.light.mean(at) }; st.probes.set(room, p); } s.env = p.rt.texture; L.uProbeE.value = p.e; s.scene.environment = s.env;
}
export default museum;
