// The people on Blip: how they type, when they are around, what their name says today. What they say is in chat-<who>.js.
import { hash } from '../core/dom.js';
import { now, daysElapsed } from '../core/clock.js';

const C = (file, x) => ({ file, ...x });
// sched: 'days from-to chance [status: message]' — days 0 = Sunday. Hours are the visitor's own, give or take 20 minutes.
export const CHAT = {
  FragMaster_Pete: C('pete', { load: () => import('./chat-pete.js'), group: 'pete', lower: 1, cps: 11, typo: .13, fix: .45, think: .8, font: { f: 'Tahoma', c: '#0a3aa8', b: 1 },
    names: ['[OWL] Pete', '[OWL] Pete ~ steam is ON FIRE', 'pete - gravity gun enthusiast', '[OWL] Pete (do not tell darryl)', 'Petrovious has 1 gold'], psm: ['fragpete.net', 'i can fix ur computer but not ur life', 'looking for a wick. no kids', 'steam: "servers are too busy" ME: TOO', 'if its smoking unplug it THEN blip me'], song: ['hl2 menu music', 'the sound of a 52x burner'],
    sched: ['1,2,4,5 10-12 .8', '1,3,5 12-18 .45 busy: at compuhut. break at 3', '2,4 13-18 .7', '0-6 18.5-26 .93', '0,6 12-18 .75'] }),
  xo_stargrrl: C('lisa', { load: () => import('./chat-lisa.js'), group: 'pete', lower: 1, minor: 1, cps: 12, typo: .16, fix: .35, think: .7, curious: .6, font: { f: 'Comic Sans MS', c: '#d6168b' },
    names: ['~*LiSa*~', '~*LiSa*~ {days} DaYs!!!!', 'LiSa <3 static weather', '~*LiSa*~ i am a satellite', 'LiSa (bio is ruining my life)'], psm: ['goodnight mapleton ~ goodnight me', 'sign my gb or else!!', 'the man purple without egg', 'KAYLEE CALL ME', 'mr vance wore the tie again'], song: ['The Paper Satellites - Kite Weather', 'The Paper Satellites - Goodnight Mapleton', 'The Paper Satellites - Snow Day', 'Curb Appeal - Mailbox Baseball'],
    sched: ['1-5 15.7-17.6 .9', '1-5 19.2-22 .9', '6 10.5-23 .7', '0 12-21.5 .65'] }),
  n00b_slayer_x: C('kevin', { load: () => import('./chat-kevin.js'), group: 'pete', caps: 1, minor: 1, cps: 14, typo: .22, fix: .1, think: .4, curious: .6, nudges: 1, font: { f: 'Arial Black', c: '#008a2e' },
    names: ['XxN00B_SLAYERxX', 'KEVIN PWNS U', '>>> UNBANNED <<<', 'N00B SLAYER LVL 99 (SOON)', 'DO NOT TELL MY MOM IM ON'], psm: ['FREE LANTERNFALL ACCT PLZ', 'I AM UNBANNED', 'PWNING', 'UR MOMS HOUSE LOL', 'WHO WANTS 2 TRADE'], song: ['THE DANCING POTATO SONG', 'HALO THEME (ME HUMMING)'],
    sched: ['1-5 15.2-17.5 .95', '1-5 18.7-21 .9', '0,6 9-21.2 .85'] }),
  gloomcookie_: C('mim', { load: () => import('./chat-mim.js'), group: 'late', cps: 10, typo: .02, fix: .9, think: 1.5, curious: .4, font: { f: 'Georgia', c: '#3a2a4a' },
    names: ['Mim', 'Mim (everything including fixtures)', 'gloomcookie_', 'Mim / be kind, rewind'], psm: ['The Volkswagen is in Family, third shelf.', 'Two Tuesdays.', 'The lady upstairs has reached bar nine.', 'Please do not ask me about the carpet.', 'Deposit ate a pea.'], song: ['"Greensleeves," recorder, first eight bars', 'the heater', 'SEW & VAC sign, pink, in B flat'],
    sched: ['0-6 11-13.5 .7', '1-6 14-20 .3 away: at the store. what is left of it', '0-6 22.5-27.5 .92'] }),
  dj_tanuki: C('ken', { load: () => import('./chat-ken.js'), group: 'late', lower: 1, cps: 8, typo: .05, fix: .6, think: 1.4, curious: .45, font: { f: 'Verdana', c: '#556070', s: 1 },
    names: ['tanuki', 'tanuki . . . rendering', 'ken ( night shift )', 'tanuki / last train', 'tanuki ~ 112 bpm'], psm: ['4000 flyers for a mattress sale', 'the machine is in F sharp tonight', 'looking for: one good snare', 'vending machine on 4th is humming again', 'egg sandwich, cut in triangles'], song: ['dj_tanuki - untitled 14 (rough)', 'dj_tanuki - untitled 14 (rough 2)', 'dj_tanuki - 3AM Konbini', 'print shop, press no. 2'],
    sched: ['0-6 1-7.4 .9', '0-6 7.5-9 .7', '0-6 17-21 .8', '5,6 21-25 .7'] }),
  modemgirl: C('priya', { load: () => import('./chat-priya.js'), group: 'late', lower: 1, cps: 11, typo: .06, fix: .7, think: 1, curious: .5, font: { f: 'Courier New', c: '#00665c', b: 1 },
    names: ['modemgirl', 'priya (severity: soup)', 'modemgirl [idle 00:00:04]', 'priya - bug #4471 reopened', 'priya, technically awake'], psm: ['works on my machine', 'soup', 'cannot reproduce', 'day 11 without a full night', 'i broke the build. it was already broken. i just found it'], song: ['server fan, left', 'hockey from 1987', 'dj_tanuki - 3AM Konbini'],
    sched: ['1-5 10-18.5 .9 : at work, finding things', '0,6 13-17 .6', '0-6 20-22.5 .6', '0-6 23-29 .95'] }),
  // ── people you can add ──
  pixie_kay: C('kaylee', { load: () => import('./chat-kaylee.js'), lower: 1, minor: 1, cps: 11, typo: .1, fix: .5, think: .7, curious: .5, font: { f: 'Comic Sans MS', c: '#8a3fd0' },
    names: ['~*pixie kay*~', 'kaylee .:. DO NOT DIRECT LINK .:.', '~*KaYLee*~ axel or bust', 'pixie (making ur blinkie be patient)'], psm: ['credit ur sources!!!', 'adoptables updated 11/18', '5:15am ice time. why', 'sparkle ring is OPEN for 3 more sites'], song: ['skating music (again)', 'The Paper Satellites - Kite Weather'],
    sched: ['1-5 16.5-18 .85', '1-5 19-21.5 .85', '6 12-22 .7', '0 11-21 .75'] }),
  joshh_182: C('josh', { load: () => import('./chat-josh.js'), lower: 1, minor: 1, cps: 6, typo: .08, fix: .1, think: 1.8, curious: .25, font: { f: 'Arial', c: '#333333' },
    names: ['josh', 'josh.', 'curb appeal nov 27 vfw', 'j'], psm: ['', 'new song. kinda', 'gibby has my amp', ''], song: ['me. same 4 chords', 'blink'],
    sched: ['1-5 16-17 .4', '1-5 21-23.7 .85', '0,6 13-15 .6', '0,5,6 20-25 .7'] }),
  satellite_heart: C('jenna', { load: () => import('./chat-jenna.js'), cps: 13, lower: 1, typo: .05, fix: .9, think: .8, curious: .6, font: { f: 'Trebuchet MS', c: '#b4540a' },
    names: ['jenna :: static & signal', 'jenna ({days} days)', 'satellite_heart', 'jenna has a stats midterm'], psm: ['tour page updated!!', '14 las in the first chorus. not 12', 'who needs a ride from columbus', 'do not ask me about the major label rumor'], song: ['The Paper Satellites - Nadias Waltz', 'The Paper Satellites - The Long Way to Xenia', 'The Paper Satellites - bowling alley bootleg 10/02'],
    sched: ['1-5 10.5-12 .6', '1-5 14-17 .65', '0-4 20-25 .92', '5,6 15-19 .7', '5,6 23-26 .5'] }),
  dialtone_dee: C('dee', { load: () => import('./chat-dee.js'), cps: 11, typo: .03, fix: .8, think: 1, curious: .4, font: { f: 'Verdana', c: '#7a2020', s: 1 },
    names: ['Dee', 'Dee (no, you are still banned)', 'Dee / downstairs', 'Dee. Read the rules.'], psm: ['No election talk. That includes soup.', 'Karaoke Thursday', 'The server is fine. The server is fine.', 'Ask Lorraine.'], song: ['The Strangler Files, cassette 4 of 9', 'karaoke practice'],
    sched: ['1-5 9.2-17 .75 : at my real job', '0-6 20-24.5 .9', '0,6 11-16 .6'] }),
  bitmonk: C('sanjay', { load: () => import('./chat-sanjay.js'), cps: 12, lower: 1, typo: .06, fix: .7, think: 1, curious: .45, font: { f: 'Verdana', c: '#1f6b1f', s: 1 },
    names: ['sanjay', 'bitmonk (compiling)', 'sanjay - off by one', 'bitmonk :: squid is falling again'], psm: ['if (squid.y > floor) squid.y = floor;', 'chai', 'thesis? what thesis', 'you can jump off the top. i know. its a feature now'], song: ['same 8 bars of chiptune', 'laundry room'],
    sched: ['0-6 13-18 .7', '0-6 21-28 .9'] }),
  snarkivore: C('beth', { load: () => import('./chat-beth.js'), cps: 13, typo: .02, fix: .9, think: 1, curious: .4, font: { f: 'Georgia', c: '#222222' },
    names: ['Beth', 'Beth, unfortunately', 'snarkivore', 'Beth (two stars)'], psm: ['I have seen the trailer. That was plenty.', 'Billable.', 'He cried at the one with the penguin.', 'stickyfloor.net. Bring a towel.'], song: ['copy machine', "Vince's voicemail"],
    sched: ['1-5 9.5-12.2 .7 busy: billing someone', '1-5 13-18 .7', '0-6 20-24.5 .88', '0,6 12-16 .6'] }),
  bandwidth_bill: C('bill', { load: () => import('./chat-bill.js'), cps: 10, lower: 1, typo: .04, fix: .6, think: 1.1, curious: .35, font: { f: 'Tahoma', c: '#444466' },
    names: ['bill', 'bill (on a call)', 'Tier 2', 'bill. is it plugged in'], psm: ['avg hold time 47 min', 'she is reading me the whole manual', 'have you tried', 'the cup holder is not a cup holder', '4 hrs 11 min to go'], song: ['hold music', 'hold music (remix)'],
    sched: ['1-5 7-15 .9 busy: on a call', '1-5 15.5-17 .6', '0-5 18.5-22.5 .8', '6,0 9-14 .6'] }),
  xX_RavenTears_Xx: C('amber', { load: () => import('./chat-amber.js'), lower: 1, minor: 1, cps: 9, typo: .05, fix: .4, think: 1.3, curious: .4, font: { f: 'Times New Roman', c: '#7a0016', i: 1 },
    names: ['.:: raven ::.', 'xX_raven_Xx (the abyss has hold music)', '.::ravenTears::. do not speak to me before dusk', 'raven . . .'], psm: ['i write in black because there is no darker pen', 'NO I DO NOT WORK THERE', 'new poem. it is about a door', 'twelve synonyms for rain'], song: ['something in a minor key you havent heard of', 'rain on a mall skylight'],
    sched: ['1-5 15.5-16.5 .6', '1-5 21-24.5 .9', '6 11-19 .5 away: occupied', '0,6 20-26 .85'] }),
};
export const PRE = ['FragMaster_Pete', 'xo_stargrrl', 'n00b_slayer_x', 'gloomcookie_', 'dj_tanuki', 'modemgirl'];

