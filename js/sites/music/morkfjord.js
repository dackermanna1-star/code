// www.morkfjord.com — TRUE MINNESOTAN BLACK METAL. Maintained by Grimnir on his mom's computer.
import { db, esc, now, fmt, guestbook, user, counter, ringUrl, b88 } from '../../net/server.js';

const CSS = `<style>body{scrollbar-face-color:#202020;scrollbar-arrow-color:#a0a0a0;scrollbar-track-color:#000;scrollbar-highlight-color:#505050;scrollbar-shadow-color:#000}
td,p,body,li{font:14px/19px 'Times New Roman',Times,serif;color:#b4b4b4} a:link,a:visited{color:#e8e8e8} a:hover{color:#000;background:#c0c0c0;text-decoration:none} .s{font-size:12px;line-height:15px;color:#7c7c7c} .l{font-style:italic;font-size:15px;line-height:21px;color:#cfcfcf}
b{color:#e8e8e8} input,textarea,select{background:#0c0c0c!important;color:#c8c8c8;border:1px solid #606060!important;font:13px 'Times New Roman'} input[type=submit],input[type=reset]{background:#303030!important;color:#fff!important}</style>`;
const pg = (title, h, body) => `<html><head><title>M&Ouml;RKFJORD - ${title}</title>${CSS}</head><body bgcolor="#000000" background="snow.gif" text="#b4b4b4"><!-- ALL HTML FORGED BY GRIMNIR. NO PROGRAMS WERE USED EXCEPT NOTEPAD -->
<center><img src="h_${h}.gif" alt="${title}"><br><img src="icicle.gif" width=440 height=14 alt=""><br><table width=560 border=0 cellpadding=8 cellspacing=0><tr><td>${body}</td></tr></table><img src="icicle.gif" width=440 height=14 alt=""><br><font class=s>[ <a href="/fjord.html" target=_top>return to the fjord</a> ]</font><br><br></center></body></html>`;
const ice = '<center><img src="icicle.gif" width=440 height=14 vspace=8 alt=""></center>';

const gb = guestbook('morkfjord', [
  { name: 'Barb Halvorsen', from: 'downstairs', date: 'November 16, 2004', msg: "Hi honey it's Mom. I don't know if this is where you get messages. The soup is on the back step in the blue pot because there's no room in the fridge with the Vikings cake. Bring back the lid this time. Your page looks nice and dark. Is that Mr. Lindgren's woods?", reply: 'MOTHER. NOT HERE. (YES IT IS HIS WOODS. THANK YOU FOR THE SOUP.)' },
  { name: 'Bear', from: 'Ohio', url: 'http://www.papersatellites.com/', date: 'November 14, 2004', msg: 'The sweater came!!! Owen put it on in the driveway. It smells incredible. WHAT DOES SHE WASH THEM IN', reply: 'SHE WILL NOT SAY.' },
  { name: 'xX_RavenTears_Xx', from: 'the abyss', url: 'http://www.geoplots.com/MidnightRow/Crypt/6660/', date: 'November 9, 2004', msg: 'i listened to Lutefisk Moon alone in the dark and i felt SEEN. no one at my school understands the cold. i do not know what a lutefisk is but i have felt it', reply: 'IT IS A FISH. STAY IN SCHOOL. HAIL' },
  { name: 'Captain_Quark', from: 'Minneapolis', url: 'http://forums.hardreset.org/', date: 'November 2, 2004', msg: 'For the sake of accuracy: a fjord is a long, narrow inlet of the sea formed by glacial erosion. Minnesota has no seacoast and therefore no fjords. The umlaut over the O is also doing nothing. Otherwise a good site; it validates.', reply: 'WE KNOW. IT IS A FJORD OF THE MIND. WHAT DOES VALIDATES MEAN' },
  { name: 'Cindy (Jeff\'s sister)', from: 'Hermantown', date: 'October 29, 2004', msg: 'Two year anniversary today!! Still the best reception ever. Grandma still asks when the "snow men" are coming back.', reply: 'TELL HER: SOON.' },
  { name: 'Mike', from: 'the van', date: 'October 21, 2004', msg: 'whoever left half a walleye in the van after the anchor room i will find you', reply: 'IT WAS JEFF' },
  { name: 'Jeff', from: '', date: 'October 21, 2004', msg: 'It was not me. I would have wrapped it.' },
  { name: 'satellite_heart', from: 'Columbus OH', url: 'http://www.staticandsignal.net/', date: 'October 12, 2004', msg: 'Hi! Thank you SO much for the tape of Duluth. The Satellites half is very quiet and red and your half is very loud and red. I think my roommate moved out for an hour. Welcome to the Signal Ring!!', reply: 'THE TAPE RECORDER HAS DIED. IT DIED WELL. HAIL JENNA' },
  { name: 'marge_in_tulsa', from: 'Tulsa OK', date: 'September 30, 2004', msg: 'HELLO... I WAS LOOKING FOR A LUTEFISK RECIPE FOR MY NEIGHBOR AND I FOUND YOU... THE TREES ARE VERY PRETTY BUT IT IS HARD TO READ... DO YOU HAVE A RECIPE... MARGE', reply: 'YES. I HAVE SENT YOU MY GRANDFATHERS. USE MORE BUTTER THAN IT SAYS.' },
  { name: 'glove_gary', from: 'Duluth', url: 'http://www.geoplots.com/MuseumMile/Annex/88/', date: 'August 14, 2004', msg: 'You ride my bus. I did not know that was you until I saw the boots. You always say thank you when you get off. Found a spiked glove (right, black, L) on the 9 after your June show. Accession no. 1,204. It is yours if you want it but I would understand if you wanted it kept.', reply: 'KEEP IT GARY. LET IT BE REMEMBERED.' },
  { name: 'BobHenderson', from: 'Eau Claire, WI', url: 'http://www.geoplots.com/Heartland/Meadows/5150/', date: 'July 3, 2004', msg: "Howdy neighbors! Carol and I are looking for a polka band for the company picnic. Are you folks available on the 24th? Also why did the Norwegian put his car in the oven? He wanted a HOT ROD! -Bob", reply: 'WE ARE NOT A POLKA BAND. WE ARE AVAILABLE ON THE 24TH.' },
  { name: 'webmaster_ray', from: 'Moncton, NB', url: 'http://www.rayswebworkshop.com/', date: 'May 9, 2004', msg: 'Nice page! Keep up the good work! Visit mine! - Ray', reply: 'RAY TAUGHT ME TABLES. HAIL RAY.' },
  { name: 'n00b_slayer_x', from: 'ur moms house', date: 'April 2, 2004', msg: 'IS THIS REAL', reply: 'AS REAL AS THE GRAVE, CHILD.' },
  { name: 'Barb Halvorsen', from: 'downstairs', date: 'March 8, 2004', msg: 'Todd the man called about the snowblower. I told him you were at practice. Also is the word "Hail" ok to put on a birthday card for Father Mike', reply: 'YES. HE WILL LIKE IT.' },
], { owner: 'GRIMNIR', replies: ['HAIL %n. YOUR NAME IS CARVED IN THE ICE.', '%n. THE FJORD HAS HEARD YOU. DRIVE SAFE', 'HAIL %n!! COME TO THE ANCHOR ROOM DEC 4. THERE IS PARKING IN BACK', 'MANY THANKS %n. I AM AT WORK TIL 6 BUT I WILL READ THIS PROPERLY TONIGHT', '%n. GOOD. MY MOTHER READ YOUR MESSAGE ALSO AND SAYS HELLO.'] });

