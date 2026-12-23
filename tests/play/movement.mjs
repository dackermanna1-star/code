export default h =>
  h.eval(() => {
    const { g, ok, step, tap, place, fresh, walkTo, finite } = T,
      p = g.player;
    fresh({ at: [2, 0, 10.5, -1.571] });
    step(20);
    const run = keys => {
      step(70, keys);
      const x = p.x,
        z = p.z;
      step(60, keys);
      return Math.hypot(p.x - x, p.z - z);
    };
    g.nav;
    const jog = run(['fwd']);
    ok(jog > 2.2 && jog < 3.6, 'jog speed', jog.toFixed(2) + ' m/s');
    place(8, 0, 10.5, -1.571);
    const sprint = run(['fwd', 'sprint']);
    ok(sprint > 3.7 && sprint < 5.6, 'sprint speed', sprint.toFixed(2) + ' m/s');
    place(2, 0, 10.5, -1.571);
    const walk = run(['fwd', 'walk']);
    ok(walk > 0.9 && walk < 2, 'walk speed', walk.toFixed(2) + ' m/s');
    step(90);
    const x0 = p.x,
      z0 = p.z;
    step(60);
    ok(Math.hypot(p.x - x0, p.z - z0) < 0.01, 'stands still without input');
    tap('crouch', 40);
    ok(p.crouch && p.joint(5).y - p.y < 1.45, 'crouching lowers the head', (p.joint(5).y - p.y).toFixed(2) + ' m');
    tap('crouch', 40);
    // no foot sliding while standing or turning in place
    const f = p.feet[0];
    const a = [f.tx, f.tz];
    step(40);
    ok(Math.hypot(f.tx - a[0], f.tz - a[1]) < 0.03, 'planted foot does not slide');
    // walk to every room on both floors through real doors and stairs
    g.start(null, 'hard');
    g.zombies.clear();
    g.god = true;
    Object.assign(g.director, { nextSpawn: 1e9, nextEvent: 1e9, chiefT: 1e9, clock: 9 });
    step(5);
    let worst = 0,
      inWall = 0,
      n = 0;
    const each = () => {
      n++;
      const c = g.cam.cam.position;
      if (g.world.overlap(c.x, c.y - 0.02, c.z, 0.02, 0.04)) inWall++;
      worst = Math.max(worst, Math.hypot(p.vx, p.vz));
      if (g.director.night) ((g.director.clock = 9), (g.director.night = false));
    };
    const stops = [
      ['pawn shop to upper atrium', 8.4, 5.4, 12],
      ['food court', 0, 5.4, -18],
      ['ground floor', 0, 0, 9],
      ['pharmacy', 8, 0, -17],
      ['clothing store', -8, 0, -18],
      ['supermarket', -24, 0, 0],
      ['outdoors store', 26, 0, -4],
      ['restrooms', 21, 0, 9],
      ['entrance', 0, 0, 24],
      ['electronics', 11, 0, 20],
      ['coffee shop', -11, 0, 19],
    ];
    for (const [name, x, y, z] of stops) {
      const r = walkTo(x, y, z, { sprint: true, each, limit: 60, near: 1.6 });
      ok(r.ok, 'walk to ' + name, r.ok ? r.t.toFixed(0) + ' s' : r.why);
    }
    ok(inWall / n < 0.01, 'camera stays out of walls', `${inWall} of ${n} frames`);
    ok(finite(), 'no invalid numbers');
    return T.results;
  });
