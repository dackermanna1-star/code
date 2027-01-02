// the nightjar's nest. GeoPlots, Observatory/Dome/1138. Last touched February 14, 2003.
import { guestbook, db, now, esc, ringUrl, b88 } from '../../net/server.js';

const gb = guestbook('nightjar', [
  { name: 'joshh_182', from: 'mapleton', date: 'October 30, 2004', msg: 'walt at the vfw said this guy used to send him weather. cool page. sad page' },
  { name: 'moth_', from: '', date: 'September 9, 2004', msg: 'the lamp is on again.' },
  { name: 'webmaster_ray', from: 'Moncton, NB', url: 'http://www.rayswebworkshop.com/', date: 'June 3, 2004', msg: 'Nice page! Keep up the good work! Visit mine! - Ray<br><br>P.S. I see it has not been updated in some time. No rush at all. All your tags are closed and it is holding up fine. Regards, Ray' },
  { name: 'gloomcookie_', from: 'portland', url: 'http://www.jotjournal.com/users/gloomcookie_/', date: 'March 21, 2004', msg: 'I found this by typing "can\'t sleep" into Pigeon at twenty to five. I read all of it. I just wanted to say that somebody did.' },
  { name: 'K8WLT', from: 'Mapleton, Ohio', url: 'http://www.dxshack.org/', date: 'February 14, 2004', msg: 'One year. Still have your QSL card over the bench. The propagation has been poor since you left, which I am sure is a coincidence. 73, Walt' },
  { name: 'dialtone_dee', from: 'Baltimore', url: 'http://www.thebasementboards.com/', date: 'August 2, 2003', msg: 'Your account is still there. I am not going to prune it. I prune everybody. That is the nicest thing I have ever said to a person.' },
  { name: 'moth_', from: '', date: 'May 1, 2003', msg: 'the lamp is on.' },
  { name: 'modemgirl', from: 'toronto', date: 'April 11, 2003', msg: 'ok.<br><br>ok. goodnight, n.' },
  { name: 'quietkate', from: 'Halifax', date: 'March 30, 2003', msg: 'Juncos in the yard at first light, about forty. You\'d have written it down so I am writing it down.' },
  { name: 'modemgirl', from: 'toronto', date: 'March 2, 2003', msg: 'your nick is still sitting in #lobby. idle 15 days 20 hours. i keep saying hi to it. i feel like an idiot and i also keep doing it' },
  { name: 'quietkate', from: 'Halifax', date: 'February 19, 2003', msg: 'Neil? It\'s Kate. It is ten past two and I made too much tea.' },
  { name: 'stormchaser_lou', from: 'Wichita KS', date: 'February 16, 2003', msg: 'Going on vacation?? Have fun buddy. Love the obs' },
  { name: 'dj_tanuki', from: 'vancouver', url: 'http://www.djtanuki.net/', date: 'February 14, 2003', msg: 'goodnight n. i left the sign on at the shop for you.' },
  { name: 'ines_k', from: 'montreal', url: 'http://www.thedoor.nu/', date: 'January 30, 2003', msg: 'the last one is finished. come and see it when you have a minute, it is only grey.' },
  { name: 'quietkate', from: 'Halifax', date: 'December 25, 2002', msg: 'Merry Christmas to the only other person logged on.' },
  { name: 'tomasz_w', from: 'Chicago', url: 'http://www.tomaszwieczorek.com/', date: 'November 20, 2002', msg: 'I have read your clouds for September. I think you are photographer also, but without camera. This is cheaper.' },
  { name: 'arthur_b', from: 'Port Ellery, Maine', url: 'http://www.dailybench.org/', date: 'October 8, 2002', msg: 'I check your wind against mine. You had nor\'west 14 and so did I about three hours later. I expect it was the same wind. Arthur' },
  { name: 'moth_', from: '', date: 'June 21, 2002', msg: 'shortest night. hurry.' },
  { name: 'K8WLT', from: 'Mapleton, Ohio', date: 'January 12, 2002', msg: 'Good to put a page to a callsign. Your reception reports are the best I get. Most fellows just say "strong". 73 Walt' },
  { name: 'marge_in_tulsa', from: 'TULSA OK', date: 'December 2, 2001', msg: 'IS THIS THE WEATHER... WE NEED IT FOR SATURDAY... IT IS A CRAFT FAIR... THANK YOU' },
], { owner: 'nightjar_' });