// Somebody is always up. If a quiet hour would leave fewer than three people on, these ones are, for these reasons.
const FILL = { morning: [['modemgirl', 'online', 'on the early build'], ['dj_tanuki', 'online', 'off shift. eating toast'], ['gloomcookie_', 'away', 'Coffee.'], ['FragMaster_Pete', 'away', 'asleep (computer isnt)']], day: [['modemgirl', 'online', 'at work, finding things'], ['FragMaster_Pete', 'busy', 'at compuhut. break at 3'], ['gloomcookie_', 'online', 'on break, standing up, next to a mop'], ['dj_tanuki', 'away', 'asleep. probably']], night: [['modemgirl', 'online', ''], ['dj_tanuki', 'online', ''], ['gloomcookie_', 'online', ''], ['FragMaster_Pete', 'away', 'raiding']] };
const days = s => { const r = new Set(); for (const p of s.split(',')) { const [a, b] = p.split('-').map(Number); for (let i = a; i <= (b ?? a); i++) r.add(i); } return r; };
const parsed = new Map();
const sched = n => parsed.get(n) || parsed.set(n, CHAT[n].sched.map(l => { const m = /^(\S+) ([\d.]+)-([\d.]+) ([\d.]+)\s*(?:(\w*)\s*:\s*(.*))?$/.exec(l); return { d: days(m[1]), a: +m[2], b: +m[3], p: +m[4], s: m[5] || '', m: m[6] || '' }; })).get(n);

