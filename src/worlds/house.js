// The villa: a real house first. Baked bounce light, live sun, parallax-corrected room reflections, working fittings.
import {
  THREE,
  shared,
  V3,
  clamp,
  damp,
  rng,
  texture,
  fetchBuf,
  fetchJson,
  decodePack,
  loadModel,
  mat4,
  fbm2,
  mergeGeos,
  carve,
  sharpen,
} from '../engine/core.js';
import { World, Door, tableMaterial, rayBox, doorAngle, doorInteract } from '../engine/world.js';
import { makeMaterial, modelMaterial, NOISE } from '../engine/materials.js';
import { Sky } from '../engine/sky.js';
import { Scatter, speciesLods, foliage, impostor, boxOf, grassField, particles, Heightfield, terrain } from '../engine/nature.js';
import { Item } from '../engine/items.js';
const _v = V3(),
  _w = V3(),
  _m = new THREE.Matrix4(),
  _m2 = new THREE.Matrix4(),
  _p4 = new THREE.Vector4(),
  _q = new THREE.Quaternion();
// mown grass, the gravel drive and the lane beyond it, shared by the lot and the land around it
const SHRUB = { frag: { albedo: 'alb *= vec3(1.9,2.1,1.5);' } };
const LAWN =
  'float g1_ = fbm(vWP.xz*.13), g2_ = fbm(vWP.xz*.05+9.); alb *= .55+.8*g1_; alb = mix(alb, alb*vec3(1.25,1.05,.7), smoothstep(.45,.75,g2_)); { vec2 q = vWP.xz; float wb = (vn(q*2.3)-.5)*.16; float d1 = max(abs(q.x+3.5)-3.1, max(q.y+8.6, -62.-q.y)), d2 = max(abs(q.x-15.)-1.5, max(q.y+6.9,-20.-q.y)), d3 = max(abs(q.y+18.5)-1.5, max(-3.5-q.x, q.x-16.5)); float dd = min(d1,min(d2,d3))+wb; float k = smoothstep(.10,-.10,dd); float gv = vn(q*34.)*.5+vn(q*71.)*.5; vec3 gc = mix(vec3(.17,.155,.135),vec3(.42,.39,.35),gv*gv*1.2)*(.8+.35*vn(q*.8)); float tr_ = smoothstep(.35,.0,abs(abs(q.x+3.5)-.85))*step(d1,0.); gc *= 1.-.18*tr_; alb = mix(alb, gc, k); rgh = mix(rgh,.95,k); float rd = smoothstep(3.6,3.4,abs(q.y+65.)); vec3 as_ = vec3(.055)*(.7+.6*vn(q*41.))*(.85+.3*vn(q*.31)); as_ = mix(as_, vec3(.55), smoothstep(.09,.06,abs(q.y+65.))*step(.45,fract(q.x*.12))*.8*vn(q*9.+2.)); alb = mix(alb, as_, rd); rgh = mix(rgh,.82,rd); }';
const FLOORS = {
  marble_floor: 'stone',
  marble_grey: 'stone',
  tile_grey: 'stone',
  garage_floor: 'stone',
  travertine: 'stone',
  terrazzo: 'stone',
  oak_floor: 'wood',
  parquet: 'wood',
  carpet: 'carpet',
  carpet_dark: 'carpet',
};
const ROOMF = {
  foyer: 'stone',
  hallw: 'stone',
  powder: 'stone',
  living: 'stone',
  dining: 'stone',
  kitchen: 'stone',
  laundry: 'stone',
  garage: 'stone',
  office: 'wood',
  spa: 'stone',
  halle: 'stone',
  library: 'wood',
  theater: 'carpet',
  pool: 'stone',
  gallery: 'wood',
  uhallw: 'wood',
  mbath: 'stone',
  bedA: 'wood',
  uhalle: 'wood',
  bedB: 'carpet',
  closB: 'wood',
  closC: 'wood',
  bedC: 'wood',
  bathB: 'stone',
};
export const ROOM_NAMES = {
  foyer: 'Foyer',
  hallw: 'West hall',
  powder: 'Powder room',
  living: 'Living room',
  dining: 'Dining room',
  kitchen: 'Kitchen',
  laundry: 'Laundry',
  garage: 'Garage',
  office: 'Office',
  spa: 'Spa bathroom',
  halle: 'East hall',
  library: 'Library',
  theater: 'Home theater',
  pool: 'Indoor pool',
  gallery: 'Upper gallery',
  uhallw: 'Upper west hall',
  mbath: 'Primary bathroom',
  bedA: 'Primary bedroom',
  uhalle: 'Upper east hall',
  bedB: 'Garden bedroom',
  closB: 'Walk-in closet',
  closC: 'Second closet',
  bedC: 'East bedroom',
  bathB: 'Guest bathroom',
  ext: 'Garden terrace',
};

