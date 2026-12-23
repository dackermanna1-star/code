// Test hooks for automated screenshots. Only present in development builds.
import { gl, gpuBytes, programs, texLog } from '../core/gl.js';
import { DEG } from '../core/math.js';
import { heightAt } from '../world/street.js';
import * as Clock from './clock.js';
const sunDir = (el, az) => { const e = el * DEG, a = az * DEG; return [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)]; };
export function installHooks({ R, W, cam, q, cv, Q }) {
  if (!DEV) return; document.getElementById('load').hidden = true; const num = (k, d) => (Q.has(k) ? +Q.get(k) : d), dir = () => (cam.dir = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch)]); if (Q.has('el')) R.setTime({ dir: sunDir(num('el', 52), num('az', 60)) }); const smp = programs.map((p) => [p.nu, p.name]).sort((a, b) => b[0] - a[0])[0]; console.log('built', 'programs', programs.length, 'most samplers', smp.join(' '), 'gpu', (gpuBytes / 1e6) | 0, 'MB', texLog.sort((a, b) => b[0] - a[0]).slice(0, 14).map((x) => x.join(' ')).join(', '));
  const readExp = () => { const f = new Float32Array(4); R.fb.ex[(R.frameNo - 1) & 1].bind(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, f); return f[0]; };
  window.__R = R; window.__cam = cam; window.__W = W; window.__shot = async (v) => {
    if (v.pos) cam.pos = [...v.pos]; if (v.eye != null) cam.pos = [v.pos[0], (W.site ? W.site.height(v.pos[0], v.pos[v.pos.length - 1], 1e9) : heightAt(v.pos[0], v.pos[v.pos.length - 1])) + v.eye, v.pos[v.pos.length - 1]]; if (v.yaw != null) cam.yaw = v.yaw * DEG; if (v.pitch != null) cam.pitch = v.pitch * DEG; if (v.fov) cam.fov = v.fov * DEG;
    if (v.h != null) Clock.apply(R, v.h, v.haze ?? 0.5); if (v.el != null) R.setTime({ dir: sunDir(v.el, v.az ?? 60) }); if (v.debug != null) R.debug = v.debug; if (v.time != null) R.time = v.time; if (v.noOcc != null) R.noOcc = v.noOcc; if (v.q) Object.assign(q, v.q); if (v.env) Object.assign(R.env, v.env); if (v.grade) Object.assign(R.grade, v.grade); dir(); R.reset = true; R.expReset = true;
    const t = performance.now(), n = v.frames || 8; for (let i = 0; i < n; i++) { R.frame(cam, v.dt ?? 0.016); gl.finish(); if (i % 4 === 3) await new Promise((r) => setTimeout(r)); } const e = gl.getError(); return { ms: ((performance.now() - t) / n) | 0, draws: R.stats.draws, hidden: R.occ.hidden, tris: (R.stats.tris / 1000) | 0, err: e, gi: R.giN, exp: +readExp().toFixed(3) };
  };
  window.__time = async (n = 6) => { const T = {}, U = {}; let t0, u0 = [0, 0]; R.mark = (k) => { const b = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.bindFramebuffer(gl.FRAMEBUFFER, b); const t = performance.now(); (T[k] ||= []).push(t - t0); U[k] = [R.stats.draws - u0[0], (R.stats.tris - u0[1]) | 0]; u0 = [R.stats.draws, R.stats.tris]; t0 = t; }; for (let i = 0; i < n; i++) { cam.pos[0] += 0.02; gl.finish(); u0 = [0, 0]; t0 = performance.now(); R.frame(cam, 0.016); } R.mark = null; const o = {}; for (const k in T) { const m = Math.round(T[k].sort((a, b) => a - b)[T[k].length >> 1]); if (m > 1 || U[k][0]) o[k] = [m, ...U[k]].join(' '); } return o; };
  window.__grab = () => { R.frame(cam, 0); return cv.toDataURL('image/png'); }; window.__state = 'ready';
}
