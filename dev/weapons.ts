import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { MeshData } from '../src/render/meshkit';
import * as M from '../src/weapons/models';
import { handGeometry, HandRig, POSES, type HandPose, type PoseName } from '../src/weapons/hands';
import { BONES } from '../src/shared/hand';

const W = 960,
  H = 540,
  r = new THREE.WebGLRenderer({
    canvas: document.getElementById('c') as HTMLCanvasElement,
    antialias: true,
    preserveDrawingBuffer: true,
  });
r.setSize(W, H);
r.toneMapping = THREE.ACESFilmicToneMapping;
r.toneMappingExposure = 1.1;
const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.02).texture;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8d9299);
scene.environment = env;
const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(-1, 2, 1.5);
scene.add(key);
const cam = new THREE.PerspectiveCamera(35, W / H, 0.005, 20);
const parts: THREE.Object3D[] = [];
const SURF: Record<number, [number, number]> = { 200: [0, 1], 201: [1, 1], 202: [0, 1] };
function show(m: MeshData, nodes: THREE.Matrix4[] = []): THREE.Group {
  const g = new THREE.Group(),
    count = 16,
    tri: number[][][] = Array.from({ length: count }, () => [[], [], [], []]);
  const pos = m.pos.slice(),
    nrm = m.nrm.slice(),
    v = new THREE.Vector3(),
    nm = new THREE.Matrix3();
  for (let i = 0; i < pos.length / 3; i++) {
    const mm = nodes[m.node![i]!];
    if (!mm) continue;
    v.fromArray(pos, i * 3)
      .applyMatrix4(mm)
      .toArray(pos, i * 3);
    v.fromArray(nrm, i * 3)
      .applyMatrix3(nm.setFromMatrix4(mm))
      .normalize()
      .toArray(nrm, i * 3);
  }
  void tri;
  void SURF;
  const col = new Float32Array(pos.length),
    mr = new Float32Array((pos.length / 3) * 2);
  const base: Record<string, [number, number, number]> = { f: [0.3, 0.17, 0.09], c: [0.35, 0.33, 0.28] };
  for (let i = 0; i < pos.length / 3; i++) {
    const l = m.layer[i]!,
      t = [0, 1, 2, 3].map((k) => (m.tint[i * 4 + k]! / 255) * 2);
    const plain = l >= 199.5;
    for (let k = 0; k < 3; k++)
      col[i * 3 + k] = plain ? t[k]! * t[k]! * 0.25 : t[k]! * (t[0]! > 0.8 ? base.f! : base.c!)[k]!;
    mr[i * 2] = l > 200.5 && l < 201.5 ? 1 : 0;
    mr[i * 2 + 1] = plain ? t[3]! : 0.7;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('mr', new THREE.BufferAttribute(mr, 2));
  geo.setIndex(new THREE.BufferAttribute(m.idx, 1));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 mr; varying vec2 vMr;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMr = mr;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMr;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMr.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMr.x;');
  };
  g.add(new THREE.Mesh(geo, mat));
  return g;
}
const bin = await fetch('/assets/hands.bin').then((x) => x.arrayBuffer()),
  src = handGeometry(bin);
