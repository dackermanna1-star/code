// Level viewer used by the visual checks: renders fixed cameras on demand through window.__view.
import * as THREE from 'three';
import * as A from '../core/assets.js';
import { LevelView } from '../world/level.js';
import { Pipeline, EnvProbes } from '../render/pipeline.js';
import { U } from '../render/materials.js';
const cv = document.getElementById('view'),
  r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
r.autoClear = false;
r.outputColorSpace = THREE.LinearSRGBColorSpace;
r.toneMapping = THREE.NoToneMapping;
r.setPixelRatio(1);
r.info.autoReset = false;
r.debug.onShaderError = (gl, p, vs, fs) => {
  const log = (s, n) => {
    const e = gl.getShaderInfoLog(s);
    if (e) {
      const L = gl.getShaderSource(s).split('\n');
      console.error(
        n +
          e
            .split('\n')
            .slice(0, 6)
            .map(x => {
              const m = x.match(/0:(\d+)/);
              return x + (m ? '\n   > ' + L[m[1] - 1]?.slice(0, 400) : '');
            })
            .join('\n'),
      );
    }
  };
  log(vs, 'VS ');
  log(fs, 'FS ');
};
const scene = new THREE.Scene(),
  trans = new THREE.Scene(),
  shadow = new THREE.Scene();
for (const s of [scene, trans, shadow]) s.matrixWorldAutoUpdate = false;
await A.initAssets();
A.initTextures(r);
const lv = new LevelView(r, scene, shadow),
  pl = new Pipeline(r);
