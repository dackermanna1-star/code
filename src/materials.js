// Turns the exported material table into shader variants. Uniform objects are shared by reference: frame globals, per-world environment, per-room light.
import * as THREE from 'three';
import { KTX2Loader } from './../vendor/jsm/loaders/KTX2Loader.js';
import { VERT, FRAG, build } from './shaders.js';
const U = v => ({ value: v }), C = (a, k = 1) => new THREE.Color(a[0] * k, a[1] * k, a[2] * k);
export const G = { uT: U(0), uCap: U(0) };
const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
const flat = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); flat.needsUpdate = true;
const blackCube = new THREE.CubeTexture(Array.from({ length: 6 }, () => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; })); blackCube.needsUpdate = true;
export { white, flat, blackCube };

export class TexLib {
  constructor(r, base) { this.r = r; this.base = base; this.tex = new Map(); this.k = new KTX2Loader().setTranscoderPath(base + 'vendor/basis/').setWorkerLimit(Math.min(6, Math.max(2, (navigator.hardwareConcurrency || 4) - 2))).detectSupport(r); this.packs = []; this.pending = 0; this.total = 0; this.done = 0; }
  async init() { this.idx = await (await fetch(this.base + 'assets/textures.json')).json(); return this; }
  pack(i) { return this.packs[i] || (this.packs[i] = fetch(`${this.base}assets/tex_${String(i).padStart(2, '0')}.bin`).then(r => { if (!r.ok) throw new Error('texture pack ' + i); return r.arrayBuffer(); })); }
  /** returns a uniform whose value is swapped in once the texture has been transcoded */
  u(name, fallback = white) {
    let e = this.tex.get(name); if (e) return e; e = U(fallback); this.tex.set(name, e); const at = this.idx.idx[name]; if (!at) { return e; }
    this.total++; e.ready = this.pack(at[0]).then(b => new Promise((ok, no) => this.k.parse(b.slice(at[1], at[1] + at[2]), ok, no))).then(t => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.colorSpace = name.endsWith('|d') ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; e.value = t; this.done++; e.on?.forEach(f => f(t)); this.changed = true;
    }).catch(x => { this.done++; console.warn('texture', name, x); }); return e;
  }
}

const cache = new Map(); const src = (parts, key) => { let s = cache.get(key); if (!s) cache.set(key, s = [build(VERT, parts), build(FRAG, parts)]); return s; };
/** low level: material from defines, uniform groups and GLSL snippets */
export function shade({ parts = {}, key = 'std', def = {}, uni = {}, env, room, o = {} }) {
  const [v, f] = src(parts, key + '|' + (parts.media || 'none')); const d = { F0: '.04', SHOUT: '1.', ...def }; const cut = {};
  const u = { uTint: U(new THREE.Color(1, 1, 1)), uEmis: U(new THREE.Color(0, 0, 0)), uPar: U(new THREE.Vector4(1, 0, 1, 1)), uMoved: U(0), uWet: U(0), uEmK: U(1), uProbeI: U(1), uVS: U(new THREE.Vector3(1, 1, 1)), uLS: U(new THREE.Vector3(1, 1, 1)), ...G, ...(env || {}), ...(room || {}), ...uni };
  const m = new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: u, defines: d, toneMapped: false, ...o }); m.uniforms = u; return m;
}
const RUG = { VERT_LOCAL: 'float sh_=float(gl_InstanceID+1)/uShell;P+=Nn*sh_*.016+vec3(sin(P.x*3.+P.z*2.),0.,cos(P.z*3.))*sh_*sh_*.004;',
  FRAG_UV: 'vec2 fc=vUv*FIB;vec2 fi=floor(fc);float fh=hash(fi)*.55+.45*vnoise(vUv*9.);vec2 fj=fract(fc)-.5;if(fh*(1.15-dot(fj,fj)*2.2)<vShell*.92)discard;', FRAG_SURF: 'base.rgb*=mix(.42,1.12,vShell)*(.86+.28*hash(fi+3.));rough=1.;' };
