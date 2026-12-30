// The apartment: loads the baked rooms, lights them, and keeps rain on the windows.
import * as T from '../vendor/three.module.js';
export const V3 = (x, y, z) => new T.Vector3(x, y, z);
/** Plan coordinates (x east, y north) to game space. */
export const at = (x, y, h = 0) => new T.Vector3(x, h, -y);
const A = 'assets/';
export const clock = { value: 0 };

export function loadImage(url) {
  return new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => rej(new Error('Could not load ' + url)); i.src = url; });
}
function texture(url, { srgb = false, repeat = true, aniso = 8, flip = true } = {}, done) {
  const t = new T.Texture(); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.anisotropy = aniso; t.flipY = flip;
  t.ready = loadImage(url).then(i => { t.image = i; t.needsUpdate = true; done?.(); return t; }); return t;
}
/** Environment panoramas are stored as sqrt(radiance / 12). */
async function panorama(url, done) {
  const i = await loadImage(url), c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, 512, 256); const d = g.getImageData(0, 0, 512, 256).data, f = new Uint16Array(512 * 256 * 4);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) { const s = (y * 512 + x) * 4, o = ((255 - y) * 512 + x) * 4; for (let k = 0; k < 3; k++) { const v = d[s + k] / 255; f[o + k] = T.DataUtils.toHalfFloat(v * v * 12); } f[o + 3] = 15360; }
  const t = new T.DataTexture(f, 512, 256, T.RGBAFormat, T.HalfFloatType); t.mapping = T.EquirectangularReflectionMapping; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; t.needsUpdate = true; done?.(); return t;
}
const LUMA = 'vec3(.3,.59,.11)';
/** Static surfaces take their diffuse light only from the bake plus the live key lights. */
function patchStatic(m, kind, scale) {
  const floor = /clock/.test(m.name) ? '.55, .46, .38' : '0.';      // dials were baked behind glass
  m.onBeforeCompile = s => {
    s.uniforms.bakeScale = { value: scale };
    if (kind === 'V') {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 irr; varying vec3 vIrr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIrr = irr * irr;');
    }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float bakeScale; ${kind === 'V' ? 'varying vec3 vIrr;' : ''} vec3 bakedE;`)
      .replace('#include <lights_fragment_maps>', `
        #if defined( RE_IndirectDiffuse )
          ${kind === 'V' ? `bakedE = max( vIrr * bakeScale, vec3( ${floor} ) );` : kind === 'P' ? 'bakedE = vec3(.95, .80, .66);' : kind === 'N' ? 'bakedE = vec3(.35);' : 'vec3 lt = texture2D( lightMap, vLightMapUv ).rgb; bakedE = lt * lt * bakeScale;'}
          irradiance += bakedE;
        #endif
        #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
          radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * clamp( sqrt( dot( bakedE, ${LUMA} ) ) * 1.5 + .08, 0., 1.3 );
        #endif`);
  };
  m.customProgramCacheKey = () => 'static' + kind + floor; return m;
}

