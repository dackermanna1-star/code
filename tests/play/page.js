// Helpers that run inside the page. The tests own the clock: nothing moves unless a test steps it.
window.T = (() => {
  const g = window.__game, DT = 1 / 60, results = [];
  const ok = (cond, name, info = '') => { results.push([!!cond, name, String(info)]); };
  const hold = (keys, on) => { for (const k of keys) g.input[on ? 'press' : 'release'](k); };
  const step = (n, keys = [], each) => {
    hold(keys, true);
    for (let i = 0; i < n; i++) { g.step(DT); if (g.mode === 'play' || g.mode === 'menu') g.hud.update(DT); if (g.fadeFn && g.fadeTo === 0) { const f = g.fadeFn; g.fadeFn = null; g.fadeTo = 1; f(); } if (each && each(i) === false) { hold(keys, false); return i; } }
    hold(keys, false); return n;
  };
  const tap = (key, n = 1) => { g.input.press(key); step(1); g.input.release(key); if (n > 1) step(n - 1); };
  const place = (x, y, z, yaw = 0) => { const p = g.player; Object.assign(p, { x, y, z, sx: x, sz: z, yaw, syaw: yaw, vx: 0, vz: 0, ax: 0, az: 0, vy: 0, crouch: false }); if (p.state !== 'dead') p.state = 'move'; g.cam.py = undefined; g.cam.yaw = yaw; g.cam.pitch = -.05; };
  // new game with an empty mall, no director surprises
  const fresh = (o = {}) => { g.start(null, o.diff || 'hard'); g.fadeTo = 1; if (!o.populated) g.zombies.clear(); g.director.nextSpawn = o.spawns ? 60 : 1e9; g.director.nextEvent = o.spawns ? 150 : 1e9; g.director.chiefT = o.spawns ? 260 : 1e9; g.god = !!o.god; g.player.lamp = o.lamp ?? true; if (o.at) place(...o.at); };
  const spawn = (type, x, z, o = {}) => g.zombies.spawn(type, x, o.y ?? g.player.y, z, { force: true, yaw: 0, ...o });
  // point the camera so that the crosshair ray from the camera passes through a world point
  const aimAt = pt => { const q = typeof pt === 'function' ? pt : () => pt; for (let i = 0; i < 6; i++) { const t = q(), c = g.cam.cam.position, dx = t.x - c.x, dy = t.y - c.y, dz = t.z - c.z; g.cam.yaw = Math.atan2(dx, dz); g.cam.pitch = Math.asin(dy / Math.hypot(dx, dy, dz)); step(1); } };
  // walk somewhere with the navigation grid, the way a player would: turn the view, hold forward
  const walkTo = (x, y, z, o = {}) => {
    const n = g.nav, p = g.player, goal = n.node(x, y, z, 3); if (goal < 0) return { ok: false, why: 'no node' };
    let path = null, k = 0, t = 0, stuck = 0, lx = p.x, lz = p.z; const limit = (o.limit || 90) * 60;
    while (t < limit) {
      if (!path || t % 240 === 0) { path = n.path(n.node(p.x, p.y, p.z, 2), goal); k = 0; if (!path) return { ok: false, why: 'no path from ' + [p.x, p.y, p.z].map(v => v.toFixed(1)) }; }
      while (k < path.length - 1 && Math.hypot(n.x[path[k]] - p.x, n.z[path[k]] - p.z) < .7) k++;
      const i = path[k], d = Math.hypot(n.x[goal] - p.x, n.z[goal] - p.z); if (d < (o.near || .75) && Math.abs(n.y[goal] - p.y) < 1) return { ok: true, t: t / 60 };
      const want = Math.atan2(n.x[i] - p.x, n.z[i] - p.z); let e = want - g.cam.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); g.cam.yaw += Math.max(-.16, Math.min(.16, e));
      for (const dr of g.doors.list) if (!dr.shutter && dr.closed && !dr.moving && !dr.secret && Math.hypot(dr.x - p.x, dr.z - p.z) < 1.3 && Math.abs(dr.y - p.y) < 1) { if (o.keys) for (const q of o.keys) g.inv.items[q] = 1; dr.use(p); }
      step(1, Math.abs(e) < 1 ? ['fwd', ...(o.sprint ? ['sprint'] : [])] : []); t++;
      if (o.each && o.each() === false) return { ok: false, why: 'stopped', t: t / 60 };
      if (t % 60 === 0) { if (Math.hypot(p.x - lx, p.z - lz) < .25) stuck++; else stuck = 0; lx = p.x; lz = p.z; if (stuck > 5) return { ok: false, why: `stuck at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)} (${p.state})` }; }
    } return { ok: false, why: `too slow, at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}` };
  };
  const finite = () => { const p = g.player; if (![p.x, p.y, p.z, p.hp, p.yaw].every(Number.isFinite)) return false; for (const z of g.zombies.list) if (![z.x, z.y, z.z, z.yaw].every(Number.isFinite) || !Number.isFinite(z.rig.P[1])) return false; return true; };
  return { g, ok, step, tap, place, fresh, spawn, aimAt, walkTo, finite, results };
})();
0; // evaluating this file must not return the game itself