await lv.load();
if (!location.search.includes('notex')) await Promise.all(lv.texJobs);
const noise = new Uint8Array(256 * 256 * 4);
{
  const R = Array.from({ length: 65536 * 4 }, () => Math.random());
  for (let c = 0; c < 4; c++) {
    const o = new Float32Array(65536);
    let amp = 1,
      tot = 0;
    for (let f = 4; f <= 128; f *= 2) {
      for (let y = 0; y < 256; y++)
        for (let x = 0; x < 256; x++) {
          const u = (x / 256) * f,
            v = (y / 256) * f,
            i = Math.floor(u),
            j = Math.floor(v),
            a = u - i,
            b = v - j,
            s = a * a * (3 - 2 * a),
            t = b * b * (3 - 2 * b),
            g = (p, q) => R[((q % f) * f + (p % f)) * 4 + c + f * 17];
          o[y * 256 + x] += amp * ((g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t);
        }
      tot += amp;
      amp *= 0.55;
    }
    for (let i = 0; i < 65536; i++) noise[i * 4 + c] = (o[i] / tot) * 255;
  }
}
const nt = new THREE.DataTexture(noise, 256, 256);
nt.wrapS = nt.wrapT = THREE.RepeatWrapping;
nt.generateMipmaps = true;
nt.minFilter = THREE.LinearMipmapLinearFilter;
nt.magFilter = THREE.LinearFilter;
nt.needsUpdate = true;
U.tNoise.value = nt;
const cam = new THREE.PerspectiveCamera(62, 1, 0.08, 90),
  fr = new THREE.Frustum(),
  pm = new THREE.Matrix4();
const env = new EnvProbes(r, lv.rooms.length);
const all = { intersectsBox: () => true, planes: Array.from({ length: 6 }, () => ({ normal: { x: 0, y: 0, z: 0 }, constant: 1e9 })) };
window.__view = {
  lv,
  pl,
  U,
  r,
  cam,
  light(o) {
    Object.assign(lv.gain, o.gain || {});
    if (o.sky) lv.skyCol = o.sky;
    if (o.sun) lv.sunCol = o.sun;
    lv.compositeProbes();
    lv.compositeLM(pl.quad);
    lv.updateEmissive();
    U.uSunCol.value.set(...(o.sunDirect || [0, 0, 0]));
    U.uSunDir.value.set(-0.32, 0.8, 0.5).normalize();
    pl.sunDirty = true;
  },
  env(ids) {
    const L = ids || lv.rooms.map((_, i) => i);
    L.forEach((i, k) => {
      const p = lv.envPos(lv.rooms[i], i);
      lv.cull({ x: p[0], y: p[1], z: p[2] }, all, { lodK: 0.3 });
      env.capture(i, p, scene, pl, k === L.length - 1);
    });
    U.uEnvOn.value = 1;
  },
  shot(o) {
    const w = o.w || 960,
      h = o.h || 540;
    r.setSize(w, h, false);
    pl.resize(w, h);
    pl.reset = true;
    cam.aspect = w / h;
    cam.fov = o.fov || 62;
    cam.position.set(...o.p);
    cam.lookAt(...o.t);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    lv.cull(cam.position, fr);
    if (o.fl) {
      U.uFlOn.value = 1;
      U.uFlPos.value.set(o.p[0] + 0.3, o.p[1] - 0.25, o.p[2]);
      U.uFlDir.value.set(o.t[0] - o.p[0], o.t[1] - o.p[1], o.t[2] - o.p[2]).normalize();
      U.uFlCol.value.set(o.fl, o.fl * 0.94, o.fl * 0.82);
    } else U.uFlOn.value = 0;
    r.info.reset();
    for (let i = 0; i < (o.n || 6); i++) {
      pl.render({
        scene,
        trans,
        shadow,
        cam,
        time: 1 + i * 0.016,
        dt: 0.5,
        density: o.d,
        clear: o.clear,
        sunOn: U.uSunCol.value.x > 0,
        sunStatic: fn => {
          lv.cull({ x: 0, y: 7, z: 0 }, all, { rooms: new Set(lv.rooms.map((_, i) => i)) });
          fn();
          lv.cull(cam.position, fr);
        },
      });
    }
    return { calls: r.info.render.calls / (o.n || 6), tris: r.info.render.triangles / (o.n || 6), room: lv.rooms[lv.camRoom].id };
  },
};
// ── character checks
import { ClipLib, MotionDB } from '../anim/clips.js';
import { Animator } from '../anim/animator.js';
import { CharLib, CharMesh } from '../chars/charmesh.js';
window.__view.chars = async list => {
  const V = window.__view;
  if (!V.clips) {
    V.clips = new ClipLib();
    await V.clips.load();
    V.cl = new CharLib();
  }
  const t0 = performance.now();
  const need = [...new Set(list.map(l => l.id))].filter(i => !V.cl.models[i]);
  await V.cl.load(need);
  V.db ||= {};
  const out = [];
  for (const m of V.cm || []) m.m.dispose();
  V.cm = [];
  for (const l of list) {
    const db = (V.db[l.g] ||= new MotionDB(V.clips, V.clips.groups[l.g], l.w || {}));
    const a = new Animator(V.clips, db),
      m = new CharMesh(V.cl, l.id, scene, shadow);
    let x = l.x,
      z = l.z,
      yaw = l.yaw || 0;
    const N = Math.round((l.T ?? 2) * 60);
    let dist = 0;
    const tr = new Float32Array(12);
    if (l.act) {
      a.play(l.act, { from: l.f || 0, to: (l.f || 0) + 1, hold: 1, hl: 0.001 });
      a.update(1 / 60, null);
      a.update(1 / 60, null);
    } else
      for (let i = 0; i < N; i++) {
        const v = l.v || [0, 0];
        [0.333, 0.667, 1].forEach((t, k) => {
          tr[k * 2] = v[0] * t;
          tr[k * 2 + 1] = v[1] * t;
          tr[6 + k * 2] = 0;
          tr[7 + k * 2] = 1;
        });
        a.update(1 / 60, tr);
        dist += Math.hypot(a.rm[0], a.rm[1]);
      }
    m.rig.fkBody(a.pos, a.rot, x, l.y || 0, z, yaw);
    m.rig.curl('l', 0.35);
    m.rig.curl('r', 0.35);
    m.rig.extras();
    m.commit();
    m.room(lv.roomAt(x, (l.y || 0) + 1, z));
    V.cm.push({ m, a });
    out.push([l.id, a.c.name, +a.f.toFixed(1), a.transitions, +(dist / (l.T ?? 2)).toFixed(2), db.N]);
  }
  V.cl.live.dirty();
  return [out, performance.now() - t0];
};
window.__ready = 1;
