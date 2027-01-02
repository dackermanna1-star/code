// Walt's DX Shack (www.dxshack.org). K8WLT, Mapleton, Ohio. Pages by hand since March 1997.
import { makeWWWBoard } from '../../net/forum.js';
import { guestbook, counter, now, b88, ringUrl } from '../../net/server.js';
import { MESSAGES, BOTS, FAQ } from './dxshack-board.js';

const BODY = 'background="lib/bg_parchment.jpg" bgcolor="#f0e6c8" text="#2a2418" link="#0a5a5a" vlink="#6a3a10" alink="#c02020"';
const board = makeWWWBoard({ id: 'dxshack', title: "Walt's Message Board", body: BODY, messages: MESSAGES, bots: BOTS, file: '/board/', faq: FAQ });

const MENU = [['/', 'Home'], ['/started.html', 'How I Got Started'], ['/shack.html', 'The Equipment'], ['/qsl.html', 'QSL Cards'], ['/freqs.html', 'Frequencies'], ['/propagation.html', 'Propagation'], ['/reels.html', 'The Reels'], ['/garage.html', 'The Record'], ['/notes.html', 'Shack Notes'], ['/eleanor.html', 'Eleanor'], ['/board/', 'Message Board'], ['/links.html', 'Links'], ['/guestbook.html', 'Guest Book']];
const nav = at => `<center><font size=2>${MENU.map(([u, t]) => u === at ? `<b>${t}</b>` : `<a href="${u}">${t}</a>`).join(' | ')}</font></center>`;
const HR = '<hr size=3 color="#0a5a5a" width="92%">';
const page = (at, title, html, upd = 'November 14, 2004') => `<html><!-- typed in Notepad. if you find a mistake please write and tell me. Walt -->
<head><title>${title}</title>
<style>body{scrollbar-face-color:#d8c898;scrollbar-track-color:#f0e6c8;scrollbar-arrow-color:#0a5a5a} h1{color:#0a5a5a;font-size:28px} h2{color:#0a5a5a;font-size:21px;margin-bottom:6px} h3{color:#6a3a10;font-size:17px;margin-bottom:4px} td,p,li,dd,dt{font-family:'Times New Roman',Times,serif;font-size:16px;line-height:21px} .s{font-size:13px;line-height:17px} tt,pre{font:13px/17px 'Courier New',monospace}</style></head>
<body ${BODY}>
<center><table width=680 border=0 cellpadding=8 cellspacing=0><tr><td>
${at === '/' ? '' : `<center><h1>${title}</h1></center>${HR}`}
${html}
${HR}
${nav(at)}
<center><p class=s><i>This page belongs to Walt Pruitt, K8WLT, Mapleton, Ohio. <a href="mailto:k8wlt@dxshack.org">k8wlt@dxshack.org</a><br>I last worked on it ${upd}.</i></p></center>
</td></tr></table></center></body></html>`;

const plate = (src, w, h, cap, side = '') => `<table ${side ? `align=${side}` : ''} border=2 bordercolor="#a08850" cellpadding=5 cellspacing=${side ? 0 : 0} bgcolor="#faf4e0" ${side ? 'style="margin:6px 14px 8px 14px"' : ''}><tr><td align=center><img src="${src}" width=${w} height=${h} border=0 alt="${cap.replace(/<[^>]+>|"/g, '')}"></td></tr><tr><td align=center class=s width=${w}><i>${cap}</i></td></tr></table>`;
const dl = 'lib/ball_green.gif';
const ring = (id, name, line) => `<table border=2 bordercolor="#a08850" cellpadding=4 cellspacing=0 bgcolor="#faf4e0" width=310><tr><td align=center class=s>${b88(id, null, name)}<br>${line}<br>[ <a href="${ringUrl(id, 'dxshack', 'prev')}">Previous</a> | <a href="${ringUrl(id, 'dxshack', 'rand')}">Random</a> | <a href="${ringUrl(id, 'dxshack', 'next')}">Next</a> | <a href="${ringUrl(id, 'dxshack', 'list')}">List</a> ]</td></tr></table>`;

