// Hands, propane torch, road flares, dry-powder extinguisher, carts and doors: everything the player can do to the store.
import * as THREE from 'three';
import { GB } from './world/geom.js';
import { singleInst } from './world/scene.js';
import { layerOf } from './render/textures.js';
import { DORMANT, AWAKE, GONE, STATIC } from './world/items.js';
import { CARRIED_GROUP } from './player.js';
import { clamp, lerp } from './util.js';

export const TOOLS = [
  { id: 'hands', name: 'Hands' },
  { id: 'torch', name: 'Torch' },
  { id: 'flare', name: 'Flares' },
  { id: 'ext', name: 'Extinguisher' },
];
const REACH = 2.7,
  rnd = Math.random;
const HEAVY = 38; // kg you can lift

const JET_VERT = `precision highp float; in vec3 position; in vec2 uv; uniform mat4 viewMatrix,projectionMatrix; uniform mat4 uM; uniform float uTime,uOn; out vec2 vU; out vec3 vN,vP; in vec3 normal;
void main(){ vec3 p=position; float t=uv.y; p.xy+=vec2(sin(uTime*47.+t*9.),cos(uTime*39.+t*7.))*.006*t*t; p.z*=uOn*(.93+.07*sin(uTime*61.)); vU=uv; vN=mat3(uM)*normal; vec4 w=uM*vec4(p,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const JET_FRAG = `precision highp float; in vec2 vU; in vec3 vN,vP; uniform vec3 uCam; uniform float uInner; layout(location=0) out vec4 oC;
void main(){ float f=abs(dot(normalize(vN),normalize(uCam-vP))); float t=vU.y; vec3 c=uInner>.5?vec3(.35,.75,2.6)*(1.-t*.6)*2.4:mix(vec3(.10,.22,1.1),vec3(.75,.26,.10),smoothstep(.35,1.,t))*(1.-t); float a=pow(f,1.6); oC=vec4(c*a,0.); }`;

export class Tools {
  constructor({ pipe, items, fire, parts, doors, player, audio, onNote }) {
    Object.assign(this, { pipe, items, fire, parts, doors, player, audio, note: onNote });
    this.tool = 0;
    this.flares = 8;
    this.powder = 1;
    this.held = -1;
    this.cart = -1;
    this.charge = 0;
    this.live = [];
    this.spawned = [];
    this.ignore = new Set();
    this.target = null;
    this.sway = { x: 0, y: 0 };
    this.raise = 0;
    this.holdDist = 1.25;
    this.spin = new THREE.Quaternion();
    this.buildModels();
  }

  // --- view models ---------------------------------------------------------------------------------------------
  buildModels() {
    const torch = new GB();
    torch.mat('#2f5fa8', 0.32, 0.15);
    torch.lathe(
      [
        [0, -0.15],
        [0.034, -0.15],
        [0.037, -0.14],
        [0.037, 0.03],
        [0.03, 0.05],
        [0.012, 0.062],
        [0, 0.062],
      ],
      18,
      () => [0.5, 0.5],
    );
    torch.mat('#e9e6dc', 0.4);
    torch.lathe(
      [
        [0.0375, -0.1],
        [0.0375, -0.03],
      ],
      18,
      () => [0.5, 0.5],
    );
    torch.mat('#b08a3c', 0.28, 0.9);
    torch.cyl([0, 0.06, 0], [0, 0.1, 0], 0.013, 0.013, 10);
    torch.cyl([0, 0.09, 0.012], [0, 0.1, 0.034], 0.007, 0.007, 8);
    torch.mat('#1a1b1d', 0.5);
    torch.cyl([0, 0.095, 0.03], [0, 0.102, 0.045], 0.014, 0.014, 10);
    torch.mat('#b9b2a4', 0.25, 0.95);
    torch.cyl([0, 0.1, 0], [0, 0.135, -0.05], 0.007, 0.007, 8);
    torch.cyl([0, 0.135, -0.05], [0, 0.14, -0.13], 0.011, 0.0115, 12);
    this.vTorch = this.model(torch);
    const ext = new GB();
    ext.mat('#b3131a', 0.2, 0.1);
    ext.lathe(
      [
        [0, -0.27],
        [0.068, -0.27],
        [0.075, -0.25],
        [0.075, 0.1],
        [0.06, 0.15],
        [0.025, 0.17],
        [0.025, 0.19],
        [0, 0.19],
      ],
      22,
      () => [0.5, 0.5],
    );
    ext.mat('#f1efe8', 0.4);
    ext.lathe(
      [
        [0.0757, -0.12],
        [0.0757, 0.04],
      ],
      22,
      () => [0.5, 0.5],
    );
    ext.mat('#1a1b1d', 0.4, 0.5);
    ext.box(0, 0.215, 0, 0.022, 0.025, 0.022);
    ext.box(0, 0.25, 0.03, 0.012, 0.008, 0.055, { rx: -0.2 });
    ext.box(0, 0.225, 0.03, 0.012, 0.007, 0.05);
    ext.cyl([0, 0.215, -0.02], [0, 0.215, -0.13], 0.011, 0.018, 12);
    this.vExt = this.model(ext);
    const fl = new GB();
    fl.mat('#b3131a', 0.5);
    fl.cyl([0, -0.13, 0], [0, 0.11, 0], 0.017, 0.017, 14);
    fl.mat('#f1efe8', 0.6);
    fl.cyl([0, 0.11, 0], [0, 0.13, 0], 0.0175, 0.0165, 14);
    fl.mat('#1a1b1d', 0.6);
    fl.cyl([0, -0.03, 0], [0, 0.02, 0], 0.0174, 0.0174, 14);
    this.vFlare = this.model(fl);
    this.jetM = { value: new THREE.Matrix4() };
    this.jetOn = { value: 0 };
    const cone = (r0, r1, len, inner) => {
      const g = new THREE.CylinderGeometry(r1, r0, len, 14, 6, true);
      g.translate(0, len / 2, 0);
      g.rotateX(-Math.PI / 2);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, clamp(-g.attributes.position.getZ(i) / len));
      const m = new THREE.Mesh(
        g,
        this.pipe.mat(
          JET_VERT,
          JET_FRAG,
          {},
          { uM: this.jetM, uOn: this.jetOn, uInner: { value: inner } },
          { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, premultipliedAlpha: true },
        ),
      );
      m.frustumCulled = false;
      m.renderOrder = 2200 + inner;
      m.visible = false;
      this.pipe.main.add(m);
      return m;
    };
    this.jet = [cone(0.012, 0.002, 0.2, 0), cone(0.008, 0.001, 0.07, 1)];
  }
  model(gb) {
    const g = singleInst(gb, layerOf('_plain'));
    const m = {
      arch: { name: 'viewmodel' },
      near: g,
      far: g,
      count: 1,
      sphere: new THREE.Sphere(new THREE.Vector3(), 1e4),
      box: new THREE.Box3(new THREE.Vector3(-1e3, -1e3, -1e3), new THREE.Vector3(1e3, 1e3, 1e3)),
    };
    this.pipe.addItems(m, { always: true, noShadow: true, noRefl: true });
    m.count = 0;
    return { m, A: g.getAttribute('iA'), Q: g.getAttribute('iQ') };
  }
  pose(v, on, x, y, z, rx, ry, rz) {
    v.m.count = on ? 1 : 0;
    if (!on) return;
    const cam = this.pipe.cam,
      p = (this._p ||= new THREE.Vector3()),
      q = (this._q ||= new THREE.Quaternion()),
      e = (this._e ||= new THREE.Euler());
    p.set(x, y, z).applyQuaternion(cam.quaternion).add(cam.position);
    q.setFromEuler(e.set(rx, ry, rz)).premultiply(cam.quaternion);
    v.A.setXYZ(0, p.x, p.y, p.z);
    v.Q.setXYZW(0, q.x, q.y, q.z, q.w);
    v.A.needsUpdate = v.Q.needsUpdate = true;
    v.pos = v.pos || new THREE.Vector3();
    v.pos.copy(p);
    v.quat = v.quat || new THREE.Quaternion();
    v.quat.copy(q);
  }

  // --- what am I looking at? ------------------------------------------------------------------------------------
  aim() {
    const o = this.player.eyePos,
      d = this.player.forward;
    const hit = this.items.raycast(o.x, o.y, o.z, d.x, d.y, d.z, 7, this.held);
    const door = this.doors.pick(o, d, Math.min(REACH + 0.4, hit ? hit.t : 9));
    this.target = { hit, door: door ? door.d : null, o, d };
    return this.target;
  }
  describe() {
    // text for the prompt under the crosshair
    if (this.cart >= 0) return { key: 'E', text: 'Let go of the cart' };
    if (this.held >= 0) return { key: null, text: '' };
    const t = this.target;
    if (!t) return null;
    if (t.door) return { key: 'E', text: t.door.target > 0.1 ? 'Close door' : 'Open door' };
    const h = t.hit;
    if (!h || h.i < 0 || h.t > REACH) return h && h.i >= 0 && this.items.st[h.i] !== STATIC ? { far: true, i: h.i } : null;
    const i = h.i,
      d = this.items.types[this.items.type[i]];
    if (this.items.st[i] === STATIC) return null;
    if (d.id === 'cart' || d.id === 'flatcart') return { key: 'E', text: 'Push the ' + d.name.toLowerCase(), i };
    if (d.id === 'extinguisher')
      return { key: 'E', text: this.powder < 0.98 || !this.hasExt ? 'Take extinguisher' : 'Extinguisher (yours is full)', i };
    if (this.tool === 0) {
      const m = this.items.mass(i);
      return this.items.anch[i]
        ? { text: 'Fixed in place', i }
        : m > HEAVY
          ? { text: 'Too heavy to lift: click to shove', i }
          : { key: 'Click', text: 'Pick up', i };
    }
    return { i };
  }

  select(k) {
    if (k === this.tool || k < 0 || k >= TOOLS.length) return;
    if (this.held >= 0) this.release(0);
    this.letGo();
    this.tool = k;
    this.raise = 0;
    this.charge = 0;
    this.audio.play('click', ...this.at());
  }
  at() {
    const e = this.player.eyePos,
      f = this.player.forward;
    return [e.x + f.x * 0.5, e.y - 0.2, e.z + f.z * 0.5];
  }

  // --- hands ----------------------------------------------------------------------------------------------------
  grab(i) {
    const it = this.items,
      b = it.wake(i);
    if (!b) return false;
    this.held = it.held = i;
    b.keep = true;
    b.setGravityScale(0, true);
    b.setLinearDamping(4);
    b.setAngularDamping(6);
    for (let c = 0; c < b.numColliders(); c++) b.collider(c).setCollisionGroups(CARRIED_GROUP);
    const h = it.half,
      k = i * 3;
    this.holdDist = clamp(0.75 + Math.hypot(h[k], h[k + 2]) * 1.05, 0.95, 2.1);
    const r = b.rotation();
    this.spin.set(r.x, r.y, r.z, r.w).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -this.player.yaw));
    this.audio.play('throw', ...this.at(), 0.5);
    this.ignore.add(i);
    return true;
  }
  release(speed) {
    const i = this.held;
    if (i < 0) return;
    this.held = this.items.held = -1;
    this.ignore.delete(i);
    const b = this.items.body.get(i);
    if (!b) return;
    b.keep = false;
    b.idle = 0;
    b.setGravityScale(1, true);
    b.setLinearDamping(0.04);
    b.setAngularDamping(0.25);
    for (let c = 0; c < b.numColliders(); c++) b.collider(c).setCollisionGroups(0xffffffff);
    if (speed > 0) {
      const f = this.player.forward,
        v = speed / (1 + b.mass() * 0.055);
      b.setLinvel({ x: f.x * v + this.player.vx * 0.7, y: f.y * v + 0.9 * Math.min(1, v / 6), z: f.z * v + this.player.vz * 0.7 }, true);
      b.setAngvel({ x: (rnd() - 0.5) * v * 0.5, y: (rnd() - 0.5) * v * 0.4, z: (rnd() - 0.5) * v * 0.5 }, true);
      this.audio.play('throw', ...this.at(), clamp(v / 10));
    } else b.setLinvel({ x: this.player.vx * 0.5, y: 0, z: this.player.vz * 0.5 }, true);
  }
  rotate(axis) {
    const q = new THREE.Quaternion().setFromAxisAngle(axis ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), Math.PI / 4);
    this.spin.premultiply(q);
  }

  // --- carts ----------------------------------------------------------------------------------------------------
  takeCart(i) {
    const it = this.items,
      k = i * 3;
    const riders = [];
    it.query(it.pos[k], it.pos[k + 1] + 0.35, it.pos[k + 2], 0.45, 0.6, 0.6, (j) => {
      if (j !== i && it.st[j] === DORMANT && !it.anch[j] && it.half[j * 3] < 0.4 && it.types[it.type[j]].arch !== 'cart') riders.push(j);
    });
    const b = it.wake(i);
    if (!b) return;
    b.keep = true;
    this.cart = i;
    this.ignore.add(i);
    for (const j of riders) it.wake(j);
    b.setEnabledRotations(false, true, false, true);
    for (let c = 0; c < b.numColliders(); c++) b.collider(c).setCollisionGroups(CARRIED_GROUP);
    const flat = it.types[it.type[i]].id === 'flatcart';
    this.cartGap = flat ? 1.2 : 0.92;
    this.player.speedCap = 2.9;
    this.audio.impact('metal', it.pos[k], 0.8, it.pos[k + 2], 0.3, 1.4);
  }
  letGo() {
    if (this.cart < 0) return;
    const b = this.items.body.get(this.cart);
    this.ignore.delete(this.cart);
    if (b) {
      b.keep = false;
      b.idle = 0;
      b.setEnabledRotations(true, true, true, true);
      for (let c = 0; c < b.numColliders(); c++) b.collider(c).setCollisionGroups(0xffffffff);
    }
    this.cart = -1;
    this.player.speedCap = Infinity;
  }

  // --- buttons --------------------------------------------------------------------------------------------------
  use() {
    // E
    if (this.cart >= 0) return this.letGo();
    const t = this.aim();
    if (t.door) return this.doors.toggle(t.door);
    const h = t.hit;
    if (!h || h.i < 0 || h.t > REACH) return;
    const d = this.items.types[this.items.type[h.i]];
    if (d.id === 'cart' || d.id === 'flatcart') {
      if (this.held >= 0) this.release(0);
      return this.takeCart(h.i);
    }
    if (d.id === 'extinguisher') {
      this.items.remove(h.i);
      this.powder = 1;
      this.hasExt = true;
      this.note?.('Fresh extinguisher in hand');
      this.select(3);
      this.audio.impact('metal', h.x, h.y, h.z, 0.5, 1.3);
    }
  }
  down() {
    // primary pressed
    this.pressing = true;
    if (this.tool === 0) {
      if (this.held >= 0) {
        this.charging = true;
        this.charge = 0;
        return;
      }
      const t = this.aim(),
        h = t.hit;
      if (!h || h.i < 0 || h.t > REACH || this.items.st[h.i] === STATIC || t.door) {
        if (t.door) this.doors.toggle(t.door);
        return;
      }
      const i = h.i;
      if (this.items.anch[i]) return;
      if (this.items.mass(i) > HEAVY || ['cart', 'flatcart'].includes(this.items.types[this.items.type[i]].id)) {
        const f = t.d,
          k = 90 / this.items.mass(i);
        this.items.wake(i, [f.x * k, 0.2, f.z * k]);
        return;
      }
      this.grab(i);
    } else if (this.tool === 2) {
      this.charging = true;
      this.charge = 0;
    }
  }
  up() {
    this.pressing = false;
    if (!this.charging) return;
    this.charging = false;
    if (this.tool === 0) this.release(this.charge > 0.12 ? lerp(3.2, 14, clamp((this.charge - 0.12) / 0.8)) : 0);
    else if (this.tool === 2) this.throwFlare(lerp(3, 13, clamp(this.charge / 0.8)));
    this.charge = 0;
  }
  alt() {
    if (this.held >= 0) this.release(0);
  }

  throwFlare(speed) {
    if (this.flares <= 0) {
      this.note?.('Out of flares. They recharge slowly.');
      return;
    }
    this.flares--;
    const e = this.player.eyePos,
      f = this.player.forward,
      it = this.items;
    const i = this.spawnFlare(
      e.x + f.x * 0.45 + Math.cos(this.player.yaw) * 0.16,
      e.y - 0.12 + f.y * 0.4,
      e.z + f.z * 0.45 - Math.sin(this.player.yaw) * 0.16,
    );
    if (i < 0) return;
    it.wake(
      i,
      [f.x * speed + this.player.vx * 0.7, f.y * speed + 1.1, f.z * speed + this.player.vz * 0.7],
      [rnd() * 9 - 4, rnd() * 4, rnd() * 9 - 4],
    );
    this.audio.play('whoosh', ...this.at(), 0.5);
  }
  spawnFlare(x, y, z) {
    const it = this.items;
    let i;
    if (this.spawned.length >= 24) {
      i = this.spawned.shift();
      it.remove(i);
      this.live = this.live.filter((q) => q.i !== i);
      it.revive(i, x, y, z);
    } else i = it.spawn('flare', x, y, z);
    this.spawned.push(i);
    this.live.push({ i, t: 0, life: 95 });
    return i;
  }

  // --- simulation -----------------------------------------------------------------------------------------------
  step(h) {
    // fixed step, before world.step
    const it = this.items,
      P = this.player;
    if (this.held >= 0) {
      const b = it.body.get(this.held);
      if (!b) {
        this.ignore.delete(this.held);
        this.held = it.held = -1;
      } else {
        const e = P.eyePos,
          f = P.forward,
          D = this.holdDist,
          tx = e.x + f.x * D,
          ty = Math.max(it.half[this.held * 3 + 1] * 0.6, e.y - 0.14 + f.y * D),
          tz = e.z + f.z * D;
        const p = b.translation(),
          m = b.mass(),
          max = 11 / (1 + m * 0.035),
          g = 16 / (1 + m * 0.03);
        let vx = (tx - p.x) * g,
          vy = (ty - p.y) * g,
          vz = (tz - p.z) * g;
        const s = Math.hypot(vx, vy, vz);
        if (s > max) {
          vx *= max / s;
          vy *= max / s;
          vz *= max / s;
        }
        b.setLinvel({ x: vx, y: vy, z: vz }, true);
        const q = (this._t ||= new THREE.Quaternion()).setFromAxisAngle((this._y ||= new THREE.Vector3(0, 1, 0)), P.yaw).multiply(this.spin),
          r = b.rotation(),
          c = (this._c ||= new THREE.Quaternion()).set(r.x, r.y, r.z, r.w).invert().premultiply(q);
        if (c.w < 0) c.set(-c.x, -c.y, -c.z, -c.w);
        const a = 2 * Math.acos(clamp(c.w)),
          n = Math.sqrt(Math.max(1e-9, 1 - c.w * c.w)),
          k = (a * 11) / n;
        b.setAngvel({ x: c.x * k, y: c.y * k, z: c.z * k }, true);
        this.lag = Math.hypot(tx - p.x, ty - p.y, tz - p.z) > 1.3 ? (this.lag || 0) + h : 0;
        if (this.lag > 0.7) {
          this.lag = 0;
          this.release(0);
        } // wedged behind something
      }
    }
    if (this.cart >= 0) {
      const b = it.body.get(this.cart);
      if (!b) {
        this.ignore.delete(this.cart);
        this.cart = -1;
        P.speedCap = Infinity;
      } else {
        const p = b.translation(),
          v = b.linvel(),
          r = b.rotation(),
          G = this.cartGap,
          tx = P.pos.x - Math.sin(P.yaw) * G,
          tz = P.pos.z - Math.cos(P.yaw) * G;
        let vx = (tx - p.x) * 11,
          vz = (tz - p.z) * 11;
        const s = Math.hypot(vx, vz),
          mx = 4.5;
        if (s > mx) {
          vx *= mx / s;
          vz *= mx / s;
        }
        b.setLinvel({ x: vx, y: v.y, z: vz }, true);
        let dy = P.yaw - 2 * Math.atan2(r.y, r.w);
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        b.setAngvel({ x: 0, y: clamp(dy * 9, -4, 4), z: 0 }, true);
        this.cartSpeed = Math.hypot(v.x, v.z);
        if (Math.hypot(tx - p.x, tz - p.z) > 1.3) this.letGo();
      }
    }
  }

  update(dt) {
    // per frame
    const it = this.items,
      F = this.fire,
      P = this.player,
      A = this.audio,
      cam = this.pipe.cam,
      u = this.pipe.u,
      t = this.aim();
    this.raise = Math.min(1, this.raise + dt * 4.5);
    if (this.charging) this.charge = Math.min(1, this.charge + dt * 1.25);
    this.flares = Math.min(8, this.flares + dt * 0.05);
    const T = this.pipe.u.uTime.value,
      bob = Math.sin(P.bob) * 0.006 * P.sway,
      bob2 = Math.abs(Math.cos(P.bob * 0.5)) * 0.012 * P.sway,
      drop = (1 - this.raise) ** 2 * 0.35,
      hide = this.cart >= 0;

    // torch: a real heat source at the point the jet touches
    const lit = this.tool === 1 && !hide,
      firing = lit && this.pressing;
    this.jetOn.value = lerp(this.jetOn.value, firing ? 1 : lit ? 0.32 : 0, 1 - Math.exp(-dt * 16));
    this.pose(this.vTorch, lit, 0.17 + bob, -0.2 - bob2 - drop, -0.36, 0.05, 0.14, 0);
    for (const j of this.jet) j.visible = lit && this.jetOn.value > 0.05;
    if (lit) {
      const tip = (this._tip ||= new THREE.Vector3()).set(0, 0.14, -0.132).applyQuaternion(this.vTorch.quat).add(this.vTorch.pos);
      this.jetM.value.compose(tip, this.vTorch.quat, (this._s ||= new THREE.Vector3()).setScalar(1.25));
      const k = this.jetOn.value;
      u.uTorch.value.set(tip.x, tip.y, tip.z - 0.02, 1);
      u.uTorchC.value.set(0.05, 0.08, 0.2).multiplyScalar(k * (0.9 + 0.1 * Math.sin(T * 43)));
    }
    if (firing && t.hit && t.hit.t < 2.35) {
      const h = t.hit;
      u.uTorch.value.set(h.x + h.n[0] * 0.09, h.y + h.n[1] * 0.09, h.z + h.n[2] * 0.09, 1);
      u.uTorchC.value.set(0.34, 0.24, 0.3).multiplyScalar(0.85 + 0.15 * Math.sin(T * 51));
      if (h.i >= 0) {
        F.heat(h.i, 300 * dt);
        if (it.burning[h.i]) F.I[h.i] = Math.min(3, F.I[h.i] + dt * 0.25);
        if (rnd() < dt * 14)
          this.parts.ember(h.x, h.y, h.z, h.n[0] * 1.5 + rnd() - 0.5, 0.6 + rnd() * 1.6, h.n[2] * 1.5 + rnd() - 0.5, 0.5 + rnd(), true);
      } else F.splat(h.x, h.z, 0.16, 0, dt * 0.35);
      F.touch(h.x, h.y, h.z, 0.3);
    } else if (!lit) u.uTorchC.value.setScalar(0);
    const e = this.at();
    A.sustain('torch', firing, ...e, 0.34);

    // flares in the world
    this.pose(
      this.vFlare,
      this.tool === 2 && this.flares >= 1 && !hide,
      0.19 + bob,
      -0.17 - bob2 - drop + this.charge * 0.05,
      -0.38 + this.charge * 0.12,
      -0.55 - this.charge * 0.7,
      0.2,
      -0.12,
    );
    F.burners.length = 0;
    for (let q = this.live.length - 1; q >= 0; q--) {
      const f = this.live[q];
      f.t += dt;
      const k = f.i * 3;
      if (f.t > f.life || it.st[f.i] === GONE || it.wet[f.i] > 0.4) {
        this.live.splice(q, 1);
        if (it.st[f.i] !== GONE) {
          it.char[f.i] = 0.9;
          it.writeState(f.i);
        }
        continue;
      }
      const r = f.i * 4,
        X = it.rot[r],
        Y = it.rot[r + 1],
        Z = it.rot[r + 2],
        Wq = it.rot[r + 3],
        L = it.half[k + 1],
        ax = 2 * (X * Y - Wq * Z) * L,
        ay = (1 - 2 * (X * X + Z * Z)) * L,
        az = 2 * (Y * Z + Wq * X) * L,
        x = it.pos[k] + ax,
        y = it.pos[k + 1] + ay,
        z = it.pos[k + 2] + az;
      const I = Math.min(1, f.t * 3) * Math.min(1, (f.life - f.t) / 6);
      F.burners.push({ x, y, z, I });
      F.touch(x, y, z, 0.35);
      it.query(x, y + 0.12, z, 0.16, 0.22, 0.16, (j) => {
        if (j !== f.i) F.heat(j, 95 * I * dt);
      });
      if (rnd() < dt * 16) {
        const s = 1.6;
        this.parts.ember(x, y, z, ax * 5 + (rnd() - 0.5) * s, ay * 4 + 0.7 + rnd() * 1.4, az * 5 + (rnd() - 0.5) * s, 0.4 + rnd() * 0.8, true);
      }
      if (rnd() < dt * 2.2) this.parts.puff(x, y + 0.15, z, 0, 0.8, 0, 0.12, 0.25, 2.2, 0.3, 0.75, 0.6);
    }

    // extinguisher: monoammonium phosphate powder, about 22 s of discharge
    const spray = this.tool === 3 && this.pressing && this.powder > 0 && !hide;
    this.pose(this.vExt, this.tool === 3 && !hide, 0.2 + bob + (spray ? (rnd() - 0.5) * 0.003 : 0), -0.3 - bob2 - drop, -0.42, 0.12, 0.06, 0);
    if (spray) {
      this.powder = Math.max(0, this.powder - dt / 22);
      if (this.powder === 0) this.note?.('Extinguisher empty. Take another from a red-marked column.');
      const n = (this._n ||= new THREE.Vector3());
      n.set(0, 0.215, -0.14).applyQuaternion(this.vExt.quat).add(this.vExt.pos);
      const d = t.d;
      for (let q = 0, c = Math.ceil(dt * 62); q < c; q++) {
        const s = 6.5 + rnd() * 3;
        this.parts.puff(
          n.x,
          n.y,
          n.z,
          d.x * s + (rnd() - 0.5) * 1.3,
          d.y * s + (rnd() - 0.5) * 1.1,
          d.z * s + (rnd() - 0.5) * 1.3,
          0.1,
          1.0,
          1.0 + rnd() * 1.2,
          0.62,
          1,
          0,
        );
      }
      const R = t.hit && t.hit.t < 5.2 ? t.hit : null,
        D = R ? R.t : 5.2;
      const px = t.o.x + d.x * D,
        py = t.o.y + d.y * D,
        pz = t.o.z + d.z * D;
      F.douse(px, py, pz, 0.45 + D * 0.11, dt * 2.6, 'powder');
      if (D > 2) F.douse(t.o.x + d.x * D * 0.6, t.o.y + d.y * D * 0.6, t.o.z + d.z * D * 0.6, 0.4, dt * 1.4, 'powder');
      F.emit(px, py, pz, 0, 0, 0.6 * dt * 15);
    }
    A.sustain('ext', spray, ...e, 0.42);
    const cb = this.cart >= 0 && it.pos;
    A.sustain(
      'cart',
      !!cb && this.cartSpeed > 0.25,
      cb ? it.pos[this.cart * 3] : 0,
      0.3,
      cb ? it.pos[this.cart * 3 + 2] : 0,
      clamp((this.cartSpeed || 0) / 3) * 0.5,
    );
    if (this.held >= 0 && it.burning[this.held]) {
      P.heat = Math.min(1, P.heat + dt * 0.14);
    }
    void AWAKE;
    void cam;
  }
}