const HYMNS = [
  { id: 'snowplow', t: 'FROSTBITTEN SNOWPLOW', len: '4:12', mp3: 'frostbitten-snowplow', size: 4044000, n: 'This song is about winter, and the smallness of Man, and Ron. Ron plows our street. Ron has heard it. Ron said, "That\'s about right."', w: `Hark! In the hour when no man is awake
an orange eye turns at the edge of the lake
It knoweth no mercy, it knoweth no sleep
The blade is let down, and the gutter-ice weeps

FROSTBITTEN SNOWPLOW
scourge of the white
FROSTBITTEN SNOWPLOW
thunder of night
It buries the mailbox, it buries the car
It knows where you parked
It knows who you are

By salt and by sand shall the roadway be bled
The laws of the odd side lie broken and dead
And I with my shovel, alone in the black
dig out what was dug out
FOR THE PLOW COMETH BACK

(whispered) please move your vehicle
(whispered) to the even side` },
  { id: 'lutefisk', t: 'LUTEFISK MOON', len: '5:01', mp3: 'lutefisk-moon', size: 4816000, n: 'For my grandfather Arvid, who made it every December in the laundry sink. We were not allowed to use that sink for anything else. We did not want to.', w: `Pale is the fish, and pale is the sky
steeped in the lye where the old fathers lie
Nine days in water, it quivers like breath
O herald of Advent! O butter of death!

LUTEFISK MOON
rise on the fellowship hall
LUTEFISK MOON
there is not melted butter for all

Grandfather's hand did not shake as he ate
He looked in my eyes, and he looked at my plate
"You'll finish," he said, and the wind ceased to moan
I finished
I finished
I finished alone

LUTEFISK MOON
cold on the folding chairs
LUTEFISK MOON
they have carried the coffee downstairs` },
  { id: 'dale', t: 'THE ICE TOOK UNCLE DALE\'S TRUCK', len: '7:40', n: 'True story. Dale is fine. It was a Ranger. We could not put this one online because Dale wants a percentage.', w: `March the nineteenth, and the sages had warned
(there was a sign)
but Dale had been driving that lake since the morn
of the world, and he paid it no mind

It went at the narrows, by inches, then whole
with its headlights still burning went down in the hole
and they burned under ice and they burned in the green
the loveliest thing that I ever have seen

O drowned lantern! O bottom-dwelling sun!
For a minute the whole lake was lit
Then one light went out, and the other held on
and we all stood and looked down at it

(Dale had got out. He was eating a sandwich.)
(He said, "Well.")` },
  { id: 'zamboni', t: 'BLOOD UPON THE ZAMBONI', len: '2:58', n: 'We wrote this for the rink. They asked us to. It was not Zamboni brand, it was an Olympia, but that does not scream well.', w: `Two periods the young men have warred
the glass is bespattered, the anthem ignored
Now comes the slow one, the cleanser of sin
who rideth in circles and will not look in

BLOOD! upon the Zamboni
SNOW! in the penalty box
He smooths it to silver, he smooths it to bone
and he waves to the children, and the children are stone

(it was a nosebleed)
(Tyler is fine)` },
  { id: 'windchill', t: 'WIND CHILL OF RAGNAROK', len: '6:20', n: 'Jeff wrote the middle part about the gums. I have asked him to take it out. He says it is the truth.', w: `Forty below on the bank's broken sign
(the sign is not broken. it is correct)
The wolf eats the sun at a quarter to nine
and the children still wait for the bus, unprotect-
ED! from the gale that was born on the ice
where no thing can live and no word can be said

Brush twice. Brush twice. Brush twice. Brush twice.
For the gum doth recede from the teeth of the dead

Plug in thy car
PLUG IN THY CAR
By cord and by block be it bound
For the morning is far
and the morning is far
and no neighbor with cables is found` },
  { id: 'brainerd', t: 'FUNERAL IN BRAINERD', len: '11:40', n: 'Instrumental.', w: `(It was a nice funeral.)` },
];
const hy = id => HYMNS.find(h => h.id === id);