// ── cards ──
const QSL = [
  ['k8wlt', 'K8WLT, this station', 'This is mine. Eleanor did the drawing at the kitchen table in 1961 and the morning glories on the tower were her idea. I told her a tower does not have flowers on it. She said give it time. I have had the same card printed ever since, by the same family, and the grandson now does it on a computer and has to be told every year not to improve it.'],
  ['g3twp', 'G3TWP, Hexham, England. 1959', 'My first across the water. He typed it on the same machine he wrote his letters on, and the lower case e is filled in. Mr. Peel and I worked each other most winters until 1987. In all that time I think we discussed the weather, his leeks, and one funeral. When he stopped coming on I wrote to the house, and his daughter wrote back and said he had kept a list on the wall headed "Regulars" and there were nine names on it.'],
  ['ja7kx', 'JA7KX, Japan. 1964', 'The week of the Tokyo Olympics. Kenji was nineteen and had built his own transmitter. He sent "GOOD LUCK YOUR SWIMMERS". I did not know what to say about swimmers so I sent "GOOD LUCK YOUR SWIMMERS" back.'],
  ['w8lke', 'W8LKE / MM, on the lakes. 1966', 'MM means maritime mobile. This is Stan, who is on the <a href="/board/">message board</a> most nights. He was the radio officer on an ore boat and was on the air to me in a full gale off Whitefish Point, complaining about the soup. I have known him 38 years and for the first nine of them I thought he was a taller man.'],
  ['vk7qt', 'VK7QT, Tasmania. 1969', 'Harry and Joan Tibbs. About as far from Ohio as you can get before you start coming back. Joan drew the lighthouse, and in every letter since she has apologized for the top of it.'],
  ['ua9ktt', 'UA9KTT, Novosibirsk, USSR. 1975', 'In those days all the Russian cards went through one box in Moscow and took a year. We were allowed name, weather, and equipment. His name was Viktor, it was minus 38, and his equipment was "same as last time." I said mine was also. That was the whole conversation and I enjoyed it very much.'],
  ['oa5lm', 'OA5LM, Ica, Peru. 1978', 'Luz Marina was a schoolteacher and she ran the station out of the schoolroom. I could hear the children. One of them wanted to know if Ohio had llamas. I said no. There was a good deal of discussion at the other end.'],
  ['ti9cf', 'TI9CF, Cocos Island. 1979', 'Nobody lives there. Four men from San Jose took a generator out in a fishing boat and stayed eight days so people like me could say they had worked it. I think that is a fine thing to do with eight days.'],
  ['zs6bok', 'ZS6BOK, South Africa. 1981', 'Pieter took the last three letters of his call sign for his dog. That was the first Bok. The present Bok is the fourth. The bird in the picture is an elephant, he was not happy with the printer.'],
  ['hc2jv', 'HC2JV, Ecuador. 1982', 'I had been trying for Ecuador since the winter of 1973. It is not that hard a country to get. Everybody else had it. I got it on a Tuesday at lunch time, by accident, with a sandwich in my hand.'],
  ['la5ax', 'LA5AX, Tromso, Norway. 1983', 'Arne is above the Arctic Circle and has no sun from November to January. He came on at what he called "noon" and said it was dark but the snow was helping.'],
  ['kc4usx', 'KC4USX, McMurdo Station, Antarctica. 1988', 'Midwinter day down there. I asked did they need anything. I mailed a pie. I am told it arrived in October and that it was eaten.'],
  ['jw7fj', 'JW7FJ, Bear Island. 1992', 'A weather station with four men on it. The bear came while we were talking. He said "one moment please" and was gone eleven minutes and then came back and finished giving me my signal report.'],
  ['swl', 'A listener, no return address. 2001', 'This came with no stamp I could make sense of and it is the best reception report I have ever been sent. I had been calling CQ for twenty minutes on a January night and I gave up and went in thinking nobody was on. It is over the bench. If you are reading this, N.J., I send one back every February, to the general air, as you asked.'],
  ['danny', 'Danny Radio. 2002', 'Age nine. Five nine nine nine nine nine is not a real signal report but I have not had a better one.'],
];
const FREQ = [
  ['500', 'The old ships\' calling frequency', 'Empty now. Stan asked me to keep it on the list.'],
  ['2500', 'WWV, time signal', 'A man says the time, there is a tick each second. Nights.'],
  ['3330', 'CHU, Canada, time signal', 'The same, in two languages and with better manners.'],
  ['4340', 'Coast station', 'Reads the weather to ships. Comes and goes. (From nightjar_)'],
  ['4640', 'Nothing since 1998', 'Formerly Olaf Brandvold\'s fence. (Doris)'],
  ['5000', 'WWV', 'Best all around. I make the coffee to this one.'],
  ['5390', 'A choir', 'Fades in about 3 am. Never announced. I have written down eleven hymns and one I think is a beer song. (nightjar_)'],
  ['6040', 'Farm prices and a polka', 'Then farm prices. Dependable.'],
  ['6840', 'Numbers station', 'A lady, groups of five. Top of the hour. Do not write to me asking what it means.'],
  ['6959', '?', 'See Doris\'s message on the <a href="/board/messages/300.html">board</a>. Quarter past the hour. Not every hour.'],
  ['7026', 'Me', 'Code, slow. Ten to three or after four in the morning.'],
  ['7335', 'CHU again', 'Afternoons.'],
  ['9690', 'Piano', 'The same record for two winters. Somebody has gone home and left it on. (nightjar_)'],
  ['9745', 'Ecuador', 'Birthdays are read at twenty past. They will read yours if you write to them. March 9 is taken.'],
  ['10000', 'WWV', 'This is the man on the reel. See <a href="/reels.html">The Reels</a>.'],
  ['11580', 'Unidentified, South Pacific', 'Ukulele, then what I believe are fishing reports. Dawn only.'],
  ['14200', 'Harry and Joan, Tasmania', 'Mornings, theirs. Just key it. They will know.'],
  ['15000', 'WWV', 'Daytime.'],
];
const REELS = [
  ['1', 'Oct 1962', 'Test. Me counting. A dog, ours, Sparky.'], ['4', 'Oct 1962', 'The whole dial, one night that week. Everybody talking at once and then at 2 am nobody was.'], ['9', 'Nov 1963', 'I did not label this one and I know what is on it.'], ['12', 'Jul 1965', 'Mr. Peel, G3TWP, explaining leeks. 40 minutes.'], ['17', 'Nov 1966', 'Stan, W8LKE, in the gale. You can hear the boat.'], ['22', 'Jul 1969', 'Moon landing as heard from Tasmania, by way of Harry holding his microphone to the television.'],
  ['28', 'Apr 1971', 'Peepers in the ditch. Not radio.'], ['33', 'Dec 1972', 'Ruth, age 11, reading the news. She made it up. There is a flood in it.'], ['36', 'Aug 1973', 'Lightning, close. This is the one that got the old antenna.'], ['41', 'Jan 1974', 'Trying for Ecuador. WWV, and something from South America. Not a good catch. <b>See below.</b>'], ['47', 'Jul 1976', 'Fireworks from the fairground, with church bells.'], ['52', 'Jan 1978', 'The blizzard. Three days of it. Mostly people asking after other people.'],
  ['60', 'Sep 1978', 'Luz Marina\'s schoolroom, Peru, the children singing. The best thing I own.'], ['66', 'Mar 1979', 'Cocos Island. Somebody falls off something at 11 minutes.'], ['71', 'May 1982', 'Ecuador at last. I am chewing.'], ['78', 'Feb 1985', 'The choir. I thought nightjar_ had discovered it but here it is.'], ['84', 'Nov 1989', 'Forty stations in one night, all with the same news, and every one of them had somebody laughing in the background.'], ['90', 'Jun 1995', 'Retirement party at the plant. The lathes are off. I had never heard the building.'], ['97', 'Nov 2004', '6959 kHz. First new reel since 1999. <a href="/files/numbers_6959.wav">There is a file of it.</a>'],
];
const NOTES = [
  ['November 18, 2004', 'Danny passed. He is eleven and he got 33 of 35. I have written his name in the log for today though strictly he was not on the air.<p>Earplugs: two coffee cans gone to the Brandt boy for their drummer. That leaves most of a drum.'],
  ['November 14, 2004', 'The committee (Stan, Doris, Len) has been at 6959 for ten days and is no further along and has never been happier.<p>Cleaned the contacts on the HR-60. It did not need it.'],
  ['November 11, 2004', 'Veterans Day. Flag up at the VFW, eggs after. Then a young woman from the <a href="http://www.mapletoncourier.com/">Courier</a> came and had coffee with me in the shack for two hours. She asked what it is I like about it. I said there is always somebody up. Then she asked could she just sit and listen for a while, and we did that.<p>She left her gloves. They are on the hook by the door.'],
  ['November 8, 2004', 'Aurora to straight overhead. See the board. I stood out there until the back of my neck hurt.'],
  ['October 31, 2004', 'Halloween. Gave out 64 full size candy bars. I do not hold with the small ones. Best costume was a girl who came as static. I knew it right away. I said, "Channel 3, between programs," and she was so pleased I gave her two.'],
  ['October 17, 2004', 'Up the tower to look at the rotator. I am 71 and Ruth does not read this page so I can say so. It was clear to the county line. Took a picture when I got down.<p><center>' + plate('tower.jpg', 300, 400, '68 feet. The red light is not required at that height. People have gotten used to it.') + '</center>'],
  ['September 19, 2004', 'Five years. Ruth came. We had pork chops.'],
  ['September 12, 2004', 'A letter from a Miss Kowalczyk in Columbus, who keeps a page about the young people. She had eleven theories about reel 41. I answered the same day. It is a strange thing to be asked a question you had been waiting on.'],
  ['August 7, 2004', 'Swapped the coax on the 40 meter wire. Forty cents worth of corrosion had been costing me half of Asia.'],
  ['July 9, 2004', 'Harry can hear again. Read the board. I went out and sat in the truck a minute after that one.'],
  ['June 21, 2004', 'Field day weekend coming up. The club has asked me to bring the generator and the potato salad. I make it from the card, in her handwriting. It says "enough mustard" and does not give an amount.'],
  ['March 9, 2004', '71 today. Ecuador read my name. They said "Señor Walter Prrruit, de Mapleton." I had the recorder off, naturally.'],
  ['February 14, 2004', 'Called CQ at ten to three on 7.026. Left the shop light on.'],
  ['January 25, 2004', 'Route 4 closed. I had taken this picture the day before and thought it looked bad then.<p><center>' + plate('route4.jpg', 320, 200, 'Route 4 on the 24th, looking toward town, before it got worse.') + '</center>'],
  ['January 3, 2004', 'Dusted. (There are forty angels in the front room. I do them Saturdays.) One has lost a hand and I have looked everywhere for it. I could turn a new one on the small lathe but it would be too good.'],
];

