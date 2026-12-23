// Owns the renderer, scene, camera, post chain and reflections, and scales resolution when the frame rate drops.
import { U } from './uniforms.js';
import * as THREE from 'three';
import { Post } from './post.js';
import { Reflection } from './reflection.js';
import { Lights } from './lights.js';
import { gfx, settings } from '../core/settings.js';
import { setAniso } from '../core/assets.js';
export class View {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false; setAniso(Math.min(settings.quality === 'low' ? 2 : 6, r.capabilities.getMaxAnisotropy()));
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(settings.fov, 1, .06, 420); this.camera.rotation.order = 'YXZ'; this.camera.layers.enable(1); this.scene.add(this.camera); this.lights = new Lights(this.scene); this.post = new Post(r); this.refl = new Reflection(r); this.dyn = 1; this.ms = 16; this.auto = true; this.info = {}; this.reflect = true; this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() { const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2); const base = Math.min(dpr, settings.quality === 'ultra' ? 1.6 : 1.25) * gfx.scale * this.dyn, cap = Math.sqrt(2560 * 1440 / (w * h * base * base)), s = base * Math.min(1, cap); this.r.setPixelRatio(1); this.r.setSize(Math.round(w * s), Math.round(h * s), false); this.w = this.r.domElement.width; this.h = this.r.domElement.height; this.post.resize(this.w, this.h); this.refl.resize(this.w, this.h); U.uH.value = this.h; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  /** drop resolution in small steps if frames run long; climb back when there is headroom */
  adapt(dt) { if (!this.auto || document.hidden) return; this.ms = this.ms * .95 + Math.min(100, dt * 1000) * .05; this.cool = (this.cool || 3) - dt; if (this.cool > 0) return; if (this.ms > 27 && this.dyn > .55) { this.dyn = Math.max(.55, this.dyn - .12); this.cool = 2.5; this.resize(); } else if (this.ms < 17.4 && this.dyn < 1) { this.dyn = Math.min(1, this.dyn + .06); this.cool = 8; this.resize(); } }
  render(y, hide) { this.r.info.reset(); this.refl.render(this.scene, this.camera, y, hide); if (!this.reflect) this.refl.on = 0; this.info = this.post.render(this.scene, this.camera); this.info.total = this.r.info.render.calls; }
}
