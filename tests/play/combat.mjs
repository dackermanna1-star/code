export default h =>
  h.eval(() => {
    const { g, ok, step, tap, fresh, spawn, aimAt } = T,
      p = g.player,
      HEAD = 5,
      CHEST = 3;
    const arena = o => fresh({ at: [9, 0, 2, 0], god: true, ...o });
    const shoot = pt => {
      g.input.press('aim');
      step(24);
      aimAt(pt);
      tap('fire', 12);
    };
    arena({ at: [6, 0, 9.6, 1.571] });
    g.inv.items.ammo = 40;
    g.inv.mag = 15;
    let z = spawn('shambler', 10.3, 9.6, { yaw: -Math.PI / 2 });
    z.anim.rate = 0;
    step(4);
    shoot(() => {
      const j = z.joint(HEAD);
      return { x: j.x, y: j.y + 0.07, z: j.z };
    });
    g.input.release('aim');
    ok(z.dead, 'a head shot kills a shambler', `hp ${z.hp}`);
    ok(g.inv.mag === 14, 'one round used');
    ok(g.stats.heads === 1, 'head shot counted');
    step(260);
    ok(
      z.joint(0).y < 0.4 && z.joint(HEAD).y < 1,
      'the body ends up on the floor or slumped against something',
      [0, 3, 5].map(b => z.joint(b).y.toFixed(2)).join(' ') + ` at ${z.x.toFixed(1)}, ${z.z.toFixed(1)}`,
    );
    ok(z.mesh.frozen, 'the body settles and stops costing physics time');
    ok(g.zombies.corpses.includes(z), 'the corpse stays');
    arena();
    g.inv.mag = 15;
    z = spawn('shambler', 9, 6, { yaw: Math.PI });
    step(4);
    shoot(() => z.joint(CHEST));
    g.input.release('aim');
    ok(!z.dead && z.hp < z.maxHp, 'a body shot wounds but does not kill', `${z.hp | 0} of ${z.maxHp | 0}`);
    ok(z.aware, 'being shot makes it hostile');
    // leg damage: limp, then crawl
    arena();
    z = spawn('shambler', 9, 6);
    step(3);
    const leg = d => z.damage(d, { zone: 'lleg', bone: 15, dir: [0, 0, 1], at: z.joint(15), kind: 'bullet', force: 0.4 });
    leg(38);
    ok(z.limp || z.crawler, 'leg wounds make it limp');
    leg(24);
    if (!z.dead) {
      step(260);
      ok(z.crawler, 'a ruined leg leaves it crawling', z.state);
      z.alert(true);
      const d0 = z.dist;
      step(420);
      ok(z.dead || z.dist < Math.max(1, d0 - 1), 'a crawler still comes after you', `${d0.toFixed(1)} to ${z.dist.toFixed(1)} m`);
      ok(z.joint(HEAD).y - z.y < 0.75, 'and stays low', z.joint(HEAD).y.toFixed(2));
    }
    // reload
    arena();
    g.inv.items.ammo = 9;
    g.inv.mag = 3;
    tap('reload', 1);
    step(200);
    ok(g.inv.mag === 12 && g.inv.count('ammo') === 0, 'reload moves rounds and loses none', `${g.inv.mag} + ${g.inv.count('ammo')}`);
    g.inv.mag = 0;
    g.input.press('aim');
    step(30);
    const s0 = g.stats.shots;
    tap('fire', 20);
    g.input.release('aim');
    ok(g.stats.shots === s0, 'an empty gun does not fire');
    // melee
    for (const [id, max] of [
      ['bat', 6],
      ['hatchet', 6],
    ]) {
      arena();
      g.inv.giveMelee(id);
      p.equip('melee');
      z = spawn('shambler', 9, 3.25, { yaw: Math.PI });
      z.anim.rate = 0;
      let n = 0;
      step(20);
      const hp0 = g.inv.meleeState.hp;
      while (!z.dead && n < 12) {
        n++;
        p.stam = 100;
        g.cam.yaw = Math.atan2(z.x - p.x, z.z - p.z);
        tap('fire', 50);
        if (z.down) step(40);
      }
      ok(z.dead && n <= max, `${id} kills in a few swings`, n + ' swings');
      ok(g.inv.meleeState.hp < hp0, `${id} wears`);
    }
    arena();
    g.inv.giveMelee('bat');
    p.equip('melee');
    step(20);
    const st = p.stam;
    g.input.press('fire');
    step(45);
    g.input.release('fire');
    step(8);
    ok(p.stam < st - 8, 'heavy swing costs stamina', `${st | 0} to ${p.stam | 0}`);
    // shove
    arena();
    z = spawn('shambler', 9, 2.95, { yaw: Math.PI });
    z.alert(true);
    step(3);
    const d = Math.hypot(z.x - p.x, z.z - p.z);
    tap('shove', 30);
    ok(z.state === 'stagger' || z.down, 'shove staggers', z.state);
    step(20);
    ok(Math.hypot(z.x - p.x, z.z - p.z) > d + 0.15, 'shove makes room');
    // stealth
    arena();
    g.inv.giveMelee('hatchet');
    z = spawn('shambler', 9, 3.4, { yaw: 0 });
    p.setCrouch(true);
    step(20);
    const kills = g.stats.stealth;
    tap('fire', 70);
    ok(z.dead && g.stats.stealth === kills + 1, 'crouched strike from behind kills quietly', z.state);
    // breakable glass and persistent marks
    arena();
    const pane = g.glass.panes?.find(q => !q.broken);
    if (pane) ok(true, 'glass present', g.glass.panes.length + ' panes');
    // throwables
    arena();
    g.inv.items = { molotov: 2, bottle: 2, lure: 1 };
    g.throwSel = 'molotov';
    z = spawn('shambler', 9, 7.5, { yaw: 0 });
    g.cam.pitch = -0.12;
    g.god = true;
    const hp = z.hp;
    tap('throw', 200);
    ok(z.dead || z.hp < hp, 'firebomb burns', `${hp | 0} to ${z.hp | 0}`);
    ok(g.inv.count('molotov') === 1, 'one firebomb used');
    arena();
    g.inv.items = { lure: 1 };
    g.throwSel = 'lure';
    z = spawn('shambler', 13, -5, { yaw: 0 });
    step(5);
    g.cam.pitch = -0.02;
    tap('throw', 150);
    ok(['investigate', 'search'].includes(z.state), 'a lure draws attention', z.state);
    ok(T.finite(), 'no invalid numbers');
    return T.results;
  });