/** Is this person around at date d? → {s: online|away|busy|brb|phone|offline, m: away message} */
export function presence(nick, d = now()) {
  if (!CHAT[nick]) return { s: 'offline', m: '' }; const day = daysElapsed(), at = d.getTime(), H = d.getHours() + d.getMinutes() / 60;
  if (day === 8 && H >= 14.5 && ['xo_stargrrl', 'pixie_kay', 'joshh_182', 'satellite_heart'].includes(nick)) return { s: 'offline', m: '' }; // the show
  const hol = day === 6 || day === 7; // Thanksgiving: nobody has school, everybody is somewhere
  for (const back of [0, 1]) { // windows may run past midnight
    const dd = new Date(at - back * 864e5), h2 = H + back * 24, id = nick + dd.toDateString(); let W = dd.getDay(); if (hol && W > 0 && W < 6) W = 6;
    for (const [i, w] of sched(nick).entries()) { if (!w.d.has(W)) continue; const j = (hash(id + i) - .5) * .6; if (h2 < w.a + j || h2 >= w.b - j || hash(id + 'on' + i) > w.p) continue;
      if (w.s) return { s: w.s, m: w.m }; const r = hash(id + Math.floor((at / 6e4 + hash(nick) * 25) / 25));
      return r < .09 ? { s: 'away', m: '' } : r < .12 ? { s: 'phone', m: '' } : r < .15 ? { s: 'brb', m: '' } : { s: 'online', m: w.m }; }
  }
  return { s: 'offline', m: '' };
}
/** The same, for a whole contact list, with the night watch topped up. → Map(nick → {s, m}) */
export function presenceAll(nicks, d = now()) {
  const r = new Map(nicks.map(n => [n, presence(n, d)])), on = () => [...r.values()].filter(x => x.s !== 'offline').length, H = d.getHours(), ready = () => [...r.values()].filter(x => x.s === 'online').length;
  for (const [n, s, m] of FILL[H >= 5 && H < 10 ? 'morning' : H >= 10 && H < 20 ? 'day' : 'night']) if (r.has(n) && (on() < 3 || ready() < 2) && (r.get(n).s === 'offline' || (r.get(n).s !== 'online' && s === 'online'))) r.set(n, { s, m });
  return r;
}
const slot = (d, h) => Math.floor((d.getTime() / 36e5 - 3) / h);
const say = s => { const n = Math.round((new Date(2004, 10, 27) - new Date(now().getFullYear(), now().getMonth(), now().getDate())) / 864e5); return s.includes('{days}') ? (n > 0 ? s.replace('{days}', n).replace('1 DaYs', '1 DaY').replace('1 days', '1 day') : null) : s; };
const choose = (a, k) => { for (let i = 0; i < 6; i++) { const v = say(a[Math.floor(hash(k + i) * a.length)]); if (v !== null) return v; } return a[0]; };
export const displayName = (n, d = now()) => (CHAT[n] ? choose(CHAT[n].names, n + 'n' + slot(d, 11)) : n);
export const personal = (n, d = now()) => { if (!CHAT[n]) return { t: '' }; const k = n + 'p' + slot(d, 5); return hash(k) < .3 ? { song: choose(CHAT[n].song, k) } : { t: choose(CHAT[n].psm, k) }; };

