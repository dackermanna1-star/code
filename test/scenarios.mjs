// Each scenario drives the real game through the ?debug hooks in src/debug.js (G.run advances the simulation without drawing).
const J = JSON.stringify;
const immune = () => { const o = G.player.update; G.player.update = function (d, f) { o.call(this, d, f); this.heat = this.smoke = 0; return false; }; };
const still = () => { G.input = () => ({ x: 0, z: 0 }); };

export const SCENARIOS = {
  store: {
    async run({ t, ev }) {
      const s = await ev(() => { const it = G.items; let floating = 0, bad = 0; for (let i = 0; i < it.n; i++) { if (it.st[i] === 0 && !it.anch[i] && !it.supported(i)) floating++; if (!Number.isFinite(it.pos[i * 3] + it.pos[i * 3 + 1] + it.half[i * 3])) bad++; } return { n: it.n, floating, bad, doors: G.doors.list.length, types: new Set(it.type.slice(0, it.n)).size }; });
      t('over 70,000 stocked items', s.n > 70000, J(s)); t('nothing floats', s.floating === 0, J(s)); t('all positions finite', s.bad === 0); t('reach-in doors present', s.doors > 80); t('wide product range', s.types > 90, J(s));
      const quiet = await ev(() => G.run(3)); t('store is at rest', quiet.awake === 0, J(quiet)); t('idle logic is cheap', quiet.avg < 4, `avg ${quiet.avg} ms`);
      const px = await ev(() => { G.put(-1, 21.5, 0, -0.05); G.run(0.2); return new Promise((r) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 96; c.height = 54; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 96, 54); const d = g.getImageData(0, 0, 96, 54).data; let l = 0, sat = 0; for (let i = 0; i < d.length; i += 4) { l += d[i + 1]; if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 70) sat++; } r({ mean: l / (d.length / 4), sat: sat / (d.length / 4) }); }; im.src = G.shot(0.016, 3); }); });
      t('frame is lit, not blown out', px.mean > 60 && px.mean < 215, J(px)); t('packaging is colourful', px.sat > 0.04, J(px));
    },
  },
  hands: {
    async run({ t, ev }) {
      await ev(still); const g = await ev(async () => { G.put(-1, 19.5, 0, -0.35); await G.run(0.3); G.tools.aim(); G.tools.down(); G.tools.up(); await G.run(1); const h = G.tools.held; return { h, d: h < 0 ? 0 : Math.hypot(G.items.pos[h * 3] - G.player.pos.x, G.items.pos[h * 3 + 2] - G.player.pos.z) }; });
      t('picks up an item', g.h >= 0, J(g)); t('carries it in front', g.d > 0.5 && g.d < 2, J(g));
      const th = await ev(async () => { const h = G.tools.held; G.player.look(Math.PI * 0.9, -0.3); await G.run(0.9); const kept = G.tools.held === h; G.tools.down(); await G.run(0.9); G.tools.up(); await G.run(3); const k = h * 3, p = G.items.pos; return { kept, far: Math.hypot(p[k] - G.player.pos.x, p[k + 2] - G.player.pos.z), y: p[k + 1], st: G.items.st[h] }; });
      t('survives a fast turn', th.kept); t('a full throw flies', th.far > 4, J(th)); t('lands on something and sleeps', th.y < 2.5 && th.y > 0 && th.st === 0, J(th));
      const pull = await ev(async () => { G.put(-1, 19.2, 0, -0.75); await G.run(0.2); G.tools.aim(); G.tools.down(); G.tools.up(); await G.run(0.3); const n = G.items.awake.length; G.tools.alt(); await G.run(4); let floating = 0; G.items.query(-1, 1, 17.3, 2, 1.2, 1.2, (i) => { if (G.items.st[i] === 0 && !G.items.anch[i] && !G.items.supported(i)) floating++; }); return { n, floating }; });
      t('pulling from a low layer drops the stack', pull.n > 3, J(pull)); t('no item is left hanging', pull.floating <= 1, J(pull));
      const ram = await ev(async () => { G.put(3, 20.5, 0, -0.2); await G.run(0.2); G.input = () => ({ x: 0, z: -1, run: true }); let m = 0; for (let k = 0; k < 8; k++) { await G.run(0.15, 1 / 60); m = Math.max(m, G.items.awake.length); } return { m, z: G.player.pos.z }; });
      t('running into stock knocks it loose', ram.m > 0, J(ram)); t('player is blocked by the pallet', ram.z > 17, J(ram));
    },
  },
  carts: {
    async run({ t, ev }) {
      await ev(still); const r = await ev(async () => { const it = G.items, c = G.nearest(6.4, 0.5, 20.6, (d) => d.id === 'cart'), k = c * 3; let b = -1; it.query(-1, 0.9, 17.3, 0.9, 0.5, 0.4, (i) => { if (it.types[it.type[i]].id === 'greenbag') b = i; }); it.wake(b).setTranslation({ x: it.pos[k], y: 1, z: it.pos[k + 2] }, true); await G.run(1.5); G.put(it.pos[k] + 1.2, it.pos[k + 2], Math.PI / 2, -0.5); G.tools.aim(); G.tools.use(); await G.run(0.5); const x0 = it.pos[k]; G.input = () => ({ x: 0, z: -1 }); await G.run(2); return { cart: G.tools.cart === c, moved: Math.hypot(it.pos[k] - x0), dx: Math.abs(it.pos[b * 3] - it.pos[k]), dz: Math.abs(it.pos[b * 3 + 2] - it.pos[k + 2]), y: it.pos[b * 3 + 1] }; });
      t('cart can be taken', r.cart, J(r)); t('cart rolls', r.moved > 1.5, J(r)); t('goods ride along inside it', r.dx < 0.4 && r.dz < 0.5 && r.y > 0.3, J(r));
      const w = await ev(async () => { const it = G.items, i = G.nearest(-27, 1, 2, (d) => d.mat === 'alcohol'); it.wake(i).setTranslation({ x: 2, y: 3.5, z: 25 }, true); await G.run(1.5); return { broken: it.collapsed[i], spills: G.fire.spills.length }; });
      t('dropped spirits smash and spill', w.broken && w.spills === 1, J(w)); const l = await ev(async () => { G.fire.touch(2, 0.1, 25, 0.4); await G.run(1); return { pools: G.fire.pools.length, spills: G.fire.spills.length }; }); t('the spill burns when touched by fire', l.pools === 1 && l.spills === 0, J(l));
      const d = await ev(async () => { const q = G.doors.list[30], s = q.face > 0 ? 1 : -1; G.input = () => ({ x: 0, z: 0 }); G.tools.letGo(); G.put(q.x + s * 1.7, q.z, (s * Math.PI) / 2, -0.12); await G.run(0.2); G.tools.aim(); G.tools.use(); await G.run(1.4); const open = q.a, fog = q.fog; await G.run(11); return { open, fog, shut: q.a }; });
      t('freezer door swings open', d.open > 1.2, J(d)); t('glass fogs while open', d.fog > 0.05, J(d)); t('door closes itself', d.shut === 0, J(d));
    },
  },
  fire: {
    slow: 2,
    async run({ t, ev }) {
      await ev(immune); await ev(still); await ev(() => { G.put(-1, 30, 0, 0); G.fire.ignite(G.nearest(-1, 0.5, 18.4, (d) => d.matDef.ig < 900), true); });
      const a = await ev(() => G.run(30, 1 / 20)), b = await ev(() => G.run(35, 1 / 20)), c = await ev(() => G.run(40, 1 / 20));
      t('starts small', a.hrr > 0.5 && a.hrr < 9, `${a.hrr} MW at 30 s`); t('accelerates', b.hrr > a.hrr * 3 && b.hrr < 60, `${b.hrr} MW at 65 s`); t('becomes a major fire', c.hrr > 45, `${c.hrr} MW at 105 s`);
      t('smoke layer banks down', c.layer < 9, `${c.layer} m`); t('items are consumed', c.burned > 30, `${c.burned}`); t('fire lights the room', c.lit > 2, `${c.lit} lights`); t('logic stays affordable', c.avg < 14, `avg ${c.avg} ms, max ${c.max} ms on this machine`);
    },
  },
  suppression: {
    slow: 1,
    async run({ t, ev }) {
      await ev(immune); await ev(still); const lit = await ev(async () => { G.put(-1, 19.2, 0, -0.35); G.tools.select(1); await G.run(0.4); G.tools.down(); let s = 0; while (!G.fire.stats.burning && s < 12) { await G.run(0.5); s += 0.5; } G.tools.up(); await G.run(6); return { s, burning: G.fire.stats.burning }; });
      t('torch ignites stock within seconds', lit.s < 12 && lit.burning > 0, J(lit));
      const ext = await ev(async () => { G.tools.select(3); await G.run(0.3); G.tools.down(); for (let k = 0; k < 10; k++) { G.player.yaw = 0.2 * Math.sin(k * 2); G.player.pitch = -0.35 + 0.1 * Math.cos(k * 3); await G.run(0.5); } G.tools.up(); await G.run(1); return { burning: G.fire.stats.burning, powder: G.tools.powder }; });
      t('extinguisher knocks down a small fire', ext.burning < Math.max(2, lit.burning * 0.4), J([lit, ext])); t('extinguisher runs down', ext.powder < 0.85 && ext.powder > 0.4, J(ext));
      const f = await ev(async () => { G.tools.select(2); G.put(8, 27, 0, 0); await G.run(0.3); G.tools.throwFlare(6); await G.run(2); return { live: G.tools.live.length, burners: G.fire.burners.length, left: G.tools.flares }; }); t('flare is thrown and burns', f.live === 1 && f.burners === 1 && f.left < 8, J(f));
    },
  },
  sprinklers: {
    slow: 3,
    // the same three ignitions twice: once with the system armed, once without
    async run({ t, ev, restart }) {
      const burn = async (armed) => { await ev(immune); await ev(still); return ev(async (armed) => { G.fire.autoSprinklers = armed; for (const x of [-8, 2, 9]) G.fire.ignite(G.nearest(x, 0.6, 12, (d) => d.matDef.ig < 900), true); let opened = 0, r; for (let k = 0; k < 13; k++) { r = await G.run(10, 1 / 20); if (r.heads && !opened) opened = (k + 1) * 10; } return { opened, heads: r.heads, water: r.water, end: r.hrr, burned: r.burned }; }, armed); };
      const on = await burn(true); await restart(); const off = await burn(false);
      t('sprinklers open on their own', on.opened > 0, J(on)); t('water flows', on.water > 50, J(on)); t('they stay shut when not armed', off.heads === 0, J(off)); t('fire is at most half the size with sprinklers', on.end < off.end * 0.5, J([on, off]));
    },
  },
  racks: {
    slow: 2,
    async run({ t, ev }) {
      await ev(immune); await ev(still); const r = await ev(async () => { const it = G.items, i = G.nearest(-22, 0.5, 0, (d, i) => d.mat === 'cardboard' && d.arch === 'box' && it.pos[i * 3] < -19 && it.pos[i * 3 + 1] < 0.7); G.fire.ignite(i, true); let y = 0, fail = 0, r; for (let k = 0; k < 6; k++) { r = await G.run(22, 1 / 20); for (const j of G.fire.hot) if (it.burning[j]) y = Math.max(y, it.pos[j * 3 + 1]); fail = G.fire.collapsedSteel; if (fail) break; } return { hrr: r.hrr, y, fail, burned: r.burned }; });
      t('fire climbs the racking', r.y > 3.5, J(r)); t('steel weakens and fails', r.fail > 0, J(r));
      const m = await ev(async () => { const it = G.items, w = G.nearest(-22, 1, 0, (d) => d.mat === 'water'), k = G.nearest(12, 1, 12, (d) => d.id === 'tree'); G.fire.heat(w, 5000); G.fire.heat(k, 900); await G.run(4); return { water: it.burning[w], tree: it.burning[k], fuel: it.fuel[k] }; }); t('water does not burn', !m.water, J(m)); t('dry tree goes up fast', m.tree && m.fuel < 0.95, J(m));
    },
  },
  player: {
    async run({ t, ev }) {
      const w = await ev(async () => { G.put(-1, 26, 0, 0); const walk = async (i, s) => { const z = G.player.pos.z, x = G.player.pos.x; G.input = () => i; await G.run(s, 1 / 60); return Math.hypot(G.player.pos.x - x, G.player.pos.z - z) / s; }; const v = await walk({ x: 0, z: -1 }, 1.5); G.put(-1, 26, 0, 0); const run = await walk({ x: 0, z: -1, run: true }, 1); G.put(-1, 24, 0, 0); let top = 0; G.input = () => ({ x: 0, z: 0, jump: true }); for (let k = 0; k < 10; k++) { await G.run(0.05, 1 / 60); top = Math.max(top, G.player.pos.y); } G.input = () => ({ x: 0, z: 0, crouch: true }); await G.run(1); return { v, run, top, eye: G.player.eye }; });
      t('walks at walking pace', w.v > 2.2 && w.v < 3.3, J(w)); t('runs faster', w.run > 4 && w.run < 6, J(w)); t('jumps a believable height', w.top > 0.35 && w.top < 1, J(w)); t('crouches', w.eye < 1.2, J(w));
      const wall = await ev(async () => { G.put(0, 34, Math.PI, 0); G.input = () => ({ x: 0, z: -1, run: true }); await G.run(2.5, 1 / 60); return G.player.pos; }); t('walls are solid', Math.abs(wall.z) < 36.5 && wall.y < 0.5, J(wall));
      const ko = await ev(async () => { G.input = () => ({ x: 0, z: 0 }); G.player.smoke = 1.04; await G.run(0.2); const out = G.out, black = document.querySelector('.blackout').classList.contains('show'); await new Promise((r) => setTimeout(r, 4500)); await G.run(0.3); return { out, black, back: !G.out, smoke: G.player.smoke }; }); t('smoke knocks you out, then you wake at the entrance', ko.out && ko.black && ko.back && ko.smoke < 0.2, J(ko));
      const p = await ev(async () => { G.togglePower(); await G.run(2.5); const off = [G.pipe.lampLevel, G.pipe.exposure]; G.togglePower(); await G.run(5); return { off, on: G.pipe.lampLevel }; }); t('breaker cuts the lights and eyes adapt', p.off[0] === 0 && p.off[1] > 2.5, J(p)); t('lights warm back up', p.on > 0.98, J(p));
    },
  },
  interface: {
    real: true, slow: 1,
    async run({ p, t }) {
      await p.waitForSelector('.menu:not([hidden]) .go', { timeout: 60000 }); const vis = (s) => p.locator(s).first().isVisible();
      t('title appears', await vis('.menu h1')); await p.click('[data-page=controls]'); t('controls page opens', await vis('.keys')); await p.click('[data-page=settings]'); t('settings page opens', await vis('.rows')); await p.click('.go');
      await p.waitForFunction(() => !document.querySelector('.hud').hidden, null, { timeout: 15000 }); t('mouse is captured', await p.evaluate(() => !!document.pointerLockElement)); await p.keyboard.press('3'); await p.waitForFunction(() => /Flares/.test(document.querySelector('.tool.on')?.textContent), null, { timeout: 15000 }).then(() => t('number keys change tool', true), () => t('number keys change tool', false));
      await p.keyboard.press('k'); await p.waitForFunction(() => /Sprinklers armed/.test(document.querySelector('.toast').textContent), null, { timeout: 15000 }).then(() => t('sprinkler key works', true), () => t('sprinkler key works', false));
      await p.evaluate(() => document.exitPointerLock()); await p.waitForFunction(() => !document.querySelector('.menu').hidden, null, { timeout: 15000 }); t('losing the mouse pauses', await vis('.menu .go')); t('saved settings persist', await p.evaluate(() => JSON.parse(localStorage.getItem('after-hours')).sprinklers === true));
    },
  },
};