export class World {
  constructor(renderer) { this.renderer = renderer; this.scene = new T.Scene(); this.scene.background = new T.Color(.0032, .0028, .0024); this.parts = {}; this.groups = {}; }
  async load(tick = () => {}) {
    const [J, bin] = await Promise.all([fetch(A + 'apt/apartment.json').then(r => r.json()), fetch(A + 'apt/apartment.bin').then(r => r.arrayBuffer())]); tick(3);
    const pm = new T.PMREMGenerator(this.renderer); this.env = {}; this.pano = {};
    const wait = [...['living', 'kitchen', 'hall'].map(async n => { this.pano[n] = await panorama(`${A}apt/env_${n}.webp`, tick); this.env[n] = pm.fromEquirectangular(this.pano[n]).texture; })];
    const lm = {}; for (const g of 'AB') { lm[g] = texture(`${A}apt/lm_${g}.webp`, { repeat: false, aniso: 4 }, tick); lm[g].channel = 1; wait.push(lm[g].ready); }
    const cache = {}, tex = (f, o) => { const k = f + (o.srgb ? 's' : ''); if (!cache[k]) { cache[k] = texture(A + (f.startsWith('tex') ? 'apt/' : '') + f, o, tick); wait.push(cache[k].ready); } return cache[k]; };
    const PIC = { PRINT_BIG: 'img/print_big.webp', PRINT_A: 'img/print_a.webp', PRINT_B: 'img/print_b.webp' }, KEEP = { standing_picture_frame_01_artwork: ['img/wedding.webp', .165, .835], standing_picture_frame_02_artwork: ['img/parents.webp', .143, .861], hanging_picture_frame_01_artwork: ['img/bridge.webp', .165, .835] }, mats = {};
    const material = (i, g, zone) => {
      const envName = zone === 'kitchen' ? 'kitchen' : zone === 'hall' || zone === 'landing' || zone === 'frontdoor' || zone === 'suitcase' ? 'hall' : zone === 'letter' ? 'kitchen' : 'living', k = i + g + envName; if (mats[k]) return mats[k];
      const d = J.materials[i], keep = KEEP[d.name]; if (keep) {   // the couple's own framed photographs replace the stock artwork
        const t = tex(keep[0], { srgb: true, repeat: false }); t.repeat.set(1 / (keep[2] - keep[1]), 1); t.offset.set(-keep[1] / (keep[2] - keep[1]), 0); { const pm_ = Object.assign(new T.MeshStandardMaterial({ name: d.name, map: t, roughness: .42, metalness: 0 }), { userData: { env: envName } }); return mats[k] = patchStatic(pm_, 'P', 1); }   // baked behind their glass, so they carry no light of their own
      }
      const m = new T.MeshStandardMaterial({ name: d.name, color: new T.Color().setRGB(...d.color), roughness: d.rough, metalness: d.metal });
      if (d.map) m.map = tex(d.map, { srgb: true }); if (d.picture) { m.map = tex(PIC[d.picture] || PIC.PRINT_A, { srgb: true, repeat: false }); m.color.set(0xffffff); }
      if (d.nor) { m.normalMap = tex(d.nor, {}); m.normalScale.setScalar(d.ns ?? 1); } if (d.rm) { m.roughnessMap = tex(d.rm, {}); if (d.metal) m.metalnessMap = m.roughnessMap; }
      if (d.cut) { m.alphaTest = .45; m.side = T.DoubleSide; } if (d.alpha) { m.transparent = true; m.opacity = d.alpha; } if (d.emit) { m.emissive.setRGB(...d.emit); m.emissiveIntensity = .55; m.color.setScalar(.1); }
      if (/curtain|linen|throw|coat/.test(d.name)) m.side = T.DoubleSide; if (d.name === 'mirror' || /ornate_mirror/.test(d.name)) m.envMapIntensity = 1.6;
      if (g === 'A' || g === 'B') m.lightMap = lm[g]; m.envMap = null; m.userData.env = envName; mats[k] = patchStatic(m, /mirror/.test(d.name) ? 'N' : g, J.scale[g] ?? 1); return m;   // metal bakes no diffuse light, so a mirror cannot be dimmed by it
    };
    for (const d of J.meshes) {
      if (/(picture_frame|clock).*_glass$/.test(J.materials[d.m].name)) continue;
      const b = new T.BufferGeometry(), n = d.n; b.setAttribute('position', new T.BufferAttribute(new Float32Array(bin, d.p, n * 3), 3)); b.setAttribute('normal', new T.BufferAttribute(new Int8Array(bin, d.nr, n * 4), 4, true)); b.setAttribute('uv', new T.BufferAttribute(new Float32Array(bin, d.uv, n * 2), 2));
      if (d.g === 'A' || d.g === 'B') b.setAttribute('uv1', new T.BufferAttribute(new Uint16Array(bin, d.l, n * 2), 2, true)); if (d.g === 'V') b.setAttribute('irr', new T.BufferAttribute(new Uint8Array(bin, d.l, n * 4), 4, true));
      b.setIndex(new T.BufferAttribute(d.i32 ? new Uint32Array(bin, d.ix, d.i) : new Uint16Array(bin, d.ix, d.i), 1)); const mm = J.materials[d.m], me = new T.Mesh(b, material(d.m, d.g, d.zone)); me.name = `${d.zone}:${mm.name}`; me.receiveShadow = d.g !== 'N'; me.castShadow = d.g !== 'N' && !mm.emit && !/plant|leaves|pebble|lemon|lime|chess|straw|dirt|ceil|paint|green|trim|floor|rug/.test(mm.name);
      let p = this.parts[d.zone]; if (!p) { p = this.parts[d.zone] = new T.Group(); p.name = d.zone; p.position.set(...d.o); this.scene.add(p); } p.add(me);
    }
    this.materials = Object.values(mats); this.city = texture(A + 'img/city.webp', { srgb: true }, tick); wait.push(this.city.ready); await Promise.all(wait); pm.dispose();
    for (const m of this.materials) m.envMap = this.env[m.userData.env];
    this.windows(); this.lights(); this.hands(); this.innerDoors(); this.yellowRoom(); this.probes = J.probes; this.makeProbes();
  }
  lights() {
    // Same numbers as the KEY lamps in tools/blender/apartment.py: watts / 4 pi = candela.
    const key = (x, y, z, w, c, half, tx, ty) => { const l = new T.SpotLight(new T.Color().setRGB(...c), w / (4 * Math.PI), 0, half * Math.PI / 180, .85, 2); l.position.copy(at(x, y, z)); l.target.position.copy(at(tx, ty, 0)); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.camera.near = .4; l.shadow.camera.far = 6; l.shadow.bias = -.0006; l.shadow.normalBias = .018; l.shadow.radius = 5; l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; this.scene.add(l, l.target); return l; };
    this.key = { living: key(2.5, 2.3, 2.66, 150, [1, .80, .60], 64, 2.5, 2.35), kitchen: key(8.55, 1.6, 2.6, 130, [1, .78, .56], 62.5, 8.4, 2.2) };
  }
  hands() {   // the wall clock runs on the evening's own time
    const g = new T.Group(); g.position.copy(at(7.0, .034, 1.75)); const h = (l, w) => { const m = new T.Mesh(new T.BoxGeometry(w, l, .002).translate(0, l / 2 - .012, 0), new T.MeshBasicMaterial({ color: 0x050505 })); g.add(m); return m; }; this.hour = h(.075, .008); this.minute = h(.115, .005); g.rotation.y = Math.PI; this.scene.add(g);
  }
  /** The three hall doors are baked in one piece with the hall: cut them out so that each can swing on its own hinge. */
  innerDoors() {
    this.leaves = {}; const at_ = { little: [4.55, 1.816, 1, x => x < 4.75, .80, 2.02], bath: [6.25, 1.696, -1, x => x > 6.05, .70, 1.90], bed: [6.25, 3.246, -1, x => x > 6.05, 2.30, 3.40] }; for (const [n, [x, z, dir]] of Object.entries(at_)) { const g = new T.Group(); g.position.set(x, 0, z); this.scene.add(g); const sill = new T.Mesh(new T.PlaneGeometry(.17, .84).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(.055, .034, .021) })); sill.position.set(x + dir * -.01, .001, z - .406); this.scene.add(sill); this.leaves[n] = { g, dir, a: 0, to: 0 }; }
    for (const me of [...this.parts.hall.children]) {
      if (!/:(door|brass)$/.test(me.name)) continue; const P = me.geometry.attributes.position, ix = me.geometry.index.array, rest = [], own = { little: [], bath: [], bed: [] }; for (let i = 0; i < ix.length; i += 3) { let x = 0, z = 0; for (let k = 0; k < 3; k++) { x += P.getX(ix[i + k]) / 3; z += P.getZ(ix[i + k]) / 3; } const n = Object.keys(at_).find(n => at_[n][3](x) && z > at_[n][4] && z < at_[n][5]); (n ? own[n] : rest).push(ix[i], ix[i + 1], ix[i + 2]); }
      for (const n of Object.keys(own)) { if (!own[n].length) continue; const b = new T.BufferGeometry(); for (const [k, a] of Object.entries(me.geometry.attributes)) b.setAttribute(k, a); b.setIndex(own[n]); const m = new T.Mesh(b, me.material); m.name = `leaf:${n}`; m.position.set(-at_[n][0], 0, -at_[n][1]); m.frustumCulled = false; m.receiveShadow = me.receiveShadow; m.castShadow = me.castShadow; this.leaves[n].g.add(m); } me.geometry.setIndex(rest);
    }
  }
  swing(n, open) { this.leaves[n].to = open ? 1 : 0; }
  /** The little room. One weekend's painting: yellow to the edges and a little past them, and bare plaster round the window. */
  yellowRoom() {
    const G = this.yellow = new T.Group(), X0 = 2.35, X1 = 4.49, Z0 = .40, Z1 = 2.42, H = 2.5, L = new T.Vector3(3.5, 2.12, 1.41), rnd = (a => () => (a = a * 16807 % 2147483647) / 2147483647)(77), c = document.createElement('canvas'); c.width = c.height = 512; const q = c.getContext('2d'); q.fillStyle = '#e9e9e9'; q.fillRect(0, 0, 512, 512); for (let i = 0; i < 260; i++) { q.fillStyle = `rgba(${rnd() < .5 ? '255,255,255' : '205,205,205'},.10)`; const w = 34 + rnd() * 20; q.fillRect(rnd() * 512 - 20, rnd() * 512 - 80, w, 120 + rnd() * 220); } const roll = new T.CanvasTexture(c); roll.colorSpace = T.SRGBColorSpace; roll.wrapS = roll.wrapT = T.RepeatWrapping;
    const lit = (g, col, own) => { const P = g.attributes.position, N = g.attributes.normal, C = new Float32Array(P.count * 3), p = new T.Vector3(), n = new T.Vector3(), l = new T.Vector3(); for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); l.copy(L).sub(p); const d2 = l.lengthSq(), k = Math.max(0, l.normalize().dot(n)) / Math.max(.12, d2); let ao = 1; for (const [d, m] of [[p.x - X0, n.x], [X1 - p.x, n.x], [p.z - Z0, n.z], [Z1 - p.z, n.z], [p.y, n.y], [H - p.y, n.y]]) if (Math.abs(m) < .5) ao *= .55 + .45 * Math.min(1, Math.max(0, d) / .45); const e = (k * .50 + .15) * ao, a = own ? own(p) : col; C.set([a[0] * e, a[1] * e * .86, a[2] * e * .66], i * 3); } g.setAttribute('color', new T.BufferAttribute(C, 3)); return g; };
    const mesh = (g, col, map, own) => { const m = new T.Mesh(lit(g, col, own), new T.MeshBasicMaterial({ vertexColors: true, map: map || null })); G.add(m); return m; }, plane = (w, h, x, y, z, rx, ry, col, map, own, s = 26) => { const g = new T.PlaneGeometry(w, h, s, s); if (map) g.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? h : w) / 1.4; }); g.rotateX(rx).rotateY(ry).translate(x, y, z); return mesh(g, col, map, own); }, box = (w, h, d, x, y, z, ry, col) => mesh(new T.BoxGeometry(w, h, d, 4, 4, 4).rotateY(ry).translate(x, y + h / 2, z), col);
    const Y = [.90, .58, .10], B = [.80, .76, .68], cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, W = X1 - X0, D = Z1 - Z0, bare = p => { const dz = Math.abs(p.z - 1.41) - .50, dy = Math.max(1.0 - p.y, p.y - 2.05), d = Math.max(dz, dy) + .035 * Math.sin(p.y * 21 + p.z * 9) + .02 * Math.sin(p.z * 37); return d < .13 ? B : Y; };
    plane(D, H, X0, H / 2, cz, 0, Math.PI / 2, Y, roll, bare, 90); plane(W, H, cx, H / 2, Z0, 0, 0, Y, roll); plane(W, H, cx, H / 2, Z1, 0, Math.PI, Y, roll); plane(D, H, X1, H / 2, cz, 0, -Math.PI / 2, Y, roll, p => Math.abs(p.z - 1.41) < .46 && p.y < 2.1 ? [.02, .02, .02] : Y); G.children.at(-1).visible = false; plane(W, D, cx, 0, cz, -Math.PI / 2, 0, [.30, .17, .09]); plane(W, D, cx, H, cz, Math.PI / 2, 0, B);
    for (const [w, d, x, z] of [[.016, D, X0 + .008, cz], [W, .016, cx, Z0 + .008], [W, .016, cx, Z1 - .008]]) box(w, .10, d, x, 0, z, 0, [.82, .78, .70]); for (let i = 0; i < 9; i++) box(.004, .012 + rnd() * .02, .02 + rnd() * .05, X0 + .017, .055 + rnd() * .03, .6 + rnd() * 1.6, 0, Y);
    for (const [w, h, y, z] of [[.05, 1.13, .96, .94], [.05, 1.13, .96, 1.88], [.05, .06, .94, 1.41], [.05, .06, 2.03, 1.41], [.04, .035, 1.50, 1.41]]) box(w, h, h > .5 ? .06 : 1.0, X0 + .03, y, z, 0, [.84, .82, .76]);
    box(.46, .34, .38, 2.72, 0, .74, .12, [.44, .27, .14]); box(.40, .28, .34, 2.74, .34, .73, -.16, [.47, .30, .16]); box(.07, .003, .39, 2.72, .341, .74, .12, [.70, .60, .44]); const tin = mesh(new T.CylinderGeometry(.085, .085, .19, 28).translate(2.66, .095, 2.05), [.55, .55, .55]); tin.name = 'tin'; mesh(new T.CylinderGeometry(.078, .078, .004, 28).translate(2.66, .192, 2.05), Y); box(.03, .012, .22, 2.68, .196, 2.03, .5, [.42, .26, .14]); box(.52, .06, .36, 3.05, 0, 2.18, .06, [.80, .78, .72]);
    const bulb = new T.Mesh(new T.SphereGeometry(.035, 20, 14), new T.MeshBasicMaterial({ color: new T.Color(6, 4.2, 2.2) })); bulb.position.copy(L); const flex = new T.Mesh(new T.CylinderGeometry(.004, .004, H - L.y, 6), new T.MeshBasicMaterial({ color: 0x15120e })); flex.position.set(L.x, (H + L.y) / 2 + .03, L.z); G.add(bulb, flex);
    const g2 = new T.PlaneGeometry(1.5, 1.5), spill = new T.Mesh(g2, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float k; void main(){ float w = .27 + .22*u.x, e = smoothstep(w, w - .10, abs(u.y - .5)); gl_FragColor = vec4(vec3(.30,.19,.05) * e * pow(1. - u.x, 1.3) * k, 1.); }' })); spill.rotation.x = -Math.PI / 2; spill.position.set(4.60 + .75, .018, 1.41); this.spill = spill; G.add(spill); G.visible = false; this.scene.add(G);
  }
  setTime(h) { this.minute.rotation.z = -(h % 1) * 2 * Math.PI; this.hour.rotation.z = -(h % 12) / 12 * 2 * Math.PI; }
  windows() {
    const mk = (pano, w, h, pos, ry, yaw) => {
      const m = new T.ShaderMaterial({
        uniforms: { t: clock, city: { value: this.city }, room: { value: this.pano[pano] }, yaw: { value: yaw }, flash: { value: 0 } },
        vertexShader: 'varying vec3 vP; varying vec2 vU; varying vec3 vN; void main(){ vec4 p = modelMatrix * vec4(position,1.); vP = p.xyz; vN = normalize(mat3(modelMatrix)*normal); vU = uv * vec2(' + w.toFixed(2) + ',' + h.toFixed(2) + '); gl_Position = projectionMatrix * viewMatrix * p; }',
        fragmentShader: `varying vec3 vP; varying vec2 vU; varying vec3 vN; uniform float t, yaw, flash; uniform sampler2D city, room;
          float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); } vec2 h2(vec2 p){ return vec2(h1(p), h1(p+19.3)); }
          // still beads, plus runs that crawl down and leave a trail
          vec3 beads(vec2 u, float s, float k){ vec2 g = u*s, id = floor(g), f = fract(g)-.5; vec2 r = h2(id+k); f -= (r-.5)*.55; float life = fract(r.x*7. + t*.02*(.3+r.y)); float rad = mix(.05,.24,r.y*r.y)*smoothstep(0.,.2,life)*smoothstep(1.,.7,life); float d = length(f*vec2(1.,.86)); float m = smoothstep(rad, rad*.6, d); return vec3(f/max(rad,.01)*m, m); }
          vec3 runs(vec2 u, float k){ vec2 g = u*vec2(9.,1.1); float c = floor(g.x), r = h1(vec2(c,k)); g.y += t*(.05+.11*r) + r*9.; g.y += .12*sin(t*(.6+r)+r*30.); vec2 id = vec2(c, floor(g.y)), f = vec2(fract(g.x)-.5, fract(g.y)); float q = h1(id+k); f.x -= (q-.5)*.5 + .05*sin(u.y*24.+q*9.); vec2 e = vec2(f.x*1., (f.y-.16)*4.4); float d = length(e/vec2(9./9.,1.)); float on = step(.52,q); float m = smoothstep(.12,.06,d)*on; float tr = smoothstep(.055,.02,abs(f.x))*smoothstep(.16,.3,f.y)*smoothstep(1.,.35,f.y)*on*.55; return vec3(e/.12*m, max(m, tr)); }
          vec3 sky(vec3 d, vec2 off, float lod){ float az = atan(d.x, -d.z) + yaw, el = asin(clamp(d.y,-1.,1.)); vec2 u = vec2(az/2.1, .44 + el/1.25) + off; vec3 c = texture2D(city, vec2(u.x, clamp(u.y,.004,.996)), lod).rgb; return c*c*2.6 + c*.16; }
          void main(){ vec3 v = normalize(vP - cameraPosition); vec3 a = beads(vU,34.,1.) , b = beads(vU+3.1,17.,5.), c = runs(vU,2.); vec3 dr = a.z > b.z ? a : b; if (c.z > dr.z) dr = c; float m = dr.z;
            vec3 bg = sky(v, vec2(0.), 1.6)*.55 + sky(v, vec2(.004,0.), 3.2)*.45; vec3 lens = sky(v, -dr.xy*vec2(.10,.16), 0.)*1.35; vec3 col = mix(bg*.92, lens, m) + flash*vec3(.5,.55,.7);
            vec3 r = reflect(v, normalize(vN + vec3(0., dr.y, dr.x)*.12*m)); vec2 ru = vec2(atan(r.z, r.x)*.1591549 + .5, asin(clamp(r.y,-1.,1.))*.3183099 + .5); float fr = .045 + .6*pow(1.-abs(dot(v,vN)),4.); col += texture2D(room, ru, 1.).rgb * fr * .75;
            gl_FragColor = vec4(col, 1.); }`,
      }); const q = new T.Mesh(new T.PlaneGeometry(w, h), m); q.position.copy(pos); q.rotation.y = ry; this.scene.add(q); return q;
    };
    const little = mk('hall', .92, 1.05, at(2.365, -1.41, 1.52), Math.PI / 2, 1.1); this.scene.remove(little); queueMicrotask(() => this.yellow?.add(little)); this.panes = [mk('living', 3.8, 2.0, at(-.17, 2.8, 1.42), Math.PI / 2, 0), mk('kitchen', 1.9, 1.45, at(10.75, 1.4, 1.575), -Math.PI / 2, 2.2)];
  }
  // ---- light on moving things: spherical harmonics from the baked probe grid
  makeProbes() { const { grids, sh } = this.probes; let o = 0; this.grid = grids.map(([x0, x1, y0, y1, nx, ny, zone]) => { const g = { x0, x1, y0, y1, nx, ny, zone, o }; o += nx * ny * 2; return g; }); this.sh = new Float32Array(sh); }
  /** Writes 9 rgb coefficients for a plan position into out (array of 9 Vector3). layer 0 = waist, 1 = head. */
  sample(x, y, layer, out) {
    for (const v of out) v.set(0, 0, 0); let total = 0;
    for (const g of this.grid) {   // rooms blend into each other across their doorways
      const dx = Math.max(g.x0 - x, 0, x - g.x1), dy = Math.max(g.y0 - y, 0, y - g.y1), w = Math.max(1e-4 / (.1 + dx * dx + dy * dy), 1 - Math.hypot(dx, dy) / .7) * (g.zone === 3 ? (y < -3.66 ? 1 : 0) : y < -3.66 ? 0 : 1); if (w <= 0) continue; total += w;
      const fx = Math.min(g.nx - 1, Math.max(0, (x - g.x0) / (g.x1 - g.x0) * g.nx - .5)), fy = Math.min(g.ny - 1, Math.max(0, (y - g.y0) / (g.y1 - g.y0) * g.ny - .5)), i = Math.min(g.nx - 2, fx | 0), j = Math.min(g.ny - 2, fy | 0), a = fx - i, b = fy - j;
      for (const [p, q, k] of [[i, j, (1 - a) * (1 - b)], [i + 1, j, a * (1 - b)], [i, j + 1, (1 - a) * b], [i + 1, j + 1, a * b]]) { const s = (g.o + layer * g.nx * g.ny + p * g.ny + q) * 27; for (let c = 0; c < 9; c++) { out[c].x += this.sh[s + c * 3] * k * w; out[c].y += this.sh[s + c * 3 + 1] * k * w; out[c].z += this.sh[s + c * 3 + 2] * k * w; } }
    }
    if (total) for (const v of out) v.multiplyScalar(1 / total);
  }
  update(dt, movers) {
    clock.value += dt; if (this.recordSpin) this.parts.record.rotation.y -= dt * 3.49; for (const [n, d] of Object.entries(this.leaves)) { d.a += (d.to - d.a) * (1 - Math.exp(-dt * (d.to ? 3 : 6))); if (d.a < .002 && !d.to) d.a = 0; d.g.rotation.y = d.dir * d.a * 1.42; if (n === 'little') { this.yellow.visible = d.a > .01; this.spill.material.uniforms.k.value = Math.min(1, d.a * 1.2); } }
    // a room's shadows are only redrawn while somebody moves in it
    for (const [n, l] of Object.entries(this.key)) l.shadow.needsUpdate = this.first !== false || movers.some(p => n === 'living' ? p.x < 7 : p.x > 5.4); this.first = false;
  }
}