const hand = (pose: PoseName, root: THREE.Matrix4, elbow: THREE.Vector3): THREE.Mesh => handP(POSES[pose], root, elbow);
function handP(pose: HandPose, root: THREE.Matrix4, elbow: THREE.Vector3): THREE.Mesh {
  const left = root.determinant() < 0;
  const rig = new HandRig();
  rig.root.copy(root);
  rig.solve(pose, elbow);
  void BONES;
  const p = src.getAttribute('aPos'),
    n = src.getAttribute('aNrm'),
    s = src.getAttribute('aSkin'),
    P = new Float32Array(p.count * 3),
    N = new Float32Array(p.count * 3),
    C = new Float32Array(p.count * 3),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    nm = new THREE.Matrix3(),
    cols = [
      [0.09, 0.075, 0.055],
      [0.02, 0.02, 0.02],
      [0.05, 0.045, 0.04],
      [0.12, 0.12, 0.075],
    ];
  for (let i = 0; i < p.count; i++) {
    const A = rig.bones[s.getX(i)]!,
      B = rig.bones[s.getY(i)]!,
      w = s.getZ(i) / 255;
    a.set(p.getX(i), p.getY(i), p.getZ(i)).multiplyScalar(0.5 / 32767);
    b.copy(a).applyMatrix4(B);
    a.applyMatrix4(A)
      .lerp(b, w)
      .toArray(P, i * 3);
    a.set(n.getX(i), n.getY(i), n.getZ(i));
    b.copy(a).applyMatrix3(nm.setFromMatrix4(B));
    a.applyMatrix3(nm.setFromMatrix4(A))
      .lerp(b, w)
      .normalize()
      .toArray(N, i * 3);
    const c = cols[p.getW(i)]!,
      ao = s.getW(i) / 255;
    for (let k = 0; k < 3; k++) C[i * 3 + k] = c[k]! * ao;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  if (left) for (let i = 0; i < N.length; i++) N[i] = -N[i]!;
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setIndex(src.index!.clone());
  return new THREE.Mesh(
    g,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.75,
      side: left ? THREE.BackSide : THREE.FrontSide,
    }),
  );
}
import * as HD from '../src/weapons/holds';
import * as PO from '../src/weapons/pose';
const I = (): THREE.Matrix4 => new THREE.Matrix4(),
  TR = (x: number, y: number, z: number): THREE.Matrix4 => I().makeTranslation(x, y, z);
/** Whole first-person arrangement for a stance; everything in view space. */
function rig(
  id: HD.WeaponId,
  stance: 'hip' | 'aim' | 'run',
  over: Partial<Record<string, unknown>> = {},
  local = false,
): THREE.Group {
  const h = { ...HD.HOLDS[id], ...over } as HD.Stance,
    gun = local ? I() : PO.matrix(h[stance]),
    g = new THREE.Group(),
    nodes: THREE.Matrix4[] = Array.from({ length: 10 }, () => gun.clone());
  const m = id === 'rpg' ? M.rpg() : id === 'mgl' ? M.launcher() : id === 'frag' ? M.grenade() : M.charge();
  if (id === 'rpg') {
    nodes[1]!.multiply(TR(0, -0.0535, -0.045));
    nodes[2]!.multiply(TR(0, -0.034, 0.042));
    nodes[3]!.multiply(TR(0, 0, -0.182));
  }
  if (id === 'mgl') {
    nodes[1]!.multiply(TR(0, -0.004, -0.042));
    nodes[3]!.multiply(TR(0, M.DRUM.y, 0));
    for (let i = 0; i < 6; i++) {
      const c = M.chamber(i);
      nodes[4 + i]!.multiply(TR(c[0], M.DRUM.y + c[1], -M.DRUM.d0));
    }
  }
  g.add(show(m, nodes));
  const er = new THREE.Vector3(...h.elbowR),
    el = new THREE.Vector3(...h.elbowL);
  if (local) {
    const inv = PO.matrix(h[stance]).invert();
    er.applyMatrix4(inv);
    el.applyMatrix4(inv);
  }
  g.add(hand(h.right.pose, gun.clone().multiply(PO.matrix(h.right.at)), er));
  g.add(hand(h.left.pose, PO.mirrored(gun.clone().multiply(PO.matrix(h.left.at))), el));
  if (id === 'sticky') {
    const lm = gun.clone().multiply(PO.matrix(h.left.at));
    g.add(
      show(M.remote(), [
        lm.clone().multiply(REMOTE),
        lm
          .clone()
          .multiply(REMOTE)
          .multiply(TR(0, 0.012, -0.034)),
      ]),
    );
  }
  return g;
}
let REMOTE = PO.matrix(HD.REMOTE);
const setRemote = (v: PO.Six): void => {
  REMOTE = PO.matrix(v);
};
import { Arsenal, type Controls } from '../src/weapons/arsenal';
const models: Partial<Record<HD.WeaponId, MeshData>> = {},
  model = (id: HD.WeaponId): MeshData =>
    (models[id] ??= id === 'rpg' ? M.rpg() : id === 'mgl' ? M.launcher() : id === 'frag' ? M.grenade() : M.charge()),
  remoteModel = M.remote();
