// The whole run, start to credits, with the same systems a player uses.
export default h =>
  h.eval(() => {
    const { g, ok, step, place, fresh } = T,
      p = g.player,
      D = () => g.director,
      L = () => g.interact.list,
      P = g.view.L.pois;
    const use = (o, hold) => {
      const W = g.world;
      for (const r of [0.7, 0.95, 1.2])
        for (let a = 0; a < 24; a++) {
          const x = o.x + Math.sin(a * 0.2618) * r,
            z = o.z + Math.cos(a * 0.2618) * r,
            gr = W.ground(x, o.y, z, 1.9);
          if (gr.y < -1 || W.overlap(x, gr.y, z, 0.27, 1.7)) continue;
          place(x, gr.y, z, Math.atan2(o.x - x, o.z - z));
          step(2);
          if (g.interact.cur !== o) continue;
          step(hold, ['use']);
          step(2);
          return true;
        }
      return false;
    };
    fresh({ god: true, populated: true });
    ok(D().obj === 'fuses', 'starts by looking for fuses');
    const fuses = L().filter(o => o.type === 'fuse');
    ok(fuses.length === 5, 'five fuses hidden, three needed');
    for (const f of fuses.slice(0, 3)) use(f, 3);
    ok(g.inv.count('fuse') === 3 && D().obj === 'power', 'three fuses found', D().obj);
    const panel = L().find(o => o.label?.() === 'Main panel');
    use(panel, 110);
    ok(g.flags.power && D().obj === 'radio', 'the mains come on', D().obj);
    step(200);
    ok(g.view.gain.power > 0.9, 'lights are lit', g.view.gain.power);
    ok(g.zombies.list.length > 6, 'and everything heard it', g.zombies.list.length + ' infected');
    const save = JSON.parse(JSON.stringify(g.peekSave()));
    g.start(save);
    g.god = true;
    ok(g.flags.power && D().obj === 'radio', 'progress survives a reload');
    const radio = L().find(o => o.label?.() === 'Radio, channel 6');
    use(radio, 90);
    ok(g.flags.called && D().obj === 'hold', 'Ashford answers', D().obj);
    let t = step(60 * 60 * 6, [], () => !D().night);
    ok(D().night, 'night falls soon after', (t / 60).toFixed(0) + ' s');
    const day = D().day;
    place(P.start.x, P.start.y, P.start.z, 3.1);
    let peak = 0;
    t = step(60 * 60 * 9, [], () => {
      peak = Math.max(peak, g.zombies.list.filter(z => z.aware).length);
      for (const z of g.zombies.list)
        if (z.aware && z.stT > 5 && z.dist < 3) z.damage(500, { zone: 'head', bone: 5, dir: [0, 0, 1], at: z.joint(5), kind: 'bullet', force: 1, from: p });
      return D().night;
    });
    ok(!D().night && D().day === day + 1, 'the night ends', `${(t / 60).toFixed(0)} s`);
    ok(peak >= 2, 'and it was dangerous', `up to ${peak} hunting at once, ${g.zombies.kills} killed`);
    ok(g.flags.truck && D().obj === 'exit', 'the truck is at the entrance', D().obj);
    const truck = L().find(o => o.label?.() === 'Relief truck');
    ok(use(truck, 80), 'the exit can be reached');
    step(30);
    ok(g.menus.cur === 'end', 'the run ends', g.menus.cur);
    g.endless();
    step(30);
    ok(g.mode === 'play' && D().obj === 'endless', 'and can go on after the credits', g.mode);
    ok(T.finite(), 'no invalid numbers');
    return T.results;
  });
