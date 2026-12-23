export default h =>
  h.eval(() => {
    const { g, ok, step, tap, place, fresh, spawn } = T,
      p = g.player;
    // senses
    fresh({ at: [9, 0, 0, 0], lamp: false });
    let z = spawn('shambler', 9, 6, { yaw: 0 });
    step(150);
    ok(!z.aware, 'does not notice someone standing still behind it', z.detect.toFixed(2));
    fresh({ at: [9, 0, 0, 0], god: true });
    z = spawn('shambler', 9, 6, { yaw: Math.PI });
    step(200);
    ok(z.aware, 'notices someone in plain view', z.state);
    fresh({ at: [-24, 0, 4, 0], god: true });
    for (let i = 0; i < 5; i++) spawn('shambler', 7 + i, 4, { y: 0, yaw: 0 });
    g.noise(p.x, p.y, p.z, 58, 'gun', p);
    step(10);
    {
      const n = g.zombies.list.filter(z => z.state === 'investigate').length;
      ok(n >= 1, 'a gunshot draws ones that cannot see you', n + ' of 5');
    }
    // one that was never on screen has no pose yet; hitting it must still work
    fresh({ at: [-24, 0, 4, 0], god: true });
    z = spawn('shambler', 9, 6, { y: 0 });
    step(5);
    z.damage(500, { zone: 'torso', bone: 3, dir: [0, 0, 1], at: z.joint(3), kind: 'blast', force: 1.5 });
    step(120);
    ok(z.dead && Math.hypot(z.x - 9, z.z - 6) < 3, 'an infected out of sight can be hit', `${z.x.toFixed(1)}, ${z.z.toFixed(1)}`);
    // chase across floors
    fresh({ at: [-6, 5.4, 12, 3], god: true });
    z = spawn('runner', 6, 6, { y: 0 });
    z.alert(true);
    step(1);
    let t = 0;
    for (; t < 45 && z.dist !== undefined && !(z.dist < 1.6 && Math.abs(z.y - p.y) < 1); t++) {
      z.lostT = 0;
      step(60);
    }
    ok(t < 40, 'a runner reaches the upper floor by the stairs or escalator', t + ' s');
    // attack, grab, escape
    fresh({ at: [9, 0, 2, 0] });
    z = spawn('shambler', 9, 4, { yaw: Math.PI });
    z.alert(true);
    t = step(900, [], () => p.hp > 99 && p.state !== 'grabbed');
    ok(p.hp < 100 || p.state === 'grabbed', 'reaches the player and hurts or grabs', `${(t / 60).toFixed(1)} s, ${p.state}`);
    fresh({ at: [9, 0, 2, 0] });
    z = spawn('shambler', 9, 3, { yaw: Math.PI });
    z.alert(true);
    z.grabCd = 0;
    step(600, [], () => p.state !== 'grabbed');
    if (p.state === 'grabbed') {
      let n = 0;
      while (p.state === 'grabbed' && n < 60) {
        tap('use', 5);
        n++;
      }
      ok(p.state === 'move' && p.hp > 40, 'struggling breaks a grab', `${n} presses, ${p.hp | 0} hp`);
    } else ok(false, 'a grab happens');
    fresh({ at: [9, 0, 2, 0] });
    z = spawn('shambler', 9, 3, { yaw: Math.PI });
    z.alert(true);
    z.grabCd = 0;
    t = step(2400, [], () => p.hp > 0);
    ok(p.hp <= 0, 'doing nothing is fatal', (t / 60).toFixed(0) + ' s');
    step(300);
    ok(g.menus.cur === 'dead', 'death screen opens', g.menus.cur);
    g.menus.shut();
    // crowds do not merge into one another
    fresh({ at: [9, 0, 2, 0], god: true });
    for (let i = 0; i < 7; i++) spawn('shambler', 6 + i, 8, { yaw: Math.PI }).alert(true);
    step(600);
    let min = 9;
    const L = g.zombies.list;
    for (const a of L) for (const b of L) if (a !== b) min = Math.min(min, Math.hypot(a.x - b.x, a.z - b.z));
    ok(min > 0.34, 'a crowd keeps its spacing', min.toFixed(2) + ' m');
    ok(L.filter(a => ['attack', 'grab'].includes(a.state)).length <= 2, 'at most two attack at once');
    // the shutter
    const S = g.doors.shutter;
    fresh({ at: [12, 5.4, 20, 3.1], god: true });
    if (S.to > 0.5) {
      S.use(p);
      step(140);
    }
    z = spawn('shambler', 8.4, 11.5, { y: 5.4 });
    z.alert(true);
    step(1200, [], () => {
      z.lostT = 0;
    });
    ok(S.hp < S.maxHp && z.z < S.z, 'a lowered shutter holds them outside while they beat on it', `${S.hp | 0} of ${S.maxHp}, ${z.state}`);
    S.hp = 5;
    step(400, [], () => {
      z.lostT = 0;
    });
    ok(!S.closed || S.to === 1, 'it gives way in the end');
    // disguised and sleeping ones
    fresh({ at: [-8, 0, -18, 3] });
    z = spawn('shambler', -8, -21, { yaw: 0 });
    z.set('mimic');
    step(120);
    ok(z.state === 'mimic', 'one among the mannequins keeps still');
    place(-8, 0, -19.6, 0);
    step(150);
    ok(z.state !== 'mimic', 'until you turn your back close to it', z.state);
    ok(T.finite(), 'no invalid numbers');
    return T.results;
  });