const css = `<style>
body,td{font:13px/20px Georgia,'Times New Roman',serif;color:#9aabd6}
a:link{color:#cfd9f6;text-decoration:none;border-bottom:1px dotted #55669c}a:visited{color:#8f9fd0;text-decoration:none;border-bottom:1px dotted #3d4b7c}a:hover{color:#ffe9a8}
.d{color:#7283bb;font:11px 'Courier New',monospace}h3{font:normal 17px Georgia;color:#cfd9f6;margin:22px 0 6px}
pre{font:12px/17px 'Courier New',monospace;color:#8fa2d2}.q{color:#6b7cb2}
body{scrollbar-face-color:#141c48;scrollbar-track-color:#080d2a;scrollbar-arrow-color:#5b6ca3;scrollbar-highlight-color:#26306a;scrollbar-shadow-color:#050818}
input[type=text],textarea{background:#101844;color:#cfd9f6;border:1px solid #33427c;font:12px 'Courier New'}</style>`;
const nav = [['index.html', 'nest'], ['logs.html', 'logs'], ['radio.html', 'radio'], ['sounds.html', 'sounds'], ['insomnia.html', 'not sleeping'], ['awake.html', 'who else is up'], ['ring.html', 'the ring'], ['links.html', 'links'], ['guestbook.html', 'guestbook']];
const SRC = '<!-- the bench knows what time it is. look at the day i left. -->';
function page(title, body, here, top = '') {
  return `<html>
<head>
<title>${title}</title>
${css}
</head>
<body bgcolor="#0a1034" text="#9aabd6" topmargin=0 leftmargin=0>
${top}<table width=620 cellpadding=0 cellspacing=0 border=0 align=center>
<tr><td height=120 background="sky.jpg" valign=bottom style="padding:0 0 10px 14px"><img src="bird.gif" width=70 height=36 alt="(this is a bird. they sit like that.)" title="(this is a bird. they sit like that.)"></td></tr>
<tr><td style="padding:8px 14px;border-bottom:1px solid #26306a" class=d>${nav.map(([u, t]) => (u === here ? `<span style="color:#ffe9a8">${t}</span>` : `<a href="${u}">${t}</a>`)).join(' &nbsp;')}</td></tr>
<tr><td style="padding:16px 14px 30px 14px">
${body}
</td></tr></table>
</body>
</html>`;
}

