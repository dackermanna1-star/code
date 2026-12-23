// Runs the night: an ordered list of beats, each with a clock time. The clock never passes the next beat until the current one has finished.
import * as THREE from 'three';
import { bus, rand, pick } from '../core/events.js';
import { at } from '../core/clock.js';
import { ordinary } from './phase1.js';
import { strange } from './phase2.js';
import { road } from './phase3.js';
import { changed } from './phase4.js';
import { last } from './phase5.js';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Story {
  constructor(g) { this.g = g; this.thoughts = []; this.scene = null; this.quiet = false; this.i = 0; this.beats = [...ordinary, ...strange, ...road, ...changed, ...last].map(b => ({ ...b, at: typeof b.at === 'string' ? at(...b.at.split(':').map(Number)) : b.at })); }
  get busyTalk() { return !!this.g.phones.live; }
  build() {
    const g = this.g, f = g.flags, I = g.inter;
    I.add({ id: 'punch', pos: V(4.45, 1.5, -11.75), half: [.2, .25, .12], label: () => (g.flags.canPunchOut ? 'Punch out' : g.flags.frankGone && !g.flags.punched ? 'Punch in' : null), use: () => { g.audio.play('stamp', { gain: .9 }); if (g.flags.canPunchOut) { g.flags.canPunchOut = false; bus.emit('punchout'); } else { g.flags.punched = true; g.tasks.done('punch'); bus.emit('punched'); } } });
    I.add({ id: 'board', pos: V(-4.85, 1.6, -9.15), half: [.5, .45, .08], label: () => (g.flags.boonePosted && !g.docs.read.has('boone') ? 'Read the new flyer' : g.clock.min > 60 && !g.evidence.has('flyer') ? 'Look under the flyers' : 'Bulletin board'), use: () => { if (g.flags.boonePosted && !g.docs.read.has('boone')) { g.docs.read.add('boone'); return g.docs.open('boone'); } if (g.clock.min > 60 && !g.evidence.has('flyer')) return g.docs.find('flyer'); g.ui.think('Church supper. Firewood, cheap. A lost beagle named Duke, 1992.'); } }); void f; return this;
  }
  notice(t) { if (!this.thoughts.includes(t)) this.thoughts.push(t); this.g.ui.think(t); }
  /** side jobs that put work into the world; restart() re-creates the unfinished ones after a load */
  job(id, silent) {
    const g = this.g, c = g.chores, T = (n, t, total) => g.tasks.add(n, t, { total, silent }); switch (id) {
      case 'mop': for (const [k, x, z, s] of [['coffee', 5.85, -3.5, 1], ['soda', -1.4, -5.6, 1.15], ['mud', 1.7, -2.0, 1.2]]) c.spill({ kind: k, x, z, w: s, seed: x * 7, task: 'mop' }); return T('mop', 'Mop the floor', 3);
      case 'mop2': for (const [k, x, z, s] of [['mud', 1.4, -1.9, 1.3], ['water', 2.4, -3.6, 1.1]]) c.spill({ kind: k, x, z, w: s, seed: z * 3, task: 'mop2' }); return T('mop2', 'Mop up the rain', 2);
      case 'stock_snack': return T('stock_snack', 'Fill the chip rack', c.deplete('snack', 12)); case 'stock_drinks': return T('stock_drinks', 'Restock the coolers', c.deplete('cooler', 12)); case 'stock_smokes': return T('stock_smokes', 'Fill the cigarette rack', c.deplete('tobacco', 8));
      case 'trash': c.cans.slice(0, 3).forEach(q => { q.full = true; q.bag.visible = true; }); return T('trash', 'Take the trash to the dumpster', 3);
      case 'windows': return T('windows', 'Wipe the front glass', c.dirtyWindows()); case 'litter': [[-4.5, 5.6], [6.8, 7.8], [11.8, 9.4], [-9.4, 9.2], [2.2, 20], [9, 13]].forEach(([x, z], i) => c.addLitter(x, z, i)); return T('litter', 'Pick up litter in the lot', 6);
      case 'supplies': g.coffee.grounds = 0; return T('supplies', 'Bring coffee supplies from Storage'); case 'coffee': return T('coffee', 'Brew a fresh pot'); case 'cams': return T('cams', 'Look over the cameras, office');
    }
  }
  async start() { // from the car, 11:24 PM, or from a saved beat
    const g = this.g; if (this.i === 0 && !g.flags.punched) await this.intro(); await this.loop();
  }
  async loop() {
    const g = this.g, co = g.co; g.clock.running = true; for (; this.i < this.beats.length; this.i++) { const b = this.beats[this.i]; if (b.when && !b.when(g)) continue; g.clock.limit = b.at; await co.until(() => g.clock.min >= b.at - .01 && !g.phones.live && !g.ui.modal); g.clock.limit = this.beats[this.i + 1]?.at ?? b.at + 10; if (!b.side) { this.scene = b.id; g.save.write(); } await b.run(g, this); this.scene = null; }
  }
  // ---- 11:24 PM
  async intro() {
    const g = this.g, co = g.co, f = g.flags; g.clock.min = -6; g.clock.running = false; g.radio.wait = 1; const car = new g.Vehicle(g, 'old'); await co.of(car.ready); const s = g.world.anchors.park1; car.place(s.x, s.z + .15, Math.PI); car.dest = 'park1'; car.collider(true); const fr = await g.customers.make('frank', -5.15, -2.35, Math.PI / 2); this.frank = fr; g.player.teleport(-14.7, -3.4, -2.2); g.player.pitch = -.03; g.player.frozen = true;
    g.ui.cardText('October 22, 1999', 'Route 9, Harlan County, Pennsylvania. Eleven weeks since the plant let everybody go. The ad said nights, cash, no experience.'); await co.wait(6.5); g.ui.cardText(); await co.wait(1); g.audio.play('car_door_close', { gain: .5 }); g.player.frozen = false; g.ui.hud(true); await g.ui.fade(0, 3); g.ui.hint('W A S D to walk, mouse to look, Shift to run', 7); g.tasks.add('meet', 'Go inside and meet Frank Miller');
    await co.until(() => g.player.room === 1 && g.player.pos.z < -.8); fr.look = true; fr.faceTo(g.player.pos.x, g.player.pos.z); await co.until(() => Math.hypot(g.player.pos.x + 3.3, g.player.pos.z + 2.3) < 3.4, 12); this.scene = 'intro'; const S = (b, q) => g.talk.say('frank/intro.' + b, { c: fr, ...q }); g.tasks.done('meet'); await S('a'); await S('b'); await S('c');
    const r = await g.talk.ask({ ok: 'It\u2019s closed. Got it.', why: 'Why is it closed?' }); if (r === 'why') await S('why'); await S('d'); await S('e'); const q = await g.talk.ask({ who: 'What happened to the last guy?', ok: 'See you at six.' }, { secs: 10, silent: 'ok' }); if (q === 'who') await S('last');
    f.frankGone = true; g.tasks.add('punch', 'Punch in. Time clock, break room'); g.tasks.add('list', 'Read Frank\u2019s list by the window', { silent: true }); this.scene = null; g.ui.hint('J opens the journal, Tab your pockets', 6); co.run(async () => { await co.wait(1); fr.look = false; await g.customers.exit(fr, car, {}); await co.wait(16); });
    await co.until(() => f.punched || (f.readList && g.tasks.open('list') && g.tasks.done('list') && false)); g.tasks.cancel('list'); g.clock.min = 0; g.ui.note('11:30 PM', 'On the clock');
  }
  /** Sammy's mother. Called from Phones.dial */
  async ruth(p) {
    const g = this.g, f = g.flags, S = (b, o) => g.talk.say('ruth/call.' + b, { mode: 'phone', ...o }); this.scene = 'ruth'; try { await S('a'); const met = f.metBoy; let r = await g.talk.ask(met ? { sammy: 'Sammy asked me to call. He says he\u2019s still here.', wrong: 'Sorry. Wrong number.' } : { wrong: 'Sorry. Wrong number.' }); await S(r === 'sammy' ? 'r_sammy' : 'r_wrong'); if (r === 'sammy') await S('r_wrong', { only: 0 }); await S('b'); await S('c'); r = await g.talk.ask({ still: 'He still is. Red raincoat. By the phone.', sorry: 'I\u2019m sorry.' }); if (r === 'still') { await S('r_still'); f.message = true; } else { await S('r_sorry'); f.message = true; } f.ruthDone = true; g.tasks.done('ruth'); g.tasks.add('tellboy', 'Give Sammy the message. By the payphone'); this.notice('Red raincoat. She never told anybody about the raincoat.'); } finally { this.scene = null; } g.co.run(() => this.boyWaits());
  }
  async boyWaits() { const g = this.g, co = g.co; await co.until(() => !this.scene && !g.horror.sees(V(17.4, 1, 21.4), 40)); if (g.flags.boyFreed) return; const b = await g.customers.make('boy', 17.3, 21.3, 2.6); b.stepGain = .1; b.look = true; await co.until(() => b.pos.distanceTo(g.player.pos) < 3.6 && !this.scene); this.scene = 'boy'; await g.talk.say('boy/v2_told.a', { c: b }); await g.talk.say('boy/v2_told.b', { c: b }); g.tasks.done('tellboy'); g.flags.boyFreed = true; this.scene = null; b.look = false; await b.go(25, 27.5, { speed: 1 }); await b.go(60, 27, {}); b.remove(); }
}
/** Behind the shelves. Reading the ledger closes the way out. */
Story.prototype.hiddenRoom = async function () {
  const g = this.g, co = g.co, w = g.world, a = g.audio; if (g.flags.ledgerDone) return; await co.until(() => g.player.room === 8); this.inHidden = true; g.horror.base = .35; this.notice('A cot. A lamp. Five hooks with name tags on them. The last one says DANIEL.'); await co.until(() => g.evidence.has('ledger') && g.ui.modal !== 'doc'); await co.wait(1.2); g.horror.hush(3); await co.wait(1.4); w.power(8, .12); a.play('metal_groan', { pos: V(-7.2, 1, -12.5), gain: .9 }); const D = w.doors.hiddenshelf; D.speed = 1 / 15; w.setDoor('hiddenshelf', false, { silent: true }); this.notice('The shelf is closing.'); for (let i = 0; i < 26; i++) { a.play('step_drag' + (1 + i % 4), { pos: V(-7.2, .2, -12.5), gain: .6 }); if (g.player.room !== 8) break; if (D.t < .3) break; await co.wait(.5); }
  if (g.player.room === 8) { D.speed = 3; a.play('door_slam', { gain: .9 }); await co.wait(1.2); return g.endings.play('missing'); } D.speed = .35; w.setDoor('hiddenshelf', true, { silent: true }); this.inHidden = false; g.flags.ledgerDone = true; g.horror.base = .15; g.tasks.done('room'); await co.wait(7); await co.until(() => !this.scene); this.scene = 'frank3'; let ok = false; for (let i = 0; i < 3 && !ok; i++) ok = await g.phones.ring('phone', 40); if (ok) { for (const b of 'abcd') await g.talk.say('frank/call3.' + b, { mode: 'phone' }); g.phones.hang(); g.flags.frankTold = true; } this.scene = null;
};
/** after a load: put back what earlier beats left lying around */
Story.prototype.restore = async function () {
  const g = this.g, f = g.flags, id = k => this.beats.findIndex(b => b.id === k), past = k => this.i > id(k); g.world.nodes.flyer_boone.visible = !!f.boonePosted; if (f.blackout && !past('dawn')) { g.world.nodes.bwsign.visible = true; g.world.nodes.barrier.visible = false; } if (f.receiptOut && !g.evidence.has('receipt')) g.receiptHook(); if (past('boone') && !g.evidence.has('wallet')) g.dropWallet(); if (past('dale2') && !past('crowd')) { const v = new g.Vehicle(g, 'truck'); await g.co.of(v.ready); v.place(1.5, 28.9, -Math.PI / 2); v.collider(true); g.truck = v; g.truckSpot(...v.door(-1)); } if (f.shelfKnown && !f.ledgerDone) g.co.run(() => this.hiddenRoom()); if (f.shelfOpen || f.ledgerDone) { g.world.doors.hiddenshelf.locked = false; g.world.setDoor('hiddenshelf', true, { silent: true }); } if (f.ruthDone && !f.boyFreed) g.co.run(() => this.boyWaits());
};
