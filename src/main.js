// The House of Infinite Universes: boot, streaming of universes, input, interaction and the frame loop.
import { THREE, shared, V3, clamp, damp, loading, transfer, prefetch, streamTextures, textureBytes } from './engine/core.js';
import { View } from './engine/view.js';
import { Player } from './engine/player.js';
import { Audio } from './engine/audio.js';
import { UI } from './engine/ui.js';
import { Door } from './engine/world.js';
const Q = new URLSearchParams(location.search),
  canvas = document.getElementById('view');
export const UNIVERSES = {
  rainforest: 'The rainforest',
  garden: 'The flower garden',
  space: 'Orbit',
  ocean: 'The underwater house',
  desert: 'The desert',
  inverted: 'The inverted world',
  beach: 'The beach',
  snow: 'The mountains',
  city: 'The endless city',
};
const MODULE = { garden: 'flowers' };
const E = V3(),
  D = V3(),
  UPV = V3(),
  _a = V3();
class Game {
  constructor() {
    this.view = new View(canvas);
    this.cam = new THREE.PerspectiveCamera(68, 1, 0.06, 1200);
    this.player = new Player(this.cam);
    this.audio = new Audio();
    this.doors = new Map();
    this.worlds = {};
    this.loadingW = {};
    this.used = {};
    this.visited = new Set();
    this.held = null;
    this.drag = null;
    this.time = 0;
    this.paused = true;
    this.auto = { t: 0, n: 0 };
    this.ctx = this;
    this.maxWorlds = +(Q.get('worlds') || (navigator.deviceMemory && navigator.deviceMemory < 8 ? 1 : 2));
  }
  async boot() {
    this.ui = new UI(this);
    this.resize();
    addEventListener('resize', () => this.resize());
    this.input();
    this.ui.progress('Unlocking the house', 0);
    prefetch('house').catch(() => {});
    canvas.addEventListener('webglcontextlost', () => setTimeout(() => location.reload(), 400)); // textures are not kept in memory once uploaded, so start again
    const t = setInterval(() => {
      const decoded = loading.done / (loading.done + loading.n + (this.worlds.house ? 0 : 40));
      this.ui.progress(null, transfer.need ? (0.75 * transfer.got) / transfer.need + 0.25 * decoded : decoded);
    }, 120);
    const { create } = await import('./worlds/house.js');
    const h = (this.worlds.house = await create(this));
    h.last = 1e12;
    this.player.spawn(h, 15, 0, 5.1, 0);
    this.player.yaw = Math.PI;
    await this.warm(h);
    {
      const q = Q.get('probes');
      if (q !== '0') h.captureProbes(q ? q.split(',') : null);
    }
    this.ui.progress('Ready', 1);
    clearInterval(t);
    this.view.snap = true;
    this.ready = true;
    this.ui.ready();
    if (Q.has('test')) {
      this.manual = true;
      this.paused = false;
      this.ui.hide();
    } else this.loop();
    window.HIU = this;
    window.dispatchEvent(new Event('hiu-ready'));
  }
  resize() {
    const w = innerWidth,
      h = innerHeight;
    this.cam.aspect = w / h;
    this.cam.fov = w / h < 1 ? 82 : 66;
    this.cam.updateProjectionMatrix();
    this.view.resize(w, h);
  }
  async warm(w) {
    try {
      await this.view.r.compileAsync(w.scene, this.cam);
    } catch (e) {
      console.warn(e);
    }
    const seen = new Set();
    let n = 0;
    for (const o of [...w.scene.children]) {
      const list = [];
      o.traverse(c => {
        if (c.material) list.push(c.material);
      });
      for (const m of list) {
        const U = m.userData?.u || m.uniforms;
        if (!U) continue;
        for (const k in U) {
          const t = U[k]?.value;
          if (t?.isTexture && t.image && !t.isRenderTargetTexture && !seen.has(t)) {
            seen.add(t);
            this.view.r.initTexture(t);
            if (++n % 6 === 0 && this.ready && !this.manual) await new Promise(r => setTimeout(r, 12));
          }
        }
      }
    }
  }
  textureBytes() {
    return textureBytes();
  }
  // ---- universes come and go around the player
  load(name) {
    if (this.worlds[name]?.ready) return Promise.resolve(this.worlds[name]);
    return (this.loadingW[name] ||= (async () => {
      const t0 = performance.now();
      try {
        this.evict(name);
        prefetch(name).catch(() => {});
        const m = await import(`./worlds/${MODULE[name] || name}.js`);
        const w = await m.create(this);
        w.ready = false;
        w.uname = name;
        await w.waitTextures();
        await this.warm(w);
        if (w.envAt) w.captureEnv(w.envAt, w.envRes);
        w.ready = true;
        w.last = this.time;
        this.worlds[name] = w;
        w.loadMs = performance.now() - t0;
        return w;
      } catch (e) {
        console.error('universe failed', name, e);
        throw e;
      } finally {
        delete this.loadingW[name];
      }
    })());
  }
  evict(keep) {
    const l = Object.entries(this.worlds)
      .filter(([n, w]) => n !== 'house' && n !== keep && w !== this.player.world && w.ready && ![...w.portals].some(s => s.open > 0))
      .sort((a, b) => a[1].last - b[1].last);
    while (l.length >= this.maxWorlds) {
      const [n, w] = l.shift();
      for (const it of [...w.items]) {
        it.leave();
      }
      w.dispose();
      w.scene.clear();
      delete this.worlds[n];
    }
  }
  stream() {
    // begin building a universe while its door is merely nearby
    const p = this.player;
    if (this.noStream) return;
    let best = null,
      bd = 11;
    if (p.world === this.worlds.house) {
      for (const d of this.doors.values())
        if (d.spec.portal) {
          const s = d.sides.house;
          if (!s) continue;
          _a.setFromMatrixPosition(s.mat);
          const dy = Math.abs(_a.y - p.p.y);
          const k = _a.distanceTo(p.p) + (dy > 1.5 ? 12 : 0);
          if (k < bd) {
            bd = k;
            best = d.spec.portal;
          }
        }
    }
    if (best && !this.worlds[best] && !Object.keys(this.loadingW).length) this.load(best).catch(() => {});
  }
  openDoor(d, v) {
    const go = () => {
      const was = d.open;
      d.toggle(v);
      const s = d.sides[this.player.world.name] || Object.values(d.sides)[0],
        p = _a.setFromMatrixPosition(s.mat).clone();
      p.y += 1;
      this.audio.play(d.rate ? 'airlock' : 'latch', p);
      if (d.target && !d.rate) setTimeout(() => this.audio.play('creak', p), 160);
      d.near = p;
      if (was === 0 && d.target) d.sounded = 0;
    };
    if (d.spec.portal && !this.worlds[d.spec.portal]?.ready) {
      if (d.waiting) return;
      d.waiting = true;
      this.load(d.spec.portal).then(
        () => {
          d.waiting = false;
          go();
        },
        () => {
          d.waiting = false;
          this.ui.say('The door will not move.');
        }
      );
    } else go();
  }
  hooks = {
    step: (k, depth, foot) => {
      const p = this.player,
        w = p.world;
      let s = p.onCol && w.objectSurface ? w.objectSurface(p.p.x, p.p.y, p.p.z, p.frame) : null;
      s ||= depth > 0.08 ? 'water' : w.surface(p.p.x, p.p.z, p.p.y, p.frame);
      this.audio.step(s, k, foot);
      w.footprint?.(p, foot);
    },
    sound: n => this.audio.play(n),
    land: k => {
      this.audio.step(this.player.world.surface(this.player.p.x, this.player.p.z, this.player.p.y, this.player.frame), k, 1);
    },
    knock: (it, k) => {
      if ((it.kt || 0) < this.time) {
        it.kt = this.time + 0.12;
        this.audio.play('knock', it.pos, it.world, clamp(k / 4, 0.15, 1));
      }
    },
    cross: (s, o) => this.crossed(s, o),
  };
  async crossed(s, o) {
    const w = o.world;
    this.view.crossed(s.world, w);
    this.last = s.world;
    w.last = this.time;
    const n = Object.entries(this.worlds).find(e => e[1] === w)?.[0];
    if (n !== 'house' && !this.visited.has(n)) {
      this.visited.add(n);
      this.ui.discover(n);
    }
    w.enter?.(this.player);
    if (this.held) {
      const it = this.held,
        dist = it.dist;
      it.leave();
      await it.init(w);
      it.held = true;
      this.held = it;
    }
    if (this.drag) this.drag = null;
  }
  // ---- picking and using things
  target() {
    const p = this.player;
    if (p.vehicle) {
      this.aim = null;
      return { label: p.vehicle.exitLabel || 'Get out', use: () => p.vehicle.exit(p) };
    }
    p.eyeWorld(E);
    E.setFromMatrixPosition(this.cam.matrixWorld);
    D.set(0, 0, -1).transformDirection(this.cam.matrixWorld);
    let best = null,
      bt = 2.6;
    const w = p.world;
    for (const i of w.inter) {
      if (i.off) continue;
      const t = i.hit(E, D);
      if (t < (i.reach || 2.5) && t < bt) {
        bt = t;
        best = i;
      }
    }
    for (const it of w.items)
      if (it !== this.held) {
        const t = it.hit(E, D);
        if (t < 2.5 && t < bt + 0.1) {
          bt = t;
          best = { type: 'item', it, label: () => 'Pick up ' + (it.label || 'object').toLowerCase() };
        }
      }
    if (best && best.type !== 'item') {
      const t = w.col.ray(E, D, bt);
      if (t < bt - 0.35 && !best.through) best = null;
    }
    return best;
  }
  use() {
    const p = this.player;
    if (this.drag) {
      this.drag = null;
      this.audio.play('knock', p.p);
      return;
    }
    if (this.held) {
      this.drop(1.2);
      return;
    }
    const t = this.aim;
    if (p.vehicle) {
      p.vehicle.exit(p);
      return;
    }
    if (!t) return;
    if (t.type === 'door') this.openDoor(t.door);
    else if (t.type === 'item') this.pick(t.it);
    else if (t.type === 'move') {
      this.drag = t.f;
      this.audio.play('pick', t.f.pos);
    } else t.use(this);
  }
  pick(it) {
    it.held = true;
    it.sleep = true;
    this.held = it;
    it.vel.set(0, 0, 0);
    it.w.set(0, 0, 0);
    it.dist = clamp(0.35 + Math.max(it.half.x, it.half.z, it.half.y) * 1.8, 0.5, 1.1);
    this.audio.play(it.sound || 'pick', it.pos);
    it.onPick?.(this);
    it.spin = 0;
  }
  drop(v) {
    const it = this.held;
    if (!it) return;
    it.held = false;
    it.sleep = false;
    it.still = 0;
    D.set(0, 0, -1).transformDirection(this.cam.matrixWorld);
    it.vel.copy(D).multiplyScalar(v);
    it.vel.y += v > 3 ? 1.2 : 0;
    if (v > 3) it.w.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
    it.vel.add(_a.set(this.player.v.x, 0, this.player.v.z));
    this.held = null;
  }
  hold(dt) {
    const it = this.held;
    if (!it) return;
    E.setFromMatrixPosition(this.cam.matrixWorld);
    D.set(0.13, -0.13 - it.half.y * 0.3, -1)
      .normalize()
      .transformDirection(this.cam.matrixWorld);
    const fr = this.player.frame,
      fi = fr ? this.player.F().clone().invert() : null,
      max =
        (fr
          ? this.player.col().ray(E.clone().applyMatrix4(fi), D.clone().transformDirection(fi), it.dist + 0.25)
          : this.player.world.col.ray(E, D, it.dist + 0.25)) - 0.18;
    _a.copy(E).addScaledVector(D, clamp(max, 0.28, it.dist));
    it.pos.lerp(_a, 1 - Math.exp(-dt * 16));
    if (it.pos.distanceTo(_a) > 1.5) it.pos.copy(_a);
    it.spin += (this.inspect || 0) * dt * 2;
    const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), this.player.yaw + it.spin);
    if (fr) q.premultiply(new THREE.Quaternion().setFromRotationMatrix(this.player.F()));
    it.q.slerp(q, 1 - Math.exp(-dt * 10));
    it.sync();
    it.world.relight?.(it);
  }
  input() {
    const k = this.player.keys,
      map = {
        KeyW: 'fwd',
        ArrowUp: 'fwd',
        KeyS: 'back',
        ArrowDown: 'back',
        KeyA: 'left',
        ArrowLeft: 'left',
        KeyD: 'right',
        ArrowRight: 'right',
        ShiftLeft: 'run',
        ShiftRight: 'run',
        Space: 'jump',
        KeyC: 'crouch',
        ControlLeft: 'crouch',
      };
    addEventListener('keydown', e => {
      if (this.paused || e.metaKey) return;
      if (map[e.code]) {
        k[map[e.code]] = true;
        e.preventDefault();
      }
      if (e.repeat) return;
      if (e.code === 'KeyE' || e.code === 'Enter') this.use();
      if (e.code === 'KeyF' && this.held) this.drop(7.5);
      if (e.code === 'KeyF' && !this.held) this.player.world.torch?.();
      if (e.code === 'KeyR') this.inspect = 1;
      if (e.code === 'KeyM' || e.code === 'Tab') {
        e.preventDefault();
        this.ui.menu(true, 'map');
      }
      if (e.code === 'Escape') this.ui.menu(true);
      if (e.code === 'KeyP') this.ui.stats();
      this.player.world.key?.(e.code, this);
    });
    addEventListener('keyup', e => {
      if (map[e.code]) k[map[e.code]] = false;
      if (e.code === 'KeyR') this.inspect = 0;
    });
    addEventListener('blur', () => {
      for (const n in k) k[n] = false;
    });
    const S = () => 0.0021 * (this.ui.sens || 1);
    let drag = null;
    canvas.addEventListener('mousedown', e => {
      if (this.paused) return;
      if (document.pointerLockElement !== canvas) {
        drag = { x: e.clientX, y: e.clientY, m: 0 };
        this.lock();
        return;
      }
      if (e.button === 0) this.held ? this.drop(7.5) : this.use();
      if (e.button === 2 && this.held) this.drop(1);
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => {
      if (this.paused) return;
      if (document.pointerLockElement === canvas) {
        if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) this.player.look(e.movementX * S(), e.movementY * S());
      } else if (drag) {
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y;
        drag.x = e.clientX;
        drag.y = e.clientY;
        drag.m += Math.abs(dx) + Math.abs(dy);
        this.player.look(-dx * S() * 1.6, -dy * S() * 1.6);
      }
    });
    addEventListener('mouseup', () => {
      if (drag && drag.m < 5 && document.pointerLockElement !== canvas) this.use();
      drag = null;
    });
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === canvas) this.locked = true;
      else if (this.locked) {
        this.locked = false;
        if (!this.paused) this.ui.menu(true);
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !this.paused && !this.manual) this.ui.menu(true);
    });
    // touch: left half walks, right half looks, tap uses
    const T = {};
    canvas.addEventListener(
      'touchstart',
      e => {
        for (const t of e.changedTouches)
          T[t.identifier] = {
            x: t.clientX,
            y: t.clientY,
            x0: t.clientX,
            y0: t.clientY,
            l: t.clientX < innerWidth * 0.4,
            t: performance.now(),
            m: 0,
          };
        e.preventDefault();
      },
      { passive: false }
    );
    canvas.addEventListener(
      'touchmove',
      e => {
        for (const t of e.changedTouches) {
          const q = T[t.identifier];
          if (!q) continue;
          const dx = t.clientX - q.x,
            dy = t.clientY - q.y;
          q.m += Math.abs(dx) + Math.abs(dy);
          if (q.l) {
            k.ax = clamp((t.clientX - q.x0) / 55, -1, 1);
            k.az = clamp((t.clientY - q.y0) / 55, -1, 1);
            k.run = Math.hypot(k.ax, k.az) > 1.2;
          } else this.player.look(dx * 0.005, dy * 0.005);
          q.x = t.clientX;
          q.y = t.clientY;
        }
        e.preventDefault();
      },
      { passive: false }
    );
    const end = e => {
      for (const t of e.changedTouches) {
        const q = T[t.identifier];
        if (q?.l) k.ax = k.az = 0;
        if (q && q.m < 10 && performance.now() - q.t < 300) this.use();
        delete T[t.identifier];
      }
    };
    canvas.addEventListener('touchend', end);
    canvas.addEventListener('touchcancel', end);
  }
  lock() {
    try {
      const p = canvas.requestPointerLock?.({ unadjustedMovement: false });
      p?.catch?.(() => {});
    } catch {}
  }
  play() {
    this.audio.start();
    this.paused = false;
    this.ui.hide();
    this.lock();
    this.lt = performance.now();
    if (!this.started) {
      this.started = true;
    }
  }
  travel(name) {
    // house directory: walk straight to a door instead of searching for it
    const p = this.player,
      h = this.worlds.house;
    this.held && this.drop(0.1);
    this.drag = null;
    const d = this.doors.get(name);
    if (d) {
      const s = d.sides.house,
        q = V3(0, 0, d.spec.w > 3 ? 2.1 : 1.7).applyMatrix4(s.mat);
      p.spawn(h, q.x, h.ground(q.x, q.z, q.y + 0.3), q.z, 0);
      p.yaw = d.spec.ry;
    } else p.spawn(h, 15, 0, 5.1, Math.PI);
    this.stream();
    this.play();
  }
  // ---- one frame
  tick(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    streamTextures();
    shared.time.value += dt;
    shared.dt.value = dt;
    const p = this.player;
    p.update(dt, this.hooks);
    const w = p.world;
    if (this.drag) {
      const v = w.drag?.(this.drag, p, dt) || 0;
      if (v > 0.2 && (this.scr || 0) < this.time) {
        this.scr = this.time + 0.22;
        this.audio.burst &&
          this.audio.ctx &&
          this.audio.burst(this.audio.at(this.drag.pos), this.audio.pink, 'bandpass', 420 + Math.random() * 200, 2, 0.16, 0.04, 0.22);
      }
    }
    for (const d of this.doors.values()) if (d.update(dt) && d.open === 0 && d.near) this.audio.play('doorclose', d.near);
    const live = Object.values(this.worlds).filter(
      x => x.ready && (x === w || x.seen || (x === this.worlds.house && x.items.some(i => !i.sleep)))
    );
    const eyes = new Map();
    E.setFromMatrixPosition(this.cam.matrixWorld);
    D.set(0, 0, -1).transformDirection(this.cam.matrixWorld);
    eyes.set(w, E.clone());
    w.viewDir = (w.viewDir || V3()).copy(D);
    for (const s of w.portals)
      if (s.open > 0 && s.other?.world?.ready) {
        const o = s.other.world;
        if (!live.includes(o)) live.push(o);
        if (!eyes.has(o)) {
          const c = V3().setFromMatrixPosition(s.other.mat);
          eyes.set(o, c);
          o.viewDir = (o.viewDir || V3()).copy(D).transformDirection(s.inv).transformDirection(s.other.mat);
        }
      }
    for (const x of live) {
      x.eyeP = eyes.get(x);
      x.player = x === w ? p.p : null;
      x.step(dt, { eye: eyes.get(x), player: p, game: this, here: x === w });
      for (const it of x.items) it.step(dt, this.hooks);
      x.seen = false;
    }
    this.hold(dt);
    this.aim = this.drag ? { label: () => 'Let go' } : this.held ? { label: () => this.held.label || '', held: 1 } : this.target();
    this.ui.prompt(this.aim);
    if ((this.st = (this.st || 0) - dt) < 0) {
      this.st = 0.4;
      this.stream();
    }
    this.cam.near = w.near;
    this.cam.far = w.far;
    this.cam.updateProjectionMatrix();
    this.hear(dt, w);
    this.view.render(w, this.cam, dt, eyes, live);
  }
  hear(dt, w) {
    if (!this.audio.ctx) return;
    for (const x of Object.values(this.worlds))
      if (x.loops)
        for (const l of x.loops) {
          const on = x === w && l.on !== false && _a.set(...l.p).distanceTo(E) < (l.r || 45);
          if (on !== !!l.live) {
            l.live = on;
            const r = this.audio.loop(x.name + l.id, on ? l.type : null, _a.set(...l.p), x, l.vol ?? 1);
            l.node = r;
          }
        }
    const L = [];
    const inn = w === this.worlds.house && w.roomAt ? w.roomAt(E) !== 'ext' : true,
      nm = x => (x === this.worlds.house ? 'house' : x.aud.bed || x.name);
    if (w === this.worlds.house) {
      L.push(['house', inn ? 1 : 0.2, 20000, 0]);
      let g = inn ? 0.05 : 1;
      for (const id of ['d_terr', 'd_balA', 'd_balB', 'd_balC', 'd_poolout', 'd_kitout']) {
        const d = this.doors.get(id);
        if (d?.open > 0.05) {
          const k = _a.set(...d.spec.pos).distanceTo(E);
          g = Math.max(g, d.open / (1 + k * 0.5));
        }
      }
      L.push(['garden', g, inn ? 900 + g * 9000 : 20000, 0]);
    } else L.push([nm(w), w.aud.level?.(E) ?? 1, w.aud.cut?.(E) ?? 20000, 0]);
    for (const s of w.portals) {
      const o = s.other?.world;
      if (!o?.ready) continue;
      _a.setFromMatrixPosition(s.mat);
      _a.y += 1;
      const d = _a.distanceTo(E);
      if (d > 26) continue;
      const op = clamp(s.open * 1.6, 0, 1),
        v = (0.05 + 0.95 * op) / (1 + d * 0.38);
      _a.sub(E).normalize();
      const right = UPV.set(1, 0, 0).transformDirection(this.cam.matrixWorld);
      L.push([
        nm(o),
        v * (o.aud.level?.(V3().setFromMatrixPosition(s.other.mat)) ?? 1),
        260 + (op * 9000) / (1 + d * 0.12),
        clamp(_a.dot(right), -1, 1) * 0.8 * Math.min(1, d / 1.2),
      ]);
    }
    UPV.set(0, 1, 0).transformDirection(this.cam.matrixWorld);
    this.audio.update(dt, E, D, UPV, w, L, w.aud.room?.(E) || (inn ? [1.1, 0.28] : [0.8, 0.05]));
  }
  loop() {
    this.lt = performance.now();
    let acc = 0,
      n = 0,
      slow = 0;
    const f = t => {
      requestAnimationFrame(f);
      const ms = t - this.lt;
      if (ms < 4) return;
      this.lt = t;
      if (this.paused && this.started) {
        return;
      }
      this.tick(clamp(ms / 1000, 0.001, 0.05));
      if (!this.started) {
        this.idle(ms / 1000);
        return;
      } // hold a steady frame rate by trading resolution
      if (ms < 120) {
        acc += ms;
        n++;
      }
      if (n >= 40) {
        const a = acc / n;
        acc = n = 0;
        this.fps = 1000 / a;
        const V = this.view;
        if (this.ui.autoRes !== false) {
          const T = this.ui.target || 17.6;
          let s = V.scale;
          if (a > T * 1.18) {
            slow++;
            if (slow > 0) s = Math.max(0.5, s * clamp(T / a, 0.8, 0.95));
          } else if (a < T * 1.03) {
            slow = 0;
            s = Math.min(1, s * 1.04);
          }
          if (Math.abs(s - V.scale) > 0.015) {
            V.scale = s;
            V.resize(innerWidth, innerHeight);
          }
        }
      }
    };
    requestAnimationFrame(f);
  }
  idle(dt) {
    this.it = (this.it || 0) + dt;
    this.player.yaw = Math.PI + Math.sin(this.it * 0.1) * 0.35;
    this.player.place();
  }
}
new Game().boot().catch(e => {
  console.error(e);
  document.getElementById('status').textContent = 'The house could not be opened: ' + e.message;
});