export async function create(ctx) {
  const w = new House('house', { near: 0.06, far: 1200, aoRadius: 0.55, aoK: 1, bloom: 0.035 });
  w.texStream = 512;
  await w.init(ctx);
  return w;
}
const UP = 3.6;
class House extends World {
  async init(ctx) {
    this.ctx = ctx;
    this.E0 = 2.4;
    this.expo = { min: 0.5, max: 4.2, bias: 1.12 };
    this.grade = { sat: 1.14, con: 1.27, vig: 0.16, tint: [1, 0.995, 0.985] };
    this.u.uWind.value.set(0.8, 0.6, 0.35, 0);
    this.fog([0.55, 0.66, 0.8], [0.5, 0.4, 0.25], 0.00042, 0.02, 0);
    const [ab, H, mats, avg, vl] = await Promise.all([
      fetchBuf('house/house.bin'),
      fetchJson('house/house.json'),
      fetchJson('materials.json'),
      fetchJson('tex/meta.json'),
      fetchBuf('house/house_vl.bin'),
    ]);
    mats._avg = shared.texMeta = avg;
    this.H = H;
    this.mt = mats;
    this.vlb = vl;
    const { h, geo } = decodePack(ab);
    this.rng = h.range;
    this.dayK = 1.35;
    this.lampK = 1;
    this.lm = {
      d: texture('house/lm_day.webp', { wrap: false, owner: this, aniso: 1 }),
      l: texture('house/lm_lamp.webp', { wrap: false, owner: this, aniso: 1 }),
    };
    this.sky = await Sky.create(this, 'house', { ground: [0.1, 0.13, 0.06], envSize: 128, flow: 0.0012 });
    this.sunLight({ near: 24, far: 90, size: 3072, depth: 90, radius: 1.6 });
    // rooms
    this.rooms = {};
    for (const [n, r] of Object.entries(H.rooms)) {
      const b = r.box;
      this.rooms[n] = this.mkRoom(n, V3(b[0], b[1], b[2]), V3(b[3], b[4], b[5]));
    }
    this.rooms.ext = this.mkRoom('ext', V3(-300, -2, -300), V3(300, 200, 300));
    this.rooms.ext.lampK = 1;
    for (const p of h.prims) {
      if (p.mat === 'lawn') p.room = 'ext';
      const rm = this.rooms[p.room],
        g = geo(p);
      if (p.mat === 'ceiling' && !p.part) (this.backs ||= []).push({ geo: g, m: new THREE.Matrix4().makeTranslation(0.035, 0.014, 0.035) });
      if (p.part) {
        (this.partPrims ||= {})[p.part] ||= [];
        this.partPrims[p.part].push([p, g]);
        continue;
      }
      this.put(rm, g, this.mat(p.mat, rm, p.kind), p);
      if (p.mx[0] > 34.8 && p.mn[0] < 36 && p.mx[1] > 3.7) carve(g, [34.7, 3.606, 9.15], [35.16, 5.83, 10.05]);
      if (p.mx[0] > 20.05 && p.mn[0] < 20.2 && p.mn[1] < 2 && p.mx[2] > 13.4) carve(g, [20.05, 0.002, 13.42], [20.128, 2.3, 14.48]);
    }
    {
      const m = new THREE.Mesh(
        mergeGeos(
          this.backs.map(b => {
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', b.geo.attributes.position);
            g.setIndex(b.geo.index);
            return { geo: g, m: b.m };
          })
        ),
        new THREE.MeshBasicMaterial({ color: 0x5a5146, side: THREE.DoubleSide })
      );
      m.name = 'backing';
      m.matrixAutoUpdate = false;
      this.scene.add(m);
    } // closes hairline gaps above the ceilings
    this.parts = {};
    if (H.parts.screenbtn) {
      H.parts.screenbtn.pivot = [27.62, 1.25, 14.89]; // beside the screen, not on it: the screen opens
      H.parts.screenbtn.box = [0.22, 0.26, 0.06];
      this.partPrims.screenbtn = [];
    }
    for (const [id, P] of Object.entries(H.parts)) this.addPart(id, P);
    const inDoor = (c, m) => {
      for (const d of H.doors)
        if (d.portal) {
          const X = d.ax === 'x',
            k = X ? c[2] : c[0],
            kh = X ? c[5] : c[3],
            q = X ? c[0] : c[2],
            qh = X ? c[3] : c[5];
          if (
            Math.abs(k - d.mid) < kh + d.w / 2 - m &&
            Math.abs(q - d.c) < qh + 0.3 &&
            c[1] + c[4] > d.y + 0.1 &&
            c[1] - c[4] < d.y + d.h - 0.1
          )
            return d;
        }
      return null;
    };
    this.skips = {};
    for (const c of H.col) {
      const b = this.col.box(...c),
        d = Math.min(c[3], c[5]) < 0.06 && inDoor(c, 0.01);
      if (d) (this.skips[d.id] ||= new Set()).add(b);
    }
    {
      const L = [],
        bx = new THREE.BoxGeometry(1, 1, 1);
      for (const c of H.col) {
        // solid cores inside the walls, cut around every window and doorway
        const X = c[3] < c[5],
          th = X ? c[3] : c[5];
        if (th <= 0.049 || th >= 0.051 || c[4] <= 0.3 || c[6]) continue;
        const at = X ? c[0] : c[2],
          mid = X ? c[2] : c[0],
          half = X ? c[5] : c[3];
        let R = [[mid - half, mid + half, c[1] - c[4], c[1] + c[4]]];
        for (const o of H.openings)
          if (o.ty !== 'x' && (o.ax === 'x') === X && Math.abs(o.c - at) < 0.12)
            R = R.flatMap(r => {
              const a0 = Math.max(r[0], o.a0),
                a1 = Math.min(r[1], o.a1),
                y0 = Math.max(r[2], o.y0),
                y1 = Math.min(r[3], o.y1);
              if (a1 - a0 < 0.01 || y1 - y0 < 0.01) return [r];
              return [
                [r[0], a0, r[2], r[3]],
                [a1, r[1], r[2], r[3]],
                [a0, a1, r[2], y0],
                [a0, a1, y1, r[3]],
              ].filter(q => q[1] - q[0] > 0.06 && q[3] - q[2] > 0.06);
            });
        for (const r of R)
          L.push({
            geo: bx,
            m: new THREE.Matrix4().compose(
              V3(X ? at : (r[0] + r[1]) / 2, (r[2] + r[3]) / 2, X ? (r[0] + r[1]) / 2 : at),
              new THREE.Quaternion(),
              V3(X ? th * 2 - 0.03 : r[1] - r[0] - 0.03, r[3] - r[2] - 0.03, X ? r[1] - r[0] - 0.03 : th * 2 - 0.03)
            ),
          });
      }
      const m = new THREE.Mesh(mergeGeos(L), new THREE.MeshBasicMaterial({ color: 0x0c0b0a }));
      m.matrixAutoUpdate = false;
      m.castShadow = true;
      this.core = m;
      this.scene.add(m);
    }
    this.floors = H.floors;
    this.links = this.graph(H.openings);
    for (const d of H.doors) {
      const door = ctx.doors.get(d.id) || new Door(d);
      ctx.doors.set(d.id, door);
      const m = mat4(...d.pos, d.ry);
      const s = this.doorway(door, m);
      if (!d.portal) (this.portals.splice(this.portals.indexOf(s), 1), this.scene.remove(...s.mask));
    }
    this.screen(ctx);
    for (const [n, x, y, z, ry, w, h] of [
      ['powder', 10.585, 1.1, 0.1135, 0, 0.526, 1.094],
      ['spa', 27.1165, 1.1, 2.2, Math.PI / 2, 1.692, 1.092],
      ['mbath', 4.8835, UP + 1.1, 3.35, -Math.PI / 2, 1.892, 1.142],
      ['bathB', 24.5, UP + 1.1, 3.4865, Math.PI, 1.392, 0.992],
    ])
      this.mirror(mat4(x, y + 0.004, z, ry), w, h, this.rooms[n]);
    this.reflections(ctx);
    this.battens();
    for (const s of this.doorSides) s.link = this.links.find(l => l.id === s.door.id);
    await Promise.all(H.place.map((p, i) => this.placeModel(p, i)));
    await this.garden();
    this.items0 = await Promise.all(H.items.map(i => new Item({ ...i, room: i.room }).init(this)));
    this.water3d();
    this.screens();
    particles(this, { count: 700, range: 5, size: 0.0011, fall: [0, -0.004, 0], sway: 0.25, col: [1, 0.95, 0.85], alpha: 0.3 });
    await this.waitTextures();
    this.ready = true;
  }
  mkRoom(n, a, b) {
    const r = {
      n,
      a,
      b,
      group: new THREE.Group(),
      lk: { value: V3(8, 6 * 0.3, 0) },
      lamp: 1,
      lampT: 1,
      emits: [],
      mats: new Map(),
      envMats: [],
      c: a.clone().add(b).multiplyScalar(0.5),
    };
    r.group.name = n;
    r.group.matrixAutoUpdate = false;
    if (n !== 'ext') r.c.y = a.y + Math.min(1.7, (b.y - a.y) * 0.55);
    r.box = [a, b, r.c];
    this.scene.add(r.group);
    return r;
  }
  roomX(rm, kind) {
    const x = { env: this.env };
    if (rm.n !== 'ext') x.box = rm.box;
    else x.openAir = 1;
    if (kind === 'L' || kind === 'V') {
      x.kind = kind === 'L' ? 'lm' : 'vl';
      x.lightU = { uLmDay: { value: this.lm.d }, uLmLamp: { value: this.lm.l }, uLK: rm.lk, uFade: { value: 0 } };
    }
    return x;
  }
  mat(name, rm, kind) {
    const k = name + kind;
    if (rm.mats.has(k)) return rm.mats.get(k);
    const d = this.mt[name],
      sp = d.special,
      x = this.roomX(rm, kind);
    let m;
    if (sp === 'glass')
      m = makeMaterial(this, {
        ...x,
        kind: null,
        glass: 1,
        transparent: true,
        op: 0.02,
        tint: d.tint,
        r: [0, 0.02],
        two: true,
        c: 'tex/Fingerprints006_c.webp',
        n: 'tex/Fingerprints006_n.jpg',
        ns: 0,
        s: 1.7,
        frag: {
          albedo:
            'alb = uTint; { float sm = smoothstep(.25,.8,tc.r)*smoothstep(.55,.8,fbm(vWP.xz*1.3+vWP.y*1.7)); rgh = .015 + sm*.22; joint = sm; }',
          out: 'diffuseColor.a = clamp(diffuseColor.a + joint*.035, 0., 1.); outgoingLight += joint*.012*(sunC*sunVis*.6+irradiance*.2);',
        },
      });
    else if (sp === 'water') m = this.poolMat(rm, x);
    else if (sp === 'fire') m = this.fireMat(x);
    else if (sp === 'mirror') m = makeMaterial(this, { ...x, kind: null, tint: [0.88, 0.9, 0.89], m: 1, r: [0, 0.035] });
    else if (sp === 'tv' || sp === 'pc') m = this.screenMat(sp, x);
    else if (rm.n === 'pool' && name === 'mosaic')
      m = tableMaterial(this, this.mt, name, {
        ...x,
        frag: {
          albedo: 'float dw = max(0.,-.13-vWP.y); vec3 absb = exp(-dw*vec3(.95,.18,.12)*1.6); alb *= absb;',
          emissive:
            'if (dw>0.) { vec2 cp = vWP.xz*1.6 + vWP.y*.7; float t = uTime*.55; float a = abs(vn(cp+vec2(t*.6,t*.3))-vn(cp*1.13-vec2(t*.4,-t*.5))); float b = abs(vn(cp*1.9-vec2(t*.5,t*.2))-vn(cp*2.1+vec2(t*.3,t*.6))); float ca = pow(1.-smoothstep(0.,.16,a),3.)+.6*pow(1.-smoothstep(0.,.16,b),3.); totalEmissiveRadiance += alb*ca*(.10+.35*.35)*vec3(.8,1.,1.); }',
        },
      });
    else if (rm.n === 'ext' && name === 'lawn') m = tableMaterial(this, this.mt, name, { ...x, frag: { albedo: LAWN } });
    else {
      m = tableMaterial(this, this.mt, name, x);
      if (sp === 'emit') {
        const U = m.userData.u.uEmit;
        rm.emits.push([U, U.value.clone()]);
      }
    }
    if (kind === 'L' && /marble_floor|garage_floor|travertine|marble_grey|oak_floor|parquet|tile_grey/.test(name)) {
    }
    if (/^(stucco|cladding|terrace)$/.test(name)) m.userData.noProbe = 1;
    rm.mats.set(k, m);
    rm.envMats.push(m);
    return m;
  }
  put(rm, g, m, p, o = rm.group) {
    const x = new THREE.Mesh(g, m),
      t = m.transparent;
    x.castShadow = !t && !/^(emit|ceiling$|fire)/.test(p.mat);
    x.receiveShadow = true;
    x.matrixAutoUpdate = false;
    if (t) x.renderOrder = p.mat === 'water' ? 12 : p.mat === 'fire' ? 14 : 20;
    o.add(x);
    x.updateMatrixWorld(true);
    return x;
  }
  doorway(door, m) {
    // leaves and frames were authored and baked in place
    const d = door.spec,
      rm = this.rooms[d.room],
      s = this.portalSide(door, m, 1),
      leaf = new THREE.Group(),
      g = new THREE.Group(),
      pv = V3(d.hx, 0, 0).applyMatrix4(m);
    leaf.matrixAutoUpdate = g.matrixAutoUpdate = false;
    for (const [k, G] of [
      ['frame', g],
      ['leaf', leaf],
    ])
      for (const [p, geo] of this.partPrims[d.id + ':' + k]) this.put(rm, geo, this.mat(p.mat, rm, p.kind), p, G);
    g.add(leaf);
    this.scene.add(g);
    s.group = g;
    s.leaf = leaf;
    s.room = rm;
    s.skip = this.skips[d.id];
    s.apply = () => {
      _m.makeTranslation(pv)
        .multiply(_m2.makeRotationY(-d.hinge * door.open * (d.swing || doorAngle)))
        .multiply(new THREE.Matrix4().makeTranslation(pv.clone().negate()));
      leaf.matrix.copy(_m);
      leaf.updateMatrixWorld(true);
      s.block.off = door.open > 0.35;
      s.plug.visible = door.open < 0.004;
      this.shadowDirty = true;
    };
    s.plug = new THREE.Mesh(new THREE.BoxGeometry(d.w, d.h, 0.004), (World.plugMat ||= new THREE.MeshBasicMaterial({ color: 0x050505 })));
    s.plug.matrixAutoUpdate = false;
    s.plug.matrix.copy(m).multiply(_m.makeTranslation(0, d.h / 2, 0.12));
    g.add(s.plug);
    if (d.style === 'glass') (s.plug.scale.setScalar(0), s.plug.matrix.scale(V3(0, 0, 0)));
    g.updateMatrixWorld(true);
    const q = V3(0, d.h / 2, 0.17).applyMatrix4(m);
    s.block = this.col.box(q.x, q.y, q.z, d.w / 2, d.h / 2, 0.035, d.ry);
    s.apply();
    this.inter.push(doorInteract(door, s, m));
    (this.doorSides ||= []).push(s);
    return s;
  }
  // Glass over each mirror (breath, water marks, a few fingerprints along the lower edge) and the person standing in front of it.
  async reflections(ctx) {
    for (const s of this.mirrors) {
      const m = makeMaterial(this, {
          ...this.roomX(s.room, 'V'),
          kind: null,
          tint: [0.8, 0.8, 0.8],
          r: [0, 0.1],
          glass: 1,
          transparent: true,
          spec: 0,
          noDoor: true,
          u: { uMS: { value: new THREE.Vector2(s.w, s.h) } },
          pars: 'uniform vec2 uMS;',
          frag: {
            out: `{ vec2 p = vU*uMS; float e = min(min(p.x,uMS.x-p.x),min(p.y,uMS.y-p.y)); float d = smoothstep(.45,.8,fbm(p*2.3+7.))*.010; vec2 c = floor(p*9.), f = fract(p*9.)-.5; float h = fract(sin(dot(c,vec2(41.3,289.1)))*4375.5); f += vec2(fract(h*17.)-.5,fract(h*71.)-.5)*.6; float drop = h > .72 ? smoothstep(.09,.06,abs(length(f)-.07-.08*fract(h*31.))) : 0.; d += drop*.035*smoothstep(.7,.15,p.y); vec2 q = p*vec2(16.,11.); vec2 g = floor(q); float k = fract(sin(dot(g,vec2(12.9,78.2)))*43758.5); vec2 z = (fract(q)-.5)*vec2(1.6,1.); d += (k > .90 && p.y < .4 ? 1. : 0.)*smoothstep(.34,.22,length(z))*(.5+.5*sin(length(z+vec2(0.,.2))*95.))*.05; d += .10*smoothstep(.006,.0,e); outgoingLight = vec3(.75)*irradiance*.32; diffuseColor.a = d; }`,
          },
        }),
        g = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h).translate(0, s.h / 2, 0.0025), m);
      g.matrixAutoUpdate = false;
      g.matrix.copy(s.mat);
      g.name = 'mirror glass';
      s.room.group.add(g);
      g.updateMatrixWorld(true);
    }
    // After Magritte: whoever is in the mirror will not turn round.
    const { Crowd, STRIDE } = await import('../engine/people.js'),
      rm0 = this.rooms.spa,
      C = await Crowd.create(this, { max: 1, near: 50, x: { env: rm0.env || this.env, box: rm0.box.map(v => v.clone()) } }),
      body = { pos: V3(), mats: C.set.flat().map(l => l.m) },
      me = { who: 1, x: 0, y: 0, z: 0, yaw: 0, ph: 0, clip: 1, seed: 0.0248, s: 1 },
      last = V3();
    const show = on => {
      for (const p of C.set) for (const l of p) l.me.visible = on && l.n > 0;
    };
    this.updaters.push((dt, t, c) => {
      const p = c.player;
      if (p.world !== this) {
        show(false);
        return;
      }
      const v = Math.hypot(p.p.x - last.x, p.p.z - last.z) / Math.max(dt, 0.001);
      last.copy(p.p);
      this.gait = damp(this.gait || 0, Math.min(v, 4), 10, dt);
      me.clip = this.gait > 0.15 ? 0 : 1;
      me.ph = (me.ph + (me.clip ? dt * 0.12 : 1 - (((this.gait * dt) / STRIDE) % 1))) % 1;
      me.yaw = p.yaw;
      body.pos.copy(p.p).y += 1;
      this.relight(body);
      me.x = p.p.x + Math.sin(p.yaw) * 0.11;
      me.z = p.p.z + Math.cos(p.yaw) * 0.11;
      me.y = p.p.y;
      C.draw([me], p.p);
      show(false);
    });
    this.showSelf = show;
  }
  battens() {
    // vertical timber in the recess above the entrance
    const m = makeMaterial(this, {
        env: this.env,
        c: 'tex/walnut_veneer_c.webp',
        n: 'tex/walnut_veneer_n.jpg',
        tint: [0.17, 0.095, 0.055],
        s: 1.3,
        r: [0.35, 0.55],
        frag: {
          ambient:
            '{ float hh = clamp((vWP.y-3.6)/3.1,0.,1.), dp = smoothstep(.045,.10,fract(-vWP.z-.0001+(vWP.z>1.?2.5:-.1))); float oc = mix(.18,.62,dp)*mix(.95,.42,hh*hh); iblIrradiance *= oc; irradiance *= oc; radiance *= oc*.6; }',
        },
      }),
      L = [],
      bx = new THREE.BoxGeometry(1, 1, 1),
      put = (x, y, z, w, h, d) => {
        const g = bx.clone(),
          u = g.attributes.uv,
          N = g.attributes.normal;
        for (let i = 0; i < u.count; i++)
          u.setXY(i, x * 1.37 + (Math.abs(N.getX(i)) > 0.5 ? u.getX(i) * d : u.getX(i) * w), y * 0.1 + u.getY(i) * h);
        L.push({ geo: g, m: new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion(), V3(w, h, d)) });
      };
    const panel = (x0, x1, y0, y1, z) => {
      put((x0 + x1) / 2, (y0 + y1) / 2, z - 0.018, x1 - x0, y1 - y0, 0.02);
      const n = Math.round((x1 - x0) / 0.09);
      for (let i = 0; i <= n; i++) put(x0 + 0.021 + (i * (x1 - x0 - 0.042)) / n, (y0 + y1) / 2, z - 0.06, 0.042, y1 - y0, 0.066);
    };
    panel(8.12, 19.88, 3.64, 6.74, 2.5);
    panel(0.75, 2.45, 0.02, 2.62, -0.1);
    const me = new THREE.Mesh(mergeGeos(L), m);
    me.matrixAutoUpdate = false;
    me.receiveShadow = true;
    me.name = 'battens';
    this.rooms.ext.group.add(me);
    const K = [],
      trim = (x, y, z, w, h, d) => K.push({ geo: bx, m: new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion(), V3(w, h, d)) });
    for (const x of [8, 20, 27.1]) trim(x, 5.02, 0, 0.225, 3.52, 0.225);
    for (const x of [8.1, 19.9]) trim(x, 6.775, 0.65, 0.07, 0.05, 3.8); // metal corner profiles
    const steel = makeMaterial(this, {
        env: this.env,
        c: 'tex/painted_plaster_wall_c.webp',
        n: 'tex/painted_plaster_wall_n.jpg',
        tint: [0.15, 0.062, 0.03],
        s: 0.9,
        ns: 0.5,
        r: [0.3, 0.6],
        frag: { ambient: 'iblIrradiance *= .62; radiance *= .4;' },
      }),
      soil = makeMaterial(this, {
        env: this.env,
        c: 'tex/forrest_ground_01_c.webp',
        n: 'tex/forrest_ground_01_n.jpg',
        tint: [0.05, 0.04, 0.026],
        desat: 0.75,
        s: 1.6,
        r: [0, 0.95],
        frag: { ambient: 'iblIrradiance *= .55; radiance *= .2;' },
      }),
      E = [],
      G = [],
      wall = (x, z, w, d) => {
        const g = new THREE.BoxGeometry(w, 0.5, d),
          u = g.attributes.uv;
        for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(w, d), u.getY(i) * 0.5);
        E.push({ geo: g, m: mat4(x, 0.02, z, 0) });
      }; // weathering steel troughs for the planting
    for (const [a, b] of [
      [-1, 9.6],
      [20.7, 47],
    ]) {
      const c = (a + b) / 2;
      wall(c, -3.1, b - a, 0.012);
      wall(c, -1.42, b - a, 0.012);
      wall(a, -2.26, 0.012, 1.68);
      wall(b, -2.26, 0.012, 1.68);
      const g = new THREE.PlaneGeometry(b - a, 1.68).rotateX(-Math.PI / 2),
        u = g.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * (b - a), u.getY(i) * 1.68);
      G.push({ geo: g, m: mat4(c, 0.19, -2.26, 0) });
      this.col.box(c, 0, -2.26, (b - a) / 2, 0.27, 0.85, 0);
    }
    for (const [L2, m2] of [
      [E, steel],
      [G, soil],
    ]) {
      const q = new THREE.Mesh(mergeGeos(L2), m2);
      q.matrixAutoUpdate = false;
      q.receiveShadow = q.castShadow = true;
      this.rooms.ext.group.add(q);
    }
    const t = new THREE.Mesh(mergeGeos(K), makeMaterial(this, { env: this.env, tint: [0.028, 0.028, 0.03], r: [0, 0.42], m: 0.2 }));
    t.matrixAutoUpdate = false;
    t.receiveShadow = true;
    this.rooms.ext.group.add(t);
  }
  screen(ctx) {
    // the cinema screen is a doorway too: the fabric rolls up and the film is simply there
    const e = this.H.extra.screen;
    if (!e) return;
    const spec = {
        id: 'screen',
        portal: 'desert',
        label: 'Cinema screen',
        w: e.w,
        h: e.h,
        hx: 0,
        hinge: 0,
        room: 'theater',
        pos: e.p,
        ry: Math.PI,
      },
      door = ctx.doors.get('screen') || new Door(spec);
    ctx.doors.set('screen', door);
    const m = mat4(...e.p, Math.PI),
      s = this.portalSide(door, m, 1),
      rm = this.rooms.theater,
      g = new THREE.Group();
    s.room = rm;
    s.group = g;
    door.rate = 0.55;
    const x = this.roomX(rm, 'V');
    delete x.kind;
    const cloth = makeMaterial(this, {
        ...x,
        tint: [0.55, 0.55, 0.54],
        r: [0, 0.92],
        two: true,
        frag: {
          albedo:
            '{ vec2 q = fract(vU*vec2(560.,260.))-.5; alb *= .97+.05*fbm(vU*9.); alb *= 1.-.5*smoothstep(.20,.10,length(q))*(1.-smoothstep(.45,.95,length(vWP-cameraPosition))); }',
        },
      }),
      bar = makeMaterial(this, { ...x, tint: [0.02, 0.02, 0.022], r: [0, 0.4] }),
      sheet = new THREE.Mesh(new THREE.PlaneGeometry(e.w, e.h).translate(0, -e.h / 2, 0), cloth),
      hem = new THREE.Mesh(new THREE.BoxGeometry(e.w, 0.05, 0.035), bar),
      roll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, e.w, 20).rotateZ(Math.PI / 2), bar);
    m.decompose(g.position, g.quaternion, g.scale);
    roll.position.set(0, e.h - 0.01, 0.06);
    sheet.position.set(0, e.h, 0.055);
    g.add(sheet, hem, roll);
    this.scene.add(g);
    (this.doorSides ||= []).push(s);
    const q = V3(0, e.h / 2, 0.04).applyMatrix4(m);
    s.block = this.col.box(q.x, q.y, q.z, e.w / 2, e.h / 2, 0.05, Math.PI);
    s.apply = () => {
      const k = 1 - door.open;
      sheet.scale.y = Math.max(k, 0.001);
      sheet.visible = k > 0.004;
      hem.position.set(0, e.h - e.h * k + (k > 0.02 ? 0.02 : -0.02), 0.055);
      s.block.off = door.open > 0.85;
      g.updateMatrixWorld(true);
    };
    s.apply();
    // wall plate, and the closed screen itself as a much larger button
    const plate = new THREE.Group();
    const part = (w, h, d, z, mt) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mt);
      o.position.set(27.62, 1.25, 14.9 - z);
      plate.add(o);
    };
    part(0.086, 0.13, 0.008, 0.004, makeMaterial(this, { ...x, tint: [0.42, 0.4, 0.37], m: 1, r: [0, 0.34] }));
    part(0.05, 0.05, 0.007, 0.01, makeMaterial(this, { ...x, tint: [0.03, 0.03, 0.032], r: [0, 0.4] }));
    rm.group.add(plate);
    plate.updateMatrixWorld(true);
    this.inter.push({
      type: 'spot',
      label: () => 'Start the film',
      hit: (o, d) => (door.target ? 1e9 : rayBox(o, d, e.p[0], e.p[1] + e.h / 2, e.p[2], e.w / 2, e.h / 2, 0.06, 1, 0)),
      use: () => this.usePart(this.parts.screenbtn),
    });
    this.cinema = on => {
      const rmT = this.rooms.theater;
      if (on && rmT.lampT) rmT.lampT = 0;
      ctx.openDoor(door, on ? 1 : 0);
      if (on) ctx.ui.say('The projector starts. It is throwing no light.');
    };
  }
  // ---- interactive fittings
  addPart(id, P) {
    const rm = this.rooms[P.room],
      g = new THREE.Group(),
      pr = this.partPrims[id] || [],
      box = new THREE.Box3();
    g.matrixAutoUpdate = false;
    for (const [p, geo] of pr) {
      this.put(rm, geo, this.mat(p.mat, rm, p.kind), p, g);
      box.union(geo.boundingBox);
    }
    rm.group.add(g);
    const pv = V3(...P.pivot),
      ax = V3(...P.axis);
    if (P.box) {
      const b = V3(...P.box).multiplyScalar(0.5);
      box.union(new THREE.Box3(pv.clone().sub(b), pv.clone().add(b)));
    }
    const part = (this.parts[id] = {
      id,
      ...P,
      pv,
      ax,
      g,
      box,
      open: P.open0 ? 0 : 0,
      t: 0,
      on: 0,
      inv: new THREE.Matrix4(),
      room: rm,
      prims: pr,
    });
    part.apply = () => {
      const a = part.open * P.amt;
      if (P.ty === 'hinge')
        _m.makeTranslation(pv).multiply(_m2.makeRotationAxis(ax, a)).multiply(new THREE.Matrix4().makeTranslation(pv.clone().negate()));
      else if (P.ty === 'slide') _m.makeTranslation(ax.clone().multiplyScalar(a));
      else _m.identity();
      g.matrix.copy(_m);
      g.updateMatrixWorld(true);
      part.inv.copy(_m).invert();
    };
    const c = box.getCenter(V3()),
      h = box
        .getSize(V3())
        .multiplyScalar(0.5)
        .max(V3(0.02, 0.02, 0.02));
    this.inter.push({
      type: 'part',
      part,
      label: () => this.partLabel(part),
      hit: (o, d) => {
        _v.copy(o).applyMatrix4(part.inv);
        _w.copy(d).transformDirection(part.inv);
        return rayBox(_v, _w, c.x, c.y, c.z, h.x, h.y, h.z, 1, 0);
      },
      use: () => this.usePart(part),
    });
    part.c = c;
    if (P.act === 'laptop') {
      part.on = 1;
    }
  }
  partLabel(p) {
    const o = p.t ? 1 : 0;
    switch (p.ty) {
      case 'switch':
        return this.rooms[p.target].lampT ? 'Turn lights off' : 'Turn lights on';
      case 'hinge':
        return (o ? 'Close ' : 'Open ') + p.label.toLowerCase();
      case 'slide':
        return (o ? 'Close ' : 'Open ') + p.label.toLowerCase();
    }
    return (
      ({
        water: p.on ? 'Turn off ' : 'Turn on ',
        shower: p.on ? 'Turn off ' : 'Turn on ',
        fire: p.on ? 'Put out ' : 'Light ',
        coffee: 'Start ',
        tv: p.on ? 'Turn off ' : 'Turn on ',
        cinema: p.on ? 'Lower ' : 'Start ',
      }[p.act] || 'Use ') + p.label.toLowerCase()
    );
  }
  usePart(p) {
    const A = this.ctx.audio,
      at = p.c;
    if (p.ty === 'switch') {
      const r = this.rooms[p.target];
      r.lampT = r.lampT ? 0 : 1;
      A.play('switch', at, this);
      return;
    }
    if (p.ty !== 'toggle') {
      p.t = p.t ? 0 : 1;
      A.play(
        { drawer: 'drawer', fridge: 'fridge', door: 'cabinet', lid: 'lid', washer: 'cabinet', oven: 'oven' }[p.snd] || 'cabinet',
        at,
        this
      );
      if (p.act === 'flush' && !p.t) A.play('flush', at, this);
      if (p.act === 'washer') {
        p.on = p.t ? 0 : 1;
        A.loop(p.id, p.on ? 'washer' : null, at, this);
      }
      return;
    }
    p.on = p.on ? 0 : 1;
    switch (p.act) {
      case 'water':
      case 'shower':
        A.loop(p.id, p.on ? p.act : null, at, this);
        this.stream(p);
        break;
      case 'fire':
        A.loop(p.id, p.on ? 'fire' : null, at, this);
        break;
      case 'coffee':
        if (p.on) {
          A.play('coffee', at, this);
          setTimeout(() => {
            p.on = 0;
          }, 9000);
        }
        this.stream(p);
        break;
      case 'tv':
        A.loop(p.id, p.on ? 'tv' : null, at, this);
        break;
      case 'cinema':
        A.play('switch', at, this);
        this.cinema?.(p.on);
        break;
    }
  }
  stream(p) {
    if (!p.st) {
      const o = p.out || [p.pv.x + 0.28, 1.1, p.pv.z],
        y1 = p.sink ?? 0.96,
        L = o[1] - y1,
        sh = p.act === 'shower',
        g = sh ? new THREE.CylinderGeometry(0.11, 0.16, L, 20, 14, true) : new THREE.CylinderGeometry(0.006, 0.0045, L, 10, 10, true);
      g.translate(o[0], y1 + L / 2, o[2]);
      const m = sh
        ? new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            uniforms: { ...this.u },
            vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
            fragmentShader: `varying vec2 vU; uniform float uTime; ${NOISE} void main(){ float a = 0.; for(int i=0;i<3;i++){ vec2 q = vec2(vU.x*(38.+float(i)*13.), vU.y*7.+uTime*(5.+float(i))); vec2 id=floor(q); float r=h21(id+float(i)*7.); a += step(.62,r)*smoothstep(.22,.05,abs(fract(q.x)-.5))*smoothstep(0.,.3,fract(q.y))*smoothstep(1.,.5,fract(q.y)); } gl_FragColor = vec4(vec3(.75,.8,.85), a*.32); }`,
          })
        : makeMaterial(this, {
            env: p.room.env || this.env,
            glass: 1,
            transparent: true,
            op: 0.12,
            tint: [0.9, 0.95, 1],
            r: [0, 0.03],
            two: true,
            vert: 'wpos.xz += vec2(sin(uTime*31.+wpos.y*60.),cos(uTime*27.+wpos.y*47.))*.0008;',
          });
      p.st = new THREE.Mesh(g, m);
      p.st.renderOrder = 22;
      p.st.frustumCulled = false;
      p.room.group.add(p.st);
      p.st.updateMatrixWorld(true);
    }
    p.st.visible = !!p.on;
  }
  async placeModel(p, i) {
    const rm = this.rooms[p.room],
      M = await loadModel(p.m),
      pr = M.variants[p.v || 0].prims,
      m = mat4(...p.p, p.ry, p.s, p.rx || 0, p.rz || 0),
      G = p.mv ? new THREE.Group() : rm.group,
      ms = [];
    pr.forEach((q, k) => {
      const g = new THREE.BufferGeometry(),
        s = q.geo,
        nv = s.attributes.position.count,
        o = p.vl[k];
      for (const n of ['position', 'normal', 'uv']) g.setAttribute(n, s.attributes[n]);
      g.setIndex(s.index);
      g.boundingSphere = s.boundingSphere;
      g.boundingBox = s.boundingBox;
      g.setAttribute('aDay', new THREE.BufferAttribute(new Uint8Array(this.vlb, o, nv * 3), 3, true));
      g.setAttribute('aLamp', new THREE.BufferAttribute(new Uint8Array(this.vlb, o + nv * 3, nv * 3), 3, true));
      const x = this.roomX(rm, 'V'),
        key = q.info.glass ? 'g' + rm.n : rm.n + (p.mv ? i : '');
      if (q.info.glass) delete x.kind;
      const plant = q.info.op && /plant|planter/.test(p.m);
      const mt = this.matFor(
        q.info,
        p.m,
        { ...x, ...(plant ? { foliage: 1, trans: 0.4, ...(rm.n === 'ext' ? { wind: 'leaf', flex: 3 } : {}) } : {}) },
        key
      );
      if (!rm.envMats.includes(mt)) rm.envMats.push(mt);
      const me = new THREE.Mesh(g, mt);
      me.castShadow = !q.info.glass;
      me.receiveShadow = true;
      me.matrixAutoUpdate = false;
      if (mt.userData.depth) me.customDepthMaterial = mt.userData.depth;
      if (q.info.glass) me.renderOrder = 20;
      me.matrix.copy(m);
      if (!p.mv) (G.add(me), me.updateMatrixWorld(true));
      else {
        me.matrix.identity();
        G.add(me);
      }
      ms.push(me);
    });
    const b = p.box,
      hx = (b[1][0] - b[0][0]) / 2,
      hy = (b[1][1] - b[0][1]) / 2,
      hz = (b[1][2] - b[0][2]) / 2,
      c = V3((b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2, (b[0][2] + b[1][2]) / 2),
      cw = (x, z, ry) => [x + c.x * Math.cos(ry) + c.z * Math.sin(ry), z - c.x * Math.sin(ry) + c.z * Math.cos(ry)];
    let col = null;
    if (p.col && !p.rx && !p.rz) {
      const [x, z] = cw(p.p[0], p.p[2], p.ry);
      const plant = /plant|planter/.test(p.m),
        k = plant ? 0.45 : 0.94;
      col = this.col.box(x, p.p[1] + c.y, z, hx * k, hy, hz * k, p.ry);
    }
    if (p.mv) {
      G.matrixAutoUpdate = false;
      rm.group.add(G);
      const f = {
        p,
        G,
        col,
        pos: V3(...p.p),
        ry: p.ry,
        mats: ms.map(x => x.material),
        apply: () => {
          G.matrix.copy(mat4(f.pos.x, f.pos.y, f.pos.z, f.ry, p.s));
          G.updateMatrixWorld(true);
          if (col) {
            const [x, z] = cw(f.pos.x, f.pos.z, f.ry);
            this.col.move(col, x, f.pos.y + c.y, z, f.ry);
          }
        },
        r: Math.max(hx, hz),
        room: rm,
        fade: 0,
      };
      f.apply();
      this.inter.push({
        type: 'move',
        f,
        label: () => 'Move ' + nice(p.m),
        hit: (o, d) => {
          const [x, z] = cw(f.pos.x, f.pos.z, f.ry);
          return rayBox(o, d, x, f.pos.y + c.y, z, hx, hy, hz, Math.cos(f.ry), Math.sin(f.ry));
        },
        use: () => f,
      });
      (this.movers ||= []).push(f);
    }
  }
  drag(f, player, dt) {
    // heavy furniture slides along the floor in front of you
    const d = f.r + 0.75,
      tx = player.p.x - Math.sin(player.yaw) * d,
      tz = player.p.z - Math.cos(player.yaw) * d;
    const dx = tx - f.pos.x,
      dz = tz - f.pos.z,
      L = Math.hypot(dx, dz),
      k = Math.min(1, ((dt * 1.6) / Math.max(L, 0.001)) * Math.min(1, L * 4));
    const n = _v.set(f.pos.x + dx * k, f.pos.y, f.pos.z + dz * k),
      was = n.clone();
    if (f.col) {
      f.col.off = 1;
      const rr = f.r * 0.8;
      this.col.push(n, rr, f.pos.y + 0.12, f.pos.y + 0.7);
      f.col.off = 0;
    }
    const fl = this.ground(n.x, n.z, f.pos.y + 0.3);
    if (Math.abs(fl - f.pos.y) > 0.06) return 0;
    const mv = Math.hypot(n.x - f.pos.x, n.z - f.pos.z);
    f.pos.x = n.x;
    f.pos.z = n.z;
    if (mv > 1e-5) {
      f.fade = Math.min(0.75, f.fade + mv * 0.8);
      for (const m of f.mats) if (m.userData.u.uFade) m.userData.u.uFade.value = f.fade;
      f.apply();
      this.shadowDirty = true;
    }
    return mv / Math.max(dt, 1e-3);
  }
  poolMat(rm, x) {
    return makeMaterial(this, {
      ...x,
      kind: null,
      glass: 1,
      transparent: true,
      op: 0.1,
      tint: [0.25, 0.75, 0.8],
      r: [0, 0.03],
      pars: 'uniform sampler2D tWn;',
      u: { tWn: { value: texture('tex/waternormal.jpg', { owner: this }) } },
      frag: {
        normal:
          '{ vec2 q = vWP.xz; vec2 n = texture2D(tWn,q*.28+uTime*vec2(.018,.011)).xy+texture2D(tWn,q*.61-uTime*vec2(.021,.017)).xy-1.; normal = normalize((viewMatrix*vec4(normalize(vec3(n.x*.075,1.,n.y*.075)),0.)).xyz); if (!gl_FrontFacing) normal = -normal; }',
      },
    });
  }
  fireMat(x) {
    const on = (this.uFire = { value: 1 });
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { ...this.u, uOn: on },
      vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vP; uniform float uTime,uOn,uPre; ${NOISE} void main(){ float y=(vP.y-.44)/.34, z=vP.z; float t=uTime; float e=smoothstep(9.5,9.62,z)*smoothstep(10.7,10.58,z); float n=fbm(vec2(z*9.+fbm(vec2(z*4.,y*2.-t*1.3))*1.4, y*2.6-t*2.3)); float n2=fbm(vec2(z*17.-3., y*4.-t*3.4)); float h=.35+.65*vn(vec2(z*5.5,t*.7)); float f=smoothstep(0.,.35,n*1.15+n2*.45-y/h*.95)*e; float core=smoothstep(.25,.8,n*1.1+n2*.5-y/h*1.3); vec3 c=mix(vec3(1.,.22,.03),vec3(1.,.62,.22),core)*f*(1.4+4.*core); c+=vec3(.05,.12,.6)*smoothstep(.16,0.,y)*e*.6; gl_FragColor=vec4(c*uOn*2.2*uPre,1.); }`,
    });
    m.userData.u = { uEmit: { value: V3() } };
    return m;
  }
  screenMat(kind, x) {
    const u = { uOn: { value: 0 }, uScr: { value: null }, uScr2: { value: null }, uMix: { value: 0 } };
    if (kind === 'pc') this.uPC = u;
    else this.uTV = u;
    return makeMaterial(this, {
      ...x,
      kind: null,
      tint: [0.008, 0.008, 0.01],
      r: [0, 0.16],
      u,
      pars: 'uniform sampler2D uScr,uScr2; uniform float uOn,uMix;',
      frag: {
        emissive:
          kind === 'pc'
            ? '{ vec3 c = texture2D(uScr, vec2(vU.x,1.-vU.y)).rgb; totalEmissiveRadiance = c*c*1.1*uOn; }'
            : '{ vec2 q = vU*vec2(.94,.94)+.03; q.x += .018*sin(uTime*.11); vec3 c = mix(texture2D(uScr,vec2(q.x,q.y)).rgb, texture2D(uScr2,vec2(q.x,q.y)).rgb, uMix); totalEmissiveRadiance = c*c*1.5*uOn; }',
      },
    });
  }
  screens() {
    // laptop desktop drawn once; television cycles through channels
    if (this.uPC) {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 640;
      const g = c.getContext('2d'),
        gr = g.createLinearGradient(0, 0, 900, 640);
      gr.addColorStop(0, '#27323d');
      gr.addColorStop(1, '#6f7f86');
      g.fillStyle = gr;
      g.fillRect(0, 0, 1024, 640);
      g.fillStyle = '#e9e9e7';
      g.fillRect(70, 56, 640, 500);
      g.fillStyle = '#d2d2cf';
      g.fillRect(70, 56, 640, 26);
      for (const [i, k] of ['#e0655c', '#e2b34d', '#69b45f'].entries()) {
        g.fillStyle = k;
        g.beginPath();
        g.arc(88 + i * 18, 69, 5, 0, 7);
        g.fill();
      }
      g.fillStyle = '#2b2b2a';
      g.font = '600 24px Georgia';
      g.fillText('Survey of the property', 110, 132);
      g.font = '15px Georgia';
      g.fillStyle = '#444';
      [
        'The external dimensions of the house do not agree with',
        'the internal ones. I have measured the upper gallery four',
        'times. The cupboard at its west end is 60 cm deep from the',
        'landing, and the wind that comes under its door is warm.',
        '',
        'The utility cupboard in the laundry smells of pollen.',
        'There is sand in the primary bedroom. It is wet.',
        '',
        'I have stopped locking the front door. It does not seem to',
        'matter which side of it I am on.',
      ].forEach((s, i) => g.fillText(s, 110, 172 + i * 27));
      g.fillStyle = '#f4f3ef';
      g.fillRect(560, 250, 400, 320);
      g.fillStyle = '#333';
      g.font = '600 15px Helvetica';
      g.fillText('Room schedule', 580, 280);
      g.font = '13px Helvetica';
      [
        'Foyer 48.0 m²',
        'Living room 108.0 m²',
        'Primary bedroom 72.0 m²',
        'Dressing room      ∞',
        'Linen cupboard      ∞',
        'Pantry      ∞',
        'Coat room      ∞',
      ].forEach((s, i) => {
        g.fillStyle = i % 2 ? '#eceae4' : '#f4f3ef';
        g.fillRect(570, 296 + i * 34, 380, 34);
        g.fillStyle = '#444';
        const [a, b] = s.split(/\s(?=[\d∞])/);
        g.fillText(a.trim(), 584, 318 + i * 34);
        g.fillText(b, 860, 318 + i * 34);
      });
      const t = new THREE.CanvasTexture(c);
      this.uPC.uScr.value = t;
      this.uPC.uOn.value = 1;
      this.disposables.push(t);
    }
    if (this.uTV) {
      this.tvT = 0;
      this.tvI = 0;
      const f = ['beach', 'snow', 'garden', 'city'];
      this.tvF = f;
      this.uTV.uScr.value = this.uTV.uScr2.value = shared.renderer
        ? texture('ui/tv_beach.webp', { srgb: false, owner: null, wrap: false })
        : null;
    }
  }
  water3d() {}
  async garden() {
    // lawn, hedges and trees so the windows look onto a real place
    const r = rng(7),
      S = (this.scat = Object.assign(new Scatter(this, { cell: 16 }), { reach: 1.02 })),
      R = [[-7.6, -9.4, 47.8, 21.4]],
      inside = (x, z, m = 0) => R.some(q => x > q[0] - m && x < q[2] + m && z > q[1] - m && z < q[3] + m);
    const H = -0.12,
      gather = (n, f) => {
        const a = [];
        let k = 0;
        while (a.length < n && k++ < n * 30) {
          const m = f();
          if (m) a.push(m);
        }
        return a;
      };
    const [tr, tr1, tr2, sh1, sh2, sh3] = await Promise.all([
      speciesLods(this, 'jacaranda_tree', { x: foliage(0.5), dists: [26, 75] }),
      speciesLods(this, 'island_tree_02', { x: foliage(0.4), dists: [26, 75] }),
      speciesLods(this, 'tree_small_02', { x: foliage(0.4), dists: [26, 75] }),
      speciesLods(this, 'shrub_02', { x: foliage(2, SHRUB), lods: [''], dists: [24] }),
      speciesLods(this, 'didelta_spinosa', { x: foliage(2, SHRUB), lods: [''], dists: [24] }),
      speciesLods(this, 'shrub_02', { v: 2, x: foliage(2, SHRUB), lods: [''], dists: [24] }),
    ]);
    for (const L of [sh1, sh2, sh3])
      L.push({
        prims: [impostor(this, L[0].prims, { box: boxOf(L[0].prims), size: 96, trans: 0.15, extra: 'alb *= vec3(.85,.95,.75);' })],
        dist: 200,
        cast: false,
      });
    const hf = new Heightfield(this, {
      size: 1500,
      res: 512,
      glsl: 'vec2 H(vec2 p){ vec2 q = abs(p-vec2(21.,12.))-vec2(48.,38.); float d = length(max(q,0.)); float r = smoothstep(4.,120.,d)*(1.-smoothstep(9.,4.,abs(p.y+65.))); float h = r*(fb(p*.011,5)*7. + 3.) + smoothstep(120.,560.,d)*(34.*ridge(p*.0021+3.,5)+20.*fb(p*.004+2.,4)+14.); if (d <= 0.) h = -.5; else h = h-.13; return vec2(h, smoothstep(.02,.22,fb(p*.013+5.,4))*smoothstep(26.,60.,d)); }',
    });
    const lw = this.mt.lawn;
    const land = terrain(
      this,
      hf,
      {
        outdoor: 1,
        c: `tex/${lw.t}_c.webp`,
        n: `tex/${lw.t}_n.jpg`,
        tint: lw.tint,
        s: lw.s,
        r: lw.r,
        ns: 0.8,
        frag: {
          albedo:
            LAWN +
            'float D_ = length(vWP-cameraPosition); vec3 md = mix(vec3(.075,.095,.026),vec3(.15,.135,.05),smoothstep(.3,.7,fbm(vWP.xz*.021)))*(.65+.6*vn(vWP.xz*.9)); alb = mix(alb, md, smoothstep(30.,90.,length(vWP.xz-vec2(21.,12.)))*.75*step(4.,abs(vWP.z+65.))); alb = mix(alb, vec3(.022,.036,.012), smoothstep(.35,.7,hh.w)*.8);',
        },
      },
      { n: 96, step: 0.6, levels: 5, cast: false }
    );
    (Array.isArray(land) ? land : [land]).forEach(m => m?.isObject3D && this.rooms.ext.group.add(m));
    this.land = hf;
    const wall = (n, a, b) =>
      gather(n, () => {
        const t = r() * 6.283,
          d = a + (b - a) * r(),
          x = 20 + Math.cos(t) * d * 1.25,
          z = 8 + Math.sin(t) * d;
        return inside(x, z, 9) ? null : [x, z];
      });
    this.trees = [];
    const wood = n =>
      gather(n, () => {
        const t = r() * 6.283,
          d = 85 + Math.pow(r(), 0.7) * 420,
          x = 20 + Math.cos(t) * d,
          z = 8 + Math.sin(t) * d;
        return Math.abs(z + 65) < 7 || hf.mask(x, z) < 0.25 + r() * 0.5 ? null : [x, z];
      });
    for (const [L, near, far, s0, s1] of [
      [
        tr,
        [
          [-3, 34],
          [51, 27],
          [14, 41],
        ],
        26,
        0.8,
        1.15,
      ],
      [
        tr1,
        [
          [29, 33],
          [-14, 27],
          [55, 4],
        ],
        26,
        0.85,
        1.25,
      ],
      [
        tr2,
        [
          [6.4, 27.5],
          [44, 32],
          [-13, 7],
          [24, -13],
          [3.2, -7.6],
          [34.5, -7.2],
        ],
        26,
        1,
        1.5,
      ],
    ]) {
      const M = near
        .concat(
          wall(far, 56, 90).filter(([x, z]) => Math.abs(z + 65) > 6),
          wood(620)
        )
        .map(([x, z]) => mat4(x, this.outY(x, z) - 0.05, z, r() * 6.28, r.range(s0, s1)));
      const b = boxOf(L[0].prims),
        im = impostor(this, L[0].prims, { box: b, size: 128, trans: 0.1, extra: 'alb *= vec3(.52,.55,.48);' });
      S.add([...L, { prims: [im], dist: 700, cast: false }], M, { h: b.max.y });
      for (const m of M) this.col.cyl(m.elements[12], 1, m.elements[14], 0.22, 3);
    }
    const bed = (L, n, f) => S.add(L, gather(n, f), { h: 1.5 });
    const hedge = () => {
      const t = r(),
        side = r.int(3);
      const x = side === 0 ? -20 + r() * 1.6 : side === 1 ? 62 + r() * 1.6 : -20 + t * 82,
        z = side === 2 ? 44 + r() * 1.8 : -16 + t * 62;
      return inside(x, z, 2) ? null : mat4(x, H, z, r() * 6.28, r.range(1.1, 1.9));
    };
    bed(sh1, 150, hedge);
    bed(sh2, 110, hedge);
    bed(sh3, 130, hedge);
    bed(sh1, 34, () => {
      const x = r.range(-6, 47),
        z = 21.7 + r() * 1.1;
      return (x > 6 && x < 12) || (x > 27 && x < 33) ? null : mat4(x, H, z, r() * 6.28, r.range(0.35, 0.6));
    });
    bed(sh3, 30, () => {
      const x = r.range(-6, 47),
        z = 21.6 + r() * 1.3;
      return (x > 6 && x < 12) || (x > 27 && x < 33) ? null : mat4(x, H, z, r() * 6.28, r.range(0.3, 0.5));
    });
    // planting along the street side: low shrubs against the walls, clear of the door and the drive
    const front = (n, s0, s1) => () => {
        const x = r.range(-1, 47),
          z = -1.65 - r() * 1.2;
        return x < -0.6 || x > 46.5 || (x > 9.4 && x < 20.9) || fbmGap(x) ? null : mat4(x, 0.12, z, r() * 6.28, r.range(s0, s1));
      },
      fbmGap = x => Math.sin(x * 1.3) + Math.sin(x * 0.47 + 2) < -0.75;
    bed(sh2, 34, front(0, 0.45, 0.85));
    bed(sh3, 46, front(0, 0.5, 1));
    bed(sh1, 40, front(0, 0.55, 1.15));
    grassField(this, null, {
      count: 26000,
      range: 17,
      h: 0.075,
      w: 0.0032,
      blades: 9,
      seg: 2,
      col: [0.018, 0.042, 0.008],
      tip: [0.085, 0.15, 0.028],
      heightGlsl: '-0.125',
      maskGlsl:
        '(1.-step(-7.7,P.x)*step(P.x,47.9)*step(-9.6,P.y)*step(P.y,21.3))*step(-29.5,P.x)*step(P.x,71.5)*step(-27.5,P.y)*step(P.y,51.5)',
      flex: 0.5,
    });
  }
  // ---- what can be seen from where
  graph(ops) {
    const names = Object.keys(this.H.rooms),
      L = [];
    for (const o of ops) {
      if (o.ty === 'portal') continue;
      const mid = (o.a0 + o.a1) / 2,
        ym = o.y0 + Math.min(1, (o.y1 - o.y0) / 2),
        at = s => {
          const x = o.ax === 'x' ? o.c + s : mid,
            z = o.ax === 'z' ? o.c + s : mid;
          if (o.only && o.only.includes('+')) {
            const [a, b] = o.only.split('+');
            return s > 0 ? null : null;
          }
          for (const n of names) {
            const { a, b } = this.rooms[n];
            if (x > a.x && x < b.x && z > a.z && z < b.z && ym > a.y - 0.05 && ym < b.y) return n;
          }
          return 'ext';
        };
      let A = at(0.3),
        B = at(-0.3);
      if (o.only && o.only.includes('+')) [A, B] = o.only.split('+');
      if (A === B) continue;
      const c = [];
      for (const [t, y] of [
        [o.a0, o.y0],
        [o.a1, o.y0],
        [o.a0, o.y1],
        [o.a1, o.y1],
      ])
        c.push(o.ax === 'x' ? V3(o.c, y, t) : V3(t, y, o.c));
      L.push({ A, B, c, id: o.ty === 'door' ? o.id : null });
    } // stairwell and skylights
    const sk = (A, B, x0, z0, x1, z1, y) => L.push({ A, B, c: [V3(x0, y, z0), V3(x1, y, z0), V3(x0, y, z1), V3(x1, y, z1)], id: null });
    sk('pool', 'ext', 38.4, 4, 45, 11.4, 4.2);
    return L;
  }
  roomAt(p, pad = 0.12) {
    let best = null;
    for (const n in this.rooms) {
      if (n === 'ext') continue;
      const { a, b } = this.rooms[n];
      if (p.x > a.x - pad && p.x < b.x + pad && p.z > a.z - pad && p.z < b.z + pad && p.y > a.y - 0.3 && p.y < b.y + 0.35) {
        const d = Math.max(a.x - p.x, p.x - b.x, a.z - p.z, p.z - b.z);
        if (!best || d < best[1]) best = [n, d];
      }
    }
    if (!best && p.x > 38 && p.x < 45.4 && p.z > 3 && p.z < 12.2 && p.y > -1.6 && p.y < 4.3) return 'pool';
    return best ? best[0] : 'ext';
  }
  prepare(cam) {
    const vis = (this.vis = new Set()),
      e = _v.setFromMatrixPosition(cam.matrixWorld).clone(),
      start = cam.userData.plane?.room?.n || this.roomAt(e);
    _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const M = _m.clone();
    const go = (n, r, d, from) => {
      vis.add(n);
      if (d > 9) return;
      for (const l of this.links) {
        if (l === from) continue;
        const o = l.A === n ? l.B : l.B === n ? l.A : null;
        if (!o) continue;
        if (l.id) {
          const D = this.ctx.doors.get(l.id);
          if (D && D.open < 0.004 && D.spec.style !== 'glass') continue;
        }
        let x0 = 1,
          y0 = 1,
          x1 = -1,
          y1 = -1,
          nb = 0;
        for (const c of l.c) {
          _p4.set(c.x, c.y, c.z, 1).applyMatrix4(M);
          if (_p4.w < 0.15) {
            nb++;
            continue;
          }
          const x = _p4.x / _p4.w,
            y = _p4.y / _p4.w;
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
        if (nb === 4) {
          if (Math.abs(e.distanceTo(l.c[0])) > 3) continue;
        }
        if (nb) {
          x0 = y0 = -1;
          x1 = y1 = 1;
        }
        const R = [Math.max(x0, r[0]), Math.max(y0, r[1]), Math.min(x1, r[2]), Math.min(y1, r[3])];
        if (R[2] <= R[0] || R[3] <= R[1]) continue;
        go(o, R, d + 1, l);
      }
    };
    go(start, [-1, -1, 1, 1], 0, null);
    if (start === 'ext')
      for (const l of this.links)
        if (l.A === 'ext' || l.B === 'ext') {
          const o = l.A === 'ext' ? l.B : l.A;
          if (!vis.has(o)) continue;
        }
    this.start = start;
  }
  portalVisible(s) {
    return !this.vis || this.vis.has(s.room?.n);
  }
  // A universe door is set in a solid wall and has no far side; the front and balcony doors go right through and have one.
  beforeRender(cam) {
    this.prepare(cam);
    {
      const e = _v.setFromMatrixPosition(cam.matrixWorld);
      for (const s of this.doorSides)
        if (s.door.spec.portal) {
          s.front = _p4.set(e.x, e.y, e.z, 1).applyMatrix4(s.inv).z > 0;
          if (s.plug) s.plug.visible = s.door.open < 0.004 && s.front;
        }
    }
    this.showSelf?.(!!this.ctx.view.mirrored);
    for (const n in this.rooms) this.rooms[n].group.visible = this.vis.has(n);
    for (const s of this.doorSides) {
      const l = s.link;
      s.group.visible =
        s.door.spec.portal && !s.front && !/^(city|snow)$/.test(s.door.id)
          ? false
          : this.vis.has(s.room.n) || (!!l && (this.vis.has(l.A) || this.vis.has(l.B)));
    }
    const ext = this.vis.has('ext');
    if (this.scat) for (const s of this.scat.sp) for (const l of s.L) for (const m of l.ms) if (!ext) m.count = 0;
  }
  shadowPass(on) {
    if (on) {
      for (const n in this.rooms) this.rooms[n].group.visible = true;
      for (const s of this.doorSides) s.group.visible = true;
    }
  }
  // ---- simulation
  outY(x, z) {
    return x > -30 && x < 72 && z > -28 && z < 52 ? -0.12 : Math.max(-0.13, this.land?.at(x, z) ?? -0.12);
  }
  ground(x, z, y) {
    let t = -30;
    if (x < -30 || x > 72 || z < -28 || z > 52) return this.outY(x, z);
    for (const f of this.floors)
      if (x > f[0] - 0.02 && x < f[2] + 0.02 && z > f[1] - 0.02 && z < f[3] + 0.02 && f[4] <= y && f[4] > t) {
        if (f[4] === -0.12 && x > 38 && x < 45.4 && z > 3 && z < 12.2) continue;
        t = f[4];
      }
    const R = this.H.extra.ramp;
    if (x > R[0] - 0.05 && x < R[2] + 0.05 && z > R[1] && z < R[3]) {
      const h = R[4] + ((R[5] - R[4]) * (z - R[1])) / (R[3] - R[1]);
      if (h <= y + 0.12 && h > t) t = h;
    }
    return t;
  }
  // The basin: tiled walls below the waterline. The steps in the corner lead out, and jumping at the edge pulls you up onto the side.
  basin(p, r, low) {
    if (p.y > low || p.y < -4 || p.x < 37.3 || p.x > 46.1 || p.z < 2.3 || p.z > 12.9) return null;
    const x = clamp(p.x, 38 + r, 45.4 - r),
      z = clamp(p.z, 3 + r, 12.2 - r),
      dx = p.x - x,
      dz = p.z - z;
    if (!dx && !dz) return null;
    p.x = x;
    p.z = z;
    const l = Math.hypot(dx, dz);
    return [dx / l, dz / l];
  }
  clampPlayer(p) {
    const n = this.basin(p, 0.26, -0.5),
      P = this.ctx.player;
    if (n && P.keys.jump && P.p === p && p.y > -1.75) {
      p.x += n[0] * 0.62;
      p.z += n[1] * 0.62;
      P.sm = p.y;
      p.y = 0;
      P.v.y = 0;
    }
  }
  bound(it) {
    const n = this.basin(it.pos, Math.min(it.half.x, it.half.z), -0.1 - it.half.y * 0.5);
    if (n) {
      const k = it.vel.x * n[0] + it.vel.z * n[1];
      if (k > 0) {
        it.vel.x -= n[0] * k * 1.4;
        it.vel.z -= n[1] * k * 1.4;
      }
    }
  }
  water(x, z, f, y = 0) {
    return x > 38 && x < 45.4 && z > 3 && z < 12.2 && y < 1 ? -0.13 : null;
  }
  surface(x, z, y) {
    if (this.water(x, z, 0, y) != null && y < -0.1) return 'water';
    const n = this.roomAt(_v.set(x, y + 0.5, z));
    if (n !== 'ext') {
      if (n === 'living' && x > 18.6 && y > 0.1 && y < 3.5) return 'wood';
      return ROOMF[n];
    }
    return y < -0.08 ? 'grass' : 'stone';
  }
  roomBox(s) {
    return s.room ? [s.room.a.toArray(), s.room.b.toArray()] : null;
  }
  // Full detail textures for the rooms within reach of the eye; every other room keeps its half size copies.
  focus(eye, dt) {
    if ((this.focusT = (this.focusT || 0) - dt) > 0) return;
    this.focusT = 0.5;
    const now = shared.time.value;
    if (!this.roomTex) {
      this.roomTex = {};
      const add = (n, g) => {
        const S = (this.roomTex[n] ||= new Set());
        g?.traverse(o => {
          for (const m of o.material ? [].concat(o.material) : [])
            for (const k of ['uCol', 'uNrm']) {
              const t = m.userData.u?.[k]?.value;
              if (t) S.add(t);
            }
        });
      };
      for (const n in this.rooms) add(n, this.rooms[n].group);
      for (const s of this.doorSides) {
        add(s.room.n, s.group);
        if (s.link) {
          add(s.link.A, s.group);
          add(s.link.B, s.group);
        }
      }
      const own = new Set(Object.values(this.rooms).map(r => r.group));
      for (const o of this.scene.children) if (!own.has(o)) add('ext', o);
    }
    const here = this.roomAt(eye),
      near = n => {
        if (n === here) return true;
        if (n === 'ext') return this.vis?.has('ext');
        const { a, b } = this.rooms[n],
          d = Math.hypot(
            Math.max(a.x - eye.x, 0, eye.x - b.x),
            Math.max(a.y - eye.y, 0, eye.y - b.y),
            Math.max(a.z - eye.z, 0, eye.z - b.z)
          );
        return d < 2.2 && this.vis?.has(n);
      };
    const want = new Set();
    for (const n in this.roomTex) {
      const r = this.rooms[n];
      if (near(n)) r.sharp = now + 25;
      if (r.sharp > now) for (const t of this.roomTex[n]) want.add(t);
    }
    sharpen(want, this);
  }
  step(dt, ctx) {
    this.focus(ctx.eye, dt);
    for (const n in this.rooms) {
      const r = this.rooms[n];
      if (Math.abs(r.lamp - r.lampT) > 0.002 || !r.set) {
        r.lamp = damp(r.lamp, r.lampT, 9, dt);
        if (Math.abs(r.lamp - r.lampT) < 0.002) {
          r.lamp = r.lampT;
          r.dirty = !!r.set;
        }
        r.set = 1;
        r.lk.value.set(this.rng.day * this.dayK, this.rng.lamp * this.lampK * r.lamp, 0);
        for (const [u, e] of r.emits) u.value.copy(e).multiplyScalar(r.lamp * (this.emitK ?? 1));
      }
    }
    for (const id in this.parts) {
      const p = this.parts[id];
      if (p.ty === 'hinge' || p.ty === 'slide') {
        if (p.open !== p.t) {
          const v = p.t - p.open,
            s = clamp(Math.abs(v) * 5 + 0.15, 0.15, 2.4) * dt;
          p.open = Math.abs(v) < s ? p.t : p.open + Math.sign(v) * s;
          p.apply();
          this.shadowDirty = true;
        }
      }
    }
    const f = this.parts.fireplace;
    if (this.uFire) this.uFire.value = damp(this.uFire.value, f.on ? 1 : 0, 3, dt);
    if (this.uTV) {
      const on = this.parts.tv.on;
      this.uTV.uOn.value = damp(this.uTV.uOn.value, on, 6, dt);
    }
    if (this.uPC) this.uPC.uOn.value = damp(this.uPC.uOn.value, this.parts.laptop.t ? 0 : 1, 6, dt);
    super.step(dt, ctx);
  }
  matAt(p) {
    return this.rooms[this.roomAt(p)];
  }
  itemMaterial(info, it) {
    const rm = this.matAt(it.pos),
      m = modelMaterial(this, info, it.m, { env: rm.env || this.env, box: rm.box.map(v => v.clone()) });
    it.mats = (it.mats || []).concat(m);
    return m;
  }
  relight(it) {
    const rm = this.matAt(it.pos);
    if (it.rm === rm && it.env === rm.env) return;
    it.env = rm.env;
    it.rm = rm;
    for (const m of it.mats || []) {
      m.envMap = rm.env || this.env;
      const u = m.userData.u;
      if (u.uB0) {
        u.uB0.value.copy(rm.a);
        u.uB1.value.copy(rm.b);
        u.uBP.value.copy(rm.c);
      }
    }
  }
  // photograph each room from its centre once, then use it for reflections
  captureProbes(only) {
    const r = shared.renderer,
      pm = shared.pmrem;
    this.cubeRT ||= new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false });
    const cube = (this.cube ||= new THREE.CubeCamera(0.05, 400, this.cubeRT)),
      en = r.shadowMap.enabled,
      pt = r.getRenderTarget();
    let one = false;
    for (const n in this.rooms) {
      const rm = this.rooms[n];
      if (n === 'ext' || (only && !only.includes(n))) continue;
      const c = this.probeAt?.[n] || rm.c;
      cube.position.copy(c);
      cube.updateMatrixWorld(true);
      this.inProbe = 1;
      r.setRenderTarget(this.cubeRT);
      const cams = cube.children;
      cube.coordinateSystem ?? 0;
      if (!one) {
        cube.coordinateSystem = r.coordinateSystem;
        cube.updateCoordinateSystem();
        one = true;
      }
      for (let i = 0; i < 6; i++) {
        const k = cams[i];
        k.updateMatrixWorld(true);
        k.matrixWorldInverse.copy(k.matrixWorld).invert();
        r.setRenderTarget(this.cubeRT, i);
        r.clear(true, true, false);
        this.beforeRender(k);
        r.render(this.scene, k);
      }
      const old = rm.rt;
      rm.rt = pm.fromCubemap(this.cubeRT.texture);
      rm.env = rm.rt.texture;
      old?.dispose();
      for (const m of rm.envMats) if (m.isMeshStandardMaterial) m.envMap = rm.env;
    }
    r.setRenderTarget(pt);
    this.inProbe = 0;
    for (const it of this.items) {
      it.rm = null;
      this.relight(it);
    }
  }
}
const nice = m =>
  m
    .replace(/_\d+$/, '')
    .replace(/_/g, ' ')
    .replace(/^modern |^painted |^mid century /, '')
    .toLowerCase();
