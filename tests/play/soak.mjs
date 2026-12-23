// Three busy minutes with everything switched on: looks for exceptions, leaks and slow frames in the simulation itself.
export default h =>
  h.eval(() => {
    const { g, ok, fresh, step, finite, aimAt } = T,
      p = g.player;
    fresh({ populated: true, spawns: true, god: true, at: [0, 0, 9, 3] });
    g.inv.items.ammo = 90;
    g.inv.mag = 15;
    g.inv.giveMelee('bat');
    g.director.day = 4;
    g.director.beginNight();
    step(60);
    const ms = [];
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const spots = [
      [0, 0, 9],
      [-24, 0, 0],
      [8, 0, -17],
      [9, 5.4, 10],
      [0, 5.4, -18],
      [26, 0, -4],
    ];
    let keys = [],
      bodies = 0;
    for (let i = 0; i < 60 * 180; i++) {
      if (i % 1800 === 0) {
        const s = spots[(i / 1800) % spots.length];
        T.place(...s, rnd() * 6);
      }
      if (i % 30 === 0) {
        for (const k of keys) g.input.release(k);
        keys = [
          ['fwd', 'sprint'],
          ['fwd'],
          ['aim', 'fire'],
          ['fwd', 'left'],
          ['fire'],
          ['shove'],
          ['reload'],
          ['swap'],
          ['dodge', 'back'],
          ['use'],
          ['crouch'],
        ][Math.floor(rnd() * 11)];
        for (const k of keys) g.input.press(k);
        g.cam.yaw += rnd() - 0.5;
        const z = g.zombies.list.find(z => z.dist < 9 && z.aware);
        if (z) {
          g.cam.yaw = Math.atan2(z.x - p.x, z.z - p.z);
          if (rnd() < 0.5) {
            for (const k of keys) g.input.release(k);
            keys = ['aim', 'fire'];
            for (const k of keys) g.input.press(k);
            aimAt(() => {
              const j = z.joint(3);
              return j;
            });
          }
        }
        if (g.inv.count('ammo') < 10) g.inv.items.ammo = 60;
      }
      const t = performance.now();
      g.step(1 / 60);
      g.hud.update(1 / 60);
      ms.push(performance.now() - t);
      if (i % 600 === 0) bodies = Math.max(bodies, g.zombies.corpses.length);
      if (g.mode === 'menu') g.menus.shut();
    }
    for (const k of keys) g.input.release(k);
    ms.sort((a, b) => a - b);
    const q = k => ms[Math.floor(ms.length * k)];
    ok(finite(), 'no invalid numbers after three minutes');
    ok(q(0.5) < 5, 'typical simulation step', `${q(0.5).toFixed(2)} ms median, ${q(0.95).toFixed(2)} ms p95, ${q(0.999).toFixed(1)} ms worst per thousand`);
    ok(q(0.95) < 9, 'busy simulation step stays under 9 ms');
    ok(g.zombies.kills > 0, 'fighting happened', `${g.zombies.kills} killed, ${bodies} bodies, ${g.decals.count ?? ''} marks`);
    ok(g.zombies.alive <= 40, 'population stays bounded', `${g.zombies.roaming} roaming of ${g.zombies.max}, ${g.zombies.alive} in all`);
    return T.results;
  });