const gb = guestbook('dxshack', [
  { name: 'Carol (Danny\'s mom)', from: 'Dubuque, Iowa', date: 'November 17, 2004', msg: 'Walt, he slept with the certificate. I want you to know that two years ago this child would not read a book. Thank you, all of you.', reply: 'He did the work. Please tell him the grounding rod can be copper clad, it need not be solid.' },
  { name: 'arthur_b', from: 'Port Ellery, Maine', url: 'http://www.dailybench.org/', date: 'November 9, 2004', msg: 'Had the lights here too, Sunday. Sat on the bench for them. Your page about your wife is a good page.', reply: 'I look at your bench most mornings after WWV. I would know it anywhere now.' },
  { name: 'half_a_worm', from: '', date: 'November 3, 2004', msg: 'SEVEN STATES', reply: 'Keep a list.' },
  { name: 'webmaster_ray', from: 'Moncton, NB', url: 'http://www.rayswebworkshop.com/', date: 'August 14, 2004', msg: 'Nice page! Keep up the good work! Visit mine! - Ray  P.S. Every tag closed and not one frame. I showed it to Doreen.', reply: 'Thank you Ray. I learned it from your page. I had to print it.' },
  { name: 'Viktor S.', from: 'Novosibirsk', date: 'May 2, 2004', msg: 'Hello Walter. My granddaughter finds on the internet my card of 1975! I am UA9KTT. Now we may say anything we like. So: I have bad knee, three grandchildren, and garden. Equipment same as last time.', reply: 'Viktor. I read this four times. I have a bad shoulder, one granddaughter, and no garden to speak of. Equipment also the same. I am writing you a proper letter.' },
  { name: 'marge_in_tulsa', from: 'TULSA OK', url: 'http://www.geoplots.com/Heartland/Garden/2207/', date: 'January 11, 2004', msg: 'I WAS LOOKING FOR A SHACK... FOR THE GARDEN... BUT I READ THE WHOLE THING... MY LATE HUSBAND HAD A CB RADIO... HIS NAME WAS "BIG BISCUIT"...', reply: 'I believe I may have heard him.' },
  { name: 'M. Kessler', from: 'Northfield State University', url: 'http://www.cs.northfield-state.edu/~mkessler/', date: 'October 2, 2003', msg: 'Your table of frequencies is correctly sorted and its header row repeats. I checked two of the time signals against my watch. One of us was off by a second. It was me.', reply: 'It is generally the watch.' },
  { name: 'nightjar_', from: '', url: 'http://www.geoplots.com/Observatory/Dome/1138/', date: 'January 12, 2002', msg: 'so this is what it looks like from the front. i only ever knew it as a sound. good chair, by the sound of it.', reply: 'It squeaks. You have good ears.' },
  { name: 'Ruth', from: 'Dayton', date: 'March 15, 1997', msg: 'Hi Dad. It works! Mom says you have been out there typing since lunch.', reply: 'Hello Ruth. I am testing it.' },
], { owner: 'Walt', replies: ['Thank you for stopping by, %n. Received five by nine. 73, Walt', 'Good to have you, %n. The board is open all night if you want company.', '%n, thank you. I read every one of these and I write them in a book as well, in case.', 'Much obliged, %n. If you have a radio in the house, go and turn it on tonight. Any radio. 73, Walt', 'Hello %n. Write down what time it is where you are, next time. I like to picture it. 73, Walt'] });