const E = [
  ['friday, february 14, 2003. 5:52 am', `<p>wind nw 6 or so. clear. minus nine by the bank sign. i haven't got the instruments with me so this is me holding up a finger. ceiling unlimited, which is a real thing you used to get to write down in my job.
<p>this will be the last one for a good while. nothing is wrong. i want to say that first because i know how it sounds at this hour. i had supper. i am wearing two sweaters. i'm on a borrowed phone line so i'll be quick.
<p>when i put this page up i had the idea that it would be for weather. then people started turning up in it at twenty past three with a mug of something and a complaint about their upstairs neighbour, and it turned out to be for that. i worked it out last night on the back of a log sheet and it comes to about eleven hundred nights, counting the board before this. i was on my own in the building for all of them. i would not say i was alone for more than thirty.
<p>i don't know how you thank people for that so i am just going to put it here where it will stay.
<p>goodnight, all. leave a light on.`],
  ['tuesday, february 11, 2003. 5:10 am', `<p>cleaned out my drawer. found: nine pencils, a sock, a tide table for a place i have never been, a christmas card from the fellow who had this desk before me addressed to the fellow who had it before him.
<p>i put the card back. it seems to come with the desk.`],
  ['sunday, february 2, 2003. 4:15 am', `<p>snow grains. not snow. snow grains are their own thing, they bounce. code SG. i have been here seven winters and i have got to write SG four times.
<p>nobody around to tell so i am telling you.`],
  ['thursday, january 23, 2003. 2:20 am', `<p>minus twenty eight at the instrument shelter. the door stuck and i had to read the thermometer with a flashlight in my teeth. the flashlight is metal. i'll let you work that out.
<p>kate says chickadees lower their temperature at night to get through it, ten degrees or more, they more or less switch off and hope. she said "hope" is not in the paper, that was her.`],
  ['wednesday, january 15, 2003. 3:05 am', `<p>they have sent the letter about the automatic station. it goes on the first of march. it is a good machine, i have met it. it reports every minute and never goes to the bathroom.
<p>it can't see a halo. it has no opinion about halos. i mentioned this to the man and he said nobody had requested halo data since 1988, and i said well, who would they have asked.`],
  ['tuesday, december 31, 2002. 11:58 pm', `<p>eleven people in the channel. that's a record for a night when there are parties. priya is counting it down in the topic line and getting it wrong on purpose.
<p>happy new year. visibility ten miles.`],
  ['friday, december 13, 2002. 3:33 am', `<p>power out from 1:20 to 3:10. i did the 2:00 ob by candle. when the electric comes back in an empty building every machine in it says something, and for about a second they are all saying it at once.`],
  ['monday, november 18, 2002. 4:50 am', `<p>leonids tomorrow night, bad moon for them. i counted thirty one tonight from the roof between obs and i was not really trying. ines asked what they sound like. nothing. i listened, though, since she asked. a dog. a truck gearing down. nothing.`],
  ['sunday, october 27, 2002. 1:59 am, and again', `<p>clocks go back tonight so i get the hour between one and two twice. they pay me for it once. i used the first one to do the dishes and the second one to talk to a retired ferryman about fog.
<p>if you could have one hour over again, people say. well i had one. i would do the dishes second.`],
  ['saturday, october 5, 2002. 3:20 am', `<p>somebody wrote to ask what a nightjar is. it is a brown bird that looks like a piece of bark and only comes out when it's dark and makes a noise like a small engine. people used to believe they stole milk from goats. they don't. they were only ever standing near the goats because that is where the moths were.`],
  ['thursday, september 12, 2002. 2:47 am', `<p>quiet. did the obs. wrote some of the door with ines. i do the words and she does everything that is hard.`],
  ['sunday, july 14, 2002. 4:05 am', `<p>twilight starts at a quarter to four now. i resent it a bit. summer is the thin end of the year for people like us.`],
];
const older = [
  ['friday, april 19, 2002. 3:15 am', `<p>the new people on the ring: tomasz in chicago, who takes pictures of places after everyone has gone home, and ken in vancouver, who runs a printing press all night and makes music that sounds like the press is happy. that is eight of us. i said i'd stop at ten but i say that about biscuits.`],
  ['tuesday, february 26, 2002. 2:30 am', `<p>there's a man in maine who takes a photograph of the same bench every day. he started on new year's. i said to him how long will you do it for and he wrote back "how long will you do the weather for". fair.`],
  ['saturday, november 24, 2001. 4:40 am', `<p>made the web ring tonight. it is called Up Past Three. the idea is you can go around it when you can't sleep and there is somebody at every stop. nobody is obliged to be interesting.`],
  ['wednesday, october 3, 2001. 3:00 am', `<p>still hardly any aircraft in the upper wind reports at night. there are fewer contrails to write down. everyone on the board is up. nobody is saying much, they're only logged on. i think that's allowed.`],
  ['monday, august 13, 2001. 3:10 am', `<p>perseids: 58 in an hour, then cloud. the last one i saw before it closed over went straight down behind the radio mast like a coin in a slot.`],
  ['thursday, june 7, 2001. 2:02 am', `<p>hello. this is a page. a fellow on the radio board said everyone should have one and that it was free. it is about weather, radio, and being awake. i'll try to keep it up.`],
];
const entry = ([d, t]) => `<span class=d>${d}</span>${t}<br><br>`;

const SHEET = (head, rows) => `<pre>${head}
 time   sky   vis  temp   wind      remarks
 -----  ----  ---  -----  --------  -----------------------------------------
${rows}</pre>`;