// Fallback lines, for when somebody's own script has nothing.
export const BASE = {
  kid: `
@lewd
ew || no || bye [block:48]
um no. gross. blocked [block:48]
@spam
ok u said that like 3 times
is ur keyboard stuck
@gibberish
did ur cat walk on the keyboard
@long
thats a lot of words hold on im reading
@link
is that a virus
@nudge
hey!!
stop it lol
@wink
lol what was that
@file
ooh whats this
@math
do ur own homework lol
@crisis
hey. are u ok? || like really. please go tell somebody right now ok? like ur mom or a friend or a teacher. somebody whos there || im just a kid on the computer but i really dont want anything to happen to u
@back
wb
@loss
oh no || im really sorry. thats so sad
oh. im sorry. do u want to talk about them
`,
  adult: `
@lewd
No. Goodbye. [block:24]
@spam
You've said that.
@gibberish
Is that a cat?
@long
Hang on, reading.
@link
I don't click things. Nothing personal.
@nudge
Yes?
@wink
What was that.
@file
What is it?
@math
I have a calculator and so do you. It's under Accessories.
@crisis
Hey. Stop for a second. Are you safe right now? || I'm only somebody on a screen and I want you to have more than that tonight. Please go and wake somebody up, or call someone you trust, and say it to them the way you said it to me. || There are phone lines for this where a real person picks up at any hour. You would not be bothering them.
@back
Welcome back.
@loss
I'm so sorry. || You don't have to be good company tonight. Tell me about them if you want to.
Oh, no. I'm sorry.
`,
};