/** Run the real weapon logic with scripted input and collect frames. script: [time, partial controls][] */
function sheet(
  id: HD.WeaponId,
  script: [number, Partial<Controls>][],
  times: number[],
  cols = 4,
  w = 480,
  eye: number[] = [0, 0, 0, 0, 0, -1, 55],
  prep?: (a: Arsenal) => void,
): string {
  const h = (w * 9) / 16,
    out = document.createElement('canvas'),
    g = out.getContext('2d')!;
  out.width = cols * w;
  out.height = Math.ceil(times.length / cols) * h;
  const log: string[] = [];
  const a = new Arsenal({
      shoot: (k) => log.push(`${t.toFixed(2)} shoot ${k}`),
      blast: () => {},
      detonate: () => log.push(`${t.toFixed(2)} detonate`),
      cue: (c) => log.push(`${t.toFixed(2)} ${c}`),
    }),
    still = { speed: 0, vy: 0, grounded: true, crouch: 0, sprint: false, dyaw: 0, dpitch: 0, side: 0 },
    none: Controls = { fire: false, firePressed: false, aim: false, aimPressed: false, reload: false };
  let t = 0;
  a.select(id);
  a.id = id;
  for (let i = 0; i < 120; i++) a.update(1 / 60, none, still);
  prep?.(a);
  log.length = 0;
  let k = 0,
    held: Controls = { ...none };
  const DT = 1 / 120;
  cam.fov = eye[6]!;
  cam.updateProjectionMatrix();
  cam.position.fromArray(eye);
  cam.lookAt(eye[3]!, eye[4]!, eye[5]!);
  times.forEach((T, n) => {
    while (t < T - 1e-6) {
      const c = { ...held, firePressed: false, aimPressed: false, reload: false };
      while (k < script.length && t >= script[k]![0] - 1e-6) {
        Object.assign(c, script[k]![1]);
        held = {
          ...held,
          ...('fire' in script[k]![1] ? { fire: script[k]![1].fire! } : {}),
          ...('aim' in script[k]![1] ? { aim: script[k]![1].aim! } : {}),
        };
        k++;
      }
      a.update(DT, c, still);
      t += DT;
    }
    const grp = new THREE.Group();
    grp.add(show(model(id), a.nodes));
    if (a.right.on) grp.add(handP(a.right.pose, a.right.m.clone(), a.right.elbow));
    if (a.left.on) grp.add(handP(a.left.pose, PO.mirrored(a.left.m.clone()), a.left.elbow));
    if (id === 'sticky') grp.add(show(remoteModel, a.remote));
    scene.add(grp);
    r.render(scene, cam);
    scene.remove(grp);
    const x = (n % cols) * w,
      y = Math.floor(n / cols) * h;
    g.drawImage(r.domElement, x, y, w, h);
    g.fillStyle = '#fff';
    g.font = '14px sans-serif';
    g.fillText(`${T.toFixed(2)}`, x + 8, y + 18);
  });
  console.log(log.join(' | '));
  return out.toDataURL('image/jpeg', 0.9);
}
const api = {
  sheet,
  rig,
  HD,
  PO,
  setRemote,
  THREE,
  M,
  show,
  hand,
  scene,
  POSES,
  clear() {
    for (const p of parts) scene.remove(p);
    parts.length = 0;
  },
  add(o: THREE.Object3D) {
    scene.add(o);
    parts.push(o);
    return o;
  },
  shot(eye: number[], at: number[], fov = 35) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
    cam.position.fromArray(eye);
    cam.lookAt(at[0]!, at[1]!, at[2]!);
    r.render(scene, cam);
    return r.info.render.triangles;
  },
};
(window as unknown as { api: typeof api }).api = api;
console.log('ready');