const pages = {
  '/': () => {
    const h = now().getHours(), lit = db('nightjar').get('lamp', false), up = h < 5;
    return page("the nightjar's nest", `${up ? `<p class=q>${h === 3 ? 'oh. you too.' : 'you\'re up late. or early. i never know what to call it either.'}</p>` : ''}
<p>weather, radio, insomnia. updated at night, when it is updated.</p>
${E.map(entry).join('\n')}
<p class=d><a href="older.html">older</a></p>
<table border=0 cellpadding=0 cellspacing=0 width="100%"><tr><td valign=bottom class=d style="border-top:1px solid #26306a;padding-top:12px"><a name="light"></a>there is a light at the bottom of this page. it stays how you leave it.</td><td align=right style="border-top:1px solid #26306a;padding-top:12px" width=40><a href="light.html" title="${lit ? 'on' : 'off'}" style="border:0"><table border=0 cellpadding=0 cellspacing=2 bgcolor="#1c2656"><tr><td width=10 height=12 bgcolor="${lit ? '#ffe28a' : '#0d143c'}" style="font-size:1px">&nbsp;</td><td width=10 height=12 bgcolor="${lit ? '#ffe9a8' : '#0d143c'}" style="font-size:1px">&nbsp;</td></tr><tr><td width=10 height=12 bgcolor="${lit ? '#ffdf7c' : '#0d143c'}" style="font-size:1px">&nbsp;</td><td width=10 height=12 bgcolor="${lit ? '#ffe59a' : '#0d143c'}" style="font-size:1px">&nbsp;</td></tr></table></a></td></tr></table>
<p class=d>up past three: <a href="${ringUrl('night', 'nightjar', 'prev')}">back one</a> &nbsp; <a href="${ringUrl('night', 'nightjar', 'next')}">on one</a> &nbsp; <a href="${ringUrl('night', 'nightjar', 'rand')}">anyone</a> &nbsp; <a href="${ringUrl('night', 'nightjar', 'list')}">everyone</a></p>
<p class=d>last updated feb 14, 2003. this page lives at <a href="http://www.geoplots.com/">geoplots</a> and was made in notepad.</p>`, 'index.html', SRC + '\n');
  },
  '/light.html': () => { const d = db('nightjar'); d.set('lamp', !d.get('lamp', false)); return { redirect: 'index.html#light', noindex: true }; },
  '/older.html': () => page("the nightjar's nest: older", `${older.map(entry).join('\n')}<p class=d>that's the bottom. <a href="index.html">back up</a></p>`),
  '/logs.html': () => page('logs', `<p>these aren't the official ones. the official ones go to an office in another state and get put in a building. these are the remarks i would have put in if there was a box for it.</p>
<h3>january and february, 2003</h3>
${SHEET('', `feb 11
 04:53  CLR   10+   -6    NW 9      last one on this pad. started a new pad for
                                    the next fellow. there isn't one. left it.
feb 9
 02:53  OVC   4     -2    E 5       snow pellets. they go tik on the hood.
feb 2
 03:53  OVC   2     -7    N 11      SG. !!
jan 29
 04:53  SCT   10+   -14   calm      22 degree halo round the moon. complete.
                                    stood in it. well, under it.
jan 23
 01:53  CLR   10+   -28   calm      you can hear the river freezing from here.
                                    it is two miles off. it groans.
jan 22
 03:53  CLR   10+   -26   NW 3      light pillars over the truck stop.
                                    beautiful. they sell diesel under it.
jan 11
 00:53  BKN   7     -11   W 14      fox on the access road. didn't run. looked
                                    at the anemometer, looked at me.
jan 3
 05:53  OVC   1/2   -3    NE 18     heavy snow. 11 inches on the board. swept it,
                                    did it again at 6.`)}
<h3>autumn, 2002</h3>
${SHEET('', `nov 30
 02:53  CLR   10+   -4    N 6       very transparent. could see the towns.
nov 12
 04:53  FG    1/8   3     calm      fog with the moon in it. like being inside
                                    a lightbulb that is off.
oct 27
 01:53  CLR   10+   2     W 4       first of two.
 01:53  CLR   10+   2     W 3       second of two. wind has dropped.
oct 19
 03:53  BKN   10    6     SW 8      geese, high, going over for eleven minutes.
sep 27
 02:53  RA    3     12    E 12      remains of a hurricane. it had a name when
                                    it started out.
sep 21
 04:53  SCT   10+   9     calm      cloud on the hill only. everywhere else gets
                                    stars and i get a wet hat.
sep 6
 00:53  CLR   10+   14    S 5       distant lightning below the horizon. no sound.
                                    somebody else's weather.`)}
<table border=0 cellspacing=0 cellpadding=0><tr><td><img src="baro1.gif" width=470 height=96 alt="barograph trace"></td></tr><tr><td class=d>week of sept 23. the dip is the hurricane, what was left of it.</td></tr><tr><td height=14></td></tr><tr><td><img src="baro3.gif" width=470 height=96 alt="barograph trace"></td></tr><tr><td class=d>week of oct 14. a perfectly good week. nobody ever frames these.</td></tr></table>
<p class=d><a href="logs2.html">2001 and the first half of 2002</a></p>`, 'logs.html'),
  '/logs2.html': () => page('logs: 2001 to 2002', `<h3>2002, first half</h3>
${SHEET('', `jun 21
 02:53  CLR   10+   13    S 3       shortest one. hardly got my boots off.
may 18
 03:53  OVC   6     1     N 9       snow. in may. i checked the thermometer, then
                                    the calendar, then a second calendar.
apr 30
 04:53  CLR   10+   4     calm      venus mars saturn jupiter mercury all up at
                                    once after supper. saw them on the way in.
mar 9
 01:53  OVC   5     2     SE 22     squall line. 61 mph at 01:40. lost the garbage
                                    can. the barograph jumped like it was poked.
feb 17
 03:53  CLR   10+   -19   calm      nothing at all. i do like a nothing.
jan 1
 00:53  CLR   10+   -12   W 5       two fireworks. one went sideways.`)}
<h3>2001</h3>
${SHEET('', `dec 20
 04:53  CLR   10+   -15   NW 7      moon so bright the shelter had a shadow.
nov 24
 02:53  OVC   8     -1    calm      started a ring. (not a halo. a web one)
nov 18
 04:53  CLR   10+   -5    calm      LEONIDS. stopped counting at 900. had to sit
                                    down. wrote "numerous" on the form because
                                    the form wanted a word.
oct 21
 03:53  CLR   10+   3     N 4       aurora. red, which is rare here. phoned the
                                    sheriff's desk to tell him, he'd already had
                                    four calls about a fire.
sep 14
 02:53  CLR   10+   8     calm      no planes. three nights now. very clear.
aug 2
 01:53  CLR   10+   21    SW 4      heat lightning and a dog who disagreed with it.
jun 7
 02:02  SCT   10+   11    W 6       made a page`)}
<table border=0 cellspacing=0 cellpadding=0><tr><td><img src="baro2.gif" width=470 height=96 alt="barograph trace"></td></tr><tr><td class=d>week of mar 4, 2002.</td></tr></table>
<p class=d><a href="logs.html">newer ones</a></p>`),
  '/radio.html': () => page('radio', `<table border=0 align=right cellpadding=0 cellspacing=0><tr><td width=14></td><td><img src="mast.jpg" width=220 height=165 alt="the mast"></td></tr></table>
<p>there's an old general coverage receiver at the station that belonged to the army once. i fixed the dial lamp and then i was done for.</p>
<p>at night the short waves bounce further. that's all it is, a layer of the sky that sits down in daylight and stands up in the dark. but you turn a knob at two in the morning and there is a man reading the price of wheat in a language you can't name, and he sounds like he is in the cupboard.</p>
<p>reception reports go to <a href="http://www.dxshack.org/">walt's board</a>, where they are polite about it.</p>
<h3>places on the dial i go back to</h3>
<pre> 2500   time signal. a voice says the time and a tone ticks.
        5000 and 10000 too. if you are ever truly lost start here.
 3330   the canadian time signal. same time, nicer manners.
 4340   ships, once in a while. a coast station reading the
        forecast to people who are in it.
 5390   fading in around 3. choir. never announced, never explained.
 6040   farm news, then a polka, then farm news.
 6840   one of the numbers stations. a woman reading groups of five
        digits. i used to find it frightening. now i think, she's at
        work, same as me.
 6959   nothing. i have never once heard anything on it. it's the
        quietest place i know of and i go there to rest my ears.
 7335   the canadians again. hello.
 9690   somebody playing the same piano record since october.</pre>
<p>about numbers stations. people ask what they're for. they're for somebody. that's the whole of it, as far as i can tell. someone, somewhere, is sitting with a pencil, and the message makes perfect sense to them, and it's none of my business. i find that sort of restful.</p>`, 'radio.html'),
  '/sounds.html': () => page('sounds', `<p>night sounds i like. in no order. i keep adding to it.</p>
<table border=0 cellpadding=5 cellspacing=0>
${['a refrigerator stopping. you didn\'t know it was on.', 'snow sliding off a roof in one go.', 'freight train, far off, when the wind is from the south. if you can hear the wheels as well as the horn it will rain.', 'the anemometer in a light wind. it ticks over like something cooling.', 'a modem connecting in another room. someone is going out.', 'somebody in the channel typing "brb" and the door, as it were, closing.', 'ice in a river. it\'s not cracking, it\'s more like furniture.', 'the relay that clicks at 3:07. nobody knows what it does. it has done it every night for seven years. when i asked, the electrician said "what relay".', 'rain starting on a tin roof, before there\'s enough of it to be rain. you can count it.', 'the carrier wave before the station comes on. they have turned the lights on but nobody has walked out yet.', 'my own pencil.', 'owls. obviously.', 'a plow going by with the blade up.', 'kate\'s kettle. she held the phone up to it once. it whistles in two notes. it\'s a minor third.', 'the second before the alarm goes, when the clock makes a little intake of breath.'].map((s, i) => `<tr><td valign=top class=d>${i + 1}.</td><td>${s}</td></tr>`).join('\n')}
</table>
<h3>sounds i can take or leave</h3>
<p>crickets. one cricket is company. more than that is a committee.</p>`, 'sounds.html'),
  '/insomnia.html': () => page('not sleeping', `<table border=0 align=right cellpadding=0 cellspacing=0><tr><td width=14></td><td><img src="window.jpg" width=220 height=165 alt="a chair by a window"></td></tr></table>
<p>i work nights so strictly speaking i don't have insomnia, i have a job. but on my days off i am awake anyway, so i've looked into it.</p>
<p>these are notes. i'm not a doctor. i'm barely a meteorologist.</p>
<p><b>things that do not work.</b> counting. warm milk. the radio play about the submarine. lying there and being reasonable. deciding to. people who sleep well will tell you to clear your mind, which is like a tall man telling you to just reach up.</p>
<p><b>things that work a little.</b> getting up. i mean really getting up, putting on a sweater, going and standing in the kitchen. the bed is where you were losing. go and be somewhere else for twenty minutes. have toast. toast is the most underrated thing a person can do at 4.</p>
<p><b>what it says at night.</b> everybody has a voice that gets up around three and goes through the files. it finds the thing you said to someone in 1994. it's very thorough. what helped me was to notice that it's only ever on shift at that hour. it has never once come to me at two in the afternoon with any of this. i don't take stock tips from somebody who will only talk to me in a car park in the dark.</p>
<p><b>four o'clock.</b> the coldest part of the night is not the middle. it comes right before dawn, after the light has already started, because the ground is still losing heat faster than the sun is putting it in. i have got this written down about two thousand times. it starts to get light and it gets colder. and then it turns. that isn't a poem, it's in the logs.</p>
<p><b>other people.</b> go and find some. there's always somebody up. that is the one fact i have that i'd swear to. <a href="awake.html">here are a few i can vouch for</a>.</p>
<p class=q>if it's worse than that, if it's the kind of night where you frighten yourself, then ring someone who can come over. i mean a telephone. the wire kind. i'll still be here after.</p>`, 'insomnia.html'),
  '/awake.html': () => page('people who are also awake', `<p>people who are also awake. i asked everybody first.</p>
<table border=0 cellpadding=7 cellspacing=0>
<tr><td valign=top class=d nowrap>quietkate</td><td>halifax. birds. types in whole sentences even at four. most nights between eleven and whenever one of us stops making sense. she once told me the entire life of a storm petrel and i forgot to do the 3:00.</td></tr>
<tr><td valign=top class=d nowrap>modemgirl</td><td>toronto. breaks software for a living and then comes home and looks after a channel full of people who break everything else. if you go to <a href="irc://irc.nightowl.net/#lobby">#lobby</a> she will be rude to you for about a week. that's the cover charge.</td></tr>
<tr><td valign=top class=d nowrap>moth_</td><td>i don't know. i asked where they were and they said "near the lamp".</td></tr>
<tr><td valign=top class=d nowrap>dj_tanuki</td><td>vancouver, where it is only midnight, so he is cheating. <a href="http://www.djtanuki.net/">makes music at a print shop</a>.</td></tr>
<tr><td valign=top class=d nowrap>tomasz_w</td><td>chicago. <a href="http://www.tomaszwieczorek.com/">goes out at night with a tripod</a> and waits until there's nobody in the picture. he told me the longest he's waited is two hours and ten minutes, for a man to finish a sandwich.</td></tr>
<tr><td valign=top class=d nowrap>K8WLT</td><td>walt, ohio. <a href="http://www.dxshack.org/">listens to the whole world</a> from a shed. goes to bed at a sensible time but gets up at four, so he comes in at the end like a second shift.</td></tr>
<tr><td valign=top class=d nowrap>ines_k</td><td>montreal. <a href="http://www.thedoor.nu/">builds rooms</a>. says she isn't an insomniac she's just not finished yet.</td></tr>
<tr><td valign=top class=d nowrap>arthur_b</td><td>maine. ran a ferry for forty years and his body still gets him up for the first boat. <a href="http://www.dailybench.org/">he takes a picture of a bench</a> and then, he says, the day is taken care of.</td></tr>
<tr><td valign=top class=d nowrap>dialtone_dee</td><td>baltimore. keeps <a href="http://www.thebasementboards.com/">the basement</a>. not really a night person, just can't leave until everybody else has.</td></tr>
</table>
<p>that's nine. i keep the kettle on for a tenth.</p>`, 'awake.html'),
  '/ring.html': () => page('up past three', `<h3>up past three</h3>
<p>a web ring for people who are awake when they should not be.</p>
<table border=0 cellpadding=0 cellspacing=0><tr><td>${b88('night', null, 'up past three')}</td><td width=14></td><td class=d><a href="${ringUrl('night', 'nightjar', 'prev')}">back one</a> &nbsp; <a href="${ringUrl('night', 'nightjar', 'next')}">on one</a> &nbsp; <a href="${ringUrl('night', 'nightjar', 'rand')}">anyone</a> &nbsp; <a href="${ringUrl('night', 'nightjar', 'list')}">everyone</a></td></tr></table>
<h3>the rules</h3>
<p>you should have something on your page that is worth finding at ten past three. it doesn't have to be cheerful. it does have to load.</p>
<p>no music that starts by itself. there's someone asleep in the next room.</p>
<p>no dark blue text on black. i know. i've nearly done it here. i have to be able to read it with one eye.</p>
<p>if you leave, leave the page up. i'd sooner find a house with nobody home than a gap in the street.</p>
<h3>how to join</h3>
<p>write to me, or sign the <a href="guestbook.html">guestbook</a>, and say what keeps you up. that's the form. there isn't another form.</p>
<p class=q>feb 2003: if i'm slow to answer, the folks at <a href="http://www.webringer.org/">webringer</a> can add you. i've left them a note saying to be nice about it.</p>`, 'ring.html'),
  '/links.html': () => page('links', `<p>links. i go round these most nights, in this order, like a man checking doors.</p>
<p><a href="http://www.thebasementboards.com/">the basement</a><br>the general board. there's always one light on in the lounge.</p>
<p><a href="http://www.dxshack.org/">walt's dx shack</a><br>shortwave. patient people with good ears.</p>
<p><a href="http://www.dailybench.org/">the daily bench</a><br>every day, the same bench. i don't know why it works. it's the first thing i look at when i get home.</p>
<p><a href="http://www.thedoor.nu/">the door</a><br>ines and me. mostly ines. go in, have a wander. the handles all turn, more or less.</p>
<p><a href="http://www.tomaszwieczorek.com/">tomasz wieczorek</a><br>photographs. turn your own lights off first.</p>
<p><a href="http://www.djtanuki.net/">dj_tanuki</a><br>for the drive home.</p>
<p><a href="http://www.geoplots.com/MuseumMile/Annex/88/">the lost glove archive</a><br>my neighbour here on geoplots, three streets over. i read one glove a night. makes it last.</p>
<p><a href="http://www.pigeonsearch.com/search?q=noctilucent+clouds">noctilucent clouds</a><br>look them up. fifty miles high, and they only show after sunset because up there it is still yesterday.</p>`, 'links.html'),
  '/guestbook.html': req => {
    if (req.method === 'POST') { const err = gb.add(req.form); return err ? page('guestbook', `<p>${err} <a href="guestbook.html">go back</a>, there's no hurry.</p>`) : { redirect: 'guestbook.html' }; }
    return page('guestbook', `<p>sign it if you like. say what time it is where you are.</p>
${gb.form({ fields: ['name', 'from', 'msg'], labels: { name: 'name', from: 'where', msg: '' }, button: 'leave it here', reset: false, cols: 48, rows: 4 })}
<br>${gb.entries().map(e => `<p><span class=d>${e.date}</span><br><span style="color:#cfd9f6">${e.url ? `<a href="${e.url}">${e.name}</a>` : e.name}</span>${e.from ? `<span class=q>, ${e.from}</span>` : ''}<br>${e.msg}</p>`).join('\n')}`, 'guestbook.html');
  },
};
export default {
  assets: 'assets/sites/nightjar', pages,
  notFound: () => page('nothing here', `<p>there's nothing at this address. it's only dark. <a href="index.html">this way</a>.</p>`),
};