// ── the gray line ──
const PLACES = [['Mapleton', 40.8, -82.5], ['Tromso', 69.6, 18.9], ['Hexham', 55, -2.1], ['Novosibirsk', 55, 82.9], ['Sendai', 38.3, 140.9], ['Tasmania', -41.1, 146.8], ['Ecuador', -1.2, -78.5], ['Ica, Peru', -14, -75.7], ['Transvaal', -25, 29], ['Cocos Island', 5.5, -87], ['Hawaii', 20, -156], ['New Zealand', -41, 174], ['Cape Verde', 15, -23.6], ['Ceylon', 7, 80], ['Iceland', 64.5, -21], ['Portugal', 39, -9], ['Samoa', -13.8, -172], ['Alaska', 61, -150]];
const R = Math.PI / 180;
function sun(d) { // declination and the longitude where it is noon
  const n = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5, h = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600, b = 2 * Math.PI * (n - 81) / 364;
  const dec = -23.44 * Math.cos(2 * Math.PI * (n + 10) / 365.25), eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b); return { dec, lon: -15 * (h - 12 + eot / 60) };
}
const alt = (s, la, lo) => Math.asin(Math.sin(la * R) * Math.sin(s.dec * R) + Math.cos(la * R) * Math.cos(s.dec * R) * Math.cos((lo - s.lon) * R)) / R;
const p2 = n => String(n).padStart(2, '0');
function mount(doc, env) {
  const cv = doc.getElementById('gl'); if (!cv) return;
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, $ = id => doc.getElementById(id);
  const map = () => {
    const s = sun(now()); g.clearRect(0, 0, W, H);
    for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) { const a = alt(s, 90 - y * 180 / H, x * 360 / W - 180); if (a > 3) continue; g.fillStyle = a > -6 ? 'rgba(90,70,80,.42)' : 'rgba(6,10,40,.66)'; g.fillRect(x, y, 3, 3); }
    const at = (la, lo) => [((lo + 540) % 360) * W / 360, (90 - la) * H / 180]; let [x, y] = at(s.dec, s.lon); g.fillStyle = '#ffe860'; g.strokeStyle = '#a06000'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.stroke();
    [x, y] = at(40.8, -82.5); g.fillStyle = '#ff2010'; g.fillRect(x - 2, y - 2, 5, 5); g.font = 'bold 11px Arial'; g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.strokeText('K8WLT', x + 6, y + 4); g.fillText('K8WLT', x + 6, y + 4); g.lineWidth = 1;
    const near = PLACES.filter(([, la, lo], i) => i && Math.abs(alt(s, la, lo) + 1.5) < 6).map(p => p[0]); $('try').textContent = near.length ? near.join(', ') : 'nobody I know. Open ocean. Listen anyway'; const me = alt(s, 40.8, -82.5); $('me').textContent = me > 3 ? 'It is day at my place.' : me > -6 ? 'IT IS GRAY LINE AT MY PLACE RIGHT NOW. I am in the shack.' : 'It is dark at my place.';
  };
  const tick = () => { const d = now(); $('utc').textContent = `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`; let l; try { l = d.toLocaleTimeString('en-US', { timeZone: 'America/New_York' }); } catch { l = '-'; } $('loc').textContent = l; };
  map(); tick(); env.every(1000, tick); env.every(30000, map);
}