export function fromTable(tl, name, d, ctx) {
  // ctx: {env, room, lm:'a'|'v'|'', shell, dyn, sun, spill, media, probe}
  const def = {}, uni = {}, o = {}, parts = { media: ctx.media || 'none' }; let key = 's';
  if (ctx.probe !== false) def.PROBE = 1; if (ctx.sun) def.SUN = 1; if (ctx.spill) def.SPILL = 1; if (ctx.omni) def.OMNI = 1; if (ctx.lm === 'a') def.LM_A = 1; if (ctx.lm === 'v') def.LM_V = 1;
  const par = new THREE.Vector4(1, 0, 1, 1); uni.uPar = U(par);
  const map = (n, k) => { if (!tl.idx.idx[n]) return false; uni[k === 'd' ? 'tMap' : 'tNor'] = tl.u(n, k === 'd' ? white : flat); def[k === 'd' ? 'MAP' : 'NMAP'] = 1; return true; };
  if (d.model) {
    uni.uTint = U(C(d.color)); const hd = map(name + '|d', 'd'), hn = map(name + '|n', 'n'); par.set(hn && d.arm ? 1 : d.rough ?? .6, hn && d.arm ? 1 : d.metal ?? 0, 1, 1); if (hn && d.arm && !d.arm.includes('arm')) par.y = 0;
    if (d.ds) { o.side = THREE.DoubleSide; def.DOUBLE = 1; }
    if (d.glass) { def.GLASS = 1; uni.uTint = U(new THREE.Color(.9, .94, .92)); par.set(.05, 0, 0, .06); delete def.MAP; delete def.NMAP; Object.assign(o, { transparent: true, depthWrite: false }); }
    else if (d.alpha !== 'OPAQUE') { def.CUT = '.42'; const leaf = /plant|leaf|leaves|calathea|shrub|fern|tree|grass|branch|twig|flower|moss|ivy|celandine|periwinkle|dandelion|nettle/.test(name); if (leaf && ctx.sun) { def.THIN = '.55'; def.THINC = 'vec3(1.)'; def.DOUBLE = 1; } if (leaf && ctx.sway) { parts.VERT_WORLD = ctx.sway; key += 'w'; } }
  } else {
    uni.uTint = U(C(d.c)); let hn = false; if (d.t) { map(d.t + '|d', 'd'); if (d.n !== 0 || d.R === undefined) hn = map(d.t + '|n', 'n'); }
    par.set(d.R ?? d.r, d.m, hn ? d.n : 0, d.a ?? 1); if (hn && d.R !== undefined) { par.x = d.R; parts.FRAG_SURF = (parts.FRAG_SURF || '') + 'rough=uPar.x;metal=uPar.y;'; key += 'R'; } else if (hn) { parts.FRAG_SURF = (parts.FRAG_SURF || '') + (d.m ? '' : 'metal=0.;') + (d.m ? 'metal=uPar.y;' : ''); key += d.m ? 'M' : 'm'; }
    if (d.sm) { def.SMUDGE = 1; uni.tSm = tl.u('gen_smudge|n', flat); uni.uSm = U(d.sm); if (d.k === 'std') def.DUST = 1; } if (d.dt) def.MICRO = 1;
    if (d.e) { uni.uEmis = U(C(d.e)); if (d.eg !== 'lamp') uni.uEmK = U(1); } else uni.uEmK = U(1);
    const k = d.k;
    if (k === 'cloth') def.CLOTH = '4.'; if (k === 'velvet') { def.CLOTH = '2.2'; } if (k === 'rug') { if (ctx.shell) { def.SHELL = 1; uni.uShell = U(14); def.FIB = '430.'; Object.assign(parts, RUG); key = 'rug'; o.side = THREE.FrontSide; } else def.CLOTH = '3.'; }
    if (k === 'glass') { def.GLASS = 1; Object.assign(o, { transparent: true, depthWrite: false }); if (d.rim) def.RIM = 1; }
    if (k === 'decal' || k === 'sheer') { def.BLEND = 1; Object.assign(o, { transparent: true, depthWrite: false, polygonOffset: k === 'decal', polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); }
    if (k === 'sheer' || d.ds || k === 'cloth') { o.side = THREE.DoubleSide; def.DOUBLE = 1; }
    if (d.trans && ctx.sun) { def.THIN = String(d.trans.toFixed(2)); def.THINC = 'vec3(1.,.95,1.4)'; }
    if (k === 'sheer') { parts.FRAG_SURF = (parts.FRAG_SURF || '') + 'base.a*=clamp(.72+.6*(1.-nvS()),0.,1.6);base.a*=.75+.5*vnoise(vUv*160.);'; parts.FRAG_PARS = 'vec3 gN_;float nvS(){return abs(dot(normalize(vNw),normalize(cameraPosition-vW)));}'; key += 'sh'; }
    if (k === 'snow') { def.CLOTH = '3.'; parts.FRAG_SURF = 'N=normalize(N+(vec3(vnoise3(vW*42.),vnoise3(vW*42.+9.),vnoise3(vW*42.+19.))-.5)*.7);base.rgb*=.88+.2*vnoise3(vW*70.);'; key += 'sn'; }
  }
  if (d.k === 'water') { parts.FRAG_SURF = 'vec2 w_=vW.xz*60.;N=normalize(Ng+vec3(vnoise(w_+uT*2.)-.5,0.,vnoise(w_+7.-uT*1.7)-.5)*.22);'; key = 'wt'; }
  if (ctx.parts) for (const k in ctx.parts) parts[k] = (parts[k] || '') + ctx.parts[k]; if (ctx.key) key += ctx.key;
  const m = shade({ parts, key, def, uni, env: ctx.env, room: ctx.room, o }); m.name = name; m.userData.d = d; if (o.transparent) m.forceSinglePass = true; return m;
}