const GIGS = [
  ['2001', 'Jul 7', "Todd's mom's garage, Duluth", 'FIRST BATTLE. Attendance: 9, of which 4 were mowing.'],
  ['2001', 'Oct 27', 'VFW Post 137, West End', 'They thought we were in costume. We did not correct them. We won a ham.'],
  ['2002', 'Mar 16', 'The Anchor Room', 'With CARRION SLEIGH. They have since become a wedding DJ.'],
  ['2002', 'Oct 26', "Jeff's sister's wedding reception, Hermantown", 'THREE SETS. We learned "Butterfly Kisses." I performed it with the full vocal. There was not a dry eye and some people left.'],
  ['2003', 'Feb 1', 'Mars Lakeview Arena (between periods)', 'HOCKEY RINK. 11 minutes on the ice. Mike\'s drum riser began to move during the second song and did not stop. We played the last song at the blue line.'],
  ['2003', 'Apr 12', 'Pine County Meat Raffle, Hinckley', 'We were the entertainment. Jeff won pork chops. Commemorative shirt available.'],
  ['2003', 'Jul 4', 'Parade float, Proctor', 'In the sun. In the paint. I will not speak of it.'],
  ['2003', 'Oct 31', 'Haunted hayride, Our Savior\'s Lutheran', 'We stood in the woods and screamed each time a wagon went by. 41 wagons. There was cider.'],
  ['2004', 'Jan 24', 'Ice fishing derby, Island Lake', 'Played on the lake. Dale was not permitted to drive.'],
  ['2004', 'Jun 12', 'The Anchor Room', 'CARNAGE. I lost a glove.'],
  ['2004', 'Jul 24', 'Henderson Insurance company picnic, Eau Claire WI', 'It was not as advertised on either side. They were very good sports. There was a sack race.'],
  ['2004', 'Oct 9', 'The Anchor Room, w/ <a href="http://www.papersatellites.com/" target=_top>THE PAPER SATELLITES</a>', 'They are weak in body but they are kind. Their organ is 190 pounds. I have carried it and I am changed.'],
];
const NEXT = [[2004, 12, 4, 'The Anchor Room, Duluth', 'w/ GOATMAUL (Superior, WI). $4. Parking in back. Mother is bringing bars.'], [2004, 12, 11, "Lutefisk Supper, Our Savior's Lutheran", 'We are not performing. We are setting up tables. But we will be in the paint, as we are coming from a photo.'], [2005, 1, 22, 'Ice fishing derby, Island Lake', 'IF there is ice. There will be ice.']];

const PICS = [['woods1', 'The band, far away. Look at the left. No, lefter.'], ['boots', 'GRIMNIR stands upon the bones of the old world (the Lindgrens\' landscaping).'], ['hood', 'HROTHVALD contemplates the void. He had just been told that the Dairy Queen closed for the season.'], ['lake', 'GITCHE GUMEE. IT TAKES. Jeff\'s hat is in this picture somewhere.'], ['woods2', 'The Tree of Sorrows. Behind the middle school.'], ['forks', 'Instruments of suffering. (Potluck, March.)'], ['plow', 'The path of the Frostbitten Snowplow. Taken by Ron. Thank you Ron.'], ['antler', 'Sacred relic. The ribbon is from my aunt.'], ['garage', 'The Forge. My mother\'s garage, north wall. The snow shovels are on the other side.'], ['cabin', 'Dwelling of the hermit. It is for rent in the summer, $85 a night, ask for Denny.'], ['eagle', 'The death-bird watches. We saw him on the way to practice and Mike pulled over.'], ['road', 'The van did not make it up this. We walked. It was actually really pretty.'], ['wheel', 'The Wheel of Fate. Photo taken at Gunderson\'s Antiques & Fudge.'], ['church', 'No comment. (It is Jeff\'s church. They let us store the amps there.)'], ['dog', 'FENRIR. He is eleven. He had a tooth out. He was very brave.'], ['boots2', 'SKADI\'S BANE levitates. Do not ask how. (He jumped.)'], ['trees', 'The hall of silence. County Road 4.'], ['swing', 'Where children once laughed. They were at school.'], ['mtn', 'NORWAY. We have not been. Mike cut this out of a calendar.']];

