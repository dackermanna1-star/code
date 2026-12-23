// ?debug hooks used by the automated tests and for taking screenshots. Not active in normal play.
export function install(G, THREE) {
  G.THREE = THREE;
  G.view = (x, y, z, tx, ty, tz, fov) => {
    const c = G.pipe.cam;
    c.position.set(x, y, z);
    c.fov = fov || 72;
    c.lookAt(tx, ty, tz);
    c.updateMatrixWorld();
  };
  G.put = (x, z, yaw = 0, pitch = 0) => {
    const p = G.player;
    p.pos.x = x;
    p.pos.z = z;
    p.pos.y = 0.02;
    p.yaw = yaw;
    p.pitch = pitch;
    p.vx = p.vy = p.vz = 0;
  };
  G.shot = (dt = 0.016, light = 0) => {
    G.pipe.shadowDirty = true;
    for (let i = 0; i < light; i++) G.pipe.giSlices(16);
    const p = G.pipe;
    for (let i = 0; i < (p.u.uNFL.value || p.smokeActive ? 4 : 1); i++) p.volumes();
    p.render(dt, G.time);
    p.gl.finish();
    return document.getElementById('gl').toDataURL('image/jpeg', 0.92);
  };
  // advance the whole simulation without drawing, in step with the smoke worker
  G.run = async (sec, dt = 1 / 30) => {
    const T = { n: 0, ms: 0, max: 0, fluid: 0 };
    for (let t = 0; t < sec; t += dt) {
      const a = performance.now();
      G.update(dt);
      const d = performance.now() - a;
      T.n++;
      T.ms += d;
      T.max = Math.max(T.max, d);
      if (G.fluid.busy) {
        await new Promise((r) => (G.fluid.waiter = r));
        G.fluid.waiter = null;
        T.fluid = Math.max(T.fluid, G.fluid.ms);
      }
    }
    return {
      avg: +(T.ms / T.n).toFixed(2),
      max: +T.max.toFixed(1),
      fluid: T.fluid,
      ...Object.fromEntries(Object.entries(G.fire.stats).map(([k, v]) => [k, +(+v).toFixed(2)])),
      awake: G.items.awake.length,
      hot: G.fire.hot.length,
      cells: G.fire.cells.size,
      flames: G.fire.flames.length,
      lit: (G.fire.lit || []).length,
    };
  };
  G.nearest = (x, y, z, pred = () => true) => {
    const it = G.items;
    let b = -1,
      d = 1e9;
    for (let i = 0; i < it.n; i++) {
      if (it.st[i] > 1) continue;
      const k = i * 3,
        q = (it.pos[k] - x) ** 2 + (it.pos[k + 1] - y) ** 2 + (it.pos[k + 2] - z) ** 2;
      if (q < d && pred(it.types[it.type[i]], i)) {
        d = q;
        b = i;
      }
    }
    return b;
  };
  G.setState('play');
  window.ready = true;
}