const pages = {
  '/': () => page('/', "Walt's DX Shack - K8WLT", `<center><img src="title.gif" width=560 height=110 alt="Walt's DX Shack"></center>
${HR}
<p>Good evening, or whatever it is where you are. My name is Walt Pruitt and I live in Mapleton, Ohio. I am 71 years old. I was a machinist for forty years and I have been listening to the radio for sixty.
<p>DX is an old telegrapher's way of writing "distance." A DXer is somebody who would sooner hear a man in Peru read the price of onions, badly, than hear his own neighbor clearly. That is about all there is to it. You need a radio, a piece of wire, and some patience, and you can start tonight.
<center><table border=0 cellpadding=6><tr><td>${plate('rig.gif', 460, 190, 'The Hollis HR-60. Nineteen tubes. Bought used in 1963 and I have not had a reason to shop since.')}</td></tr></table></center>
<h2>What is here</h2>
<table border=0 cellpadding=3 width="100%">${[['/started.html', 'How I Got Started', 'An oatmeal box, a bedspring, and the year 1944.'], ['/shack.html', 'The Equipment', 'All of it, with what is wrong with it.'], ['/qsl.html', 'QSL Cards', 'Fifteen out of about four thousand. These are the postcards operators send each other.'], ['/freqs.html', 'Frequencies', 'Where to listen and when.'], ['/propagation.html', 'Propagation', 'Why you can hear Ecuador at midnight and not at noon.'], ['/reels.html', 'The Reels', 'Ninety-seven tapes. Number 41 is the one people ask about.'], ['/garage.html', 'The Record', 'How some young people came to make one in my garage.'], ['/notes.html', 'Shack Notes', 'I write in this when something happens.'], ['/eleanor.html', 'Eleanor', 'My wife.'], ['/board/', 'The Message Board', 'The best part. Since 1997. Be civil and somebody will answer you, possibly at four in the morning.'], ['/links.html', 'Links', 'Other people\'s pages.'], ['/guestbook.html', 'Guest Book', 'Please sign it.']].map(([u, t, d]) => `<tr><td valign=top width=20><img src="${dl}" width=14 height=14 alt="*"></td><td valign=top nowrap><a href="${u}"><b>${t}</b></a></td><td valign=top>${d}</td></tr>`).join('')}</table>
${HR}
<h2>The Gray Line, right now</h2>
<p>The gray line is where the sun is coming up or going down. For about half an hour along that line the short waves carry farther than they have any business doing. If you and another fellow are both sitting on it you can talk halfway round the world on the power of a night light.
<center><table border=3 bordercolor="#0a5a5a" cellpadding=0 cellspacing=0 bgcolor="#faf4e0"><tr><td colspan=2><div style="position:relative;width:540px;height:270px"><img src="worldmap.gif" width=540 height=270 border=0 alt="Map of the world"><canvas id=gl width=540 height=270 style="position:absolute;left:0;top:0"></canvas></div></td></tr>
<tr><td align=center width="50%" style="padding:5px"><tt><b>UTC &nbsp;<span id=utc>--:--:--</span></b></tt></td><td align=center style="padding:5px"><tt><b>MAPLETON &nbsp;<span id=loc>--:--:--</span></b></tt></td></tr>
<tr><td colspan=2 align=center class=s style="padding:5px"><span id=me></span><br>On the gray line now: <b><span id=try>...</span></b></td></tr></table></center>
<p class=s><center><i>(It redraws itself twice a minute. My grandson in law did the arithmetic with me. We checked it against the kitchen window.)</i></center>
${HR}
<h2>New</h2>
<table border=0 cellpadding=3><tr><td valign=top nowrap><b>Nov. 18</b></td><td><a href="/board/messages/240.html">Danny passed his test.</a> He is eleven.</td></tr><tr><td valign=top nowrap><b>Nov. 5</b></td><td>A <a href="/board/messages/304.html">recording</a> of the station on 6959 that Doris found. Nobody can make anything of it. Ideas are welcome.</td></tr><tr><td valign=top nowrap><b>Nov. 2</b></td><td>To everyone who has come from <a href="http://www.thebasementboards.com/">The Basement</a>: hello. You are welcome here. It is a garage and not a basement but it is dry.</td></tr><tr><td valign=top nowrap><b>Sept. 20</b></td><td>I moved some of the pictures on <a href="/eleanor.html">Eleanor's page</a>.</td></tr></table>
${HR}
<center>${counter('dxshack', 31406, 'odo')}<br><font size=2>stations heard since March 8, 1997</font><p>
<table border=0 cellpadding=4><tr><td>${ring('homely', 'Homely Home Pages', 'This is a Homely Home Page.')}</td><td>${ring('night', 'Up Past Three', 'This page is <b>up past three</b>. Well, up at four.')}</td></tr></table><p>
${b88('notepad', null, 'made with notepad')} ${b88('wanderer', null, 'Best viewed with Wanderer')} ${b88('y2k', null, 'Y2K ready')} ${b88('candle', null, 'a light in the window')}</center>`, 'November 18, 2004'),

  '/started.html': () => page('/started.html', 'How I Got Started', `
<p>In 1944 I was eleven. My brother Donald was nineteen and he was somewhere in the Pacific, and my mother had the radio in the kitchen on from the time she got up. She did not listen to it exactly. She wanted it on.
<p>There was a boy down the road named Emmett Foss who had a crystal set. He had wound it on an oatmeal box. He traded it to me for a jackknife and two live rabbits. It had no battery and no cord, and I could not see how it could possibly work, and I have to say I am still not entirely satisfied on that point.
<p>I hooked it to the bedspring. I got Cleveland right off. Then about the third night, very late, I was moving the wire over the crystal and I got a man with an English accent reading the names of towns. That was all he did. He would say a town and stop, and say another. I learned later it was a news bulletin for people who had to write it down by hand. I did not know that then. I lay there in the dark and it came to me that he was in a room somewhere, and it was morning where he was, and he had no idea that I was there.
<p>I have been trying to get over that for sixty years.
<h3>The license</h3>
<p>The government started the Novice class in July of 1951 and I was in the first bunch. I was eighteen. You had to send and receive five words a minute and I had been practicing with a spoon on the edge of the bathtub. My transmitter came out of a bomber. It was army surplus, $4.95, and I ran it at the back of the chicken house so as not to get into my mother's programs.
<p>My first contact was with a man in Altoona, Pennsylvania, named Gus. He said my signal had chirp. It did. I have his card. He told me to send slower and I would get there sooner.
<h3>The Army</h3>
<p>They took me in 1953. When they found out I knew code they put me in the Signal Corps and sent me to Korea, where I got there about when it stopped. I spent fifteen months on a hill with a receiver and a stove. I learned to solder there from a sergeant named Oakes who would look at your joint and then look at you.
<p>That is all I have to say about that, except that it was the best listening location I ever had.
<h3>K8WLT</h3>
<p>I came home at the end of 1954, and my old call had lapsed, so I sent in for a new one. You did not get to pick. They went down the list. It came up K8WLT. Eleanor, whom I had known for about a month, said, "Well, that's you, then. Walt with the A out." I had not noticed it.
<p>I went to work at Mapleton Tool &amp; Die in February of 1955, and retired in June of 1995. I made parts of things. Some of the parts are still going around up there, on two weather satellites, and I think about that when they go over.
<h3>Advice</h3>
<p>I get asked what to buy. Don't buy anything. Somebody in your family has a radio with an SW on the dial. It is in the basement or your aunt's spare room. Hang twenty-five feet of wire out the window, turn off the television and anything with a dimmer, and begin at 5.9 megahertz after dark. Go slowly. Everybody goes too fast.
<p>Keep a notebook. Put down the time, the frequency, and what you heard, and a little about the weather. You will be surprised what you are glad to have.`, 'March 9, 2003'),

  '/shack.html': () => page('/shack.html', 'The Equipment', `
<center>${plate('shack1974.jpg', 420, 316, 'The shack in 1974. I have not changed much. There are more cards, and the clock is now right.')}</center>
<p>It is the north half of a two car garage. We have not had two cars in it since 1968. It has a stove, a bench, a good chair and a bad chair. The bad chair is mine.
<table border=1 bordercolor="#a08850" cellpadding=6 cellspacing=0 bgcolor="#faf4e0" width="100%">
<tr bgcolor="#0a5a5a"><td><font color="#ffffff"><b>What</b></font></td><td><font color="#ffffff"><b>Since</b></font></td><td><font color="#ffffff"><b>What is wrong with it</b></font></td></tr>
${[['Hollis HR-60 receiver, 19 tubes', '1963', 'Nothing. It takes forty minutes to warm up and so do I.'], ['Hollis HR-22 receiver', '1957', 'Drifts. I keep it for company, and for 500 kilocycles.'], ['Transmitter, home built, 75 watts', '1959, rebuilt 1971', 'I built it, so I know what is wrong with it.'], ['Straight key, brass, on a marble base', '1951', 'The marble is from a bathroom in Shelby. There is a chip.'], ['Tower, 68 feet', '1960', 'I am the one who has to paint it. Every sixth year.'], ['Beam antenna, top of same', '1979', 'The rotator sticks at northeast. Fortunately I like northeast.'], ['40 meter wire, house to the maple', '1982', 'The maple has grown eleven feet.'], ['Tape recorder, Hollis Tonemaster', '1962', 'Third set of belts. See <a href="/reels.html">The Reels</a>.'], ['Clock, 24 hour, set to UTC', '1970', 'Runs true. The one in the kitchen is ten minutes fast and is staying that way.'], ['Soldering iron, American Beauty', '1962', 'New cord, 1988. New cord, 2001.'], ['Computer, Casement 98', '1997', 'Eleanor bought it, because I was going through her typewriter ribbons. It does the log and this page. People tell me it is out of date. It has not noticed.'], ['Portable transistor set', '1966', 'Dropped from the tower in 1979. Works better.'], ['Ear plugs, foam, one drum', '1995', 'The plant was throwing them out. About 9,000 pair.']].map(r => `<tr>${r.map((c, i) => `<td valign=top ${i === 1 ? 'nowrap' : ''}>${i ? c : `<b>${c}</b>`}</td>`).join('')}</tr>`).join('')}</table>
<h3>About tubes</h3>
<p>I am asked why I do not get a modern set. I have tried them. My grandson in law lent me one the size of a sandwich that will do everything mine will. It was very good. But you turn it on and it is just on. There is nothing to watch. The HR-60 comes up a little at a time, the dial first and then the hiss and then, way down in it, somebody.
<h3>The clock</h3>
<p>If you only do one thing, set a clock to UTC and hang it up where you can see it. It is the same time there for everyone. I find it a comfort to have one thing like that in the room.`, 'August 7, 2004'),

  '/qsl.html': () => page('/qsl.html', 'QSL Cards', `
<p>When two operators make contact they mail each other a card to prove it. QSL means "I confirm I received you." I have about four thousand. They are in shoe boxes by continent, apart from the ones on the wall. These are fifteen that I would take with me if there was a fire.
<p class=s><i>(I scanned these at the library. The young man there was very patient. Some are faded, and so would you be.)</i>
<table border=0 cellpadding=8 cellspacing=0 width="100%">${QSL.map(([f, t, w], i) => { const im = `<td width=312 valign=top><a name="${f}"></a><table border=2 bordercolor="#a08850" cellpadding=4 cellspacing=0 bgcolor="#faf4e0"><tr><td><img src="qsl_${f}.gif" width=300 height=190 border=0 alt="QSL card, ${t}"></td></tr></table></td>`, tx = `<td valign=top><h3 style="margin-top:0">${t}</h3>${w}</td>`; return `<tr>${i % 2 ? tx + im : im + tx}</tr>`; }).join('')}</table>
<p>If you hear me, write and tell me when and how well, and I will send you one of mine. No charge. I answer all of them. It may take a week as I do them on Sundays.`, 'May 9, 2004'),

  '/freqs.html': () => page('/freqs.html', 'Frequencies', `
<p>All in kilohertz. Times are Ohio time. These move around, and so does everybody, so if it is not there tonight try tomorrow.
<center><table border=1 bordercolor="#a08850" cellpadding=5 cellspacing=0 bgcolor="#faf4e0" width="96%"><tr bgcolor="#0a5a5a"><td align=right><font color="#ffffff"><b>kHz</b></font></td><td><font color="#ffffff"><b>Who</b></font></td><td><font color="#ffffff"><b>Remarks</b></font></td></tr>
${FREQ.map(([k, w, r], i) => `${i === 9 ? '<tr bgcolor="#0a5a5a"><td align=right><font color="#ffffff"><b>kHz</b></font></td><td><font color="#ffffff"><b>Who</b></font></td><td><font color="#ffffff"><b>Remarks</b></font></td></tr>' : ''}<tr ${i % 2 ? 'bgcolor="#f0e8cc"' : ''}><td align=right valign=top><tt><b>${k}</b></tt></td><td valign=top>${w}</td><td valign=top>${r}</td></tr>`).join('')}</table></center>
<h3>Bands, more generally</h3>
<pre>  49 meters    5900 -  6200    Nights. Start here.
  41 meters    7100 -  7400    Nights. Crowded.
  31 meters    9400 -  9900    My favorite. Any time but noon.
  25 meters   11600 - 12100    Late afternoon.
  19 meters   15100 - 15800    Days.
  16 meters   17480 - 17900    Days, good years.
  13 meters   21450 - 21850    Good years only. This is not one.</pre>
<p>Several of these were found by nightjar_, who posted here from 2000 to 2003 and had more patience than any of us. I have left his initials on them. His own list is on <a href="http://www.geoplots.com/Observatory/Dome/1138/">his page</a>.
<p>If you have one to add, put it on the <a href="/board/">board</a>. I check every one myself before it goes on the list. It took me four months to confirm the ukulele.`, 'November 6, 2004'),

  '/propagation.html': () => page('/propagation.html', 'Propagation', `
<p>This is the part people think is hard. It is not. It is mostly knowing what time it is.
<h3>The ceiling</h3>
<p>About a hundred miles up there is a layer of the air that the sun has knocked about until it will carry a current. Short waves go up, hit it, and come down again a long way off, and then bounce off the ground or the sea and go up again. That is how a man in Peru gets into my garage. He does not come through the wall. He comes off the ceiling, three or four times.
<h3>Day and night</h3>
<p>In the daytime there is a second, lower layer that soaks up the low frequencies like a rug. When the sun goes down somebody rolls up the rug. So: <b>high numbers by day, low numbers by night.</b> If you remember that you know as much as I did for the first ten years.
<h3>The gray line</h3>
<p>At sunup and sundown the rug is gone but the ceiling is still lit. That is the best of both. Look at the map on my <a href="/">front page</a>. If you are on the line, and somewhere you want to hear is on the line, drop what you are doing. Supper keeps.
<h3>The seasons</h3>
<p>Winter is best. Less lightning, longer nights, and nobody expects you to be outdoors. December and January on 31 and 49 meters are as good as anything on earth.
<h3>The sun</h3>
<p>The sun gets spots, and then it gets over them, and it takes eleven years. With a lot of spots the high bands open up and you can work Australia with a wet string. We had that around 2000. We are on the way down now and the bottom will be in 2006 or so. Don't be discouraged. Some of my best listening has been in the poor years. You get fewer stations and you get to know them.
<h3>Storms</h3>
<p>When the sun throws something at us the whole business can go dead for a day or three. That is what happened the week of <a href="/board/messages/220.html">November 7</a>. Go outside and look north. You have lost the radio but you have been given something else.
<h3>Noise</h3>
<p>Most of what you think is the sun is in your own house. In order of guilt: dimmer switches, the television, the computer, the neighbor's computer, fluorescent lights, an electric blanket, fish tanks, a fence. Take a battery set, throw the main breaker, and see what is left. Warn your family first. I did not, in 1976, and there was a cake in the oven.
<h3>What a good night sounds like</h3>
<p>I have tried to write this down and I can't do it very well. The hiss goes down. It gets sort of deep. You notice you can hear the room the announcer is in. Then you move the dial a hair and there is someone else, and another behind him, and it goes back and back like a street with the lights on.`, 'October 3, 2004'),

  '/reels.html': () => page('/reels.html', 'The Reels', `
<p>I bought the tape recorder in October of 1962 because it seemed like a week somebody ought to be writing down. I have kept on with it, off and on. There are ninety-seven reels on the shelf on the north wall. I don't need the lights on to find one.
<p>These are not all of them, only the ones I would play you if you came over.
<center><table border=1 bordercolor="#a08850" cellpadding=5 cellspacing=0 bgcolor="#faf4e0" width="94%"><tr bgcolor="#0a5a5a"><td><font color="#ffffff"><b>Reel</b></font></td><td><font color="#ffffff"><b>Date</b></font></td><td><font color="#ffffff"><b>What is on it</b></font></td></tr>${REELS.map(([n, d, w]) => `<tr ${n === '41' ? 'bgcolor="#f4dca0"' : ''}><td align=right valign=top><tt><b>${n}</b></tt></td><td valign=top nowrap>${d}</td><td valign=top>${w}</td></tr>`).join('')}</table></center>
<a name=41></a><h2>Reel 41</h2>
<p>This one got away from me and is on a record. I have had a good many letters, so here it is once and for all.
<p>January of 1974. I was after Ecuador. The band would not hold still, and what I got was mostly the time signal from Colorado with the edge of some music behind it, from South America by the sound of it. I never did identify the station. As DX it is not worth the tape.
<p>At a minute and nineteen seconds my wife comes in from the house. She says three words. Then the chair.
<p>I did not know I had it until about a week later when I went to tape over it. I didn't tape over it.
<p>In 2003 a boy named Owen Reyes put that reel on by accident, in this garage, looking for a blank. How that came about is on <a href="/garage.html">the next page</a>. A young woman in Columbus wrote and asked me about it and my letter to her is on <a href="http://www.staticandsignal.net/">her page</a>, and I have nothing to add to it. Nobody had asked me before. I think people supposed I would rather they didn't.
<p>It had snowed about four inches, if you are wondering. We went and stood in it.`, 'November 6, 2004'),

  '/garage.html': () => page('/garage.html', 'The Record', `
<p>My nephew Gil, Donald's boy, has a record company in Dayton called <a href="http://www.tinrobotrecords.com/">Tin Robot Records</a>. He has a day job as well. In the spring of 2003 he asked if some young people could use my garage for a few weeks, because it is quiet, and because they had forty dollars.
<p>They are called <a href="http://www.papersatellites.com/">The Paper Satellites</a>. I asked what one of those was and they all looked at each other. There is a tall one who does not say much, and a young woman who runs everything, and a drummer, and a young woman who plays the organ, and she can really play it. They came on April 12 and were here until the middle of June.
<h3>What I did</h3>
<ul><li>Fixed the organ. There was a mouse nest in the swell pedal.<li>Fixed two amplifiers, a headphone, and the van. The van has a name.<li>Moved the stove so the tall one would stop singing with his coat on.<li>Made approximately 130 sandwiches.<li>Stayed off the air from six until midnight, for nine weeks. Harry and Joan took it very well.</ul>
<h3>What they did</h3>
<p>They recorded the whole thing with blankets hung over the workbench. They took the phone off the hook and put it back after. They asked the name of everything. When they left they had swept, and somebody had oiled the vise.
<p>I am told I am in one of the songs. I have listened to it. It is accurate about the light on the tower.
<p>It is not my kind of music. I will say that I have had the record on a good deal this year, for something that is not my kind of music.
<h3>The accordion</h3>
<p>While they were at lunch one day Gil left the machine running and got me playing Eleanor's accordion. I have one tune. It took me two years to learn it. He has gone and put it on MP3 Shack, which I agreed to without knowing what it was: <a href="http://www.mp3shack.com/artists/walt-pruitt">my page there</a>. It says I have "fans." One of them is Ruth.
<p><img src="lib/note.gif" alt=""> <a href="/files/waltz_for_eleanor.mp3"><b>waltz_for_eleanor.mp3</b></a> (2.1 MB. Allow ten minutes, on a telephone line.)
<h3>Coffee with the Courier</h3>
${plate('coffee.jpg', 260, 195, 'Hers. I take mine black. November 11.', 'right')}
<p>The <a href="http://www.mapletoncourier.com/">Mapleton Courier</a> sent a reporter to have coffee with me on Veterans Day. They do one of these most weeks. Last time it was the man who has the scissor sharpening.
<p>She had questions written down on a card. We got through two of them. She asked who I talk to out here, and I turned the set on so she could see, and there was a fellow in Portugal describing his kitchen. He was having it retiled. We listened to the whole kitchen. When he signed off she said, "Does he know we were here?" I said no. She wrote that down and underlined it.
<p>I don't know what she will make of it. I have given up trying to guess what people will find interesting. I thought it was Ecuador.
<br clear=all>
<p><b>Saturday, November 27</b> they are playing at the VFW hall here in town. I am on the door. Bring exact change. There are ear plugs.`, 'November 14, 2004'),

  '/eleanor.html': () => `<html><!-- I have left the other buttons off this page. W. -->
<head><title>Eleanor</title><style>td,p{font-family:'Times New Roman',Times,serif;font-size:17px;line-height:25px} .s{font-size:13px;line-height:17px}</style></head>
<body ${BODY}><center><br><table width=560 border=0 cellpadding=8 cellspacing=0><tr><td>
<center><font size=6 color="#0a5a5a"><i>Eleanor</i></font><br><font size=2>Eleanor Hatch Pruitt<br>April 2, 1934 - September 19, 1999</font></center>
<br>
<p>She was behind the counter at Gerber's Hardware in December of 1954. I had been home from the Army nine days. I asked for two hundred feet of copper wire and she asked what it was for. People don't ask. I told her. I told her about the layers of the air and the man in Altoona and I believe I drew on a paper bag. When I was finished she said, "Would you like that in one piece?"
<p>I went back every Saturday. I had wire enough to reach Cleveland.
<p>We were married on June 11, 1955. It was 44 years.
<center>${plate('glories76.jpg', 324, 249, 'Summer of 1976, along the garage.')}</center>
<p>She planted morning glories at the foot of the tower the year it went up. I said they would foul the guy wires. They got to about forty feet. Airplanes could see it. I have put them in every spring since, from her seed, which is in a baby food jar with the date on it, and I am not as good at it. This year they got to nineteen.
<p>She did not care for radio. She said so. She called it "the frying." But she would come out to the garage with her mending around nine, and sit, and I would find her something with music in it. She liked the time signal best. She said he sounded like a man you could rely on.
<p>She could sleep through any amount of static. What woke her was when I shut it off.
<p>She kept the kitchen clock ten minutes fast so that I would be on time for supper. I knew it was fast. She knew that I knew. I came in by that clock for 44 years. It is still ten minutes fast and I still come in by it.
<center>${plate('chair.jpg', 324, 249, 'Her chair. I moved it to paint in 2001 and then moved it back.')}</center>
<p>She played the accordion, at the Grange and for the Methodists, and for the dog. There were a lot of tunes but there was one that she played when she thought nobody was in the house. I don't know the name of it. I never asked because then she would have known I was listening. I learned it off by ear, after, from memory, and I don't have the middle part right. If anyone can tell me what it is I would be obliged. <a href="/files/waltz_for_eleanor.mp3">It goes like this.</a>
<p>She collected angels. She didn't go in for them especially, but someone had given her one and then everybody did. There are forty. She knew who every one of them was from. I wrote it on the bottoms, in pencil, in August of 1999, when she told me. I thought we were just passing the time.
<p>I have her voice on one tape. It is three words long and it is about the weather.
<p>People write to me and say they are sorry, and I thank them. But I would like it understood that I was very lucky. There was a great deal of noise and I found her on the first pass.
<br><br><center><font size=2><a href="/">back to the shack</a></font></center><br>
</td></tr></table></center></body></html>`,

  '/notes.html': () => page('/notes.html', 'Shack Notes', `<p>Not a diary. I write here when something happens.${NOTES.map(([d, t]) => `<h3>${d}</h3>${t}`).join('\n')}<p class=s><i>Everything before 2004 is in a spiral notebook. I may type it in.</i>`, 'November 18, 2004'),

  '/links.html': () => page('/links.html', 'Links', `
<p>Pages I look at. I have been to every one of these this month and they were all still there.
<h3>Time and weather</h3>
<ul><li><a href="http://www.geoplots.com/Observatory/Dome/1138/">the nightjar's nest</a>. He was a friend of this board. It has not been changed since February of 2003. I look in.<li><a href="http://www.dailybench.org/">The Daily Bench</a>. A man in Maine takes a picture of the same bench every day. He has an eye for weather.</ul>
<h3>Family and Mapleton</h3>
<ul><li><a href="http://www.tinrobotrecords.com/">Tin Robot Records</a>. My nephew Gil.<li><a href="http://www.papersatellites.com/">The Paper Satellites</a>. The young people.<li><a href="http://www.staticandsignal.net/">Static &amp; Signal</a>. Miss Kowalczyk's page about them. Very thorough. I would have hired her.<li><a href="http://www.mapletoncourier.com/">The Mapleton Courier</a>. I read the paper one on the porch and then the computer one to see if they match.</ul>
<h3>How to do things</h3>
<ul><li><a href="http://www.rayswebworkshop.com/">Ray's Web Workshop</a>. Everything I know about making a page. He explains it the way a shop foreman would.<li><a href="http://forums.hardreset.org/">HardReset Forums</a>. For computers. I go there when somebody needs to be told about capacitors.<li><a href="http://www.cs.northfield-state.edu/~mkessler/">Prof. Kessler</a>. He is strict, and he is right.</ul>
<h3>For no reason</h3>
<ul><li><a href="http://www.geoplots.com/MuseumMile/Annex/88/">The Lost Glove Archive</a>. A bus driver in Duluth finds single gloves and writes down where. I have sent him two.<li><a href="http://www.geoplots.com/Cloudland/Halo/7777/">Crystal's page</a>. Angels. You can light a candle for somebody. It is only a picture of a candle. I did it anyway.<li><a href="http://www.lunarhollow.org/">Mr. Spackman</a>. I do not agree with him about the Moon. He writes a polite letter.<li><a href="http://www.thebasementboards.com/">The Basement</a>. I was asked there to talk about the tape and they were as nice as could be. I did not understand most of it. There was a discussion of a couch.</ul>
<p>If you are looking for something else there is <a href="http://www.pigeonsearch.com/search?q=shortwave+radio">Pigeon</a>.`, 'November 2, 2004'),

  '/guestbook.html': req => {
    let err = ''; if (req.method === 'POST') { err = gb.add(req.form); if (!err) return { redirect: 'guestbook.html' }; }
    return page('/guestbook.html', 'Guest Book', `<p>Please sign in. I like to know who has been through. There used to be a real one, in the shack, on a string, with a pencil. There still is.
${err ? `<p><font color="#c02020"><b>${err}</b></font>` : ''}
<center><table border=2 bordercolor="#a08850" cellpadding=8 cellspacing=0 bgcolor="#faf4e0"><tr><td>${gb.form({ fields: ['name', 'from', 'url', 'msg'], labels: { name: 'Name or call sign:', from: 'Where you are:', url: 'Your page, if any:', msg: 'Remarks:' }, button: 'Sign the book', rows: 4, cols: 44 })}</td></tr></table></center>
<p>${gb.entries().map(e => `<hr size=1 color="#a08850"><b>${e.url ? `<a href="${e.url}">${e.name}</a>` : e.name}</b>${e.from ? `, ${e.from}` : ''} <font size=2><i>${e.date}</i></font><br>${e.msg}${e.reply ? `<br><font color="#0a5a5a">&nbsp;&nbsp;&nbsp;<b>Walt:</b> ${e.reply}</font>` : ''}`).join('<br><br>\n')}`, 'November 18, 2004');
  },

  '/board/': () => `<html><head><title>Walt's Message Board</title></head><body ${BODY}>
<center><h1><font color="#0a5a5a">Walt's Message Board</font></h1><font size=2>Since March 8, 1997. Newest at the top. It is a long page, let it load.<br>You do not need a license to post here, only to transmit.</font></center><hr size=7 width="75%">
${board.board()}
<p><center><font size=2>[ <a href="/">Back to the shack</a> ] [ <a href="/guestbook.html">Guest book</a> ]<br><i>The shop light is on.</i></font></center></body></html>`,

  '/files/numbers_6959.wav': { download: { name: 'numbers_6959.wav', size: 1367084, kind: 'audio', audio: 'numbers-6959' } },
  '/files/waltz_for_eleanor.mp3': { download: { name: 'waltz_for_eleanor.mp3', size: 2201600, kind: 'song', song: 'waltz-for-eleanor' } },
};

export default {
  assets: 'assets/sites/dxshack/',
  pages,
  route: req => board.route(req),
  crawl: () => board.crawl(),
  mount,
  notFound: req => page('404', 'Nothing Heard', `<p>I tuned all around <tt>${String(req.path).replace(/[<>&]/g, '')}</tt> and there is nothing there but hiss. It may have faded, or I may have typed it wrong. Try the <a href="/">front page</a>.`),
};