const WARES = [['shirt', 'T-SHIRT with logo', 12, 'm_shirt.gif', 'Black. S-XXXL. Nobody can read it. That is correct.'], ['raffle', 'PINE CO. MEAT RAFFLE 2003 commemorative shirt', 10, 'm_shirt2.gif', 'We made 100. We have 88.'], ['dish', 'CASSEROLE DISH with logo, 9 x 13', 15, 'm_dish.gif', 'Etched by Mike with the cream. Dishwasher safe on top. Mother uses hers every week.'], ['plowcd', '"Frostbitten Snowplow" CD-R', 5, 'cov_plow.jpg', 'Three hymns. Burned by hand, so to speak.'], ['lutecd', '"Lutefisk Moon" CD-R', 5, 'cov_lute.jpg', 'Four hymns, including the long one.'], ['demo', 'DEMO 2001, cassette', 3, 'cov_demo.jpg', 'Side B is blank. You can tape something on it. The first 20 are recorded over Jeff\'s anatomy lectures and if you turn it up you can learn the names of the teeth.']];
const st = db('mork');

const NAVL = [['tidings', 'tidings.html'], ['horde', 'horde.html'], ['lore', 'lore.html'], ['hymns', 'hymns.html'], ['battles', 'battles.html'], ['images', 'images.html'], ['wares', 'wares.html'], ['press', 'press.html'], ['guests', 'guestbook.html'], ['allies', 'allies.html']];
const pages = {
  '/': () => `<html><head><title>M&Ouml;RKFJORD</title>${CSS}<style>body{overflow:hidden;margin:0}</style></head><body bgcolor="#000000" id=splash><!-- HAIL, VIEWER OF SOURCE -->
<bgsound src="spooky.mid" loop=1><center><table width="100%" height="100%" border=0 cellpadding=0 cellspacing=0 background="forest.jpg" style="background-position:center bottom;background-repeat:repeat-x"><tr><td align=center valign=top style="padding-top:14px"><img src="logo_t.gif" width=560 height=250 alt="MORKFJORD"><br><a href="fjord.html" style="background:none"><img src="enter_t.gif" border=0 alt="ENTER THE FJORD"></a><br><br><font class=s color="#d8d8d8" style="color:#d8d8d8">TRUE MINNESOTAN BLACK METAL &nbsp; EST. MMI<br>this site contains grimness. it also contains sound. my mother says to tell you about the sound.<br><br><a href="tidings.html">[ no frames ]</a></font></td></tr></table></center></body></html>`,
  '/fjord.html': () => `<html><head><title>M&Ouml;RKFJORD - True Minnesotan Black Metal</title></head><frameset cols="180,*" border=0 frameborder=0 framespacing=0><frame src="nav.html" name=nav scrolling=auto noresize><frame src="tidings.html" name=main></frameset></html>`,
  '/nav.html': () => `<html><head><title>nav</title>${CSS}</head><body bgcolor="#000000" topmargin=6 leftmargin=4 style="border-right:1px solid #303030"><center><a href="/" target=_top><img src="logo_s.gif" width=160 height=71 border=0 alt="MORKFJORD"></a><br>${NAVL.map(([n, u]) => `<a href="${u}" target=main style="background:none"><img src="n_${n}.gif" class=ro width=150 height=30 border=0 alt="${n}"></a><br>`).join('')}<br><font class=s>souls who have<br>entered:</font><br>${counter('morkfjord', 6611, 'bones')}<br><br><font class=s>outside it is<br><b>${[-4, 2, 11, 7, -1, 9, 14][now().getDate() % 7]}&deg;F</b><br>in Duluth</font></center></body></html>`,
  '/tidings.html': () => pg('tidings', 'tidings', `${[
    ['NOVEMBER 17, 2004', `Jenna of <a href="http://www.staticandsignal.net/" target=_top>Static &amp; Signal</a> has summoned us to MAPLETON, OHIO on the 27th to witness the Paper Satellites in a hall of veterans. It is fourteen hours. Mike is asking about the van. Jeff has a cleaning on the 26th that he can move. I have asked for the day off and I have been told "we'll see," which is the cruelest of all runes.`],
    ['NOVEMBER 11, 2004', `The sweater has been mailed. It was in the wash with a red thing for a moment but it has survived. Today is also Veterans Day. Hail to my grandfather Arvid, 3rd Infantry, who would not have understood any of this and would have come anyway.`],
    ['OCTOBER 30, 2004', `HEAVY SNOW WARNING N. OF TWO HARBORS. We rehearsed anyway. During "Wind Chill of Ragnarok" the power went out and we finished it in total blackness with no amplifiers, just the three of us yelling in a garage. That was the truest that we have ever been. Then mother came out with a flashlight.`],
    ['OCTOBER 10, 2004', `Last night we shared the Anchor Room with four pilgrims from Ohio. I expected nothing. Then the small woman played a waltz on the church organ by herself and I had to go and stand by the dumpster. I had something in my eye. It was the paint. It is always the paint. THEY MAY RETURN.`],
    ['SEPTEMBER 2, 2004', `We have joined a RING. It is called the Signal Ring and it is for independent music. There was no blood oath. There was a form.`],
    ['AUGUST 20, 2004', `I have learned TABLES from a man in Canada named <a href="http://www.rayswebworkshop.com/" target=_top>Ray</a>. This page is now in the center.`],
    ['JUNE 13, 2004', `The Anchor Room has fallen before us (38 paid). A man was moshing so hard that his phone went into the fish tank. We have taken up a collection.`],
    ['FEBRUARY 29, 2004', `LEAP DAY. AN UNHOLY DAY THAT SHOULD NOT BE. New hymn recorded: LUTEFISK MOON. Jeff did his bass in one take because he had to pick up his niece.`],
    ['DECEMBER 21, 2003', `SOLSTICE. THE LONG NIGHT. WE STOOD UPON THE ICE AND WE HOWLED. Then we went to Perkins.`],
    ['JANUARY 5, 2002', `THIS SITE IS BORN IN DARKNESS. (The bulb is out in the computer room.)`],
  ].map(([d, t]) => `<b>${d}</b><br>${t}<br><br>`).join('')}`),
  '/horde.html': () => pg('the horde', 'horde', `<p align=center class=s>THREE CAME OUT OF THE NORTH. (Jeff is from Cloquet, so, west.)</p>
<table border=0 cellpadding=6><tr><td valign=top width=116><img src="g_boots_s.jpg" width=108 height=75 border=1 alt=""><br><font class=s>actual boots</font></td><td valign=top><b>GRIMNIR</b><br><i>voice of the winter-dead, guitar, website</i><p>Born beneath the ice in an age before names. Some say that he walked out of Lake Superior fully grown, with a guitar in his hand, and that where he stepped the grass did not return. He dwells in a tower above the world, from which he sees all. It is above a garage. It has its own entrance. He does not sleep. He works 7 to 3:30 in Plumbing &amp; Electrical and knows more about sump pumps than any man living and if yours is making a clicking noise then it is the check valve.<p><b>weapon:</b> a black guitar, bought used from a youth pastor<br><b>feeds upon:</b> despair. Also his mother's tater tot hotdish (the secret is cream of celery, NOT mushroom)<br><b>hates:</b> summer, falsehood, the self checkout</td></tr></table>${ice}
<table border=0 cellpadding=6><tr><td valign=top width=116><img src="g_hood_s.jpg" width=108 height=75 border=1 alt=""><br><font class=s>he will not face us</font></td><td valign=top><b>HROTHVALD</b><br><i>bass, doom, oral hygiene</i><p>Keeper of the low note. He speaks seldom. In the old tongue his name means THE RUINOUS ONE. He has stared into ten thousand open mouths and there he has seen the truth of mankind, which is that mankind does not floss. He is asked each day, "Does it count if I use the little picks?" It does count. It is better than nothing. But it is <i>not the same.</i><p>He appears in the half-dark wearing a mask and he leans over you, and there is a bright light. This is his job. He has been Employee of the Quarter at Bright Smiles Duluth twice.<p><b>weapon:</b> four-string of the abyss<br><b>feeds upon:</b> nothing with caramel<br><b>hates:</b> nail biting</td></tr></table>${ice}
<table border=0 cellpadding=6><tr><td valign=top width=116><img src="g_boots2_s.jpg" width=108 height=75 border=1 alt=""><br><font class=s>flight (brief)</font></td><td valign=top><b>SKADI'S BANE</b><br><i>drums, thunder, owns the van</i><p>None know from whence he came. It was Two Harbors. He slew the goddess of winter with his own hands and he wears her name as a warning. His drums are the hooves of eight-legged horses. He beats them until the heavens crack, or until 9:30, because of the noise ordinance. He has a daughter, who is four, and she has painted his bass drum with a horse. The horse stays.<p>He owns the van. This must be understood. All roads, all battles, all things that we have done or will do are by the grace of the van. He asks only that we not eat fish in it.<p><b>weapon:</b> a van (1994, blue)<br><b>feeds upon:</b> gas station egg salad, without fear<br><b>hates:</b> JEFF KNOWS WHAT HE DID</td></tr></table>`),
  '/lore.html': () => pg('lore', 'lore', `<b>HOW IT BEGAN</b><p>In the winter of 2001 three men who had never met were brought together by fate. They had met. Todd and Mike went to Denfeld High and Jeff cleaned Todd's teeth. While Jeff had both of his hands in Todd's mouth he said that he was learning the bass. Todd said "OH YEAH?" but it came out as a terrible roar. That was the first rehearsal.<p><b>WHAT IS THE FJORD</b><p>People write and say there is no fjord in Minnesota. There is a boat launch at the end of 27th Avenue West, and in February, at about 4:45, when the sun goes down behind the paper mill and the ice groans, you can stand there and there is no one, and there is no wind, and then there is. That is the fjord.${ice}<b>QUESTIONS THAT MORTALS ASK</b><p><b>Are you evil?</b><br>WE ARE THE COLD, AND THE COLD IS NEITHER GOOD NOR EVIL. But no.<p><b>Is the makeup hard to get off?</b><br>Cold cream, then dish soap, then cold cream. Do not skip the second cold cream. Jeff has sensitive skin and uses a different kind, I can find out the name.<p><b>What are you saying in the songs?</b><br>It is all written under HYMNS. We print the words so that there's no confusion. There was some at the wedding.<p><b>Do you play children's birthdays?</b><br>We have done one. It went better than you would think.<p><b>My son likes your band. Should I be worried?</b><br>No ma'am. Does he have a good coat?<p><b>Why all capitals?</b><br>IT IS HOW WINTER SPEAKS. Also the key sticks.<p><b>Is it true that Grimnir lives with his mother?</b><br>Above. ABOVE the GARAGE. It is a separate structure.`),
  '/hymns.html': () => pg('hymns', 'hymns', `<p align=center><font class=s>the words are written so that you may scream along, or follow quietly, as at church</font></p><table border=0 cellpadding=5 width="100%">${HYMNS.map(h => `<tr><td><a href="hymn-${h.id}.html"><b>${h.t}</b></a></td><td class=s>${h.len}</td><td>${h.mp3 ? `<a href="/mp3/${h.mp3.replace(/-/g, '_')}.mp3">[ MP3, ${(h.size / 1048576).toFixed(1)} MB ]</a>` : '<font class=s>on the CD-R</font>'}</td></tr>`).join('')}</table>${ice}<p class=s align=center>Recorded in the Forge on a machine belonging to Our Savior's Lutheran. Guitar through two amplifiers and one of them was on fire for a while. If you have nothing to play the files with, use <a href="http://www.filebarn.com/file/tunamp" target=_top>TUNAMP</a>. We are also upon <a href="http://www.mp3shack.com/artists/morkfjord" target=_top>MP3 SHACK</a> where we are #2 in "Folk" and we are trying to get it changed.</p>`),
  '/battles.html': () => pg('battles', 'battles', `<center><b>- BATTLES TO COME -</b></center><br>${NEXT.filter(([y, m, d]) => new Date(y, m - 1, d, 23) >= now()).map(([y, m, d, w, n]) => `<b>${fmt(new Date(y, m - 1, d), 'F j, Y').toUpperCase()}</b><br>${w}<br><font class=s>${n}</font><br><br>`).join('') || 'WE SLEEP BENEATH THE ICE.<br><br>'}${ice}<center><b>- BATTLES PAST -</b></center><br><table border=0 cellpadding=4>${[...GIGS].reverse().map(([y, d, w, n]) => `<tr><td valign=top nowrap class=s>${d} ${y}</td><td><b>${w}</b><br>${n}</td></tr>`).join('')}</table>${ice}<p>To summon us: <a href="mailto:grimnir@morkfjord.com">grimnir@morkfjord.com</a> or call after 4 and ask for Todd. If a woman answers that is my mother and you may leave it with her. We need: one outlet (grounded), a door wide enough for a goat skull, and to know if there are stairs.`),
  '/images.html': () => pg('images', 'images', `<p align=center class=s>taken with Mike's camera. click and behold</p><table border=0 cellpadding=5 align=center>${PICS.reduce((a, [n, c], i) => a + (i % 4 ? '' : '<tr>') + `<td align=center><a href="image-${n}.html"><img src="g_${n}_s.jpg" width=108 height=75 border=1 style="border-color:#606060" alt=""></a></td>` + (i % 4 === 3 ? '</tr>' : ''), '')}</table>`),
  '/wares.html': () => pg('wares', 'wares', `<form method=post action="order.html"><table border=0 cellpadding=6 width="100%">${WARES.map(([k, n, p, im, d]) => `<tr><td width=130 align=center><img src="${im}" ${/jpg/.test(im) ? 'width=110 height=110 border=1' : 'width=128'} alt=""></td><td valign=middle><b>${n}</b> &nbsp; $${p}<br>${d}</td><td valign=middle nowrap>how many <input name=${k} size=2 maxlength=2></td></tr>`).join('')}</table>${ice}<table border=0 cellpadding=3 align=center><tr><td align=right>NAME (MORTAL)</td><td><input name=nm size=30 value="${esc(user().name || '')}"></td></tr><tr><td align=right>NAME (GRIM), if any</td><td><input name=gn size=30></td></tr><tr><td></td><td><input type=submit value="SEAL THE PACT"></td></tr></table></form><p class=s align=center>Everything ships from my mother's dining room. She puts in a note. I have asked her not to.</p>`),
  '/order.html': req => {
    if (req.method !== 'POST') return { redirect: 'wares.html' };
    const L = WARES.map(([k, n, p]) => [n, Math.max(0, Math.min(99, parseInt(req.form[k], 10) || 0)), p]).filter(x => x[1]);
    if (!L.length) return pg('wares', 'wares', '<center>YOU HAVE CHOSEN NOTHING.<br>NOTHING IS FREE. IT IS ALSO OUR SLOWEST SELLER.<p><a href="wares.html">[ go back ]</a></center>');
    const t = L.reduce((a, b) => a + b[1] * b[2], 0); st.update('orders', n => n + 1, 0);
    return pg('wares', 'wares', `<center><b>IT IS WRITTEN.</b></center><p>${L.map(([n, c, p]) => `${c} x ${n} ....... $${c * p}`).join('<br>')}<br>shipping ....... $3<br><b>TRIBUTE OWED: $${t + 3}</b><p>${esc(req.form.gn) ? `HAIL, <b>${esc(req.form.gn).toUpperCase()}</b>. ` : ''}Send check or money order, made out to <b>BARBARA HALVORSEN</b> (it is her checking account that is free) to:<p><center><b>M&Ouml;RKFJORD<br>c/o Halvorsen<br>P.O. Box 667<br>Duluth, MN 55806</b><br><font class=s>(666 was taken. It belongs to a Realtor.)</font></center><p>Put a list in the envelope. Allow two weeks, or until the thaw. ${L.some(x => /DISH/.test(x[0])) ? 'The dish is wrapped in newspaper, please tell us if you would like the comics.' : ''}<p><center><a href="wares.html">[ more wares ]</a></center>`);
  },
  '/press.html': () => pg('the press', 'press', `<p align=center class=s>WHAT THE WORLD HAS SAID. WE HAVE NOT HIDDEN THE BAD ONES.</p>${[
    ['"Loud."', 'Zenith Shopper &amp; Weekly, Duluth'], ['"The guitar tone resembles a chest freezer being pushed down a flight of stairs, slowly, by somebody who loves it. 7 skulls."', 'Corpse Candle fanzine, #14'], ['"A lovely group of young men. They stacked all 120 chairs."', "Our Savior's Lutheran, The Messenger, November 2003"], ['"I do not understand what part of this is the joke, and I have begun to suspect that there isn\'t one, and I have begun to love it."', 'gloomcookie_, <a href="http://www.jotjournal.com/users/gloomcookie_/" target=_top>her journal</a>'], ['"4 STARS. would be 5 but it woke up the baby. we do not have a baby. it woke up someones baby"', 'user review, <a href="http://www.mp3shack.com/artists/morkfjord" target=_top>MP3 Shack</a>'], ['"Employee Spotlight: Did you know that Jeff plays in a BAND?"', 'Bright Smiles Duluth, patient newsletter'], ['"Measured at the property line: 94 dB."', 'City of Duluth, notice, June 2003'], ['"Kind of makes you want to shovel."', 'Ron (snowplow)'], ['"Is it done?"', 'Grandma Halvorsen, at the wedding']].map(([q, s]) => `<p><font style="font-size:16px"><i>${q}</i></font><br><font class=s>- ${s}</font></p>`).join('')}${ice}<b>PRESS KIT</b><br>To the newspapers: we have ONE press photograph and it is of some trees. We are in it. If you require a clearer one please see IMAGES, no. 1, and look lefter.<p>You may also <a href="/press/biography.txt">download our biography (text)</a>.`),
  '/press/biography.txt': { download: { name: 'MORKFJORD_BIOGRAPHY.TXT', size: 1140, kind: 'text', text: `MORKFJORD
=========
TRUE MINNESOTAN BLACK METAL

Three came out of the north.
They brought the cold with them.
It was already cold.

GRIMNIR ......... voice, guitar
HROTHVALD ....... bass
SKADI'S BANE .... drums, van

Demo (2001) / Frostbitten Snowplow (2003) / Lutefisk Moon (2004)

For booking: call after 4, ask for Todd.

Set length: 35 min, or 50 with the long one.
We need one grounded outlet.
We bring our own goat.

Note to editors: the umlaut goes on the O. If your
computer cannot do it then put a hyphen or something,
we understand, we had the same problem on the banner.
` } },
  '/guestbook.html': req => {
    let e = ''; if (req.method === 'POST') { e = gb.add(req.form); if (!e) return { redirect: 'guestbook.html' }; }
    return pg('book of names', 'guest', `${e ? `<p align=center><b>${e.toUpperCase()}</b></p>` : ''}<center>${gb.form({ action: 'guestbook.html', fields: ['name', 'from', 'url', 'msg'], labels: { name: 'NAME', from: 'REALM', url: 'PAGE', msg: 'WORDS' }, button: 'CARVE IT', rows: 4, cols: 36 })}</center>${ice}${gb.entries().map(x => `<p><b>${x.url ? `<a href="${x.url}" target=_top>${x.name}</a>` : x.name}</b> ${x.from ? `of ${x.from}` : ''} <font class=s>- ${x.date}</font><br>${x.msg}${x.reply ? `<br><font color="#8a8a8a">&nbsp;&nbsp;<b>GRIMNIR:</b> ${x.reply}</font>` : ''}</p>`).join('')}`);
  },
  '/allies.html': () => pg('allies', 'links', `<p>THOSE WHO STAND WITH US AGAINST THE SUN:<p>
<a href="http://www.papersatellites.com/" target=_top><b>THE PAPER SATELLITES</b></a> - quiet, but so is snow.<p>
<a href="http://www.staticandsignal.net/" target=_top><b>STATIC &amp; SIGNAL</b></a> - Jenna. Ringmaster. She has listened to all of our songs on a bus.<p>
<a href="http://www.geoplots.com/MuseumMile/Annex/88/" target=_top><b>THE LOST GLOVE ARCHIVE</b></a> - the grimmest page on the whole internet. Each glove has lost its brother. He drives my bus.<p>
<a href="http://www.geoplots.com/MidnightRow/Crypt/6660/" target=_top><b>RAVENTEARS</b></a> - poetry. She is young and it's all about graves. We were the same.<p>
<a href="http://www.rayswebworkshop.com/" target=_top><b>RAY'S WEB WORKSHOP</b></a> - he has taught me all that I know of TABLES.<p>
<a href="http://www.tinrobotrecords.com/" target=_top><b>TIN ROBOT RECORDS</b></a> - we have sent the demo. He wrote back BY HAND. He said no, but he said it for a page and a half.<p>
<a href="http://www.lanternfall-online.com/" target=_top><b>LANTERNFALL</b></a> - in this game the sun has gone out. I play a Warden. Mike plays a healer and he is very good. Do not tell people.<p>
<a href="http://www.pigeonsearch.com/search?q=lutefisk" target=_top><b>PIGEON: "lutefisk"</b></a> - know thine enemy.${ice}
<center><b>THE SIGNAL RING</b><br><font class=s>independent &amp; unsigned music. Ringmaster: satellite_heart</font><br>[ <a href="${ringUrl('signal', 'morkfjord', 'prev')}" target=_top>BACKWARD</a> ] [ <a href="${ringUrl('signal', 'morkfjord', 'rand')}" target=_top>FATE</a> ] [ <a href="${ringUrl('signal', 'morkfjord', 'list')}" target=_top>THE LIST</a> ] [ <a href="${ringUrl('signal', 'morkfjord', 'next')}" target=_top>ONWARD</a> ]<br><br><img src="mf88.gif" width=88 height=31 alt="MORKFJORD"> ${b88('static', 'http://www.staticandsignal.net/')} ${b88('notepad')}<br><font class=s>take the banner. put it on your page. do not ask.</font></center>`),
  '/mp3/frostbitten_snowplow.mp3': { download: { name: 'MORKFJORD-Frostbitten_Snowplow.mp3', size: 4044000, kind: 'song', song: 'frostbitten-snowplow' } },
  '/mp3/lutefisk_moon.mp3': { download: { name: 'MORKFJORD-Lutefisk_Moon.mp3', size: 4816000, kind: 'song', song: 'lutefisk-moon' } },
};
for (const h of HYMNS) pages[`/hymn-${h.id}.html`] = () => { const n = HYMNS[(HYMNS.indexOf(h) + 1) % HYMNS.length]; return pg(h.t, 'hymns', `<center><b style="font-size:20px">${h.t}</b><br><font class=s>${h.len}</font><p class=l>${h.w.replace(/\n/g, '<br>')}</p>${h.mp3 ? `<a href="/mp3/${h.mp3.replace(/-/g, '_')}.mp3">[ DOWNLOAD THE HYMN ]</a>` : ''}</center>${ice}<font class=s>${h.n}</font><p align=center><a href="hymns.html">all hymns</a> / <a href="hymn-${n.id}.html">${n.t}</a></p>`); };
PICS.forEach(([n, c], i) => { pages[`/image-${n}.html`] = () => pg(`image ${i + 1}`, 'images', `<center><a href="image-${PICS[(i + 1) % PICS.length][0]}.html"><img src="g_${n}.jpg" width=360 height=250 border=1 style="border-color:#606060" alt=""></a><p><i>${c}</i></p><font class=s>no. ${i + 1} of ${PICS.length}</font><br>[ <a href="image-${PICS[(i + PICS.length - 1) % PICS.length][0]}.html">back</a> ] [ <a href="images.html">all</a> ] [ <a href="image-${PICS[(i + 1) % PICS.length][0]}.html">next</a> ]</center>`); });

