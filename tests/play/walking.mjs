// how the body moves: feet that stand still while they carry weight, a steady pace, no jolts, one footstep per foot in turn
export default h =>
  h.eval(() => {
    const { g, ok, step, place, fresh, spawn } = T,
      p = g.player,
      J = (R, b) => [R.P[b * 3], R.P[b * 3 + 1], R.P[b * 3 + 2]],
      flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
    // walks for n frames and measures from frame `from` on
    const watch = (who, n, keys, from = 60) => {
      const at = [],
        feet = who.feet;
      step(n, keys, () => {
        who.onScreen = true;
        at.push({
          x: who.x,
          y: who.y,
          z: who.z,
          foot: feet.map(f => [J(who.rig, f.j), J(who.rig, f.toe), !!f.down]),
          body: [0, 5, 9, 13].map(b => J(who.rig, b)),
        });
      });
      let way = 0,
        slide = 0,
        jolts = 0,
        slow = 99,
        landings = '';
      const low = [[], []];
      for (let i = from; i < at.length; i++) {
        const a = at[i],
          b = at[i - 1],
          v = Math.hypot(a.x - b.x, a.z - b.z);
        way += v;
        slow = Math.min(slow, v * 60);
        a.foot.forEach((f, s) => {
          const was = b.foot[s];
          low[s].push(Math.min(f[0][1] - a.y - who.def.ankle, f[1][1] - a.y - who.def.toeH));
          if (f[2] && was[2]) slide += Math.min(flat(f[0], was[0]), flat(f[1], was[1]));
          if (f[2] && !was[2]) landings += 'LR'[s];
        });
        // a jolt is a sudden change of acceleration of hips, head or hands
        a.body.forEach((_, k) => {
          const q = [0, 1, 2, 3].map(d => at[i - d]),
            c = [1, -3, 3, -1],
            sum = [0, 1, 2].map(e => q.reduce((t, o, d) => t + c[d] * (o.body[k][e] - [o.x, o.y, o.z][e]), 0));
          if (Math.hypot(...sum) * 60 > 0.6) jolts++;
        });
      }
      const gap = Math.max(...low.map(l => Math.abs(l.sort((x, y) => x - y)[Math.floor(l.length * 0.1)])));
      return { speed: (way / (at.length - from)) * 60, slow, slide: (slide / way) * 100, jolts, gap: gap * 100, landings };
    };
    const say = m =>
      `slide ${m.slide.toFixed(1)} cm/m, gap ${m.gap.toFixed(1)} cm, jolts ${m.jolts}, slowest ${m.slow.toFixed(2)} of ${m.speed.toFixed(2)} m/s, ${m.landings}`;
    for (const [name, keys, lo, hi] of [
      ['walk', ['fwd', 'walk'], 1.3, 1.6],
      ['jog', ['fwd'], 2.7, 3.1],
      ['sprint', ['fwd', 'sprint'], 4.2, 4.8],
      ['walk backwards', ['back', 'aim'], 0.8, 1.5],
    ]) {
      fresh({ god: true, at: name === 'walk backwards' ? [-4, 0, -2.5, 1.571] : [-16.4, 0, -2.5, 1.571] });
      step(20);
      const m = watch(p, name === 'sprint' ? 170 : 220, keys);
      ok(m.speed > lo && m.speed < hi && m.slow > m.speed * 0.95, name + ': steady pace', say(m));
      ok(m.slide < 6 && m.gap < 1.5, name + ': feet stand on the floor and stay put', say(m));
      ok(m.jolts < 3, name + ': no jolts', say(m));
      ok(m.landings.length >= 4 && !/LL|RR/.test(m.landings), name + ': left and right foot land in turn', m.landings);
    }
    // setting off, stopping and setting off again
    fresh({ god: true, at: [-16.4, 0, -2.5, 1.571] });
    step(20);
    const go = watch(p, 60, ['fwd'], 3),
      halt = watch(p, 60, [], 3);
    ok(go.jolts + halt.jolts < 4, 'setting off and stopping without a jolt', `${go.jolts} and ${halt.jolts}`);
    // both kinds of stairs, both ways, at an even pace
    for (const [name, x, y, z, yaw, up] of [
      ['up the escalator', 0.2, 0, 1.15, 1.571, 5.4],
      ['down the escalator', 11.9, 5.4, -1.15, -1.571, 0],
      ['up the back stairs', 32.7, 0, -26.8, 0, 2.7],
    ]) {
      for (const keys of [['fwd'], ['fwd', 'sprint']]) {
        fresh({ god: true });
        place(x, y, z, yaw);
        step(10);
        let slow = 99,
          n = 0;
        step(400, keys, i => {
          if (i > 30) slow = Math.min(slow, Math.hypot(p.vx, p.vz));
          n = i;
          return Math.abs(p.y - up) > 0.1;
        });
        ok(
          Math.abs(p.y - up) < 0.15 && slow > 2.4,
          `${name}, ${keys.at(-1) === 'sprint' ? 'sprinting' : 'jogging'}, without catching`,
          `height ${p.y.toFixed(2)} after ${(n / 60).toFixed(1)} s, slowest ${slow.toFixed(2)} m/s`,
        );
      }
    }
    // the infected stand on the same floor
    for (const type of ['shambler', 'dragger', 'runner']) {
      fresh({ god: true, at: [-15, 0, -2.5, 1.571] });
      const z = spawn(type, -3, -2.5, { yaw: -1.571 });
      z.alert(true);
      const m = watch(z, 150, []);
      ok(m.speed > 0.3 && m.gap < 2.5 && m.slide < 14, type + ': feet stand on the floor', say(m));
    }
    return T.results;
  });
