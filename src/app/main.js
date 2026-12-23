import { initGL, caps, gl, programs, gpuBytes } from '../core/gl.js';
import { initAssets } from '../core/assets.js';
import { Renderer } from '../render/pipeline.js';
import { build } from '../world/world.js';
import { DEG } from '../core/math.js';
import { quality } from './quality.js';
import { heightAt } from '../world/street.js';

const Q = new URLSearchParams(location.search), num = (k, d) => (Q.has(k) ? +Q.get(k) : d);
export const sunDir = (el, az) => { const e = el * DEG, a = az * DEG; return [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)]; };
async function main() {
  window.__state = 'boot'; const t0 = performance.now(), c = document.getElementById('c'); c.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;display:block'; document.body.style.cssText = 'margin:0;background:#000;overflow:hidden';
  if (!initGL(c)) throw new Error('WebGL2 unavailable'); initAssets(); const q = quality(Q.get('q') || (Q.has('test') ? 'test' : 'high')); for (const [k, v] of Q) if (k in q) q[k] = isNaN(+v) ? v : +v; const R = new Renderer(c, q);
  const W = await build(R, q); R.setWorld(W); const cam = { pos: [...W.spawn.pos], yaw: W.spawn.yaw, pitch: W.spawn.pitch, fov: num('fov', 62) * DEG, near: 0.06, far: 6000 }; const dir = () => (cam.dir = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch)]); dir();
  R.setTime({ dir: sunDir(num('el', 52), num('az', 60)) }); console.log('built', (performance.now() - t0) | 0, 'ms', 'gpu', (gpuBytes / 1e6) | 0, 'MB', caps.renderer); R.resize(innerWidth, innerHeight);
  window.__R = R; window.__shot = async (v) => { if (v.pos) cam.pos = [...v.pos]; if (v.eye != null) cam.pos = [v.pos[0], (W.site ? W.site.height(v.pos[0], v.pos[v.pos.length - 1], 1e9) : heightAt(v.pos[0], v.pos[v.pos.length - 1])) + v.eye, v.pos[v.pos.length - 1]]; if (v.yaw != null) cam.yaw = v.yaw * DEG; if (v.pitch != null) cam.pitch = v.pitch * DEG; if (v.fov) cam.fov = v.fov * DEG; if (v.el != null) R.setTime({ dir: sunDir(v.el, v.az ?? 60) }); if (v.debug != null) R.debug = v.debug; if (v.time != null) R.time = v.time; if (v.q) Object.assign(q, v.q); if (v.env) Object.assign(R.env, v.env); if (v.grade) Object.assign(R.grade, v.grade); dir(); R.reset = true; R.expReset = true; const t = performance.now(), n = v.frames || 8; for (let i = 0; i < n; i++) { R.frame(cam, v.dt ?? 0.016); gl.finish(); if (i % 4 === 3) await new Promise((r) => setTimeout(r)); } const e = gl.getError(); return { ms: ((performance.now() - t) / n) | 0, draws: R.stats.draws, tris: (R.stats.tris / 1000) | 0, err: e, gi: R.giN, exp: +readExp(R).toFixed(3) }; };
  window.__grab = () => { R.frame(cam, 0); return c.toDataURL('image/png'); }; window.__state = 'ready';
}
function readExp(R) { const f = new Float32Array(4); R.fb.ex[(R.frameNo - 1) & 1].bind(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, f); return f[0]; }
main().catch((e) => { console.error(e.stack || e); window.__state = 'error'; });
