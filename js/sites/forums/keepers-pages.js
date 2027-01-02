// The extra pages on the Keepers' site: shots, drop tables, the oil calculator, and Mordrenna's gazetteer.
import { db, esc } from '../../net/server.js';
const store = db('kp-extra');
const box = (title, body) => `<table class=tb width="100%" cellspacing=1 cellpadding=8 border=0><tr><td class=th>${title}</td></tr><tr><td class=a1><div class=pb>${body}</div></td></tr></table><br>`;
const U = n => `<a href="index.php?showuser=${n}">${n}</a>`;
const TP = (id, t) => `<a href="index.php?showtopic=${id}">${t}</a>`;

const SHOTS = [
  ['shot_mill.jpg', 'Nobody At The Mill', 'Fennimore', 'October 2004, WINNER (theme: Alone)', 'I was waiting for a pike.', 2, 187],
  ['shot_sitin.jpg', 'Three Hundred and Twelve', 'Hearthlight_Junie', 'November 18, 2004', 'Emberwick fountain, 9:31pm. Third row back.', 31, 204],
  ['shot_wedding.jpg', 'Ten Seconds Before The Pier', 'grubwick', 'November 13, 2004', 'You can see Olga at the edge, counting.', 101, 166],
  ['shot_bell.jpg', 'Four Drams', 'FragMaster_Pete', 'November 14, 2004', 'the bell is NOT photoshopped', 23, 91],
  ['shot_stairs.jpg', 'From His', 'LadyMordrenna', 'August 22, 2004', 'The bottom of the Salt Stairs, two minutes past nine.', 102, 311],
  ['shot_toll.jpg', 'Exact Change', 'PaleWing', 'November 12, 2004', 'The toll gate. My fish is on the other side of it. So am I.', 42, 78],
];
function shots(req, T) {
  if (req.method === 'POST') { const i = Number(req.form.i); if (SHOTS[i] && !store.get('v' + i)) store.set('v' + i, 1); return { redirect: 'shots.php#s' + i }; }
  return T('Lantern Shots', `${box('Lantern Shots', `A theme a month, one winner, no prize except the title and everybody saying so. November's theme is <b>WEATHER</b>. Post entries in ${TP(2, 'the contest thread')}. Full size on click is not available because Greg pays for the bandwidth.`)}${SHOTS.map((s, i) => `<a name="s${i}"></a><table class=tb width="100%" cellspacing=1 cellpadding=8 border=0><tr valign=top><td class=a2 width=410 align=center><img src="${s[0]}" width=400 height=300 border=1 style="border-color:#6a5024" alt="${esc(s[1])}"></td><td class=a1><div class=pb><font size=3 face="Georgia"><b>${s[1]}</b></font><br>by ${U(s[2])}<br><span class=sm>${s[3]}</span><br><br><i>"${s[4]}"</i><br><br>${TP(s[5], 'The thread it came from')}<br><br>Lit by <b>${s[6] + (store.get('v' + i, 0))}</b> people${store.get('v' + i) ? '<br><span class=sm>(you lit this one)</span>' : `<form method=post action="shots.php" style="margin:6px 0"><input type=hidden name=i value=${i}><input type=submit class=b value="Light a lamp for it"></form>`}</div></td></tr></table><br>`).join('')}`, ' -&gt; Lantern Shots');
}

const D = [ // item, source, trials, drops, note
  ['Boot, left', 'Barrel, any', 41206, 611, 'Only left. I have written to Hearthlight.'], ['Boot, right', 'Barrel, any', 41206, 0, 'See above.'], ['Oil, 1 dram', 'Barrel, any', 41206, 9884, ''], ['Apple, soft', 'Barrel, any', 41206, 5021, 'Harder ones exist. They are from a tree.'], ['Nothing', 'Barrel, any', 41206, 22870, 'The commonest thing in the world.'], ['A letter', 'Barrel, Saltglass only', 3120, 12, 'All twelve are to different people and say sorry.'],
  ['Small key', 'Goose, Ninefold Mill', 2000, 41, 'I still do not know.'], ['A goose, angry', 'Goose, Ninefold Mill', 2000, 1, 'Returned.'], ['Wedding ring (A + P)', 'Goose, Ninefold Mill', 2000, 6, 'Returned.'],
  ['Hush-thread', 'Hush (lvl 20-29)', 6400, 2918, ''], ['Hush-thread', 'Hush (lvl 30-39)', 5150, 2361, 'The level makes no difference. People will tell you it does.'], ['Borrowed light', 'Hush (any)', 11550, 23, 'Someone\'s lantern was inside it. I try not to think.'],
  ["Bellfounder's Tongs", 'Bell Warden', 312, 19, 'Post-Petrovious sample. Before that nobody survived to loot.'], ['"Is Anyone There", trinket', 'Bell Warden', 312, 4, 'Does nothing. Everyone keeps it.'],
  ['Salt Widow\'s Comb', 'Salt Widow', 880, 71, 'Patch notes say 10%. It is 8.1%.'], ['A very nice door', 'The Nice Door', 24, 24, 'You do not get it. It gets you.'],
  ['Pike', 'Fishing, Ninefold Mill', 9014, 2210, 'Data: Fennimore, in pencil, in a school notebook. Impeccable.'], ['Pike, slightly larger', 'Fishing, Ninefold Mill (2.1)', 340, 88, 'Mean length 41.2 before, 42.0 after. So: yes. Slightly.'], ['A fish', 'Given by a person', 1, 1, 'Opens the toll gate.'],
  ['Tallyman\'s Pencil', 'Long Dark chests', 600, 3, 'Preliminary.'], ['Cold tea', 'Long Dark chests', 600, 212, 'It is still a little warm. Who is making it?'], ['Milk (empty bottle)', 'House 1, Long Dark, Tallow server', 9, 9, 'Only on Tallow. Only since the 9th. She leaves them out.'],
];
function drops(req, T) {
  const s = req.query.sort || 'source', rows = D.map(r => ({ item: r[0], source: r[1], n: r[2], k: r[3], p: r[3] / r[2], note: r[4] })); const ci = r => 1.96 * Math.sqrt(r.p * (1 - r.p) / r.n) * 100;
  rows.sort((a, b) => (s === 'rate' ? b.p - a.p : s === 'n' ? b.n - a.n : s === 'item' ? a.item.localeCompare(b.item) : a.source.localeCompare(b.source)));
  const H = (k, t) => `<td class=th nowrap><a href="drops.php?sort=${k}" style="color:#ffe0a0">${t}</a>${s === k ? ' *' : ''}</td>`;
  return T('Drop Tables', `${box('Drop Tables, maintained by OLS_Olga', `These are measured, not remembered. If your experience differs, please tell me <b>how many times you tried</b>. "A lot" is not a number. Intervals are 95%. Entries with fewer than 1,000 trials are in italics and should be treated like gossip.<br><br>Last revised: November 17, 2004. Click a heading to sort.`)}<table class=tb width="100%" cellspacing=1 cellpadding=5 border=0><tr>${H('item', 'Item')}${H('source', 'From')}${H('n', 'Trials')}<td class=th>Drops</td>${H('rate', 'Rate')}<td class=th>+/-</td><td class=th>Remarks</td></tr>${rows.map((r, i) => { const t = x => (r.n < 1000 ? `<i>${x}</i>` : x), c = 'a' + (i % 2 + 1); return `<tr><td class=${c}><b>${t(r.item)}</b></td><td class=${c}>${t(r.source)}</td><td class=${c} align=right>${r.n.toLocaleString('en-US')}</td><td class=${c} align=right>${r.k.toLocaleString('en-US')}</td><td class=${c} align=right nowrap>${(r.p * 100).toFixed(2)}%</td><td class=${c} align=right>${r.k && r.k < r.n ? ci(r).toFixed(2) : '-'}</td><td class=${c}><span class=sm>${r.note}</span></td></tr>`; }).join('')}</table>`, ' -&gt; Drop Tables');
}

function oil(req, T) {
  const q = req.query, go = q.oil != null, O = Math.max(0, Math.min(999999, parseFloat(q.oil) || 0)), trim = Math.max(1, Math.min(5, parseInt(q.trim, 10) || 3)), ld = !!q.ld, ppl = Math.max(1, Math.min(40, parseInt(q.ppl, 10) || 1)), sf = !!q.sf;
  const R = [0, .0171, .06, .14, .25, .38][trim] * (ld ? 3 : 1) * (sf ? .7 : 1) * (1 - Math.min(.3, (ppl - 1) * .02)); let out = '';
  if (go) { const sec = O / R, h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), st = Math.floor(sec * 3.2); const w = [[0, 'You are in the dark now. Stand still. Somebody always comes.'], [300, 'Turn round. I mean it.'], [1800, 'You will reach the mill, if you do not stop to look at the bird.'], [7800, 'Enough for the whole Tallow Road, walking, with no heroics.'], [20000, 'Comfortable. Give some to a beginner.'], [90000, 'You could light somebody else home and get back.'], [400000, 'Are you Trask?']].filter(x => sec >= x[0]).pop()[1]; out = box('Your lamp', `<font size=4 face="Georgia"><b>${h} h ${m} min</b></font><br>at ${R.toFixed(4)} drams per second. That is about ${st.toLocaleString('en-US')} paces.<br><br><i>${w}</i>`); }
  return T('Oil Calculator', `${out}<form method=get action="oil.php"><table class=tb width="100%" cellspacing=1 cellpadding=7 border=0><tr><td class=th colspan=2>How long will my oil last?</td></tr><tr><td class=a1 width="38%"><b>Oil you are carrying</b> (drams; 1 flask = 100)</td><td class=a2><input type=text name=oil size=8 class=b value="${go ? O : 200}"></td></tr><tr><td class=a1><b>Lantern trim</b></td><td class=a2><select name=trim class=b>${['Glimmer', 'Low', 'Walking', 'Bright', 'Full'].map((x, i) => `<option value=${i + 1}${trim === i + 1 ? ' selected' : ''}>${x}`).join('')}</select></td></tr><tr><td class=a1><b>People walking with you, counting you</b></td><td class=a2><input type=text name=ppl size=3 class=b value=${ppl}></td></tr><tr><td class=a1><b>Conditions</b></td><td class=a2><label><input type=checkbox name=ld value=1${ld ? ' checked' : ''}> In the Long Dark (x3)</label> &nbsp; <label><input type=checkbox name=sf value=1${sf ? ' checked' : ''}> A Wick with Shared Flame is standing closer than feels polite</label></td></tr><tr><td class=ct colspan=2 align=center><input type=submit class=b value="Work it out"></td></tr></table></form><br>${box('Notes', `Rates measured by ${U('OLS_Olga')} with a stopwatch, over four evenings. The per-person saving is real, it isn't in any manual: lamps close together burn slower. We don't know if it's a bug. Please nobody ask Hearthlight about it.`)}`, ' -&gt; Oil Calculator');
}

const GZ = [
  ['Ada', 'Wife of Old Pell. See him about it, and walk slowly.'],
  ['Belfry, the Drowned', 'Beneath Saltglass harbour. Eleven years older than the Noon. The inscription on the great bell is RING WHEN IT IS DARK. It is accurate to within four seconds at eight o\'clock, and there is nobody in there.'],
  ['Bell Warden, the', 'Keeps the above. Strikes at the lit. Has been asking whether anyone is there for as long as anyone has been too bright to hear him.'],
  ['Corrow', 'Ferryman at Low Hollow. His name is known to those who have crossed a thousand times, and to players of the Ferry scene, for whom I invented it on a Tuesday; the studio tells me I guessed right. I do not like that.'],
  ['Dram', 'The coin, the lamp oil, and the dose. One hundred make a flask. To pay a man is to shorten your own evening by a little, and everybody in this country knows it each time they buy a hat.'],
  ['Emberwick', 'City of four hundred chimneys. You smell it before you see it. Founded by people who were only stopping for the night.'],
  ['Gate, the Toll', 'Past the last lamp. PAY WHAT YOU WOULD MISS.'],
  ['Glimmer', 'The lowest trim of a lantern that is still manners.'],
  ['Goose, the', 'Ninefold Mill. Has been through enough.'],
  ['Gutterling', 'The smallest of the things that put lights out. It does so with its hands, like a child with a candle. I do not believe it means harm. I have been killed by it eleven times.'],
  ['Hush, the', 'What is standing just beyond the light, and stops when you do.'],
  ['Keepers', 'Those who carry a lamp for a living. There is no oath. You are given one on the lift at Low Hollow and told to mind the step.'],
  ['Lamplighter\'s Daughter, the', 'She is at the reeds, if you told her. She is at the window if you did not.'],
  ['Long Dark, the', 'The country past the ninetieth milestone. It was always there. We had simply stopped building lamps.'],
  ['Low Hollow', 'A town inside a hill. They have four words for "ceiling".'],
  ['Milestones', 'Ninety, on the Tallow Road. Walk it once. Stop at sixty-one.'],
  ['Moth', 'A person who has decided to be difficult to see in a world where that is easy. Recently, a person sitting at a fountain.'],
  ['Nice Door, the', 'No.'],
  ['Noon, the', 'The last one. It was a Tuesday.'],
  ['Pell, Old', 'Has a hip. Mend him before you set off.'],
  ['Quarter Hour, the', 'November 10th, 8:51 to 9:14 of the morning, when everything in Emberwick was sold for a hundredth of its worth and Mr Tench the auctioneer was seen to weep. It lasted twenty-three minutes. It is called the Quarter Hour anyway.'],
  ['Salt Stairs, the', 'Forty doors. Iron, wood, wood, hole. At the bottom there is a worn place on the flagstone, about the width of a man\'s two feet.'],
  ['Saltglass', 'A harbour on a sea that set hard. The boats have runners. One word.'],
  ['Sheep', 'They\'ll do all right so long as you keep a lamp on them.'],
  ['Sunken Bell of Cinder &amp; Sons, the', 'Lost in a fire, and then through a floor.'],
  ['Tallyman, the', 'He is counting. We do not know what. It is going down.'],
  ['Warden', 'One who holds the door. Since Tuesday, also one who may close it.'],
  ['Wick', 'One who mends. From the Salt Stairs, old usage: "a Wickerbill", somebody who waits at the bottom.'],
];
const gaz = (req, T) => T("The Keeper's Gazetteer", `<table class=tb width="100%" cellspacing=1 cellpadding=8 border=0><tr><td class=th>The Keeper's Gazetteer</td></tr><tr><td class=a1><center><font face="Georgia" size=2><i>Being an Alphabet of Places, Persons and Customs<br>collected by the Lady Mordrenna, and corrected by whoever could find her</i></font></center></td></tr></table><br><table class=tb width="100%" cellspacing=1 cellpadding=8 border=0>${GZ.map(([t, d], i) => `<tr valign=top><td class=a2 width=170 align=right><font face="Georgia" size=2><b>${t}</b></font></td><td class=a1><font face="Georgia" size=2>${d}</font></td></tr>`).join('')}</table><br><span class=sm>${GZ.length} entries. Twelfth revision, November 18th. Corrections to ${U('LadyMordrenna')}, politely, with the page number.</span>`, " -&gt; The Keeper's Gazetteer");
export const EXTRA = { '/shots.php': shots, '/drops.php': drops, '/oil.php': oil, '/gazetteer.php': gaz };
