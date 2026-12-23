export default h =>
  h.eval(async () => {
    const { g, ok, step, tap, place, fresh } = T,
      p = g.player,
      { ITEMS, RECIPES, UPGRADES } = await import('/src/data/items.js'),
      I = g.inv;
    // stand where an interaction is reachable, facing it
    const reach = o => {
      const W = g.world;
      for (const r of [0.7, 0.9, 1.1, 0.5])
        for (let a = 0; a < 24; a++) {
          const x = o.x + Math.sin(a * 0.2618) * r,
            z = o.z + Math.cos(a * 0.2618) * r,
            gr = W.ground(x, o.y + 0.3, z, 1.9);
          if (gr.y < -1 || o.y - gr.y > 2.2 || W.overlap(x, gr.y, z, 0.27, 1.7)) continue;
          const n = g.nav.node(x, gr.y, z, 1.2);
          if (n < 0) continue;
          place(x, gr.y, z, Math.atan2(o.x - x, o.z - z));
          step(2);
          if (g.interact.cur === o) return true;
        }
      return false;
    };
    fresh();
    const L = g.interact.list;
    let bad = [];
    const sweep = types => {
      for (const o of g.interact.list.filter(o => types.includes(o.type))) {
        I.items = {};
        if (!reach(o)) bad.push(`${o.type} ${o.id ?? o.key} at ${o.x.toFixed(1)}, ${o.y.toFixed(1)}, ${o.z.toFixed(1)}`);
      }
    };
    g.interact.placeFuses([...g.view.L.pois.fuses.keys()]);
    sweep(['fuse', 'note', 'pickup']);
    g.interact.placeFuses([]);
    for (const o of g.interact.list) {
      if (o.type === 'pickup') o.taken = true;
      if (o.type === 'note') g.inv.notes?.add?.(o.id);
    }
    sweep(['container']);
    ok(bad.length === 0, 'everything lootable can be reached', bad.join(' ') || L.length + ' things');
    fresh();
    const c = L.find(o => o.type === 'container');
    reach(c);
    I.items = { torch: 1 };

    step(70, ['use']);
    ok(c.c.opened, 'holding E searches a container');
    let total = 0;
    fresh();
    for (const o of L.filter(o => o.type === 'container')) {
      I.items = {};
      I.chits = 0;
      o.run();
      total += Object.values(I.items).reduce((a, b) => a + b, 0) + I.chits;
      g.menus.shut();
    }
    ok(total > 80, 'the mall holds a useful amount of supplies', total + ' units');
    fresh();
    I.items = {};
    for (const k in ITEMS) if (ITEMS[k].k !== 'key') for (let i = 0; i < 40; i++) I.add(k, 5, true);
    ok(I.weight() <= I.cap() + 1e-6, 'weight limit holds', `${I.weight().toFixed(1)} of ${I.cap()} kg`);
    fresh();
    I.items = { bandage: 1 };
    p.hp = 40;
    p.bleed = 20;
    tap('heal', 240);
    ok(p.hp > 55 && p.bleed <= 0 && I.count('bandage') === 0, 'a bandage heals, stops bleeding and is used up', `${p.hp | 0} hp`);
    fresh();
    p.bleed = 26;
    step(180);
    ok(p.hp < 99, 'bleeding costs health', p.hp.toFixed(1));
    fresh();
    I.items = { rag: 9, alcohol: 9, tape: 9, scrap: 20, elec: 9, bottle: 5 };
    for (const r of RECIPES.filter(r => r.out)) {
      I.items = { ...r.need };
      ok(I.craft(r) && I.count(r.out) > 0, 'craft ' + ITEMS[r.out].n);
    }
    for (const u of UPGRADES) {
      I.items = { ...u.need };
      I.up = {};
      I.supHp = 0;
      ok(I.upgrade(u), 'fit ' + u.n);
    }
    bad = []; // notes, menus and the world while a menu is open
    fresh();
    for (const o of L.filter(o => o.type === 'note')) {
      o.run();
      if (g.menus.cur !== 'note') bad.push(o.id);
      g.menus.shut();
    }
    ok(!bad.length, 'every note opens');
    bad = [];
    for (const m of ['bag', 'bench', 'trade', 'stash', 'map', 'pause', 'settings', 'controls', 'credits']) {
      g.menus.open(m);
      const n = document.querySelector('.screen').textContent.length;
      if (n < 20) bad.push(m);
      g.menus.shut();
    }
    ok(!bad.length, 'every screen opens', bad.join(' '));
    ok(g.mode === 'play', 'closing returns to play', g.mode);
    // doors
    bad = [];
    for (const d of g.doors.list.filter(d => !d.shutter && !d.secret)) {
      fresh();
      I.items = {};
      if (d.lock) {
        d.use(p);
        step(30);
        if (!d.closed) bad.push(d.label + ' opened without its key');
        I.items = { key_maint: 1, key_sec: 1 };
        I.giveMelee('crowbar');
      }
      d.use(p);
      step(120);
      if (d.closed) bad.push(d.label);
    }
    ok(!bad.length, 'doors respect locks and open', bad.join(', '));
    // saving
    fresh();
    I.items = { ammo: 21, bandage: 2, torch: 1, pistol: 1 };
    I.mag = 7;
    I.chits = 33;
    I.up = { grip: 1 };
    I.giveMelee('hatchet', 12);
    I.stash = { water: 2 };
    p.hp = 61;
    g.director.clock = 12.5;
    g.director.day = 3;
    const k = L.find(o => o.type === 'container');
    k.run();
    const items = JSON.stringify(I.items);
    g.save();
    const s = g.peekSave();
    g.start(null, 'hard');
    g.start(JSON.parse(JSON.stringify(s)));
    ok(
      JSON.stringify(I.items) === items && I.mag === 7 && I.chits >= 33 && I.up.grip && I.meleeState?.hp === 12 && I.stash.water === 2,
      'inventory survives save and load',
      JSON.stringify(I.items),
    );
    ok((p.hp | 0) === 61 && g.director.day === 3 && Math.abs(g.director.clock - 12.5) < 0.2, 'health and time survive');
    ok(L.find(o => o.id === k.id).c.opened, 'searched containers stay searched');
    return T.results;
  });