export default {
  assets: 'assets/sites/morkfjord', pages,
  mount(doc, env) {
    for (const i of doc.querySelectorAll('img.ro')) { const a = i.src, b = a.replace(/(n_\w+?)\.gif/, '$1_on.gif'); if (a !== b) { i.onmouseover = () => { i.src = b; }; i.onmouseout = () => { i.src = a; }; } }
    if (!doc.getElementById('splash')) return;
    const c = doc.createElement('canvas'), W = c.width = doc.documentElement.clientWidth || 800, H = c.height = doc.documentElement.clientHeight || 480, g = c.getContext('2d');
    c.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none'; doc.body.appendChild(c);
    const F = Array.from({ length: 110 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 18 + Math.random() * 46, z: 1 + (Math.random() * 2 | 0), p: Math.random() * 6 })); let t = 0;
    env.frame(dt => { t += dt; g.clearRect(0, 0, W, H); g.fillStyle = '#c8c8c8'; for (const f of F) { f.y += f.v * dt; f.x += Math.sin(t + f.p) * 9 * dt + 7 * dt; if (f.y > H) { f.y = -3; f.x = Math.random() * W; } if (f.x > W) f.x = 0; g.fillRect(f.x | 0, f.y | 0, f.z, f.z); } });
  },
  notFound: () => pg('lost', 'lore', '<center><br>THERE IS NOTHING HERE.<br>ONLY WIND.<p><font class=s>(or I typed it wrong)</font><p><a href="/tidings.html">[ turn back ]</a></center>'),
};
